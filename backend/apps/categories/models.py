"""Hierarchical category models preserving external category IDs."""
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import F, Q

from config.models import TimeStampedModel


class Category(TimeStampedModel):
    """Product category supporting parent/child hierarchy and catalog ordering."""

    id = models.BigAutoField(primary_key=True)
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    description = models.TextField(null=True, blank=True)
    image_url = models.CharField(max_length=500, null=True, blank=True)
    stored_image = models.ForeignKey(
        'products.StoredImage',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='categories',
    )
    parent = models.ForeignKey(
        'self',
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='children',
    )
    is_active = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['display_order', 'id']
        verbose_name = 'Category'
        verbose_name_plural = 'Categories'
        indexes = [
            models.Index(fields=['slug'], name='cat_slug_idx'),
            models.Index(fields=['is_active'], name='cat_active_idx'),
            models.Index(fields=['is_active', 'display_order'], name='cat_active_order_idx'),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(parent__isnull=True) | ~Q(parent=F('id')),
                name='category_not_self_parent',
            ),
        ]

    def clean(self) -> None:
        super().clean()
        if self.pk is not None and self.parent_id == self.pk:
            raise ValidationError({'parent': 'A category cannot be its own parent.'})

    def __str__(self) -> str:
        return self.name
