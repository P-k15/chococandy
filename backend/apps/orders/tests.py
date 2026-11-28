"""Tests for Address, Order snapshots, Checkout validation, Payments, Webhooks, and Order Lifecycle."""
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
import hashlib
import hmac
import io
import json
import threading
from unittest.mock import patch
import uuid

from django.contrib.admin.sites import AdminSite
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.db import IntegrityError, connections, transaction
from django.test import RequestFactory, TestCase, TransactionTestCase, override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import ValidationError as DRFValidationError
from rest_framework.test import APIClient, APITestCase

from apps.cart.models import Cart, CartItem, Coupon, CouponUsage, DiscountType
from apps.categories.models import Category
from apps.products.models import Product, ProductImage
from apps.stores.models import ServiceablePincode, Store

from .admin import OrderAdmin
from .models import (
    Address,
    AddressType,
    InventoryReservation,
    Order,
    OrderItem,
    OrderStatus,
    Payment,
    PaymentStatus,
    PaymentWebhookEvent,
    Refund,
    ReservationStatus,
    WebhookProcessingStatus,
)
from .services import (
    create_order_from_cart,
    release_order_inventory_reservations,
    verify_gateway_payment,
)

User = get_user_model()


class OrderModelTests(TestCase):
    def setUp(self) -> None:
        self.user = User.objects.create_user(username='orderuser', email='order@example.com', password='pass1234')
        self.store = Store.objects.create(id=3, name='CHITRADURGA', slug='chitradurga')
        self.category = Category.objects.create(id=17, name='Birthday Banners', slug='birthday-banners')
        self.product = Product.objects.create(
            name='Happy Birthday Gold Banner',
            slug='happy-birthday-gold-banner',
            sku='SKU-901',
            category=self.category,
            price=Decimal('149.50'),
        )
        self.address = Address.objects.create(
            user=self.user,
            full_name='Ravi Kumar',
            phone_number='9876543210',
            address_line_1='24 MG Road',
            city='Chitradurga',
            state='Karnataka',
            pincode='577501',
            is_default=True,
        )

    def test_order_creation_monetary_precision_and_product_deletion_snapshot(self) -> None:
        order = Order.objects.create(
            order_number='ORD-2026-0001',
            user=self.user,
            store=self.store,
            shipping_address=self.address,
            billing_address=self.address,
            subtotal=Decimal('299.00'),
            shipping_charge=Decimal('50.00'),
            discount_amount=Decimal('25.00'),
            total_amount=Decimal('324.00'),
            order_status=OrderStatus.CONFIRMED,
            payment_status=PaymentStatus.PENDING,
            payment_method='cod',
        )
        order_item = OrderItem.objects.create(
            order=order,
            product=self.product,
            product_name=self.product.name,
            product_sku=self.product.sku,
            quantity=2,
            unit_price=Decimal('149.50'),
            total_price=Decimal('299.00'),
        )

        self.assertEqual(order.subtotal, Decimal('299.00'))
        self.assertEqual(order.total_amount, Decimal('324.00'))
        self.assertEqual(order.order_status, OrderStatus.CONFIRMED)
        self.assertEqual(order.payment_status, PaymentStatus.PENDING)

        # Deleting the catalog product leaves order item snapshots intact.
        self.product.delete()
        order_item.refresh_from_db()
        self.assertIsNone(order_item.product)
        self.assertEqual(order_item.product_name, 'Happy Birthday Gold Banner')
        self.assertEqual(order_item.product_sku, 'SKU-901')
        self.assertEqual(order_item.unit_price, Decimal('149.50'))
        self.assertEqual(order_item.total_price, Decimal('299.00'))

    def test_order_negative_total_prevented(self) -> None:
        with self.assertRaises(IntegrityError), transaction.atomic():
            Order.objects.create(
                order_number='ORD-BAD-1',
                user=self.user,
                store=self.store,
                subtotal=Decimal('-10.00'),
                total_amount=Decimal('0.00'),
            )


class _FakeHttpResponse:
    def __init__(self, payload: dict) -> None:
        self._buf = io.BytesIO(json.dumps(payload).encode('utf-8'))

    def read(self) -> bytes:
        return self._buf.read()

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb) -> bool:
        return False


def _sign_razorpay_payment(order_id: str, payment_id: str, secret: str) -> str:
    return hmac.new(
        secret.encode('utf-8'),
        f'{order_id}|{payment_id}'.encode('utf-8'),
        hashlib.sha256,
    ).hexdigest()


def _sign_webhook_body(body_bytes: bytes, secret: str) -> str:
    return hmac.new(secret.encode('utf-8'), body_bytes, hashlib.sha256).hexdigest()


