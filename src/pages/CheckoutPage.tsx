import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ToastNotice, type ToastNoticeData } from '@/components';
import { ROUTES } from '@/config/routes';
import { useAuth, useCart, useStore } from '@/context';
import { CURRENCY_SYMBOL } from '@/data';
import {
  addressesApi,
  checkoutOrdersApi,
  extractApiErrorDetails,
  generateIdempotencyKey,
  isApiError,
} from '@/services/api';
import {
  runRazorpayCheckoutFlow,
  type RazorpayStage,
} from '@/services/razorpayCheckout';
import type {
  AddressInputPayload,
  ApiAddress,
  ApiCheckoutValidationResponse,
  ApiOrderDetail,
} from '@/types';

const EMPTY_ADDRESS_FORM: AddressInputPayload = {
  full_name: '',
  phone_number: '',
  address_line_1: '',
  address_line_2: '',
  landmark: '',
  city: '',
  state: '',
  pincode: '',
  address_type: 'home',
  is_default: true,
};

/**
 * Full database-backed Checkout page:
 * - Address CRUD + default toggle
 * - Live checkout validation (/api/checkout/validate/)
 * - Idempotent order placement (COD confirmed immediately; Razorpay test-gateway handled safely without faking payment)
 */
export function CheckoutPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { items, summary, appliedCoupon, refreshCart } = useCart();
  const { stores, selectedStoreId, selectedStore } = useStore();

  const [addresses, setAddresses] = useState<readonly ApiAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [chosenStoreId, setChosenStoreId] = useState<number | null>(selectedStoreId);
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'razorpay'>('cod');
  const [notes, setNotes] = useState('');

  const [addressForm, setAddressForm] = useState<AddressInputPayload>(EMPTY_ADDRESS_FORM);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [showAddressForm, setShowAddressForm] = useState<boolean>(false);

  const [validationResult, setValidationResult] = useState<ApiCheckoutValidationResponse | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [gatewayNotice, setGatewayNotice] = useState<string | null>(null);
  const [gatewayNoticeKind, setGatewayNoticeKind] = useState<'warning' | 'danger'>('warning');
  const [pendingRazorpayOrder, setPendingRazorpayOrder] = useState<ApiOrderDetail | null>(null);

  const [isLoadingAddresses, setIsLoadingAddresses] = useState<boolean>(true);
  const [isSavingAddress, setIsSavingAddress] = useState<boolean>(false);
  const [isValidating, setIsValidating] = useState<boolean>(false);
  const [isPlacingOrder, setIsPlacingOrder] = useState<boolean>(false);
  const [paymentStage, setPaymentStage] = useState<'idle' | 'creating_order' | RazorpayStage>('idle');
  const [isRetryingPayment, setIsRetryingPayment] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastNoticeData | null>(null);
  const paymentLockRef = useRef<boolean>(false);

  const [idempotencyKey] = useState<string>(() => generateIdempotencyKey('chk'));

  useEffect(() => {
    document.title = 'Checkout - CHOCOCANDY';
  }, []);

  useEffect(() => {
    if (selectedStoreId !== null && chosenStoreId === null) {
      setChosenStoreId(selectedStoreId);
    } else if (chosenStoreId === null && stores.length > 0) {
      setChosenStoreId(stores[0].id);
    }
  }, [selectedStoreId, chosenStoreId, stores]);

  const loadAddresses = useCallback(async () => {
    setIsLoadingAddresses(true);
    try {
      const list = await addressesApi.list();
      setAddresses(list);
      setSelectedAddressId((current) => {
        if (current && list.some((a) => a.id === current)) {
          return current;
        }
        const defaultAddr = list.find((a) => a.is_default) ?? list[0] ?? null;
        return defaultAddr ? defaultAddr.id : null;
      });
      if (list.length === 0) {
        setShowAddressForm(true);
      }
    } catch (err) {
      setToast({
        kind: 'danger',
        message: isApiError(err) ? err.message : 'Unable to load saved addresses.',
      });
    } finally {
      setIsLoadingAddresses(false);
    }
  }, []);

  useEffect(() => {
    void loadAddresses();
  }, [loadAddresses]);

  const runCheckoutValidation = useCallback(
    async (addressId: string | null, storeId: number | null) => {
      if (items.length === 0 || !addressId) {
        setValidationResult(null);
        setValidationError(null);
        return;
      }
      setIsValidating(true);
      setValidationError(null);
      try {
        const res = await checkoutOrdersApi.validateCheckout({
          address_id: addressId,
          store_id: storeId,
        });
        setValidationResult(res);
        if (storeId === null && res.store?.id) {
          setChosenStoreId(res.store.id);
        }
      } catch (err) {
        setValidationResult(null);
        const details = extractApiErrorDetails(err);
        const errorMsg =
          details.fieldErrors.store_id ||
          details.fieldErrors.address_id ||
          details.fieldErrors.cart ||
          details.message;
        setValidationError(errorMsg);
      } finally {
        setIsValidating(false);
      }
    },
    [items.length],
  );

  useEffect(() => {
    void runCheckoutValidation(selectedAddressId, chosenStoreId);
  }, [selectedAddressId, chosenStoreId, items.length, runCheckoutValidation]);

  const handleSaveAddress = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingAddress) return;
    setIsSavingAddress(true);
    try {
      const payload: AddressInputPayload = {
        ...addressForm,
        address_line_2: addressForm.address_line_2?.trim() || null,
        landmark: addressForm.landmark?.trim() || null,
      };
      const saved = editingAddressId
        ? await addressesApi.update(editingAddressId, payload)
        : await addressesApi.create(payload);

      setToast({
        kind: 'success',
        message: editingAddressId ? 'Address updated.' : 'Delivery address saved.',
      });
      setAddressForm(EMPTY_ADDRESS_FORM);
      setEditingAddressId(null);
      setShowAddressForm(false);
      await loadAddresses();
      setSelectedAddressId(saved.id);
    } catch (err) {
      setToast({
        kind: 'danger',
        message: isApiError(err) ? err.message : 'Please check all address fields cleanly.',
      });
    } finally {
      setIsSavingAddress(false);
    }
  };

  const handleSetDefaultAddress = async (addressId: string) => {
    try {
      await addressesApi.setDefault(addressId);
      setSelectedAddressId(addressId);
      await loadAddresses();
      setToast({ kind: 'success', message: 'Default delivery address updated.' });
    } catch (err) {
      setToast({
        kind: 'danger',
        message: isApiError(err) ? err.message : 'Unable to update default address.',
      });
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    try {
      await addressesApi.remove(addressId);
      setToast({ kind: 'info', message: 'Address removed.' });
      await loadAddresses();
    } catch (err) {
      setToast({
        kind: 'danger',
        message: isApiError(err) ? err.message : 'Unable to delete address.',
      });
    }
  };

  const startEditAddress = (addr: ApiAddress) => {
    setEditingAddressId(addr.id);
    setAddressForm({
      full_name: addr.full_name,
      phone_number: addr.phone_number,
      address_line_1: addr.address_line_1,
      address_line_2: addr.address_line_2 ?? '',
      landmark: addr.landmark ?? '',
      city: addr.city,
      state: addr.state,
      pincode: addr.pincode,
      address_type: addr.address_type,
      is_default: addr.is_default,
    });
    setShowAddressForm(true);
  };

  const launchRazorpayForOrder = async (order: ApiOrderDetail) => {
    const selectedAddr = addresses.find((a) => a.id === selectedAddressId) ?? null;
    const outcome = await runRazorpayCheckoutFlow({
      order,
      prefill: {
        name: selectedAddr?.full_name || user?.name || undefined,
        email: user?.email || undefined,
        contact: selectedAddr?.phone_number || user?.phone_number || undefined,
      },
      onStageChange: (stage) => setPaymentStage(stage),
    });

    if (outcome.status === 'paid') {
      setPendingRazorpayOrder(null);
      setGatewayNotice(null);
      navigate(`/orders/${outcome.order.id}?placed=1&paid=1`);
      return;
    }

    if (outcome.status === 'unavailable') {
      setPendingRazorpayOrder(order);
      setGatewayNoticeKind('warning');
      setGatewayNotice(
        `Order ${order.order_number} is saved as Pending/Unpaid. Online Payment Unavailable: ${outcome.message} Please configure Razorpay test keys or place a Cash on Delivery order instead.`,
      );
      return;
    }

    if (outcome.status === 'dismissed') {
      setPendingRazorpayOrder(order);
      setGatewayNoticeKind('warning');
      setGatewayNotice(outcome.message);
      setToast({ kind: 'warning', title: 'Payment Not Completed', message: outcome.message });
      return;
    }

    if (outcome.status === 'failed' || outcome.status === 'verification_failed') {
      setPendingRazorpayOrder({
        ...order,
        payment_status: 'failed',
      });
      setGatewayNoticeKind('danger');
      setGatewayNotice(outcome.message);
      setToast({ kind: 'danger', title: 'Payment Failed', message: outcome.message });
      return;
    }

    setPendingRazorpayOrder(order);
    setGatewayNoticeKind('danger');
    setGatewayNotice(outcome.message);
    setToast({ kind: 'danger', title: 'Checkout Unavailable', message: outcome.message });
  };

  const handlePlaceOrder = async () => {
    if (paymentLockRef.current || isPlacingOrder) return;
    if (items.length === 0) {
      setToast({ kind: 'warning', message: 'Your cart is empty.' });
      return;
    }
    if (!selectedAddressId) {
      setToast({ kind: 'warning', message: 'Select or add a delivery address first.' });
      return;
    }

    paymentLockRef.current = true;
    setIsPlacingOrder(true);
    setPaymentStage('creating_order');
    setGatewayNotice(null);
    try {
      const order = await checkoutOrdersApi.createOrder({
        address_id: selectedAddressId,
        store_id: chosenStoreId,
        payment_method: paymentMethod,
        idempotency_key: idempotencyKey,
        notes: notes.trim() || null,
      });

      await refreshCart();

      if (paymentMethod === 'cod') {
        navigate(`/orders/${order.id}?placed=1`);
        return;
      }

      await launchRazorpayForOrder(order);
    } catch (err) {
      const details = extractApiErrorDetails(err);
      const errorMsg =
        details.fieldErrors.store_id ||
        details.fieldErrors.address_id ||
        details.fieldErrors.cart ||
        details.message;
      setToast({
        kind: 'danger',
        message: errorMsg,
      });
    } finally {
      paymentLockRef.current = false;
      setIsPlacingOrder(false);
      setPaymentStage('idle');
    }
  };

  const handleRetryPendingRazorpay = async () => {
    if (!pendingRazorpayOrder || paymentLockRef.current || isRetryingPayment) return;
    paymentLockRef.current = true;
    setIsRetryingPayment(true);
    try {
      await launchRazorpayForOrder(pendingRazorpayOrder);
    } finally {
      paymentLockRef.current = false;
      setIsRetryingPayment(false);
      setPaymentStage('idle');
    }
  };

  const displaySummary = useMemo(() => {
    if (validationResult) {
      return {
        subtotal: Number.parseFloat(validationResult.summary.subtotal),
        shipping: Number.parseFloat(validationResult.summary.shipping_charge),
        discount: Number.parseFloat(validationResult.summary.discount_amount),
        grandTotal: Number.parseFloat(validationResult.summary.total_amount),
        itemCount: validationResult.summary.total_quantity,
      };
    }
    return summary;
  }, [validationResult, summary]);

  return (
    <div className="protected-page-stack">
      <ToastNotice notice={toast} onDismiss={() => setToast(null)} />

      <section className="protected-header-banner">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>
            <i className="fas fa-shopping-bag" aria-hidden="true" style={{ marginRight: '0.5rem' }} />
            Secure Checkout
          </h1>
          <p style={{ margin: '0.25rem 0 0', opacity: 0.92, fontSize: 'var(--font-size-sm)' }}>
            {user ? `Signed in as ${user.name || user.email} (${user.email})` : ''}
            {user && selectedStore ? ' • ' : ''}
            {selectedStore
              ? `Delivering via ${selectedStore.name}`
              : !user
                ? 'Select your delivery address, verify serviceability, and confirm your order.'
                : 'Select your delivery address, verify serviceability, and confirm your order.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Link to={ROUTES.CART} className="btn events-book-btn">
            Back to Cart
          </Link>
          <Link to={ROUTES.ORDERS} className="btn" style={{ borderColor: '#fff', color: '#fff' }}>
            My Orders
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

      {gatewayNotice && pendingRazorpayOrder ? (
        <div
          className={`alert ${gatewayNoticeKind === 'danger' ? 'alert-danger' : 'alert-warning'}`}
          role="alert"
          style={{ display: 'grid', gap: '0.65rem' }}
        >
          <strong>
            {pendingRazorpayOrder.payment_status === 'failed'
              ? 'Online Payment Status: Attempt Failed'
              : 'Online Payment Status: Pending Verification'}
          </strong>
          <p style={{ margin: 0 }}>{gatewayNotice}</p>
          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-brand-gradient"
              disabled={isRetryingPayment || isPlacingOrder}
              onClick={() => void handleRetryPendingRazorpay()}
            >
              {isRetryingPayment
                ? paymentStage === 'verifying'
                  ? 'Verifying Payment...'
                  : 'Opening Razorpay...'
                : pendingRazorpayOrder.payment_status === 'failed'
                  ? 'Retry Online Payment'
                  : 'Complete Online Payment'}
            </button>
            <Link to={`/orders/${pendingRazorpayOrder.id}`} className="btn btn-outline-primary">
              View Order {pendingRazorpayOrder.order_number}
            </Link>
            <Link to={ROUTES.ORDERS} className="btn btn-outline-primary">
              Manage Orders
            </Link>
          </div>
        </div>
      ) : null}

      <div className="cart-layout">
        {/* Left column: Addresses & Payment */}
        <section style={{ display: 'grid', gap: '1rem' }} aria-label="Delivery and payment options">
          {/* Address selector */}
          <div className="cart-card" style={{ display: 'grid', gap: '0.85rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--gray-900)' }}>
                1. Delivery Address
              </h2>
              <button
                type="button"
                className="btn btn-outline-primary"
                style={{ fontSize: '0.82rem' }}
                onClick={() => {
                  setEditingAddressId(null);
                  setAddressForm(EMPTY_ADDRESS_FORM);
                  setShowAddressForm((prev) => !prev);
                }}
              >
                {showAddressForm ? 'Hide Form' : '+ Add New Address'}
              </button>
            </div>

            {isLoadingAddresses ? (
              <p style={{ margin: 0, color: 'var(--gray-500)' }}>Loading saved addresses...</p>
            ) : addresses.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--gray-600)', fontSize: 'var(--font-size-sm)' }}>
                No saved addresses yet. Add a delivery address below to continue.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: '0.65rem' }}>
                {addresses.map((addr) => {
                  const isSelected = selectedAddressId === addr.id;
                  return (
                    <div
                      key={addr.id}
                      style={{
                        border: isSelected ? '2px solid var(--brand-purple)' : '1px solid var(--gray-200)',
                        borderRadius: '10px',
                        padding: '0.75rem',
                        background: isSelected ? '#faf5ff' : '#fff',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <label style={{ display: 'flex', gap: '0.6rem', cursor: 'pointer', flex: 1 }}>
                        <input
                          type="radio"
                          name="deliveryAddress"
                          checked={isSelected}
                          onChange={() => setSelectedAddressId(addr.id)}
                        />
                        <div style={{ fontSize: 'var(--font-size-sm)' }}>
                          <strong>{addr.full_name}</strong> ({addr.address_type.toUpperCase()}){' '}
                          {addr.is_default ? (
                            <span style={{ color: 'var(--brand-purple)', fontWeight: 700, fontSize: '0.75rem' }}>
                              • Default
                            </span>
                          ) : null}
                          <div style={{ color: 'var(--gray-700)', marginTop: '0.15rem' }}>
                            {addr.address_line_1}
                            {addr.address_line_2 ? `, ${addr.address_line_2}` : ''}, {addr.city},{' '}
                            {addr.state} - <strong>{addr.pincode}</strong>
                          </div>
                          <div style={{ color: 'var(--gray-500)', fontSize: '0.78rem' }}>
                            Phone: {addr.phone_number}
                          </div>
                        </div>
                      </label>

                      <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'flex-start' }}>
                        {!addr.is_default ? (
                          <button
                            type="button"
                            className="btn btn-outline-primary"
                            style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem' }}
                            onClick={() => void handleSetDefaultAddress(addr.id)}
                          >
                            Set Default
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="btn btn-outline-primary"
                          style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem' }}
                          onClick={() => startEditAddress(addr)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-primary"
                          style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem', color: '#dc2626', borderColor: '#dc2626' }}
                          onClick={() => void handleDeleteAddress(addr.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {showAddressForm ? (
              <form
                onSubmit={handleSaveAddress}
                style={{ display: 'grid', gap: '0.65rem', paddingTop: '0.75rem', borderTop: '1px solid var(--gray-200)' }}
              >
                <h3 style={{ margin: 0, fontSize: '1rem' }}>
                  {editingAddressId ? 'Edit Address' : 'New Delivery Address'}
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.6rem' }}>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Full Name *"
                    required
                    value={addressForm.full_name}
                    onChange={(e) => setAddressForm((p) => ({ ...p, full_name: e.target.value }))}
                  />
                  <input
                    type="tel"
                    className="form-control"
                    placeholder="10-digit Phone *"
                    required
                    value={addressForm.phone_number}
                    onChange={(e) => setAddressForm((p) => ({ ...p, phone_number: e.target.value }))}
                  />
                </div>
                <input
                  type="text"
                  className="form-control"
                  placeholder="House / Street / Area (Line 1) *"
                  required
                  value={addressForm.address_line_1}
                  onChange={(e) => setAddressForm((p) => ({ ...p, address_line_1: e.target.value }))}
                />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.6rem' }}>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Apartment / Floor (Optional)"
                    value={addressForm.address_line_2 ?? ''}
                    onChange={(e) => setAddressForm((p) => ({ ...p, address_line_2: e.target.value }))}
                  />
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Landmark (Optional)"
                    value={addressForm.landmark ?? ''}
                    onChange={(e) => setAddressForm((p) => ({ ...p, landmark: e.target.value }))}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.6rem' }}>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="City *"
                    required
                    value={addressForm.city}
                    onChange={(e) => setAddressForm((p) => ({ ...p, city: e.target.value }))}
                  />
                  <input
                    type="text"
                    className="form-control"
                    placeholder="State *"
                    required
                    value={addressForm.state}
                    onChange={(e) => setAddressForm((p) => ({ ...p, state: e.target.value }))}
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className="form-control"
                    placeholder="6-digit Pincode *"
                    required
                    value={addressForm.pincode}
                    onChange={(e) => setAddressForm((p) => ({ ...p, pincode: e.target.value }))}
                  />
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <select
                    className="form-control"
                    style={{ width: 'auto' }}
                    aria-label="Address type"
                    value={addressForm.address_type}
                    onChange={(e) =>
                      setAddressForm((p) => ({
                        ...p,
                        address_type: e.target.value as 'home' | 'work' | 'other',
                      }))
                    }
                  >
                    <option value="home">Home</option>
                    <option value="work">Work</option>
                    <option value="other">Other</option>
                  </select>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: 'var(--font-size-sm)' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(addressForm.is_default)}
                      onChange={(e) => setAddressForm((p) => ({ ...p, is_default: e.target.checked }))}
                    />
                    <span>Set as default</span>
                  </label>
                  <button type="submit" className="btn btn-brand-gradient" disabled={isSavingAddress}>
                    {isSavingAddress ? 'Saving...' : 'Save Address'}
                  </button>
                </div>
              </form>
            ) : null}
          </div>

          {/* Fulfillment Store & Notes */}
          <div className="cart-card" style={{ display: 'grid', gap: '0.75rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--gray-900)' }}>
              2. Store &amp; Delivery Notes
            </h2>
            <div
              className="checkout-store-display"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                background: '#F9F5FF',
                border: '1px solid #E9D5FF',
                borderRadius: '10px',
                padding: '0.75rem 1rem',
              }}
            >
              <span style={{ fontSize: '1.25rem' }} aria-hidden="true">📍</span>
              <div>
                <strong style={{ color: 'var(--brand-purple)', display: 'block' }}>CHOCOCANDY Flagship — Davangere</strong>
                <span style={{ fontSize: '0.82rem', color: 'var(--gray-600)' }}>
                  Dispatched directly from Davangere store &bull; Express local delivery across serviceable pincodes
                </span>
              </div>
            </div>

            <textarea
              className="form-control"
              rows={2}
              placeholder="Delivery instructions (e.g. Deliver after 5 PM)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {/* Payment method */}
          <div className="cart-card" style={{ display: 'grid', gap: '0.75rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--gray-900)' }}>
              3. Payment Method
            </h2>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
              <input
                type="radio"
                name="paymentMethod"
                value="cod"
                checked={paymentMethod === 'cod'}
                onChange={() => setPaymentMethod('cod')}
              />
              <span>
                <strong>Cash on Delivery (COD)</strong> — Confirmed immediately upon checkout.
              </span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
              <input
                type="radio"
                name="paymentMethod"
                value="razorpay"
                checked={paymentMethod === 'razorpay'}
                onChange={() => setPaymentMethod('razorpay')}
              />
              <span>
                <strong>Online Payment (Razorpay)</strong> — Creates order awaiting verified gateway settlement.
              </span>
            </label>
          </div>
        </section>

        {/* Right column: Summary & Place Order */}
        <aside className="cart-summary-card" aria-label="Checkout summary">
          <h2 style={{ margin: '0 0 0.85rem', fontSize: '1.15rem', color: 'var(--gray-900)' }}>
            Order Summary ({displaySummary.itemCount} item{displaySummary.itemCount === 1 ? '' : 's'})
          </h2>

          {items.length === 0 && !pendingRazorpayOrder ? (
            <div style={{ color: 'var(--gray-600)', fontSize: 'var(--font-size-sm)' }}>
              Your cart is empty. <Link to={ROUTES.PRODUCTS}>Continue shopping</Link>.
            </div>
          ) : (
            <>
              <div className="cart-summary-row">
                <span>Subtotal</span>
                <span>{CURRENCY_SYMBOL}{displaySummary.subtotal.toFixed(2)}</span>
              </div>
              <div className="cart-summary-row">
                <span>Shipping</span>
                <span>
                  {displaySummary.shipping === 0 && displaySummary.subtotal > 399 ? (
                    <span className="cart-shipping-free" style={{ color: '#059669', fontWeight: 700 }}>
                      FREE
                    </span>
                  ) : (
                    <>
                      {CURRENCY_SYMBOL}{displaySummary.shipping.toFixed(2)}
                    </>
                  )}
                </span>
              </div>

              {displaySummary.itemCount > 0 ? (
                displaySummary.subtotal > 399 ? (
                  <div
                    className="free-delivery-badge"
                    role="status"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.5rem 0.75rem',
                      borderRadius: 'var(--radius-md, 8px)',
                      background: '#ecfdf5',
                      color: '#065f46',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      margin: '0.45rem 0 0.65rem',
                    }}
                  >
                    <i className="fas fa-truck" aria-hidden="true" style={{ color: '#059669' }} />
                    <span>You've unlocked FREE delivery!</span>
                  </div>
                ) : (
                  <div
                    className="free-delivery-incentive"
                    role="status"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.5rem 0.75rem',
                      borderRadius: 'var(--radius-md, 8px)',
                      background: '#fdf4ff',
                      border: '1px solid #f0abfc',
                      color: '#86198f',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      margin: '0.45rem 0 0.65rem',
                    }}
                  >
                    <i className="fas fa-shipping-fast" aria-hidden="true" style={{ color: '#a21caf' }} />
                    <span>
                      Add {CURRENCY_SYMBOL}
                      {displaySummary.subtotal % 1 === 0
                        ? 400 - displaySummary.subtotal
                        : (400 - displaySummary.subtotal).toFixed(2)}{' '}
                      more to unlock FREE delivery!
                    </span>
                  </div>
                )
              ) : null}
              {displaySummary.discount > 0 ? (
                <div className="cart-summary-row" style={{ color: '#065f46', fontWeight: 600 }}>
                  <span>Discount {appliedCoupon ? `(${appliedCoupon.code})` : ''}</span>
                  <span>-{CURRENCY_SYMBOL}{displaySummary.discount.toFixed(2)}</span>
                </div>
              ) : null}

              <div className="cart-grand-total-row">
                <span>Grand Total</span>
                <span className="cart-grand-total-amount">
                  {CURRENCY_SYMBOL}{displaySummary.grandTotal.toFixed(2)}
                </span>
              </div>

              {isValidating ? (
                <p style={{ fontSize: '0.8rem', color: 'var(--gray-500)', margin: '0.5rem 0' }}>
                  Validating address, stock &amp; serviceability...
                </p>
              ) : validationError ? (
                <div className="alert alert-danger" role="alert" style={{ fontSize: '0.82rem', padding: '0.6rem', margin: '0.65rem 0' }}>
                  {validationError}
                </div>
              ) : validationResult ? (
                <div className="alert alert-success" role="status" style={{ fontSize: '0.82rem', padding: '0.6rem', margin: '0.65rem 0' }}>
                  {validationResult.pincode_serviceable
                    ? `Serviceable pincode verified${validationResult.store ? ` via ${validationResult.store.name}` : ''}.`
                    : 'Delivery address checked.'}
                </div>
              ) : null}

              <button
                type="button"
                className="btn cart-checkout-btn cart-checkout-btn--ready"
                style={{ width: '100%', marginTop: '0.5rem' }}
                disabled={
                  items.length === 0 ||
                  !selectedAddressId ||
                  isValidating ||
                  Boolean(validationError) ||
                  isPlacingOrder
                }
                onClick={() => void handlePlaceOrder()}
              >
                <i className="fas fa-check-circle" aria-hidden="true" />
                <span>
                  {isPlacingOrder
                    ? paymentStage === 'preparing'
                      ? 'Preparing Payment...'
                      : paymentStage === 'modal_open'
                        ? 'Complete Payment in Modal...'
                        : paymentStage === 'verifying'
                          ? 'Verifying Payment...'
                          : 'Creating Order...'
                    : paymentMethod === 'cod'
                      ? 'Place COD Order'
                      : 'Proceed to Payment'}
                </span>
              </button>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
