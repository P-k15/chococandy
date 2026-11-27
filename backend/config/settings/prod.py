"""Production settings enforcing strict secret, host, database, and HTTPS transport configuration."""
import os

from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F401, F403
from .base import DATABASES, SIMPLE_JWT, env_bool, env_int, env_list

# Strictly enforce DEBUG=False in production regardless of any local .env values.
DEBUG = False

_raw_secret = os.environ.get('SECRET_KEY', '').strip()
if (
    not _raw_secret
    or _raw_secret.startswith('django-insecure-')
    or _raw_secret.startswith('replace-with-')
    or len(_raw_secret) < 50
    or len(set(_raw_secret)) < 5
):
    raise ImproperlyConfigured(
        'Production SECRET_KEY must be set via secure environment variables (>= 50 random characters, no placeholders).'
    )

SECRET_KEY = _raw_secret

_jwt_key = os.environ.get('JWT_SIGNING_KEY', '').strip()
if _jwt_key:
    if _jwt_key.startswith('replace-with-') or len(_jwt_key) < 32:
        raise ImproperlyConfigured(
            'Production JWT_SIGNING_KEY cannot use placeholders and must be at least 32 characters.'
        )
    SIMPLE_JWT['SIGNING_KEY'] = _jwt_key

_db_name = os.environ.get('DATABASE_NAME', '').strip()
_db_user = os.environ.get('DATABASE_USER', '').strip()
_db_password = os.environ.get('DATABASE_PASSWORD', '').strip()
_db_host = os.environ.get('DATABASE_HOST', '').strip()
_placeholder_passwords = {
    'your_strong_password',
    'replace-with-your-postgres-password',
    'postgres',
    'password',
    'changeme',
}
if not _db_name or not _db_user or not _db_password or not _db_host:
    raise ImproperlyConfigured(
        'Production DATABASE_NAME, DATABASE_USER, DATABASE_PASSWORD, and DATABASE_HOST must be set via environment variables.'
    )
if _db_password.lower() in _placeholder_passwords or _db_password.startswith('replace-with-'):
    raise ImproperlyConfigured(
        'Production DATABASE_PASSWORD cannot use a placeholder or default value.'
    )

DATABASES['default']['NAME'] = _db_name
DATABASES['default']['USER'] = _db_user
DATABASES['default']['PASSWORD'] = _db_password
DATABASES['default']['HOST'] = _db_host

_db_sslmode = os.environ.get('DATABASE_SSLMODE', 'require').strip()
if _db_sslmode:
    DATABASES['default']['OPTIONS'] = {
        **DATABASES['default'].get('OPTIONS', {}),
        'sslmode': _db_sslmode,
    }

ALLOWED_HOSTS = env_list('ALLOWED_HOSTS', [])
if not ALLOWED_HOSTS or '*' in ALLOWED_HOSTS:
    raise ImproperlyConfigured(
        'ALLOWED_HOSTS must explicitly specify valid production hostnames and cannot contain wildcards (*).'
    )

CORS_ALLOWED_ORIGINS = env_list('CORS_ALLOWED_ORIGINS', [])
if not CORS_ALLOWED_ORIGINS:
    raise ImproperlyConfigured(
        'CORS_ALLOWED_ORIGINS must be configured with trusted frontend origins for production deployment.'
    )

_explicit_csrf_origins = env_list('CSRF_TRUSTED_ORIGINS', [])
CSRF_TRUSTED_ORIGINS = list(dict.fromkeys([*_explicit_csrf_origins, *CORS_ALLOWED_ORIGINS]))

FRONTEND_URL = os.environ.get('FRONTEND_URL', '').strip().rstrip('/')
if not FRONTEND_URL or 'localhost' in FRONTEND_URL or '127.0.0.1' in FRONTEND_URL:
    raise ImproperlyConfigured(
        'Production FRONTEND_URL must be set via environment variables to a non-localhost production URL.'
    )

EMAIL_BACKEND = os.environ.get(
    'EMAIL_BACKEND',
    'django.core.mail.backends.smtp.EmailBackend',
)
EMAIL_HOST = os.environ.get('EMAIL_HOST', '')
EMAIL_PORT = env_int('EMAIL_PORT', 587)
EMAIL_HOST_USER = os.environ.get('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = os.environ.get('EMAIL_HOST_PASSWORD', '')
EMAIL_USE_TLS = env_bool('EMAIL_USE_TLS', True)

# Reverse-proxy HTTPS detection (Cloudflare / Nginx / Cloud Load Balancer)
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
HTTPS_ENABLED = env_bool('HTTPS_ENABLED', True)

SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = 'strict-origin-when-cross-origin'
X_FRAME_OPTIONS = 'DENY'

SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = 'Lax'
CSRF_COOKIE_SAMESITE = 'Lax'

SECURE_SSL_REDIRECT = env_bool('SECURE_SSL_REDIRECT', HTTPS_ENABLED)
SECURE_HSTS_SECONDS = env_int('SECURE_HSTS_SECONDS', 31536000 if HTTPS_ENABLED else 0)
SECURE_HSTS_INCLUDE_SUBDOMAINS = env_bool('SECURE_HSTS_INCLUDE_SUBDOMAINS', HTTPS_ENABLED)
SECURE_HSTS_PRELOAD = env_bool('SECURE_HSTS_PRELOAD', HTTPS_ENABLED)
