"""Serializers for public read-only Product catalog, gallery, and specification APIs."""
from typing import Any

from rest_framework import serializers

from apps.categories.serializers import CategorySummarySerializer
from config.media import resolve_media_url

from .models import Product, ProductImage, ProductSpecification


class ProductImageSerializer(serializers.ModelSerializer):
    """Gallery image serializer resolving stored asset path cleanly."""

    resolved_image_url = serializers.SerializerMethodField()

    class Meta:
        model = ProductImage
        fields = ('id', 'image_url', 'resolved_image_url', 'alt_text', 'display_order', 'is_primary')

    def get_resolved_image_url(self, obj: ProductImage) -> str | None:
        return resolve_media_url(self.context.get('request'), obj.image_url)


class ProductSpecificationSerializer(serializers.ModelSerializer):
    """Structured product attribute/bullet serializer."""

    class Meta:
        model = ProductSpecification
        fields = ('id', 'name', 'value', 'display_order')


class ProductListSerializer(serializers.ModelSerializer):
    """Catalog card / search listing serializer with prefetched category and primary image."""

    category = CategorySummarySerializer(read_only=True)
    discount_percent = serializers.SerializerMethodField()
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
            'discount_percent',
            'stock_quantity',
            'rating_average',
            'rating_count',
            'delivery_estimate',
            'is_featured',
            'is_available',
            'is_active',
            'primary_image',
            'created_at',
            'updated_at',
        )

    def get_discount_percent(self, obj: Product) -> int | None:
        if obj.original_price is None or obj.original_price <= 0 or obj.original_price <= obj.price:
            return None
        return round(((obj.original_price - obj.price) / obj.original_price) * 100)

    def get_primary_image(self, obj: Product) -> dict[str, Any] | None:
        images = list(obj.images.all())
        if not images:
            return None
        chosen = next((img for img in images if img.is_primary), images[0])
        return ProductImageSerializer(chosen, context=self.context).data


class ProductDetailSerializer(ProductListSerializer):
    """Complete product detail payload including descriptions, full gallery, and specs."""

    images = ProductImageSerializer(many=True, read_only=True)
    specifications = ProductSpecificationSerializer(many=True, read_only=True)

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + (
            'short_description',
            'description',
            'images',
            'specifications',
        )
