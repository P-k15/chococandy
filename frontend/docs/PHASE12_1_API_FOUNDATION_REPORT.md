# Cocodly — Phase 12.1: Frontend API Foundation & Audit Remediation Report

## 1. Overview

Phase 12.1 establishes the foundational REST API and JWT transport layer for the Cocodly React 19 + Vite + TypeScript frontend without modifying any backend source files, database records, visual layouts, routes, or existing mock services (`authService`, `cartService`, `productService`, `storeService`, `wishlistService`, and React contexts).

Following initial Phase 12.1 completion, a read-only technical audit identified specific security/reliability edge cases and test gaps. All required remediations have now been implemented and verified.

- **Backend API Base**: `http://127.0.0.1:8000/api` (Django 5.2.19 + DRF + PostgreSQL 18 + SimpleJWT)
- **Transport**: Native Web Fetch API (`fetch`, `Headers`, `AbortController`, `FormData`, `URL`, `URLSearchParams`) with zero extra HTTP packages
- **Storage**: Reuses the existing SSR-safe `StorageAdapter` abstraction in `src/services/storage.ts`

---

## 2. Technical Audit Findings Addressed

1. **Missing Root `.gitignore`**: Project root lacked `.gitignore`, leaving root `.env` unignored if Git tracking is enabled at root.
2. **Split JWT Refresh Paths**: `authTransport.refreshToken()` called `POST /api/auth/token/refresh/` directly instead of sharing `client.ts`'s `activeRefreshPromise`, risking dual submissions under SimpleJWT `ROTATE_REFRESH_TOKENS = True` + `BLACKLIST_AFTER_ROTATION = True` and clearing tokens on transient `NETWORK_ERROR` / `TIMEOUT_ERROR`.
3. **Expired-Access Logout Rotation Bug**: `authTransport.logout()` previously skipped `401` refresh (`skipAuthRefresh: true`) and captured `{ refresh }` eagerly, preventing server-side refresh token blacklisting when the 15-minute access token expired (and risking stale-token submission if refreshed).
4. **Custom `Authorization` Header Handling**: Requests carrying an explicit caller-supplied `Authorization` header could still enter the `401` stored-token refresh path.
5. **`FormData` `Content-Type` Override Guard**: Explicitly passed `Content-Type` headers alongside a `FormData` body were not automatically removed.
6. **Body-Read Timeout Coverage**: `AbortController` timers were previously cleared once response headers resolved, leaving stalled response-body reads (`.text()`) unguarded.
7. **Base URL Query/Fragment & Prefix Boundary**: `normalizeApiBaseUrl` needed strict rejection of query/hash suffixes, and `normalizeRelativeApiPath` / same-API scoping needed strict `/api` segment boundaries so sibling paths such as `/api-other/...` are never treated as under `/api`.
8. **Missing Test Scenarios**: Expanded coverage for manual/auto lock sharing, concurrent manual refresh, concurrent refresh failure, transient network/timeout preservation, staggered `401` reuse, custom `Authorization`, expired-access logout, explicit `FormData` `Content-Type` stripping, body-read timeouts, mid-flight aborts, `POST` retry payload preservation, malformed refresh responses, loop prevention, and query/hash base URL rejection.

---

## 3. Remediation & Foundation Architecture

### Files Created
| File | Purpose |
| --- | --- |
| `.gitignore` | Root Git ignore rules for `.env`, `.env.*` (preserving `!.env.example`), `node_modules/`, `dist/`, Python `.venv`/`__pycache__/`, and temporary artifacts |
| `.env.example` | Public non-secret Vite env template (`VITE_API_BASE_URL`, `VITE_API_TIMEOUT_MS`) |
| `.env` | Local development configuration pointing `VITE_API_BASE_URL` to `http://127.0.0.1:8000/api` |
| `src/config/env.ts` | Validates `VITE_API_BASE_URL` (http/https, no query/hash, trailing slash normalized, zero hardcoded URL fallbacks) and `VITE_API_TIMEOUT_MS` |
| `src/services/api/types.ts` | Shared HTTP, query parameter, JWT pair, backend error envelope, auth payload, and `ApiClient` types (`refreshTokens`) |
| `src/services/api/errors.ts` | `ApiError`, `isApiError`, `parseApiErrorFromBody`, and `parseApiErrorResponse` |
| `src/services/api/tokenStorage.ts` | `AUTH_TOKENS_STORAGE_KEY` (`cocodly_auth_tokens_v1`), `createTokenStore`, and `tokenStore` backed by `StorageAdapter` |
| `src/services/api/endpoints.ts` | Domain-grouped canonical paths (`API_ENDPOINTS`) matching Django routing |
| `src/services/api/client.ts` | Unified `createApiClient`, `buildApiUrl`, `getApiClient`, `apiClient`, `refreshTokens`, deadline timeout guard covering headers + body reads, and single-flight refresh lock |
| `src/services/api/auth.ts` | Auth transport (`createAuthTransport`, `authTransport`) delegating refresh to the client's shared lock and orchestrating safe logout |
| `src/services/api/index.ts` | Clean barrel export documenting future domain modules (`auth`, `products`, `categories`, `stores`, `cart`, `wishlist`, `addresses`, `checkout`, `orders`) |
| `tests/apiFoundation.test.mjs` | Expanded 14-test unit/integration suite executed via `node --test` + Vite SSR |
| `frontend/docs/PHASE12_1_API_FOUNDATION_REPORT.md` | This Phase 12.1 foundation & audit remediation report |

