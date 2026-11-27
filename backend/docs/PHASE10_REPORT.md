# Cocodly Phase 10 Report — Cart, Wishlist & Coupon Management

**Project:** `C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation`  
**Backend Directory:** `backend/`  
**DBMS Verified:** PostgreSQL 18.6 (`cocodly_db` on `127.0.0.1:5432`)  
**Stack:** Python 3.11.0 · Django 5.2.19 · DRF 3.18.3 · djangorestframework-simplejwt 5.5.1 · psycopg 3.3.8

---

## 1. Objective & Scope Guardrails

Implemented persistent authenticated customer shopping cart, persistent wishlist, atomic wishlist-to-cart transfer, and coupon validation/application APIs using PostgreSQL storage and SimpleJWT authentication, without modifying the Phase 1–5 React frontend or introducing Phase 11 checkout/order creation logic.

Preserved existing catalog/store data cleanly in `cocodly_db`:
- `products_product`: `168` (`166` available, `2` out-of-stock, `165` source-null stock counts)
- `categories_category`: `36`
- `stores_store`: `2`
- `stores_serviceablepincode`: `2`
- `products_productimage`: `169`
- `products_productspecification`: `5`

---

## 2. Database Schema & Migrations

Generated and applied reversible migration [`0002_coupon_cart_coupon_couponusage.py`](../apps/cart/migrations/0002_coupon_cart_coupon_couponusage.py) (bringing total applied migrations across Django apps to `39`):

1. **`Coupon` (`apps.cart.models.Coupon`):**
   - `id` (UUID PK), `code` (`Upper('code')` case-insensitive unique constraint + automatic strip/upper normalization), `description`, `discount_type` (`percentage` / `fixed`), `discount_value` (`> 0`, percentage `<= 100`), `minimum_cart_value` (`>= 0`), `maximum_discount_amount` (`> 0` when set), `starts_at` / `expires_at` (`expires_at > starts_at`), `max_total_uses` (`> 0`), `max_uses_per_user` (`> 0`), and `is_active`.
2. **`Cart.coupon` (`apps.cart.models.Cart`):**
   - Nullable `ForeignKey(Coupon, on_delete=SET_NULL, related_name='carts')` preserving customer cart items cleanly if a coupon is deleted or detached.
3. **`CouponUsage` (`apps.cart.models.CouponUsage`):**
   - `id` (UUID PK), `coupon` (FK), `user` (FK), nullable `order` (`ForeignKey('orders.Order', SET_NULL)` with partial `unique_coupon_usage_per_order` constraint when `order__isnull=False`), `discount_amount` (`>= 0`), and `used_at`.
   - **Deferred Redemption:** `CouponUsage` records are checked during validation/application but **not** inserted during cart preview (`POST /api/coupons/validate/`) or cart apply (`POST /api/cart/coupon/`). Consumption happens strictly during Phase 11 order confirmation.
4. **Django Admin (`apps/cart/admin.py`):**
   - Registered `CouponAdmin` and `CouponUsageAdmin`; exposed `coupon` in `CartAdmin`.

---

## 3. Implemented API Endpoints & Rules

All endpoints below enforce active JWT authentication (`IsActiveAuthenticated` + `JWTAuthentication`) and strict `request.user` ownership isolation:

