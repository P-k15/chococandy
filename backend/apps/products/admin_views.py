"""Administrative APIs for CHOCOCANDY product CRUD, bulk CSV/Excel import, and bulk image mapping."""
import csv
import io
import os
import re
import uuid
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.files.base import ContentFile
from django.core.files.storage import FileSystemStorage, default_storage
from django.core.paginator import EmptyPage, Paginator
from django.db import IntegrityError, models, transaction
from django.http import HttpResponse
from django.utils.text import slugify
from PIL import Image, UnidentifiedImageError
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsStaffOrAdmin
from apps.cart.models import CartItem, Coupon, DiscountType
from apps.categories.models import Category
from apps.orders.models import Order
from apps.products.models import Product, ProductImage, ProductSpecification, StoredImage
from apps.products.serializers import (
    extract_base_image_stem,
    is_valid_web_image_url,
    storage_file_exists,
)
from apps.stores.models import ServiceablePincode, Store
from config.media import resolve_media_url

User = get_user_model()


def _format_decimal(val: Decimal | None) -> str:
    if val is None:
        return '0.00'
    return f'{val:.2f}'


def _generate_unique_slug(name: str, existing_id: uuid.UUID | None = None) -> str:
    """Generate a clean unique slug based on product name."""
    base_slug = slugify(name)[:200] or 'product'
    slug = base_slug
    counter = 1
    query = Product.objects.filter(slug=slug)
    if existing_id:
        query = query.exclude(id=existing_id)
    while query.exists():
        suffix = f'-{counter}'
        slug = f'{base_slug[: 255 - len(suffix)]}{suffix}'
        counter += 1
        query = Product.objects.filter(slug=slug)
        if existing_id:
            query = query.exclude(id=existing_id)
    return slug


class AdminProductListCreateView(APIView):
    """GET and POST /api/admin/products/ — list or create products with filtering & pagination."""

    permission_classes = [IsStaffOrAdmin]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request: Request) -> Response:
        qs = Product.objects.select_related('category').prefetch_related('images').all()

        # Search filter
        search_query = request.query_params.get('search') or request.query_params.get('q')
        if search_query:
            q = search_query.strip()
            qs = qs.filter(
                models.Q(name__icontains=q)
                | models.Q(sku__icontains=q)
                | models.Q(description__icontains=q)
                | models.Q(category__name__icontains=q)
            )

        # Category filter
        category_param = request.query_params.get('category')
        if category_param:
            if category_param.isdigit():
                qs = qs.filter(category_id=int(category_param))
            else:
                qs = qs.filter(category__slug=category_param)

        # Stock status filter
        stock_status = request.query_params.get('stock_status')
        if stock_status == 'low':
            qs = qs.filter(stock_quantity__isnull=False, stock_quantity__gt=0, stock_quantity__lte=5)
        elif stock_status == 'out':
            qs = qs.filter(models.Q(stock_quantity=0) | models.Q(is_available=False))
        elif stock_status == 'in':
            qs = qs.filter(models.Q(stock_quantity__gt=0) | models.Q(stock_quantity__isnull=True), is_available=True)

        # Active filter
        is_active = request.query_params.get('is_active')
        if is_active is not None and is_active != '':
            if is_active.lower() in ('all', '*'):
                pass  # Caller explicitly requested all products (both active and inactive)
            else:
                qs = qs.filter(is_active=is_active.lower() in ('true', '1'))
        else:
            # Default to active products only so deleted/archived products are excluded from normal vendor listing
            qs = qs.filter(is_active=True)

        # Sort order
        ordering = request.query_params.get('ordering', '-created_at')
        valid_orderings = ['name', '-name', 'price', '-price', 'stock_quantity', '-stock_quantity', 'created_at', '-created_at']
        if ordering in valid_orderings:
            qs = qs.order_by(ordering)
        else:
            qs = qs.order_by('-created_at')

        # Pagination
        try:
            page_num = max(1, int(request.query_params.get('page', 1)))
        except ValueError:
            page_num = 1

        try:
            page_size = min(100, max(1, int(request.query_params.get('page_size', 20))))
        except ValueError:
            page_size = 20

        paginator = Paginator(qs, page_size)
        try:
            page_obj = paginator.page(page_num)
        except EmptyPage:
            page_obj = paginator.page(paginator.num_pages if paginator.num_pages > 0 else 1)

        results = []
        for p in page_obj.object_list:
            valid_imgs = [
                img for img in p.images.all()
                if is_valid_web_image_url(img.image_url)
            ]
            primary_img = next((img for img in valid_imgs if img.is_primary), None) or (valid_imgs[0] if valid_imgs else None)

            results.append({
                'id': str(p.id),
                'external_id': p.external_id,
                'name': p.name,
                'slug': p.slug,
                'sku': p.sku,
                'category': {
                    'id': p.category.id,
                    'name': p.category.name,
                    'slug': p.category.slug,
                },
                'price': _format_decimal(p.price),
                'original_price': _format_decimal(p.original_price) if p.original_price is not None else None,
                'stock_quantity': p.stock_quantity,
                'is_available': p.is_available,
                'is_featured': p.is_featured,
                'is_active': p.is_active,
                'delivery_estimate': p.delivery_estimate,
                'image_url': primary_img.image_url if primary_img else None,
                'image_count': p.images.count(),
                'created_at': p.created_at.isoformat() if hasattr(p, 'created_at') and p.created_at else None,
            })

        # Calculate low stock count across whole DB for dashboard badge
        low_stock_total = Product.objects.filter(
            is_active=True, stock_quantity__isnull=False, stock_quantity__lte=5
        ).count()

        return Response({
            'count': paginator.count,
            'total_pages': paginator.num_pages,
            'page': page_obj.number,
            'page_size': page_size,
            'low_stock_count': low_stock_total,
            'results': results,
        }, status=status.HTTP_200_OK)

    def post(self, request: Request) -> Response:
        data = request.data
        name = str(data.get('name', '')).strip()
        if not name:
            return Response({'error': {'message': 'Product name is required.'}}, status=status.HTTP_400_BAD_REQUEST)

        # Price validation
        try:
            price = Decimal(str(data.get('price', '')).strip())
            if price < 0:
                raise ValueError()
        except (InvalidOperation, ValueError):
            return Response({'error': {'message': 'A valid positive price is required.'}}, status=status.HTTP_400_BAD_REQUEST)

        # Original price
        orig_price = None
        orig_price_raw = data.get('original_price')
        if orig_price_raw is not None and str(orig_price_raw).strip() != '':
            try:
                orig_price = Decimal(str(orig_price_raw).strip())
                if orig_price < 0:
                    orig_price = None
            except (InvalidOperation, ValueError):
                pass

        # Stock quantity
        stock_qty = None
        stock_raw = data.get('stock_quantity')
        if stock_raw is not None and str(stock_raw).strip() != '':
            try:
                stock_qty = max(0, int(str(stock_raw).strip()))
            except ValueError:
                stock_qty = 10
        else:
            stock_qty = 10

        # Category resolution
        category_id = data.get('category_id') or data.get('category')
        category = None
        if category_id:
            try:
                if str(category_id).isdigit():
                    category = Category.objects.filter(id=int(category_id)).first()
                else:
                    category = Category.objects.filter(name__iexact=str(category_id).strip()).first()
            except Exception:
                pass

        if not category:
            category = Category.objects.filter(is_active=True).first()
            if not category:
                category = Category.objects.create(name='Confectionery', slug='confectionery', is_active=True)

        # SKU uniqueness
        sku = str(data.get('sku', '')).strip() or None
        if sku and Product.objects.filter(sku__iexact=sku).exists():
            return Response({'error': {'message': f'Product with SKU "{sku}" already exists.'}}, status=status.HTTP_400_BAD_REQUEST)

        slug = _generate_unique_slug(name)

        product = Product.objects.create(
            name=name,
            slug=slug,
            sku=sku,
            category=category,
            price=price,
            original_price=orig_price,
            stock_quantity=stock_qty,
            description=data.get('description', ''),
            short_description=data.get('short_description', ''),
            is_featured=bool(data.get('is_featured', False)),
            is_available=bool(data.get('is_available', True)),
            is_active=True,
            delivery_estimate=data.get('delivery_estimate') or '30-45 minutes',
        )

        # Primary image if provided
        image_url = data.get('image_url')
        if image_url and is_valid_web_image_url(image_url):
            ProductImage.objects.create(
                product=product,
                image_url=str(image_url).strip(),
                alt_text=product.name,
                is_primary=True,
                display_order=0,
            )

        return Response({
            'message': 'Product created successfully.',
            'product': {
                'id': str(product.id),
                'name': product.name,
                'slug': product.slug,
                'sku': product.sku,
                'category_id': product.category_id,
                'price': _format_decimal(product.price),
                'stock_quantity': product.stock_quantity,
            },
        }, status=status.HTTP_201_CREATED)


