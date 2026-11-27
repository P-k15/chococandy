"""API views for Address management, checkout validation, Orders, Payments, Webhooks, and Admin supervision."""
import uuid

from django.db.models import Q
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsActiveAuthenticated, IsStaffOrAdmin
from apps.accounts.views import DynamicScopedRateThrottle
from config.pagination import CatalogPagination

from .gateways import PaymentGatewayError
from .models import Order, OrderStatus, PaymentStatus
from .serializers import (
    AddressSerializer,
    AdminOrderDetailSerializer,
    AdminOrderStatusUpdateSerializer,
    CheckoutValidateInputSerializer,
    CreateOrderInputSerializer,
    OrderCancelInputSerializer,
    OrderDetailSerializer,
    OrderStatusSerializer,
    OrderSummarySerializer,
    PaymentSummarySerializer,
    PaymentFailInputSerializer,
    PaymentVerifyInputSerializer,
)
from .services import (
    cancel_user_order,
    create_gateway_payment_order,
    create_order_from_cart,
    create_user_address,
    delete_user_address,
    get_hydrated_order,
    get_owned_address,
    list_user_addresses,
    process_razorpay_webhook,
    record_gateway_payment_failure,
    set_default_address,
    update_admin_order_status,
    update_user_address,
    validate_checkout,
    verify_gateway_payment,
)


def _gateway_error_response(exc: PaymentGatewayError) -> Response:
    return Response(
        {
            'success': False,
            'error': {
                'code': exc.code.lower(),
                'status_code': exc.http_status,
                'message': exc.message,
                'details': {'detail': exc.message},
            },
        },
        status=exc.http_status,
    )


def _parse_order_uuid(raw_id: str | uuid.UUID) -> uuid.UUID:
    """Validate and parse order identifier, returning HTTP 400 ValidationError if invalid."""
    if isinstance(raw_id, uuid.UUID):
        return raw_id
    try:
        return uuid.UUID(str(raw_id).strip())
    except (ValueError, TypeError, AttributeError):
        raise ValidationError({'order_id': f'Invalid order identifier "{raw_id}". Must be a valid UUID.'})


