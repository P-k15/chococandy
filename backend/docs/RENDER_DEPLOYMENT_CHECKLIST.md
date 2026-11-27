# CHOCOCANDY Backend — Render Production Deployment Checklist

Target architecture:
- **Frontend (already deployed):** Cloudflare Pages (`https://chococandy.pages.dev`)
- **Backend API & Django Admin:** Render Web Service (Docker or Python runtime from `https://github.com/P-k15/chococandy`, Root Directory: `backend`)
- **Database:** Separate managed PostgreSQL database (strictly isolated from development `cocodly_db`)
- **Media Storage:** Static catalog assets (`/assets/...`) stay on Cloudflare Pages; vendor/admin runtime image uploads use Cloudflare R2 (`django-storages[boto3]`)

---

## 1. Render Web Service Configuration

- **Repository:** `https://github.com/P-k15/chococandy`
- **Branch:** `main`
- **Root Directory:** `backend`
- **Runtime:** **Docker** (uses `backend/Dockerfile` and `backend/entrypoint.sh`, which automatically applies database migrations on container startup before launching `gunicorn` on `0.0.0.0:$PORT`)
  - *Alternative native Python runtime (if not using Docker):*
    - **Build Command:** `pip install -r requirements.txt && SECRET_KEY="build-only-collectstatic-placeholder-key-0123456789abcdef0123456789" DATABASE_NAME=b DATABASE_USER=b DATABASE_PASSWORD=BuildOnlyUnusedSecret987 DATABASE_HOST=127.0.0.1 ALLOWED_HOSTS=localhost CORS_ALLOWED_ORIGINS=https://chococandy.pages.dev FRONTEND_URL=https://chococandy.pages.dev python manage.py collectstatic --noinput --settings=config.settings.prod`
    - **Start Command:** `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --threads 2 --timeout 120 --access-logfile - --error-logfile -`
- **Pre-Deploy Command:** Leave blank when using Docker (especially on Render Free tier where pre-deploy jobs and shell access are unavailable). Migrations run automatically inside `entrypoint.sh` before Gunicorn binds.
- **Health Check Path:** `/api/health/` (returns HTTP `200 OK` without coupling to DB startup timing)

---

## 2. Required Render Environment Variables

Configure these in Render **Environment** (never commit values or rely on `.env`; `config.settings.prod` intentionally refuses to load `.env`):

### Core Runtime & Security
- `DJANGO_SETTINGS_MODULE=config.settings.prod`
- `SECRET_KEY=<generate >=50 cryptographically random characters>`
- `ALLOWED_HOSTS=<your-render-service>.onrender.com` *(add custom API domain comma-separated if configured; `*` is rejected)*
- `CORS_ALLOWED_ORIGINS=https://chococandy.pages.dev` *(add custom frontend domain comma-separated if configured)*
- `CSRF_TRUSTED_ORIGINS=https://chococandy.pages.dev,https://<your-render-service>.onrender.com`
- `FRONTEND_URL=https://chococandy.pages.dev`
- `HTTPS_ENABLED=True`
- `SECURE_SSL_REDIRECT=True`
- `SECURE_HSTS_SECONDS=31536000`
- `SECURE_HSTS_INCLUDE_SUBDOMAINS=True`
- `SECURE_HSTS_PRELOAD=True`
- `LOG_LEVEL=INFO`

### Managed PostgreSQL (Separate Production Database)
Provide **either**:
- `DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<db_name>?sslmode=require`

Or discrete variables:
- `DATABASE_NAME=<prod_db_name>`
- `DATABASE_USER=<prod_db_user>`
- `DATABASE_PASSWORD=<strong_unique_password>`
- `DATABASE_HOST=<managed_postgres_host>`
- `DATABASE_PORT=5432`
- `DATABASE_SSLMODE=require`

### Authentication & Email (SMTP)
- `JWT_ACCESS_TOKEN_MINUTES=15`
- `JWT_REFRESH_TOKEN_DAYS=7`
- `JWT_SIGNING_KEY=<optional >=32 random chars, or omit to use SECRET_KEY>`
- `PASSWORD_RESET_TIMEOUT=1800`
- `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`
- `DEFAULT_FROM_EMAIL=CHOCOCANDY <noreply@yourdomain.com>`
- `EMAIL_HOST=<smtp_host>`
- `EMAIL_PORT=587`
- `EMAIL_HOST_USER=<smtp_user>`
- `EMAIL_HOST_PASSWORD=<smtp_password>`
- `EMAIL_USE_TLS=True`

### Payment Gateway (Razorpay — Test Mode Guard Active)
> Live payments (`RAZORPAY_MODE=live` or `rzp_live_...` keys) remain explicitly blocked in `backend/apps/orders/gateways.py` until explicitly authorized for launch.
- `PAYMENT_GATEWAY=razorpay`
- `RAZORPAY_MODE=test`
- `RAZORPAY_KEY_ID=<regenerated_test_key_id>` *(never reuse previously exposed test keys)*
- `RAZORPAY_KEY_SECRET=<regenerated_test_key_secret>`
- `RAZORPAY_WEBHOOK_SECRET=<test_webhook_secret>`

---

## 3. Separate PostgreSQL Database & Migrations

