"""Django Admin configuration enforcing operational payment gates and supervision views."""
from django.contrib import admin, messages
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework.exceptions import ValidationError as DRFValidationError

from .models import (
    Address,
    InventoryReservation,
    Order,
    OrderItem,
    OrderStatus,
    Payment,
    PaymentWebhookEvent,
    Refund,
)
from .services import update_admin_order_status, validate_admin_order_transition


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    fields = (
        'product',
        'product_name',
        'product_sku',
        'quantity',
        'unit_price',
        'total_price',
        'created_at',
    )
    readonly_fields = ('created_at',)


class PaymentInline(admin.TabularInline):
    model = Payment
    extra = 0
    fields = (
        'gateway',
        'gateway_order_id',
        'gateway_payment_id',
        'amount',
        'refunded_amount',
        'currency',
        'status',
        'signature_verified',
        'verified_at',
    )
    readonly_fields = (
        'gateway',
        'gateway_order_id',
        'gateway_payment_id',
        'amount',
        'refunded_amount',
        'currency',
        'signature_verified',
        'verified_at',
    )


class InventoryReservationInline(admin.TabularInline):
    model = InventoryReservation
    extra = 0
    fields = ('product', 'reserved_quantity', 'status', 'expires_at', 'confirmed_at', 'released_at', 'release_reason')
    readonly_fields = ('product', 'reserved_quantity', 'status', 'expires_at', 'confirmed_at', 'released_at', 'release_reason')


class RefundInline(admin.TabularInline):
    model = Refund
    extra = 0
    fields = ('gateway', 'gateway_refund_id', 'amount', 'currency', 'status', 'reason', 'processed_at')
    readonly_fields = ('gateway', 'gateway_refund_id', 'amount', 'currency', 'status', 'reason', 'processed_at')


@admin.register(Address)
class AddressAdmin(admin.ModelAdmin):
    list_display = ('full_name', 'user', 'address_type', 'city', 'state', 'pincode', 'is_default', 'created_at')
    list_filter = ('address_type', 'is_default', 'state', 'city')
    search_fields = ('full_name', 'phone_number', 'pincode', 'city', 'address_line_1', 'user__username')
    ordering = ('-created_at',)
    readonly_fields = ('id', 'created_at', 'updated_at')


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        'order_number',
        'user',
        'store',
        'total_amount',
        'order_status',
        'payment_status',
        'payment_method',
        'requires_manual_review',
        'coupon_code',
        'created_at',
    )
    list_filter = ('order_status', 'payment_status', 'payment_method', 'requires_manual_review', 'store', 'created_at')
    search_fields = ('order_number', 'user__username', 'user__email', 'coupon_code', 'idempotency_key', 'notes')
    ordering = ('-created_at',)
    readonly_fields = (
        'id',
        'order_number',
        'shipping_address_snapshot',
        'billing_address_snapshot',
        'store_name_snapshot',
        'idempotency_key',
        'payment_expires_at',
        'confirmed_at',
        'shipped_at',
        'delivered_at',
        'cancelled_at',
        'created_at',
        'updated_at',
    )
    inlines = (OrderItemInline, PaymentInline, InventoryReservationInline, RefundInline)
    actions = ('mark_processing', 'mark_shipped', 'mark_delivered')

    def save_model(self, request, obj: Order, form, change: bool) -> None:
        if change and 'order_status' in form.changed_data:
            existing = Order.objects.get(pk=obj.pk)
            try:
                validate_admin_order_transition(existing, obj.order_status)
            except DRFValidationError as exc:
                raise DjangoValidationError(exc.detail) from exc
            updated = update_admin_order_status(obj.pk, obj.order_status, note='Updated via Django Admin')
            obj.confirmed_at = updated.confirmed_at
            obj.shipped_at = updated.shipped_at
            obj.delivered_at = updated.delivered_at
            obj.cancelled_at = updated.cancelled_at
            obj.cancellation_reason = updated.cancellation_reason
            obj.order_status = updated.order_status
            obj.notes = updated.notes
            return
        super().save_model(request, obj, form, change)

    def _run_transition_action(self, request, queryset, target_status: str) -> None:
        updated_count = 0
        skipped_count = 0
        for order in queryset:
            try:
                update_admin_order_status(order.id, target_status)
                updated_count += 1
            except DRFValidationError:
                skipped_count += 1

        if updated_count:
            self.message_user(
                request,
                f'Transitioned {updated_count} order(s) to "{target_status}".',
                level=messages.SUCCESS,
            )
        if skipped_count:
            self.message_user(
                request,
                f'Skipped {skipped_count} order(s) due to invalid status transition or unpaid/manual-review gate.',
                level=messages.WARNING,
            )

    @admin.action(description='Mark selected confirmed orders as Processing (payment-gated)')
    def mark_processing(self, request, queryset) -> None:
        self._run_transition_action(request, queryset, OrderStatus.PROCESSING)

    @admin.action(description='Mark selected processing orders as Shipped (payment-gated)')
    def mark_shipped(self, request, queryset) -> None:
        self._run_transition_action(request, queryset, OrderStatus.SHIPPED)

    @admin.action(description='Mark selected shipped/out-for-delivery orders as Delivered (payment-gated)')
    def mark_delivered(self, request, queryset) -> None:
        self._run_transition_action(request, queryset, OrderStatus.DELIVERED)


