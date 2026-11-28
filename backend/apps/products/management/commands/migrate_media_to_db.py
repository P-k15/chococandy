"""Management command to migrate physical on-disk product and category media into PostgreSQL StoredImage."""
import hashlib
import mimetypes
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand

from apps.categories.models import Category
from apps.products.models import ProductImage, StoredImage


class Command(BaseCommand):
    help = 'Migrate available on-disk image binaries into PostgreSQL StoredImage records.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Report what would be migrated without modifying the database.',
        )

    def handle(self, *args, **options):
        dry_run = options['dry_run']
        self.stdout.write(self.style.NOTICE(f"Scanning for media to migrate (dry_run={dry_run})..."))

        search_roots = [
            Path(settings.MEDIA_ROOT),
            Path(settings.MEDIA_ROOT) / 'products',
            Path(settings.MEDIA_ROOT) / 'categories',
            Path(settings.BASE_DIR).parent / 'public' / 'assets' / 'images' / 'products',
            Path(settings.BASE_DIR).parent / 'public' / 'assets' / 'images' / 'festive',
            Path(settings.BASE_DIR).parent / 'public',
        ]

        migrated_products = 0
        missing_products = 0
        already_migrated_products = 0

        # 1. Product Images
        for p_img in ProductImage.objects.select_related('product').all():
            if p_img.stored_image_id:
                already_migrated_products += 1
                continue

            raw_url = p_img.image_url or ''
            clean_name = raw_url.split('?')[0].split('#')[0].rsplit('/', 1)[-1]
            if not clean_name:
                missing_products += 1
                continue

            found_path = None
            for root in search_roots:
                candidate = root / clean_name
                if candidate.is_file():
                    found_path = candidate
                    break

            if found_path:
                raw_bytes = found_path.read_bytes()
                sha256 = hashlib.sha256(raw_bytes).hexdigest()
                mime_type, _ = mimetypes.guess_type(clean_name)
                if not mime_type:
                    mime_type = 'image/png' if clean_name.lower().endswith('.png') else 'image/jpeg'

                if not dry_run:
                    stored, _ = StoredImage.objects.get_or_create(
                        sha256=sha256,
                        defaults={
                            'filename': clean_name,
                            'content_type': mime_type,
                            'size_bytes': len(raw_bytes),
                            'data': raw_bytes,
                        },
                    )
                    p_img.stored_image = stored
                    p_img.image_url = stored.url
                    p_img.save(update_fields=['stored_image', 'image_url'])

                migrated_products += 1
                self.stdout.write(self.style.SUCCESS(f"  [MIGRATED] Product {p_img.product.name} ({clean_name})"))
            else:
                missing_products += 1
                self.stdout.write(self.style.WARNING(f"  [MISSING] Product {p_img.product.name} (file not found on disk: {clean_name})"))

        # 2. Category Images
        migrated_categories = 0
        missing_categories = 0
        for cat in Category.objects.all():
            if cat.stored_image_id or not cat.image_url:
                continue

            raw_url = cat.image_url or ''
            clean_name = raw_url.split('?')[0].split('#')[0].rsplit('/', 1)[-1]
            if not clean_name:
                continue

            found_path = None
            for root in search_roots:
                candidate = root / clean_name
                if candidate.is_file():
                    found_path = candidate
                    break

            if found_path:
                raw_bytes = found_path.read_bytes()
                sha256 = hashlib.sha256(raw_bytes).hexdigest()
                mime_type, _ = mimetypes.guess_type(clean_name)
                if not mime_type:
                    mime_type = 'image/png' if clean_name.lower().endswith('.png') else 'image/jpeg'

                if not dry_run:
                    stored, _ = StoredImage.objects.get_or_create(
                        sha256=sha256,
                        defaults={
                            'filename': clean_name,
                            'content_type': mime_type,
                            'size_bytes': len(raw_bytes),
                            'data': raw_bytes,
                        },
                    )
                    cat.stored_image = stored
                    cat.image_url = stored.url
                    cat.save(update_fields=['stored_image', 'image_url'])

                migrated_categories += 1
                self.stdout.write(self.style.SUCCESS(f"  [MIGRATED] Category {cat.name} ({clean_name})"))
            else:
                missing_categories += 1
                self.stdout.write(self.style.WARNING(f"  [MISSING] Category {cat.name} (file not found on disk: {clean_name})"))

        self.stdout.write(self.style.NOTICE(
            f"\nMigration complete: {migrated_products} product images migrated, "
            f"{already_migrated_products} already migrated, {missing_products} missing on disk. "
            f"{migrated_categories} category images migrated, {missing_categories} missing."
        ))
