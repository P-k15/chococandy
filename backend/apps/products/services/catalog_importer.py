"""Idempotent catalog importer reading canonical frontend TypeScript seed files."""
import ast
from dataclasses import dataclass, field
from decimal import Decimal, InvalidOperation
import json
from pathlib import Path
import re
from typing import Any

from django.conf import settings
from django.core.management.color import no_style
from django.db import IntegrityError, connection, transaction
from django.utils.text import slugify

from apps.categories.models import Category
from apps.products.models import Product, ProductImage, ProductSpecification
from apps.stores.models import ServiceablePincode, Store

PINCODE_RE = re.compile(r'^\d{6}$')


@dataclass
class EntityCounters:
    discovered: int = 0
    created: int = 0
    updated: int = 0
    skipped: int = 0
    rejected: int = 0

    def as_dict(self) -> dict[str, int]:
        return {
            'discovered': self.discovered,
            'created': self.created,
            'updated': self.updated,
            'skipped': self.skipped,
            'rejected': self.rejected,
        }


@dataclass
class CatalogImportReport:
    categories: EntityCounters = field(default_factory=EntityCounters)
    stores: EntityCounters = field(default_factory=EntityCounters)
    pincodes: EntityCounters = field(default_factory=EntityCounters)
    products: EntityCounters = field(default_factory=EntityCounters)
    images: EntityCounters = field(default_factory=EntityCounters)
    specifications: EntityCounters = field(default_factory=EntityCounters)
    errors: list[str] = field(default_factory=list)

    def as_dict(self) -> dict[str, Any]:
        return {
            'categories': self.categories.as_dict(),
            'stores': self.stores.as_dict(),
            'pincodes': self.pincodes.as_dict(),
            'products': self.products.as_dict(),
            'images': self.images.as_dict(),
            'specifications': self.specifications.as_dict(),
            'errors': list(self.errors),
        }


def _extract_ts_array_literal(file_path: Path, symbol_name: str) -> str:
    text = file_path.read_text(encoding='utf-8')
    marker = f'export const {symbol_name}'
    start_idx = text.find(marker)
    if start_idx == -1:
        raise ValueError(f'Symbol "{symbol_name}" not found in {file_path}')
    eq_idx = text.find('=', start_idx)
    arr_start = text.find('[', eq_idx)
    if arr_start == -1:
        raise ValueError(f'Array opening "[" not found for "{symbol_name}" in {file_path}')

    # Walk brackets tracking quotes/escapes cleanly so trailing exports in the file do not interfere.
    depth = 0
    in_string: str | None = None
    escaped = False
    for idx in range(arr_start, len(text)):
        ch = text[idx]
        if escaped:
            escaped = False
            continue
        if in_string is not None:
            if ch == '\\':
                escaped = True
            elif ch == in_string:
                in_string = None
            continue
        if ch in ('"', "'", '`'):
            in_string = ch
        elif ch == '[':
            depth += 1
        elif ch == ']':
            depth -= 1
            if depth == 0:
                return text[arr_start : idx + 1]
    raise ValueError(f'Unterminated array literal for "{symbol_name}" in {file_path}')


def load_ts_export_array(file_path: Path, symbol_name: str) -> list[dict[str, Any]]:
    """Parse a JSON-compatible or JS object-literal exported TypeScript array cleanly."""
    literal = _extract_ts_array_literal(file_path, symbol_name)
    try:
        parsed = json.loads(literal)
        if isinstance(parsed, list):
            return parsed
    except json.JSONDecodeError:
        pass

    # Support unquoted JS keys/single-quoted strings (e.g., src/data/stores.ts) cleanly.
    quoted_keys = re.sub(r'([{\[,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:', r'\1"\2":', literal)
    parsed = ast.literal_eval(quoted_keys)
    if not isinstance(parsed, list):
        raise ValueError(f'Expected list export for {symbol_name} in {file_path}')
    return parsed


