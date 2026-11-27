import {
  DEFAULT_API_TIMEOUT_MS,
  getFrontendEnv,
  normalizeApiBaseUrl,
} from '@/config/env';
import { API_ENDPOINTS } from './endpoints';
import { ApiError, parseApiErrorFromBody } from './errors';
import { tokenStore as defaultTokenStore } from './tokenStorage';
import type {
  ApiClient,
  ApiClientConfig,
  ApiRequestOptions,
  HttpMethod,
  JwtTokenPair,
  MethodRequestOptions,
  QueryParams,
  TokenRefreshResponse,
} from './types';

const DEFAULT_NO_REFRESH_PATHS: readonly string[] = [
  API_ENDPOINTS.auth.login,
  API_ENDPOINTS.auth.register,
  API_ENDPOINTS.auth.tokenRefresh,
  API_ENDPOINTS.auth.forgotPassword,
  API_ENDPOINTS.auth.resetPassword,
];

function stripTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, '') || '/';
}

function hasBasePathPrefix(pathname: string, basePath: string): boolean {
  if (basePath === '/') {
    return true;
  }
  return pathname === basePath || pathname.startsWith(`${basePath}/`);
}

function appendQueryParams(url: URL, query?: QueryParams): void {
  if (!query) {
    return;
  }

  for (const [key, rawValue] of Object.entries(query)) {
    if (rawValue === undefined || rawValue === null) {
      continue;
    }

    if (Array.isArray(rawValue)) {
      for (const item of rawValue) {
        if (item !== undefined && item !== null) {
          url.searchParams.append(key, String(item));
        }
      }
      continue;
    }

    url.searchParams.set(key, String(rawValue));
  }
}

export function buildApiUrl(baseUrl: string, path: string, query?: QueryParams): URL {
  const rawTarget = /^https?:\/\//i.test(path)
    ? path
    : path.length === 0 || path === '/'
      ? `${baseUrl}/`
      : `${baseUrl}/${path.replace(/^\/+/, '')}`;

  const url = new URL(rawTarget);
  appendQueryParams(url, query);
  return url;
}

function normalizeRelativeApiPath(url: URL, baseUrlObject: URL): string {
  const basePath = stripTrailingSlashes(baseUrlObject.pathname);
  const normalizedPathname = stripTrailingSlashes(url.pathname);
  if (basePath === '/') {
    return normalizedPathname;
  }
  if (!hasBasePathPrefix(normalizedPathname, basePath)) {
    return normalizedPathname;
  }
  const sliced = normalizedPathname.slice(basePath.length);
  return sliced.length > 0 ? sliced : '/';
}

function isFormDataBody(body: unknown): body is FormData {
  return typeof FormData !== 'undefined' && body instanceof FormData;
}

function isRawFetchBody(body: unknown): body is BodyInit {
  if (typeof body === 'string') {
    return true;
  }
  if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) {
    return true;
  }
  if (typeof Blob !== 'undefined' && body instanceof Blob) {
    return true;
  }
  if (typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer) {
    return true;
  }
  if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(body)) {
    return true;
  }
  if (typeof ReadableStream !== 'undefined' && body instanceof ReadableStream) {
    return true;
  }
  return false;
}

function serializeRequestBody(
  method: HttpMethod,
  body: unknown,
  headers: Headers,
): BodyInit | undefined {
  if (method === 'GET' || body === undefined || body === null) {
    return undefined;
  }

  if (isFormDataBody(body)) {
    // Remove any caller-supplied Content-Type so the runtime adds multipart/form-data + boundary.
    headers.delete('Content-Type');
    return body;
  }

  if (isRawFetchBody(body)) {
    return body;
  }

  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return JSON.stringify(body);
}

function parseResponseText<TResponse>(
  response: Response,
  rawText: string,
  requestUrl: string,
): TResponse {
  if (response.status === 204 || response.status === 205 || rawText.trim().length === 0) {
    return undefined as TResponse;
  }

  const contentType = response.headers.get('content-type') ?? '';
  const trimmed = rawText.trim();
  const expectsJson =
    contentType.toLowerCase().includes('application/json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[');

  if (!expectsJson) {
    return rawText as unknown as TResponse;
  }

  try {
    return JSON.parse(rawText) as TResponse;
  } catch {
    throw new ApiError({
      message: 'Received malformed JSON response from server.',
      status: response.status,
      code: 'PARSE_ERROR',
      requestUrl,
    });
  }
}

