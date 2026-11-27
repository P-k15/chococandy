"""Phase 6–9 foundational health and API root endpoints for CHOCOCANDY."""
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView


class HealthCheckView(APIView):
    """Lightweight liveness check reporting service availability without DB coupling."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request: Request) -> Response:
        return Response(
            {
                'status': 'ok',
                'application': 'CHOCOCANDY API',
            },
            status=status.HTTP_200_OK,
        )


class ApiRootView(APIView):
    """Top-level API metadata and discoverable endpoints."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request: Request) -> Response:
        return Response(
            {
                'application': 'CHOCOCANDY API',
                'status': 'ok',
                'version': '0.1.0',
                'phase': 'Phase 11 - Checkout, Orders & Payment Integration',
                'endpoints': {
                    'root': '/api/',
                    'health': '/api/health/',
                    'auth': {
                        'register': '/api/auth/register/',
                        'login': '/api/auth/login/',
                        'token_refresh': '/api/auth/token/refresh/',
                        'logout': '/api/auth/logout/',
                        'me': '/api/auth/me/',
                        'password_forgot': '/api/auth/password/forgot/',
                        'password_reset': '/api/auth/password/reset/',
                    },
                    'categories': {
                        'list': '/api/categories/',
                        'detail': '/api/categories/<slug>/',
                        'products': '/api/categories/<slug>/products/',
                    },
                    'products': {
                        'list': '/api/products/',
                        'search': '/api/products/search/?q=<query>',
                        'detail': '/api/products/<identifier>/',
                    },
                    'stores': {
                        'list': '/api/stores/',
                        'detail': '/api/stores/<id>/',
                        'serviceability': '/api/stores/serviceability/?pincode=<pincode>',
                    },
                    'cart': {
                        'detail': '/api/cart/',
                        'summary': '/api/cart/summary/',
                        'items': '/api/cart/items/',
                        'coupon': '/api/cart/coupon/',
                    },
                    'wishlist': {
                        'detail': '/api/wishlist/',
                        'items': '/api/wishlist/items/',
                        'count': '/api/wishlist/count/',
                    },
                    'coupons': {
                        'validate': '/api/coupons/validate/',
                    },
                    'addresses': {
                        'list_create': '/api/addresses/',
                        'detail': '/api/addresses/<id>/',
                        'set_default': '/api/addresses/<id>/set-default/',
                    },
                    'checkout': {
                        'validate': '/api/checkout/validate/',
                    },
                    'orders': {
                        'list_create': '/api/orders/',
                        'detail': '/api/orders/<id>/',
                        'cancel': '/api/orders/<id>/cancel/',
                        'payment_create': '/api/orders/<id>/payment/create/',
                        'payment_verify': '/api/orders/<id>/payment/verify/',
                        'payment_fail': '/api/orders/<id>/payment/fail/',
                        'admin_list': '/api/orders/admin/',
                    },
                    'payments': {
                        'webhook': '/api/payments/webhook/',
                    },
                    'events': {
                        'inquiries': '/api/events/inquiries/',
                        'admin_inquiries': '/api/events/inquiries/admin/',
                    },
                    'admin': {
                        'overview': '/api/admin/overview/',
                    },
                },
            },
            status=status.HTTP_200_OK,
        )


class ApiNotFoundView(APIView):
    """Consistent JSON 404 for unmatched /api/* routes across DEBUG=True and DEBUG=False."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def _raise_not_found(self, request: Request, *args: object, **kwargs: object) -> Response:
        raise NotFound(f'Endpoint "{request.path}" was not found.')

    get = post = put = patch = delete = _raise_not_found
