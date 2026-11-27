"""Payment initialization, signature verification, webhook validation, refund accounting, and coupon finalization."""
from decimal import Decimal
import hashlib
import json
import logging
from typing import Any
import uuid

from django.contrib.auth.base_user import AbstractBaseUser
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from apps.cart.models import Coupon, CouponUsage

from ..gateways import PaymentGatewayAdapter, PaymentGatewayError, get_payment_gateway
from ..models import (
    Order,
    OrderStatus,
    Payment,
    PaymentStatus,
    PaymentWebhookEvent,
    Refund,
    WebhookProcessingStatus,
)
from .checkout import (
    confirm_order_inventory_reservations,
    expire_pending_order,
    get_hydrated_order,
)

logger = logging.getLogger('apps.orders.payments')

MAX_PAYMENT_EVENT_STATUSES = {
    PaymentStatus.PAID,
    PaymentStatus.REFUNDED,
    PaymentStatus.PARTIALLY_REFUNDED,
}


def finalize_coupon_usage_for_order(order: Order) -> bool:
    """Idempotently record CouponUsage under row lock when payment is confirmed."""
    if order.coupon_id is None:
        return True

    coupon = Coupon.objects.select_for_update().filter(id=order.coupon_id).first()
    if coupon is None:
        return True

    if CouponUsage.objects.filter(coupon=coupon, order=order).exists():
        return True

    if coupon.max_total_uses is not None:
        total_uses = CouponUsage.objects.filter(coupon=coupon).count()
        if total_uses >= coupon.max_total_uses:
            logger.warning(
                'Coupon %s global usage limit reached concurrently before finalizing order %s',
                coupon.code,
                order.order_number,
            )
            return False

    if coupon.max_uses_per_user is not None:
        user_uses = CouponUsage.objects.filter(coupon=coupon, user_id=order.user_id).count()
        if user_uses >= coupon.max_uses_per_user:
            logger.warning(
                'Coupon %s per-user usage limit reached concurrently for user=%s on order %s',
                coupon.code,
                order.user_id,
                order.order_number,
            )
            return False

    CouponUsage.objects.create(
        coupon=coupon,
        user_id=order.user_id,
        order=order,
        discount_amount=order.discount_amount,
    )
    return True


def _flag_order_for_review(order: Order, reason: str, *, save: bool = True) -> None:
    existing = (order.manual_review_reason or '').strip()
    combined = f'{existing}\n{reason}'.strip() if reason not in existing else existing
    order.requires_manual_review = True
    order.manual_review_reason = combined
    if save:
        order.save(update_fields=['requires_manual_review', 'manual_review_reason', 'updated_at'])


def _compute_order_refund_summary_status(order: Order) -> str:
    """Compute order-level payment status accurately from captured payments and cumulative refunds."""
    settled = list(
        Payment.objects.select_for_update()
        .filter(
            order=order,
            status__in=[
                PaymentStatus.PAID,
                PaymentStatus.PARTIALLY_REFUNDED,
                PaymentStatus.REFUNDED,
            ],
        )
    )
    if not settled:
        return order.payment_status

    total_captured = sum((p.amount for p in settled), Decimal('0.00'))
    total_refunded = sum((p.refunded_amount for p in settled), Decimal('0.00'))
    if total_refunded <= Decimal('0.00'):
        return PaymentStatus.PAID
    if total_refunded < total_captured:
        return PaymentStatus.PARTIALLY_REFUNDED
    return PaymentStatus.REFUNDED


