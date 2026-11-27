"""Delivery address, order, historical snapshot order-item, payment, and webhook models."""
from decimal import Decimal
import uuid

from django.conf import settings
from django.db import models
from django.db.models import Q

from config.models import UUIDTimeStampedModel


class AddressType(models.TextChoices):
    HOME = 'home', 'Home'
    WORK = 'work', 'Work'
    OTHER = 'other', 'Other'


class Address(UUIDTimeStampedModel):
    """Customer delivery or billing address."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='addresses',
    )
    full_name = models.CharField(max_length=150)
    phone_number = models.CharField(max_length=20)
    address_line_1 = models.CharField(max_length=255)
    address_line_2 = models.CharField(max_length=255, null=True, blank=True)
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100)
    pincode = models.CharField(max_length=10, db_index=True)
    landmark = models.CharField(max_length=255, null=True, blank=True)
    address_type = models.CharField(
        max_length=16,
        choices=AddressType.choices,
        default=AddressType.HOME,
    )
    is_default = models.BooleanField(default=False)

    class Meta:
        ordering = ['-is_default', '-created_at']
        verbose_name = 'Address'
        verbose_name_plural = 'Addresses'
        indexes = [
            models.Index(fields=['user', 'is_default'], name='addr_user_default_idx'),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=['user'],
                condition=Q(is_default=True),
                name='unique_default_address_per_user',
            ),
        ]

    def to_snapshot(self) -> dict[str, object]:
        """Serialize immutable delivery/billing address fields for order snapshots."""
        return {
            'address_id': str(self.id),
            'full_name': self.full_name,
            'phone_number': self.phone_number,
            'address_line_1': self.address_line_1,
            'address_line_2': self.address_line_2,
            'landmark': self.landmark,
            'city': self.city,
            'state': self.state,
            'pincode': self.pincode,
            'address_type': self.address_type,
        }

    def __str__(self) -> str:
        return f'{self.full_name} — {self.city} ({self.pincode})'


class OrderStatus(models.TextChoices):
    PENDING = 'pending', 'Pending'
    CONFIRMED = 'confirmed', 'Confirmed'
    PROCESSING = 'processing', 'Processing'
    SHIPPED = 'shipped', 'Shipped'
    OUT_FOR_DELIVERY = 'out_for_delivery', 'Out for Delivery'
    DELIVERED = 'delivered', 'Delivered'
    CANCELLED = 'cancelled', 'Cancelled'
    FAILED = 'failed', 'Failed'


class PaymentStatus(models.TextChoices):
    PENDING = 'pending', 'Pending'
    AUTHORIZED = 'authorized', 'Authorized'
    PAID = 'paid', 'Paid'
    FAILED = 'failed', 'Failed'
    REFUNDED = 'refunded', 'Refunded'
    PARTIALLY_REFUNDED = 'partially_refunded', 'Partially Refunded'


class Order(UUIDTimeStampedModel):
    """Customer storefront order preserving monetary totals, snapshots, and idempotency."""

    order_number = models.CharField(max_length=40, unique=True, db_index=True)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='orders',
    )
    store = models.ForeignKey(
        'stores.Store',
        on_delete=models.PROTECT,
        related_name='orders',
    )
    store_name_snapshot = models.CharField(max_length=120, blank=True, default='')
    shipping_address = models.ForeignKey(
        Address,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='shipping_orders',
    )
    billing_address = models.ForeignKey(
        Address,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='billing_orders',
    )
    shipping_address_snapshot = models.JSONField(default=dict, blank=True)
    billing_address_snapshot = models.JSONField(default=dict, blank=True)
    coupon = models.ForeignKey(
        'cart.Coupon',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='orders',
    )
    coupon_code = models.CharField(max_length=50, null=True, blank=True)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    shipping_charge = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)
    order_status = models.CharField(
        max_length=24,
        choices=OrderStatus.choices,
        default=OrderStatus.PENDING,
        db_index=True,
    )
    payment_status = models.CharField(
        max_length=24,
        choices=PaymentStatus.choices,
        default=PaymentStatus.PENDING,
        db_index=True,
    )
    payment_method = models.CharField(max_length=40, null=True, blank=True)
    idempotency_key = models.CharField(max_length=128, null=True, blank=True)
    notes = models.TextField(null=True, blank=True)
    payment_expires_at = models.DateTimeField(null=True, blank=True, db_index=True)
    requires_manual_review = models.BooleanField(default=False, db_index=True)
    manual_review_reason = models.TextField(blank=True, default='')
    confirmed_at = models.DateTimeField(null=True, blank=True)
    shipped_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancellation_reason = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Order'
        verbose_name_plural = 'Orders'
        indexes = [
            models.Index(fields=['user', '-created_at'], name='order_user_created_idx'),
            models.Index(fields=['store', 'order_status'], name='order_store_status_idx'),
            models.Index(fields=['order_status', '-created_at'], name='order_status_created_idx'),
        ]
        constraints = [
            models.CheckConstraint(condition=Q(subtotal__gte=0), name='order_subtotal_non_negative'),
            models.CheckConstraint(condition=Q(shipping_charge__gte=0), name='order_shipping_non_negative'),
            models.CheckConstraint(condition=Q(discount_amount__gte=0), name='order_discount_non_negative'),
            models.CheckConstraint(condition=Q(total_amount__gte=0), name='order_total_non_negative'),
            models.UniqueConstraint(
                fields=['user', 'idempotency_key'],
                condition=Q(idempotency_key__isnull=False),
                name='unique_order_idempotency_per_user',
            ),
        ]

    def __str__(self) -> str:
        return f'Order {self.order_number} ({self.order_status})'


class OrderItem(models.Model):
    """Historical product and pricing snapshot attached to an Order."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name='items',
    )
    product = models.ForeignKey(
        'products.Product',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='order_items',
    )
    product_name = models.CharField(max_length=255)
    product_slug = models.CharField(max_length=255, null=True, blank=True)
    product_sku = models.CharField(max_length=64, null=True, blank=True)
    primary_image_url = models.CharField(max_length=500, null=True, blank=True)
    quantity = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    original_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    total_price = models.DecimalField(max_digits=12, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']
        verbose_name = 'Order Item'
        verbose_name_plural = 'Order Items'
        constraints = [
            models.CheckConstraint(condition=Q(quantity__gt=0), name='order_item_quantity_gt_zero'),
            models.CheckConstraint(condition=Q(unit_price__gte=0), name='order_item_unit_price_non_negative'),
            models.CheckConstraint(condition=Q(total_price__gte=0), name='order_item_total_price_non_negative'),
        ]

    def __str__(self) -> str:
        return f'{self.order.order_number}: {self.product_name} x {self.quantity}'


class Payment(UUIDTimeStampedModel):
    """Gateway-agnostic payment attempt/transaction record associated with an Order."""

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name='payments',
    )
    gateway = models.CharField(max_length=32, default='razorpay', db_index=True)
    gateway_order_id = models.CharField(max_length=128, null=True, blank=True, db_index=True)
    gateway_payment_id = models.CharField(max_length=128, null=True, blank=True, db_index=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    refunded_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    currency = models.CharField(max_length=10, default='INR')
    status = models.CharField(
        max_length=24,
        choices=PaymentStatus.choices,
        default=PaymentStatus.PENDING,
        db_index=True,
    )
    signature_verified = models.BooleanField(default=False)
    verified_at = models.DateTimeField(null=True, blank=True)
    failure_code = models.CharField(max_length=100, blank=True, default='')
    failure_reason = models.TextField(blank=True, default='')
    gateway_payload = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Payment'
        verbose_name_plural = 'Payments'
        indexes = [
            models.Index(fields=['order', 'status'], name='payment_order_status_idx'),
        ]
        constraints = [
            models.CheckConstraint(condition=Q(amount__gte=0), name='payment_amount_non_negative'),
            models.CheckConstraint(
                condition=Q(refunded_amount__gte=0) & Q(refunded_amount__lte=models.F('amount')),
                name='payment_refunded_lte_amount',
            ),
            models.UniqueConstraint(
                fields=['gateway', 'gateway_order_id'],
                condition=Q(gateway_order_id__isnull=False),
                name='unique_gateway_order_id',
            ),
            models.UniqueConstraint(
                fields=['gateway', 'gateway_payment_id'],
                condition=Q(gateway_payment_id__isnull=False),
                name='unique_gateway_payment_id',
            ),
        ]

    def __str__(self) -> str:
        return f'Payment<{self.gateway}:{self.status}> for {self.order.order_number}'


class WebhookProcessingStatus(models.TextChoices):
    RECEIVED = 'received', 'Received'
    PROCESSED = 'processed', 'Processed'
    IGNORED = 'ignored', 'Ignored'
    FAILED = 'failed', 'Failed'


class PaymentWebhookEvent(models.Model):
    """Verified, deduplicated payment gateway webhook event log."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    gateway = models.CharField(max_length=32, default='razorpay', db_index=True)
    event_id = models.CharField(max_length=128)
    event_type = models.CharField(max_length=100, db_index=True)
    processing_status = models.CharField(
        max_length=24,
        choices=WebhookProcessingStatus.choices,
        default=WebhookProcessingStatus.RECEIVED,
        db_index=True,
    )
    order = models.ForeignKey(
        Order,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='webhook_events',
    )
    payment = models.ForeignKey(
        Payment,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='webhook_events',
    )
    safe_metadata = models.JSONField(default=dict, blank=True)
    error_message = models.TextField(blank=True, default='')
    received_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-received_at']
        verbose_name = 'Payment Webhook Event'
        verbose_name_plural = 'Payment Webhook Events'
        constraints = [
            models.UniqueConstraint(
                fields=['gateway', 'event_id'],
                name='unique_webhook_event_per_gateway',
            ),
        ]

    def __str__(self) -> str:
        return f'{self.gateway}:{self.event_type} ({self.event_id}) [{self.processing_status}]'


class ReservationStatus(models.TextChoices):
    RESERVED = 'reserved', 'Reserved'
    CONFIRMED = 'confirmed', 'Confirmed'
    RELEASED = 'released', 'Released'


class InventoryReservation(models.Model):
    """Per-order finite inventory reservation guaranteeing zero overselling and no duplicate releases."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name='inventory_reservations',
    )
    product = models.ForeignKey(
        'products.Product',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='inventory_reservations',
    )
    reserved_quantity = models.PositiveIntegerField()
    status = models.CharField(
        max_length=16,
        choices=ReservationStatus.choices,
        default=ReservationStatus.RESERVED,
        db_index=True,
    )
    expires_at = models.DateTimeField(null=True, blank=True, db_index=True)
    confirmed_at = models.DateTimeField(null=True, blank=True)
    released_at = models.DateTimeField(null=True, blank=True)
    release_reason = models.CharField(max_length=64, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']
        verbose_name = 'Inventory Reservation'
        verbose_name_plural = 'Inventory Reservations'
        indexes = [
            models.Index(fields=['status', 'expires_at'], name='inv_res_status_exp_idx'),
        ]
        constraints = [
            models.CheckConstraint(condition=Q(reserved_quantity__gt=0), name='inv_res_qty_gt_zero'),
            models.UniqueConstraint(
                fields=['order', 'product'],
                condition=Q(product__isnull=False),
                name='unique_reservation_per_order_product',
            ),
        ]

    def __str__(self) -> str:
        return f'Reservation<{self.order.order_number}:{self.reserved_quantity} [{self.status}]>'


class Refund(UUIDTimeStampedModel):
    """Gateway-confirmed refund record enabling idempotent cumulative partial/full refund accounting."""

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name='refunds',
    )
    payment = models.ForeignKey(
        Payment,
        on_delete=models.CASCADE,
        related_name='refunds',
    )
    gateway = models.CharField(max_length=32, default='razorpay', db_index=True)
    gateway_refund_id = models.CharField(max_length=128)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=10, default='INR')
    status = models.CharField(max_length=24, default='processed')
    reason = models.TextField(blank=True, default='')
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Refund'
        verbose_name_plural = 'Refunds'
        constraints = [
            models.CheckConstraint(condition=Q(amount__gt=0), name='refund_amount_gt_zero'),
            models.UniqueConstraint(
                fields=['gateway', 'gateway_refund_id'],
                name='unique_gateway_refund_id',
            ),
        ]

    def __str__(self) -> str:
        return f'Refund<{self.gateway_refund_id}: {self.amount} {self.currency}>'

