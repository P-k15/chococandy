import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/config/routes';

/** Fallback 404 page inside the storefront shell */
export function NotFoundPage() {
  useEffect(() => {
    document.title = 'Page Not Found - CHOCOCANDY';
  }, []);

  return (
    <section className="scaffold-route-card" style={{ textAlign: 'center' }}>
      <i
        className="fas fa-compass"
        aria-hidden="true"
        style={{ fontSize: '3rem', color: 'var(--brand-purple)', marginBottom: '1rem' }}
      />
      <h1 style={{ margin: '0 0 0.5rem', color: 'var(--gray-900)' }}>404 — Page Not Found</h1>
      <p style={{ color: 'var(--gray-600)', marginBottom: '1.5rem' }}>
        The requested route does not match any CHOCOCANDY storefront page.
      </p>
      <Link to={ROUTES.HOME} className="btn btn-brand-gradient">
        <i className="fas fa-home" aria-hidden="true" />
        <span>Back to Home</span>
      </Link>
    </section>
  );
}
