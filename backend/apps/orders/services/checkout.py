"""Checkout validation, inventory reservation, order creation, snapshots, cancellation, and status services."""
from datetime import timedelta
from decimal import Decimal
import secrets
from typing import Any
import uuid

from django.conf import settings
from django.contrib.auth.base_user import AbstractBaseUser
from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from apps.cart.models import Cart, CartItem, Coupon, CouponUsage
from apps.cart.serializers import select_primary_image
from apps.cart.services import (
    DEFAULT_SHIPPING_FEE,
    FREE_DELIVERY_THRESHOLD,
    ZERO,
    calculate_shipping_fee,
    evaluate_coupon_for_subtotal,
    quantize_money,
    validate_product_for_cart,
)
from apps.products.models import Product
from apps.stores.models import ServiceablePincode, Store

from ..models import (
    Address,
    InventoryReservation,
    Order,
    OrderItem,
    OrderStatus,
    Payment,
    PaymentStatus,
    ReservationStatus,
)

ALLOWED_PAYMENT_METHODS = {'razorpay', 'cod'}

VALID_ORDER_TRANSITIONS: dict[str, set[str]] = {
    OrderStatus.PENDING: {OrderStatus.CONFIRMED, OrderStatus.CANCELLED, OrderStatus.FAILED},
    OrderStatus.CONFIRMED: {OrderStatus.PROCESSING, OrderStatus.CANCELLED},
    OrderStatus.PROCESSING: {OrderStatus.SHIPPED, OrderStatus.OUT_FOR_DELIVERY, OrderStatus.CANCELLED},
    OrderStatus.SHIPPED: {OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED},
    OrderStatus.OUT_FOR_DELIVERY: {OrderStatus.DELIVERED},
    OrderStatus.DELIVERED: set(),
    OrderStatus.CANCELLED: set(),
    OrderStatus.FAILED: set(),
}

CUSTOMER_CANCELLABLE_STATUSES = {
    OrderStatus.PENDING,
    OrderStatus.CONFIRMED,
    OrderStatus.PROCESSING,
}

PAY_REQUIRED_OPERATIONAL_STATUSES = {
    OrderStatus.CONFIRMED,
    OrderStatus.PROCESSING,
    OrderStatus.SHIPPED,
    OrderStatus.OUT_FOR_DELIVERY,
    OrderStatus.DELIVERED,
}


def get_hydrated_order(order_id: uuid.UUID) -> Order:
    """Fetch Order with prefetched items, store, addresses, coupon, payments, reservations, and refunds."""
    return (
        Order.objects.select_related('user', 'store', 'shipping_address', 'billing_address', 'coupon')
        .prefetch_related('items', 'payments', 'refunds', 'inventory_reservations')
        .get(id=order_id)
    )


def _generate_order_number() -> str:
    stamp = timezone.localtime(timezone.now()).strftime('%Y%m%d%H%M%S')
    suffix = secrets.token_hex(3).upper()
    return f'ORD-{stamp}-{suffix}'


def _resolve_owned_address(user: AbstractBaseUser, address_id: uuid.UUID | None, *, field_name: str) -> Address:
    if address_id is None:
        default_addr = Address.objects.filter(user=user, is_default=True).first()
        if default_addr is None:
            raise ValidationError({field_name: 'Please select a delivery address.'})
        return default_addr

    address = Address.objects.filter(id=address_id, user=user).first()
    if address is None:
        raise ValidationError({field_name: 'Selected address was not found.'})
    return address


