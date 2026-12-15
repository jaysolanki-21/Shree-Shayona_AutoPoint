import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Fuel, Gauge, GitCompare, ShieldCheck, UserCheck } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { StatusPill } from '@/components/common/StatusPill';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import { useToast } from '@/components/ui/Toast';
import { OFFICIAL_BUSINESS_INFO } from '@/constants/businessInfo';
import {
  buildWhatsAppUrl,
  formatINR,
  formatKm,
  formatOwnership,
} from '@/utils/formatters';
import { getOptimizedImageUrl } from '@/utils/imagekit';
import { cn } from '@/utils/cn';
import { useAppDispatch, useAppSelector } from '@/store';
import { toggleCompare } from '@/store/compareSlice';
import type { Vehicle } from '@/types';

interface VehicleCardProps {
  vehicle: Vehicle;
  variant?: 'grid' | 'list';
  whatsappNumber?: string;
}

export function VehicleCard({
  vehicle,
  variant = 'grid',
  whatsappNumber = OFFICIAL_BUSINESS_INFO.whatsapp,
}: VehicleCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const dispatch = useAppDispatch();
  const { showToast } = useToast();
  const compareIds = useAppSelector((state) => state.compare.ids);
  const isCompared = compareIds.includes(vehicle._id);
  const compareFull = compareIds.length >= 3 && !isCompared;

  const mainImage =
    vehicle.images?.find((img) => img.isMain) || vehicle.images?.[0] || null;
  const brandName = vehicle.brand?.name || 'Two-Wheeler';
  const categoryName = vehicle.category?.name || '';
  const title = `${brandName} ${vehicle.model}${vehicle.variant ? ` ${vehicle.variant}` : ''}`;

  const handleCompareClick = () => {
    if (compareFull) {
      showToast(
        'You can compare up to 3 vehicles at a time. Remove a vehicle to add another.',
        'warning'
      );
      return;
    }
    dispatch(toggleCompare(vehicle));
  };

  const isList = variant === 'list';

  return (
    <Card
      className={cn(
        'group flex overflow-hidden transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-card-hover',
        isList ? 'flex-col sm:flex-row' : 'h-full flex-col'
      )}
    >
      <Link
        to={`/vehicles/${vehicle.slug}`}
        className={cn(
          'relative block shrink-0 overflow-hidden bg-canvas',
          isList ? 'aspect-[16/10] w-full sm:w-64 sm:aspect-auto' : 'aspect-[16/10] w-full'
        )}
      >
        {mainImage?.url && !imgFailed ? (
          <img
            src={getOptimizedImageUrl(mainImage.url, { width: 640, height: 400 })}
            srcSet={
              mainImage.url.includes('ik.imagekit.io')
                ? `${getOptimizedImageUrl(mainImage.url, { width: 320, height: 200 })} 320w, ${getOptimizedImageUrl(mainImage.url, { width: 640, height: 400 })} 640w`
                : undefined
            }
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            width={640}
            height={400}
            alt={`${vehicle.manufactureYear} ${title}`}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full min-h-[160px] w-full flex-col items-center justify-center gap-2 border-b border-border bg-canvas px-4 text-center sm:border-b-0 sm:border-r">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-muted">
              <Camera className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-xs font-medium text-muted">Photos coming soon</span>
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {vehicle.isFeatured && <Badge variant="accent">Featured</Badge>}
        </div>

        <div className="absolute right-3 top-3">
          <StatusPill status={vehicle.status} />
        </div>
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted">
            <span className="truncate uppercase tracking-wider">
              {brandName}
              {categoryName ? ` • ${categoryName}` : ''}
            </span>
            <span className="tabular-nums shrink-0 font-semibold text-ink">
              {vehicle.manufactureYear}
            </span>
          </div>

          <Link
            to={`/vehicles/${vehicle.slug}`}
            className="mt-1.5 line-clamp-1 font-display text-xl font-bold tracking-tight text-ink transition-colors hover:text-accent sm:text-2xl"
          >
            {vehicle.model}
            {vehicle.variant ? ` ${vehicle.variant}` : ''}
          </Link>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="tabular-nums text-2xl font-bold text-ink">
              {formatINR(vehicle.price)}
            </span>
            {vehicle.isNegotiable && (
              <span className="text-xs font-medium text-muted">Negotiable</span>
            )}
          </div>

          <div
            className={cn(
              'mt-4 grid gap-x-3 gap-y-2 border-t border-border pt-3 text-xs text-muted',
              isList ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'
            )}
          >
            <div className="flex items-center gap-1.5">
              <Gauge className="h-3.5 w-3.5 shrink-0 text-ink/70" aria-hidden="true" />
              <span className="tabular-nums font-medium text-ink">
                {formatKm(vehicle.kmDriven)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5 shrink-0 text-ink/70" aria-hidden="true" />
              <span className="font-medium text-ink">{formatOwnership(vehicle.ownership)}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Fuel className="h-3.5 w-3.5 shrink-0 text-ink/70" aria-hidden="true" />
              <span className="truncate font-medium text-ink">
                {vehicle.fuelType} • {vehicle.transmission}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-ink/70" aria-hidden="true" />
              <span className="tabular-nums font-medium text-ink">
                {vehicle.documents?.registrationNumberMasked || 'GJ05 ••••'}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 pt-1">
          <Link
            to={`/vehicles/${vehicle.slug}`}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-btn bg-charcoal px-4 text-sm font-semibold text-white transition-colors hover:bg-ink"
          >
            {vehicle.status === 'reserved' ? 'Check Availability' : 'View Details'}
          </Link>
          {whatsappNumber && (
            <a
              href={buildWhatsAppUrl(
                whatsappNumber,
                `Hello ${OFFICIAL_BUSINESS_INFO.shopName}, I am interested in ${vehicle.manufactureYear} ${title} (${formatINR(vehicle.price)}). Please share availability details.${
                  typeof window !== 'undefined'
                    ? ` ${window.location.origin}/vehicles/${vehicle.slug}`
                    : ''
                }`
              )}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`WhatsApp enquiry for ${title}`}
              title="Enquire on WhatsApp"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-btn bg-[#16A34A] text-white transition-colors hover:bg-[#15803D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <WhatsAppIcon className="h-4 w-4" />
            </a>
          )}
          <button
            type="button"
            onClick={handleCompareClick}
            aria-label={isCompared ? `Remove ${title} from compare` : `Add ${title} to compare`}
            aria-pressed={isCompared}
            title={
              compareFull
                ? 'You can compare up to 3 vehicles at a time'
                : isCompared
                ? 'Remove from compare'
                : 'Add to compare'
            }
            className={cn(
              'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-btn border text-sm font-medium transition-colors',
              isCompared
                ? 'border-accent bg-accent text-white'
                : 'border-border bg-surface text-ink hover:bg-canvas'
            )}
          >
            <GitCompare className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </Card>
  );
}
