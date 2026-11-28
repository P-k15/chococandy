"""Business logic, concurrency-safe mutations, pricing, and coupon validation for Cart."""
from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP
from typing import Any
import uuid

from django.conf import settings
from django.contrib.auth.base_user import AbstractBaseUser
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from apps.products.models import Product
from apps.stores.models import Store

from .models import Cart, CartItem, Coupon, CouponUsage, DiscountType

DEFAULT_SHIPPING_FEE = Decimal('50.00')
FREE_DELIVERY_THRESHOLD = Decimal('399.00')
ZERO = Decimal('0.00')
CENT = Decimal('0.01')
MAX_QUANTITY = 2147483647
DEFAULT_CURRENCY = 'INR'


@dataclass(frozen=True)
class CouponEvaluation:
    """Result of validating a coupon against a user and cart subtotal."""

    valid: bool
    coupon: Coupon | None
    discount_amount: Decimal
    error: str | None = None


@dataclass(frozen=True)
class CartSummary:
    """Authoritative server-computed pricing breakdown for a shopping cart."""

    item_count: int
    total_quantity: int
    subtotal: Decimal
    shipping: Decimal
    discount: Decimal
    grand_total: Decimal
    currency: str
    coupon_valid: bool
    coupon_notice: str | None = None


def quantize_money(amount: Decimal) -> Decimal:
    """Round monetary decimals to 2 places using commercial half-up rounding."""
    return Decimal(amount).quantize(CENT, rounding=ROUND_HALF_UP)


def calculate_shipping_fee(subtotal: Decimal | None, line_count: int) -> Decimal:
    """Calculate shipping charge enforcing Free Delivery on Orders Above ₹399.

    Exact Business Rule:
    - Order subtotal <= ₹399: Apply standard shipping fee (₹50.00).
    - Order subtotal > ₹399: Shipping charge = ₹0.00.
    - An order of exactly ₹399 does NOT qualify.
    - An order of ₹400 or more qualifies.
    - Empty cart (0 items): ₹0.00.
    """
    if line_count <= 0 or subtotal is None:
        return ZERO
    clean_subtotal = quantize_money(Decimal(str(subtotal)))
    if clean_subtotal > FREE_DELIVERY_THRESHOLD:
        return ZERO
    return DEFAULT_SHIPPING_FEE


def resolve_store(raw_store_id: Any) -> Store | None:
    """Resolve an optional active Store from request query/body data."""
    if raw_store_id is None or raw_store_id == '':
        return None
    if isinstance(raw_store_id, bool):
        raise ValidationError({'store_id': 'Invalid store identifier.'})
    try:
        store_id = int(raw_store_id)
    except (TypeError, ValueError) as exc:
        raise ValidationError({'store_id': 'Invalid store identifier.'}) from exc

    store = Store.objects.filter(id=store_id, is_active=True).first()
    if store is None:
        raise ValidationError({'store_id': 'Selected store was not found or is inactive.'})
    return store


def get_hydrated_cart(cart_id: uuid.UUID) -> Cart:
    """Fetch a Cart with related store, coupon, items, products, categories, and images."""
    return (
        Cart.objects.select_related('store', 'coupon')
        .prefetch_related('items__product__category', 'items__product__images')
        .get(id=cart_id)
    )


def get_or_create_cart_for_user(
    user: AbstractBaseUser,
    store: Store | None = None,
    *,
    for_update: bool = False,
) -> Cart:
    """Retrieve or lazily create the user's cart for the given store scope cleanly."""
    qs = Cart.objects.select_for_update() if for_update else Cart.objects
    cart = qs.filter(user=user, store=store).first()
    if cart is not None:
        return cart

    try:
        with transaction.atomic():
            created = Cart.objects.create(user=user, store=store)
            if for_update:
                return Cart.objects.select_for_update().get(id=created.id)
            return created
    except IntegrityError:
        return qs.get(user=user, store=store)


