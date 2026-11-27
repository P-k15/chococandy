"""Customer wishlist and saved-product item models."""
import uuid

from django.conf import settings
from django.db import models

from config.models import UUIDTimeStampedModel


class Wishlist(UUIDTimeStampedModel):
    """Saved-products wishlist owned by a User."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='wishlists',
    )

    class Meta:
        ordering = ['-updated_at']
        verbose_name = 'Wishlist'
        verbose_name_plural = 'Wishlists'

    def __str__(self) -> str:
        return f'Wishlist<{self.user.username}>'


class WishlistItem(models.Model):
    """Single product saved in a Wishlist."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    wishlist = models.ForeignKey(
        Wishlist,
        on_delete=models.CASCADE,
        related_name='items',
    )
    product = models.ForeignKey(
        'products.Product',
        on_delete=models.CASCADE,
        related_name='wishlist_items',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Wishlist Item'
        verbose_name_plural = 'Wishlist Items'
        constraints = [
            models.UniqueConstraint(
                fields=['wishlist', 'product'],
                name='unique_product_per_wishlist',
            ),
        ]

    def __str__(self) -> str:
        return f'{self.wishlist.user.username}: {self.product.name}'
