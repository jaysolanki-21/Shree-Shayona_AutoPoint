import { useRef, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { BikeWheelSpinner } from '@/components/common/BikeLoader';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { adminService } from '@/services/adminService';
import type { ImageAsset } from '@/types';

interface SingleImageUploadProps {
  value?: ImageAsset;
  onChange: (asset: ImageAsset) => void;
  folder?: string;
  label?: string;
  allowSvg?: boolean;
}

export function SingleImageUpload({
  value,
  onChange,
  folder = '/shree-shayona-auto-point/assets',
  label = 'Upload Image',
  allowSvg = false,
}: SingleImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { showToast } = useToast();

  const allowedTypes = allowSvg
    ? ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
    : ['image/jpeg', 'image/png', 'image/webp'];

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!allowedTypes.includes(file.type)) {
      showToast(
        allowSvg
          ? 'Only PNG, SVG, JPEG, and WebP images are allowed.'
          : 'Only JPEG, PNG, and WebP images are allowed.',
        'error'
      );
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      showToast('Image exceeds 8 MB size limit.', 'error');
      return;
    }
    setUploading(true);
    try {
      const uploaded = await adminService.uploadImage(file, { folder });
      onChange({ url: uploaded.url, fileId: uploaded.fileId });
      showToast('Image uploaded', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      {value?.url && (
        <div className="relative h-16 w-24 overflow-hidden rounded-btn border border-border bg-canvas">
          <img
            src={value.url}
            alt=""
            className={allowSvg ? 'h-full w-full object-contain p-1.5' : 'h-full w-full object-cover'}
          />
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={allowedTypes.join(',')}
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        {uploading ? <BikeWheelSpinner size="sm" /> : <Upload className="h-4 w-4" />}
        {value?.url ? 'Replace' : label}
      </Button>
      {value?.url && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange({ url: '', fileId: '' })}
        >
          <Trash2 className="h-4 w-4 text-accent" />
          Remove
        </Button>
      )}
    </div>
  );
}
