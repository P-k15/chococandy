"""Phase 7 model tests and Phase 8 authentication, JWT, profile, password-reset, and RBAC tests."""
from datetime import date, timedelta
import re
import uuid

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.test import TestCase, override_settings
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.test import APIClient, APIRequestFactory, force_authenticate
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

from .models import CustomerProfile
from .permissions import IsActiveAuthenticated, IsCustomerUser, IsOwnerOrStaff, IsStaffOrAdmin

User = get_user_model()


class _DummyCustomerView(APIView):
    permission_classes = [IsCustomerUser]

    def get(self, request: Request) -> Response:
        return Response({'ok': True, 'role': 'customer'})


class _DummyStaffView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def get(self, request: Request) -> Response:
        return Response({'ok': True, 'role': 'staff'})


class _DummyOwnerView(APIView):
    permission_classes = [IsOwnerOrStaff]


class AccountsModelTests(TestCase):
    def test_user_creation_password_hashing_and_customer_profile(self) -> None:
        user = User.objects.create_user(
            username='ananya',
            email='ananya@example.com',
            password='strong-secret-password',
            first_name='Ananya',
            last_name='Rao',
        )
        self.assertNotEqual(user.password, 'strong-secret-password')
        self.assertTrue(user.check_password('strong-secret-password'))
        self.assertFalse(user.check_password('wrong-password'))

        profile = CustomerProfile.objects.create(
            user=user,
            phone_number='9876543210',
            date_of_birth=date(1998, 5, 14),
            profile_picture='/assets/images/settings/avatar.png',
        )
        self.assertIsInstance(profile.id, uuid.UUID)
        self.assertEqual(user.profile, profile)
        self.assertEqual(profile.phone_number, '9876543210')

    def test_one_to_one_profile_constraint_and_unique_username(self) -> None:
        user = User.objects.create_user(username='user1', email='u1@example.com', password='password123')
        CustomerProfile.objects.create(user=user, phone_number='9988776655')
        with self.assertRaises(IntegrityError), transaction.atomic():
            CustomerProfile.objects.create(user=user, phone_number='9988776655')

        with self.assertRaises(IntegrityError), transaction.atomic():
            User.objects.create_user(username='user1', email='u2@example.com', password='password456')


