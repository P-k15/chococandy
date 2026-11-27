"""Tests for Category hierarchy, slug uniqueness, self-parent prevention, and Category APIs."""
from decimal import Decimal

from django.core.exceptions import ValidationError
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
