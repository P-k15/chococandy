"""Idempotent Django management command to import CHOCOCANDY categories, stores, and products."""
import json
from pathlib import Path
from typing import Any

from django.core.management.base import BaseCommand, CommandError

from apps.products.services.catalog_importer import (
    CatalogImportReport,
    import_catalog_data,
    load_source_catalog_from_dir,
)


def _load_json_list(path_str: str) -> list[dict[str, Any]]:
    path = Path(path_str)
    if not path.is_file():
        raise CommandError(f'Source file not found: {path}')
    try:
        payload = json.loads(path.read_text(encoding='utf-8'))
    except json.JSONDecodeError as exc:
        raise CommandError(f'Invalid JSON in {path}: {exc}') from exc
    if not isinstance(payload, list):
        raise CommandError(f'Expected JSON array in {path}')
    return payload


class Command(BaseCommand):
    help = 'Import CHOCOCANDY categories, stores, serviceable pincodes, and products into PostgreSQL idempotently.'

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            '--source-dir',
            type=str,
            default=None,
            help='Directory containing frontend TypeScript seed modules (defaults to ../src/data).',
        )
        parser.add_argument('--categories-json', type=str, default=None, help='Optional JSON file overriding categories.')
        parser.add_argument('--products-json', type=str, default=None, help='Optional JSON file overriding products.')
        parser.add_argument('--stores-json', type=str, default=None, help='Optional JSON file overriding stores.')

    def handle(self, *args: Any, **options: Any) -> None:
        source_dir = Path(options['source_dir']) if options['source_dir'] else None
        try:
            categories, products, stores = load_source_catalog_from_dir(source_dir)
        except Exception as exc:  # noqa: BLE001
            raise CommandError(f'Failed to load source catalog data: {exc}') from exc

        if options['categories_json']:
            categories = _load_json_list(options['categories_json'])
        if options['products_json']:
            products = _load_json_list(options['products_json'])
        if options['stores_json']:
            stores = _load_json_list(options['stores_json'])

        report = import_catalog_data(categories=categories, products=products, stores=stores)
        self._print_report(report)

    def _print_report(self, report: CatalogImportReport) -> None:
        self.stdout.write(self.style.SUCCESS('CHOCOCANDY Catalog Import Summary:'))
        for label, counters in (
            ('Categories', report.categories),
            ('Stores', report.stores),
            ('Pincodes', report.pincodes),
            ('Products', report.products),
            ('Images', report.images),
            ('Specifications', report.specifications),
        ):
            self.stdout.write(
                f'  {label:<14} discovered={counters.discovered} '
                f'created={counters.created} updated={counters.updated} '
                f'skipped={counters.skipped} rejected={counters.rejected}'
            )

        if report.errors:
            self.stdout.write(self.style.WARNING(f'Rejected/error records ({len(report.errors)}):'))
            for err in report.errors:
                self.stdout.write(f'  - {err}')
