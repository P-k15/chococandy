# Cocodly Phase 7 Report — Database Design & Model Implementation

**Project:** `C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation`  
**Backend Directory:** `backend/`  
**DBMS Verified:** PostgreSQL 18.6 (`cocodly_db` on `127.0.0.1:5432`)  
**Stack:** Python 3.11.0 · Django 5.2.19 · Django REST Framework 3.18.3 · psycopg 3.3.8

---

## 1. Database Schema Overview

Phase 7 implements a normalized PostgreSQL relational schema across all eight backend Django apps (`accounts`, `categories`, `products`, `stores`, `cart`, `wishlist`, `orders`, `events`), documented in [`backend/docs/DATABASE_DESIGN.md`](./DATABASE_DESIGN.md).

During pre-implementation inspection of `cocodly_db`, existing Phase 6 core Django migrations (`admin`: 3, `auth`: 12, `contenttypes`: 2, `sessions`: 1) were found already applied with `auth.User` (`0` user/session/admin-log rows). Introducing a UUID custom `AUTH_USER_MODEL` directly on top of that applied history raised `InconsistentMigrationHistory` (`admin.0001_initial` applied before `accounts.0001_initial`). Per explicit project decision to preserve existing Phase 6 migration history without dropping tables or resetting migrations, the schema keeps Django's default `auth.User` as `AUTH_USER_MODEL` and places Cocodly customer attributes (`phone_number`, `date_of_birth`, `profile_picture`) onto `accounts.CustomerProfile`.

---

## 2. Models Implemented (`15` Domain Models + Built-In `auth.User`)

| App | Model | Primary Key | Role |
| :--- | :--- | :--- | :--- |
| `accounts` | `CustomerProfile` | `UUIDField` | `OneToOne` extension of `auth.User` (`phone_number`, `date_of_birth`, `profile_picture`) |
| `categories` | `Category` | `BigAutoField` | Self-referencing category tree preserving captured category IDs (`12–56`) |
| `products` | `Product` | `UUIDField` | Storefront catalog item preserving optional `external_id` & nullable source fields |
| `products` | `ProductImage` | `UUIDField` | Ordered product gallery images with single-primary constraint |
| `products` | `ProductSpecification` | `UUIDField` | Key-value product attributes / description bullets |
| `stores` | `Store` | `BigAutoField` | Storefront fulfillment hubs preserving captured store IDs (`3` Chitradurga, `7` Davangere) |
| `stores` | `ServiceablePincode` | `UUIDField` | Delivery pincodes mapped to stores (`577501`, `577502`, etc.) |
| `cart` | `Cart` | `UUIDField` | Active user cart scoped per store context (plus optional storeless cart) |
| `cart` | `CartItem` | `UUIDField` | Product line item inside a cart (`quantity > 0`) |
| `wishlist` | `Wishlist` | `UUIDField` | Saved-items list owned by a user |
| `wishlist` | `WishlistItem` | `UUIDField` | Product saved inside a wishlist |
| `orders` | `Address` | `UUIDField` | Customer shipping/billing delivery address |
| `orders` | `Order` | `UUIDField` | Storefront order header with `DecimalField` totals & status choices |
| `orders` | `OrderItem` | `UUIDField` | Historical snapshot of product name, SKU, unit price, quantity, total |
| `events` | `EventInquiry` | `UUIDField` | Event decoration inquiry supporting `Birthday`, `Anniversary`, `Baby Shower`, and extensible types |

Shared abstract timestamp/UUID base classes (`TimeStampedModel`, `UUIDTimeStampedModel`) live in `backend/config/models.py`.

---

## 3. Fields, Nullability & Relationships

