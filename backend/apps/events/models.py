"""Event decoration inquiry model supporting Birthday, Anniversary, Baby Shower, and future types."""
from django.conf import settings
from django.db import models
from django.db.models import Q

from config.models import UUIDTimeStampedModel


class EventType(models.TextChoices):
    BIRTHDAY = 'birthday', 'Birthday'
    ANNIVERSARY = 'anniversary', 'Anniversary'
    BABY_SHOWER = 'baby_shower', 'Baby Shower'
    OTHER = 'other', 'Other'


class InquiryStatus(models.TextChoices):
    NEW = 'new', 'New'
    CONTACTED = 'contacted', 'Contacted'
    QUOTED = 'quoted', 'Quoted'
    CLOSED = 'closed', 'Closed'


class EventInquiry(UUIDTimeStampedModel):
    """Customer event decoration inquiry without invented booking prices or schedules."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='event_inquiries',
    )
    event_type = models.CharField(
        max_length=60,
        choices=EventType.choices,
        default=EventType.BIRTHDAY,
        db_index=True,
    )
    customer_name = models.CharField(max_length=150)
    email = models.EmailField()
    phone_number = models.CharField(max_length=20)
    store = models.ForeignKey(
        'stores.Store',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='event_inquiries',
    )
    event_date = models.DateField(null=True, blank=True)
    guest_count = models.PositiveIntegerField(null=True, blank=True)
    message = models.TextField(null=True, blank=True)
    inquiry_status = models.CharField(
        max_length=20,
        choices=InquiryStatus.choices,
        default=InquiryStatus.NEW,
        db_index=True,
    )

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Event Inquiry'
        verbose_name_plural = 'Event Inquiries'
        indexes = [
            models.Index(fields=['inquiry_status', '-created_at'], name='event_inq_status_idx'),
            models.Index(fields=['event_type', 'event_date'], name='event_inq_type_date_idx'),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(guest_count__isnull=True) | Q(guest_count__gt=0),
                name='event_inquiry_guest_count_positive',
            ),
        ]

    def __str__(self) -> str:
        return f'{self.customer_name} — {self.event_type} ({self.inquiry_status})'
