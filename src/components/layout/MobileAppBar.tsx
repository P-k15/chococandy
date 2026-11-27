import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/config/routes';

interface MobileAppBarProps {
  readonly cartCount: number;
  readonly isAuthenticated?: boolean;
  readonly userRole?: string | null;
  readonly onSearchSubmit?: (query: string) => void;
  readonly wishlistCount?: number;
}

/** Sticky mobile header displayed at viewports <= 768px with responsive slide-out navigation drawer */
export function MobileAppBar({
  cartCount,
  isAuthenticated = false,
  userRole = null,
  onSearchSubmit,
  wishlistCount = 0,
}: MobileAppBarProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [mobileSearch, setMobileSearch] = useState('');

  const isStaff = userRole === 'staff' || userRole === 'admin';

  const handleSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (onSearchSubmit) {
      onSearchSubmit(mobileSearch.trim());
      setIsDrawerOpen(false);
    }
  };

  return (
    <>
      <header className="mobile-app-bar" aria-label="Mobile navigation bar">
        {/* Hamburger Menu Toggle */}
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={() => setIsDrawerOpen(true)}
          aria-label="Open mobile navigation menu"
          aria-expanded={isDrawerOpen}
        >
          <i className="fas fa-bars" aria-hidden="true" />
        </button>

        {/* Brand Link */}
        <Link to={ROUTES.HOME} className="mobile-brand-link" aria-label="CHOCOCANDY ದಾವಣಗೆರೆ Home">
          {logoFailed ? (
            <span className="mobile-brand-fallback" aria-hidden="true">
              <i className="fas fa-gift" />
            </span>
          ) : (
            <img
              src="/assets/images/festive/golden_gift_logo.png"
              alt="CHOCOCANDY ದಾವಣಗೆರೆ Logo"
              className="mobile-brand-logo"
              onError={() => setLogoFailed(true)}
            />
          )}
          <div className="mobile-brand-meta">
            <div className="mobile-brand-title">
              <span className="mobile-brand-latin">CHOCOCANDY</span>
              <span className="mobile-brand-kannada">ದಾವಣಗೆರೆ</span>
            </div>
            <span className="mobile-location-tag" aria-label="Store Location: Davangere">
              <span className="mobile-location-pin" aria-hidden="true">📍</span>
              <span className="mobile-location-text">Davangere</span>
            </span>
          </div>
        </Link>

        {/* Shopping Cart Button */}
        <Link to={ROUTES.CART} className="mobile-cart-link" aria-label="View shopping cart">
          <i className="fas fa-shopping-cart" aria-hidden="true" />
          {cartCount > 0 ? (
            <span id="mobileCartCount" className="mobile-cart-badge">
              {cartCount}
            </span>
          ) : null}
        </Link>
      </header>

      {/* Slide-out Mobile Navigation Drawer */}
      {isDrawerOpen && (
        <>
          <div
            className="mobile-drawer-backdrop"
            onClick={() => setIsDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="mobile-nav-drawer" aria-label="Navigation drawer" role="dialog" aria-modal="true">
            <div className="mobile-drawer-header">
              <div className="mobile-drawer-brand">
                <span className="brand-text-latin">CHOCOCANDY</span>
                <span className="brand-text-kannada">ದಾವಣಗೆರೆ</span>
              </div>
              <button
                type="button"
                className="mobile-drawer-close"
                onClick={() => setIsDrawerOpen(false)}
                aria-label="Close navigation menu"
              >
                <i className="fas fa-times" aria-hidden="true" />
              </button>
            </div>

            {/* In-drawer Search Form */}
            <form className="mobile-drawer-search" onSubmit={handleSearch} role="search">
              <input
                type="text"
                placeholder="Search chocolates, decor, gifts..."
                aria-label="Search store products"
                value={mobileSearch}
                onChange={(e) => setMobileSearch(e.target.value)}
              />
              <button type="submit" aria-label="Submit search">
                <i className="fas fa-search" aria-hidden="true" />
              </button>
            </form>

            {/* Authorized Admin Panel Quick Access */}
            {isStaff ? (
              <div className="mobile-drawer-admin-box">
                <Link
                  to={ROUTES.ADMIN_OVERVIEW}
                  className="btn-admin-prominent"
                  onClick={() => setIsDrawerOpen(false)}
                  aria-label="Access Vendor and Admin Console"
                >
                  <i className="fas fa-sliders-h" aria-hidden="true" />
                  <span>Admin Panel</span>
                  <i className="fas fa-arrow-right" style={{ marginLeft: 'auto' }} aria-hidden="true" />
                </Link>
              </div>
            ) : null}

            {/* Navigation Links */}
            <ul className="mobile-drawer-nav-list">
              <li>
                <Link to={ROUTES.HOME} onClick={() => setIsDrawerOpen(false)}>
                  <i className="fas fa-home" aria-hidden="true" />
                  <span>Home</span>
                </Link>
              </li>
              <li>
                <Link to={ROUTES.PRODUCTS} onClick={() => setIsDrawerOpen(false)}>
                  <i className="fas fa-th-large" aria-hidden="true" />
                  <span>Products</span>
                </Link>
              </li>
              <li>
                <Link to={ROUTES.EVENTS} onClick={() => setIsDrawerOpen(false)}>
                  <i className="fas fa-glass-cheers" aria-hidden="true" />
                  <span>Events &amp; Private Hall</span>
                </Link>
              </li>
              <li>
                <Link to={ROUTES.CART} onClick={() => setIsDrawerOpen(false)}>
                  <i className="fas fa-shopping-cart" aria-hidden="true" />
                  <span>Cart ({cartCount})</span>
                </Link>
              </li>
              <li>
                <Link to={ROUTES.WISHLIST} onClick={() => setIsDrawerOpen(false)}>
                  <i className="fas fa-heart" aria-hidden="true" />
                  <span>Wishlist ({wishlistCount})</span>
                </Link>
              </li>
              {isAuthenticated ? (
                <>
                  <li>
                    <Link to={ROUTES.ACCOUNT} onClick={() => setIsDrawerOpen(false)}>
                      <i className="fas fa-user-circle" aria-hidden="true" />
                      <span>My Account</span>
                    </Link>
                  </li>
                  <li>
                    <Link to={ROUTES.ORDERS} onClick={() => setIsDrawerOpen(false)}>
                      <i className="fas fa-receipt" aria-hidden="true" />
                      <span>My Orders</span>
                    </Link>
                  </li>
                </>
              ) : null}
            </ul>

            {/* Footer with Davangere Location and Account Action */}
            <div className="mobile-drawer-footer">
              <div className="mobile-drawer-location">
                <span>📍 Single Physical Store: Davangere, Karnataka</span>
              </div>
              {isAuthenticated ? (
                <Link
                  to={ROUTES.ACCOUNT}
                  className="btn btn-outline-light w-100"
                  style={{ textAlign: 'center', padding: '0.6rem' }}
                  onClick={() => setIsDrawerOpen(false)}
                >
                  <i className="fas fa-user-circle" aria-hidden="true" style={{ marginRight: '0.4rem' }} />
                  Manage Account
                </Link>
              ) : (
                <Link
                  to={ROUTES.LOGIN}
                  className="btn btn-gold w-100"
                  style={{ textAlign: 'center', padding: '0.6rem' }}
                  onClick={() => setIsDrawerOpen(false)}
                >
                  <i className="fas fa-sign-in-alt" aria-hidden="true" style={{ marginRight: '0.4rem' }} />
                  Sign In
                </Link>
              )}
            </div>
          </aside>
        </>
      )}
    </>
  );
}
