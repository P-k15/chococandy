"""Unit tests for CHOCOCANDY admin product management, bulk CSV/Excel import, and image upload."""
import csv
import io
import tempfile
import uuid
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from PIL import Image
from rest_framework import status
from rest_framework.test import APIClient

from apps.categories.models import Category
from apps.products.models import Product, ProductImage

User = get_user_model()


class AdminProductBulkTests(TestCase):
    """Test suite covering administrative catalog management and bulk operations."""

    def setUp(self) -> None:
        self.client = APIClient()

        # Regular customer
        self.customer = User.objects.create_user(
            username='cust_test',
            email='customer@chococandy.test',
            password='Password#123!',
            is_staff=False,
        )

        # Staff admin user
        self.staff_user = User.objects.create_user(
            username='admin_staff',
            email='admin@chococandy.test',
            password='AdminPassword#123!',
            is_staff=True,
            is_superuser=True,
        )

        # Baseline category and product
        self.category = Category.objects.create(
            name='Handmade Chocolates',
            slug='handmade-chocolates',
            is_active=True,
        )

        self.product = Product.objects.create(
            name='Dark Hazelnut Truffles',
            slug='dark-hazelnut-truffles',
            sku='TRUF-001',
            category=self.category,
            price=Decimal('299.00'),
            stock_quantity=15,
            is_available=True,
            is_active=True,
        )

    def test_admin_endpoints_require_staff_permission(self) -> None:
        # Unauthenticated
        resp = self.client.get('/api/admin/products/')
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

        # Regular customer
        self.client.force_authenticate(user=self.customer)
        resp = self.client.get('/api/admin/products/')
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

        # Staff user
        self.client.force_authenticate(user=self.staff_user)
        resp = self.client.get('/api/admin/products/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

    def test_admin_product_list_and_filters(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        # Low stock product
        Product.objects.create(
            name='Low Stock Bar',
            slug='low-stock-bar',
            sku='LOW-001',
            category=self.category,
            price=Decimal('99.00'),
            stock_quantity=3,
            is_active=True,
        )

        resp = self.client.get('/api/admin/products/?stock_status=low')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        data = resp.json()
        self.assertEqual(data['count'], 1)
        self.assertEqual(data['results'][0]['sku'], 'LOW-001')

    def test_admin_create_individual_product(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        payload = {
            'name': 'Raspberry Silk Pralines',
            'sku': 'PRAL-002',
            'category_id': self.category.id,
            'price': '349.50',
            'original_price': '450.00',
            'stock_quantity': 25,
            'description': 'Delicious praline chocolates with raspberry purée.',
            'is_featured': True,
        }

        resp = self.client.post('/api/admin/products/', payload, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        created = resp.json()['product']
        self.assertEqual(created['name'], 'Raspberry Silk Pralines')
        self.assertEqual(created['sku'], 'PRAL-002')
        self.assertEqual(created['price'], '349.50')

        # Check DB
        p = Product.objects.get(sku='PRAL-002')
        self.assertTrue(p.slug.startswith('raspberry-silk-pralines'))
        self.assertTrue(p.is_featured)

    def test_admin_update_and_soft_delete_product(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        patch_resp = self.client.patch(
            f'/api/admin/products/{self.product.id}/',
            {'price': '399.00', 'stock_quantity': 8, 'is_available': False},
            format='json',
        )
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)
        self.product.refresh_from_db()
        self.assertEqual(self.product.price, Decimal('399.00'))
        self.assertEqual(self.product.stock_quantity, 8)
        self.assertFalse(self.product.is_available)

        # Soft delete
        del_resp = self.client.delete(f'/api/admin/products/{self.product.id}/')
        self.assertEqual(del_resp.status_code, status.HTTP_200_OK)
        self.product.refresh_from_db()
        self.assertFalse(self.product.is_active)

    def test_download_bulk_template_csv_and_xlsx(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        # CSV template
        resp_csv = self.client.get('/api/admin/products/template/?format=csv')
        self.assertEqual(resp_csv.status_code, status.HTTP_200_OK)
        self.assertIn('text/csv', resp_csv['Content-Type'])
        self.assertIn('Product Name', resp_csv.content.decode('utf-8'))

        # XLSX template
        resp_xlsx = self.client.get('/api/admin/products/template/?format=xlsx')
        self.assertEqual(resp_xlsx.status_code, status.HTTP_200_OK)
        self.assertIn('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', resp_xlsx['Content-Type'])

    def test_bulk_preview_validates_rows_and_flags_errors(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        csv_content = (
            "Product Name,SKU,Category,Price,Stock Quantity\n"
            "Valid Vanilla Bonbon,VAN-01,Chocolates,199.00,20\n"
            ",MISSING-NAME,Chocolates,150.00,10\n"
            "Negative Price Candy,NEG-01,Chocolates,-50.00,10\n"
            "Duplicate SKU One,DUP-01,Chocolates,120.00,10\n"
            "Duplicate SKU Two,DUP-01,Chocolates,130.00,15\n"
        )
        uploaded = SimpleUploadedFile('test.csv', csv_content.encode('utf-8'), content_type='text/csv')

        resp = self.client.post('/api/admin/products/bulk-preview/', {'file': uploaded}, format='multipart')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        data = resp.json()

        self.assertEqual(data['action'], 'preview')
        self.assertEqual(data['total_rows'], 5)
        self.assertEqual(data['valid_count'], 2)  # Valid Vanilla + First DUP-01
        self.assertEqual(data['invalid_count'], 3)  # Missing name, negative price, duplicate SKU
        self.assertEqual(data['valid_rows'], 2)
        self.assertEqual(data['invalid_rows'], 3)

        invalid_row_entries = [row for row in data['rows'] if not row['is_valid']]
        self.assertEqual(len(invalid_row_entries), 3)
        combined_errors = ' '.join(err for row in invalid_row_entries for err in row['errors'])
        self.assertIn('Product Name is required', combined_errors)
        self.assertIn('Price must be non-negative', combined_errors)
        self.assertIn('Duplicate SKU', combined_errors)

    def test_bulk_import_creates_new_products_atomically(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        csv_content = (
            "Product Name,SKU,Category,Price,Stock Quantity,Description\n"
            "Mint Chocolate Bites,MINT-01,Artisan Confectionery,250.00,40,Crisp mint and rich dark chocolate.\n"
            "Caramel Butter Crisp,CARA-02,Artisan Confectionery,280.00,30,Golden butter toffee with salted caramel.\n"
        )
        uploaded = SimpleUploadedFile('import.csv', csv_content.encode('utf-8'), content_type='text/csv')

        resp = self.client.post('/api/admin/products/bulk-import/', {'file': uploaded}, format='multipart')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        data = resp.json()

        self.assertTrue(data['success'])
        self.assertEqual(data['created_count'], 2)
        self.assertEqual(data['rejected_count'], 0)

        # Verify created in DB
        mint = Product.objects.get(sku='MINT-01')
        self.assertEqual(mint.price, Decimal('250.00'))
        self.assertEqual(mint.category.name, 'Artisan Confectionery')

        cara = Product.objects.get(sku='CARA-02')
        self.assertEqual(cara.stock_quantity, 30)

    def test_bulk_import_with_update_existing_mode(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        # self.product has SKU TRUF-001, price 299.00
        csv_content = (
            "Product Name,SKU,Category,Price,Stock Quantity\n"
            "Dark Hazelnut Truffles Premium,TRUF-001,Handmade Chocolates,349.00,50\n"
        )
        uploaded = SimpleUploadedFile('update.csv', csv_content.encode('utf-8'), content_type='text/csv')

        # First test with update_existing=false (should skip)
        resp_skip = self.client.post('/api/admin/products/bulk-import/?update_existing=false', {'file': uploaded}, format='multipart')
        self.assertEqual(resp_skip.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_skip.json()['skipped_count'], 1)
        self.assertEqual(resp_skip.json()['updated_count'], 0)

        # Now test with update_existing=true
        uploaded.seek(0)
        resp_update = self.client.post('/api/admin/products/bulk-import/?update_existing=true', {'file': uploaded}, format='multipart')
        self.assertEqual(resp_update.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_update.json()['updated_count'], 1)

        self.product.refresh_from_db()
        self.assertEqual(self.product.name, 'Dark Hazelnut Truffles Premium')
        self.assertEqual(self.product.price, Decimal('349.00'))
        self.assertEqual(self.product.stock_quantity, 50)

    def _make_valid_image_bytes(self, fmt: str = 'JPEG') -> bytes:
        buf = io.BytesIO()
        Image.new('RGB', (16, 16), color=(212, 160, 23)).save(buf, format=fmt)
        return buf.getvalue()

    def test_bulk_image_upload_matches_by_sku(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                valid_img = SimpleUploadedFile(
                    'TRUF-001.jpg',
                    self._make_valid_image_bytes('JPEG'),
                    content_type='image/jpeg',
                )
                resp = self.client.post('/api/admin/products/bulk-images/', {'images': [valid_img]}, format='multipart')
                self.assertEqual(resp.status_code, status.HTTP_200_OK)
                data = resp.json()

                self.assertEqual(data['matched_count'], 1)
                self.assertEqual(data['unmatched_count'], 0)
                self.assertEqual(data['rejected_count'], 0)

                img = ProductImage.objects.filter(product=self.product).first()
                self.assertIsNotNone(img)
                self.assertTrue(img.image_url.startswith('/assets/images/products/'))
                self.assertTrue(img.is_primary)

    def test_bulk_image_upload_rejects_invalid_extensions_and_mime_types(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                svg_file = SimpleUploadedFile(
                    'TRUF-001.svg',
                    b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
                    content_type='image/svg+xml',
                )
                resp_ext = self.client.post('/api/admin/products/bulk-images/', {'images': [svg_file]}, format='multipart')
                self.assertEqual(resp_ext.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertEqual(resp_ext.json()['rejected_count'], 1)
                self.assertEqual(ProductImage.objects.filter(product=self.product).count(), 0)

                wrong_mime = SimpleUploadedFile(
                    'TRUF-001.jpg',
                    self._make_valid_image_bytes('JPEG'),
                    content_type='text/plain',
                )
                resp_mime = self.client.post('/api/admin/products/bulk-images/', {'images': [wrong_mime]}, format='multipart')
                self.assertEqual(resp_mime.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertIn('MIME type', resp_mime.json()['error']['message'])
                self.assertEqual(ProductImage.objects.filter(product=self.product).count(), 0)

    def test_bulk_image_upload_rejects_malformed_spoofed_and_oversized_files(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                malformed = SimpleUploadedFile('TRUF-001.jpg', b'fake-image-bytes', content_type='image/jpeg')
                resp_bad = self.client.post('/api/admin/products/bulk-images/', {'images': [malformed]}, format='multipart')
                self.assertEqual(resp_bad.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertEqual(resp_bad.json()['rejected_count'], 1)

                # Extension spoofing: PNG binary named .jpg
                spoofed = SimpleUploadedFile(
                    'TRUF-001.jpg',
                    self._make_valid_image_bytes('PNG'),
                    content_type='image/jpeg',
                )
                resp_spoof = self.client.post('/api/admin/products/bulk-images/', {'images': [spoofed]}, format='multipart')
                self.assertEqual(resp_spoof.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertIn('does not match file extension', resp_spoof.json()['error']['message'])

                # Oversized (> 5 MB)
                oversized_bytes = self._make_valid_image_bytes('JPEG') + (b'\x00' * (5 * 1024 * 1024 + 1024))
                oversized = SimpleUploadedFile('TRUF-001.jpg', oversized_bytes, content_type='image/jpeg')
                resp_big = self.client.post('/api/admin/products/bulk-images/', {'images': [oversized]}, format='multipart')
                self.assertEqual(resp_big.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertIn('5 MB', resp_big.json()['error']['message'])

                # Path traversal filename (URL-encoded traversal via HTTP multipart & direct helper check)
                traversal = SimpleUploadedFile(
                    '..%2F..%2FTRUF-001.jpg',
                    self._make_valid_image_bytes('JPEG'),
                    content_type='image/jpeg',
                )
                resp_trav = self.client.post('/api/admin/products/bulk-images/', {'images': [traversal]}, format='multipart')
                self.assertEqual(resp_trav.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertIn('path traversal', resp_trav.json()['error']['message'].lower())

                from types import SimpleNamespace
                from apps.products.admin_views import _validate_uploaded_image_file
                raw_trav = SimpleNamespace(
                    name='../../etc/passwd.jpg',
                    content_type='image/jpeg',
                    size=len(self._make_valid_image_bytes('JPEG')),
                    seek=lambda pos: None,
                    read=lambda n=-1: self._make_valid_image_bytes('JPEG'),
                )
                _, _, trav_err = _validate_uploaded_image_file(raw_trav)
                self.assertIsNotNone(trav_err)
                self.assertIn('path traversal', trav_err.lower())
                self.assertEqual(ProductImage.objects.filter(product=self.product).count(), 0)

    def test_bulk_image_upload_mixed_batch_rejects_bad_and_saves_valid(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                valid_png = SimpleUploadedFile(
                    'TRUF-001.png',
                    self._make_valid_image_bytes('PNG'),
                    content_type='image/png',
                )
                bad_html = SimpleUploadedFile(
                    'TRUF-001.html',
                    b'<html><script>alert(1)</script></html>',
                    content_type='text/html',
                )
                resp = self.client.post(
                    '/api/admin/products/bulk-images/',
                    {'images': [valid_png, bad_html]},
                    format='multipart',
                )
                self.assertEqual(resp.status_code, status.HTTP_200_OK)
                data = resp.json()
                self.assertEqual(data['matched_count'], 1)
                self.assertEqual(data['rejected_count'], 1)
                self.assertEqual(ProductImage.objects.filter(product=self.product).count(), 1)

    def test_coupon_management_workflow(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        # 1. Create coupon
        resp = self.client.post('/api/admin/coupons/', {
            'code': 'FESTIVE25',
            'description': 'Festive discount 25%',
            'discount_type': 'percentage',
            'discount_value': '25.00',
            'minimum_cart_value': '500.00',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        coupon_id = resp.json()['coupon']['id']

        # 2. List coupons
        resp_list = self.client.get('/api/admin/coupons/?search=FESTIVE')
        self.assertEqual(resp_list.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_list.json()['count'], 1)

        # 3. Toggle inactive
        resp_patch = self.client.patch(f'/api/admin/coupons/{coupon_id}/', {'is_active': False}, format='json')
        self.assertEqual(resp_patch.status_code, status.HTTP_200_OK)
        self.assertFalse(resp_patch.json()['is_active'])

        # 4. Delete coupon
        resp_del = self.client.delete(f'/api/admin/coupons/{coupon_id}/')
        self.assertEqual(resp_del.status_code, status.HTTP_200_OK)

    def test_store_settings_and_pincode_management(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        # 1. Get settings
        resp = self.client.get('/api/admin/store-settings/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIn('store', resp.json())

        # 2. Update store name
        resp_patch = self.client.patch('/api/admin/store-settings/', {
            'name': 'CHOCOCANDY Flagship Boutique',
            'phone_number': '+91 99999 88888',
        }, format='json')
        self.assertEqual(resp_patch.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_patch.json()['store']['name'], 'CHOCOCANDY Flagship Boutique')

        # 3. Add serviceable pincode
        resp_pin = self.client.post('/api/admin/store-settings/pincodes/', {'pincode': '400050'}, format='json')
        self.assertEqual(resp_pin.status_code, status.HTTP_201_CREATED)

        # 4. Delete pincode
        resp_del_pin = self.client.delete('/api/admin/store-settings/pincodes/400050/')
        self.assertEqual(resp_del_pin.status_code, status.HTTP_200_OK)

    def test_customer_management_and_detail(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        # List customers with search
        resp = self.client.get('/api/admin/customers/?search=cust_test')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        results = resp.json()['results']
        self.assertTrue(len(results) >= 1)

        # Get customer detail
        cust_id = self.customer.id
        resp_detail = self.client.get(f'/api/admin/customers/{cust_id}/')
        self.assertEqual(resp_detail.status_code, status.HTTP_200_OK)
        data = resp_detail.json()
        self.assertEqual(data['id'], cust_id)
        self.assertIn('orders', data)

    def test_bulk_image_upload_uses_remote_default_storage_when_configured(self) -> None:
        from unittest.mock import MagicMock, patch

        self.client.force_authenticate(user=self.staff_user)
        remote_storage = MagicMock()
        remote_storage.save.return_value = 'products/dark-hazelnut-truffles_abcd1234.png'
        remote_storage.url.return_value = 'https://media.chococandy.example/products/dark-hazelnut-truffles_abcd1234.png'

        valid_png = SimpleUploadedFile(
            'TRUF-001.png',
            self._make_valid_image_bytes('PNG'),
            content_type='image/png',
        )
        with patch('apps.products.admin_views.default_storage', remote_storage):
            resp = self.client.post('/api/admin/products/bulk-images/', {'images': [valid_png]}, format='multipart')

        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        data = resp.json()
        self.assertEqual(data['matched_count'], 1)
        self.assertEqual(
            data['matched'][0]['image_url'],
            'https://media.chococandy.example/products/dark-hazelnut-truffles_abcd1234.png',
        )
        remote_storage.save.assert_called_once()
        saved_key = remote_storage.save.call_args[0][0]
        self.assertTrue(saved_key.startswith('products/dark-hazelnut-truffles_'))
        self.assertTrue(saved_key.endswith('.png'))
        self.assertNotIn('/assets/', data['matched'][0]['image_url'])


