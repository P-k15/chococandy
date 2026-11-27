# Cocodly Payment Integration Guide (Razorpay Test Mode)

## 1. Architecture & Gateway Adapter ([`apps/orders/gateways.py`](../apps/orders/gateways.py))

All gateway operations route through [`PaymentGatewayAdapter`](../apps/orders/gateways.py), keeping order, inventory, coupon, and cart services decoupled from provider specifics:

- Default provider: [`RazorpayGatewayAdapter`](../apps/orders/gateways.py) (`PAYMENT_GATEWAY=razorpay`) implemented cleanly using Razorpay v1 HTTP Basic Auth Orders API (`POST /v1/orders`) and standard library constant-time `hmac.compare_digest` (`HMAC-SHA256`).
- Currency: strictly `INR` (`amount_paise = int(order.total_amount * 100)` computed solely from persisted server `Order.total_amount`).
- **Test-Mode & Upstream Response Guards:**
  - `validate_configuration()` verifies non-empty credentials and blocks live keys (`rzp_live_...` or `RAZORPAY_MODE != 'test'`) on **both** fresh gateway order creation and reused pending payment retrieval (`create_gateway_payment_order`).
  - `RazorpayGatewayAdapter.create_order()` and `create_gateway_payment_order()` strictly validate that Razorpay's response echoes exact integer `amount == expected_paise` and explicit `currency == 'INR'` (`502` on mismatch).

---

## 2. Environment Configuration

Configure in `backend/.env` (placeholders defined in [`backend/.env.example`](../.env.example)):

```env
PAYMENT_GATEWAY=razorpay
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_razorpay_test_key_secret
RAZORPAY_WEBHOOK_SECRET=your_razorpay_test_webhook_secret

ORDER_PAYMENT_EXPIRY_MINUTES=15
MAX_UNTRACKED_STOCK_ORDER_QTY=50

THROTTLE_CHECKOUT_ACTIONS=30/min
THROTTLE_PAYMENT_ACTIONS=20/min
THROTTLE_PAYMENT_WEBHOOK=120/min
```

Security rules enforced by code:
1. Secrets (`RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) remain strictly on the server and are never exposed in responses or logs.
2. Card numbers, CVVs, and raw authorization credentials are never persisted in `Payment`, `Refund`, or `PaymentWebhookEvent`.
3. Only `rzp_test_...` test keys in `test` mode may be used.

---

## 3. Payment & Multi-Attempt Handling ([`apps/orders/services/payments.py`](../apps/orders/services/payments.py))

### `POST /api/orders/<uuid:order_id>/payment/create/`
- **Auth & Rate Limit:** JWT (`IsActiveAuthenticated`) + `payment_actions` (`20/min`).
- Enforces expiry (`payment_expires_at`): expires stale unpaid orders lazily before gateway order creation.
- Reuses an existing valid pending `INR` Razorpay `Payment` (after running `adapter.validate_configuration()`), or initializes a new gateway order validating echoed amount and currency.

### `POST /api/orders/<uuid:order_id>/payment/verify/`
- **Auth & Rate Limit:** JWT (`IsActiveAuthenticated`) + `payment_actions` (`20/min`).
- Locks `Order` and matching `Payment` inside `transaction.atomic()`, verifies `(order, gateway='razorpay', gateway_order_id)`, blocks cross-order `gateway_payment_id` reuse, and verifies `HMAC-SHA256(order_id|payment_id)`.
- **Idempotency vs Secondary Capture Reconciliation:**
  - Replay of the already-settled `(gateway_order_id, gateway_payment_id)` returns `200 OK` (`idempotent_replay: true`) without duplicating `CouponUsage` or confirming stock twice.
  - If **another** attempt (`Payment #2`) is captured after `Order.payment_status` was already `PAID`/`REFUNDED`/`PARTIALLY_REFUNDED` by `Payment #1`, `Payment #2` is accurately committed as `PAID`, `Order.requires_manual_review = True` is flagged for refund reconciliation, and `409 Conflict` (`duplicate_order_payment_captured`) is returned—never silently discarding evidence of captured funds.
  - **Captured Payment + Coupon/Reservation Conflict:** If payment capture succeeds on Razorpay after another concurrent order exhausted a coupon limit or after reservation expiry, `Payment.status = PAID` and `Order.payment_status = PAID` are **always preserved**, `Order.order_status` stays unconfirmed (`PENDING`/`FAILED`), `Order.requires_manual_review = True` is flagged, and `409 Conflict` is returned without breaching coupon or stock bounds.

---

## 4. Webhook Verification & Refund Accounting (`POST /api/payments/webhook/`)

- **Auth & Rate Limit:** Cryptographically authenticated via `X-Razorpay-Signature` HMAC-SHA256 over raw body bytes (`AllowAny` JWT-exempt, throttled at `120/min`).
- **Strict Payload Validation (`_extract_webhook_entities` & `process_razorpay_webhook`):**
  - Rejects missing `amount`, `bool`/`float`/non-numeric/non-positive amounts, and missing or non-`INR` currency (`currency` is **never** defaulted to `INR`) with controlled `400 Bad Request` responses and persisted `PaymentWebhookEvent(processing_status='failed')` audit logs.
- **Deduplication & Out-of-Order Safety:**
  - Deduplicates via `(gateway, event_id)` (`unique_webhook_event_per_gateway`) using `X-Razorpay-Event-Id` or SHA-256 body hash fallback (`200 OK`, `duplicate: true`).
  - Delayed `payment.authorized` or `payment.failed` events from older payment attempts cannot downgrade an already-settled order (`PAID`/`REFUNDED`).
  - Delayed `payment.captured` on an older attempt after order settlement persists the secondary capture as `PAID` and sets `Order.requires_manual_review = True`.
- **Cumulative Refund Accounting (`Refund` model + `Payment.refunded_amount`):**
  - Every verified `refund.processed` webhook validates strict integer `amount > 0`, `currency == 'INR'`, and non-empty `gateway_refund_id`.
  - Deduplicates refunds via `UniqueConstraint(fields=['gateway', 'gateway_refund_id'])` (`unique_gateway_refund_id`).
  - Blocks out-of-order refunds when payment is not `PAID`/`PARTIALLY_REFUNDED`, and rejects cumulative refunds exceeding captured amounts (`already_refunded + refund_amount > captured_amount`).
  - Updates `Payment.refunded_amount`, sets `Payment.status = PARTIALLY_REFUNDED` while `refunded < amount` and `REFUNDED` once `refunded == amount`, and aggregates `Order.payment_status` accurately via `_compute_order_refund_summary_status()`.

---

## 5. Manual Sandbox Testing Guide

> **Current Status:** Automated tests exercise mocked gateway responses, strict HMAC-SHA256 signatures, multi-threaded PostgreSQL concurrency, and local webhook deliveries without external network calls. Live Razorpay sandbox HTTP testing has **not** been performed because Razorpay test credentials are not provisioned in `backend/.env`.

1. Generate **Test Mode** API keys (`rzp_test_...`) and Webhook Secret from Razorpay Dashboard.
2. Populate `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` inside `backend/.env` with `RAZORPAY_MODE=test`.
3. Run Django (`.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000`) and expose `/api/payments/webhook/` if receiving Dashboard events.
4. Test valid checkout payment creation, verification, failed payment retry, partial + full refunds, and expired order release (`manage.py release_expired_orders`).
