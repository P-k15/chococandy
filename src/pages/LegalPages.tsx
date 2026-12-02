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

const STORE_DETAILS = {
  businessName: 'CHOCOCANDY Davangere',
  addressLine1: '2nd Floor, MCC A Block,',
  addressLine2: 'Church Main Road, Near Foodies,',
  addressLine3: 'Opposite Arun Ice Cream,',
  addressLine4: 'Davangere, Karnataka – 577001.',
  fullAddress:
    '2nd Floor, MCC A Block, Church Main Road, Near Foodies, Opposite Arun Ice Cream, Davangere, Karnataka – 577001',
  pincode: '577001',
  email: 'chococandydavangere@gmail.com',
  emailHref: 'mailto:chococandydavangere@gmail.com',
  phone: '+91 78925 53220',
  phoneHref: 'tel:+917892553220',
  supportHours: '9:00 AM to 10:00 PM',
  gstin: '29AWLPR2270A1ZI',
  effectiveDate: '2 December 2026',
} as const;

function Placeholder({ children }: { readonly children: string }) {
  return <mark className="policy-placeholder">{children}</mark>;
}

function SupportEmailLink() {
  return <a href={STORE_DETAILS.emailHref}>{STORE_DETAILS.email}</a>;
}

function SupportPhoneLink() {
  return <a href={STORE_DETAILS.phoneHref}>{STORE_DETAILS.phone}</a>;
}

function DecorationsGiftsPolicyHighlight() {
  return (
    <div className="legal-policy-highlight" role="note" aria-label="Decorations and Gifts Product Policy">
      <h3>
        <i className="fas fa-exclamation-circle" aria-hidden="true" />
        <span>Decorations &amp; Gifts Articles — Return, Exchange &amp; Warranty Policy</span>
      </h3>
      <ul style={{ margin: 0, paddingLeft: '1.25rem', display: 'grid', gap: '0.4rem' }}>
        <li>
          <strong>No Change-of-Mind Returns or Exchanges:</strong> Change-of-mind returns and exchanges are not accepted
          for Decorations &amp; Gifts articles.
        </li>
        <li>
          <strong>No Additional Guarantee or Warranty:</strong> No additional seller-provided guarantee or warranty is
          offered unless explicitly mentioned on an individual product listing or invoice.
        </li>
        <li>
          <strong>Scope of Policy:</strong> This policy applies specifically to Decorations &amp; Gifts articles and does
          not silently extend to other distinct product categories if offered separately on the storefront.
        </li>
        <li>
          <strong>Statutory Consumer Rights Preserved:</strong> Nothing in this policy limits or takes away your
          statutory consumer rights or remedies available under applicable Indian consumer protection laws for products
          that are defective, damaged, incorrect, deficient, or materially misrepresented.
        </li>
      </ul>
    </div>
  );
}

interface LegalPageShellProps {
  readonly documentTitle: string;
  readonly heading: string;
  readonly subtitle: string;
  readonly icon: string;
  readonly hasPendingClientFields?: boolean;
  readonly children: ReactNode;
}

function LegalPageShell({
  documentTitle,
  heading,
  subtitle,
  icon,
  hasPendingClientFields = false,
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
          <h1
            style={{
              margin: 0,
              fontSize: '1.5rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              flexWrap: 'wrap',
            }}
          >
            <i className={icon} aria-hidden="true" />
            <span>{heading}</span>
          </h1>
          <p style={{ margin: '0.35rem 0 0', opacity: 0.92, fontSize: 'var(--font-size-sm)' }}>{subtitle}</p>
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

      {hasPendingClientFields ? (
        <div className="legal-notice-banner" role="note">
          <i className="fas fa-info-circle" aria-hidden="true" style={{ marginTop: '0.15rem', flexShrink: 0 }} />
          <div>
            <strong>Pending Client Confirmation:</strong> Verified {STORE_DETAILS.businessName} contact details and
            published product policies are active below. Only the bracketed sections highlighted in amber await final
            confirmation from the store owner (such as operational timelines, tax disclosures, or designated officer
            details).
          </div>
        </div>
      ) : null}

      <article className="cart-card legal-policy-card">{children}</article>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      documentTitle="Privacy Policy - CHOCOCANDY Davangere"
      heading="Privacy Policy"
      subtitle="How customer information is collected, processed, and safeguarded on CHOCOCANDY Davangere."
      icon="fas fa-user-shield"
      hasPendingClientFields
    >
      <p className="legal-meta">
        Store Business Name: <strong>{STORE_DETAILS.businessName}</strong> &bull; Effective Date:{' '}
        <strong>{STORE_DETAILS.effectiveDate}</strong>
      </p>

      <section className="legal-section">
        <h2>1. Business Identity &amp; Scope</h2>
        <p>
          This Privacy Policy describes how <strong>{STORE_DETAILS.businessName}</strong>, operating from{' '}
          {STORE_DETAILS.fullAddress}, handles personal information submitted through this website, customer account
          pages, checkout forms, and event inquiry submissions.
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
          Personal details are used strictly to process orders, validate delivery availability within serviceable areas,
          fulfill customer support or event inquiries, prevent fraud, and maintain account access. Data sharing with
          payment gateways (such as Razorpay when enabled) or delivery partners occurs solely as required to complete
          your requested transaction.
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
          data, contact {STORE_DETAILS.businessName} at <SupportEmailLink /> or call <SupportPhoneLink />.
        </p>
      </section>
    </LegalPageShell>
  );
}

