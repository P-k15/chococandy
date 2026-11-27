# Cocodly Phase 8 Report — Authentication & JWT Implementation

**Project:** `C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation`  
**Backend Directory:** `backend/`  
**DBMS Verified:** PostgreSQL 18.6 (`cocodly_db` on `127.0.0.1:5432`)  
**Stack:** Python 3.11.0 · Django 5.2.19 · DRF 3.18.3 · djangorestframework-simplejwt 5.5.1 · PyJWT 2.15.1 · psycopg 3.3.8

---

## 1. Authentication Architecture

Phase 8 introduces stateless JWT access-token authentication backed by stateful database-tracked refresh-token rotation and blacklisting, layered directly on top of Phase 7's `auth.User` + `accounts.CustomerProfile` schema:

- **Identity Source:** Django's built-in `auth.User` (`integer` PK) paired with `accounts.CustomerProfile` (`UUID` PK, `OneToOne` `CASCADE`) storing `phone_number`, `date_of_birth`, and `profile_picture`.
- **Token Mechanism:** `rest_framework_simplejwt.authentication.JWTAuthentication` set as DRF's default authentication class in [`backend/config/settings/base.py`](../config/settings/base.py).
- **Fail-Closed Default Permissions:** DRF `DEFAULT_PERMISSION_CLASSES` updated to `rest_framework.permissions.IsAuthenticated` so private routes require explicit authentication by default, while public endpoints (`/api/`, `/api/health/`, `/api/auth/register/`, `/api/auth/login/`, `/api/auth/token/refresh/`, `/api/auth/password/forgot/`, `/api/auth/password/reset/`) explicitly declare `AllowAny`.
- **Rate Limiting:** `DynamicScopedRateThrottle` (`ScopedRateThrottle` reading live `api_settings.DEFAULT_THROTTLE_RATES`) protects `/api/auth/register/`, `/api/auth/login/`, `/api/auth/password/forgot/`, and `/api/auth/password/reset/`, returning HTTP `429` when exceeded.

---

## 2. Dependencies Installed

Updated [`backend/requirements.txt`](../requirements.txt) and installed into `backend/.venv`:
- `djangorestframework-simplejwt==5.5.1`
- `PyJWT==2.15.1`

Alongside existing Phase 6–7 packages (`Django==5.2.19`, `djangorestframework==3.18.3`, `django-cors-headers==4.9.0`, `python-dotenv==1.2.4`, `psycopg[binary]==3.3.8`).

---

## 3. API Endpoints Implemented (`apps/accounts/urls.py`)

Mounted under `/api/auth/` in [`backend/config/urls.py`](../config/urls.py):

| Endpoint | Method | Auth / Permission | Throttle Scope | Status Codes |
| :--- | :--- | :--- | :--- | :--- |
| `/api/auth/register/` | `POST` | Public (`AllowAny`) | `auth_register` (`10/min`) | `201`, `400`, `429` |
| `/api/auth/login/` | `POST` | Public (`AllowAny`) | `auth_login` (`10/min`) | `200`, `400`, `401`, `429` |
| `/api/auth/token/refresh/` | `POST` | Public (`AllowAny`) | — | `200`, `400`, `401` |
| `/api/auth/logout/` | `POST` | Authenticated (`IsAuthenticated`) | — | `200`, `400`, `401` |
| `/api/auth/me/` | `GET`, `PATCH` | Authenticated (`IsAuthenticated`) | — | `200`, `400`, `401` |
| `/api/auth/password/forgot/` | `POST` | Public (`AllowAny`) | `auth_password_forgot` (`5/min`) | `200`, `400`, `429` |
| `/api/auth/password/reset/` | `POST` | Public (`AllowAny`) | `auth_password_reset` (`5/min`) | `200`, `400`, `429` |

---

## 4. Request & Response Examples (Frontend Compatibility Contract)

### `POST /api/auth/register/`
Request:
```json
{
  "first_name": "Priya",
  "last_name": "Sharma",
  "email": "priya.sharma@example.com",
  "phone_number": "9876543210",
  "password": "StrongPassword#2026",
  "password_confirm": "StrongPassword#2026",
  "date_of_birth": "1997-04-12"
}
```
Response (`201 Created`):
```json
{
  "message": "Registration successful.",
  "user": {
    "id": 1,
    "email": "priya.sharma@example.com",
    "first_name": "Priya",
    "last_name": "Sharma",
    "phone_number": "9876543210",
    "date_of_birth": "1997-04-12",
    "profile_picture": null,
    "role": "customer",
    "date_joined": "2026-11-10T18:10:00+05:30"
  },
  "tokens": {
    "access": "<jwt-access>",
    "refresh": "<jwt-refresh>"
  }
}
```

