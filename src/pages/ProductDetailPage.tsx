import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  CartAddedModal,
  ToastNotice,
  ZoomableGallery,
  type ToastNoticeData,
} from '@/components';
import { ROUTES } from '@/config/routes';
import { useAuth, useCart, useWishlist } from '@/context';
import { CURRENCY_SYMBOL } from '@/data';
import { catalogApi, isApiError } from '@/services/api';
import type { Product } from '@/types';

function renderDetailStars(ratingAverage: number): readonly string[] {
  const stars: string[] = [];
  for (let i = 1; i <= 5; i += 1) {
    if (ratingAverage >= i) {
      stars.push('fas fa-star');
    } else if (ratingAverage >= i - 0.5) {
      stars.push('fas fa-star-half-alt');
    } else {
      stars.push('far fa-star');
    }
  }
  return stars;
}

/**
 * Product Detail page supporting both canonical `/products/:slug` and
 * legacy `/customer/product_detail.php?slug=...` resolution.
 */
export function ProductDetailPage() {
  const navigate = useNavigate();
  const { slug: routeSlug } = useParams<{ slug?: string }>();
  const [searchParams] = useSearchParams();
  const querySlug = searchParams.get('slug') ?? searchParams.get('id') ?? undefined;
  const resolvedSlug = routeSlug ?? querySlug ?? '';

  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submittingCart, setSubmittingCart] = useState<boolean>(false);

  const { isAuthenticated } = useAuth();
  const { addToCart } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();

  const [quantity, setQuantity] = useState(1);
  const [addedModalQty, setAddedModalQty] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastNoticeData | null>(null);

  useEffect(() => {
    setQuantity(1);
    setAddedModalQty(null);
    if (!resolvedSlug) {
      setProduct(null);
      setIsLoading(false);
      setLoadError('No product identifier was specified.');
      return;
    }

    let active = true;
    setIsLoading(true);
    setLoadError(null);
    catalogApi
      .getProductDetail(resolvedSlug)
      .then((loaded) => {
        if (!active) return;
        setProduct(loaded);
      })
      .catch((err) => {
        if (!active) return;
        setProduct(null);
        setLoadError(
          isApiError(err) ? err.message : 'Unable to load product details right now.',
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [resolvedSlug]);

  useEffect(() => {
    if (isLoading) {
      document.title = 'Loading Product - CHOCOCANDY';
    } else {
      document.title = product ? `${product.name} - CHOCOCANDY` : 'Product Not Found - CHOCOCANDY';
    }
  }, [product, isLoading]);

  if (isLoading) {
    return (
      <section className="scaffold-route-card" style={{ textAlign: 'center' }} aria-busy="true">
        <p style={{ margin: 0, color: 'var(--gray-600)', fontWeight: 600 }}>
          Loading product details...
        </p>
      </section>
    );
  }

  if (!product) {
    return (
      <section className="scaffold-route-card" style={{ textAlign: 'center' }}>
        <i
          className="fas fa-box-open"
          aria-hidden="true"
          style={{ fontSize: '3rem', color: 'var(--brand-purple)', marginBottom: '1rem' }}
        />
        <h1 style={{ margin: '0 0 0.5rem', color: 'var(--gray-900)' }}>Product Not Found</h1>
        <p style={{ color: 'var(--gray-600)', marginBottom: '1.5rem' }}>
          {loadError || `No active product matched "${resolvedSlug}".`}
        </p>
        <Link to={ROUTES.PRODUCTS} className="btn btn-brand-gradient">
          <i className="fas fa-arrow-left" aria-hidden="true" />
          <span>Browse All Products</span>
        </Link>
      </section>
    );
  }

  const isAvailable = product.inStock && (product.backendId !== undefined || product.id !== null) && product.stock !== 0;
  const maxStock = product.stock !== null && product.stock > 0 ? product.stock : null;
  const wishlisted = isInWishlist(product.backendId ?? product.id ?? product.slug);

  const clampQty = (raw: number): number => {
    const safe = Number.isFinite(raw) ? Math.max(1, Math.floor(raw)) : 1;
    return maxStock !== null ? Math.min(safe, maxStock) : safe;
  };

  const handleDecrement = () => {
    setQuantity((prev) => clampQty(prev - 1));
  };

  const handleIncrement = () => {
    if (maxStock !== null && quantity >= maxStock) {
      setToast({
        kind: 'warning',
        message: `Maximum available stock (${maxStock}) reached for ${product.name}.`,
      });
      return;
    }
    setQuantity((prev) => clampQty(prev + 1));
  };

  const handleAddToCart = async () => {
    if (submittingCart) {
      return;
    }
    if (!isAvailable) {
      setToast({
        kind: 'warning',
        message: `${product.name} is currently out of stock.`,
      });
      return;
    }

    setSubmittingCart(true);
    try {
      const result = await addToCart(product, quantity);
      if (result.success) {
        setAddedModalQty(quantity);
      } else if (result.message) {
        setToast({ kind: 'danger', message: result.message });
      }
    } finally {
      setSubmittingCart(false);
    }
  };

  const handleToggleWishlist = async () => {
    const result = await toggleWishlist(product);
    if (result.requiresAuth) {
      setToast({
        kind: 'info',
        message: result.message,
        actionLabel: 'Sign In',
        onAction: () => navigate(`${ROUTES.LOGIN}?next=${encodeURIComponent(`${ROUTES.PRODUCT_DETAIL_BASE}/${product.slug}`)}`),
      });
      return;
    }
    setToast({
      kind: result.success ? (result.action === 'added' ? 'success' : 'info') : 'danger',
      message: `${product.name}: ${result.message}`,
    });
  };

  return (
    <div className="product-detail-page">
      <ToastNotice notice={toast} onDismiss={() => setToast(null)} />

      <div className="product-detail-layout">
        {/* Left Column: Gallery */}
        <ZoomableGallery images={product.images} productName={product.name} />

        {/* Right Column: Info, Pricing, Stepper, Delivery & Description */}
        <div className="product-detail-info">
          <Link
            to={`${ROUTES.PRODUCTS}?category_id=${product.categoryId}`}
            className="product-detail-category"
          >
            {product.categoryName}
          </Link>

          <h1 className="product-detail-title">{product.name}</h1>

          <div className="product-detail-price-row">
            <span className="product-detail-sale-price">
              {CURRENCY_SYMBOL}
              {product.price.toFixed(2)}
            </span>

            {product.originalPrice !== null ? (
              <div className="product-detail-mrp-stack">
                <span className="price-original">
                  {CURRENCY_SYMBOL}
                  {product.originalPrice.toFixed(2)}
                </span>
                {product.discountPercent !== null && product.discountPercent > 0 ? (
                  <span className="product-detail-save-pill">
                    Save {product.discountPercent}%
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Truthful SKU & Stock Metadata */}
          <div className="product-detail-badges">
            <span
              className={`product-detail-meta-pill${
                product.sku === null ? ' product-detail-meta-pill--muted' : ''
              }`}
            >
              <i className="fas fa-tag" aria-hidden="true" />
              <span>{product.sku !== null ? `SKU: ${product.sku}` : 'SKU: Not specified'}</span>
            </span>

            {!isAvailable ? (
              <span className="product-detail-meta-pill product-detail-meta-pill--oos">
                <i className="fas fa-times-circle" aria-hidden="true" />
                <span>Out of Stock</span>
              </span>
            ) : product.stock !== null ? (
              <span className="product-detail-meta-pill">
                <i className="fas fa-archive" aria-hidden="true" />
                <span>{product.stock} in stock</span>
              </span>
            ) : (
              <span className="product-detail-meta-pill product-detail-meta-pill--muted">
                <i className="fas fa-check-circle" aria-hidden="true" />
                <span>In Stock</span>
              </span>
            )}
          </div>

          <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--gray-600)' }}>
            {product.reviewCount > 0 && product.ratingAverage !== null ? (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <span className="product-card-stars" aria-label={`Rated ${product.ratingAverage} out of 5`}>
                  {renderDetailStars(product.ratingAverage).map((cls, idx) => (
                    <i key={idx} className={cls} aria-hidden="true" />
                  ))}
                </span>
                <span>
                  {product.ratingAverage.toFixed(1)} ({product.reviewCount}{' '}
                  {product.reviewCount === 1 ? 'review' : 'reviews'})
                </span>
              </span>
            ) : (
              <span>No reviews yet</span>
            )}
          </div>

          {product.shortDescription !== null ? (
            <p className="product-detail-summary">{product.shortDescription}</p>
          ) : null}

          {product.specifications && product.specifications.length > 0 ? (
            <div className="detail-description-card" style={{ padding: '0.85rem 1rem' }}>
              <h2 style={{ margin: '0 0 0.5rem', fontSize: '1rem', fontWeight: 700, color: 'var(--gray-900)' }}>
                Specifications
              </h2>
              <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '0.35rem 1rem', fontSize: 'var(--font-size-sm)' }}>
                {product.specifications.map((spec) => (
                  <div key={spec.id} style={{ display: 'contents' }}>
                    <dt style={{ fontWeight: 600, color: 'var(--gray-700)' }}>{spec.name}</dt>
                    <dd style={{ margin: 0, color: 'var(--gray-600)' }}>{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}

          {/* Quantity & Actions Card */}
          <div className="detail-qty-card">
            <div className="detail-qty-row">
              <label htmlFor="qty" style={{ fontWeight: 700, color: 'var(--gray-800)' }}>
                Quantity:
              </label>

              <div className="detail-stepper">
                <button
                  type="button"
                  className="detail-stepper-btn"
                  aria-label="Decrease quantity"
                  disabled={!isAvailable || quantity <= 1}
                  onClick={handleDecrement}
                >
                  -
                </button>
                <input
                  id="qty"
                  type="number"
                  min={1}
                  max={maxStock ?? undefined}
                  value={quantity}
                  disabled={!isAvailable}
                  aria-label="Product quantity"
                  className="detail-stepper-input"
                  onChange={(event) => {
                    const nextVal = Number.parseInt(event.target.value, 10);
                    setQuantity(clampQty(Number.isNaN(nextVal) ? 1 : nextVal));
                  }}
                />
                <button
                  type="button"
                  className="detail-stepper-btn"
                  aria-label="Increase quantity"
                  disabled={!isAvailable || (maxStock !== null && quantity >= maxStock)}
                  onClick={handleIncrement}
                >
                  +
                </button>
              </div>

              {maxStock !== null ? (
                <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--gray-500)' }}>
                  Max {maxStock} per order
                </span>
              ) : null}
            </div>

            <div className="detail-cta-row">
              <button
                type="button"
                className="btn detail-add-cart-btn"
                disabled={!isAvailable}
                onClick={handleAddToCart}
              >
                <i
                  className={isAvailable ? 'fas fa-shopping-cart' : 'fas fa-ban'}
                  aria-hidden="true"
                />
                <span>{isAvailable ? 'Add to Cart' : 'Out of Stock'}</span>
              </button>

              <button
                type="button"
                className={`detail-wishlist-btn${wishlisted ? ' detail-wishlist-btn--active' : ''}`}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                aria-pressed={wishlisted}
                onClick={handleToggleWishlist}
              >
                <i className={wishlisted ? 'fas fa-heart' : 'far fa-heart'} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Delivery Card */}
          <div className="detail-delivery-card">
            <i className="fas fa-truck" aria-hidden="true" />
            <div style={{ fontWeight: 700, fontSize: 'var(--font-size-sm)', color: 'var(--gray-900)' }}>
              Fast Delivery
            </div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--gray-600)' }}>
              {product.deliveryEstimate ?? 'Delivery timeframe varies by selected store & pincode'}
            </div>
          </div>

          {/* Description Bullets Card */}
          <div className="detail-description-card">
            <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: 'var(--gray-900)' }}>
              Description
            </h2>

            {product.descriptionBullets && product.descriptionBullets.length > 0 ? (
              <ul className="detail-bullets-list">
                {product.descriptionBullets.map((bullet, idx) => (
                  <li key={idx}>{bullet}</li>
                ))}
              </ul>
            ) : (
              <p style={{ margin: '0.6rem 0 0', fontSize: 'var(--font-size-sm)', color: 'var(--gray-500)' }}>
                Feature highlights are not available offline for this catalog entry.
              </p>
            )}

            <p style={{ margin: '1rem 0 0', fontSize: 'var(--font-size-sm)', color: 'var(--gray-600)' }}>
              {isAuthenticated ? (
                <span>Review submission is unavailable in offline storefront preview.</span>
              ) : (
                <>
                  <Link to={ROUTES.LOGIN} style={{ color: '#3b71ca', fontWeight: 600 }}>
                    Login
                  </Link>{' '}
                  to write a review.
                </>
              )}
            </p>
          </div>
        </div>
      </div>

      <hr className="detail-reviews-divider" />

      <section className="detail-reviews-section" aria-label="Customer Reviews">
        <h2>Customer Reviews</h2>
        <p style={{ margin: 0, color: 'var(--gray-600)', fontSize: 'var(--font-size-sm)' }}>
          {product.reviewCount > 0 && product.ratingAverage !== null
            ? `Rated ${product.ratingAverage.toFixed(1)} out of 5 across ${product.reviewCount} review(s). Individual review comments were not captured in offline catalog data.`
            : 'No reviews yet. Be the first to review this product!'}
        </p>
      </section>

      <CartAddedModal
        isOpen={addedModalQty !== null}
        product={product}
        quantity={addedModalQty ?? 1}
        onClose={() => setAddedModalQty(null)}
      />
    </div>
  );
}
