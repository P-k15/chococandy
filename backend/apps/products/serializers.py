"""Serializers for public read-only Product catalog, gallery, and specification APIs."""
import re
from typing import Any

from django.core.files.storage import default_storage
from rest_framework import serializers

from apps.categories.serializers import CategorySummarySerializer
from config.media import resolve_media_url

from .models import Product, ProductImage, ProductSpecification


def is_valid_web_image_url(url: str | None) -> bool:
    """Return True if url is a valid web asset URL/path, rejecting local filesystem paths."""
    if not url or not str(url).strip():
        return False
    clean = str(url).strip()
    # Reject Windows drive letters (e.g. C:\, D:\) or backslashes
    if '\\' in clean or re.match(r'^[a-zA-Z]:', clean):
        return False
    # Reject file://, /users/, or /desktop/
    lower = clean.lower()
    if lower.startswith('file:') or '/users/' in lower or '/desktop/' in lower:
        return False
    # Must start with http://, https://, /media/, /assets/, assets/, media/, or products/
    return bool(
        clean.startswith('http://')
        or clean.startswith('https://')
        or clean.startswith('/media/')
        or clean.startswith('/assets/')
        or clean.startswith('assets/')
        or clean.startswith('media/')
        or clean.startswith('products/')
    )


def extract_base_image_stem(url: str) -> str:
    """Extract base product stem to detect repeated uploads with generated random hex hashes."""
    clean = url.strip().split('?')[0].split('#')[0]
    filename = clean.rsplit('/', 1)[-1]
    # Match {stem}_{8hex}.ext (e.g. number-candle-wax-8_ef67a16d.png)
    match = re.match(r'^(.+)_[0-9a-f]{8}\.[a-zA-Z0-9]+$', filename, re.IGNORECASE)
    if match:
        return match.group(1).lower()
    return filename.lower()


def storage_file_exists(url: str) -> bool:
    """Verify local media file actually exists on storage disk to prune orphaned 404 records."""
    if not url:
        return False
    clean = url.strip()
    storage_path = None
    if clean.startswith('/media/'):
        storage_path = clean[len('/media/'):]
    elif clean.startswith('media/'):
        storage_path = clean[len('media/'):]
    elif clean.startswith('products/'):
        storage_path = clean

    if storage_path:
        try:
            return default_storage.exists(storage_path)
        except Exception:
            return True
    return True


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
        valid_images = [
            img for img in obj.images.all()
            if is_valid_web_image_url(img.image_url) and storage_file_exists(img.image_url)
        ]
        if not valid_images:
            return None
        chosen = next((img for img in valid_images if img.is_primary), valid_images[0])
        return ProductImageSerializer(chosen, context=self.context).data


class ProductDetailSerializer(ProductListSerializer):
    """Complete product detail payload including descriptions, full gallery, and specs."""

    images = serializers.SerializerMethodField()
    specifications = ProductSpecificationSerializer(many=True, read_only=True)

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + (
            'short_description',
            'description',
            'images',
            'specifications',
        )

    def get_images(self, obj: Product) -> list[dict[str, Any]]:
        raw_images = list(obj.images.all())
        if not raw_images:
            return []

        # Exclude null, empty, invalid local paths, or missing storage files
        valid_images = [
            img for img in raw_images
            if is_valid_web_image_url(img.image_url) and storage_file_exists(img.image_url)
        ]
        if not valid_images:
            return []

        # Identify primary image if one exists among valid images
        primary_img = next((img for img in valid_images if img.is_primary), None)

        ordered_images: list[ProductImage] = []
        seen_urls: set[str] = set()
        seen_stems: set[str] = set()

        def normalize_url(url: str | None) -> str:
            if not url:
                return ''
            return url.strip().rstrip('/').lower()

        # Place primary image first if present
        if primary_img:
            norm = normalize_url(primary_img.image_url)
            stem = extract_base_image_stem(primary_img.image_url)
            if norm:
                seen_urls.add(norm)
                seen_stems.add(stem)
                ordered_images.append(primary_img)

        # Append remaining valid images preserving ordering and deduplicating by URL and stem
        for img in valid_images:
            norm = normalize_url(img.image_url)
            stem = extract_base_image_stem(img.image_url)
            if norm and norm not in seen_urls and stem not in seen_stems:
                seen_urls.add(norm)
                seen_stems.add(stem)
                ordered_images.append(img)

        serializer = ProductImageSerializer(ordered_images, many=True, context=self.context)
        return serializer.data
