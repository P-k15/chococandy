#!/usr/bin/env python
"""Django's command-line utility for administrative tasks."""
import os
import sys
from pathlib import Path

from dotenv import load_dotenv


def _is_prod_settings_requested(argv: list[str]) -> bool:
    for idx, arg in enumerate(argv):
        if arg == '--settings' and idx + 1 < len(argv):
            return argv[idx + 1].strip() == 'config.settings.prod'
        if arg.startswith('--settings='):
            return arg.split('=', 1)[1].strip() == 'config.settings.prod'
    return os.environ.get('DJANGO_SETTINGS_MODULE', '').strip() == 'config.settings.prod'


def main() -> None:
    """Run administrative tasks."""
    base_dir = Path(__file__).resolve().parent
    if not _is_prod_settings_requested(sys.argv):
        load_dotenv(base_dir / '.env')
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.dev')
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError(
            "Couldn't import Django. Are you sure it's installed and "
            "available on your PYTHONPATH environment variable? Did you "
            "forget to activate your virtual environment?"
        ) from exc
    execute_from_command_line(sys.argv)


if __name__ == '__main__':
    main()
