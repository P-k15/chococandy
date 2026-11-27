"""URL routing for public read-only /api/stores/ endpoints."""
from django.urls import path

from .views import StoreDetailView, StoreListView, StoreServiceabilityView

app_name = 'stores'

urlpatterns = [
    path('', StoreListView.as_view(), name='store-list'),
    path('serviceability/', StoreServiceabilityView.as_view(), name='store-serviceability'),
    path('<int:store_id>/', StoreDetailView.as_view(), name='store-detail'),
]
