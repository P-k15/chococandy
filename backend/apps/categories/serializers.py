"""Serializers for public read-only Category APIs."""
from typing import Any

from rest_framework import serializers

from config.media import resolve_media_url

from .models import Category


class CategorySummarySerializer(serializers.ModelSerializer):
    """Compact category representation embedded in parent/child/product payloads."""

    resolved_image_url = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ('id', 'name', 'slug', 'image_url', 'resolved_image_url', 'display_order')

    def get_resolved_image_url(self, obj: Category) -> str | None:
        return resolve_media_url(self.context.get('request'), obj.image_url)


class CategorySerializer(CategorySummarySerializer):
    """Public category list representation including parent and annotated product count."""

    parent = CategorySummarySerializer(read_only=True)
    product_count = serializers.IntegerField(read_only=True, default=0)

    class Meta(CategorySummarySerializer.Meta):
        fields = (
            'id',
            'name',
            'slug',
            'description',
            'image_url',
            'resolved_image_url',
            'parent',
            'display_order',
            'is_active',
            'product_count',
            'created_at',
            'updated_at',
        )


class CategoryDetailSerializer(CategorySerializer):
    """Category detail representation including active child categories."""

    children = serializers.SerializerMethodField()

    class Meta(CategorySerializer.Meta):
        fields = CategorySerializer.Meta.fields + ('children',)

    def get_children(self, obj: Category) -> list[dict[str, Any]]:
        prefetched = getattr(obj, 'active_children', None)
        if prefetched is not None:
            children_qs = prefetched
        else:
            children_qs = obj.children.filter(is_active=True).order_by('display_order', 'id')
        return CategorySummarySerializer(children_qs, many=True, context=self.context).data
