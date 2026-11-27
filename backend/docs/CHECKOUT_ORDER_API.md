# Cocodly Checkout, Address & Order REST API Reference (Phase 11)

All customer endpoints require an active JWT Bearer token (`Authorization: Bearer <access_token>`) validated by SimpleJWT and [`IsActiveAuthenticated`](../apps/accounts/permissions.py). Admin supervision endpoints require [`IsStaffOrAdmin`](../apps/accounts/permissions.py). Guest checkout is disabled cleanly across all routes.

---

## 1. Address Management (`/api/addresses/`)

| Method & Path | Purpose | Notes |
| :--- | :--- | :--- |
| `GET /api/addresses/` | List authenticated user's addresses | Ordered `-is_default`, `-created_at`. Omits internal user ID. |
| `POST /api/addresses/` | Create address (`201`) | Validates 6-digit pincode, normalized 7–15 digit phone, and `address_type` (`home`, `work`, `other`). Atomically clears previous default when `is_default=True`. |
| `GET /api/addresses/<uuid>/` | Retrieve owned address | Returns `404` for other users' addresses. |
| `PATCH /api/addresses/<uuid>/` | Update owned address | Supports partial updates; atomically maintains single-default constraint. |
| `DELETE /api/addresses/<uuid>/` | Delete owned address | Preserves immutable snapshots on historical orders cleanly. |
| `POST /api/addresses/<uuid>/set-default/` | Set sole default address | Locks user address rows inside `transaction.atomic()`. |

### Sample Create Request (`POST /api/addresses/`)
```json
{
  "full_name": "Asha Rao",
  "phone_number": "9876543210",
  "address_line_1": "12 Residency Road",
  "address_line_2": "Floor 2",
  "landmark": "Near Town Hall",
  "city": "Chitradurga",
  "state": "Karnataka",
  "pincode": "577501",
  "address_type": "home",
  "is_default": true
}
```

### Sample Response (`201 Created`)
```json
{
  "id": "b62f18a0-...",
  "full_name": "Asha Rao",
  "phone_number": "9876543210",
  "address_line_1": "12 Residency Road",
  "address_line_2": "Floor 2",
  "landmark": "Near Town Hall",
  "city": "Chitradurga",
  "state": "Karnataka",
  "pincode": "577501",
  "address_type": "home",
  "is_default": true,
  "created_at": "2026-11-10T...",
  "updated_at": "2026-11-10T..."
}
```

---

## 2. Checkout Validation (`POST /api/checkout/validate/`)

Read-only validation against PostgreSQL cart items, product catalog flags, known stock, owned address, active store, pincode serviceability, and coupon rules. Creates zero `Order` or `CouponUsage` records.

**Rate Limit Scope:** `checkout_actions` (`30/min` default).

### Request Body
```json
{
  "address_id": "ADDRESS_UUID",
  "billing_address_id": "OPTIONAL_BILLING_ADDRESS_UUID",
  "store_id": 3
}
```
- If `address_id` is omitted, falls back to the customer's default address (`is_default=True`).
- If `store_id` is omitted, infers the store from an active store-scoped cart or a matching active `ServiceablePincode` for the shipping pincode.
- **Pincode Serviceability Rule:** When the selected `Store` defines `ServiceablePincode` entries (e.g., Store `3` `CHITRADURGA`: `577501`, `577502`), the delivery address pincode must match an active `ServiceablePincode` (`400` otherwise).