def load_source_catalog_from_dir(data_dir: Path | None = None) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    """Load categories, products, and stores from frontend src/data/*.ts files."""
    resolved_dir = data_dir or (settings.BASE_DIR.parent / 'src' / 'data')
    categories = load_ts_export_array(resolved_dir / 'categories.ts', 'CATEGORIES')
    products = load_ts_export_array(resolved_dir / 'products.ts', 'PRODUCTS')
    stores = load_ts_export_array(resolved_dir / 'stores.ts', 'STORES')
    return categories, products, stores


def _parse_decimal(value: Any, *, field_name: str, allow_null: bool = True) -> Decimal | None:
    if value is None or (isinstance(value, str) and value.strip() == ''):
        if allow_null:
            return None
        raise ValueError(f'{field_name} is required.')
    try:
        return Decimal(str(value)).quantize(Decimal('0.01'))
    except (InvalidOperation, ValueError, TypeError) as exc:
        raise ValueError(f'Invalid decimal for {field_name}: {value!r}') from exc


def _parse_int(value: Any, *, field_name: str, allow_null: bool = True) -> int | None:
    if value is None or (isinstance(value, str) and value.strip() == ''):
        if allow_null:
            return None
        raise ValueError(f'{field_name} is required.')
    if isinstance(value, bool):
        raise ValueError(f'Invalid integer for {field_name}: {value!r}')
    try:
        return int(value)
    except (ValueError, TypeError) as exc:
        raise ValueError(f'Invalid integer for {field_name}: {value!r}') from exc


def _sync_fields(obj: Any, updates: dict[str, Any]) -> bool:
    changed = False
    for attr, target_val in updates.items():
        if getattr(obj, attr) != target_val:
            setattr(obj, attr, target_val)
            changed = True
    return changed


def _import_categories(raw_categories: list[dict[str, Any]], report: CatalogImportReport) -> None:
    report.categories.discovered = len(raw_categories)
    seen_ids: set[int] = set()
    seen_slugs: set[str] = set()

    for order_idx, raw in enumerate(raw_categories):
        try:
            cat_id = _parse_int(raw.get('id'), field_name='id', allow_null=False)
            assert cat_id is not None
            if cat_id <= 0:
                raise ValueError(f'Category id must be positive, got {cat_id}.')
            name = str(raw.get('name') or '').strip()
            if not name:
                raise ValueError(f'Category {cat_id} has empty name.')
            slug = str(raw.get('slug') or slugify(name)).strip()
            if not slug:
                raise ValueError(f'Category {cat_id} produced empty slug.')

            if cat_id in seen_ids or slug in seen_slugs:
                raise ValueError(f'Duplicate category in batch: id={cat_id}, slug="{slug}".')
            seen_ids.add(cat_id)
            seen_slugs.add(slug)

            image_url = raw.get('imagePath') or raw.get('originalImageUrl') or raw.get('image_url')
            image_url = str(image_url).strip() if image_url else None

            with transaction.atomic():
                slug_conflict = Category.objects.filter(slug=slug).exclude(id=cat_id).first()
                if slug_conflict is not None:
                    raise ValueError(f'Slug "{slug}" is already used by Category id={slug_conflict.id}.')

                existing = Category.objects.filter(id=cat_id).first()
                if existing is None:
                    Category.objects.create(
                        id=cat_id,
                        name=name,
                        slug=slug,
                        image_url=image_url,
                        display_order=order_idx,
                        is_active=True,
                    )
                    report.categories.created += 1
                else:
                    changed = _sync_fields(
                        existing,
                        {
                            'name': name,
                            'slug': slug,
                            'image_url': image_url,
                            'display_order': order_idx,
                        },
                    )
                    if changed:
                        existing.save()
                        report.categories.updated += 1
                    else:
                        report.categories.skipped += 1
        except (ValueError, IntegrityError) as exc:
            report.categories.rejected += 1
            report.errors.append(f'Category reject ({raw.get("id")!r}): {exc}')