def validate_product_for_cart(product: Product | None, target_quantity: int) -> None:
    """Verify product catalog state, availability, and known stock before cart mutation."""
    if product is None:
        raise NotFound('Product not found.')
    if not product.is_active or product.category_id is None or not product.category.is_active:
        raise ValidationError({'product_id': 'This product is currently unavailable.'})
    if not product.is_available:
        raise ValidationError({'product_id': f'"{product.name}" is currently out of stock.'})
    if target_quantity <= 0 or target_quantity > MAX_QUANTITY:
        raise ValidationError({'quantity': f'Quantity must be between 1 and {MAX_QUANTITY}.'})

    # Catalog items without explicit stock counts rely on is_available; known counts are enforced strictly.
    if product.stock_quantity is not None:
        if product.stock_quantity <= 0:
            raise ValidationError({'product_id': f'"{product.name}" is currently out of stock.'})
        if target_quantity > product.stock_quantity:
            raise ValidationError(
                {
                    'quantity': (
                        f'Only {product.stock_quantity} unit(s) available in stock for "{product.name}".'
                    )
                }
            )
    else:
        max_untracked = max(1, int(getattr(settings, 'MAX_UNTRACKED_STOCK_ORDER_QTY', 50)))
        if target_quantity > max_untracked:
            raise ValidationError(
                {
                    'quantity': (
                        f'Maximum {max_untracked} unit(s) per order allowed for "{product.name}".'
                    )
                }
            )


def _compute_subtotal_from_items(items: list[CartItem]) -> tuple[Decimal, int, int]:
    """Compute subtotal, line count, and total quantity from persisted CartItem rows."""
    line_count = len(items)
    total_qty = sum(item.quantity for item in items)
    subtotal = quantize_money(sum((item.product.price * item.quantity for item in items), ZERO))
    return subtotal, line_count, total_qty


def evaluate_coupon_for_subtotal(
    coupon: Coupon | None,
    user: AbstractBaseUser,
    subtotal: Decimal,
    *,
    now=None,
) -> CouponEvaluation:
    """Validate coupon rules against a user and server-computed subtotal without consuming usage."""
    if coupon is None:
        return CouponEvaluation(valid=False, coupon=None, discount_amount=ZERO, error='Invalid coupon code.')

    if not coupon.is_active:
        return CouponEvaluation(valid=False, coupon=coupon, discount_amount=ZERO, error='This coupon is inactive.')

    current_time = now or timezone.now()
    if coupon.starts_at and current_time < coupon.starts_at:
        return CouponEvaluation(
            valid=False,
            coupon=coupon,
            discount_amount=ZERO,
            error='This coupon is not active yet.',
        )
    if coupon.expires_at and current_time >= coupon.expires_at:
        return CouponEvaluation(
            valid=False,
            coupon=coupon,
            discount_amount=ZERO,
            error='This coupon has expired.',
        )

    clean_subtotal = quantize_money(subtotal)
    if clean_subtotal <= ZERO:
        return CouponEvaluation(
            valid=False,
            coupon=coupon,
            discount_amount=ZERO,
            error='Cannot apply a coupon to an empty cart.',
        )

    if coupon.minimum_cart_value and clean_subtotal < coupon.minimum_cart_value:
        return CouponEvaluation(
            valid=False,
            coupon=coupon,
            discount_amount=ZERO,
            error=(
                f'Minimum cart value of ₹{quantize_money(coupon.minimum_cart_value)} '
                f'is required for coupon {coupon.code}.'
            ),
        )

    if coupon.max_total_uses is not None:
        total_uses = CouponUsage.objects.filter(coupon=coupon).count()
        if total_uses >= coupon.max_total_uses:
            return CouponEvaluation(
                valid=False,
                coupon=coupon,
                discount_amount=ZERO,
                error='This coupon has reached its maximum usage limit.',
            )

    if coupon.max_uses_per_user is not None:
        user_uses = CouponUsage.objects.filter(coupon=coupon, user=user).count()
        if user_uses >= coupon.max_uses_per_user:
            return CouponEvaluation(
                valid=False,
                coupon=coupon,
                discount_amount=ZERO,
                error='You have already reached the usage limit for this coupon.',
            )

    if coupon.discount_type == DiscountType.PERCENTAGE:
        raw_discount = quantize_money((clean_subtotal * coupon.discount_value) / Decimal('100'))
        if coupon.maximum_discount_amount is not None:
            raw_discount = min(raw_discount, quantize_money(coupon.maximum_discount_amount))
    else:
        raw_discount = quantize_money(coupon.discount_value)

    discount_amount = max(ZERO, min(clean_subtotal, raw_discount))
    return CouponEvaluation(valid=True, coupon=coupon, discount_amount=discount_amount, error=None)