class AdminProductDetailView(APIView):
    """GET, PATCH, DELETE /api/admin/products/<uuid:pk>/ — manage single product."""

    permission_classes = [IsStaffOrAdmin]

    def get_object(self, pk: uuid.UUID) -> Product | None:
        try:
            return Product.objects.select_related('category').prefetch_related('images', 'specifications').get(id=pk)
        except Product.DoesNotExist:
            return None

    def get(self, request: Request, pk: uuid.UUID) -> Response:
        product = self.get_object(pk)
        if not product:
            return Response({'error': {'message': 'Product not found.'}}, status=status.HTTP_404_NOT_FOUND)

        raw_images = product.images.all()
        valid_images = [
            img for img in raw_images
            if is_valid_web_image_url(img.image_url)
        ]
        ordered_images = []
        seen_urls = set()
        seen_stems = set()

        primary_img = next((img for img in valid_images if img.is_primary), None)
        if primary_img:
            seen_urls.add(primary_img.image_url.strip())
            seen_stems.add(extract_base_image_stem(primary_img.image_url))
            ordered_images.append(primary_img)

        for img in valid_images:
            norm = img.image_url.strip()
            stem = extract_base_image_stem(img.image_url)
            if norm not in seen_urls and stem not in seen_stems:
                seen_urls.add(norm)
                seen_stems.add(stem)
                ordered_images.append(img)

        images = [
            {
                'id': str(img.id),
                'image_url': img.image_url,
                'resolved_image_url': resolve_media_url(request, img.image_url),
                'alt_text': img.alt_text,
                'is_primary': img.is_primary,
                'display_order': img.display_order,
            }
            for img in ordered_images
        ]

        specs = [
            {
                'id': str(spec.id),
                'name': spec.name,
                'value': spec.value,
                'display_order': spec.display_order,
            }
            for spec in product.specifications.all()
        ]

        return Response({
            'id': str(product.id),
            'external_id': product.external_id,
            'name': product.name,
            'slug': product.slug,
            'sku': product.sku,
            'category': {
                'id': product.category.id,
                'name': product.category.name,
                'slug': product.category.slug,
            },
            'price': _format_decimal(product.price),
            'original_price': _format_decimal(product.original_price) if product.original_price is not None else None,
            'stock_quantity': product.stock_quantity,
            'description': product.description,
            'short_description': product.short_description,
            'is_available': product.is_available,
            'is_featured': product.is_featured,
            'is_active': product.is_active,
            'delivery_estimate': product.delivery_estimate,
            'images': images,
            'specifications': specs,
        }, status=status.HTTP_200_OK)

    def patch(self, request: Request, pk: uuid.UUID) -> Response:
        product = self.get_object(pk)
        if not product:
            return Response({'error': {'message': 'Product not found.'}}, status=status.HTTP_404_NOT_FOUND)

        data = request.data
        if 'name' in data:
            name = str(data['name']).strip()
            if name:
                product.name = name

        if 'price' in data:
            try:
                price = Decimal(str(data['price']).strip())
                if price >= 0:
                    product.price = price
            except (InvalidOperation, ValueError):
                return Response({'error': {'message': 'Invalid price value.'}}, status=status.HTTP_400_BAD_REQUEST)

        if 'original_price' in data:
            raw = data['original_price']
            if raw is None or str(raw).strip() == '':
                product.original_price = None
            else:
                try:
                    product.original_price = Decimal(str(raw).strip())
                except (InvalidOperation, ValueError):
                    pass

        if 'stock_quantity' in data:
            raw_stock = data['stock_quantity']
            if raw_stock is None or str(raw_stock).strip() == '':
                product.stock_quantity = None
            else:
                try:
                    product.stock_quantity = max(0, int(str(raw_stock).strip()))
                except ValueError:
                    pass

        if 'sku' in data:
            new_sku = str(data['sku']).strip() or None
            if new_sku and Product.objects.filter(sku__iexact=new_sku).exclude(id=product.id).exists():
                return Response({'error': {'message': f'SKU "{new_sku}" is already assigned to another product.'}}, status=status.HTTP_400_BAD_REQUEST)
            product.sku = new_sku

        if 'category_id' in data or 'category' in data:
            cat_id = data.get('category_id') or data.get('category')
            if cat_id and str(cat_id).isdigit():
                cat = Category.objects.filter(id=int(cat_id)).first()
                if cat:
                    product.category = cat

        if 'description' in data:
            product.description = data['description']

        if 'short_description' in data:
            product.short_description = data['short_description']

        if 'is_available' in data:
            product.is_available = bool(data['is_available'])

        if 'is_featured' in data:
            product.is_featured = bool(data['is_featured'])

        if 'is_active' in data:
            product.is_active = bool(data['is_active'])

        if 'delivery_estimate' in data:
            product.delivery_estimate = str(data['delivery_estimate']).strip()

        product.save()

        # Update primary image if provided
        if 'image_url' in data and data['image_url'] and is_valid_web_image_url(data['image_url']):
            img_url = str(data['image_url']).strip()
            stored_img = None
            if '/images/' in img_url:
                try:
                    parts = img_url.split('/images/')[-1].split('/')
                    stored_img = StoredImage.objects.filter(pk=uuid.UUID(parts[0])).first()
                except (ValueError, IndexError):
                    pass
            if not stored_img:
                clean_fn = img_url.rsplit('/', 1)[-1]
                stored_img = StoredImage.objects.filter(filename__iexact=clean_fn).first()

            primary = product.images.filter(is_primary=True).first()
            if primary:
                primary.image_url = img_url
                primary.stored_image = stored_img
                primary.save(update_fields=['image_url', 'stored_image'])
            else:
                ProductImage.objects.create(
                    product=product,
                    image_url=img_url,
                    stored_image=stored_img,
                    alt_text=product.name,
                    is_primary=True,
                    display_order=0,
                )

        return Response({
            'message': 'Product updated successfully.',
            'product': {
                'id': str(product.id),
                'name': product.name,
                'sku': product.sku,
                'price': _format_decimal(product.price),
                'stock_quantity': product.stock_quantity,
                'is_available': product.is_available,
                'is_active': product.is_active,
            },
        }, status=status.HTTP_200_OK)

    def delete(self, request: Request, pk: uuid.UUID) -> Response:
        product = self.get_object(pk)
        if not product:
            return Response({'error': {'message': 'Product not found.'}}, status=status.HTTP_404_NOT_FOUND)

        # Soft delete by marking inactive and unavailable to preserve historical order items
        product.is_active = False
        product.is_available = False
        product.save(update_fields=['is_active', 'is_available'])

        # Clean up any active cart items referencing this deleted product
        CartItem.objects.filter(product=product).delete()

        return Response({
            'success': True,
            'message': f'Product "{product.name}" deleted successfully.',
            'product_id': str(product.id),
        }, status=status.HTTP_200_OK)


