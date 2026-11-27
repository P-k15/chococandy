"""Django Admin configuration for products, gallery images, and specifications."""
from django.contrib import admin

from .models import Product, ProductImage, ProductSpecification


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1
    fields = ('image_url', 'alt_text', 'display_order', 'is_primary')


class ProductSpecificationInline(admin.TabularInline):
    model = ProductSpecification
    extra = 1
    fields = ('name', 'value', 'display_order')


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        'name',
        'external_id',
        'sku',
        'category',
        'price',
        'original_price',
        'stock_quantity',
        'is_featured',
        'is_available',
        'is_active',
    )
    list_filter = ('category', 'is_available', 'is_active', 'is_featured', 'created_at')
    search_fields = ('name', 'slug', 'sku', 'short_description')
    ordering = ('name',)
    readonly_fields = ('id', 'created_at', 'updated_at')
    prepopulated_fields = {'slug': ('name',)}
    inlines = (ProductImageInline, ProductSpecificationInline)


@admin.register(ProductImage)
class ProductImageAdmin(admin.ModelAdmin):
    list_display = ('product', 'image_url', 'display_order', 'is_primary', 'created_at')
    list_filter = ('is_primary', 'created_at')
    search_fields = ('product__name', 'product__slug', 'alt_text', 'image_url')
    ordering = ('product', 'display_order')
    readonly_fields = ('id', 'created_at')


@admin.register(ProductSpecification)
class ProductSpecificationAdmin(admin.ModelAdmin):
    list_display = ('product', 'name', 'value', 'display_order')
    list_filter = ('name',)
    search_fields = ('product__name', 'name', 'value')
    ordering = ('product', 'display_order')
    readonly_fields = ('id',)
