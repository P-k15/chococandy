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
                self.assertTrue(img.image_url.startswith('/media/products/'))
                self.assertTrue(img.is_primary)
                self.assertTrue(data['matched'][0]['resolved_image_url'].startswith('http://testserver/media/products/'))

                # Verify image can be fetched via Django media routing
                from django.test import RequestFactory
                from config.urls import serve_media
                rf = RequestFactory()
                media_path = img.image_url.removeprefix('/media/')
                fetch_resp = serve_media(rf.get(img.image_url), media_path)
                try:
                    self.assertEqual(fetch_resp.status_code, status.HTTP_200_OK)
                    self.assertEqual(fetch_resp['Content-Type'], 'image/jpeg')
                finally:
                    if hasattr(fetch_resp, 'file_to_stream') and fetch_resp.file_to_stream:
                        fetch_resp.file_to_stream.close()

    def test_bulk_image_upload_demotes_old_primary_and_promotes_new(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        # 1. Existing product with seed primary image
        old_primary = ProductImage.objects.create(
            product=self.product,
            image_url='/assets/images/products/seed-old.jpg',
            is_primary=True,
            display_order=0,
        )

        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                new_img = SimpleUploadedFile(
                    'TRUF-001.jpg',
                    self._make_valid_image_bytes('JPEG'),
                    content_type='image/jpeg',
                )
                resp = self.client.post('/api/admin/products/bulk-images/', {'images': [new_img]}, format='multipart')
                self.assertEqual(resp.status_code, status.HTTP_200_OK)
                data = resp.json()
                self.assertEqual(data['matched_count'], 1)
                self.assertTrue(data['matched'][0]['is_primary'])

                # 2. Verify database records
                old_primary.refresh_from_db()
                self.assertFalse(old_primary.is_primary)
                self.assertEqual(old_primary.display_order, 1)

                new_primary = ProductImage.objects.filter(product=self.product, is_primary=True).first()
                self.assertIsNotNone(new_primary)
                self.assertEqual(new_primary.display_order, 0)
                self.assertTrue(new_primary.image_url.startswith('/media/products/'))

                # 3. Verify public product detail returns the new image as primary_image
                detail_resp = self.client.get(f'/api/products/{self.product.slug}/')
                self.assertEqual(detail_resp.status_code, status.HTTP_200_OK)
                primary_payload = detail_resp.json()['primary_image']
                self.assertEqual(primary_payload['image_url'], new_primary.image_url)
                self.assertTrue(primary_payload['is_primary'])

                # 4. Verify admin list returns the new primary image
                admin_resp = self.client.get(f'/api/admin/products/?search={self.product.sku}')
                self.assertEqual(admin_resp.status_code, status.HTTP_200_OK)
                admin_results = admin_resp.json()['results']
                self.assertEqual(len(admin_results), 1)
                self.assertEqual(admin_results[0]['image_url'], new_primary.image_url)

    def test_bulk_image_upload_secondary_image_with_underscore(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        # Existing product with primary image
        existing_primary = ProductImage.objects.create(
            product=self.product,
            image_url='/media/products/existing-main.jpg',
            is_primary=True,
            display_order=0,
        )

        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                sec_img = SimpleUploadedFile(
                    'TRUF-001_2.png',
                    self._make_valid_image_bytes('PNG'),
                    content_type='image/png',
                )
                resp = self.client.post('/api/admin/products/bulk-images/', {'images': [sec_img]}, format='multipart')
                self.assertEqual(resp.status_code, status.HTTP_200_OK)
                data = resp.json()
                self.assertEqual(data['matched_count'], 1)
                self.assertFalse(data['matched'][0]['is_primary'])

                # Primary remains unchanged
                existing_primary.refresh_from_db()
                self.assertTrue(existing_primary.is_primary)
                self.assertEqual(existing_primary.display_order, 0)

                # Secondary was added
                sec_record = ProductImage.objects.filter(product=self.product, is_primary=False).first()
                self.assertIsNotNone(sec_record)
                self.assertTrue(sec_record.image_url.startswith('/media/products/'))
                self.assertEqual(sec_record.display_order, 1)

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

    def test_product_deletion_workflow_and_vendor_list_exclusion(self) -> None:
        self.client.force_authenticate(user=self.staff_user)

        # 1. Create a test product
        test_prod = Product.objects.create(
            name='Blueberry Bliss Truffles',
            slug='blueberry-bliss-truffles',
            sku='BERRY-999',
            category=self.category,
            price=Decimal('199.00'),
            stock_quantity=10,
            is_available=True,
            is_active=True,
        )

        # 2. Verify it appears in the vendor product list
        vendor_resp_before = self.client.get('/api/admin/products/')
        self.assertEqual(vendor_resp_before.status_code, status.HTTP_200_OK)
        count_before = vendor_resp_before.json()['count']
        ids_before = [p['id'] for p in vendor_resp_before.json()['results']]
        self.assertIn(str(test_prod.id), ids_before)

        # 3. Verify it appears in the public storefront listing
        storefront_resp_before = self.client.get('/api/products/')
        self.assertEqual(storefront_resp_before.status_code, status.HTTP_200_OK)
        sf_slugs_before = [p['slug'] for p in storefront_resp_before.json()['results']]
        self.assertIn('blueberry-bliss-truffles', sf_slugs_before)

        # 4. Perform deletion
        del_resp = self.client.delete(f'/api/admin/products/{test_prod.id}/')
        self.assertEqual(del_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(del_resp.json().get('success'))
        self.assertIn('deleted successfully', del_resp.json().get('message', '').lower())

        # 5. Verify the product disappears from the vendor product list
        vendor_resp_after = self.client.get('/api/admin/products/')
        self.assertEqual(vendor_resp_after.status_code, status.HTTP_200_OK)
        ids_after = [p['id'] for p in vendor_resp_after.json()['results']]
        self.assertNotIn(str(test_prod.id), ids_after)
        self.assertEqual(vendor_resp_after.json()['count'], count_before - 1)

        # 6. Verify page refresh / subsequent query continues to exclude it
        vendor_refresh = self.client.get('/api/admin/products/?page=1&page_size=15')
        self.assertEqual(vendor_refresh.status_code, status.HTTP_200_OK)
        self.assertNotIn(str(test_prod.id), [p['id'] for p in vendor_refresh.json()['results']])

        # 7. Verify it disappears from public storefront
        storefront_resp_after = self.client.get('/api/products/')
        self.assertEqual(storefront_resp_after.status_code, status.HTTP_200_OK)
        sf_slugs_after = [p['slug'] for p in storefront_resp_after.json()['results']]
        self.assertNotIn('blueberry-bliss-truffles', sf_slugs_after)

        # 8. Verify unrelated active products remain unaffected
        self.assertIn(str(self.product.id), ids_after)
        self.assertIn('dark-hazelnut-truffles', sf_slugs_after)

    def test_product_deletion_preserves_historical_orders(self) -> None:
        from apps.orders.models import Order, OrderItem, OrderStatus
        from apps.stores.models import Store

        self.client.force_authenticate(user=self.staff_user)

        store = Store.objects.create(
            name='CHOCOCANDY Test Store',
            slug='chococandy-test-store',
            city='Davangere',
            pincode='577001',
            is_active=True,
        )

        ordered_prod = Product.objects.create(
            name='Royal Praline Box',
            slug='royal-praline-box',
            sku='PRAL-ROYAL',
            category=self.category,
            price=Decimal('599.00'),
            stock_quantity=5,
            is_available=True,
            is_active=True,
        )

        order = Order.objects.create(
            order_number='ORD-HIST-001',
            user=self.customer,
            store=store,
            subtotal=Decimal('599.00'),
            shipping_charge=Decimal('0.00'),
            discount_amount=Decimal('0.00'),
            total_amount=Decimal('599.00'),
            order_status=OrderStatus.DELIVERED,
        )

        item = OrderItem.objects.create(
            order=order,
            product=ordered_prod,
            product_name='Royal Praline Box',
            product_slug='royal-praline-box',
            product_sku='PRAL-ROYAL',
            quantity=1,
            unit_price=Decimal('599.00'),
            total_price=Decimal('599.00'),
        )

        # Delete product
        del_resp = self.client.delete(f'/api/admin/products/{ordered_prod.id}/')
        self.assertEqual(del_resp.status_code, status.HTTP_200_OK)

        # Verify historical order data is completely preserved
        order.refresh_from_db()
        item.refresh_from_db()
        self.assertEqual(order.subtotal, Decimal('599.00'))
        self.assertEqual(order.total_amount, Decimal('599.00'))
        self.assertEqual(item.product_name, 'Royal Praline Box')
        self.assertEqual(item.product_sku, 'PRAL-ROYAL')
        self.assertEqual(item.unit_price, Decimal('599.00'))
        self.assertEqual(item.total_price, Decimal('599.00'))

    def test_product_deletion_security_and_error_handling(self) -> None:
        nonexistent_id = uuid.uuid4()

        # Unauthenticated deletion fails with 401
        resp_unauth = self.client.delete(f'/api/admin/products/{self.product.id}/')
        self.assertEqual(resp_unauth.status_code, status.HTTP_401_UNAUTHORIZED)

        # Customer deletion fails with 403
        self.client.force_authenticate(user=self.customer)
        resp_forbidden = self.client.delete(f'/api/admin/products/{self.product.id}/')
        self.assertEqual(resp_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Nonexistent product deletion fails with 404
        self.client.force_authenticate(user=self.staff_user)
        resp_notfound = self.client.delete(f'/api/admin/products/{nonexistent_id}/')
        self.assertEqual(resp_notfound.status_code, status.HTTP_404_NOT_FOUND)
        self.assertIn('not found', resp_notfound.json()['error']['message'].lower())


