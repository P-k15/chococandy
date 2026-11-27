"""Django Admin configuration for shopping carts, cart items, coupons, and coupon usage."""
from django.contrib import admin

from .models import Cart, CartItem, Coupon, CouponUsage


class CartItemInline(admin.TabularInline):
    model = CartItem
    extra = 0
    fields = ('product', 'quantity', 'created_at', 'updated_at')
    readonly_fields = ('created_at', 'updated_at')


@admin.register(Cart)
class CartAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'store', 'coupon', 'created_at', 'updated_at')
    list_filter = ('store', 'coupon', 'created_at')
    search_fields = ('user__username', 'user__email', 'store__name', 'coupon__code')
    ordering = ('-updated_at',)
    readonly_fields = ('id', 'created_at', 'updated_at')
    inlines = (CartItemInline,)


@admin.register(CartItem)
class CartItemAdmin(admin.ModelAdmin):
    list_display = ('cart', 'product', 'quantity', 'created_at', 'updated_at')
    list_filter = ('created_at',)
    search_fields = ('cart__user__username', 'product__name', 'product__slug')
    ordering = ('-created_at',)
    readonly_fields = ('id', 'created_at', 'updated_at')


@admin.register(Coupon)
class CouponAdmin(admin.ModelAdmin):
    list_display = (
        'code',
        'discount_type',
        'discount_value',
        'minimum_cart_value',
        'maximum_discount_amount',
        'max_total_uses',
        'max_uses_per_user',
        'is_active',
        'starts_at',
        'expires_at',
    )
    list_filter = ('discount_type', 'is_active', 'starts_at', 'expires_at')
    search_fields = ('code', 'description')
    ordering = ('-created_at',)
    readonly_fields = ('id', 'created_at', 'updated_at')


@admin.register(CouponUsage)
class CouponUsageAdmin(admin.ModelAdmin):
    list_display = ('coupon', 'user', 'order', 'discount_amount', 'used_at')
    list_filter = ('coupon', 'used_at')
    search_fields = ('coupon__code', 'user__username', 'user__email', 'order__order_number')
    ordering = ('-used_at',)
    readonly_fields = ('id', 'used_at')
