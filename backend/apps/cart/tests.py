"""Tests for Cart, CartItem, Coupon models, and Phase 10 Cart & Coupon REST APIs."""
from datetime import timedelta
from decimal import Decimal
import uuid

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from apps.categories.models import Category
from apps.products.models import Product, ProductImage
from apps.stores.models import Store

from .models import Cart, CartItem, Coupon, CouponUsage, DiscountType

User = get_user_model()


class CartModelTests(TestCase):
    def setUp(self) -> None:
        self.user = User.objects.create_user(username='cartuser', email='cart@example.com', password='pass1234')
        self.store = Store.objects.create(id=3, name='CHITRADURGA', slug='chitradurga')
        self.category = Category.objects.create(id=12, name='Balloons', slug='balloons')
        self.product = Product.objects.create(
            name='Metallic Balloon Pack',
            slug='metallic-balloon-pack',
            category=self.category,
            price=Decimal('29.00'),
        )

    def test_cart_per_store_and_storeless_uniqueness(self) -> None:
        Cart.objects.create(user=self.user, store=self.store)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Cart.objects.create(user=self.user, store=self.store)

        Cart.objects.create(user=self.user, store=None)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Cart.objects.create(user=self.user, store=None)

    def test_cart_item_positive_quantity_and_no_duplicates(self) -> None:
        cart = Cart.objects.create(user=self.user, store=self.store)
        item = CartItem.objects.create(cart=cart, product=self.product, quantity=2)
        self.assertEqual(item.quantity, 2)

        with self.assertRaises(IntegrityError), transaction.atomic():
            CartItem.objects.create(cart=cart, product=self.product, quantity=1)

        p2 = Product.objects.create(
            name='Candle Pack',
            slug='candle-pack',
            category=self.category,
            price=Decimal('49.00'),
        )
        with self.assertRaises(IntegrityError), transaction.atomic():
            CartItem.objects.create(cart=cart, product=p2, quantity=0)


class CouponModelConstraintTests(TestCase):
    """Verify PostgreSQL constraints and normalization rules introduced on Coupon & CouponUsage."""

    def setUp(self) -> None:
        self.user = User.objects.create_user(username='couponowner', email='couponowner@example.com', password='Password123!')

    def test_coupon_code_normalization_and_case_insensitive_uniqueness(self) -> None:
        coupon = Coupon.objects.create(
            code='  welcome10 ',
            discount_type=DiscountType.PERCENTAGE,
            discount_value=Decimal('10.00'),
        )
        self.assertEqual(coupon.code, 'WELCOME10')

        with self.assertRaises(IntegrityError), transaction.atomic():
            Coupon.objects.create(
                code='welcome10',
                discount_type=DiscountType.FIXED,
                discount_value=Decimal('25.00'),
            )

    def test_coupon_constraints_reject_invalid_values(self) -> None:
        now = timezone.now()
        with self.assertRaises(IntegrityError), transaction.atomic():
            Coupon.objects.create(
                code='OVER100',
                discount_type=DiscountType.PERCENTAGE,
                discount_value=Decimal('105.00'),
            )
        with self.assertRaises(IntegrityError), transaction.atomic():
            Coupon.objects.create(
                code='ZERO',
                discount_type=DiscountType.FIXED,
                discount_value=Decimal('0.00'),
            )
        with self.assertRaises(IntegrityError), transaction.atomic():
            Coupon.objects.create(
                code='BADWINDOW',
                discount_type=DiscountType.FIXED,
                discount_value=Decimal('20.00'),
                starts_at=now + timedelta(days=2),
                expires_at=now + timedelta(days=1),
            )

        bad_model = Coupon(
            code='CLEANFAIL',
            discount_type=DiscountType.PERCENTAGE,
            discount_value=Decimal('120.00'),
        )
        with self.assertRaises(DjangoValidationError):
            bad_model.full_clean()

    def test_coupon_usage_allows_multiple_rows_without_order_and_links_order_when_set(self) -> None:
        coupon = Coupon.objects.create(
            code='MULTI',
            discount_type=DiscountType.FIXED,
            discount_value=Decimal('15.00'),
        )
        u1 = CouponUsage.objects.create(coupon=coupon, user=self.user, order=None, discount_amount=Decimal('15.00'))
        u2 = CouponUsage.objects.create(coupon=coupon, user=self.user, order=None, discount_amount=Decimal('15.00'))
        self.assertNotEqual(u1.id, u2.id)


