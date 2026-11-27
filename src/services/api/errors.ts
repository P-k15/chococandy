import type { BackendErrorEnvelope } from './types';

export interface ApiErrorOptions {
  readonly message: string;
  readonly status: number | null;
  readonly code: string;
  readonly details?: unknown;
  readonly requestUrl: string;
  readonly isNetworkError?: boolean;
  readonly isTimeoutError?: boolean;
  readonly isAuthError?: boolean;
}

/** Standardized client error representing HTTP/API, timeout, parse, or network failures. */
export class ApiError extends Error {
  readonly status: number | null;
  readonly code: string;
  readonly details: unknown;
  readonly requestUrl: string;
  readonly isNetworkError: boolean;
  readonly isTimeoutError: boolean;
  readonly isAuthError: boolean;

  constructor(options: ApiErrorOptions) {
    super(options.message);
    this.name = 'ApiError';
    this.status = options.status;
    this.code = options.code;
    this.details = options.details ?? null;
    this.requestUrl = options.requestUrl;
    this.isNetworkError = Boolean(options.isNetworkError);
    this.isTimeoutError = Boolean(options.isTimeoutError);
    this.isAuthError = Boolean(options.isAuthError) || options.status === 401;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Build a fallback status error message without reading response body streams. */
function buildStatusFallbackMessage(response: Response): string {
  return response.statusText
    ? `HTTP ${response.status}: ${response.statusText}`
    : `Request failed with status ${response.status}.`;
}

/** Normalize an already-read HTTP error response body into a standardized ApiError. */
export function parseApiErrorFromBody(
  response: Response,
  rawText: string,
  requestUrl: string,
): ApiError {
  const fallbackMessage = buildStatusFallbackMessage(response);
  const trimmed = rawText.trim();
  if (!trimmed) {
    return new ApiError({
      message: fallbackMessage,
      status: response.status,
      code: 'HTTP_ERROR',
      requestUrl,
    });
  }

  let parsed: unknown = null;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    const snippet = trimmed.length > 240 ? `${trimmed.slice(0, 240)}...` : trimmed;
    return new ApiError({
      message: snippet || fallbackMessage,
      status: response.status,
      code: 'HTTP_ERROR',
      requestUrl,
    });
  }

  if (isPlainRecord(parsed)) {
    const envelope = parsed as BackendErrorEnvelope;
    if (isPlainRecord(envelope.error)) {
      const errObj = envelope.error;
      const message =
        typeof errObj.message === 'string' && errObj.message.trim().length > 0
          ? errObj.message
          : fallbackMessage;
      const code =
        typeof errObj.code === 'string' && errObj.code.trim().length > 0
          ? errObj.code
          : 'HTTP_ERROR';
      const status =
        typeof errObj.status_code === 'number' ? errObj.status_code : response.status;

      return new ApiError({
        message,
        status,
        code,
        details: errObj.details ?? null,
        requestUrl,
      });
    }

    if (typeof envelope.detail === 'string' && envelope.detail.trim().length > 0) {
      return new ApiError({
        message: envelope.detail,
        status: response.status,
        code: 'HTTP_ERROR',
        details: parsed,
        requestUrl,
      });
    }
  }

  return new ApiError({
    message: fallbackMessage,
    status: response.status,
    code: 'HTTP_ERROR',
    details: parsed,
    requestUrl,
  });
}

export interface ExtractedApiError {
  readonly message: string;
  readonly fieldErrors: Readonly<Record<string, string>>;
  readonly status: number | null;
  readonly code: string | null;
}

function firstErrorString(raw: unknown): string | null {
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return raw.trim();
  }
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const nested = firstErrorString(item);
      if (nested) {
        return nested;
      }
    }
    return null;
  }
  if (isPlainRecord(raw)) {
    for (const value of Object.values(raw)) {
      const nested = firstErrorString(value);
      if (nested) {
        return nested;
      }
    }
  }
  return null;
}

/**
 * Extract human-readable summary message and per-field validation messages from an ApiError
 * without leaking credentials or internal stack traces.
 */
export function extractApiErrorDetails(
  error: unknown,
  fallbackMessage = 'Something went wrong. Please try again.',
): ExtractedApiError {
  if (!isApiError(error)) {
    const message =
      error instanceof Error && error.message.trim().length > 0 ? error.message : fallbackMessage;
    return {
      message,
      fieldErrors: {},
      status: null,
      code: null,
    };
  }

  const fieldErrors: Record<string, string> = {};
  if (isPlainRecord(error.details)) {
    for (const [field, value] of Object.entries(error.details)) {
      const text = firstErrorString(value);
      if (text) {
        fieldErrors[field] = text;
      }
    }
  }

  const firstFieldMessage =
    fieldErrors.non_field_errors ?? fieldErrors.detail ?? Object.values(fieldErrors)[0];
  const resolvedMessage =
    error.message === 'Request validation failed.' && firstFieldMessage
      ? firstFieldMessage
      : error.message || firstFieldMessage || fallbackMessage;

  return {
    message: resolvedMessage,
    fieldErrors,
    status: error.status,
    code: error.code,
  };
}

/** Parse a failed Fetch Response into a standardized ApiError without exposing credentials. */
export async function parseApiErrorResponse(
  response: Response,
  requestUrl: string,
): Promise<ApiError> {
  let rawText = '';
  try {
    rawText = await response.text();
  } catch {
    rawText = '';
  }
  return parseApiErrorFromBody(response, rawText, requestUrl);
}
