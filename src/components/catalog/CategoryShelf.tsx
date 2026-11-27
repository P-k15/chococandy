import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/config/routes';
import { CATEGORIES } from '@/data';
import type { Category } from '@/types';
import { AssetImage } from '../common/AssetImage';

interface CategoryShelfProps {
  readonly categories?: readonly Category[];
  readonly activeCategoryId?: number | null;
  readonly heading?: string;
  readonly showEventsTile?: boolean;
  readonly showAllTile?: boolean;
  readonly allTileMode?: 'more' | 'all';
}

/** Horizontal scrollable category strip linking to filtered catalog routes */
export function CategoryShelf({
  categories = CATEGORIES,
  activeCategoryId = null,
  heading = 'Shop by Category',
  showEventsTile = true,
  showAllTile = true,
  allTileMode = 'more',
}: CategoryShelfProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);

  const scrollTrack = (direction: -1 | 1) => {
    trackRef.current?.scrollBy({ left: direction * 320, behavior: 'smooth' });
  };

  return (
    <section className="category-shelf-wrapper" aria-label={heading}>
      <div className="category-shelf-header">
        <h2 className="category-shelf-heading">
          <i className="fas fa-th-large" aria-hidden="true" />
          <span>{heading}</span>
        </h2>

        <div className="category-shelf-scroll-controls">
          <button
            type="button"
            className="category-shelf-scroll-btn"
            aria-label="Scroll categories left"
            onClick={() => scrollTrack(-1)}
          >
            <i className="fas fa-chevron-left" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="category-shelf-scroll-btn"
            aria-label="Scroll categories right"
            onClick={() => scrollTrack(1)}
          >
            <i className="fas fa-chevron-right" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div ref={trackRef} className="category-shelf-track" role="list">
        {showEventsTile ? (
          <Link to={ROUTES.EVENTS} className="category-shelf-item" role="listitem">
            <div className="category-shelf-circle category-shelf-circle--events">
              <i className="fas fa-glass-cheers" aria-hidden="true" />
            </div>
            <span className="category-shelf-name">Events</span>
            <span className="category-shelf-count">Book Now</span>
          </Link>
        ) : null}

        {showAllTile && allTileMode === 'all' ? (
          <Link to={ROUTES.PRODUCTS} className="category-shelf-item" role="listitem">
            <div
              className={`category-shelf-circle category-shelf-circle--tinted${
                activeCategoryId === null ? ' category-shelf-circle--active' : ''
              }`}
            >
              <i className="fas fa-border-all" aria-hidden="true" />
            </div>
            <span className="category-shelf-name">All</span>
            <span className="category-shelf-count">View all</span>
          </Link>
        ) : null}

        {categories.map((category) => {
          const isActive = activeCategoryId === category.id;
          return (
            <Link
              key={category.id}
              to={`${ROUTES.PRODUCTS}?category_id=${category.id}`}
              className="category-shelf-item"
              role="listitem"
            >
              <div
                className={`category-shelf-circle${
                  category.imagePath ? '' : ' category-shelf-circle--tinted'
                }${isActive ? ' category-shelf-circle--active' : ''}`}
              >
                {category.imagePath ? (
                  <AssetImage
                    localPath={category.imagePath}
                    alt={category.name}
                    className="category-shelf-img"
                    fallbackLabel=""
                    fallbackIconClass="fas fa-tags"
                  />
                ) : (
                  <i className="fas fa-tags" aria-hidden="true" />
                )}
              </div>
              <span className="category-shelf-name">{category.name}</span>
              <span className="category-shelf-count">{category.itemCount} items</span>
            </Link>
          );
        })}

        {showAllTile && allTileMode === 'more' ? (
          <Link to={ROUTES.PRODUCTS} className="category-shelf-item" role="listitem">
            <div className="category-shelf-circle category-shelf-circle--tinted">
              <i className="fas fa-ellipsis-h" aria-hidden="true" />
            </div>
            <span className="category-shelf-name">More</span>
            <span className="category-shelf-count">View all</span>
          </Link>
        ) : null}
      </div>
    </section>
  );
}