def _import_stores(raw_stores: list[dict[str, Any]], report: CatalogImportReport) -> None:
    report.stores.discovered = len(raw_stores)
    seen_ids: set[int] = set()
    seen_slugs: set[str] = set()

    for raw in raw_stores:
        try:
            store_id = _parse_int(raw.get('id'), field_name='id', allow_null=False)
            assert store_id is not None
            if store_id <= 0:
                raise ValueError(f'Store id must be positive, got {store_id}.')
            name = str(raw.get('name') or '').strip()
            if not name:
                raise ValueError(f'Store {store_id} has empty name.')
            slug = str(raw.get('slug') or slugify(name)).strip()
            if not slug:
                raise ValueError(f'Store {store_id} produced empty slug.')

            if store_id in seen_ids or slug in seen_slugs:
                raise ValueError(f'Duplicate store in batch: id={store_id}, slug="{slug}".')
            seen_ids.add(store_id)
            seen_slugs.add(slug)

            with transaction.atomic():
                slug_conflict = Store.objects.filter(slug=slug).exclude(id=store_id).first()
                if slug_conflict is not None:
                    raise ValueError(f'Store slug "{slug}" is already used by Store id={slug_conflict.id}.')

                existing = Store.objects.filter(id=store_id).first()
                if existing is None:
                    store = Store.objects.create(
                        id=store_id,
                        name=name,
                        slug=slug,
                        is_active=True,
                    )
                    report.stores.created += 1
                else:
                    changed = _sync_fields(existing, {'name': name, 'slug': slug})
                    if changed:
                        existing.save()
                        report.stores.updated += 1
                    else:
                        report.stores.skipped += 1
                    store = existing

            raw_pincodes = raw.get('pincodes') or []
            if not isinstance(raw_pincodes, list):
                raise ValueError(f'Store {store_id} pincodes must be a list.')

            seen_pins: set[str] = set()
            for pin_raw in raw_pincodes:
                report.pincodes.discovered += 1
                pin = str(pin_raw or '').strip()
                if not PINCODE_RE.match(pin):
                    report.pincodes.rejected += 1
                    report.errors.append(f'Pincode reject (store={store_id}, pin={pin_raw!r}): invalid 6-digit format.')
                    continue
                if pin in seen_pins:
                    report.pincodes.skipped += 1
                    continue
                seen_pins.add(pin)

                with transaction.atomic():
                    _, created = ServiceablePincode.objects.get_or_create(
                        store=store,
                        pincode=pin,
                        defaults={'is_active': True},
                    )
                    if created:
                        report.pincodes.created += 1
                    else:
                        report.pincodes.skipped += 1
        except (ValueError, IntegrityError) as exc:
            report.stores.rejected += 1
            report.errors.append(f'Store reject ({raw.get("id")!r}): {exc}')


def _sync_product_images(product: Product, raw_images: Any, report: CatalogImportReport) -> None:
    if not isinstance(raw_images, list):
        return

    desired: list[tuple[int, str, str | None, bool]] = []
    for idx, img in enumerate(raw_images):
        report.images.discovered += 1
        if not isinstance(img, dict):
            report.images.rejected += 1
            report.errors.append(f'ProductImage reject ({product.slug}): entry #{idx} is not an object.')
            continue
        url = img.get('localPath') or img.get('originalUrl') or img.get('image_url')
        url_clean = str(url).strip() if url else ''
        if not url_clean:
            report.images.rejected += 1
            report.errors.append(f'ProductImage reject ({product.slug}): entry #{idx} missing image URL.')
            continue
        alt_raw = img.get('alt') or img.get('alt_text')
        alt_clean = str(alt_raw).strip()[:255] if alt_raw else product.name[:255]
        desired.append((idx, url_clean, alt_clean, idx == 0))

    if not desired:
        return

    # Clear mismatched primary flag first to satisfy PostgreSQL partial unique constraint cleanly.
    primary_order = desired[0][0]
    ProductImage.objects.filter(product=product, is_primary=True).exclude(display_order=primary_order).update(
        is_primary=False
    )

    for order_idx, image_url, alt_text, is_primary in desired:
        existing = ProductImage.objects.filter(product=product, display_order=order_idx).first()
        if existing is None:
            ProductImage.objects.create(
                product=product,
                image_url=image_url,
                alt_text=alt_text,
                display_order=order_idx,
                is_primary=is_primary,
            )
            report.images.created += 1
        else:
            if _sync_fields(
                existing,
                {
                    'image_url': image_url,
                    'alt_text': alt_text,
                    'is_primary': is_primary,
                },
            ):
                existing.save()
                report.images.updated += 1
            else:
                report.images.skipped += 1


