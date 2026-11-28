"""Foundation tests for Phase 6 API endpoints, CORS, error formatting, and settings."""
from django.conf import settings
from django.test import SimpleTestCase, TestCase, override_settings
from rest_framework.test import APIClient


class FoundationApiTests(SimpleTestCase):
    """Verify non-database foundation endpoints and middleware configuration."""

    def setUp(self) -> None:
        self.client = APIClient()

    def test_health_endpoint(self) -> None:
        response = self.client.get('/api/health/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {
                'status': 'ok',
                'application': 'CHOCOCANDY API',
            },
        )

    def test_api_root_endpoint(self) -> None:
        response = self.client.get('/api/')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload['application'], 'CHOCOCANDY API')
        self.assertEqual(payload['status'], 'ok')
        self.assertIn('endpoints', payload)
        self.assertEqual(payload['endpoints']['health'], '/api/health/')

    def test_unknown_api_route_returns_standard_json_404(self) -> None:
        response = self.client.get('/api/nonexistent/')
        self.assertEqual(response.status_code, 404)
        payload = response.json()
        self.assertFalse(payload['success'])
        self.assertEqual(payload['error']['code'], 'not_found')
        self.assertEqual(payload['error']['status_code'], 404)

    def test_method_not_allowed_returns_standard_json_405(self) -> None:
        response = self.client.post('/api/health/', {})
        self.assertEqual(response.status_code, 405)
        payload = response.json()
        self.assertFalse(payload['success'])
        self.assertEqual(payload['error']['status_code'], 405)

    def test_cors_allows_vite_dev_origin_on_get_and_preflight(self) -> None:
        vite_origin = 'http://localhost:5173'
        get_resp = self.client.get('/api/health/', HTTP_ORIGIN=vite_origin)
        self.assertEqual(get_resp.status_code, 200)
        self.assertEqual(get_resp['Access-Control-Allow-Origin'], vite_origin)

        options_resp = self.client.options(
            '/api/health/',
            HTTP_ORIGIN=vite_origin,
            HTTP_ACCESS_CONTROL_REQUEST_METHOD='GET',
        )
        self.assertIn(options_resp.status_code, (200, 204))
        self.assertEqual(options_resp['Access-Control-Allow-Origin'], vite_origin)

    def test_database_engine_strictly_configured_for_postgresql(self) -> None:
        self.assertEqual(
            settings.DATABASES['default']['ENGINE'],
            'django.db.backends.postgresql',
        )


class DjangoAdminTests(TestCase):
    """Verify Django Admin registration, URLs, static assets, and auth policies."""

    def test_unauthenticated_admin_redirects_to_login(self) -> None:
        response = self.client.get('/admin/')
        self.assertEqual(response.status_code, 302)
        self.assertIn('/admin/login/', response.url)

    def test_admin_login_page_renders_with_branding(self) -> None:
        response = self.client.get('/admin/login/')
        self.assertEqual(response.status_code, 200)
        html = response.content.decode()
        self.assertIn('CHOCOCANDY', html)
        self.assertIn('/static/admin/css/base.css', html)

    @override_settings(DEBUG=True)
    def test_admin_static_assets_served_in_debug_mode(self) -> None:
        response = self.client.get('/static/admin/css/base.css')
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.get('Content-Type', '').startswith('text/css'))

    def test_invalid_admin_credentials_rejected(self) -> None:
        response = self.client.post('/admin/login/', {'username': 'invalid_user', 'password': 'wrong_password'})
        self.assertEqual(response.status_code, 200)
        html = response.content.decode()
        self.assertTrue(
            'Please enter the correct' in html or 'csrf' in html.lower(),
            'Login form rejects invalid credentials cleanly',
        )

    def test_non_staff_user_cannot_access_admin(self) -> None:
        from django.contrib.auth import get_user_model
        User = get_user_model()
        user = User.objects.create_user(username='customer_user', password='Password123!', email='cust@test.local')
        self.client.force_login(user)
        response = self.client.get('/admin/')
        # Django admin redirects non-staff users back to login
        self.assertIn(response.status_code, (302, 403))
        if response.status_code == 302:
            self.assertIn('/admin/login/', response.url)

    def test_superuser_can_access_admin_dashboard_with_branding(self) -> None:
        from django.contrib.auth import get_user_model
        User = get_user_model()
        superuser = User.objects.create_superuser(username='super_admin', password='Password123!', email='admin@test.local')
        self.client.force_login(superuser)
        response = self.client.get('/admin/')
        self.assertEqual(response.status_code, 200)
        html = response.content.decode()
        self.assertIn('CHOCOCANDY Administration', html)
        self.assertIn('CHOCOCANDY Admin Portal', html)
        self.assertIn('Products', html)
        self.assertIn('Categories', html)
        self.assertIn('Orders', html)


