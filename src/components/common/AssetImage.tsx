import { useState } from 'react';

interface AssetImageProps {
  readonly localPath: string | null;
  readonly alt: string;
  readonly className?: string;
  readonly fallbackLabel?: string;
  readonly fallbackIconClass?: string;
  readonly loading?: 'lazy' | 'eager';
  readonly style?: React.CSSProperties;
  readonly onError?: () => void;
}

/**
 * Renders a verified local asset when present in public/assets/, or a graceful
 * offline fallback frame when original asset bytes were unavailable in REA captures.
 */
export function AssetImage({
  localPath,
  alt,
  className = 'asset-image-img',
  fallbackLabel = 'Image unavailable offline',
  fallbackIconClass = 'fas fa-image',
  loading = 'lazy',
  style,
  onError,
}: AssetImageProps) {
  const [hasError, setHasError] = useState(false);

  const handleError = () => {
    setHasError(true);
    onError?.();
  };

  if (!localPath || hasError) {
    return (
      <div
        className="asset-unavailable-frame"
        role="img"
        aria-label={`${alt} (${fallbackLabel})`}
        style={style}
      >
        <i className={fallbackIconClass} aria-hidden="true" />
        <span className="asset-unavailable-label">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={localPath}
      alt={alt}
      className={className}
      loading={loading}
      style={style}
      onError={handleError}
    />
  );
}
