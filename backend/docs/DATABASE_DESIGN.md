# Cocodly Database Design (Phase 7)

**Target DBMS:** PostgreSQL 18 (`django.db.backends.postgresql`)  
**ORM / Framework:** Django 5.2.19 + Django REST Framework 3.18.3  
**Scope:** Schema design, Django models, constraints, indexes, migrations, and Admin registration only (no data seeding, API views, JWT auth, payments, or frontend modifications in Phase 7).

---

## 1. Pre-Design Inspection Findings

### 1.1 Existing Frontend Domain Audit (`src/data/`, `src/types/`, `src/services/`, `src/context/`)
- **Context & Mock Persistence (`src/context/`, `src/services/`):** Four React context providers (`AuthProvider`, `StoreProvider`, `CartProvider`, `WishlistProvider`) persist browser state in `localStorage` keys (`decornxt_auth_v1`, `decornxt_accounts_v1`, `decornxt_store_v1`, `decornxt_cart_v1`, `decornxt_wishlist_v1`). Zero live backend `fetch`/`axios` calls exist yet.
- **Categories (`src/data/categories.ts`):** `36` observed categories with explicit integer IDs (`12` through `56`). `14` have original image URLs (`imagePath` populated); `22` have `null` thumbnails; `12` report `itemCount: 0`; all `36` category names are unique (max length `30`).
- **Products (`src/data/products.ts`):** `168` products (`166` in-stock, `2` out-of-stock), zero orphan category IDs, prices from `₹10` to `₹499` (original prices up to `₹699`). Unobserved fields remain explicitly nullable:
  - `2` out-of-stock products have `id: null` (preventing using external integer ID as SQL primary key).
  - `167` have `sku: null`, `shortDescription: null`, `descriptionBullets: null`, `deliveryEstimate: null`.
  - `165` have `stock: null` (`2` have `0`, `1` has `5`).
  - `161` have `ratingAverage: null` (`7` have observed averages with `reviewCount = 1`).
  - `1` product (`lavender-scented-tea-light-candles-pack-of-10`) has multi-image (`2`) gallery captures; max slug length `100`, max product name length `106`.
- **Stores (`src/data/stores.ts`):** `2` stores captured (`id: 3` **CHITRADURGA** with pincodes `577501`, `577502`; `id: 7` **Davangere** with empty pincodes `[]`). Street address, city, state, phone, email, and coordinates were not captured.

### 1.2 Pre-Existing PostgreSQL State & User Model Decision (`cocodly_db`)
Read-only inspection of `cocodly_db` (PostgreSQL 18.6) showed Phase 6 built-in Django tables already migrated (`admin` 3, `auth` 12, `contenttypes` 2, `sessions` 1) with `0` rows in `auth_user`, `django_admin_log`, and `django_session`.
- Switching to a custom `AUTH_USER_MODEL = 'accounts.User'` (UUID PK) triggered `InconsistentMigrationHistory: Migration admin.0001_initial is applied before its dependency accounts.0001_initial`.
- Per explicit project directive to preserve Phase 6 migration history without dropping existing tables or resetting `cocodly_db`, the schema uses Django's default `auth.User` (`integer` PK) and attaches customer-specific attributes (`phone_number`, `date_of_birth`, `profile_picture`) via a `OneToOneField` on `accounts.CustomerProfile` (`UUID` PK). Note: `auth_user.email` remains Django's default non-unique column so built-in `auth` migrations remain untouched; email uniqueness can be enforced in registration forms/serializers and a future `auth`/`accounts` migration if ever needed.

---

## 2. Entity Relationship Overview

