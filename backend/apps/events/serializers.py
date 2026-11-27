"""Serializers for customer event decoration inquiries and staff status management."""
from datetime import date

from django.utils import timezone
from rest_framework import serializers

from apps.stores.models import Store

from .models import EventInquiry, EventType, InquiryStatus


class EventStoreSummarySerializer(serializers.ModelSerializer):
    """Minimal store representation nested on event inquiries."""

    class Meta:
        model = Store
        fields = ('id', 'name', 'slug', 'city', 'state')
        read_only_fields = fields


class EventInquirySerializer(serializers.ModelSerializer):
    """Customer and staff read representation of an EventInquiry."""

    store = EventStoreSummarySerializer(read_only=True)
    store_id = serializers.IntegerField(source='store.id', read_only=True, allow_null=True)
    event_type_display = serializers.CharField(source='get_event_type_display', read_only=True)
    inquiry_status_display = serializers.CharField(
        source='get_inquiry_status_display',
        read_only=True,
    )
    user_email = serializers.EmailField(source='user.email', read_only=True, allow_null=True)

    class Meta:
        model = EventInquiry
        fields = (
            'id',
            'event_type',
            'event_type_display',
            'customer_name',
            'email',
            'phone_number',
            'user_email',
            'store_id',
            'store',
            'event_date',
            'guest_count',
            'message',
            'inquiry_status',
            'inquiry_status_display',
            'created_at',
            'updated_at',
        )
        read_only_fields = fields


class CreateEventInquirySerializer(serializers.Serializer):
    """Validated input contract for submitting a storefront event decoration inquiry."""

    event_type = serializers.CharField(required=True, max_length=60)
    customer_name = serializers.CharField(required=True, max_length=150)
    email = serializers.EmailField(required=True)
    phone_number = serializers.CharField(required=True, max_length=20)
    store_id = serializers.IntegerField(required=False, allow_null=True)
    event_date = serializers.DateField(required=False, allow_null=True)
    guest_count = serializers.IntegerField(required=False, allow_null=True, min_value=1, max_value=10000)
    message = serializers.CharField(required=False, allow_blank=True, allow_null=True, max_length=2000)

    def validate_event_type(self, value: str) -> str:
        normalized = value.strip().lower().replace('-', '_').replace(' ', '_')
        if normalized not in EventType.values:
            allowed = ', '.join(EventType.values)
            raise serializers.ValidationError(f'Unsupported event type. Allowed values: {allowed}.')
        return normalized

    def validate_customer_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Customer name is required.')
        return cleaned

    def validate_phone_number(self, value: str) -> str:
        cleaned = value.strip()
        digits = ''.join(ch for ch in cleaned if ch.isdigit())
        if len(digits) < 7 or len(digits) > 15:
            raise serializers.ValidationError('Enter a valid phone number containing 7 to 15 digits.')
        return cleaned

    def validate_store_id(self, value: int | None) -> Store | None:
        if value is None:
            return None
        store = Store.objects.filter(id=value, is_active=True).first()
        if store is None:
            raise serializers.ValidationError('Selected store does not exist or is inactive.')
        return store

    def validate_event_date(self, value: date | None) -> date | None:
        if value is not None and value < timezone.localdate():
            raise serializers.ValidationError('Event date cannot be in the past.')
        return value

    def validate_message(self, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class AdminEventInquiryUpdateSerializer(serializers.Serializer):
    """Staff/admin status update serializer for EventInquiry records."""

    inquiry_status = serializers.ChoiceField(choices=InquiryStatus.choices)