def _resolve_checkout_store_and_cart(
    user: AbstractBaseUser,
    *,
    raw_store_id: int | None,
    shipping_address: Address,
    for_update: bool = False,
) -> tuple[Store, Cart | None]:
    """Resolve active Store, enforce pincode serviceability when configured, and locate active Cart."""
    store: Store | None = None
    if raw_store_id is not None:
        store = Store.objects.filter(id=raw_store_id, is_active=True).first()
        if store is None:
            raise ValidationError({'store_id': 'Selected store was not found or is inactive.'})
    else:
        active_stores_qs = Store.objects.filter(is_active=True).order_by('id')
        active_count = active_stores_qs.count()

        if active_count == 0:
            raise ValidationError(
                {'store_id': 'No active fulfillment store is currently available. Please contact store administration.'}
            )

        if active_count == 1:
            # Single active fulfillment store: automatically selected (CHOCOCANDY operates from one physical shop in Davangere, Karnataka).
            store = active_stores_qs.first()
        else:
            # Multiple active stores: no arbitrary selection without cart scope or unambiguous pincode match.
            scoped_cart = (
                Cart.objects.select_related('store')
                .filter(user=user, store__isnull=False, store__is_active=True, items__isnull=False)
                .distinct()
                .first()
            )
            if scoped_cart is not None and scoped_cart.store is not None:
                store = scoped_cart.store
            else:
                matching_pins = list(
                    ServiceablePincode.objects.select_related('store')
                    .filter(pincode=shipping_address.pincode, is_active=True, store__is_active=True)
                    .order_by('store_id')
                )
                unique_matched_stores = {p.store_id: p.store for p in matching_pins}
                if len(unique_matched_stores) == 1:
                    store = next(iter(unique_matched_stores.values()))
                else:
                    raise ValidationError({'store_id': 'Please select an active fulfillment store.'})

    if ServiceablePincode.objects.filter(store=store).exists():
        serviceable = ServiceablePincode.objects.filter(
            store=store,
            pincode=shipping_address.pincode,
            is_active=True,
        ).exists()
        if not serviceable:
            raise ValidationError(
                {
                    'address_id': (
                        f'Pincode {shipping_address.pincode} is not currently serviceable by {store.name}.'
                    )
                }
            )

    cart_qs = Cart.objects.select_for_update() if for_update else Cart.objects
    store_cart = cart_qs.filter(user=user, store=store).first()
    if store_cart is not None and store_cart.items.exists():
        return store, store_cart

    default_cart = cart_qs.filter(user=user, store__isnull=True).first()
    if default_cart is not None and default_cart.items.exists():
        return store, default_cart

    return store, None


def _evaluate_checkout_cart_items(
    cart: Cart | None,
    user: AbstractBaseUser,
    *,
    lock_products: bool = False,
) -> tuple[list[tuple[CartItem, Product, Decimal]], Decimal, Decimal, Coupon | None, Decimal, Decimal]:
    if cart is None:
        raise ValidationError({'cart': 'Your cart is empty.'})

    item_qs = CartItem.objects.select_for_update() if lock_products else CartItem.objects
    cart_items = list(item_qs.filter(cart=cart).order_by('product_id', 'created_at'))
    if not cart_items:
        raise ValidationError({'cart': 'Your cart is empty.'})

    sorted_product_ids = sorted({item.product_id for item in cart_items})
    prod_qs = Product.objects
    if lock_products:
        # Acquire Product locks in strict ascending UUID order across transactions to avoid deadlocks.
        prod_qs = prod_qs.select_for_update(of=('self',))
    products_by_id = {
        product.id: product
        for product in prod_qs.select_related('category')
        .prefetch_related('images')
        .filter(id__in=sorted_product_ids)
        .order_by('id')
    }

    evaluated_lines: list[tuple[CartItem, Product, Decimal]] = []
    subtotal = ZERO
    for item in cart_items:
        product = products_by_id.get(item.product_id)
        validate_product_for_cart(product, item.quantity)
        assert product is not None
        line_total = quantize_money(product.price * item.quantity)
        subtotal += line_total
        evaluated_lines.append((item, product, line_total))

    subtotal = quantize_money(subtotal)
    shipping_charge = calculate_shipping_fee(subtotal, len(evaluated_lines))
    discount_amount = ZERO
    coupon: Coupon | None = None

    if cart.coupon_id is not None:
        coupon_qs = Coupon.objects.select_for_update() if lock_products else Coupon.objects
        coupon = coupon_qs.filter(id=cart.coupon_id).first()
        evaluation = evaluate_coupon_for_subtotal(coupon, user, subtotal)
        if not evaluation.valid:
            raise ValidationError({'coupon': evaluation.error})
        discount_amount = evaluation.discount_amount

    total_amount = max(ZERO, quantize_money(subtotal + shipping_charge - discount_amount))
    return evaluated_lines, subtotal, shipping_charge, coupon, discount_amount, total_amount


