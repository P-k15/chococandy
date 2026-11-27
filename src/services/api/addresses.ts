import type {
  AddressInputPayload,
  ApiAddress,
} from '@/types';
import { apiClient } from './client';

export const addressesApi = {
  async list(): Promise<readonly ApiAddress[]> {
    const response = await apiClient.get<
      readonly ApiAddress[] | { readonly results?: readonly ApiAddress[] }
    >('/addresses/');
    if (Array.isArray(response)) {
      return response;
    }
    if (response && typeof response === 'object' && Array.isArray((response as { results?: readonly ApiAddress[] }).results)) {
      return (response as { results: readonly ApiAddress[] }).results;
    }
    return [];
  },

  create(payload: AddressInputPayload): Promise<ApiAddress> {
    return apiClient.post<ApiAddress>('/addresses/', payload);
  },

  getDetail(addressId: string): Promise<ApiAddress> {
    return apiClient.get<ApiAddress>(`/addresses/${encodeURIComponent(addressId)}/`);
  },

  update(addressId: string, payload: Partial<AddressInputPayload>): Promise<ApiAddress> {
    return apiClient.patch<ApiAddress>(`/addresses/${encodeURIComponent(addressId)}/`, payload);
  },

  remove(addressId: string): Promise<void> {
    return apiClient.delete<void>(`/addresses/${encodeURIComponent(addressId)}/`);
  },

  setDefault(addressId: string): Promise<ApiAddress> {
    return apiClient.post<ApiAddress>(`/addresses/${encodeURIComponent(addressId)}/set-default/`);
  },
};
