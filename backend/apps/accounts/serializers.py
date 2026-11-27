"""Serializers for registration, JWT login, logout, profile management, and password reset."""
import re
import uuid
from typing import Any

from django.contrib.auth import get_user_model
from django.contrib.auth.models import update_last_login
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import models, transaction
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from .models import CustomerProfile
from .permissions import get_user_role

User = get_user_model()

PHONE_RE = re.compile(r'^\+?\d{7,15}$')


def normalize_email(value: str) -> str:
    """Normalize email addresses consistently for case-insensitive matching."""
    return value.strip().lower()


def clean_phone_number(value: str) -> str:
    """Validate and normalize phone numbers allowing spaces or hyphens."""
    compact = re.sub(r'[\s\-()]', '', value.strip())
    if not PHONE_RE.match(compact):
        raise serializers.ValidationError('Enter a valid phone number containing 7 to 15 digits.')
    return compact


def build_tokens_for_user(user: Any) -> dict[str, str]:
    """Issue rotated access/refresh JWT strings containing safe role claim only."""
    refresh = RefreshToken.for_user(user)
    refresh['role'] = get_user_role(user)
    return {
        'access': str(refresh.access_token),
        'refresh': str(refresh),
    }


def _validate_django_password(password: str, user_candidate: Any = None, *, field_name: str = 'password') -> None:
    try:
        validate_password(password, user=user_candidate)
    except DjangoValidationError as exc:
        raise serializers.ValidationError({field_name: list(exc.messages)}) from exc


class UserProfileSerializer(serializers.Serializer):
    """Read-only safe representation combining auth.User and CustomerProfile."""

    id = serializers.IntegerField(read_only=True)
    email = serializers.EmailField(read_only=True)
    first_name = serializers.CharField(read_only=True)
    last_name = serializers.CharField(read_only=True)
    phone_number = serializers.SerializerMethodField()
    date_of_birth = serializers.SerializerMethodField()
    profile_picture = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()
    date_joined = serializers.DateTimeField(read_only=True)

    def _get_profile(self, user: Any) -> CustomerProfile | None:
        return getattr(user, '_cached_profile', None) or CustomerProfile.objects.filter(user=user).first()

    def get_phone_number(self, user: Any) -> str | None:
        profile = self._get_profile(user)
        return profile.phone_number if profile else None

    def get_date_of_birth(self, user: Any) -> Any:
        profile = self._get_profile(user)
        return profile.date_of_birth if profile else None

    def get_profile_picture(self, user: Any) -> str | None:
        profile = self._get_profile(user)
        return profile.profile_picture if profile else None

    def get_role(self, user: Any) -> str:
        return get_user_role(user)


class RegisterSerializer(serializers.Serializer):
    """Public customer registration serializer enforcing validation and customer-only role."""

    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    phone_number = serializers.CharField(max_length=20)
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    password_confirm = serializers.CharField(write_only=True, trim_whitespace=False)
    date_of_birth = serializers.DateField(required=False, allow_null=True)

    def validate_first_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('First name is required.')
        return cleaned

    def validate_last_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Last name is required.')
        return cleaned

    def validate_email(self, value: str) -> str:
        cleaned = normalize_email(value)
        if User.objects.filter(email__iexact=cleaned).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return cleaned

    def validate_phone_number(self, value: str) -> str:
        return clean_phone_number(value)

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        password = attrs.get('password', '')
        password_confirm = attrs.get('password_confirm', '')
        if password != password_confirm:
            raise serializers.ValidationError({'password_confirm': 'Passwords do not match.'})

        candidate = User(
            username=f'cust_{uuid.uuid4().hex[:16]}',
            email=attrs['email'],
            first_name=attrs['first_name'],
            last_name=attrs['last_name'],
        )
        _validate_django_password(password, candidate, field_name='password')
        return attrs

    def create(self, validated_data: dict[str, Any]) -> Any:
        with transaction.atomic():
            user = User.objects.create_user(
                username=f'cust_{uuid.uuid4().hex[:16]}',
                email=validated_data['email'],
                password=validated_data['password'],
                first_name=validated_data['first_name'],
                last_name=validated_data['last_name'],
                is_staff=False,
                is_superuser=False,
                is_active=True,
            )
            profile = CustomerProfile.objects.create(
                user=user,
                phone_number=validated_data['phone_number'],
                date_of_birth=validated_data.get('date_of_birth'),
            )
            user._cached_profile = profile
            return user


class LoginSerializer(serializers.Serializer):
    """Email or username + password login serializer returning active authenticated User."""

    email = serializers.CharField(write_only=True)
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        raw_identifier = attrs['email'].strip()
        email_or_user = normalize_email(raw_identifier) if '@' in raw_identifier else raw_identifier
        password = attrs['password']

        candidates = list(
            User.objects.filter(
                models.Q(email__iexact=email_or_user) | models.Q(username__iexact=raw_identifier),
                is_active=True,
            ).order_by('-is_staff', '-is_superuser', '-id')
        )

        matched_user = None
        for candidate in candidates:
            if candidate.check_password(password):
                matched_user = candidate
                break

        if matched_user is None:
            # Run dummy password hash verification to reduce account-existence timing variance.
            User().set_password(password)
            raise AuthenticationFailed('Invalid email or password.')

        profile, _ = CustomerProfile.objects.get_or_create(user=matched_user)
        matched_user._cached_profile = profile
        update_last_login(None, matched_user)
        attrs['user'] = matched_user
        return attrs


