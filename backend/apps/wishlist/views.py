"""Authenticated API views for persistent wishlist management and move-to-cart."""
import uuid

from rest_framework import status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsActiveAuthenticated
from apps.cart.serializers import CartSerializer
from apps.cart.services import resolve_store

from .serializers import (
    AddWishlistItemInputSerializer,
    MoveToCartInputSerializer,
    WishlistItemSerializer,
    WishlistSerializer,
)
from .services import (
    add_product_to_wishlist,
    clear_wishlist,
    get_hydrated_wishlist,
    get_or_create_wishlist_for_user,
    get_wishlist_item_count,
    move_wishlist_item_to_cart,
    remove_wishlist_item,
)


class WishlistView(APIView):
    """GET and DELETE /api/wishlist/ — retrieve or clear authenticated user's wishlist."""

    permission_classes = [IsActiveAuthenticated]

    def get(self, request: Request) -> Response:
        wishlist = get_or_create_wishlist_for_user(request.user)
        hydrated = get_hydrated_wishlist(wishlist.id)
        return Response(WishlistSerializer(hydrated, context={'request': request}).data)

    def delete(self, request: Request) -> Response:
        hydrated = clear_wishlist(request.user)
        return Response(
            {
                'message': 'Wishlist cleared.',
                'wishlist': WishlistSerializer(hydrated, context={'request': request}).data,
                'count': 0,
            },
            status=status.HTTP_200_OK,
        )


class WishlistCountView(APIView):
    """GET /api/wishlist/count/ — lightweight count of items in user's wishlist."""

    permission_classes = [IsActiveAuthenticated]

    def get(self, request: Request) -> Response:
        return Response({'count': get_wishlist_item_count(request.user)}, status=status.HTTP_200_OK)


class WishlistItemsView(APIView):
    """POST /api/wishlist/items/ — save an active catalog product without duplicates."""

    permission_classes = [IsActiveAuthenticated]

    def post(self, request: Request) -> Response:
        serializer = AddWishlistItemInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        hydrated_wishlist, item = add_product_to_wishlist(
            request.user,
            product_id=serializer.validated_data['product_id'],
        )
        return Response(
            {
                'message': 'Added to wishlist.',
                'item': WishlistItemSerializer(item, context={'request': request}).data,
                'wishlist': WishlistSerializer(hydrated_wishlist, context={'request': request}).data,
                'count': get_wishlist_item_count(request.user),
            },
            status=status.HTTP_201_CREATED,
        )


class WishlistItemDetailView(APIView):
    """DELETE /api/wishlist/items/<item_id>/ — remove a specific owned wishlist item."""

    permission_classes = [IsActiveAuthenticated]

    def delete(self, request: Request, item_id: uuid.UUID) -> Response:
        hydrated_wishlist = remove_wishlist_item(request.user, item_id=item_id)
        return Response(
            {
                'message': 'Removed from wishlist.',
                'wishlist': WishlistSerializer(hydrated_wishlist, context={'request': request}).data,
                'count': get_wishlist_item_count(request.user),
            },
            status=status.HTTP_200_OK,
        )


class WishlistMoveToCartView(APIView):
    """POST /api/wishlist/items/<item_id>/move-to-cart/ — atomic transfer into shopping cart."""

    permission_classes = [IsActiveAuthenticated]

    def post(self, request: Request, item_id: uuid.UUID) -> Response:
        serializer = MoveToCartInputSerializer(data=request.data or {})
        serializer.is_valid(raise_exception=True)

        raw_store_id = serializer.validated_data.get('store_id')
        if raw_store_id is None:
            raw_store_id = request.query_params.get('store_id')
        store = resolve_store(raw_store_id)

        hydrated_cart, remaining_count = move_wishlist_item_to_cart(
            request.user,
            item_id=item_id,
            quantity=serializer.validated_data['quantity'],
            store=store,
        )
        return Response(
            {
                'message': 'Moved item to cart.',
                'cart': CartSerializer(hydrated_cart, context={'request': request}).data,
                'wishlist_count': remaining_count,
            },
            status=status.HTTP_200_OK,
        )
