"""Business logic for Wishlist management and atomic move-to-cart workflow."""
import uuid

from django.contrib.auth.base_user import AbstractBaseUser
from django.db import IntegrityError, transaction
from rest_framework.exceptions import NotFound, ValidationError

from apps.cart.models import Cart
from apps.cart.services import MAX_QUANTITY, add_product_to_cart
from apps.products.models import Product
from apps.stores.models import Store

from .models import Wishlist, WishlistItem


def get_hydrated_wishlist(wishlist_id: uuid.UUID) -> Wishlist:
    """Fetch a Wishlist with prefetched items, products, categories, and images."""
    return (
        Wishlist.objects.prefetch_related('items__product__category', 'items__product__images')
        .get(id=wishlist_id)
    )


def get_or_create_wishlist_for_user(user: AbstractBaseUser) -> Wishlist:
    """Return the user's primary Wishlist, creating one lazily if none exists."""
    wishlist = Wishlist.objects.filter(user=user).order_by('created_at').first()
    if wishlist is not None:
        return wishlist
    with transaction.atomic():
        wishlist = Wishlist.objects.filter(user=user).order_by('created_at').first()
        if wishlist is not None:
            return wishlist
        return Wishlist.objects.create(user=user)


def get_wishlist_item_count(user: AbstractBaseUser) -> int:
    """Return total saved wishlist items owned by the authenticated user."""
    return WishlistItem.objects.filter(wishlist__user=user).count()


def add_product_to_wishlist(user: AbstractBaseUser, product_id: uuid.UUID) -> tuple[Wishlist, WishlistItem]:
    """Save an active catalog product (including OOS) to the user's wishlist without duplicates."""
    product = Product.objects.select_related('category').filter(id=product_id).first()
    if product is None:
        raise NotFound('Product not found.')
    if not product.is_active or product.category_id is None or not product.category.is_active:
        raise ValidationError({'product_id': 'This product is currently unavailable.'})

    with transaction.atomic():
        wishlist = get_or_create_wishlist_for_user(user)
        if WishlistItem.objects.filter(wishlist=wishlist, product=product).exists():
            raise ValidationError({'product_id': 'This product is already in your wishlist.'})
        try:
            item = WishlistItem.objects.create(wishlist=wishlist, product=product)
        except IntegrityError as exc:
            raise ValidationError({'product_id': 'This product is already in your wishlist.'}) from exc

    hydrated_wishlist = get_hydrated_wishlist(wishlist.id)
    hydrated_item = next(entry for entry in hydrated_wishlist.items.all() if entry.id == item.id)
    return hydrated_wishlist, hydrated_item


def remove_wishlist_item(user: AbstractBaseUser, item_id: uuid.UUID) -> Wishlist:
    """Remove an owned WishlistItem, raising NotFound for missing or cross-user items."""
    with transaction.atomic():
        item = (
            WishlistItem.objects.select_for_update()
            .filter(id=item_id, wishlist__user=user)
            .first()
        )
        if item is None:
            raise NotFound('Wishlist item not found.')
        wishlist_id = item.wishlist_id
        item.delete()

    return get_hydrated_wishlist(wishlist_id)


def clear_wishlist(user: AbstractBaseUser) -> Wishlist:
    """Remove all saved wishlist items owned by the authenticated user."""
    with transaction.atomic():
        wishlist = get_or_create_wishlist_for_user(user)
        WishlistItem.objects.filter(wishlist__user=user).delete()
    return get_hydrated_wishlist(wishlist.id)


def move_wishlist_item_to_cart(
    user: AbstractBaseUser,
    item_id: uuid.UUID,
    *,
    quantity: int = 1,
    store: Store | None = None,
) -> tuple[Cart, int]:
    """Atomically add a wishlist item to cart and delete it from wishlist only on success."""
    if quantity <= 0 or quantity > MAX_QUANTITY:
        raise ValidationError({'quantity': f'Quantity must be between 1 and {MAX_QUANTITY}.'})

    with transaction.atomic():
        wishlist_item = (
            WishlistItem.objects.select_for_update()
            .filter(id=item_id, wishlist__user=user)
            .first()
        )
        if wishlist_item is None:
            raise NotFound('Wishlist item not found.')

        hydrated_cart, _, _ = add_product_to_cart(
            user,
            product_id=wishlist_item.product_id,
            quantity=quantity,
            store=store,
        )
        wishlist_item.delete()

    return hydrated_cart, get_wishlist_item_count(user)