def _sync_product_specifications(product: Product, raw_bullets: Any, report: CatalogImportReport) -> None:
    if not raw_bullets or not isinstance(raw_bullets, list):
        return

    for idx, bullet in enumerate(raw_bullets):
        report.specifications.discovered += 1
        text = str(bullet or '').strip()
        if not text:
            report.specifications.rejected += 1
            report.errors.append(f'ProductSpecification reject ({product.slug}): empty specification bullet #{idx}.')
            continue

        if ':' in text:
            raw_name, raw_value = text.split(':', 1)
            spec_name = raw_name.strip()[:120]
            spec_value = raw_value.strip()
        else:
            spec_name = f'Highlight {idx + 1}'
            spec_value = text

        if not spec_name or not spec_value:
            report.specifications.rejected += 1
            report.errors.append(f'ProductSpecification reject ({product.slug}): malformed bullet #{idx}.')
            continue

        existing = ProductSpecification.objects.filter(product=product, name=spec_name).first()
        if existing is None:
            ProductSpecification.objects.create(
                product=product,
                name=spec_name,
                value=spec_value,
                display_order=idx,
            )
            report.specifications.created += 1
        else:
            if _sync_fields(existing, {'value': spec_value, 'display_order': idx}):
                existing.save()
                report.specifications.updated += 1
            else:
                report.specifications.skipped += 1