export function TermsAndConditionsPage() {
  return (
    <LegalPageShell
      documentTitle="Terms and Conditions - CHOCOCANDY Davangere"
      heading="Terms and Conditions"
      subtitle="Clear terms governing orders, pricing, delivery serviceability, product policies, and website usage."
      icon="fas fa-file-contract"
      hasPendingClientFields
    >
      <p className="legal-meta">
        Business: <strong>{STORE_DETAILS.businessName}</strong> &bull; Store PIN Code: <strong>{STORE_DETAILS.pincode}</strong>{' '}
        &bull; Last Updated / Effective Date: <strong>{STORE_DETAILS.effectiveDate}</strong>
      </p>

      <section className="legal-section">
        <h2>1. Business Identity &amp; Contact Information</h2>
        <p>
          This website is operated by <strong>{STORE_DETAILS.businessName}</strong>, located at{' '}
          {STORE_DETAILS.fullAddress}.
        </p>
        <ul>
          <li>
            <strong>Customer Support Email:</strong> <SupportEmailLink />
          </li>
          <li>
            <strong>Customer Support Phone:</strong> <SupportPhoneLink />
          </li>
          <li>
            <strong>Customer Support Hours:</strong> {STORE_DETAILS.supportHours}
          </li>
          <li>
            <strong>GSTIN:</strong> {STORE_DETAILS.gstin}
          </li>
        </ul>
      </section>

      <section className="legal-section">
        <h2>2. Product Descriptions, Photographs, Colours &amp; Availability</h2>
        <ul>
          <li>
            We strive to display product descriptions, dimensions, pack counts, and photographs accurately across our
            catalog.
          </li>
          <li>
            Product images are for representation. Minor variations in colour shade, metallic sheen, surface finish, or
            packaging may occur due to photography lighting, screen display settings, or manufacturing batch differences.
          </li>
          <li>All products listed on the website are offered subject to real-time stock availability.</li>
        </ul>
      </section>

      <section className="legal-section">
        <h2>3. Pricing &amp; Payment</h2>
        <ul>
          <li>
            All prices are listed in Indian Rupees (INR) and verified authoritatively by our server during checkout.
          </li>
          <li>
            <strong>Tax / GST Disclosure:</strong> Listed product prices are inclusive of applicable GST.
          </li>
          <li>
            Supported payment methods are shown at checkout (such as Cash on Delivery or online payment via Razorpay when
            enabled). Unpaid online checkout attempts expire automatically after a temporary reservation window so held
            stock returns to inventory.
          </li>
          <li>
            Any delivery charges or promotional shipping thresholds applicable to your order are displayed transparently
            in your Cart and Checkout summary before you place the order.
          </li>
        </ul>
      </section>

      <section className="legal-section">
        <h2>4. Order Confirmation &amp; Cancellation</h2>
        <p>
          Submitting an order at checkout constitutes an offer to purchase, which is subject to stock availability and
          delivery PIN code verification. Customers may cancel eligible orders from <Link to={ROUTES.ORDERS}>My Orders</Link>{' '}
          only while the order remains in <em>Pending</em>, <em>Confirmed</em>, or <em>Processing</em> status (prior to
          dispatch). Once an order is dispatched, please refer to our{' '}
          <Link to={ROUTES.REFUND_POLICY}>Cancellation and Refund Policy</Link>.
        </p>
      </section>

      <section className="legal-section">
        <h2>5. Delivery &amp; Serviceability</h2>
        <p>
          Orders are fulfilled from our store in Davangere (Store PIN code: <strong>{STORE_DETAILS.pincode}</strong>).
          Local deliveries are handled via third-party courier <strong>Rapido Parcels</strong> (CHOCOCANDY Davangere
          does not operate its own shipping/delivery fleet), and in-store pickup is available during pickup hours.
          Delivery serviceability is verified by PIN code on the storefront and during checkout. Please see our{' '}
          <Link to={ROUTES.SHIPPING_POLICY}>Shipping and Delivery Policy</Link> and{' '}
          <Link to={ROUTES.SELECT_STORE}>Store Locations &amp; Pincodes</Link> page for details.
        </p>
      </section>

      <section className="legal-section">
        <h2>6. Decorations &amp; Gifts Return &amp; Exchange Policy</h2>
        <DecorationsGiftsPolicyHighlight />
        <p>
          For full cancellation, defect-reporting, and statutory refund information, please review our{' '}
          <Link to={ROUTES.REFUND_POLICY}>Cancellation and Refund Policy</Link>.
        </p>
      </section>

      <section className="legal-section">
        <h2>7. Guarantee &amp; Warranty Policy</h2>
        <p>
          No additional seller-provided guarantee or warranty is offered on Decorations &amp; Gifts articles unless
          explicitly mentioned on an individual product listing or invoice. Nothing in these Terms waives or diminishes
          statutory consumer remedies under applicable Indian consumer protection laws where an article is defective,
          damaged, incorrect, deficient, or materially misrepresented.
        </p>
      </section>

      <section className="legal-section">
        <h2>8. Customer Responsibilities</h2>
        <ul>
          <li>
            Provide accurate recipient name, mobile number, email address, complete delivery address, and valid PIN code
            when placing orders or submitting inquiries.
          </li>
          <li>
            Inspect delivered items promptly upon receipt and contact us with your Order Number (e.g.,{' '}
            <code>ORD-...</code>) and supporting details if an item arrives damaged, defective, or incorrect.
          </li>
          <li>Keep your account login credentials secure and notify us immediately of any unauthorized account activity.</li>
        </ul>
      </section>

      <section className="legal-section">
        <h2>9. Website Usage</h2>
        <p>
          You agree to use this website only for lawful browsing, shopping, and service inquiries. Automated scraping,
          abusive traffic, fraudulent order placement, or attempts to bypass pricing, stock, or security controls are
          prohibited.
        </p>
      </section>

      <section className="legal-section">
        <h2>10. Limitation of Liability</h2>
        <p>
          To the fullest extent permitted by applicable Indian law, {STORE_DETAILS.businessName} shall not be liable for
          indirect, incidental, or consequential losses resulting from website unavailability, third-party payment or
          network delays, or circumstances beyond our reasonable control, and our aggregate liability in connection with
          any order shall not exceed the amount actually paid by you for that order. Nothing in these Terms excludes or
          limits liability that cannot lawfully be excluded or limited under applicable Indian consumer protection or
          other mandatory laws.
        </p>
      </section>

      <section className="legal-section">
        <h2>11. Consumer Grievance Redressal &amp; Governing Law</h2>
        <p>
          For any order issue, complaint, or consumer grievance, please contact us at <SupportEmailLink /> or{' '}
          <SupportPhoneLink />, or visit our <Link to={ROUTES.GRIEVANCE_REDRESSAL}>Grievance Redressal</Link> page.
          These Terms are governed by the laws of India. Formal court jurisdiction:{' '}
          <Placeholder>[APPLICABLE JURISDICTION COURTS (e.g., DAVANGERE, KARNATAKA) — TO BE CONFIRMED BY CLIENT]</Placeholder>.
        </p>
      </section>
    </LegalPageShell>
  );
}