@admin.register(OrderItem)
class OrderItemAdmin(admin.ModelAdmin):
    list_display = ('order', 'product_name', 'product_sku', 'quantity', 'unit_price', 'total_price', 'created_at')
    list_filter = ('created_at',)
    search_fields = ('order__order_number', 'product_name', 'product_sku', 'product_slug')
    ordering = ('-created_at',)
    readonly_fields = ('id', 'created_at')


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = (
        'order',
        'gateway',
        'status',
        'amount',
        'refunded_amount',
        'currency',
        'gateway_order_id',
        'gateway_payment_id',
        'signature_verified',
        'created_at',
    )
    list_filter = ('gateway', 'status', 'signature_verified', 'currency', 'created_at')
    search_fields = ('order__order_number', 'gateway_order_id', 'gateway_payment_id')
    ordering = ('-created_at',)
    readonly_fields = ('id', 'gateway_payload', 'verified_at', 'created_at', 'updated_at')


@admin.register(PaymentWebhookEvent)
class PaymentWebhookEventAdmin(admin.ModelAdmin):
    list_display = (
        'event_id',
        'gateway',
        'event_type',
        'processing_status',
        'order',
        'received_at',
        'processed_at',
    )
    list_filter = ('gateway', 'processing_status', 'event_type', 'received_at')
    search_fields = ('event_id', 'event_type', 'order__order_number')
    ordering = ('-received_at',)
    readonly_fields = ('id', 'safe_metadata', 'received_at', 'processed_at')


@admin.register(InventoryReservation)
class InventoryReservationAdmin(admin.ModelAdmin):
    list_display = ('order', 'product', 'reserved_quantity', 'status', 'expires_at', 'confirmed_at', 'released_at')
    list_filter = ('status', 'created_at')
    search_fields = ('order__order_number', 'product__name', 'release_reason')
    ordering = ('-created_at',)
    readonly_fields = ('id', 'created_at', 'confirmed_at', 'released_at')


@admin.register(Refund)
class RefundAdmin(admin.ModelAdmin):
    list_display = ('gateway_refund_id', 'order', 'payment', 'amount', 'currency', 'status', 'processed_at')
    list_filter = ('gateway', 'status', 'currency', 'created_at')
    search_fields = ('gateway_refund_id', 'order__order_number', 'payment__gateway_payment_id')
    ordering = ('-created_at',)
    readonly_fields = ('id', 'created_at', 'updated_at', 'processed_at')
