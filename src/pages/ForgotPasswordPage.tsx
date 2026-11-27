import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ToastNotice, type ToastNoticeData } from '@/components';
import { ROUTES } from '@/config/routes';
import { useAuth } from '@/context';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Password recovery & reset page wired to:
 * - POST /api/auth/password/forgot/
 * - POST /api/auth/password/reset/
 */
export function ForgotPasswordPage() {
  const { forgotPassword, resetPassword } = useAuth();
  const [searchParams] = useSearchParams();
  const tokenFromQuery = searchParams.get('token') ?? '';

  const [mode, setMode] = useState<'request' | 'reset'>(() =>
    tokenFromQuery.trim().length > 0 ? 'reset' : 'request',
  );
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState(tokenFromQuery);
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Readonly<Record<string, string>>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [resetCompleted, setResetCompleted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastNoticeData | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    document.title = 'Forgot Password - CHOCOCANDY';
  }, []);

  useEffect(() => {
    if (tokenFromQuery.trim().length > 0) {
      setResetToken(tokenFromQuery);
      setMode('reset');
    }
  }, [tokenFromQuery]);

  const handleRequestSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    const cleanedEmail = email.trim();
    if (!cleanedEmail || !EMAIL_RE.test(cleanedEmail)) {
      setFieldErrors({ email: 'Please enter a valid registered email address.' });
      setToast({
        kind: 'danger',
        message: 'Please enter a valid registered email address.',
      });
      return;
    }

    setFieldErrors({});
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const result = await forgotPassword({ email: cleanedEmail });
      if (result.success) {
        setStatusMessage(result.message);
        setResetCompleted(false);
        setToast({
          kind: 'info',
          message: result.message,
        });
        return;
      }

      if (result.fieldErrors) {
        setFieldErrors(result.fieldErrors);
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

  const handleResetSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    const errors: Record<string, string> = {};
    const cleanedToken = resetToken.trim();
    if (!cleanedToken) {
      errors.token = 'Reset token is required.';
    }
    if (!newPassword) {
      errors.new_password = 'New password is required.';
    }
    if (!newPasswordConfirm) {
      errors.new_password_confirm = 'Please confirm your new password.';
    } else if (newPassword && newPassword !== newPasswordConfirm) {
      errors.new_password_confirm = 'Passwords do not match.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setToast({
        kind: 'danger',
        message: 'Please fix the highlighted reset fields.',
      });
      return;
    }

    setFieldErrors({});
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const result = await resetPassword({
        token: cleanedToken,
        new_password: newPassword,
        new_password_confirm: newPasswordConfirm,
      });
      if (result.success) {
        setNewPassword('');
        setNewPasswordConfirm('');
        setResetCompleted(true);
        setStatusMessage(result.message);
        setToast({
          kind: 'success',
          message: result.message,
        });
        return;
      }

      if (result.fieldErrors) {
        setFieldErrors(result.fieldErrors);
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

  return (
    <div className="auth-page-bg">
      <ToastNotice notice={toast} onDismiss={() => setToast(null)} />

      <div className="auth-card-wrapper">
        <div className="auth-login-card">
          <div style={{ textAlign: 'center' }}>
            <span className="auth-icon-circle" aria-hidden="true">
              <i className="fas fa-key" />
            </span>
            <h1 className="auth-heading">
              {mode === 'reset' ? 'Reset Password' : 'Forgot Password?'}
            </h1>
            <p className="auth-subheading">
              {mode === 'reset'
                ? 'Enter your reset token and choose a new password'
                : 'Enter your email address to request reset instructions'}
            </p>
          </div>

          {statusMessage ? (
            <div
              className={`alert alert-${resetCompleted ? 'success' : 'info'}`}
              role="status"
              style={{ marginTop: '1.25rem', fontSize: 'var(--font-size-sm)' }}
            >
              <div>{statusMessage}</div>
              {resetCompleted ? (
                <div style={{ marginTop: '0.5rem' }}>
                  <Link to={ROUTES.LOGIN} style={{ fontWeight: 700, color: 'inherit' }}>
                    Proceed to Login
                  </Link>
                </div>
              ) : null}
            </div>
          ) : null}

          {mode === 'request' ? (
            <form className="auth-form" onSubmit={(e) => void handleRequestSubmit(e)} noValidate>
              <div className="auth-input-group">
                <div className="auth-icon-input">
                  <i className="fas fa-envelope auth-input-icon" aria-hidden="true" />
                  <input
                    id="recoveryIdentifier"
                    type="email"
                    className="form-control"
                    placeholder="Email Address"
                    aria-label="Email Address"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </div>
                {fieldErrors.email ? <p className="auth-field-error">{fieldErrors.email}</p> : null}
              </div>

              <button type="submit" className="btn btn-auth-amber" disabled={isSubmitting}>
                <i className="fas fa-paper-plane" aria-hidden="true" />
                <span>{isSubmitting ? 'Sending...' : 'Request Password Reset'}</span>
              </button>
            </form>
          ) : (
            <form className="auth-form" onSubmit={(e) => void handleResetSubmit(e)} noValidate>
              <div className="auth-input-group">
                <input
                  id="resetToken"
                  type="text"
                  className="form-control"
                  placeholder="Reset Token *"
                  aria-label="Reset Token"
                  value={resetToken}
                  onChange={(event) => setResetToken(event.target.value)}
                  required
                />
                {fieldErrors.token ? <p className="auth-field-error">{fieldErrors.token}</p> : null}
              </div>

              <div className="auth-input-group">
                <div className="auth-icon-input">
                  <i className="fas fa-lock auth-input-icon" aria-hidden="true" />
                  <input
                    id="resetNewPassword"
                    type={showNewPassword ? 'text' : 'password'}
                    className="form-control has-password-toggle"
                    placeholder="New Password *"
                    aria-label="New Password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="auth-password-toggle"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    title={showNewPassword ? 'Hide password' : 'Show password'}
                  >
                    <i className={showNewPassword ? 'fas fa-eye-slash' : 'fas fa-eye'} aria-hidden="true" />
                  </button>
                </div>
                {fieldErrors.new_password ? (
                  <p className="auth-field-error">{fieldErrors.new_password}</p>
                ) : null}
              </div>

              <div className="auth-input-group">
                <div className="auth-icon-input">
                  <i className="fas fa-shield-alt auth-input-icon" aria-hidden="true" />
                  <input
                    id="resetConfirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    className="form-control has-password-toggle"
                    placeholder="Confirm New Password *"
                    aria-label="Confirm New Password"
                    value={newPasswordConfirm}
                    onChange={(event) => setNewPasswordConfirm(event.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="auth-password-toggle"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    title={showConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    <i className={showConfirmPassword ? 'fas fa-eye-slash' : 'fas fa-eye'} aria-hidden="true" />
                  </button>
                </div>
                {fieldErrors.new_password_confirm ? (
                  <p className="auth-field-error">{fieldErrors.new_password_confirm}</p>
                ) : null}
              </div>

              <button type="submit" className="btn btn-auth-amber" disabled={isSubmitting}>
                <i className="fas fa-check-circle" aria-hidden="true" />
                <span>{isSubmitting ? 'Updating Password...' : 'Reset Password'}</span>
              </button>
            </form>
          )}

          <div className="auth-links">
            <button
              type="button"
              className="auth-muted-link"
              onClick={() => {
                setFieldErrors({});
                setMode((prev) => (prev === 'request' ? 'reset' : 'request'));
              }}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#3b71ca',
                cursor: 'pointer',
                fontSize: 'inherit',
                fontWeight: 500,
              }}
            >
              {mode === 'request'
                ? 'Already have a reset token? Reset password'
                : 'Need a new token? Request password reset'}
            </button>
            <Link to={ROUTES.LOGIN}>Back to Login</Link>
            <span>
              Need a new account? <Link to={ROUTES.REGISTER}>Register</Link>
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