def reserve_inventory_for_order(
    order: Order,
    evaluated_lines: list[tuple[CartItem, Product, Decimal]],
    *,
    is_confirmed_immediately: bool,
    now=None,
) -> list[InventoryReservation]:
    """Atomically reserve finite stock for an order inside an active transaction."""
    current_time = now or timezone.now()
    reservations: list[InventoryReservation] = []

    for cart_item, product, _ in sorted(evaluated_lines, key=lambda entry: entry[1].id):
        if product.stock_quantity is None:
            # Untracked catalog items rely on is_available and MAX_UNTRACKED_STOCK_ORDER_QTY.
            continue

        if InventoryReservation.objects.filter(order=order, product=product).exists():
            continue

        updated = Product.objects.filter(
            id=product.id,
            stock_quantity__gte=cart_item.quantity,
        ).update(stock_quantity=F('stock_quantity') - cart_item.quantity)
        if updated != 1:
            raise ValidationError(
                {'cart': f'Insufficient available stock for "{product.name}".'}
            )

        reservation = InventoryReservation.objects.create(
            order=order,
            product=product,
            reserved_quantity=cart_item.quantity,
            status=ReservationStatus.CONFIRMED if is_confirmed_immediately else ReservationStatus.RESERVED,
            expires_at=None if is_confirmed_immediately else order.payment_expires_at,
            confirmed_at=current_time if is_confirmed_immediately else None,
        )
        reservations.append(reservation)

    return reservations


def confirm_order_inventory_reservations(order: Order, *, now=None) -> bool:
    """Confirm pending inventory reservations upon payment verification without double-decrementing."""
    current_time = now or timezone.now()
    reservations = list(
        InventoryReservation.objects.select_for_update()
        .filter(order=order)
        .order_by('product_id')
    )
    if not reservations:
        return True

    if any(res.status == ReservationStatus.RELEASED for res in reservations):
        # Reservation was already released (e.g., expired or cancelled order); do not silently oversell.
        return False

    for res in reservations:
        if res.status == ReservationStatus.RESERVED:
            res.status = ReservationStatus.CONFIRMED
            res.confirmed_at = res.confirmed_at or current_time
            res.expires_at = None
            res.save(update_fields=['status', 'confirmed_at', 'expires_at'])
    return True


def release_order_inventory_reservations(order: Order, *, reason: str, now=None) -> int:
    """Atomically release finite inventory reservations at most once per order."""
    current_time = now or timezone.now()
    active_reservations = list(
        InventoryReservation.objects.select_for_update()
        .filter(
            order=order,
            status__in=[ReservationStatus.RESERVED, ReservationStatus.CONFIRMED],
        )
        .order_by('product_id')
    )
    if not active_reservations:
        return 0

    product_ids = sorted({res.product_id for res in active_reservations if res.product_id is not None})
    if product_ids:
        list(Product.objects.select_for_update().filter(id__in=product_ids).order_by('id'))

    released_count = 0
    for res in active_reservations:
        if res.product_id is not None:
            Product.objects.filter(
                id=res.product_id,
                stock_quantity__isnull=False,
            ).update(stock_quantity=F('stock_quantity') + res.reserved_quantity)
        res.status = ReservationStatus.RELEASED
        res.released_at = current_time
        res.release_reason = reason[:64]
        res.expires_at = None
        res.save(update_fields=['status', 'released_at', 'release_reason', 'expires_at'])
        released_count += 1
    return released_count


def expire_pending_order(order: Order, *, reason: str = 'payment_expired', now=None) -> bool:
    """Transition an expired unpaid Razorpay order to FAILED and release its inventory reservation once."""
    current_time = now or timezone.now()
    if (
        order.order_status != OrderStatus.PENDING
        or order.payment_status not in {PaymentStatus.PENDING, PaymentStatus.FAILED}
        or order.payment_expires_at is None
        or order.payment_expires_at > current_time
    ):
        return False

    order.order_status = OrderStatus.FAILED
    order.payment_status = PaymentStatus.FAILED
    if not order.cancellation_reason:
        order.cancellation_reason = 'Payment window expired before confirmation.'
    order.save(update_fields=['order_status', 'payment_status', 'cancellation_reason', 'updated_at'])

    Payment.objects.filter(order=order, status=PaymentStatus.PENDING).update(
        status=PaymentStatus.FAILED,
        failure_code='PAYMENT_EXPIRED',
        failure_reason='Order payment window expired before confirmation.',
        updated_at=current_time,
    )
    release_order_inventory_reservations(order, reason=reason, now=current_time)
    CouponUsage.objects.filter(order=order).delete()
    return True


