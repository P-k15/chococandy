# Cocodly Order & Coupon Redemption Lifecycle (Phase 11 + Remediation)

## 1. Order Status State Machine (`OrderStatus`)

Allowed operational transitions enforced by [`VALID_ORDER_TRANSITIONS`](../apps/orders/services/checkout.py):

```text
PENDING ──────────► CONFIRMED ──────► PROCESSING ──────► SHIPPED ──────► OUT_FOR_DELIVERY ──────► DELIVERED
   │                   │                  │
   ├──► FAILED         └──► CANCELLED     └──► CANCELLED
   └──► CANCELLED
```

- **Order Creation (`POST /api/orders/`):**
  - `payment_method="razorpay"`: created as `order_status=pending`, `payment_status=pending`, `payment_expires_at = now + 15m`; finite `Product.stock_quantity` reserved (`InventoryReservation.status='reserved'`).
  - `payment_method="cod"`: created as `order_status=confirmed`, `payment_status=pending`, `confirmed_at=now`; finite stock immediately locked in (`InventoryReservation.status='confirmed'`).

---

## 2. Payment-Gated Admin Supervision ([`validate_admin_order_transition`](../apps/orders/services/checkout.py) & [`OrderAdmin`](../apps/orders/admin.py))

All operational status updates—both via staff REST endpoints (`PATCH /api/orders/admin/<id>/status/`) and Django Admin (`OrderAdmin` form saves and bulk actions `mark_processing`, `mark_shipped`, `mark_delivered`)—pass through [`update_admin_order_status`](../apps/orders/services/checkout.py):

- **Online Payment Gate:** A `razorpay` order **cannot** transition to `confirmed`, `processing`, `shipped`, `out_for_delivery`, or `delivered` unless:
  1. `order.payment_status == 'paid'`, **and**
  2. `order.requires_manual_review == False`.
- **COD Lifecycle:** `cod` orders start `confirmed` cleanly and can advance through fulfillment even while cash collection awaits delivery (`payment_status='pending'`), provided `requires_manual_review` is `False`.
- **Admin Cancel / Fail:** Transitioning an order to `cancelled` or `failed` atomically releases any active finite `InventoryReservation` records and deletes any linked unfulfilled `CouponUsage` record cleanly.

---

## 3. Cancellation, Expiration & Reconciliation Policy

- **Customer Cancellation (`POST /api/orders/<id>/cancel/`):**
  - Permitted only when `order_status` is `pending`, `confirmed`, or `processing` (blocks `shipped`, `out_for_delivery`, `delivered`, `cancelled`, `failed`).
  - Atomically releases finite inventory reservations cleanly at most once, releases linked `CouponUsage`, and sets `refund_status = 'refund_pending_gateway_confirmation'` when `payment_status` was `paid` or `authorized` without ever falsely marking `payment_status='refunded'`.
- **Expiration (`expire_pending_order` & `manage.py release_expired_orders`):**
  - Unpaid `razorpay` orders past `payment_expires_at` transition to `order_status=failed`, `payment_status=failed`, release finite stock reservations once, and mark pending `Payment` attempts `failed` (`PAYMENT_EXPIRED`).
- **Manual Reconciliation Hold (`requires_manual_review`):**
  - Automatically flagged (`requires_manual_review=True`) with detailed `manual_review_reason` if:
    1. A secondary payment attempt captures after the order was already paid;
    2. A captured payment conflicts with concurrent coupon usage limit exhaustion;
    3. A captured payment arrives after inventory reservation expiry/release or on an already cancelled/failed order.
  - Prevents advancing such inconsistent orders to fulfillment while preserving complete gateway payment proof for refund/reconciliation.

---

## 4. Coupon Redemption & Release Lifecycle (`CouponUsage`)

- **Preview / Pending Creation:** `POST /api/coupons/validate/`, `POST /api/cart/coupon/`, `POST /api/checkout/validate/`, and creating a `PENDING` `razorpay` order **do not** insert [`CouponUsage`](../apps/cart/models.py) rows.
- **Confirmation Finalization:** `CouponUsage` is inserted atomically under `Coupon.objects.select_for_update()` upon:
  1. `cod` confirmation at `POST /api/orders/`, or
  2. Verified `razorpay` payment confirmation (`/payment/verify/` or `payment.captured` / `order.paid` webhook).
- **Concurrency Safety:** Locking the `Coupon` row serializes competing finalizations. If concurrent verification exhausts `max_total_uses` or `max_uses_per_user`, `CouponUsage` caps are never exceeded, the real captured `Payment` is still recorded as `PAID`, `Order.requires_manual_review=True` is set cleanly, and the order stays halted for refund/review.
- **Release:** Failed/expired unpaid orders never create `CouponUsage`; cancelled unfulfilled orders delete their linked `CouponUsage` row atomically inside cancellation.
