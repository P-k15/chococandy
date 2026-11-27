# Cocodly — Phase 12.2: Customer Authentication Integration Report

## 1. Overview

Phase 12.2 connects the Cocodly React 19 + Vite + TypeScript frontend authentication system (`AuthContext`, `ProtectedRoute`, `LoginPage`, `RegisterPage`, `ForgotPasswordPage`, plus auth-dependent displays on `CheckoutPage` and `EventsPage`) to the live Django REST Framework + SimpleJWT backend at `/api/auth/` while preserving existing mock services (`src/services/authService.ts`) untouched for standalone offline fallback/reference and keeping products, categories, cart, wishlist, addresses, and Razorpay out of scope.

---

## 2. Verified Frontend / Backend API Contract

All contracts were verified directly against `backend/apps/accounts/urls.py`, `views.py`, `serializers.py`, `permissions.py`, `models.py`, and `backend/config/settings/base.py`:

| Endpoint | Method | Auth | Request Body | Success Response | Error / Security Behavior |
| --- | --- | --- | --- | --- | --- |
| `/api/auth/register/` | `POST` | `AllowAny` (`skipAuth: true`) | `{ first_name, last_name, email, phone_number, password, password_confirm, date_of_birth? }` | `201`: `{ message, user: ApiUserProfile, tokens: { access, refresh } }` | `400` field validation (`email`, `phone_number`, `password`, `password_confirm`); rate limit `10/min` |
| `/api/auth/login/` | `POST` | `AllowAny` (`skipAuth: true`) | `{ email, password }` (case-insensitive email) | `200`: `{ message, user: ApiUserProfile, tokens: { access, refresh } }` | `401` (`"Invalid email or password."`) for wrong credentials or inactive users; `400` invalid email format |
| `/api/auth/token/refresh/` | `POST` | `AllowAny` (`skipAuth: true`) | `{ refresh }` | `200`: `{ access, refresh }` (`ROTATE_REFRESH_TOKENS = True`, `BLACKLIST_AFTER_ROTATION = True`) | `401` (`token_not_valid`) for expired/blacklisted/malformed refresh token |
| `/api/auth/logout/` | `POST` | `IsAuthenticated` (`Bearer <access>`) | `{ refresh }` | `200`: `{ message: "Logout successful." }` | Blacklists active refresh token; rejects foreign/already-blacklisted tokens (`400`) or missing access (`401`) |
| `/api/auth/me/` | `GET` | `IsAuthenticated` (`Bearer <access>`) | — | `200`: `ApiUserProfile` directly (`id`, `email`, `first_name`, `last_name`, `phone_number`, `date_of_birth`, `profile_picture`, `role`, `date_joined`) | `401` triggers shared single-flight refresh + single retry |
| `/api/auth/me/` | `PATCH` | `IsAuthenticated` (`Bearer <access>`) | Partial `{ first_name?, last_name?, phone_number?, date_of_birth?, profile_picture? }` | `200`: `{ message, user: ApiUserProfile }` | `email`/`role` read-only; `profile_picture` is a string URL (`CharField(max_length=500)`), not a file upload |
| `/api/auth/password/forgot/` | `POST` | `AllowAny` (`skipAuth: true`) | `{ email }` | `200`: non-enumerating `{ message: "If an account with that email exists, password reset instructions have been sent." }` | Sends reset link `${FRONTEND_URL}/forgot-password?token=<uidb64>.<secret>` via email backend |
| `/api/auth/password/reset/` | `POST` | `AllowAny` (`skipAuth: true`) | `{ token, uid?, new_password, new_password_confirm }` | `200`: `{ message: "Password has been reset successfully." }` | Revokes all active refresh tokens in `OutstandingToken` upon reset |

### Contract Alignment Notes
- Mock registration previously collected address fields (`pincode`, `city`, `state`, `address`) and optional email. Because Django's `RegisterSerializer` stores customer account credentials (`first_name`, `last_name`, `email`, `phone_number`, `password`, `password_confirm`, optional `date_of_birth`) while addresses belong to Phase 12.5 `/api/addresses/`, `RegisterPage.tsx` now binds strictly to the real `RegisterSerializer` fields inside the existing 2-column `.register-grid` design.
- `LoginPage.tsx` enforces email format (matching `LoginSerializer`) rather than mock mobile-number login.
- `GET /api/auth/me/` returns `ApiUserProfile` directly whereas `PATCH /api/auth/me/` returns `{ message, user }`; both are handled consistently by `authTransport`.

---

## 3. Files Modified & Created

