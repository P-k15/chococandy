import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ToastNotice, type ToastNoticeData } from '@/components';
import { ROUTES } from '@/config/routes';
import { useAuth, useStore } from '@/context';
import { eventsApi, isApiError } from '@/services/api';
import type { ApiEventInquiry, EventInquiryType } from '@/types';

const EVENT_TYPE_OPTIONS: readonly { readonly value: EventInquiryType; readonly label: string; readonly icon: string }[] = [
  { value: 'birthday', label: 'Birthday', icon: 'fas fa-birthday-cake' },
  { value: 'anniversary', label: 'Anniversary', icon: 'fas fa-heart' },
  { value: 'baby_shower', label: 'Baby Shower', icon: 'fas fa-baby-carriage' },
  { value: 'other', label: 'Other Celebration', icon: 'fas fa-gift' },
];

/** Event Decoration Inquiry page connected to `/api/events/inquiries/` */
export function EventsPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { stores, selectedStoreId } = useStore();

  const [eventType, setEventType] = useState<EventInquiryType>('birthday');
  const [customerName, setCustomerName] = useState<string>(
    user ? `${user.first_name} ${user.last_name}`.trim() || user.email : '',
  );
  const [email, setEmail] = useState<string>(user?.email ?? '');
  const [phoneNumber, setPhoneNumber] = useState<string>(user?.phone_number ?? '');
  const [storeId, setStoreId] = useState<number | null>(selectedStoreId);
  const [eventDate, setEventDate] = useState<string>('');
  const [guestCount, setGuestCount] = useState<string>('');
  const [message, setMessage] = useState<string>('');

  const [inquiries, setInquiries] = useState<readonly ApiEventInquiry[]>([]);
  const [isLoadingList, setIsLoadingList] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastNoticeData | null>(null);

  useEffect(() => {
    if (selectedStoreId && !storeId) {
      setStoreId(selectedStoreId);
    } else if (!storeId && stores.length > 0) {
      setStoreId(stores[0].id);
    }
  }, [selectedStoreId, storeId, stores]);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || `${user.first_name} ${user.last_name}`.trim() || user.email);
      setEmail((prev) => prev || user.email);
      setPhoneNumber((prev) => prev || user.phone_number || '');
    }
  }, [user]);

  useEffect(() => {
    if (selectedStoreId !== null && storeId === null) {
      setStoreId(selectedStoreId);
    }
  }, [selectedStoreId, storeId]);

  const loadMyInquiries = useCallback(async () => {
    setIsLoadingList(true);
    try {
      const response = await eventsApi.listMyInquiries({ page_size: 10 });
      setInquiries(response.results);
    } catch {
      // List stays empty cleanly without crashing the page
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadMyInquiries();
  }, [loadMyInquiries]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    setSubmitError(null);

    const parsedGuests = guestCount.trim() ? Number.parseInt(guestCount.trim(), 10) : null;
    if (parsedGuests !== null && (!Number.isFinite(parsedGuests) || parsedGuests < 1)) {
      setSubmitError('Estimated guest count must be a positive number.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await eventsApi.createInquiry({
        event_type: eventType,
        customer_name: customerName.trim(),
        email: email.trim(),
        phone_number: phoneNumber.trim(),
        store_id: storeId,
        event_date: eventDate.trim() || null,
        guest_count: parsedGuests,
        message: message.trim() || null,
      });
      setToast({
        kind: 'success',
        title: 'Inquiry Submitted',
        message: res.message,
      });
      setMessage('');
      setGuestCount('');
      setEventDate('');
      await loadMyInquiries();
    } catch (err) {
      setSubmitError(
        isApiError(err) ? err.message : 'Unable to submit your event inquiry right now.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="protected-page-stack">
      <ToastNotice notice={toast} onDismiss={() => setToast(null)} />

      <section className="protected-header-banner">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>
            <i className="fas fa-birthday-cake" aria-hidden="true" style={{ marginRight: '0.5rem' }} />
            Event Decoration Services
          </h1>
          <p style={{ margin: '0.25rem 0 0', opacity: 0.92, fontSize: 'var(--font-size-sm)' }}>
            Tell our styling coordinators about your celebration and we will contact you with tailored options.
          </p>
        </div>

        <div className="events-banner-actions">
          <Link to={ROUTES.PRODUCTS} className="btn events-book-btn">
            Browse Party Supplies
          </Link>
          <Link to={ROUTES.HOME} className="btn" style={{ borderColor: '#fff', color: '#fff' }}>
            Back to Home
          </Link>
          <button
            type="button"
            className="btn"
            style={{ borderColor: '#fff', color: '#fff', background: 'rgba(255,255,255,0.14)' }}
            onClick={() => void logout().then(() => navigate(ROUTES.HOME))}
          >
            Logout
          </button>
        </div>
      </section>

      <div className="events-page-layout">
        <form className="events-form-card" onSubmit={handleSubmit}>
          <h2>Request Event Decoration Consultation</h2>

          {submitError ? (
            <div className="alert alert-danger" role="alert">
              {submitError}
            </div>
          ) : null}

          <div className="events-field-group">
            <span className="events-field-label">Occasion Type</span>
            <div className="events-occasion-grid">
              {EVENT_TYPE_OPTIONS.map((opt) => {
                const selected = eventType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`events-occasion-btn${selected ? ' events-occasion-btn--active' : ''}`}
                    onClick={() => setEventType(opt.value)}
                  >
                    <i className={opt.icon} aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="events-form-row--2col">
            <div className="events-field-group">
              <label htmlFor="eventCustomerName" className="events-field-label">
                Your Name *
              </label>
              <input
                id="eventCustomerName"
                type="text"
                className="form-control"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>
            <div className="events-field-group">
              <label htmlFor="eventCustomerEmail" className="events-field-label">
                Email Address *
              </label>
              <input
                id="eventCustomerEmail"
                type="email"
                className="form-control"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="events-form-row--3col">
            <div className="events-field-group">
              <label htmlFor="eventCustomerPhone" className="events-field-label">
                Phone Number *
              </label>
              <input
                id="eventCustomerPhone"
                type="tel"
                className="form-control"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
              />
            </div>
            <div className="events-field-group">
              <label htmlFor="eventDateInput" className="events-field-label">
                Event Date
              </label>
              <input
                id="eventDateInput"
                type="date"
                className="form-control"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
              />
            </div>
            <div className="events-field-group">
              <label htmlFor="eventGuestCount" className="events-field-label">
                Estimated Guests
              </label>
              <input
                id="eventGuestCount"
                type="number"
                min="1"
                max="10000"
                className="form-control"
                placeholder="e.g. 40"
                value={guestCount}
                onChange={(e) => setGuestCount(e.target.value)}
              />
            </div>
          </div>

          <div className="events-form-row--1col">
            <div className="events-field-group">
              <label className="events-field-label">
                Event Location &amp; Venue
              </label>
              <div
                className="events-location-card"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  padding: '0.65rem 1rem',
                  background: '#F9F5FF',
                  border: '1px solid #E9D5FF',
                  borderRadius: '10px',
                  fontSize: '0.92rem',
                }}
              >
                <span style={{ fontSize: '1.25rem' }} aria-hidden="true">📍</span>
                <div>
                  <strong style={{ color: 'var(--brand-purple)', display: 'block' }}>CHOCOCANDY Flagship — Davangere</strong>
                  <span style={{ fontSize: '0.82rem', color: 'var(--gray-600)' }}>Physical Store &amp; Private Party Hall: Davangere, Karnataka</span>
                </div>
              </div>
            </div>
          </div>

          <div className="events-form-row--1col">
            <div className="events-field-group">
              <label htmlFor="eventNotes" className="events-field-label">
                Theme / Decoration Preferences
              </label>
              <textarea
                id="eventNotes"
                className="form-control events-textarea"
                rows={3}
                placeholder="Colors, venue type, balloon arch preferences, custom banner wording..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-brand-gradient" disabled={isSubmitting}>
            {isSubmitting ? 'Submitting Inquiry...' : 'Submit Event Inquiry'}
          </button>
        </form>

        <aside className="events-inquiries-card" aria-label="Submitted inquiries">
          <h2>Your Recent Inquiries</h2>
          {isLoadingList ? (
            <p style={{ margin: 0, color: 'var(--gray-500)', fontSize: 'var(--font-size-sm)' }}>
              Loading submitted inquiries...
            </p>
          ) : inquiries.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--gray-600)', fontSize: 'var(--font-size-sm)' }}>
              You have not submitted any event decoration inquiries yet.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '0.7rem' }}>
              {inquiries.map((item) => (
                <div
                  key={item.id}
                  style={{
                    border: '1px solid var(--gray-200)',
                    borderRadius: '8px',
                    padding: '0.65rem',
                    fontSize: 'var(--font-size-sm)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <strong>{item.event_type_display}</strong>
                    <span
                      style={{
                        background: '#e0e7ff',
                        color: '#3730a3',
                        padding: '0.15rem 0.5rem',
                        borderRadius: '999px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                      }}
                    >
                      {item.inquiry_status_display}
                    </span>
                  </div>
                  <div style={{ color: 'var(--gray-600)', fontSize: '0.78rem', marginTop: '0.2rem' }}>
                    {item.event_date ? `Event Date: ${item.event_date}` : 'Date flexible'}
                    {item.guest_count ? ` • ${item.guest_count} guests` : ''}
                  </div>
                  {item.message ? (
                    <div style={{ color: 'var(--gray-700)', fontSize: '0.78rem', marginTop: '0.25rem' }}>
                      {item.message}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