```mermaid
erDiagram
    AuthUser ||--o| CustomerProfile : "has profile"
    AuthUser ||--o{ Address : "saves"
    AuthUser ||--o{ Cart : "owns per store"
    AuthUser ||--o{ Wishlist : "owns"
    AuthUser ||--o{ Order : "places"
    AuthUser ||--o{ EventInquiry : "submits (optional)"

    Category ||--o{ Category : "parent / children"
    Category ||--o{ Product : "categorizes"

    Product ||--o{ ProductImage : "has gallery"
    Product ||--o{ ProductSpecification : "has specs"
    Product ||--o{ CartItem : "added to"
    Product ||--o{ WishlistItem : "saved in"
    Product ||--o{ OrderItem : "referenced by (SET_NULL)"

    Store ||--o{ ServiceablePincode : "services"
    Store ||--o{ Cart : "dispatches (optional)"
    Store ||--o{ Order : "fulfills"
    Store ||--o{ EventInquiry : "assigned (optional)"

    Cart ||--o{ CartItem : "contains"
    Wishlist ||--o{ WishlistItem : "contains"
    Address ||--o{ Order : "shipping / billing"
    Order ||--o{ OrderItem : "snapshots"
```

---

## 3. Primary Key & Monetary Design Decisions

1. **UUIDs for Domain Entities vs Built-In `auth.User`:** `CustomerProfile`, `Product`, `ProductImage`, `ProductSpecification`, `ServiceablePincode`, `Cart`, `CartItem`, `Wishlist`, `WishlistItem`, `Address`, `Order`, `OrderItem`, and `EventInquiry` use `UUIDField(primary_key=True, default=uuid.uuid4, editable=False)`. `auth.User` retains its existing Phase 6 integer primary key for compatibility with `django_admin_log` and `django_migrations`.
2. **Preserved External Catalog/Store IDs:**
   - `Category.id` and `Store.id` use `BigAutoField` primary keys so existing external IDs (`Category` `12–56`, `Store` `3` Chitradurga and `7` Davangere) are preserved directly without remapping URL parameters like `?category_id=12`.
   - `Product.external_id` (`PositiveIntegerField(unique=True, null=True, blank=True)`) preserves all `166` observed numeric product IDs while allowing `NULL` for out-of-stock cards that omitted IDs.
3. **Monetary Precision:** All prices, charges, discounts, and order totals use `DecimalField(..., decimal_places=2)` (never `FloatField`) backed by non-negative `CheckConstraint`s.
4. **Honest Nullability:** `sku`, `original_price`, `stock_quantity`, `rating_average`, `short_description`, `description`, `delivery_estimate`, store contact/geo fields, and event date/guest count remain nullable so missing catalog/store data is never fabricated.
5. **Order History Immutability:** `OrderItem` stores `product_name`, `product_sku`, `unit_price`, and `total_price` snapshots alongside `product = ForeignKey(Product, on_delete=models.SET_NULL, null=True)`.

---

## 4. Schema Specification by App

### A. `apps.accounts`
- **`auth.User` (built-in `settings.AUTH_USER_MODEL`):**
  - `id` (`integer` PK), `username` (unique), `email`, `password` (Django PBKDF2 hash), `first_name`, `last_name`, `is_active`, `is_staff`, `date_joined`.
- **`CustomerProfile`:**
  - `id` (`UUIDField`, PK), `user` (`OneToOneField(settings.AUTH_USER_MODEL, CASCADE, related_name='profile')`), `phone_number` (`CharField(20)`, nullable, indexed), `date_of_birth` (`DateField`, nullable), `profile_picture` (`CharField(500)`, nullable), `created_at`, `updated_at`.

### B. `apps.categories`
- **`Category`:**
  - `id` (`BigAutoField`, PK), `name` (`CharField(120)`), `slug` (`SlugField(140)`, unique), `description` (`TextField`, nullable), `image_url` (`CharField(500)`, nullable), `parent` (`ForeignKey('self', PROTECT, null=True, related_name='children')`), `is_active` (`BooleanField`, default `True`), `display_order` (`PositiveIntegerField`, default `0`), `created_at`, `updated_at`.
  - Constraints & Indexes: `CheckConstraint` preventing self-parent (`parent IS NULL OR parent_id <> id`), indexes on `(is_active, display_order)`, `(is_active)`, and unique `slug`.

