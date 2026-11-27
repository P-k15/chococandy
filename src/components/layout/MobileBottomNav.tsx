import { NavLink } from 'react-router-dom';
import { ROUTES } from '@/config/routes';
import { useAuth } from '@/context';

/** Fixed 5-item mobile bottom navigation bar matching .mobile-bottom-nav */
export function MobileBottomNav() {
  const { isAuthenticated } = useAuth();

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      <NavLink
        to={ROUTES.HOME}
        end
        className={({ isActive }) => `mobile-nav-item${isActive ? ' active' : ''}`}
      >
        <i className="fas fa-home" aria-hidden="true" />
        <span>Home</span>
      </NavLink>

      <NavLink
        to={ROUTES.PRODUCTS}
        className={({ isActive }) => `mobile-nav-item${isActive ? ' active' : ''}`}
      >
        <i className="fas fa-box" aria-hidden="true" />
        <span>Products</span>
      </NavLink>

      <NavLink
        to={ROUTES.EVENTS}
        className={({ isActive }) => `mobile-nav-item${isActive ? ' active' : ''}`}
      >
        <i className="fas fa-glass-cheers" aria-hidden="true" />
        <span>Events</span>
      </NavLink>

      <NavLink
        to={ROUTES.CART}
        className={({ isActive }) => `mobile-nav-item${isActive ? ' active' : ''}`}
      >
        <i className="fas fa-shopping-cart" aria-hidden="true" />
        <span>Cart</span>
      </NavLink>

      <NavLink
        to={isAuthenticated ? ROUTES.ACCOUNT : ROUTES.LOGIN}
        className={({ isActive }) => `mobile-nav-item${isActive ? ' active' : ''}`}
      >
        <i className={isAuthenticated ? 'fas fa-user-circle' : 'fas fa-user'} aria-hidden="true" />
        <span>{isAuthenticated ? 'Account' : 'Login'}</span>
      </NavLink>
    </nav>
  );
}