def release_expired_pending_orders(*, limit: int = 200, now=None) -> int:
    """Sweep and release expired pending payment reservations safely across concurrent workers."""
    current_time = now or timezone.now()
    candidate_ids = list(
        Order.objects.filter(
            order_status=OrderStatus.PENDING,
            payment_status__in=[PaymentStatus.PENDING, PaymentStatus.FAILED],
            payment_expires_at__isnull=False,
            payment_expires_at__lte=current_time,
        )
        .order_by('payment_expires_at')
        .values_list('id', flat=True)[:limit]
    )
    expired_count = 0
    for order_id in candidate_ids:
        with transaction.atomic():
            locked = (
                Order.objects.select_for_update(skip_locked=True)
                .filter(id=order_id)
                .first()
            )
            if locked is not None and expire_pending_order(locked, now=current_time):
                expired_count += 1
    return expired_count


def validate_checkout(
    user: AbstractBaseUser,
    *,
    address_id: uuid.UUID | None = None,
    billing_address_id: uuid.UUID | None = None,
    store_id: int | None = None,
) -> dict[str, Any]:
    """Perform complete read-only checkout validation without creating orders or coupon usages."""
    shipping_address = _resolve_owned_address(user, address_id, field_name='address_id')
    billing_address = (
        _resolve_owned_address(user, billing_address_id, field_name='billing_address_id')
        if billing_address_id is not None
        else shipping_address
    )
    store, cart = _resolve_checkout_store_and_cart(
        user,
        raw_store_id=store_id,
        shipping_address=shipping_address,
        for_update=False,
    )
    lines, subtotal, shipping_charge, coupon, discount_amount, total_amount = _evaluate_checkout_cart_items(
        cart,
        user,
        lock_products=False,
    )

    serviceability_configured = ServiceablePincode.objects.filter(store=store).exists()
    pincode_serviceable = (
        ServiceablePincode.objects.filter(
            store=store,
            pincode=shipping_address.pincode,
            is_active=True,
        ).exists()
        if serviceability_configured
        else True
    )

    total_quantity = sum(item.quantity for item, _, _ in lines)
    return {
        'valid': True,
        'shipping_address': shipping_address.to_snapshot(),
        'billing_address': billing_address.to_snapshot(),
        'store': {
            'id': store.id,
            'name': store.name,
            'slug': store.slug,
            'city': store.city,
            'state': store.state,
            'pincode': store.pincode,
        },
        'pincode_serviceable': pincode_serviceable,
        'coupon': (
            {
                'id': str(coupon.id),
                'code': coupon.code,
                'discount_type': coupon.discount_type,
                'discount_value': f'{coupon.discount_value:.2f}',
            }
            if coupon is not None
            else None
        ),
        'items': [
            {
                'product_id': str(product.id),
                'product_name': product.name,
                'product_slug': product.slug,
                'product_sku': product.sku,
                'quantity': item.quantity,
                'unit_price': f'{quantize_money(product.price):.2f}',
                'line_total': f'{line_total:.2f}',
            }
            for item, product, line_total in lines
        ],
        'summary': {
            'item_count': len(lines),
            'total_quantity': total_quantity,
            'subtotal': f'{subtotal:.2f}',
            'shipping_charge': f'{shipping_charge:.2f}',
            'discount_amount': f'{discount_amount:.2f}',
            'total_amount': f'{total_amount:.2f}',
            'currency': 'INR',
            'free_delivery_threshold': f'{FREE_DELIVERY_THRESHOLD:.2f}',
            'is_free_delivery': shipping_charge == ZERO and len(lines) > 0 and subtotal > FREE_DELIVERY_THRESHOLD,
        },
    }


