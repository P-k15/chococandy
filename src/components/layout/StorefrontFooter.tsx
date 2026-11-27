import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/config/routes';

export function StorefrontFooter() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setSubscribed(true);
      setEmail('');
    }
  };

  return (
    <footer className="storefront-footer" aria-label="CHOCOCANDY Footer">
      <div className="app-container-fluid">
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '2rem',
          paddingBottom: '3rem',
        }}>
          {/* Brand Column */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '1rem' }}>
              <img
                src="/assets/images/festive/golden_gift_logo.png"
                alt="CHOCOCANDY ದಾವಣಗೆರೆ"
                style={{ height: '38px', width: '38px', objectFit: 'contain' }}
              />
              <span style={{
                fontFamily: 'var(--font-family-display)',
                fontWeight: 800,
                fontSize: '1.4rem',
                background: 'var(--gradient-metallic-gold)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.6))',
                letterSpacing: '-0.02em',
                display: 'inline-flex',
                alignItems: 'baseline',
                gap: '0.35rem',
              }}>
                CHOCOCANDY <span className="footer-brand-kannada">ದಾವಣಗೆರೆ</span>
              </span>
            </div>
            <p style={{
              color: 'var(--text-muted)',
              fontSize: '0.875rem',
              lineHeight: 1.65,
              marginBottom: '1.25rem',
              maxWidth: '300px',
            }}>
              Handcrafted artisan chocolates, festive celebration decor, and bespoke gift hampers designed to sweeten every milestone.
            </p>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <a href="https://instagram.com" target="_blank" rel="noreferrer" aria-label="Instagram" className="navbar-icon-btn" style={{ width: '36px', height: '36px' }}>
                <i className="fab fa-instagram" />
              </a>
              <a href="https://facebook.com" target="_blank" rel="noreferrer" aria-label="Facebook" className="navbar-icon-btn" style={{ width: '36px', height: '36px' }}>
                <i className="fab fa-facebook-f" />
              </a>
              <a href="https://pinterest.com" target="_blank" rel="noreferrer" aria-label="Pinterest" className="navbar-icon-btn" style={{ width: '36px', height: '36px' }}>
                <i className="fab fa-pinterest-p" />
              </a>
              <a href="https://whatsapp.com" target="_blank" rel="noreferrer" aria-label="WhatsApp" className="navbar-icon-btn" style={{ width: '36px', height: '36px' }}>
                <i className="fab fa-whatsapp" />
              </a>
            </div>
          </div>

          {/* Shop Column */}
          <div>
            <h4 className="footer-col-title">Shop Collections</h4>
            <ul className="footer-link-list">
              <li><Link to={ROUTES.PRODUCTS}>Handcrafted Chocolates</Link></li>
              <li><Link to={`${ROUTES.PRODUCTS}?category=decorations`}>Celebration &amp; Party Decor</Link></li>
              <li><Link to={`${ROUTES.PRODUCTS}?category=gifts`}>Curated Gift Hampers</Link></li>
              <li><Link to={`${ROUTES.PRODUCTS}?is_featured=true`}>Featured Delights</Link></li>
              <li><Link to={ROUTES.EVENTS}>Event &amp; Party Styling</Link></li>
            </ul>
          </div>

          {/* Customer Care Column */}
          <div>
            <h4 className="footer-col-title">Customer Care</h4>
            <ul className="footer-link-list">
              <li><Link to={ROUTES.ACCOUNT}>My Account &amp; Profile</Link></li>
              <li><Link to={ROUTES.ORDERS}>Track Your Orders</Link></li>
              <li><Link to={ROUTES.SELECT_STORE}>Store Locations &amp; Pincodes</Link></li>
              <li><Link to={ROUTES.CART}>Shopping Bag</Link></li>
              <li><Link to={ROUTES.WISHLIST}>My Wishlist</Link></li>
              <li><Link to={ROUTES.CONTACT_US}>Contact Us</Link></li>
            </ul>
          </div>

          {/* Policies & Legal Column */}
          <div>
            <h4 className="footer-col-title">Policies &amp; Legal</h4>
            <ul className="footer-link-list">
              <li><Link to={ROUTES.PRIVACY_POLICY}>Privacy Policy</Link></li>
              <li><Link to={ROUTES.TERMS_AND_CONDITIONS}>Terms &amp; Conditions</Link></li>
              <li><Link to={ROUTES.SHIPPING_POLICY}>Shipping &amp; Delivery Policy</Link></li>
              <li><Link to={ROUTES.REFUND_POLICY}>Cancellation &amp; Refund Policy</Link></li>
              <li><Link to={ROUTES.GRIEVANCE_REDRESSAL}>Grievance Redressal</Link></li>
            </ul>
          </div>

          {/* Newsletter Column */}
          <div>
            <h4 className="footer-col-title">Join the Circle</h4>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', lineHeight: 1.6, marginBottom: '1rem' }}>
              Subscribe for secret seasonal batches, styling inspirations, and 10% off your celebration order.
            </p>
            {subscribed ? (
              <div className="alert alert-success" style={{ padding: '0.65rem 1rem', fontSize: '0.85rem' }}>
                <i className="fas fa-check-circle" style={{ marginRight: '0.45rem' }} />
                Welcome to the CHOCOCANDY Circle!
              </div>
            ) : (
              <form onSubmit={handleSubscribe} style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="email"
                  required
                  placeholder="Enter your email"
                  aria-label="Email for newsletter"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="form-control"
                  style={{ fontSize: '0.85rem', flex: 1 }}
                />
                <button type="submit" className="btn btn-gold" style={{ padding: '0.55rem 1.25rem', fontSize: '0.85rem' }}>
                  Join
                </button>
              </form>
            )}
            <div style={{ marginTop: '1.25rem', fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
              <i className="fas fa-clock" style={{ marginRight: '0.45rem', color: 'var(--brand-lavender)' }} />
              Open Daily: 9:00 AM – 10:00 PM
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="footer-bottom">
          <div>
            &copy; {new Date().getFullYear()} <strong>CHOCOCANDY <span className="footer-brand-kannada">ದಾವಣಗೆರೆ</span></strong>. Handcrafted with love for every celebration.
          </div>
          <div style={{ display: 'flex', gap: '1.25rem' }}>
            <span>Secure Checkout</span>
            <span>&bull;</span>
            <span>Artisan Certified</span>
            <span>&bull;</span>
            <span>Same-Day Available</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
