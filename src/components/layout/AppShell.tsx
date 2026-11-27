import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '@/config/routes';
import { useAuth, useCart, useWishlist } from '@/context';
import { DesktopNavbar } from './DesktopNavbar';
import { FloatingCartButton } from './FloatingCartButton';
import { MobileAppBar } from './MobileAppBar';
import { MobileBottomNav } from './MobileBottomNav';
import { StorefrontFooter } from './StorefrontFooter';

/** Storefront layout shell wrapping shared desktop and mobile navigation chrome with announcement bar and footer */
export function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();
  const { cartCount } = useCart();
  const { wishlistCount } = useWishlist();

  const isAdminRoute = location.pathname.startsWith(ROUTES.ADMIN_OVERVIEW);

  const handleSearchSubmit = (query: string) => {
    if (!query) {
      navigate(ROUTES.PRODUCTS);
      return;
    }
    navigate(`${ROUTES.PRODUCTS}?search=${encodeURIComponent(query)}`);
  };

  return (
    <div className={`app-shell ${isAdminRoute ? 'admin-layout-shell' : ''}`}>
      {/* Top Announcement Bar */}
      <div className="announcement-bar" role="region" aria-label="Announcement">
        <span className="announcement-bar-main">
          ✨ Welcome to CHOCOCANDY ದಾವಣಗೆರೆ — Handcrafted Chocolates, Celebration Decor &amp; Bespoke Gifts!
        </span>
        <span className="announcement-bar-separator" aria-hidden="true">|</span>
        <span className="announcement-bar-sub">
          Enjoy express delivery &bull; <Link to={ROUTES.PRODUCTS}>Shop New Arrivals</Link>
        </span>
      </div>

      <DesktopNavbar
        onSearchSubmit={handleSearchSubmit}
        isAuthenticated={isAuthenticated}
        wishlistCount={wishlistCount}
        userRole={user?.role ?? null}
      />

      <MobileAppBar
        cartCount={cartCount}
        isAuthenticated={isAuthenticated}
        userRole={user?.role ?? null}
        onSearchSubmit={handleSearchSubmit}
        wishlistCount={wishlistCount}
      />

      <FloatingCartButton cartCount={cartCount} />

      <main className="app-main">
        <div className="app-container-fluid">
          <Outlet />
        </div>
      </main>

      <StorefrontFooter />

      <MobileBottomNav />
    </div>
  );
}
