import { useEffect, useRef, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '@/config/routes';
import { useAuth } from '@/context';
import type { SessionFlash } from '@/types';

interface ProtectedRouteProps {
  readonly children: ReactNode;
}

const LOGIN_REQUIRED_FLASH: SessionFlash = {
  kind: 'danger',
  message: 'Please login to continue.',
};

/**
 * Auth route guard waiting for session restoration before rendering protected pages
 * or redirecting unauthenticated visitors to Login with "Please login to continue.".
 */
export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { isAuthenticated, isInitializing, checkProtectedRoute } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const wasAuthenticatedRef = useRef(isAuthenticated);

  useEffect(() => {
    if (isInitializing) {
      return;
    }

    const loggedOutJustNow = wasAuthenticatedRef.current && !isAuthenticated;
    wasAuthenticatedRef.current = isAuthenticated;

    if (!isAuthenticated) {
      if (loggedOutJustNow) {
        navigate(ROUTES.HOME, { replace: true });
        return;
      }

      checkProtectedRoute();
      navigate(ROUTES.LOGIN, {
        replace: true,
        state: {
          from: `${location.pathname}${location.search}`,
          flash: LOGIN_REQUIRED_FLASH,
        },
      });
    }
  }, [
    isAuthenticated,
    isInitializing,
    checkProtectedRoute,
    navigate,
    location.pathname,
    location.search,
  ]);

  if (isInitializing) {
    return (
      <section className="scaffold-route-card" style={{ textAlign: 'center' }} role="status">
        <i
          className="fas fa-spinner fa-spin"
          aria-hidden="true"
          style={{ fontSize: '2.25rem', color: 'var(--brand-purple)', marginBottom: '0.85rem' }}
        />
        <h1 style={{ margin: '0 0 0.5rem', fontSize: '1.2rem', color: 'var(--gray-900)' }}>
          Verifying Session
        </h1>
        <p style={{ margin: 0, color: 'var(--gray-600)' }}>
          Checking your authentication status...
        </p>
      </section>
    );
  }

  if (!isAuthenticated) {
    return (
      <section className="scaffold-route-card" style={{ textAlign: 'center' }} role="status">
        <i
          className="fas fa-lock"
          aria-hidden="true"
          style={{ fontSize: '2.5rem', color: 'var(--brand-purple)', marginBottom: '0.85rem' }}
        />
        <h1 style={{ margin: '0 0 0.5rem', fontSize: '1.25rem', color: 'var(--gray-900)' }}>
          Authentication Required
        </h1>
        <p style={{ margin: '0 0 1.25rem', color: 'var(--gray-600)' }}>
          Please login to continue.
        </p>
        <Link to={ROUTES.LOGIN} className="btn btn-brand-gradient">
          Go to Login
        </Link>
      </section>
    );
  }

  return <>{children}</>;
}