### C. `apps.products`
- **`Product`:**
  - `id` (`UUIDField`, PK), `external_id` (`PositiveIntegerField`, unique, nullable), `name` (`CharField(255)`), `slug` (`SlugField(255)`, unique), `sku` (`CharField(64)`, unique, nullable — empty string normalized to `NULL`), `category` (`ForeignKey(Category, PROTECT, related_name='products')`), `short_description` (`TextField`, nullable), `description` (`TextField`, nullable), `price` (`DecimalField(10, 2)`), `original_price` (`DecimalField(10, 2)`, nullable), `stock_quantity` (`IntegerField`, nullable), `rating_average` (`DecimalField(3, 2)`, nullable), `rating_count` (`PositiveIntegerField`, default `0`), `delivery_estimate` (`CharField(150)`, nullable), `is_featured` (`BooleanField`, default `False`), `is_available` (`BooleanField`, default `True`), `is_active` (`BooleanField`, default `True`), `created_at`, `updated_at`.
  - Constraints: `price >= 0`, `original_price IS NULL OR original_price >= 0`, `stock_quantity IS NULL OR stock_quantity >= 0`, `rating_average IS NULL OR (rating_average >= 0 AND rating_average <= 5)`.
  - Indexes: `(category, is_active)`, `(is_available, is_active)`, `(is_featured, is_active)`, `(name)`.
- **`ProductImage`:**
  - `id` (`UUIDField`, PK), `product` (`ForeignKey(Product, CASCADE, related_name='images')`), `image_url` (`CharField(500)`), `alt_text` (`CharField(255)`, nullable), `display_order` (`PositiveIntegerField`, default `0`), `is_primary` (`BooleanField`, default `False`), `created_at`.
  - Constraint: partial `UniqueConstraint` ensuring at most one `is_primary=True` image per `product`.
- **`ProductSpecification`:**
  - `id` (`UUIDField`, PK), `product` (`ForeignKey(Product, CASCADE, related_name='specifications')`), `name` (`CharField(120)`), `value` (`TextField`), `display_order` (`PositiveIntegerField`, default `0`).
  - Constraint: `UniqueConstraint(fields=['product', 'name'])`.

### D. `apps.stores`
- **`Store`:**
  - `id` (`BigAutoField`, PK), `name` (`CharField(120)`), `slug` (`SlugField(140)`, unique), `address` (`TextField`, blank default `""`), `city` (`CharField(100)`, blank default `""`), `state` (`CharField(100)`, blank default `""`), `pincode` (`CharField(10)`, nullable), `phone_number` (`CharField(20)`, nullable), `email` (`EmailField`, nullable), `latitude` (`DecimalField(9, 6)`, nullable), `longitude` (`DecimalField(9, 6)`, nullable), `is_active` (`BooleanField`, default `True`), `created_at`, `updated_at`.
  - Indexes: `(is_active)`, `(city, is_active)`.
- **`ServiceablePincode`:**
  - `id` (`UUIDField`, PK), `store` (`ForeignKey(Store, CASCADE, related_name='serviceable_pincodes')`), `pincode` (`CharField(10)`, indexed), `is_active` (`BooleanField`, default `True`), `created_at`.
  - Constraint: `UniqueConstraint(fields=['store', 'pincode'])`; multiple stores can still independently serve the same pincode.

### E. `apps.cart`
- **`Cart`:**
  - `id` (`UUIDField`, PK), `user` (`ForeignKey(settings.AUTH_USER_MODEL, CASCADE, related_name='carts')`), `store` (`ForeignKey(Store, SET_NULL, null=True, related_name='carts')`), `created_at`, `updated_at`.
  - Constraints: Partial `UniqueConstraint`s on `(user, store)` when `store IS NOT NULL`, and `(user)` when `store IS NULL` — guaranteeing one cart per store context (plus one storeless context) in PostgreSQL despite SQL `NULL != NULL`.
- **`CartItem`:**
  - `id` (`UUIDField`, PK), `cart` (`ForeignKey(Cart, CASCADE, related_name='items')`), `product` (`ForeignKey(Product, CASCADE, related_name='cart_items')`), `quantity` (`PositiveIntegerField`), `created_at`, `updated_at`.
  - Constraints: `quantity > 0` (`CheckConstraint`), `UniqueConstraint(fields=['cart', 'product'])`.

