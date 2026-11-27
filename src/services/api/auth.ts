import type { AuthenticatedUser } from '@/types';
import { apiClient, getApiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import { isApiError } from './errors';
import { tokenStore as defaultTokenStore } from './tokenStorage';
import type {
  ApiAuthSessionResponse,
  ApiClient,
  ApiChangePasswordPayload,
  ApiForgotPasswordPayload,
  ApiLoginPayload,
  ApiMessageResponse,
  ApiProfileUpdatePayload,
  ApiProfileUpdateResponse,
  ApiRegisterPayload,
  ApiResetPasswordPayload,
  ApiUserProfile,
  JwtTokenPair,
  TokenStore,
} from './types';

export interface AuthTransport {
  readonly login: (payload: ApiLoginPayload) => Promise<ApiAuthSessionResponse>;
  readonly register: (payload: ApiRegisterPayload) => Promise<ApiAuthSessionResponse>;
  readonly refreshToken: () => Promise<JwtTokenPair>;
  readonly getCurrentUser: () => Promise<ApiUserProfile>;
  readonly updateProfile: (payload: ApiProfileUpdatePayload) => Promise<ApiProfileUpdateResponse>;
  readonly forgotPassword: (payload: ApiForgotPasswordPayload) => Promise<ApiMessageResponse>;
  readonly resetPassword: (payload: ApiResetPasswordPayload) => Promise<ApiMessageResponse>;
  readonly changePassword: (payload: ApiChangePasswordPayload) => Promise<ApiMessageResponse>;
  readonly logout: () => Promise<void>;
  readonly subscribeAuthFailure: (listener: () => void) => () => void;
}

/** Map Django UserProfileSerializer payload into frontend AuthenticatedUser shape. */
export function mapApiUserProfile(profile: ApiUserProfile): AuthenticatedUser {
  const fullName = `${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim();
  return {
    id: String(profile.id),
    backendId: profile.id,
    email: profile.email,
    first_name: profile.first_name ?? '',
    last_name: profile.last_name ?? '',
    name: fullName,
    phone_number: profile.phone_number ?? null,
    mobile: profile.phone_number ?? '',
    date_of_birth: profile.date_of_birth ?? null,
    profile_picture: profile.profile_picture ?? null,
    role: profile.role,
    date_joined: profile.date_joined,
  };
}

function persistSessionTokens(store: TokenStore, tokens: JwtTokenPair): void {
  store.setTokens({
    access: tokens.access,
    refresh: tokens.refresh,
  });
}

/**
 * REST auth transport helpers integrating Django /api/auth/ endpoints and unified JWT refresh.
 */
export function createAuthTransport(
  getClient: () => ApiClient = getApiClient,
  store: TokenStore = defaultTokenStore,
): AuthTransport {
  const sendLogoutBlacklist = (
    client: ApiClient,
    refresh: string,
    accessToken?: string,
  ): Promise<ApiMessageResponse> =>
    client.post<ApiMessageResponse, { readonly refresh: string }>(
      API_ENDPOINTS.auth.logout,
      { refresh },
      {
        skipAuthRefresh: true,
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      },
    );

  return {
    async login(payload: ApiLoginPayload): Promise<ApiAuthSessionResponse> {
      const response = await getClient().post<ApiAuthSessionResponse, ApiLoginPayload>(
        API_ENDPOINTS.auth.login,
        payload,
        { skipAuth: true, skipAuthRefresh: true },
      );
      persistSessionTokens(store, response.tokens);
      return response;
    },

    async register(payload: ApiRegisterPayload): Promise<ApiAuthSessionResponse> {
      const response = await getClient().post<ApiAuthSessionResponse, ApiRegisterPayload>(
        API_ENDPOINTS.auth.register,
        payload,
        { skipAuth: true, skipAuthRefresh: true },
      );
      persistSessionTokens(store, response.tokens);
      return response;
    },

    refreshToken(): Promise<JwtTokenPair> {
      return getClient().refreshTokens();
    },

    getCurrentUser(): Promise<ApiUserProfile> {
      return getClient().get<ApiUserProfile>(API_ENDPOINTS.auth.me);
    },

    updateProfile(payload: ApiProfileUpdatePayload): Promise<ApiProfileUpdateResponse> {
      return getClient().patch<ApiProfileUpdateResponse, ApiProfileUpdatePayload>(
        API_ENDPOINTS.auth.me,
        payload,
      );
    },

    forgotPassword(payload: ApiForgotPasswordPayload): Promise<ApiMessageResponse> {
      return getClient().post<ApiMessageResponse, ApiForgotPasswordPayload>(
        API_ENDPOINTS.auth.forgotPassword,
        payload,
        { skipAuth: true, skipAuthRefresh: true },
      );
    },

    resetPassword(payload: ApiResetPasswordPayload): Promise<ApiMessageResponse> {
      return getClient().post<ApiMessageResponse, ApiResetPasswordPayload>(
        API_ENDPOINTS.auth.resetPassword,
        payload,
        { skipAuth: true, skipAuthRefresh: true },
      );
    },

    changePassword(payload: ApiChangePasswordPayload): Promise<ApiMessageResponse> {
      return getClient().post<ApiMessageResponse, ApiChangePasswordPayload>(
        API_ENDPOINTS.auth.changePassword,
        payload,
      );
    },

    async logout(): Promise<void> {
      const client = getClient();
      const currentRefresh = store.getRefreshToken();
      if (!currentRefresh) {
        store.clearTokens();
        return;
      }

      try {
        try {
          await sendLogoutBlacklist(client, currentRefresh);
        } catch (error) {
          // If the access token is expired (401), run one shared refresh so we can
          // blacklist the latest rotated refresh token using the fresh access token.
          if (isApiError(error) && error.status === 401 && store.getRefreshToken()) {
            const rotatedTokens = await client.refreshTokens();
            await sendLogoutBlacklist(client, rotatedTokens.refresh, rotatedTokens.access);
          }
        }
      } catch {
        // Remote blacklisting is best-effort when the server is unreachable or tokens are already
        // rejected; local credentials are always cleared in the finally block below.
      } finally {
        store.clearTokens();
      }
    },

    subscribeAuthFailure(listener: () => void): () => void {
      return getClient().subscribeAuthFailure(listener);
    },
  };
}

export const authTransport: AuthTransport = createAuthTransport(() => apiClient, defaultTokenStore);
