/** Asset inventory types mapping original URLs to extracted local files */
export type AssetKind = 'settings' | 'category' | 'product' | 'video';

export interface AssetEntry {
  readonly filename: string;
  readonly kind: AssetKind;
  readonly originalUrl: string;
  readonly localPath: string | null;
  readonly availableLocally: boolean;
  readonly bytes: number | null;
  readonly sha256: string | null;
  readonly mediaType: string | null;
}