- **Accounts (`apps/accounts/models.py`):** Uses built-in `auth.User` (`id`, `username`, `email`, `password` hashed via Django, `first_name`, `last_name`, `is_active`, `is_staff`, `date_joined`) paired with `CustomerProfile` (`user` `OneToOneField(CASCADE, related_name='profile')`, `phone_number`, `date_of_birth`, `profile_picture`, `created_at`, `updated_at`).
- **Categories (`apps/categories/models.py`):** `id`, `name`, `slug` (unique), `description` (nullable), `image_url` (nullable), `parent` (`ForeignKey('self', PROTECT, nullable, related_name='children')`), `is_active`, `display_order`, `created_at`, `updated_at`.
- **Products (`apps/products/models.py`):**
  - `Product`: `id` (UUID), `external_id` (unique nullable `PositiveIntegerField`), `name`, `slug` (unique), `sku` (unique nullable `CharField`; blank strings normalized to `NULL`), `category` (`ForeignKey(Category, PROTECT, related_name='products')`), `short_description` (nullable), `description` (nullable), `price` (`DecimalField(10, 2)`), `original_price` (`DecimalField(10, 2)`, nullable), `stock_quantity` (`IntegerField`, nullable), `rating_average` (`DecimalField(3, 2)`, nullable), `rating_count`, `delivery_estimate` (nullable), `is_featured`, `is_available`, `is_active`, `created_at`, `updated_at`.
  - `ProductImage`: `product` (`ForeignKey(Product, CASCADE, related_name='images')`), `image_url`, `alt_text` (nullable), `display_order`, `is_primary`, `created_at`.
  - `ProductSpecification`: `product` (`ForeignKey(Product, CASCADE, related_name='specifications')`), `name`, `value`, `display_order`.
- **Stores (`apps/stores/models.py`):** `Store` (`id`, `name`, `slug`, `address`, `city`, `state`, nullable `pincode`, `phone_number`, `email`, `latitude`, `longitude`, `is_active`, timestamps) and `ServiceablePincode` (`store` `ForeignKey(Store, CASCADE, related_name='serviceable_pincodes')`, `pincode`, `is_active`, `created_at`).
- **Cart (`apps/cart/models.py`):** `Cart` (`user` `CASCADE`, `store` `SET_NULL` nullable) and `CartItem` (`cart` `CASCADE`, `product` `CASCADE`, `quantity`).
- **Wishlist (`apps/wishlist/models.py`):** `Wishlist` (`user` `CASCADE`) and `WishlistItem` (`wishlist` `CASCADE`, `product` `CASCADE`).
- **Orders (`apps/orders/models.py`):**
  - `Address`: `user` (`CASCADE`), `full_name`, `phone_number`, `address_line_1`, `address_line_2` (nullable), `city`, `state`, `pincode`, `landmark` (nullable), `is_default`, timestamps.
  - `Order`: `order_number` (unique), `user` (`PROTECT`), `store` (`PROTECT`), `shipping_address` (`SET_NULL` nullable), `billing_address` (`SET_NULL` nullable), `subtotal`, `shipping_charge`, `discount_amount`, `total_amount`, `order_status` (`OrderStatus`: `pending`, `confirmed`, `processing`, `out_for_delivery`, `delivered`, `cancelled`), `payment_status` (`PaymentStatus`: `pending`, `paid`, `failed`, `refunded`), `payment_method` (nullable), `notes` (nullable), timestamps.
  - `OrderItem`: `order` (`CASCADE`), `product` (`SET_NULL` nullable), `product_name`, `product_sku` (nullable), `quantity`, `unit_price`, `total_price`, `created_at`.
- **Events (`apps/events/models.py`):** `EventInquiry` (`user` `SET_NULL` nullable, `event_type`, `customer_name`, `email`, `phone_number`, `store` `SET_NULL` nullable, `event_date` nullable, `guest_count` nullable, `message` nullable, `inquiry_status`: `new|contacted|quoted|closed`, timestamps).

---

## 4. Entity Relationship Summary

- Each `auth.User` owns one optional `CustomerProfile` (`1:1`), multiple saved `Address` records (`1:N`), store-scoped `Cart` containers (`1:N`), `Wishlist` containers (`1:N`), historical `Order` records (`1:N` protected), and optional `EventInquiry` submissions (`1:N` `SET_NULL`).
- `Category` forms a protected adjacency tree (`parent` -> `children`) and owns `Product` records (`PROTECT` prevents deleting non-empty categories).
- `Product` fans out via `CASCADE` to `ProductImage`, `ProductSpecification`, `CartItem`, and `WishlistItem`, while `OrderItem` uses `SET_NULL` with name/SKU/price snapshot columns so past orders remain intact even if catalog items change or are deleted.
- `Store` links (`1:N` `CASCADE`) to `ServiceablePincode` and (`PROTECT` / `SET_NULL`) to `Order`, `Cart`, and `EventInquiry`.