export function ShippingPolicyPage() {
  return (
    <LegalPageShell
      documentTitle="Shipping & Delivery Policy - CHOCOCANDY Davangere"
      heading="Shipping and Delivery Policy"
      subtitle="Local parcel delivery via Rapido Parcels, store pickup, and delivery charges from CHOCOCANDY Davangere."
      icon="fas fa-shipping-fast"
      hasPendingClientFields
    >
      <p className="legal-meta">
        Fulfillment Origin: <strong>{STORE_DETAILS.businessName}</strong> — {STORE_DETAILS.fullAddress} (Store PIN Code:{' '}
        <strong>{STORE_DETAILS.pincode}</strong>) &bull; Delivery Partner: <strong>Rapido Parcels</strong>
      </p>

      <section className="legal-section">
        <h2>1. Delivery Partner &amp; Serviceable Areas</h2>
        <p>
          {STORE_DETAILS.businessName} fulfills orders from its physical store in Davangere, Karnataka (PIN code:{' '}
          <strong>{STORE_DETAILS.pincode}</strong>). All local deliveries are handled through third-party delivery
          partner <strong>Rapido Parcels</strong>—{STORE_DETAILS.businessName} does not operate its own in-house
          shipping or delivery service. Delivery eligibility is checked automatically by PIN code on the storefront and
          during checkout. For current local coverage details, visit the{' '}
          <Link to={ROUTES.SELECT_STORE}>Store Locations &amp; Pincodes</Link> page.
        </p>
      </section>

      <section className="legal-section">
        <h2>2. Delivery Timelines &amp; Store Pickup</h2>
        <ul>
          <li>
            <strong>Standard Local Delivery Window:</strong> Same-day delivery via <strong>Rapido Parcels</strong>,
            typically in around 30–40 minutes after order confirmation (subject to serviceable PIN codes and courier
            rider availability).
          </li>
          <li>
            Same-day delivery order cut-off time:{' '}
            <Placeholder>[SAME-DAY CUT-OFF TIME — e.g., ORDERS BEFORE HH:MM — TO BE CONFIRMED BY CLIENT]</Placeholder>.
          </li>
          <li>
            <strong>Store Pickup Availability &amp; Hours:</strong> Store pickup is available from our Davangere store (
            {STORE_DETAILS.fullAddress}) between 10:00 AM and 9:30 PM.
          </li>
        </ul>
      </section>

      <section className="legal-section">
        <h2>3. Delivery Charges &amp; Order Tracking</h2>
        <p>
          Applicable delivery charges (including any free delivery eligibility shown on the storefront) are calculated
          transparently in your Cart and Checkout summary prior to order placement. Customers can monitor live order
          fulfillment stages in <Link to={ROUTES.ORDERS}>My Orders</Link>, or contact us at <SupportEmailLink /> /{' '}
          <SupportPhoneLink /> for dispatch queries.
        </p>
      </section>

      <section className="legal-section">
        <h2>4. Third-Party Courier Transit &amp; Recipient Availability</h2>
        <p>
          Because deliveries are fulfilled via <strong>Rapido Parcels</strong>, transit times depend on rider
          availability, local traffic, and courier operating conditions. Customers must provide an accurate delivery
          address, serviceable PIN code, and reachable phone number to accept the parcel.
        </p>
        <p>
          Policy for missed delivery attempts or recipient unavailability:{' '}
          <Placeholder>[RE-ATTEMPT FEES, RECIPIENT UNAVAILABILITY &amp; HANDLING RULES — TO BE CONFIRMED BY CLIENT]</Placeholder>.
        </p>
      </section>
    </LegalPageShell>
  );
}

