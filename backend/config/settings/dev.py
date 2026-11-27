"""Development settings for running the Cocodly API alongside the Vite dev server."""
import os

from .base import *  # noqa: F401, F403
from .base import REST_FRAMEWORK, env_bool, env_list

DEBUG = env_bool('DEBUG', True)

# Local development fallback only; prod.py enforces a real secret from environment variables.
SECRET_KEY = (
    os.environ.get('SECRET_KEY')
    or 'django-insecure-cocodly-local-dev-only-set-SECRET_KEY-in-env'
)

ALLOWED_HOSTS = env_list('ALLOWED_HOSTS', ['localhost', '127.0.0.1'])
if 'testserver' not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append('testserver')

CORS_ALLOWED_ORIGINS = env_list(
    'CORS_ALLOWED_ORIGINS',
    [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'http://localhost:4173',
        'http://127.0.0.1:4173',
    ],
)

CSRF_TRUSTED_ORIGINS = list(CORS_ALLOWED_ORIGINS)

EMAIL_BACKEND = os.environ.get(
    'EMAIL_BACKEND',
    'django.core.mail.backends.console.EmailBackend',
)

REST_FRAMEWORK = {
    **REST_FRAMEWORK,
    'DEFAULT_RENDERER_CLASSES': [
        'rest_framework.renderers.JSONRenderer',
        'rest_framework.renderers.BrowsableAPIRenderer',
    ],
}
