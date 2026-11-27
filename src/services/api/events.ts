import type {
  ApiEventInquiry,
  ApiPaginatedResponse,
  CreateEventInquiryPayload,
  EventInquiryStatus,
  EventInquiryType,
} from '@/types';
import { apiClient } from './client';

export const eventsApi = {
  listMyInquiries(params: { page?: number; page_size?: number } = {}): Promise<
    ApiPaginatedResponse<ApiEventInquiry>
  > {
    return apiClient.get<ApiPaginatedResponse<ApiEventInquiry>>('/events/inquiries/', {
      query: params,
    });
  },

  createInquiry(payload: CreateEventInquiryPayload): Promise<{
    readonly message: string;
    readonly inquiry: ApiEventInquiry;
  }> {
    return apiClient.post('/events/inquiries/', payload);
  },

  listAdminInquiries(
    params: {
      page?: number;
      page_size?: number;
      inquiry_status?: EventInquiryStatus;
      event_type?: EventInquiryType;
      store_id?: number;
    } = {},
  ): Promise<ApiPaginatedResponse<ApiEventInquiry>> {
    return apiClient.get<ApiPaginatedResponse<ApiEventInquiry>>('/events/inquiries/admin/', {
      query: params,
    });
  },

  updateAdminInquiryStatus(
    inquiryId: string,
    inquiryStatus: EventInquiryStatus,
  ): Promise<ApiEventInquiry> {
    return apiClient.patch<ApiEventInquiry>(
      `/events/inquiries/admin/${encodeURIComponent(inquiryId)}/`,
      { inquiry_status: inquiryStatus },
    );
  },
};