class AuthApiTests(TestCase):
    REGISTER_URL = '/api/auth/register/'
    LOGIN_URL = '/api/auth/login/'
    REFRESH_URL = '/api/auth/token/refresh/'
    LOGOUT_URL = '/api/auth/logout/'
    ME_URL = '/api/auth/me/'
    FORGOT_URL = '/api/auth/password/forgot/'
    RESET_URL = '/api/auth/password/reset/'

    def setUp(self) -> None:
        cache.clear()
        self.client = APIClient()
        self.strong_pass = 'Cocodly#2026!Secure'
        self.register_payload = {
            'first_name': 'Priya',
            'last_name': 'Sharma',
            'email': 'Priya.Sharma@Example.com',
            'phone_number': '9876543210',
            'password': self.strong_pass,
            'password_confirm': self.strong_pass,
            'date_of_birth': '1997-04-12',
        }

    def tearDown(self) -> None:
        cache.clear()

    def _register_default_user(self):
        return self.client.post(self.REGISTER_URL, self.register_payload, format='json')

    # === Registration ===

    def test_registration_success_profile_creation_and_password_hashing(self) -> None:
        response = self._register_default_user()
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertIn('tokens', data)
        self.assertIn('access', data['tokens'])
        self.assertIn('refresh', data['tokens'])
        self.assertEqual(data['user']['email'], 'priya.sharma@example.com')
        self.assertEqual(data['user']['first_name'], 'Priya')
        self.assertEqual(data['user']['last_name'], 'Sharma')
        self.assertEqual(data['user']['phone_number'], '9876543210')
        self.assertEqual(data['user']['date_of_birth'], '1997-04-12')
        self.assertEqual(data['user']['role'], 'customer')
        self.assertNotIn('password', data['user'])

        user = User.objects.get(email='priya.sharma@example.com')
        self.assertNotEqual(user.password, self.strong_pass)
        self.assertTrue(user.check_password(self.strong_pass))
        self.assertFalse(user.is_staff)
        self.assertFalse(user.is_superuser)
        self.assertTrue(CustomerProfile.objects.filter(user=user, phone_number='9876543210').exists())

    def test_registration_duplicate_and_case_insensitive_email_rejected(self) -> None:
        self._register_default_user()
        exact_dup = self.client.post(self.REGISTER_URL, self.register_payload, format='json')
        self.assertEqual(exact_dup.status_code, 400)

        case_dup_payload = {**self.register_payload, 'email': 'PRIYA.SHARMA@example.com'}
        case_dup = self.client.post(self.REGISTER_URL, case_dup_payload, format='json')
        self.assertEqual(case_dup.status_code, 400)
        self.assertFalse(case_dup.json()['success'])

    def test_registration_invalid_email_password_mismatch_and_weak_password(self) -> None:
        bad_email = self.client.post(
            self.REGISTER_URL,
            {**self.register_payload, 'email': 'not-an-email'},
            format='json',
        )
        self.assertEqual(bad_email.status_code, 400)

        mismatch = self.client.post(
            self.REGISTER_URL,
            {**self.register_payload, 'password_confirm': 'DifferentPass#999'},
            format='json',
        )
        self.assertEqual(mismatch.status_code, 400)

        weak = self.client.post(
            self.REGISTER_URL,
            {**self.register_payload, 'password': 'password', 'password_confirm': 'password'},
            format='json',
        )
        self.assertEqual(weak.status_code, 400)
        self.assertEqual(User.objects.count(), 0)

    def test_registration_prevents_staff_or_admin_privilege_assignment(self) -> None:
        malicious_payload = {
            **self.register_payload,
            'is_staff': True,
            'is_superuser': True,
            'role': 'admin',
            'groups': [1],
        }
        response = self.client.post(self.REGISTER_URL, malicious_payload, format='json')
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertEqual(data['user']['role'], 'customer')

        user = User.objects.get(email='priya.sharma@example.com')
        self.assertFalse(user.is_staff)
        self.assertFalse(user.is_superuser)

    # === Login ===

    def test_login_success_and_case_insensitive_email(self) -> None:
        self._register_default_user()
        response = self.client.post(
            self.LOGIN_URL,
            {'email': 'PRIYA.SHARMA@EXAMPLE.COM', 'password': self.strong_pass},
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data['message'], 'Login successful.')
        self.assertEqual(data['user']['role'], 'customer')
        self.assertIn('access', data['tokens'])
        self.assertIn('refresh', data['tokens'])

    def test_login_rejects_wrong_password_unknown_email_and_inactive_user(self) -> None:
        self._register_default_user()

        wrong_pw = self.client.post(
            self.LOGIN_URL,
            {'email': 'priya.sharma@example.com', 'password': 'WrongPassword#123'},
            format='json',
        )
        unknown_email = self.client.post(
            self.LOGIN_URL,
            {'email': 'nobody@example.com', 'password': self.strong_pass},
            format='json',
        )

        self.assertEqual(wrong_pw.status_code, 401)
        self.assertEqual(unknown_email.status_code, 401)
        self.assertEqual(wrong_pw.json()['error']['message'], unknown_email.json()['error']['message'])

        user = User.objects.get(email='priya.sharma@example.com')
        user.is_active = False
        user.save(update_fields=['is_active'])

        inactive_resp = self.client.post(
            self.LOGIN_URL,
            {'email': 'priya.sharma@example.com', 'password': self.strong_pass},
            format='json',
        )
        self.assertEqual(inactive_resp.status_code, 401)

    # === JWT Lifecycle & Logout ===

    def test_jwt_authentication_expired_token_rotation_and_blacklist(self) -> None:
        reg = self._register_default_user().json()
        access_token = reg['tokens']['access']
        refresh_token = reg['tokens']['refresh']

        # Valid bearer access token authenticates /api/auth/me/
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_token}')
        me_resp = self.client.get(self.ME_URL)
        self.assertEqual(me_resp.status_code, 200)

        # Expired access token rejected cleanly
        user = User.objects.get(email='priya.sharma@example.com')
        expired_access = AccessToken.for_user(user)
        expired_access.set_exp(lifetime=timedelta(seconds=-10))
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {str(expired_access)}')
        expired_resp = self.client.get(self.ME_URL)
        self.assertEqual(expired_resp.status_code, 401)

        # Refresh token rotation returns new pair and invalidates prior refresh token
        self.client.credentials()
        rot_resp = self.client.post(self.REFRESH_URL, {'refresh': refresh_token}, format='json')
        self.assertEqual(rot_resp.status_code, 200)
        new_access = rot_resp.json()['access']
        new_refresh = rot_resp.json()['refresh']
        self.assertNotEqual(new_refresh, refresh_token)

        old_refresh_reuse = self.client.post(self.REFRESH_URL, {'refresh': refresh_token}, format='json')
        self.assertEqual(old_refresh_reuse.status_code, 401)

        # Logout requires authentication, blacklists active refresh token, and blocks reuse
        unauth_logout = self.client.post(self.LOGOUT_URL, {'refresh': new_refresh}, format='json')
        self.assertEqual(unauth_logout.status_code, 401)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {new_access}')
        logout_resp = self.client.post(self.LOGOUT_URL, {'refresh': new_refresh}, format='json')
        self.assertEqual(logout_resp.status_code, 200)

        # Blacklisted refresh token rejected on refresh and handled safely on repeat logout
        blacklisted_refresh = self.client.post(self.REFRESH_URL, {'refresh': new_refresh}, format='json')
        self.assertEqual(blacklisted_refresh.status_code, 401)

        repeat_logout = self.client.post(self.LOGOUT_URL, {'refresh': new_refresh}, format='json')
        self.assertEqual(repeat_logout.status_code, 400)

    def test_logout_prevents_blacklisting_another_users_refresh_token(self) -> None:
        reg_a = self._register_default_user().json()
        reg_b = self.client.post(
            self.REGISTER_URL,
            {**self.register_payload, 'email': 'other@example.com', 'phone_number': '9988776655'},
            format='json',
        ).json()

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {reg_a["tokens"]["access"]}')
        resp = self.client.post(self.LOGOUT_URL, {'refresh': reg_b['tokens']['refresh']}, format='json')
        self.assertEqual(resp.status_code, 400)

    # === Profile Management ===

    def test_profile_retrieval_unauthenticated_rejection_update_and_escalation_prevention(self) -> None:
        unauth = self.client.get(self.ME_URL)
        self.assertEqual(unauth.status_code, 401)

        reg = self._register_default_user().json()
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {reg["tokens"]["access"]}')

        patch_resp = self.client.patch(
            self.ME_URL,
            {
                'first_name': 'Priya Updated',
                'phone_number': '+919988776655',
                'profile_picture': '/assets/images/settings/profile.png',
                'is_staff': True,
                'is_superuser': True,
                'role': 'admin',
                'email': 'hacked@example.com',
            },
            format='json',
        )
        self.assertEqual(patch_resp.status_code, 200)
        body = patch_resp.json()
        self.assertEqual(body['user']['first_name'], 'Priya Updated')
        self.assertEqual(body['user']['phone_number'], '+919988776655')
        self.assertEqual(body['user']['profile_picture'], '/assets/images/settings/profile.png')
        self.assertEqual(body['user']['role'], 'customer')
        self.assertEqual(body['user']['email'], 'priya.sharma@example.com')

        user = User.objects.get(email='priya.sharma@example.com')
        self.assertFalse(user.is_staff)
        self.assertFalse(user.is_superuser)

    # === Password Reset ===

    def _extract_reset_token_from_mail(self) -> str:
        self.assertEqual(len(mail.outbox), 1)
        match = re.search(r'Reset Token:\s*(\S+)', mail.outbox[0].body)
        self.assertIsNotNone(match)
        return match.group(1)

    def test_forgot_and_reset_password_full_lifecycle(self) -> None:
        reg = self._register_default_user().json()
        old_refresh = reg['tokens']['refresh']

        # Unknown email gives same 200 response with 0 emails sent & no token leaked
        unknown_resp = self.client.post(
            self.FORGOT_URL,
            {'email': 'unknown@example.com'},
            format='json',
        )
        self.assertEqual(unknown_resp.status_code, 200)
        self.assertEqual(len(mail.outbox), 0)

        # Known email dispatches email without exposing token in API body
        known_resp = self.client.post(
            self.FORGOT_URL,
            {'email': 'PRIYA.SHARMA@example.com'},
            format='json',
        )
        self.assertEqual(known_resp.status_code, 200)
        self.assertEqual(unknown_resp.json(), known_resp.json())
        token = self._extract_reset_token_from_mail()
        self.assertNotIn(token, known_resp.content.decode('utf-8'))

        # Expired token rejection
        with override_settings(PASSWORD_RESET_TIMEOUT=-1):
            expired_resp = self.client.post(
                self.RESET_URL,
                {
                    'token': token,
                    'new_password': 'NewStrong#Password99',
                    'new_password_confirm': 'NewStrong#Password99',
                },
                format='json',
            )
            self.assertEqual(expired_resp.status_code, 400)

        # Valid reset succeeds, revokes existing refresh tokens, and invalidates token for reuse
        reset_resp = self.client.post(
            self.RESET_URL,
            {
                'token': token,
                'new_password': 'NewStrong#Password99',
                'new_password_confirm': 'NewStrong#Password99',
            },
            format='json',
        )
        self.assertEqual(reset_resp.status_code, 200)

        reuse_resp = self.client.post(
            self.RESET_URL,
            {
                'token': token,
                'new_password': 'AnotherStrong#Password88',
                'new_password_confirm': 'AnotherStrong#Password88',
            },
            format='json',
        )
        self.assertEqual(reuse_resp.status_code, 400)

        old_refresh_resp = self.client.post(self.REFRESH_URL, {'refresh': old_refresh}, format='json')
        self.assertEqual(old_refresh_resp.status_code, 401)

        old_pw_login = self.client.post(
            self.LOGIN_URL,
            {'email': 'priya.sharma@example.com', 'password': self.strong_pass},
            format='json',
        )
        self.assertEqual(old_pw_login.status_code, 401)

        new_pw_login = self.client.post(
            self.LOGIN_URL,
            {'email': 'priya.sharma@example.com', 'password': 'NewStrong#Password99'},
            format='json',
        )
        self.assertEqual(new_pw_login.status_code, 200)

    # === Role-Based Permissions & Throttling ===

    def test_role_based_permission_classes_and_admin_protection(self) -> None:
        self._register_default_user()
        customer = User.objects.get(email='priya.sharma@example.com')
        staff = User.objects.create_user(
            username='staff_mgr',
            email='staff@cocodly.local',
            password=self.strong_pass,
            is_staff=True,
        )

        factory = APIRequestFactory()
        customer_view = _DummyCustomerView.as_view()
        staff_view = _DummyStaffView.as_view()

        # Anonymous rejected
        anon_req = factory.get('/dummy/')
        self.assertEqual(staff_view(anon_req).status_code, 401)
        self.assertEqual(customer_view(anon_req).status_code, 401)

        # Customer allowed on customer endpoint, rejected (403) on staff endpoint
        cust_req = factory.get('/dummy/')
        force_authenticate(cust_req, user=customer, token=RefreshToken.for_user(customer).access_token)
        self.assertEqual(customer_view(cust_req).status_code, 200)
        self.assertEqual(staff_view(cust_req).status_code, 403)

        # Staff allowed on staff endpoint, non-customer blocked on strict IsCustomerUser
        staff_req = factory.get('/dummy/')
        force_authenticate(staff_req, user=staff, token=RefreshToken.for_user(staff).access_token)
        self.assertEqual(staff_view(staff_req).status_code, 200)
        self.assertEqual(customer_view(staff_req).status_code, 403)

        # Object-level IsOwnerOrStaff check
        owner_perm = IsOwnerOrStaff()
        active_perm = IsActiveAuthenticated()
        self.assertTrue(active_perm.has_permission(cust_req, _DummyOwnerView()))
        self.assertTrue(owner_perm.has_object_permission(cust_req, _DummyOwnerView(), customer.profile))
        self.assertFalse(owner_perm.has_object_permission(cust_req, _DummyOwnerView(), staff))
        self.assertTrue(owner_perm.has_object_permission(staff_req, _DummyOwnerView(), customer.profile))

    @override_settings(
        REST_FRAMEWORK={
            'DEFAULT_RENDERER_CLASSES': ['rest_framework.renderers.JSONRenderer'],
            'DEFAULT_PARSER_CLASSES': ['rest_framework.parsers.JSONParser'],
            'DEFAULT_AUTHENTICATION_CLASSES': ['rest_framework_simplejwt.authentication.JWTAuthentication'],
            'DEFAULT_PERMISSION_CLASSES': ['rest_framework.permissions.IsAuthenticated'],
            'DEFAULT_THROTTLE_RATES': {
                'auth_login': '2/min',
                'auth_register': '10/min',
                'auth_password_forgot': '2/min',
                'auth_password_reset': '5/min',
            },
            'EXCEPTION_HANDLER': 'config.exceptions.custom_exception_handler',
        }
    )
    def test_login_and_forgot_password_rate_limiting(self) -> None:
        cache.clear()
        for _ in range(2):
            resp = self.client.post(
                self.LOGIN_URL,
                {'email': 'nonexistent@example.com', 'password': 'WrongPassword1'},
                format='json',
            )
            self.assertEqual(resp.status_code, 401)
        throttled_login = self.client.post(
            self.LOGIN_URL,
            {'email': 'nonexistent@example.com', 'password': 'WrongPassword1'},
            format='json',
        )
        self.assertEqual(throttled_login.status_code, 429)

        for _ in range(2):
            resp = self.client.post(self.FORGOT_URL, {'email': 'nonexistent@example.com'}, format='json')
            self.assertEqual(resp.status_code, 200)
        throttled_forgot = self.client.post(self.FORGOT_URL, {'email': 'nonexistent@example.com'}, format='json')
        self.assertEqual(throttled_forgot.status_code, 429)

    def test_authenticated_customer_change_password(self) -> None:
        user = User.objects.create_user(
            username='pwd_test_user',
            email='pwd_test@example.com',
            password='OldPassword123!',
        )
        access_token = str(AccessToken.for_user(user))

        # Unauthenticated request rejected
        resp = self.client.post('/api/auth/password/change/', {'current_password': 'OldPassword123!', 'new_password': 'NewPassword123!', 'new_password_confirm': 'NewPassword123!'}, format='json')
        self.assertEqual(resp.status_code, 401)

        # Authenticated request with wrong current password
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_token}')
        resp = self.client.post('/api/auth/password/change/', {'current_password': 'WrongPassword!', 'new_password': 'NewPassword123!', 'new_password_confirm': 'NewPassword123!'}, format='json')
        self.assertEqual(resp.status_code, 400)

        # Authenticated request with mismatching passwords
        resp = self.client.post('/api/auth/password/change/', {'current_password': 'OldPassword123!', 'new_password': 'NewPassword123!', 'new_password_confirm': 'Mismatch123!'}, format='json')
        self.assertEqual(resp.status_code, 400)

        # Authenticated request with valid new password
        resp = self.client.post('/api/auth/password/change/', {'current_password': 'OldPassword123!', 'new_password': 'NewPassword123!', 'new_password_confirm': 'NewPassword123!'}, format='json')
        self.assertEqual(resp.status_code, 200)

        # Verify password actually updated
        user.refresh_from_db()
        self.assertTrue(user.check_password('NewPassword123!'))

