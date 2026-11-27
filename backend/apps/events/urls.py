"""URL routing for event inquiry APIs."""
from django.urls import path

from .views import (
    AdminEventInquiryDetailView,
    AdminEventInquiryListView,
    EventInquiryListCreateView,
)

app_name = 'events'

urlpatterns = [
    path('inquiries/', EventInquiryListCreateView.as_view(), name='inquiry-list-create'),
    path('inquiries/admin/', AdminEventInquiryListView.as_view(), name='admin-inquiry-list'),
    path(
        'inquiries/admin/<uuid:inquiry_id>/',
        AdminEventInquiryDetailView.as_view(),
        name='admin-inquiry-detail',
    ),
]
