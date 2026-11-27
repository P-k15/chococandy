import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CartAddedModal,
  CategoryShelf,
  ProductCard,
  ToastNotice,
  type ToastNoticeData,
} from '@/components';
import { ROUTES } from '@/config/routes';
import { catalogApi, isApiError } from '@/services/api';
import type { Category, Product } from '@/types';

const PAGE_SIZE = 20;

function parsePositiveInt(raw: string | null): number | undefined {
  if (!raw) {
    return undefined;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

/**
 * Searchable, filterable, paginated catalog page backed by live Django
 * `/api/categories/` and `/api/products/` APIs.
 */
export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCategoryId = parsePositiveInt(searchParams.get('category_id'));
  const activeCategorySlugParam = searchParams.get('category')?.trim() || undefined;
  const activeSearch = (searchParams.get('search') ?? searchParams.get('q') ?? '').trim();
  const activeMinPrice = searchParams.get('min_price')?.trim() ?? '';
  const activeMaxPrice = searchParams.get('max_price')?.trim() ?? '';
  const activeInStock = searchParams.get('in_stock') === 'true';
  const activeFeatured = searchParams.get('featured') === 'true';
  const activeOrdering = searchParams.get('ordering')?.trim() ?? '';
  const activePage = parsePositiveInt(searchParams.get('page')) ?? 1;

  const [searchInput, setSearchInput] = useState(activeSearch);
  const [minPriceInput, setMinPriceInput] = useState(activeMinPrice);
  const [maxPriceInput, setMaxPriceInput] = useState(activeMaxPrice);

  const [categories, setCategories] = useState<readonly Category[]>([]);
  const [products, setProducts] = useState<readonly Product[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalCatalogCount, setTotalCatalogCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showMobileFilters, setShowMobileFilters] = useState<boolean>(false);

  const [addedModalState, setAddedModalState] = useState<{
    readonly product: Product | null;
    readonly quantity: number;
  }>({ product: null, quantity: 0 });
  const [toast, setToast] = useState<ToastNoticeData | null>(null);

  useEffect(() => {
    setSearchInput(activeSearch);
  }, [activeSearch]);

  useEffect(() => {
    setMinPriceInput(activeMinPrice);
  }, [activeMinPrice]);

  useEffect(() => {
    setMaxPriceInput(activeMaxPrice);
  }, [activeMaxPrice]);

  useEffect(() => {
    let active = true;
    Promise.all([
      catalogApi.listCategories(),
      catalogApi.listProducts({ page_size: 1 }),
    ])
      .then(([cats, countRes]) => {
        if (!active) return;
        setCategories(cats);
        setTotalCatalogCount(countRes.count);
      })
      .catch(() => {
        // Non-fatal: product fetch reports detailed load errors if backend unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  const activeCategory = categories.find(
    (c) =>
      (activeCategoryId !== undefined && c.id === activeCategoryId) ||
      (activeCategorySlugParam !== undefined &&
        (c.slug === activeCategorySlugParam || String(c.id) === activeCategorySlugParam)),
  );

  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await catalogApi.listProducts({
        page: activePage,
        page_size: PAGE_SIZE,
        search: activeSearch || undefined,
        category_id: activeCategoryId,
        category: activeCategoryId === undefined ? activeCategorySlugParam : undefined,
        min_price: activeMinPrice || undefined,
        max_price: activeMaxPrice || undefined,
        is_available: activeInStock ? true : undefined,
        is_featured: activeFeatured ? true : undefined,
        ordering: activeOrdering || undefined,
      });
      setProducts(response.results);
      setTotalCount(response.count);
      setTotalPages(Math.max(1, response.totalPages));
    } catch (err) {
      setLoadError(
        isApiError(err) ? err.message : 'Unable to load products from the catalog server.',
      );
      setProducts([]);
      setTotalCount(0);
    } finally {
      setIsLoading(false);
    }
  }, [
    activePage,
    activeSearch,
    activeCategoryId,
    activeCategorySlugParam,
    activeMinPrice,
    activeMaxPrice,
    activeInStock,
    activeFeatured,
    activeOrdering,
  ]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    if (activeCategory) {
      document.title = `${activeCategory.name} - Products - CHOCOCANDY`;
    } else if (activeSearch) {
      document.title = `Search: ${activeSearch} - Products - CHOCOCANDY`;
    } else {
      document.title = 'Products - CHOCOCANDY';
    }
  }, [activeCategory, activeSearch]);

  const updateSearchParams = (updater: (next: URLSearchParams) => void) => {
    const nextParams = new URLSearchParams(searchParams);
    updater(nextParams);
    setSearchParams(nextParams);
  };

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = searchInput.trim();
    updateSearchParams((next) => {
      if (trimmed) {
        next.set('search', trimmed);
      } else {
        next.delete('search');
      }
      next.delete('q');
      next.delete('page');
    });
  };

  const handlePriceFilterSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    updateSearchParams((next) => {
      if (minPriceInput.trim()) next.set('min_price', minPriceInput.trim());
      else next.delete('min_price');
      if (maxPriceInput.trim()) next.set('max_price', maxPriceInput.trim());
      else next.delete('max_price');
      next.delete('page');
    });
  };

  const buildCategoryHref = (categoryId: number | null): string => {
    const nextParams = new URLSearchParams();
    if (categoryId !== null) {
      nextParams.set('category_id', String(categoryId));
    }
    if (activeSearch) nextParams.set('search', activeSearch);
    if (activeMinPrice) nextParams.set('min_price', activeMinPrice);
    if (activeMaxPrice) nextParams.set('max_price', activeMaxPrice);
    if (activeInStock) nextParams.set('in_stock', 'true');
    if (activeOrdering) nextParams.set('ordering', activeOrdering);
    const qs = nextParams.toString();
    return qs ? `${ROUTES.PRODUCTS}?${qs}` : ROUTES.PRODUCTS;
  };

  const clearAllFilters = () => {
    setSearchInput('');
    setMinPriceInput('');
    setMaxPriceInput('');
    setSearchParams(new URLSearchParams());
  };

  const hasAnyFilter =
    activeCategoryId !== undefined ||
    activeCategorySlugParam !== undefined ||
    Boolean(activeSearch) ||
    Boolean(activeMinPrice) ||
    Boolean(activeMaxPrice) ||
    activeInStock ||
    activeFeatured ||
    Boolean(activeOrdering);

  const headingContext = activeCategory
    ? activeCategory.name
    : activeSearch
      ? `"${activeSearch}"`
      : 'All Celebrations';

  return (
    <div className="products-page-surface">
      <ToastNotice notice={toast} onDismiss={() => setToast(null)} />

      <h1 className="products-page-title">Products for {headingContext}</h1>

      {/* Mobile Category Shelf + Mobile Search & Filters (hidden >= 769px) */}
      <div className="products-mobile-filters">
        <div className="products-mobile-search-card">
          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.5rem' }} role="search">
            <input
              type="text"
              className="form-control"
              placeholder="Search products..."
              aria-label="Search products mobile"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
            <button type="submit" className="btn products-search-btn" style={{ width: 'auto' }}>
              Search
            </button>
          </form>

          <button
            type="button"
            className="btn btn-outline-primary"
            style={{ width: '100%', fontSize: '0.82rem', marginTop: '0.5rem' }}
            onClick={() => setShowMobileFilters((prev) => !prev)}
            aria-expanded={showMobileFilters}
          >
            <i className="fas fa-sliders-h" aria-hidden="true" style={{ marginRight: '0.35rem' }} />
            <span>{showMobileFilters ? 'Hide Filters' : 'Price & In-Stock Filters'}</span>
          </button>

          {showMobileFilters ? (
            <form onSubmit={handlePriceFilterSubmit} className="products-filter-form" style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border-subtle)' }}>
              <div className="products-price-inputs-grid">
                <input
                  type="number"
                  min="0"
                  step="1"
                  className="form-control products-price-input"
                  placeholder="Min ₹"
                  aria-label="Minimum price mobile"
                  value={minPriceInput}
                  onChange={(event) => setMinPriceInput(event.target.value)}
                />
                <input
                  type="number"
                  min="0"
                  step="1"
                  className="form-control products-price-input"
                  placeholder="Max ₹"
                  aria-label="Maximum price mobile"
                  value={maxPriceInput}
                  onChange={(event) => setMaxPriceInput(event.target.value)}
                />
              </div>
              <label className="products-filter-checkbox-label">
                <input
                  type="checkbox"
                  checked={activeInStock}
                  onChange={(event) =>
                    updateSearchParams((next) => {
                      if (event.target.checked) next.set('in_stock', 'true');
                      else next.delete('in_stock');
                      next.delete('page');
                    })
                  }
                />
                <span>In stock only</span>
              </label>
              <button type="submit" className="btn btn-primary products-filter-submit-btn">
                Apply Filters
              </button>
            </form>
          ) : null}
        </div>

        <CategoryShelf
          categories={categories}
          activeCategoryId={activeCategory?.id ?? activeCategoryId ?? null}
          heading="Browse Categories"
          showEventsTile={false}
          showAllTile
          allTileMode="all"
        />
      </div>

      <div className="products-layout">
        {/* Desktop Sidebar */}
        <aside className="products-sidebar" aria-label="Catalog filters">
          <div className="products-sidebar-card products-search-card">
            <form
              onSubmit={handleSearchSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}
              role="search"
            >
              <input
                type="text"
                className="form-control"
                placeholder="Search..."
                aria-label="Search catalog products"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
              <button type="submit" className="btn products-search-btn">
                <i className="fas fa-search" aria-hidden="true" />
                <span>Search</span>
              </button>
            </form>
          </div>

          <div className="products-sidebar-card products-filter-card">
            <div className="products-filter-title">
              Filter &amp; Price Range
            </div>
            <form onSubmit={handlePriceFilterSubmit} className="products-filter-form">
              <div className="products-price-inputs-grid">
                <input
                  type="number"
                  min="0"
                  step="1"
                  className="form-control products-price-input"
                  placeholder="Min ₹"
                  aria-label="Minimum price"
                  value={minPriceInput}
                  onChange={(event) => setMinPriceInput(event.target.value)}
                />
                <input
                  type="number"
                  min="0"
                  step="1"
                  className="form-control products-price-input"
                  placeholder="Max ₹"
                  aria-label="Maximum price"
                  value={maxPriceInput}
                  onChange={(event) => setMaxPriceInput(event.target.value)}
                />
              </div>
              <label className="products-filter-checkbox-label">
                <input
                  type="checkbox"
                  checked={activeInStock}
                  onChange={(event) =>
                    updateSearchParams((next) => {
                      if (event.target.checked) next.set('in_stock', 'true');
                      else next.delete('in_stock');
                      next.delete('page');
                    })
                  }
                />
                <span>In stock only</span>
              </label>
              <button type="submit" className="btn btn-outline-primary products-filter-submit-btn">
                Apply Filters
              </button>
            </form>
          </div>

          <div className="products-sidebar-card">
            <div className="products-categories-header">Categories</div>
            <ul className="products-category-list">
              <li className="products-category-item">
                <Link
                  to={buildCategoryHref(null)}
                  className={`products-category-link${
                    activeCategoryId === undefined && activeCategorySlugParam === undefined
                      ? ' products-category-link--active'
                      : ''
                  }`}
                >
                  <span>All</span>
                  <span className="products-category-count">
                    {totalCatalogCount > 0 ? totalCatalogCount : totalCount}
                  </span>
                </Link>
              </li>

              {categories.map((category) => {
                const isActive =
                  activeCategory?.id === category.id || activeCategoryId === category.id;
                return (
                  <li key={category.id} className="products-category-item">
                    <Link
                      to={buildCategoryHref(category.id)}
                      className={`products-category-link${
                        isActive ? ' products-category-link--active' : ''
                      }`}
                    >
                      <span>{category.name}</span>
                      <span className="products-category-count">{category.itemCount}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>

        {/* Product Grid */}
        <section aria-label="Product results">
          <div className="products-results-bar" style={{ gap: '0.75rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--gray-700)', fontWeight: 600 }}>
              Showing {products.length} of {totalCount}{' '}
              {totalCount === 1 ? 'product' : 'products'}
              {activeCategory ? ` in ${activeCategory.name}` : ''}
              {activeSearch ? ` matching "${activeSearch}"` : ''}
            </span>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <select
                aria-label="Sort products"
                className="form-control"
                style={{ width: 'auto', minWidth: '170px', fontSize: '0.82rem' }}
                value={activeOrdering}
                onChange={(event) =>
                  updateSearchParams((next) => {
                    if (event.target.value) next.set('ordering', event.target.value);
                    else next.delete('ordering');
                    next.delete('page');
                  })
                }
              >
                <option value="">Sort: Default</option>
                <option value="price">Price: Low to High</option>
                <option value="-price">Price: High to Low</option>
                <option value="name">Name: A to Z</option>
                <option value="-name">Name: Z to A</option>
                <option value="newest">Newest First</option>
              </select>

              {hasAnyFilter ? (
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  style={{ fontSize: 'var(--font-size-xs)', padding: '0.35rem 0.75rem' }}
                  onClick={clearAllFilters}
                >
                  <i className="fas fa-times" aria-hidden="true" />
                  <span>Clear Filters</span>
                </button>
              ) : null}
            </div>
          </div>

          {loadError ? (
            <div className="products-empty-card" role="alert">
              <i
                className="fas fa-exclamation-triangle"
                aria-hidden="true"
                style={{ fontSize: '2.5rem', color: '#dc2626', marginBottom: '0.75rem' }}
              />
              <h2 style={{ margin: '0 0 0.4rem', fontSize: '1.15rem', color: 'var(--gray-900)' }}>
                Unable to load catalog
              </h2>
              <p style={{ margin: '0 0 1.25rem', color: 'var(--gray-600)', fontSize: 'var(--font-size-sm)' }}>
                {loadError}
              </p>
              <button type="button" className="btn btn-brand-gradient" onClick={() => void loadProducts()}>
                Retry
              </button>
            </div>
          ) : isLoading ? (
            <div className="products-empty-card" aria-busy="true">
              <p style={{ margin: 0, color: 'var(--gray-600)', fontWeight: 600 }}>
                Loading products from catalog...
              </p>
            </div>
          ) : products.length > 0 ? (
            <>
              <div className="products-grid">
                {products.map((product) => (
                  <ProductCard
                    key={product.backendId ?? product.slug}
                    product={product}
                    variant="catalog"
                    onAddedToCart={(addedProduct, quantity) =>
                      setAddedModalState({ product: addedProduct, quantity })
                    }
                    onNotify={(notice) => setToast(notice)}
                  />
                ))}
              </div>

              {totalPages > 1 ? (
                <nav
                  aria-label="Catalog pagination"
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: '0.75rem',
                    marginTop: '1.5rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    disabled={activePage <= 1}
                    onClick={() =>
                      updateSearchParams((next) => {
                        if (activePage - 1 <= 1) next.delete('page');
                        else next.set('page', String(activePage - 1));
                      })
                    }
                  >
                    Previous
                  </button>
                  <span style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600, color: 'var(--gray-700)' }}>
                    Page {activePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    disabled={activePage >= totalPages}
                    onClick={() =>
                      updateSearchParams((next) => {
                        next.set('page', String(activePage + 1));
                      })
                    }
                  >
                    Next
                  </button>
                </nav>
              ) : null}
            </>
          ) : (
            <div className="products-empty-card">
              <i
                className="fas fa-box-open"
                aria-hidden="true"
                style={{ fontSize: '2.75rem', color: 'var(--brand-purple)', marginBottom: '0.75rem' }}
              />
              <h2 style={{ margin: '0 0 0.4rem', fontSize: '1.2rem', color: 'var(--gray-900)' }}>
                No products found
              </h2>
              <p style={{ margin: '0 0 1.25rem', color: 'var(--gray-600)', fontSize: 'var(--font-size-sm)' }}>
                {activeCategory && activeCategory.itemCount === 0
                  ? `"${activeCategory.name}" currently has 0 products listed.`
                  : 'Try clearing or adjusting your category, price, and search filters.'}
              </p>
              <button type="button" className="btn btn-brand-gradient" onClick={clearAllFilters}>
                Show All{totalCatalogCount > 0 ? ` ${totalCatalogCount}` : ''} Products
              </button>
            </div>
          )}
        </section>
      </div>

      <CartAddedModal
        isOpen={addedModalState.product !== null}
        product={addedModalState.product}
        quantity={addedModalState.quantity}
        onClose={() => setAddedModalState({ product: null, quantity: 0 })}
      />
    </div>
  );
}