def create_gateway_payment_order(
    user: AbstractBaseUser,
    order_id: uuid.UUID,
    *,
    gateway_adapter: PaymentGatewayAdapter | None = None,
) -> dict[str, Any]:
    """Create or reuse a Razorpay order ID for an eligible, unexpired customer order."""
    adapter = gateway_adapter or get_payment_gateway()
    key_id, mode = adapter.validate_configuration()

    expired_error: str | None = None

    with transaction.atomic():
        order = Order.objects.select_for_update().filter(id=order_id, user=user).first()
        if order is None:
            raise NotFound('Order not found.')

        if (order.payment_method or 'razorpay').lower() != 'razorpay':
            raise ValidationError({'payment_method': 'Online payment initialization is only valid for Razorpay orders.'})

        if order.payment_status in MAX_PAYMENT_EVENT_STATUSES:
            raise ValidationError({'detail': 'Payment has already been completed for this order.'})

        now = timezone.now()
        if (
            order.order_status == OrderStatus.PENDING
            and order.payment_expires_at is not None
            and order.payment_expires_at <= now
        ):
            expire_pending_order(order, now=now)
            expired_error = 'Payment window for this order has expired. Please place a new order.'
        elif order.order_status in {OrderStatus.CANCELLED, OrderStatus.DELIVERED, OrderStatus.FAILED}:
            raise ValidationError({'detail': f'Cannot initialize payment for order in "{order.order_status}" status.'})
        else:
            expected_paise = int((order.total_amount * 100).quantize(Decimal('1')))
            existing_pending = (
                Payment.objects.select_for_update()
                .filter(
                    order=order,
                    gateway=adapter.gateway_name,
                    status=PaymentStatus.PENDING,
                    gateway_order_id__isnull=False,
                )
                .exclude(gateway_order_id='')
                .order_by('-created_at')
                .first()
            )
            if (
                existing_pending is not None
                and existing_pending.amount == order.total_amount
                and existing_pending.currency == 'INR'
            ):
                return {
                    'order_id': str(order.id),
                    'order_number': order.order_number,
                    'payment_id': str(existing_pending.id),
                    'gateway': existing_pending.gateway,
                    'gateway_order_id': existing_pending.gateway_order_id,
                    'amount': expected_paise,
                    'amount_decimal': f'{order.total_amount:.2f}',
                    'currency': existing_pending.currency,
                    'key_id': key_id,
                    'mode': mode,
                    'reused': True,
                }

            result = adapter.create_order(
                amount_decimal=order.total_amount,
                currency='INR',
                receipt=order.order_number,
                notes={
                    'order_id': str(order.id),
                    'order_number': order.order_number,
                },
            )
            if result.amount_paise != expected_paise:
                raise PaymentGatewayError(
                    'GATEWAY_AMOUNT_MISMATCH',
                    'Payment gateway order amount did not match expected order total.',
                    http_status=502,
                )
            if (result.currency or '').upper() != 'INR':
                raise PaymentGatewayError(
                    'GATEWAY_CURRENCY_MISMATCH',
                    'Payment gateway order currency did not match expected INR currency.',
                    http_status=502,
                )

            placeholder = (
                Payment.objects.select_for_update()
                .filter(
                    order=order,
                    gateway=adapter.gateway_name,
                    gateway_order_id__isnull=True,
                    status=PaymentStatus.PENDING,
                )
                .first()
            )
            if placeholder is not None:
                placeholder.gateway_order_id = result.gateway_order_id
                placeholder.amount = order.total_amount
                placeholder.currency = result.currency
                placeholder.gateway_payload = result.safe_payload
                placeholder.save(
                    update_fields=['gateway_order_id', 'amount', 'currency', 'gateway_payload', 'updated_at']
                )
                payment = placeholder
            else:
                payment = Payment.objects.create(
                    order=order,
                    gateway=adapter.gateway_name,
                    gateway_order_id=result.gateway_order_id,
                    amount=order.total_amount,
                    currency=result.currency,
                    status=PaymentStatus.PENDING,
                    gateway_payload=result.safe_payload,
                )

            if order.payment_status == PaymentStatus.FAILED:
                order.payment_status = PaymentStatus.PENDING
                order.save(update_fields=['payment_status', 'updated_at'])

            return {
                'order_id': str(order.id),
                'order_number': order.order_number,
                'payment_id': str(payment.id),
                'gateway': payment.gateway,
                'gateway_order_id': result.gateway_order_id,
                'amount': result.amount_paise,
                'amount_decimal': f'{order.total_amount:.2f}',
                'currency': result.currency,
                'key_id': result.key_id,
                'mode': result.mode,
                'reused': False,
            }

    raise ValidationError({'detail': expired_error or 'Order cannot initialize payment.'})


