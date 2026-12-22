import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  RefreshCw,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BikeWheelSpinner } from '@/components/common/BikeLoader';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { adminService } from '@/services/adminService';
import { getOptimizedImageUrl } from '@/utils/imagekit';
import { cn } from '@/utils/cn';
import type { VehicleImage } from '@/types';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES = 8 * 1024 * 1024;

async function compressImageIfNeeded(file: File): Promise<File> {
  if (file.size <= 1.2 * 1024 * 1024) return file;
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(file);
      ctx.drawImage(img, 0, 0, width, height);
      const outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) return resolve(file);
          resolve(new File([blob], file.name, { type: outType }));
        },
        outType,
        0.85
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

interface UploadQueueItem {
  id: string;
  file: File;
  previewUrl: string;
  progress: number;
  status: 'uploading' | 'error';
  error?: string;
  controller?: AbortController;
}

interface ImageGalleryManagerProps {
  images: VehicleImage[];
  onChange: (next: VehicleImage[]) => void;
  folder?: string;
}

export function ImageGalleryManager({
  images,
  onChange,
  folder = '/shree-shayona-auto-point/vehicles',
}: ImageGalleryManagerProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imagesRef = useRef<VehicleImage[]>(images);
  imagesRef.current = images;
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  const commitImages = (next: VehicleImage[]) => {
    imagesRef.current = next;
    onChange(next);
  };

  const appendUploadedImage = (uploaded: { url: string; fileId: string }) => {
    const current = imagesRef.current;
    if (current.some((img) => img.url === uploaded.url)) {
      return;
    }
    const hasMain = current.some((img) => img.isMain);
    commitImages([
      ...current,
      {
        url: uploaded.url,
        fileId: uploaded.fileId,
        order: current.length,
        isMain: current.length === 0 || !hasMain,
      },
    ]);
  };

  const uploadSingle = async (itemId: string, rawFile: File) => {
    const controller = new AbortController();
    setQueue((prev) =>
      prev.map((q) =>
        q.id === itemId ? { ...q, status: 'uploading', progress: 5, error: undefined, controller } : q
      )
    );

    try {
      const processed = await compressImageIfNeeded(rawFile);
      const uploaded = await adminService.uploadImage(processed, {
        folder,
        signal: controller.signal,
        onProgress: (percent) => {
          setQueue((prev) =>
            prev.map((q) => (q.id === itemId ? { ...q, progress: percent } : q))
          );
        },
      });

      setQueue((prev) => {
        const target = prev.find((q) => q.id === itemId);
        if (target) URL.revokeObjectURL(target.previewUrl);
        return prev.filter((q) => q.id !== itemId);
      });

      appendUploadedImage(uploaded);
      showToast(`Uploaded ${rawFile.name}`, 'success');
    } catch (err) {
      if (err instanceof Error && err.name === 'CanceledError') {
        setQueue((prev) => prev.filter((q) => q.id !== itemId));
        return;
      }
      setQueue((prev) =>
        prev.map((q) =>
          q.id === itemId
            ? {
                ...q,
                status: 'error',
                error: err instanceof Error ? err.message : 'Upload failed',
              }
            : q
        )
      );
    }
  };

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    const files = Array.from(fileList);
    for (const file of files) {
      if (!ALLOWED_TYPES.has(file.type)) {
        showToast(`${file.name}: Only JPEG, PNG, and WebP images are allowed.`, 'error');
        continue;
      }
      if (file.size > MAX_BYTES) {
        showToast(`${file.name}: Exceeds 8 MB maximum size.`, 'error');
        continue;
      }
      const itemId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const previewUrl = URL.createObjectURL(file);
      setQueue((prev) => [
        ...prev,
        { id: itemId, file, previewUrl, progress: 0, status: 'uploading' },
      ]);
      void uploadSingle(itemId, file);
    }
  };

  const setMain = (idx: number) => {
    commitImages(
      imagesRef.current.map((img, i) => ({
        ...img,
        isMain: i === idx,
      }))
    );
  };

  const moveImage = (from: number, to: number) => {
    const current = imagesRef.current;
    if (to < 0 || to >= current.length || from === to) return;
    const copy = [...current];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    commitImages(copy.map((img, i) => ({ ...img, order: i })));
  };

  const removeImage = async (idx: number) => {
    const current = imagesRef.current;
    const target = current[idx];
    const next = current
      .filter((_, i) => i !== idx)
      .map((img, i) => ({ ...img, order: i }));
    if (next.length > 0 && !next.some((img) => img.isMain)) {
      next[0].isMain = true;
    }
    commitImages(next);

    if (target?.fileId) {
      try {
        await adminService.deleteImage(target.fileId);
      } catch {
        // Keep UI clean; unreferenced ImageKit cleanup is handled safely
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingFiles(true);
        }}
        onDragLeave={() => setIsDraggingFiles(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFiles(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          'flex flex-col items-center justify-center rounded-card border-2 border-dashed p-6 text-center transition-colors',
          isDraggingFiles
            ? 'border-[#2563EB] bg-[#2563EB]/5'
            : 'border-border bg-canvas/50 hover:border-ink/40'
        )}
      >
        <ImagePlus className="h-8 w-8 text-muted" aria-hidden="true" />
        <p className="mt-2 text-sm font-semibold text-ink">
          Drag & drop motorcycle/scooter photos here
        </p>
        <p className="mt-1 text-xs text-muted">
          JPEG, PNG or WebP up to 8 MB each. Automatically compressed before ImageKit upload.
        </p>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="h-4 w-4" />
          Select Photos
        </Button>
      </div>

      {/* Active / Failed Upload Queue */}
      {queue.length > 0 && (
        <div className="space-y-2">
          {queue.map((q) => (
            <div
              key={q.id}
              className="flex items-center gap-3 rounded-btn border border-border bg-surface p-2.5 text-xs"
            >
              <img
                src={q.previewUrl}
                alt=""
                className="h-10 w-12 shrink-0 rounded object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-ink">{q.file.name}</p>
                {q.status === 'uploading' ? (
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                    <div
                      className="h-full bg-[#2563EB] transition-all"
                      style={{ width: `${q.progress}%` }}
                    />
                  </div>
                ) : (
                  <p className="mt-0.5 text-accent">{q.error}</p>
                )}
              </div>
              {q.status === 'uploading' ? (
                <button
                  type="button"
                  aria-label="Cancel upload"
                  onClick={() => q.controller?.abort()}
                  className="inline-flex h-8 w-8 items-center justify-center rounded text-muted hover:bg-canvas hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <div className="flex gap-1">
                  <button
                    type="button"
                    aria-label="Retry upload"
                    onClick={() => void uploadSingle(q.id, q.file)}
                    className="inline-flex h-8 items-center gap-1 rounded border border-border px-2 font-semibold text-ink hover:bg-canvas"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </button>
                  <button
                    type="button"
                    aria-label="Dismiss failed upload"
                    onClick={() => {
                      URL.revokeObjectURL(q.previewUrl);
                      setQueue((prev) => prev.filter((item) => item.id !== q.id));
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-muted hover:text-accent"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Uploaded Gallery Grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {images.map((img, idx) => (
            <div
              key={`${img.url}-${idx}`}
              draggable
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null) {
                  moveImage(dragIndex, idx);
                  setDragIndex(null);
                }
              }}
              className={cn(
                'group relative overflow-hidden rounded-btn border bg-surface p-1.5',
                img.isMain ? 'border-[#2563EB] ring-1 ring-[#2563EB]' : 'border-border'
              )}
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded bg-canvas">
                <img
                  src={getOptimizedImageUrl(img.url, { width: 320, height: 200 })}
                  alt={`Vehicle photo ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                {img.isMain && (
                  <span className="absolute left-1.5 top-1.5 rounded bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                    Main
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex items-center justify-between gap-1">
                <div className="flex gap-1">
                  <button
                    type="button"
                    aria-label="Move photo left"
                    disabled={idx === 0}
                    onClick={() => moveImage(idx, idx - 1)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-border text-ink disabled:opacity-30"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Move photo right"
                    disabled={idx === images.length - 1}
                    onClick={() => moveImage(idx, idx + 1)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-border text-ink disabled:opacity-30"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex gap-1">
                  {!img.isMain && (
                    <button
                      type="button"
                      title="Set as main image"
                      aria-label="Set as main image"
                      onClick={() => setMain(idx)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-border text-muted hover:text-[#2563EB]"
                    >
                      <Star className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    title="Delete photo"
                    aria-label="Delete photo"
                    onClick={() => void removeImage(idx)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-border text-muted hover:text-accent"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {queue.some((q) => q.status === 'uploading') && (
        <p className="inline-flex items-center gap-2 text-xs text-muted">
          <BikeWheelSpinner size="xs" className="text-accent" />
          Uploading images to ImageKit...
        </p>
      )}
    </div>
  );
}