def _sync_cart_coupon_locked(cart: Cart, user: AbstractBaseUser) -> str | None:
    """Clear attached coupon during mutations if cart became empty or coupon no longer qualifies."""
    if cart.coupon_id is None:
        return None

    items = list(cart.items.select_related('product'))
    if not items:
        cart.coupon = None
        cart.save(update_fields=['coupon', 'updated_at'])
        return None

    subtotal, _, _ = _compute_subtotal_from_items(items)
    coupon = Coupon.objects.filter(id=cart.coupon_id).first()
    evaluation = evaluate_coupon_for_subtotal(coupon, user, subtotal)
    if not evaluation.valid:
        cart.coupon = None
        cart.save(update_fields=['coupon', 'updated_at'])
        return evaluation.error
    return None


def calculate_cart_summary(cart: Cart | None, user: AbstractBaseUser) -> CartSummary:
    """Calculate authoritative cart summary solely from persisted items and product prices."""
    if cart is None:
        return CartSummary(
            item_count=0,
            total_quantity=0,
            subtotal=ZERO,
            shipping=ZERO,
            discount=ZERO,
            grand_total=ZERO,
            currency=DEFAULT_CURRENCY,
            coupon_valid=True,
            coupon_notice=None,
        )

    items = list(cart.items.all())
    subtotal, line_count, total_qty = _compute_subtotal_from_items(items)
    shipping = calculate_shipping_fee(subtotal, line_count)

    discount = ZERO
    coupon_valid = True
    coupon_notice = None

    if line_count > 0 and cart.coupon_id is not None:
        evaluation = evaluate_coupon_for_subtotal(cart.coupon, user, subtotal)
        if evaluation.valid:
            discount = evaluation.discount_amount
        else:
            coupon_valid = False
            coupon_notice = evaluation.error

    grand_total = max(ZERO, quantize_money(subtotal + shipping - discount))
    return CartSummary(
        item_count=line_count,
        total_quantity=total_qty,
        subtotal=subtotal,
        shipping=shipping,
        discount=discount,
        grand_total=grand_total,
        currency=DEFAULT_CURRENCY,
        coupon_valid=coupon_valid,
        coupon_notice=coupon_notice,
    )


def add_product_to_cart(
    user: AbstractBaseUser,
    product_id: uuid.UUID,
    quantity: int = 1,
    store: Store | None = None,
) -> tuple[Cart, CartItem, bool]:
    """Add product to cart using an additive duplicate-item policy with row-level locking."""
    if quantity <= 0 or quantity > MAX_QUANTITY:
        raise ValidationError({'quantity': f'Quantity must be between 1 and {MAX_QUANTITY}.'})

    with transaction.atomic():
        product = Product.objects.select_related('category').filter(id=product_id).first()
        validate_product_for_cart(product, quantity)

        cart = get_or_create_cart_for_user(user, store=store, for_update=True)
        existing = CartItem.objects.select_for_update().filter(cart=cart, product=product).first()
        target_quantity = (existing.quantity if existing else 0) + quantity
        validate_product_for_cart(product, target_quantity)

        if existing is not None:
            existing.quantity = target_quantity
            existing.save(update_fields=['quantity', 'updated_at'])
            item_id = existing.id
            created = False
        else:
            created_item = CartItem.objects.create(cart=cart, product=product, quantity=target_quantity)
            item_id = created_item.id
            created = True

        hydrated_cart = get_hydrated_cart(cart.id)
        hydrated_item = next(item for item in hydrated_cart.items.all() if item.id == item_id)
        return hydrated_cart, hydrated_item, created


def update_cart_item_quantity(user: AbstractBaseUser, item_id: uuid.UUID, quantity: int) -> Cart:
    """Set positive quantity on an owned CartItem, enforcing availability and stock limits."""
    if quantity <= 0 or quantity > MAX_QUANTITY:
        raise ValidationError({'quantity': f'Quantity must be between 1 and {MAX_QUANTITY}.'})

    with transaction.atomic():
        item = CartItem.objects.select_for_update().filter(id=item_id, cart__user=user).first()
        if item is None:
            raise NotFound('Cart item not found.')

        cart = Cart.objects.select_for_update().get(id=item.cart_id)
        product = Product.objects.select_related('category').get(id=item.product_id)
        validate_product_for_cart(product, quantity)

        item.quantity = quantity
        item.save(update_fields=['quantity', 'updated_at'])
        _sync_cart_coupon_locked(cart, user)
        return get_hydrated_cart(cart.id)


