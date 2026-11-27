# Cocodly Coupon System Architecture (Phase 10)

## 1. PostgreSQL Schema (`apps/cart/models.py`)

Implemented via migration [`0002_coupon_cart_coupon_couponusage.py`](../apps/cart/migrations/0002_coupon_cart_coupon_couponusage.py):

### `Coupon` (`cart_coupon`)
| Field | Type / Constraint | Purpose |
| :--- | :--- | :--- |
| `id` | `UUIDField(primary_key=True)` | Non-sequential identifier |
| `code` | `CharField(max_length=64, unique=True)` + `UniqueConstraint(Upper('code'))` | Case-insensitive unique promo code (normalized via `.strip().upper()` in `clean()`/`save()`) |
| `description` | `TextField(blank=True)` | Optional promotional copy |
| `discount_type` | `CharField(choices=['percentage', 'fixed'])` | Discount strategy (`DiscountType`) |
| `discount_value` | `DecimalField(10, 2)` | Percent (`<= 100`) or flat INR amount (`> 0`) |
| `minimum_cart_value` | `DecimalField(10, 2)` | Minimum item subtotal required (`>= 0`) |
| `maximum_discount_amount` | `DecimalField(10, 2), null=True` | Optional cap in INR for percentage discounts (`> 0` when set) |
| `starts_at` / `expires_at` | `DateTimeField(null=True)` | Optional validity window (`expires_at > starts_at` check constraint) |
| `max_total_uses` | `PositiveIntegerField(null=True)` | Optional global redemption cap (`> 0` when set) |
| `max_uses_per_user` | `PositiveIntegerField(null=True)` | Optional per-user redemption cap (`> 0` when set) |
| `is_active` | `BooleanField(default=True)` | Administrative toggle |

### `Cart.coupon`
- Nullable `ForeignKey(Coupon, on_delete=SET_NULL, related_name='carts')` linking an applied coupon to a user's persistent cart without losing items if a coupon is later deleted.

### `CouponUsage` (`cart_couponusage`)
| Field | Type / Constraint | Purpose |
| :--- | :--- | :--- |
| `id` | `UUIDField(primary_key=True)` | Non-sequential identifier |
| `coupon` | `ForeignKey(Coupon, CASCADE, related_name='usages')` | Redeemed coupon |
| `user` | `ForeignKey(AUTH_USER_MODEL, CASCADE, related_name='coupon_usages')` | Redeeming customer |
| `order` | `ForeignKey('orders.Order', SET_NULL, null=True, blank=True)` | Linked Phase 11 checkout order (`unique_coupon_usage_per_order` partial constraint when non-null) |
| `discount_amount` | `DecimalField(10, 2)` | Actual INR discount applied (`>= 0`) |
| `used_at` | `DateTimeField(auto_now_add=True)` | Redemption timestamp |

---

## 2. Evaluation & Calculation Rules (`apps/cart/services.py`)

`evaluate_coupon_for_subtotal(coupon, user, subtotal, now=None)` executes deterministic validation in order:

1. **Existence & Normalization:** Input codes are trimmed and uppercased (`code.strip().upper()`) and looked up case-insensitively (`code__iexact`).
2. **Active Toggle:** Rejects coupons where `is_active=False`.
3. **Schedule Window:**
   - Rejects if `starts_at` is set and `now < starts_at`.
   - Rejects if `expires_at` is set and `now >= expires_at`.
4. **Non-Empty Cart & Minimum Subtotal:** Rejects when `subtotal <= 0` or `subtotal < minimum_cart_value`.
5. **Global & Per-User Usage Caps:**
   - Rejects when `CouponUsage.objects.filter(coupon=coupon).count() >= max_total_uses`.
   - Rejects when `CouponUsage.objects.filter(coupon=coupon, user=user).count() >= max_uses_per_user`.
6. **Discount Formula & Clamping:**
   - **Percentage:** `ROUND_HALF_UP((subtotal * discount_value) / 100, 0.01)`, clamped to `maximum_discount_amount` if configured.
   - **Fixed:** `discount_value` rounded to 2 decimal places.
   - **Subtotal Safety Cap:** `discount = max(0.00, min(subtotal, raw_discount))` guarantees `discount` never exceeds `subtotal` and `grand_total = subtotal + shipping - discount` never goes negative.

---

## 3. Coupon Lifecycle Across Cart & Phase 11 Checkout

- **Preview (`POST /api/coupons/validate/`):** Strictly read-only. Never mutates the cart and never creates `CouponUsage` records.
- **Apply (`POST /api/cart/coupon/`):** Locks cart and coupon rows inside `transaction.atomic()`, verifies full eligibility against persisted cart items, and sets `cart.coupon`. **Does NOT create `CouponUsage` rows**—so users can switch, test, remove, or abandon carts without burning coupon eligibility.
- **Cart Mutations (`PATCH` / `DELETE` cart items):** Automatically re-checks `_sync_cart_coupon_locked`. If the cart empties or the subtotal falls below `minimum_cart_value`, `cart.coupon` is automatically cleared cleanly.
- **Post-Application Deactivation/Expiry:** If an applied coupon becomes inactive/expired later, `calculate_cart_summary` gracefully computes `discount = 0.00`, flags `coupon_valid = False`, and emits `coupon_notice` instead of failing requests.
- **Redemption Recording (Reserved for Phase 11 Checkout):** `CouponUsage` records are intended to be inserted atomically inside the Phase 11 order-creation service alongside final coupon re-validation and order persistence.
