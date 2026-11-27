"""Django Admin configuration for event decoration inquiries."""
from django.contrib import admin

from .models import EventInquiry


@admin.register(EventInquiry)
class EventInquiryAdmin(admin.ModelAdmin):
    list_display = (
        'customer_name',
        'event_type',
        'phone_number',
        'email',
        'store',
        'event_date',
        'guest_count',
        'inquiry_status',
        'created_at',
    )
    list_filter = ('event_type', 'inquiry_status', 'store', 'event_date', 'created_at')
    search_fields = ('customer_name', 'email', 'phone_number', 'message', 'user__username')
    ordering = ('-created_at',)
    readonly_fields = ('id', 'created_at', 'updated_at')