def verify_gateway_payment(
    user: AbstractBaseUser,
    order_id: uuid.UUID,
    *,
    razorpay_order_id: str,
    razorpay_payment_id: str,
    razorpay_signature: str,
    gateway_adapter: PaymentGatewayAdapter | None = None,
) -> tuple[Order, Payment, bool]:
    """Verify Razorpay signature server-side, prevent double-settlement, and finalize Order safely."""
    adapter = gateway_adapter or get_payment_gateway()
    clean_gw_order = razorpay_order_id.strip()
    clean_gw_payment = razorpay_payment_id.strip()
    clean_sig = razorpay_signature.strip()

    failure_detail: dict[str, str] | None = None
    gateway_conflict: tuple[str, str] | None = None

    with transaction.atomic():
        order = Order.objects.select_for_update().filter(id=order_id, user=user).first()
        if order is None:
            raise NotFound('Order not found.')

        if order.order_status == OrderStatus.CANCELLED:
            raise ValidationError({'detail': 'Cannot verify payment for a cancelled order.'})

        payment = (
            Payment.objects.select_for_update()
            .filter(order=order, gateway=adapter.gateway_name, gateway_order_id=clean_gw_order)
            .first()
        )
        if payment is None:
            raise ValidationError({'razorpay_order_id': 'Gateway order ID does not match this order.'})

        conflicting_payment = (
            Payment.objects.filter(gateway=adapter.gateway_name, gateway_payment_id=clean_gw_payment)
            .exclude(id=payment.id)
            .exists()
        )
        if conflicting_payment:
            raise ValidationError({'razorpay_payment_id': 'Payment ID is already associated with another payment.'})

        is_sig_valid = adapter.verify_payment_signature(
            gateway_order_id=clean_gw_order,
            gateway_payment_id=clean_gw_payment,
            signature=clean_sig,
        )
        if not is_sig_valid:
            if payment.status not in MAX_PAYMENT_EVENT_STATUSES:
                payment.status = PaymentStatus.FAILED
                payment.signature_verified = False
                payment.failure_code = 'SIGNATURE_MISMATCH'
                payment.failure_reason = 'Invalid payment signature.'
                payment.save(
                    update_fields=[
                        'status',
                        'signature_verified',
                        'failure_code',
                        'failure_reason',
                        'updated_at',
                    ]
                )
            if order.payment_status not in MAX_PAYMENT_EVENT_STATUSES:
                order.payment_status = PaymentStatus.FAILED
                order.save(update_fields=['payment_status', 'updated_at'])
            failure_detail = {'razorpay_signature': 'Invalid payment signature.'}
        else:
            if payment.status == PaymentStatus.PAID:
                if payment.gateway_payment_id == clean_gw_payment:
                    return get_hydrated_order(order.id), payment, True
                raise ValidationError(
                    {'razorpay_payment_id': 'Payment attempt has already been verified under a different payment ID.'}
                )

            if payment.amount != order.total_amount or payment.currency != 'INR':
                raise ValidationError({'detail': 'Order amount or currency mismatch.'})

            now = timezone.now()

            # Secondary attempt succeeded after another attempt already settled the order:
            # record the real capture accurately without touching coupons/stock, flag refund review.
            if order.payment_status in MAX_PAYMENT_EVENT_STATUSES:
                payment.gateway_payment_id = clean_gw_payment
                payment.status = PaymentStatus.PAID
                payment.signature_verified = True
                payment.verified_at = now
                payment.failure_code = 'DUPLICATE_ORDER_CAPTURE'
                payment.failure_reason = 'Additional payment attempt captured after order was already settled.'
                payment.gateway_payload = {
                    **(payment.gateway_payload or {}),
                    'verified_payment_id': clean_gw_payment,
                    'duplicate_order_capture': True,
                }
                payment.save(
                    update_fields=[
                        'gateway_payment_id',
                        'status',
                        'signature_verified',
                        'verified_at',
                        'failure_code',
                        'failure_reason',
                        'gateway_payload',
                        'updated_at',
                    ]
                )
                _flag_order_for_review(
                    order,
                    f'Secondary payment {clean_gw_payment} captured after order was already paid; refund required.',
                )
                gateway_conflict = (
                    'DUPLICATE_ORDER_PAYMENT_CAPTURED',
                    'Order was already paid by another payment attempt; duplicate capture logged for refund.',
                )
            else:
                coupon_ok = finalize_coupon_usage_for_order(order)
                reservation_ok = confirm_order_inventory_reservations(order, now=now) if coupon_ok else False

                # Always record genuinely verified capture on Payment and Order so money is never lost.
                payment.gateway_payment_id = clean_gw_payment
                payment.status = PaymentStatus.PAID
                payment.signature_verified = True
                payment.verified_at = now
                payment.failure_code = ''
                payment.failure_reason = ''
                payment.gateway_payload = {
                    **(payment.gateway_payload or {}),
                    'verified_payment_id': clean_gw_payment,
                }
                payment.save(
                    update_fields=[
                        'gateway_payment_id',
                        'status',
                        'signature_verified',
                        'verified_at',
                        'failure_code',
                        'failure_reason',
                        'gateway_payload',
                        'updated_at',
                    ]
                )

                order.payment_status = PaymentStatus.PAID
                if not coupon_ok:
                    _flag_order_for_review(
                        order,
                        f'Captured payment {clean_gw_payment} could not redeem coupon {order.coupon_code}: limit exhausted.',
                        save=False,
                    )
                    order.save(
                        update_fields=['payment_status', 'requires_manual_review', 'manual_review_reason', 'updated_at']
                    )
                    gateway_conflict = (
                        'COUPON_CONFLICT_AFTER_CAPTURE',
                        'Payment captured, but coupon redemption limit was exhausted; order flagged for manual review/refund.',
                    )
                elif not reservation_ok:
                    _flag_order_for_review(
                        order,
                        f'Captured payment {clean_gw_payment} arrived after inventory reservation was released/expired.',
                        save=False,
                    )
                    order.save(
                        update_fields=['payment_status', 'requires_manual_review', 'manual_review_reason', 'updated_at']
                    )
                    gateway_conflict = (
                        'RESERVATION_CONFLICT_AFTER_CAPTURE',
                        'Payment captured after inventory reservation expired/released; order flagged for manual review/refund.',
                    )
                elif order.order_status != OrderStatus.PENDING:
                    _flag_order_for_review(
                        order,
                        f'Captured payment {clean_gw_payment} arrived while order was in "{order.order_status}" status.',
                        save=False,
                    )
                    order.save(
                        update_fields=['payment_status', 'requires_manual_review', 'manual_review_reason', 'updated_at']
                    )
                    gateway_conflict = (
                        'ORDER_STATUS_CONFLICT_AFTER_CAPTURE',
                        f'Payment captured while order was "{order.order_status}"; flagged for manual review.',
                    )
                else:
                    order.order_status = OrderStatus.CONFIRMED
                    order.confirmed_at = order.confirmed_at or now
                    order.save(update_fields=['payment_status', 'order_status', 'confirmed_at', 'updated_at'])
                    return get_hydrated_order(order.id), payment, False

    if gateway_conflict is not None:
        raise PaymentGatewayError(gateway_conflict[0], gateway_conflict[1], http_status=409)
    if failure_detail is not None:
        raise ValidationError(failure_detail)
    raise ValidationError({'detail': 'Payment verification failed.'})


