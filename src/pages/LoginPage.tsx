import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ToastNotice, type ToastNoticeData } from '@/components';
import { ROUTES } from '@/config/routes';
import { useAuth } from '@/context';
import type { SessionFlash } from '@/types';

interface LoginLocationState {
  readonly from?: string;
  readonly flash?: SessionFlash;
}


function parseLoginLocationState(raw: unknown): LoginLocationState | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const from = typeof obj.from === 'string' ? obj.from : undefined;
  let flash: SessionFlash | undefined;
  if (obj.flash && typeof obj.flash === 'object') {
    const f = obj.flash as Record<string, unknown>;
    if (
      (f.kind === 'danger' || f.kind === 'success' || f.kind === 'warning' || f.kind === 'info') &&
      typeof f.message === 'string'
    ) {
      flash = { kind: f.kind, message: f.message };
    }
  }
  return { from, flash };
}

/**
 * Standalone centered gradient Login page connected to Django JWT login, logout,
 * session restoration, and inline /api/auth/me/ profile view/update controls.
 */
export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    isAuthenticated,
    isInitializing,
    user,
    flash,
    login,
    logout,
    refreshProfile,
    updateProfile,
    clearFlash,
  } = useAuth();

  const locationState = parseLoginLocationState(location.state);
  const activeFlash = flash ?? locationState?.flash ?? null;
  const redirectTarget = locationState?.from ?? ROUTES.HOME;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formErrors, setFormErrors] = useState<Readonly<Record<string, string>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [profilePicture, setProfilePicture] = useState('');
  const [profileErrors, setProfileErrors] = useState<Readonly<Record<string, string>>>({});
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isRefreshingProfile, setIsRefreshingProfile] = useState(false);

  const [toast, setToast] = useState<ToastNoticeData | null>(null);
  const submittingRef = useRef(false);
  const savingProfileRef = useRef(false);

  useEffect(() => {
    document.title = 'Login - CHOCOCANDY';
  }, []);

  useEffect(() => {
    if (user) {
      setFirstName(user.first_name);
      setLastName(user.last_name);
      setPhoneNumber(user.phone_number ?? '');
      setDateOfBirth(user.date_of_birth ?? '');
      setProfilePicture(user.profile_picture ?? '');
    }
  }, [user]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    const cleanedIdentifier = email.trim();
    const errors: Record<string, string> = {};
    if (!cleanedIdentifier) {
      errors.email = 'Please enter your email or username.';
    }
    if (!password) {
      errors.password = 'Please enter your password.';
    }
    if (errors.email || errors.password) {
      setFormErrors(errors);
      setToast({
        kind: 'danger',
        message: 'Please fill in all required login fields.',
      });
      return;
    }

    setFormErrors({});
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const result = await login({ email: cleanedIdentifier, password });
      if (result.success) {
        setPassword('');
        clearFlash();
        navigate(redirectTarget, { replace: true });
        return;
      }

      if (result.fieldErrors) {
        setFormErrors(result.fieldErrors);
      }
      setToast({
        kind: 'danger',
        message: result.message,
      });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (isLoggingOut) {
      return;
    }
    setIsLoggingOut(true);
    try {
      await logout();
      setIsProfileOpen(false);
      setToast({
        kind: 'info',
        message: 'You have been signed out.',
      });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleRefreshProfile = async () => {
    if (isRefreshingProfile) {
      return;
    }
    setIsRefreshingProfile(true);
    try {
      const result = await refreshProfile();
      setToast({
        kind: result.success ? 'info' : 'danger',
        message: result.success ? 'Profile synced from server.' : result.message,
      });
    } finally {
      setIsRefreshingProfile(false);
    }
  };

  const handleProfileSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingProfileRef.current) {
      return;
    }

    const nextErrors: Record<string, string> = {};
    if (!firstName.trim()) {
      nextErrors.first_name = 'First name cannot be empty.';
    }
    if (!lastName.trim()) {
      nextErrors.last_name = 'Last name cannot be empty.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setProfileErrors(nextErrors);
      setToast({
        kind: 'danger',
        message: 'Please enter both first and last name.',
      });
      return;
    }

    setProfileErrors({});
    savingProfileRef.current = true;
    setIsSavingProfile(true);
    try {
      const result = await updateProfile({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone_number: phoneNumber.trim() || null,
        date_of_birth: dateOfBirth.trim() || null,
        profile_picture: profilePicture.trim() || null,
      });

      if (result.success) {
        setToast({
          kind: 'success',
          message: result.message,
        });
        return;
      }

      if (result.fieldErrors) {
        setProfileErrors(result.fieldErrors);
      }
      setToast({
        kind: 'danger',
        message: result.message,
      });
    } finally {
      savingProfileRef.current = false;
      setIsSavingProfile(false);
    }
  };

  return (
    <div className="auth-page-bg">
      <ToastNotice notice={toast} onDismiss={() => setToast(null)} />

      <div className="auth-card-wrapper">
        <div className="auth-login-card">
          <div style={{ textAlign: 'center' }}>
            <span className="auth-icon-circle" aria-hidden="true">
              <i className="fas fa-user" />
            </span>
            <h1 className="auth-heading">Welcome Back</h1>
            <p className="auth-subheading">Login to your CHOCOCANDY account</p>
          </div>

          {activeFlash ? (
            <div
              className={`alert alert-${activeFlash.kind}`}
              role="alert"
              style={{
                marginTop: '1rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                padding: '0.7rem 0.9rem',
                fontSize: 'var(--font-size-sm)',
              }}
            >
              <span>{activeFlash.message}</span>
              <button
                type="button"
                aria-label="Dismiss alert"
                onClick={clearFlash}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'inherit',
                  cursor: 'pointer',
                }}
              >
                <i className="fas fa-times" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          {isInitializing ? (
            <div
              className="alert alert-info"
              role="status"
              style={{ marginTop: '1rem', fontSize: 'var(--font-size-sm)' }}
            >
              Restoring your signed-in session...
            </div>
          ) : null}

          {!isInitializing && isAuthenticated && user ? (
            <div
              className="alert alert-success"
              style={{ marginTop: '1rem', fontSize: 'var(--font-size-sm)' }}
            >
              <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>
                Signed in as {user.name || user.email}
              </div>
              <div style={{ marginBottom: '0.75rem', fontSize: 'var(--font-size-xs)' }}>
                {user.email}
                {user.phone_number ? ` · ${user.phone_number}` : ''}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                <Link to={ROUTES.ACCOUNT} className="btn btn-brand-gradient" style={{ fontSize: '0.75rem' }}>
                  My Account
                </Link>
                <Link to={ROUTES.ORDERS} className="btn btn-brand-gradient" style={{ fontSize: '0.75rem' }}>
                  My Orders
                </Link>
                <Link to={ROUTES.WISHLIST} className="btn btn-brand-gradient" style={{ fontSize: '0.75rem' }}>
                  Wishlist
                </Link>
                {user.role === 'staff' || user.role === 'admin' ? (
                  <Link to={ROUTES.ADMIN_OVERVIEW} className="btn btn-brand-gradient" style={{ fontSize: '0.75rem' }}>
                    Staff Console
                  </Link>
                ) : null}
                <Link to={ROUTES.EVENTS} className="btn btn-brand-gradient" style={{ fontSize: '0.75rem' }}>
                  Events
                </Link>
                <Link to={ROUTES.CHECKOUT} className="btn btn-brand-gradient" style={{ fontSize: '0.75rem' }}>
                  Checkout
                </Link>
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  style={{ fontSize: '0.75rem' }}
                  onClick={() => setIsProfileOpen((prev) => !prev)}
                >
                  {isProfileOpen ? 'Hide Profile' : 'Manage Profile'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  style={{ fontSize: '0.75rem' }}
                  disabled={isLoggingOut}
                  onClick={() => void handleLogout()}
                >
                  {isLoggingOut ? 'Signing out...' : 'Logout'}
                </button>
              </div>

              {isProfileOpen ? (
                <form
                  onSubmit={(e) => void handleProfileSave(e)}
                  noValidate
                  style={{
                    marginTop: '0.95rem',
                    paddingTop: '0.85rem',
                    borderTop: '1px solid rgba(0, 0, 0, 0.1)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.6rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 'var(--font-size-xs)' }}>Account Profile</strong>
                    <button
                      type="button"
                      className="btn btn-outline-primary"
                      style={{ fontSize: '0.7rem', padding: '0.2rem 0.55rem' }}
                      disabled={isRefreshingProfile}
                      onClick={() => void handleRefreshProfile()}
                    >
                      {isRefreshingProfile ? 'Syncing...' : 'Refresh'}
                    </button>
                  </div>

                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--gray-700)' }}>
                    Email: <strong>{user.email}</strong> ({user.role})
                  </div>

                  <div className="auth-input-group">
                    <input
                      id="profileFirstName"
                      type="text"
                      className="form-control"
                      placeholder="First Name *"
                      aria-label="Profile First Name"
                      value={firstName}
                      onChange={(event) => setFirstName(event.target.value)}
                      required
                    />
                    {profileErrors.first_name ? (
                      <p className="auth-field-error">{profileErrors.first_name}</p>
                    ) : null}
                  </div>

                  <div className="auth-input-group">
                    <input
                      id="profileLastName"
                      type="text"
                      className="form-control"
                      placeholder="Last Name *"
                      aria-label="Profile Last Name"
                      value={lastName}
                      onChange={(event) => setLastName(event.target.value)}
                      required
                    />
                    {profileErrors.last_name ? (
                      <p className="auth-field-error">{profileErrors.last_name}</p>
                    ) : null}
                  </div>

                  <div className="auth-input-group">
                    <input
                      id="profilePhone"
                      type="tel"
                      className="form-control"
                      placeholder="Phone Number (7-15 digits)"
                      aria-label="Profile Phone Number"
                      value={phoneNumber}
                      onChange={(event) => setPhoneNumber(event.target.value)}
                    />
                    {profileErrors.phone_number ? (
                      <p className="auth-field-error">{profileErrors.phone_number}</p>
                    ) : null}
                  </div>

                  <div className="auth-input-group">
                    <input
                      id="profileDob"
                      type="date"
                      className="form-control"
                      aria-label="Date of Birth"
                      value={dateOfBirth}
                      onChange={(event) => setDateOfBirth(event.target.value)}
                    />
                    {profileErrors.date_of_birth ? (
                      <p className="auth-field-error">{profileErrors.date_of_birth}</p>
                    ) : null}
                  </div>

                  <div className="auth-input-group">
                    <input
                      id="profilePictureUrl"
                      type="url"
                      className="form-control"
                      placeholder="Profile Picture URL (optional)"
                      aria-label="Profile Picture URL"
                      value={profilePicture}
                      onChange={(event) => setProfilePicture(event.target.value)}
                    />
                    {profileErrors.profile_picture ? (
                      <p className="auth-field-error">{profileErrors.profile_picture}</p>
                    ) : null}
                  </div>

                  <button
                    type="submit"
                    className="btn btn-auth-amber"
                    style={{ fontSize: '0.75rem', padding: '0.5rem 0.75rem' }}
                    disabled={isSavingProfile}
                  >
                    {isSavingProfile ? 'Saving Profile...' : 'Save Profile'}
                  </button>
                </form>
              ) : null}
            </div>
          ) : null}

          <form className="auth-form" onSubmit={(e) => void handleSubmit(e)} noValidate>
            <div className="auth-input-group">
              <div className="auth-icon-input">
                <i className="fas fa-user-circle auth-input-icon" aria-hidden="true" />
                <input
                  id="loginEmail"
                  type="text"
                  className="form-control"
                  placeholder="Email address or Username"
                  aria-label="Email address or Username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck="false"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
              {formErrors.email ? <p className="auth-field-error">{formErrors.email}</p> : null}
            </div>

            <div className="auth-input-group">
              <div className="auth-icon-input">
                <i className="fas fa-lock auth-input-icon" aria-hidden="true" />
                <input
                  id="loginPassword"
                  type={showPassword ? 'text' : 'password'}
                  className="form-control has-password-toggle"
                  placeholder="Password"
                  aria-label="Password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  <i className={showPassword ? 'fas fa-eye-slash' : 'fas fa-eye'} aria-hidden="true" />
                </button>
              </div>
              {formErrors.password ? <p className="auth-field-error">{formErrors.password}</p> : null}
            </div>

            <button type="submit" className="btn btn-auth-amber" disabled={isSubmitting}>
              {isSubmitting ? (
                <span className="spinner" aria-hidden="true" />
              ) : (
                <i className="fas fa-sign-in-alt" aria-hidden="true" />
              )}
              <span>{isSubmitting ? 'Signing in...' : 'Login'}</span>
            </button>
          </form>

          <div className="auth-links">
            <Link to={ROUTES.FORGOT_PASSWORD} className="auth-muted-link">
              Forgot Password?
            </Link>
            <span>
              Don&apos;t have an account?{' '}
              <Link to={ROUTES.REGISTER} className="auth-link-register">
                Register
              </Link>
            </span>
          </div>
        </div>

        <Link to={ROUTES.HOME} className="auth-back-home">
          <i className="fas fa-arrow-left" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>
      </div>
    </div>
  );
}
