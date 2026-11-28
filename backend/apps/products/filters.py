"""Database-level queryset helpers, filtering, and sorting for public Product APIs."""
from decimal import Decimal, InvalidOperation

from django.db.models import Prefetch, Q, QuerySet
from django.http import QueryDict
from rest_framework.exceptions import ValidationError

from .models import Product, ProductImage, ProductSpecification

ORDERING_MAP: dict[str, tuple[str, ...]] = {
    'price': ('price', 'name'),
    'price_asc': ('price', 'name'),
    '-price': ('-price', 'name'),
    'price_desc': ('-price', 'name'),
    'name': ('name',),
    'name_asc': ('name',),
    '-name': ('-name',),
    'name_desc': ('-name',),
    'newest': ('-created_at', 'name'),
    '-created_at': ('-created_at', 'name'),
    'oldest': ('created_at', 'name'),
    'created_at': ('created_at', 'name'),
}


def parse_bool_param(raw: str | None, *, param_name: str) -> bool | None:
    """Parse strict boolean query flags without silently accepting garbage strings."""
    if raw is None or raw.strip() == '':
        return None
    normalized = raw.strip().lower()
    if normalized in {'true', '1', 'yes'}:
        return True
    if normalized in {'false', '0', 'no'}:
        return False
    raise ValidationError({param_name: f'Invalid boolean value "{raw}". Use true/false or 1/0.'})


def parse_decimal_param(raw: str | None, *, param_name: str) -> Decimal | None:
    """Parse non-negative Decimal query parameters cleanly."""
    if raw is None or raw.strip() == '':
        return None
    try:
        value = Decimal(raw.strip())
    except (InvalidOperation, ValueError) as exc:
        raise ValidationError({param_name: f'Invalid price filter "{raw}".'}) from exc
    if not value.is_finite() or value < 0:
        raise ValidationError({param_name: f'{param_name} must be a non-negative number.'})
    return value


def get_public_product_queryset(*, include_specs: bool = False) -> QuerySet[Product]:
    """Return active catalog products in active categories with prefetched media (and specs for detail)."""
    images_prefetch = Prefetch(
        'images',
        queryset=ProductImage.objects.exclude(image_url__isnull=True).exclude(image_url__exact='').order_by('display_order', 'created_at'),
    )
    prefetches: list[Prefetch] = [images_prefetch]
    if include_specs:
        prefetches.append(
            Prefetch(
                'specifications',
                queryset=ProductSpecification.objects.order_by('display_order', 'id'),
            )
        )
    return (
        Product.objects.filter(is_active=True, category__is_active=True)
        .select_related('category')
        .prefetch_related(*prefetches)
    )


def apply_product_search(queryset: QuerySet[Product], query: str) -> QuerySet[Product]:
    """Filter queryset at the database level across name, SKU, slug, category, or external ID."""
    cleaned = query.strip()
    if not cleaned:
        return queryset.none()
    condition = (
        Q(name__icontains=cleaned)
        | Q(sku__icontains=cleaned)
        | Q(slug__icontains=cleaned)
        | Q(category__name__icontains=cleaned)
    )
    if cleaned.isdigit():
        condition |= Q(external_id=int(cleaned))
    return queryset.filter(condition)


def apply_product_filters(
    queryset: QuerySet[Product],
    params: QueryDict,
    *,
    allow_category_filter: bool = True,
) -> QuerySet[Product]:
    """Apply validated query filters and sorting to a public product queryset."""
    search_raw = params.get('q')
    if search_raw is None:
        search_raw = params.get('search')
    if search_raw is not None and search_raw.strip():
        queryset = apply_product_search(queryset, search_raw)

    if allow_category_filter:
        category_id_raw = params.get('category_id')
        if category_id_raw is not None and category_id_raw.strip() != '':
            try:
                cat_id = int(category_id_raw.strip())
            except ValueError as exc:
                raise ValidationError({'category_id': 'category_id must be a valid integer.'}) from exc
            if cat_id <= 0:
                raise ValidationError({'category_id': 'category_id must be a positive integer.'})
            queryset = queryset.filter(category_id=cat_id)

        category_raw = params.get('category')
        if category_raw is not None and category_raw.strip() != '':
            cat_token = category_raw.strip()
            if cat_token.isdigit():
                queryset = queryset.filter(category_id=int(cat_token))
            else:
                queryset = queryset.filter(category__slug=cat_token)

    min_price = parse_decimal_param(params.get('min_price'), param_name='min_price')
    max_price = parse_decimal_param(params.get('max_price'), param_name='max_price')
    if min_price is not None and max_price is not None and min_price > max_price:
        raise ValidationError({'min_price': 'min_price cannot be greater than max_price.'})
    if min_price is not None:
        queryset = queryset.filter(price__gte=min_price)
    if max_price is not None:
        queryset = queryset.filter(price__lte=max_price)

    available_raw = params.get('is_available')
    if available_raw is None:
        available_raw = params.get('in_stock')
    is_available = parse_bool_param(available_raw, param_name='is_available')
    if is_available is not None:
        queryset = queryset.filter(is_available=is_available)

    is_featured = parse_bool_param(params.get('is_featured'), param_name='is_featured')
    if is_featured is not None:
        queryset = queryset.filter(is_featured=is_featured)

    # Inactive records are never returned via public APIs even if ?is_active=false is passed.
    is_active_param = parse_bool_param(params.get('is_active'), param_name='is_active')
    if is_active_param is False:
        return queryset.none()

    ordering_raw = params.get('ordering')
    if ordering_raw is None:
        ordering_raw = params.get('sort')
    if ordering_raw is not None and ordering_raw.strip() != '':
        key = ordering_raw.strip().lower()
        if key not in ORDERING_MAP:
            valid = ', '.join(sorted(ORDERING_MAP.keys()))
            raise ValidationError({'ordering': f'Invalid sort "{ordering_raw}". Supported values: {valid}.'})
        return queryset.order_by(*ORDERING_MAP[key])

    return queryset.order_by('name')
