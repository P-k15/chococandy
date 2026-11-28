"""Production settings enforcing strict secret, host, database, static/media storage, and HTTPS security."""
import os
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F401, F403
from .base import BASE_DIR, DATABASES, SIMPLE_JWT, env_bool, env_int, env_list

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

# Managed PostgreSQL configuration supporting either DATABASE_URL or discrete DATABASE_* variables.
_database_url = os.environ.get('DATABASE_URL', '').strip()
if _database_url:
    _parsed_db = urlparse(_database_url)
    if _parsed_db.scheme not in {'postgres', 'postgresql'}:
        raise ImproperlyConfigured(
            'Production DATABASE_URL must use a postgres:// or postgresql:// PostgreSQL connection URI.'
        )
    _db_query = parse_qs(_parsed_db.query)
    _db_name = unquote(_parsed_db.path.lstrip('/'))
    _db_user = unquote(_parsed_db.username or '')
    _db_password = unquote(_parsed_db.password or '')
    _db_host = _parsed_db.hostname or ''
    _db_port = str(_parsed_db.port or os.environ.get('DATABASE_PORT', '5432')).strip() or '5432'
    _db_sslmode = (
        (_db_query.get('sslmode') or [None])[0]
        or os.environ.get('DATABASE_SSLMODE', 'require')
    ).strip() or 'require'
else:
    _db_name = os.environ.get('DATABASE_NAME', '').strip()
    _db_user = os.environ.get('DATABASE_USER', '').strip()
    _db_password = os.environ.get('DATABASE_PASSWORD', '').strip()
    _db_host = os.environ.get('DATABASE_HOST', '').strip()
    _db_port = os.environ.get('DATABASE_PORT', '5432').strip() or '5432'
    _db_sslmode = os.environ.get('DATABASE_SSLMODE', 'require').strip() or 'require'

_placeholder_passwords = {
    'your_strong_password',
    'replace-with-your-postgres-password',
    'postgres',
    'password',
    'changeme',
}
if not _db_name or not _db_user or not _db_password or not _db_host:
    raise ImproperlyConfigured(
        'Production PostgreSQL requires DATABASE_URL or DATABASE_NAME, DATABASE_USER, DATABASE_PASSWORD, and DATABASE_HOST.'
    )
if (
    _db_password.lower() in _placeholder_passwords
    or _db_password.startswith('replace-with-')
    or _db_password.startswith('YOUR_')
):
    raise ImproperlyConfigured(
        'Production DATABASE_PASSWORD cannot use a placeholder or default value.'
    )

DATABASES['default']['NAME'] = _db_name
DATABASES['default']['USER'] = _db_user
DATABASES['default']['PASSWORD'] = _db_password
DATABASES['default']['HOST'] = _db_host
DATABASES['default']['PORT'] = _db_port
DATABASES['default']['CONN_MAX_AGE'] = env_int('DATABASE_CONN_MAX_AGE', 60)
DATABASES['default']['CONN_HEALTH_CHECKS'] = True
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
_render_hostname = os.environ.get('RENDER_EXTERNAL_HOSTNAME', '').strip()
_render_csrf_origins = (
    [f'https://{_render_hostname}']
    if _render_hostname and '*' not in _render_hostname and '://' not in _render_hostname
    else []
)
CSRF_TRUSTED_ORIGINS = list(
    dict.fromkeys([*_explicit_csrf_origins, *CORS_ALLOWED_ORIGINS, *_render_csrf_origins])
)

FRONTEND_URL = os.environ.get('FRONTEND_URL', '').strip().rstrip('/')
if not FRONTEND_URL or 'localhost' in FRONTEND_URL or '127.0.0.1' in FRONTEND_URL:
    raise ImproperlyConfigured(
        'Production FRONTEND_URL must be set via environment variables to a non-localhost production URL.'
    )

# Static files (WhiteNoise compressed serving) & safe media root fallback for container deploys
_media_root_env = os.environ.get('MEDIA_ROOT', '').strip()
if _media_root_env:
    MEDIA_ROOT = Path(_media_root_env)
