import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { getOptimizedImageUrl } from '@/utils/imagekit';
import { cn } from '@/utils/cn';
import type { VehicleImage } from '@/types';

interface VehicleGalleryProps {
  images: VehicleImage[];
  altBase: string;
}

export function VehicleGallery({ images, altBase }: VehicleGalleryProps) {
  const ordered = useMemo(() => {
    const deduped: VehicleImage[] = [];
    const seen = new Set<string>();
    for (const img of images || []) {
      const cleanUrl = String(img?.url || '').trim();
      if (!cleanUrl || seen.has(cleanUrl)) continue;
      seen.add(cleanUrl);
      deduped.push({ ...img, url: cleanUrl });
    }
    return deduped.sort((a, b) => {
      if (Boolean(a.isMain) !== Boolean(b.isMain)) return a.isMain ? -1 : 1;
      return (a.order ?? 0) - (b.order ?? 0);
    });
  }, [images]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setActiveIndex(0);
    setZoomed(false);
  }, [altBase]);

  const total = ordered.length;
  const safeIndex = total > 0 && activeIndex < total ? activeIndex : 0;
  const current = ordered[safeIndex];

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    setZoomed(false);
    setActiveIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  const goNext = useCallback(() => {
    if (total <= 1) return;
    setZoomed(false);
    setActiveIndex((prev) => (prev + 1) % total);
  }, [total]);

  useEffect(() => {
    if (!lightboxOpen) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, goPrev, goNext]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    if (Math.abs(delta) > 45) {
      if (delta > 0) goPrev();
      else goNext();
    }
    touchStartX.current = null;
  };

  if (total === 0) {
    return (
      <Card className="overflow-hidden">
        <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-3 bg-canvas p-6 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-surface text-muted">
            <Camera className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-xl font-bold uppercase text-ink">
              Photos coming soon
            </p>
            <p className="mt-1 text-xs text-muted">
              Visit our Katargam showroom or request live photos via WhatsApp.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  const currentFailed = current && failedUrls[current.url];

  return (
    <div className="space-y-3">
      <Card className="relative overflow-hidden bg-charcoal">
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative aspect-[16/10] w-full select-none bg-canvas"
        >
          {currentFailed ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted">
              <Camera className="h-8 w-8" aria-hidden="true" />
              <span className="text-sm">Image unavailable</span>
            </div>
          ) : (
            <img
              src={getOptimizedImageUrl(current.url, { width: 1200, height: 750 })}
              alt={`${altBase} — Photo ${safeIndex + 1} of ${total}`}
              onError={() =>
                setFailedUrls((prev) => ({ ...prev, [current.url]: true }))
              }
              onClick={() => setLightboxOpen(true)}
              className="h-full w-full cursor-zoom-in object-cover"
            />
          )}

          <div className="absolute bottom-3 left-3 rounded-full bg-charcoal/80 px-3 py-1 text-xs font-semibold text-white tabular-nums">
            {safeIndex + 1} / {total}
          </div>

          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="Open full-screen photo viewer"
            className="absolute bottom-3 right-3 inline-flex h-10 items-center gap-1.5 rounded-btn bg-charcoal/80 px-3 text-xs font-semibold text-white transition-colors hover:bg-charcoal"
          >
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Full Screen</span>
          </button>

          {total > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous vehicle photo"
                className="absolute left-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-charcoal/75 text-white transition-colors hover:bg-charcoal"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next vehicle photo"
                className="absolute right-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-charcoal/75 text-white transition-colors hover:bg-charcoal"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
      </Card>

      {total > 1 && (
        <div className="flex max-w-full gap-2 overflow-x-auto pb-1">
          {ordered.map((img, idx) => (
            <button
              key={`${img.url}-${idx}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`View photo ${idx + 1}`}
              aria-current={idx === safeIndex ? 'true' : undefined}
              className={cn(
                'relative h-16 w-24 shrink-0 overflow-hidden rounded-btn border-2 bg-canvas transition-all',
                idx === safeIndex
                  ? 'border-accent ring-1 ring-accent'
                  : 'border-border opacity-75 hover:opacity-100'
              )}
            >
              {failedUrls[img.url] ? (
                <div className="flex h-full w-full items-center justify-center text-muted">
                  <Camera className="h-4 w-4" aria-hidden="true" />
                </div>
              ) : (
                <img
                  src={getOptimizedImageUrl(img.url, { width: 240, height: 150 })}
                  alt=""
                  loading="lazy"
                  onError={() =>
                    setFailedUrls((prev) => ({ ...prev, [img.url]: true }))
                  }
                  className="h-full w-full object-cover"
                />
              )}
            </button>
          ))}
        </div>
      )}

      {/* Fullscreen Lightbox */}
      <DialogPrimitive.Root open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-charcoal/95" />
          <DialogPrimitive.Content
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="fixed inset-0 z-50 flex flex-col justify-between p-4 text-white focus:outline-none"
          >
            <DialogPrimitive.Title className="sr-only">
              {altBase} photo gallery
            </DialogPrimitive.Title>
            <div className="flex items-center justify-between">
              <span className="tabular-nums text-sm font-semibold text-white/80">
                {safeIndex + 1} / {total}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-btn bg-white/10 text-white hover:bg-white/20"
                >
                  {zoomed ? <ZoomOut className="h-5 w-5" /> : <ZoomIn className="h-5 w-5" />}
                </button>
                <DialogPrimitive.Close
                  aria-label="Close full-screen viewer"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-btn bg-white/10 text-white hover:bg-white/20"
                >
                  <X className="h-5 w-5" />
                </DialogPrimitive.Close>
              </div>
            </div>

            <div className="relative flex flex-1 items-center justify-center overflow-auto py-4">
              {current && !currentFailed && (
                <img
                  src={getOptimizedImageUrl(current.url, { width: 1600 })}
                  alt={`${altBase} — Photo ${safeIndex + 1}`}
                  onError={() =>
                    setFailedUrls((prev) => ({ ...prev, [current.url]: true }))
                  }
                  onClick={() => setZoomed((z) => !z)}
                  className={cn(
                    'max-h-[80vh] max-w-full rounded object-contain transition-transform duration-200',
                    zoomed ? 'scale-150 cursor-zoom-out' : 'cursor-zoom-in'
                  )}
                />
              )}

              {total > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous photo"
                    className="absolute left-2 top-1/2 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                  >
                    <ChevronLeft className="h-6 w-6" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next photo"
                    className="absolute right-2 top-1/2 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                  >
                    <ChevronRight className="h-6 w-6" />
                  </button>
                </>
              )}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
