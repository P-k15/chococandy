"""URL routing for Cart and Cart Coupon APIs."""
from django.urls import path

from .views import CartCouponView, CartItemDetailView, CartItemsView, CartSummaryView, CartView

urlpatterns = [
    path('', CartView.as_view(), name='cart-detail'),
    path('summary/', CartSummaryView.as_view(), name='cart-summary'),
    path('items/', CartItemsView.as_view(), name='cart-item-add'),
    path('items/<uuid:item_id>/', CartItemDetailView.as_view(), name='cart-item-detail'),
    path('coupon/', CartCouponView.as_view(), name='cart-coupon'),
]
