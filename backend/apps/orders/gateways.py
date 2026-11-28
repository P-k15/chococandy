"""Reusable payment gateway adapter abstraction with Razorpay test-mode implementation."""
from abc import ABC, abstractmethod
import base64
from dataclasses import dataclass
from decimal import Decimal
import hashlib
import hmac
import json
import logging
from typing import Any
import urllib.error
import urllib.request

from django.conf import settings

logger = logging.getLogger('apps.orders.gateways')


class PaymentGatewayError(Exception):
    """Safe domain error raised for gateway configuration, signature, or transport issues."""

    def __init__(self, code: str, message: str, http_status: int = 400) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.http_status = http_status


@dataclass(frozen=True)
class GatewayOrderResult:
    """Public-safe result returned after initializing a payment order on a gateway."""

    gateway: str
    gateway_order_id: str
    amount_paise: int
    currency: str
    status: str
    key_id: str
    mode: str
    safe_payload: dict[str, Any]


class PaymentGatewayAdapter(ABC):
    """Abstract payment provider interface allowing additional gateways cleanly."""

    gateway_name: str

    @abstractmethod
    def validate_configuration(self) -> tuple[str, str]:
        """Validate active gateway credentials and test-mode guard, returning (key_id, mode)."""

    @abstractmethod
    def create_order(
        self,
        *,
        amount_decimal: Decimal,
        currency: str,
        receipt: str,
        notes: dict[str, str] | None = None,
    ) -> GatewayOrderResult:
        """Create a payment order with the upstream payment provider."""

    @abstractmethod
    def verify_payment_signature(
        self,
        *,
        gateway_order_id: str,
        gateway_payment_id: str,
        signature: str,
    ) -> bool:
        """Verify client-submitted checkout callback signature using secret key."""

    @abstractmethod
    def verify_webhook_signature(self, *, raw_body: bytes, signature: str) -> bool:
        """Verify webhook payload signature using configured webhook secret."""


