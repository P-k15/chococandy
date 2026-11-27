import { useEffect } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ROUTE_CATALOG, ROUTES } from '@/config/routes';
import type { RouteMeta } from '@/types';

interface RoutePlaceholderProps {
  readonly routeMeta: RouteMeta;
}

/** Phase 1 route scaffold shell displaying route metadata and query/param diagnostics */
export function RoutePlaceholder({ routeMeta }: RoutePlaceholderProps) {
  const location = useLocation();
  const params = useParams();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    document.title = routeMeta.title;
  }, [routeMeta.title]);

  const queryEntries = Array.from(searchParams.entries());
  const paramEntries = Object.entries(params).filter(([, value]) => value !== undefined);

  const card = (
    <section className="scaffold-route-card" aria-labelledby="scaffold-route-heading">
      <div className="scaffold-route-pill">
        <i className="fas fa-layer-group" aria-hidden="true" />
        <span>Phase 1 Scaffold · {routeMeta.layout} layout</span>
      </div>

      <h1
        id="scaffold-route-heading"
        style={{ marginTop: '1rem', marginBottom: '0.5rem', color: 'var(--brand-purple)' }}
      >
        {routeMeta.title}
      </h1>
      <p style={{ marginTop: 0, color: 'var(--gray-600)' }}>{routeMeta.description}</p>

      <div className="scaffold-route-meta">
        <div>
          <strong>Current URL:</strong>{' '}
          <code>{location.pathname + location.search}</code>
        </div>
        <div>
          <strong>Canonical Path:</strong> <code>{routeMeta.path}</code>
        </div>
        {routeMeta.legacyPath ? (
          <div>
            <strong>Legacy PHP Path:</strong> <code>{routeMeta.legacyPath}</code>
          </div>
        ) : null}
        <div>
          <strong>Auth Required:</strong> {routeMeta.authRequired ? 'Yes (Phase 2/4)' : 'No'}
        </div>
        {paramEntries.length > 0 ? (
          <div>
            <strong>Route Params:</strong>{' '}
            <code>{paramEntries.map(([k, v]) => `${k}=${v}`).join(', ')}</code>
          </div>
        ) : null}
        {queryEntries.length > 0 ? (
          <div>
            <strong>Query Params:</strong>{' '}
            <code>{queryEntries.map(([k, v]) => `${k}=${v}`).join('&')}</code>
          </div>
        ) : null}
      </div>

      <div style={{ marginTop: '1.5rem' }}>
        <strong style={{ display: 'block', marginBottom: '0.6rem', fontSize: 'var(--font-size-sm)' }}>
          Configured Routes (Verification Links):
        </strong>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {ROUTE_CATALOG.map((entry) => {
            const sampleHref =
              entry.path === ROUTES.PRODUCT_DETAIL
                ? `${ROUTES.PRODUCT_DETAIL_BASE}/lavender-scented-tea-light-candles-pack-of-10`
                : entry.path;

            return (
              <Link
                key={entry.path}
                to={sampleHref}
                className={`btn ${entry.path === routeMeta.path ? 'btn-brand-gradient' : 'btn-outline-primary'}`}
                style={{ fontSize: 'var(--font-size-xs)', padding: '0.35rem 0.75rem' }}
              >
                {entry.path}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );

  if (routeMeta.layout === 'auth') {
    return <main className="auth-page-bg">{card}</main>;
  }

  if (routeMeta.layout === 'splash') {
    return <main className="splash-page-bg">{card}</main>;
  }

  return card;
}