elif (BASE_DIR.parent / 'public' / 'assets').is_dir():
    MEDIA_ROOT = BASE_DIR.parent / 'public' / 'assets'
else:
    MEDIA_ROOT = BASE_DIR / 'media'

STORAGES = {
    'default': {
        'BACKEND': 'django.core.files.storage.FileSystemStorage',
    },
    'staticfiles': {
        'BACKEND': 'whitenoise.storage.CompressedStaticFilesStorage',
    },
}

# Optional Cloudflare R2 object storage for uploaded product/user media in ephemeral containers
_r2_bucket = os.environ.get('R2_BUCKET_NAME', '').strip()
_r2_access_key = os.environ.get('R2_ACCESS_KEY_ID', '').strip()
_r2_secret_key = os.environ.get('R2_SECRET_ACCESS_KEY', '').strip()
_r2_endpoint_url = os.environ.get('R2_ENDPOINT_URL', '').strip().rstrip('/')
_r2_account_id = os.environ.get('R2_ACCOUNT_ID', '').strip()

if not _r2_endpoint_url and _r2_account_id:
    _r2_endpoint_url = f'https://{_r2_account_id}.r2.cloudflarestorage.com'

_r2_public = (
    os.environ.get('R2_PUBLIC_BASE_URL', '').strip()
    or os.environ.get('R2_PUBLIC_DOMAIN', '').strip()
)
_r2_any = any([_r2_bucket, _r2_access_key, _r2_secret_key, _r2_endpoint_url, _r2_account_id, _r2_public])

if _r2_any:
    _r2_core = (_r2_bucket, _r2_access_key, _r2_secret_key, _r2_endpoint_url)
    if not all(_r2_core) or any(
        val.startswith(('YOUR_', 'replace-with-')) for val in _r2_core
    ):
        raise ImproperlyConfigured(
            'Partial or placeholder Cloudflare R2 credentials detected. '
            'Configure all of R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and either R2_ENDPOINT_URL or R2_ACCOUNT_ID.'
        )

    _r2_public_domain = (
        _r2_public
        .removeprefix('https://')
        .removeprefix('http://')
        .rstrip('/')
    )
    _r2_location = os.environ.get('R2_MEDIA_LOCATION', '').strip().strip('/')
    _r2_region = os.environ.get('R2_REGION_NAME', 'auto').strip() or 'auto'

    _r2_options: dict[str, object] = {
        'bucket_name': _r2_bucket,
        'access_key': _r2_access_key,
        'secret_key': _r2_secret_key,
        'endpoint_url': _r2_endpoint_url,
        'region_name': _r2_region,
        'signature_version': 's3v4',
        'addressing_style': 'path',
        'default_acl': None,
        'querystring_auth': False,
        'file_overwrite': False,
        'url_protocol': 'https:',
    }
    if _r2_public_domain:
        _r2_options['custom_domain'] = _r2_public_domain
    if _r2_location:
        _r2_options['location'] = _r2_location

    STORAGES['default'] = {
        'BACKEND': 'storages.backends.s3.S3Storage',
        'OPTIONS': _r2_options,
    }
    if _r2_public_domain:
        _prefix = f'{_r2_location}/' if _r2_location else ''
        MEDIA_URL = f'https://{_r2_public_domain}/{_prefix}'

EMAIL_BACKEND = os.environ.get(
    'EMAIL_BACKEND',
    'django.core.mail.backends.smtp.EmailBackend',
)
EMAIL_HOST = os.environ.get('EMAIL_HOST', '')
EMAIL_PORT = env_int('EMAIL_PORT', 587)
EMAIL_HOST_USER = os.environ.get('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = os.environ.get('EMAIL_HOST_PASSWORD', '')
EMAIL_USE_TLS = env_bool('EMAIL_USE_TLS', True)

# Reverse-proxy HTTPS detection (Render / Cloudflare / Load Balancer)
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
