import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ROUTES } from '@/config/routes';
import type { Store } from '@/types';

interface DesktopNavbarProps {
  readonly stores?: readonly Store[];
  readonly selectedStoreId?: string;
  readonly onStoreChange?: (storeId: string) => void;
  readonly onSearchSubmit: (query: string) => void;
  readonly isAuthenticated?: boolean;
  readonly wishlistCount?: number;
  readonly userRole?: string | null;
}

/** Desktop navigation bar matching the refined CHOCOCANDY festive aesthetic */
export function DesktopNavbar({
  stores: _stores,
  selectedStoreId: _selectedStoreId,
  onStoreChange: _onStoreChange,
  onSearchSubmit,
  isAuthenticated = false,
  wishlistCount = 0,
  userRole = null,
}: DesktopNavbarProps) {
  const [searchValue, setSearchValue] = useState('');
  const [logoFailed, setLogoFailed] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const moreRef = useRef<HTMLLIElement>(null);
  const location = useLocation();

  const isStaff = userRole === 'staff' || userRole === 'admin';

  // Close dropdown on route change
  useEffect(() => {
    setIsMoreOpen(false);
  }, [location.pathname]);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!isMoreOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) {
        setIsMoreOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMoreOpen]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearchSubmit(searchValue.trim());
  };

  return (
    <header className="navbar-custom" aria-label="Main navigation">
      <div className="navbar-custom-inner">
        {/* Brand Logo, Name & Single Store Location */}
        <div className="navbar-brand-group">
          <Link className="navbar-brand" to={ROUTES.HOME} aria-label="CHOCOCANDY ದಾವಣಗೆರೆ Home">
            {logoFailed ? (
              <span className="navbar-brand-fallback" aria-hidden="true">
                <i className="fas fa-gift" />
              </span>
            ) : (
              <img
                src="/assets/images/festive/golden_gift_logo.png"
                alt="CHOCOCANDY ದಾವಣಗೆರೆ Logo"
                className="navbar-brand-logo"
                onError={() => setLogoFailed(true)}
              />
            )}
            <span className="brand-text-latin">CHOCOCANDY</span>
            <span className="brand-text-kannada">ದಾವಣಗೆರೆ</span>
          </Link>

          <div
            className="navbar-location-badge"
            aria-label="Store Location: Davangere"
            title="Physical Store: Davangere, Karnataka"
          >
            <span className="navbar-location-pin" aria-hidden="true">📍</span>
            <span className="navbar-location-name">Davangere</span>
          </div>
        </div>

        {/* Primary Navigation Links */}
        <ul className="navbar-nav-list">
          {/* Core Links: Always visible in top bar */}
          <li>
            <NavLink
              to={ROUTES.HOME}
              end
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              <i className="fas fa-home" aria-hidden="true" />
              <span>Home</span>
            </NavLink>
          </li>

          <li>
            <NavLink
              to={ROUTES.PRODUCTS}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              <i className="fas fa-th-large" aria-hidden="true" />
              <span>Products</span>
            </NavLink>
          </li>

          {/* Secondary Links on Wide Screen (>=1240px) */}
          <li className="nav-item-secondary">
            <NavLink
              to={ROUTES.EVENTS}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              <i className="fas fa-glass-cheers" aria-hidden="true" />
              <span>Events</span>
            </NavLink>
          </li>

          <li className="nav-item-cart">
            <NavLink
              to={ROUTES.CART}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              <i className="fas fa-shopping-cart" aria-hidden="true" />
              <span>Cart</span>
            </NavLink>
          </li>

          <li className="nav-item-secondary">
            <NavLink
              to={ROUTES.WISHLIST}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              <i className="fas fa-heart" aria-hidden="true" />
              <span>Wishlist{wishlistCount > 0 ? ` (${wishlistCount})` : ''}</span>
            </NavLink>
          </li>

          {isAuthenticated ? (
            <li className="nav-item-secondary">
              <NavLink
                to={ROUTES.ORDERS}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                <i className="fas fa-receipt" aria-hidden="true" />
                <span>Orders</span>
              </NavLink>
            </li>
          ) : null}

          {/* Authorized Admin Panel Button - Highest Priority, NEVER Hidden Behind Search */}
          {isStaff ? (
            <li>
              <NavLink
                to={ROUTES.ADMIN_OVERVIEW}
                className={({ isActive }) => `nav-link admin-nav-pill${isActive ? ' active' : ''}`}
                aria-label="Vendor and Admin Console"
              >
                <i className="fas fa-sliders-h" aria-hidden="true" />
                <span>Admin Panel</span>
              </NavLink>
            </li>
          ) : null}

          {/* Responsive "More" Dropdown on Laptop & Tablet (<=1239px) */}
          <li className="nav-item-more-dropdown" ref={moreRef}>
            <button
              type="button"
              className={`nav-link nav-more-btn${isMoreOpen ? ' active' : ''}`}
              onClick={() => setIsMoreOpen((prev) => !prev)}
              aria-expanded={isMoreOpen}
              aria-label="More navigation options"
            >
              <span>More</span>
              <i className={`fas fa-chevron-${isMoreOpen ? 'up' : 'down'}`} aria-hidden="true" style={{ fontSize: '0.75rem', marginLeft: '0.2rem' }} />
            </button>

            {isMoreOpen && (
              <div className="nav-more-menu" role="menu">
                <NavLink
                  to={ROUTES.CART}
                  className={({ isActive }) => `dropdown-link nav-more-cart-item${isActive ? ' active' : ''}`}
                  role="menuitem"
                  onClick={() => setIsMoreOpen(false)}
                >
                  <i className="fas fa-shopping-cart" aria-hidden="true" />
                  <span>Cart</span>
                </NavLink>

                <NavLink
                  to={ROUTES.EVENTS}
                  className={({ isActive }) => `dropdown-link${isActive ? ' active' : ''}`}
                  role="menuitem"
                  onClick={() => setIsMoreOpen(false)}
                >
                  <i className="fas fa-glass-cheers" aria-hidden="true" />
                  <span>Events &amp; Hall</span>
                </NavLink>

                <NavLink
                  to={ROUTES.WISHLIST}
                  className={({ isActive }) => `dropdown-link${isActive ? ' active' : ''}`}
                  role="menuitem"
                  onClick={() => setIsMoreOpen(false)}
                >
                  <i className="fas fa-heart" aria-hidden="true" />
                  <span>Wishlist{wishlistCount > 0 ? ` (${wishlistCount})` : ''}</span>
                </NavLink>

                {isAuthenticated ? (
                  <>
                    <NavLink
                      to={ROUTES.ACCOUNT}
                      className={({ isActive }) => `dropdown-link${isActive ? ' active' : ''}`}
                      role="menuitem"
                      onClick={() => setIsMoreOpen(false)}
                    >
                      <i className="fas fa-user-circle" aria-hidden="true" />
                      <span>My Account</span>
                    </NavLink>
                    <NavLink
                      to={ROUTES.ORDERS}
                      className={({ isActive }) => `dropdown-link${isActive ? ' active' : ''}`}
                      role="menuitem"
                      onClick={() => setIsMoreOpen(false)}
                    >
                      <i className="fas fa-receipt" aria-hidden="true" />
                      <span>My Orders</span>
                    </NavLink>
                  </>
                ) : null}
              </div>
            )}
          </li>
        </ul>

        {/* Search, Store Selector & Auth Actions */}
        <div className="navbar-actions">
          <form className="navbar-search-form" onSubmit={handleSubmit} role="search">
            <input
              type="text"
              className="navbar-search-input"
              name="search"
              placeholder="Search chocolates, decor, gifts..."
              aria-label="Search products"
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
            />
            <button className="navbar-search-btn" type="submit" aria-label="Submit search">
              <i className="fas fa-search" aria-hidden="true" />
            </button>
          </form>

          {isAuthenticated ? (
            <Link
              to={ROUTES.ACCOUNT}
              className="navbar-icon-btn"
              title="My Account"
              aria-label="My Account"
            >
              <i className="fas fa-user-circle" style={{ fontSize: '1.25rem' }} />
            </Link>
          ) : (
            <Link
              to={ROUTES.LOGIN}
              className="btn btn-gold"
              style={{ padding: '0.45rem 1.1rem', fontSize: '0.85rem' }}
            >
              <i className="fas fa-sign-in-alt" style={{ marginRight: '0.35rem' }} />
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
