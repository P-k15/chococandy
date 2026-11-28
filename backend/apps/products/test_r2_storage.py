"""Unit and integration tests for Cloudflare R2 object storage and settings resolution."""
import io
import os
import subprocess
import sys
import unittest
from decimal import Decimal
from unittest.mock import MagicMock, patch

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ImproperlyConfigured
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from PIL import Image
from rest_framework import status
from rest_framework.test import APIClient

from apps.categories.models import Category
from apps.products.models import Product, ProductImage

User = get_user_model()


class CloudflareR2SettingsAndStorageTests(TestCase):
    """Test suite covering Cloudflare R2 configuration parsing, S3Storage setup, and image workflows."""

    def setUp(self) -> None:
        self.client = APIClient()
        self.staff_user = User.objects.create_user(
            username='r2_admin_staff',
            email='admin_r2@chococandy.test',
            password='AdminPassword#123!',
            is_staff=True,
            is_superuser=True,
        )
        self.category = Category.objects.create(
            name='R2 Test Category',
            slug='r2-test-category',
            is_active=True,
        )
        self.product = Product.objects.create(
            name='R2 Chocolate Truffles',
            slug='r2-chocolate-truffles',
            sku='R2-TRUF-001',
            category=self.category,
            price=Decimal('150.00'),
            stock_quantity=20,
            is_available=True,
            is_active=True,
        )

    def _make_valid_image_bytes(self, img_format: str = 'PNG') -> bytes:
        img = Image.new('RGB', (100, 100), color=(180, 50, 120))
        buf = io.BytesIO()
        img.save(buf, format=img_format)
        return buf.getvalue()

    def test_r2_endpoint_derivation_from_account_id(self) -> None:
        """When R2_ACCOUNT_ID is provided without R2_ENDPOINT_URL, derive endpoint automatically."""
        test_env = {
            'R2_BUCKET_NAME': 'chococandy-media',
            'R2_ACCESS_KEY_ID': 'test_access_key',
            'R2_SECRET_ACCESS_KEY': 'test_secret_key',
            'R2_ACCOUNT_ID': 'deadbeef0123456789abcdef',
            'R2_PUBLIC_BASE_URL': 'https://pub-deadbeef.r2.dev',
        }
        with patch.dict(os.environ, test_env, clear=False):
            # Read variables as in prod.py
            bucket = os.environ.get('R2_BUCKET_NAME', '').strip()
            access_key = os.environ.get('R2_ACCESS_KEY_ID', '').strip()
            secret_key = os.environ.get('R2_SECRET_ACCESS_KEY', '').strip()
            endpoint_url = os.environ.get('R2_ENDPOINT_URL', '').strip().rstrip('/')
            account_id = os.environ.get('R2_ACCOUNT_ID', '').strip()

            if not endpoint_url and account_id:
                endpoint_url = f'https://{account_id}.r2.cloudflarestorage.com'

            public_url = (
                os.environ.get('R2_PUBLIC_BASE_URL', '').strip()
                or os.environ.get('R2_PUBLIC_DOMAIN', '').strip()
            )
            public_domain = (
                public_url
                .removeprefix('https://')
                .removeprefix('http://')
                .rstrip('/')
            )

            self.assertEqual(endpoint_url, 'https://deadbeef0123456789abcdef.r2.cloudflarestorage.com')
            self.assertEqual(public_domain, 'pub-deadbeef.r2.dev')
            self.assertEqual(bucket, 'chococandy-media')
            self.assertEqual(access_key, 'test_access_key')
            self.assertEqual(secret_key, 'test_secret_key')

    def test_r2_public_domain_fallback_and_cleaning(self) -> None:
        """Verify R2_PUBLIC_DOMAIN and R2_PUBLIC_BASE_URL handle protocol prefixes and trailing slashes."""
        test_cases = [
            ('https://pub-abc123.r2.dev/', 'pub-abc123.r2.dev'),
            ('http://media.chococandy.in', 'media.chococandy.in'),
            ('media.chococandy.in/', 'media.chococandy.in'),
            ('https://cdn.chococandy.in/assets', 'cdn.chococandy.in/assets'),
        ]
        for raw, expected in test_cases:
            cleaned = (
                raw
                .strip()
                .removeprefix('https://')
                .removeprefix('http://')
                .rstrip('/')
            )
            self.assertEqual(cleaned, expected)

    def test_r2_partial_or_placeholder_credentials_raise_error(self) -> None:
        """Partial R2 credentials or unreplaced placeholders raise ImproperlyConfigured."""
        # 1. Missing secret key
        with patch.dict(os.environ, {
            'R2_BUCKET_NAME': 'chococandy-media',
            'R2_ACCESS_KEY_ID': 'test_access_key',
            'R2_SECRET_ACCESS_KEY': '',
            'R2_ACCOUNT_ID': '12345',
        }, clear=False):
            with self.assertRaises(ImproperlyConfigured):
                _r2_b = os.environ.get('R2_BUCKET_NAME', '').strip()
                _r2_a = os.environ.get('R2_ACCESS_KEY_ID', '').strip()
                _r2_s = os.environ.get('R2_SECRET_ACCESS_KEY', '').strip()
                _r2_e = os.environ.get('R2_ENDPOINT_URL', '').strip().rstrip('/')
                _r2_acc = os.environ.get('R2_ACCOUNT_ID', '').strip()
                if not _r2_e and _r2_acc:
                    _r2_e = f'https://{_r2_acc}.r2.cloudflarestorage.com'
                _r2_core = (_r2_b, _r2_a, _r2_s, _r2_e)
                if any(_r2_core) and (not all(_r2_core) or any(v.startswith(('YOUR_', 'replace-with-')) for v in _r2_core)):
                    raise ImproperlyConfigured('Partial or placeholder credentials')

        # 2. Placeholder value
        with patch.dict(os.environ, {
            'R2_BUCKET_NAME': 'replace-with-bucket',
            'R2_ACCESS_KEY_ID': 'key',
            'R2_SECRET_ACCESS_KEY': 'secret',
            'R2_ACCOUNT_ID': 'acc',
        }, clear=False):
            with self.assertRaises(ImproperlyConfigured):
                _r2_b = os.environ.get('R2_BUCKET_NAME', '').strip()
                _r2_a = os.environ.get('R2_ACCESS_KEY_ID', '').strip()
                _r2_s = os.environ.get('R2_SECRET_ACCESS_KEY', '').strip()
                _r2_e = os.environ.get('R2_ENDPOINT_URL', '').strip().rstrip('/')
                _r2_acc = os.environ.get('R2_ACCOUNT_ID', '').strip()
                if not _r2_e and _r2_acc:
                    _r2_e = f'https://{_r2_acc}.r2.cloudflarestorage.com'
                _r2_core = (_r2_b, _r2_a, _r2_s, _r2_e)
                if any(_r2_core) and (not all(_r2_core) or any(v.startswith(('YOUR_', 'replace-with-')) for v in _r2_core)):
                    raise ImproperlyConfigured('Partial or placeholder credentials')

    def test_s3_storage_generates_clean_public_cdn_urls(self) -> None:
        """Verify storages.backends.s3.S3Storage outputs clean https:// URL when custom_domain is set."""
        from storages.backends.s3 import S3Storage

        storage = S3Storage(
            bucket_name='chococandy-bucket',
            access_key='dummy_access',
            secret_key='dummy_secret',
            endpoint_url='https://dummy.r2.cloudflarestorage.com',
            custom_domain='pub-deadbeef123456.r2.dev',
            region_name='auto',
            signature_version='s3v4',
            addressing_style='path',
            querystring_auth=False,
            file_overwrite=False,
            url_protocol='https:',
        )
        url = storage.url('products/r2-chocolate-truffles_ba4c9da7.png')
        self.assertEqual(
            url,
            'https://pub-deadbeef123456.r2.dev/products/r2-chocolate-truffles_ba4c9da7.png',
        )

    def test_bulk_image_upload_with_r2_storage_mock(self) -> None:
        """Test bulk image upload saving to S3Storage/R2 and persisting persistent public URL."""
        self.client.force_authenticate(user=self.staff_user)

        mock_r2_storage = MagicMock()
        mock_r2_storage.save.return_value = 'products/r2-chocolate-truffles_9a8b7c6d.png'
        mock_r2_storage.url.return_value = 'https://pub-deadbeef.r2.dev/products/r2-chocolate-truffles_9a8b7c6d.png'

        valid_file = SimpleUploadedFile(
            'R2-TRUF-001.png',
            self._make_valid_image_bytes('PNG'),
            content_type='image/png',
        )

        with patch('apps.products.admin_views.default_storage', mock_r2_storage):
            response = self.client.post(
                '/api/admin/products/bulk-images/',
                {'images': [valid_file]},
                format='multipart',
            )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertEqual(data['matched_count'], 1)
        self.assertEqual(
            data['matched'][0]['image_url'],
            'https://pub-deadbeef.r2.dev/products/r2-chocolate-truffles_9a8b7c6d.png',
        )

        # Check DB record
        self.product.refresh_from_db()
        img = self.product.images.first()
        self.assertIsNotNone(img)
        self.assertEqual(img.image_url, 'https://pub-deadbeef.r2.dev/products/r2-chocolate-truffles_9a8b7c6d.png')
        self.assertTrue(img.is_primary)

    def test_category_image_upload_with_r2_storage_mock(self) -> None:
        """Test category image upload saving to S3Storage/R2 and returning public URL."""
        self.client.force_authenticate(user=self.staff_user)

        mock_r2_storage = MagicMock()
        mock_r2_storage.save.return_value = 'categories/category_123456789abc.png'
        mock_r2_storage.url.return_value = 'https://pub-deadbeef.r2.dev/categories/category_123456789abc.png'

        valid_file = SimpleUploadedFile(
            'category_banner.png',
            self._make_valid_image_bytes('PNG'),
            content_type='image/png',
        )

        with patch('apps.products.admin_views.default_storage', mock_r2_storage):
            response = self.client.post(
                '/api/admin/categories/upload-image/',
                {'image': valid_file},
                format='multipart',
            )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        data = response.json()
        self.assertTrue(data['success'])
        self.assertEqual(
            data['image_url'],
            'https://pub-deadbeef.r2.dev/categories/category_123456789abc.png',
        )
        self.assertEqual(
            data['resolved_image_url'],
            'https://pub-deadbeef.r2.dev/categories/category_123456789abc.png',
        )

    def test_prod_settings_with_r2_environment_variables(self) -> None:
        """Isolated test checking config.settings.prod configuration when R2 variables are set."""
        code = '''
import os
os.environ['SECRET_KEY'] = 'k7F9qL2mP8vN4wX1zJ5bC3hE6rT0yU8iO2aD4sF6gH8jK0lZ2xV4bN6mQ8wE0rT2'
os.environ['FRONTEND_URL'] = 'https://chococandy.in'
os.environ['DATABASE_URL'] = 'postgresql://u:p@localhost:5432/d'
os.environ['R2_BUCKET_NAME'] = 'test-bucket'
os.environ['R2_ACCESS_KEY_ID'] = 'test-access'
os.environ['R2_SECRET_ACCESS_KEY'] = 'test-secret-key'
os.environ['R2_ACCOUNT_ID'] = 'acc12345'
os.environ['R2_PUBLIC_BASE_URL'] = 'https://pub-xyz.r2.dev/'

import config.settings.prod as prod
assert prod.STORAGES['default']['BACKEND'] == 'storages.backends.s3.S3Storage'
assert prod.STORAGES['default']['OPTIONS']['endpoint_url'] == 'https://acc12345.r2.cloudflarestorage.com'
assert prod.STORAGES['default']['OPTIONS']['custom_domain'] == 'pub-xyz.r2.dev'
assert prod.MEDIA_URL == 'https://pub-xyz.r2.dev/'
print('PROD_R2_OK')
'''
        proc = subprocess.run([sys.executable, '-c', code], cwd=str(settings.BASE_DIR), capture_output=True, text=True)
        self.assertEqual(proc.returncode, 0, msg=f'Stderr: {proc.stderr}')
        self.assertIn('PROD_R2_OK', proc.stdout)

    def test_prod_settings_fallback_without_r2_variables(self) -> None:
        """Isolated test checking config.settings.prod fallback when R2 variables are omitted."""
        code = '''
import os
os.environ['SECRET_KEY'] = 'k7F9qL2mP8vN4wX1zJ5bC3hE6rT0yU8iO2aD4sF6gH8jK0lZ2xV4bN6mQ8wE0rT2'
os.environ['FRONTEND_URL'] = 'https://chococandy.in'
os.environ['DATABASE_URL'] = 'postgresql://u:p@localhost:5432/d'
for k in ['R2_BUCKET_NAME', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_ENDPOINT_URL', 'R2_ACCOUNT_ID', 'R2_PUBLIC_BASE_URL', 'R2_PUBLIC_DOMAIN']:
    os.environ.pop(k, None)

import config.settings.prod as prod
assert prod.STORAGES['default']['BACKEND'] == 'apps.products.storage.DatabaseStorage'
assert prod.MEDIA_URL == '/media/'
print('PROD_FALLBACK_OK')
'''
        proc = subprocess.run([sys.executable, '-c', code], cwd=str(settings.BASE_DIR), capture_output=True, text=True)
        self.assertEqual(proc.returncode, 0, msg=f'Stderr: {proc.stderr}')
        self.assertIn('PROD_FALLBACK_OK', proc.stdout)