### Modified Frontend Files
| File | Summary of Changes |
| --- | --- |
| `src/types/auth.ts` | Added `AuthenticatedUser` (mapped from `ApiUserProfile` with `name`/`mobile` compatibility getters/fields) and `ApiAuthActionResult` while preserving legacy mock types for `authService.ts` |
| `src/services/api/types.ts` | Added `subscribeAuthFailure` on `ApiClient` plus `ApiProfileUpdatePayload`, `ApiProfileUpdateResponse`, `ApiForgotPasswordPayload`, `ApiResetPasswordPayload`, and `ApiMessageResponse` |
| `src/services/api/errors.ts` | Added `extractApiErrorDetails` to extract Django `details` field-level validation messages cleanly without exposing credentials |
| `src/services/api/client.ts` | Added isolated per-client `subscribeAuthFailure` listener notifications inside `clearSessionCredentials()` |
| `src/services/api/auth.ts` | Added `mapApiUserProfile`, `updateProfile`, `forgotPassword`, `resetPassword`, and `subscribeAuthFailure` on `AuthTransport` |
| `src/services/api/index.ts` | Re-exported `extractApiErrorDetails`, `mapApiUserProfile`, and `AuthTransport` type |
| `src/context/AuthContext.tsx` | Replaced mock `authService` state with live `authTransport` + `tokenStore` session lifecycle, startup restoration (`isInitializing`), `login`, `register`, `logout`, `refreshProfile`, `updateProfile`, `forgotPassword`, `resetPassword`, single-flight profile coalesce, auth-failure subscription, and cross-tab token storage sync |
| `src/components/common/ProtectedRoute.tsx` | Blocks protected content and suppresses `/login` redirect flicker while `isInitializing === true`, showing `"Verifying Session"` until initialization completes |
| `src/pages/LoginPage.tsx` | Connected async email/password login, duplicate-submit guard (`isSubmitting` + ref lock), backend error mapping, async logout, and inline `/api/auth/me/` `"Manage Profile"` view/refresh/update form |
| `src/pages/RegisterPage.tsx` | Aligned 2-column form inputs with `RegisterSerializer` (`first_name`, `last_name`, `email`, `phone_number`, `password`, `password_confirm`, optional `date_of_birth`), added field error mapping and duplicate-submit lock |
| `src/pages/ForgotPasswordPage.tsx` | Integrated `POST /api/auth/password/forgot/` and `POST /api/auth/password/reset/` (auto-reading `?token=` query params from backend reset links), displaying non-enumerating success and validation feedback |
| `src/pages/CheckoutPage.tsx` | Updated logout handler for async `logout()` and safely formatted `AuthenticatedUser` fields pending Phase 12.5 address integration |
| `src/pages/EventsPage.tsx` | Updated logout handler to await async `logout()` cleanly before navigating home |

### Tests & Documentation Created
| File | Purpose |
| --- | --- |
| `tests/helpers/domShim.mjs` | Lightweight W3C-compatible Node DOM shim for mounted React 19 + React Router 7 tests |
| `tests/authIntegration.test.mjs` | 5 mounted React integration suites verifying registration, login, session restore, expired-token concurrent init refresh, profile update, logout, password recovery, and protected-route flicker prevention |
| `frontend/docs/PHASE12_2_AUTHENTICATION_REPORT.md` | This Phase 12.2 report |

No backend source files or database migrations were modified.

---

## 4. Authentication Flow & Token Lifecycle

1. **Startup Restoration (`AuthProvider` mount)**:
   - Checks `tokenStore.getTokens()` (`cocodly_auth_tokens_v1` via `StorageAdapter`). No duplicate token key or password storage exists.
   - If absent: `isInitializing = false`, `isAuthenticated = false`.
   - If present: `isInitializing = true`; calls `GET /api/auth/me/`. While in flight, `ProtectedRoute` renders `"Verifying Session"` rather than leaking protected content or flickering to `/login`.
   - If access token is expired, `apiClient` transparently runs one single-flight `POST /api/auth/token/refresh/` (persisting rotated `(access, refresh)` tokens) and retries `GET /api/auth/me/`, even if other concurrent API calls trigger `401` simultaneously.
   - If restoration fails definitively (`401`/`403` / failed refresh), `tokenStore.clearTokens()` clears invalid tokens and sets `user = null`, `isAuthenticated = false`, `isInitializing = false`.
2. **Registration & Login**:
   - Disabled button state + synchronous `submittingRef` prevent duplicate form submissions.
   - Successful `201` register or `200` login persists `(access, refresh)` into `tokenStore`, updates `AuthContext.user`, clears flash, and navigates home or to the preserved protected `from` destination.
   - `400` field errors and `401` invalid/inactive credential errors map cleanly into field errors and toast notices without storing passwords.
3. **Profile Retrieval & Update**:
   - `refreshProfile()` invokes `GET /api/auth/me/` (coalescing duplicate in-flight profile calls and bumping/checking session revision guards).
   - `updateProfile()` sends `PATCH /api/auth/me/` and updates `AuthContext.user` from `response.user`.
