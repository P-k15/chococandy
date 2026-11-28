"""Serializers for persistent Cart, CartItem, Coupon validation, and server-side summaries."""
from typing import Any

from rest_framework import serializers

from apps.products.models import Product, ProductImage
from apps.products.serializers import CategorySummarySerializer, ProductImageSerializer
from apps.stores.models import Store

from .models import Cart, CartItem, Coupon
from .services import (
    FREE_DELIVERY_THRESHOLD,
    MAX_QUANTITY,
    ZERO,
    CartSummary,
    calculate_cart_summary,
    quantize_money,
)


def select_primary_image(product: Product) -> ProductImage | None:
    """Return the primary ProductImage from prefetched images without issuing extra queries."""
    images = list(product.images.all())
    if not images:
        return None
    for image in images:
        if image.is_primary:
            return image
    return images[0]


def format_cart_summary(summary: CartSummary) -> dict[str, Any]:
    """Serialize a CartSummary dataclass with standardized 2-decimal INR monetary strings."""
    return {
        'item_count': summary.item_count,
        'total_quantity': summary.total_quantity,
        'subtotal': f'{summary.subtotal:.2f}',
        'shipping': f'{summary.shipping:.2f}',
        'discount': f'{summary.discount:.2f}',
        'grand_total': f'{summary.grand_total:.2f}',
        'currency': summary.currency,
        'coupon_valid': summary.coupon_valid,
        'coupon_notice': summary.coupon_notice,
        'free_delivery_threshold': f'{FREE_DELIVERY_THRESHOLD:.2f}',
        'is_free_delivery': summary.shipping == ZERO and summary.item_count > 0 and summary.subtotal > FREE_DELIVERY_THRESHOLD,
    }


class CartStoreSummarySerializer(serializers.ModelSerializer):
    """Lightweight active store summary embedded on scoped carts."""

    class Meta:
        model = Store
        fields = ('id', 'name', 'slug', 'city', 'state', 'pincode', 'is_active')


class CartCouponSerializer(serializers.ModelSerializer):
    """Public representation of an applied or validated coupon."""

    class Meta:
        model = Coupon
        fields = (
            'id',
            'code',
            'description',
            'discount_type',
            'discount_value',
            'minimum_cart_value',
            'maximum_discount_amount',
            'starts_at',
            'expires_at',
        )


class CartProductSummarySerializer(serializers.ModelSerializer):
    """Product snapshot embedded in cart and wishlist items using authoritative DB pricing."""

    category = CategorySummarySerializer(read_only=True)
    primary_image = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = (
            'id',
            'external_id',
            'name',
            'slug',
            'sku',
            'category',
            'price',
            'original_price',
            'stock_quantity',
            'is_available',
            'is_active',
            'primary_image',
        )

    def get_primary_image(self, obj: Product) -> dict[str, Any] | None:
        image = select_primary_image(obj)
        if image is None:
            return None
        return ProductImageSerializer(image, context=self.context).data


class CartItemSerializer(serializers.ModelSerializer):
    """Cart line item with live server-computed unit and line totals."""

    product = CartProductSummarySerializer(read_only=True)
    unit_price = serializers.SerializerMethodField()
    line_total = serializers.SerializerMethodField()
    is_available_for_purchase = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = (
            'id',
            'product',
            'quantity',
            'unit_price',
            'line_total',
            'is_available_for_purchase',
            'created_at',
            'updated_at',
        )

    def get_unit_price(self, obj: CartItem) -> str:
        return f'{quantize_money(obj.product.price):.2f}'

    def get_line_total(self, obj: CartItem) -> str:
        return f'{quantize_money(obj.product.price * obj.quantity):.2f}'

    def get_is_available_for_purchase(self, obj: CartItem) -> bool:
        product = obj.product
        if not product.is_active or product.category_id is None or not product.category.is_active:
            return False
        if not product.is_available:
            return False
        if product.stock_quantity is not None:
            return product.stock_quantity > 0 and obj.quantity <= product.stock_quantity
        return True


class CartSerializer(serializers.ModelSerializer):
    """Full shopping cart payload with items, optional store, coupon, and server totals."""

    store = CartStoreSummarySerializer(read_only=True)
    items = CartItemSerializer(many=True, read_only=True)
    coupon = CartCouponSerializer(read_only=True)
    summary = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = (
            'id',
            'store',
            'items',
            'coupon',
            'summary',
            'created_at',
            'updated_at',
        )

    def get_summary(self, obj: Cart) -> dict[str, Any]:
        request = self.context.get('request')
        user = getattr(request, 'user', obj.user)
        return format_cart_summary(calculate_cart_summary(obj, user))


class AddCartItemInputSerializer(serializers.Serializer):
    """Validated request body for POST /api/cart/items/."""

    product_id = serializers.UUIDField(required=True)
    quantity = serializers.IntegerField(required=False, default=1, min_value=1, max_value=MAX_QUANTITY)
    store_id = serializers.IntegerField(required=False, allow_null=True)


class UpdateCartItemInputSerializer(serializers.Serializer):
    """Validated request body for PATCH /api/cart/items/<item_id>/."""

    quantity = serializers.IntegerField(required=True, min_value=1, max_value=MAX_QUANTITY)


class CouponCodeInputSerializer(serializers.Serializer):
    """Validated request body for coupon validation and cart application endpoints."""

    code = serializers.CharField(
        required=True,
        allow_blank=False,
        trim_whitespace=True,
        max_length=64,
    )
    store_id = serializers.IntegerField(required=False, allow_null=True)