class AdminBulkProductUploadView(APIView):
    """CSV and Excel (.xlsx) bulk product template, validation preview, and atomic import."""

    permission_classes = [IsStaffOrAdmin]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.request.method == 'GET':
            return []
        return [permission() for permission in self.permission_classes]

    def perform_content_negotiation(self, request, force=False):
        """Bypass strict format content negotiation for file downloads (.csv, .xlsx)."""
        try:
            return super().perform_content_negotiation(request, force=force)
        except Exception:
            renderers = self.get_renderers()
            return (renderers[0] if renderers else None, 'application/json')


    TEMPLATE_HEADERS = [
        'Product Name',
        'SKU',
        'Category',
        'Price',
        'Original Price',
        'Stock Quantity',
        'Description',
        'Short Description',
        'Is Featured',
        'Image URL',
    ]

    SAMPLE_ROWS = [
        [
            'Belgian Dark Chocolate Truffles Box',
            'CHOC-001',
            'Chocolates',
            '499.00',
            '650.00',
            '50',
            'Decadent handcrafted dark chocolate truffles with creamy ganache filling.',
            'Box of 12 artisan dark chocolate truffles.',
            'Yes',
            '/assets/images/products/6a808f2ad810e.jpg',
        ],
        [
            'Rose Gold Metallic Balloon Bouquet',
            'DECOR-002',
            'Decorations',
            '299.00',
            '399.00',
            '35',
            'Set of 10 shimmering rose gold latex and confetti balloons for celebrations.',
            'Rose gold balloon bouquet pack of 10.',
            'No',
            '/assets/images/products/6a81c17492fd9.jpeg',
        ],
        [
            'Pastel Lavender Scented Pillar Candle',
            'GIFT-003',
            'Gifts',
            '349.00',
            '450.00',
            '20',
            'Hand-poured soy wax aromatherapy candle with natural French lavender fragrance.',
            'Calming lavender scented candle 200g.',
            'Yes',
            '/assets/images/products/6ae9ebaed5cf2.jpeg',
        ],
    ]

    def get(self, request: Request) -> HttpResponse:
        """Download blank or sample CSV / Excel template."""
        fmt = request.query_params.get('format', 'csv').lower()

        if fmt == 'xlsx':
            try:
                import openpyxl
                from openpyxl.styles import Alignment, Font, PatternFill

                wb = openpyxl.Workbook()
                ws = wb.active
                ws.title = 'CHOCOCANDY Products'

                # Header styling
                header_fill = PatternFill(start_color='7A66C7', end_color='7A66C7', fill_type='solid')
                header_font = Font(name='Arial', size=11, bold=True, color='FFFFFF')

                ws.append(self.TEMPLATE_HEADERS)
                for col_idx in range(1, len(self.TEMPLATE_HEADERS) + 1):
                    cell = ws.cell(row=1, column=col_idx)
                    cell.fill = header_fill
                    cell.font = header_font
                    cell.alignment = Alignment(horizontal='center', vertical='center')

                # Sample data
                for row in self.SAMPLE_ROWS:
                    ws.append(row)

                # Auto width
                for col in ws.columns:
                    max_len = max(len(str(cell.value or '')) for cell in col)
                    col_letter = openpyxl.utils.get_column_letter(col[0].column)
                    ws.column_dimensions[col_letter].width = max(max_len + 4, 14)

                buf = io.BytesIO()
                wb.save(buf)
                buf.seek(0)

                resp = HttpResponse(
                    buf.getvalue(),
                    content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                )
                resp['Content-Disposition'] = 'attachment; filename="chococandy_product_template.xlsx"'
                return resp
            except Exception as e:
                fmt = 'csv'  # Fallback to CSV

        # Default CSV response
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(self.TEMPLATE_HEADERS)
        for row in self.SAMPLE_ROWS:
            writer.writerow(row)

        resp = HttpResponse(buf.getvalue(), content_type='text/csv; charset=utf-8')
        resp['Content-Disposition'] = 'attachment; filename="chococandy_product_template.csv"'
        return resp

    def _parse_uploaded_file(self, uploaded_file: Any) -> list[dict[str, Any]]:
        """Parse uploaded .csv or .xlsx into a list of normalized row dictionaries."""
        filename = getattr(uploaded_file, 'name', '').lower()
        rows: list[dict[str, Any]] = []

        if filename.endswith('.xlsx'):
            import openpyxl

            wb = openpyxl.load_workbook(uploaded_file, data_only=True)
            ws = wb.active
            iter_rows = ws.iter_rows(values_only=True)
            header_row = next(iter_rows, None)
            if not header_row:
                return []
            headers = [str(h).strip() if h is not None else '' for h in header_row]

            for row_vals in iter_rows:
                if not any(row_vals):
                    continue
                row_dict: dict[str, Any] = {}
                for idx, h in enumerate(headers):
                    val = row_vals[idx] if idx < len(row_vals) else None
                    row_dict[h] = str(val).strip() if val is not None else ''
                rows.append(row_dict)
        else:
            # Assume CSV
            content = uploaded_file.read()
            if isinstance(content, bytes):
                try:
                    text = content.decode('utf-8-sig')
                except UnicodeDecodeError:
                    text = content.decode('latin-1')
            else:
                text = str(content)

            reader = csv.DictReader(io.StringIO(text))
            for r in reader:
                cleaned = {str(k).strip(): str(v).strip() if v is not None else '' for k, v in r.items() if k}
                if any(cleaned.values()):
                    rows.append(cleaned)

        return rows

    def post(self, request: Request) -> Response:
        """Handle preview or import depending on query parameter, route, or action field."""
        if (
            request.path.rstrip('/').endswith('bulk-import')
            or request.query_params.get('action') == 'import'
            or request.data.get('action') == 'import'
        ):
            action = 'import'
        else:
            action = 'preview'

        uploaded_file = request.FILES.get('file')
        raw_rows = []

        if uploaded_file:
            # File validation
            if uploaded_file.size > 10 * 1024 * 1024:
                return Response({'error': {'message': 'File size exceeds maximum 10MB limit.'}}, status=status.HTTP_400_BAD_REQUEST)
            raw_rows = self._parse_uploaded_file(uploaded_file)
        elif 'rows' in request.data and isinstance(request.data['rows'], list):
            raw_rows = request.data['rows']
        else:
            return Response({'error': {'message': 'Please provide a .csv or .xlsx file to process.'}}, status=status.HTTP_400_BAD_REQUEST)

        if not raw_rows:
            return Response({'error': {'message': 'The uploaded file contains no data rows.'}}, status=status.HTTP_400_BAD_REQUEST)

        # Validate rows
        valid_rows: list[dict[str, Any]] = []
        invalid_rows: list[dict[str, Any]] = []
        warnings: list[str] = []
        seen_skus: set[str] = set()
        duplicate_skus_in_file: set[str] = set()

        categories_cache = {c.name.lower(): c for c in Category.objects.all()}

        for idx, row in enumerate(raw_rows, start=2):  # Row 2 corresponds to first data row
            # Normalize column names with case-insensitive mapping
            col_map = {k.lower().replace('_', ' ').replace('-', ' '): v for k, v in row.items()}
            name = col_map.get('product name') or col_map.get('name') or ''
            sku = col_map.get('sku') or None
            category_name = col_map.get('category') or ''
            price_raw = col_map.get('selling price') or col_map.get('price') or ''
            orig_price_raw = col_map.get('original price') or col_map.get('mrp') or ''
            stock_raw = col_map.get('stock quantity') or col_map.get('stock') or '10'
            desc = col_map.get('description') or ''
            short_desc = col_map.get('short description') or ''
            is_featured = str(col_map.get('is featured') or '').lower() in ('yes', 'true', '1')
            image_url = col_map.get('image url') or col_map.get('image') or ''

            row_errors: list[str] = []

            # Skip clearly labelled example/template demonstration rows
            clean_sku_check = sku.strip().upper() if sku else ''
            name_check = name.strip().lower()
            if (
                '[example]' in name_check
                or '[sample]' in name_check
                or 'example product' in name_check
                or clean_sku_check.startswith('EXAMPLE-')
                or clean_sku_check.startswith('SAMPLE-')
            ):
                warnings.append(f'Row {idx}: Skipped example placeholder row ("{name.strip()}"). Please remove or replace before importing.')
                continue

            # 1. Product Name
            if not name.strip():
                row_errors.append('Product Name is required.')

            # 2. Price
            price_val = None
            try:
                price_val = Decimal(price_raw.replace('₹', '').replace(',', '').strip())
                if price_val < 0:
                    row_errors.append('Price must be non-negative.')
            except (InvalidOperation, ValueError):
                row_errors.append(f'Invalid price: "{price_raw}". Must be a valid positive number.')

            # 3. Original Price (Optional)
            orig_price_val = None
            if orig_price_raw:
                try:
                    orig_price_val = Decimal(orig_price_raw.replace('₹', '').replace(',', '').strip())
                    if orig_price_val < 0:
                        orig_price_val = None
                except (InvalidOperation, ValueError):
                    pass

            # 4. Stock Quantity (Optional, default 10)
            stock_val = 10
            if stock_raw:
                try:
                    stock_val = max(0, int(float(stock_raw)))
                except ValueError:
                    row_errors.append(f'Invalid stock quantity: "{stock_raw}".')

            # 5. SKU Duplicate check
            clean_sku = sku.strip() if sku else None
            is_duplicate = False
            if clean_sku:
                if clean_sku.lower() in seen_skus:
                    row_errors.append(f'Duplicate SKU "{clean_sku}" found within the file.')
                    duplicate_skus_in_file.add(clean_sku)
                    is_duplicate = True
                else:
                    seen_skus.add(clean_sku.lower())

            # 6. Category check
            clean_cat = category_name.strip()
            if not clean_cat:
                clean_cat = 'Celebrations'
                warnings.append(f'Row {idx}: Missing category defaulted to "Celebrations".')

            processed_item = {
                'row_number': idx,
                'name': name.strip(),
                'sku': clean_sku,
                'category_name': clean_cat,
                'price': str(price_val) if price_val is not None else price_raw,
                'original_price': str(orig_price_val) if orig_price_val is not None else None,
                'stock_quantity': stock_val,
                'description': desc.strip(),
                'short_description': short_desc.strip(),
                'is_featured': is_featured,
                'image_url': image_url.strip() if is_valid_web_image_url(image_url) else '',
            }

            if row_errors:
                invalid_rows.append({
                    'row_number': idx,
                    'errors': row_errors,
                    'data': processed_item,
                })
            else:
                valid_rows.append(processed_item)

        # Action: PREVIEW
        if action == 'preview':
            all_skus = [item['sku'] for item in valid_rows if item.get('sku')]
            existing_db_skus = set(Product.objects.filter(sku__in=all_skus).values_list('sku', flat=True)) if all_skus else set()

            combined_rows = []
            for item in valid_rows:
                combined_rows.append({
                    'row_number': item['row_number'],
                    'name': item['name'],
                    'sku': item['sku'],
                    'category': item['category_name'],
                    'price': str(item['price']),
                    'stock': item['stock_quantity'],
                    'is_valid': True,
                    'errors': [],
                    'exists_in_db': item['sku'] in existing_db_skus if item.get('sku') else False,
                })
            for err_item in invalid_rows:
                combined_rows.append({
                    'row_number': err_item['row_number'],
                    'name': err_item['data'].get('name', ''),
                    'sku': err_item['data'].get('sku'),
                    'category': err_item['data'].get('category_name', ''),
                    'price': str(err_item['data'].get('price', '')),
                    'stock': err_item['data'].get('stock_quantity', 0),
                    'is_valid': False,
                    'errors': err_item['errors'],
                    'exists_in_db': False,
                })

            combined_rows.sort(key=lambda x: x['row_number'])
            filename_val = getattr(uploaded_file, 'name', 'spreadsheet.csv') if uploaded_file else 'spreadsheet.csv'

            return Response({
                'action': 'preview',
                'filename': filename_val,
                'total_rows': len(raw_rows),
                'valid_rows': len(valid_rows),
                'invalid_rows': len(invalid_rows),
                'valid_count': len(valid_rows),
                'invalid_count': len(invalid_rows),
                'existing_sku_matches': len(existing_db_skus),
                'new_sku_count': len(valid_rows) - len(existing_db_skus),
                'rows': combined_rows,
                'warnings': list(set(warnings))[:15],
            }, status=status.HTTP_200_OK)

        # Action: IMPORT
        update_existing = bool(
            str(request.query_params.get('update_existing') or request.data.get('update_existing', False)).lower()
            in ('true', '1')
        )

        created_count = 0
        updated_count = 0
        skipped_count = 0
        import_errors: list[str] = []

        with transaction.atomic():
            for item in valid_rows:
                sku_val = item['sku']
                cat_name = item['category_name']

                # Resolve or create category
                category = categories_cache.get(cat_name.lower())
                if not category:
                    category = Category.objects.create(
                        name=cat_name,
                        slug=slugify(cat_name) or f'cat-{uuid.uuid4().hex[:6]}',
                        is_active=True,
                    )
                    categories_cache[cat_name.lower()] = category

                # Check existing product by SKU
                existing_product = None
                if sku_val:
                    existing_product = Product.objects.filter(sku__iexact=sku_val).first()

                if existing_product:
                    if update_existing:
                        existing_product.name = item['name']
                        existing_product.category = category
                        existing_product.price = Decimal(item['price'])
                        if item['original_price']:
                            existing_product.original_price = Decimal(item['original_price'])
                        existing_product.stock_quantity = item['stock_quantity']
                        if item['description']:
                            existing_product.description = item['description']
                        if item['short_description']:
                            existing_product.short_description = item['short_description']
                        existing_product.is_featured = item['is_featured']
                        existing_product.is_active = True
                        existing_product.is_available = True
                        existing_product.save()
                        updated_count += 1

                        if item['image_url'] and is_valid_web_image_url(item['image_url']):
                            primary_img = existing_product.images.filter(is_primary=True).first()
                            if primary_img:
                                primary_img.image_url = item['image_url']
                                primary_img.save(update_fields=['image_url'])
                            else:
                                ProductImage.objects.create(
                                    product=existing_product,
                                    image_url=item['image_url'],
                                    alt_text=existing_product.name,
                                    is_primary=True,
                                )
                    else:
                        skipped_count += 1
                else:
                    new_slug = _generate_unique_slug(item['name'])
                    new_product = Product.objects.create(
                        name=item['name'],
                        slug=new_slug,
                        sku=sku_val,
                        category=category,
                        price=Decimal(item['price']),
                        original_price=Decimal(item['original_price']) if item['original_price'] else None,
                        stock_quantity=item['stock_quantity'],
                        description=item['description'],
                        short_description=item['short_description'],
                        is_featured=item['is_featured'],
                        is_active=True,
                        is_available=True,
                        delivery_estimate='30-45 minutes',
                    )
                    created_count += 1

                    if item['image_url'] and is_valid_web_image_url(item['image_url']):
                        ProductImage.objects.create(
                            product=new_product,
                            image_url=item['image_url'],
                            alt_text=new_product.name,
                            is_primary=True,
                            display_order=0,
                        )

        return Response({
            'action': 'import',
            'success': True,
            'message': f'Bulk import complete: {created_count} products created, {updated_count} updated, {skipped_count} skipped.',
            'created_count': created_count,
            'updated_count': updated_count,
            'skipped_count': skipped_count,
            'rejected_count': len(invalid_rows),
            'errors': [f"Row {r['row_number']}: {', '.join(r['errors'])}" for r in invalid_rows],
        }, status=status.HTTP_200_OK)