---

## 5. Constraints & Indexes

- **Uniqueness & Partial Uniqueness Constraints:**
  - `Category.slug`, `Product.slug`, `Product.external_id` (nullable), `Product.sku` (nullable), `Store.slug`, `Order.order_number`
  - `unique_primary_image_per_product` (`ProductImage`: partial unique on `product` where `is_primary=True`)
  - `unique_spec_name_per_product` (`ProductSpecification`: `(product, name)`)
  - `unique_store_pincode` (`ServiceablePincode`: `(store, pincode)`)
  - `unique_user_cart_per_store` (`Cart`: `(user, store)` where `store IS NOT NULL`) & `unique_user_storeless_cart` (`Cart`: `(user)` where `store IS NULL`)
  - `unique_product_per_cart` (`CartItem`: `(cart, product)`)
  - `unique_product_per_wishlist` (`WishlistItem`: `(wishlist, product)`)
  - `unique_default_address_per_user` (`Address`: partial unique on `user` where `is_default=True`)
- **Check Constraints:**
  - `category_not_self_parent` (`parent IS NULL OR parent_id <> id`)
  - `product_price_non_negative`, `product_original_price_non_negative`, `product_stock_non_negative`, `product_rating_range` (`0 <= rating_average <= 5`)
  - `cart_item_quantity_gt_zero` (`quantity > 0`)
  - `order_subtotal_non_negative`, `order_shipping_non_negative`, `order_discount_non_negative`, `order_total_non_negative`
  - `order_item_quantity_gt_zero` (`quantity > 0`), `order_item_unit_price_non_negative`, `order_item_total_price_non_negative`
  - `event_inquiry_guest_count_positive` (`guest_count IS NULL OR guest_count > 0`)
- **Indexes:** Explicit indexes covering category slug/active/order, product category/availability/featured/name, product image & spec ordering, store active/city, pincode lookups, cart user/store, default addresses, order user/store/status/date sorting, and event inquiry status/type/date.

---

## 6. Migration Files Generated

Initial migrations (`0001_initial.py`) were generated cleanly for all 8 apps:
1. `backend/apps/accounts/migrations/0001_initial.py`
2. `backend/apps/categories/migrations/0001_initial.py`
3. `backend/apps/products/migrations/0001_initial.py`
4. `backend/apps/stores/migrations/0001_initial.py`
5. `backend/apps/cart/migrations/0001_initial.py`
6. `backend/apps/wishlist/migrations/0001_initial.py`
7. `backend/apps/orders/migrations/0001_initial.py`
8. `backend/apps/events/migrations/0001_initial.py`

---

## 7. Migration Execution Results (`cocodly_db`)

Executed `python manage.py migrate` cleanly against PostgreSQL 18.6 (`cocodly_db`):
- All 8 new `0001_initial` migrations applied `OK` (`accounts`, `stores`, `categories`, `products`, `cart`, `events`, `orders`, `wishlist`).
- Existing Phase 6 migrations (`admin`: 3, `auth`: 12, `contenttypes`: 2, `sessions`: 1) remained untouched (`26` total rows in `django_migrations`, `21` rows in `django_content_type`, `84` rows in `auth_permission`).
- `python manage.py showmigrations` shows `[X]` across all 12 migrated app labels, and `python manage.py makemigrations --check --dry-run` exits `0` (`No changes detected`).
- Verified `25` public PostgreSQL tables exist cleanly without SQLite fallback or data loss.

---

## 8. Django Admin Registration

Registered all `15` Phase 7 models with tailored `list_display`, `list_filter`, `search_fields`, `ordering`, `readonly_fields`, `prepopulated_fields`, and tabular inlines (`ProductImageInline`, `ProductSpecificationInline`, `ServiceablePincodeInline`, `CartItemInline`, `WishlistItemInline`, `OrderItemInline`):
- Verified via live `django.contrib.admin.site._registry` inspection (`17` total registered models including `auth.User` and `auth.Group`) and live `manage.py runserver` serving `GET /admin/login/` (`200 OK`) and `GET /api/health/` (`200 OK`).

