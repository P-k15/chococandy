"""Tests for Category hierarchy, slug uniqueness, self-parent prevention, and Category APIs."""
from decimal import Decimal
import io
from PIL import Image

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import IntegrityError, transaction
from django.test import TestCase
from rest_framework.test import APIClient

from apps.products.models import Product

from .models import Category


class CategoryModelTests(TestCase):
    def test_category_creation_and_hierarchy(self) -> None:
        parent = Category.objects.create(
            id=12,
            name='Balloons Metallic',
            slug='balloons-metallic',
            display_order=1,
        )
        child = Category.objects.create(
            name='Gold Metallic',
            slug='gold-metallic',
            parent=parent,
            description=None,
            image_url=None,
            display_order=2,
        )
        self.assertEqual(parent.id, 12)
        self.assertIn(child, parent.children.all())
        self.assertIsNone(child.description)
        self.assertIsNone(child.image_url)

    def test_unique_slug_constraint(self) -> None:
        Category.objects.create(name='Candles', slug='candles')
        with self.assertRaises(IntegrityError), transaction.atomic():
            Category.objects.create(name='More Candles', slug='candles')

    def test_cannot_be_own_parent(self) -> None:
        category = Category.objects.create(name='Banners', slug='banners')
        category.parent = category
        with self.assertRaises(ValidationError):
            category.full_clean()
        with self.assertRaises(IntegrityError), transaction.atomic():
            category.save()


class CategoryApiTests(TestCase):
    def setUp(self) -> None:
        self.client = APIClient()
        self.root = Category.objects.create(
            id=12,
            name='Balloons Metallic',
            slug='balloons-metallic',
            image_url='/assets/images/categories/6a80ad977b36a.jpeg',
            display_order=1,
            is_active=True,
        )
        self.child = Category.objects.create(
            id=99,
            name='Gold Balloons',
            slug='gold-balloons',
            parent=self.root,
            display_order=2,
            is_active=True,
        )
        self.inactive_cat = Category.objects.create(
            id=100,
            name='Archived Category',
            slug='archived-category',
            parent=self.root,
            display_order=3,
            is_active=False,
        )
        self.active_prod = Product.objects.create(
            external_id=200,
            name='Silver Metallic Balloons',
            slug='silver-metallic-balloons',
            category=self.root,
            price=Decimal('49.00'),
            is_active=True,
        )
        self.inactive_prod = Product.objects.create(
            external_id=201,
            name='Hidden Inactive Balloon',
            slug='hidden-inactive-balloon',
            category=self.root,
            price=Decimal('29.00'),
            is_active=False,
        )

    def test_list_categories_parent_filters_and_inactive_exclusion(self) -> None:
        resp = self.client.get('/api/categories/')
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data['count'], 2)
        slugs = [item['slug'] for item in data['results']]
        self.assertEqual(slugs, ['balloons-metallic', 'gold-balloons'])
        self.assertNotIn('archived-category', slugs)
        self.assertEqual(data['results'][0]['product_count'], 1)
        self.assertEqual(data['results'][0]['resolved_image_url'], 'http://testserver/assets/images/categories/6a80ad977b36a.jpeg')

        root_only = self.client.get('/api/categories/?parent=root').json()
        self.assertEqual([item['slug'] for item in root_only['results']], ['balloons-metallic'])

        child_by_id = self.client.get('/api/categories/?parent=12').json()
        self.assertEqual([item['slug'] for item in child_by_id['results']], ['gold-balloons'])

        child_by_slug = self.client.get('/api/categories/?parent=balloons-metallic').json()
        self.assertEqual([item['slug'] for item in child_by_slug['results']], ['gold-balloons'])

        invalid_parent = self.client.get('/api/categories/?parent=')
        self.assertEqual(invalid_parent.status_code, 400)

    def test_category_detail_children_unknown_and_inactive_404(self) -> None:
        detail = self.client.get('/api/categories/balloons-metallic/')
        self.assertEqual(detail.status_code, 200)
        payload = detail.json()
        self.assertEqual(payload['id'], 12)
        self.assertEqual([c['slug'] for c in payload['children']], ['gold-balloons'])

        self.assertEqual(self.client.get('/api/categories/archived-category/').status_code, 404)
        self.assertEqual(self.client.get('/api/categories/nonexistent/').status_code, 404)

    def test_category_products_pagination_and_public_read_only(self) -> None:
        resp = self.client.get('/api/categories/balloons-metallic/products/')
        self.assertEqual(resp.status_code, 200)
        payload = resp.json()
        self.assertEqual(payload['count'], 1)
        self.assertEqual(payload['results'][0]['slug'], 'silver-metallic-balloons')

        self.assertEqual(self.client.get('/api/categories/archived-category/products/').status_code, 404)
        self.assertEqual(self.client.post('/api/categories/', {'name': 'Blocked'}, format='json').status_code, 405)