def remove_cart_item(user: AbstractBaseUser, item_id: uuid.UUID) -> Cart:
    """Remove an owned CartItem and auto-clear any coupon if cart empties or falls below min."""
    with transaction.atomic():
        item = CartItem.objects.select_for_update().filter(id=item_id, cart__user=user).first()
        if item is None:
            raise NotFound('Cart item not found.')

        cart = Cart.objects.select_for_update().get(id=item.cart_id)
        item.delete()
        _sync_cart_coupon_locked(cart, user)
        return get_hydrated_cart(cart.id)


def clear_cart(user: AbstractBaseUser, store: Store | None = None) -> Cart:
    """Delete all items and clear any applied coupon on the user's cart."""
    with transaction.atomic():
        cart = get_or_create_cart_for_user(user, store=store, for_update=True)
        cart.items.all().delete()
        if cart.coupon_id is not None:
            cart.coupon = None
            cart.save(update_fields=['coupon', 'updated_at'])
        return get_hydrated_cart(cart.id)


def validate_coupon_code(
    user: AbstractBaseUser,
    raw_code: str,
    store: Store | None = None,
) -> tuple[CouponEvaluation, CartSummary]:
    """Read-only coupon eligibility check computed strictly against the user's persisted cart."""
    normalized_code = (raw_code or '').strip().upper()
    if not normalized_code:
        raise ValidationError({'code': 'Coupon code is required.'})

    cart = Cart.objects.filter(user=user, store=store).first()
    if cart is not None:
        hydrated_cart = get_hydrated_cart(cart.id)
        base_items = list(hydrated_cart.items.all())
        subtotal, line_count, total_qty = _compute_subtotal_from_items(base_items)
        shipping = calculate_shipping_fee(subtotal, line_count)
    else:
        subtotal = ZERO
        line_count = 0
        total_qty = 0
        shipping = ZERO

    coupon = Coupon.objects.filter(code__iexact=normalized_code).first()
    evaluation = evaluate_coupon_for_subtotal(coupon, user, subtotal)
    if not evaluation.valid:
        raise ValidationError({'code': evaluation.error})

    grand_total = max(ZERO, quantize_money(subtotal + shipping - evaluation.discount_amount))
    summary = CartSummary(
        item_count=line_count,
        total_quantity=total_qty,
        subtotal=subtotal,
        shipping=shipping,
        discount=evaluation.discount_amount,
        grand_total=grand_total,
        currency=DEFAULT_CURRENCY,
        coupon_valid=True,
        coupon_notice=None,
    )
    return evaluation, summary


def apply_coupon_to_cart(user: AbstractBaseUser, raw_code: str, store: Store | None = None) -> Cart:
    """Validate and attach a coupon to the user's cart without creating a CouponUsage row."""
    normalized_code = (raw_code or '').strip().upper()
    if not normalized_code:
        raise ValidationError({'code': 'Coupon code is required.'})

    with transaction.atomic():
        cart = get_or_create_cart_for_user(user, store=store, for_update=True)
        items = list(cart.items.select_related('product'))
        subtotal, _, _ = _compute_subtotal_from_items(items)

        coupon = Coupon.objects.select_for_update().filter(code__iexact=normalized_code).first()
        evaluation = evaluate_coupon_for_subtotal(coupon, user, subtotal)
        if not evaluation.valid:
            raise ValidationError({'code': evaluation.error})

        cart.coupon = coupon
        cart.save(update_fields=['coupon', 'updated_at'])
        return get_hydrated_cart(cart.id)


def remove_coupon_from_cart(user: AbstractBaseUser, store: Store | None = None) -> Cart:
    """Detach any active coupon from the user's cart while leaving items intact."""
    with transaction.atomic():
        cart = get_or_create_cart_for_user(user, store=store, for_update=True)
        if cart.coupon_id is not None:
            cart.coupon = None
            cart.save(update_fields=['coupon', 'updated_at'])
        return get_hydrated_cart(cart.id)
