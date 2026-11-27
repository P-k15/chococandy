# Cocodly Phase 11 Report — Checkout, Orders & Payment Integration

**Project:** `C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation`  
**Backend Directory:** `backend/`  
**DBMS Verified:** PostgreSQL 18.6 (`cocodly_db` on `127.0.0.1:5432`)  
**Stack:** Python 3.11.0 · Django 5.2.19 · DRF 3.18.3 · djangorestframework-simplejwt 5.5.1 · psycopg 3.3.8

---

## 1. Pre-Implementation Audit Findings

- **Existing Order & Address Models (`apps/orders/models.py`):**
  - `Address` supported delivery address fields and partial unique `is_default` constraint per user, lacking `address_type` (`home` / `work` / `other`).
  - `Order` stored relational FKs to `Address`, `Store`, and `user`, monetary `DecimalField`s, `order_status` (`pending`, `confirmed`, `processing`, `out_for_delivery`, `delivered`, `cancelled`), and `payment_status` (`pending`, `paid`, `failed`, `refunded`), lacking immutable address/coupon snapshots, `shipped`/`failed` order statuses, `authorized`/`partially_refunded` payment statuses, lifecycle timestamps, and per-user `idempotency_key`.
  - `OrderItem` already preserved `product=SET_NULL`, `product_name`, `product_sku`, `quantity`, `unit_price`, and `total_price`; extended with nullable `product_slug`, `original_price`, and `primary_image_url`.
- **Payment Gateway & Environment:** Neither REA captures (`analysis_report.md`), frontend (`CheckoutPage.tsx`), nor `backend/.env` included live payment provider credentials (`PAYMENT_GATEWAY`, `RAZORPAY_*` absent; `razorpay` PyPI package absent in `.venv`). Integrated Razorpay test-mode HTTP v1 + HMAC-SHA256 adapter using Python standard library behind a provider-agnostic interface ([`PaymentGatewayAdapter`](../apps/orders/gateways.py)).
- **Guest Checkout:** Original storefront redirected `/customer/checkout.php` (`302`) to `/customer/login.php`; backend strictly enforces authenticated active users (`IsActiveAuthenticated`).
- **Database Decision:** All schema needs were satisfied cleanly via additive, reversible migration `orders.0002` with zero destructive changes and zero catalog impact.

---

## 2. Database Schema & Migrations

Generated and applied reversible migration [`0002_payment_paymentwebhookevent_address_address_type_and_more.py`](../apps/orders/migrations/0002_payment_paymentwebhookevent_address_address_type_and_more.py) (bringing total applied migrations across Django to **40** across `13` apps):

- **`Address`:** Added `address_type` (`home`, `work`, `other`), keeping `unique_default_address_per_user`.
- **`Order`:** Added `store_name_snapshot`, `shipping_address_snapshot`, `billing_address_snapshot`, `coupon`, `coupon_code`, `idempotency_key` (`unique_order_idempotency_per_user` scoped per `(user, idempotency_key)`), lifecycle timestamps (`confirmed_at`, `shipped_at`, `delivered_at`, `cancelled_at`), and `cancellation_reason`; expanded `OrderStatus` (`+shipped`, `+failed`) and `PaymentStatus` (`+authorized`, `+partially_refunded`).
- **`OrderItem`:** Added `product_slug`, `original_price`, and `primary_image_url`.
- **`Payment`:** New UUID-PK model tracking gateway attempts (`gateway`, `gateway_order_id`, `gateway_payment_id`, `amount >= 0`, `currency`, `status`, `signature_verified`, `verified_at`, `failure_code`, `failure_reason`, safe `gateway_payload`) with partial unique constraints on `(gateway, gateway_order_id)` and `(gateway, gateway_payment_id)`.
- **`PaymentWebhookEvent`:** New UUID-PK model enforcing `(gateway, event_id)` uniqueness (`unique_webhook_event_per_gateway`) and recording non-sensitive event metadata cleanly.
- **Django Admin (`apps/orders/admin.py`):** Registered `PaymentAdmin`, `PaymentWebhookEventAdmin`, added `PaymentInline` and lifecycle bulk actions on `OrderAdmin`.

---

## 3. Implemented Endpoints & Architecture

- **Address APIs (`apps/orders/address_urls.py`, `/api/addresses/`):**
  - `GET/POST /api/addresses/`, `GET/PATCH/DELETE /api/addresses/<uuid>/`, `POST /api/addresses/<uuid>/set-default/`.
  - Strictly user-owned, validates phone/pincode, keeps internal user ID hidden, atomically manages single default address.
- **Checkout Validation (`apps/orders/checkout_urls.py`, `/api/checkout/`):**
  - `POST /api/checkout/validate/` (`checkout_actions` throttle `30/min`): read-only validation of cart contents, active/available product states, known stock, owned address, active store + pincode serviceability rules, coupon rules, `₹50.00` shipping, and final total without creating orders or consuming coupons.
- **Order, Payment & Admin APIs (`apps/orders/urls.py`, `/api/orders/`):**
  - `GET /api/orders/` (paginated, `-created_at`, optional `?status=` filter), `POST /api/orders/` (transactional order + item/address snapshot creation, per-user idempotency, cart clearing, `PENDING` for `razorpay`, `CONFIRMED` for `cod`).
  - `GET /api/orders/<uuid>/` & `POST /api/orders/<uuid>/cancel/` (enforces cancellable statuses, honest `refund_pending_gateway_confirmation`, and coupon usage release).
  - `POST /api/orders/<uuid>/payment/create/` & `POST /api/orders/<uuid>/payment/verify/` (`payment_actions` throttle `20/min`): test-mode Razorpay integration calculating INR paise from server `Order.total_amount`, constant-time HMAC-SHA256 verification, replay/mismatch defense, and atomic `CouponUsage` finalization.
  - `GET /api/orders/admin/`, `GET /api/orders/admin/<uuid>/`, `PATCH /api/orders/admin/<uuid>/status/` (`IsStaffOrAdmin` RBAC enforcing legal transitions).
