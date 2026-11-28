import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AssetImage,
  ConfettiOverlay,
  ToastNotice,
  type ToastNoticeData,
} from '@/components';
import { ROUTES } from '@/config/routes';
import { useAuth, useCart, useWishlist } from '@/context';
import { CURRENCY_SYMBOL } from '@/data';

/**
 * Shopping cart page backed by PostgreSQL cart/coupon APIs when signed in
 * and local guest preview (synced automatically upon login).
 */
export function CartPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { wishlistCount } = useWishlist();
  const {
    items,
    appliedCoupon,
    summary,
    couponValid,
    couponNotice,
    isLoading,
    isUpdating,
    isGuestMode,
    updateQuantity,
    removeFromCart,
    clearCart,
    applyCoupon,
    removeCoupon,
  } = useCart();

  const [couponInput, setCouponInput] = useState('');
  const [toast, setToast] = useState<ToastNoticeData | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    document.title = 'Cart - CHOCOCANDY';
  }, []);

  const handleCouponSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = await applyCoupon(couponInput);
    if (result.success) {
      setCouponInput('');
      setShowConfetti(true);
      setToast({
        kind: 'success',
        message: result.message ?? 'Coupon applied!',
      });
    } else {
      setToast({
        kind: 'danger',
        message: result.message ?? 'Unable to validate coupon.',
      });
    }
  };

  const handleRemoveItem = async (cartId: number, itemName: string) => {
    const result = await removeFromCart(cartId);
    setToast({
      kind: result.success ? 'info' : 'danger',
      message: result.success
        ? `Removed "${itemName}" from your cart.`
        : (result.message ?? 'Unable to remove item.'),
    });
  };

  const handleQuantityChange = async (cartId: number, nextQty: number, maxStock: number | null) => {
    if (nextQty < 1) {
      const target = items.find((item) => item.cartId === cartId);
      await handleRemoveItem(cartId, target?.name ?? 'Item');
      return;
    }
    if (maxStock !== null && nextQty > maxStock) {
      setToast({
        kind: 'warning',
        message: `Maximum available stock is ${maxStock}.`,
      });
      return;
    }
    const result = await updateQuantity(cartId, nextQty);
    if (!result.success && result.message) {
      setToast({ kind: 'danger', message: result.message });
    }
  };

  const handleClearCart = async () => {
    await clearCart();
    setToast({ kind: 'info', message: 'Your shopping cart has been cleared.' });
  };

  const handleProceedCheckout = () => {
    if (items.length === 0) {
      setToast({
        kind: 'warning',
        message: 'Add items to your cart before proceeding to checkout.',
      });
      return;
    }
    if (!isAuthenticated) {
      navigate(`${ROUTES.LOGIN}?next=${encodeURIComponent(ROUTES.CHECKOUT)}`);
      return;
    }
    navigate(ROUTES.CHECKOUT);
  };

  return (
    <div className="cart-page-surface">
      <ToastNotice notice={toast} onDismiss={() => setToast(null)} />

      <ConfettiOverlay
        isOpen={showConfetti}
        heading="Coupon Applied!"
        subheading="Savings have been applied to your order summary."
        primaryActionLabel="Great!"
        onClose={() => setShowConfetti(false)}
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
        <h1 className="cart-page-heading" style={{ margin: 0 }}>
          <i className="fas fa-shopping-cart" aria-hidden="true" />
          <span>Shopping Cart</span>
        </h1>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Link to={ROUTES.WISHLIST} className="btn btn-outline-primary" style={{ background: 'var(--surface-white)' }}>
            <i className="fas fa-heart" aria-hidden="true" />
            <span>Wishlist{wishlistCount > 0 ? ` (${wishlistCount})` : ''}</span>
          </Link>
          {items.length > 0 ? (
            <button
              type="button"
              className="btn btn-outline-primary"
              style={{ background: 'var(--surface-white)' }}
              disabled={isUpdating}
              onClick={() => void handleClearCart()}
            >
              Clear Cart
            </button>
          ) : null}
        </div>
      </div>

      {isGuestMode && items.length > 0 ? (
        <div className="alert alert-info" role="status" style={{ marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <span>Sign in to save your cart to your account, apply promo codes, and proceed to checkout.</span>
          <Link to={`${ROUTES.LOGIN}?next=${encodeURIComponent(ROUTES.CART)}`} className="btn btn-brand-gradient">
            Sign In to Sync
          </Link>
        </div>
      ) : null}

      <div className="cart-layout">
        {/* Left: Cart Items or Empty Cart Card */}
        <section aria-label="Cart items">
          {isLoading ? (
            <div className="cart-card" style={{ textAlign: 'center', padding: '2rem', color: 'var(--gray-600)' }}>
              Loading your shopping cart...
            </div>
          ) : items.length === 0 ? (
            <div className="cart-card cart-empty-card">
              <i className="fas fa-shopping-cart cart-empty-icon" aria-hidden="true" />
              <h2 style={{ margin: '0.25rem 0 0', fontSize: '1.25rem', color: 'var(--gray-700)' }}>
                Your cart is empty
              </h2>
              <p style={{ margin: '0 0 1rem', fontSize: 'var(--font-size-sm)', color: 'var(--gray-500)' }}>
                Add some products to your cart to continue
              </p>
              <Link
                to={ROUTES.PRODUCTS}
                className="btn"
                style={{
                  background: 'var(--primary)',
                  color: 'var(--surface-white)',
                  fontWeight: 700,
                  fontSize: 'var(--font-size-xs)',
                  textTransform: 'uppercase',
                  padding: '0.65rem 1.5rem',
                }}
              >
                Continue Shopping
              </Link>
            </div>
          ) : (
            <div className="cart-card">
              <div className="cart-items-list">
                {items.map((item) => {
                  const lineTotal = item.unitPrice * item.quantity;
                  return (
                    <div key={item.cartId} className="cart-item-row">
                      <Link to={`${ROUTES.PRODUCT_DETAIL_BASE}/${item.slug}`} className="cart-item-thumb">
                        <AssetImage
                          localPath={item.imagePath}
                          alt={item.name}
                          fallbackLabel=""
                          fallbackIconClass="fas fa-box-open"
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      </Link>

                      <div style={{ minWidth: 0 }}>
                        <Link to={`${ROUTES.PRODUCT_DETAIL_BASE}/${item.slug}`} className="cart-item-title">
                          {item.name}
                        </Link>
                        <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--gray-600)', marginTop: '0.25rem' }}>
                          {CURRENCY_SYMBOL}
                          {item.unitPrice.toFixed(2)} each
                          {item.originalPrice !== null ? (
                            <span className="price-original" style={{ marginLeft: '0.45rem' }}>
                              {CURRENCY_SYMBOL}
                              {item.originalPrice.toFixed(2)}
                            </span>
                          ) : null}
                        </div>
                        {item.maxStock !== null ? (
                          <div style={{ fontSize: '0.7rem', color: 'var(--gray-500)', marginTop: '0.15rem' }}>
                            Max stock: {item.maxStock}
                          </div>
                        ) : null}
                      </div>

                      <div className="cart-item-controls">
                        <div className="detail-stepper">
                          <button
                            type="button"
                            className="detail-stepper-btn"
                            aria-label={`Decrease quantity of ${item.name}`}
                            onClick={() => handleQuantityChange(item.cartId, item.quantity - 1, item.maxStock)}
                          >
                            -
                          </button>
                          <span
                            aria-live="polite"
                            style={{
                              minWidth: '36px',
                              textAlign: 'center',
                              fontWeight: 600,
                              fontSize: 'var(--font-size-sm)',
                            }}
                          >
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            className="detail-stepper-btn"
                            aria-label={`Increase quantity of ${item.name}`}
                            disabled={item.maxStock !== null && item.quantity >= item.maxStock}
                            onClick={() => handleQuantityChange(item.cartId, item.quantity + 1, item.maxStock)}
                          >
                            +
                          </button>
                        </div>

                        <div className="cart-item-line-total">
                          {CURRENCY_SYMBOL}
                          {lineTotal.toFixed(2)}
                        </div>

                        <button
                          type="button"
                          className="cart-remove-btn"
                          aria-label={`Remove ${item.name} from cart`}
                          onClick={() => handleRemoveItem(item.cartId, item.name)}
                        >
                          <i className="fas fa-trash-alt" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Right: Sticky Order Summary */}
        <aside className="cart-card cart-summary-card" aria-label="Order Summary">
          <h2 className="cart-summary-title">
            <i className="fas fa-receipt" aria-hidden="true" />
            <span>Order Summary</span>
          </h2>

          <div className="cart-summary-row">
            <span>Subtotal ({summary.itemCount} {summary.itemCount === 1 ? 'item' : 'items'})</span>
            <span>
              {CURRENCY_SYMBOL}
              {summary.subtotal.toFixed(2)}
            </span>
          </div>

          <div className="cart-summary-row">
            <span>Shipping</span>
            <span>
              {summary.shipping === 0 && summary.subtotal > 399 ? (
                <span className="cart-shipping-free" style={{ color: '#059669', fontWeight: 700 }}>
                  FREE
                </span>
              ) : (
                <>
                  {CURRENCY_SYMBOL}
                  {summary.shipping.toFixed(2)}
                </>
              )}
            </span>
          </div>

          {summary.itemCount > 0 ? (
            summary.subtotal > 399 ? (
              <div
                className="free-delivery-badge"
                role="status"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.55rem 0.75rem',
                  borderRadius: 'var(--radius-md, 8px)',
                  background: '#ecfdf5',
                  color: '#065f46',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  margin: '0.5rem 0 0.75rem',
                }}
              >
                <i className="fas fa-truck" aria-hidden="true" style={{ color: '#059669' }} />
                <span>You've unlocked FREE delivery!</span>
              </div>
            ) : (
              <div
                className="free-delivery-incentive"
                role="status"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.55rem 0.75rem',
                  borderRadius: 'var(--radius-md, 8px)',
                  background: '#fdf4ff',
                  border: '1px solid #f0abfc',
                  color: '#86198f',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  margin: '0.5rem 0 0.75rem',
                }}
              >
                <i className="fas fa-shipping-fast" aria-hidden="true" style={{ color: '#a21caf' }} />
                <span>
                  Add {CURRENCY_SYMBOL}
                  {summary.subtotal % 1 === 0
                    ? 400 - summary.subtotal
                    : (400 - summary.subtotal).toFixed(2)}{' '}
                  more to your cart to unlock FREE delivery!
                </span>
              </div>
            )
          ) : null}

          {appliedCoupon || summary.discount > 0 ? (
            <div className="cart-summary-row" style={{ color: '#065f46', fontWeight: 600 }}>
              <span>Discount {appliedCoupon ? `(${appliedCoupon.code})` : ''}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <span>
                  -{CURRENCY_SYMBOL}
                  {summary.discount.toFixed(2)}
                </span>
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={async () => {
                    const res = await removeCoupon();
                    setToast({ kind: 'info', message: res.message ?? 'Coupon removed.' });
                  }}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#dc2626',
                    cursor: 'pointer',
                    fontSize: '0.75rem',
                  }}
                  aria-label="Remove coupon"
                >
                  Remove
                </button>
              </span>
            </div>
          ) : null}

          {couponNotice && !couponValid ? (
            <div className="alert alert-warning" role="status" style={{ fontSize: '0.8rem', padding: '0.5rem 0.75rem', marginBottom: '0.65rem' }}>
              {couponNotice}
            </div>
          ) : null}

          <form className="cart-coupon-form" onSubmit={handleCouponSubmit}>
            <input
              type="text"
              className="form-control cart-coupon-input"
              placeholder="Coupon code"
              aria-label="Coupon code"
              value={couponInput}
              disabled={isUpdating}
              onChange={(event) => setCouponInput(event.target.value)}
            />
            <button type="submit" className="cart-coupon-btn" disabled={isUpdating}>
              APPLY
            </button>
          </form>

          <div className="cart-grand-total-row">
            <span>Grand Total</span>
            <span className="cart-grand-total-amount">
              {CURRENCY_SYMBOL}
              {summary.grandTotal.toFixed(2)}
            </span>
          </div>

          <div className="cart-summary-actions">
            <button
              type="button"
              disabled={items.length === 0}
              className={`btn cart-checkout-btn${items.length > 0 ? ' cart-checkout-btn--ready' : ''}`}
              onClick={handleProceedCheckout}
            >
              <i className="fas fa-lock" aria-hidden="true" />
              <span>Proceed to Checkout</span>
            </button>

            <Link to={ROUTES.PRODUCTS} className="btn cart-continue-outline">
              Continue Shopping
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