- **Cart (`/api/cart/`):**
  - `GET /api/cart/` — fetch/initialize user cart with prefetched product/image summaries and authoritative server pricing breakdown.
  - `DELETE /api/cart/` — delete all items and detach any applied coupon cleanly.
  - `GET /api/cart/summary/` — return server-computed `item_count`, `total_quantity`, `subtotal`, `shipping`, `discount`, `grand_total`, `currency`, `coupon_valid`, `coupon_notice`, and attached `coupon`.
  - `POST /api/cart/items/` — add product via additive duplicate-item policy (`201` new line / `200` quantity increment) inside `transaction.atomic()` with row-level `select_for_update()` locking; rejects inactive/unavailable products (`400`) and enforces known `stock_quantity` limits strictly while permitting `stock_quantity=None` when `is_available=True`.
  - `PATCH /api/cart/items/<uuid:item_id>/` — update positive integer quantity (`400` on `<= 0` or excess stock; `404` for other users' items); auto-clears coupon if cart falls below `minimum_cart_value`.
  - `DELETE /api/cart/items/<uuid:item_id>/` — remove owned item (`404` on other users' items); auto-clears coupon if cart empties or drops below minimum.
  - `POST /api/cart/coupon/` & `DELETE /api/cart/coupon/` — apply (case-insensitive) or detach a coupon without clearing items and without creating `CouponUsage`.
- **Coupons (`/api/coupons/`):**
  - `POST /api/coupons/validate/` — read-only eligibility and discount preview computed solely from the user's persisted database cart (ignores client-supplied prices/subtotals/discounts).
- **Wishlist (`/api/wishlist/`):**
  - `GET /api/wishlist/`, `GET /api/wishlist/count/`, `POST /api/wishlist/items/`, `DELETE /api/wishlist/items/<uuid:item_id>/`, `DELETE /api/wishlist/` — saves active products (including out-of-stock products) while rejecting duplicate product entries cleanly (`400`).
  - `POST /api/wishlist/items/<uuid:item_id>/move-to-cart/` — transactional move via `add_product_to_cart`; if product is unavailable/out-of-stock or exceeds stock, transaction rolls back and preserves the wishlist item intact.

**Authoritative Calculation:** `shipping = ₹50.00` (`DEFAULT_SHIPPING_FEE`) when cart has items else `₹0.00`; percentage discounts round `ROUND_HALF_UP` to 2 decimals with optional `maximum_discount_amount` cap; total discount clamps cleanly to `[0.00, subtotal]` so `grand_total = max(0.00, subtotal + shipping - discount)`.

---

## 4. Created & Modified Files

### Created
- [`backend/apps/cart/services.py`](../apps/cart/services.py)
- [`backend/apps/cart/serializers.py`](../apps/cart/serializers.py)
- [`backend/apps/cart/views.py`](../apps/cart/views.py)
- [`backend/apps/cart/urls.py`](../apps/cart/urls.py)
- [`backend/apps/cart/coupon_urls.py`](../apps/cart/coupon_urls.py)
- [`backend/apps/cart/migrations/0002_coupon_cart_coupon_couponusage.py`](../apps/cart/migrations/0002_coupon_cart_coupon_couponusage.py)
- [`backend/apps/wishlist/services.py`](../apps/wishlist/services.py)
- [`backend/apps/wishlist/serializers.py`](../apps/wishlist/serializers.py)
- [`backend/apps/wishlist/views.py`](../apps/wishlist/views.py)
- [`backend/apps/wishlist/urls.py`](../apps/wishlist/urls.py)
- [`backend/docs/CART_WISHLIST_API.md`](./CART_WISHLIST_API.md)
- [`backend/docs/COUPON_SYSTEM.md`](./COUPON_SYSTEM.md)
- [`backend/docs/PHASE10_REPORT.md`](./PHASE10_REPORT.md)

### Modified
- [`backend/apps/cart/models.py`](../apps/cart/models.py) (added `DiscountType`, `Coupon`, `Cart.coupon`, `CouponUsage`)
- [`backend/apps/cart/admin.py`](../apps/cart/admin.py) (registered `CouponAdmin`, `CouponUsageAdmin`, updated `CartAdmin`)
- [`backend/config/urls.py`](../config/urls.py) (mounted `/api/cart/`, `/api/wishlist/`, `/api/coupons/`)
- [`backend/config/api_views.py`](../config/api_views.py) (updated `ApiRootView` phase and endpoint index)
- [`backend/apps/cart/tests.py`](../apps/cart/tests.py) (preserved 2 Phase 7 tests and added 14 Phase 10 constraint, Cart API, and Coupon API tests)
- [`backend/apps/wishlist/tests.py`](../apps/wishlist/tests.py) (preserved 1 Phase 7 test and added 5 Phase 10 Wishlist and atomic move-to-cart tests)

---

## 5. Verification Results

- **`manage.py check`:** `System check identified no issues (0 silenced).`
- **`manage.py check --database default` (PostgreSQL 18.6):** `System check identified no issues (0 silenced).`
- **`manage.py makemigrations --check --dry-run`:** `No changes detected`
- **`manage.py showmigrations`:** All `39` migrations across `13` apps applied (`[X]`).
- **`manage.py test apps.cart apps.wishlist --verbosity=2`:** **22/22 passed** (`apps.cart`: 16, `apps.wishlist`: 6) against PostgreSQL `test_cocodly_db`.
- **`manage.py test --verbosity=2`:** **65/65 passed** (`Ran 65 tests in 32.957s`) covering all Phases 6–10.
- **Live HTTP + PostgreSQL Smoke Test ([`live_phase10_smoke.py`](file:///C:/Users/Lenovo/.gemini/antigravity/brain/133975e6-9e99-4598-9dd3-16a9230918df/scratch/live_phase10_smoke.py)):** **PASS** against `manage.py runserver` and real catalog rows (`168` products, `36` categories, `2` stores), verifying JWT auth, wishlist + OOS handling, move-to-cart, case-insensitive coupon validation & cart application without creating `CouponUsage`, coupon removal, and cart/wishlist clearing with full cleanup afterward.
- **Frontend Regression (Untouched):**
  - `npm run typecheck` (`tsc -b`): **PASS** (exit `0`)
  - `npm run build` (`tsc -b && vite build`): **PASS** (`99 modules transformed`, built in `2.68s`)

---

## 6. Phase 11 Preparation Notes

- When Phase 11 implements checkout and `Order` creation:
  - Lock the `Cart`, `CartItem`, `Coupon` (`select_for_update()`), and `Product` rows atomically inside `transaction.atomic()`.
  - Re-run availability, known `stock_quantity`, and `evaluate_coupon_for_subtotal` inside the checkout transaction immediately before creating `Order` & `OrderItem` rows.
  - Insert `CouponUsage(coupon=cart.coupon, user=user, order=order, discount_amount=discount)` **only** upon confirmed order creation, then clear `cart.items` and `cart.coupon`.
