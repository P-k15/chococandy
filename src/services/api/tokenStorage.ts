import {
  getDefaultStorage,
  readJsonStorage,
  removeStorageKey,
  writeJsonStorage,
  type StorageAdapter,
} from '@/services/storage';
import type { JwtTokenPair, TokenStore } from './types';

export const PRIMARY_AUTH_TOKENS_STORAGE_KEY = 'chococandy_auth_tokens_v1';
export const LEGACY_AUTH_TOKENS_STORAGE_KEY = 'cocodly_auth_tokens_v1';
export const AUTH_TOKENS_STORAGE_KEY = PRIMARY_AUTH_TOKENS_STORAGE_KEY;

function isValidTokenPair(value: unknown): value is JwtTokenPair {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.access === 'string' &&
    candidate.access.trim().length > 0 &&
    typeof candidate.refresh === 'string' &&
    candidate.refresh.trim().length > 0
  );
}

/**
 * Create a persistent JWT token store backed by StorageAdapter (localStorage in browser,
 * safe in-memory fallback in SSR/tests). Never logs raw token material.
 */
export function createTokenStore(storage: StorageAdapter = getDefaultStorage()): TokenStore {
  const getTokens = (): JwtTokenPair | null => {
    const raw = readJsonStorage<unknown>(PRIMARY_AUTH_TOKENS_STORAGE_KEY, null, storage);
    if (isValidTokenPair(raw)) {
      return { access: raw.access, refresh: raw.refresh };
    }
    const legacy = readJsonStorage<unknown>(LEGACY_AUTH_TOKENS_STORAGE_KEY, null, storage);
    return isValidTokenPair(legacy) ? { access: legacy.access, refresh: legacy.refresh } : null;
  };

  return {
    getTokens,

    getAccessToken(): string | null {
      return getTokens()?.access ?? null;
    },

    getRefreshToken(): string | null {
      return getTokens()?.refresh ?? null;
    },

    setTokens(tokens: JwtTokenPair): void {
      if (!isValidTokenPair(tokens)) {
        throw new Error('Invalid JWT token pair provided to tokenStore.');
      }
      writeJsonStorage(
        PRIMARY_AUTH_TOKENS_STORAGE_KEY,
        {
          access: tokens.access,
          refresh: tokens.refresh,
        },
        storage,
      );
      removeStorageKey(LEGACY_AUTH_TOKENS_STORAGE_KEY, storage);
    },

    clearTokens(): void {
      removeStorageKey(PRIMARY_AUTH_TOKENS_STORAGE_KEY, storage);
      removeStorageKey(LEGACY_AUTH_TOKENS_STORAGE_KEY, storage);
      removeStorageKey('decornxt_auth', storage);
    },
  };
}

export const tokenStore: TokenStore = createTokenStore();
