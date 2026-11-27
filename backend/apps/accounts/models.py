"""Customer profile model extending Django's built-in auth.User."""
from django.conf import settings
from django.db import models

from config.models import UUIDTimeStampedModel


class CustomerProfile(UUIDTimeStampedModel):
    """Extended customer profile attached one-to-one with Django's built-in User."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='profile',
    )
    phone_number = models.CharField(max_length=20, null=True, blank=True, db_index=True)
    date_of_birth = models.DateField(null=True, blank=True)
    profile_picture = models.CharField(max_length=500, null=True, blank=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Customer Profile'
        verbose_name_plural = 'Customer Profiles'

    def __str__(self) -> str:
        return f'Profile<{self.user.username}>'
