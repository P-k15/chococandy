"""Store and serviceable delivery pincode models."""
import uuid

from django.db import models

from config.models import TimeStampedModel


class Store(TimeStampedModel):
    """Physical storefront or fulfillment location preserving external store IDs (e.g. 3, 7)."""

    id = models.BigAutoField(primary_key=True)
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    address = models.TextField(blank=True, default='')
    city = models.CharField(max_length=100, blank=True, default='')
    state = models.CharField(max_length=100, blank=True, default='')
    pincode = models.CharField(max_length=10, null=True, blank=True)
    phone_number = models.CharField(max_length=20, null=True, blank=True)
    email = models.EmailField(null=True, blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['id']
        verbose_name = 'Store'
        verbose_name_plural = 'Stores'
        indexes = [
            models.Index(fields=['is_active'], name='store_active_idx'),
            models.Index(fields=['city', 'is_active'], name='store_city_active_idx'),
        ]

    def __str__(self) -> str:
        return f'{self.name} (#{self.id})'


class ServiceablePincode(models.Model):
    """Delivery pincode serviced by a specific store."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    store = models.ForeignKey(
        Store,
        on_delete=models.CASCADE,
        related_name='serviceable_pincodes',
    )
    pincode = models.CharField(max_length=10, db_index=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['store', 'pincode']
        verbose_name = 'Serviceable Pincode'
        verbose_name_plural = 'Serviceable Pincodes'
        indexes = [
            models.Index(fields=['pincode', 'is_active'], name='pincode_active_idx'),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=['store', 'pincode'],
                name='unique_store_pincode',
            ),
        ]

    def __str__(self) -> str:
        return f'{self.pincode} -> {self.store.name}'
