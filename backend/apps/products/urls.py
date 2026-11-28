"""URL routing for public read-only /api/products/ endpoints."""
from django.urls import path

from .views import ProductDetailView, ProductImageView, ProductListView, ProductSearchView

app_name = 'products'

urlpatterns = [
    path('', ProductListView.as_view(), name='product-list'),
    path('search/', ProductSearchView.as_view(), name='product-search'),
    path('images/<uuid:pk>/', ProductImageView.as_view(), name='product-image-serve'),
    path('images/<uuid:pk>/<str:filename>', ProductImageView.as_view(), name='product-image-serve-named'),
    path('images/<str:name>', ProductImageView.as_view(), name='product-image-serve-by-name'),
    path('<str:identifier>/', ProductDetailView.as_view(), name='product-detail'),
]
