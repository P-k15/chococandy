"""WSGI config for CHOCOCANDY API."""
import os
from pathlib import Path

from django.core.wsgi import get_wsgi_application
from dotenv import load_dotenv

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.prod')
if os.environ.get('DJANGO_SETTINGS_MODULE', '').strip() != 'config.settings.prod':
    load_dotenv(Path(__file__).resolve().parent.parent / '.env')

application = get_wsgi_application()
