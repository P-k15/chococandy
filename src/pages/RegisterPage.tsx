import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ToastNotice, type ToastNoticeData } from '@/components';
import { ROUTES } from '@/config/routes';
import { useAuth } from '@/context';

interface RegisterErrors {
  first_name?: string;
  last_name?: string;
  email?: string;
  phone_number?: string;
  password?: string;
  password_confirm?: string;
  date_of_birth?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?\d{7,15}$/;

/**
 * Standalone 2-column customer registration page aligned with Django POST /api/auth/register/.
 */
export function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastNoticeData | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    document.title = 'Register - CHOCOCANDY';
  }, []);

  const validate = (): RegisterErrors => {
    const next: RegisterErrors = {};
    if (!firstName.trim()) {
      next.first_name = 'First name is required.';
    }
    if (!lastName.trim()) {
      next.last_name = 'Last name is required.';
    }
    const cleanedEmail = email.trim();
    if (!cleanedEmail || !EMAIL_RE.test(cleanedEmail)) {
      next.email = 'Please enter a valid email address.';
    }
    const compactPhone = phoneNumber.replace(/[\s\-()]/g, '').trim();
    if (!compactPhone || !PHONE_RE.test(compactPhone)) {
      next.phone_number = 'Enter a valid phone number containing 7 to 15 digits.';
    }
    if (!password) {
      next.password = 'Password is required.';
    }
    if (!passwordConfirm) {
      next.password_confirm = 'Please confirm your password.';
    } else if (password && password !== passwordConfirm) {
      next.password_confirm = 'Passwords do not match.';
    }
    return next;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors({ ...validationErrors });
      setToast({
        kind: 'danger',
        message: 'Please fix the highlighted fields before registering.',
      });
      return;
    }

    setErrors({});
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const result = await register({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
        phone_number: phoneNumber.trim(),
        password,
        password_confirm: passwordConfirm,
        date_of_birth: dateOfBirth.trim() || null,
      });

      if (result.success) {
        setPassword('');
        setPasswordConfirm('');
        navigate(ROUTES.HOME, { replace: true });
        return;
      }

      if (result.fieldErrors) {
        setErrors(result.fieldErrors);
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
        <div className="auth-register-card">
          <div className="auth-register-header">
            <div className="auth-register-icon" aria-hidden="true">
              <i className="fas fa-user-plus" />
            </div>
            <h1 className="auth-heading">Create Account</h1>
            <p className="auth-subheading">Join CHOCOCANDY for exclusive offers</p>
          </div>

          <div className="auth-register-body">
            <form
              onSubmit={(e) => void handleSubmit(e)}
              noValidate
              style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
            >
              <div className="register-grid">
                <div className="auth-input-group">
                  <input
                    id="regFirstName"
                    type="text"
                    className="form-control"
                    placeholder="First Name *"
                    aria-label="First Name"
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                    required
                  />
                  {errors.first_name ? <p className="auth-field-error">{errors.first_name}</p> : null}
                </div>

                <div className="auth-input-group">
                  <input
                    id="regLastName"
                    type="text"
                    className="form-control"
                    placeholder="Last Name *"
                    aria-label="Last Name"
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                    required
                  />
                  {errors.last_name ? <p className="auth-field-error">{errors.last_name}</p> : null}
                </div>

                <div className="auth-input-group">
                  <input
                    id="regEmail"
                    type="email"
                    className="form-control"
                    placeholder="Email *"
                    aria-label="Email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                  {errors.email ? <p className="auth-field-error">{errors.email}</p> : null}
                </div>

                <div className="auth-input-group">
                  <input
                    id="regPhone"
                    type="tel"
                    className="form-control"
                    placeholder="Phone Number *"
                    aria-label="Phone Number"
                    value={phoneNumber}
                    onChange={(event) => setPhoneNumber(event.target.value)}
                    required
                  />
                  {errors.phone_number ? <p className="auth-field-error">{errors.phone_number}</p> : null}
                </div>

                <div className="auth-input-group">
                  <div className="auth-icon-input">
                    <i className="fas fa-lock auth-input-icon" aria-hidden="true" />
                    <input
                      id="regPassword"
                      type={showPassword ? 'text' : 'password'}
                      className="form-control has-password-toggle"
                      placeholder="Password *"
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
                  {errors.password ? <p className="auth-field-error">{errors.password}</p> : null}
                </div>

                <div className="auth-input-group">
                  <div className="auth-icon-input">
                    <i className="fas fa-shield-alt auth-input-icon" aria-hidden="true" />
                    <input
                      id="regPasswordConfirm"
                      type={showPasswordConfirm ? 'text' : 'password'}
                      className="form-control has-password-toggle"
                      placeholder="Confirm Password *"
                      aria-label="Confirm Password"
                      value={passwordConfirm}
                      onChange={(event) => setPasswordConfirm(event.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="auth-password-toggle"
                      onClick={() => setShowPasswordConfirm((prev) => !prev)}
                      aria-label={showPasswordConfirm ? 'Hide password' : 'Show password'}
                      title={showPasswordConfirm ? 'Hide password' : 'Show password'}
                    >
                      <i className={showPasswordConfirm ? 'fas fa-eye-slash' : 'fas fa-eye'} aria-hidden="true" />
                    </button>
                  </div>
                  {errors.password_confirm ? (
                    <p className="auth-field-error">{errors.password_confirm}</p>
                  ) : null}
                </div>

                <div className="auth-input-group register-field-full">
                  <input
                    id="regDateOfBirth"
                    type="date"
                    className="form-control"
                    aria-label="Date of Birth"
                    value={dateOfBirth}
                    onChange={(event) => setDateOfBirth(event.target.value)}
                  />
                  {errors.date_of_birth ? (
                    <p className="auth-field-error">{errors.date_of_birth}</p>
                  ) : null}
                </div>
              </div>

              <button type="submit" className="btn btn-register-gradient" disabled={isSubmitting}>
                {isSubmitting ? (
                  <span className="spinner" aria-hidden="true" />
                ) : (
                  <i className="fas fa-user-plus" aria-hidden="true" />
                )}
                <span>{isSubmitting ? 'Creating Account...' : 'Register'}</span>
              </button>
            </form>

            <div className="auth-links">
              <span>
                Already have an account?{' '}
                <Link to={ROUTES.LOGIN} className="auth-link-signin">
                  Sign In
                </Link>
              </span>
            </div>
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