def record_gateway_payment_failure(
    user: AbstractBaseUser,
    order_id: uuid.UUID,
    *,
    razorpay_order_id: str,
    razorpay_payment_id: str = '',
    error_code: str = '',
    error_description: str = '',
    reason: str = '',
    gateway_adapter: PaymentGatewayAdapter | None = None,
) -> tuple[Order, Payment]:
    """Safely record a client-reported Razorpay payment.failed event without downgrading settled orders."""
    adapter = gateway_adapter or get_payment_gateway()
    clean_gw_order = razorpay_order_id.strip()
    clean_gw_payment = razorpay_payment_id.strip()
    clean_code = (error_code or reason or 'GATEWAY_PAYMENT_FAILED').strip()[:100]
    clean_reason = (error_description or reason or 'Payment attempt failed at checkout.').strip()[:500]

    with transaction.atomic():
        order = Order.objects.select_for_update().filter(id=order_id, user=user).first()
        if order is None:
            raise NotFound('Order not found.')

        if order.order_status in {OrderStatus.CANCELLED, OrderStatus.DELIVERED}:
            raise ValidationError({'detail': f'Cannot update payment state for "{order.order_status}" order.'})

        payment = (
            Payment.objects.select_for_update()
            .filter(order=order, gateway=adapter.gateway_name, gateway_order_id=clean_gw_order)
            .first()
        )
        if payment is None:
            raise ValidationError({'razorpay_order_id': 'Gateway order ID does not match this order.'})

        if payment.status in MAX_PAYMENT_EVENT_STATUSES or order.payment_status in MAX_PAYMENT_EVENT_STATUSES:
            return get_hydrated_order(order.id), payment

        if clean_gw_payment:
            conflicting = (
                Payment.objects.filter(gateway=adapter.gateway_name, gateway_payment_id=clean_gw_payment)
                .exclude(id=payment.id)
                .exists()
            )
            if not conflicting:
                payment.gateway_payment_id = clean_gw_payment

        if payment.status != PaymentStatus.AUTHORIZED:
            payment.status = PaymentStatus.FAILED
            payment.failure_code = clean_code
            payment.failure_reason = clean_reason
            payment.gateway_payload = {
                **(payment.gateway_payload or {}),
                'last_client_failure': {
                    'code': clean_code,
                    'description': clean_reason,
                },
            }
            payment.save(
                update_fields=[
                    'gateway_payment_id',
                    'status',
                    'failure_code',
                    'failure_reason',
                    'gateway_payload',
                    'updated_at',
                ]
            )

        if order.payment_status == PaymentStatus.PENDING:
            order.payment_status = PaymentStatus.FAILED
            order.save(update_fields=['payment_status', 'updated_at'])

        return get_hydrated_order(order.id), payment


