# Cocodly Cart & Wishlist REST API Reference (Phase 10)

All endpoints listed below require an authenticated, active user authenticated with a JWT Bearer token (`Authorization: Bearer <access_token>`), enforced by DRF `JWTAuthentication` and `IsActiveAuthenticated`.

Missing, malformed, expired, blacklisted, or inactive-account requests are rejected (`401` / `403`). Every cart and wishlist record is strictly isolated to `request.user`—accessing or modifying another user's item returns `404 Not Found`.

---

## 1. Cart Pricing & Stock Policy

- **Authoritative Server Calculation:** All unit prices, line totals, shipping fees, coupon discounts, and grand totals are computed strictly server-side from database `Product.price` and `Coupon` records. Any `price`, `subtotal`, `discount`, or `grand_total` fields sent in request bodies are ignored.
- **Shipping Rule:**
  - Empty cart (`item_count == 0`): **`₹0.00`** shipping, **`₹0.00`** grand total.
  - Non-empty cart (`item_count >= 1`): **`₹50.00`** flat shipping fee (`DEFAULT_SHIPPING_FEE = Decimal('50.00')`).
- **Grand Total Formula:**
  - `grand_total = max(0.00, subtotal + shipping - discount)`
- **Stock & Availability Enforcement (`validate_product_for_cart`):**
  - Rejects inactive products (`is_active=False`) and products in inactive categories (`category.is_active=False`).
  - Rejects out-of-stock products (`is_available=False` or `stock_quantity <= 0`).
  - When `Product.stock_quantity` is set (non-null), enforces `desired_quantity <= stock_quantity` on both `POST /api/cart/items/` (additive total quantity) and `PATCH /api/cart/items/<item_id>/`.
  - When `Product.stock_quantity` is `None` (true for catalog items imported from scraped sources without explicit unit counts), allows positive integer quantities up to `2147483647` as long as `is_available=True`.
- **Store Scoping (Optional):**
  - Carts default to the user's storeless cart (`store=None`).
  - Pass optional `?store_id=<int>` (query parameter) or `"store_id": <int>` (JSON body) to target an active store's cart (`Store.is_active=True`). Invalid/inactive `store_id` values return `400 Bad Request`.

---

## 2. Cart Endpoints (`/api/cart/`)

### `GET /api/cart/`
Retrieve (or lazily initialize) the authenticated user's persistent cart.

**Query Parameters:** `store_id` *(optional integer)*

**Response (`200 OK`):**
```json
{
  "id": "uuid",
  "store": null,
  "items": [
    {
      "id": "uuid",
      "product": {
        "id": "uuid",
        "external_id": 101,
        "name": "Chrome Balloon Pack",
        "slug": "chrome-balloon-pack",
        "sku": null,
        "category": { "id": 12, "name": "Balloons", "slug": "balloons" },
        "price": "120.00",
        "original_price": "150.00",
        "stock_quantity": null,
        "is_available": true,
        "is_active": true,
        "primary_image": {
          "id": "uuid",
          "image_url": "http://.../assets/images/products/101.jpg",
          "alt_text": "Chrome Balloon Pack",
          "display_order": 0,
          "is_primary": true
        }
      },
      "quantity": 2,
      "unit_price": "120.00",
      "line_total": "240.00",
      "is_available_for_purchase": true,
      "created_at": "2026-11-10T...",
      "updated_at": "2026-11-10T..."
    }
  ],
  "coupon": null,
  "summary": {
    "item_count": 1,
    "total_quantity": 2,
    "subtotal": "240.00",
    "shipping": "50.00",
    "discount": "0.00",
    "grand_total": "290.00",
    "currency": "INR",
    "coupon_valid": true,
    "coupon_notice": null
  },
  "created_at": "2026-11-10T...",
  "updated_at": "2026-11-10T..."
}
```

### `GET /api/cart/summary/`
Return server-computed cart totals and attached coupon metadata.

**Response (`200 OK`):**
```json
{
  "item_count": 1,
  "total_quantity": 2,
  "subtotal": "240.00",
  "shipping": "50.00",
  "discount": "0.00",
  "grand_total": "290.00",
  "currency": "INR",
  "coupon_valid": true,
  "coupon_notice": null,
  "coupon": null
}
```

### `POST /api/cart/items/`
Add a product to the cart using an additive duplicate-item policy (adding an existing product increments its quantity cleanly rather than creating duplicate rows).

**Request Body:**
```json
{
  "product_id": "uuid",
  "quantity": 1,
  "store_id": null
}
```
- `quantity` defaults to `1` if omitted (`1 <= quantity <= 2147483647`).