### Files Modified
| File | Change |
| --- | --- |
| `src/vite-env.d.ts` | Added `ImportMetaEnv` TypeScript declarations for `VITE_API_BASE_URL` and `VITE_API_TIMEOUT_MS` |
| `src/services/index.ts` | Added `export * from './api'` while leaving all existing mock services untouched |

No backend files, database state, React contexts, UI components, CSS stylesheets, or mock services were modified.

---

## 4. Environment Configuration & Path Boundaries

| Variable | Required | Default | Example Value | Validation Rules |
| --- | --- | --- | --- | --- |
| `VITE_API_BASE_URL` | Yes | None (throws error if missing/invalid) | `http://127.0.0.1:8000/api` | Must be valid `http:`/`https:`, contain no `?` query or `#` hash fragment, trailing slashes stripped |
| `VITE_API_TIMEOUT_MS` | No | `15000` | `15000` | Must parse as a positive integer (`ms`) |

- Root `.gitignore` ignores `.env` and `.env.*` while preserving `!.env.example`.
- API scoping (`isWithinApiBase` and `normalizeRelativeApiPath`) checks segment boundaries (`pathname === basePath || pathname.startsWith(basePath + '/')`) so sibling paths like `/api-other/...` never receive Cocodly JWT headers or undergo `/api` stripping.
- Production bundle inspection confirmed zero backend/payment secrets (`SECRET_KEY`, `JWT_SIGNING_KEY`, `RAZORPAY`, `postgresql`, etc.) in `dist/assets/*.js`.

---

## 5. Unified JWT Refresh Architecture

1. **Shared Single-Flight Lock (`client.ts` `runSingleRefresh` + `ApiClient.refreshTokens()`)**:
   - Both automatic `401` retry handling in `executeWithRetry` and manual `authTransport.refreshToken()` invoke the exact same `runSingleRefresh()` implementation guarded by `activeRefreshPromise`.
   - At most one `POST /api/auth/token/refresh/` request with `{ refresh }` is active at any time. Concurrent callers share the pending `Promise<JwtTokenPair>`.
   - Staggered `401` responses arriving with a stale access token after an in-flight refresh already rotated `tokenStore` detect `sentAccessToken !== latestAccessToken` and retry once immediately with the fresh token without issuing a duplicate refresh.
2. **Atomic Token Rotation & Failure Semantics**:
   - Successful refresh payloads validate `access` (non-empty string) and optional `refresh` (if present, non-empty string), then persist `{ access, refresh: payload.refresh ?? currentRefreshToken }` atomically in `tokenStore.setTokens(...)`.
   - **Transient failures** (`NETWORK_ERROR`, `TIMEOUT_ERROR`, `ABORTED`, or non-4xx server busy/5xx responses) reject with `ApiError` while **preserving existing stored tokens**.
   - **Definitive failures** (missing stored refresh token, `400`/`401`/`403`/definitive `4xx` rejections such as expired/blacklisted tokens, or malformed JSON / missing `access` / invalid `refresh` on `200`) clear both stored tokens (`store.clearTokens()`) and invoke `onAuthFailure?.()`.
3. **Loop & Override Protections**:
   - Non-refreshable auth endpoints (`DEFAULT_NO_REFRESH_PATHS`: `/auth/login/`, `/auth/register/`, `/auth/token/refresh/`, `/auth/password/forgot/`, `/auth/password/reset/`), `skipAuth: true`, `skipAuthRefresh: true`, and `hasRetried === true` prevent recursive refresh/retry loops.
   - Requests carrying an explicit custom `Authorization` header are never overwritten by `tokenStore` and never trigger stored-token refresh on `401`.
4. **Zero Credential Logging**: No `console` calls emit tokens, passwords, or `Authorization` headers.

---

## 6. Logout Behavior

`authTransport.logout()` (`src/services/api/auth.ts`) is aligned with Django's authenticated `LogoutView` (`POST /api/auth/logout/` requiring `Bearer <access>` and `{ refresh }`):