### Response (`200 OK`)
```json
{
  "valid": true,
  "shipping_address": {
    "address_id": "b62f18a0-...",
    "full_name": "Asha Rao",
    "phone_number": "9876543210",
    "address_line_1": "12 Residency Road",
    "address_line_2": "Floor 2",
    "landmark": "Near Town Hall",
    "city": "Chitradurga",
    "state": "Karnataka",
    "pincode": "577501",
    "address_type": "home"
  },
  "billing_address": { "...": "..." },
  "store": {
    "id": 3,
    "name": "CHITRADURGA",
    "slug": "chitradurga",
    "city": "",
    "state": "",
    "pincode": null
  },
  "pincode_serviceable": true,
  "coupon": {
    "id": "uuid",
    "code": "PARTY20",
    "discount_type": "percentage",
    "discount_value": "20.00"
  },
  "items": [
    {
      "product_id": "uuid",
      "product_name": "Chrome Balloon Pack",
      "product_slug": "chrome-balloon-pack",
      "product_sku": "CHR-101",
      "quantity": 2,
      "unit_price": "150.00",
      "line_total": "300.00"
    }
  ],
  "summary": {
    "item_count": 1,
    "total_quantity": 2,
    "subtotal": "300.00",
    "shipping_charge": "50.00",
    "discount_amount": "60.00",
    "total_amount": "290.00",
    "currency": "INR"
  }
}
```

---

## 3. Orders & Idempotency (`/api/orders/`)

### `POST /api/orders/` — Create Order (`201 Created` / `200 OK` on replay)
Executes inside `transaction.atomic()` with PostgreSQL row locks (`select_for_update()`) on existing idempotent orders, `Cart`, `CartItem`, `Product`, and `Coupon`:
- Re-computes item totals, `shipping_charge = ₹50.00`, coupon discount, and `total_amount` strictly server-side. Client-submitted totals or statuses are ignored.
- Saves immutable snapshots: `shipping_address_snapshot`, `billing_address_snapshot`, `store_name_snapshot`, `coupon_code`, and `OrderItem` (`product_name`, `product_slug`, `product_sku`, `primary_image_url`, `unit_price`, `original_price`, `total_price`, nullable `product` FK with `SET_NULL`).
- Enforces per-user idempotency via `(user, idempotency_key)`: duplicate submissions with the same key return `200 OK` with the existing order (`"idempotent_replay": true`), while distinct users may supply identical keys independently.
- Clears the consumed cart items and attached coupon upon successful order creation.

#### Request Body
```json
{
  "address_id": "ADDRESS_UUID",
  "store_id": 3,
  "payment_method": "razorpay",
  "idempotency_key": "chk-20261110-001",
  "notes": "Deliver after 5 PM"
}
```
Supported `payment_method` values: `"razorpay"` (default, creates `order_status="pending"`, `payment_status="pending"`) or `"cod"` (creates `order_status="confirmed"`, `payment_status="pending"`, finalizes `CouponUsage` immediately).

### `GET /api/orders/` — List Customer Orders
- Paginated via `CatalogPagination` (`20/page`, configurable `page_size` up to `100`), sorted `-created_at` (newest first).
- Optional `?status=` filter (`pending`, `confirmed`, `processing`, `shipped`, `out_for_delivery`, `delivered`, `cancelled`, `failed`; `400` if unknown).

### `GET /api/orders/<uuid:order_id>/` — Order Detail
- Returns owned order with `items`, `payments`, `shipping_address_snapshot`, `billing_address_snapshot`, totals, and timestamps (`404` for cross-user access).

### `POST /api/orders/<uuid:order_id>/cancel/` — Cancel Order
- Allowed only in `pending`, `confirmed`, or `processing` status (`400` if already `cancelled`, `delivered`, `shipped`, `out_for_delivery`, or `failed`).
- Releases linked `CouponUsage` cleanly.
- If `payment_status` was `paid` or `authorized`, preserves `payment_status` accurately and returns `"refund_status": "refund_pending_gateway_confirmation"` rather than falsely claiming a gateway refund succeeded.

### Staff Supervision Endpoints (`IsStaffOrAdmin`)
- `GET /api/orders/admin/` — paginated list of all orders with `?status=`, `?payment_status=`, `?store_id=`, and `?q=` filters (`403 Forbidden` to non-staff customers).
- `GET /api/orders/admin/<uuid:order_id>/` — full order, customer, snapshot, and payment inspection.
- `PATCH /api/orders/admin/<uuid:order_id>/status/` — transitions `order_status` cleanly according to `VALID_ORDER_TRANSITIONS` (`pending -> confirmed -> processing -> shipped -> out_for_delivery -> delivered`, etc.).
