import type {
  ApiStore,
  ApiStoreServiceabilityResponse,
  Store,
} from '@/types';
import { apiClient } from './client';

export function mapApiStore(store: ApiStore): Store {
  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    pincodes: store.serviceable_pincodes ?? [],
    city: store.city,
    state: store.state,
    address: store.address,
    hasServiceablePincodes: Boolean(store.has_serviceable_pincodes),
  };
}

export const storesApi = {
  async listStores(): Promise<readonly Store[]> {
    const response = await apiClient.get<{
      readonly count: number;
      readonly results: readonly ApiStore[];
    }>('/stores/');
    return response.results.map(mapApiStore);
  },

  async getStoreDetail(storeId: number): Promise<Store> {
    const response = await apiClient.get<ApiStore>(`/stores/${storeId}/`);
    return mapApiStore(response);
  },

  checkServiceability(pincode: string): Promise<ApiStoreServiceabilityResponse> {
    return apiClient.get<ApiStoreServiceabilityResponse>('/stores/serviceability/', {
      query: { pincode: pincode.trim() },
    });
  },
};
