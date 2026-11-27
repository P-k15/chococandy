"""Serializers for persistent Wishlist, WishlistItem, and move-to-cart requests."""
from rest_framework import serializers

from apps.cart.serializers import CartProductSummarySerializer
from apps.cart.services import MAX_QUANTITY

from .models import Wishlist, WishlistItem


class WishlistItemSerializer(serializers.ModelSerializer):
    """Saved wishlist item reusing authoritative product summary serialization."""

    product = CartProductSummarySerializer(read_only=True)

    class Meta:
        model = WishlistItem
        fields = ('id', 'product', 'created_at')


class WishlistSerializer(serializers.ModelSerializer):
    """Authenticated user's persistent wishlist with item list and total count."""

    items = WishlistItemSerializer(many=True, read_only=True)
    count = serializers.SerializerMethodField()

    class Meta:
        model = Wishlist
        fields = ('id', 'items', 'count', 'created_at', 'updated_at')

    def get_count(self, obj: Wishlist) -> int:
        return len(list(obj.items.all()))


class AddWishlistItemInputSerializer(serializers.Serializer):
    """Validated request body for POST /api/wishlist/items/."""

    product_id = serializers.UUIDField(required=True)


class MoveToCartInputSerializer(serializers.Serializer):
    """Validated optional request body for POST /api/wishlist/items/<item_id>/move-to-cart/."""

    quantity = serializers.IntegerField(required=False, default=1, min_value=1, max_value=MAX_QUANTITY)
    store_id = serializers.IntegerField(required=False, allow_null=True)