4. **Logout**:
   - `authTransport.logout()` calls `POST /api/auth/logout/` (`{ refresh }`); if the access token expired (`401`), performs one shared refresh and submits the rotated `(access, refresh)` pair; clears `tokenStore` unconditionally in `finally`; and `AuthContext.logout()` sets `user = null` immediately so `ProtectedRoute` exits cleanly.
5. **Password Recovery & Reset**:
   - `POST /api/auth/password/forgot/` surfaces the backend's non-enumerating `200` message regardless of whether an email exists.
   - `POST /api/auth/password/reset/` (via `?token=` URL param or manual toggle) updates the password on the backend and clears any local tokens & React auth state upon `200`.

---

## 5. Test & Live Backend Verification Results

### Automated Frontend Checks
| Check | Command | Result |
| --- | --- | --- |
| TypeScript check (`tsc -b`) | `npm --prefix C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation run typecheck` | Passed (exit `0`) |
| Production build (`tsc -b && vite build`) | `npm --prefix C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation run build` | Passed (`106` modules transformed, exit `0`) |
| Phase 12.1 API foundation suite | `node --test C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation\tests\apiFoundation.test.mjs` | **14/14 passed** |
| Phase 12.2 React auth integration suite | `node --test C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation\tests\authIntegration.test.mjs` | **5/5 passed** (`0` warnings, `0` failed) |
| Phase 2 regression suite | `node C:\Users\Lenovo\.gemini\antigravity\brain\133975e6-9e99-4598-9dd3-16a9230918df\scratch\verify_phase2.mjs` | **6/6 passed** |
| Phase 3 regression suite | `node C:\Users\Lenovo\.gemini\antigravity\brain\133975e6-9e99-4598-9dd3-16a9230918df\scratch\verify_phase3.mjs` | **10/10 passed** |
| Phase 4 regression suite (legacy mock-auth script) | `node C:\Users\Lenovo\.gemini\antigravity\brain\133975e6-9e99-4598-9dd3-16a9230918df\scratch\verify_phase4.mjs` | **1/10 passed** (stopped at `verify_phase4.mjs:160`: legacy Phase 4 assertions call mock `authService.checkProtectedRoute()` / `authService.register()` and expect synchronous `AuthContext` state, which was intentionally replaced by backend JWT auth in Phase 12.2; all 19 public & legacy PHP routes passed prior to line 160) |

### Live Django + PostgreSQL End-to-End Verification
Executed against `manage.py runserver 127.0.0.1:8000 --noreload` using frontend `createApiClient` and `createAuthTransport` (`LIVE_AUTH_E2E_PASS`, temporary test user deleted after run):
- `POST /api/auth/register/` -> `201 Created`, JWTs stored in `tokenStore`
- `GET /api/auth/me/` -> `200 OK`
- `PATCH /api/auth/me/` -> `200 OK` + persisted change verified on re-fetch `GET /api/auth/me/`
- Concurrent `GET /api/auth/me/` calls with expired/invalid access token -> `401` -> **1** `POST /api/auth/token/refresh/` `200` -> both retried `200 OK`; old rotated refresh token rejected (`401`) by Django blacklist
- `POST /api/auth/logout/` -> `200 OK` + refresh token blacklisted (`401` on reuse) + `tokenStore` cleared
- `POST /api/auth/login/` -> `401` on wrong password, `200 OK` on valid password
- `POST /api/auth/password/forgot/` -> `200 OK` identical non-enumerating response for registered and unknown emails, generating console reset link `/forgot-password?token=...`
- Expired-access `logout()` -> `401` -> single `POST /api/auth/token/refresh/` `200` -> `POST /api/auth/logout/` `200` + rotated refresh blacklisted (`401`)

---

## 6. Known Limitations

- **Development Email Delivery**: `backend/config/settings/dev.py` defaults `EMAIL_BACKEND` to `django.core.mail.backends.console.EmailBackend`. Reset tokens and `/forgot-password?token=...` links are printed to the Django console unless SMTP credentials are configured in production/environment variables.
- **Profile Picture URL vs File Upload**: Backend `ProfileUpdateSerializer` accepts `profile_picture` as a URL/path string (`CharField`), not binary file uploads.
- **Deferred Integrations**: Products, categories, stores, cart, wishlist, saved addresses (`CheckoutPage` address section), and Razorpay payments remain unintegrated pending Phases 12.3–12.5.
- **Legacy Phase 4 Verification Script**: `scratch/verify_phase4.mjs` still asserts Phase 4 synchronous mock `authService` coupling inside `AuthContext` (`checkProtectedRoute()` flash and SSR authenticated `/events`/`/checkout` via `authService.register`), so lines 155+ fail against real asynchronous JWT `AuthContext`.
