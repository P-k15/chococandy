"""Tests for EventInquiry model, API endpoints, and staff admin overview."""
from datetime import date, timedelta

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.stores.models import Store

from .models import EventInquiry, EventType, InquiryStatus

User = get_user_model()


class EventInquiryModelTests(TestCase):
    def test_guest_and_authenticated_event_inquiries(self) -> None:
        guest_inquiry = EventInquiry.objects.create(
            user=None,
            event_type=EventType.BIRTHDAY,
            customer_name='Guest Customer',
            email='guest@example.com',
            phone_number='9876500001',
            store=None,
            event_date=date(2026, 12, 20),
            guest_count=40,
            message='Gold and black theme balloons',
        )
        self.assertIsNone(guest_inquiry.user)
        self.assertEqual(guest_inquiry.inquiry_status, InquiryStatus.NEW)

        user = User.objects.create_user(username='evuser', email='ev@example.com', password='pass1234')
        store = Store.objects.create(id=3, name='CHITRADURGA', slug='chitradurga')
        auth_inquiry = EventInquiry.objects.create(
            user=user,
            event_type='corporate_celebration',
            customer_name='Logged In Customer',
            email='ev@example.com',
            phone_number='9876500002',
            store=store,
            event_date=None,
            guest_count=None,
        )
        self.assertEqual(auth_inquiry.user, user)
        self.assertEqual(auth_inquiry.store, store)
        self.assertEqual(auth_inquiry.event_type, 'corporate_celebration')

    def test_zero_guest_count_rejected(self) -> None:
        with self.assertRaises(IntegrityError), transaction.atomic():
            EventInquiry.objects.create(
                event_type=EventType.ANNIVERSARY,
                customer_name='Zero Guests',
                email='zero@example.com',
                phone_number='9876500003',
                guest_count=0,
            )


class EventInquiryAndAdminOverviewApiTests(APITestCase):
    def setUp(self) -> None:
        self.customer = User.objects.create_user(
            username='ev_customer',
            email='customer@events.test',
            password='Password123!',
            first_name='Customer',
            last_name='One',
        )
        self.other_customer = User.objects.create_user(
            username='ev_other',
            email='other@events.test',
            password='Password123!',
        )
        self.staff_user = User.objects.create_user(
            username='ev_staff',
            email='staff@events.test',
            password='Password123!',
            is_staff=True,
        )
        self.store = Store.objects.create(id=3, name='CHITRADURGA', slug='chitradurga', is_active=True)
        self.future_date = (timezone.localdate() + timedelta(days=14)).isoformat()

    def test_anonymous_user_cannot_list_or_create_inquiries(self) -> None:
        resp_get = self.client.get('/api/events/inquiries/')
        resp_post = self.client.post('/api/events/inquiries/', {}, format='json')
        self.assertEqual(resp_get.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(resp_post.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_customer_can_create_and_list_own_inquiries_only(self) -> None:
        EventInquiry.objects.create(
            user=self.other_customer,
            event_type=EventType.OTHER,
            customer_name='Other User',
            email='other@events.test',
            phone_number='9876543210',
        )
        self.client.force_authenticate(user=self.customer)
        create_resp = self.client.post(
            '/api/events/inquiries/',
            {
                'event_type': 'anniversary',
                'customer_name': 'Priya Nair',
                'email': 'priya@events.test',
                'phone_number': '+91 9876543211',
                'store_id': self.store.id,
                'event_date': self.future_date,
                'guest_count': 45,
                'message': 'Golden foil balloon arch needed',
            },
            format='json',
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(create_resp.data['inquiry']['event_type'], EventType.ANNIVERSARY)
        self.assertEqual(create_resp.data['inquiry']['inquiry_status'], InquiryStatus.NEW)
        self.assertEqual(create_resp.data['inquiry']['store']['id'], self.store.id)

        list_resp = self.client.get('/api/events/inquiries/')
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(list_resp.data['count'], 1)
        self.assertEqual(list_resp.data['results'][0]['customer_name'], 'Priya Nair')

    def test_event_inquiry_validation_rejects_past_date_and_zero_guests(self) -> None:
        self.client.force_authenticate(user=self.customer)
        past_date = (timezone.localdate() - timedelta(days=1)).isoformat()
        resp = self.client.post(
            '/api/events/inquiries/',
            {
                'event_type': 'birthday',
                'customer_name': 'Bad Payload',
                'email': 'bad@events.test',
                'phone_number': '9876543210',
                'event_date': past_date,
                'guest_count': 0,
            },
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_staff_admin_endpoints_and_overview_permissions(self) -> None:
        inquiry = EventInquiry.objects.create(
            user=self.customer,
            event_type=EventType.BABY_SHOWER,
            customer_name='Ananya Rao',
            email='ananya@events.test',
            phone_number='9876501234',
            store=self.store,
        )

        # Customer must receive 403 on staff endpoints
        self.client.force_authenticate(user=self.customer)
        self.assertEqual(self.client.get('/api/events/inquiries/admin/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.patch(
                f'/api/events/inquiries/admin/{inquiry.id}/',
                {'inquiry_status': 'contacted'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(self.client.get('/api/admin/overview/').status_code, status.HTTP_403_FORBIDDEN)

        # Staff receives full access
        self.client.force_authenticate(user=self.staff_user)
        admin_list = self.client.get('/api/events/inquiries/admin/?inquiry_status=new')
        self.assertEqual(admin_list.status_code, status.HTTP_200_OK)
        self.assertEqual(admin_list.data['count'], 1)

        patch_resp = self.client.patch(
            f'/api/events/inquiries/admin/{inquiry.id}/',
            {'inquiry_status': InquiryStatus.QUOTED},
            format='json',
        )
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_resp.data['inquiry_status'], InquiryStatus.QUOTED)

        overview_resp = self.client.get('/api/admin/overview/')
        self.assertEqual(overview_resp.status_code, status.HTTP_200_OK)
        self.assertIn('catalog', overview_resp.data)
        self.assertIn('orders', overview_resp.data)
        self.assertIn('engagement', overview_resp.data)
        self.assertEqual(overview_resp.data['engagement']['total_event_inquiries'], 1)
