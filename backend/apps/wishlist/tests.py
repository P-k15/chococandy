"""Tests for Wishlist models and Phase 10 Wishlist & Move-to-Cart REST APIs."""
from decimal import Decimal
import uuid

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from apps.cart.models import Cart, CartItem
from apps.categories.models import Category
from apps.products.models import Product, ProductImage

from .models import Wishlist, WishlistItem

User = get_user_model()


class WishlistModelTests(TestCase):
    def test_wishlist_creation_and_duplicate_product_prevention(self) -> None:
        user = User.objects.create_user(username='wishuser', email='wish@example.com', password='pass1234')
        category = Category.objects.create(id=13, name='Number Candles', slug='number-candles')
        product = Product.objects.create(
            name='Number 4 Candle',
            slug='number-4-candle',
            category=category,
            price=Decimal('25.00'),
        )
        wishlist = Wishlist.objects.create(user=user)
        item = WishlistItem.objects.create(wishlist=wishlist, product=product)
        self.assertEqual(wishlist.items.count(), 1)
        self.assertEqual(item.product, product)

        with self.assertRaises(IntegrityError), transaction.atomic():
            WishlistItem.objects.create(wishlist=wishlist, product=product)


class WishlistApiTests(APITestCase):
    """End-to-end PostgreSQL tests for authenticated Wishlist and atomic move-to-cart APIs."""

    def setUp(self) -> None:
        self.client = APIClient()
        self.user_a = User.objects.create_user(username='wish_a', email='wisha@example.com', password='Password123!')
        self.user_b = User.objects.create_user(username='wish_b', email='wishb@example.com', password='Password123!')
        self.category = Category.objects.create(id=16, name='Backdrops', slug='backdrops', is_active=True)

        self.product_available = Product.objects.create(
            external_id=301,
            name='Sequin Shimmer Backdrop',
            slug='sequin-shimmer-backdrop',
            category=self.category,
            price=Decimal('399.00'),
            stock_quantity=4,
            is_available=True,
            is_active=True,
        )
        ProductImage.objects.create(
            product=self.product_available,
            image_url='assets/images/products/301.jpg',
            alt_text='Sequin Shimmer Backdrop',
            is_primary=True,
        )
        self.product_oos = Product.objects.create(
            external_id=302,
            name='OOS Neon Sign',
            slug='oos-neon-sign',
            category=self.category,
            price=Decimal('799.00'),
            stock_quantity=0,
            is_available=False,
            is_active=True,
        )
        self.product_inactive = Product.objects.create(
            external_id=303,
            name='Inactive Prop',
            slug='inactive-prop',
            category=self.category,
            price=Decimal('199.00'),
            is_available=True,
            is_active=False,
        )

    def test_unauthenticated_requests_rejected(self) -> None:
        fake_id = uuid.uuid4()
        endpoints = [
            ('get', '/api/wishlist/', None),
            ('delete', '/api/wishlist/', None),
            ('get', '/api/wishlist/count/', None),
            ('post', '/api/wishlist/items/', {'product_id': str(self.product_available.id)}),
            ('delete', f'/api/wishlist/items/{fake_id}/', None),
            ('post', f'/api/wishlist/items/{fake_id}/move-to-cart/', {}),
        ]
        for method, path, data in endpoints:
            resp = getattr(self.client, method)(path, data=data, format='json')
            self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED, f'{method.upper()} {path}')

    def test_wishlist_add_duplicates_oos_allowed_count_remove_and_clear(self) -> None:
        self.client.force_authenticate(user=self.user_a)

        # Inactive -> 400, Missing -> 404
        self.assertEqual(
            self.client.post('/api/wishlist/items/', {'product_id': str(self.product_inactive.id)}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post('/api/wishlist/items/', {'product_id': str(uuid.uuid4())}, format='json').status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # Add available product
        add1 = self.client.post('/api/wishlist/items/', {'product_id': str(self.product_available.id)}, format='json')
        self.assertEqual(add1.status_code, status.HTTP_201_CREATED)
        item1_id = add1.data['item']['id']
        self.assertIsNotNone(add1.data['item']['product']['primary_image'])
        self.assertEqual(add1.data['count'], 1)

        # Duplicate product blocked cleanly with 400 (no 500 IntegrityError)
        dup = self.client.post('/api/wishlist/items/', {'product_id': str(self.product_available.id)}, format='json')
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)

        # Out-of-stock active product CAN be saved to wishlist
        add_oos = self.client.post('/api/wishlist/items/', {'product_id': str(self.product_oos.id)}, format='json')
        self.assertEqual(add_oos.status_code, status.HTTP_201_CREATED)
        self.assertEqual(add_oos.data['count'], 2)

        # Retrieve wishlist & count
        cnt_res = self.client.get('/api/wishlist/count/')
        self.assertEqual(cnt_res.status_code, status.HTTP_200_OK)
        self.assertEqual(cnt_res.data['count'], 2)

        get_res = self.client.get('/api/wishlist/')
        self.assertEqual(get_res.status_code, status.HTTP_200_OK)
        self.assertEqual(get_res.data['count'], 2)
        self.assertEqual(len(get_res.data['items']), 2)

        # Remove single item
        del_one = self.client.delete(f'/api/wishlist/items/{item1_id}/')
        self.assertEqual(del_one.status_code, status.HTTP_200_OK)
        self.assertEqual(del_one.data['count'], 1)

        # Clear wishlist
        clear_res = self.client.delete('/api/wishlist/')
        self.assertEqual(clear_res.status_code, status.HTTP_200_OK)
        self.assertEqual(clear_res.data['count'], 0)
        self.assertEqual(WishlistItem.objects.filter(wishlist__user=self.user_a).count(), 0)

    def test_cross_user_isolation(self) -> None:
        self.client.force_authenticate(user=self.user_a)
        add_a = self.client.post('/api/wishlist/items/', {'product_id': str(self.product_available.id)}, format='json')
        item_a_id = add_a.data['item']['id']

        self.client.force_authenticate(user=self.user_b)
        self.assertEqual(self.client.get('/api/wishlist/count/').data['count'], 0)
        self.assertEqual(self.client.delete(f'/api/wishlist/items/{item_a_id}/').status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(
            self.client.post(f'/api/wishlist/items/{item_a_id}/move-to-cart/', {}, format='json').status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertTrue(WishlistItem.objects.filter(id=item_a_id).exists())

    def test_move_to_cart_atomic_success_and_rollback_on_oos_or_excess_stock(self) -> None:
        self.client.force_authenticate(user=self.user_a)
        res_avail = self.client.post('/api/wishlist/items/', {'product_id': str(self.product_available.id)}, format='json')
        res_oos = self.client.post('/api/wishlist/items/', {'product_id': str(self.product_oos.id)}, format='json')
        avail_item_id = res_avail.data['item']['id']
        oos_item_id = res_oos.data['item']['id']

        # OOS item fails to move to cart and stays in wishlist
        fail_oos = self.client.post(f'/api/wishlist/items/{oos_item_id}/move-to-cart/', {}, format='json')
        self.assertEqual(fail_oos.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(WishlistItem.objects.filter(id=oos_item_id).exists())
        self.assertEqual(CartItem.objects.filter(cart__user=self.user_a).count(), 0)

        # Quantity exceeding stock (stock=4, request=5) fails and keeps item in wishlist
        fail_stock = self.client.post(
            f'/api/wishlist/items/{avail_item_id}/move-to-cart/',
            {'quantity': 5},
            format='json',
        )
        self.assertEqual(fail_stock.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(WishlistItem.objects.filter(id=avail_item_id).exists())
        self.assertEqual(CartItem.objects.filter(cart__user=self.user_a).count(), 0)

        # Valid move-to-cart succeeds and removes from wishlist
        ok_move = self.client.post(
            f'/api/wishlist/items/{avail_item_id}/move-to-cart/',
            {'quantity': 2},
            format='json',
        )
        self.assertEqual(ok_move.status_code, status.HTTP_200_OK)
        self.assertFalse(WishlistItem.objects.filter(id=avail_item_id).exists())
        self.assertEqual(ok_move.data['wishlist_count'], 1)
        self.assertEqual(ok_move.data['cart']['summary']['item_count'], 1)
        self.assertEqual(ok_move.data['cart']['summary']['total_quantity'], 2)
        self.assertEqual(ok_move.data['cart']['summary']['subtotal'], '798.00')
        self.assertEqual(ok_move.data['cart']['summary']['grand_total'], '848.00')

    def test_wishlist_persists_and_moves_across_jwt_sessions(self) -> None:
        reg_res = self.client.post(
            '/api/auth/register/',
            {
                'first_name': 'Wish',
                'last_name': 'Shopper',
                'email': 'wishshopper@example.com',
                'phone_number': '9876543211',
                'password': 'StrongPassword123!',
                'password_confirm': 'StrongPassword123!',
            },
            format='json',
        )
        self.assertEqual(reg_res.status_code, status.HTTP_201_CREATED)

        c1 = APIClient()
        c1.credentials(HTTP_AUTHORIZATION=f"Bearer {reg_res.data['tokens']['access']}")
        add_res = c1.post('/api/wishlist/items/', {'product_id': str(self.product_available.id)}, format='json')
        self.assertEqual(add_res.status_code, status.HTTP_201_CREATED)
        wish_item_id = add_res.data['item']['id']

        c2 = APIClient()
        login_res = c2.post(
            '/api/auth/login/',
            {'email': 'wishshopper@example.com', 'password': 'StrongPassword123!'},
            format='json',
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        c2.credentials(HTTP_AUTHORIZATION=f"Bearer {login_res.data['tokens']['access']}")
        move_res = c2.post(f'/api/wishlist/items/{wish_item_id}/move-to-cart/', {}, format='json')
        self.assertEqual(move_res.status_code, status.HTTP_200_OK)
        self.assertEqual(move_res.data['wishlist_count'], 0)
        self.assertEqual(move_res.data['cart']['summary']['item_count'], 1)


