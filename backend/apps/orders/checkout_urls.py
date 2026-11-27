"""URL routing for checkout validation APIs."""
from django.urls import path

from .views import CheckoutValidateView

urlpatterns = [
    path('validate/', CheckoutValidateView.as_view(), name='checkout-validate'),
]