class CartApiTests(APITestCase):
    """End-to-end PostgreSQL tests for authenticated persistent Cart endpoints."""

    def setUp(self) -> None:
        self.client = APIClient()
        self.user_a = User.objects.create_user(
            username='buyer_a',
            email='buyera@example.com',
            password='StrongPassword123!',
        )
        self.user_b = User.objects.create_user(
            username='buyer_b',
            email='buyerb@example.com',
            password='StrongPassword123!',
        )
        self.inactive_user = User.objects.create_user(
            username='inactive_buyer',
            email='inactive@example.com',
            password='StrongPassword123!',
            is_active=False,
        )
        self.store_active = Store.objects.create(id=3, name='CHITRADURGA', slug='chitradurga', is_active=True)
        self.store_inactive = Store.objects.create(id=99, name='CLOSED', slug='closed', is_active=False)

        self.cat_active = Category.objects.create(id=12, name='Balloons', slug='balloons', is_active=True)
        self.cat_inactive = Category.objects.create(id=88, name='Hidden', slug='hidden', is_active=False)

        self.product_untracked = Product.objects.create(
            external_id=101,
            name='Chrome Balloon Pack',
            slug='chrome-balloon-pack',
            category=self.cat_active,
            price=Decimal('120.00'),
            original_price=Decimal('150.00'),
            stock_quantity=None,
            is_available=True,
            is_active=True,
        )
        ProductImage.objects.create(
            product=self.product_untracked,
            image_url='assets/images/products/101.jpg',
            alt_text='Chrome Balloon Pack',
            display_order=0,
            is_primary=True,
        )
        self.product_tracked = Product.objects.create(
            external_id=102,
            name='Golden Number Candle',
            slug='golden-number-candle',
            category=self.cat_active,
            price=Decimal('45.50'),
            stock_quantity=5,
            is_available=True,
            is_active=True,
        )
        self.product_oos_flag = Product.objects.create(
            external_id=103,
            name='Out Of Stock Curtain',
            slug='out-of-stock-curtain',
            category=self.cat_active,
            price=Decimal('99.00'),
            stock_quantity=None,
            is_available=False,
            is_active=True,
        )
        self.product_zero_stock = Product.objects.create(
            external_id=104,
            name='Zero Stock Poppers',
            slug='zero-stock-poppers',
            category=self.cat_active,
            price=Decimal('75.00'),
            stock_quantity=0,
            is_available=True,
            is_active=True,
        )
        self.product_inactive = Product.objects.create(
            external_id=105,
            name='Archived Sash',
            slug='archived-sash',
            category=self.cat_active,
            price=Decimal('60.00'),
            is_available=True,
            is_active=False,
        )
        self.product_hidden_cat = Product.objects.create(
            external_id=106,
            name='Hidden Cat Banner',
            slug='hidden-cat-banner',
            category=self.cat_inactive,
            price=Decimal('80.00'),
            is_available=True,
            is_active=True,
        )

    def test_unauthenticated_and_inactive_users_rejected(self) -> None:
        fake_id = uuid.uuid4()
        endpoints = [
            ('get', '/api/cart/', None),
            ('delete', '/api/cart/', None),
            ('get', '/api/cart/summary/', None),
            ('post', '/api/cart/items/', {'product_id': str(self.product_untracked.id), 'quantity': 1}),
            ('patch', f'/api/cart/items/{fake_id}/', {'quantity': 2}),
            ('delete', f'/api/cart/items/{fake_id}/', None),
            ('post', '/api/cart/coupon/', {'code': 'SAVE10'}),
            ('delete', '/api/cart/coupon/', None),
            ('post', '/api/coupons/validate/', {'code': 'SAVE10'}),
        ]
        for method, path, data in endpoints:
            resp = getattr(self.client, method)(path, data=data, format='json')
            self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED, f'{method.upper()} {path} failed')

        self.client.force_authenticate(user=self.inactive_user)
        resp_inactive = self.client.get('/api/cart/')
        self.assertIn(resp_inactive.status_code, (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN))

    def test_empty_cart_and_summary_return_zero_totals(self) -> None:
        self.client.force_authenticate(user=self.user_a)
        cart_resp = self.client.get('/api/cart/')
        self.assertEqual(cart_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(cart_resp.data['items'], [])
        self.assertIsNone(cart_resp.data['coupon'])
        self.assertEqual(cart_resp.data['summary']['item_count'], 0)
        self.assertEqual(cart_resp.data['summary']['total_quantity'], 0)
        self.assertEqual(cart_resp.data['summary']['subtotal'], '0.00')
        self.assertEqual(cart_resp.data['summary']['shipping'], '0.00')
        self.assertEqual(cart_resp.data['summary']['discount'], '0.00')
        self.assertEqual(cart_resp.data['summary']['grand_total'], '0.00')

        sum_resp = self.client.get('/api/cart/summary/')
        self.assertEqual(sum_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(sum_resp.data['subtotal'], '0.00')
        self.assertEqual(sum_resp.data['shipping'], '0.00')
        self.assertEqual(sum_resp.data['grand_total'], '0.00')

    def test_add_increment_update_remove_and_clear_cart_lifecycle(self) -> None:
        self.client.force_authenticate(user=self.user_a)

        # Add first item (qty 2 @ 120.00 -> subtotal 240.00 + 50.00 shipping = 290.00)
        add_resp = self.client.post(
            '/api/cart/items/',
            {'product_id': str(self.product_untracked.id), 'quantity': 2},
            format='json',
        )
        self.assertEqual(add_resp.status_code, status.HTTP_201_CREATED)
        item_id = add_resp.data['item']['id']
        self.assertEqual(add_resp.data['item']['quantity'], 2)
        self.assertEqual(add_resp.data['item']['line_total'], '240.00')
        self.assertIsNotNone(add_resp.data['item']['product']['primary_image'])
        self.assertEqual(add_resp.data['cart']['summary']['item_count'], 1)
        self.assertEqual(add_resp.data['cart']['summary']['total_quantity'], 2)
        self.assertEqual(add_resp.data['cart']['summary']['subtotal'], '240.00')
        self.assertEqual(add_resp.data['cart']['summary']['shipping'], '50.00')
        self.assertEqual(add_resp.data['cart']['summary']['grand_total'], '290.00')

        # Adding same product again increments cleanly via additive policy
        inc_resp = self.client.post(
            '/api/cart/items/',
            {'product_id': str(self.product_untracked.id), 'quantity': 1},
            format='json',
        )
        self.assertEqual(inc_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(inc_resp.data['item']['id'], item_id)
        self.assertEqual(inc_resp.data['item']['quantity'], 3)
        self.assertEqual(inc_resp.data['cart']['summary']['subtotal'], '360.00')
        self.assertEqual(inc_resp.data['cart']['summary']['grand_total'], '410.00')
        self.assertEqual(CartItem.objects.filter(cart__user=self.user_a).count(), 1)

        # Add second item
        add_second = self.client.post(
            '/api/cart/items/',
            {'product_id': str(self.product_tracked.id), 'quantity': 2},
            format='json',
        )
        self.assertEqual(add_second.status_code, status.HTTP_201_CREATED)
        second_id = add_second.data['item']['id']
        # 3 * 120.00 + 2 * 45.50 = 451.00 (> 399.00 => Free delivery, shipping 0.00)
        self.assertEqual(add_second.data['cart']['summary']['item_count'], 2)
        self.assertEqual(add_second.data['cart']['summary']['total_quantity'], 5)
        self.assertEqual(add_second.data['cart']['summary']['subtotal'], '451.00')
        self.assertEqual(add_second.data['cart']['summary']['shipping'], '0.00')
        self.assertEqual(add_second.data['cart']['summary']['grand_total'], '451.00')

        # PATCH quantity
        patch_resp = self.client.patch(f'/api/cart/items/{second_id}/', {'quantity': 4}, format='json')
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)
        # 360.00 + 4 * 45.50 (182.00) = 542.00 (> 399.00 => Free delivery, shipping 0.00)
        self.assertEqual(patch_resp.data['cart']['summary']['subtotal'], '542.00')
        self.assertEqual(patch_resp.data['cart']['summary']['shipping'], '0.00')
        self.assertEqual(patch_resp.data['cart']['summary']['grand_total'], '542.00')

        # Invalid quantity rejected on PATCH
        self.assertEqual(
            self.client.patch(f'/api/cart/items/{second_id}/', {'quantity': 0}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.patch(f'/api/cart/items/{second_id}/', {'quantity': -3}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # DELETE single item
        del_item = self.client.delete(f'/api/cart/items/{item_id}/')
        self.assertEqual(del_item.status_code, status.HTTP_200_OK)
        self.assertEqual(del_item.data['cart']['summary']['item_count'], 1)
        self.assertEqual(del_item.data['cart']['summary']['subtotal'], '182.00')
        self.assertEqual(del_item.data['cart']['summary']['grand_total'], '232.00')

        # DELETE /api/cart/ clears items & resets shipping to 0.00
        clear_resp = self.client.delete('/api/cart/')
        self.assertEqual(clear_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(clear_resp.data['cart']['items'], [])
        self.assertEqual(clear_resp.data['cart']['summary']['subtotal'], '0.00')
        self.assertEqual(clear_resp.data['cart']['summary']['shipping'], '0.00')
        self.assertEqual(clear_resp.data['cart']['summary']['grand_total'], '0.00')

    def test_stock_availability_and_invalid_product_validation(self) -> None:
        self.client.force_authenticate(user=self.user_a)

        # Missing product -> 404
        missing_resp = self.client.post(
            '/api/cart/items/',
            {'product_id': str(uuid.uuid4()), 'quantity': 1},
            format='json',
        )
        self.assertEqual(missing_resp.status_code, status.HTTP_404_NOT_FOUND)

        # Out-of-stock flag, zero stock, inactive product, inactive category -> 400
        for prod in (
            self.product_oos_flag,
            self.product_zero_stock,
            self.product_inactive,
            self.product_hidden_cat,
        ):
            resp = self.client.post('/api/cart/items/', {'product_id': str(prod.id), 'quantity': 1}, format='json')
            self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Known stock_quantity=5: adding 6 exceeds stock
        over_add = self.client.post(
            '/api/cart/items/',
            {'product_id': str(self.product_tracked.id), 'quantity': 6},
            format='json',
        )
        self.assertEqual(over_add.status_code, status.HTTP_400_BAD_REQUEST)

        # Add 3 succeeds; additive +3 (total 6) exceeds stock=5 -> rejected & qty remains 3
        ok_add = self.client.post(
            '/api/cart/items/',
            {'product_id': str(self.product_tracked.id), 'quantity': 3},
            format='json',
        )
        self.assertEqual(ok_add.status_code, status.HTTP_201_CREATED)
        item_id = ok_add.data['item']['id']

        exceed_inc = self.client.post(
            '/api/cart/items/',
            {'product_id': str(self.product_tracked.id), 'quantity': 3},
            format='json',
        )
        self.assertEqual(exceed_inc.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(CartItem.objects.get(id=item_id).quantity, 3)

        # PATCH above stock rejected
        exceed_patch = self.client.patch(f'/api/cart/items/{item_id}/', {'quantity': 6}, format='json')
        self.assertEqual(exceed_patch.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(CartItem.objects.get(id=item_id).quantity, 3)

        # PATCH to exact stock=5 succeeds
        exact_patch = self.client.patch(f'/api/cart/items/{item_id}/', {'quantity': 5}, format='json')
        self.assertEqual(exact_patch.status_code, status.HTTP_200_OK)

    def test_client_tampered_prices_and_totals_ignored(self) -> None:
        self.client.force_authenticate(user=self.user_a)
        resp = self.client.post(
            '/api/cart/items/',
            {
                'product_id': str(self.product_untracked.id),
                'quantity': 2,
                'price': '0.01',
                'subtotal': '0.02',
                'discount': '999.00',
                'grand_total': '0.00',
            },
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['cart']['summary']['subtotal'], '240.00')
        self.assertEqual(resp.data['cart']['summary']['shipping'], '50.00')
        self.assertEqual(resp.data['cart']['summary']['discount'], '0.00')
        self.assertEqual(resp.data['cart']['summary']['grand_total'], '290.00')

    def test_store_scope_and_cross_user_isolation(self) -> None:
        self.client.force_authenticate(user=self.user_a)
        res_a = self.client.post(
            '/api/cart/items/',
            {'product_id': str(self.product_untracked.id), 'quantity': 1, 'store_id': self.store_active.id},
            format='json',
        )
        self.assertEqual(res_a.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res_a.data['cart']['store']['id'], self.store_active.id)
        item_a_id = res_a.data['item']['id']

        # Invalid or inactive store rejected
        self.assertEqual(
            self.client.get(f'/api/cart/?store_id={self.store_inactive.id}').status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.get('/api/cart/?store_id=abc').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # User B cannot access or mutate User A's cart item or see User A's cart
        self.client.force_authenticate(user=self.user_b)
        self.assertEqual(
            self.client.patch(f'/api/cart/items/{item_a_id}/', {'quantity': 5}, format='json').status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(
            self.client.delete(f'/api/cart/items/{item_a_id}/').status_code,
            status.HTTP_404_NOT_FOUND,
        )
        cart_b = self.client.get(f'/api/cart/?store_id={self.store_active.id}')
        self.assertEqual(cart_b.status_code, status.HTTP_200_OK)
        self.assertEqual(cart_b.data['items'], [])

    def test_cart_persists_across_jwt_authenticated_sessions(self) -> None:
        reg_resp = self.client.post(
            '/api/auth/register/',
            {
                'first_name': 'Persist',
                'last_name': 'Tester',
                'email': 'persist@example.com',
                'phone_number': '9876543210',
                'password': 'StrongPassword123!',
                'password_confirm': 'StrongPassword123!',
            },
            format='json',
        )
        self.assertEqual(reg_resp.status_code, status.HTTP_201_CREATED)
        token_1 = reg_resp.data['tokens']['access']

        c1 = APIClient()
        c1.credentials(HTTP_AUTHORIZATION=f'Bearer {token_1}')
        add_res = c1.post(
            '/api/cart/items/',
            {'product_id': str(self.product_untracked.id), 'quantity': 2},
            format='json',
        )
        self.assertEqual(add_res.status_code, status.HTTP_201_CREATED)

        # Fresh login + fresh client observes exact persisted cart in PostgreSQL
        c2 = APIClient()
        login_res = c2.post(
            '/api/auth/login/',
            {'email': 'persist@example.com', 'password': 'StrongPassword123!'},
            format='json',
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        c2.credentials(HTTP_AUTHORIZATION=f"Bearer {login_res.data['tokens']['access']}")
        get_res = c2.get('/api/cart/')
        self.assertEqual(get_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(get_res.data['items']), 1)
        self.assertEqual(get_res.data['items'][0]['quantity'], 2)
        self.assertEqual(get_res.data['summary']['subtotal'], '240.00')


class CouponApiTests(APITestCase):
    """End-to-end PostgreSQL tests for coupon validation, cart application, limits, and edge cases."""

    def setUp(self) -> None:
        self.client = APIClient()
        self.user_a = User.objects.create_user(username='c_user_a', email='ca@example.com', password='Password123!')
        self.user_b = User.objects.create_user(username='c_user_b', email='cb@example.com', password='Password123!')
        self.category = Category.objects.create(id=15, name='Lights', slug='lights', is_active=True)
        self.product = Product.objects.create(
            external_id=201,
            name='Fairy String Lights',
            slug='fairy-string-lights',
            category=self.category,
            price=Decimal('200.00'),
            is_available=True,
            is_active=True,
        )
        self.cheap_product = Product.objects.create(
            external_id=202,
            name='Single Candle',
            slug='single-candle',
            category=self.category,
            price=Decimal('30.00'),
            is_available=True,
            is_active=True,
        )

        now = timezone.now()
        self.pct_capped = Coupon.objects.create(
            code='PCT20',
            description='20% off up to ₹75',
            discount_type=DiscountType.PERCENTAGE,
            discount_value=Decimal('20.00'),
            minimum_cart_value=Decimal('300.00'),
            maximum_discount_amount=Decimal('75.00'),
            is_active=True,
        )
        self.fixed_big = Coupon.objects.create(
            code='FLAT500',
            description='Fixed ₹500 off',
            discount_type=DiscountType.FIXED,
            discount_value=Decimal('500.00'),
            is_active=True,
        )
        self.coupon_inactive = Coupon.objects.create(
            code='DISABLED',
            discount_type=DiscountType.FIXED,
            discount_value=Decimal('50.00'),
            is_active=False,
        )
        self.coupon_future = Coupon.objects.create(
            code='FUTURE10',
            discount_type=DiscountType.PERCENTAGE,
            discount_value=Decimal('10.00'),
            starts_at=now + timedelta(days=2),
            expires_at=now + timedelta(days=10),
            is_active=True,
        )
        self.coupon_expired = Coupon.objects.create(
            code='EXPIRED10',
            discount_type=DiscountType.PERCENTAGE,
            discount_value=Decimal('10.00'),
            starts_at=now - timedelta(days=10),
            expires_at=now - timedelta(hours=1),
            is_active=True,
        )
        self.coupon_limited = Coupon.objects.create(
            code='LIMITUSER',
            discount_type=DiscountType.FIXED,
            discount_value=Decimal('40.00'),
            max_total_uses=3,
            max_uses_per_user=1,
            is_active=True,
        )

    def _add_item(self, user, product: Product, quantity: int):
        self.client.force_authenticate(user=user)
        return self.client.post('/api/cart/items/', {'product_id': str(product.id), 'quantity': quantity}, format='json')

    def test_validate_and_apply_coupon_case_insensitive_with_cap_and_non_consumption(self) -> None:
        # 2 * 200.00 = 400.00 -> 20% = 80.00 capped at 75.00 -> total 400 + 50 - 75 = 375.00
        self._add_item(self.user_a, self.product, 2)

        val_res = self.client.post(
            '/api/coupons/validate/',
            {'code': '  pct20 ', 'subtotal': '9999.00', 'discount_amount': '999.00'},
            format='json',
        )
        self.assertEqual(val_res.status_code, status.HTTP_200_OK)
        self.assertTrue(val_res.data['valid'])
        self.assertEqual(val_res.data['code'], 'PCT20')
        self.assertEqual(val_res.data['subtotal'], '400.00')
        self.assertEqual(val_res.data['discount_amount'], '75.00')
        self.assertEqual(val_res.data['grand_total'], '325.00')
        self.assertEqual(CouponUsage.objects.count(), 0)

        apply_res = self.client.post('/api/cart/coupon/', {'code': 'pct20'}, format='json')
        self.assertEqual(apply_res.status_code, status.HTTP_200_OK)
        self.assertEqual(apply_res.data['cart']['coupon']['code'], 'PCT20')
        self.assertEqual(apply_res.data['cart']['summary']['discount'], '75.00')
        self.assertEqual(apply_res.data['cart']['summary']['shipping'], '0.00')
        self.assertEqual(apply_res.data['cart']['summary']['grand_total'], '325.00')
        # Applying coupon to cart must NOT create CouponUsage rows until Order checkout
        self.assertEqual(CouponUsage.objects.count(), 0)

        # Replace coupon cleanly with FLAT500 -> discount capped at subtotal 400.00 -> grand_total = 0.00 (free delivery)
        replace_res = self.client.post('/api/cart/coupon/', {'code': 'FLAT500'}, format='json')
        self.assertEqual(replace_res.status_code, status.HTTP_200_OK)
        self.assertEqual(replace_res.data['cart']['coupon']['code'], 'FLAT500')
        self.assertEqual(replace_res.data['cart']['summary']['discount'], '400.00')
        self.assertEqual(replace_res.data['cart']['summary']['shipping'], '0.00')
        self.assertEqual(replace_res.data['cart']['summary']['grand_total'], '0.00')

        # Remove coupon preserves items: subtotal 400.00 (> 399 => shipping 0.00) => grand_total 400.00
        remove_res = self.client.delete('/api/cart/coupon/')
        self.assertEqual(remove_res.status_code, status.HTTP_200_OK)
        self.assertIsNone(remove_res.data['cart']['coupon'])
        self.assertEqual(len(remove_res.data['cart']['items']), 1)
        self.assertEqual(remove_res.data['cart']['summary']['discount'], '0.00')
        self.assertEqual(remove_res.data['cart']['summary']['shipping'], '0.00')
        self.assertEqual(remove_res.data['cart']['summary']['grand_total'], '400.00')

    def test_invalid_inactive_future_expired_empty_and_minimum_cart_coupons_rejected(self) -> None:
        self.client.force_authenticate(user=self.user_a)

        # Empty cart rejected
        self.assertEqual(
            self.client.post('/api/coupons/validate/', {'code': 'FLAT500'}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post('/api/cart/coupon/', {'code': 'FLAT500'}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Below minimum (1 * 200.00 < 300.00)
        self._add_item(self.user_a, self.product, 1)
        for bad_code in ('NOPE', 'DISABLED', 'FUTURE10', 'EXPIRED10', 'PCT20'):
            v_resp = self.client.post('/api/coupons/validate/', {'code': bad_code}, format='json')
            self.assertEqual(v_resp.status_code, status.HTTP_400_BAD_REQUEST, bad_code)
            a_resp = self.client.post('/api/cart/coupon/', {'code': bad_code}, format='json')
            self.assertEqual(a_resp.status_code, status.HTTP_400_BAD_REQUEST, bad_code)

    def test_usage_limits_per_user_and_global_enforced(self) -> None:
        self._add_item(self.user_a, self.product, 1)
        self._add_item(self.user_b, self.product, 1)

        # Simulate prior checkout consumption for user_a only (1 / 1 per user, 1 / 3 total)
        CouponUsage.objects.create(coupon=self.coupon_limited, user=self.user_a, discount_amount=Decimal('40.00'))

        self.client.force_authenticate(user=self.user_a)
        self.assertEqual(
            self.client.post('/api/coupons/validate/', {'code': 'LIMITUSER'}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post('/api/cart/coupon/', {'code': 'LIMITUSER'}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # User B can still validate & apply
        self.client.force_authenticate(user=self.user_b)
        self.assertEqual(
            self.client.post('/api/cart/coupon/', {'code': 'LIMITUSER'}, format='json').status_code,
            status.HTTP_200_OK,
        )

        # Simulate total uses reaching 3/3 -> now even User B cannot validate fresh
        CouponUsage.objects.create(coupon=self.coupon_limited, user=self.user_b, discount_amount=Decimal('40.00'))
        other_user = User.objects.create_user(username='c_user_c', email='cc@example.com', password='Password123!')
        CouponUsage.objects.create(coupon=self.coupon_limited, user=other_user, discount_amount=Decimal('40.00'))
        self.assertEqual(
            self.client.post('/api/coupons/validate/', {'code': 'LIMITUSER'}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_coupon_auto_cleared_when_cart_empties_or_drops_below_minimum_and_safe_when_expired(self) -> None:
        # 2 * 200.00 = 400.00 >= 300.00
        res = self._add_item(self.user_a, self.product, 2)
        item_id = res.data['item']['id']
        self.assertEqual(
            self.client.post('/api/cart/coupon/', {'code': 'PCT20'}, format='json').status_code,
            status.HTTP_200_OK,
        )

        # Decrease qty to 1 -> subtotal 200.00 < 300.00 -> coupon auto-cleared cleanly
        down_res = self.client.patch(f'/api/cart/items/{item_id}/', {'quantity': 1}, format='json')
        self.assertEqual(down_res.status_code, status.HTTP_200_OK)
        self.assertIsNone(down_res.data['cart']['coupon'])
        self.assertEqual(down_res.data['cart']['summary']['discount'], '0.00')
        self.assertEqual(down_res.data['cart']['summary']['grand_total'], '250.00')

        # Re-apply FLAT500 then delete item -> cart empties -> coupon auto-cleared cleanly
        self.assertEqual(
            self.client.post('/api/cart/coupon/', {'code': 'FLAT500'}, format='json').status_code,
            status.HTTP_200_OK,
        )
        del_res = self.client.delete(f'/api/cart/items/{item_id}/')
        self.assertEqual(del_res.status_code, status.HTTP_200_OK)
        self.assertIsNone(del_res.data['cart']['coupon'])
        self.assertEqual(del_res.data['cart']['summary']['grand_total'], '0.00')

        # If coupon becomes deactivated after application, GET /api/cart/ handles gracefully without crashing
        self._add_item(self.user_a, self.product, 1)
        self.client.post('/api/cart/coupon/', {'code': 'FLAT500'}, format='json')
        self.fixed_big.is_active = False
        self.fixed_big.save(update_fields=['is_active'])

        safe_get = self.client.get('/api/cart/')
        self.assertEqual(safe_get.status_code, status.HTTP_200_OK)
        self.assertEqual(safe_get.data['summary']['discount'], '0.00')
        self.assertFalse(safe_get.data['summary']['coupon_valid'])
        self.assertIsNotNone(safe_get.data['summary']['coupon_notice'])
        self.assertEqual(safe_get.data['summary']['grand_total'], '250.00')


class FreeDeliveryPromotionCartTests(APITestCase):
    """Test suite for the advertised 'Free Delivery on Orders Above ₹399' promotion in cart."""

    def setUp(self) -> None:
        self.user = User.objects.create_user(
            username='freedel_user',
            email='freedel@example.com',
            password='Password123!',
        )
        self.store = Store.objects.create(name='Davangere Store', slug='davangere', is_active=True)
        self.cat = Category.objects.create(name='Chocolates', slug='chocolates')

    def test_free_delivery_threshold_table(self) -> None:
        """Verify exact shipping charges for required subtotal milestones."""
        self.client.force_authenticate(user=self.user)

        test_cases = [
            (Decimal('100.00'), '100.00', '50.00', '150.00', False),
            (Decimal('350.00'), '350.00', '50.00', '400.00', False),
            (Decimal('399.00'), '399.00', '50.00', '449.00', False),
            (Decimal('400.00'), '400.00', '0.00', '400.00', True),
            (Decimal('500.00'), '500.00', '0.00', '500.00', True),
            (Decimal('999.00'), '999.00', '0.00', '999.00', True),
        ]

        for price, exp_subtotal, exp_shipping, exp_total, exp_is_free in test_cases:
            self.client.delete('/api/cart/')
            prod = Product.objects.create(
                name=f'Product {price}',
                slug=f'prod-{price}',
                price=price,
                category=self.cat,
                stock_quantity=100,
                is_available=True,
                is_active=True,
            )
            resp = self.client.post('/api/cart/items/', {'product_id': str(prod.id), 'quantity': 1}, format='json')
            self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
            summary = resp.data['cart']['summary']
            self.assertEqual(summary['subtotal'], exp_subtotal)
            self.assertEqual(summary['shipping'], exp_shipping)
            self.assertEqual(summary['grand_total'], exp_total)
            self.assertEqual(summary.get('is_free_delivery'), exp_is_free)

    def test_cart_quantity_increase_from_399_to_400_and_decrease_below_400(self) -> None:
        """Increasing quantity from ₹399 to ₹400 unlocks free shipping; decreasing restores ₹50 shipping."""
        self.client.force_authenticate(user=self.user)
        # Unit price ₹1.00: 399 units = ₹399 subtotal
        prod = Product.objects.create(
            name='Single Rupee Candy',
            slug='single-rupee-candy',
            price=Decimal('1.00'),
            category=self.cat,
            stock_quantity=1000,
            is_available=True,
            is_active=True,
        )
        res = self.client.post('/api/cart/items/', {'product_id': str(prod.id), 'quantity': 399}, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        item_id = res.data['item']['id']
        summary = res.data['cart']['summary']
        self.assertEqual(summary['subtotal'], '399.00')
        self.assertEqual(summary['shipping'], '50.00')
        self.assertEqual(summary['grand_total'], '449.00')
        self.assertFalse(summary.get('is_free_delivery'))

        # Increase quantity by 1 to reach ₹400
        patch_res = self.client.patch(f'/api/cart/items/{item_id}/', {'quantity': 400}, format='json')
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        summary400 = patch_res.data['cart']['summary']
        self.assertEqual(summary400['subtotal'], '400.00')
        self.assertEqual(summary400['shipping'], '0.00')
        self.assertEqual(summary400['grand_total'], '400.00')
        self.assertTrue(summary400.get('is_free_delivery'))

        # Decrease back to ₹399
        patch_down = self.client.patch(f'/api/cart/items/{item_id}/', {'quantity': 399}, format='json')
        self.assertEqual(patch_down.status_code, status.HTTP_200_OK)
        summary399 = patch_down.data['cart']['summary']
        self.assertEqual(summary399['subtotal'], '399.00')
        self.assertEqual(summary399['shipping'], '50.00')
        self.assertEqual(summary399['grand_total'], '449.00')
        self.assertFalse(summary399.get('is_free_delivery'))