class AddressListCreateView(APIView):
    """GET and POST /api/addresses/ — list or create authenticated customer addresses."""

    permission_classes = [IsActiveAuthenticated]

    def get(self, request: Request) -> Response:
        addresses = list_user_addresses(request.user)
        serializer = AddressSerializer(addresses, many=True, context={'request': request})
        return Response({'count': len(serializer.data), 'results': serializer.data}, status=status.HTTP_200_OK)

    def post(self, request: Request) -> Response:
        serializer = AddressSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        address = create_user_address(request.user, serializer.validated_data)
        return Response(
            AddressSerializer(address, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )


class AddressDetailView(APIView):
    """GET, PATCH, DELETE /api/addresses/<address_id>/ — retrieve, update, or remove owned address."""

    permission_classes = [IsActiveAuthenticated]

    def get(self, request: Request, address_id: uuid.UUID) -> Response:
        address = get_owned_address(request.user, address_id)
        return Response(AddressSerializer(address, context={'request': request}).data, status=status.HTTP_200_OK)

    def patch(self, request: Request, address_id: uuid.UUID) -> Response:
        address = get_owned_address(request.user, address_id)
        serializer = AddressSerializer(address, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = update_user_address(request.user, address_id, serializer.validated_data)
        return Response(AddressSerializer(updated, context={'request': request}).data, status=status.HTTP_200_OK)

    def delete(self, request: Request, address_id: uuid.UUID) -> Response:
        delete_user_address(request.user, address_id)
        return Response({'message': 'Address deleted.'}, status=status.HTTP_200_OK)


class AddressSetDefaultView(APIView):
    """POST /api/addresses/<address_id>/set-default/ — mark an owned address as default atomically."""

    permission_classes = [IsActiveAuthenticated]

    def post(self, request: Request, address_id: uuid.UUID) -> Response:
        address = set_default_address(request.user, address_id)
        return Response(AddressSerializer(address, context={'request': request}).data, status=status.HTTP_200_OK)


class CheckoutValidateView(APIView):
    """POST /api/checkout/validate/ — read-only pre-order validation and server totals calculation."""

    permission_classes = [IsActiveAuthenticated]
    throttle_classes = [DynamicScopedRateThrottle]
    throttle_scope = 'checkout_actions'

    def post(self, request: Request) -> Response:
        serializer = CheckoutValidateInputSerializer(data=request.data or {})
        serializer.is_valid(raise_exception=True)
        payload = validate_checkout(
            request.user,
            address_id=serializer.validated_data.get('address_id'),
            billing_address_id=serializer.validated_data.get('billing_address_id'),
            store_id=serializer.validated_data.get('store_id'),
        )
        return Response(payload, status=status.HTTP_200_OK)


class OrderListCreateView(ListAPIView):
    """GET and POST /api/orders/ — paginated customer order history or idempotent order creation."""

    permission_classes = [IsActiveAuthenticated]
    serializer_class = OrderSummarySerializer
    pagination_class = CatalogPagination
    throttle_classes = [DynamicScopedRateThrottle]
    throttle_scope = 'checkout_actions'

    def get_queryset(self):
        qs = (
            Order.objects.filter(user=self.request.user)
            .select_related('store')
            .prefetch_related('items')
            .order_by('-created_at')
        )
        raw_status = (self.request.query_params.get('status') or '').strip().lower()
        if raw_status:
            if raw_status not in OrderStatus.values:
                raise ValidationError({'status': f'Invalid order status "{raw_status}".'})
            qs = qs.filter(order_status=raw_status)
        return qs

    def post(self, request: Request, *args, **kwargs) -> Response:
        serializer = CreateOrderInputSerializer(data=request.data or {})
        serializer.is_valid(raise_exception=True)
        order, is_replay = create_order_from_cart(
            request.user,
            address_id=serializer.validated_data.get('address_id'),
            billing_address_id=serializer.validated_data.get('billing_address_id'),
            store_id=serializer.validated_data.get('store_id'),
            payment_method=serializer.validated_data.get('payment_method', 'razorpay'),
            idempotency_key=serializer.validated_data.get('idempotency_key'),
            notes=serializer.validated_data.get('notes'),
        )
        data = OrderDetailSerializer(order, context={'request': request}).data
        data['idempotent_replay'] = is_replay
        return Response(
            data,
            status=status.HTTP_200_OK if is_replay else status.HTTP_201_CREATED,
        )


class OrderDetailView(APIView):
    """GET /api/orders/<order_id>/ — retrieve full owned order with item & address snapshots."""

    permission_classes = [IsActiveAuthenticated]

    def get(self, request: Request, order_id: str | uuid.UUID) -> Response:
        parsed_uuid = _parse_order_uuid(order_id)
        order = (
            Order.objects.filter(id=parsed_uuid, user=request.user)
            .select_related('user', 'store', 'shipping_address', 'billing_address', 'coupon')
            .prefetch_related('items', 'payments', 'refunds')
            .first()
        )
        if order is None:
            raise NotFound('Order not found.')
        return Response(OrderDetailSerializer(order, context={'request': request}).data, status=status.HTTP_200_OK)


class OrderStatusView(APIView):
    """GET and PATCH /api/orders/<order_id>/status/ — live customer status retrieval & staff operational update."""

    permission_classes = [IsActiveAuthenticated]

    def get(self, request: Request, order_id: str | uuid.UUID) -> Response:
        parsed_uuid = _parse_order_uuid(order_id)
        if request.user.is_staff:
            order = (
                Order.objects.filter(id=parsed_uuid)
                .select_related('store')
                .first()
            )
        else:
            order = (
                Order.objects.filter(id=parsed_uuid, user=request.user)
                .select_related('store')
                .first()
            )
        if order is None:
            raise NotFound('Order not found.')

        return Response(OrderStatusSerializer(order, context={'request': request}).data, status=status.HTTP_200_OK)

    def patch(self, request: Request, order_id: str | uuid.UUID) -> Response:
        if not request.user.is_staff:
            return Response(
                {
                    'success': False,
                    'error': {
                        'code': 'permission_denied',
                        'status_code': status.HTTP_403_FORBIDDEN,
                        'message': 'Only staff members may update order status directly.',
                    },
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        parsed_uuid = _parse_order_uuid(order_id)
        serializer = AdminOrderStatusUpdateSerializer(data=request.data or {})
        serializer.is_valid(raise_exception=True)
        updated = update_admin_order_status(
            parsed_uuid,
            serializer.validated_data['order_status'],
            note=serializer.validated_data.get('note', ''),
        )
        return Response(OrderStatusSerializer(updated, context={'request': request}).data, status=status.HTTP_200_OK)


class OrderCancelView(APIView):
    """POST /api/orders/<order_id>/cancel/ — customer order cancellation with refund & coupon policy."""

    permission_classes = [IsActiveAuthenticated]

    def post(self, request: Request, order_id: str | uuid.UUID) -> Response:
        parsed_uuid = _parse_order_uuid(order_id)
        serializer = OrderCancelInputSerializer(data=request.data or {})
        serializer.is_valid(raise_exception=True)
        order, refund_status = cancel_user_order(
            request.user,
            parsed_uuid,
            reason=serializer.validated_data.get('reason', ''),
        )
        payload = OrderDetailSerializer(order, context={'request': request}).data
        payload['refund_status'] = refund_status
        return Response(payload, status=status.HTTP_200_OK)


class PaymentCreateView(APIView):
    """POST /api/orders/<order_id>/payment/create/ — initialize Razorpay payment order safely."""

    permission_classes = [IsActiveAuthenticated]
    throttle_classes = [DynamicScopedRateThrottle]
    throttle_scope = 'payment_actions'

    def post(self, request: Request, order_id: str | uuid.UUID) -> Response:
        parsed_uuid = _parse_order_uuid(order_id)
        try:
            payload = create_gateway_payment_order(request.user, parsed_uuid)
        except PaymentGatewayError as exc:
            return _gateway_error_response(exc)
        return Response(payload, status=status.HTTP_200_OK)


class PaymentVerifyView(APIView):
    """POST /api/orders/<order_id>/payment/verify/ — verify Razorpay signature & confirm order."""

    permission_classes = [IsActiveAuthenticated]
    throttle_classes = [DynamicScopedRateThrottle]
    throttle_scope = 'payment_actions'

    def post(self, request: Request, order_id: str | uuid.UUID) -> Response:
        parsed_uuid = _parse_order_uuid(order_id)
        serializer = PaymentVerifyInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            order, payment, already_verified = verify_gateway_payment(
                request.user,
                parsed_uuid,
                razorpay_order_id=serializer.validated_data['razorpay_order_id'],
                razorpay_payment_id=serializer.validated_data['razorpay_payment_id'],
                razorpay_signature=serializer.validated_data['razorpay_signature'],
            )
        except PaymentGatewayError as exc:
            return _gateway_error_response(exc)

        return Response(
            {
                'verified': True,
                'idempotent_replay': already_verified,
                'payment': PaymentSummarySerializer(payment, context={'request': request}).data,
                'order': OrderDetailSerializer(order, context={'request': request}).data,
            },
            status=status.HTTP_200_OK,
        )


class PaymentFailView(APIView):
    """POST /api/orders/<order_id>/payment/fail/ — record client-reported Razorpay payment failure safely."""

    permission_classes = [IsActiveAuthenticated]
    throttle_classes = [DynamicScopedRateThrottle]
    throttle_scope = 'payment_actions'

    def post(self, request: Request, order_id: str | uuid.UUID) -> Response:
        parsed_uuid = _parse_order_uuid(order_id)
        serializer = PaymentFailInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            order, payment = record_gateway_payment_failure(
                request.user,
                parsed_uuid,
                razorpay_order_id=serializer.validated_data['razorpay_order_id'],
                razorpay_payment_id=serializer.validated_data.get('razorpay_payment_id', ''),
                error_code=serializer.validated_data.get('error_code', ''),
                error_description=serializer.validated_data.get('error_description', ''),
                reason=serializer.validated_data.get('reason', ''),
            )
        except PaymentGatewayError as exc:
            return _gateway_error_response(exc)

        return Response(
            {
                'recorded': True,
                'payment': PaymentSummarySerializer(payment, context={'request': request}).data,
                'order': OrderDetailSerializer(order, context={'request': request}).data,
            },
            status=status.HTTP_200_OK,
        )


class PaymentWebhookView(APIView):
    """POST /api/payments/webhook/ — HMAC-verified, deduplicated payment gateway webhook handler."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [DynamicScopedRateThrottle]
    throttle_scope = 'payment_webhook'

    def post(self, request: Request) -> Response:
        signature = request.headers.get('X-Razorpay-Signature')
        event_id = request.headers.get('X-Razorpay-Event-Id')
        try:
            result = process_razorpay_webhook(
                raw_body=request.body,
                signature=signature,
                event_id_header=event_id,
            )
        except PaymentGatewayError as exc:
            return _gateway_error_response(exc)
        return Response(result, status=status.HTTP_200_OK)


class AdminOrderListView(ListAPIView):
    """GET /api/orders/admin/ — staff/admin supervision listing all customer orders."""

    permission_classes = [IsStaffOrAdmin]
    serializer_class = AdminOrderDetailSerializer
    pagination_class = CatalogPagination

    def get_queryset(self):
        qs = (
            Order.objects.all()
            .select_related('user', 'store', 'shipping_address', 'billing_address', 'coupon')
            .prefetch_related('items', 'payments', 'refunds')
            .order_by('-created_at')
        )
        raw_status = (self.request.query_params.get('status') or '').strip().lower()
        if raw_status:
            if raw_status not in OrderStatus.values:
                raise ValidationError({'status': f'Invalid order status "{raw_status}".'})
            qs = qs.filter(order_status=raw_status)

        raw_pay_status = (self.request.query_params.get('payment_status') or '').strip().lower()
        if raw_pay_status:
            if raw_pay_status not in PaymentStatus.values:
                raise ValidationError({'payment_status': f'Invalid payment status "{raw_pay_status}".'})
            qs = qs.filter(payment_status=raw_pay_status)

        raw_store = (self.request.query_params.get('store_id') or '').strip()
        if raw_store:
            if not raw_store.isdigit():
                raise ValidationError({'store_id': 'store_id must be an integer.'})
            qs = qs.filter(store_id=int(raw_store))

        query = (self.request.query_params.get('q') or '').strip()
        if query:
            qs = qs.filter(
                Q(order_number__icontains=query)
                | Q(user__email__icontains=query)
                | Q(user__username__icontains=query)
            )
        return qs


class AdminOrderDetailView(APIView):
    """GET /api/orders/admin/<order_id>/ — staff/admin inspection of any order & payments."""

    permission_classes = [IsStaffOrAdmin]

    def get(self, request: Request, order_id: str | uuid.UUID) -> Response:
        parsed_uuid = _parse_order_uuid(order_id)
        order = (
            Order.objects.filter(id=parsed_uuid)
            .select_related('user', 'store', 'shipping_address', 'billing_address', 'coupon')
            .prefetch_related('items', 'payments', 'refunds')
            .first()
        )
        if order is None:
            raise NotFound('Order not found.')
        return Response(AdminOrderDetailSerializer(order, context={'request': request}).data, status=status.HTTP_200_OK)


class AdminOrderStatusUpdateView(APIView):
    """PATCH /api/orders/admin/<order_id>/status/ — staff/admin operational status update."""

    permission_classes = [IsStaffOrAdmin]

    def patch(self, request: Request, order_id: str | uuid.UUID) -> Response:
        parsed_uuid = _parse_order_uuid(order_id)
        serializer = AdminOrderStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_admin_order_status(
            parsed_uuid,
            serializer.validated_data['order_status'],
            note=serializer.validated_data.get('note', ''),
        )
        return Response(AdminOrderDetailSerializer(updated, context={'request': request}).data, status=status.HTTP_200_OK)
