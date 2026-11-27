"""URL routing for public read-only /api/products/ endpoints."""
from django.urls import path

from .views import ProductDetailView, ProductListView, ProductSearchView

app_name = 'products'

urlpatterns = [
    path('', ProductListView.as_view(), name='product-list'),
    path('search/', ProductSearchView.as_view(), name='product-search'),
    path('<str:identifier>/', ProductDetailView.as_view(), name='product-detail'),
]