def _import_products(raw_products: list[dict[str, Any]], report: CatalogImportReport) -> None:
    report.products.discovered = len(raw_products)
    seen_slugs: set[str] = set()
    seen_ext_ids: set[int] = set()
    categories_by_id = {c.id: c for c in Category.objects.all()}

    for raw in raw_products:
        slug_label = str(raw.get('slug') or raw.get('name') or '<unknown>')
        try:
            name = str(raw.get('name') or '').strip()
            if not name:
                raise ValueError('Product name is required.')

            slug = str(raw.get('slug') or slugify(name)).strip()
            if not slug:
                raise ValueError('Product slug cannot be empty.')
            if slug in seen_slugs:
                raise ValueError(f'Duplicate slug "{slug}" in import payload.')
            seen_slugs.add(slug)

            external_id = _parse_int(raw.get('id'), field_name='id', allow_null=True)
            if external_id is not None:
                if external_id <= 0:
                    raise ValueError(f'external_id must be positive, got {external_id}.')
                if external_id in seen_ext_ids:
                    raise ValueError(f'Duplicate external_id {external_id} in import payload.')
                seen_ext_ids.add(external_id)

            cat_id = _parse_int(raw.get('categoryId'), field_name='categoryId', allow_null=False)
            category = categories_by_id.get(cat_id) if cat_id is not None else None
            if category is None:
                raise ValueError(f'Unknown categoryId {cat_id}.')

            price = _parse_decimal(raw.get('price'), field_name='price', allow_null=False)
            assert price is not None
            if price < 0:
                raise ValueError(f'Price cannot be negative: {price}.')

            original_price = _parse_decimal(raw.get('originalPrice'), field_name='originalPrice', allow_null=True)
            if original_price is not None and original_price < 0:
                raise ValueError(f'originalPrice cannot be negative: {original_price}.')

            stock_quantity = _parse_int(raw.get('stock'), field_name='stock', allow_null=True)
            if stock_quantity is not None and stock_quantity < 0:
                raise ValueError(f'stock cannot be negative: {stock_quantity}.')

            rating_average = _parse_decimal(raw.get('ratingAverage'), field_name='ratingAverage', allow_null=True)
            if rating_average is not None and (rating_average < Decimal('0.00') or rating_average > Decimal('5.00')):
                raise ValueError(f'ratingAverage must be between 0 and 5, got {rating_average}.')

            rating_count = _parse_int(raw.get('reviewCount', 0), field_name='reviewCount', allow_null=True) or 0
            if rating_count < 0:
                raise ValueError(f'reviewCount cannot be negative: {rating_count}.')

            sku_raw = raw.get('sku')
            sku = str(sku_raw).strip() if sku_raw is not None else None
            if sku == '':
                sku = None

            short_description_raw = raw.get('shortDescription')
            short_description = (
                str(short_description_raw).strip()
                if short_description_raw is not None and str(short_description_raw).strip()
                else None
            )

            description_raw = raw.get('description')
            description = (
                str(description_raw).strip()
                if description_raw is not None and str(description_raw).strip()
                else None
            )

            delivery_raw = raw.get('deliveryEstimate')
            delivery_estimate = (
                str(delivery_raw).strip() if delivery_raw is not None and str(delivery_raw).strip() else None
            )

            is_featured = bool(raw.get('isFeatured', False))
            is_available = bool(raw.get('inStock', True))

            with transaction.atomic():
                existing = Product.objects.filter(slug=slug).first()
                if existing is None and external_id is not None:
                    existing = Product.objects.filter(external_id=external_id).first()
                    if existing is not None and existing.slug != slug:
                        raise ValueError(
                            f'external_id {external_id} belongs to existing slug "{existing.slug}", cannot pair with "{slug}".'
                        )

                if external_id is not None:
                    ext_conflict = Product.objects.filter(external_id=external_id).exclude(slug=slug).first()
                    if ext_conflict is not None:
                        raise ValueError(
                            f'external_id {external_id} is already claimed by product "{ext_conflict.slug}".'
                        )

                if sku is not None:
                    sku_conflict_qs = Product.objects.filter(sku=sku)
                    if existing is not None:
                        sku_conflict_qs = sku_conflict_qs.exclude(id=existing.id)
                    if sku_conflict_qs.exists():
                        raise ValueError(f'SKU "{sku}" is already claimed by another product.')

                target_fields = {
                    'external_id': external_id,
                    'name': name,
                    'slug': slug,
                    'sku': sku,
                    'category': category,
                    'short_description': short_description,
                    'description': description,
                    'price': price,
                    'original_price': original_price,
                    'stock_quantity': stock_quantity,
                    'rating_average': rating_average,
                    'rating_count': rating_count,
                    'delivery_estimate': delivery_estimate,
                    'is_featured': is_featured,
                    'is_available': is_available,
                }

                if existing is None:
                    product = Product.objects.create(**target_fields, is_active=True)
                    report.products.created += 1
                else:
                    if _sync_fields(existing, target_fields):
                        existing.save()
                        report.products.updated += 1
                    else:
                        report.products.skipped += 1
                    product = existing

                _sync_product_images(product, raw.get('images'), report)
                _sync_product_specifications(product, raw.get('descriptionBullets'), report)
        except (ValueError, IntegrityError) as exc:
            report.products.rejected += 1
            report.errors.append(f'Product reject ({slug_label}): {exc}')


def _reset_integer_sequences() -> None:
    """Ensure PostgreSQL serial sequences for Category and Store sit above manually inserted IDs."""
    statements = connection.ops.sequence_reset_sql(no_style(), [Category, Store])
    if statements:
        with connection.cursor() as cursor:
            for sql in statements:
                cursor.execute(sql)


def import_catalog_data(
    *,
    categories: list[dict[str, Any]],
    products: list[dict[str, Any]],
    stores: list[dict[str, Any]],
) -> CatalogImportReport:
    """Import validated source categories, stores, pincodes, products, images, and specs idempotently."""
    report = CatalogImportReport()
    _import_categories(categories, report)
    _import_stores(stores, report)
    _import_products(products, report)
    _reset_integer_sequences()
    return report
