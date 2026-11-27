"""URL routing for Order, Payment initialization/verification, and Admin order supervision APIs."""
from django.urls import path

from .views import (
    AdminOrderDetailView,
    AdminOrderListView,
    AdminOrderStatusUpdateView,
    OrderCancelView,
    OrderDetailView,
    OrderListCreateView,
    OrderStatusView,
    PaymentCreateView,
    PaymentFailView,
    PaymentVerifyView,
)

urlpatterns = [
    path('', OrderListCreateView.as_view(), name='order-list-create'),
    path('admin/', AdminOrderListView.as_view(), name='admin-order-list'),
    path('admin/<str:order_id>/status/', AdminOrderStatusUpdateView.as_view(), name='admin-order-status'),
    path('admin/<str:order_id>/', AdminOrderDetailView.as_view(), name='admin-order-detail'),
    path('<str:order_id>/status/', OrderStatusView.as_view(), name='order-status'),
    path('<str:order_id>/cancel/', OrderCancelView.as_view(), name='order-cancel'),
    path('<str:order_id>/payment/create/', PaymentCreateView.as_view(), name='order-payment-create'),
    path('<str:order_id>/payment/verify/', PaymentVerifyView.as_view(), name='order-payment-verify'),
    path('<str:order_id>/payment/fail/', PaymentFailView.as_view(), name='order-payment-fail'),
    path('<str:order_id>/', OrderDetailView.as_view(), name='order-detail'),
]
