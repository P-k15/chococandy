"""URL routing for standalone Coupon APIs."""
from django.urls import path

from .views import CouponValidateView

urlpatterns = [
    path('validate/', CouponValidateView.as_view(), name='coupon-validate'),
]