class ProductionSettingsSecurityTests(SimpleTestCase):
    """Verify production settings block secret fallbacks, enforce DEBUG=False, and resist .env bleed."""

    def _run_prod_import(self, env_overrides: dict[str, str], *, remove_keys: tuple[str, ...] = ()) -> tuple[int, str, str]:
        import os
        import subprocess
        import sys
        from pathlib import Path

        backend_dir = Path(__file__).resolve().parent.parent
        env = os.environ.copy()
        for key in remove_keys:
            env.pop(key, None)
        env.update(env_overrides)
        env['DJANGO_SETTINGS_MODULE'] = 'config.settings.prod'

        script = (
            "import json, django; "
            "from django.conf import settings; "
            "print(json.dumps({"
            "'debug': settings.DEBUG, "
            "'session_secure': settings.SESSION_COOKIE_SECURE, "
            "'csrf_secure': settings.CSRF_COOKIE_SECURE, "
            "'ssl_redirect': settings.SECURE_SSL_REDIRECT, "
            "'proxy_header': list(settings.SECURE_PROXY_SSL_HEADER) if settings.SECURE_PROXY_SSL_HEADER else None, "
            "'hsts': settings.SECURE_HSTS_SECONDS, "
            "'allowed_hosts': settings.ALLOWED_HOSTS, "
            "'csrf_origins': settings.CSRF_TRUSTED_ORIGINS, "
            "'middleware': settings.MIDDLEWARE, "
            "'storages': settings.STORAGES, "
            "'db_engine': settings.DATABASES['default']['ENGINE'], "
            "'db_name': settings.DATABASES['default']['NAME'], "
            "'db_host': settings.DATABASES['default']['HOST'], "
            "'db_port': str(settings.DATABASES['default']['PORT']), "
            "'db_sslmode': settings.DATABASES['default'].get('OPTIONS', {}).get('sslmode'), "
            "'db_health_checks': settings.DATABASES['default'].get('CONN_HEALTH_CHECKS'), "
            "'media_url': settings.MEDIA_URL, "
            "'razorpay_mode': settings.RAZORPAY_MODE"
            "}))"
        )
        proc = subprocess.run(
            [sys.executable, '-c', script],
            cwd=str(backend_dir),
            env=env,
            capture_output=True,
            text=True,
            timeout=15,
        )
        return proc.returncode, proc.stdout, proc.stderr

    def test_prod_enforces_debug_false_and_security_headers_even_with_env_debug_true(self) -> None:
        code, stdout, stderr = self._run_prod_import({
            'DEBUG': 'True',
            'SECRET_KEY': 'a-secure-random-production-key-of-fifty-plus-chars-1234567890',
            'DATABASE_NAME': 'prod_db',
            'DATABASE_USER': 'prod_user',
            'DATABASE_PASSWORD': 'ProdOnlyStrongValue!8472',
            'DATABASE_HOST': 'db.internal',
            'ALLOWED_HOSTS': 'api.chococandy.example',
            'CORS_ALLOWED_ORIGINS': 'https://chococandy.example',
            'CSRF_TRUSTED_ORIGINS': 'https://api.chococandy.example',
            'FRONTEND_URL': 'https://chococandy.example',
        })
        self.assertEqual(code, 0, f'Unexpected failure: {stderr}')
        import json
        payload = json.loads(stdout.strip().splitlines()[-1])
        self.assertFalse(payload['debug'])
        self.assertTrue(payload['session_secure'])
        self.assertTrue(payload['csrf_secure'])
        self.assertTrue(payload['ssl_redirect'])
        self.assertEqual(payload['proxy_header'], ['HTTP_X_FORWARDED_PROTO', 'https'])
        self.assertEqual(payload['hsts'], 31536000)
        self.assertEqual(payload['allowed_hosts'], ['api.chococandy.example'])
        self.assertIn('https://api.chococandy.example', payload['csrf_origins'])
        self.assertIn('https://chococandy.example', payload['csrf_origins'])

    def test_prod_fails_clearly_when_secret_key_missing_without_leaking_values(self) -> None:
        sentinel_db_pw = 'SuperSensitiveSentinel991!'
        code, stdout, stderr = self._run_prod_import(
            {
                'DATABASE_NAME': 'prod_db',
                'DATABASE_USER': 'prod_user',
                'DATABASE_PASSWORD': sentinel_db_pw,
                'DATABASE_HOST': 'db.internal',
                'ALLOWED_HOSTS': 'api.chococandy.example',
                'CORS_ALLOWED_ORIGINS': 'https://chococandy.example',
                'FRONTEND_URL': 'https://chococandy.example',
            },
            remove_keys=('SECRET_KEY',),
        )
        self.assertNotEqual(code, 0)
        combined = stdout + stderr
        self.assertIn('ImproperlyConfigured', combined)
        self.assertNotIn(sentinel_db_pw, combined)

    def test_prod_fails_on_placeholder_database_password(self) -> None:
        code, stdout, stderr = self._run_prod_import({
            'SECRET_KEY': 'a-secure-random-production-key-of-fifty-plus-chars-1234567890',
            'DATABASE_NAME': 'prod_db',
            'DATABASE_USER': 'prod_user',
            'DATABASE_PASSWORD': 'YOUR_STRONG_PASSWORD',
            'DATABASE_HOST': 'db.internal',
            'ALLOWED_HOSTS': 'api.chococandy.example',
            'CORS_ALLOWED_ORIGINS': 'https://chococandy.example',
            'FRONTEND_URL': 'https://chococandy.example',
        })
        self.assertNotEqual(code, 0)
        self.assertIn('ImproperlyConfigured', stdout + stderr)

    def test_prod_supports_managed_database_url_ssl_whitenoise_and_render_csrf(self) -> None:
        code, stdout, stderr = self._run_prod_import(
            {
                'SECRET_KEY': 'a-secure-random-production-key-of-fifty-plus-chars-1234567890',
                'DATABASE_URL': 'postgresql://render_user:ManagedPgStrong!99@pg.render.internal:6543/chococandy_prod?sslmode=verify-full',
                'ALLOWED_HOSTS': 'chococandy-api.onrender.com',
                'RENDER_EXTERNAL_HOSTNAME': 'chococandy-api.onrender.com',
                'CORS_ALLOWED_ORIGINS': 'https://chococandy.pages.dev',
                'FRONTEND_URL': 'https://chococandy.pages.dev',
            },
            remove_keys=('DATABASE_NAME', 'DATABASE_USER', 'DATABASE_PASSWORD', 'DATABASE_HOST', 'DATABASE_PORT', 'DATABASE_SSLMODE', 'RAZORPAY_MODE'),
        )
        self.assertEqual(code, 0, f'Unexpected failure: {stderr}')
        import json
        payload = json.loads(stdout.strip().splitlines()[-1])
        self.assertEqual(payload['db_engine'], 'django.db.backends.postgresql')
        self.assertEqual(payload['db_name'], 'chococandy_prod')
        self.assertEqual(payload['db_host'], 'pg.render.internal')
        self.assertEqual(payload['db_port'], '6543')
        self.assertEqual(payload['db_sslmode'], 'verify-full')
        self.assertTrue(payload['db_health_checks'])
        self.assertEqual(payload['razorpay_mode'], 'test')
        self.assertIn('whitenoise.middleware.WhiteNoiseMiddleware', payload['middleware'])
        self.assertEqual(
            payload['storages']['staticfiles']['BACKEND'],
            'whitenoise.storage.CompressedStaticFilesStorage',
        )
        self.assertEqual(
            payload['storages']['default']['BACKEND'],
            'django.core.files.storage.FileSystemStorage',
        )
        self.assertIn('https://chococandy.pages.dev', payload['csrf_origins'])
        self.assertIn('https://chococandy-api.onrender.com', payload['csrf_origins'])

    def test_prod_rejects_non_postgresql_database_url(self) -> None:
        code, stdout, stderr = self._run_prod_import({
            'SECRET_KEY': 'a-secure-random-production-key-of-fifty-plus-chars-1234567890',
            'DATABASE_URL': 'sqlite:///tmp/local.sqlite3',
            'ALLOWED_HOSTS': 'chococandy-api.onrender.com',
            'CORS_ALLOWED_ORIGINS': 'https://chococandy.pages.dev',
            'FRONTEND_URL': 'https://chococandy.pages.dev',
        })
        self.assertNotEqual(code, 0)
        self.assertIn('ImproperlyConfigured', stdout + stderr)

    def test_prod_configures_cloudflare_r2_storage_when_credentials_present(self) -> None:
        code, stdout, stderr = self._run_prod_import({
            'SECRET_KEY': 'a-secure-random-production-key-of-fifty-plus-chars-1234567890',
            'DATABASE_URL': 'postgresql://render_user:ManagedPgStrong!99@pg.render.internal:5432/chococandy_prod',
            'ALLOWED_HOSTS': 'chococandy-api.onrender.com',
            'CORS_ALLOWED_ORIGINS': 'https://chococandy.pages.dev',
            'FRONTEND_URL': 'https://chococandy.pages.dev',
            'R2_BUCKET_NAME': 'chococandy-media-prod',
            'R2_ACCESS_KEY_ID': 'synthetic-r2-access-key',
            'R2_SECRET_ACCESS_KEY': 'synthetic-r2-secret-key',
            'R2_ENDPOINT_URL': 'https://acct123.r2.cloudflarestorage.com',
            'R2_PUBLIC_DOMAIN': 'https://media.chococandy.example/',
        })
        self.assertEqual(code, 0, f'Unexpected failure: {stderr}')
        import json
        payload = json.loads(stdout.strip().splitlines()[-1])
        self.assertEqual(payload['storages']['default']['BACKEND'], 'storages.backends.s3.S3Storage')
        opts = payload['storages']['default']['OPTIONS']
        self.assertEqual(opts['bucket_name'], 'chococandy-media-prod')
        self.assertEqual(opts['endpoint_url'], 'https://acct123.r2.cloudflarestorage.com')
        self.assertEqual(opts['custom_domain'], 'media.chococandy.example')
        self.assertEqual(opts['region_name'], 'auto')
        self.assertFalse(opts['querystring_auth'])
        self.assertEqual(payload['media_url'], 'https://media.chococandy.example/')

    def test_prod_rejects_partial_r2_configuration(self) -> None:
        code, stdout, stderr = self._run_prod_import({
            'SECRET_KEY': 'a-secure-random-production-key-of-fifty-plus-chars-1234567890',
            'DATABASE_URL': 'postgresql://render_user:ManagedPgStrong!99@pg.render.internal:5432/chococandy_prod',
            'ALLOWED_HOSTS': 'chococandy-api.onrender.com',
            'CORS_ALLOWED_ORIGINS': 'https://chococandy.pages.dev',
            'FRONTEND_URL': 'https://chococandy.pages.dev',
            'R2_BUCKET_NAME': 'chococandy-media-prod',
        })
        self.assertNotEqual(code, 0)
        self.assertIn('ImproperlyConfigured', stdout + stderr)

    def test_docker_entrypoint_and_dockerfile_startup_migrations(self) -> None:
        entrypoint_path = settings.BASE_DIR / 'entrypoint.sh'
        dockerfile_path = settings.BASE_DIR / 'Dockerfile'

        self.assertTrue(entrypoint_path.is_file(), 'backend/entrypoint.sh must exist')
        self.assertTrue(dockerfile_path.is_file(), 'backend/Dockerfile must exist')

        entrypoint_raw = entrypoint_path.read_bytes()
        self.assertNotIn(b'\r', entrypoint_raw, 'entrypoint.sh must strictly use Unix LF line endings (no CR)')

        entrypoint_text = entrypoint_raw.decode('utf-8')
        self.assertIn('python manage.py migrate --noinput --settings=config.settings.prod', entrypoint_text)
        self.assertIn('exec gunicorn config.wsgi:application', entrypoint_text)
        self.assertIn('--bind "0.0.0.0:${PORT:-8000}"', entrypoint_text)
        self.assertIn('--workers "${WEB_CONCURRENCY:-2}"', entrypoint_text)
        self.assertIn('--threads "${GUNICORN_THREADS:-2}"', entrypoint_text)
        self.assertIn('--timeout 120', entrypoint_text)
        self.assertIn('--access-logfile -', entrypoint_text)
        self.assertIn('--error-logfile -', entrypoint_text)
        self.assertIn('SKIP_MIGRATIONS', entrypoint_text)
        self.assertIn('exit 1', entrypoint_text)

        dockerfile_text = dockerfile_path.read_text(encoding='utf-8')
        self.assertIn('RUN chmod +x /app/entrypoint.sh', dockerfile_text)
        self.assertIn('ENTRYPOINT ["/app/entrypoint.sh"]', dockerfile_text)
        self.assertNotIn('RUN python manage.py migrate', dockerfile_text, 'Migrations must never run during image build')