1. If no refresh token is stored, `store.clearTokens()` clears storage and returns without network calls.
2. Otherwise, sends `POST /api/auth/logout/` with `{ refresh }` using `{ skipAuthRefresh: true }`.
3. **Expired Access Token Recovery**: If the server responds `401` and a refresh token exists, `logout()` runs one refresh via the shared `client.refreshTokens()` lock and immediately submits `POST /api/auth/logout/` using the **latest rotated** `(access, refresh)` pair (preventing blacklisting rejection of a just-rotated token).
4. **Unreachable Server / Failure Handling**: If the server is unreachable (`NETWORK_ERROR`, `TIMEOUT_ERROR`) or returns a remote error, remote revocation is treated as best-effort without entering a retry loop, and `finally { store.clearTokens(); }` **always clears local credentials** so the user never remains locally authenticated. (If the backend is offline during logout, the server-side refresh token remains valid only until natural expiration/blacklist cleanup while the client session is terminated immediately.)

---

## 7. Request Serialization, Multipart & Deadline Timeouts

- **Unified Header + Body Timeout (`executeTimedRequest`)**: One deadline timer wraps both `fetchImpl(...)` response-header arrival and `response.text()` body reading. Timeouts reject cleanly with `ApiError` (`code: 'TIMEOUT_ERROR'`, `isTimeoutError: true`, `status: null`), pre/mid-flight caller aborts reject cleanly with `code: 'ABORTED'` (`isTimeoutError: false`), and timers/event listeners/streams are cleaned up in `finally`.
- **`FormData` Multipart Uploads**: `serializeRequestBody` explicitly deletes any caller-supplied `Content-Type` header (`headers.delete('Content-Type')`) on `FormData` requests so the runtime generates `multipart/form-data; boundary=...`, while preserving all other request headers.
- **Error Normalization**: Backend `{ success: false, error: { code, message, status_code, details } }`, DRF `{ detail }`, text responses, `PARSE_ERROR`, `NETWORK_ERROR`, `TIMEOUT_ERROR`, and `ABORTED` all map to `ApiError`.

---

## 8. Verification Results

All checks ran cleanly after the remediation edits:

| Verification Check | Command | Result |
| --- | --- | --- |
| TypeScript check (`tsc -b`) | `npm --prefix C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation run typecheck` | Passed (exit `0`) |
| Production build (`tsc -b && vite build`) | `npm --prefix C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation run build` | Passed (`106` modules transformed, exit `0`) |
| Expanded Phase 12.1 API suite | `node --test C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation\tests\apiFoundation.test.mjs` | Passed `14/14` tests (`0` failed, covering all 15 audit remediation test cases) |
| Phase 2 regression suite | `node C:\Users\Lenovo\.gemini\antigravity\brain\133975e6-9e99-4598-9dd3-16a9230918df\scratch\verify_phase2.mjs` | Passed `6/6` |
| Phase 3 regression suite | `node C:\Users\Lenovo\.gemini\antigravity\brain\133975e6-9e99-4598-9dd3-16a9230918df\scratch\verify_phase3.mjs` | Passed `10/10` |
| Phase 4 regression suite | `node C:\Users\Lenovo\.gemini\antigravity\brain\133975e6-9e99-4598-9dd3-16a9230918df\scratch\verify_phase4.mjs` | Passed `10/10` |
| Live Django `/api/health/` check | Temporary `manage.py runserver 127.0.0.1:8000 --noreload` + `apiClient.get(API_ENDPOINTS.health, { skipAuth: true })` | Passed HTTP `200` (`{"status":"ok","application":"Cocodly API"}`) |

---

## 9. Remaining Limitations (Expected Prior to Phase 12.2+)

- React contexts (`AuthContext`, `CartContext`, `StoreContext`, `WishlistContext`) and mock localStorage services remain intentionally unchanged until Phases 12.2–12.5.
- Razorpay payment integration remains deferred until the checkout integration phase.
- `tests/apiFoundation.test.mjs` uses deterministic mocked `fetchFn` doubles for concurrency, network failure, timeout, and malformed-payload paths; live end-to-end auth/refresh verification against Django `/api/auth/` endpoints will occur during Phase 12.2 auth integration.
- Django `DEFAULT_PARSER_CLASSES` in `backend/config/settings/base.py` currently includes `JSONParser` only; future multipart endpoints will need `MultiPartParser`/`FormParser` enabled on the backend.
- If the backend is unreachable when `authTransport.logout()` runs, local credentials are wiped immediately while server-side refresh blacklisting is skipped (remote token expires naturally).

---

## 10. Local Run Instructions

1. **Start Django Backend** (from `backend/`):
   ```powershell
   .\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
   ```
2. **Verify Root `.env`**:
   Ensure `.env` exists (copied from `.env.example`, ignored by root `.gitignore`):
   ```env
   VITE_API_BASE_URL=http://127.0.0.1:8000/api
   VITE_API_TIMEOUT_MS=15000
   ```
3. **Start Vite Dev Server** (from project root):
   ```powershell
   npm run dev
   ```
4. **Run Phase 12.1 API Tests**:
   ```powershell
   node --test tests/apiFoundation.test.mjs
   ```
