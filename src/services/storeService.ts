import { STORES } from '@/data';
import type { PincodeChangeResult, Store, StoreState } from '@/types';
import { getDefaultStorage, readJsonStorage, writeJsonStorage, type StorageAdapter } from './storage';

export const STORE_STORAGE_KEY = 'decornxt_store_v1';

interface PersistedStoreSelection {
  readonly selectedStoreId: number | null;
  readonly selectedPincode: string | null;
}

const EMPTY_STORE_SELECTION: PersistedStoreSelection = {
  selectedStoreId: null,
  selectedPincode: null,
};

export function createStoreService(storage: StorageAdapter = getDefaultStorage()) {
  const load = (): PersistedStoreSelection =>
    readJsonStorage<PersistedStoreSelection>(STORE_STORAGE_KEY, EMPTY_STORE_SELECTION, storage);
  const save = (selection: PersistedStoreSelection): StoreState => {
    writeJsonStorage(STORE_STORAGE_KEY, selection, storage);
    return {
      ...selection,
      stores: STORES,
    };
  };

  return {
    getStores(): readonly Store[] {
      return STORES;
    },

    getStoreState(): StoreState {
      const selection = load();
      return {
        selectedStoreId: selection.selectedStoreId,
        selectedPincode: selection.selectedPincode,
        stores: STORES,
      };
    },

    getSelectedStore(): Store | null {
      const { selectedStoreId } = load();
      if (selectedStoreId === null) {
        return null;
      }
      return STORES.find((store) => store.id === selectedStoreId) ?? null;
    },

    selectStore(storeId: number | null, preferredPincode?: string): PincodeChangeResult {
      if (storeId === null) {
        save(EMPTY_STORE_SELECTION);
        return {
          success: true,
          message: 'Store selection cleared.',
        };
      }

      const store = STORES.find((item) => item.id === storeId);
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

      save({
        selectedStoreId: store.id,
        selectedPincode: targetPincode,
      });

      return {
        success: true,
        message: `Store changed to ${store.name} (${targetPincode}).`,
        storeId: store.id,
        pincode: targetPincode,
      };
    },

    selectByPincode(pincode: string): PincodeChangeResult {
      const normalized = pincode.trim();
      const matched = STORES.find((store) => store.pincodes.includes(normalized));
      if (!matched) {
        return {
          success: false,
          message: `Delivery is not currently available for pincode ${normalized}.`,
        };
      }

      save({
        selectedStoreId: matched.id,
        selectedPincode: normalized,
      });

      return {
        success: true,
        message: `Delivery pincode set to ${normalized} (${matched.name}).`,
        storeId: matched.id,
        pincode: normalized,
      };
    },

    clearStore(): StoreState {
      return save(EMPTY_STORE_SELECTION);
    },
  };
}

export const storeService = createStoreService();
