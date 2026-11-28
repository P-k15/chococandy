"""Staff-only operational summary API view across CHOCOCANDY catalog, orders, and inquiries."""
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import Sum
from rest_framework import status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsStaffOrAdmin
from apps.cart.models import Cart, Coupon
from apps.categories.models import Category
from apps.events.models import EventInquiry, InquiryStatus
from apps.orders.models import Order
from apps.products.models import Product
from apps.stores.models import Store
from apps.wishlist.models import Wishlist

User = get_user_model()


def _format_decimal(value: Decimal | None) -> str:
    return f'{(value if value is not None else Decimal("0.00")):.2f}'


class AdminOverviewView(APIView):
    """Operational metrics endpoint restricted strictly to active staff and admin users."""

    permission_classes = [IsStaffOrAdmin]

    def get(self, request: Request) -> Response:
        paid_revenue = (
            Order.objects.filter(payment_status='paid').aggregate(total=Sum('total_amount'))['total']
        )
        cod_committed_total = (
            Order.objects.filter(payment_method='cod')
            .exclude(order_status='cancelled')
            .aggregate(total=Sum('total_amount'))['total']
        )

        recent_orders = [
            {
                'id': str(order.id),
                'order_number': order.order_number,
                'customer_email': order.user.email,
                'order_status': order.order_status,
                'payment_status': order.payment_status,
                'payment_method': order.payment_method,
                'total_amount': _format_decimal(order.total_amount),
                'created_at': order.created_at.isoformat(),
            }
            for order in Order.objects.select_related('user').order_by('-created_at')[:5]
        ]

        recent_inquiries = [
            {
                'id': str(inquiry.id),
                'customer_name': inquiry.customer_name,
                'email': inquiry.email,
                'event_type': inquiry.event_type,
                'inquiry_status': inquiry.inquiry_status,
                'event_date': inquiry.event_date.isoformat() if inquiry.event_date else None,
                'created_at': inquiry.created_at.isoformat(),
            }
            for inquiry in EventInquiry.objects.order_by('-created_at')[:5]
        ]

        return Response(
            {
                'catalog': {
                    'total_categories': Category.objects.count(),
                    'active_categories': Category.objects.filter(is_active=True).count(),
                    'total_products': Product.objects.filter(is_active=True).count(),
                    'active_products': Product.objects.filter(is_active=True).count(),
                    'available_products': Product.objects.filter(
                        is_active=True,
                        is_available=True,
                    ).count(),
                    'out_of_stock_products': Product.objects.filter(
                        is_active=True,
                        is_available=False,
                    ).count(),
                    'low_stock_products': Product.objects.filter(
                        is_active=True,
                        stock_quantity__isnull=False,
                        stock_quantity__lte=5,
                    ).count(),
                    'total_stores': Store.objects.count(),
                    'active_stores': Store.objects.filter(is_active=True).count(),
                },
                'customers': {
                    'total_customers': User.objects.filter(is_staff=False, is_superuser=False).count(),
                    'active_customers': User.objects.filter(
                        is_staff=False,
                        is_superuser=False,
                        is_active=True,
                    ).count(),
                },
                'orders': {
                    'total_orders': Order.objects.count(),
                    'paid_orders': Order.objects.filter(payment_status='paid').count(),
                    'cod_orders': Order.objects.filter(payment_method='cod').count(),
                    'razorpay_orders': Order.objects.filter(payment_method='razorpay').count(),
                    'pending_orders': Order.objects.filter(order_status='pending').count(),
                    'confirmed_orders': Order.objects.filter(order_status='confirmed').count(),
                    'delivered_orders': Order.objects.filter(order_status='delivered').count(),
                    'cancelled_orders': Order.objects.filter(order_status='cancelled').count(),
                    'paid_revenue': _format_decimal(paid_revenue),
                    'cod_committed_total': _format_decimal(cod_committed_total),
                },
                'engagement': {
                    'active_coupons': Coupon.objects.filter(is_active=True).count(),
                    'total_event_inquiries': EventInquiry.objects.count(),
                    'new_event_inquiries': EventInquiry.objects.filter(
                        inquiry_status=InquiryStatus.NEW,
                    ).count(),
                    'total_wishlists': Wishlist.objects.count(),
                    'active_carts': Cart.objects.count(),
                },
                'recent_orders': recent_orders,
                'recent_inquiries': recent_inquiries,
            },
            status=status.HTTP_200_OK,
        )