class RazorpayGatewayAdapter(PaymentGatewayAdapter):
    """Razorpay v1 Orders REST API + HMAC-SHA256 verification adapter (test-mode enforced)."""

    gateway_name = 'razorpay'

    def _get_credentials(self) -> tuple[str, str, str, str, bool]:
        key_id = getattr(settings, 'RAZORPAY_KEY_ID', '').strip()
        key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', '').strip()
        webhook_secret = getattr(settings, 'RAZORPAY_WEBHOOK_SECRET', '').strip()
        mode = getattr(settings, 'RAZORPAY_MODE', 'test').strip().lower() or 'test'
        allow_live_payments = bool(getattr(settings, 'ALLOW_LIVE_PAYMENTS', False))
        return key_id, key_secret, webhook_secret, mode, allow_live_payments

    def _assert_live_safeguards(self, key_id: str, mode: str, allow_live: bool) -> None:
        if mode not in {'test', 'live'}:
            raise PaymentGatewayError(
                'INVALID_GATEWAY_MODE',
                f'Invalid RAZORPAY_MODE "{mode}". Mode must be either "test" or "live".',
                http_status=503,
            )
        if mode == 'live' or key_id.startswith('rzp_live_'):
            if not allow_live:
                raise PaymentGatewayError(
                    'LIVE_PAYMENT_BLOCKED',
                    'Live payment processing is disabled. Configure ALLOW_LIVE_PAYMENTS=true and RAZORPAY_MODE=live after account activation.',
                    http_status=400,
                )
            if mode != 'live':
                raise PaymentGatewayError(
                    'LIVE_PAYMENT_BLOCKED',
                    'Live key detected while RAZORPAY_MODE is not "live".',
                    http_status=400,
                )
            if not key_id.startswith('rzp_live_'):
                raise PaymentGatewayError(
                    'GATEWAY_NOT_CONFIGURED',
                    'RAZORPAY_MODE is set to "live" but key_id does not start with "rzp_live_".',
                    http_status=503,
                )
        else:
            if not key_id.startswith('rzp_test_'):
                raise PaymentGatewayError(
                    'GATEWAY_NOT_CONFIGURED',
                    'Razorpay test mode requires credentials starting with "rzp_test_".',
                    http_status=503,
                )

    def _assert_test_mode_only(self, key_id: str, mode: str) -> None:
        """Preserve backwards-compatible method signature delegating to mode safeguards."""
        allow_live = bool(getattr(settings, 'ALLOW_LIVE_PAYMENTS', False))
        self._assert_live_safeguards(key_id, mode, allow_live)

    def validate_configuration(self) -> tuple[str, str]:
        key_id, key_secret, webhook_secret, mode, allow_live = self._get_credentials()
        if (
            not key_id
            or not key_secret
            or key_id.startswith('YOUR_')
            or key_id.startswith('replace-with-')
            or key_secret.startswith('YOUR_')
            or key_secret.startswith('replace-with-')
        ):
            raise PaymentGatewayError(
                'GATEWAY_NOT_CONFIGURED',
                'Razorpay credentials are not configured on the server.',
                http_status=503,
            )
        self._assert_live_safeguards(key_id, mode, allow_live)
        if mode == 'live':
            if not webhook_secret or webhook_secret.startswith(('YOUR_', 'replace-with-')):
                raise PaymentGatewayError(
                    'WEBHOOK_SECRET_NOT_CONFIGURED',
                    'Razorpay webhook secret must be configured for live payment processing.',
                    http_status=503,
                )
        return key_id, mode

    def create_order(
        self,
        *,
        amount_decimal: Decimal,
        currency: str,
        receipt: str,
        notes: dict[str, str] | None = None,
    ) -> GatewayOrderResult:
        key_id, key_secret, _, _, _ = self._get_credentials()
        _, mode = self.validate_configuration()

        amount_paise = int((Decimal(amount_decimal) * Decimal('100')).quantize(Decimal('1')))
        if amount_paise < 100:
            raise PaymentGatewayError(
                'INVALID_PAYMENT_AMOUNT',
                'Payable order amount must be at least ₹1.00 (100 paise) for online gateway payment.',
                http_status=400,
            )

        base_url = getattr(settings, 'RAZORPAY_API_BASE_URL', 'https://api.razorpay.com/v1').rstrip('/')
        endpoint = f'{base_url}/orders'
        request_payload = {
            'amount': amount_paise,
            'currency': currency.upper(),
            'receipt': receipt[:40],
            'notes': notes or {},
        }
        auth_token = base64.b64encode(f'{key_id}:{key_secret}'.encode('utf-8')).decode('ascii')
        req = urllib.request.Request(
            endpoint,
            data=json.dumps(request_payload).encode('utf-8'),
            headers={
                'Authorization': f'Basic {auth_token}',
                'Content-Type': 'application/json',
                'Accept': 'application/json',
            },
            method='POST',
        )

        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode('utf-8'))
        except urllib.error.HTTPError as exc:
            logger.warning('Razorpay order creation HTTP failure status=%s', exc.code)
            if exc.code in {401, 403}:
                raise PaymentGatewayError(
                    'GATEWAY_AUTH_FAILED',
                    'Payment gateway authentication failed. Please verify server Razorpay test credentials.',
                    http_status=502,
                ) from exc
            raise PaymentGatewayError(
                'GATEWAY_ORDER_FAILED',
                'Payment gateway rejected order initialization.',
                http_status=502,
            ) from exc
        except urllib.error.URLError as exc:
            logger.warning('Razorpay order creation transport failure: %s', exc.reason)
            raise PaymentGatewayError(
                'GATEWAY_UNAVAILABLE',
                'Unable to reach payment gateway right now. Please try again.',
                http_status=502,
            ) from exc
        except json.JSONDecodeError as exc:
            raise PaymentGatewayError(
                'GATEWAY_INVALID_RESPONSE',
                'Received an unexpected response from the payment gateway.',
                http_status=502,
            ) from exc

        if not isinstance(data, dict):
            raise PaymentGatewayError(
                'GATEWAY_INVALID_RESPONSE',
                'Received an unexpected response structure from the payment gateway.',
                http_status=502,
            )

        gateway_order_id = str(data.get('id') or '').strip()
        if not gateway_order_id:
            raise PaymentGatewayError(
                'GATEWAY_INVALID_RESPONSE',
                'Payment gateway did not return a valid order identifier.',
                http_status=502,
            )

        raw_returned_amount = data.get('amount')
        if (
            raw_returned_amount is None
            or isinstance(raw_returned_amount, bool)
            or isinstance(raw_returned_amount, float)
        ):
            raise PaymentGatewayError(
                'GATEWAY_AMOUNT_MISMATCH',
                'Payment gateway returned an invalid or missing order amount.',
                http_status=502,
            )
        try:
            returned_amount_paise = int(raw_returned_amount)
        except (TypeError, ValueError) as exc:
            raise PaymentGatewayError(
                'GATEWAY_AMOUNT_MISMATCH',
                'Payment gateway returned a malformed order amount.',
                http_status=502,
            ) from exc

        if returned_amount_paise != amount_paise:
            raise PaymentGatewayError(
                'GATEWAY_AMOUNT_MISMATCH',
                'Payment gateway order amount did not match expected order total.',
                http_status=502,
            )

        returned_currency = str(data.get('currency') or '').strip().upper()
        if returned_currency != currency.upper():
            raise PaymentGatewayError(
                'GATEWAY_CURRENCY_MISMATCH',
                'Payment gateway order currency did not match expected INR currency.',
                http_status=502,
            )

        return GatewayOrderResult(
            gateway=self.gateway_name,
            gateway_order_id=gateway_order_id,
            amount_paise=returned_amount_paise,
            currency=returned_currency,
            status=str(data.get('status', 'created')),
            key_id=key_id,
            mode=mode,
            safe_payload={
                'id': gateway_order_id,
                'amount': returned_amount_paise,
                'currency': returned_currency,
                'status': str(data.get('status', 'created')),
                'receipt': str(data.get('receipt', receipt[:40])),
            },
        )

    def verify_payment_signature(
        self,
        *,
        gateway_order_id: str,
        gateway_payment_id: str,
        signature: str,
    ) -> bool:
        key_id, key_secret, _, mode, allow_live = self._get_credentials()
        if not key_secret:
            raise PaymentGatewayError(
                'GATEWAY_NOT_CONFIGURED',
                'Razorpay credentials are not configured on the server.',
                http_status=503,
            )
        self._assert_live_safeguards(key_id, mode, allow_live)

        if not gateway_order_id or not gateway_payment_id or not signature:
            return False

        message = f'{gateway_order_id.strip()}|{gateway_payment_id.strip()}'.encode('utf-8')
        expected = hmac.new(key_secret.encode('utf-8'), message, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, signature.strip())

    def verify_webhook_signature(self, *, raw_body: bytes, signature: str) -> bool:
        _, _, webhook_secret, _, _ = self._get_credentials()
        if not webhook_secret:
            raise PaymentGatewayError(
                'WEBHOOK_SECRET_NOT_CONFIGURED',
                'Razorpay webhook secret is not configured on the server.',
                http_status=503,
            )
        if not raw_body or not signature:
            return False

        expected = hmac.new(webhook_secret.encode('utf-8'), raw_body, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, signature.strip())


def get_payment_gateway(gateway_name: str | None = None) -> PaymentGatewayAdapter:
    """Resolve configured payment gateway adapter."""
    configured = (gateway_name or getattr(settings, 'PAYMENT_GATEWAY', 'razorpay')).strip().lower()
    if configured == 'razorpay':
        return RazorpayGatewayAdapter()
    raise PaymentGatewayError(
        'UNSUPPORTED_GATEWAY',
        f'Payment gateway "{configured}" is not supported.',
        http_status=400,
    )