User = get_user_model()


class CategoryAdminApiTests(TestCase):
    def setUp(self) -> None:
        self.client = APIClient()
        self.admin_user = User.objects.create_user(
            username='admin_cat',
            email='admin_cat@chococandy.test',
            password='AdminPassword123!',
            is_staff=True,
            is_active=True,
        )
        self.customer_user = User.objects.create_user(
            username='cust_cat',
            email='cust_cat@chococandy.test',
            password='CustPassword123!',
            is_staff=False,
            is_active=True,
        )
        self.cat1 = Category.objects.create(
            name='Chocolate Hampers',
            slug='chocolate-hampers',
            description='Festive luxury gift hampers',
            is_active=True,
            display_order=1,
        )
        self.cat2 = Category.objects.create(
            name='Birthday Candles',
            slug='birthday-candles',
            description='Sparklers and number candles',
            is_active=False,
            display_order=2,
        )
        self.prod1 = Product.objects.create(
            name='Grand Celebration Hamper',
            slug='grand-celebration-hamper',
            category=self.cat1,
            price=Decimal('599.00'),
            is_active=True,
        )

    def test_permission_guard_unauthorized_users_rejected(self) -> None:
        # Anonymous user
        resp = self.client.get('/api/admin/categories/')
        self.assertEqual(resp.status_code, 401)

        # Customer user without staff permissions
        self.client.force_authenticate(user=self.customer_user)
        resp = self.client.get('/api/admin/categories/')
        self.assertEqual(resp.status_code, 403)

        resp = self.client.post('/api/admin/categories/', {'name': 'Unauthorized'}, format='json')
        self.assertEqual(resp.status_code, 403)

    def test_admin_list_categories_with_search_and_filters(self) -> None:
        self.client.force_authenticate(user=self.admin_user)
        resp = self.client.get('/api/admin/categories/')
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertGreaterEqual(data['count'], 2)

        # Search by name
        search_resp = self.client.get('/api/admin/categories/?search=hampers')
        self.assertEqual(search_resp.status_code, 200)
        search_data = search_resp.json()
        self.assertEqual(search_data['count'], 1)
        self.assertEqual(search_data['results'][0]['name'], 'Chocolate Hampers')
        self.assertEqual(search_data['results'][0]['product_count'], 1)

        # Filter by is_active=true
        active_resp = self.client.get('/api/admin/categories/?is_active=true')
        self.assertEqual(active_resp.status_code, 200)
        self.assertTrue(all(c['is_active'] for c in active_resp.json()['results']))

        # Filter by is_active=false
        inactive_resp = self.client.get('/api/admin/categories/?is_active=false')
        self.assertEqual(inactive_resp.status_code, 200)
        self.assertTrue(all(not c['is_active'] for c in inactive_resp.json()['results']))

    def test_admin_category_detail(self) -> None:
        self.client.force_authenticate(user=self.admin_user)
        resp = self.client.get(f'/api/admin/categories/{self.cat1.id}/')
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data['id'], self.cat1.id)
        self.assertEqual(data['name'], 'Chocolate Hampers')
        self.assertEqual(data['product_count'], 1)

        # Non-existent ID returns 404
        self.assertEqual(self.client.get('/api/admin/categories/99999/').status_code, 404)

    def test_admin_create_category_validation_and_uniqueness(self) -> None:
        self.client.force_authenticate(user=self.admin_user)

        # Missing name rejected
        resp = self.client.post('/api/admin/categories/', {'name': '   '}, format='json')
        self.assertEqual(resp.status_code, 400)
        self.assertIn('name', resp.json()['error']['message'].lower())

        # Duplicate name (case-insensitive) rejected
        resp_dup = self.client.post('/api/admin/categories/', {'name': 'chocolate hampers'}, format='json')
        self.assertEqual(resp_dup.status_code, 400)
        self.assertIn('already exists', resp_dup.json()['error']['message'].lower())

        # Clean creation with auto-generated slug
        resp_create = self.client.post('/api/admin/categories/', {
            'name': 'Gourmet Truffles',
            'description': 'Belgian cocoa assorted truffles',
            'display_order': 5,
            'is_active': True,
        }, format='json')
        self.assertEqual(resp_create.status_code, 201)
        created = resp_create.json()['category']
        self.assertEqual(created['name'], 'Gourmet Truffles')
        self.assertEqual(created['slug'], 'gourmet-truffles')
        self.assertEqual(created['display_order'], 5)

    def test_admin_update_category(self) -> None:
        self.client.force_authenticate(user=self.admin_user)

        resp = self.client.patch(f'/api/admin/categories/{self.cat2.id}/', {
            'name': 'Luxury Scented Candles',
            'description': 'Hand-poured beeswax scented candles',
            'is_active': True,
            'display_order': 10,
        }, format='json')
        self.assertEqual(resp.status_code, 200)
        updated = resp.json()['category']
        self.assertEqual(updated['name'], 'Luxury Scented Candles')
        self.assertEqual(updated['description'], 'Hand-poured beeswax scented candles')
        self.assertEqual(updated['is_active'], True)
        self.assertEqual(updated['display_order'], 10)

        # Verify DB is updated
        self.cat2.refresh_from_db()
        self.assertEqual(self.cat2.name, 'Luxury Scented Candles')
        self.assertTrue(self.cat2.is_active)

    def test_safe_deletion_blocked_when_products_exist(self) -> None:
        self.client.force_authenticate(user=self.admin_user)

        # Attempt to delete cat1 which has prod1 attached
        resp = self.client.delete(f'/api/admin/categories/{self.cat1.id}/')
        self.assertEqual(resp.status_code, 400)
        data = resp.json()
        self.assertFalse(data['success'])
        self.assertEqual(data['error']['code'], 'category_has_products')
        self.assertEqual(data['error']['product_count'], 1)

        # Verify category and product still exist in DB
        self.assertTrue(Category.objects.filter(id=self.cat1.id).exists())
        self.assertTrue(Product.objects.filter(id=self.prod1.id).exists())

    def test_safe_deletion_empty_category_succeeds(self) -> None:
        self.client.force_authenticate(user=self.admin_user)

        # cat2 has 0 products attached
        self.assertEqual(self.cat2.products.count(), 0)
        resp = self.client.delete(f'/api/admin/categories/{self.cat2.id}/')
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.json()['success'])

        # Verify category is removed
        self.assertFalse(Category.objects.filter(id=self.cat2.id).exists())

    def test_product_reassignment_and_subsequent_deletion(self) -> None:
        self.client.force_authenticate(user=self.admin_user)

        # Reassign prod1 from cat1 to cat2
        reassign_resp = self.client.post(f'/api/admin/categories/{self.cat1.id}/reassign-products/', {
            'target_category_id': self.cat2.id,
        }, format='json')
        self.assertEqual(reassign_resp.status_code, 200)
        self.assertEqual(reassign_resp.json()['reassigned_count'], 1)

        # Verify product is now attached to cat2
        self.prod1.refresh_from_db()
        self.assertEqual(self.prod1.category_id, self.cat2.id)

        # Now cat1 is empty and can be deleted safely
        delete_resp = self.client.delete(f'/api/admin/categories/{self.cat1.id}/')
        self.assertEqual(delete_resp.status_code, 200)
        self.assertTrue(delete_resp.json()['success'])
        self.assertFalse(Category.objects.filter(id=self.cat1.id).exists())

    def test_category_deactivation_hides_from_storefront(self) -> None:
        self.client.force_authenticate(user=self.admin_user)

        # Deactivate cat1
        resp = self.client.patch(f'/api/admin/categories/{self.cat1.id}/', {'is_active': False}, format='json')
        self.assertEqual(resp.status_code, 200)

        # Public storefront check: cat1 should be excluded
        public_resp = self.client.get('/api/categories/')
        self.assertEqual(public_resp.status_code, 200)
        public_slugs = [c['slug'] for c in public_resp.json()['results']]
        self.assertNotIn('chocolate-hampers', public_slugs)

        # Reactivate cat1
        resp2 = self.client.patch(f'/api/admin/categories/{self.cat1.id}/', {'is_active': True}, format='json')
        self.assertEqual(resp2.status_code, 200)

        # Public storefront check: cat1 should appear again
        public_resp2 = self.client.get('/api/categories/')
        self.assertEqual(public_resp2.status_code, 200)
        public_slugs2 = [c['slug'] for c in public_resp2.json()['results']]
        self.assertIn('chocolate-hampers', public_slugs2)

    def test_admin_category_image_upload(self) -> None:
        self.client.force_authenticate(user=self.admin_user)

        # Generate a small valid PNG in memory
        img_buffer = io.BytesIO()
        test_img = Image.new('RGB', (64, 64), color=(107, 27, 181))
        test_img.save(img_buffer, format='PNG')
        img_buffer.seek(0)
        uploaded = SimpleUploadedFile('test_cat.png', img_buffer.read(), content_type='image/png')

        resp = self.client.post('/api/admin/categories/upload-image/', {'image': uploaded}, format='multipart')
        self.assertEqual(resp.status_code, 201)
        data = resp.json()
        self.assertTrue(data['success'])
        self.assertIn('image_url', data)
        self.assertTrue(data['image_url'].endswith('.png'))
