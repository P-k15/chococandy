import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/config/routes';
import { useCart } from '@/context';
import { CURRENCY_SYMBOL } from '@/data';
import type { Product } from '@/types';
import { AssetImage } from '../common/AssetImage';

interface CartAddedModalProps {
  readonly isOpen: boolean;
  readonly product: Product | null;
  readonly quantity: number;
  readonly onClose: () => void;
}

/** Confirmation modal matching #cartPopupModal with product, quantity, and price details */
export function CartAddedModal({
  isOpen,
  product,
  quantity,
  onClose,
}: CartAddedModalProps) {
  const navigate = useNavigate();
  const { cartCount } = useCart();

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !product) {
    return null;
  }

  const primaryImage = product.images[0] ?? null;
  const lineTotal = product.price * quantity;

  const handleViewCart = () => {
    onClose();
    navigate(ROUTES.CART);
  };

  return (
    <div
      id="cartPopupModal"
      className="cart-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-added-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="cart-modal-dialog">
        <button
          type="button"
          className="cart-modal-close"
          aria-label="Close modal"
          onClick={onClose}
        >
          <i className="fas fa-times" aria-hidden="true" />
        </button>

        <div className="cart-modal-check-icon" aria-hidden="true">
          <i className="fas fa-check-circle" />
        </div>

        <h3 id="cart-added-modal-title" style={{ margin: '0 0 0.35rem', color: 'var(--gray-900)' }}>
          Added to Cart!
        </h3>
        <p style={{ margin: 0, color: 'var(--gray-600)', fontSize: 'var(--font-size-sm)' }}>
          Item has been added to your cart ({cartCount} total in cart).
        </p>

        <div className="cart-modal-product">
          <div className="cart-modal-thumb">
            <AssetImage
              localPath={primaryImage?.localPath ?? null}
              alt={product.name}
              fallbackLabel=""
              fallbackIconClass="fas fa-box-open"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontWeight: 600,
                color: 'var(--gray-900)',
                fontSize: 'var(--font-size-sm)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {product.name}
            </div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--gray-600)', marginTop: '0.2rem' }}>
              Qty: <strong>{quantity}</strong> × {CURRENCY_SYMBOL}
              {product.price.toFixed(2)}
            </div>
            <div style={{ fontWeight: 700, color: 'var(--brand-purple)', marginTop: '0.2rem' }}>
              Line Total: {CURRENCY_SYMBOL}
              {lineTotal.toFixed(2)}
            </div>
          </div>
        </div>

        <div className="cart-modal-actions">
          <button type="button" className="btn btn-brand-gradient" onClick={handleViewCart}>
            <i className="fas fa-shopping-cart" aria-hidden="true" />
            <span>View Cart</span>
          </button>
          <button
            type="button"
            className="btn btn-outline-primary"
            onClick={onClose}
          >
            Continue Shopping
          </button>
        </div>
      </div>
    </div>
  );
}
