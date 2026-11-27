"""URL routing for customer delivery address APIs."""
from django.urls import path

from .views import AddressDetailView, AddressListCreateView, AddressSetDefaultView

urlpatterns = [
    path('', AddressListCreateView.as_view(), name='address-list-create'),
    path('<uuid:address_id>/', AddressDetailView.as_view(), name='address-detail'),
    path('<uuid:address_id>/set-default/', AddressSetDefaultView.as_view(), name='address-set-default'),
]
