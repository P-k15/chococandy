"""Comprehensive test suite for PostgreSQL-backed product image storage and streaming."""
import hashlib
import io
import uuid
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from PIL import Image
from rest_framework import status
from rest_framework.test import APIClient

from apps.categories.models import Category
from apps.products.models import Product, ProductImage, StoredImage
from apps.products.storage import DatabaseStorage

User = get_user_model()


class DatabaseImageStorageTests(TestCase):
    """Test suite covering PostgreSQL binary storage, DatabaseStorage backend, and streaming endpoints."""

    def setUp(self) -> None:
        self.client = APIClient()
        self.staff_user = User.objects.create_user(
            username='db_img_admin',
            email='admin@chococandy.test',
            password='AdminPassword#123!',
            is_staff=True,
            is_superuser=True,
        )
        self.customer = User.objects.create_user(
            username='db_img_cust',
            email='cust@chococandy.test',
            password='CustomerPassword#123!',
            is_staff=False,
        )
        self.category = Category.objects.create(
            name='Handmade Truffles',
            slug='handmade-truffles',
            is_active=True,
        )
        self.product = Product.objects.create(
            name='Roasted Almond Truffles',
            slug='roasted-almond-truffles',
            sku='ALM-001',
            category=self.category,
            price=Decimal('199.00'),
            stock_quantity=50,
            is_available=True,
            is_active=True,
        )

    def _generate_image_bytes(self, color=(120, 40, 80), format='PNG', size=(80, 80)) -> bytes:
        img = Image.new('RGB', size, color=color)
        buf = io.BytesIO()
        img.save(buf, format=format)
        return buf.getvalue()

    def test_save_image_binary_to_database(self) -> None:
        """Verify binary data, MIME type, size, and sha256 checksum are stored in StoredImage."""
        raw_bytes = self._generate_image_bytes(color=(200, 100, 50), format='JPEG')
        sha = hashlib.sha256(raw_bytes).hexdigest()

        stored = StoredImage.objects.create(
            filename='almond_truffle.jpg',
            content_type='image/jpeg',
            size_bytes=len(raw_bytes),
            data=raw_bytes,
            sha256=sha,
        )

        self.assertIsNotNone(stored.id)
        self.assertEqual(stored.filename, 'almond_truffle.jpg')
        self.assertEqual(stored.content_type, 'image/jpeg')
        self.assertEqual(stored.size_bytes, len(raw_bytes))
        self.assertEqual(stored.sha256, sha)
        self.assertEqual(bytes(stored.data), raw_bytes)
        self.assertTrue(stored.url.startswith(f'/api/products/images/{stored.id}/'))

    def test_read_and_stream_stored_image(self) -> None:
        """Verify public streaming endpoint serves stored binary with correct headers."""
        raw_bytes = self._generate_image_bytes(color=(50, 150, 200), format='PNG')
        sha = hashlib.sha256(raw_bytes).hexdigest()

        stored = StoredImage.objects.create(
            filename='blue_box.png',
            content_type='image/png',
            size_bytes=len(raw_bytes),
            data=raw_bytes,
            sha256=sha,
        )

        # Anonymous request without auth
        response = self.client.get(stored.url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response['Content-Type'], 'image/png')
        self.assertEqual(response['Content-Length'], str(len(raw_bytes)))
        self.assertEqual(response['ETag'], f'"{sha}"')
        self.assertIn('public', response['Cache-Control'])
        self.assertEqual(b''.join(response.streaming_content), raw_bytes)

    def test_etag_conditional_get_returns_304(self) -> None:
        """Verify conditional GET with matching If-None-Match returns HTTP 304 Not Modified."""
        raw_bytes = self._generate_image_bytes(format='PNG')
        sha = hashlib.sha256(raw_bytes).hexdigest()

        stored = StoredImage.objects.create(
            filename='cached_asset.png',
            content_type='image/png',
            size_bytes=len(raw_bytes),
            data=raw_bytes,
            sha256=sha,
        )

        response = self.client.get(stored.url, HTTP_IF_NONE_MATCH=f'"{sha}"')
        self.assertEqual(response.status_code, status.HTTP_304_NOT_MODIFIED)

    def test_database_storage_backend_save_and_url(self) -> None:
        """Verify custom DatabaseStorage backend saves to StoredImage and generates URL."""
        storage = DatabaseStorage()
        raw_bytes = self._generate_image_bytes(color=(90, 180, 70), format='PNG')

        saved_name = storage.save('products/spring_treats.png', ContentFile(raw_bytes))
        self.assertTrue(saved_name.startswith('db-images/'))

        stored_img = StoredImage.objects.filter(filename='spring_treats.png').first()
        self.assertIsNotNone(stored_img)
        self.assertEqual(bytes(stored_img.data), raw_bytes)

        url = storage.url(saved_name)
        self.assertEqual(url, f'/api/products/images/{stored_img.id}/spring_treats.png')
        self.assertTrue(storage.exists('spring_treats.png'))
        self.assertEqual(storage.size('spring_treats.png'), len(raw_bytes))

    def test_database_storage_deduplication(self) -> None:
        """Verify uploading identical image bytes reuses existing StoredImage row."""
        storage = DatabaseStorage()
        raw_bytes = self._generate_image_bytes(color=(10, 20, 30), format='PNG')

        name1 = storage.save('products/duplicate_a.png', ContentFile(raw_bytes))
        name2 = storage.save('products/duplicate_b.png', ContentFile(raw_bytes))

        # Both should point to the same stored image ID
        id1 = name1.split('/')[1]
        id2 = name2.split('/')[1]
        self.assertEqual(id1, id2)
        self.assertEqual(StoredImage.objects.filter(sha256=hashlib.sha256(raw_bytes).hexdigest()).count(), 1)

    @override_settings(
        STORAGES={
            'default': {'BACKEND': 'apps.products.storage.DatabaseStorage'},
            'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'},
        }
    )
    def test_bulk_image_upload_persists_to_database(self) -> None:
        """Verify vendor bulk upload saves into PostgreSQL and links StoredImage to ProductImage."""
        self.client.force_authenticate(user=self.staff_user)
        raw_bytes = self._generate_image_bytes(color=(220, 40, 140), format='PNG')

        uploaded_file = SimpleUploadedFile(
            'ALM-001.png',
            raw_bytes,
            content_type='image/png',
        )

        response = self.client.post(
            '/api/admin/products/bulk-images/',
            {'images': [uploaded_file]},
            format='multipart',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertEqual(data['matched_count'], 1)

        served_url = data['matched'][0]['image_url']
        self.assertTrue(served_url.startswith('/api/products/images/'))

        # Check DB records
        self.product.refresh_from_db()
        p_img = self.product.images.first()
        self.assertIsNotNone(p_img)
        self.assertEqual(p_img.image_url, served_url)
        self.assertIsNotNone(p_img.stored_image)
        self.assertEqual(bytes(p_img.stored_image.data), raw_bytes)

        # Test anonymous public access to the served URL
        anon_client = APIClient()
        fetch_resp = anon_client.get(served_url)
        self.assertEqual(fetch_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(b''.join(fetch_resp.streaming_content), raw_bytes)

    def test_public_image_retrieval_does_not_require_auth(self) -> None:
        """Storefront visitors can view images without logging in."""
        raw_bytes = self._generate_image_bytes(format='JPEG')
        stored = StoredImage.objects.create(
            filename='public_banner.jpg',
            content_type='image/jpeg',
            size_bytes=len(raw_bytes),
            data=raw_bytes,
        )

        anon_client = APIClient()
        response = anon_client.get(f'/api/products/images/{stored.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_invalid_image_rejected_on_upload(self) -> None:
        """Non-image spoofed text files are rejected with HTTP 400."""
        self.client.force_authenticate(user=self.staff_user)
        fake_file = SimpleUploadedFile(
            'ALM-001.png',
            b'NOT_A_REAL_IMAGE_DATA_SPOOFED',
            content_type='image/png',
        )

        response = self.client.post(
            '/api/admin/products/bulk-images/',
            {'images': [fake_file]},
            format='multipart',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        data = response.json()
        self.assertEqual(data['rejected_count'], 1)
        self.assertEqual(data['matched_count'], 0)

    def test_permission_enforcement_for_uploads(self) -> None:
        """Regular customers cannot access administrative image upload endpoints."""
        self.client.force_authenticate(user=self.customer)
        raw_bytes = self._generate_image_bytes()
        valid_file = SimpleUploadedFile('test.png', raw_bytes, content_type='image/png')

        resp_bulk = self.client.post('/api/admin/products/bulk-images/', {'images': [valid_file]}, format='multipart')
        self.assertEqual(resp_bulk.status_code, status.HTTP_403_FORBIDDEN)

        resp_cat = self.client.post('/api/admin/categories/upload-image/', {'image': valid_file}, format='multipart')
        self.assertEqual(resp_cat.status_code, status.HTTP_403_FORBIDDEN)

    def test_product_image_replacement_and_deletion(self) -> None:
        """Verify image replacement updates the link and product deletion cascades cleanly."""
        raw_bytes_1 = self._generate_image_bytes(color=(100, 100, 100))
        raw_bytes_2 = self._generate_image_bytes(color=(200, 200, 200))

        img1 = StoredImage.objects.create(filename='v1.png', content_type='image/png', data=raw_bytes_1, size_bytes=len(raw_bytes_1))
        img2 = StoredImage.objects.create(filename='v2.png', content_type='image/png', data=raw_bytes_2, size_bytes=len(raw_bytes_2))

        p_img = ProductImage.objects.create(
            product=self.product,
            image_url=img1.url,
            stored_image=img1,
            is_primary=True,
        )

        # Replace with v2
        p_img.image_url = img2.url
        p_img.stored_image = img2
        p_img.save()

        self.product.refresh_from_db()
        self.assertEqual(self.product.images.first().stored_image, img2)

        # Deleting the product does not delete StoredImage records
        self.product.delete()
        self.assertTrue(StoredImage.objects.filter(id=img1.id).exists())
        self.assertTrue(StoredImage.objects.filter(id=img2.id).exists())

    def test_fresh_application_instance_retrieval(self) -> None:
        """Verify stored images can be retrieved in a fresh request context with clean connection."""
        raw_bytes = self._generate_image_bytes(color=(77, 88, 99))
        stored = StoredImage.objects.create(
            filename='reboot_test.png',
            content_type='image/png',
            size_bytes=len(raw_bytes),
            data=raw_bytes,
        )

        # Simulate independent client querying the URL
        new_client = APIClient()
        res = new_client.get(f'/api/products/images/{stored.id}/{stored.filename}')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(b''.join(res.streaming_content), raw_bytes)
