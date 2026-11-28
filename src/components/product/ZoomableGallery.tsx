import { useState, useMemo, type MouseEvent } from 'react';
import type { ProductImage } from '@/types';
import { AssetImage } from '../common/AssetImage';

interface ZoomableGalleryProps {
  readonly images: readonly ProductImage[];
  readonly productName: string;
}

interface ZoomPoint {
  readonly xPercent: number;
  readonly yPercent: number;
  readonly lensLeft: number;
  readonly lensTop: number;
}

const DEFAULT_ZOOM_POINT: ZoomPoint = {
  xPercent: 50,
  yPercent: 50,
  lensLeft: 0,
  lensTop: 0,
};

/**
 * Product image stage with thumbnail switcher, interactive cursor/tap zoom lens,
 * and graceful handling when gallery assets were omitted in offline evidence.
 */
export function ZoomableGallery({ images, productName }: ZoomableGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isZoomActive, setIsZoomActive] = useState(false);
  const [isPinnedZoom, setIsPinnedZoom] = useState(false);
  const [zoomPoint, setZoomPoint] = useState<ZoomPoint>(DEFAULT_ZOOM_POINT);
  const [failedKeys, setFailedKeys] = useState<Set<string>>(() => new Set());

  // Defensively filter out invalid paths and deduplicate by normalized URL and stem
  const sanitizedImages = useMemo(() => {
    const seen = new Set<string>();
    const seenStems = new Set<string>();
    const valid: ProductImage[] = [];

    for (const img of images ?? []) {
      if (!img || typeof img !== 'object') continue;
      const pathOrUrl = (img.localPath || img.originalUrl || '').trim();
      if (!pathOrUrl) continue;

      // Reject local Windows paths or backslashes
      if (pathOrUrl.includes('\\') || /^[a-zA-Z]:/i.test(pathOrUrl)) continue;

      const key = pathOrUrl.toLowerCase();
      const clean = key.split('?')[0].split('#')[0];
      const filename = clean.split('/').pop() || '';
      const match = filename.match(/^(.+)_[0-9a-f]{8}\.[a-z0-9]+$/i);
      const stem = match ? match[1].toLowerCase() : filename.toLowerCase();

      if (seen.has(key) || seenStems.has(stem)) continue;
      seen.add(key);
      seenStems.add(stem);
      valid.push(img);
    }
    return valid;
  }, [images]);

  const handleImageError = (img: ProductImage) => {
    const key = (img.localPath || img.originalUrl || '').trim().toLowerCase();
    if (key) {
      setFailedKeys((prev) => {
        if (prev.has(key)) return prev;
        const next = new Set(prev);
        next.add(key);
        return next;
      });
    }
  };

  const displayImages = useMemo(() => {
    return sanitizedImages.filter((img) => {
      const key = (img.localPath || img.originalUrl || '').trim().toLowerCase();
      return !failedKeys.has(key);
    });
  }, [sanitizedImages, failedKeys]);

  const safeIndex = activeIndex < displayImages.length ? activeIndex : 0;
  const activeImage = displayImages[safeIndex] ?? null;
  const canZoom = activeImage !== null && activeImage.localPath !== null;

  const updateZoomFromPointer = (event: MouseEvent<HTMLDivElement>) => {
    if (!canZoom) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const relX = Math.min(Math.max(event.clientX - rect.left, 0), rect.width);
    const relY = Math.min(Math.max(event.clientY - rect.top, 0), rect.height);
    const xPercent = (relX / rect.width) * 100;
    const yPercent = (relY / rect.height) * 100;

    const lensSize = 100;
    const lensLeft = Math.min(Math.max(relX - lensSize / 2, 0), Math.max(0, rect.width - lensSize));
    const lensTop = Math.min(Math.max(relY - lensSize / 2, 0), Math.max(0, rect.height - lensSize));

    setZoomPoint({ xPercent, yPercent, lensLeft, lensTop });
  };

  const selectIndex = (index: number) => {
    setActiveIndex(index);
    setIsZoomActive(false);
    setIsPinnedZoom(false);
  };

  const zoomed = canZoom && (isZoomActive || isPinnedZoom);

  return (
    <div className="zoom-gallery-card">
      <div
        id="mainImageContainer"
        className={`zoom-gallery-stage${canZoom ? ' zoom-gallery-stage--zoomable' : ''}${
          zoomed ? ' zoom-gallery-stage--zoomed' : ''
        }`}
        onMouseEnter={() => {
          if (canZoom) {
            setIsZoomActive(true);
          }
        }}
        onMouseMove={updateZoomFromPointer}
        onMouseLeave={() => {
          setIsZoomActive(false);
          if (!isPinnedZoom) {
            setZoomPoint(DEFAULT_ZOOM_POINT);
          }
        }}
        onClick={() => {
          if (canZoom) {
            setIsPinnedZoom((prev) => !prev);
          }
        }}
      >
        <AssetImage
          localPath={activeImage?.localPath ?? null}
          alt={activeImage?.alt || productName}
          className="zoom-gallery-main-img"
          loading="eager"
          onError={() => {
            if (activeImage) handleImageError(activeImage);
          }}
          fallbackLabel={
            activeImage
              ? `${activeImage.filename} unavailable offline`
              : 'No product images available'
          }
          fallbackIconClass="fas fa-images"
          style={
            zoomed
              ? {
                  transform: 'scale(2)',
                  transformOrigin: `${zoomPoint.xPercent}% ${zoomPoint.yPercent}%`,
                }
              : undefined
          }
        />

        {zoomed ? (
          <div
            id="zoomLens"
            className="zoom-gallery-lens"
            style={{ left: `${zoomPoint.lensLeft}px`, top: `${zoomPoint.lensTop}px` }}
            aria-hidden="true"
          />
        ) : null}

        {canZoom ? (
          <span className="zoom-gallery-hint">
            <i className={zoomed ? 'fas fa-search-minus' : 'fas fa-search-plus'} aria-hidden="true" />{' '}
            {zoomed ? 'Zoomed 2x' : 'Hover or tap to zoom'}
          </span>
        ) : null}
      </div>

      {displayImages.length > 1 ? (
        <div className="zoom-gallery-thumbs" role="list" aria-label="Product thumbnails">
          {displayImages.map((image, index) => {
            const isSelected = index === safeIndex;
            return (
              <button
                key={image.id || `thumb-${index}`}
                type="button"
                role="listitem"
                aria-label={`View image ${index + 1} of ${displayImages.length}`}
                aria-current={isSelected ? 'true' : undefined}
                className={`zoom-gallery-thumb-btn${
                  isSelected ? ' zoom-gallery-thumb-btn--active' : ''
                }`}
                onClick={() => selectIndex(index)}
                onMouseEnter={() => selectIndex(index)}
              >
                <AssetImage
                  localPath={image.localPath}
                  alt={`${productName} thumbnail ${index + 1}`}
                  fallbackLabel="N/A"
                  fallbackIconClass="fas fa-image"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  onError={() => handleImageError(image)}
                />
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