1. Provision a **brand-new managed PostgreSQL** instance/database (separate from local `cocodly_db`). Do **not** restore local development dumps or test customer/admin/order rows.
2. Verify SSL enforcement (`sslmode=require`).
3. **Automated Container Migrations:**
   On Render Free tier (which does not provide shell access or paid pre-deploy jobs), database migrations are applied automatically at container startup by `/app/entrypoint.sh` before Gunicorn starts:
   ```bash
   python manage.py migrate --noinput --settings=config.settings.prod
   ```
   If migrations fail, the entrypoint halts startup with exit code 1 and logs the failure to Render's service log, preventing broken schemas from serving live traffic.
   *(Optional emergency bypass: set `SKIP_MIGRATIONS=True` in Render environment variables if running a dedicated non-web task).*
4. Seed initial production store/catalog configuration intentionally (without fake testing users or test orders) or create clean production categories, Davangere store (`Store` + `ServiceablePincode`), and approved catalog records via Django Admin / sanitized catalog import.

---

## 4. Initial Admin / Superuser Creation

From Render Shell after initial migrations succeed:
```bash
python manage.py createsuperuser --settings=config.settings.prod
```
- Use a unique, strong password (never reuse any password from local dev or verification scripts).
- Confirm `/admin/` loads properly with CSS styling at `https://<your-render-service>.onrender.com/admin/`.

---

## 5. Static Files & WhiteNoise Verification

- `whitenoise.middleware.WhiteNoiseMiddleware` is configured in `backend/config/settings/base.py`, and `STORAGES['staticfiles']` uses `whitenoise.storage.CompressedStaticFilesStorage` in `prod.py`.
- `backend/Dockerfile` executes `collectstatic --noinput` into `/app/staticfiles` during image build.
- After deploy, verify `GET https://<your-render-service>.onrender.com/static/admin/css/base.css` returns `200 OK`.

---

## 6. Media Storage & Cloudflare R2 Setup

### How Current Media Works
- Existing product/category media paths (`/assets/...`) are stored as static files inside the frontend `public/assets/` directory and served directly by Cloudflare Pages (`https://chococandy.pages.dev/assets/...`). Do **not** delete or alter those paths.
- Runtime bulk product images uploaded through `POST /api/admin/products/bulk-images/` write to Django's `default_storage`.
- Because Render's container filesystem is **ephemeral**, local disk uploads would be wiped on redeploy unless Cloudflare R2 is configured.

### Required Cloudflare R2 Configuration (for persistent Vendor/Admin uploads)
1. Create a Cloudflare R2 bucket (e.g., `chococandy-media-prod`).
2. Attach a custom domain or R2 public URL (e.g., `media.yourdomain.com`) with public read access (and CORS allowing `https://chococandy.pages.dev` if needed).
3. Create an R2 S3 API Token with **Object Read & Write** scoped solely to that bucket.
4. Add these environment variables on Render:
   - `R2_BUCKET_NAME=<bucket_name>`
   - `R2_ACCESS_KEY_ID=<r2_access_key_id>`
   - `R2_SECRET_ACCESS_KEY=<r2_secret_access_key>`
   - `R2_ENDPOINT_URL=https://<cloudflare_account_id>.r2.cloudflarestorage.com`
   - `R2_PUBLIC_DOMAIN=<media.yourdomain.com>` *(avoid putting `/assets` in `R2_MEDIA_LOCATION` or prefix so `src/services/api/mediaUrl.ts` keeps external HTTPS R2 URLs intact)*
   - `R2_REGION_NAME=auto`

---

## 7. Scheduled Task: Expired Order & Reservation Sweep

Unpaid Razorpay orders hold finite `InventoryReservation` records for `ORDER_PAYMENT_EXPIRY_MINUTES` (`15` minutes). Create a **Render Cron Job**:
- **Repository / Root Directory:** `https://github.com/P-k15/chococandy` / `backend`
- **Schedule:** `*/5 * * * *` (every 5 minutes)
- **Command:** `python manage.py release_expired_orders --limit 200 --settings=config.settings.prod`
- **Environment:** Share the same Render Environment Group (`DATABASE_URL`/`DATABASE_*`, `SECRET_KEY`, `ALLOWED_HOSTS`, etc.).

---

## 8. Post-Deploy Health, CORS & Frontend Integration Checks

1. Configure Cloudflare Pages environment variables for production and trigger a Cloudflare Pages redeploy once Render URL is live:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`
   - `VITE_DJANGO_ADMIN_URL=https://<your-render-service>.onrender.com/admin/`
   - `VITE_API_TIMEOUT_MS=15000`
   - `VITE_RAZORPAY_KEY_ID=<regenerated_test_key_id>`
2. Verify backend endpoints:
   - `GET https://<your-render-service>.onrender.com/api/health/` -> `200 OK`
   - `OPTIONS https://<your-render-service>.onrender.com/api/products/` with `Origin: https://chococandy.pages.dev` -> `Access-Control-Allow-Origin: https://chococandy.pages.dev`
   - Register/login, catalog load, COD checkout, Razorpay Test Mode order creation & signature verification, and webhook delivery to `https://<your-render-service>.onrender.com/api/payments/webhook/`.

---

## 9. Logs & Backups

- **Logs:** `gunicorn` logs access/errors and Django console logs to stdout/stderr (`--access-logfile - --error-logfile -`), captured directly in Render Logs. Never log `SECRET_KEY`, `DATABASE_PASSWORD`, or Razorpay secrets.
- **Database Backups:** Enable automated daily PostgreSQL backups/snapshots and point-in-time recovery (PITR) on your managed PostgreSQL provider before accepting live customer traffic.
