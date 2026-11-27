import { Link } from 'react-router-dom';
import { ROUTES } from '@/config/routes';

interface FloatingCartButtonProps {
  readonly cartCount: number;
}

/** Fixed top-right floating cart pill rendered when cartCount > 0 */
export function FloatingCartButton({ cartCount }: FloatingCartButtonProps) {
  if (cartCount <= 0) {
    return null;
  }

  return (
    <Link to={ROUTES.CART} id="floatingCartBtn" className="floating-cart-btn">
      <i className="fas fa-shopping-cart" aria-hidden="true" />
      <span>View Cart</span>
      <span id="floatingCartCount" className="floating-cart-count">
        {cartCount}
      </span>
    </Link>
  );
}