MAX_BULK_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB per image file
MAX_BULK_IMAGE_PIXELS = 40_000_000  # Guard against decompression bombs
ALLOWED_IMAGE_EXTENSIONS: dict[str, set[str]] = {
    '.jpg': {'image/jpeg', 'image/jpg'},
    '.jpeg': {'image/jpeg', 'image/jpg'},
    '.png': {'image/png'},
    '.webp': {'image/webp'},
}
ALLOWED_PILLOW_FORMATS: dict[str, set[str]] = {
    '.jpg': {'JPEG'},
    '.jpeg': {'JPEG'},
    '.png': {'PNG'},
    '.webp': {'WEBP'},
}


def _validate_uploaded_image_file(uploaded_file: Any) -> tuple[bytes | None, str | None, str | None]:
    """Validate uploaded product image extension, MIME type, size, filename safety, and binary content."""
    raw_name = str(getattr(uploaded_file, 'name', '') or '')
    lowered_name = raw_name.lower()
    if (
        not raw_name
        or '\x00' in raw_name
        or '..' in raw_name
        or '/' in raw_name
        or '\\' in raw_name
        or '%2e' in lowered_name
        or '%2f' in lowered_name
        or '%5c' in lowered_name
    ):
        return None, None, 'Unsafe filename rejected: path traversal or control characters are not allowed.'

    safe_name = Path(raw_name).name
    if safe_name in {'', '.', '..'}:
        return None, None, 'Invalid filename provided.'

    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        allowed_str = ', '.join(sorted(ALLOWED_IMAGE_EXTENSIONS.keys()))
        return None, None, f'Unsupported file extension "{ext or "(none)"}". Allowed extensions: {allowed_str}.'

    content_type = str(getattr(uploaded_file, 'content_type', '') or '').split(';', 1)[0].strip().lower()
    if content_type not in ALLOWED_IMAGE_EXTENSIONS[ext]:
        return None, None, f'Invalid MIME type "{content_type or "unknown"}" for "{ext}" image upload.'

    reported_size = getattr(uploaded_file, 'size', None)
    if reported_size is not None and reported_size > MAX_BULK_IMAGE_SIZE_BYTES:
        return None, None, 'File exceeds maximum 5 MB image size limit.'

    try:
        uploaded_file.seek(0)
        raw_bytes = uploaded_file.read(MAX_BULK_IMAGE_SIZE_BYTES + 1)
    except OSError:
        return None, None, 'Unable to read uploaded image file.'

    if not raw_bytes:
        return None, None, 'Uploaded image file is empty.'
    if len(raw_bytes) > MAX_BULK_IMAGE_SIZE_BYTES:
        return None, None, 'File exceeds maximum 5 MB image size limit.'

    previous_max_pixels = Image.MAX_IMAGE_PIXELS
    Image.MAX_IMAGE_PIXELS = MAX_BULK_IMAGE_PIXELS
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img_verify:
            img_format = (img_verify.format or '').upper()
            img_verify.verify()
        with Image.open(io.BytesIO(raw_bytes)) as img_load:
            img_load.load()
            width, height = img_load.size
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError, SyntaxError):
        return None, None, 'Uploaded file is corrupted or is not a valid image.'
    finally:
        Image.MAX_IMAGE_PIXELS = previous_max_pixels

    if width <= 0 or height <= 0:
        return None, None, 'Uploaded image has invalid dimensions.'

    if img_format not in ALLOWED_PILLOW_FORMATS[ext]:
        return None, None, (
            f'Image binary content ({img_format or "unknown"}) does not match file extension "{ext}".'
        )

    return raw_bytes, ext, None