class AddressApiTests(APITestCase):
    """PostgreSQL tests for customer address CRUD, default switching, validation, and ownership."""

    def setUp(self) -> None:
        self.client = APIClient()
        self.user_a = User.objects.create_user(username='addr_a', email='addra@example.com', password='Password123!')
        self.user_b = User.objects.create_user(username='addr_b', email='addrb@example.com', password='Password123!')

    def _sample_payload(self, **overrides):
        base = {
            'full_name': 'Asha Rao',
            'phone_number': '9876543210',
            'address_line_1': '12 Residency Road',
            'address_line_2': 'Floor 2',
            'landmark': 'Near Town Hall',
            'city': 'Chitradurga',
            'state': 'Karnataka',
            'pincode': '577501',
            'address_type': AddressType.HOME,
            'is_default': True,
        }
        base.update(overrides)
        return base

    def test_unauthenticated_address_requests_rejected(self) -> None:
        fake_id = uuid.uuid4()
        for method, path, body in (
            ('get', '/api/addresses/', None),
            ('post', '/api/addresses/', self._sample_payload()),
            ('get', f'/api/addresses/{fake_id}/', None),
            ('patch', f'/api/addresses/{fake_id}/', {'city': 'Hubli'}),
            ('delete', f'/api/addresses/{fake_id}/', None),
            ('post', f'/api/addresses/{fake_id}/set-default/', {}),
        ):
            res = getattr(self.client, method)(path, data=body, format='json')
            self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_address_crud_validation_single_default_and_cross_user_isolation(self) -> None:
        self.client.force_authenticate(user=self.user_a)

        # Invalid phone & pincode rejected
        self.assertEqual(
            self.client.post('/api/addresses/', self._sample_payload(phone_number='123'), format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post('/api/addresses/', self._sample_payload(pincode='57750A'), format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Create first default address
        c1 = self.client.post('/api/addresses/', self._sample_payload(), format='json')
        self.assertEqual(c1.status_code, status.HTTP_201_CREATED)
        self.assertNotIn('user', c1.data)
        self.assertNotIn('user_id', c1.data)
        addr1_id = c1.data['id']
        self.assertTrue(c1.data['is_default'])

        # Create second default address -> unsets first default atomically
        c2 = self.client.post(
            '/api/addresses/',
            self._sample_payload(full_name='Asha Work', address_type=AddressType.WORK, pincode='577502', is_default=True),
            format='json',
        )
        self.assertEqual(c2.status_code, status.HTTP_201_CREATED)
        addr2_id = c2.data['id']
        self.assertEqual(Address.objects.filter(user=self.user_a, is_default=True).count(), 1)
        self.assertFalse(Address.objects.get(id=addr1_id).is_default)

        # List returns default first
        lst = self.client.get('/api/addresses/')
        self.assertEqual(lst.status_code, status.HTTP_200_OK)
        self.assertEqual(lst.data['count'], 2)
        self.assertEqual(lst.data['results'][0]['id'], addr2_id)

        # Switch default back via set-default
        sd = self.client.post(f'/api/addresses/{addr1_id}/set-default/', {}, format='json')
        self.assertEqual(sd.status_code, status.HTTP_200_OK)
        self.assertTrue(Address.objects.get(id=addr1_id).is_default)
        self.assertFalse(Address.objects.get(id=addr2_id).is_default)

        # Update address
        upd = self.client.patch(f'/api/addresses/{addr2_id}/', {'landmark': 'Opposite Clock Tower'}, format='json')
        self.assertEqual(upd.status_code, status.HTTP_200_OK)
        self.assertEqual(upd.data['landmark'], 'Opposite Clock Tower')

        # Cross-user access blocked with 404
        self.client.force_authenticate(user=self.user_b)
        self.assertEqual(self.client.get(f'/api/addresses/{addr1_id}/').status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.patch(f'/api/addresses/{addr1_id}/', {'city': 'X'}, format='json').status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.post(f'/api/addresses/{addr1_id}/set-default/', {}, format='json').status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.delete(f'/api/addresses/{addr1_id}/').status_code, status.HTTP_404_NOT_FOUND)

        # Owner delete succeeds cleanly
        self.client.force_authenticate(user=self.user_a)
        self.assertEqual(self.client.delete(f'/api/addresses/{addr2_id}/').status_code, status.HTTP_200_OK)
        self.assertEqual(Address.objects.filter(user=self.user_a).count(), 1)


class _CheckoutFixturesMixin:
    def _create_base_fixtures(self) -> None:
        self.customer = User.objects.create_user(username='cust1', email='cust1@example.com', password='Password123!')
        self.other_customer = User.objects.create_user(username='cust2', email='cust2@example.com', password='Password123!')
        self.staff = User.objects.create_user(
            username='staff1',
            email='staff1@example.com',
            password='Password123!',
            is_staff=True,
        )

        self.store = Store.objects.create(id=3, name='CHITRADURGA', slug='chitradurga', is_active=True)
        ServiceablePincode.objects.create(store=self.store, pincode='577501', is_active=True)
        ServiceablePincode.objects.create(store=self.store, pincode='577502', is_active=True)
        self.inactive_store = Store.objects.create(id=99, name='OLD', slug='old', is_active=False)

        self.category = Category.objects.create(id=12, name='Balloons', slug='balloons', is_active=True)
        self.product_untracked = Product.objects.create(
            external_id=101,
            name='Chrome Balloon Pack',
            slug='chrome-balloon-pack',
            sku='CHR-101',
            category=self.category,
            price=Decimal('150.00'),
            original_price=Decimal('200.00'),
            stock_quantity=None,
            is_available=True,
            is_active=True,
        )
        ProductImage.objects.create(
            product=self.product_untracked,
            image_url='assets/images/products/101.jpg',
            alt_text='Chrome Balloon Pack',
            is_primary=True,
        )
        self.product_tracked = Product.objects.create(
            external_id=102,
            name='Golden Candle',
            slug='golden-candle',
            sku='CND-102',
            category=self.category,
            price=Decimal('50.00'),
            stock_quantity=4,
            is_available=True,
            is_active=True,
        )

        self.addr_serviceable = Address.objects.create(
            user=self.customer,
            full_name='Ravi Kumar',
            phone_number='9876543210',
            address_line_1='24 MG Road',
            city='Chitradurga',
            state='Karnataka',
            pincode='577501',
            address_type=AddressType.HOME,
            is_default=True,
        )
        self.addr_unserviceable = Address.objects.create(
            user=self.customer,
            full_name='Ravi Bengaluru',
            phone_number='9876543210',
            address_line_1='88 Indiranagar',
            city='Bengaluru',
            state='Karnataka',
            pincode='560001',
            address_type=AddressType.WORK,
            is_default=False,
        )
        self.addr_other = Address.objects.create(
            user=self.other_customer,
            full_name='Other Buyer',
            phone_number='9999988888',
            address_line_1='5 Main Road',
            city='Chitradurga',
            state='Karnataka',
            pincode='577501',
            is_default=True,
        )

        self.coupon = Coupon.objects.create(
            code='PARTY20',
            discount_type=DiscountType.PERCENTAGE,
            discount_value=Decimal('20.00'),
            minimum_cart_value=Decimal('100.00'),
            maximum_discount_amount=Decimal('60.00'),
            is_active=True,
        )


class CheckoutValidationApiTests(_CheckoutFixturesMixin, APITestCase):
    """Tests for POST /api/checkout/validate/."""

    def setUp(self) -> None:
        self.client = APIClient()
        self._create_base_fixtures()

    def test_checkout_validation_rules_and_server_calculations(self) -> None:
        self.client.force_authenticate(user=self.customer)

        # Empty cart rejected
        empty_res = self.client.post(
            '/api/checkout/validate/',
            {'address_id': str(self.addr_serviceable.id), 'store_id': self.store.id},
            format='json',
        )
        self.assertEqual(empty_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Populate cart (2 * 150 + 2 * 50 = 400.00 subtotal; 20% = 80 capped @ 60; shipping 50 => total 390.00)
        cart = Cart.objects.create(user=self.customer, store=self.store, coupon=self.coupon)
        CartItem.objects.create(cart=cart, product=self.product_untracked, quantity=2)
        CartItem.objects.create(cart=cart, product=self.product_tracked, quantity=2)

        ok = self.client.post(
            '/api/checkout/validate/',
            {
                'address_id': str(self.addr_serviceable.id),
                'store_id': self.store.id,
                'subtotal': '1.00',
                'total_amount': '1.00',
            },
            format='json',
        )
        self.assertEqual(ok.status_code, status.HTTP_200_OK)
        self.assertTrue(ok.data['valid'])
        self.assertTrue(ok.data['pincode_serviceable'])
        self.assertEqual(ok.data['summary']['subtotal'], '400.00')
        self.assertEqual(ok.data['summary']['shipping_charge'], '0.00')
        self.assertEqual(ok.data['summary']['discount_amount'], '60.00')
        self.assertEqual(ok.data['summary']['total_amount'], '340.00')
        self.assertTrue(ok.data['summary']['is_free_delivery'])
        # Read-only validation creates zero Orders or CouponUsage rows
        self.assertEqual(Order.objects.count(), 0)
        self.assertEqual(CouponUsage.objects.count(), 0)

        # Cross-user address & nonexistent address & unserviceable pincode & inactive store rejected
        self.assertEqual(
            self.client.post(
                '/api/checkout/validate/',
                {'address_id': str(self.addr_other.id), 'store_id': self.store.id},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post(
                '/api/checkout/validate/',
                {'address_id': str(uuid.uuid4()), 'store_id': self.store.id},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post(
                '/api/checkout/validate/',
                {'address_id': str(self.addr_unserviceable.id), 'store_id': self.store.id},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post(
                '/api/checkout/validate/',
                {'address_id': str(self.addr_serviceable.id), 'store_id': self.inactive_store.id},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Product price change in DB updates server summary; inactive / unavailable / stock shortfall rejected
        self.product_tracked.stock_quantity = 1
        self.product_tracked.save(update_fields=['stock_quantity'])
        self.assertEqual(
            self.client.post(
                '/api/checkout/validate/',
                {'address_id': str(self.addr_serviceable.id), 'store_id': self.store.id},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.product_tracked.stock_quantity = 4
        self.product_tracked.is_available = False
        self.product_tracked.save(update_fields=['stock_quantity', 'is_available'])
        self.assertEqual(
            self.client.post(
                '/api/checkout/validate/',
                {'address_id': str(self.addr_serviceable.id), 'store_id': self.store.id},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.product_tracked.is_available = True
        self.product_tracked.is_active = False
        self.product_tracked.save(update_fields=['is_available', 'is_active'])
        self.assertEqual(
            self.client.post(
                '/api/checkout/validate/',
                {'address_id': str(self.addr_serviceable.id), 'store_id': self.store.id},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_single_active_store_automatically_selected_when_store_id_omitted(self) -> None:
        """When exactly one active fulfillment store exists, checkout validation auto-selects it."""
        self.client.force_authenticate(user=self.customer)
        cart = Cart.objects.create(user=self.customer, store=None)
        CartItem.objects.create(cart=cart, product=self.product_untracked, quantity=1)

        res = self.client.post(
            '/api/checkout/validate/',
            {'address_id': str(self.addr_serviceable.id)},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data['valid'])
        self.assertEqual(res.data['store']['id'], self.store.id)
        self.assertEqual(res.data['store']['name'], self.store.name)

    def test_no_active_store_returns_clear_validation_error(self) -> None:
        """When zero active fulfillment stores exist, validation returns a clear actionable error."""
        self.client.force_authenticate(user=self.customer)
        cart = Cart.objects.create(user=self.customer, store=None)
        CartItem.objects.create(cart=cart, product=self.product_untracked, quantity=1)

        Store.objects.update(is_active=False)

        res = self.client.post(
            '/api/checkout/validate/',
            {'address_id': str(self.addr_serviceable.id)},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        error_details = res.data.get('error', {}).get('details', {})
        self.assertIn('store_id', error_details)
        self.assertIn('No active fulfillment store is currently available', error_details['store_id'])

    def test_inactive_store_rejected_cleanly(self) -> None:
        """When an inactive store ID is explicitly provided, validation rejects it with a 400."""
        self.client.force_authenticate(user=self.customer)
        cart = Cart.objects.create(user=self.customer, store=None)
        CartItem.objects.create(cart=cart, product=self.product_untracked, quantity=1)

        res = self.client.post(
            '/api/checkout/validate/',
            {'address_id': str(self.addr_serviceable.id), 'store_id': self.inactive_store.id},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        error_details = res.data.get('error', {}).get('details', {})
        self.assertIn('store_id', error_details)
        self.assertIn('Selected store was not found or is inactive', error_details['store_id'])

    def test_multiple_active_stores_no_arbitrary_selection(self) -> None:
        """When multiple active stores exist and no cart scope or unique pincode match exists, arbitrary selection is blocked."""
        self.client.force_authenticate(user=self.customer)
        cart = Cart.objects.create(user=self.customer, store=None)
        CartItem.objects.create(cart=cart, product=self.product_untracked, quantity=1)

        Store.objects.create(id=4, name='Davangere Branch 2', slug='davangere-2', is_active=True)
        ServiceablePincode.objects.all().delete()

        res = self.client.post(
            '/api/checkout/validate/',
            {'address_id': str(self.addr_serviceable.id)},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        error_details = res.data.get('error', {}).get('details', {})
        self.assertIn('store_id', error_details)
        self.assertIn('Please select an active fulfillment store', error_details['store_id'])


class OrderApiTests(_CheckoutFixturesMixin, APITestCase):
    """Tests for Order creation, snapshots, idempotency, pagination, cancellation, and Admin RBAC."""

    def setUp(self) -> None:
        self.client = APIClient()
        self._create_base_fixtures()

    def test_order_creation_snapshots_idempotency_and_cart_clearing(self) -> None:
        # Unauthenticated blocked
        self.assertEqual(self.client.post('/api/orders/', {}, format='json').status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.customer)
        cart = Cart.objects.create(user=self.customer, store=None, coupon=self.coupon)
        CartItem.objects.create(cart=cart, product=self.product_untracked, quantity=2)

        # Attempt with client-supplied status & total tampering + invalid address -> rolls back, cart stays intact
        bad = self.client.post(
            '/api/orders/',
            {
                'address_id': str(self.addr_unserviceable.id),
                'store_id': self.store.id,
                'order_status': OrderStatus.DELIVERED,
                'total_amount': '1.00',
            },
            format='json',
        )
        self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(cart.items.count(), 1)
        self.assertEqual(Order.objects.count(), 0)

        # Valid Razorpay order creation using idempotency key from storeless cart + store_id=3
        # Subtotal: 2 * 150 = 300.00; 20% = 60.00; shipping = 50.00 => total = 290.00
        create_res = self.client.post(
            '/api/orders/',
            {
                'address_id': str(self.addr_serviceable.id),
                'store_id': self.store.id,
                'payment_method': 'razorpay',
                'idempotency_key': 'idem-key-123',
                'order_status': OrderStatus.DELIVERED,  # must be ignored!
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        self.assertFalse(create_res.data['idempotent_replay'])
        order_id = create_res.data['id']
        self.assertEqual(create_res.data['order_status'], OrderStatus.PENDING)
        self.assertEqual(create_res.data['payment_status'], PaymentStatus.PENDING)
        self.assertEqual(create_res.data['subtotal'], '300.00')
        self.assertEqual(create_res.data['shipping_charge'], '50.00')
        self.assertEqual(create_res.data['discount_amount'], '60.00')
        self.assertEqual(create_res.data['total_amount'], '290.00')
        self.assertEqual(create_res.data['coupon_code'], 'PARTY20')

        # Pending Razorpay order clears cart but does NOT finalize CouponUsage yet
        cart.refresh_from_db()
        self.assertEqual(cart.items.count(), 0)
        self.assertIsNone(cart.coupon)
        self.assertEqual(CouponUsage.objects.count(), 0)

        # Replay identical idempotency key returns same order without error even though cart is now empty
        replay = self.client.post(
            '/api/orders/',
            {
                'address_id': str(self.addr_serviceable.id),
                'store_id': self.store.id,
                'payment_method': 'razorpay',
                'idempotency_key': 'idem-key-123',
            },
            format='json',
        )
        self.assertEqual(replay.status_code, status.HTTP_200_OK)
        self.assertTrue(replay.data['idempotent_replay'])
        self.assertEqual(replay.data['id'], order_id)
        self.assertEqual(Order.objects.filter(user=self.customer).count(), 1)

        # Different user CAN reuse the exact same idempotency_key independently
        Cart.objects.create(user=self.other_customer, store=self.store)
        CartItem.objects.create(
            cart=Cart.objects.get(user=self.other_customer),
            product=self.product_tracked,
            quantity=1,
        )
        self.client.force_authenticate(user=self.other_customer)
        other_res = self.client.post(
            '/api/orders/',
            {
                'address_id': str(self.addr_other.id),
                'store_id': self.store.id,
                'payment_method': 'cod',
                'idempotency_key': 'idem-key-123',
            },
            format='json',
        )
        self.assertEqual(other_res.status_code, status.HTTP_201_CREATED)
        self.assertNotEqual(other_res.data['id'], order_id)
        self.assertEqual(other_res.data['order_status'], OrderStatus.CONFIRMED)

        # Cross-user order access blocked
        self.assertEqual(self.client.get(f'/api/orders/{order_id}/').status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.post(f'/api/orders/{order_id}/cancel/', {}, format='json').status_code, status.HTTP_404_NOT_FOUND)

        # Mutate product price/name/SKU AND delete address/product -> order history snapshot stays intact
        self.product_untracked.name = 'Renamed Expensive Product'
        self.product_untracked.sku = 'NEW-999'
        self.product_untracked.price = Decimal('9999.00')
        self.product_untracked.save()
        OrderItem.objects.filter(order_id=order_id).update(product=None)
        self.product_untracked.delete()
        self.addr_serviceable.full_name = 'Mutated Name'
        self.addr_serviceable.save()
        self.addr_serviceable.delete()

        self.client.force_authenticate(user=self.customer)
        hist = self.client.get(f'/api/orders/{order_id}/')
        self.assertEqual(hist.status_code, status.HTTP_200_OK)
        self.assertEqual(hist.data['shipping_address_snapshot']['full_name'], 'Ravi Kumar')
        self.assertEqual(hist.data['shipping_address_snapshot']['pincode'], '577501')
        self.assertEqual(hist.data['items'][0]['product_name'], 'Chrome Balloon Pack')
        self.assertEqual(hist.data['items'][0]['product_sku'], 'CHR-101')
        self.assertEqual(hist.data['items'][0]['unit_price'], '150.00')
        self.assertEqual(hist.data['items'][0]['total_price'], '300.00')

    def test_order_creation_automatically_uses_single_active_store_when_store_id_omitted(self) -> None:
        """When placing an order with store_id omitted, the single active store is automatically assigned."""
        self.client.force_authenticate(user=self.customer)
        cart = Cart.objects.create(user=self.customer, store=None)
        CartItem.objects.create(cart=cart, product=self.product_tracked, quantity=1)

        res = self.client.post(
            '/api/orders/',
            {
                'address_id': str(self.addr_serviceable.id),
                'payment_method': 'cod',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        order_id = res.data['id']
        order = Order.objects.get(id=order_id)
        self.assertEqual(order.store, self.store)
        self.assertEqual(order.store_name_snapshot, self.store.name)
        self.assertEqual(res.data['store']['id'], self.store.id)
        self.assertEqual(res.data['store']['name'], self.store.name)

    def test_order_history_pagination_filtering_cancellation_and_admin_supervision(self) -> None:
        self.client.force_authenticate(user=self.customer)

        # Create 3 COD orders cleanly across statuses
        created_ids = []
        for idx in range(3):
            c = Cart.objects.get_or_create(user=self.customer, store=self.store)[0]
            CartItem.objects.create(cart=c, product=self.product_tracked, quantity=1)
            res = self.client.post(
                '/api/orders/',
                {'address_id': str(self.addr_serviceable.id), 'store_id': self.store.id, 'payment_method': 'cod'},
                format='json',
            )
            self.assertEqual(res.status_code, status.HTTP_201_CREATED)
            created_ids.append(res.data['id'])

        # Pagination + newest first + status filter
        page1 = self.client.get('/api/orders/?page=1&page_size=2')
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertEqual(page1.data['count'], 3)
        self.assertEqual(len(page1.data['results']), 2)
        self.assertEqual(page1.data['results'][0]['id'], created_ids[2])
        self.assertEqual(
            self.client.get('/api/orders/?status=invalid_status').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Customer blocked from admin endpoints (403)
        self.assertEqual(self.client.get('/api/orders/admin/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.patch(
                f'/api/orders/admin/{created_ids[0]}/status/',
                {'order_status': OrderStatus.PROCESSING},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Customer cancels order 0 -> succeeds; repeated cancel -> 400
        cancel1 = self.client.post(f'/api/orders/{created_ids[0]}/cancel/', {'reason': 'Changed mind'}, format='json')
        self.assertEqual(cancel1.status_code, status.HTTP_200_OK)
        self.assertEqual(cancel1.data['order_status'], OrderStatus.CANCELLED)
        self.assertEqual(
            self.client.post(f'/api/orders/{created_ids[0]}/cancel/', {}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Admin walks order 1 cleanly through CONFIRMED -> PROCESSING -> SHIPPED -> OUT_FOR_DELIVERY -> DELIVERED
        self.client.force_authenticate(user=self.staff)
        admin_list = self.client.get('/api/orders/admin/?status=confirmed')
        self.assertEqual(admin_list.status_code, status.HTTP_200_OK)
        self.assertEqual(admin_list.data['count'], 2)

        # Invalid jump CONFIRMED -> DELIVERED blocked
        self.assertEqual(
            self.client.patch(
                f'/api/orders/admin/{created_ids[1]}/status/',
                {'order_status': OrderStatus.DELIVERED},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        for next_st in (
            OrderStatus.PROCESSING,
            OrderStatus.SHIPPED,
            OrderStatus.OUT_FOR_DELIVERY,
            OrderStatus.DELIVERED,
        ):
            step = self.client.patch(
                f'/api/orders/admin/{created_ids[1]}/status/',
                {'order_status': next_st},
                format='json',
            )
            self.assertEqual(step.status_code, status.HTTP_200_OK, next_st)
            self.assertEqual(step.data['order_status'], next_st)

        # Delivered order cannot be cancelled by customer
        self.client.force_authenticate(user=self.customer)
        self.assertEqual(
            self.client.post(f'/api/orders/{created_ids[1]}/cancel/', {}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # -------------------------------------------------------------
        # Live Customer Order Status API & Identifier Validation Tests
        # -------------------------------------------------------------
        # 1. Customer retrieves live status of their own valid order
        st_res = self.client.get(f'/api/orders/{created_ids[0]}/status/')
        self.assertEqual(st_res.status_code, status.HTTP_200_OK)
        self.assertEqual(st_res.data['id'], str(created_ids[0]))
        self.assertEqual(st_res.data['order_status'], OrderStatus.CANCELLED)
        self.assertFalse(st_res.data['is_cancellable'])
        self.assertEqual(st_res.data['delivery_estimate'], 'Cancelled')
        self.assertIn('store_name', st_res.data)

        # 2. Invalid order identifier produces HTTP 400 Bad Request (not 404 or unhandled crash)
        bad_id_res = self.client.get('/api/orders/.../status/')
        self.assertEqual(bad_id_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('order_id', bad_id_res.data['error']['details'])

        bad_id_res2 = self.client.get('/api/orders/not-a-valid-uuid/status/')
        self.assertEqual(bad_id_res2.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('order_id', bad_id_res2.data['error']['details'])

        # 3. Non-existent UUID produces HTTP 404 Not Found
        random_uuid = uuid.uuid4()
        not_found_res = self.client.get(f'/api/orders/{random_uuid}/status/')
        self.assertEqual(not_found_res.status_code, status.HTTP_404_NOT_FOUND)

        # 4. Cross-customer access is forbidden/hidden (preserves ownership)
        self.client.force_authenticate(user=self.other_customer)
        cross_res = self.client.get(f'/api/orders/{created_ids[0]}/status/')
        self.assertEqual(cross_res.status_code, status.HTTP_404_NOT_FOUND)

        # 5. Customer cannot PATCH status directly (HTTP 403 Forbidden)
        cust_patch = self.client.patch(
            f'/api/orders/{created_ids[0]}/status/',
            {'order_status': OrderStatus.CONFIRMED},
            format='json',
        )
        self.assertEqual(cust_patch.status_code, status.HTTP_403_FORBIDDEN)

        # 6. Unauthenticated request rejected with HTTP 401 Unauthorized
        self.client.logout()
        unauth_res = self.client.get(f'/api/orders/{created_ids[0]}/status/')
        self.assertEqual(unauth_res.status_code, status.HTTP_401_UNAUTHORIZED)

        # 7. Staff can inspect any order status and advance status via PATCH
        self.client.force_authenticate(user=self.staff)
        staff_get = self.client.get(f'/api/orders/{created_ids[0]}/status/')
        self.assertEqual(staff_get.status_code, status.HTTP_200_OK)

        staff_bad_patch = self.client.patch(
            f'/api/orders/{created_ids[0]}/status/',
            {'order_status': 'invalid_status_xyz'},
            format='json',
        )
        self.assertEqual(staff_bad_patch.status_code, status.HTTP_400_BAD_REQUEST)


@override_settings(
    RAZORPAY_KEY_ID='rzp_test_unit_key',
    RAZORPAY_KEY_SECRET='rzp_test_unit_secret',
    RAZORPAY_WEBHOOK_SECRET='rzp_test_webhook_secret',
    RAZORPAY_MODE='test',
    ALLOW_LIVE_PAYMENTS=False,
)
class PaymentAndWebhookApiTests(_CheckoutFixturesMixin, APITestCase):
    """Tests for Razorpay order creation, HMAC verification, failures, webhooks, and throttling."""

    def setUp(self) -> None:
        self.client = APIClient()
        self._create_base_fixtures()

    def _create_pending_razorpay_order(self, *, use_coupon: bool = True) -> Order:
        cart = Cart.objects.create(
            user=self.customer,
            store=self.store,
            coupon=self.coupon if use_coupon else None,
        )
        CartItem.objects.create(cart=cart, product=self.product_untracked, quantity=2)
        self.client.force_authenticate(user=self.customer)
        res = self.client.post(
            '/api/orders/',
            {
                'address_id': str(self.addr_serviceable.id),
                'store_id': self.store.id,
                'payment_method': 'razorpay',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        return Order.objects.get(id=res.data['id'])

    @patch('apps.orders.gateways.urllib.request.urlopen')
    def test_payment_create_verify_replay_and_invalid_signature(self, mock_urlopen) -> None:
        order = self._create_pending_razorpay_order(use_coupon=True)
        # Expected amount: 300 + 50 - 60 = 290.00 INR => 29000 paise
        mock_urlopen.return_value = _FakeHttpResponse(
            {
                'id': 'order_rzp_mock_1',
                'amount': 29000,
                'currency': 'INR',
                'status': 'created',
                'receipt': order.order_number,
            }
        )

        # Unauthorized user blocked
        self.client.force_authenticate(user=self.other_customer)
        self.assertEqual(
            self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json').status_code,
            status.HTTP_404_NOT_FOUND,
        )

        self.client.force_authenticate(user=self.customer)
        p_create = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
        self.assertEqual(p_create.status_code, status.HTTP_200_OK)
        self.assertEqual(p_create.data['gateway_order_id'], 'order_rzp_mock_1')
        self.assertEqual(p_create.data['amount'], 29000)
        self.assertEqual(p_create.data['currency'], 'INR')
        self.assertEqual(p_create.data['key_id'], 'rzp_test_unit_key')
        # Never leak secret keys
        self.assertNotIn('rzp_test_unit_secret', json.dumps(p_create.data))

        # Repeated create reuses pending gateway_order_id without calling upstream gateway again
        p_reuse = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
        self.assertEqual(p_reuse.status_code, status.HTTP_200_OK)
        self.assertTrue(p_reuse.data['reused'])
        self.assertEqual(mock_urlopen.call_count, 1)

        # Wrong gateway order ID rejected
        bad_order_id = self.client.post(
            f'/api/orders/{order.id}/payment/verify/',
            {
                'razorpay_order_id': 'order_wrong_id',
                'razorpay_payment_id': 'pay_mock_1',
                'razorpay_signature': 'bad_sig',
            },
            format='json',
        )
        self.assertEqual(bad_order_id.status_code, status.HTTP_400_BAD_REQUEST)

        # Invalid signature rejected AND persists failed audit without finalizing order/coupon
        bad_sig = self.client.post(
            f'/api/orders/{order.id}/payment/verify/',
            {
                'razorpay_order_id': 'order_rzp_mock_1',
                'razorpay_payment_id': 'pay_mock_1',
                'razorpay_signature': 'forged_signature',
            },
            format='json',
        )
        self.assertEqual(bad_sig.status_code, status.HTTP_400_BAD_REQUEST)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, PaymentStatus.FAILED)
        self.assertEqual(order.order_status, OrderStatus.PENDING)
        self.assertEqual(CouponUsage.objects.count(), 0)

        # Retry create after failure initializes new payment attempt cleanly -> valid verify succeeds
        mock_urlopen.return_value = _FakeHttpResponse(
            {
                'id': 'order_rzp_mock_2',
                'amount': 29000,
                'currency': 'INR',
                'status': 'created',
                'receipt': order.order_number,
            }
        )
        retry_create = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
        self.assertEqual(retry_create.status_code, status.HTTP_200_OK)
        self.assertEqual(retry_create.data['gateway_order_id'], 'order_rzp_mock_2')

        valid_sig = _sign_razorpay_payment('order_rzp_mock_2', 'pay_mock_2', 'rzp_test_unit_secret')
        verify_ok = self.client.post(
            f'/api/orders/{order.id}/payment/verify/',
            {
                'razorpay_order_id': 'order_rzp_mock_2',
                'razorpay_payment_id': 'pay_mock_2',
                'razorpay_signature': valid_sig,
            },
            format='json',
        )
        self.assertEqual(verify_ok.status_code, status.HTTP_200_OK)
        self.assertTrue(verify_ok.data['verified'])
        self.assertFalse(verify_ok.data['idempotent_replay'])
        order.refresh_from_db()
        self.assertEqual(order.payment_status, PaymentStatus.PAID)
        self.assertEqual(order.order_status, OrderStatus.CONFIRMED)
        self.assertEqual(CouponUsage.objects.filter(order=order, coupon=self.coupon).count(), 1)

        # Duplicate identical verification replay -> idempotent 200 without duplicating CouponUsage
        replay_verify = self.client.post(
            f'/api/orders/{order.id}/payment/verify/',
            {
                'razorpay_order_id': 'order_rzp_mock_2',
                'razorpay_payment_id': 'pay_mock_2',
                'razorpay_signature': valid_sig,
            },
            format='json',
        )
        self.assertEqual(replay_verify.status_code, status.HTTP_200_OK)
        self.assertTrue(replay_verify.data['idempotent_replay'])
        self.assertEqual(CouponUsage.objects.filter(order=order).count(), 1)

        # Paid order cancelled by customer does NOT falsely mark payment as REFUNDED without gateway refund event
        cancel_paid = self.client.post(f'/api/orders/{order.id}/cancel/', {'reason': 'Cancel paid order'}, format='json')
        self.assertEqual(cancel_paid.status_code, status.HTTP_200_OK)
        self.assertEqual(cancel_paid.data['order_status'], OrderStatus.CANCELLED)
        self.assertEqual(cancel_paid.data['payment_status'], PaymentStatus.PAID)
        self.assertEqual(cancel_paid.data['refund_status'], 'refund_pending_gateway_confirmation')
        # Released unfulfilled coupon usage
        self.assertEqual(CouponUsage.objects.filter(order=order).count(), 0)

    @patch('apps.orders.gateways.urllib.request.urlopen')
    def test_webhook_signature_idempotency_out_of_order_and_refund(self, mock_urlopen) -> None:
        order = self._create_pending_razorpay_order(use_coupon=True)
        mock_urlopen.return_value = _FakeHttpResponse(
            {'id': 'order_wh_1', 'amount': 29000, 'currency': 'INR', 'status': 'created', 'receipt': order.order_number}
        )
        self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')

        # Unauthenticated client posting unsigned/bad-sig webhook rejected cleanly
        self.client.force_authenticate(user=None)
        captured_payload = {
            'event': 'payment.captured',
            'payload': {
                'payment': {
                    'entity': {
                        'id': 'pay_wh_1',
                        'order_id': 'order_wh_1',
                        'amount': 29000,
                        'currency': 'INR',
                        'status': 'captured',
                    }
                }
            },
        }
        raw_captured = json.dumps(captured_payload).encode('utf-8')
        self.assertEqual(
            self.client.post(
                '/api/payments/webhook/',
                data=raw_captured,
                content_type='application/json',
                HTTP_X_RAZORPAY_SIGNATURE='wrong',
                HTTP_X_RAZORPAY_EVENT_ID='evt_bad_1',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(PaymentWebhookEvent.objects.count(), 0)

        # Valid webhook confirms payment, confirms order, finalizes CouponUsage
        sig_cap = _sign_webhook_body(raw_captured, 'rzp_test_webhook_secret')
        wh_ok = self.client.post(
            '/api/payments/webhook/',
            data=raw_captured,
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE=sig_cap,
            HTTP_X_RAZORPAY_EVENT_ID='evt_cap_1',
        )
        self.assertEqual(wh_ok.status_code, status.HTTP_200_OK)
        self.assertEqual(wh_ok.data['status'], WebhookProcessingStatus.PROCESSED)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, PaymentStatus.PAID)
        self.assertEqual(order.order_status, OrderStatus.CONFIRMED)
        self.assertEqual(CouponUsage.objects.filter(order=order).count(), 1)

        # Duplicate webhook delivery idempotently ignored
        wh_dup = self.client.post(
            '/api/payments/webhook/',
            data=raw_captured,
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE=sig_cap,
            HTTP_X_RAZORPAY_EVENT_ID='evt_cap_1',
        )
        self.assertEqual(wh_dup.status_code, status.HTTP_200_OK)
        self.assertTrue(wh_dup.data['duplicate'])
        self.assertEqual(PaymentWebhookEvent.objects.count(), 1)
        self.assertEqual(CouponUsage.objects.filter(order=order).count(), 1)

        # Out-of-order payment.authorized and payment.failed arriving AFTER captured MUST NOT downgrade PAID
        for evt_name, evt_id in (('payment.authorized', 'evt_auth_late'), ('payment.failed', 'evt_fail_late')):
            late_bytes = json.dumps(
                {
                    'event': evt_name,
                    'payload': {
                        'payment': {
                            'entity': {
                                'id': 'pay_wh_1',
                                'order_id': 'order_wh_1',
                                'amount': 29000,
                                'currency': 'INR',
                                'status': 'failed',
                            }
                        }
                    },
                }
            ).encode('utf-8')
            late_res = self.client.post(
                '/api/payments/webhook/',
                data=late_bytes,
                content_type='application/json',
                HTTP_X_RAZORPAY_SIGNATURE=_sign_webhook_body(late_bytes, 'rzp_test_webhook_secret'),
                HTTP_X_RAZORPAY_EVENT_ID=evt_id,
            )
            self.assertEqual(late_res.status_code, status.HTTP_200_OK)
            self.assertEqual(late_res.data['status'], WebhookProcessingStatus.IGNORED)
            order.refresh_from_db()
            self.assertEqual(order.payment_status, PaymentStatus.PAID)

        # Full refund webhook updates status to REFUNDED cleanly
        refund_bytes = json.dumps(
            {
                'event': 'refund.processed',
                'payload': {
                    'refund': {
                        'entity': {
                            'id': 'rfnd_wh_1',
                            'payment_id': 'pay_wh_1',
                            'amount': 29000,
                            'currency': 'INR',
                            'status': 'processed',
                        }
                    }
                },
            }
        ).encode('utf-8')
        ref_res = self.client.post(
            '/api/payments/webhook/',
            data=refund_bytes,
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE=_sign_webhook_body(refund_bytes, 'rzp_test_webhook_secret'),
            HTTP_X_RAZORPAY_EVENT_ID='evt_ref_1',
        )
        self.assertEqual(ref_res.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, PaymentStatus.REFUNDED)

    @override_settings(RAZORPAY_KEY_ID='rzp_live_blocked', RAZORPAY_MODE='live', ALLOW_LIVE_PAYMENTS=False)
    def test_live_payment_mode_rejected_safely(self) -> None:
        order = self._create_pending_razorpay_order(use_coupon=False)
        self.client.force_authenticate(user=self.customer)
        res = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    @patch('apps.orders.gateways.urllib.request.urlopen')
    def test_payment_endpoint_rate_limiting(self, mock_urlopen) -> None:
        from django.core.cache import cache

        cache.clear()
        order = self._create_pending_razorpay_order(use_coupon=False)
        mock_urlopen.return_value = _FakeHttpResponse(
            {'id': 'order_throttle_1', 'amount': 35000, 'currency': 'INR', 'status': 'created'}
        )
        self.client.force_authenticate(user=self.customer)
        with override_settings(
            REST_FRAMEWORK={
                'DEFAULT_RENDERER_CLASSES': ['rest_framework.renderers.JSONRenderer'],
                'DEFAULT_PARSER_CLASSES': ['rest_framework.parsers.JSONParser'],
                'DEFAULT_AUTHENTICATION_CLASSES': ['rest_framework_simplejwt.authentication.JWTAuthentication'],
                'DEFAULT_PERMISSION_CLASSES': ['rest_framework.permissions.IsAuthenticated'],
                'DEFAULT_THROTTLE_RATES': {
                    'auth_login': '10/min',
                    'auth_register': '10/min',
                    'auth_password_forgot': '5/min',
                    'auth_password_reset': '5/min',
                    'checkout_actions': '30/min',
                    'payment_actions': '2/min',
                    'payment_webhook': '120/min',
                },
                'EXCEPTION_HANDLER': 'config.exceptions.custom_exception_handler',
            }
        ):
            for _ in range(2):
                self.assertEqual(
                    self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json').status_code,
                    status.HTTP_200_OK,
                )
            throttled = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
            self.assertEqual(throttled.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        cache.clear()

    @patch('apps.orders.gateways.urllib.request.urlopen')
    def test_payment_failed_webhook_and_partial_refund(self, mock_urlopen) -> None:
        order = self._create_pending_razorpay_order(use_coupon=True)
        mock_urlopen.return_value = _FakeHttpResponse(
            {'id': 'order_fail_wh_1', 'amount': 29000, 'currency': 'INR', 'status': 'created'}
        )
        self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')

        self.client.force_authenticate(user=None)
        fail_bytes = json.dumps(
            {
                'event': 'payment.failed',
                'payload': {
                    'payment': {
                        'entity': {
                            'id': 'pay_fail_wh_1',
                            'order_id': 'order_fail_wh_1',
                            'amount': 29000,
                            'currency': 'INR',
                            'status': 'failed',
                            'error_code': 'BAD_REQUEST_ERROR',
                            'error_description': 'Payment declined by issuing bank',
                        }
                    }
                },
            }
        ).encode('utf-8')
        fail_res = self.client.post(
            '/api/payments/webhook/',
            data=fail_bytes,
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE=_sign_webhook_body(fail_bytes, 'rzp_test_webhook_secret'),
            HTTP_X_RAZORPAY_EVENT_ID='evt_fail_wh_1',
        )
        self.assertEqual(fail_res.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, PaymentStatus.FAILED)
        self.assertEqual(order.order_status, OrderStatus.PENDING)
        self.assertEqual(CouponUsage.objects.filter(order=order).count(), 0)

        # Retry & verify partial refund webhook transitions payment status to PARTIALLY_REFUNDED
        mock_urlopen.return_value = _FakeHttpResponse(
            {'id': 'order_fail_wh_2', 'amount': 29000, 'currency': 'INR', 'status': 'created'}
        )
        self.client.force_authenticate(user=self.customer)
        self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
        sig = _sign_razorpay_payment('order_fail_wh_2', 'pay_ok_after_fail', 'rzp_test_unit_secret')
        self.client.post(
            f'/api/orders/{order.id}/payment/verify/',
            {'razorpay_order_id': 'order_fail_wh_2', 'razorpay_payment_id': 'pay_ok_after_fail', 'razorpay_signature': sig},
            format='json',
        )
        self.client.force_authenticate(user=None)
        part_refund = json.dumps(
            {
                'event': 'refund.processed',
                'payload': {
                    'refund': {
                        'entity': {
                            'id': 'rfnd_partial_1',
                            'payment_id': 'pay_ok_after_fail',
                            'amount': 10000,
                            'currency': 'INR',
                            'status': 'processed',
                        }
                    }
                },
            }
        ).encode('utf-8')
        pref = self.client.post(
            '/api/payments/webhook/',
            data=part_refund,
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE=_sign_webhook_body(part_refund, 'rzp_test_webhook_secret'),
            HTTP_X_RAZORPAY_EVENT_ID='evt_partial_ref_1',
        )
        self.assertEqual(pref.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, PaymentStatus.PARTIALLY_REFUNDED)


@override_settings(
    RAZORPAY_KEY_ID='rzp_test_unit_key',
    RAZORPAY_KEY_SECRET='rzp_test_unit_secret',
    RAZORPAY_WEBHOOK_SECRET='rzp_test_webhook_secret',
    RAZORPAY_MODE='test',
)
class CouponLifecycleTests(_CheckoutFixturesMixin, APITestCase):
    """Tests for strict deferred CouponUsage finalization, global/per-user limits, and release."""

    def setUp(self) -> None:
        self.client = APIClient()
        self._create_base_fixtures()
        self.one_use_coupon = Coupon.objects.create(
            code='ONCEONLY',
            discount_type=DiscountType.FIXED,
            discount_value=Decimal('50.00'),
            minimum_cart_value=Decimal('100.00'),
            max_total_uses=1,
            max_uses_per_user=1,
            is_active=True,
        )

    @patch('apps.orders.gateways.urllib.request.urlopen')
    def test_coupon_finalized_only_on_confirmation_and_prevents_limit_breach(self, mock_urlopen) -> None:
        # Both customer 1 & customer 2 put items in cart with ONCEONLY while usage == 0
        c1 = Cart.objects.create(user=self.customer, store=self.store, coupon=self.one_use_coupon)
        CartItem.objects.create(cart=c1, product=self.product_untracked, quantity=1)
        c2 = Cart.objects.create(user=self.other_customer, store=self.store, coupon=self.one_use_coupon)
        CartItem.objects.create(cart=c2, product=self.product_untracked, quantity=1)

        # Validate + pending order creation must NOT consume CouponUsage
        self.client.force_authenticate(user=self.customer)
        self.assertEqual(
            self.client.post(
                '/api/checkout/validate/',
                {'address_id': str(self.addr_serviceable.id), 'store_id': self.store.id},
                format='json',
            ).status_code,
            status.HTTP_200_OK,
        )
        o1_res = self.client.post(
            '/api/orders/',
            {'address_id': str(self.addr_serviceable.id), 'store_id': self.store.id, 'payment_method': 'razorpay'},
            format='json',
        )
        self.assertEqual(o1_res.status_code, status.HTTP_201_CREATED)
        o1_id = o1_res.data['id']
        self.assertEqual(CouponUsage.objects.filter(coupon=self.one_use_coupon).count(), 0)

        # Customer 2 also creates pending order before Customer 1 pays (usage still 0)
        self.client.force_authenticate(user=self.other_customer)
        o2_res = self.client.post(
            '/api/orders/',
            {'address_id': str(self.addr_other.id), 'store_id': self.store.id, 'payment_method': 'razorpay'},
            format='json',
        )
        self.assertEqual(o2_res.status_code, status.HTTP_201_CREATED)
        o2_id = o2_res.data['id']

        # Customer 1 completes payment -> usage finalized = 1
        mock_urlopen.side_effect = [
            _FakeHttpResponse({'id': 'order_once_1', 'amount': 15000, 'currency': 'INR', 'status': 'created'}),
            _FakeHttpResponse({'id': 'order_once_2', 'amount': 15000, 'currency': 'INR', 'status': 'created'}),
        ]
        self.client.force_authenticate(user=self.customer)
        self.client.post(f'/api/orders/{o1_id}/payment/create/', {}, format='json')
        sig1 = _sign_razorpay_payment('order_once_1', 'pay_once_1', 'rzp_test_unit_secret')
        v1 = self.client.post(
            f'/api/orders/{o1_id}/payment/verify/',
            {'razorpay_order_id': 'order_once_1', 'razorpay_payment_id': 'pay_once_1', 'razorpay_signature': sig1},
            format='json',
        )
        self.assertEqual(v1.status_code, status.HTTP_200_OK)
        self.assertEqual(CouponUsage.objects.filter(coupon=self.one_use_coupon).count(), 1)

        # Concurrent pending Order 2 attempting verification after ONCEONLY exhaustion:
        # real capture IS persisted on Payment & Order, requires_manual_review is flagged, and returns 409.
        self.client.force_authenticate(user=self.other_customer)
        self.client.post(f'/api/orders/{o2_id}/payment/create/', {}, format='json')
        sig2 = _sign_razorpay_payment('order_once_2', 'pay_once_2', 'rzp_test_unit_secret')
        v2 = self.client.post(
            f'/api/orders/{o2_id}/payment/verify/',
            {'razorpay_order_id': 'order_once_2', 'razorpay_payment_id': 'pay_once_2', 'razorpay_signature': sig2},
            format='json',
        )
        self.assertEqual(v2.status_code, status.HTTP_409_CONFLICT)
        o2 = Order.objects.get(id=o2_id)
        self.assertEqual(o2.payment_status, PaymentStatus.PAID)
        self.assertEqual(o2.order_status, OrderStatus.PENDING)
        self.assertTrue(o2.requires_manual_review)
        self.assertEqual(o2.payments.get(gateway_order_id='order_once_2').status, PaymentStatus.PAID)
        self.assertEqual(CouponUsage.objects.filter(coupon=self.one_use_coupon).count(), 1)

        # If Customer 1 cancels Order 1, CouponUsage is released and Customer 1 (with new cart) can redeem again
        self.client.force_authenticate(user=self.customer)
        self.assertEqual(
            self.client.post(f'/api/orders/{o1_id}/cancel/', {}, format='json').status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(CouponUsage.objects.filter(coupon=self.one_use_coupon).count(), 0)

    def test_per_user_limit_enforced_with_cod_and_auto_store_resolution_via_jwt(self) -> None:
        per_user_coupon = Coupon.objects.create(
            code='USERONCE',
            discount_type=DiscountType.FIXED,
            discount_value=Decimal('25.00'),
            minimum_cart_value=Decimal('50.00'),
            max_total_uses=10,
            max_uses_per_user=1,
            is_active=True,
        )

        # Register real customer -> authenticate with Bearer JWT -> add storeless cart & default address
        reg = self.client.post(
            '/api/auth/register/',
            {
                'first_name': 'Real',
                'last_name': 'Buyer',
                'email': 'realbuyer@example.com',
                'phone_number': '9876543210',
                'password': 'StrongPassword123!',
                'password_confirm': 'StrongPassword123!',
            },
            format='json',
        )
        self.assertEqual(reg.status_code, status.HTTP_201_CREATED)
        jwt_client = APIClient()
        jwt_client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg.data['tokens']['access']}")

        addr = jwt_client.post(
            '/api/addresses/',
            {
                'full_name': 'Real Buyer',
                'phone_number': '9876543210',
                'address_line_1': '10 Fort Road',
                'city': 'Chitradurga',
                'state': 'Karnataka',
                'pincode': '577501',
                'address_type': 'home',
                'is_default': True,
            },
            format='json',
        )
        self.assertEqual(addr.status_code, status.HTTP_201_CREATED)

        self.assertEqual(
            jwt_client.post(
                '/api/cart/items/',
                {'product_id': str(self.product_untracked.id), 'quantity': 1},
                format='json',
            ).status_code,
            status.HTTP_201_CREATED,
        )
        self.assertEqual(
            jwt_client.post('/api/cart/coupon/', {'code': 'USERONCE'}, format='json').status_code,
            status.HTTP_200_OK,
        )

        # Checkout validate without store_id or address_id resolves default address & serviceable store automatically
        val_res = jwt_client.post('/api/checkout/validate/', {}, format='json')
        self.assertEqual(val_res.status_code, status.HTTP_200_OK)
        self.assertEqual(val_res.data['store']['id'], self.store.id)

        # First COD order confirms immediately & consumes user's 1 allowance
        ord1 = jwt_client.post('/api/orders/', {'payment_method': 'cod'}, format='json')
        self.assertEqual(ord1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(ord1.data['order_status'], OrderStatus.CONFIRMED)
        self.assertEqual(CouponUsage.objects.filter(coupon=per_user_coupon).count(), 1)

        # Trying to re-apply USERONCE for a second order is blocked
        jwt_client.post('/api/cart/items/', {'product_id': str(self.product_untracked.id), 'quantity': 1}, format='json')
        re_apply = jwt_client.post('/api/cart/coupon/', {'code': 'USERONCE'}, format='json')
        self.assertEqual(re_apply.status_code, status.HTTP_400_BAD_REQUEST)

        # Other customer can still use USERONCE (global uses = 10)
        self.client.force_authenticate(user=self.other_customer)
        c_other = Cart.objects.create(user=self.other_customer, store=self.store, coupon=per_user_coupon)
        CartItem.objects.create(cart=c_other, product=self.product_untracked, quantity=1)
        ord_other = self.client.post(
            '/api/orders/',
            {'address_id': str(self.addr_other.id), 'store_id': self.store.id, 'payment_method': 'cod'},
            format='json',
        )
        self.assertEqual(ord_other.status_code, status.HTTP_201_CREATED)
        self.assertEqual(CouponUsage.objects.filter(coupon=per_user_coupon).count(), 2)


@override_settings(
    RAZORPAY_KEY_ID='rzp_test_unit_key',
    RAZORPAY_KEY_SECRET='rzp_test_unit_secret',
    RAZORPAY_WEBHOOK_SECRET='rzp_test_webhook_secret',
    RAZORPAY_MODE='test',
)
class InventoryReservationApiTests(_CheckoutFixturesMixin, APITestCase):
    """Tests for finite inventory reservation, non-negative bounds, duplicate-release safety, expiry, and NULL stock."""

    def setUp(self) -> None:
        self.client = APIClient()
        self._create_base_fixtures()

    @patch('apps.orders.gateways.urllib.request.urlopen')
    def test_finite_stock_reservation_confirmation_release_and_duplicate_release_prevention(self, mock_urlopen) -> None:
        # Start with finite stock_quantity = 4
        c1 = Cart.objects.create(user=self.customer, store=self.store)
        CartItem.objects.create(cart=c1, product=self.product_tracked, quantity=3)

        self.client.force_authenticate(user=self.customer)
        ord1 = self.client.post(
            '/api/orders/',
            {'address_id': str(self.addr_serviceable.id), 'store_id': self.store.id, 'payment_method': 'razorpay'},
            format='json',
        )
        self.assertEqual(ord1.status_code, status.HTTP_201_CREATED)
        order1 = Order.objects.get(id=ord1.data['id'])
        self.product_tracked.refresh_from_db()
        self.assertEqual(self.product_tracked.stock_quantity, 1)
        res1 = InventoryReservation.objects.get(order=order1, product=self.product_tracked)
        self.assertEqual(res1.status, ReservationStatus.RESERVED)
        self.assertEqual(res1.reserved_quantity, 3)
        self.assertIsNotNone(res1.expires_at)

        # Second buyer requesting 2 units is blocked because only 1 remains unreserved
        c2 = Cart.objects.create(user=self.other_customer, store=self.store)
        CartItem.objects.create(cart=c2, product=self.product_tracked, quantity=2)
        self.client.force_authenticate(user=self.other_customer)
        fail_res = self.client.post(
            '/api/orders/',
            {'address_id': str(self.addr_other.id), 'store_id': self.store.id, 'payment_method': 'cod'},
            format='json',
        )
        self.assertEqual(fail_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.product_tracked.refresh_from_db()
        self.assertEqual(self.product_tracked.stock_quantity, 1)

        # Confirming payment retains reservation as CONFIRMED without double-decrementing stock
        mock_urlopen.return_value = _FakeHttpResponse(
            {'id': 'order_inv_1', 'amount': 20000, 'currency': 'INR', 'status': 'created'}
        )
        self.client.force_authenticate(user=self.customer)
        self.client.post(f'/api/orders/{order1.id}/payment/create/', {}, format='json')
        sig = _sign_razorpay_payment('order_inv_1', 'pay_inv_1', 'rzp_test_unit_secret')
        ver = self.client.post(
            f'/api/orders/{order1.id}/payment/verify/',
            {'razorpay_order_id': 'order_inv_1', 'razorpay_payment_id': 'pay_inv_1', 'razorpay_signature': sig},
            format='json',
        )
        self.assertEqual(ver.status_code, status.HTTP_200_OK)
        res1.refresh_from_db()
        self.product_tracked.refresh_from_db()
        self.assertEqual(res1.status, ReservationStatus.CONFIRMED)
        self.assertEqual(self.product_tracked.stock_quantity, 1)

        # Cancelling order releases stock back to 4 exactly once
        cancel_res = self.client.post(f'/api/orders/{order1.id}/cancel/', {}, format='json')
        self.assertEqual(cancel_res.status_code, status.HTTP_200_OK)
        self.product_tracked.refresh_from_db()
        res1.refresh_from_db()
        self.assertEqual(self.product_tracked.stock_quantity, 4)
        self.assertEqual(res1.status, ReservationStatus.RELEASED)

        # Duplicate manual release call cannot restore stock a second time
        with transaction.atomic():
            released_again = release_order_inventory_reservations(order1, reason='duplicate_attempt')
        self.assertEqual(released_again, 0)
        self.product_tracked.refresh_from_db()
        self.assertEqual(self.product_tracked.stock_quantity, 4)

    def test_expired_pending_orders_release_inventory_via_lazy_and_command_sweep(self) -> None:
        # Order A expires via release_expired_orders command; Order B expires lazily on /payment/create/
        c1 = Cart.objects.create(user=self.customer, store=self.store)
        CartItem.objects.create(cart=c1, product=self.product_tracked, quantity=2)
        self.client.force_authenticate(user=self.customer)
        o1 = self.client.post(
            '/api/orders/',
            {'address_id': str(self.addr_serviceable.id), 'store_id': self.store.id, 'payment_method': 'razorpay'},
            format='json',
        )
        self.assertEqual(o1.status_code, status.HTTP_201_CREATED)

        c2 = Cart.objects.create(user=self.other_customer, store=self.store)
        CartItem.objects.create(cart=c2, product=self.product_tracked, quantity=2)
        self.client.force_authenticate(user=self.other_customer)
        o2 = self.client.post(
            '/api/orders/',
            {'address_id': str(self.addr_other.id), 'store_id': self.store.id, 'payment_method': 'razorpay'},
            format='json',
        )
        self.assertEqual(o2.status_code, status.HTTP_201_CREATED)

        self.product_tracked.refresh_from_db()
        self.assertEqual(self.product_tracked.stock_quantity, 0)

        past = timezone.now() - timedelta(minutes=2)
        Order.objects.filter(id=o2.data['id']).update(payment_expires_at=past)
        late_pay = self.client.post(f"/api/orders/{o2.data['id']}/payment/create/", {}, format='json')
        self.assertEqual(late_pay.status_code, status.HTTP_400_BAD_REQUEST)
        self.product_tracked.refresh_from_db()
        self.assertEqual(self.product_tracked.stock_quantity, 2)
        self.assertEqual(Order.objects.get(id=o2.data['id']).order_status, OrderStatus.FAILED)

        Order.objects.filter(id=o1.data['id']).update(payment_expires_at=past)
        call_command('release_expired_orders', '--limit=50')
        self.product_tracked.refresh_from_db()
        self.assertEqual(self.product_tracked.stock_quantity, 4)
        self.assertEqual(Order.objects.get(id=o1.data['id']).order_status, OrderStatus.FAILED)
        self.assertEqual(
            InventoryReservation.objects.filter(status=ReservationStatus.RELEASED).count(),
            2,
        )

    @override_settings(MAX_UNTRACKED_STOCK_ORDER_QTY=5)
    def test_null_stock_respects_max_untracked_order_cap_without_fabricating_stock(self) -> None:
        self.client.force_authenticate(user=self.customer)
        # Adding 6 untracked units fails configurable ceiling
        over = self.client.post(
            '/api/cart/items/',
            {'product_id': str(self.product_untracked.id), 'quantity': 6, 'store_id': self.store.id},
            format='json',
        )
        self.assertEqual(over.status_code, status.HTTP_400_BAD_REQUEST)

        # Adding 3 succeeds and leaves stock_quantity strictly None after order creation
        ok = self.client.post(
            '/api/cart/items/',
            {'product_id': str(self.product_untracked.id), 'quantity': 3, 'store_id': self.store.id},
            format='json',
        )
        self.assertEqual(ok.status_code, status.HTTP_201_CREATED)
        ord_res = self.client.post(
            '/api/orders/',
            {'address_id': str(self.addr_serviceable.id), 'store_id': self.store.id, 'payment_method': 'cod'},
            format='json',
        )
        self.assertEqual(ord_res.status_code, status.HTTP_201_CREATED)
        self.product_untracked.refresh_from_db()
        self.assertIsNone(self.product_untracked.stock_quantity)
        self.assertEqual(InventoryReservation.objects.filter(order_id=ord_res.data['id']).count(), 0)


@override_settings(
    RAZORPAY_KEY_ID='rzp_test_unit_key',
    RAZORPAY_KEY_SECRET='rzp_test_unit_secret',
    RAZORPAY_WEBHOOK_SECRET='rzp_test_webhook_secret',
    RAZORPAY_MODE='test',
    ALLOW_LIVE_PAYMENTS=False,
)
class WebhookAndGatewayHardeningTests(_CheckoutFixturesMixin, APITestCase):
    """Tests for strict webhook amount/currency checks, gateway mismatch guards, multi-attempt captures, and refunds."""

    def setUp(self) -> None:
        self.client = APIClient()
        self._create_base_fixtures()

    def _setup_order(self) -> Order:
        cart, _ = Cart.objects.get_or_create(user=self.customer, store=self.store)
        cart.coupon = self.coupon
        cart.save(update_fields=['coupon', 'updated_at'])
        CartItem.objects.create(cart=cart, product=self.product_untracked, quantity=2)
        self.client.force_authenticate(user=self.customer)
        res = self.client.post(
            '/api/orders/',
            {'address_id': str(self.addr_serviceable.id), 'store_id': self.store.id, 'payment_method': 'razorpay'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        return Order.objects.get(id=res.data['id'])

    @patch('apps.orders.gateways.urllib.request.urlopen')
    def test_webhook_rejects_missing_malformed_and_mismatched_amount_and_currency(self, mock_urlopen) -> None:
        order = self._setup_order()
        mock_urlopen.return_value = _FakeHttpResponse(
            {'id': 'order_strict_wh_1', 'amount': 29000, 'currency': 'INR', 'status': 'created'}
        )
        self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
        self.client.force_authenticate(user=None)

        bad_cases = [
            ('missing_amount', {'id': 'pay_x1', 'order_id': 'order_strict_wh_1', 'currency': 'INR'}),
            ('missing_currency', {'id': 'pay_x2', 'order_id': 'order_strict_wh_1', 'amount': 29000}),
            ('string_non_num', {'id': 'pay_x3', 'order_id': 'order_strict_wh_1', 'amount': 'abc', 'currency': 'INR'}),
            ('float_amount', {'id': 'pay_x4', 'order_id': 'order_strict_wh_1', 'amount': 29000.5, 'currency': 'INR'}),
            ('zero_amount', {'id': 'pay_x5', 'order_id': 'order_strict_wh_1', 'amount': 0, 'currency': 'INR'}),
            ('wrong_amount', {'id': 'pay_x6', 'order_id': 'order_strict_wh_1', 'amount': 28999, 'currency': 'INR'}),
            ('wrong_currency', {'id': 'pay_x7', 'order_id': 'order_strict_wh_1', 'amount': 29000, 'currency': 'USD'}),
        ]
        for label, entity in bad_cases:
            body = json.dumps({'event': 'payment.captured', 'payload': {'payment': {'entity': entity}}}).encode('utf-8')
            resp = self.client.post(
                '/api/payments/webhook/',
                data=body,
                content_type='application/json',
                HTTP_X_RAZORPAY_SIGNATURE=_sign_webhook_body(body, 'rzp_test_webhook_secret'),
                HTTP_X_RAZORPAY_EVENT_ID=f'evt_{label}',
            )
            self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST, label)
            evt = PaymentWebhookEvent.objects.get(event_id=f'evt_{label}')
            self.assertEqual(evt.processing_status, WebhookProcessingStatus.FAILED, label)
            order.refresh_from_db()
            self.assertEqual(order.payment_status, PaymentStatus.PENDING, label)

        # Valid webhook succeeds cleanly even after failed attempts
        ok_body = json.dumps(
            {
                'event': 'payment.captured',
                'payload': {
                    'payment': {
                        'entity': {
                            'id': 'pay_strict_ok',
                            'order_id': 'order_strict_wh_1',
                            'amount': 29000,
                            'currency': 'INR',
                            'status': 'captured',
                        }
                    }
                },
            }
        ).encode('utf-8')
        ok_resp = self.client.post(
            '/api/payments/webhook/',
            data=ok_body,
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE=_sign_webhook_body(ok_body, 'rzp_test_webhook_secret'),
            HTTP_X_RAZORPAY_EVENT_ID='evt_strict_ok',
        )
        self.assertEqual(ok_resp.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, PaymentStatus.PAID)
        self.assertEqual(order.order_status, OrderStatus.CONFIRMED)

    @patch('apps.orders.gateways.urllib.request.urlopen')
    def test_gateway_response_validation_and_reuse_mode_check(self, mock_urlopen) -> None:
        order = self._setup_order()
        self.client.force_authenticate(user=self.customer)

        # Upstream returns mismatched amount -> rejected 502
        mock_urlopen.return_value = _FakeHttpResponse({'id': 'order_bad_amt', 'amount': 100, 'currency': 'INR'})
        self.assertEqual(
            self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json').status_code,
            status.HTTP_502_BAD_GATEWAY,
        )

        # Upstream returns non-INR currency -> rejected 502
        mock_urlopen.return_value = _FakeHttpResponse({'id': 'order_bad_cur', 'amount': 29000, 'currency': 'USD'})
        self.assertEqual(
            self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json').status_code,
            status.HTTP_502_BAD_GATEWAY,
        )

        # Valid create succeeds
        mock_urlopen.return_value = _FakeHttpResponse({'id': 'order_valid_reuse', 'amount': 29000, 'currency': 'INR'})
        self.assertEqual(
            self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json').status_code,
            status.HTTP_200_OK,
        )

        # Reusing existing pending payment refuses live mode bypass
        with override_settings(RAZORPAY_MODE='live', ALLOW_LIVE_PAYMENTS=False):
            self.assertEqual(
                self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json').status_code,
                status.HTTP_400_BAD_REQUEST,
            )

    @patch('apps.orders.gateways.urllib.request.urlopen')
    def test_multiple_payment_attempts_delayed_failure_and_duplicate_capture_reconciliation(self, mock_urlopen) -> None:
        order = self._setup_order()
        self.client.force_authenticate(user=self.customer)

        # Attempt #1 created then failed invalid sig -> Attempt #2 created & verified
        mock_urlopen.side_effect = [
            _FakeHttpResponse({'id': 'order_att_1', 'amount': 29000, 'currency': 'INR'}),
            _FakeHttpResponse({'id': 'order_att_2', 'amount': 29000, 'currency': 'INR'}),
        ]
        self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
        self.assertEqual(
            self.client.post(
                f'/api/orders/{order.id}/payment/verify/',
                {'razorpay_order_id': 'order_att_1', 'razorpay_payment_id': 'pay_att_1', 'razorpay_signature': 'bad'},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
        sig2 = _sign_razorpay_payment('order_att_2', 'pay_att_2', 'rzp_test_unit_secret')
        self.assertEqual(
            self.client.post(
                f'/api/orders/{order.id}/payment/verify/',
                {'razorpay_order_id': 'order_att_2', 'razorpay_payment_id': 'pay_att_2', 'razorpay_signature': sig2},
                format='json',
            ).status_code,
            status.HTTP_200_OK,
        )

        # Delayed payment.failed webhook on Attempt #1 after Attempt #2 settled order -> leaves order PAID
        self.client.force_authenticate(user=None)
        fail1 = json.dumps(
            {
                'event': 'payment.failed',
                'payload': {
                    'payment': {
                        'entity': {
                            'id': 'pay_att_1',
                            'order_id': 'order_att_1',
                            'amount': 29000,
                            'currency': 'INR',
                        }
                    }
                },
            }
        ).encode('utf-8')
        f_res = self.client.post(
            '/api/payments/webhook/',
            data=fail1,
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE=_sign_webhook_body(fail1, 'rzp_test_webhook_secret'),
            HTTP_X_RAZORPAY_EVENT_ID='evt_late_fail_att1',
        )
        self.assertEqual(f_res.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, PaymentStatus.PAID)
        self.assertEqual(order.order_status, OrderStatus.CONFIRMED)

        # Delayed payment.captured webhook on Attempt #1 (customer paid twice!) -> persists capture & flags manual review
        cap1 = json.dumps(
            {
                'event': 'payment.captured',
                'payload': {
                    'payment': {
                        'entity': {
                            'id': 'pay_att_1_captured',
                            'order_id': 'order_att_1',
                            'amount': 29000,
                            'currency': 'INR',
                        }
                    }
                },
            }
        ).encode('utf-8')
        c_res = self.client.post(
            '/api/payments/webhook/',
            data=cap1,
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE=_sign_webhook_body(cap1, 'rzp_test_webhook_secret'),
            HTTP_X_RAZORPAY_EVENT_ID='evt_dup_cap_att1',
        )
        self.assertEqual(c_res.status_code, status.HTTP_200_OK)
        self.assertTrue(c_res.data['duplicate_capture'])
        self.assertTrue(c_res.data['requires_manual_review'])
        order.refresh_from_db()
        self.assertTrue(order.requires_manual_review)
        self.assertEqual(Payment.objects.get(gateway_order_id='order_att_1').status, PaymentStatus.PAID)
        self.assertEqual(CouponUsage.objects.filter(order=order).count(), 1)

        # Secondary /payment/verify/ called after Attempt #1 already paid via webhook also persists & returns 409
        order_rev = self._setup_order()
        mock_urlopen.side_effect = [
            _FakeHttpResponse({'id': 'order_rev_1', 'amount': 29000, 'currency': 'INR'}),
            _FakeHttpResponse({'id': 'order_rev_2', 'amount': 29000, 'currency': 'INR'}),
        ]
        self.client.force_authenticate(user=self.customer)
        self.client.post(f'/api/orders/{order_rev.id}/payment/create/', {}, format='json')
        Payment.objects.filter(order=order_rev).update(status=PaymentStatus.FAILED)
        self.client.post(f'/api/orders/{order_rev.id}/payment/create/', {}, format='json')

        # Webhook settles Attempt #1
        self.client.force_authenticate(user=None)
        rev_wh = json.dumps(
            {
                'event': 'payment.captured',
                'payload': {'payment': {'entity': {'id': 'pay_rev_1', 'order_id': 'order_rev_1', 'amount': 29000, 'currency': 'INR'}}},
            }
        ).encode('utf-8')
        self.assertEqual(
            self.client.post(
                '/api/payments/webhook/',
                data=rev_wh,
                content_type='application/json',
                HTTP_X_RAZORPAY_SIGNATURE=_sign_webhook_body(rev_wh, 'rzp_test_webhook_secret'),
                HTTP_X_RAZORPAY_EVENT_ID='evt_rev_wh_1',
            ).status_code,
            status.HTTP_200_OK,
        )

        # Now client also submits valid verify for Attempt #2 -> recorded as PAID + 409 conflict
        self.client.force_authenticate(user=self.customer)
        sig_rev2 = _sign_razorpay_payment('order_rev_2', 'pay_rev_2', 'rzp_test_unit_secret')
        dup_v = self.client.post(
            f'/api/orders/{order_rev.id}/payment/verify/',
            {'razorpay_order_id': 'order_rev_2', 'razorpay_payment_id': 'pay_rev_2', 'razorpay_signature': sig_rev2},
            format='json',
        )
        self.assertEqual(dup_v.status_code, status.HTTP_409_CONFLICT)
        order_rev.refresh_from_db()
        self.assertTrue(order_rev.requires_manual_review)
        self.assertEqual(Payment.objects.get(gateway_order_id='order_rev_2').status, PaymentStatus.PAID)

    @patch('apps.orders.gateways.urllib.request.urlopen')
    def test_cumulative_partial_refunds_duplicate_and_out_of_order_refund_accounting(self, mock_urlopen) -> None:
        order = self._setup_order()
        mock_urlopen.return_value = _FakeHttpResponse({'id': 'order_ref_multi', 'amount': 29000, 'currency': 'INR'})
        self.client.force_authenticate(user=self.customer)
        self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
        sig = _sign_razorpay_payment('order_ref_multi', 'pay_ref_multi', 'rzp_test_unit_secret')

        # Out-of-order refund arriving BEFORE payment capture is ignored
        self.client.force_authenticate(user=None)
        pre_ref = json.dumps(
            {
                'event': 'refund.processed',
                'payload': {'refund': {'entity': {'id': 'rfnd_ooo', 'payment_id': 'pay_ref_multi', 'amount': 10000, 'currency': 'INR'}}},
            }
        ).encode('utf-8')
        self.assertEqual(
            self.client.post(
                '/api/payments/webhook/',
                data=pre_ref,
                content_type='application/json',
                HTTP_X_RAZORPAY_SIGNATURE=_sign_webhook_body(pre_ref, 'rzp_test_webhook_secret'),
                HTTP_X_RAZORPAY_EVENT_ID='evt_ref_ooo',
            ).data['status'],
            WebhookProcessingStatus.IGNORED,
        )

        # Capture payment
        self.client.force_authenticate(user=self.customer)
        self.assertEqual(
            self.client.post(
                f'/api/orders/{order.id}/payment/verify/',
                {'razorpay_order_id': 'order_ref_multi', 'razorpay_payment_id': 'pay_ref_multi', 'razorpay_signature': sig},
                format='json',
            ).status_code,
            status.HTTP_200_OK,
        )
        self.client.force_authenticate(user=None)

        # Partial refund #1: 10000 paise (₹100.00 / ₹290.00) -> PARTIALLY_REFUNDED
        r1 = json.dumps(
            {
                'event': 'refund.processed',
                'payload': {'refund': {'entity': {'id': 'rfnd_1', 'payment_id': 'pay_ref_multi', 'amount': 10000, 'currency': 'INR'}}},
            }
        ).encode('utf-8')
        self.assertEqual(
            self.client.post(
                '/api/payments/webhook/',
                data=r1,
                content_type='application/json',
                HTTP_X_RAZORPAY_SIGNATURE=_sign_webhook_body(r1, 'rzp_test_webhook_secret'),
                HTTP_X_RAZORPAY_EVENT_ID='evt_rfnd_1',
            ).status_code,
            status.HTTP_200_OK,
        )
        order.refresh_from_db()
        pay = Payment.objects.get(gateway_payment_id='pay_ref_multi')
        self.assertEqual(order.payment_status, PaymentStatus.PARTIALLY_REFUNDED)
        self.assertEqual(pay.refunded_amount, Decimal('100.00'))

        # Replay SAME gateway refund ID with different event ID -> ignored cleanly without doubling ₹100
        self.assertEqual(
            self.client.post(
                '/api/payments/webhook/',
                data=r1,
                content_type='application/json',
                HTTP_X_RAZORPAY_SIGNATURE=_sign_webhook_body(r1, 'rzp_test_webhook_secret'),
                HTTP_X_RAZORPAY_EVENT_ID='evt_rfnd_1_dup_id',
            ).data['status'],
            WebhookProcessingStatus.IGNORED,
        )
        pay.refresh_from_db()
        self.assertEqual(pay.refunded_amount, Decimal('100.00'))

        # Over-refund while partially refunded (10000 + 20000 > 29000) rejected cleanly with 400
        r_over = json.dumps(
            {
                'event': 'refund.processed',
                'payload': {'refund': {'entity': {'id': 'rfnd_over_part', 'payment_id': 'pay_ref_multi', 'amount': 20000, 'currency': 'INR'}}},
            }
        ).encode('utf-8')
        self.assertEqual(
            self.client.post(
                '/api/payments/webhook/',
                data=r_over,
                content_type='application/json',
                HTTP_X_RAZORPAY_SIGNATURE=_sign_webhook_body(r_over, 'rzp_test_webhook_secret'),
                HTTP_X_RAZORPAY_EVENT_ID='evt_rfnd_over_part',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        pay.refresh_from_db()
        self.assertEqual(pay.refunded_amount, Decimal('100.00'))

        # Partial refund #2: remaining 19000 paise (cumulative 29000 == 29000) -> REFUNDED
        r2 = json.dumps(
            {
                'event': 'refund.processed',
                'payload': {'refund': {'entity': {'id': 'rfnd_2', 'payment_id': 'pay_ref_multi', 'amount': 19000, 'currency': 'INR'}}},
            }
        ).encode('utf-8')
        self.assertEqual(
            self.client.post(
                '/api/payments/webhook/',
                data=r2,
                content_type='application/json',
                HTTP_X_RAZORPAY_SIGNATURE=_sign_webhook_body(r2, 'rzp_test_webhook_secret'),
                HTTP_X_RAZORPAY_EVENT_ID='evt_rfnd_2',
            ).status_code,
            status.HTTP_200_OK,
        )
        order.refresh_from_db()
        pay.refresh_from_db()
        self.assertEqual(order.payment_status, PaymentStatus.REFUNDED)
        self.assertEqual(pay.status, PaymentStatus.REFUNDED)
        self.assertEqual(pay.refunded_amount, Decimal('290.00'))
        self.assertEqual(Refund.objects.filter(order=order).count(), 2)

        # Over-refund exceeding captured amount & malformed/missing currency rejected cleanly with 400
        for label, payload_entity in (
            ('missing_cur', {'id': 'rfnd_bad_cur', 'payment_id': 'pay_ref_multi', 'amount': 100}),
            ('bad_amt', {'id': 'rfnd_bad_amt', 'payment_id': 'pay_ref_multi', 'amount': 'invalid', 'currency': 'INR'}),
            ('over_ref', {'id': 'rfnd_over', 'payment_id': 'pay_ref_multi', 'amount': 500, 'currency': 'INR'}),
        ):
            r_bad = json.dumps({'event': 'refund.processed', 'payload': {'refund': {'entity': payload_entity}}}).encode('utf-8')
            res_bad = self.client.post(
                '/api/payments/webhook/',
                data=r_bad,
                content_type='application/json',
                HTTP_X_RAZORPAY_SIGNATURE=_sign_webhook_body(r_bad, 'rzp_test_webhook_secret'),
                HTTP_X_RAZORPAY_EVENT_ID=f'evt_{label}',
            )
            if label != 'over_ref':
                self.assertEqual(res_bad.status_code, status.HTTP_400_BAD_REQUEST, label)
            else:
                # Over-refund hits IGNORED once payment status is already REFUNDED cleanly
                self.assertEqual(res_bad.data['status'], WebhookProcessingStatus.IGNORED, label)
            self.assertEqual(Refund.objects.filter(order=order).count(), 2, label)


@override_settings(
    RAZORPAY_KEY_ID='rzp_test_unit_key',
    RAZORPAY_KEY_SECRET='rzp_test_unit_secret',
    RAZORPAY_WEBHOOK_SECRET='rzp_test_webhook_secret',
    RAZORPAY_MODE='test',
)
class AdminPaymentGateAndRefundTests(_CheckoutFixturesMixin, APITestCase):
    """Verify staff APIs and Django Admin actions cannot advance unpaid Razorpay orders."""

    def setUp(self) -> None:
        self.client = APIClient()
        self._create_base_fixtures()

    @patch('apps.orders.gateways.urllib.request.urlopen')
    def test_unpaid_razorpay_blocked_from_admin_progression_while_cod_and_paid_work(self, mock_urlopen) -> None:
        c = Cart.objects.create(user=self.customer, store=self.store)
        CartItem.objects.create(cart=c, product=self.product_tracked, quantity=2)
        self.client.force_authenticate(user=self.customer)
        ord_res = self.client.post(
            '/api/orders/',
            {'address_id': str(self.addr_serviceable.id), 'store_id': self.store.id, 'payment_method': 'razorpay'},
            format='json',
        )
        order_id = ord_res.data['id']
        order = Order.objects.get(id=order_id)

        # Admin API blocks CONFIRMED / PROCESSING while payment_status == PENDING
        self.client.force_authenticate(user=self.staff)
        for blocked_status in (OrderStatus.CONFIRMED,):
            self.assertEqual(
                self.client.patch(
                    f'/api/orders/admin/{order_id}/status/',
                    {'order_status': blocked_status},
                    format='json',
                ).status_code,
                status.HTTP_400_BAD_REQUEST,
            )

        # Django Admin bulk action also refuses unpaid confirmation/progression cleanly
        model_admin = OrderAdmin(Order, AdminSite())
        rf = RequestFactory()
        admin_req = rf.post('/admin/orders/order/')
        admin_req.user = self.staff
        from django.contrib.messages.storage.fallback import FallbackStorage

        setattr(admin_req, 'session', 'session')
        setattr(admin_req, '_messages', FallbackStorage(admin_req))
        model_admin.mark_processing(admin_req, Order.objects.filter(id=order_id))
        order.refresh_from_db()
        self.assertEqual(order.order_status, OrderStatus.PENDING)

        # Once verified PAID cleanly, admin advances CONFIRMED -> PROCESSING -> SHIPPED -> DELIVERED
        mock_urlopen.return_value = _FakeHttpResponse({'id': 'order_adm_1', 'amount': 15000, 'currency': 'INR'})
        self.client.force_authenticate(user=self.customer)
        self.client.post(f'/api/orders/{order_id}/payment/create/', {}, format='json')
        sig = _sign_razorpay_payment('order_adm_1', 'pay_adm_1', 'rzp_test_unit_secret')
        self.assertEqual(
            self.client.post(
                f'/api/orders/{order_id}/payment/verify/',
                {'razorpay_order_id': 'order_adm_1', 'razorpay_payment_id': 'pay_adm_1', 'razorpay_signature': sig},
                format='json',
            ).status_code,
            status.HTTP_200_OK,
        )

        self.client.force_authenticate(user=self.staff)
        model_admin.mark_processing(admin_req, Order.objects.filter(id=order_id))
        order.refresh_from_db()
        self.assertEqual(order.order_status, OrderStatus.PROCESSING)

        # If flagged requires_manual_review, admin advance to SHIPPED is blocked
        Order.objects.filter(id=order_id).update(requires_manual_review=True)
        self.assertEqual(
            self.client.patch(
                f'/api/orders/admin/{order_id}/status/',
                {'order_status': OrderStatus.SHIPPED},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Admin marking a separate PENDING unpaid Razorpay order FAILED releases its finite reservation back to stock
        c2 = Cart.objects.create(user=self.other_customer, store=self.store)
        CartItem.objects.create(cart=c2, product=self.product_tracked, quantity=2)
        self.client.force_authenticate(user=self.other_customer)
        o2_res = self.client.post(
            '/api/orders/',
            {'address_id': str(self.addr_other.id), 'store_id': self.store.id, 'payment_method': 'razorpay'},
            format='json',
        )
        self.assertEqual(o2_res.status_code, status.HTTP_201_CREATED)
        self.product_tracked.refresh_from_db()
        self.assertEqual(self.product_tracked.stock_quantity, 0)

        self.client.force_authenticate(user=self.staff)
        fail_res = self.client.patch(
            f"/api/orders/admin/{o2_res.data['id']}/status/",
            {'order_status': OrderStatus.FAILED, 'note': 'Gateway timeout cleanup'},
            format='json',
        )
        self.assertEqual(fail_res.status_code, status.HTTP_200_OK)
        self.product_tracked.refresh_from_db()
        self.assertEqual(self.product_tracked.stock_quantity, 2)


@override_settings(
    RAZORPAY_KEY_ID='rzp_test_unit_key',
    RAZORPAY_KEY_SECRET='rzp_test_unit_secret',
    RAZORPAY_WEBHOOK_SECRET='rzp_test_webhook_secret',
    RAZORPAY_MODE='test',
)
class ConcurrencyPostgresTests(TransactionTestCase):
    """Real multi-threaded PostgreSQL row-lock tests verifying zero overselling and coupon limit safety."""

    def test_concurrent_order_creation_prevents_overselling(self) -> None:
        u1 = User.objects.create_user(username='conc_u1', email='concu1@example.com', password='Password123!')
        u2 = User.objects.create_user(username='conc_u2', email='concu2@example.com', password='Password123!')
        store = Store.objects.create(id=30, name='CONCSTORE', slug='conc-store', is_active=True)
        cat = Category.objects.create(id=30, name='ConcCat', slug='conc-cat', is_active=True)
        product = Product.objects.create(
            external_id=930,
            name='Finite Stock Kit',
            slug='finite-stock-kit',
            category=cat,
            price=Decimal('100.00'),
            stock_quantity=5,
            is_available=True,
            is_active=True,
        )
        a1 = Address.objects.create(
            user=u1, full_name='U1', phone_number='9876543210', address_line_1='1 Rd', city='C', state='S', pincode='577501', is_default=True
        )
        a2 = Address.objects.create(
            user=u2, full_name='U2', phone_number='9876543211', address_line_1='2 Rd', city='C', state='S', pincode='577501', is_default=True
        )
        c1 = Cart.objects.create(user=u1, store=store)
        CartItem.objects.create(cart=c1, product=product, quantity=4)
        c2 = Cart.objects.create(user=u2, store=store)
        CartItem.objects.create(cart=c2, product=product, quantity=4)

        barrier = threading.Barrier(2)

        def place(user, addr):
            try:
                barrier.wait(timeout=5)
                order, _ = create_order_from_cart(user, address_id=addr.id, store_id=store.id, payment_method='razorpay')
                return ('ok', order.id)
            except DRFValidationError as exc:
                return ('rejected', str(exc.detail))
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            f1 = pool.submit(place, u1, a1)
            f2 = pool.submit(place, u2, a2)
            results = [f1.result(timeout=15), f2.result(timeout=15)]

        ok_count = sum(1 for tag, _ in results if tag == 'ok')
        rejected_count = sum(1 for tag, _ in results if tag == 'rejected')
        self.assertEqual(ok_count, 1, results)
        self.assertEqual(rejected_count, 1, results)

        product.refresh_from_db()
        self.assertEqual(product.stock_quantity, 1)
        self.assertEqual(Order.objects.count(), 1)
        self.assertEqual(InventoryReservation.objects.filter(status=ReservationStatus.RESERVED).count(), 1)

    def test_concurrent_payment_verifications_never_exceed_coupon_global_limit(self) -> None:
        u1 = User.objects.create_user(username='cu_conc_1', email='cuconc1@example.com', password='Password123!')
        u2 = User.objects.create_user(username='cu_conc_2', email='cuconc2@example.com', password='Password123!')
        store = Store.objects.create(id=31, name='COUPSTORE', slug='coup-store', is_active=True)
        cat = Category.objects.create(id=31, name='CoupCat', slug='coup-cat', is_active=True)
        product = Product.objects.create(
            external_id=931,
            name='Untracked Backdrop',
            slug='untracked-backdrop',
            category=cat,
            price=Decimal('200.00'),
            stock_quantity=None,
            is_available=True,
            is_active=True,
        )
        flash = Coupon.objects.create(
            code='CONC1',
            discount_type=DiscountType.FIXED,
            discount_value=Decimal('50.00'),
            minimum_cart_value=Decimal('100.00'),
            max_total_uses=1,
            max_uses_per_user=1,
            is_active=True,
        )
        a1 = Address.objects.create(
            user=u1, full_name='U1', phone_number='9876543210', address_line_1='1 Rd', city='C', state='S', pincode='577501', is_default=True
        )
        a2 = Address.objects.create(
            user=u2, full_name='U2', phone_number='9876543211', address_line_1='2 Rd', city='C', state='S', pincode='577501', is_default=True
        )
        c1 = Cart.objects.create(user=u1, store=store, coupon=flash)
        CartItem.objects.create(cart=c1, product=product, quantity=1)
        c2 = Cart.objects.create(user=u2, store=store, coupon=flash)
        CartItem.objects.create(cart=c2, product=product, quantity=1)

        o1, _ = create_order_from_cart(u1, address_id=a1.id, store_id=store.id, payment_method='razorpay')
        o2, _ = create_order_from_cart(u2, address_id=a2.id, store_id=store.id, payment_method='razorpay')
        Payment.objects.filter(order=o1).update(gateway_order_id='ord_c1')
        Payment.objects.filter(order=o2).update(gateway_order_id='ord_c2')

        s1 = _sign_razorpay_payment('ord_c1', 'pay_c1', 'rzp_test_unit_secret')
        s2 = _sign_razorpay_payment('ord_c2', 'pay_c2', 'rzp_test_unit_secret')
        barrier = threading.Barrier(2)

        def verify_worker(user, order_id, gw_ord, gw_pay, sig):
            try:
                barrier.wait(timeout=5)
                ord_obj, _, _ = verify_gateway_payment(
                    user,
                    order_id,
                    razorpay_order_id=gw_ord,
                    razorpay_payment_id=gw_pay,
                    razorpay_signature=sig,
                )
                return ('confirmed', ord_obj.id)
            except Exception as exc:
                return ('conflict', getattr(exc, 'code', str(exc)))
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            r1 = pool.submit(verify_worker, u1, o1.id, 'ord_c1', 'pay_c1', s1)
            r2 = pool.submit(verify_worker, u2, o2.id, 'ord_c2', 'pay_c2', s2)
            outcomes = [r1.result(timeout=15), r2.result(timeout=15)]

        confirmed = [o for o in outcomes if o[0] == 'confirmed']
        conflicts = [o for o in outcomes if o[0] == 'conflict']
        self.assertEqual(len(confirmed), 1, outcomes)
        self.assertEqual(len(conflicts), 1, outcomes)
        self.assertEqual(CouponUsage.objects.filter(coupon=flash).count(), 1)
        self.assertEqual(Order.objects.filter(order_status=OrderStatus.CONFIRMED).count(), 1)
        self.assertEqual(Order.objects.filter(requires_manual_review=True).count(), 1)
        self.assertEqual(Order.objects.filter(payment_status=PaymentStatus.PAID).count(), 2)


@override_settings(
    RAZORPAY_KEY_ID='rzp_test_unit_key',
    RAZORPAY_KEY_SECRET='rzp_test_unit_secret',
    RAZORPAY_WEBHOOK_SECRET='rzp_test_webhook_secret',
    RAZORPAY_MODE='test',
    ALLOW_LIVE_PAYMENTS=False,
)
class RazorpayCheckoutCompletionTests(_CheckoutFixturesMixin, APITestCase):
    """Comprehensive tests for Standard Web Checkout edge cases, /payment/fail/, placeholders, and COD independence."""

    def setUp(self) -> None:
        self.client = APIClient()
        self._create_base_fixtures()

    def _make_pending_razorpay_order(self, *, price: Decimal = Decimal('150.00')) -> Order:
        prod = Product.objects.create(
            external_id=None,
            name=f'Test Bouquet {uuid.uuid4().hex[:6]}',
            slug=f'test-bouquet-{uuid.uuid4().hex[:8]}',
            category=self.category,
            price=price,
            stock_quantity=None,
            is_available=True,
            is_active=True,
        )
        cart = Cart.objects.create(user=self.customer, store=self.store)
        CartItem.objects.create(cart=cart, product=prod, quantity=1)
        self.client.force_authenticate(user=self.customer)
        res = self.client.post(
            '/api/orders/',
            {'address_id': str(self.addr_serviceable.id), 'store_id': self.store.id, 'payment_method': 'razorpay'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        return Order.objects.get(id=res.data['id'])

    def test_minimum_amount_100_paise_and_placeholder_credentials_guards(self) -> None:
        # Order total = 0.00 (below 100 paise) when shipping fee waived or zero-subtotal edge case
        order = self._make_pending_razorpay_order(price=Decimal('0.00'))
        Order.objects.filter(id=order.id).update(subtotal=Decimal('0.00'), shipping_charge=Decimal('0.00'), total_amount=Decimal('0.00'))
        self.client.force_authenticate(user=self.customer)

        low_amt = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
        self.assertEqual(low_amt.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(low_amt.data['error']['code'], 'invalid_payment_amount')

        # Placeholder key ID rejected with 503
        with override_settings(RAZORPAY_KEY_ID='YOUR_REGENERATED_TEST_KEY_ID'):
            placeholder_res = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
            self.assertEqual(placeholder_res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
            self.assertEqual(placeholder_res.data['error']['code'], 'gateway_not_configured')

        # Live key blocked even when RAZORPAY_MODE='test'
        with override_settings(RAZORPAY_KEY_ID='rzp_live_blocked_key', RAZORPAY_MODE='test'):
            live_key_res = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
            self.assertEqual(live_key_res.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertEqual(live_key_res.data['error']['code'], 'live_payment_blocked')

    @patch('apps.orders.gateways.urllib.request.urlopen')
    def test_razorpay_auth_failure_missing_verify_fields_and_unauthorized_verify(self, mock_urlopen) -> None:
        import urllib.error

        order = self._make_pending_razorpay_order()
        self.client.force_authenticate(user=self.customer)

        # Simulate upstream 401 from Razorpay REST API -> 502 gateway_auth_failed without leaking credentials
        mock_urlopen.side_effect = urllib.error.HTTPError(
            url='https://api.razorpay.com/v1/orders',
            code=401,
            msg='Unauthorized',
            hdrs=None,
            fp=io.BytesIO(b'{"error":{"description":"Authentication failed"}}'),
        )
        auth_fail = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
        self.assertEqual(auth_fail.status_code, status.HTTP_502_BAD_GATEWAY)
        self.assertEqual(auth_fail.data['error']['code'], 'gateway_auth_failed')
        self.assertNotIn('rzp_test_unit_secret', json.dumps(auth_fail.data))

        # Valid order init -> test missing verification fields & unauthorized user verify
        mock_urlopen.side_effect = None
        mock_urlopen.return_value = _FakeHttpResponse(
            {'id': 'order_rzp_edge_1', 'amount': 20000, 'currency': 'INR', 'status': 'created'}
        )
        init_res = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
        self.assertEqual(init_res.status_code, status.HTTP_200_OK)

        # Missing fields rejected 400
        missing_res = self.client.post(
            f'/api/orders/{order.id}/payment/verify/',
            {'razorpay_order_id': 'order_rzp_edge_1'},
            format='json',
        )
        self.assertEqual(missing_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Other customer attempting verify rejected 404
        sig = _sign_razorpay_payment('order_rzp_edge_1', 'pay_edge_1', 'rzp_test_unit_secret')
        self.client.force_authenticate(user=self.other_customer)
        unauth_verify = self.client.post(
            f'/api/orders/{order.id}/payment/verify/',
            {'razorpay_order_id': 'order_rzp_edge_1', 'razorpay_payment_id': 'pay_edge_1', 'razorpay_signature': sig},
            format='json',
        )
        self.assertEqual(unauth_verify.status_code, status.HTTP_404_NOT_FOUND)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, PaymentStatus.PENDING)

    @patch('apps.orders.gateways.urllib.request.urlopen')
    def test_client_payment_fail_endpoint_retry_lifecycle_and_paid_protection(self, mock_urlopen) -> None:
        order = self._make_pending_razorpay_order()
        mock_urlopen.side_effect = [
            _FakeHttpResponse({'id': 'order_fail_ep_1', 'amount': 20000, 'currency': 'INR', 'status': 'created'}),
            _FakeHttpResponse({'id': 'order_fail_ep_2', 'amount': 20000, 'currency': 'INR', 'status': 'created'}),
        ]
        self.client.force_authenticate(user=self.customer)
        init1 = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
        self.assertEqual(init1.status_code, status.HTTP_200_OK)

        # Other user cannot mark failure
        self.client.force_authenticate(user=self.other_customer)
        self.assertEqual(
            self.client.post(
                f'/api/orders/{order.id}/payment/fail/',
                {'razorpay_order_id': 'order_fail_ep_1', 'error_code': 'BAD_REQUEST_ERROR'},
                format='json',
            ).status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # Owner reports payment.failed -> Payment=FAILED, Order.payment_status=FAILED, Order.order_status=PENDING
        self.client.force_authenticate(user=self.customer)
        fail_res = self.client.post(
            f'/api/orders/{order.id}/payment/fail/',
            {
                'razorpay_order_id': 'order_fail_ep_1',
                'razorpay_payment_id': 'pay_failed_1',
                'error_code': 'BAD_REQUEST_ERROR',
                'error_description': 'Card declined by test bank',
                'reason': 'payment_failed',
            },
            format='json',
        )
        self.assertEqual(fail_res.status_code, status.HTTP_200_OK)
        self.assertTrue(fail_res.data['recorded'])
        order.refresh_from_db()
        self.assertEqual(order.payment_status, PaymentStatus.FAILED)
        self.assertEqual(order.order_status, OrderStatus.PENDING)

        # Retry creates fresh Razorpay order and valid signature succeeds
        init2 = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
        self.assertEqual(init2.status_code, status.HTTP_200_OK)
        self.assertEqual(init2.data['gateway_order_id'], 'order_fail_ep_2')
        self.assertFalse(init2.data['reused'])

        sig2 = _sign_razorpay_payment('order_fail_ep_2', 'pay_ok_2', 'rzp_test_unit_secret')
        ver2 = self.client.post(
            f'/api/orders/{order.id}/payment/verify/',
            {'razorpay_order_id': 'order_fail_ep_2', 'razorpay_payment_id': 'pay_ok_2', 'razorpay_signature': sig2},
            format='json',
        )
        self.assertEqual(ver2.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, PaymentStatus.PAID)
        self.assertEqual(order.order_status, OrderStatus.CONFIRMED)

        # Calling /payment/fail/ AFTER order is already PAID never downgrades payment or order status
        late_fail = self.client.post(
            f'/api/orders/{order.id}/payment/fail/',
            {'razorpay_order_id': 'order_fail_ep_2', 'error_description': 'Spoofed failure'},
            format='json',
        )
        self.assertEqual(late_fail.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, PaymentStatus.PAID)
        self.assertEqual(order.order_status, OrderStatus.CONFIRMED)

    @override_settings(RAZORPAY_KEY_ID='', RAZORPAY_KEY_SECRET='', RAZORPAY_WEBHOOK_SECRET='')
    def test_cod_checkout_remains_independent_without_razorpay_keys(self) -> None:
        cart = Cart.objects.create(user=self.customer, store=self.store)
        CartItem.objects.create(cart=cart, product=self.product_untracked, quantity=1)
        self.client.force_authenticate(user=self.customer)
        cod_res = self.client.post(
            '/api/orders/',
            {'address_id': str(self.addr_serviceable.id), 'store_id': self.store.id, 'payment_method': 'cod'},
            format='json',
        )
        self.assertEqual(cod_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(cod_res.data['order_status'], OrderStatus.CONFIRMED)
        self.assertEqual(cod_res.data['payment_method'], 'cod')
        self.assertEqual(cod_res.data['payment_status'], PaymentStatus.PENDING)

    @patch('apps.orders.gateways.urllib.request.urlopen')
    def test_live_payment_environment_controlled_safeguards(self, mock_urlopen) -> None:
        """Verify dual-flag safety gates for Live Mode (ALLOW_LIVE_PAYMENTS=true + RAZORPAY_MODE=live)."""
        order = self._make_pending_razorpay_order()
        self.client.force_authenticate(user=self.customer)

        # 1. ALLOW_LIVE_PAYMENTS=False + RAZORPAY_MODE='live' -> LIVE_PAYMENT_BLOCKED (400)
        with override_settings(ALLOW_LIVE_PAYMENTS=False, RAZORPAY_MODE='live', RAZORPAY_KEY_ID='rzp_live_testkey'):
            res = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertEqual(res.data['error']['code'], 'live_payment_blocked')

        # 2. ALLOW_LIVE_PAYMENTS=False + rzp_live key -> LIVE_PAYMENT_BLOCKED (400)
        with override_settings(ALLOW_LIVE_PAYMENTS=False, RAZORPAY_MODE='test', RAZORPAY_KEY_ID='rzp_live_testkey'):
            res = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertEqual(res.data['error']['code'], 'live_payment_blocked')

        # 3. ALLOW_LIVE_PAYMENTS=True + RAZORPAY_MODE='test' with live key -> LIVE_PAYMENT_BLOCKED (400)
        with override_settings(ALLOW_LIVE_PAYMENTS=True, RAZORPAY_MODE='test', RAZORPAY_KEY_ID='rzp_live_testkey'):
            res = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertEqual(res.data['error']['code'], 'live_payment_blocked')

        # 4. ALLOW_LIVE_PAYMENTS=True + RAZORPAY_MODE='live' with test key -> GATEWAY_NOT_CONFIGURED (503)
        with override_settings(ALLOW_LIVE_PAYMENTS=True, RAZORPAY_MODE='live', RAZORPAY_KEY_ID='rzp_test_wrongkey'):
            res = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
            self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
            self.assertEqual(res.data['error']['code'], 'gateway_not_configured')

        # 5. ALLOW_LIVE_PAYMENTS=True + RAZORPAY_MODE='live' with live key but missing webhook secret -> WEBHOOK_SECRET_NOT_CONFIGURED (503)
        with override_settings(
            ALLOW_LIVE_PAYMENTS=True,
            RAZORPAY_MODE='live',
            RAZORPAY_KEY_ID='rzp_live_validkey',
            RAZORPAY_KEY_SECRET='rzp_live_validsecret',
            RAZORPAY_WEBHOOK_SECRET='',
        ):
            res = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
            self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
            self.assertEqual(res.data['error']['code'], 'webhook_secret_not_configured')

        # 6. Full valid live configuration -> order initialized with mode='live' and public live key
        mock_urlopen.return_value = _FakeHttpResponse(
            {'id': 'order_rzp_live_123', 'amount': 20000, 'currency': 'INR', 'status': 'created'}
        )
        with override_settings(
            ALLOW_LIVE_PAYMENTS=True,
            RAZORPAY_MODE='live',
            RAZORPAY_KEY_ID='rzp_live_validkey',
            RAZORPAY_KEY_SECRET='rzp_live_validsecret',
            RAZORPAY_WEBHOOK_SECRET='rzp_live_validwebhooksecret',
        ):
            res = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.assertEqual(res.data['key_id'], 'rzp_live_validkey')
            self.assertEqual(res.data['mode'], 'live')
            self.assertEqual(res.data['gateway_order_id'], 'order_rzp_live_123')

        # 7. Invalid RAZORPAY_MODE (e.g. 'staging') -> INVALID_GATEWAY_MODE (503)
        with override_settings(ALLOW_LIVE_PAYMENTS=True, RAZORPAY_MODE='staging', RAZORPAY_KEY_ID='rzp_live_validkey'):
            res = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
            self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
            self.assertEqual(res.data['error']['code'], 'invalid_gateway_mode')

        # 8. Missing Key Secret in Live Mode -> GATEWAY_NOT_CONFIGURED (503)
        with override_settings(
            ALLOW_LIVE_PAYMENTS=True,
            RAZORPAY_MODE='live',
            RAZORPAY_KEY_ID='rzp_live_validkey',
            RAZORPAY_KEY_SECRET='',
            RAZORPAY_WEBHOOK_SECRET='rzp_live_validwebhooksecret',
        ):
            res = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
            self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
            self.assertEqual(res.data['error']['code'], 'gateway_not_configured')

        # 9. Missing Key Secret in Test Mode -> GATEWAY_NOT_CONFIGURED (503)
        with override_settings(
            ALLOW_LIVE_PAYMENTS=False,
            RAZORPAY_MODE='test',
            RAZORPAY_KEY_ID='rzp_test_validkey',
            RAZORPAY_KEY_SECRET='',
        ):
            res = self.client.post(f'/api/orders/{order.id}/payment/create/', {}, format='json')
            self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
            self.assertEqual(res.data['error']['code'], 'gateway_not_configured')


@override_settings(
    RAZORPAY_KEY_ID='rzp_test_unit_key',
    RAZORPAY_KEY_SECRET='rzp_test_unit_secret',
    RAZORPAY_WEBHOOK_SECRET='rzp_test_webhook_secret',
    RAZORPAY_MODE='test',
    ALLOW_LIVE_PAYMENTS=False,
)
class FreeDeliveryPromotionOrderTests(_CheckoutFixturesMixin, APITestCase):
    """Test suite for the advertised 'Free Delivery on Orders Above ₹399' promotion in orders/checkout."""

    def setUp(self) -> None:
        self.client = APIClient()
        self._create_base_fixtures()

    def _create_cart_order(self, price: Decimal, quantity: int = 1, payment_method: str = 'razorpay', extra_payload: dict | None = None):
        prod = Product.objects.create(
            name=f'Item {uuid.uuid4().hex[:6]}',
            slug=f'item-{uuid.uuid4().hex[:8]}',
            category=self.category,
            price=price,
            stock_quantity=1000,
            is_available=True,
            is_active=True,
        )
        self.client.force_authenticate(user=self.customer)
        self.client.delete('/api/cart/')
        add_res = self.client.post('/api/cart/items/', {'product_id': str(prod.id), 'quantity': quantity}, format='json')
        self.assertEqual(add_res.status_code, status.HTTP_201_CREATED)

        payload = {
            'address_id': str(self.addr_serviceable.id),
            'store_id': self.store.id,
            'payment_method': payment_method,
        }
        if extra_payload:
            payload.update(extra_payload)

        return self.client.post('/api/orders/', payload, format='json')

    def test_order_creation_free_delivery_thresholds(self) -> None:
        """Verify orders <= ₹399 incur ₹50 shipping, and orders > ₹399 get ₹0 shipping."""
        test_cases = [
            (Decimal('100.00'), '100.00', '50.00', '150.00'),
            (Decimal('350.00'), '350.00', '50.00', '400.00'),
            (Decimal('399.00'), '399.00', '50.00', '449.00'),
            (Decimal('400.00'), '400.00', '0.00', '400.00'),
            (Decimal('500.00'), '500.00', '0.00', '500.00'),
            (Decimal('999.00'), '999.00', '0.00', '999.00'),
        ]
        for price, exp_subtotal, exp_shipping, exp_total in test_cases:
            res = self._create_cart_order(price=price)
            self.assertEqual(res.status_code, status.HTTP_201_CREATED)
            self.assertEqual(res.data['subtotal'], exp_subtotal)
            self.assertEqual(res.data['shipping_charge'], exp_shipping)
            self.assertEqual(res.data['total_amount'], exp_total)

    def test_client_shipping_tampering_ignored_and_enforced(self) -> None:
        """Client attempting to pass shipping_charge=0.00 on a ₹100 order is ignored/recalculated."""
        res = self._create_cart_order(
            price=Decimal('100.00'),
            extra_payload={
                'shipping_charge': '0.00',
                'shipping': '0.00',
                'total_amount': '100.00',
            },
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['subtotal'], '100.00')
        self.assertEqual(res.data['shipping_charge'], '50.00')
        self.assertEqual(res.data['total_amount'], '150.00')

    def test_coupon_discount_preserves_free_delivery_for_qualifying_cart(self) -> None:
        """Applying coupon on ₹400 subtotal order preserves free delivery."""
        coupon = Coupon.objects.create(
            code='SAVE50',
            discount_type=DiscountType.FIXED,
            discount_value=Decimal('50.00'),
            minimum_cart_value=Decimal('100.00'),
            is_active=True,
        )
        prod = Product.objects.create(
            name='Party Hamper',
            slug='party-hamper-400',
            category=self.category,
            price=Decimal('400.00'),
            stock_quantity=10,
            is_available=True,
            is_active=True,
        )
        self.client.force_authenticate(user=self.customer)
        self.client.delete('/api/cart/')
        self.client.post('/api/cart/items/', {'product_id': str(prod.id), 'quantity': 1}, format='json')
        coupon_res = self.client.post('/api/cart/coupon/', {'code': 'SAVE50'}, format='json')
        self.assertEqual(coupon_res.status_code, status.HTTP_200_OK)

        order_res = self.client.post(
            '/api/orders/',
            {
                'address_id': str(self.addr_serviceable.id),
                'store_id': self.store.id,
                'payment_method': 'razorpay',
            },
            format='json',
        )
        self.assertEqual(order_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(order_res.data['subtotal'], '400.00')
        self.assertEqual(order_res.data['discount_amount'], '50.00')
        self.assertEqual(order_res.data['shipping_charge'], '0.00')
        self.assertEqual(order_res.data['total_amount'], '350.00')

    @patch('apps.orders.gateways.urllib.request.urlopen')
    def test_razorpay_order_amount_matches_exact_total(self, mock_urlopen) -> None:
        """Razorpay initialization amount in paise must strictly equal int(order.total_amount * 100)."""
        captured_requests = []

        def _mock_urlopen(req, *args, **kwargs):
            body = json.loads(req.data.decode('utf-8'))
            captured_requests.append(body)
            return _FakeHttpResponse({
                'id': f'rzp_order_{uuid.uuid4().hex[:6]}',
                'amount': body['amount'],
                'currency': 'INR',
                'status': 'created',
            })

        mock_urlopen.side_effect = _mock_urlopen

        # ₹400 order (free shipping) -> 40000 paise
        res400 = self._create_cart_order(price=Decimal('400.00'))
        self.assertEqual(res400.status_code, status.HTTP_201_CREATED)
        order400_id = res400.data['id']

        pay_res400 = self.client.post(f'/api/orders/{order400_id}/payment/create/', {}, format='json')
        self.assertEqual(pay_res400.status_code, status.HTTP_200_OK)
        self.assertEqual(captured_requests[-1]['amount'], 40000)

        # ₹399 order (₹50 shipping -> ₹449.00) -> 44900 paise
        res399 = self._create_cart_order(price=Decimal('399.00'))
        self.assertEqual(res399.status_code, status.HTTP_201_CREATED)
        order399_id = res399.data['id']

        pay_res399 = self.client.post(f'/api/orders/{order399_id}/payment/create/', {}, format='json')
        self.assertEqual(pay_res399.status_code, status.HTTP_200_OK)
        self.assertEqual(captured_requests[-1]['amount'], 44900)

    def test_cash_on_delivery_with_free_delivery(self) -> None:
        """COD orders above ₹399 get ₹0 shipping and status CONFIRMED."""
        res_cod = self._create_cart_order(price=Decimal('450.00'), payment_method='cod')
        self.assertEqual(res_cod.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res_cod.data['payment_method'], 'cod')
        self.assertEqual(res_cod.data['order_status'], OrderStatus.CONFIRMED)
        self.assertEqual(res_cod.data['subtotal'], '450.00')
        self.assertEqual(res_cod.data['shipping_charge'], '0.00')
        self.assertEqual(res_cod.data['total_amount'], '450.00')

    def test_unserviceable_pincode_rejected_even_for_free_delivery_cart(self) -> None:
        """Unserviceable delivery pincode rejected even when cart qualifies for free delivery."""
        prod = Product.objects.create(
            name='Qualifying Product',
            slug='qualifying-product-500',
            category=self.category,
            price=Decimal('500.00'),
            stock_quantity=10,
            is_available=True,
            is_active=True,
        )
        self.client.force_authenticate(user=self.customer)
        self.client.delete('/api/cart/')
        self.client.post('/api/cart/items/', {'product_id': str(prod.id), 'quantity': 1}, format='json')

        res = self.client.post(
            '/api/orders/',
            {
                'address_id': str(self.addr_unserviceable.id),
                'store_id': self.store.id,
                'payment_method': 'cod',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Order.objects.filter(user=self.customer).count(), 0)