function isDefinitiveRefreshRejection(status: number): boolean {
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
}

function resolveFetchFunction(customFetch?: typeof fetch): typeof fetch {
  if (customFetch) {
    return customFetch;
  }
  if (typeof globalThis.fetch !== 'function') {
    throw new Error('Global fetch implementation is unavailable in this runtime.');
  }
  return globalThis.fetch.bind(globalThis);
}

interface TimedResponsePayload {
  readonly response: Response;
  readonly rawText: string;
}

/**
 * Create a Fetch-based CHOCOCANDY API client with typed JSON/FormData handling,
 * full header+body AbortController timeouts, standardized error normalization,
 * Bearer JWT injection, and single-flight 401 refresh + single retry protection.
 */
export function createApiClient(config: ApiClientConfig = {}): ApiClient {
  const resolvedBaseUrl = config.baseUrl
    ? normalizeApiBaseUrl(config.baseUrl, 'ApiClientConfig.baseUrl')
    : getFrontendEnv().apiBaseUrl;
  const baseUrlObject = new URL(resolvedBaseUrl);
  const basePath = stripTrailingSlashes(baseUrlObject.pathname);

  const defaultTimeoutMs =
    config.timeoutMs ?? (config.baseUrl ? DEFAULT_API_TIMEOUT_MS : getFrontendEnv().apiTimeoutMs);
  const fetchImpl = resolveFetchFunction(config.fetchFn);
  const store = config.tokenStore ?? defaultTokenStore;
  const refreshPath = config.refreshPath ?? API_ENDPOINTS.auth.tokenRefresh;
  const noRefreshSet = new Set(
    (config.noRefreshPaths ?? DEFAULT_NO_REFRESH_PATHS).map((item) => stripTrailingSlashes(item)),
  );

  let activeRefreshPromise: Promise<JwtTokenPair> | null = null;
  const authFailureListeners = new Set<() => void>();

  async function executeTimedRequest(
    requestUrl: string,
    init: RequestInit,
    timeoutMs: number,
    externalSignal?: AbortSignal,
  ): Promise<TimedResponsePayload> {
    if (externalSignal?.aborted) {
      throw new ApiError({
        message: 'Request was aborted.',
        status: null,
        code: 'ABORTED',
        requestUrl,
      });
    }

    const controller = new AbortController();
    let timedOut = false;
    let callerAborted = false;
    let resolvedResponse: Response | undefined;

    let rejectControl: ((reason: ApiError) => void) | undefined;
    const controlPromise = new Promise<never>((_resolve, reject) => {
      rejectControl = reject;
    });
    controlPromise.catch(() => {});

    const handleExternalAbort = () => {
      callerAborted = true;
      controller.abort();
      rejectControl?.(
        new ApiError({
          message: 'Request was aborted.',
          status: null,
          code: 'ABORTED',
          requestUrl,
        }),
      );
    };

    if (externalSignal) {
      externalSignal.addEventListener('abort', handleExternalAbort, { once: true });
    }

    let timerId: ReturnType<typeof setTimeout> | undefined;
    if (timeoutMs > 0 && Number.isFinite(timeoutMs)) {
      timerId = setTimeout(() => {
        timedOut = true;
        controller.abort();
        rejectControl?.(
          new ApiError({
            message: `Request timed out after ${timeoutMs}ms.`,
            status: null,
            code: 'TIMEOUT_ERROR',
            isTimeoutError: true,
            requestUrl,
          }),
        );
      }, timeoutMs);
    }

    const toTransportError = (error?: unknown): ApiError => {
      if (timedOut) {
        return new ApiError({
          message: `Request timed out after ${timeoutMs}ms.`,
          status: null,
          code: 'TIMEOUT_ERROR',
          isTimeoutError: true,
          requestUrl,
        });
      }

      if (
        callerAborted ||
        externalSignal?.aborted ||
        (error instanceof DOMException && error.name === 'AbortError')
      ) {
        return new ApiError({
          message: 'Request was aborted.',
          status: null,
          code: 'ABORTED',
          requestUrl,
        });
      }

      if (error instanceof ApiError) {
        return error;
      }

      const message =
        error instanceof Error && error.message.trim().length > 0
          ? error.message
          : 'Network request failed. Please check your connection.';
      return new ApiError({
        message,
        status: null,
        code: 'NETWORK_ERROR',
        isNetworkError: true,
        requestUrl,
      });
    };

    try {
      const fetchPromise = fetchImpl(requestUrl, {
        ...init,
        signal: controller.signal,
      });
      fetchPromise.catch(() => {});

      resolvedResponse = await Promise.race([fetchPromise, controlPromise]);

      if (resolvedResponse.status === 204 || resolvedResponse.status === 205) {
        return { response: resolvedResponse, rawText: '' };
      }

      const bodyPromise = resolvedResponse.text();
      bodyPromise.catch(() => {});

      try {
        const rawText = await Promise.race([bodyPromise, controlPromise]);
        return { response: resolvedResponse, rawText };
      } catch (bodyErr) {
        if (timedOut || callerAborted || externalSignal?.aborted) {
          throw toTransportError(bodyErr);
        }
        if (!resolvedResponse.ok) {
          return { response: resolvedResponse, rawText: '' };
        }
        throw toTransportError(bodyErr);
      }
    } catch (error) {
      throw toTransportError(error);
    } finally {
      if (timerId !== undefined) {
        clearTimeout(timerId);
      }
      if (externalSignal) {
        externalSignal.removeEventListener('abort', handleExternalAbort);
      }
      if ((timedOut || callerAborted) && resolvedResponse?.body) {
        void resolvedResponse.body.cancel().catch(() => {});
      }
    }
  }

  function clearSessionCredentials(): void {
    store.clearTokens();
    config.onAuthFailure?.();
    for (const listener of authFailureListeners) {
      listener();
    }
  }

  function subscribeAuthFailure(listener: () => void): () => void {
    authFailureListeners.add(listener);
    return () => {
      authFailureListeners.delete(listener);
    };
  }

  async function runSingleRefresh(): Promise<JwtTokenPair> {
    if (activeRefreshPromise !== null) {
      return activeRefreshPromise;
    }

    const currentRefreshToken = store.getRefreshToken();
    const refreshUrl = buildApiUrl(resolvedBaseUrl, refreshPath).toString();
    if (!currentRefreshToken) {
      clearSessionCredentials();
      throw new ApiError({
        message: 'Authentication session is missing a refresh token.',
        status: 401,
        code: 'AUTH_REFRESH_FAILED',
        isAuthError: true,
        requestUrl: refreshUrl,
      });
    }

    const headers = new Headers({
      Accept: 'application/json',
      'Content-Type': 'application/json',
    });

    activeRefreshPromise = (async () => {
      try {
        const { response, rawText } = await executeTimedRequest(
          refreshUrl,
          {
            method: 'POST',
            headers,
            body: JSON.stringify({ refresh: currentRefreshToken }),
          },
          defaultTimeoutMs,
        );

        if (!response.ok) {
          if (isDefinitiveRefreshRejection(response.status)) {
            clearSessionCredentials();
          }
          throw parseApiErrorFromBody(response, rawText, refreshUrl);
        }

        let payload: TokenRefreshResponse;
        try {
          payload = parseResponseText<TokenRefreshResponse>(response, rawText, refreshUrl);
        } catch (parseErr) {
          clearSessionCredentials();
          throw parseErr;
        }

        const isPlainObject =
          typeof payload === 'object' && payload !== null && !Array.isArray(payload);
        const hasValidAccess =
          isPlainObject && typeof payload.access === 'string' && payload.access.trim().length > 0;
        const hasValidOptionalRefresh =
          isPlainObject &&
          (payload.refresh === undefined ||
            (typeof payload.refresh === 'string' && payload.refresh.trim().length > 0));

        if (!hasValidAccess || !hasValidOptionalRefresh) {
          clearSessionCredentials();
          throw new ApiError({
            message: 'Token refresh response did not contain a valid token payload.',
            status: response.status,
            code: 'AUTH_REFRESH_FAILED',
            isAuthError: true,
            requestUrl: refreshUrl,
          });
        }

        const nextPair: JwtTokenPair = {
          access: payload.access,
          refresh: payload.refresh ?? currentRefreshToken,
        };
        store.setTokens(nextPair);
        return nextPair;
      } finally {
        activeRefreshPromise = null;
      }
    })();

    return activeRefreshPromise;
  }

  async function executeWithRetry<TResponse, TBody>(
    path: string,
    options: ApiRequestOptions<TBody>,
    hasRetried: boolean,
  ): Promise<TResponse> {
    const method: HttpMethod = options.method ?? 'GET';
    const targetUrl = buildApiUrl(resolvedBaseUrl, path, options.query);
    const requestUrl = targetUrl.toString();
    const isWithinApiBase =
      targetUrl.origin === baseUrlObject.origin &&
      hasBasePathPrefix(stripTrailingSlashes(targetUrl.pathname), basePath);
    const normalizedPath = normalizeRelativeApiPath(targetUrl, baseUrlObject);

    const headers = new Headers(options.headers);
    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }

    const hasCustomAuthorization = headers.has('Authorization');
    let sentAccessToken: string | null = null;
    if (!options.skipAuth && isWithinApiBase && !hasCustomAuthorization) {
      sentAccessToken = store.getAccessToken();
      if (sentAccessToken) {
        headers.set('Authorization', `Bearer ${sentAccessToken}`);
      }
    }

    const timeoutMs = options.timeoutMs ?? defaultTimeoutMs;
    const bodyInit = serializeRequestBody(method, options.body, headers);

    const { response, rawText } = await executeTimedRequest(
      requestUrl,
      {
        method,
        headers,
        body: bodyInit,
      },
      timeoutMs,
      options.signal,
    );

    if (response.ok) {
      return parseResponseText<TResponse>(response, rawText, requestUrl);
    }

    const canAttemptRefresh =
      response.status === 401 &&
      !hasRetried &&
      !hasCustomAuthorization &&
      isWithinApiBase &&
      !options.skipAuth &&
      !options.skipAuthRefresh &&
      !noRefreshSet.has(normalizedPath) &&
      Boolean(store.getRefreshToken());

    if (!canAttemptRefresh) {
      throw parseApiErrorFromBody(response, rawText, requestUrl);
    }

    // If a concurrent request already rotated the access token while our first attempt was in flight,
    // reuse that newer token directly before initiating another refresh call.
    const latestAccessToken = store.getAccessToken();
    if (latestAccessToken && sentAccessToken !== latestAccessToken) {
      return executeWithRetry<TResponse, TBody>(path, options, true);
    }

    await runSingleRefresh();
    return executeWithRetry<TResponse, TBody>(path, options, true);
  }

  const request = <TResponse, TBody = unknown>(
    path: string,
    options: ApiRequestOptions<TBody> = {},
  ): Promise<TResponse> => executeWithRetry<TResponse, TBody>(path, options, false);

  return {
    baseUrl: resolvedBaseUrl,
    refreshTokens: runSingleRefresh,
    subscribeAuthFailure,
    request,
    get: <TResponse>(path: string, options?: MethodRequestOptions<never>) =>
      request<TResponse, never>(path, { ...options, method: 'GET' }),
    post: <TResponse, TBody = unknown>(
      path: string,
      body?: TBody,
      options?: MethodRequestOptions<TBody>,
    ) => request<TResponse, TBody>(path, { ...options, method: 'POST', body }),
    put: <TResponse, TBody = unknown>(
      path: string,
      body?: TBody,
      options?: MethodRequestOptions<TBody>,
    ) => request<TResponse, TBody>(path, { ...options, method: 'PUT', body }),
    patch: <TResponse, TBody = unknown>(
      path: string,
      body?: TBody,
      options?: MethodRequestOptions<TBody>,
    ) => request<TResponse, TBody>(path, { ...options, method: 'PATCH', body }),
    delete: <TResponse, TBody = unknown>(
      path: string,
      options?: Omit<ApiRequestOptions<TBody>, 'method'>,
    ) => request<TResponse, TBody>(path, { ...options, method: 'DELETE' }),
  };
}

let defaultClient: ApiClient | null = null;

/** Lazily obtain the singleton CHOCOCANDY API client backed by validated env & tokenStore. */
export function getApiClient(): ApiClient {
  if (defaultClient === null) {
    defaultClient = createApiClient();
  }
  return defaultClient;
}

/** Reset the cached singleton API client (intended for isolated test setups). */
export function resetApiClientCache(): void {
  defaultClient = null;
}

export const apiClient: ApiClient = {
  get baseUrl() {
    return getApiClient().baseUrl;
  },
  refreshTokens: () => getApiClient().refreshTokens(),
  subscribeAuthFailure: (listener) => getApiClient().subscribeAuthFailure(listener),
  request: (path, options) => getApiClient().request(path, options),
  get: (path, options) => getApiClient().get(path, options),
  post: (path, body, options) => getApiClient().post(path, body, options),
  put: (path, body, options) => getApiClient().put(path, body, options),
  patch: (path, body, options) => getApiClient().patch(path, body, options),
  delete: (path, options) => getApiClient().delete(path, options),
};