### `POST /api/auth/login/`
Request:
```json
{
  "email": "priya.sharma@example.com",
  "password": "StrongPassword#2026"
}
```
Response (`200 OK`): same `user` + `tokens` structure (`"message": "Login successful."`). Invalid credentials or inactive users return `401 Unauthorized` with `WWW-Authenticate: Bearer realm="api"` and uniform generic message (`"Invalid email or password."`).

### `POST /api/auth/token/refresh/`
Request: `{"refresh": "<jwt-refresh>"}`  
Response (`200 OK`): `{"access": "<new-access>", "refresh": "<new-refresh>"}` (prior refresh token blacklisted). Blacklisted, expired, or invalid tokens return `401`.

### `POST /api/auth/logout/` (`Authorization: Bearer <access>`)
Request: `{"refresh": "<jwt-refresh>"}`  
Response (`200 OK`): `{"message": "Logout successful."}` (blacklists user's refresh token; blocks cross-user blacklisting and handles already-blacklisted/malformed tokens safely as `400`).

### `GET` / `PATCH` `/api/auth/me/` (`Authorization: Bearer <access>`)
- `GET` returns `200 OK` with `UserProfileSerializer` fields (`id`, `email`, `first_name`, `last_name`, `phone_number`, `date_of_birth`, `profile_picture`, `role`, `date_joined`).
- `PATCH` accepts partial updates to `first_name`, `last_name`, `phone_number`, `date_of_birth`, and `profile_picture`, returning `{"message": "Profile updated successfully.", "user": {...}}`. Submitted privilege fields (`is_staff`, `is_superuser`, `role`, `groups`, `email`) cannot be modified.

### `POST /api/auth/password/forgot/` & `POST /api/auth/password/reset/`
- `POST /api/auth/password/forgot/` (`{"email": "..."}`) always returns `200 OK`:
  `{"message": "If an account with that email exists, password reset instructions have been sent."}` (reset token is never placed in HTTP responses).
- `POST /api/auth/password/reset/` (`{"token": "<uidb64>.<token>", "new_password": "...", "new_password_confirm": "..."}`) returns `200 OK` (`{"message": "Password has been reset successfully."}`) and revokes existing refresh tokens for that user.

### Standard Error Envelope (`config/exceptions.py`)
```json
{
  "success": false,
  "error": {
    "code": "authentication_failed",
    "message": "Invalid email or password.",
    "status_code": 401
  }
}
```

### Frontend Compatibility Audit (for Phase 12 Integration)
Inspecting [`src/pages/RegisterPage.tsx`](../../src/pages/RegisterPage.tsx), [`src/pages/LoginPage.tsx`](../../src/pages/LoginPage.tsx), [`src/pages/ForgotPasswordPage.tsx`](../../src/pages/ForgotPasswordPage.tsx), and [`src/services/authService.ts`](../../src/services/authService.ts) identified three schema differences to bridge cleanly during Phase 12:
1. Frontend registration collects a single `name` field (`Full Name *`) instead of separate `first_name`/`last_name`, does not collect `password_confirm`, marks `email` optional, and also collects delivery `address`/`pincode`/`city`/`state`. Phase 12 integration can either split `name` + collect `password_confirm`/`email` or store delivery address via Orders `Address` API.
2. Frontend `LoginPage` allows email or mobile input under placeholder `"Email Address"`, whereas backend `/api/auth/login/` authenticates strictly by normalized `email`.
3. Frontend `authService` currently keeps mock session state under `localStorage` (`decornxt_auth_v1`, `decornxt_accounts_v1`); untouched in Phase 8.

---

## 5. JWT, Password Security & Reset Configuration

- **JWT Settings ([`backend/config/settings/base.py`](../config/settings/base.py)):**
  - `ACCESS_TOKEN_LIFETIME`: `15 minutes` (`JWT_ACCESS_TOKEN_MINUTES`, default `15`)
  - `REFRESH_TOKEN_LIFETIME`: `7 days` (`JWT_REFRESH_TOKEN_DAYS`, default `7`)
  - `ROTATE_REFRESH_TOKENS`: `True`
  - `BLACKLIST_AFTER_ROTATION`: `True`
  - `UPDATE_LAST_LOGIN`: `True`
  - `ALGORITHM`: `'HS256'`, `AUTH_HEADER_TYPES`: `('Bearer',)`
  - Signing key defaults to active `settings.SECRET_KEY` (or optional `JWT_SIGNING_KEY` env override).
- **Password Security:** All passwords validated via Django `AUTH_PASSWORD_VALIDATORS` (`UserAttributeSimilarityValidator`, `MinimumLengthValidator`, `CommonPasswordValidator`, `NumericPasswordValidator`) and hashed via `create_user()` / `set_password()`. Dummy hash verification executes on missing-email logins to limit timing disclosure. Zero passwords or JWTs are written to logs.
- **Password Reset Workflow:** Uses Django `default_token_generator` (`PASSWORD_RESET_TIMEOUT` default `1800s`) encoded as `<uidb64>.<token>`, emailed via `console.EmailBackend` in [`dev.py`](../config/settings/dev.py) and `smtp.EmailBackend` in [`prod.py`](../config/settings/prod.py). Resetting the password changes `auth_user.password` (immediately invalidating the single-use reset token) and inserts all existing `OutstandingToken` records for that user into `BlacklistedToken`.

---

## 6. Role & Permission Implementation (`apps/accounts/permissions.py`)

- `get_user_role(user)`: returns `'admin'` (`is_superuser`), `'staff'` (`is_staff`), or `'customer'`.
- Reusable DRF permissions:
  - `IsActiveAuthenticated`
  - `IsCustomerUser` (active non-staff/non-superuser customers only)
  - `IsStaffOrAdmin` (`is_staff` or `is_superuser` only)
  - `IsOwnerOrStaff` (object ownership matching `user` / `user_id` or staff/admin override)
- Public registration strictly sets `is_staff=False, is_superuser=False, is_active=True` inside `transaction.atomic()`, ignoring any untrusted role flags. Django Admin remains protected for staff/superusers at `/admin/`.

---

## 7. Database Migrations (`cocodly_db`)

Adding `rest_framework_simplejwt.token_blacklist` applied its `12` built-in migrations (`token_blacklist.0001_initial` through `0013_alter_blacklistedtoken_options_and_more`) cleanly to `cocodly_db` on PostgreSQL 18.6 (`38` total `[X]` applied migrations across all 13 app labels). Zero existing Phase 6 or Phase 7 tables, rows, or migration records were altered or dropped.

---

## 8. Automated Test Results

Executed after all final code edits:
- **`python manage.py check`:** **PASS** (`0 issues (0 silenced)`)
- **`python manage.py check --database default`:** **PASS** (`0 issues (0 silenced)`)
- **`python manage.py makemigrations --check --dry-run`:** **PASS** (`No changes detected`)
- **`python manage.py test --verbosity=2` (PostgreSQL `test_cocodly_db`):** **PASS — `33` passed, `0` failed, `0` skipped** (`Ran 33 tests in 11.352s`):
  - `apps.accounts.tests`: `12` new Phase 8 auth/JWT/profile/reset/RBAC/throttle tests + `2` Phase 7 `AccountsModelTests` (`14` passed)
  - Phase 7 model suites (`categories`, `products`, `stores`, `cart`, `wishlist`, `orders`, `events`): `13` passed
  - Phase 6 `config.tests`: `6` passed
- **Django Admin & Live Server (`verify_admin_and_runserver.py`):** **PASS** (`19` Admin models including `token_blacklist.BlacklistedToken` & `OutstandingToken`; live `manage.py runserver` returning `200 OK` on `/api/health/` and `/admin/login/`).
- **Frontend Intactness (`decornxt-recreation/`):**
  - `npm run typecheck`: **PASS** (`tsc -b`, exit `0`)
  - `npm run build`: **PASS** (`vite build`, `99` modules in `2.54s`)
  - `verify_phase2.mjs` (`6/6`), `verify_phase3.mjs` (`10/10`), `verify_phase4.mjs` (`10/10`): **PASS**

---

## 9. Security Considerations & Known Limitations

- **JWT Browser Storage Tradeoff:** Returning `{ access, refresh }` tokens in JSON enables simple SPA header authentication (`Authorization: Bearer <access>`), but storing refresh or access tokens in `localStorage` exposes them to XSS if third-party scripts or DOM injection ever occur. An alternative for Phase 12+ hardening is storing the `refresh` token in an `HttpOnly`, `Secure`, `SameSite=Lax`/`Strict` cookie while keeping short-lived access tokens strictly in memory (requiring explicit CSRF protection or double-submit cookies on cookie-authenticated endpoints).
- **`auth.User.email` Uniqueness at DB Level:** Because `cocodly_db` preserves Django's built-in `auth_user` table schema without resetting Phase 6 migrations, email uniqueness is enforced atomically at the registration serializer level (`email__iexact`) rather than a unique SQL constraint on `auth_user.email`. Users created directly via Django CLI `createsuperuser` or Admin should still maintain unique lowercase emails.
- **Email & Throttle Backends:** Development uses `console.EmailBackend` (`locmem` under tests) and Django's default cache for throttling (`LocMemCache`); multi-worker production deployment should configure shared Redis cache + SMTP credentials in `.env`.

---

## 10. Confirmation Regarding Earlier Phases & Mock Frontend

All Phase 1–7 code, PostgreSQL tables, and Phase 7 tests remain intact. Zero files under `src/`, `public/`, `index.html`, or `vite.config.ts` were modified in Phase 8, and frontend mock authentication in `src/services/authService.ts` was preserved without replacement.
