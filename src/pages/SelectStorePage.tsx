import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ToastNotice, type ToastNoticeData } from '@/components';
import { ROUTES } from '@/config/routes';
import { useCart, useStore } from '@/context';

const PINCODE_RE = /^\d{6}$/;

/**
 * Store and delivery pincode selector page matching #storeSelect options
 * and persisting store state via StoreContext.
 */
export function SelectStorePage() {
  const {
    stores,
    selectedStoreId,
    selectedStore,
    selectedPincode,
    selectStore,
    selectByPincode,
    clearStore,
    verifyPincodeServiceability,
    storesLoading,
    storesError,
    refreshStores,
  } = useStore();
  const { cartCount, clearCart } = useCart();

  const [pincodeInput, setPincodeInput] = useState(selectedPincode ?? '');
  const [checkingPincode, setCheckingPincode] = useState(false);
  const [pendingSwitch, setPendingSwitch] = useState<{ storeId: number; pincode?: string } | null>(null);
  const [toast, setToast] = useState<ToastNoticeData | null>(null);

  useEffect(() => {
    document.title = 'Select Store - CHOCOCANDY';
  }, []);

  useEffect(() => {
    if (selectedPincode) {
      setPincodeInput(selectedPincode);
    }
  }, [selectedPincode]);

  const applyStoreSelection = (storeId: number, pincode?: string, bypassConfirm = false) => {
    const isDifferentStore = selectedStoreId !== null && selectedStoreId !== storeId;
    if (!bypassConfirm && isDifferentStore && cartCount > 0) {
      setPendingSwitch({ storeId, pincode });
      return;
    }

    const result = selectStore(storeId, pincode);
    setPendingSwitch(null);

    if (!result.success) {
      setToast({ kind: 'warning', message: result.message });
      return;
    }

    if (isDifferentStore && cartCount > 0) {
      void clearCart();
    }
    setToast({ kind: 'success', message: result.message });
  };

  const handlePincodeSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = pincodeInput.trim();
    if (!PINCODE_RE.test(cleaned)) {
      setToast({
        kind: 'danger',
        message: 'Please enter a valid 6-digit delivery pincode.',
      });
      return;
    }

    const hadCart = cartCount > 0;
    const prevStoreId = selectedStoreId;
    setCheckingPincode(true);
    try {
      const apiResult = await verifyPincodeServiceability(cleaned);
      if (!apiResult.is_serviceable) {
        setToast({ kind: 'warning', message: apiResult.message });
        return;
      }
      const matchedStoreId = apiResult.stores[0]?.id ?? null;
      if (hadCart && prevStoreId !== null && matchedStoreId !== null && matchedStoreId !== prevStoreId) {
        void clearCart();
      }
      setToast({ kind: 'success', message: apiResult.message });
    } catch {
      const fallback = selectByPincode(cleaned);
      setToast({
        kind: fallback.success ? 'success' : 'warning',
        message: fallback.message,
      });
    } finally {
      setCheckingPincode(false);
    }
  };

  return (
    <div className="protected-page-stack">
      <ToastNotice notice={toast} onDismiss={() => setToast(null)} />

      <section className="protected-header-banner">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>
            <i className="fas fa-map-marker-alt" aria-hidden="true" style={{ marginRight: '0.5rem' }} />
            Select Delivery Store &amp; Pincode
          </h1>
          <p style={{ margin: '0.25rem 0 0', opacity: 0.92, fontSize: 'var(--font-size-sm)' }}>
            {selectedStore
              ? `Current store: ${selectedStore.name}${selectedPincode ? ` (${selectedPincode})` : ''}`
              : 'Choose a store or check your delivery pincode to continue.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Link to={ROUTES.PRODUCTS} className="btn events-book-btn">
            Browse Products
          </Link>
          <Link to={ROUTES.HOME} className="btn" style={{ borderColor: '#fff', color: '#fff' }}>
            Back to Home
          </Link>
        </div>
      </section>

      {pendingSwitch ? (
        <div className="alert alert-warning" role="alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <span>
            Switching stores will clear your current cart ({cartCount} item{cartCount === 1 ? '' : 's'}). Proceed with store change?
          </span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => applyStoreSelection(pendingSwitch.storeId, pendingSwitch.pincode, true)}
            >
              Confirm Switch
            </button>
            <button
              type="button"
              className="btn btn-outline-primary"
              onClick={() => setPendingSwitch(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {/* Pincode Check Card */}
      <section className="cart-card" aria-label="Pincode availability check">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.1rem', color: 'var(--gray-900)' }}>
          Verify Delivery Pincode
        </h2>
        <form
          onSubmit={handlePincodeSubmit}
          style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', maxWidth: '460px' }}
        >
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            className="form-control"
            placeholder="Enter 6-digit pincode (e.g. 577501)"
            aria-label="Delivery pincode"
            value={pincodeInput}
            onChange={(event) => setPincodeInput(event.target.value)}
            style={{ flex: 1, minWidth: '200px' }}
          />
          <button type="submit" className="btn btn-brand-gradient" disabled={checkingPincode}>
            {checkingPincode ? 'Checking...' : 'Check Pincode'}
          </button>
        </form>
      </section>

      {storesError ? (
        <div className="alert alert-danger" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
          <span>{storesError}</span>
          <button type="button" className="btn btn-outline-primary" onClick={() => void refreshStores()}>
            Retry
          </button>
        </div>
      ) : null}

      {/* Store Options */}
      <section className="store-select-grid" aria-label="Available stores">
        {storesLoading && stores.length === 0 ? (
          <div className="cart-card" style={{ color: 'var(--gray-600)' }}>
            Loading available store locations...
          </div>
        ) : null}
        {stores.map((store) => {
          const isSelected = selectedStoreId === store.id;
          return (
            <article
              key={store.id}
              className={`store-option-card${isSelected ? ' store-option-card--selected' : ''}`}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--brand-purple)' }}>
                  <i className="fas fa-store" aria-hidden="true" style={{ marginRight: '0.45rem' }} />
                  {store.name}
                </h2>
                {isSelected ? (
                  <span className="badge badge-discount">Active</span>
                ) : null}
              </div>

              {store.pincodes.length > 0 ? (
                <>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--gray-600)' }}>
                    Serviceable Pincodes:
                  </div>
                  <div className="pincode-chip-row">
                    {store.pincodes.map((pin) => {
                      const activePin = isSelected && selectedPincode === pin;
                      return (
                        <button
                          key={pin}
                          type="button"
                          className={`pincode-chip-btn${activePin ? ' pincode-chip-btn--active' : ''}`}
                          onClick={() => applyStoreSelection(store.id, pin)}
                        >
                          {pin}
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <p style={{ margin: 0, fontSize: 'var(--font-size-sm)', color: 'var(--gray-500)' }}>
                  No pincodes currently listed for this store.
                </p>
              )}

              <div>
                <button
                  type="button"
                  className="btn btn-brand-gradient"
                  onClick={() => applyStoreSelection(store.id)}
                >
                  {isSelected ? 'Selected' : `Select ${store.name}`}
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {selectedStore ? (
        <div>
          <button
            type="button"
            className="btn btn-outline-primary"
            onClick={() => {
              clearStore();
              setToast({ kind: 'info', message: 'Store selection cleared.' });
            }}
          >
            Clear Selected Store
          </button>
        </div>
      ) : null}
    </div>
  );
}
