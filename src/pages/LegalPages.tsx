import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ROUTES } from '@/config/routes';

interface PolicyLinkItem {
  readonly label: string;
  readonly to: string;
  readonly icon: string;
}

const LEGAL_POLICY_LINKS: readonly PolicyLinkItem[] = [
  { label: 'Contact Us', to: ROUTES.CONTACT_US, icon: 'fas fa-headset' },
  { label: 'Privacy Policy', to: ROUTES.PRIVACY_POLICY, icon: 'fas fa-user-shield' },
  { label: 'Terms & Conditions', to: ROUTES.TERMS_AND_CONDITIONS, icon: 'fas fa-file-contract' },
  { label: 'Shipping & Delivery', to: ROUTES.SHIPPING_POLICY, icon: 'fas fa-shipping-fast' },
  { label: 'Cancellation & Refunds', to: ROUTES.REFUND_POLICY, icon: 'fas fa-undo-alt' },
  { label: 'Grievance Redressal', to: ROUTES.GRIEVANCE_REDRESSAL, icon: 'fas fa-balance-scale' },
];

function Placeholder({ children }: { readonly children: string }) {
  return <mark className="policy-placeholder">{children}</mark>;
}

interface LegalPageShellProps {
  readonly documentTitle: string;
  readonly heading: string;
  readonly subtitle: string;
  readonly icon: string;
  readonly children: ReactNode;
}