def create_order_from_cart(
    user: AbstractBaseUser,
    *,
    address_id: uuid.UUID | None = None,
    billing_address_id: uuid.UUID | None = None,
    store_id: int | None = None,
    payment_method: str = 'razorpay',
    idempotency_key: str | None = None,
    notes: str | None = None,
) -> tuple[Order, bool]:
    """Create Order, OrderItem snapshots, address snapshot, InventoryReservation, and initial Payment atomically."""
    normalized_method = (payment_method or 'razorpay').strip().lower()
    if normalized_method not in ALLOWED_PAYMENT_METHODS:
        raise ValidationError(
            {
                'payment_method': (
                    f'Unsupported payment method "{normalized_method}". '
                    f'Choose one of: {", ".join(sorted(ALLOWED_PAYMENT_METHODS))}.'
                )
            }
        )

    clean_key = (idempotency_key or '').strip() or None

    with transaction.atomic():
        if clean_key is not None:
            existing = Order.objects.select_for_update().filter(user=user, idempotency_key=clean_key).first()
            if existing is not None:
                return get_hydrated_order(existing.id), True

        shipping_address = _resolve_owned_address(user, address_id, field_name='address_id')
        billing_address = (
            _resolve_owned_address(user, billing_address_id, field_name='billing_address_id')
            if billing_address_id is not None
            else shipping_address
        )
        store, cart = _resolve_checkout_store_and_cart(
            user,
            raw_store_id=store_id,
            shipping_address=shipping_address,
            for_update=True,
        )
        lines, subtotal, shipping_charge, coupon, discount_amount, total_amount = _evaluate_checkout_cart_items(
            cart,
            user,
            lock_products=True,
        )

        now = timezone.now()
        is_cod = normalized_method == 'cod'
        initial_status = OrderStatus.CONFIRMED if is_cod else OrderStatus.PENDING
        confirmed_at = now if is_cod else None
        expiry_minutes = max(1, int(getattr(settings, 'ORDER_PAYMENT_EXPIRY_MINUTES', 15)))
        payment_expires_at = None if is_cod else now + timedelta(minutes=expiry_minutes)

        try:
            with transaction.atomic():
                order = Order.objects.create(
                    order_number=_generate_order_number(),
                    user=user,
                    store=store,
                    store_name_snapshot=store.name,
                    shipping_address=shipping_address,
                    billing_address=billing_address,
                    shipping_address_snapshot=shipping_address.to_snapshot(),
                    billing_address_snapshot=billing_address.to_snapshot(),
                    coupon=coupon,
                    coupon_code=coupon.code if coupon is not None else None,
                    subtotal=subtotal,
                    shipping_charge=shipping_charge,
                    discount_amount=discount_amount,
                    total_amount=total_amount,
                    order_status=initial_status,
                    payment_status=PaymentStatus.PENDING,
                    payment_method=normalized_method,
                    idempotency_key=clean_key,
                    notes=(notes or '').strip() or None,
                    payment_expires_at=payment_expires_at,
                    confirmed_at=confirmed_at,
                )
        except IntegrityError:
            if clean_key is not None:
                replayed = Order.objects.filter(user=user, idempotency_key=clean_key).first()
                if replayed is not None:
                    return get_hydrated_order(replayed.id), True
            raise

        reserve_inventory_for_order(
            order,
            lines,
            is_confirmed_immediately=is_cod,
            now=now,
        )

        order_items = []
        for cart_item, product, line_total in lines:
            primary_image = select_primary_image(product)
            order_items.append(
                OrderItem(
                    order=order,
                    product=product,
                    product_name=product.name,
                    product_slug=product.slug,
                    product_sku=product.sku,
                    primary_image_url=primary_image.image_url if primary_image else None,
                    quantity=cart_item.quantity,
                    unit_price=quantize_money(product.price),
                    original_price=quantize_money(product.original_price) if product.original_price is not None else None,
                    total_price=line_total,
                )
            )
        OrderItem.objects.bulk_create(order_items)

        gateway_name = 'cod' if is_cod else getattr(settings, 'PAYMENT_GATEWAY', 'razorpay')
        Payment.objects.create(
            order=order,
            gateway=gateway_name,
            amount=total_amount,
            currency='INR',
            status=PaymentStatus.PENDING,
        )

        if is_cod and coupon is not None:
            CouponUsage.objects.create(
                coupon=coupon,
                user=user,
                order=order,
                discount_amount=discount_amount,
            )

        assert cart is not None
        cart.items.all().delete()
        if cart.coupon_id is not None:
            cart.coupon = None
            cart.save(update_fields=['coupon', 'updated_at'])

        return get_hydrated_order(order.id), False


def cancel_user_order(user: AbstractBaseUser, order_id: uuid.UUID, reason: str = '') -> tuple[Order, str | None]:
    """Cancel an owned order, release inventory reservations and coupon usage atomically."""
    with transaction.atomic():
        order = Order.objects.select_for_update().filter(id=order_id, user=user).first()
        if order is None:
            raise NotFound('Order not found.')

        if order.order_status == OrderStatus.CANCELLED:
            raise ValidationError({'detail': 'This order is already cancelled.'})

        if order.order_status not in CUSTOMER_CANCELLABLE_STATUSES:
            raise ValidationError(
                {
                    'detail': (
                        f'Orders in "{order.order_status}" status cannot be cancelled.'
                    )
                }
            )

        now = timezone.now()
        order.order_status = OrderStatus.CANCELLED
        order.cancelled_at = now
        order.cancellation_reason = (reason or '').strip()
        order.save(update_fields=['order_status', 'cancelled_at', 'cancellation_reason', 'updated_at'])

        release_order_inventory_reservations(order, reason='order_cancelled', now=now)
        CouponUsage.objects.filter(order=order).delete()

        refund_status: str | None = None
        if order.payment_status in {PaymentStatus.PAID, PaymentStatus.AUTHORIZED}:
            refund_status = 'refund_pending_gateway_confirmation'
        elif order.payment_status == PaymentStatus.PENDING:
            refund_status = 'not_required'

        return get_hydrated_order(order.id), refund_status


