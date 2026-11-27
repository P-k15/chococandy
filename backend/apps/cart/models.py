"""Shopping cart, line-item, coupon, and coupon-usage models."""
from decimal import Decimal
import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q
from django.db.models.functions import Upper

from config.models import UUIDTimeStampedModel


class DiscountType(models.TextChoices):
    PERCENTAGE = 'percentage', 'Percentage'
    FIXED = 'fixed', 'Fixed Amount'


class Coupon(UUIDTimeStampedModel):
    """Storefront discount coupon validated strictly on the server."""

    code = models.CharField(max_length=50, unique=True)
    description = models.TextField(blank=True, default='')
    discount_type = models.CharField(
        max_length=20,
        choices=DiscountType.choices,
        default=DiscountType.PERCENTAGE,
    )
    discount_value = models.DecimalField(max_digits=10, decimal_places=2)
    minimum_cart_value = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    maximum_discount_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
    )
    starts_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    max_total_uses = models.PositiveIntegerField(null=True, blank=True)
    max_uses_per_user = models.PositiveIntegerField(null=True, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Coupon'
        verbose_name_plural = 'Coupons'
        indexes = [
            models.Index(fields=['is_active', 'expires_at'], name='coupon_active_exp_idx'),
        ]
        constraints = [
            models.UniqueConstraint(Upper('code'), name='unique_coupon_code_ci'),
            models.CheckConstraint(condition=Q(discount_value__gt=0), name='coupon_discount_gt_zero'),
            models.CheckConstraint(
                condition=~Q(discount_type=DiscountType.PERCENTAGE) | Q(discount_value__lte=100),
                name='coupon_percentage_lte_100',
            ),
            models.CheckConstraint(condition=Q(minimum_cart_value__gte=0), name='coupon_min_cart_non_negative'),
            models.CheckConstraint(
                condition=Q(maximum_discount_amount__isnull=True) | Q(maximum_discount_amount__gt=0),
                name='coupon_max_discount_gt_zero',
            ),
            models.CheckConstraint(
                condition=Q(max_total_uses__isnull=True) | Q(max_total_uses__gt=0),
                name='coupon_max_total_uses_gt_zero',
            ),
            models.CheckConstraint(
                condition=Q(max_uses_per_user__isnull=True) | Q(max_uses_per_user__gt=0),
                name='coupon_max_user_uses_gt_zero',
            ),
            models.CheckConstraint(
                condition=Q(starts_at__isnull=True) | Q(expires_at__isnull=True) | Q(expires_at__gt=models.F('starts_at')),
                name='coupon_expires_after_starts',
            ),
        ]

    def clean(self) -> None:
        super().clean()
        if self.code:
            self.code = self.code.strip().upper()
        if not self.code:
            raise ValidationError({'code': 'Coupon code cannot be empty.'})
        if self.discount_value is not None and self.discount_value <= 0:
            raise ValidationError({'discount_value': 'Discount value must be greater than zero.'})
        if self.discount_type == DiscountType.PERCENTAGE and self.discount_value is not None and self.discount_value > 100:
            raise ValidationError({'discount_value': 'Percentage discount cannot exceed 100%.'})
        if self.starts_at and self.expires_at and self.expires_at <= self.starts_at:
            raise ValidationError({'expires_at': 'Expiry date/time must be after start date/time.'})

    def save(self, *args, **kwargs) -> None:
        if self.code:
            self.code = self.code.strip().upper()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f'{self.code} ({self.discount_type}: {self.discount_value})'


class Cart(UUIDTimeStampedModel):
    """Active shopping cart belonging to a user within an optional store context."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='carts',
    )
    store = models.ForeignKey(
        'stores.Store',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='carts',
    )
    coupon = models.ForeignKey(
        Coupon,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='carts',
    )

    class Meta:
        ordering = ['-updated_at']
        verbose_name = 'Cart'
        verbose_name_plural = 'Carts'
        indexes = [
            models.Index(fields=['user', 'store'], name='cart_user_store_idx'),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'store'],
                condition=Q(store__isnull=False),
                name='unique_user_cart_per_store',
            ),
            models.UniqueConstraint(
                fields=['user'],
                condition=Q(store__isnull=True),
                name='unique_user_storeless_cart',
            ),
        ]

    def __str__(self) -> str:
        store_label = self.store.name if self.store else 'No Store'
        return f'Cart<{self.user.username} @ {store_label}>'


class CartItem(UUIDTimeStampedModel):
    """Individual product quantity entry within a user's Cart."""

    cart = models.ForeignKey(
        Cart,
        on_delete=models.CASCADE,
        related_name='items',
    )
    product = models.ForeignKey(
        'products.Product',
        on_delete=models.CASCADE,
        related_name='cart_items',
    )
    quantity = models.PositiveIntegerField()

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Cart Item'
        verbose_name_plural = 'Cart Items'
        constraints = [
            models.CheckConstraint(condition=Q(quantity__gt=0), name='cart_item_quantity_gt_zero'),
            models.UniqueConstraint(fields=['cart', 'product'], name='unique_product_per_cart'),
        ]

    def __str__(self) -> str:
        return f'{self.product.name} x {self.quantity}'


class CouponUsage(models.Model):
    """Confirmed coupon consumption tied to completed customer orders (finalized in checkout)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    coupon = models.ForeignKey(
        Coupon,
        on_delete=models.CASCADE,
        related_name='usages',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='coupon_usages',
    )
    order = models.ForeignKey(
        'orders.Order',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='coupon_usages',
    )
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    used_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-used_at']
        verbose_name = 'Coupon Usage'
        verbose_name_plural = 'Coupon Usages'
        indexes = [
            models.Index(fields=['coupon', 'user'], name='coupon_usage_c_u_idx'),
            models.Index(fields=['coupon', '-used_at'], name='coupon_usage_c_time_idx'),
        ]
        constraints = [
            models.CheckConstraint(condition=Q(discount_amount__gte=0), name='coupon_usage_discount_non_neg'),
            models.UniqueConstraint(
                fields=['coupon', 'order'],
                condition=Q(order__isnull=False),
                name='unique_coupon_usage_per_order',
            ),
        ]

    def __str__(self) -> str:
        return f'{self.coupon.code} used by {self.user.username}'