class AdminBulkImageUploadView(APIView):
    """Bulk product image upload matching images by SKU or slug."""

    permission_classes = [IsStaffOrAdmin]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request: Request) -> Response:
        files = request.FILES.getlist('images')
        if not files:
            return Response({'error': {'message': 'No image files were provided.'}}, status=status.HTTP_400_BAD_REQUEST)

        matched: list[dict[str, Any]] = []
        unmatched: list[dict[str, Any]] = []
        rejected: list[dict[str, Any]] = []

        for f in files:
            orig_name = str(getattr(f, 'name', '') or '')
            raw_bytes, ext, validation_error = _validate_uploaded_image_file(f)
            if validation_error or raw_bytes is None or ext is None:
                rejected.append({
                    'file': orig_name or '(unnamed)',
                    'reason': validation_error or 'Invalid image file.',
                })
                continue

            safe_name = Path(orig_name).name
            stem = Path(safe_name).stem.strip()  # e.g. "CHOC-001" or "lavender-candles"

            # 1. Match by SKU
            product = Product.objects.filter(sku__iexact=stem).first()

            # 2. Match by slug
            if not product:
                product = Product.objects.filter(slug__iexact=stem).first()

            # 3. Match by prefix before underscore (e.g. "CHOC-001_2.jpg" -> "CHOC-001")
            if not product and '_' in stem:
                prefix = stem.split('_')[0].strip()
                product = Product.objects.filter(sku__iexact=prefix).first() or Product.objects.filter(slug__iexact=prefix).first()

            if product:
                # Generate server-controlled safe filename inside configured storage
                safe_slug = slugify(product.slug)[:120] or 'product'
                clean_filename = f'{safe_slug}_{uuid.uuid4().hex[:8]}{ext}'
                storage_path = f'products/{clean_filename}'

                saved_name = default_storage.save(
                    storage_path,
                    ContentFile(raw_bytes),
                )
                served_url = default_storage.url(saved_name)

                # Find backing StoredImage if database storage is active
                stored_img = None
                if 'db-images/' in str(saved_name):
                    parts = str(saved_name).split('/')
                    for part in parts:
                        try:
                            val_uuid = uuid.UUID(part)
                            stored_img = StoredImage.objects.filter(pk=val_uuid).first()
                            if stored_img:
                                break
                        except ValueError:
                            pass
                if not stored_img:
                    stored_img = StoredImage.objects.filter(filename__iexact=clean_filename).first()

                # Determine if this image should be the primary image.
                # Files matching SKU/slug without '_' suffix are treated as primary product images.
                # Files with '_' suffix are treated as gallery secondary images if a primary image already exists.
                is_gallery_secondary = '_' in stem and product.images.filter(is_primary=True).exists()

                existing_img = product.images.filter(image_url=served_url).first()
                if existing_img:
                    if not is_gallery_secondary:
                        product.images.filter(is_primary=True).exclude(pk=existing_img.pk).update(is_primary=False)
                        existing_img.is_primary = True
                        existing_img.display_order = 0
                        existing_img.alt_text = product.name
                        update_fields = ['is_primary', 'display_order', 'alt_text']
                        if stored_img:
                            existing_img.stored_image = stored_img
                            update_fields.append('stored_image')
                        existing_img.save(update_fields=update_fields)
                        is_primary = True
                    else:
                        existing_img.alt_text = product.name
                        update_fields = ['alt_text']
                        if stored_img:
                            existing_img.stored_image = stored_img
                            update_fields.append('stored_image')
                        existing_img.save(update_fields=update_fields)
                        is_primary = existing_img.is_primary
                else:
                    if not is_gallery_secondary:
                        # Demote existing primary images and bump display order so new image becomes primary at order 0
                        product.images.filter(is_primary=True).update(is_primary=False)
                        product.images.all().update(display_order=models.F('display_order') + 1)
                        is_primary = True
                        order_num = 0
                    else:
                        is_primary = False
                        order_num = product.images.count()

                    ProductImage.objects.create(
                        product=product,
                        image_url=served_url,
                        stored_image=stored_img,
                        alt_text=product.name,
                        is_primary=is_primary,
                        display_order=order_num,
                    )

                matched.append({
                    'file': safe_name,
                    'product_id': str(product.id),
                    'product_name': product.name,
                    'sku': product.sku,
                    'image_url': served_url,
                    'resolved_image_url': resolve_media_url(request, served_url),
                    'is_primary': is_primary,
                })
            else:
                unmatched.append({
                    'file': safe_name,
                    'reason': f'No product found matching SKU or slug "{stem}".',
                })

        response_payload = {
            'total_files': len(files),
            'matched_count': len(matched),
            'unmatched_count': len(unmatched),
            'rejected_count': len(rejected),
            'matched': matched,
            'unmatched': unmatched,
            'rejected': rejected,
        }

        # Reject the batch with HTTP 400 if every submitted file failed security/content validation.
        if rejected and not matched and not unmatched:
            return Response(
                {
                    **response_payload,
                    'error': {'message': rejected[0]['reason']},
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(response_payload, status=status.HTTP_200_OK)


class AdminCategoryManagementView(APIView):
    """Administrative CRUD endpoint for CHOCOCANDY product categories."""

    permission_classes = [IsStaffOrAdmin]

    def get(self, request: Request, pk: int | None = None) -> Response:
        if pk is not None:
            c = (
                Category.objects.annotate(
                    product_count=models.Count('products'),
                    child_count=models.Count('children'),
                )
                .select_related('parent')
                .filter(id=pk)
                .first()
            )
            if not c:
                return Response({'error': {'message': 'Category not found.'}}, status=status.HTTP_404_NOT_FOUND)

            data = {
                'id': c.id,
                'name': c.name,
                'slug': c.slug,
                'description': c.description or '',
                'image_url': c.image_url,
                'resolved_image_url': resolve_media_url(request, c.image_url),
                'is_active': c.is_active,
                'display_order': c.display_order,
                'product_count': c.product_count,
                'child_count': c.child_count,
                'parent_id': c.parent_id,
                'parent_name': c.parent.name if c.parent else None,
                'created_at': c.created_at.isoformat() if hasattr(c, 'created_at') and c.created_at else None,
                'updated_at': c.updated_at.isoformat() if hasattr(c, 'updated_at') and c.updated_at else None,
            }
            return Response(data, status=status.HTTP_200_OK)

        qs = Category.objects.annotate(
            product_count=models.Count('products'),
            child_count=models.Count('children'),
        ).select_related('parent')

        search = str(request.query_params.get('search', '')).strip()
        if search:
            qs = qs.filter(
                models.Q(name__icontains=search)
                | models.Q(slug__icontains=search)
                | models.Q(description__icontains=search)
            )

        is_active_param = request.query_params.get('is_active')
        if is_active_param is not None and str(is_active_param).strip() != '':
            lowered = str(is_active_param).strip().lower()
            if lowered in {'true', '1', 'yes'}:
                qs = qs.filter(is_active=True)
            elif lowered in {'false', '0', 'no'}:
                qs = qs.filter(is_active=False)

        cats = qs.order_by('display_order', 'id')
        results = [
            {
                'id': c.id,
                'name': c.name,
                'slug': c.slug,
                'description': c.description or '',
                'image_url': c.image_url,
                'resolved_image_url': resolve_media_url(request, c.image_url),
                'is_active': c.is_active,
                'display_order': c.display_order,
                'product_count': c.product_count,
                'child_count': c.child_count,
                'parent_id': c.parent_id,
                'parent_name': c.parent.name if c.parent else None,
                'created_at': c.created_at.isoformat() if hasattr(c, 'created_at') and c.created_at else None,
                'updated_at': c.updated_at.isoformat() if hasattr(c, 'updated_at') and c.updated_at else None,
            }
            for c in cats
        ]
        return Response({'count': len(results), 'results': results}, status=status.HTTP_200_OK)

    def post(self, request: Request) -> Response:
        name = str(request.data.get('name', '')).strip()
        if not name:
            return Response(
                {'error': {'message': 'Category name is required.', 'details': {'name': 'Category name is required.'}}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if Category.objects.filter(name__iexact=name).exists():
            return Response(
                {'error': {'message': f'A category named "{name}" already exists.', 'details': {'name': 'Category name must be unique.'}}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        custom_slug = str(request.data.get('slug', '')).strip()
        if custom_slug:
            slug = slugify(custom_slug)[:140]
            if not slug:
                return Response({'error': {'message': 'Invalid slug format.'}}, status=status.HTTP_400_BAD_REQUEST)
            if Category.objects.filter(slug=slug).exists():
                return Response({'error': {'message': f'Category slug "{slug}" is already in use.'}}, status=status.HTTP_400_BAD_REQUEST)
        else:
            base_slug = slugify(name)[:130] or 'category'
            slug = base_slug
            c = 1
            while Category.objects.filter(slug=slug).exists():
                slug = f"{base_slug}-{c}"
                c += 1

        description = str(request.data.get('description', '')).strip() or None
        image_url = str(request.data.get('image_url', '')).strip() or None
        is_active = bool(request.data.get('is_active', True))
        try:
            display_order = max(0, int(request.data.get('display_order', 0)))
        except (ValueError, TypeError):
            display_order = 0

        parent_id = request.data.get('parent_id')
        if parent_id not in (None, '', 'null', 0):
            try:
                parent_id = int(parent_id)
                if not Category.objects.filter(id=parent_id).exists():
                    return Response({'error': {'message': 'Parent category does not exist.'}}, status=status.HTTP_400_BAD_REQUEST)
            except (ValueError, TypeError):
                return Response({'error': {'message': 'Invalid parent_id.'}}, status=status.HTTP_400_BAD_REQUEST)
        else:
            parent_id = None

        cat = Category.objects.create(
            name=name,
            slug=slug,
            description=description,
            image_url=image_url,
            is_active=is_active,
            display_order=display_order,
            parent_id=parent_id,
        )

        cat_data = {
            'id': cat.id,
            'name': cat.name,
            'slug': cat.slug,
            'description': cat.description or '',
            'image_url': cat.image_url,
            'resolved_image_url': resolve_media_url(request, cat.image_url),
            'is_active': cat.is_active,
            'display_order': cat.display_order,
            'product_count': 0,
            'child_count': 0,
            'parent_id': cat.parent_id,
            'created_at': cat.created_at.isoformat() if hasattr(cat, 'created_at') and cat.created_at else None,
            'updated_at': cat.updated_at.isoformat() if hasattr(cat, 'updated_at') and cat.updated_at else None,
        }

        return Response({
            'success': True,
            'message': 'Category created successfully.',
            'category': cat_data,
        }, status=status.HTTP_201_CREATED)

    def put(self, request: Request, pk: int | None = None) -> Response:
        return self.patch(request, pk)

    def patch(self, request: Request, pk: int | None = None) -> Response:
        if pk is None:
            return Response({'error': {'message': 'Category ID is required for update.'}}, status=status.HTTP_400_BAD_REQUEST)

        try:
            cat = Category.objects.select_related('parent').get(id=pk)
        except Category.DoesNotExist:
            return Response({'error': {'message': 'Category not found.'}}, status=status.HTTP_404_NOT_FOUND)

        if 'name' in request.data:
            name = str(request.data['name']).strip()
            if not name:
                return Response({'error': {'message': 'Category name cannot be empty.', 'details': {'name': 'Category name cannot be empty.'}}}, status=status.HTTP_400_BAD_REQUEST)
            if Category.objects.filter(name__iexact=name).exclude(id=pk).exists():
                return Response({'error': {'message': f'A category named "{name}" already exists.', 'details': {'name': 'Category name must be unique.'}}}, status=status.HTTP_400_BAD_REQUEST)
            cat.name = name

        if 'slug' in request.data:
            custom_slug = str(request.data['slug']).strip()
            if custom_slug:
                slug = slugify(custom_slug)[:140]
                if not slug:
                    return Response({'error': {'message': 'Invalid slug format.'}}, status=status.HTTP_400_BAD_REQUEST)
                if Category.objects.filter(slug=slug).exclude(id=pk).exists():
                    return Response({'error': {'message': f'Category slug "{slug}" is already in use.'}}, status=status.HTTP_400_BAD_REQUEST)
                cat.slug = slug

        if 'description' in request.data:
            desc_val = request.data['description']
            cat.description = str(desc_val).strip() if desc_val is not None else None

        if 'image_url' in request.data:
            img_val = request.data['image_url']
            cat.image_url = str(img_val).strip() if img_val is not None and str(img_val).strip() else None

        if 'is_active' in request.data:
            cat.is_active = bool(request.data['is_active'])

        if 'display_order' in request.data:
            try:
                cat.display_order = max(0, int(request.data['display_order']))
            except (ValueError, TypeError):
                pass

        if 'parent_id' in request.data:
            parent_val = request.data['parent_id']
            if parent_val in (None, '', 'null', 0):
                cat.parent = None
            else:
                try:
                    pid = int(parent_val)
                    if pid == cat.id:
                        return Response({'error': {'message': 'A category cannot be its own parent.'}}, status=status.HTTP_400_BAD_REQUEST)
                    parent_obj = Category.objects.filter(id=pid).first()
                    if not parent_obj:
                        return Response({'error': {'message': 'Parent category does not exist.'}}, status=status.HTTP_400_BAD_REQUEST)
                    # Detect circular references in hierarchy
                    curr = parent_obj
                    while curr is not None:
                        if curr.id == cat.id:
                            return Response({'error': {'message': 'Circular category hierarchy is not allowed.'}}, status=status.HTTP_400_BAD_REQUEST)
                        curr = curr.parent
                    cat.parent = parent_obj
                except (ValueError, TypeError):
                    return Response({'error': {'message': 'Invalid parent_id.'}}, status=status.HTTP_400_BAD_REQUEST)

        cat.save()

        product_count = cat.products.count()
        child_count = cat.children.count()
        cat_data = {
            'id': cat.id,
            'name': cat.name,
            'slug': cat.slug,
            'description': cat.description or '',
            'image_url': cat.image_url,
            'resolved_image_url': resolve_media_url(request, cat.image_url),
            'is_active': cat.is_active,
            'display_order': cat.display_order,
            'product_count': product_count,
            'child_count': child_count,
            'parent_id': cat.parent_id,
            'parent_name': cat.parent.name if cat.parent else None,
            'created_at': cat.created_at.isoformat() if hasattr(cat, 'created_at') and cat.created_at else None,
            'updated_at': cat.updated_at.isoformat() if hasattr(cat, 'updated_at') and cat.updated_at else None,
        }

        return Response({
            'success': True,
            'message': 'Category updated successfully.',
            'category': cat_data,
        }, status=status.HTTP_200_OK)

    def delete(self, request: Request, pk: int | None = None) -> Response:
        if pk is None:
            return Response({'error': {'message': 'Category ID is required for deletion.'}}, status=status.HTTP_400_BAD_REQUEST)

        try:
            cat = Category.objects.get(id=pk)
        except Category.DoesNotExist:
            return Response({'error': {'message': 'Category not found.'}}, status=status.HTTP_404_NOT_FOUND)

        product_count = cat.products.count()
        if product_count > 0:
            return Response({
                'success': False,
                'error': {
                    'code': 'category_has_products',
                    'message': f"Cannot delete category '{cat.name}' because it contains {product_count} product(s). Please reassign its products to another category or deactivate this category instead.",
                    'product_count': product_count,
                    'category_id': cat.id,
                    'category_name': cat.name,
                },
            }, status=status.HTTP_400_BAD_REQUEST)

        child_count = cat.children.count()
        if child_count > 0:
            return Response({
                'success': False,
                'error': {
                    'code': 'category_has_children',
                    'message': f"Cannot delete category '{cat.name}' because it has {child_count} subcategories. Please reassign or delete subcategories first.",
                    'child_count': child_count,
                    'category_id': cat.id,
                    'category_name': cat.name,
                },
            }, status=status.HTTP_400_BAD_REQUEST)

        category_name = cat.name
        cat.delete()
        return Response({
            'success': True,
            'message': f"Category '{category_name}' was deleted successfully.",
        }, status=status.HTTP_200_OK)


class AdminCategoryReassignProductsView(APIView):
    """POST /api/admin/categories/<int:pk>/reassign-products/ — safely reassign all products from source to target category."""

    permission_classes = [IsStaffOrAdmin]

    def post(self, request: Request, pk: int) -> Response:
        try:
            source_cat = Category.objects.get(id=pk)
        except Category.DoesNotExist:
            return Response({'error': {'message': 'Source category not found.'}}, status=status.HTTP_404_NOT_FOUND)

        target_id = request.data.get('target_category_id')
        if not target_id:
            return Response({'error': {'message': 'target_category_id is required.'}}, status=status.HTTP_400_BAD_REQUEST)

        try:
            target_id = int(target_id)
        except (ValueError, TypeError):
            return Response({'error': {'message': 'Invalid target_category_id.'}}, status=status.HTTP_400_BAD_REQUEST)

        if target_id == source_cat.id:
            return Response({'error': {'message': 'Cannot reassign products to the same category.'}}, status=status.HTTP_400_BAD_REQUEST)

        try:
            target_cat = Category.objects.get(id=target_id)
        except Category.DoesNotExist:
            return Response({'error': {'message': 'Target category not found.'}}, status=status.HTTP_404_NOT_FOUND)

        with transaction.atomic():
            product_count = source_cat.products.count()
            if product_count > 0:
                Product.objects.filter(category=source_cat).update(category=target_cat)

        return Response({
            'success': True,
            'message': f"Successfully reassigned {product_count} product(s) from '{source_cat.name}' to '{target_cat.name}'.",
            'reassigned_count': product_count,
            'source_category_id': source_cat.id,
            'source_category_name': source_cat.name,
            'target_category_id': target_cat.id,
            'target_category_name': target_cat.name,
        }, status=status.HTTP_200_OK)


class AdminCategoryImageUploadView(APIView):
    """POST /api/admin/categories/upload-image/ — securely upload and store a category image."""

    permission_classes = [IsStaffOrAdmin]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request: Request) -> Response:
        uploaded_file = request.FILES.get('image')
        if not uploaded_file:
            return Response({'error': {'message': 'No image file was provided.'}}, status=status.HTTP_400_BAD_REQUEST)

        raw_bytes, ext, validation_error = _validate_uploaded_image_file(uploaded_file)
        if validation_error or raw_bytes is None or ext is None:
            return Response({'error': {'message': validation_error or 'Invalid image file.'}}, status=status.HTTP_400_BAD_REQUEST)

        clean_filename = f"category_{uuid.uuid4().hex[:12]}{ext}"
        saved_name = default_storage.save(f'categories/{clean_filename}', ContentFile(raw_bytes))
        served_url = default_storage.url(saved_name)

        return Response({
            'success': True,
            'message': 'Category image uploaded successfully.',
            'image_url': served_url,
            'resolved_image_url': resolve_media_url(request, served_url),
        }, status=status.HTTP_201_CREATED)


class AdminOrderManagementView(APIView):
    """GET and PATCH /api/admin/orders/ — supervise customer orders, retrieve details, and advance status."""

    permission_classes = [IsStaffOrAdmin]

    def get(self, request: Request, pk: uuid.UUID | None = None) -> Response:
        if pk is not None:
            try:
                order = (
                    Order.objects.select_related('user', 'store', 'shipping_address', 'coupon')
                    .prefetch_related('items')
                    .get(id=pk)
                )
            except Order.DoesNotExist:
                return Response({'error': {'message': 'Order not found.'}}, status=status.HTTP_404_NOT_FOUND)

            addr = order.shipping_address_snapshot or {}
            if not addr and order.shipping_address:
                addr = {
                    'full_name': order.shipping_address.full_name,
                    'phone_number': order.shipping_address.phone_number,
                    'address_line1': order.shipping_address.address_line1,
                    'address_line2': order.shipping_address.address_line2,
                    'city': order.shipping_address.city,
                    'state': order.shipping_address.state,
                    'postal_code': order.shipping_address.postal_code,
                }

            items = [
                {
                    'id': str(item.id),
                    'product_id': str(item.product_id) if item.product_id else None,
                    'product_name': item.product_name,
                    'product_sku': item.product_sku or '',
                    'quantity': item.quantity,
                    'unit_price': _format_decimal(item.unit_price),
                    'total_price': _format_decimal(item.total_price),
                    'primary_image_url': item.primary_image_url or '',
                }
                for item in order.items.all()
            ]

            return Response({
                'id': str(order.id),
                'order_number': order.order_number,
                'customer_email': order.user.email,
                'customer_name': f"{order.user.first_name} {order.user.last_name}".strip() or order.user.username,
                'customer_phone': addr.get('phone_number', ''),
                'shipping_address': addr,
                'items': items,
                'subtotal': _format_decimal(order.subtotal),
                'shipping_fee': _format_decimal(order.shipping_charge),
                'discount_amount': _format_decimal(order.discount_amount),
                'total_amount': _format_decimal(order.total_amount),
                'coupon_code': order.coupon_code or '',
                'order_status': order.order_status,
                'payment_status': order.payment_status,
                'payment_method': order.payment_method,
                'created_at': order.created_at.isoformat(),
                'updated_at': order.updated_at.isoformat(),
            }, status=status.HTTP_200_OK)

        # List view
        qs = Order.objects.select_related('user', 'shipping_address').prefetch_related('items').order_by('-created_at')

        status_param = request.query_params.get('status')
        if status_param and status_param != 'all':
            qs = qs.filter(order_status=status_param)

        search = request.query_params.get('search') or request.query_params.get('q')
        if search:
            s = search.strip()
            qs = qs.filter(
                models.Q(order_number__icontains=s)
                | models.Q(user__email__icontains=s)
                | models.Q(user__first_name__icontains=s)
                | models.Q(user__last_name__icontains=s)
            )

        page_num = max(1, int(request.query_params.get('page', 1)))
        page_size = max(1, min(100, int(request.query_params.get('page_size', 20))))
        paginator = Paginator(qs, page_size)
        try:
            page = paginator.page(page_num)
        except EmptyPage:
            page = paginator.page(paginator.num_pages if paginator.num_pages > 0 else 1)

        results = []
        for o in page.object_list:
            addr = o.shipping_address_snapshot or {}
            if not addr and o.shipping_address:
                addr = {
                    'full_name': o.shipping_address.full_name,
                    'city': o.shipping_address.city,
                }
            results.append({
                'id': str(o.id),
                'order_number': o.order_number,
                'customer_email': o.user.email,
                'customer_name': f"{o.user.first_name} {o.user.last_name}".strip() or o.user.username,
                'total_amount': _format_decimal(o.total_amount),
                'subtotal': _format_decimal(o.subtotal),
                'shipping_fee': _format_decimal(o.shipping_charge),
                'order_status': o.order_status,
                'payment_status': o.payment_status,
                'payment_method': o.payment_method,
                'item_count': o.items.count(),
                'delivery_city': addr.get('city', ''),
                'created_at': o.created_at.isoformat(),
            })

        return Response({
            'count': paginator.count,
            'total_pages': paginator.num_pages,
            'page': page.number,
            'results': results,
        }, status=status.HTTP_200_OK)

    def patch(self, request: Request, pk: uuid.UUID) -> Response:
        try:
            order = Order.objects.get(id=pk)
        except Order.DoesNotExist:
            return Response({'error': {'message': 'Order not found.'}}, status=status.HTTP_404_NOT_FOUND)

        new_status = request.data.get('order_status')
        valid_statuses = ['pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled']
        if new_status not in valid_statuses:
            return Response({'error': {'message': f'Invalid order status. Allowed: {valid_statuses}'}}, status=status.HTTP_400_BAD_REQUEST)

        order.order_status = new_status
        order.save(update_fields=['order_status'])

        return Response({
            'message': f'Order {order.order_number} status updated to {new_status}.',
            'order_id': str(order.id),
            'order_status': order.order_status,
        }, status=status.HTTP_200_OK)


class AdminCustomerManagementView(APIView):
    """GET /api/admin/customers/ — list registered customers and inspect detail with order history."""

    permission_classes = [IsStaffOrAdmin]

    def get(self, request: Request, pk: int | None = None) -> Response:
        if pk is not None:
            try:
                u = User.objects.select_related('profile').get(id=pk)
            except User.DoesNotExist:
                return Response({'error': {'message': 'Customer not found.'}}, status=status.HTTP_404_NOT_FOUND)

            orders = (
                Order.objects.filter(user=u)
                .order_by('-created_at')[:20]
            )
            order_list = [
                {
                    'id': str(o.id),
                    'order_number': o.order_number,
                    'total_amount': _format_decimal(o.total_amount),
                    'order_status': o.order_status,
                    'payment_status': o.payment_status,
                    'item_count': o.items.count(),
                    'created_at': o.created_at.isoformat(),
                }
                for o in orders
            ]

            phone = ''
            try:
                if hasattr(u, 'profile') and u.profile:
                    phone = u.profile.phone_number or ''
            except Exception:
                pass

            return Response({
                'id': u.id,
                'email': u.email,
                'name': f"{u.first_name} {u.last_name}".strip() or u.username,
                'phone': phone,
                'is_staff': u.is_staff,
                'is_active': u.is_active,
                'date_joined': u.date_joined.isoformat() if u.date_joined else None,
                'order_count': Order.objects.filter(user=u).count(),
                'orders': order_list,
            }, status=status.HTTP_200_OK)

        qs = (
            User.objects.filter(is_active=True)
            .select_related('profile')
            .annotate(order_count=models.Count('orders'))
            .order_by('-date_joined')
        )
        search = request.query_params.get('search')
        if search:
            s = search.strip()
            qs = qs.filter(
                models.Q(email__icontains=s)
                | models.Q(first_name__icontains=s)
                | models.Q(last_name__icontains=s)
                | models.Q(profile__phone_number__icontains=s)
                | models.Q(username__icontains=s)
            )

        page_num = max(1, int(request.query_params.get('page', 1)))
        page_size = max(1, min(100, int(request.query_params.get('page_size', 20))))
        paginator = Paginator(qs, page_size)
        try:
            page = paginator.page(page_num)
        except EmptyPage:
            page = paginator.page(paginator.num_pages if paginator.num_pages > 0 else 1)

        results = []
        for u in page.object_list:
            phone = ''
            try:
                if hasattr(u, 'profile') and u.profile:
                    phone = u.profile.phone_number or ''
            except Exception:
                pass
            results.append({
                'id': u.id,
                'email': u.email,
                'name': f"{u.first_name} {u.last_name}".strip() or u.username,
                'phone': phone,
                'is_staff': u.is_staff,
                'date_joined': u.date_joined.isoformat() if u.date_joined else None,
                'order_count': u.order_count,
            })

        return Response({
            'count': paginator.count,
            'total_pages': paginator.num_pages,
            'page': page.number,
            'results': results,
        }, status=status.HTTP_200_OK)


class AdminCouponManagementView(APIView):
    """GET and POST /api/admin/coupons/ — manage discount coupons."""

    permission_classes = [IsStaffOrAdmin]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request: Request) -> Response:
        qs = Coupon.objects.all().order_by('-created_at')
        search = request.query_params.get('search')
        if search:
            s = search.strip()
            qs = qs.filter(models.Q(code__icontains=s) | models.Q(description__icontains=s))

        is_active_param = request.query_params.get('is_active')
        if is_active_param in ('true', 'false'):
            qs = qs.filter(is_active=(is_active_param == 'true'))

        results = [
            {
                'id': str(c.id),
                'code': c.code,
                'description': c.description,
                'discount_type': c.discount_type,
                'discount_value': _format_decimal(c.discount_value),
                'minimum_cart_value': _format_decimal(c.minimum_cart_value),
                'maximum_discount_amount': _format_decimal(c.maximum_discount_amount) if c.maximum_discount_amount else None,
                'starts_at': c.starts_at.isoformat() if c.starts_at else None,
                'expires_at': c.expires_at.isoformat() if c.expires_at else None,
                'max_total_uses': c.max_total_uses,
                'is_active': c.is_active,
                'created_at': c.created_at.isoformat(),
            }
            for c in qs
        ]
        return Response({'count': len(results), 'results': results}, status=status.HTTP_200_OK)

    def post(self, request: Request) -> Response:
        code = (request.data.get('code') or '').strip().upper()
        if not code:
            return Response({'error': {'message': 'Coupon code is required.'}}, status=status.HTTP_400_BAD_REQUEST)
        if Coupon.objects.filter(code=code).exists():
            return Response({'error': {'message': f'Coupon code "{code}" already exists.'}}, status=status.HTTP_400_BAD_REQUEST)

        discount_type = request.data.get('discount_type', 'percentage')
        if discount_type not in ('percentage', 'fixed'):
            return Response({'error': {'message': 'Discount type must be percentage or fixed.'}}, status=status.HTTP_400_BAD_REQUEST)

        try:
            discount_value = Decimal(str(request.data.get('discount_value', '0')))
            if discount_value <= Decimal('0'):
                raise ValueError
        except (InvalidOperation, ValueError):
            return Response({'error': {'message': 'Discount value must be a positive number.'}}, status=status.HTTP_400_BAD_REQUEST)

        min_cart = Decimal('0.00')
        if request.data.get('minimum_cart_value'):
            try:
                min_cart = Decimal(str(request.data.get('minimum_cart_value')))
            except (InvalidOperation, ValueError):
                pass

        max_uses = None
        if request.data.get('max_total_uses'):
            try:
                max_uses = int(request.data.get('max_total_uses'))
            except (ValueError, TypeError):
                pass

        expires_at = request.data.get('expires_at') or None

        coupon = Coupon.objects.create(
            code=code,
            description=request.data.get('description', ''),
            discount_type=discount_type,
            discount_value=discount_value,
            minimum_cart_value=min_cart,
            expires_at=expires_at,
            max_total_uses=max_uses,
            is_active=bool(request.data.get('is_active', True)),
        )
        return Response({
            'message': f'Coupon "{coupon.code}" created successfully.',
            'coupon': {
                'id': str(coupon.id),
                'code': coupon.code,
                'discount_type': coupon.discount_type,
                'discount_value': _format_decimal(coupon.discount_value),
                'is_active': coupon.is_active,
            },
        }, status=status.HTTP_201_CREATED)


class AdminCouponDetailView(APIView):
    """PATCH and DELETE /api/admin/coupons/<pk>/ — update or remove a discount coupon."""

    permission_classes = [IsStaffOrAdmin]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def patch(self, request: Request, pk: uuid.UUID) -> Response:
        try:
            coupon = Coupon.objects.get(id=pk)
        except Coupon.DoesNotExist:
            return Response({'error': {'message': 'Coupon not found.'}}, status=status.HTTP_404_NOT_FOUND)

        if 'is_active' in request.data:
            coupon.is_active = bool(request.data['is_active'])
        if 'description' in request.data:
            coupon.description = str(request.data['description'])
        if 'discount_value' in request.data:
            try:
                v = Decimal(str(request.data['discount_value']))
                if v > 0:
                    coupon.discount_value = v
            except (InvalidOperation, ValueError):
                pass
        if 'minimum_cart_value' in request.data:
            try:
                coupon.minimum_cart_value = Decimal(str(request.data['minimum_cart_value']))
            except (InvalidOperation, ValueError):
                pass

        coupon.save()
        return Response({'message': f'Coupon "{coupon.code}" updated.', 'is_active': coupon.is_active}, status=status.HTTP_200_OK)

    def delete(self, request: Request, pk: uuid.UUID) -> Response:
        try:
            coupon = Coupon.objects.get(id=pk)
        except Coupon.DoesNotExist:
            return Response({'error': {'message': 'Coupon not found.'}}, status=status.HTTP_404_NOT_FOUND)

        code = coupon.code
        coupon.delete()
        return Response({'message': f'Coupon "{code}" deleted successfully.'}, status=status.HTTP_200_OK)


class AdminStoreSettingsView(APIView):
    """GET and PATCH /api/admin/store-settings/ — retrieve and update store information & delivery settings."""

    permission_classes = [IsStaffOrAdmin]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request: Request) -> Response:
        store = Store.objects.first()
        if not store:
            store = Store.objects.create(
                name='CHOCOCANDY Flagship',
                slug='chococandy-flagship',
                address='123 Confectionery Avenue',
                city='Mumbai',
                state='Maharashtra',
                pincode='400001',
                phone_number='+91 98765 43210',
                email='contact@chococandy.com',
                is_active=True,
            )

        pincodes = [
            {'id': str(p.id), 'pincode': p.pincode, 'is_active': p.is_active}
            for p in store.serviceable_pincodes.all().order_by('pincode')
        ]

        return Response({
            'store': {
                'id': store.id,
                'name': store.name,
                'slug': store.slug,
                'address': store.address,
                'city': store.city,
                'state': store.state,
                'pincode': store.pincode or '',
                'phone_number': store.phone_number or '',
                'email': store.email or '',
                'is_active': store.is_active,
            },
            'serviceable_pincodes': pincodes,
        }, status=status.HTTP_200_OK)

    def patch(self, request: Request) -> Response:
        store = Store.objects.first()
        if not store:
            return Response({'error': {'message': 'No store configured.'}}, status=status.HTTP_404_NOT_FOUND)

        data = request.data
        if 'name' in data and data['name']:
            store.name = str(data['name']).strip()
        if 'address' in data:
            store.address = str(data['address']).strip()
        if 'city' in data:
            store.city = str(data['city']).strip()
        if 'state' in data:
            store.state = str(data['state']).strip()
        if 'pincode' in data:
            store.pincode = str(data['pincode']).strip()
        if 'phone_number' in data:
            store.phone_number = str(data['phone_number']).strip()
        if 'email' in data:
            store.email = str(data['email']).strip()
        if 'is_active' in data:
            store.is_active = bool(data['is_active'])

        store.save()
        return Response({'message': 'Store settings saved successfully.', 'store': {
            'id': store.id,
            'name': store.name,
            'is_active': store.is_active,
        }}, status=status.HTTP_200_OK)


class AdminStorePincodeView(APIView):
    """POST and DELETE /api/admin/store-settings/pincodes/ — add or remove serviceable pincodes."""

    permission_classes = [IsStaffOrAdmin]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def post(self, request: Request) -> Response:
        store = Store.objects.first()
        if not store:
            return Response({'error': {'message': 'No store configured.'}}, status=status.HTTP_404_NOT_FOUND)

        pincode = (request.data.get('pincode') or '').strip()
        if not re.match(r'^\d{6}$', pincode):
            return Response({'error': {'message': 'Pincode must be exactly 6 digits.'}}, status=status.HTTP_400_BAD_REQUEST)

        pincode_obj, created = ServiceablePincode.objects.get_or_create(
            store=store,
            pincode=pincode,
            defaults={'is_active': True},
        )
        if not created and not pincode_obj.is_active:
            pincode_obj.is_active = True
            pincode_obj.save(update_fields=['is_active'])

        return Response({'message': f'Pincode {pincode} added to delivery serviceability.'}, status=status.HTTP_201_CREATED)

    def delete(self, request: Request, pincode: str) -> Response:
        store = Store.objects.first()
        if not store:
            return Response({'error': {'message': 'No store configured.'}}, status=status.HTTP_404_NOT_FOUND)

        deleted, _ = ServiceablePincode.objects.filter(store=store, pincode=pincode).delete()
        if deleted:
            return Response({'message': f'Pincode {pincode} removed.'}, status=status.HTTP_200_OK)
        return Response({'error': {'message': 'Pincode not found.'}}, status=status.HTTP_404_NOT_FOUND)

