"""Authenticated API views for persistent shopping cart and coupon operations."""
import uuid

from rest_framework import status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsActiveAuthenticated

from .serializers import (
    AddCartItemInputSerializer,
    CartCouponSerializer,
    CartItemSerializer,
    CartSerializer,
    CouponCodeInputSerializer,
    UpdateCartItemInputSerializer,
    format_cart_summary,
)
from .services import (
    add_product_to_cart,
    apply_coupon_to_cart,
    calculate_cart_summary,
    clear_cart,
    get_hydrated_cart,
    get_or_create_cart_for_user,
    remove_cart_item,
    remove_coupon_from_cart,
    resolve_store,
    update_cart_item_quantity,
    validate_coupon_code,
)


def _extract_store(request: Request, validated_data: dict | None = None):
    raw_store_id = None
    if validated_data is not None and 'store_id' in validated_data:
        raw_store_id = validated_data.get('store_id')
    if raw_store_id is None:
        raw_store_id = request.query_params.get('store_id')
    return resolve_store(raw_store_id)


class CartView(APIView):
    """GET /api/cart/ and DELETE /api/cart/ — retrieve or clear authenticated user's cart."""

    permission_classes = [IsActiveAuthenticated]

    def get(self, request: Request) -> Response:
        store = _extract_store(request)
        cart = get_or_create_cart_for_user(request.user, store=store)
        hydrated = get_hydrated_cart(cart.id)
        return Response(CartSerializer(hydrated, context={'request': request}).data)

    def delete(self, request: Request) -> Response:
        store = _extract_store(request)
        hydrated = clear_cart(request.user, store=store)
        return Response(
            {
                'message': 'Cart cleared.',
                'cart': CartSerializer(hydrated, context={'request': request}).data,
            },
            status=status.HTTP_200_OK,
        )


class CartSummaryView(APIView):
    """GET /api/cart/summary/ — lightweight server-computed cart pricing breakdown."""

    permission_classes = [IsActiveAuthenticated]

    def get(self, request: Request) -> Response:
        store = _extract_store(request)
        cart = get_or_create_cart_for_user(request.user, store=store)
        hydrated = get_hydrated_cart(cart.id)
        summary = format_cart_summary(calculate_cart_summary(hydrated, request.user))
        summary['coupon'] = (
            CartCouponSerializer(hydrated.coupon, context={'request': request}).data
            if hydrated.coupon_id
            else None
        )
        return Response(summary, status=status.HTTP_200_OK)


class CartItemsView(APIView):
    """POST /api/cart/items/ — add a product or increment its quantity in the user's cart."""

    permission_classes = [IsActiveAuthenticated]

    def post(self, request: Request) -> Response:
        serializer = AddCartItemInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        store = _extract_store(request, serializer.validated_data)

        hydrated_cart, item, created = add_product_to_cart(
            request.user,
            product_id=serializer.validated_data['product_id'],
            quantity=serializer.validated_data['quantity'],
            store=store,
        )
        http_status = status.HTTP_201_CREATED if created else status.HTTP_200_OK
        message = 'Added to cart.' if created else 'Updated cart item quantity.'
        return Response(
            {
                'message': message,
                'item': CartItemSerializer(item, context={'request': request}).data,
                'cart': CartSerializer(hydrated_cart, context={'request': request}).data,
            },
            status=http_status,
        )


class CartItemDetailView(APIView):
    """PATCH and DELETE /api/cart/items/<item_id>/ — update quantity or remove owned item."""

    permission_classes = [IsActiveAuthenticated]

    def patch(self, request: Request, item_id: uuid.UUID) -> Response:
        serializer = UpdateCartItemInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        hydrated_cart = update_cart_item_quantity(
            request.user,
            item_id=item_id,
            quantity=serializer.validated_data['quantity'],
        )
        return Response(
            {
                'message': 'Cart item updated.',
                'cart': CartSerializer(hydrated_cart, context={'request': request}).data,
            },
            status=status.HTTP_200_OK,
        )

    def delete(self, request: Request, item_id: uuid.UUID) -> Response:
        hydrated_cart = remove_cart_item(request.user, item_id=item_id)
        return Response(
            {
                'message': 'Removed from cart.',
                'cart': CartSerializer(hydrated_cart, context={'request': request}).data,
            },
            status=status.HTTP_200_OK,
        )


class CartCouponView(APIView):
    """POST and DELETE /api/cart/coupon/ — apply or remove a coupon on the user's cart."""

    permission_classes = [IsActiveAuthenticated]

    def post(self, request: Request) -> Response:
        serializer = CouponCodeInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        store = _extract_store(request, serializer.validated_data)

        hydrated_cart = apply_coupon_to_cart(
            request.user,
            raw_code=serializer.validated_data['code'],
            store=store,
        )
        return Response(
            {
                'message': f'Coupon {hydrated_cart.coupon.code} applied.',
                'cart': CartSerializer(hydrated_cart, context={'request': request}).data,
            },
            status=status.HTTP_200_OK,
        )

    def delete(self, request: Request) -> Response:
        store = _extract_store(request)
        hydrated_cart = remove_coupon_from_cart(request.user, store=store)
        return Response(
            {
                'message': 'Coupon removed from cart.',
                'cart': CartSerializer(hydrated_cart, context={'request': request}).data,
            },
            status=status.HTTP_200_OK,
        )


class CouponValidateView(APIView):
    """POST /api/coupons/validate/ — read-only eligibility and discount check against DB cart."""

    permission_classes = [IsActiveAuthenticated]

    def post(self, request: Request) -> Response:
        serializer = CouponCodeInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        store = _extract_store(request, serializer.validated_data)

        evaluation, summary = validate_coupon_code(
            request.user,
            raw_code=serializer.validated_data['code'],
            store=store,
        )
        coupon = evaluation.coupon
        return Response(
            {
                'valid': True,
                'code': coupon.code,
                'discount_type': coupon.discount_type,
                'discount_value': f'{coupon.discount_value:.2f}',
                'discount_amount': f'{evaluation.discount_amount:.2f}',
                'subtotal': f'{summary.subtotal:.2f}',
                'shipping': f'{summary.shipping:.2f}',
                'grand_total': f'{summary.grand_total:.2f}',
                'currency': summary.currency,
                'coupon': CartCouponSerializer(coupon, context={'request': request}).data,
                'message': f'Coupon {coupon.code} is valid and saves ₹{evaluation.discount_amount:.2f}.',
            },
            status=status.HTTP_200_OK,
        )
