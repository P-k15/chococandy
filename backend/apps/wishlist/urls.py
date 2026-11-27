"""URL routing for Wishlist APIs."""
from django.urls import path

from .views import (
    WishlistCountView,
    WishlistItemDetailView,
    WishlistItemsView,
    WishlistMoveToCartView,
    WishlistView,
)

urlpatterns = [
    path('', WishlistView.as_view(), name='wishlist-detail'),
    path('count/', WishlistCountView.as_view(), name='wishlist-count'),
    path('items/', WishlistItemsView.as_view(), name='wishlist-item-add'),
    path('items/<uuid:item_id>/', WishlistItemDetailView.as_view(), name='wishlist-item-detail'),
    path(
        'items/<uuid:item_id>/move-to-cart/',
        WishlistMoveToCartView.as_view(),
        name='wishlist-item-move-to-cart',
    ),
]