export function RefundPolicyPage() {
  return (
    <LegalPageShell
      documentTitle="Cancellation & Refund Policy - CHOCOCANDY Davangere"
      heading="Cancellation and Refund Policy"
      subtitle="Clear policy on order cancellations, Decorations & Gifts returns, statutory remedies, and refunds."
      icon="fas fa-undo-alt"
    >
      <p className="legal-meta">
        Business: <strong>{STORE_DETAILS.businessName}</strong> &bull; Support: <SupportEmailLink /> &bull;{' '}
        <SupportPhoneLink />
      </p>

      <DecorationsGiftsPolicyHighlight />

      <section className="legal-section">
        <h2>1. Customer Cancellation Requests Before Order Processing &amp; Dispatch</h2>
        <p>
          Customers may request cancellation directly from <Link to={ROUTES.ORDERS}>My Orders</Link> while the order
          status remains <em>Pending</em>, <em>Confirmed</em>, or <em>Processing</em> (prior to dispatch).
        </p>
        <p>
          <strong>Custom or Special Orders:</strong> For custom, personalized, or urgent preparation order
          cancellations, please contact the {STORE_DETAILS.businessName} store directly at <SupportEmailLink />, call{' '}
          <SupportPhoneLink />, or visit us at {STORE_DETAILS.fullAddress}.
        </p>
      </section>

      <section className="legal-section">
        <h2>2. Orders Already Dispatched</h2>
        <p>
          Once an order has been marked <em>Shipped</em> or <em>Out for Delivery</em>, self-service cancellation is no
          longer available on the website. If you need urgent assistance regarding a dispatched order, please contact{' '}
          <SupportEmailLink /> or call <SupportPhoneLink /> with your Order Number (<code>ORD-...</code>); however,
          interception or cancellation after dispatch cannot be guaranteed.
        </p>
      </section>

      <section className="legal-section">
        <h2>3. No Return &amp; Exchange Policy (Decorations &amp; Gifts Articles)</h2>
        <p>
          {STORE_DETAILS.businessName} maintains a no-return and no-exchange policy for Decorations &amp; Gifts
          articles. Change-of-mind returns and exchanges are not accepted, and no additional seller-provided guarantee or
          warranty is offered unless explicitly mentioned on an individual product listing or invoice. This policy
          applies specifically to Decorations &amp; Gifts articles and does not silently extend to other product
          categories if offered on the storefront.
        </p>
      </section>

      <section className="legal-section">
        <h2>4. Incorrect, Defective, Damaged, or Materially Misrepresented Products</h2>
        <p>
          While no general return or exchange policy applies, your statutory consumer rights under applicable Indian
          consumer protection laws are fully preserved. If an item you receive is defective, damaged in transit,
          incorrect, deficient in quantity, or materially misrepresented compared to its listing, please contact{' '}
          {STORE_DETAILS.businessName} at <SupportEmailLink /> or <SupportPhoneLink /> with your Order Number (
          <code>ORD-...</code>) and relevant details so the issue can be reviewed in accordance with applicable law.
        </p>
      </section>

      <section className="legal-section">
        <h2>5. Refunds Required Under Applicable Law</h2>
        <p>
          We do not promise unconditional refunds or exchanges beyond what applicable Indian law requires. For any refund
          request or assistance—such as on an eligible cancelled prepaid order or a confirmed claim under applicable law
          for a defective, damaged, incorrect, deficient, or materially misrepresented product—please contact the{' '}
          {STORE_DETAILS.businessName} store directly at <SupportEmailLink />, call <SupportPhoneLink />, or visit{' '}
          {STORE_DETAILS.fullAddress} with your Order Number (<code>ORD-...</code>).
        </p>
        <ul>
          <li>
            <strong>Prepaid Orders (Online Payment / Razorpay):</strong> Where a refund is approved or required under
            applicable law, it is initiated to the original payment method used at checkout. Please contact the store for
            status updates (bank reflection depends on your card/UPI/payment provider).
          </li>
          <li>
            <strong>Cash on Delivery (COD) Orders:</strong> No refund applies to unpaid cancelled COD orders. Where a
            post-delivery refund is required under applicable law, please contact the store directly to coordinate
            settlement.
          </li>
        </ul>
      </section>
    </LegalPageShell>
  );
}

