"""Serializers for Address CRUD, checkout validation, Order snapshots, Payments, and Admin supervision."""
from typing import Any

from rest_framework import serializers

from apps.products.serializers import resolve_media_url

from .models import Address, AddressType, Order, OrderItem, OrderStatus, Payment, Refund
from .services import normalize_phone_number, validate_pincode


def _clean_required_text(value: str, label: str) -> str:
    cleaned = (value or '').strip()
    if not cleaned:
        raise serializers.ValidationError(f'{label} is required.')
    return cleaned


class AddressSerializer(serializers.ModelSerializer):
    """Customer delivery address payload (never exposes internal user_id)."""

    address_type = serializers.ChoiceField(choices=AddressType.choices, default=AddressType.HOME, required=False)

    class Meta:
        model = Address
        fields = (
            'id',
            'full_name',
            'phone_number',
            'address_line_1',
            'address_line_2',
            'landmark',
            'city',
            'state',
            'pincode',
            'address_type',
            'is_default',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at')

    def validate_full_name(self, value: str) -> str:
        return _clean_required_text(value, 'Full name')

    def validate_phone_number(self, value: str) -> str:
        return normalize_phone_number(value)

    def validate_address_line_1(self, value: str) -> str:
        return _clean_required_text(value, 'Address line 1')

    def validate_city(self, value: str) -> str:
        return _clean_required_text(value, 'City')

    def validate_state(self, value: str) -> str:
        return _clean_required_text(value, 'State')

    def validate_pincode(self, value: str) -> str:
        return validate_pincode(value)

    def validate_address_line_2(self, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    def validate_landmark(self, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class CheckoutValidateInputSerializer(serializers.Serializer):
    """Validated request body for POST /api/checkout/validate/."""

    address_id = serializers.UUIDField(required=False, allow_null=True)
    billing_address_id = serializers.UUIDField(required=False, allow_null=True)
    store_id = serializers.IntegerField(required=False, allow_null=True)


class CreateOrderInputSerializer(serializers.Serializer):
    """Validated request body for POST /api/orders/."""

    address_id = serializers.UUIDField(required=False, allow_null=True)
    billing_address_id = serializers.UUIDField(required=False, allow_null=True)
    store_id = serializers.IntegerField(required=False, allow_null=True)
    payment_method = serializers.CharField(required=False, default='razorpay', max_length=40)
    idempotency_key = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True,
        max_length=128,
    )
    notes = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True,
        max_length=1000,
    )


class OrderCancelInputSerializer(serializers.Serializer):
    """Optional cancellation reason payload."""

    reason = serializers.CharField(required=False, allow_blank=True, default='', max_length=500)


class AdminOrderStatusUpdateSerializer(serializers.Serializer):
    """Staff-only order lifecycle transition payload."""

    order_status = serializers.ChoiceField(choices=OrderStatus.choices, required=True)
    note = serializers.CharField(required=False, allow_blank=True, default='', max_length=500)


class OrderStatusSerializer(serializers.ModelSerializer):
    """Live customer/admin order status timeline and fulfillment metadata."""

    is_cancellable = serializers.SerializerMethodField()
    delivery_estimate = serializers.SerializerMethodField()
    store_name = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = (
            'id',
            'order_number',
            'order_status',
            'payment_status',
            'payment_method',
            'is_cancellable',
            'delivery_estimate',
            'store_id',
            'store_name',
            'confirmed_at',
            'shipped_at',
            'delivered_at',
            'cancelled_at',
            'cancellation_reason',
            'created_at',
            'updated_at',
        )

    def get_is_cancellable(self, obj: Order) -> bool:
        return obj.order_status in {OrderStatus.PENDING, OrderStatus.CONFIRMED, OrderStatus.PROCESSING}

    def get_delivery_estimate(self, obj: Order) -> str:
        if obj.order_status == OrderStatus.DELIVERED:
            return 'Delivered'
        if obj.order_status == OrderStatus.CANCELLED:
            return 'Cancelled'
        return '30-45 minutes'

    def get_store_name(self, obj: Order) -> str:
        return obj.store_name_snapshot or (obj.store.name if obj.store_id else '')


class PaymentVerifyInputSerializer(serializers.Serializer):
    """Razorpay checkout verification callback payload."""

    razorpay_order_id = serializers.CharField(required=True, allow_blank=False, trim_whitespace=True, max_length=128)
    razorpay_payment_id = serializers.CharField(required=True, allow_blank=False, trim_whitespace=True, max_length=128)
    razorpay_signature = serializers.CharField(required=True, allow_blank=False, trim_whitespace=True, max_length=256)


class PaymentFailInputSerializer(serializers.Serializer):
    """Client-reported Razorpay Checkout payment.failed metadata without altering paid states."""

    razorpay_order_id = serializers.CharField(required=True, allow_blank=False, trim_whitespace=True, max_length=128)
    razorpay_payment_id = serializers.CharField(required=False, allow_blank=True, default='', trim_whitespace=True, max_length=128)
    error_code = serializers.CharField(required=False, allow_blank=True, default='', trim_whitespace=True, max_length=100)
    error_description = serializers.CharField(required=False, allow_blank=True, default='', trim_whitespace=True, max_length=500)
    reason = serializers.CharField(required=False, allow_blank=True, default='', trim_whitespace=True, max_length=120)


class OrderItemSerializer(serializers.ModelSerializer):
    """Immutable historical snapshot of a purchased product line item."""

    product_id = serializers.UUIDField(read_only=True, allow_null=True)
    primary_image_url = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = (
            'id',
            'product_id',
            'product_name',
            'product_slug',
            'product_sku',
            'primary_image_url',
            'quantity',
            'unit_price',
            'original_price',
            'total_price',
            'created_at',
        )

    def get_primary_image_url(self, obj: OrderItem) -> str | None:
        raw = obj.primary_image_url
        if not raw and obj.product_id and getattr(obj, 'product', None):
            try:
                from apps.cart.serializers import select_primary_image
                prim = select_primary_image(obj.product)
                if prim and getattr(prim, 'image_url', None):
                    raw = prim.image_url
            except Exception:
                pass
        if not raw:
            return None
        return resolve_media_url(self.context.get('request'), raw)


class PaymentSummarySerializer(serializers.ModelSerializer):
    """Safe customer-facing payment attempt/status summary without raw gateway secrets."""

    class Meta:
        model = Payment
        fields = (
            'id',
            'gateway',
            'gateway_order_id',
            'gateway_payment_id',
            'amount',
            'refunded_amount',
            'currency',
            'status',
            'signature_verified',
            'verified_at',
            'failure_code',
            'failure_reason',
            'created_at',
            'updated_at',
        )


class RefundSummarySerializer(serializers.ModelSerializer):
    """Safe customer/admin summary of gateway-confirmed refunds."""

    class Meta:
        model = Refund
        fields = (
            'id',
            'gateway',
            'gateway_refund_id',
            'amount',
            'currency',
            'status',
            'reason',
            'processed_at',
            'created_at',
        )


class OrderSummarySerializer(serializers.ModelSerializer):
    """Paginated customer order list entry."""

    item_count = serializers.SerializerMethodField()
    store_name = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = (
            'id',
            'order_number',
            'order_status',
            'payment_status',
            'payment_method',
            'subtotal',
            'shipping_charge',
            'discount_amount',
            'total_amount',
            'coupon_code',
            'store_id',
            'store_name',
            'item_count',
            'shipping_address_snapshot',
            'confirmed_at',
            'shipped_at',
            'delivered_at',
            'cancelled_at',
            'created_at',
            'updated_at',
        )

    def get_item_count(self, obj: Order) -> int:
        prefetched = getattr(obj, '_prefetched_objects_cache', {})
        if 'items' in prefetched:
            return len(prefetched['items'])
        return obj.items.count()

    def get_store_name(self, obj: Order) -> str:
        return obj.store_name_snapshot or (obj.store.name if obj.store_id else '')


class OrderDetailSerializer(serializers.ModelSerializer):
    """Complete order representation with immutable item, store, and address snapshots."""

    items = OrderItemSerializer(many=True, read_only=True)
    payments = PaymentSummarySerializer(many=True, read_only=True)
    refunds = RefundSummarySerializer(many=True, read_only=True)
    store = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = (
            'id',
            'order_number',
            'order_status',
            'payment_status',
            'payment_method',
            'subtotal',
            'shipping_charge',
            'discount_amount',
            'total_amount',
            'coupon_code',
            'store',
            'shipping_address_snapshot',
            'billing_address_snapshot',
            'notes',
            'payment_expires_at',
            'requires_manual_review',
            'manual_review_reason',
            'items',
            'payments',
            'refunds',
            'confirmed_at',
            'shipped_at',
            'delivered_at',
            'cancelled_at',
            'cancellation_reason',
            'created_at',
            'updated_at',
        )

    def get_store(self, obj: Order) -> dict[str, Any]:
        return {
            'id': obj.store_id,
            'name': obj.store_name_snapshot or obj.store.name,
            'slug': obj.store.slug if obj.store_id else None,
        }


class AdminOrderDetailSerializer(OrderDetailSerializer):
    """Staff-only order view appending non-sensitive customer identification metadata."""

    customer = serializers.SerializerMethodField()

    class Meta(OrderDetailSerializer.Meta):
        fields = ('customer',) + OrderDetailSerializer.Meta.fields

    def get_customer(self, obj: Order) -> dict[str, Any]:
        return {
            'id': obj.user_id,
            'email': obj.user.email,
            'name': f'{obj.user.first_name} {obj.user.last_name}'.strip() or obj.user.username,
        }
