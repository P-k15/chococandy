# Cocodly REST API Reference (Phases 6–9)

**Base URL (Local Dev):** `http://127.0.0.1:8000`  
**Content-Type:** `application/json`  
**Authentication Scheme:** `Authorization: Bearer <jwt_access_token>` (only required where noted)

---

## Standard Error Format (`400` / `401` / `403` / `404` / `405` / `429`)

```json
{
  "success": false,
  "error": {
    "code": "validation_error",
    "message": "Request validation failed.",
    "status_code": 400,
    "details": {
      "min_price": ["Invalid price filter \"abc\"."]
    }
  }
}
```

---

## 1. Foundation Endpoints

### `GET /api/`
- **Auth:** Public (`AllowAny`)
- **Response (`200 OK`):** API metadata and endpoint index.

### `GET /api/health/`
- **Auth:** Public (`AllowAny`)
- **Response (`200 OK`):**
```json
{
  "status": "ok",
  "application": "Cocodly API"
}
```

---

## 2. Authentication Endpoints (`/api/auth/`)

### `POST /api/auth/register/`
- **Auth:** Public (`AllowAny`), throttled (`auth_register`: `10/min`)
- **Request:** `first_name`, `last_name`, `email`, `phone_number`, `password`, `password_confirm`, optional `date_of_birth` (`YYYY-MM-DD`)
- **Response (`201 Created`):** `{"message": "Registration successful.", "user": {...}, "tokens": {"access": "...", "refresh": "..."}}`
- **Errors:** `400` (missing/invalid fields, duplicate/case-insensitive email, mismatch, weak password), `429`

### `POST /api/auth/login/`
- **Auth:** Public (`AllowAny`), throttled (`auth_login`: `10/min`)
- **Request:** `{"email": "...", "password": "..."}`
- **Response (`200 OK`):** `{"message": "Login successful.", "user": {...}, "tokens": {"access": "...", "refresh": "..."}}`
- **Errors:** `400`, `401` (invalid credentials or inactive user), `429`

### `POST /api/auth/token/refresh/`
- **Auth:** Public (`AllowAny`)
- **Request:** `{"refresh": "..."}`
- **Response (`200 OK`):** `{"access": "...", "refresh": "..."}` (rotated; prior refresh blacklisted)
- **Errors:** `400`, `401` (expired, invalid, or blacklisted token)

