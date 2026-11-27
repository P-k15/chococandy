"""Authentication, JWT lifecycle, profile management, and password reset views."""
import logging

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.settings import api_settings
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenRefreshView

from .serializers import (
    ChangePasswordSerializer,
    ForgotPasswordSerializer,
    LoginSerializer,
    LogoutSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    ResetPasswordSerializer,
    UserProfileSerializer,
    build_tokens_for_user,
)

logger = logging.getLogger('apps.accounts')
User = get_user_model()


class DynamicScopedRateThrottle(ScopedRateThrottle):
    """Resolve throttle rates from live api_settings so setting overrides apply dynamically."""

    def get_rate(self) -> str | None:
        return api_settings.DEFAULT_THROTTLE_RATES.get(self.scope)


class RegisterView(APIView):
    """POST /api/auth/register/ — create customer user, profile, and initial JWT pair."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [DynamicScopedRateThrottle]
    throttle_scope = 'auth_register'

    def post(self, request: Request) -> Response:
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        tokens = build_tokens_for_user(user)
        logger.info('Registered customer account id=%s', user.id)
        return Response(
            {
                'message': 'Registration successful.',
                'user': UserProfileSerializer(user).data,
                'tokens': tokens,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    """POST /api/auth/login/ — authenticate via case-insensitive email and issue JWTs."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [DynamicScopedRateThrottle]
    throttle_scope = 'auth_login'

    def get_authenticate_header(self, request: Request) -> str:
        # Ensure DRF preserves 401 Unauthorized on AuthenticationFailed despite empty authentication_classes.
        return 'Bearer realm="api"'

    def post(self, request: Request) -> Response:
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data['user']
        tokens = build_tokens_for_user(user)
        logger.info('Authenticated login for user_id=%s', user.id)
        return Response(
            {
                'message': 'Login successful.',
                'user': UserProfileSerializer(user).data,
                'tokens': tokens,
            },
            status=status.HTTP_200_OK,
        )


class ChococandyTokenRefreshView(TokenRefreshView):
    """POST /api/auth/token/refresh/ — rotate refresh token and issue new access token."""

    permission_classes = [AllowAny]


# Backward-compatible alias for existing imports
CocodlyTokenRefreshView = ChococandyTokenRefreshView


class LogoutView(APIView):
    """POST /api/auth/logout/ — blacklist the active refresh token for the signed-in user."""

    permission_classes = [IsAuthenticated]

    def post(self, request: Request) -> Response:
        serializer = LogoutSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        logger.info('Logged out user_id=%s and blacklisted refresh token', request.user.id)
        return Response({'message': 'Logout successful.'}, status=status.HTTP_200_OK)


class CurrentUserProfileView(APIView):
    """GET/PATCH /api/auth/me/ — inspect or update the authenticated customer's own profile."""

    permission_classes = [IsAuthenticated]

    def get(self, request: Request) -> Response:
        return Response(UserProfileSerializer(request.user).data, status=status.HTTP_200_OK)

    def patch(self, request: Request) -> Response:
        serializer = ProfileUpdateSerializer(
            instance=request.user,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        updated_user = serializer.save()
        return Response(
            {
                'message': 'Profile updated successfully.',
                'user': UserProfileSerializer(updated_user).data,
            },
            status=status.HTTP_200_OK,
        )


class ForgotPasswordView(APIView):
    """POST /api/auth/password/forgot/ — dispatch reset instructions without user enumeration."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [DynamicScopedRateThrottle]
    throttle_scope = 'auth_password_forgot'

    def post(self, request: Request) -> Response:
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']

        user = User.objects.filter(email__iexact=email, is_active=True).order_by('id').first()
        if user is not None:
            uidb64 = urlsafe_base64_encode(force_bytes(user.pk))
            secret_token = default_token_generator.make_token(user)
            combined_token = f'{uidb64}.{secret_token}'
            reset_url = f'{settings.FRONTEND_URL}/forgot-password?token={combined_token}'
            send_mail(
                subject='CHOCOCANDY Password Reset Instructions',
                message=(
                    'Use the following time-limited token or link to reset your CHOCOCANDY password:\n\n'
                    f'Reset Token: {combined_token}\n'
                    f'Reset Link: {reset_url}\n\n'
                    'If you did not request a password reset, you can safely ignore this email.'
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False,
            )
            logger.info('Dispatched password reset email for user_id=%s', user.id)

        return Response(
            {
                'message': 'If an account with that email exists, password reset instructions have been sent.',
            },
            status=status.HTTP_200_OK,
        )


class ResetPasswordView(APIView):
    """POST /api/auth/password/reset/ — validate token, update hashed password, revoke tokens."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [DynamicScopedRateThrottle]
    throttle_scope = 'auth_password_reset'

    def post(self, request: Request) -> Response:
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        logger.info('Password reset completed for user_id=%s', user.id)
        return Response(
            {'message': 'Password has been reset successfully.'},
            status=status.HTTP_200_OK,
        )


class ChangePasswordView(APIView):
    """POST /api/auth/password/change/ — change password for the authenticated user."""

    permission_classes = [IsAuthenticated]

    def post(self, request: Request) -> Response:
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        logger.info('Password changed successfully for user_id=%s', request.user.id)
        return Response({'message': 'Password changed successfully.'}, status=status.HTTP_200_OK)

