# CHOCOCANDY — Django Admin Redirect & Operations Console Navigation Report

## Executive Summary

An issue in the CHOCOCANDY frontend Admin Panel (`/admin-overview`) caused the **Django Admin** action button to redirect users to a non-existent frontend route (`/admin/`), displaying the client-side **Page Not Found** screen instead of opening Django's native administration interface.

This report documents the architectural root causes, the cross-origin navigation remediation, backend static file and header configurations, session security safeguards, and the automated test verification suite.

---

## 1. Root Cause Analysis

### 1.1 Cross-Origin Navigation vs Client-Side SPA Catch-All
* **Symptom**: Clicking "Django Admin" inside the Operations Console rendered the React Router "Page Not Found" screen.
* **Architecture**: The application operates with a decoupled frontend and backend:
  * **Frontend SPA**: React 19 + Vite running on `http://localhost:5173`
  * **Backend API & Administration**: Django 5.2 + Django REST Framework running on `http://127.0.0.1:8000`
* **Defect**: In `src/pages/AdminOverviewPage.tsx`, the action button rendered an anchor tag with a relative path:
  ```html
  <a href="/admin/" className="btn btn-outline-primary">Django Admin</a>
  ```
  Because `/admin/` was relative, the browser treated it as an origin-relative navigation (`http://localhost:5173/admin/`). React Router caught this route without an associated client route definition and rendered the catch-all `NotFoundPage`.

### 1.2 Django Static Asset Configuration
* In `backend/config/settings/base.py`, `STATIC_URL` was configured as `'static/'` (missing the leading forward slash).
* Under direct reverse-proxy or development server traversal, requests to `http://127.0.0.1:8000/static/admin/css/base.css` require an absolute root `/static/` definition and explicit static pattern routing.

---

## 2. Implemented Solutions

### 2.1 Dynamic Environment URL Resolution (`src/config/env.ts`)
We updated the frontend environment configuration to support an explicit `VITE_DJANGO_ADMIN_URL` variable, with dynamic derivation fallback from `VITE_API_BASE_URL`:

```typescript
export function resolveDjangoAdminUrl(rawAdminUrl?: string, apiBaseUrl?: string): string {
  if (rawAdminUrl && rawAdminUrl.trim()) {
    const trimmed = rawAdminUrl.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
    }
    const origin = apiBaseUrl ? new URL(apiBaseUrl).origin : 'http://127.0.0.1:8000';
    const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    const fullUrl = `${origin}${normalizedPath}`;
    return fullUrl.endsWith('/') ? fullUrl : `${fullUrl}/`;
  }

  if (apiBaseUrl) {
    try {
      const origin = new URL(apiBaseUrl).origin;
      return `${origin}/admin/`;
    } catch {
      // Fallback to default local development origin
    }
  }

  return 'http://127.0.0.1:8000/admin/';
}
```

* Updated `.env` and `.env.example`:
  ```ini
  VITE_DJANGO_ADMIN_URL=http://127.0.0.1:8000/admin/
  ```

### 2.2 Operations Console Header Navigation (`src/pages/AdminOverviewPage.tsx`)
Updated the Django Admin button to consume `djangoAdminUrl` and open securely in a separate browsing context without breaking the staff member's active operations session:

```tsx
<a
  href={djangoAdminUrl}
  target="_blank"
  rel="noopener noreferrer"
  className="btn btn-outline-primary"
  style={{ fontSize: '0.85rem' }}
>
  <i className="fas fa-external-link-alt" style={{ marginRight: '0.35rem' }} />
  Django Admin
</a>
```

### 2.3 Backend Static Asset Serving & Host Validation
* **`STATIC_URL`**: Changed from `'static/'` to `'/static/'` in `backend/config/settings/base.py`.
* **Static URL Routing**: Configured static asset pattern fallback in `backend/config/urls.py` ensuring `/static/admin/css/base.css` returns HTTP 200 with `Content-Type: text/css`.
* **Host Headers**: Added `'testserver'` to `ALLOWED_HOSTS` in `backend/config/settings/dev.py` and `backend/.env` for headless test runners.