class LogoutSerializer(serializers.Serializer):
    """Blacklist the submitted refresh token for the authenticated user."""

    refresh = serializers.CharField(write_only=True)

    def validate_refresh(self, value: str) -> str:
        raw = value.strip()
        if not raw:
            raise serializers.ValidationError('Refresh token is required.')
        return raw

    def save(self, **kwargs: Any) -> None:
        request = self.context['request']
        raw_token = self.validated_data['refresh']
        try:
            token = RefreshToken(raw_token)
            if str(token.get('user_id')) != str(request.user.id):
                raise serializers.ValidationError({'refresh': 'Token does not belong to the authenticated user.'})
            token.blacklist()
        except TokenError as exc:
            raise serializers.ValidationError(
                {'refresh': 'Refresh token is invalid, expired, or already blacklisted.'}
            ) from exc


class ProfileUpdateSerializer(serializers.Serializer):
    """Update only safe customer-editable user and CustomerProfile fields."""

    first_name = serializers.CharField(max_length=150, required=False)
    last_name = serializers.CharField(max_length=150, required=False)
    phone_number = serializers.CharField(max_length=20, required=False, allow_null=True, allow_blank=True)
    date_of_birth = serializers.DateField(required=False, allow_null=True)
    profile_picture = serializers.CharField(max_length=500, required=False, allow_null=True, allow_blank=True)

    def validate_first_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('First name cannot be empty.')
        return cleaned

    def validate_last_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Last name cannot be empty.')
        return cleaned

    def validate_phone_number(self, value: str | None) -> str | None:
        if value is None or value.strip() == '':
            return None
        return clean_phone_number(value)

    def validate_profile_picture(self, value: str | None) -> str | None:
        if value is None or value.strip() == '':
            return None
        return value.strip()

    def update(self, instance: Any, validated_data: dict[str, Any]) -> Any:
        with transaction.atomic():
            user_fields_updated: list[str] = []
            if 'first_name' in validated_data:
                instance.first_name = validated_data['first_name']
                user_fields_updated.append('first_name')
            if 'last_name' in validated_data:
                instance.last_name = validated_data['last_name']
                user_fields_updated.append('last_name')
            if user_fields_updated:
                instance.save(update_fields=user_fields_updated)

            profile, _ = CustomerProfile.objects.get_or_create(user=instance)
            profile_fields_updated: list[str] = []
            for field in ('phone_number', 'date_of_birth', 'profile_picture'):
                if field in validated_data:
                    setattr(profile, field, validated_data[field])
                    profile_fields_updated.append(field)
            if profile_fields_updated:
                profile.save(update_fields=profile_fields_updated + ['updated_at'])

            instance._cached_profile = profile
            return instance


class ForgotPasswordSerializer(serializers.Serializer):
    """Email input serializer for password reset requests."""

    email = serializers.EmailField()

    def validate_email(self, value: str) -> str:
        return normalize_email(value)


class ResetPasswordSerializer(serializers.Serializer):
    """Validate time-limited Django reset token and apply validated hashed password."""

    token = serializers.CharField(write_only=True)
    uid = serializers.CharField(write_only=True, required=False, allow_blank=True)
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password_confirm = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        new_password = attrs.get('new_password', '')
        new_password_confirm = attrs.get('new_password_confirm', '')
        if new_password != new_password_confirm:
            raise serializers.ValidationError({'new_password_confirm': 'Passwords do not match.'})

        raw_token = attrs['token'].strip()
        raw_uid = (attrs.get('uid') or '').strip()

        if raw_uid:
            uidb64 = raw_uid
            token_secret = raw_token
        elif '.' in raw_token:
            uidb64, token_secret = raw_token.split('.', 1)
        else:
            raise serializers.ValidationError({'token': 'Invalid or malformed password reset token.'})

        try:
            user_pk = force_str(urlsafe_base64_decode(uidb64))
            user = User.objects.filter(pk=user_pk, is_active=True).first()
        except (TypeError, ValueError, OverflowError):
            user = None

        if user is None or not default_token_generator.check_token(user, token_secret):
            raise serializers.ValidationError({'token': 'Password reset token is invalid or has expired.'})

        _validate_django_password(new_password, user, field_name='new_password')
        attrs['user'] = user
        return attrs

    def save(self, **kwargs: Any) -> Any:
        user = self.validated_data['user']
        new_password = self.validated_data['new_password']

        with transaction.atomic():
            user.set_password(new_password)
            user.save(update_fields=['password'])

            # Invalidate active refresh tokens after credential reset.
            from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

            for outstanding in OutstandingToken.objects.filter(user=user):
                BlacklistedToken.objects.get_or_create(token=outstanding)

        return user


class ChangePasswordSerializer(serializers.Serializer):
    """Change password serializer for authenticated users."""

    current_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password_confirm = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_current_password(self, value: str) -> str:
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('Current password is not correct.')
        return value

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        if attrs['new_password'] != attrs['new_password_confirm']:
            raise serializers.ValidationError({'new_password_confirm': 'New passwords do not match.'})
        user = self.context['request'].user
        _validate_django_password(attrs['new_password'], user, field_name='new_password')
        return attrs

    def save(self, **kwargs: Any) -> Any:
        user = self.context['request'].user
        user.set_password(self.validated_data['new_password'])
        user.save(update_fields=['password'])
        return user

