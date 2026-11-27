import os
import sys
from pathlib import Path

# Setup Django
backend_dir = Path(r'C:\Users\Lenovo\.gemini\antigravity\scratch\decornxt-recreation\backend')
sys.path.insert(0, str(backend_dir))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.dev')

import django
django.setup()

from django.apps import apps
from django.urls import get_resolver

print("=== 1. DATABASE MODELS ===")
for model in apps.get_models():
    app_label = model._meta.app_label
    if app_label in ['contenttypes', 'sessions', 'admin', 'auth', 'token_blacklist']:
        continue
    fields = [(f.name, f.get_internal_type(), f.null, f.default) for f in model._meta.fields]
    print(f"\nModel: {app_label}.{model.__name__} (Table: {model._meta.db_table})")
    for f_name, f_type, f_null, f_default in fields:
        print(f"  - {f_name} ({f_type}, nullable={f_null}, default={f_default})")

print("\n=== 2. BACKEND API ENDPOINTS ===")
def get_urls(patterns, prefix=""):
    for p in patterns:
        if hasattr(p, 'url_patterns'):
            get_urls(p.url_patterns, prefix + str(p.pattern))
        else:
            name = getattr(p, 'name', '')
            callback = getattr(p, 'callback', None)
            cb_name = callback.__name__ if callback else str(p.callback)
            view_class = getattr(callback, 'view_class', None)
            if view_class:
                cb_name = view_class.__name__
            print(f"  {prefix}{str(p.pattern)} -> {cb_name} (name='{name}')")

get_urls(get_resolver().url_patterns)
