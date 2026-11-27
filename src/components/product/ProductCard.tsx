import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTES } from '@/config/routes';
import { useCart, useWishlist } from '@/context';
import { CURRENCY_SYMBOL } from '@/data';
import type { Product } from '@/types';
import { AssetImage } from '../common/AssetImage';
import type { ToastNoticeData } from '../common/ToastNotice';

export type ProductCardVariant = 'home' | 'catalog';

interface ProductCardProps {
  readonly product: Product;
  readonly variant?: ProductCardVariant;
  readonly onAddedToCart?: (product: Product, quantity: number) => void;
  readonly onNotify?: (notice: ToastNoticeData) => void;
}

function renderStars(ratingAverage: number): readonly string[] {
  const classes: string[] = [];
  for (let i = 1; i <= 5; i += 1) {
    if (ratingAverage >= i) {
      classes.push('fas fa-star');
    } else if (ratingAverage >= i - 0.5) {
      classes.push('fas fa-star-half-alt');
    } else {
      classes.push('far fa-star');
    }
  }
  return classes;
}

/**
 * Reusable product card supporting Home (6-col) and Catalog (5-col) layouts.
 * Separates navigation <Link> elements from Wishlist and Add-to-Cart <button> elements
 * to eliminate nested interactive elements.
 */
export function ProductCard({
  product,
  variant = 'catalog',
  onAddedToCart,
  onNotify,
}: ProductCardProps) {
  const { addToCart } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();

  const navigate = useNavigate();
  const [submittingCart, setSubmittingCart] = useState(false);
  const [submittingWishlist, setSubmittingWishlist] = useState(false);

  const detailUrl = `${ROUTES.PRODUCT_DETAIL_BASE}/${product.slug}`;
  const primaryImage = product.images[0] ?? null;
  const isAvailable = product.inStock && (product.backendId !== undefined || product.id !== null) && product.stock !== 0;
  const wishlisted = isInWishlist(product.backendId ?? product.id ?? product.slug);

  const handleAddToCart = async () => {
    if (submittingCart) {
      return;
    }
    if (!isAvailable) {
      onNotify?.({
        kind: 'warning',
        message: `${product.name} is currently out of stock.`,
      });
      return;
    }

    setSubmittingCart(true);
    try {
      const result = await addToCart(product, 1);
      if (result.success) {
        onAddedToCart?.(product, 1);
      } else if (result.message) {
        onNotify?.({ kind: 'danger', message: result.message });
      }
    } finally {
      setSubmittingCart(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (submittingWishlist) {
      return;
    }
    setSubmittingWishlist(true);
    try {
      const result = await toggleWishlist(product);
      if (result.success) {
        onNotify?.({
          kind: result.action === 'added' ? 'success' : 'info',
          message: `${product.name}: ${result.message}`,
        });
      } else if (result.requiresAuth) {
        onNotify?.({
          kind: 'info',
          message: result.message,
          actionLabel: 'Sign In',
          onAction: () => navigate(ROUTES.LOGIN),
        });
      } else {
        onNotify?.({ kind: 'danger', message: result.message });
      }
    } finally {
      setSubmittingWishlist(false);
    }
  };

  return (
    <article className={`product-card-shell product-card-shell--${variant}`}>
      <div
        className={`product-card-media product-card-media--${variant}${
          !isAvailable ? ' product-card-media--out-of-stock' : ''
        }`}
      >
        <Link
          to={detailUrl}
          className="product-card-media-link"
          aria-label={`View ${product.name}`}
        >
          <AssetImage
            localPath={primaryImage?.localPath ?? null}
            alt={primaryImage?.alt || product.name}
            className="product-card-media-img"
            fallbackLabel={primaryImage ? 'Image unavailable offline' : 'No product image'}
            fallbackIconClass="fas fa-box-open"
          />
        </Link>

        {product.discountPercent !== null && product.discountPercent > 0 ? (
          <span
            className={`badge badge-discount product-card-discount-badge ${
              variant === 'home'
                ? 'product-card-discount-badge--left'
                : 'product-card-discount-badge--right'
            }`}
          >
            {product.discountPercent}% OFF
          </span>
        ) : null}

        {!isAvailable ? (
          <span className="product-card-oos-badge">Out of Stock</span>
        ) : null}

        <button
          type="button"
          className={`product-wishlist-btn ${
            variant === 'home'
              ? 'product-wishlist-btn--top-right'
              : 'product-wishlist-btn--bottom-right'
          }${wishlisted ? ' product-wishlist-btn--active' : ''}`}
          aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={wishlisted}
          onClick={handleToggleWishlist}
        >
          <i className={wishlisted ? 'fas fa-heart' : 'far fa-heart'} aria-hidden="true" />
        </button>
      </div>

      <div className="product-card-body">
        <small className="product-card-category">{product.categoryName}</small>

        <Link to={detailUrl} className="product-card-title-link" title={product.name}>
          <h3 className="product-card-title">{product.name}</h3>
        </Link>

        {variant === 'catalog' || (product.reviewCount > 0 && product.ratingAverage !== null) ? (
          <div className="product-card-rating">
            {product.reviewCount > 0 && product.ratingAverage !== null ? (
              <>
                <span className="product-card-stars" aria-label={`Rated ${product.ratingAverage} out of 5`}>
                  {renderStars(product.ratingAverage).map((cls, index) => (
                    <i key={index} className={cls} aria-hidden="true" />
                  ))}
                </span>
                <span>({product.reviewCount})</span>
              </>
            ) : (
              <span>No reviews yet</span>
            )}
          </div>
        ) : null}

        <div className="product-card-footer">
          <div className="product-card-prices">
            {variant === 'catalog' && product.originalPrice !== null ? (
              <span className="price-original">
                {CURRENCY_SYMBOL}
                {product.originalPrice.toFixed(2)}
              </span>
            ) : null}

            <span className="product-card-sale-price">
              {CURRENCY_SYMBOL}
              {product.price.toFixed(2)}
            </span>

            {variant === 'home' && product.originalPrice !== null ? (
              <span className="price-original">
                {CURRENCY_SYMBOL}
                {product.originalPrice.toFixed(2)}
              </span>
            ) : null}
          </div>

          <div
            className={`product-card-actions${
              variant === 'catalog' ? ' product-card-actions--split' : ''
            }`}
          >
            {variant === 'catalog' ? (
              <Link to={detailUrl} className="btn btn-brand-gradient">
                View
              </Link>
            ) : null}

            <button
              type="button"
              disabled={!isAvailable}
              className={`btn ${
                isAvailable ? 'btn-brand-gradient' : 'product-card-btn-disabled'
              }`}
              onClick={handleAddToCart}
            >
              <i
                className={isAvailable ? 'fas fa-shopping-cart' : 'fas fa-ban'}
                aria-hidden="true"
              />
              <span>
                {!isAvailable ? 'Out of Stock' : variant === 'home' ? 'Add to Cart' : 'Add'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