def _parse_strict_paise(raw_value: Any, *, field_label: str = 'amount') -> tuple[int | None, str | None]:
    """Parse integer paise safely without coercing floats, booleans, missing values, or invalid strings."""
    if raw_value is None:
        return None, f'Missing {field_label} in webhook payload.'
    if isinstance(raw_value, bool) or isinstance(raw_value, float):
        return None, f'Invalid {field_label} format in webhook payload.'
    if isinstance(raw_value, str):
        stripped = raw_value.strip()
        if not stripped or not stripped.isdigit():
            return None, f'Malformed non-numeric {field_label} in webhook payload.'
        parsed = int(stripped)
    elif isinstance(raw_value, int):
        parsed = raw_value
    else:
        return None, f'Malformed {field_label} in webhook payload.'

    if parsed <= 0:
        return None, f'Webhook {field_label} must be greater than zero.'
    return parsed, None


def _extract_webhook_entities(payload: dict[str, Any]) -> dict[str, Any]:
    """Extract gateway entity IDs, strict integer paise amount, and explicit currency without unsafe defaults."""
    event_type = str(payload.get('event') or '').strip()
    nested = payload.get('payload') if isinstance(payload.get('payload'), dict) else {}

    payment_entity = (
        nested['payment']['entity']
        if isinstance(nested.get('payment'), dict) and isinstance(nested['payment'].get('entity'), dict)
        else {}
    )
    order_entity = (
        nested['order']['entity']
        if isinstance(nested.get('order'), dict) and isinstance(nested['order'].get('entity'), dict)
        else {}
    )
    refund_entity = (
        nested['refund']['entity']
        if isinstance(nested.get('refund'), dict) and isinstance(nested['refund'].get('entity'), dict)
        else {}
    )

    gw_order_id = payment_entity.get('order_id') or order_entity.get('id') or refund_entity.get('order_id')
    gw_payment_id = payment_entity.get('id') or refund_entity.get('payment_id')
    gw_refund_id = refund_entity.get('id')

    if event_type.startswith('refund.'):
        raw_amount = refund_entity.get('amount')
        raw_currency = refund_entity.get('currency') if refund_entity.get('currency') is not None else payment_entity.get('currency')
    elif event_type == 'order.paid' and not payment_entity:
        raw_amount = order_entity.get('amount_paid') if 'amount_paid' in order_entity else order_entity.get('amount')
        raw_currency = order_entity.get('currency')
    else:
        raw_amount = payment_entity.get('amount')
        raw_currency = payment_entity.get('currency') if payment_entity.get('currency') is not None else order_entity.get('currency')

    amount_paise, amount_error = _parse_strict_paise(raw_amount)
    currency = str(raw_currency).strip().upper() if raw_currency is not None else ''

    safe_meta = {
        'event': event_type,
        'gateway_order_id': gw_order_id,
        'gateway_payment_id': gw_payment_id,
        'refund_id': gw_refund_id,
        'amount': raw_amount if isinstance(raw_amount, (int, str)) else str(raw_amount),
        'currency': currency,
        'status': payment_entity.get('status') or order_entity.get('status') or refund_entity.get('status'),
        'error_code': payment_entity.get('error_code'),
        'error_description': payment_entity.get('error_description'),
    }
    return {
        'event_type': event_type,
        'gw_order_id': str(gw_order_id).strip() if gw_order_id else None,
        'gw_payment_id': str(gw_payment_id).strip() if gw_payment_id else None,
        'gw_refund_id': str(gw_refund_id).strip() if gw_refund_id else None,
        'amount_paise': amount_paise,
        'amount_error': amount_error,
        'currency': currency,
        'refund_reason': str(refund_entity.get('notes', {}).get('reason', '') if isinstance(refund_entity.get('notes'), dict) else '').strip(),
        'safe_meta': safe_meta,
    }


