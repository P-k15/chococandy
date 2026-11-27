import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AssetImage, ToastNotice, type ToastNoticeData } from '@/components';
import { ROUTES } from '@/config/routes';
import { useWishlist } from '@/context';
import { CURRENCY_SYMBOL } from '@/data';

/** Customer persistent wishlist page with Move-to-Cart and Remove controls */
export function WishlistPage() {
  const { items, wishlistCount, isLoading, error, removeFromWishlist, moveToCart, clearWishlist, refreshWishlist } =
    useWishlist();
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastNoticeData | null>(null);

  useEffect(() => {
    document.title = 'My Wishlist - CHOCOCANDY';
  }, []);

  const handleMoveToCart = async (itemId: string | undefined, name: string) => {
    if (!itemId || busyItemId) {
      return;
    }
    setBusyItemId(itemId);
    try {
      const result = await moveToCart(itemId, 1);
      setToast({
        kind: result.success ? 'success' : 'warning',
        message: result.success ? `Moved "${name}" to your cart.` : result.message,
      });
    } finally {
      setBusyItemId(null);
    }
  };

  const handleRemove = async (itemId: string | undefined, name: string) => {
    if (!itemId || busyItemId) {
      return;
    }
    setBusyItemId(itemId);
    try {
      const result = await removeFromWishlist(itemId);
      setToast({
        kind: result.success ? 'info' : 'danger',
        message: result.success ? `Removed "${name}" from wishlist.` : result.message,
      });
    } finally {
      setBusyItemId(null);
    }
  };

  return (
    <div className="protected-page-stack">
      <ToastNotice notice={toast} onDismiss={() => setToast(null)} />

      <section className="protected-header-banner">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>
            <i className="fas fa-heart" aria-hidden="true" style={{ marginRight: '0.5rem' }} />
            Saved Wishlist ({wishlistCount})
          </h1>
          <p style={{ margin: '0.25rem 0 0', opacity: 0.92, fontSize: 'var(--font-size-sm)' }}>
            Keep favorite celebration essentials handy and move in-stock items straight to your cart.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Link to={ROUTES.PRODUCTS} className="btn events-book-btn">
            Browse Products
          </Link>
          <Link to={ROUTES.CART} className="btn" style={{ borderColor: '#fff', color: '#fff' }}>
            View Cart
          </Link>
          {items.length > 0 ? (
            <button
              type="button"
              className="btn"
              style={{ borderColor: '#fff', color: '#fff', background: 'rgba(255,255,255,0.14)' }}
              onClick={() => void clearWishlist()}
            >
              Clear All
            </button>
          ) : null}
        </div>
      </section>

      {error ? (
        <div className="alert alert-danger" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{error}</span>
          <button type="button" className="btn btn-outline-primary" onClick={() => void refreshWishlist()}>
            Retry
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <div className="cart-card" style={{ textAlign: 'center', padding: '2rem', color: 'var(--gray-600)' }}>
          Loading saved wishlist items...
        </div>
      ) : items.length === 0 ? (
        <div className="cart-card" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }}>
          <i className="far fa-heart" aria-hidden="true" style={{ fontSize: '2.75rem', color: 'var(--brand-purple)', marginBottom: '0.75rem' }} />
          <h2 style={{ margin: '0 0 0.4rem', fontSize: '1.2rem', color: 'var(--gray-900)' }}>
            Your wishlist is empty
          </h2>
          <p style={{ margin: '0 0 1.25rem', color: 'var(--gray-600)', fontSize: 'var(--font-size-sm)' }}>
            Tap the heart icon on any celebration item to save it here for later.
          </p>
          <Link to={ROUTES.PRODUCTS} className="btn btn-brand-gradient">
            Explore Catalog
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1rem' }}>
          {items.map((item) => {
            const product = item.productSnapshot;
            const itemName = product?.name ?? item.slug;
            const primaryImage = product?.images[0] ?? null;
            const inStock = product?.inStock ?? true;
            const isBusy = busyItemId === item.backendItemId;

            return (
              <article
                key={item.backendItemId ?? item.slug}
                className="cart-card"
                style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
              >
                <Link
                  to={`${ROUTES.PRODUCT_DETAIL_BASE}/${item.slug}`}
                  style={{ display: 'block', height: '180px', borderRadius: '8px', overflow: 'hidden', background: 'var(--gray-100)' }}
                >
                  <AssetImage
                    localPath={primaryImage?.localPath ?? null}
                    alt={itemName}
                    fallbackIconClass="fas fa-box-open"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </Link>

                <div style={{ flex: 1 }}>
                  <Link
                    to={`${ROUTES.PRODUCT_DETAIL_BASE}/${item.slug}`}
                    style={{ fontWeight: 700, color: 'var(--gray-900)', textDecoration: 'none', display: 'block', marginBottom: '0.35rem' }}
                  >
                    {itemName}
                  </Link>
                  {product ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong style={{ color: 'var(--brand-purple)' }}>
                        {CURRENCY_SYMBOL}
                        {product.price.toFixed(2)}
                      </strong>
                      {product.originalPrice !== null ? (
                        <span className="price-original" style={{ fontSize: '0.8rem' }}>
                          {CURRENCY_SYMBOL}
                          {product.originalPrice.toFixed(2)}
                        </span>
                      ) : null}
                      {!inStock ? (
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#dc2626' }}>
                          Out of Stock
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className="btn btn-brand-gradient"
                    style={{ flex: 1, fontSize: '0.82rem' }}
                    disabled={isBusy}
                    onClick={() => void handleMoveToCart(item.backendItemId, itemName)}
                  >
                    {isBusy ? 'Working...' : 'Move to Cart'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    style={{ fontSize: '0.82rem' }}
                    aria-label={`Remove ${itemName} from wishlist`}
                    disabled={isBusy}
                    onClick={() => void handleRemove(item.backendItemId, itemName)}
                  >
                    Remove
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
