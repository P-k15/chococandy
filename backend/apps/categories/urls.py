"""URL routing for public read-only /api/categories/ endpoints."""
from django.urls import path

from .views import CategoryDetailView, CategoryListView, CategoryProductsView

app_name = 'categories'

urlpatterns = [
    path('', CategoryListView.as_view(), name='category-list'),
    path('<slug:slug>/products/', CategoryProductsView.as_view(), name='category-products'),
    path('<slug:slug>/', CategoryDetailView.as_view(), name='category-detail'),
]
