"""Tests for Store, ServiceablePincode constraints, and public Store APIs."""
from django.db import IntegrityError, transaction
from django.test import TestCase
from rest_framework.test import APIClient

from .models import ServiceablePincode, Store


class StoreModelTests(TestCase):
    def test_store_creation_and_multiple_pincodes(self) -> None:
        chitradurga = Store.objects.create(
            id=3,
            name='CHITRADURGA',
            slug='chitradurga',
            city='Chitradurga',
            state='Karnataka',
        )
        davangere = Store.objects.create(
            id=7,
            name='Davangere',
            slug='davangere',
            city='Davangere',
            state='Karnataka',
        )
        ServiceablePincode.objects.create(store=chitradurga, pincode='577501')
        ServiceablePincode.objects.create(store=chitradurga, pincode='577502')

        self.assertEqual(chitradurga.serviceable_pincodes.count(), 2)
        self.assertEqual(davangere.serviceable_pincodes.count(), 0)

        # Duplicate pincode within the same store is blocked.
        with self.assertRaises(IntegrityError), transaction.atomic():
            ServiceablePincode.objects.create(store=chitradurga, pincode='577501')

        # Another store serving the same pincode is allowed.
        shared = ServiceablePincode.objects.create(store=davangere, pincode='577501')
        self.assertEqual(shared.pincode, '577501')


class StoreApiTests(TestCase):
    def setUp(self) -> None:
        self.client = APIClient()
        self.chitradurga = Store.objects.create(
            id=3,
            name='CHITRADURGA',
            slug='chitradurga',
            is_active=True,
        )
        self.davangere = Store.objects.create(
            id=7,
            name='Davangere',
            slug='davangere',
            is_active=True,
        )
        self.inactive_store = Store.objects.create(
            id=99,
            name='Closed Store',
            slug='closed-store',
            is_active=False,
        )
        ServiceablePincode.objects.create(store=self.chitradurga, pincode='577501', is_active=True)
        ServiceablePincode.objects.create(store=self.chitradurga, pincode='577502', is_active=True)
        ServiceablePincode.objects.create(store=self.inactive_store, pincode='577503', is_active=True)

    def test_store_list_and_detail_endpoints(self) -> None:
        resp = self.client.get('/api/stores/')
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data['count'], 2)
        self.assertEqual([s['id'] for s in data['results']], [3, 7])
        self.assertEqual(data['results'][0]['serviceable_pincodes'], ['577501', '577502'])
        self.assertTrue(data['results'][0]['has_serviceable_pincodes'])
        self.assertEqual(data['results'][1]['serviceable_pincodes'], [])
        self.assertFalse(data['results'][1]['has_serviceable_pincodes'])

        detail_3 = self.client.get('/api/stores/3/')
        self.assertEqual(detail_3.status_code, 200)
        self.assertEqual(detail_3.json()['name'], 'CHITRADURGA')

        detail_7 = self.client.get('/api/stores/7/')
        self.assertEqual(detail_7.status_code, 200)
        self.assertEqual(detail_7.json()['serviceable_pincodes'], [])

        self.assertEqual(self.client.get('/api/stores/99/').status_code, 404)
        self.assertEqual(self.client.get('/api/stores/999/').status_code, 404)
        self.assertEqual(self.client.post('/api/stores/', {}, format='json').status_code, 405)

    def test_serviceability_valid_unsupported_and_invalid_pincodes(self) -> None:
        ok_resp = self.client.get('/api/stores/serviceability/?pincode=577501')
        self.assertEqual(ok_resp.status_code, 200)
        ok_data = ok_resp.json()
        self.assertTrue(ok_data['is_serviceable'])
        self.assertEqual([s['id'] for s in ok_data['stores']], [3])

        unsupported = self.client.get('/api/stores/serviceability/?pincode=560001')
        self.assertEqual(unsupported.status_code, 200)
        self.assertFalse(unsupported.json()['is_serviceable'])
        self.assertEqual(unsupported.json()['stores'], [])

        # Inactive store's pincode is not exposed publicly.
        inactive_pin = self.client.get('/api/stores/serviceability/?pincode=577503')
        self.assertEqual(inactive_pin.status_code, 200)
        self.assertFalse(inactive_pin.json()['is_serviceable'])

        self.assertEqual(self.client.get('/api/stores/serviceability/').status_code, 400)
        self.assertEqual(self.client.get('/api/stores/serviceability/?pincode=12345').status_code, 400)
        self.assertEqual(self.client.get('/api/stores/serviceability/?pincode=abcdef').status_code, 400)