### F. `apps.wishlist`
- **`Wishlist`:**
  - `id` (`UUIDField`, PK), `user` (`ForeignKey(settings.AUTH_USER_MODEL, CASCADE, related_name='wishlists')`), `created_at`, `updated_at`.
- **`WishlistItem`:**
  - `id` (`UUIDField`, PK), `wishlist` (`ForeignKey(Wishlist, CASCADE, related_name='items')`), `product` (`ForeignKey(Product, CASCADE, related_name='wishlist_items')`), `created_at`.
  - Constraint: `UniqueConstraint(fields=['wishlist', 'product'])`.

### G. `apps.orders`
- **`Address`:**
  - `id` (`UUIDField`, PK), `user` (`ForeignKey(settings.AUTH_USER_MODEL, CASCADE, related_name='addresses')`), `full_name` (`CharField(150)`), `phone_number` (`CharField(20)`), `address_line_1` (`CharField(255)`), `address_line_2` (`CharField(255)`, nullable), `city` (`CharField(100)`), `state` (`CharField(100)`), `pincode` (`CharField(10)`, indexed), `landmark` (`CharField(255)`, nullable), `is_default` (`BooleanField`, default `False`), `created_at`, `updated_at`.
  - Constraint: partial `UniqueConstraint(fields=['user'], condition=Q(is_default=True))`.
- **`Order`:**
  - `id` (`UUIDField`, PK), `order_number` (`CharField(40)`, unique), `user` (`ForeignKey(settings.AUTH_USER_MODEL, PROTECT, related_name='orders')`), `store` (`ForeignKey(Store, PROTECT, related_name='orders')`), `shipping_address` (`ForeignKey(Address, SET_NULL, null=True, related_name='shipping_orders')`), `billing_address` (`ForeignKey(Address, SET_NULL, null=True, related_name='billing_orders')`), `subtotal` (`DecimalField(12, 2)`), `shipping_charge` (`DecimalField(10, 2)`), `discount_amount` (`DecimalField(10, 2)`), `total_amount` (`DecimalField(12, 2)`), `order_status` (`pending|confirmed|processing|out_for_delivery|delivered|cancelled`), `payment_status` (`pending|paid|failed|refunded`), `payment_method` (`CharField(40)`, nullable), `notes` (`TextField`, nullable), `created_at`, `updated_at`.
  - Constraints & Indexes: `CheckConstraint`s ensuring non-negative money totals; indexes on `(user, -created_at)`, `(store, order_status)`, `(order_status, -created_at)`.
- **`OrderItem`:**
  - `id` (`UUIDField`, PK), `order` (`ForeignKey(Order, CASCADE, related_name='items')`), `product` (`ForeignKey(Product, SET_NULL, null=True, related_name='order_items')`), `product_name` (`CharField(255)`), `product_sku` (`CharField(64)`, nullable), `quantity` (`PositiveIntegerField`), `unit_price` (`DecimalField(10, 2)`), `total_price` (`DecimalField(12, 2)`), `created_at`.
  - Constraints: `quantity > 0`, `unit_price >= 0`, `total_price >= 0`.

### H. `apps.events`
- **`EventInquiry`:**
  - `id` (`UUIDField`, PK), `user` (`ForeignKey(settings.AUTH_USER_MODEL, SET_NULL, null=True, related_name='event_inquiries')`), `event_type` (`CharField(60)` with `Birthday`, `Anniversary`, `Baby Shower`, `Other` choices), `customer_name` (`CharField(150)`), `email` (`EmailField`), `phone_number` (`CharField(20)`), `store` (`ForeignKey(Store, SET_NULL, null=True, related_name='event_inquiries')`), `event_date` (`DateField`, nullable), `guest_count` (`PositiveIntegerField`, nullable), `message` (`TextField`, nullable), `inquiry_status` (`new|contacted|quoted|closed`), `created_at`, `updated_at`.
  - Constraint: `guest_count IS NULL OR guest_count > 0`.