- **Webhook API (`apps/orders/payment_urls.py`, `/api/payments/`):**
  - `POST /api/payments/webhook/` (`payment_webhook` throttle `120/min`): verifies `X-Razorpay-Signature` before acting, deduplicates via `X-Razorpay-Event-Id` / SHA-256 fallback, supports `payment.captured`, `order.paid`, `payment.authorized`, `payment.failed`, `refund.processed`, and guards against out-of-order status downgrades.

---

## 4. Created & Modified Files

### Created
- [`backend/apps/orders/gateways.py`](../apps/orders/gateways.py)
- [`backend/apps/orders/services/__init__.py`](../apps/orders/services/__init__.py)
- [`backend/apps/orders/services/addresses.py`](../apps/orders/services/addresses.py)
- [`backend/apps/orders/services/checkout.py`](../apps/orders/services/checkout.py)
- [`backend/apps/orders/services/payments.py`](../apps/orders/services/payments.py)
- [`backend/apps/orders/serializers.py`](../apps/orders/serializers.py)
- [`backend/apps/orders/views.py`](../apps/orders/views.py)
- [`backend/apps/orders/address_urls.py`](../apps/orders/address_urls.py)
- [`backend/apps/orders/checkout_urls.py`](../apps/orders/checkout_urls.py)
- [`backend/apps/orders/urls.py`](../apps/orders/urls.py)
- [`backend/apps/orders/payment_urls.py`](../apps/orders/payment_urls.py)
- [`backend/apps/orders/migrations/0002_payment_paymentwebhookevent_address_address_type_and_more.py`](../apps/orders/migrations/0002_payment_paymentwebhookevent_address_address_type_and_more.py)
- [`backend/docs/CHECKOUT_ORDER_API.md`](./CHECKOUT_ORDER_API.md)
- [`backend/docs/PAYMENT_INTEGRATION.md`](./PAYMENT_INTEGRATION.md)
- [`backend/docs/ORDER_LIFECYCLE.md`](./ORDER_LIFECYCLE.md)
- [`backend/docs/PHASE11_REPORT.md`](./PHASE11_REPORT.md)

### Modified
- [`backend/apps/orders/models.py`](../apps/orders/models.py)
- [`backend/apps/orders/admin.py`](../apps/orders/admin.py)
- [`backend/config/settings/base.py`](../config/settings/base.py)
- [`backend/.env.example`](../.env.example)
- [`backend/config/urls.py`](../config/urls.py)
- [`backend/config/api_views.py`](../config/api_views.py)
- [`backend/apps/orders/tests.py`](../apps/orders/tests.py) (preserved 2 Phase 7 model tests; added 12 Phase 11 test cases)

---

## 5. Verification & Operational Notes

### Backend (`backend/.venv` + PostgreSQL 18.6)
- `manage.py check`: `System check identified no issues (0 silenced).`
- `manage.py check --database default`: `System check identified no issues (0 silenced).`
- `manage.py makemigrations --check --dry-run`: `No changes detected`
- `manage.py showmigrations`: **40** migrations applied (`[X]`) across all apps.
- `manage.py test --verbosity=2` (`test_cocodly_db`): **77/77 passed, 0 failed, 0 skipped** (`Ran 77 tests in 48.166s`):
  - `apps.accounts.tests`: `14`
  - `apps.cart.tests`: `16`
  - `apps.categories.tests`: `6`
  - `apps.events.tests`: `2`
  - `apps.orders.tests`: `14` (`2` model + `12` Phase 11 address/checkout/order/payment/webhook/coupon lifecycle tests using mocked gateway transport and real HMAC verification)
  - `apps.products.tests`: `10`
  - `apps.stores.tests`: `3`
  - `apps.wishlist.tests`: `6`
  - `config.tests`: `6`
- **Live PostgreSQL `cocodly_db` Integrity Check:** Preserved `168` products, `36` categories, `2` stores, `2` pincodes (`0` test orders/addresses leftover).

### Live Razorpay Sandbox Status
- **Not Executed:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` are unset in local `.env`. Code blocks `rzp_live_...` keys and `live` mode while returning safe `503 gateway_not_configured` if unconfigured. Manual sandbox steps are documented in [`PAYMENT_INTEGRATION.md`](./PAYMENT_INTEGRATION.md).

### Frontend Regression (Untouched)
- `npm run typecheck` (`tsc -b`): **PASS** (exit `0`)
- `npm run build` (`vite build`): **PASS** (`99` modules transformed in `2.46s`)
- `verify_phase2.mjs`: **PASS (`6/6`)**
- `verify_phase3.mjs`: **PASS (`10/10`)**
- `verify_phase4.mjs`: **PASS (`10/10`)**

### Known Limitations & Security Notes
- When a customer cancels a `paid` online order, `payment_status` stays `paid` with `refund_status: "refund_pending_gateway_confirmation"`; automated upstream Razorpay Refunds API initiation is deferred until sandbox keys are provisioned.
- `Product.stock_quantity` is strictly revalidated under `SELECT ... FOR UPDATE` when non-null without decrementing quantities during Phase 11 (since `165/168` catalog items carry `stock_quantity=NULL`).