---

## 9. Test & Verification Results

### Backend & PostgreSQL (`cocodly_db` / `test_cocodly_db`)
- **`python manage.py check`:** **PASS** (`0 issues (0 silenced)`)
- **`python manage.py check --database default`:** **PASS** (`0 issues (0 silenced)`)
- **`python manage.py makemigrations --check --dry-run`:** **PASS** (`No changes detected`)
- **`python manage.py test --verbosity=2`:** **PASS — `21` passed, `0` failed, `0` skipped** (in `4.139s` against real PostgreSQL database `test_cocodly_db`):
  - `apps.accounts.tests`: `2` passed (user password hashing, `CustomerProfile` 1:1 relation & uniqueness)
  - `apps.categories.tests`: `3` passed (hierarchy, unique slug, self-parent `ValidationError` + `IntegrityError`)
  - `apps.products.tests`: `2` passed (nullable fields, multiple `NULL` SKUs, duplicate non-null SKU, images, primary-image uniqueness, specs)
  - `apps.stores.tests`: `1` passed (Store IDs `3`/`7`, multiple pincodes, duplicate `(store, pincode)` rejection, cross-store pincode reuse)
  - `apps.cart.tests`: `2` passed (store & storeless cart uniqueness, positive quantity check, no duplicate cart items)
  - `apps.wishlist.tests`: `1` passed (wishlist creation & duplicate product prevention)
  - `apps.orders.tests`: `2` passed (`DecimalField` precision, status choices, historical snapshot retention after `Product.delete()`, non-negative constraint)
  - `apps.events.tests`: `2` passed (nullable `user`/`store`, extensible `event_type`, positive `guest_count` constraint)
  - `config.tests`: `6` passed (`/api/health/`, `/api/`, CORS GET & preflight for `http://localhost:5173`, standard JSON `404`/`405`, `postgresql` engine assertion)
- **Live Server & Admin Check (`verify_admin_and_runserver.py`):** **PASS** (`17` registered Admin models verified; live `manage.py runserver` `/api/health/` `200 OK`; `/admin/login/` `200 OK`).

### Frontend Compatibility (`decornxt-recreation/`)
- **`npm run typecheck` (`tsc -b`):** **PASS** (exit `0`)
- **`npm run build` (`vite build`):** **PASS** (`99` modules built in `2.65s`)
- **`verify_phase2.mjs`:** **PASS** (`6/6` checks)
- **`verify_phase3.mjs`:** **PASS** (`10/10` checks)
- **`verify_phase4.mjs`:** **PASS** (`10/10` checks)

---

## 10. Unresolved Issues & Scope Notes

- **None blocking Phase 7 completion.**
- Note on `auth.User` compatibility decision: Built-in `auth_user` uses Django's default integer PK and non-unique SQL `email` column to keep `cocodly_db`'s Phase 6 `auth`/`admin` migration history intact cleanly. Uniqueness of customer `email` on registration/account APIs will be enforced in Phase 8 serialization/application logic cleanly (or migrated later if ever warranted).

---

## 11. Assumptions Made

1. **`CustomerProfile.profile_picture` Field Type:** Implemented as nullable `CharField(max_length=500)` rather than `ImageField` so asset/URL paths work cleanly without introducing an unrequested `Pillow` binary dependency or media-upload pipeline in Phase 7.
2. **Product Specifications Separation:** Observed bullet lists (`descriptionBullets` on `lavender-scented-tea-light-candles-pack-of-10`) map naturally onto `ProductSpecification` in Phase 8 seeding, alongside `Product.short_description` and `Product.description`.
3. **Zero Fabricated Data:** All `15` new PostgreSQL tables contain `0` rows right now; Phase 2–4 seed data (`168` products, `36` categories, `2` stores) was not loaded into PostgreSQL in Phase 7 per scope constraints.

---

## 12. Confirmation Regarding Frontend Behavior

Zero files under `src/`, `public/`, `index.html`, or `vite.config.ts` were modified in Phase 7. All Phase 1–5 components, routing, branding (`Cocodly`), catalog assets, and `localStorage` mock services remain completely unchanged and verified by `tsc`, `vite build`, and regression suites Phases 2–4.
