import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CartAddedModal,
  CategoryShelf,
  ProductCard,
  ToastNotice,
  type ToastNoticeData,
} from '@/components';
import { ROUTES } from '@/config/routes';
import { HOME_FEATURED_CATEGORY_IDS, MOBILE_FEATURED_CATEGORY_IDS } from '@/data';
import { catalogApi, isApiError } from '@/services/api';
import type { Category, Product } from '@/types';

/** Storefront homepage matching the rich, glossy festive Page 1 & 2 reference */
export function HomePage() {
  const navigate = useNavigate();
  const [mobileSearch, setMobileSearch] = useState('');
  const [categories, setCategories] = useState<readonly Category[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<readonly Product[]>([]);
  const [totalProductCount, setTotalProductCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [addedModalState, setAddedModalState] = useState<{
    readonly product: Product | null;
    readonly quantity: number;
  }>({ product: null, quantity: 0 });
  const [toast, setToast] = useState<ToastNoticeData | null>(null);

  useEffect(() => {
    document.title = 'CHOCOCANDY — Handcrafted Chocolates, Celebration Decor & Gifts';
  }, []);

  const loadHomeCatalog = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [loadedCategories, featuredPage, totalCatalogPage] = await Promise.all([
        catalogApi.listCategories({ parent: 'root' }),
        catalogApi.listProducts({ is_featured: true, page_size: 20 }),
        catalogApi.listProducts({ page_size: 1 }),
      ]);
      setCategories(loadedCategories);
      setFeaturedProducts(featuredPage.results);
      setTotalProductCount(totalCatalogPage.count);
    } catch (err) {
      setLoadError(
        isApiError(err) ? err.message : 'Unable to load storefront catalog right now.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHomeCatalog();
  }, [loadHomeCatalog]);

  const desktopCategories = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]));
    const preferred = HOME_FEATURED_CATEGORY_IDS
      .map((id) => byId.get(id))
      .filter((c): c is Category => c !== undefined);
    return preferred.length > 0 ? preferred : categories.slice(0, 8);
  }, [categories]);

  const mobileCategories = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]));
    const preferred = MOBILE_FEATURED_CATEGORY_IDS
      .map((id) => byId.get(id))
      .filter((c): c is Category => c !== undefined);
    return preferred.length > 0 ? preferred : categories.slice(0, 6);
  }, [categories]);

  const handleMobileSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = mobileSearch.trim();
    if (!trimmed) {
      navigate(ROUTES.PRODUCTS);
      return;
    }
    navigate(`${ROUTES.PRODUCTS}?search=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="home-page">
      <ToastNotice notice={toast} onDismiss={() => setToast(null)} />

      {/* Mobile Search Bar */}
      <section className="home-mobile-search" aria-label="Search CHOCOCANDY catalog">
        <form className="home-mobile-search-form" onSubmit={handleMobileSearchSubmit} role="search">
          <input
            type="text"
            className="home-mobile-search-input"
            placeholder="Search party supplies, chocolates, gifts..."
            aria-label="Search products on mobile"
            value={mobileSearch}
            onChange={(event) => setMobileSearch(event.target.value)}
          />
          <button type="submit" className="home-mobile-search-btn" aria-label="Search">
            <i className="fas fa-search" aria-hidden="true" />
          </button>
        </form>
      </section>

      {/* 1. Page 1 Festive Hero Showcase */}
      <section className="festive-hero-stage" aria-label="Festive Celebrations Hero Banner">
        <div className="festive-hero-content-container">
          <div className="festive-hero-text-col">
            {/* Prominent Welcoming Headline */}
            <h1 className="festive-hero-heading">
              <span className="festive-hero-welcome-wrap">
                <span className="festive-hero-emoji" aria-hidden="true">🎉</span>{' '}
                <span className="festive-text-gold">Namaste Davangere!</span>{' '}
                <span className="festive-hero-heart" aria-hidden="true">❤️</span>
              </span>
            </h1>

            {/* High-Emphasis Free Doorstep Delivery Card */}
            <div className="festive-hero-delivery-card" role="region" aria-label="Free Delivery Offer">
              <div className="festive-hero-delivery-banner">
                <span className="festive-hero-truck" aria-hidden="true">🚚</span>
                <span className="festive-hero-delivery-title">ENJOY FREE DOORSTEP DELIVERY!</span>
              </div>
              <p className="festive-hero-delivery-subtext">
                Shop for <strong className="festive-highlight-amount">₹399 or more</strong> and get your order delivered <strong className="festive-highlight-free">FREE</strong> to your doorstep!
              </p>
            </div>

            {/* Shopping Motto & Local Store Banner */}
            <div className="festive-hero-promo-details">
              <p className="festive-hero-motto">
                <span aria-hidden="true">🛍️</span> Shop More. Save More. Celebrate More!
              </p>
              <p className="festive-hero-store-badge">
                Only at Chococandy Davangere! <span aria-hidden="true">🎈</span>
              </p>
            </div>

            {/* Elegant Closing Brand Tagline */}
            <blockquote className="festive-hero-tagline">
              &ldquo;Premium Quality. Unbeatable Prices. Namma Davangere&rsquo;s Own Celebration Store!&rdquo;
            </blockquote>

            {/* Preserved Action Buttons */}
            <div className="festive-hero-cta-group">
              <Link to={ROUTES.PRODUCTS} className="btn btn-gold festive-hero-btn-primary">
                <i className="fas fa-shopping-bag" aria-hidden="true" />
                <span>Shop Celebration Decor</span>
              </Link>
              <Link to={`${ROUTES.EVENTS}?occasion=birthday`} className="btn btn-secondary festive-hero-btn-secondary">
                <i className="fas fa-calendar-alt" aria-hidden="true" />
                <span>Book Private Hall</span>
              </Link>
            </div>
          </div>
          <div className="festive-hero-visual-col">
            <img
              src="/assets/images/festive/hero_festive_ai.jpg"
              alt="CHOCOCANDY Luxury 3D Balloons and Celebration Decor"
              className="festive-hero-visual-img"
              loading="eager"
            />
          </div>
        </div>
      </section>

      {/* 2. Page 1 Private Hall Booking Section */}
      <section className="private-hall-section" aria-label="Private Hall Booking and Occasion Celebrations">
        <div className="private-hall-badge-wrapper">
          <div className="private-hall-divider-line" />
          <div className="private-hall-badge">
            <i className="fas fa-star" aria-hidden="true" />
            <span>Private Hall Booking</span>
            <i className="fas fa-star" aria-hidden="true" />
          </div>
          <div className="private-hall-divider-line" />
        </div>

        <div className="private-hall-grid">
          {/* Card 1: Birthday */}
          <Link
            to={`${ROUTES.EVENTS}?occasion=birthday`}
            className="private-hall-card"
            title="Book Birthday Celebrations"
          >
            <img
              src="/assets/images/festive/card_birthday_ai.jpg"
              alt="Birthday Celebration Styling"
              className="private-hall-card-img"
              loading="lazy"
            />
            <span className="private-hall-card-btn">Birthday</span>
          </Link>

          {/* Card 2: Bride to be */}
          <Link
            to={`${ROUTES.EVENTS}?occasion=bride-to-be`}
            className="private-hall-card"
            title="Book Bride to be Celebrations"
          >
            <img
              src="/assets/images/festive/card_bride_ai.jpg"
              alt="Bride to be Celebration Styling"
              className="private-hall-card-img"
              loading="lazy"
            />
            <span className="private-hall-card-btn">Bride to be</span>
          </Link>

          {/* Card 3: Anniversary */}
          <Link
            to={`${ROUTES.EVENTS}?occasion=anniversary`}
            className="private-hall-card"
            title="Book Anniversary Celebrations"
          >
            <img
              src="/assets/images/festive/card_anniversary_ai.jpg"
              alt="Anniversary Celebration Styling"
              className="private-hall-card-img"
              loading="lazy"
            />
            <span className="private-hall-card-btn">Anniversary</span>
          </Link>

          {/* Card 4: Baby Shower */}
          <Link
            to={`${ROUTES.EVENTS}?occasion=baby-shower`}
            className="private-hall-card"
            title="Book Baby Shower Celebrations"
          >
            <img
              src="/assets/images/festive/card_babyshower_ai.jpg"
              alt="Baby Shower Celebration Styling"
              className="private-hall-card-img"
              loading="lazy"
            />
            <span className="private-hall-card-btn">Baby Shower</span>
          </Link>
        </div>
      </section>

      {/* 3. Page 2 Shop by Category Shelf */}
      <div className="home-categories-desktop">
        <CategoryShelf
          categories={desktopCategories}
          heading="Shop by Category"
          showEventsTile
          showAllTile
          allTileMode="more"
        />
      </div>

      <div className="home-categories-mobile">
        <CategoryShelf
          categories={mobileCategories}
          heading="Shop by Category"
          showEventsTile
          showAllTile
          allTileMode="more"
        />
      </div>

      {loadError ? (
        <div
          className="alert alert-danger"
          role="alert"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            borderRadius: 'var(--radius-lg)',
            border: '1.5px solid var(--gold-border)',
          }}
        >
          <span>{loadError}</span>
          <button type="button" className="btn btn-outline-primary" onClick={() => void loadHomeCatalog()}>
            Retry
          </button>
        </div>
      ) : null}

      {/* 4. Page 2 Curated Selections & Featured Products Section */}
      <section id="featured-products" className="featured-section" aria-label="Featured Products">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1.5rem',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div>
            <span
              className="badge"
              style={{
                background: 'var(--brand-purple-light)',
                color: 'var(--brand-purple-vibrant)',
                fontWeight: 700,
                fontSize: '0.8rem',
                borderRadius: 'var(--radius-full)',
                padding: '0.35rem 0.95rem',
                border: '1px solid var(--brand-purple-border)',
                display: 'inline-block',
                marginBottom: '0.4rem',
              }}
            >
              Curated Selections
            </span>
            <h2
              style={{
                fontFamily: 'var(--font-family-display)',
                fontSize: '1.85rem',
                color: 'var(--text-cocoa)',
                fontWeight: 800,
                margin: 0,
                letterSpacing: '-0.01em',
              }}
            >
              Featured Products
            </h2>
          </div>

          <Link
            to={ROUTES.PRODUCTS}
            className="btn btn-outline-primary"
            style={{ fontSize: '0.88rem', padding: '0.5rem 1.4rem' }}
          >
            View Full Catalog{totalProductCount > 0 ? ` (${totalProductCount})` : ''}
          </Link>
        </div>

        {isLoading ? (
          <div
            className="card"
            style={{
              textAlign: 'center',
              padding: '3rem',
              color: 'var(--text-muted)',
              border: '1.5px solid var(--border-gold)',
            }}
          >
            <span className="spinner" style={{ marginRight: '0.5rem' }} /> Loading celebratory delights...
          </div>
        ) : featuredProducts.length === 0 ? (
          <div
            className="card"
            style={{
              textAlign: 'center',
              padding: '3rem',
              color: 'var(--text-muted)',
              border: '1.5px solid var(--border-gold)',
            }}
          >
            No featured products are currently listed.{' '}
            <Link to={ROUTES.PRODUCTS} style={{ color: 'var(--brand-purple-vibrant)', fontWeight: 700 }}>
              Browse full catalog
            </Link>.
          </div>
        ) : (
          <div className="featured-products-grid">
            {featuredProducts.map((product) => (
              <ProductCard
                key={product.backendId ?? product.slug}
                product={product}
                variant="home"
                onAddedToCart={(addedProduct, quantity) =>
                  setAddedModalState({ product: addedProduct, quantity })
                }
                onNotify={(notice) => setToast(notice)}
              />
            ))}
          </div>
        )}
      </section>

      <CartAddedModal
        isOpen={addedModalState.product !== null}
        product={addedModalState.product}
        quantity={addedModalState.quantity}
        onClose={() => setAddedModalState({ product: null, quantity: 0 })}
      />
    </div>
  );
}
