/** Validated runtime environment configuration for the CHOCOCANDY frontend. */

export const DEFAULT_API_TIMEOUT_MS = 15_000;
export const PRODUCTION_API_BASE_URL = 'https://chococandy.onrender.com/api';
export const PRODUCTION_DJANGO_ADMIN_URL = 'https://chococandy.onrender.com/admin/';

/** Known production frontend hostnames that must strictly communicate with the production backend. */
export const PRODUCTION_FRONTEND_HOSTNAMES = new Set([
  'chococandy.in',
  'www.chococandy.in',
  'chococandy.pages.dev',
]);

export interface FrontendEnvConfig {
  readonly apiBaseUrl: string;
  readonly apiTimeoutMs: number;
  readonly djangoAdminUrl: string;
  readonly razorpayKeyId: string | null;
}

export interface RawFrontendEnv {
  readonly VITE_API_BASE_URL?: unknown;
  readonly VITE_API_TIMEOUT_MS?: unknown;
  readonly VITE_DJANGO_ADMIN_URL?: unknown;
  readonly VITE_RAZORPAY_KEY_ID?: unknown;
}

/** Validate and normalize an HTTP(S) base URL without a trailing slash on the path. */
export function normalizeApiBaseUrl(rawValue: unknown, variableName = 'VITE_API_BASE_URL'): string {
  if (typeof rawValue !== 'string' || rawValue.trim().length === 0) {
    throw new Error(
      `Missing required environment variable ${variableName}. ` +
        'Configure it in .env (for example: VITE_API_BASE_URL=http://127.0.0.1:8000/api).',
    );
  }

  const trimmed = rawValue.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(
      `Invalid ${variableName} "${trimmed}": expected an absolute http:// or https:// URL.`,
    );
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(
      `Invalid ${variableName} "${trimmed}": protocol must be http: or https:.`,
    );
  }

  if (
    parsed.search.length > 0 ||
    parsed.hash.length > 0 ||
    trimmed.includes('?') ||
    trimmed.includes('#')
  ) {
    throw new Error(
      `Invalid ${variableName} "${trimmed}": base URL must not contain query parameters or hash fragments.`,
    );
  }

  parsed.pathname = parsed.pathname.replace(/\/+$/, '') || '/';
  const normalized = parsed.toString();
  return parsed.pathname === '/' ? normalized.replace(/\/+$/, '') : normalized;
}

function parseTimeoutMs(rawValue: unknown): number {
  if (rawValue === undefined || rawValue === null) {
    return DEFAULT_API_TIMEOUT_MS;
  }

  const text = typeof rawValue === 'string' ? rawValue.trim() : String(rawValue);
  if (text.length === 0) {
    return DEFAULT_API_TIMEOUT_MS;
  }

  const numeric = Number(text);
  if (!Number.isFinite(numeric) || !Number.isInteger(numeric) || numeric <= 0) {
    throw new Error(
      `Invalid VITE_API_TIMEOUT_MS "${text}": expected a positive integer number of milliseconds.`,
    );
  }

  return numeric;
}

/**
 * Resolve the Django Admin URL:
 * 1. If VITE_DJANGO_ADMIN_URL is provided, normalize and use it.
 * 2. Otherwise derive from apiBaseUrl origin (e.g. https://chococandy.onrender.com/api -> https://chococandy.onrender.com/admin/).
 * 3. Fallback to sensible development default: http://127.0.0.1:8000/admin/
 */
export function resolveDjangoAdminUrl(
  rawAdminUrl?: unknown,
  apiBaseUrl?: string,
): string {
  if (typeof rawAdminUrl === 'string' && rawAdminUrl.trim().length > 0) {
    const trimmed = rawAdminUrl.trim();
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        parsed.pathname = parsed.pathname.replace(/\/+$/, '') + '/';
        return parsed.toString();
      }
    } catch {
      if (trimmed.startsWith('/') && apiBaseUrl) {
        try {
          const apiOrigin = new URL(apiBaseUrl).origin;
          return `${apiOrigin}${trimmed.replace(/\/+$/, '')}/`;
        } catch {}
      }
    }
  }

  if (apiBaseUrl) {
    try {
      const apiOrigin = new URL(apiBaseUrl).origin;
      return `${apiOrigin}/admin/`;
    } catch {}
  }

  return 'http://127.0.0.1:8000/admin/';
}