export function ContactUsPage() {
  return (
    <LegalPageShell
      documentTitle="Contact Us - CHOCOCANDY Davangere"
      heading="Contact Us"
      subtitle="Reach CHOCOCANDY Davangere for order assistance, store visits, or celebration & event inquiries."
      icon="fas fa-headset"
    >
      <div className="legal-contact-grid">
        <div className="legal-info-card">
          <h3>
            <i className="fas fa-store" aria-hidden="true" /> Physical Store Address
          </h3>
          <p>
            <strong>{STORE_DETAILS.businessName}</strong>
            <br />
            {STORE_DETAILS.addressLine1}
            <br />
            {STORE_DETAILS.addressLine2}
            <br />
            {STORE_DETAILS.addressLine3}
            <br />
            {STORE_DETAILS.addressLine4}
            <br />
            <strong>Store PIN Code:</strong> {STORE_DETAILS.pincode}
          </p>
        </div>

        <div className="legal-info-card">
          <h3>
            <i className="fas fa-phone-alt" aria-hidden="true" /> Customer Support Desk
          </h3>
          <p>
            <strong>Email:</strong> <SupportEmailLink />
            <br />
            <strong>Phone:</strong> <SupportPhoneLink />
            <br />
            <strong>Support Hours:</strong> {STORE_DETAILS.supportHours}
          </p>
        </div>

        <div className="legal-info-card">
          <h3>
            <i className="fas fa-glass-cheers" aria-hidden="true" /> Celebrations &amp; Event Styling
          </h3>
          <p>
            Planning a birthday, anniversary, bridal shower, or private hall event? Submit your requirements directly
            through our event inquiry workflow or call us at <SupportPhoneLink />.
          </p>
          <Link to={ROUTES.EVENTS} className="btn btn-primary" style={{ marginTop: '0.5rem', display: 'inline-flex' }}>
            Submit Event Inquiry
          </Link>
        </div>

        <div className="legal-info-card">
          <h3>
            <i className="fas fa-balance-scale" aria-hidden="true" /> Escalations &amp; Grievance Redressal
          </h3>
          <p>
            For unresolved complaints or statutory consumer grievances, please review our dedicated{' '}
            <Link to={ROUTES.GRIEVANCE_REDRESSAL}>Grievance Redressal</Link> page or write to <SupportEmailLink />.
          </p>
        </div>
      </div>
    </LegalPageShell>
  );
}