### `POST /api/auth/logout/`
- **Auth:** Required (`Bearer <access>`)
- **Request:** `{"refresh": "..."}`
- **Response (`200 OK`):** `{"message": "Logout successful."}`
- **Errors:** `400` (missing, already blacklisted, malformed, or another user's token), `401`

### `GET /api/auth/me/` & `PATCH /api/auth/me/`
- **Auth:** Required (`Bearer <access>`)
- **`GET` Response (`200 OK`):** Safe profile (`id`, `email`, `first_name`, `last_name`, `phone_number`, `date_of_birth`, `profile_picture`, `role`, `date_joined`)
- **`PATCH` Request:** Partial update (`first_name`, `last_name`, `phone_number`, `date_of_birth`, `profile_picture`)
- **`PATCH` Response (`200 OK`):** `{"message": "Profile updated successfully.", "user": {...}}`
- **Errors:** `400`, `401`

### `POST /api/auth/password/forgot/`
- **Auth:** Public (`AllowAny`), throttled (`auth_password_forgot`: `5/min`)
- **Request:** `{"email": "..."}`
- **Response (`200 OK`):** `{"message": "If an account with that email exists, password reset instructions have been sent."}`
- **Errors:** `400`, `429`

### `POST /api/auth/password/reset/`
- **Auth:** Public (`AllowAny`), throttled (`auth_password_reset`: `5/min`)
- **Request:** `{"token": "<uidb64>.<token>", "new_password": "...", "new_password_confirm": "..."}`
- **Response (`200 OK`):** `{"message": "Password has been reset successfully."}`
- **Errors:** `400` (invalid/expired/reused token, password validation mismatch), `429`

---

## 3. Category Endpoints (`/api/categories/`)

### `GET /api/categories/`
- **Auth:** Public (`AllowAny`), read-only
- **Query Params:**
  - `parent` (optional): `root` / `null` for top-level categories, numeric category ID, or parent `slug`
- **Example Request:** `GET /api/categories/?parent=root`
- **Example Response (`200 OK`):**
```json
{
  "count": 36,
  "results": [
    {
      "id": 12,
      "name": "Balloons Metallic",
      "slug": "balloons-metallic",
      "description": null,
      "image_url": "/assets/images/categories/6a80ad977b36a.jpeg",
      "resolved_image_url": "http://127.0.0.1:8000/assets/images/categories/6a80ad977b36a.jpeg",
      "parent": null,
      "display_order": 0,
      "is_active": true,
      "product_count": 8,
      "created_at": "2026-11-10T18:35:00+05:30",
      "updated_at": "2026-11-10T18:35:00+05:30"
    }
  ]
}
```
- **Errors:** `400` (`?parent=` empty string)

### `GET /api/categories/<slug>/`
- **Auth:** Public (`AllowAny`), read-only
- **Example Request:** `GET /api/categories/balloons-metallic/`
- **Response (`200 OK`):** Category object with nested `children` array of active child categories.
- **Errors:** `404` (unknown or inactive category)

### `GET /api/categories/<slug>/products/`
- **Auth:** Public (`AllowAny`), read-only
- **Query Params:** Supports pagination (`page`, `page_size` up to `100`), search (`q` / `search`), `min_price`, `max_price`, `is_available` / `in_stock`, `is_featured`, `ordering` / `sort`.
- **Example Request:** `GET /api/categories/deepa-diya/products/?ordering=price`
- **Response (`200 OK`):** Paginated product list (`count`, `total_pages`, `page`, `page_size`, `next`, `previous`, `results`).
- **Errors:** `400` (invalid filter), `404` (unknown or inactive category)

---

## 4. Product Endpoints (`/api/products/`)

### `GET /api/products/`
- **Auth:** Public (`AllowAny`), read-only
- **Query Params:**
  - `page` (int, default `1`), `page_size` (int `1–100`, default `20`)
  - `search` / `q` (string matched against `name`, `sku`, `slug`, `category.name`, or exact numeric `external_id`)
  - `category_id` (int) or `category` (int ID or `slug`)
  - `min_price` (non-negative decimal), `max_price` (non-negative decimal)
  - `is_available` / `in_stock` (`true` / `false`), `is_featured` (`true` / `false`)
  - `ordering` / `sort`: `price`, `price_asc`, `-price`, `price_desc`, `name`, `name_asc`, `-name`, `name_desc`, `newest`, `-created_at`, `oldest`, `created_at`
- **Example Request:** `GET /api/products/?category_id=56&min_price=20&max_price=100&ordering=price`
- **Example Response (`200 OK`):**
```json
{
  "count": 1,
  "total_pages": 1,
  "page": 1,
  "page_size": 20,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": "uuid-value",
      "external_id": 175,
      "name": "Lavender Scented Tea Light Candles (Pack of 10)",
      "slug": "lavender-scented-tea-light-candles-pack-of-10",
      "sku": "1168",
      "category": {
        "id": 56,
        "name": "Deepa/Diya",
        "slug": "deepa-diya",
        "image_url": null,
        "resolved_image_url": null,
        "display_order": 35
      },
      "price": "49.00",
      "original_price": "99.00",
      "discount_percent": 51,
      "stock_quantity": 5,
      "rating_average": null,
      "rating_count": 0,
      "delivery_estimate": "within 1 Hour delivery",
      "is_featured": true,
      "is_available": true,
      "is_active": true,
      "primary_image": {
        "id": "uuid-value",
        "image_url": "/assets/images/products/6ae9ebaed5cf2.jpeg",
        "resolved_image_url": "http://127.0.0.1:8000/assets/images/products/6ae9ebaed5cf2.jpeg",
        "alt_text": "Lavender Scented Tea Light Candles (Pack of 10)",
        "display_order": 0,
        "is_primary": true
      },
      "created_at": "...",
      "updated_at": "..."
    }
  ]
}
```
- **Errors:** `400` (invalid filter/sort parameter), `404` (out-of-range page)

### `GET /api/products/search/?q=<query>`
- **Auth:** Public (`AllowAny`), read-only
- **Query Params:** `q` (search string across product name, SKU, slug, category name, numeric external ID; empty `q` safely returns `count: 0, results: []`), plus `page`, `page_size`, `min_price`, `max_price`, `category_id`, `ordering`.
- **Example Request:** `GET /api/products/search/?q=candle&page_size=10`
- **Response (`200 OK`):** Paginated matching products.
- **Errors:** `400` (invalid secondary filter/sort)

### `GET /api/products/<identifier>/`
- **Auth:** Public (`AllowAny`), read-only
- **Path Param:** `identifier` supports UUID (`Product.id`), `slug`, or numeric `external_id`.
- **Example Request:** `GET /api/products/lavender-scented-tea-light-candles-pack-of-10/`
- **Response (`200 OK`):** Full product detail including `short_description`, `description`, ordered `images` array, and ordered `specifications` array.
- **Errors:** `404` (unknown, inactive, or inactive-category product)

---

## 5. Store Endpoints (`/api/stores/`)

### `GET /api/stores/`
- **Auth:** Public (`AllowAny`), read-only
- **Example Response (`200 OK`):**
```json
{
  "count": 2,
  "results": [
    {
      "id": 3,
      "name": "CHITRADURGA",
      "slug": "chitradurga",
      "address": "",
      "city": "",
      "state": "",
      "pincode": null,
      "phone_number": null,
      "email": null,
      "latitude": null,
      "longitude": null,
      "is_active": true,
      "serviceable_pincodes": ["577501", "577502"],
      "has_serviceable_pincodes": true,
      "created_at": "...",
      "updated_at": "..."
    },
    {
      "id": 7,
      "name": "Davangere",
      "slug": "davangere",
      "address": "",
      "city": "",
      "state": "",
      "pincode": null,
      "phone_number": null,
      "email": null,
      "latitude": null,
      "longitude": null,
      "is_active": true,
      "serviceable_pincodes": [],
      "has_serviceable_pincodes": false,
      "created_at": "...",
      "updated_at": "..."
    }
  ]
}
```

### `GET /api/stores/<id>/`
- **Auth:** Public (`AllowAny`), read-only
- **Example Request:** `GET /api/stores/3/`
- **Response (`200 OK`):** Complete store object.
- **Errors:** `404` (unknown or inactive store)

### `GET /api/stores/serviceability/?pincode=<pincode>`
- **Auth:** Public (`AllowAny`), read-only
- **Query Params:** `pincode` (required 6-digit numeric code)
- **Example Request:** `GET /api/stores/serviceability/?pincode=577501`
- **Example Response (`200 OK`):**
```json
{
  "pincode": "577501",
  "is_serviceable": true,
  "stores": [
    {
      "id": 3,
      "name": "CHITRADURGA",
      "slug": "chitradurga",
      "serviceable_pincodes": ["577501", "577502"],
      "has_serviceable_pincodes": true
    }
  ],
  "message": "Delivery is available for pincode 577501 via CHITRADURGA."
}
```
- **Errors:** `400` (missing or non-6-digit pincode)
