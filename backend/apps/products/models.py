"""Normalized catalog product, image gallery, and specification models."""
import uuid

from django.db import models
from django.db.models import Q

from config.models import UUIDTimeStampedModel


class Product(UUIDTimeStampedModel):
    """Storefront product preserving nullable fields and external catalog identifiers."""

    external_id = models.PositiveIntegerField(unique=True, null=True, blank=True)
    name = models.CharField(max_length=255)
    slug = models.SlugField(max_length=255, unique=True)
    sku = models.CharField(max_length=64, null=True, blank=True, unique=True)
    category = models.ForeignKey(
        'categories.Category',
        on_delete=models.PROTECT,
        related_name='products',
    )
    short_description = models.TextField(null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    original_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    stock_quantity = models.IntegerField(null=True, blank=True)
    rating_average = models.DecimalField(max_digits=3, decimal_places=2, null=True, blank=True)
    rating_count = models.PositiveIntegerField(default=0)
    delivery_estimate = models.CharField(max_length=150, null=True, blank=True)
    is_featured = models.BooleanField(default=False)
    is_available = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['name']
        verbose_name = 'Product'
        verbose_name_plural = 'Products'
        indexes = [
            models.Index(fields=['category', 'is_active'], name='prod_cat_active_idx'),
            models.Index(fields=['is_available', 'is_active'], name='prod_avail_active_idx'),
            models.Index(fields=['is_featured', 'is_active'], name='prod_feat_active_idx'),
            models.Index(fields=['name'], name='prod_name_idx'),
        ]
        constraints = [
            models.CheckConstraint(condition=Q(price__gte=0), name='product_price_non_negative'),
            models.CheckConstraint(
                condition=Q(original_price__isnull=True) | Q(original_price__gte=0),
                name='product_original_price_non_negative',
            ),
            models.CheckConstraint(
                condition=Q(stock_quantity__isnull=True) | Q(stock_quantity__gte=0),
                name='product_stock_non_negative',
            ),
            models.CheckConstraint(
                condition=Q(rating_average__isnull=True) | (Q(rating_average__gte=0) & Q(rating_average__lte=5)),
                name='product_rating_range',
            ),
        ]

    def save(self, *args, **kwargs) -> None:
        # Normalize empty-string SKUs cleanly to NULL so multiple products without SKU do not collide.
        if self.sku is not None and self.sku.strip() == '':
            self.sku = None
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.name


class StoredImage(models.Model):
    """PostgreSQL-backed binary image storage preserving binary content, MIME type, and metadata."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    filename = models.CharField(max_length=255, db_index=True)
    content_type = models.CharField(max_length=100, default='image/png')
    size_bytes = models.PositiveIntegerField(default=0)
    data = models.BinaryField(editable=False)
    sha256 = models.CharField(max_length=64, db_index=True, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Stored Image'
        verbose_name_plural = 'Stored Images'
        indexes = [
            models.Index(fields=['sha256'], name='stored_img_sha256_idx'),
            models.Index(fields=['filename'], name='stored_img_filename_idx'),
        ]

    def __str__(self) -> str:
        return f'{self.filename} ({self.size_bytes} bytes)'

    @property
    def url(self) -> str:
        return f'/api/products/images/{self.id}/{self.filename}'


class ProductImage(models.Model):
    """Gallery image associated with a product."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name='images',
    )
    image_url = models.CharField(max_length=500)
    stored_image = models.ForeignKey(
        StoredImage,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='product_images',
    )
    alt_text = models.CharField(max_length=255, null=True, blank=True)
    display_order = models.PositiveIntegerField(default=0)
    is_primary = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['display_order', 'created_at']
        verbose_name = 'Product Image'
        verbose_name_plural = 'Product Images'
        indexes = [
            models.Index(fields=['product', 'display_order'], name='prod_img_order_idx'),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=['product'],
                condition=Q(is_primary=True),
                name='unique_primary_image_per_product',
            ),
        ]

    def __str__(self) -> str:
        return f'{self.product.slug} [{self.display_order}]'


class ProductSpecification(models.Model):
    """Structured key-value attribute or description bullet for a product."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name='specifications',
    )
    name = models.CharField(max_length=120)
    value = models.TextField()
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['display_order', 'id']
        verbose_name = 'Product Specification'
        verbose_name_plural = 'Product Specifications'
        indexes = [
            models.Index(fields=['product', 'display_order'], name='prod_spec_order_idx'),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=['product', 'name'],
                name='unique_spec_name_per_product',
            ),
        ]

    def __str__(self) -> str:
        return f'{self.product.slug}: {self.name}'