export function GrievanceRedressalPage() {
  return (
    <LegalPageShell
      documentTitle="Grievance Redressal - CHOCOCANDY Davangere"
      heading="Grievance Redressal"
      subtitle="Customer complaint channels, response process, and statutory consumer grievance support."
      icon="fas fa-balance-scale"
      hasPendingClientFields
    >
      <section className="legal-section">
        <h2>1. Business &amp; Customer Support Contact Details</h2>
        <p>
          Customers with order complaints, product quality concerns, delivery disputes, or statutory consumer grievances
          can reach {STORE_DETAILS.businessName} directly using the confirmed contact channels below:
        </p>
        <div className="legal-info-card" style={{ marginTop: '0.75rem' }}>
          <ul style={{ margin: 0, paddingLeft: '1.25rem', display: 'grid', gap: '0.5rem' }}>
            <li>
              <strong>Business Name:</strong> {STORE_DETAILS.businessName}
            </li>
            <li>
              <strong>Physical Store Address:</strong> {STORE_DETAILS.fullAddress} (PIN Code:{' '}
              {STORE_DETAILS.pincode})
            </li>
            <li>
              <strong>Customer Support Email:</strong> <SupportEmailLink />
            </li>
            <li>
              <strong>Customer Support Phone:</strong> <SupportPhoneLink />
            </li>
            <li>
              <strong>Support Hours:</strong> {STORE_DETAILS.supportHours}
            </li>
          </ul>
        </div>
      </section>

      <section className="legal-section">
        <h2>2. How to Submit a Complaint &amp; Receive a Response</h2>
        <ul>
          <li>
            <strong>Submitting a Complaint:</strong> Email <SupportEmailLink /> or call <SupportPhoneLink /> with your
            full name, contact phone number, Order Number (e.g., <code>ORD-...</code>) from{' '}
            <Link to={ROUTES.ORDERS}>My Orders</Link>, a clear description of the issue, and supporting photos or video
            if an article arrived damaged, defective, or incorrect.
          </li>
          <li>
            <strong>How You Will Receive a Response:</strong> Our store support team sends acknowledgments, follow-up
            requests, and resolution updates directly to your email address (from <SupportEmailLink />) or via a return
            phone call to your registered number.
          </li>
          <li>
            <strong>Acknowledgment Timeline:</strong>{' '}
            <Placeholder>[ACKNOWLEDGMENT TIMELINE — TO BE CONFIRMED BY CLIENT]</Placeholder>
          </li>
          <li>
            <strong>Resolution Timeline:</strong>{' '}
            <Placeholder>[RESOLUTION TIMELINE — TO BE CONFIRMED BY CLIENT]</Placeholder>
          </li>
        </ul>
      </section>
    </LegalPageShell>
  );
}