function parseOptionalPublicKey(rawValue: unknown): string | null {
  if (typeof rawValue !== 'string') {
    return null;
  }
  const trimmed = rawValue.trim();
  if (
    !trimmed ||
    trimmed.startsWith('YOUR_') ||
    trimmed.startsWith('replace-with-')
  ) {
    return null;
  }
  return trimmed;
}

function isProductionRuntime(): boolean {
  if (typeof import.meta !== 'undefined' && import.meta.env?.PROD) {
    return true;
  }
  if (typeof process !== 'undefined' && process.env?.NODE_ENV === 'production') {
    return true;
  }
  if (typeof window !== 'undefined' && window.location?.hostname) {
    const host = window.location.hostname.toLowerCase();
    if (PRODUCTION_FRONTEND_HOSTNAMES.has(host) || host.endsWith('.pages.dev')) {
      return true;
    }
  }
  return false;
}

/**
 * Parse and validate frontend environment variables.
 * - Respects VITE_API_BASE_URL when explicitly configured.
 * - In production environments, falls back safely to PRODUCTION_API_BASE_URL if unset.
 * - Respects VITE_DJANGO_ADMIN_URL or derives it from the backend API origin.
 */
export function resolveFrontendEnv(rawEnv?: RawFrontendEnv): FrontendEnvConfig {
  const source: RawFrontendEnv =
    rawEnv ?? (typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {});

  let rawApiBaseUrl = source.VITE_API_BASE_URL;
  if ((rawApiBaseUrl === undefined || rawApiBaseUrl === null) && isProductionRuntime()) {
    rawApiBaseUrl = PRODUCTION_API_BASE_URL;
  }

  const apiBaseUrl = normalizeApiBaseUrl(rawApiBaseUrl);
  const apiTimeoutMs = parseTimeoutMs(source.VITE_API_TIMEOUT_MS);
  const djangoAdminUrl = resolveDjangoAdminUrl(source.VITE_DJANGO_ADMIN_URL, apiBaseUrl);
  const razorpayKeyId = parseOptionalPublicKey(source.VITE_RAZORPAY_KEY_ID);

  return {
    apiBaseUrl,
    apiTimeoutMs,
    djangoAdminUrl,
    razorpayKeyId,
  };
}

let cachedEnv: FrontendEnvConfig | null = null;

/**
 * Return validated frontend environment configuration, caching once per runtime load.
 *
 * NOTE: Production frontend hosts (chococandy.in, www.chococandy.in, chococandy.pages.dev)
 * and all explicitly configured remote APIs are NEVER overwritten with window.location.origin.
 * Only local development reverse-proxy tunnels (e.g. trycloudflare/ngrok) bridging a local
 * dev server (127.0.0.1/localhost) dynamically adapt to same-origin.
 */
export function getFrontendEnv(): FrontendEnvConfig {
  if (cachedEnv === null) {
    cachedEnv = resolveFrontendEnv();
  }

  // Guard against accidental same-origin override on production hosts or explicitly configured remote backends
  if (typeof window !== 'undefined' && window.location?.origin) {
    const host = (window.location.hostname || '').toLowerCase();
    const isProductionHost = PRODUCTION_FRONTEND_HOSTNAMES.has(host) || host.endsWith('.pages.dev');

    // If on a production domain, strictly ensure production backend URLs are used
    if (isProductionHost) {
      return cachedEnv;
    }

    // Only for local development reverse-proxy tunnels (e.g. trycloudflare, ngrok) accessing a local backend:
    const isEphemeralDevTunnel =
      host.endsWith('.trycloudflare.com') ||
      host.endsWith('.ngrok-free.app') ||
      host.endsWith('.ngrok.io') ||
      host.endsWith('.loca.lt');
    const isTargetingLocalDev =
      cachedEnv.apiBaseUrl.includes('127.0.0.1') ||
      cachedEnv.apiBaseUrl.includes('localhost');

    if (isEphemeralDevTunnel && isTargetingLocalDev) {
      return {
        ...cachedEnv,
        apiBaseUrl: `${window.location.origin}/api`,
        djangoAdminUrl: `${window.location.origin}/admin/`,
      };
    }
  }

  return cachedEnv;
}

/** Reset cached environment configuration (intended for isolated test setups). */
export function resetFrontendEnvCache(): void {
  cachedEnv = null;
}
