import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ToastNotice, type ToastNoticeData } from '@/components';
import { ROUTES } from '@/config/routes';
import { useAuth } from '@/context';
import { CURRENCY_SYMBOL } from '@/data';
import { checkoutOrdersApi, isApiError } from '@/services/api';
import {
  runRazorpayCheckoutFlow,
  type RazorpayStage,
} from '@/services/razorpayCheckout';
import type { ApiOrderDetail, ApiOrderStatus, ApiOrderSummary } from '@/types';

const CANCELLABLE_STATUSES = new Set(['pending', 'confirmed', 'processing']);

interface OrderStatusState {
  readonly status?: ApiOrderStatus;
  readonly loading?: boolean;
  readonly error?: string | null;
}

function formatOrderAddress(snapshot: Record<string, unknown> | null | undefined): string {
  if (!snapshot || typeof snapshot !== 'object') {
    return 'Not recorded';
  }
  const parts = [
    snapshot.full_name,
    snapshot.address_line_1,
    snapshot.address_line_2,
    snapshot.city,
    snapshot.state,
    snapshot.pincode ? `- ${String(snapshot.pincode)}` : null,
  ]
    .filter((v) => typeof v === 'string' && v.trim().length > 0)
    .map((v) => String(v).trim());
  return parts.join(', ') || 'Not recorded';
}

function formatOrderDate(dateStr?: string | null): string {
  if (!dateStr) return 'Date not recorded';
  const parsed = new Date(dateStr);
  return Number.isNaN(parsed.getTime()) ? String(dateStr) : parsed.toLocaleString();
}

function safeItemCount(order: ApiOrderSummary | ApiOrderDetail): number {
  if (typeof order.item_count === 'number' && !Number.isNaN(order.item_count)) {
    return order.item_count;
  }
  if (Array.isArray(order.items)) {
    return order.items.length;
  }
  return 0;
}

function getStatusPillColor(statusVal?: string | null): { bg: string; color: string } {
  switch ((statusVal || '').toLowerCase()) {
    case 'confirmed':
    case 'delivered':
    case 'paid':
      return { bg: '#d1fae5', color: '#065f46' };
    case 'cancelled':
    case 'failed':
      return { bg: '#fee2e2', color: '#991b1b' };
    case 'processing':
    case 'shipped':
    case 'out_for_delivery':
      return { bg: '#e0e7ff', color: '#3730a3' };
    default:
      return { bg: '#fef3c7', color: '#92400e' };
  }
}

