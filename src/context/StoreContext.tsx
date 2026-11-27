import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { isApiError, storesApi } from '@/services/api';
import {
  getDefaultStorage,
  readJsonStorage,
  removeStorageKey,
  writeJsonStorage,
} from '@/services/storage';
import type {
  ApiStoreServiceabilityResponse,
  PincodeChangeResult,
  Store,
} from '@/types';

export const PRIMARY_STORE_SELECTION_STORAGE_KEY = 'chococandy_store_selection_v1';
export const LEGACY_STORE_SELECTION_STORAGE_KEY = 'cocodly_store_selection_v1';
export const STORE_SELECTION_STORAGE_KEY = PRIMARY_STORE_SELECTION_STORAGE_KEY;

interface PersistedStoreSelection {
  readonly selectedStoreId: number | null;
  readonly selectedPincode: string | null;
}

const EMPTY_SELECTION: PersistedStoreSelection = {
  selectedStoreId: null,
  selectedPincode: null,
};

export interface StoreContextValue {
  readonly stores: readonly Store[];
  readonly selectedStoreId: number | null;
  readonly selectedPincode: string | null;
  readonly selectedStore: Store | null;
  readonly storesLoading: boolean;
  readonly storesError: string | null;
  readonly selectStore: (storeId: number | null, preferredPincode?: string) => PincodeChangeResult;
  readonly selectByPincode: (pincode: string) => PincodeChangeResult;
  readonly changePincode: (pincode: string) => PincodeChangeResult;
  readonly verifyPincodeServiceability: (pincode: string) => Promise<ApiStoreServiceabilityResponse>;
  readonly clearStore: () => void;
  readonly refreshStores: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

function loadPersistedSelection(): PersistedStoreSelection {
  const storage = getDefaultStorage();
  const primary = readJsonStorage<PersistedStoreSelection>(
    PRIMARY_STORE_SELECTION_STORAGE_KEY,
    EMPTY_SELECTION,
    storage,
  );
  if (primary.selectedStoreId !== null || primary.selectedPincode !== null) {
    return primary;
  }
  const legacy = readJsonStorage<PersistedStoreSelection>(
    LEGACY_STORE_SELECTION_STORAGE_KEY,
    EMPTY_SELECTION,
    storage,
  );
  if (legacy.selectedStoreId !== null || legacy.selectedPincode !== null) {
    return legacy;
  }
  return EMPTY_SELECTION;
}

function savePersistedSelection(selection: PersistedStoreSelection): void {
  const storage = getDefaultStorage();
  writeJsonStorage(PRIMARY_STORE_SELECTION_STORAGE_KEY, selection, storage);
  removeStorageKey(LEGACY_STORE_SELECTION_STORAGE_KEY, storage);
}

export function StoreProvider({ children }: { readonly children: ReactNode }) {
  const initialSelection = useMemo(() => loadPersistedSelection(), []);
  const [stores, setStores] = useState<readonly Store[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<number | null>(
    initialSelection.selectedStoreId,
  );
  const [selectedPincode, setSelectedPincode] = useState<string | null>(
    initialSelection.selectedPincode,
  );
  const [storesLoading, setStoresLoading] = useState<boolean>(true);
  const [storesError, setStoresError] = useState<string | null>(null);

  const refreshStores = useCallback(async () => {
    setStoresLoading(true);
    setStoresError(null);
    try {
      const loaded = await storesApi.listStores();
      setStores(loaded);
      setSelectedStoreId((currentId) => {
        const davangereStore =
          loaded.find((item) =>
            item.name.toLowerCase().includes('davangere') ||
            (item.slug && item.slug.toLowerCase().includes('davangere'))
          ) ?? loaded[0] ?? null;

        if (currentId === null) {
          if (davangereStore) {
            const defaultPincode =
              davangereStore.pincodes.length > 0 ? davangereStore.pincodes[0] : null;
            setSelectedPincode(defaultPincode);
            savePersistedSelection({
              selectedStoreId: davangereStore.id,
              selectedPincode: defaultPincode,
            });
            return davangereStore.id;
          }
          return null;
        }
        const matched = loaded.find((item) => item.id === currentId);
        if (!matched) {
          if (davangereStore) {
            const defaultPincode =
              davangereStore.pincodes.length > 0 ? davangereStore.pincodes[0] : null;
            setSelectedPincode(defaultPincode);
            savePersistedSelection({
              selectedStoreId: davangereStore.id,
              selectedPincode: defaultPincode,
            });
            return davangereStore.id;
          }
          savePersistedSelection(EMPTY_SELECTION);
          setSelectedPincode(null);
          return null;
        }
        return currentId;
      });
    } catch (err) {
      const message = isApiError(err)
        ? err.message
        : 'Unable to load store locations from the server.';
      setStoresError(message);
    } finally {
      setStoresLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshStores();
  }, [refreshStores]);

  const selectedStore = useMemo(
    () => (selectedStoreId !== null ? stores.find((s) => s.id === selectedStoreId) ?? null : null),
    [stores, selectedStoreId],
  );

  const selectStore = useCallback(
    (storeId: number | null, preferredPincode?: string): PincodeChangeResult => {
      if (storeId === null) {
        setSelectedStoreId(null);
        setSelectedPincode(null);
        savePersistedSelection(EMPTY_SELECTION);
        return {
          success: true,
          message: 'Store selection cleared.',
        };
      }

      const store = stores.find((item) => item.id === storeId);
      if (!store) {
        return {
          success: false,
          message: 'Selected store not found.',
        };
      }

      if (store.pincodes.length === 0) {
        return {
          success: false,
          message: 'No pincodes available for this store',
        };
      }

      const targetPincode =
        preferredPincode && store.pincodes.includes(preferredPincode)
          ? preferredPincode
          : store.pincodes[0];

      setSelectedStoreId(store.id);
      setSelectedPincode(targetPincode);
      savePersistedSelection({ selectedStoreId: store.id, selectedPincode: targetPincode });

      return {
        success: true,
        message: `Store changed to ${store.name} (${targetPincode}).`,
        storeId: store.id,
        pincode: targetPincode,
      };
    },
    [stores],
  );

  const changePincode = useCallback(
    (pincode: string): PincodeChangeResult => {
      const normalized = pincode.trim();
      if (!/^\d{6}$/.test(normalized)) {
        return {
          success: false,
          message: 'Enter a valid 6-digit delivery pincode.',
        };
      }

      const currentStore =
        selectedStoreId !== null ? stores.find((item) => item.id === selectedStoreId) ?? null : null;

      if (currentStore && currentStore.pincodes.includes(normalized)) {
        setSelectedPincode(normalized);
        savePersistedSelection({ selectedStoreId: currentStore.id, selectedPincode: normalized });
        return {
          success: true,
          message: `Pincode updated to ${normalized} (${currentStore.name}).`,
          storeId: currentStore.id,
          pincode: normalized,
        };
      }

      const matchingStore = stores.find((item) => item.pincodes.includes(normalized));
      if (!matchingStore) {
        return {
          success: false,
          message: `Delivery is currently unavailable for pincode ${normalized}.`,
        };
      }

      setSelectedStoreId(matchingStore.id);
      setSelectedPincode(normalized);
      savePersistedSelection({ selectedStoreId: matchingStore.id, selectedPincode: normalized });
      return {
        success: true,
        message: `Delivery available via ${matchingStore.name} (${normalized}).`,
        storeId: matchingStore.id,
        pincode: normalized,
      };
    },
    [stores, selectedStoreId],
  );

  const verifyPincodeServiceability = useCallback(
    async (pincode: string): Promise<ApiStoreServiceabilityResponse> => {
      const result = await storesApi.checkServiceability(pincode);
      if (result.is_serviceable && result.stores.length > 0) {
        const matched = result.stores[0];
        setSelectedStoreId(matched.id);
        setSelectedPincode(result.pincode);
        savePersistedSelection({
          selectedStoreId: matched.id,
          selectedPincode: result.pincode,
        });
      }
      return result;
    },
    [],
  );

  const clearStore = useCallback(() => {
    setSelectedStoreId(null);
    setSelectedPincode(null);
    savePersistedSelection(EMPTY_SELECTION);
  }, []);

  const value = useMemo<StoreContextValue>(
    () => ({
      stores,
      selectedStoreId,
      selectedPincode,
      selectedStore,
      storesLoading,
      storesError,
      selectStore,
      selectByPincode: changePincode,
      changePincode,
      verifyPincodeServiceability,
      clearStore,
      refreshStores,
    }),
    [
      stores,
      selectedStoreId,
      selectedPincode,
      selectedStore,
      storesLoading,
      storesError,
      selectStore,
      changePincode,
      verifyPincodeServiceability,
      clearStore,
      refreshStores,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside a StoreProvider.');
  }
  return ctx;
}
