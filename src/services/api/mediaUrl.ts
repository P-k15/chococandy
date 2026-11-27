import { getFrontendEnv } from '@/config/env';

/** Shared formatting, UUID-to-fallback-ID, and media path resolution helpers. */

export function resolveMediaUrl(
  imageUrl: string | null | undefined,
  resolvedImageUrl?: string | null,
): string | null {
  const raw = typeof imageUrl === 'string' ? imageUrl.trim() : '';
  if (raw.startsWith('/assets/')) {
    return raw;
  }
  if (raw && /^https?:\/\//i.test(raw)) {
    const assetIdx = raw.indexOf('/assets/');
    if (assetIdx !== -1) {
      return raw.slice(assetIdx);
    }
    return raw;
  }
  const resolved = typeof resolvedImageUrl === 'string' ? resolvedImageUrl.trim() : '';
  if (resolved) {
    const assetIdx = resolved.indexOf('/assets/');
    if (assetIdx !== -1) {
      return resolved.slice(assetIdx);
    }
    return resolved;
  }
  if (raw.startsWith('/media/')) {
    try {
      const apiOrigin = new URL(getFrontendEnv().apiBaseUrl).origin;
      return `${apiOrigin}${raw}`;
    } catch {
      return `http://127.0.0.1:8000${raw}`;
    }
  }
  return raw || null;
}

export function extractFilenameFromPath(url: string | null | undefined): string {
  if (!url) {
    return 'asset';
  }
  const clean = url.split('?')[0].split('#')[0];
  const parts = clean.split('/').filter(Boolean);
  return parts[parts.length - 1] ?? 'asset';
}

export function parseDecimal(value: string | number | null | undefined, fallback = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function stableNumericIdFromUuid(uuid: string): number {
  let hash = 0;
  for (let i = 0; i < uuid.length; i += 1) {
    hash = (hash * 31 + uuid.charCodeAt(i)) | 0;
  }
  return 1_000_000 + Math.abs(hash % 9_000_000);
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuidString(value: string): boolean {
  return UUID_PATTERN.test(value.trim());
}