def process_razorpay_webhook(
    *,
    raw_body: bytes,
    signature: str | None,
    event_id_header: str | None = None,
    gateway_adapter: PaymentGatewayAdapter | None = None,
) -> dict[str, Any]:
    """Verify webhook HMAC signature, strictly check amount/currency, handle retries/refunds safely."""
    adapter = gateway_adapter or get_payment_gateway()

    if not signature:
        raise PaymentGatewayError('WEBHOOK_SIGNATURE_MISSING', 'Missing webhook signature header.', http_status=400)

    if not adapter.verify_webhook_signature(raw_body=raw_body, signature=signature):
        raise PaymentGatewayError('WEBHOOK_SIGNATURE_INVALID', 'Invalid webhook signature.', http_status=400)

    try:
        payload = json.loads(raw_body.decode('utf-8'))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ValidationError({'detail': 'Invalid webhook JSON payload.'}) from exc

    if not isinstance(payload, dict):
        raise ValidationError({'detail': 'Webhook payload must be a JSON object.'})

    event_type = str(payload.get('event') or '').strip()
    if not event_type:
        raise ValidationError({'detail': 'Webhook payload missing event type.'})

    clean_event_id = (event_id_header or '').strip() or str(payload.get('event_id') or '').strip()
    if not clean_event_id:
        clean_event_id = f'sha256:{hashlib.sha256(raw_body).hexdigest()}'

    parsed = _extract_webhook_entities(payload)
    gw_order_id = parsed['gw_order_id']
    gw_payment_id = parsed['gw_payment_id']
    gw_refund_id = parsed['gw_refund_id']
    amount_paise = parsed['amount_paise']
    amount_error = parsed['amount_error']
    currency = parsed['currency']
    safe_meta = parsed['safe_meta']

    validation_failure_msg: str | None = None

    with transaction.atomic():
        existing = (
            PaymentWebhookEvent.objects.select_for_update()
            .filter(gateway=adapter.gateway_name, event_id=clean_event_id)
            .first()
        )
        if existing is not None and existing.processing_status in {
            WebhookProcessingStatus.PROCESSED,
            WebhookProcessingStatus.IGNORED,
        }:
            return {
                'status': 'duplicate',
                'event_id': clean_event_id,
                'event_type': event_type,
                'duplicate': True,
            }

        try:
            with transaction.atomic():
                event_row = existing or PaymentWebhookEvent.objects.create(
                    gateway=adapter.gateway_name,
                    event_id=clean_event_id,
                    event_type=event_type,
                    processing_status=WebhookProcessingStatus.RECEIVED,
                    safe_metadata=safe_meta,
                )
        except IntegrityError:
            return {
                'status': 'duplicate',
                'event_id': clean_event_id,
                'event_type': event_type,
                'duplicate': True,
            }

        if existing is not None:
            event_row.safe_metadata = safe_meta
            event_row.processing_status = WebhookProcessingStatus.RECEIVED
            event_row.error_message = ''

        payment: Payment | None = None
        if gw_order_id:
            payment = (
                Payment.objects.select_for_update()
                .filter(gateway=adapter.gateway_name, gateway_order_id=gw_order_id)
                .first()
            )
        if payment is None and gw_payment_id:
            payment = (
                Payment.objects.select_for_update()
                .filter(gateway=adapter.gateway_name, gateway_payment_id=gw_payment_id)
                .first()
            )

        now = timezone.now()
        if payment is None:
            event_row.processing_status = WebhookProcessingStatus.IGNORED
            event_row.processed_at = now
            event_row.error_message = 'No matching payment record found.'
            event_row.save(update_fields=['safe_metadata', 'processing_status', 'processed_at', 'error_message'])
            return {
                'status': 'ignored',
                'event_id': clean_event_id,
                'event_type': event_type,
                'duplicate': False,
            }

        order = Order.objects.select_for_update().get(id=payment.order_id)
        event_row.order = order
        event_row.payment = payment
        expected_paise = int((order.total_amount * 100).quantize(Decimal('1')))
        response_extra: dict[str, Any] = {}

        if event_type in {'payment.captured', 'order.paid'}:
            if amount_error:
                validation_failure_msg = amount_error
            elif currency != 'INR':
                validation_failure_msg = f'Invalid webhook currency "{currency or "<missing>"}"; expected "INR".'
            elif amount_paise != expected_paise:
                validation_failure_msg = (
                    f'Webhook amount mismatch: received {amount_paise} paise, expected {expected_paise} paise.'
                )
            elif gw_payment_id and Payment.objects.filter(
                gateway=adapter.gateway_name, gateway_payment_id=gw_payment_id
            ).exclude(id=payment.id).exists():
                validation_failure_msg = 'Payment ID is already associated with another payment record.'

            if validation_failure_msg is not None:
                event_row.processing_status = WebhookProcessingStatus.FAILED
                event_row.processed_at = now
                event_row.error_message = validation_failure_msg
                event_row.save(
                    update_fields=['order', 'payment', 'safe_metadata', 'processing_status', 'processed_at', 'error_message']
                )
            elif payment.status == PaymentStatus.PAID and (not gw_payment_id or payment.gateway_payment_id == gw_payment_id):
                event_row.processing_status = WebhookProcessingStatus.IGNORED
                event_row.processed_at = now
                event_row.save(update_fields=['order', 'payment', 'safe_metadata', 'processing_status', 'processed_at'])
                return {'status': 'ignored', 'event_id': clean_event_id, 'event_type': event_type, 'duplicate': False}
            elif order.payment_status in MAX_PAYMENT_EVENT_STATUSES:
                # Delayed or secondary attempt capture after another payment already settled this order.
                if gw_payment_id:
                    payment.gateway_payment_id = gw_payment_id
                payment.status = PaymentStatus.PAID
                payment.signature_verified = True
                payment.verified_at = payment.verified_at or now
                payment.failure_code = 'DUPLICATE_ORDER_CAPTURE'
                payment.failure_reason = 'Captured on secondary payment attempt after order settlement.'
                payment.save(
                    update_fields=[
                        'gateway_payment_id',
                        'status',
                        'signature_verified',
                        'verified_at',
                        'failure_code',
                        'failure_reason',
                        'updated_at',
                    ]
                )
                _flag_order_for_review(
                    order,
                    f'Secondary webhook capture {gw_payment_id or payment.gateway_order_id} after settlement; refund needed.',
                )
                event_row.processing_status = WebhookProcessingStatus.PROCESSED
                response_extra = {'duplicate_capture': True, 'requires_manual_review': True}
            else:
                if gw_payment_id:
                    payment.gateway_payment_id = gw_payment_id
                payment.status = PaymentStatus.PAID
                payment.signature_verified = True
                payment.verified_at = payment.verified_at or now
                payment.failure_code = ''
                payment.failure_reason = ''
                payment.save(
                    update_fields=[
                        'gateway_payment_id',
                        'status',
                        'signature_verified',
                        'verified_at',
                        'failure_code',
                        'failure_reason',
                        'updated_at',
                    ]
                )

                order.payment_status = PaymentStatus.PAID

                if order.order_status == OrderStatus.CANCELLED:
                    _flag_order_for_review(
                        order,
                        f'Payment {gw_payment_id or payment.gateway_order_id} captured on cancelled order; refund needed.',
                        save=False,
                    )
                    order.save(
                        update_fields=['payment_status', 'requires_manual_review', 'manual_review_reason', 'updated_at']
                    )
                    event_row.processing_status = WebhookProcessingStatus.PROCESSED
                    response_extra = {'requires_manual_review': True}
                else:
                    coupon_ok = finalize_coupon_usage_for_order(order)
                    reservation_ok = confirm_order_inventory_reservations(order, now=now) if coupon_ok else False

                    if not coupon_ok:
                        _flag_order_for_review(
                            order,
                            f'Captured webhook payment {gw_payment_id or payment.gateway_order_id} could not redeem coupon {order.coupon_code}: limit exhausted.',
                            save=False,
                        )
                        order.save(
                            update_fields=['payment_status', 'requires_manual_review', 'manual_review_reason', 'updated_at']
                        )
                        event_row.processing_status = WebhookProcessingStatus.PROCESSED
                        event_row.error_message = 'Coupon limit exhausted concurrently after payment capture.'
                        response_extra = {'requires_manual_review': True, 'reconciliation_reason': 'coupon_limit_exhausted'}
                    elif not reservation_ok:
                        _flag_order_for_review(
                            order,
                            f'Captured webhook payment {gw_payment_id or payment.gateway_order_id} arrived after inventory reservation released/expired.',
                            save=False,
                        )
                        order.save(
                            update_fields=['payment_status', 'requires_manual_review', 'manual_review_reason', 'updated_at']
                        )
                        event_row.processing_status = WebhookProcessingStatus.PROCESSED
                        event_row.error_message = 'Inventory reservation already released/expired before capture.'
                        response_extra = {'requires_manual_review': True, 'reconciliation_reason': 'reservation_released'}
                    elif order.order_status != OrderStatus.PENDING:
                        _flag_order_for_review(
                            order,
                            f'Captured webhook payment {gw_payment_id or payment.gateway_order_id} arrived while order was in "{order.order_status}" status.',
                            save=False,
                        )
                        order.save(
                            update_fields=['payment_status', 'requires_manual_review', 'manual_review_reason', 'updated_at']
                        )
                        event_row.processing_status = WebhookProcessingStatus.PROCESSED
                        event_row.error_message = f'Payment captured while order was in "{order.order_status}" status.'
                        response_extra = {'requires_manual_review': True, 'reconciliation_reason': 'order_status_conflict'}
                    else:
                        order.order_status = OrderStatus.CONFIRMED
                        order.confirmed_at = order.confirmed_at or now
                        order.save(update_fields=['payment_status', 'order_status', 'confirmed_at', 'updated_at'])
                        event_row.processing_status = WebhookProcessingStatus.PROCESSED

        elif event_type == 'payment.authorized':
            if payment.status == PaymentStatus.PENDING and order.payment_status not in MAX_PAYMENT_EVENT_STATUSES:
                if gw_payment_id:
                    payment.gateway_payment_id = gw_payment_id
                payment.status = PaymentStatus.AUTHORIZED
                payment.save(update_fields=['gateway_payment_id', 'status', 'updated_at'])
                if order.payment_status == PaymentStatus.PENDING:
                    order.payment_status = PaymentStatus.AUTHORIZED
                    order.save(update_fields=['payment_status', 'updated_at'])
                event_row.processing_status = WebhookProcessingStatus.PROCESSED
            else:
                event_row.processing_status = WebhookProcessingStatus.IGNORED

        elif event_type == 'payment.failed':
            if payment.status in MAX_PAYMENT_EVENT_STATUSES:
                event_row.processing_status = WebhookProcessingStatus.IGNORED
            else:
                if gw_payment_id:
                    payment.gateway_payment_id = gw_payment_id
                payment.status = PaymentStatus.FAILED
                payment.failure_code = str(safe_meta.get('error_code') or 'GATEWAY_FAILED')[:100]
                payment.failure_reason = str(safe_meta.get('error_description') or 'Payment failed at gateway.')
                payment.save(update_fields=['gateway_payment_id', 'status', 'failure_code', 'failure_reason', 'updated_at'])
                if order.payment_status not in MAX_PAYMENT_EVENT_STATUSES and order.payment_status != PaymentStatus.AUTHORIZED:
                    order.payment_status = PaymentStatus.FAILED
                    order.save(update_fields=['payment_status', 'updated_at'])
                # Note: if Order was already settled by another attempt, payment_failed logs FAILED on that
                # older attempt while leaving Order.payment_status PAID.
                event_row.processing_status = (
                    WebhookProcessingStatus.IGNORED
                    if order.payment_status in MAX_PAYMENT_EVENT_STATUSES
                    else WebhookProcessingStatus.PROCESSED
                )

        elif event_type == 'refund.processed':
            if amount_error:
                validation_failure_msg = amount_error
            elif currency != 'INR':
                validation_failure_msg = f'Invalid refund currency "{currency or "<missing>"}"; expected "INR".'
            elif not gw_refund_id:
                validation_failure_msg = 'Missing refund entity id in refund webhook payload.'

            if validation_failure_msg is not None:
                event_row.processing_status = WebhookProcessingStatus.FAILED
                event_row.processed_at = now
                event_row.error_message = validation_failure_msg
                event_row.save(
                    update_fields=['order', 'payment', 'safe_metadata', 'processing_status', 'processed_at', 'error_message']
                )
            elif payment.status not in {PaymentStatus.PAID, PaymentStatus.PARTIALLY_REFUNDED}:
                event_row.processing_status = WebhookProcessingStatus.IGNORED
            elif Refund.objects.filter(gateway=adapter.gateway_name, gateway_refund_id=gw_refund_id).exists():
                event_row.processing_status = WebhookProcessingStatus.IGNORED
            else:
                assert amount_paise is not None
                captured_paise = int((payment.amount * 100).quantize(Decimal('1')))
                already_refunded_paise = int((payment.refunded_amount * 100).quantize(Decimal('1')))
                new_refunded_paise = already_refunded_paise + amount_paise
                if new_refunded_paise > captured_paise:
                    validation_failure_msg = (
                        f'Cumulative refund ({new_refunded_paise} paise) exceeds captured amount ({captured_paise} paise).'
                    )
                    event_row.processing_status = WebhookProcessingStatus.FAILED
                    event_row.processed_at = now
                    event_row.error_message = validation_failure_msg
                    event_row.save(
                        update_fields=['order', 'payment', 'safe_metadata', 'processing_status', 'processed_at', 'error_message']
                    )
                else:
                    refund_decimal = (Decimal(amount_paise) / Decimal('100')).quantize(Decimal('0.01'))
                    Refund.objects.create(
                        order=order,
                        payment=payment,
                        gateway=adapter.gateway_name,
                        gateway_refund_id=gw_refund_id,
                        amount=refund_decimal,
                        currency='INR',
                        status='processed',
                        reason=parsed['refund_reason'],
                        processed_at=now,
                    )
                    payment.refunded_amount = (payment.refunded_amount + refund_decimal).quantize(Decimal('0.01'))
                    payment.status = (
                        PaymentStatus.PARTIALLY_REFUNDED
                        if new_refunded_paise < captured_paise
                        else PaymentStatus.REFUNDED
                    )
                    payment.save(update_fields=['refunded_amount', 'status', 'updated_at'])

                    order.payment_status = _compute_order_refund_summary_status(order)
                    order.save(update_fields=['payment_status', 'updated_at'])
                    event_row.processing_status = WebhookProcessingStatus.PROCESSED
        else:
            event_row.processing_status = WebhookProcessingStatus.IGNORED

        if validation_failure_msg is None:
            event_row.processed_at = now
            event_row.save(
                update_fields=['order', 'payment', 'safe_metadata', 'processing_status', 'processed_at', 'error_message']
            )
            return {
                'status': event_row.processing_status,
                'event_id': clean_event_id,
                'event_type': event_type,
                'duplicate': False,
                **response_extra,
            }

    raise ValidationError({'detail': validation_failure_msg})
