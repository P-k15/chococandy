import { getFrontendEnv } from '@/config/env';

/** Shared formatting, UUID-to-fallback-ID, and media path resolution helpers. */

export function isValidWebMediaUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  const clean = url.trim();
  if (!clean) return false;
  // Reject Windows drive letters (e.g. C:\), backslashes, file: schemes, and local user dirs
  if (clean.includes('\\') || /^[a-zA-Z]:/i.test(clean)) return false;
  const lower = clean.toLowerCase();
  if (lower.startsWith('file:') || lower.includes('/users/') || lower.includes('/desktop/')) {
    return false;
  }
  return (
    clean.startsWith('/assets/') ||
    clean.startsWith('/media/') ||
    clean.startsWith('assets/') ||
    clean.startsWith('media/') ||
    clean.startsWith('products/') ||
    clean.startsWith('/api/') ||
    clean.startsWith('api/') ||
    /^https?:\/\//i.test(clean)
  );
}

export function resolveMediaUrl(
  imageUrl: string | null | undefined,
  resolvedImageUrl?: string | null,
): string | null {
  const raw = typeof imageUrl === 'string' && isValidWebMediaUrl(imageUrl) ? imageUrl.trim() : '';
  const resolved =
    typeof resolvedImageUrl === 'string' && isValidWebMediaUrl(resolvedImageUrl)
      ? resolvedImageUrl.trim()
      : '';

  // 1. Static template assets bundled with the frontend (e.g. /assets/images/...)
  if (raw.startsWith('/assets/')) {
    return raw;
  }

  // 2. Dynamic backend media paths (e.g. /media/products/..., media/..., products/..., /api/products/images/...)
  if (
    raw.startsWith('/media/') ||
    raw.startsWith('media/') ||
    raw.startsWith('products/') ||
    raw.startsWith('/api/') ||
    raw.startsWith('api/')
  ) {
    const cleanPath = raw.startsWith('/')
      ? raw
      : raw.startsWith('products/')
        ? `/media/${raw}`
        : `/${raw}`;
    try {
      const apiOrigin = new URL(getFrontendEnv().apiBaseUrl).origin;
      return `${apiOrigin}${cleanPath}`;
    } catch {
      return `http://127.0.0.1:8000${cleanPath}`;
    }
  }

  // 3. Absolute URL (Cloudflare R2, persistent CDN, or absolute backend URL)
  if (raw && /^https?:\/\//i.test(raw)) {
    const assetIdx = raw.indexOf('/assets/');
    if (assetIdx !== -1) {
      return raw.slice(assetIdx);
    }
    return raw;
  }

  // 4. Fallback to resolvedImageUrl if imageUrl is empty
  if (resolved) {
    if (resolved.startsWith('/assets/')) {
      return resolved;
    }
    if (
      resolved.startsWith('/media/') ||
      resolved.startsWith('media/') ||
      resolved.startsWith('products/') ||
      resolved.startsWith('/api/') ||
      resolved.startsWith('api/')
    ) {
      const cleanPath = resolved.startsWith('/')
        ? resolved
        : resolved.startsWith('products/')
          ? `/media/${resolved}`
          : `/${resolved}`;
      try {
        const apiOrigin = new URL(getFrontendEnv().apiBaseUrl).origin;
        return `${apiOrigin}${cleanPath}`;
      } catch {
        return `http://127.0.0.1:8000${cleanPath}`;
      }
    }
    if (/^https?:\/\//i.test(resolved)) {
      const assetIdx = resolved.indexOf('/assets/');
      if (assetIdx !== -1) {
        return resolved.slice(assetIdx);
      }
      return resolved;
    }
    return resolved;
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