### 2.4 Django Admin Branding & Security
* In `backend/config/urls.py`:
  * `admin.site.site_header = 'CHOCOCANDY Administration'`
  * `admin.site.site_title = 'CHOCOCANDY Admin Portal'`
  * `admin.site.index_title = 'Store Administration & Inventory Management'`
* Django Admin remains strictly protected by Django's native session authentication (`django.contrib.auth`). Unauthenticated visitors are redirected (HTTP 302) to `/admin/login/?next=/admin/`. Non-staff users receive access rejection.

---

## 3. Modified Files

| File | Changes Made |
| :--- | :--- |
| `src/config/env.ts` | Added `djangoAdminUrl` configuration, validation, and normalization helper. |
| `.env` | Added `VITE_DJANGO_ADMIN_URL=http://127.0.0.1:8000/admin/`. |
| `.env.example` | Documented `VITE_DJANGO_ADMIN_URL` default and format. |
| `src/pages/AdminOverviewPage.tsx` | Updated link to point to `djangoAdminUrl` with `target="_blank"` and `rel="noopener noreferrer"`. |
| `backend/config/settings/base.py` | Normalized `STATIC_URL = '/static/'`. |
| `backend/config/settings/dev.py` | Added `'testserver'` to `ALLOWED_HOSTS`. |
| `backend/config/urls.py` | Configured static file serving routes for admin styling assets. |
| `backend/config/tests.py` | Added 6 automated tests validating Django Admin routing, static assets, branding, and access controls. |
| `tests/djangoAdminNavigation.test.mjs` | Added 5 frontend integration tests for URL resolution, button attributes, and security guards. |

---

## 4. Verification & Testing

### 4.1 Automated Frontend Tests (`node --test tests/*.test.mjs`)
All 40 automated tests across 5 test suites passed:

```text
✔ CHOCOCANDY Phase 12.1 — Frontend API Foundation & Remediation (14 tests)
✔ CHOCOCANDY Phase 12.2 — Customer Authentication React Integration (5 tests)
✔ CHOCOCANDY Admin Panel — Django Admin Navigation & Security (5 tests)
    ✔ resolves default Django Admin URL derived from apiBaseUrl when VITE_DJANGO_ADMIN_URL is omitted
    ✔ normalizes custom VITE_DJANGO_ADMIN_URL and ensures trailing slash
    ✔ resolves relative VITE_DJANGO_ADMIN_URL path against apiBaseUrl origin
    ✔ renders Django Admin button targeting the backend Django Admin URL with target="_blank" for staff
    ✔ guards AdminOverviewPage when accessed by a regular customer user
✔ CHOCOCANDY Full-Stack React Integration (4 tests)
✔ CHOCOCANDY Orders Page — Resilience & Regression Test Suite (12 tests)

Total: 40 passed, 0 failed, 0 skipped
```

### 4.2 Production Bundle Build (`npm run build`)
```text
> tsc -b && vite build
✓ 113 modules transformed.
dist/index.html                   0.74 kB │ gzip:   0.43 kB
dist/assets/index-DO92Sk6k.css   133.78 kB │ gzip:  33.22 kB
dist/assets/index-DxlbsJC3.js    555.06 kB │ gzip: 150.42 kB
✓ built in 3.05s
```

### 4.3 Backend Test Suite Execution
* **Django Configuration & Admin Tests**:
  ```bash
  python manage.py test config.tests
  ```
  Result: `Ran 12 tests in 1.165s. OK`
* **Orders & Commerce Tests**:
  ```bash
  python manage.py test apps.orders
  ```
  Result: `Ran 24 tests in 31.849s. OK`

---

## 5. Superuser & Authentication Instructions

1. **Accessing Django Admin**:
   * Navigate to: `http://127.0.0.1:8000/admin/` (or click the **Django Admin** button from the frontend Operations Console).
2. **Existing Superuser**:
   * Username: `Piyush`
   * Staff: `True`, Superuser: `True`
3. **Creating a New Administrator**:
   ```bash
   cd backend
   .venv\Scripts\python.exe manage.py createsuperuser
   ```
4. **Security Notice**:
   * Django Admin enforces CSRF protection, session expiration, and staff authorization.
   * Ordinary customer accounts authenticated on the storefront are prevented from logging into Django Admin.