**Responses:**
- `201 Created`: New `CartItem` created (`{"message": "Added to cart.", "item": {...}, "cart": {...}}`).
- `200 OK`: Existing `CartItem` quantity incremented (`{"message": "Updated cart item quantity.", "item": {...}, "cart": {...}}`).
- `400 Bad Request`: Invalid quantity, out-of-stock/inactive product, insufficient stock, or invalid `store_id`.
- `404 Not Found`: `product_id` does not exist.

### `PATCH /api/cart/items/<uuid:item_id>/`
Set a positive integer `quantity` on an owned `CartItem`.

**Request Body:**
```json
{
  "quantity": 3
}
```
- Rejects `quantity <= 0` with `400 Bad Request`.
- Automatically clears any attached coupon if the new subtotal falls below `coupon.minimum_cart_value`.

**Responses:** `200 OK` (`{"message": "Cart item updated.", "cart": {...}}`), `400 Bad Request`, `404 Not Found`.

### `DELETE /api/cart/items/<uuid:item_id>/`
Delete an owned `CartItem`. If the cart becomes empty or drops below coupon minimum, any applied coupon is automatically cleared.

**Responses:** `200 OK` (`{"message": "Removed from cart.", "cart": {...}}`), `404 Not Found`.

### `DELETE /api/cart/`
Clear all items and detach any applied coupon on the user's cart (`shipping` and `grand_total` reset to `"0.00"`).

**Responses:** `200 OK` (`{"message": "Cart cleared.", "cart": {...}}`).

### `POST /api/cart/coupon/`
Validate and apply a coupon code (case-insensitive) to the user's cart.

**Request Body:**
```json
{
  "code": "SAVE10",
  "store_id": null
}
```
**Responses:** `200 OK` (`{"message": "Coupon SAVE10 applied.", "cart": {...}}`), `400 Bad Request` (invalid, inactive, future/expired, empty cart, below minimum, or usage limit reached).

### `DELETE /api/cart/coupon/`
Detach any active coupon from the cart while keeping all cart items intact.

**Responses:** `200 OK` (`{"message": "Coupon removed from cart.", "cart": {...}}`).

---

## 3. Coupon Validation Endpoint (`/api/coupons/`)

### `POST /api/coupons/validate/`
Read-only eligibility and discount preview against the authenticated user's persisted database cart.

**Request Body:**
```json
{
  "code": "SAVE10",
  "store_id": null
}
```

**Response (`200 OK`):**
```json
{
  "valid": true,
  "code": "SAVE10",
  "discount_type": "percentage",
  "discount_value": "10.00",
  "discount_amount": "24.00",
  "subtotal": "240.00",
  "shipping": "50.00",
  "grand_total": "266.00",
  "currency": "INR",
  "coupon": { ... },
  "message": "Coupon SAVE10 is valid and saves ₹24.00."
}
```
- Returns `400 Bad Request` when the coupon is nonexistent, inactive, not started, expired, applied to an empty cart, below `minimum_cart_value`, or has reached `max_total_uses` / `max_uses_per_user`.

---

## 4. Wishlist Endpoints (`/api/wishlist/`)

### `GET /api/wishlist/`
Retrieve the authenticated user's persistent wishlist with item summaries and `count`.

### `GET /api/wishlist/count/`
Return `{"count": <int>}` representing saved wishlist items owned by the authenticated user.

### `POST /api/wishlist/items/`
Save an active catalog product to the wishlist (prevents duplicates cleanly with `400 Bad Request`). Out-of-stock active products (`is_available=False` or `stock_quantity=0`) **can** be saved to the wishlist.

**Request Body:**
```json
{
  "product_id": "uuid"
}
```
**Responses:** `201 Created` (`{"message": "Added to wishlist.", "item": {...}, "wishlist": {...}, "count": 1}`), `400 Bad Request`, `404 Not Found`.

### `DELETE /api/wishlist/items/<uuid:item_id>/`
Remove an owned `WishlistItem`. Returns `404 Not Found` if missing or owned by another user.

### `DELETE /api/wishlist/`
Remove all wishlist items belonging to the authenticated user (`count` resets to `0`).

### `POST /api/wishlist/items/<uuid:item_id>/move-to-cart/`
Atomically move an owned wishlist item into the shopping cart (`transaction.atomic()`):
- Optional Body: `{"quantity": 1, "store_id": null}` (defaults `quantity` to `1`).
- Enforces product availability and `stock_quantity` via `add_product_to_cart`.
- If cart addition fails (e.g., item is out-of-stock or requested quantity exceeds known stock), returns `400 Bad Request`, leaves the cart unmodified, and **preserves the item in the wishlist**.
- Only deletes the `WishlistItem` after cart insertion succeeds (`200 OK`: `{"message": "Moved item to cart.", "cart": {...}, "wishlist_count": 0}`).
