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

  // Defensively filter out null/empty images and deduplicate by normalized URL
  const sanitizedImages = useMemo(() => {
    const seen = new Set<string>();
    const valid: ProductImage[] = [];
    for (const img of images ?? []) {
      if (!img || typeof img !== 'object') continue;
      const key = (img.localPath || img.originalUrl || '').trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      valid.push(img);
    }
    return valid;
  }, [images]);

  const safeIndex = activeIndex < sanitizedImages.length ? activeIndex : 0;
  const activeImage = sanitizedImages[safeIndex] ?? null;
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

      {sanitizedImages.length > 1 ? (
        <div className="zoom-gallery-thumbs" role="list" aria-label="Product thumbnails">
          {sanitizedImages.map((image, index) => {
            const isSelected = index === safeIndex;
            return (
              <button
                key={image.id || `thumb-${index}`}
                type="button"
                role="listitem"
                aria-label={`View image ${index + 1} of ${sanitizedImages.length}`}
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
                />
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