/** Customer order history, resilient order detail, live status queries, and cancellation */
export function OrdersPage() {
  const { orderId } = useParams<{ orderId?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [paymentStage, setPaymentStage] = useState<'idle' | RazorpayStage>('idle');
  const paymentLockRef = useRef<boolean>(false);

  const [orders, setOrders] = useState<readonly ApiOrderSummary[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<ApiOrderDetail | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isAuthError, setIsAuthError] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastNoticeData | null>(null);

  // Individual order status map: orderId -> OrderStatusState (State 6)
  const [orderStatuses, setOrderStatuses] = useState<Record<string, OrderStatusState>>({});

  const justPlaced = searchParams.get('placed') === '1';

  useEffect(() => {
    document.title = selectedOrder
      ? `Order ${selectedOrder.order_number || selectedOrder.id} - CHOCOCANDY`
      : 'My Orders - CHOCOCANDY';
  }, [selectedOrder]);

  const loadOrdersList = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    setIsAuthError(false);
    try {
      const response = await checkoutOrdersApi.listOrders({
        page,
        page_size: 10,
        status: statusFilter || undefined,
      });
      const validResults = Array.isArray(response?.results) ? response.results : [];
      setOrders(validResults);
      setTotalCount(typeof response?.count === 'number' ? response.count : validResults.length);
      setTotalPages(Math.max(1, typeof response?.total_pages === 'number' ? response.total_pages : 1));
    } catch (err) {
      if (isApiError(err) && (err.status === 401 || err.isAuthError)) {
        setIsAuthError(true);
        setLoadError('Your session has expired. Please sign in again to view your orders.');
      } else {
        setIsAuthError(false);
        setLoadError(
          isApiError(err) ? err.message : 'Unable to load your order history right now.',
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter]);

  const loadOrderDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    try {
      const detail = await checkoutOrdersApi.getOrderDetail(id);
      setSelectedOrder(detail);
    } catch (err) {
      setToast({
        kind: 'danger',
        message: isApiError(err) ? err.message : 'Order details could not be retrieved.',
      });
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const handleFetchLiveStatus = async (targetOrderId: string) => {
    setOrderStatuses((prev) => ({
      ...prev,
      [targetOrderId]: { ...prev[targetOrderId], loading: true, error: null },
    }));

    try {
      const statusRes = await checkoutOrdersApi.getOrderStatus(targetOrderId);
      setOrderStatuses((prev) => ({
        ...prev,
        [targetOrderId]: { status: statusRes, loading: false, error: null },
      }));
    } catch (err) {
      const msg = isApiError(err) ? err.message : 'Live order status is temporarily unavailable.';
      setOrderStatuses((prev) => ({
        ...prev,
        [targetOrderId]: { loading: false, error: msg },
      }));
    }
  };

  useEffect(() => {
    void loadOrdersList();
  }, [loadOrdersList]);

  useEffect(() => {
    if (orderId) {
      void loadOrderDetail(orderId);
    } else {
      setSelectedOrder(null);
    }
  }, [orderId, loadOrderDetail]);

  const handleCancelOrder = async (targetOrderId: string) => {
    if (actionBusyId) return;
    setActionBusyId(targetOrderId);
    try {
      const result = await checkoutOrdersApi.cancelOrder(targetOrderId, cancelReason);
      setToast({
        kind: 'info',
        message: result.message || 'Order cancelled successfully.',
      });
      setCancelReason('');
      setSelectedOrder(result.order);
      await loadOrdersList();
    } catch (err) {
      setToast({
        kind: 'danger',
        message: isApiError(err) ? err.message : 'Unable to cancel this order.',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRetryGatewayPayment = async (targetOrder: ApiOrderDetail) => {
    if (paymentLockRef.current || actionBusyId) return;
    paymentLockRef.current = true;
    setActionBusyId(targetOrder.id);
    try {
      const addrSnapshot = targetOrder.shipping_address_snapshot as Record<string, unknown> | undefined;
      const outcome = await runRazorpayCheckoutFlow({
        order: targetOrder,
        prefill: {
          name:
            (typeof addrSnapshot?.full_name === 'string' && addrSnapshot.full_name) ||
            user?.name ||
            undefined,
          email: user?.email || undefined,
          contact:
            (typeof addrSnapshot?.phone_number === 'string' && addrSnapshot.phone_number) ||
            user?.phone_number ||
            undefined,
        },
        onStageChange: (stage) => setPaymentStage(stage),
      });

      if (outcome.status === 'paid') {
        setSelectedOrder(outcome.order);
        await loadOrdersList();
        setToast({
          kind: 'success',
          title: 'Payment Verified',
          message: `Payment confirmed for order ${outcome.order.order_number}.`,
        });
        return;
      }

      if (outcome.status === 'dismissed') {
        setToast({
          kind: 'warning',
          title: 'Payment Cancelled',
          message: outcome.message,
        });
        return;
      }

      if (outcome.status === 'failed' || outcome.status === 'verification_failed') {
        await Promise.all([loadOrderDetail(targetOrder.id), loadOrdersList()]);
        setToast({
          kind: 'danger',
          title: 'Payment Failed',
          message: outcome.message,
        });
        return;
      }

      setToast({
        kind: outcome.status === 'script_error' ? 'danger' : 'warning',
        title: outcome.status === 'script_error' ? 'Checkout Unavailable' : 'Online Payment Unavailable',
        message: outcome.message,
      });
    } finally {
      paymentLockRef.current = false;
      setActionBusyId(null);
      setPaymentStage('idle');
    }
  };

  return (
    <div className="protected-page-stack">
      <ToastNotice notice={toast} onDismiss={() => setToast(null)} />

      {/* Header Banner */}
      <section className="protected-header-banner">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>
            <i className="fas fa-receipt" aria-hidden="true" style={{ marginRight: '0.5rem' }} />
            My Orders ({totalCount})
          </h1>
          <p style={{ margin: '0.25rem 0 0', opacity: 0.92, fontSize: 'var(--font-size-sm)' }}>
            Track order confirmations, delivery snapshots, payment states, and eligible cancellations.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Link to={ROUTES.PRODUCTS} className="btn events-book-btn">
            Shop More
          </Link>
          <Link to={ROUTES.CART} className="btn" style={{ borderColor: '#fff', color: '#fff' }}>
            Cart
          </Link>
        </div>
      </section>

      {justPlaced && selectedOrder ? (
        <div
          className={`alert ${selectedOrder.payment_status === 'failed' ? 'alert-danger' : 'alert-success'}`}
          role="status"
        >
          <strong>
            {selectedOrder.payment_status === 'paid'
              ? 'Payment Verified & Order Confirmed!'
              : selectedOrder.order_status === 'confirmed'
                ? 'Order Confirmed!'
                : 'Order Created — Pending Payment'}
          </strong>{' '}
          Reference <code>{selectedOrder.order_number}</code> has order status{' '}
          <strong>{selectedOrder.order_status}</strong> and payment status{' '}
          <strong>{selectedOrder.payment_status}</strong>.
        </div>
      ) : null}

      {/* Selected Order Detail Section */}
      {selectedOrder ? (
        <section className="cart-card" aria-label="Selected order details" style={{ display: 'grid', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--gray-900)' }}>
                Order {selectedOrder.order_number || selectedOrder.id}
              </h2>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--gray-500)', marginTop: '0.2rem' }}>
                Placed on {formatOrderDate(selectedOrder.created_at)}
                {selectedOrder.store_name_snapshot || selectedOrder.store_name ? ` • Store: ${selectedOrder.store_name_snapshot || selectedOrder.store_name}` : ''}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <span
                style={{
                  ...getStatusPillColor(selectedOrder.order_status),
                  padding: '0.25rem 0.65rem',
                  borderRadius: '999px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                }}
              >
                Order: {selectedOrder.order_status || 'Unknown'}
              </span>
              <span
                style={{
                  ...getStatusPillColor(selectedOrder.payment_status),
                  padding: '0.25rem 0.65rem',
                  borderRadius: '999px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                }}
              >
                Payment: {selectedOrder.payment_status || 'Unknown'} ({(selectedOrder.payment_method || 'cod').toUpperCase()})
              </span>
              <button
                type="button"
                className="btn btn-outline-primary"
                style={{ fontSize: '0.8rem' }}
                onClick={() => navigate(ROUTES.ORDERS)}
              >
                Close Detail
              </button>
            </div>
          </div>

          <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--gray-700)' }}>
            <strong>Delivery Address:</strong>{' '}
            {formatOrderAddress(selectedOrder.shipping_address_snapshot)}
          </div>

          {selectedOrder.notes ? (
            <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--gray-600)' }}>
              <strong>Delivery Notes:</strong> {selectedOrder.notes}
            </div>
          ) : null}

          {/* Line items (Safe from undefined crashes) */}
          <div style={{ display: 'grid', gap: '0.5rem', borderTop: '1px solid var(--gray-200)', paddingTop: '0.75rem' }}>
            {(selectedOrder.items || []).length > 0 ? (
              (selectedOrder.items || []).map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    fontSize: 'var(--font-size-sm)',
                  }}
                >
                  <span>
                    {item.product_name} &times; {item.quantity}{' '}
                    <span style={{ color: 'var(--gray-500)' }}>
                      ({CURRENCY_SYMBOL}
                      {item.unit_price} each)
                    </span>
                  </span>
                  <strong>
                    {CURRENCY_SYMBOL}
                    {item.total_price}
                  </strong>
                </div>
              ))
            ) : (
              <div style={{ color: 'var(--gray-500)', fontSize: 'var(--font-size-sm)' }}>
                Itemized line details are not available for this historical record.
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gap: '0.25rem', borderTop: '1px solid var(--gray-200)', paddingTop: '0.75rem', fontSize: 'var(--font-size-sm)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Subtotal</span>
              <span>{CURRENCY_SYMBOL}{selectedOrder.subtotal || '0.00'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Shipping</span>
              <span>
                {Number.parseFloat(selectedOrder.shipping_charge || '0') === 0 ? (
                  <span style={{ color: '#059669', fontWeight: 700 }}>FREE</span>
                ) : (
                  `${CURRENCY_SYMBOL}${selectedOrder.shipping_charge || '0.00'}`
                )}
              </span>
            </div>
            {Number.parseFloat(selectedOrder.discount_amount || '0') > 0 ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#065f46' }}>
                <span>Discount {selectedOrder.coupon_code ? `(${selectedOrder.coupon_code})` : ''}</span>
                <span>-{CURRENCY_SYMBOL}{selectedOrder.discount_amount}</span>
              </div>
            ) : null}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '1rem', marginTop: '0.25rem' }}>
              <span>Total Amount</span>
              <span>{CURRENCY_SYMBOL}{selectedOrder.total_amount || '0.00'}</span>
            </div>
          </div>

          {selectedOrder.payment_status === 'failed' &&
          Array.isArray(selectedOrder.payments) &&
          selectedOrder.payments[0]?.failure_reason ? (
            <div className="alert alert-danger" role="alert" style={{ padding: '0.65rem 0.85rem', fontSize: 'var(--font-size-sm)' }}>
              <strong>Last Payment Attempt Failed:</strong> {selectedOrder.payments[0].failure_reason}
            </div>
          ) : null}

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {selectedOrder.payment_method === 'razorpay' &&
            (selectedOrder.payment_status === 'pending' || selectedOrder.payment_status === 'failed') &&
            selectedOrder.order_status === 'pending' ? (
              <button
                type="button"
                className="btn btn-brand-gradient"
                disabled={actionBusyId === selectedOrder.id}
                onClick={() => void handleRetryGatewayPayment(selectedOrder)}
              >
                {actionBusyId === selectedOrder.id
                  ? paymentStage === 'verifying'
                    ? 'Verifying Payment...'
                    : paymentStage === 'modal_open'
                      ? 'Complete in Modal...'
                      : 'Preparing Gateway...'
                  : selectedOrder.payment_status === 'failed'
                    ? 'Retry Online Payment'
                    : 'Complete Online Payment'}
              </button>
            ) : null}

            {CANCELLABLE_STATUSES.has((selectedOrder.order_status || '').toLowerCase()) ? (
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  type="text"
                  className="form-control"
                  style={{ maxWidth: '240px' }}
                  placeholder="Cancellation reason (optional)"
                  aria-label="Cancellation reason"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  style={{ borderColor: '#dc2626', color: '#dc2626' }}
                  disabled={actionBusyId === selectedOrder.id}
                  onClick={() => void handleCancelOrder(selectedOrder.id)}
                >
                  {actionBusyId === selectedOrder.id ? 'Cancelling...' : 'Cancel Order'}
                </button>
              </div>
            ) : null}
          </div>
        </section>
      ) : detailLoading ? (
        <div className="cart-card" style={{ textAlign: 'center', padding: '1.5rem' }}>
          <i className="fas fa-spinner fa-spin" style={{ marginRight: '0.5rem', color: 'var(--brand-purple)' }} />
          Loading order details...
        </div>
      ) : null}

      {/* Filter and Controls Header */}
      {!isAuthError ? (
        <div className="cart-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--gray-900)' }}>Order History</h2>
          <select
            className="form-control"
            aria-label="Filter orders by status"
            style={{ width: 'auto', minWidth: '180px' }}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="processing">Processing</option>
            <option value="shipped">Shipped</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      ) : null}

      {/* =================================================================== */}
      {/* 6 DISTINCT UI STATES                                               */}
      {/* =================================================================== */}

      {/* STATE 1: LOADING STATE */}
      {isLoading ? (
        <div className="cart-card" style={{ textAlign: 'center', padding: '2.5rem' }} role="status">
          <i className="fas fa-circle-notch fa-spin" aria-hidden="true" style={{ fontSize: '2rem', color: 'var(--brand-purple)', marginBottom: '0.75rem' }} />
          <h3 style={{ margin: '0 0 0.4rem', fontSize: '1.1rem' }}>Loading your orders...</h3>
          <p style={{ margin: 0, color: 'var(--gray-500)', fontSize: 'var(--font-size-sm)' }}>
            Retrieving your recent order confirmations and delivery statuses.
          </p>
        </div>

      /* STATE 5: AUTHENTICATION / SESSION-EXPIRED STATE */
      ) : isAuthError ? (
        <div className="cart-card" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }} role="alert">
          <i className="fas fa-lock" aria-hidden="true" style={{ fontSize: '2.5rem', color: '#d97706', marginBottom: '0.75rem' }} />
          <h3 style={{ margin: '0 0 0.4rem' }}>Authentication Required</h3>
          <p style={{ margin: '0 0 1.25rem', color: 'var(--gray-600)', fontSize: 'var(--font-size-sm)' }}>
            {loadError || 'Your session has expired or you are not signed in. Please sign in to view your order history.'}
          </p>
          <Link to={`${ROUTES.LOGIN}?redirect=${encodeURIComponent(ROUTES.ORDERS)}`} className="btn btn-brand-gradient">
            Sign In Again
          </Link>
        </div>

      /* STATE 4: API / NETWORK ERROR STATE */
      ) : loadError ? (
        <div className="cart-card" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }} role="alert">
          <i className="fas fa-exclamation-triangle" aria-hidden="true" style={{ fontSize: '2.5rem', color: '#dc2626', marginBottom: '0.75rem' }} />
          <h3 style={{ margin: '0 0 0.4rem', color: '#991b1b' }}>Unable to Load Orders</h3>
          <p style={{ margin: '0 0 1.25rem', color: 'var(--gray-600)', fontSize: 'var(--font-size-sm)' }}>
            {loadError}
          </p>
          <button
            type="button"
            className="btn btn-brand-gradient"
            onClick={() => void loadOrdersList()}
          >
            Try Again
          </button>
        </div>

      /* STATE 3: EMPTY ORDERS STATE */
      ) : orders.length === 0 ? (
        <div className="cart-card" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }}>
          <i className="fas fa-box-open" aria-hidden="true" style={{ fontSize: '2.5rem', color: 'var(--brand-purple)', marginBottom: '0.75rem' }} />
          <h3 style={{ margin: '0 0 0.4rem' }}>No orders found</h3>
          <p style={{ margin: '0 0 1.25rem', color: 'var(--gray-600)', fontSize: 'var(--font-size-sm)' }}>
            {statusFilter
              ? `No orders found with status "${statusFilter}".`
              : 'Once you place an order at checkout, your confirmation and history appear here.'}
          </p>
          <Link to={ROUTES.PRODUCTS} className="btn btn-brand-gradient">
            Start Shopping
          </Link>
        </div>

      /* STATE 2: SUCCESSFUL ORDERS LIST */
      ) : (
        <div style={{ display: 'grid', gap: '0.85rem' }}>
          {orders.map((order) => {
            const lineCount = safeItemCount(order);
            const liveState = orderStatuses[order.id];

            return (
              <article key={order.id} className="cart-card" style={{ display: 'grid', gap: '0.6rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    <strong style={{ fontSize: '1rem', color: 'var(--gray-900)' }}>
                      {order.order_number || order.id}
                    </strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--gray-500)' }}>
                      {formatOrderDate(order.created_at)} &bull; {lineCount} line item{lineCount === 1 ? '' : 's'}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        ...getStatusPillColor(order.order_status),
                        padding: '0.2rem 0.55rem',
                        borderRadius: '999px',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                      }}
                    >
                      {order.order_status || 'Unknown'}
                    </span>
                    <span
                      style={{
                        ...getStatusPillColor(order.payment_status),
                        padding: '0.2rem 0.55rem',
                        borderRadius: '999px',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                      }}
                    >
                      {(order.payment_method || 'cod').toUpperCase()} / {order.payment_status || 'Unknown'}
                    </span>
                    <strong style={{ color: 'var(--brand-purple)' }}>
                      {CURRENCY_SYMBOL}
                      {order.total_amount || '0.00'}
                    </strong>
                    <button
                      type="button"
                      className="btn btn-outline-primary"
                      style={{ fontSize: '0.78rem', padding: '0.3rem 0.7rem' }}
                      disabled={liveState?.loading}
                      onClick={() => void handleFetchLiveStatus(order.id)}
                    >
                      {liveState?.loading ? 'Checking...' : 'Check Status'}
                    </button>
                    <Link
                      to={`/orders/${order.id}`}
                      className="btn btn-outline-primary"
                      style={{ fontSize: '0.78rem', padding: '0.3rem 0.7rem' }}
                    >
                      View Details
                    </Link>
                  </div>
                </div>

                {/* STATE 6: INDIVIDUAL ORDER STATUS (LIVE OR UNAVAILABLE STATE) */}
                {liveState?.error ? (
                  <div
                    className="alert alert-warning"
                    role="alert"
                    style={{
                      margin: '0.35rem 0 0',
                      padding: '0.4rem 0.75rem',
                      fontSize: '0.8rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.5rem',
                    }}
                  >
                    <span>
                      <i className="fas fa-exclamation-triangle" style={{ marginRight: '0.4rem' }} aria-hidden="true" />
                      Live status unavailable: {liveState.error}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary"
                      style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem' }}
                      onClick={() => void handleFetchLiveStatus(order.id)}
                    >
                      Retry Status
                    </button>
                  </div>
                ) : liveState?.status ? (
                  <div
                    className="alert alert-success"
                    role="status"
                    style={{
                      margin: '0.35rem 0 0',
                      padding: '0.45rem 0.75rem',
                      fontSize: '0.8rem',
                    }}
                  >
                    <strong>Live Tracker:</strong> Order status is <strong>{liveState.status.order_status}</strong> (Payment: <em>{liveState.status.payment_status}</em>).
                    {liveState.status.delivery_estimate ? ` Estimated delivery: ${liveState.status.delivery_estimate}.` : ''}
                    {liveState.status.store_name ? ` Fulfilled by: ${liveState.status.store_name}.` : ''}
                  </div>
                ) : null}
              </article>
            );
          })}

          {totalPages > 1 ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.75rem', marginTop: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-outline-primary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600 }}>
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                className="btn btn-outline-primary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