def validate_admin_order_transition(order: Order, next_status: str) -> None:
    """Enforce transition rules and payment settlement gate for operational admin status changes."""
    cleaned_status = (next_status or '').strip().lower()
    if cleaned_status not in OrderStatus.values:
        raise ValidationError({'order_status': f'Invalid order status "{cleaned_status}".'})

    if cleaned_status == order.order_status:
        return

    allowed_targets = VALID_ORDER_TRANSITIONS.get(order.order_status, set())
    if cleaned_status not in allowed_targets:
        raise ValidationError(
            {
                'order_status': (
                    f'Cannot transition order from "{order.order_status}" to "{cleaned_status}".'
                )
            }
        )

    is_online_order = (order.payment_method or 'razorpay').strip().lower() != 'cod'
    if is_online_order and cleaned_status in PAY_REQUIRED_OPERATIONAL_STATUSES:
        if order.payment_status != PaymentStatus.PAID:
            raise ValidationError(
                {
                    'order_status': (
                        f'Cannot transition unpaid Razorpay order to "{cleaned_status}". '
                        'Verified payment capture is required.'
                    )
                }
            )
        if order.requires_manual_review:
            raise ValidationError(
                {
                    'order_status': (
                        f'Order {order.order_number} is flagged for manual review/reconciliation '
                        'and cannot advance to fulfillment.'
                    )
                }
            )


def update_admin_order_status(order_id: uuid.UUID, next_status: str, note: str = '') -> Order:
    """Staff-only operational status update enforcing legal transitions, payment gates, and stock release."""
    cleaned_status = (next_status or '').strip().lower()
    if cleaned_status not in OrderStatus.values:
        raise ValidationError({'order_status': f'Invalid order status "{cleaned_status}".'})

    with transaction.atomic():
        order = Order.objects.select_for_update().filter(id=order_id).first()
        if order is None:
            raise NotFound('Order not found.')

        if cleaned_status == order.order_status:
            return get_hydrated_order(order.id)

        validate_admin_order_transition(order, cleaned_status)

        now = timezone.now()
        update_fields = ['order_status', 'updated_at']
        order.order_status = cleaned_status

        if cleaned_status == OrderStatus.CONFIRMED and order.confirmed_at is None:
            order.confirmed_at = now
            update_fields.append('confirmed_at')
        elif cleaned_status == OrderStatus.SHIPPED and order.shipped_at is None:
            order.shipped_at = now
            update_fields.append('shipped_at')
        elif cleaned_status == OrderStatus.DELIVERED and order.delivered_at is None:
            order.delivered_at = now
            update_fields.append('delivered_at')
        elif cleaned_status == OrderStatus.CANCELLED:
            order.cancelled_at = now
            order.cancellation_reason = (note or '').strip() or order.cancellation_reason
            update_fields.extend(['cancelled_at', 'cancellation_reason'])
            release_order_inventory_reservations(order, reason='admin_cancelled', now=now)
            CouponUsage.objects.filter(order=order).delete()
        elif cleaned_status == OrderStatus.FAILED:
            order.cancellation_reason = (note or '').strip() or order.cancellation_reason or 'Marked failed by staff.'
            update_fields.append('cancellation_reason')
            release_order_inventory_reservations(order, reason='order_failed', now=now)
            CouponUsage.objects.filter(order=order).delete()

        if note and cleaned_status not in {OrderStatus.CANCELLED, OrderStatus.FAILED}:
            existing_notes = (order.notes or '').strip()
            order.notes = f'{existing_notes}\n[Status -> {cleaned_status}] {note.strip()}'.strip()
            update_fields.append('notes')

        order.save(update_fields=update_fields)
        return get_hydrated_order(order.id)