function LegalPageShell({
  documentTitle,
  heading,
  subtitle,
  icon,
  children,
}: LegalPageShellProps) {
  const location = useLocation();

  useEffect(() => {
    document.title = documentTitle;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [documentTitle]);

  return (
    <div className="protected-page-stack legal-page-shell">
      <section className="protected-header-banner">
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <i className={icon} aria-hidden="true" />
            <span>{heading}</span>
          </h1>
          <p style={{ margin: '0.35rem 0 0', opacity: 0.92, fontSize: 'var(--font-size-sm)' }}>
            {subtitle}
          </p>
        </div>

        <Link to={ROUTES.HOME} className="btn events-book-btn">
          <i className="fas fa-arrow-left" aria-hidden="true" style={{ marginRight: '0.45rem' }} />
          Back to Storefront
        </Link>
      </section>

      <nav className="legal-nav-pills" aria-label="Legal and customer support pages">
        {LEGAL_POLICY_LINKS.map((item) => {
          const active = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`legal-nav-pill${active ? ' active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <i className={item.icon} aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="legal-notice-banner" role="note">
        <i className="fas fa-info-circle" aria-hidden="true" style={{ marginTop: '0.15rem', flexShrink: 0 }} />
        <div>
          <strong>Client Configuration Required:</strong> Bracketed sections marked in amber (e.g.,{' '}
          <Placeholder>[TO BE PROVIDED BY CLIENT]</Placeholder>) are editable placeholders awaiting verified
          business details, operational timelines, and independent legal review before public commercial launch.
        </div>
      </div>

      <article className="cart-card legal-policy-card">
        {children}
      </article>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      documentTitle="Privacy Policy - CHOCOCANDY ದಾವಣಗೆರೆ"
      heading="Privacy Policy"
      subtitle="How customer information is collected, processed, and safeguarded on CHOCOCANDY."
      icon="fas fa-user-shield"
    >
      <p className="legal-meta">
        Effective Date: <Placeholder>[EFFECTIVE DATE — TO BE SET BY CLIENT]</Placeholder> &bull; Store Entity:{' '}
        <Placeholder>[CLIENT LEGAL BUSINESS NAME — TO BE PROVIDED]</Placeholder>
      </p>

      <section className="legal-section">
        <h2>1. Business Identity &amp; Scope</h2>
        <p>
          This Privacy Policy describes how <Placeholder>[CLIENT LEGAL BUSINESS NAME]</Placeholder>, operating
          the CHOCOCANDY storefront in Davangere, Karnataka, handles personal information submitted through this
          website, customer account pages, checkout forms, and event inquiry submissions.
        </p>
      </section>

      <section className="legal-section">
        <h2>2. Information Collected</h2>
        <ul>
          <li>
            <strong>Account &amp; Profile Details:</strong> Name, email address, phone number, optional date of birth,
            and encrypted authentication credentials.
          </li>
          <li>
            <strong>Delivery &amp; Order Details:</strong> Delivery addresses, serviceable PIN code checks, ordered
            items, order notes, and order status history.
          </li>
          <li>
            <strong>Payment Metadata:</strong> Payment method choice (Cash on Delivery or online gateway) and payment
            verification references. Sensitive card/UPI credentials are never stored on CHOCOCANDY servers.
          </li>
          <li>
            <strong>Event Inquiries:</strong> Event date, occasion type, guest count, venue, and inquiry notes provided
            by you on the Events page.
          </li>
        </ul>
      </section>

      <section className="legal-section">
        <h2>3. Purpose of Processing &amp; Sharing</h2>
        <p>
          Personal details are used strictly to process orders, validate delivery availability within Davangere, fulfill
          customer support or event inquiries, prevent fraud, and maintain account access. Data sharing with payment
          gateways (such as Razorpay when enabled) or delivery partners occurs solely as required to complete your
          requested transaction.
        </p>
        <p>
          Additional third-party analytics, marketing, or retention periods:{' '}
          <Placeholder>[DISCLOSE ANY ANALYTICS, RETENTION TIMELINES &amp; COOKIE PRACTICES CONFIRMED BY CLIENT]</Placeholder>.
        </p>
      </section>

      <section className="legal-section">
        <h2>4. Data Security &amp; Customer Rights</h2>
        <p>
          Access tokens, password hashes, and database records are protected using transport encryption (HTTPS in
          production) and role-based access controls. To request access, correction, or deletion of your personal
          data, contact{' '}
          <Placeholder>[PRIVACY / SUPPORT EMAIL ADDRESS — TO BE PROVIDED BY CLIENT]</Placeholder>.
        </p>
      </section>
    </LegalPageShell>
  );
}

export function TermsAndConditionsPage() {
  return (
    <LegalPageShell
      documentTitle="Terms and Conditions - CHOCOCANDY ದಾವಣಗೆರೆ"
      heading="Terms and Conditions"
      subtitle="Conditions governing purchases, pricing, store serviceability, and website usage."
      icon="fas fa-file-contract"
    >
      <p className="legal-meta">
        Last Updated: <Placeholder>[EFFECTIVE DATE — TO BE SET BY CLIENT]</Placeholder> &bull; Governing Jurisdiction:{' '}
        <Placeholder>[APPLICABLE CITY / STATE COURTS — TO BE CONFIRMED BY CLIENT COUNSEL]</Placeholder>
      </p>

      <section className="legal-section">
        <h2>1. Operator Information</h2>
        <p>
          This storefront is operated by <Placeholder>[CLIENT LEGAL BUSINESS NAME]</Placeholder>, located at{' '}
          <Placeholder>[PHYSICAL SHOP ADDRESS, DAVANGERE, KARNATAKA — TO BE PROVIDED BY CLIENT]</Placeholder> (GSTIN:{' '}
          <Placeholder>[GSTIN OR &quot;NOT APPLICABLE&quot; — TO BE CONFIRMED BY CLIENT]</Placeholder>).
        </p>
      </section>

      <section className="legal-section">
        <h2>2. Product Availability, Pricing &amp; Taxes</h2>
        <ul>
          <li>
            All prices are listed in Indian Rupees (INR) and verified authoritatively on the server during checkout.
          </li>
          <li>
            Tax / GST inclusivity disclosure:{' '}
            <Placeholder>[STATE WHETHER LISTED PRICES ARE INCLUSIVE OF GST OR PLUS APPLICABLE TAXES]</Placeholder>.
          </li>
          <li>
            Product images are for representation; handcrafted confectioneries and party decor may exhibit minor
            artisan variations.
          </li>
        </ul>
      </section>

      <section className="legal-section">
        <h2>3. Order Acceptance &amp; Serviceability</h2>
        <p>
          Orders are subject to stock availability and PIN code delivery serviceability verified during checkout.
          Unpaid online checkout attempts expire automatically after a temporary reservation window so held stock can
          return to inventory.
        </p>
      </section>

      <section className="legal-section">
        <h2>4. Acceptable Use &amp; Liability</h2>
        <p>
          Customers must provide accurate contact and delivery information and refrain from automated abuse or
          unauthorized access attempts. Custom limitation-of-liability and dispute terms:{' '}
          <Placeholder>[INSERT CLIENT-APPROVED LIMITATION OF LIABILITY &amp; DISPUTE RESOLUTION TERMS]</Placeholder>.
        </p>
      </section>
    </LegalPageShell>
  );
}

export function ShippingPolicyPage() {
  return (
    <LegalPageShell
      documentTitle="Shipping & Delivery Policy - CHOCOCANDY ದಾವಣಗೆರೆ"
      heading="Shipping and Delivery Policy"
      subtitle="Serviceable coverage, dispatch timelines, and delivery charges from our Davangere store."
      icon="fas fa-shipping-fast"
    >
      <p className="legal-meta">
        Fulfillment Origin: Single Physical Store — Davangere, Karnataka
      </p>

      <section className="legal-section">
        <h2>1. Serviceable Delivery Areas</h2>
        <p>
          CHOCOCANDY fulfills orders exclusively from its physical store in Davangere, Karnataka. Delivery eligibility
          is checked automatically by PIN code on the storefront and during checkout. For current local coverage
          details, visit the <Link to={ROUTES.SELECT_STORE}>Store Locations &amp; Pincodes</Link> page.
        </p>
      </section>

      <section className="legal-section">
        <h2>2. Delivery Timelines &amp; Cut-Off Hours</h2>
        <ul>
          <li>
            Standard local delivery window:{' '}
            <Placeholder>[DELIVERY COMMITMENT HOURS / DAYS — TO BE CONFIRMED BY CLIENT]</Placeholder>.
          </li>
          <li>
            Same-day delivery order cut-off time:{' '}
            <Placeholder>[SAME-DAY CUT-OFF TIME — e.g., ORDERS BEFORE HH:MM — TO BE CONFIRMED BY CLIENT]</Placeholder>.
          </li>
          <li>
            Store pickup availability (if offered):{' '}
            <Placeholder>[STORE PICKUP TERMS &amp; HOURS — TO BE CONFIRMED BY CLIENT]</Placeholder>.
          </li>
        </ul>
      </section>

      <section className="legal-section">
        <h2>3. Shipping Charges &amp; Order Tracking</h2>
        <p>
          Applicable delivery charges are calculated transparently during checkout prior to order placement. Customers
          can monitor live order fulfillment stages in <Link to={ROUTES.ORDERS}>My Orders</Link>.
        </p>
      </section>

      <section className="legal-section">
        <h2>4. Failed Delivery &amp; Perishable Goods Handling</h2>
        <p>
          Policy for missed delivery attempts or perishable confectionery handling:{' '}
          <Placeholder>[RE-ATTEMPT FEES, RECIPIENT UNAVAILABILITY &amp; PERISHABLE HANDLING RULES — TO BE PROVIDED BY CLIENT]</Placeholder>.
        </p>
      </section>
    </LegalPageShell>
  );
}

export function RefundPolicyPage() {
  return (
    <LegalPageShell
      documentTitle="Cancellation & Refund Policy - CHOCOCANDY ದಾವಣಗೆರೆ"
      heading="Cancellation and Refund Policy"
      subtitle="Rules for order cancellation, damaged items, and refund processing timelines."
      icon="fas fa-undo-alt"
    >
      <section className="legal-section">
        <h2>1. Order Cancellation</h2>
        <p>
          Customers may cancel eligible orders from <Link to={ROUTES.ORDERS}>My Orders</Link> while the order remains
          in <em>Pending</em>, <em>Confirmed</em>, or <em>Processing</em> status (prior to dispatch). Once an order is
          shipped or out for delivery, self-service cancellation is disabled.
        </p>
        <p>
          Custom/personalized or perishable cake/confectionery cancellation cutoff:{' '}
          <Placeholder>[CLIENT CUTOFF POLICY FOR CUSTOM OR PERISHABLE ORDERS]</Placeholder>.
        </p>
      </section>

      <section className="legal-section">
        <h2>2. Returns, Replacements &amp; Damaged Products</h2>
        <p>
          Eligibility window and proof requirements (such as unboxing photos/videos) for damaged, expired, or incorrect
          items:{' '}
          <Placeholder>[RETURN / REPLACEMENT WINDOW (e.g. HOURS/DAYS) &amp; ELIGIBILITY RULES — TO BE CONFIRMED BY CLIENT]</Placeholder>.
        </p>
      </section>

      <section className="legal-section">
        <h2>3. Refund Processing &amp; Timelines</h2>
        <ul>
          <li>
            <strong>Prepaid Orders (when online gateway is active):</strong> Approved refunds are initiated to the
            original payment method within{' '}
            <Placeholder>[REFUND INITIATION &amp; BANK SETTLEMENT TIMELINE — e.g., X–Y BUSINESS DAYS — TO BE CONFIRMED BY CLIENT]</Placeholder>.
          </li>
          <li>
            <strong>Cash on Delivery (COD) Orders:</strong> No online refund applies to unpaid cancelled COD orders; for
            post-delivery returns, refunds are settled via{' '}
            <Placeholder>[UPI / BANK TRANSFER / STORE CREDIT METHOD — TO BE CONFIRMED BY CLIENT]</Placeholder>.
          </li>
        </ul>
      </section>
    </LegalPageShell>
  );
}

export function ContactUsPage() {
  return (
    <LegalPageShell
      documentTitle="Contact Us - CHOCOCANDY ದಾವಣಗೆರೆ"
      heading="Contact Us"
      subtitle="Reach the CHOCOCANDY store team in Davangere for order support, store visits, or event bookings."
      icon="fas fa-headset"
    >
      <div className="legal-contact-grid">
        <div className="legal-info-card">
          <h3>
            <i className="fas fa-store" aria-hidden="true" /> Physical Store Address
          </h3>
          <p>
            <strong>CHOCOCANDY ದಾವಣಗೆರೆ</strong>
            <br />
            <Placeholder>[SHOP NUMBER, STREET, LANDMARK — TO BE PROVIDED BY CLIENT]</Placeholder>
            <br />
            Davangere, Karnataka — <Placeholder>[STORE PIN CODE — TO BE CONFIRMED]</Placeholder>
          </p>
        </div>

        <div className="legal-info-card">
          <h3>
            <i className="fas fa-phone-alt" aria-hidden="true" /> Customer Support Desk
          </h3>
          <p>
            <strong>Email:</strong>{' '}
            <Placeholder>[CUSTOMER SUPPORT EMAIL — TO BE PROVIDED BY CLIENT]</Placeholder>
            <br />
            <strong>Phone:</strong>{' '}
            <Placeholder>[CUSTOMER SUPPORT PHONE NUMBER — TO BE PROVIDED BY CLIENT]</Placeholder>
            <br />
            <strong>Support Hours:</strong>{' '}
            <Placeholder>[STORE &amp; SUPPORT HOURS — TO BE CONFIRMED BY CLIENT]</Placeholder>
          </p>
        </div>

        <div className="legal-info-card">
          <h3>
            <i className="fas fa-glass-cheers" aria-hidden="true" /> Celebrations &amp; Event Styling
          </h3>
          <p>
            Planning a birthday, anniversary, bridal shower, or private hall event? Submit your requirements directly
            through our event inquiry workflow.
          </p>
          <Link to={ROUTES.EVENTS} className="btn btn-primary" style={{ marginTop: '0.5rem', display: 'inline-flex' }}>
            Submit Event Inquiry
          </Link>
        </div>

        <div className="legal-info-card">
          <h3>
            <i className="fas fa-balance-scale" aria-hidden="true" /> Escalations &amp; Grievance Officer
          </h3>
          <p>
            For unresolved complaints or statutory consumer grievances, please review our dedicated{' '}
            <Link to={ROUTES.GRIEVANCE_REDRESSAL}>Grievance Redressal</Link> page.
          </p>
        </div>
      </div>
    </LegalPageShell>
  );
}

export function GrievanceRedressalPage() {
  return (
    <LegalPageShell
      documentTitle="Grievance Redressal - CHOCOCANDY ದಾವಣಗೆರೆ"
      heading="Grievance Redressal &amp; Grievance Officer"
      subtitle="Statutory contact point for consumer complaints, order disputes, and regulatory inquiries."
      icon="fas fa-balance-scale"
    >
      <section className="legal-section">
        <h2>1. Designated Grievance Officer Details</h2>
        <p>
          In accordance with applicable Indian consumer protection requirements for e-commerce entities, the following
          contact details must be finalized by the business owner before commercial launch:
        </p>
        <div className="legal-info-card" style={{ marginTop: '0.75rem' }}>
          <ul style={{ margin: 0, paddingLeft: '1.25rem', display: 'grid', gap: '0.5rem' }}>
            <li>
              <strong>Legal Business / Entity Name:</strong>{' '}
              <Placeholder>[CLIENT LEGAL ENTITY NAME — TO BE PROVIDED BY CLIENT]</Placeholder>
            </li>
            <li>
              <strong>Grievance Officer Name:</strong>{' '}
              <Placeholder>[DESIGNATED GRIEVANCE OFFICER FULL NAME — TO BE PROVIDED BY CLIENT]</Placeholder>
            </li>
            <li>
              <strong>Designation:</strong>{' '}
              <Placeholder>[DESIGNATION — e.g., PROPRIETOR / STORE MANAGER — TO BE CONFIRMED]</Placeholder>
            </li>
            <li>
              <strong>Official Email Address:</strong>{' '}
              <Placeholder>[GRIEVANCE EMAIL ADDRESS — TO BE PROVIDED BY CLIENT]</Placeholder>
            </li>
            <li>
              <strong>Contact Phone Number:</strong>{' '}
              <Placeholder>[GRIEVANCE CONTACT PHONE — TO BE PROVIDED BY CLIENT]</Placeholder>
            </li>
            <li>
              <strong>Registered Physical Address:</strong>{' '}
              <Placeholder>[COMPLETE STORE / REGISTERED ADDRESS, DAVANGERE, KARNATAKA — TO BE PROVIDED]</Placeholder>
            </li>
          </ul>
        </div>
      </section>

      <section className="legal-section">
        <h2>2. Complaint Acknowledgment &amp; Resolution SLA</h2>
        <ul>
          <li>
            <strong>Ticket / Order Reference:</strong> Customers should include their Order Number (e.g.,{' '}
            <code>ORD-...</code>) from <Link to={ROUTES.ORDERS}>My Orders</Link> and relevant details when submitting a
            complaint.
          </li>
          <li>
            <strong>Acknowledgment Timeline:</strong>{' '}
            <Placeholder>[ACKNOWLEDGMENT SLA — e.g., WITHIN 48 HOURS — TO BE CONFIRMED WITH CLIENT COUNSEL]</Placeholder>
          </li>
          <li>
            <strong>Resolution Timeline:</strong>{' '}
            <Placeholder>[RESOLUTION SLA — e.g., WITHIN 30 DAYS — TO BE CONFIRMED WITH CLIENT COUNSEL]</Placeholder>
          </li>
        </ul>
      </section>
    </LegalPageShell>
  );
}
