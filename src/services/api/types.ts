/** Shared TypeScript contracts for the CHOCOCANDY REST API foundation. */

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type QueryParamPrimitive = string | number | boolean;

export type QueryParamValue =
  | QueryParamPrimitive
  | null
  | undefined
  | readonly QueryParamPrimitive[];

export type QueryParams = Readonly<Record<string, QueryParamValue>>;

export interface JwtTokenPair {
  readonly access: string;
  readonly refresh: string;
}

export interface TokenRefreshResponse {
  readonly access: string;
  readonly refresh?: string;
}

export interface BackendErrorDetail {
  readonly code?: string;
  readonly message?: string;
  readonly status_code?: number;
  readonly details?: unknown;
}

export interface BackendErrorEnvelope {
  readonly success?: boolean;
  readonly error?: BackendErrorDetail;
  readonly detail?: string;
}

export type TransportErrorCode =
  | 'HTTP_ERROR'
  | 'NETWORK_ERROR'
  | 'TIMEOUT_ERROR'
  | 'PARSE_ERROR'
  | 'AUTH_REFRESH_FAILED'
  | 'ABORTED';

export interface ApiRequestOptions<TBody = unknown> {
  readonly method?: HttpMethod;
  readonly query?: QueryParams;
  readonly body?: TBody;
  readonly headers?: HeadersInit;
  readonly timeoutMs?: number;
  readonly signal?: AbortSignal;
  /** Do not attach Authorization Bearer header and do not run 401 refresh flow. */
  readonly skipAuth?: boolean;
  /** Disable automatic 401 token refresh/retry for this request. */
  readonly skipAuthRefresh?: boolean;
}

export type MethodRequestOptions<TBody = unknown> = Omit<ApiRequestOptions<TBody>, 'method' | 'body'>;

export interface TokenStore {
  getTokens(): JwtTokenPair | null;
  getAccessToken(): string | null;
  getRefreshToken(): string | null;
  setTokens(tokens: JwtTokenPair): void;
  clearTokens(): void;
}

export interface ApiClientConfig {
  readonly baseUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchFn?: typeof fetch;
  readonly tokenStore?: TokenStore;
  readonly refreshPath?: string;
  readonly noRefreshPaths?: readonly string[];
  readonly onAuthFailure?: () => void;
}

export interface ApiClient {
  readonly baseUrl: string;
  readonly refreshTokens: () => Promise<JwtTokenPair>;
  readonly subscribeAuthFailure: (listener: () => void) => () => void;
  readonly request: <TResponse, TBody = unknown>(
    path: string,
    options?: ApiRequestOptions<TBody>,
  ) => Promise<TResponse>;
  readonly get: <TResponse>(
    path: string,
    options?: MethodRequestOptions<never>,
  ) => Promise<TResponse>;
  readonly post: <TResponse, TBody = unknown>(
    path: string,
    body?: TBody,
    options?: MethodRequestOptions<TBody>,
  ) => Promise<TResponse>;
  readonly put: <TResponse, TBody = unknown>(
    path: string,
    body?: TBody,
    options?: MethodRequestOptions<TBody>,
  ) => Promise<TResponse>;
  readonly patch: <TResponse, TBody = unknown>(
    path: string,
    body?: TBody,
    options?: MethodRequestOptions<TBody>,
  ) => Promise<TResponse>;
  readonly delete: <TResponse, TBody = unknown>(
    path: string,
    options?: Omit<ApiRequestOptions<TBody>, 'method'>,
  ) => Promise<TResponse>;
}

/** Shared backend user profile shape returned by /api/auth/ endpoints. */
export interface ApiUserProfile {
  readonly id: number;
  readonly email: string;
  readonly first_name: string;
  readonly last_name: string;
  readonly phone_number: string | null;
  readonly date_of_birth: string | null;
  readonly profile_picture: string | null;
  readonly role: string;
  readonly date_joined: string;
}

export interface ApiLoginPayload {
  readonly email: string;
  readonly password: string;
}

export interface ApiRegisterPayload {
  readonly first_name: string;
  readonly last_name: string;
  readonly email: string;
  readonly phone_number: string;
  readonly password: string;
  readonly password_confirm: string;
  readonly date_of_birth?: string | null;
}

export interface ApiAuthSessionResponse {
  readonly message: string;
  readonly user: ApiUserProfile;
  readonly tokens: JwtTokenPair;
}

export interface ApiProfileUpdatePayload {
  readonly first_name?: string;
  readonly last_name?: string;
  readonly phone_number?: string | null;
  readonly date_of_birth?: string | null;
  readonly profile_picture?: string | null;
}

export interface ApiProfileUpdateResponse {
  readonly message: string;
  readonly user: ApiUserProfile;
}

export interface ApiForgotPasswordPayload {
  readonly email: string;
}

export interface ApiResetPasswordPayload {
  readonly token: string;
  readonly uid?: string;
  readonly new_password: string;
  readonly new_password_confirm: string;
}

export interface ApiChangePasswordPayload {
  readonly current_password: string;
  readonly new_password: string;
  readonly new_password_confirm: string;
}

export interface ApiMessageResponse {
  readonly message: string;
}
