import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import { resolveBusinessContact } from '@/constants/businessInfo';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusPill } from '@/components/common/StatusPill';
import { SeoHead } from '@/components/common/SeoHead';
import { usePublicSettings, useVehiclesBatch } from '@/hooks/usePublicData';
import { useAppDispatch, useAppSelector } from '@/store';
import { clearCompare, removeFromCompare, syncCompareIds } from '@/store/compareSlice';
import { buildWhatsAppUrl, formatINR, formatKm, formatOwnership } from '@/utils/formatters';
import { getOptimizedImageUrl } from '@/utils/imagekit';
import { cn } from '@/utils/cn';
import type { Vehicle } from '@/types';

const formatInsurance = (val?: string | null) => {
  if (!val) return 'Not specified';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return 'Not specified';
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
};

interface CompareRowDef {
  key: string;
  label: string;
  getRaw: (v: Vehicle) => string | number | null | undefined;
  format: (v: Vehicle) => string;
}

const COMPARE_ROWS: CompareRowDef[] = [
  {
    key: 'price',
    label: 'Price',
    getRaw: (v) => v.price,
    format: (v) => formatINR(v.price),
  },
  {
    key: 'brand',
    label: 'Brand',
    getRaw: (v) => v.brand?.name || null,
    format: (v) => v.brand?.name || 'Not specified',
  },
  {
    key: 'model',
    label: 'Model',
    getRaw: (v) => `${v.model}${v.variant ? ` ${v.variant}` : ''}`,
    format: (v) => `${v.model}${v.variant ? ` ${v.variant}` : ''}`,
  },
  {
    key: 'year',
    label: 'Year',
    getRaw: (v) => v.manufactureYear,
    format: (v) => (v.manufactureYear ? String(v.manufactureYear) : 'Not specified'),
  },
  {
    key: 'km',
    label: 'Kilometres Driven',
    getRaw: (v) => v.kmDriven,
    format: (v) => (typeof v.kmDriven === 'number' ? formatKm(v.kmDriven) : 'Not specified'),
  },
  {
    key: 'cc',
    label: 'Engine CC',
    getRaw: (v) => v.engineCC,
    format: (v) => (typeof v.engineCC === 'number' && v.engineCC > 0 ? `${v.engineCC} cc` : 'Not specified'),
  },
  {
    key: 'fuel',
    label: 'Fuel Type',
    getRaw: (v) => v.fuelType,
    format: (v) => v.fuelType || 'Not specified',
  },
  {
    key: 'transmission',
    label: 'Transmission',
    getRaw: (v) => v.transmission,
    format: (v) => v.transmission || 'Not specified',
  },
  {
    key: 'ownership',
    label: 'Ownership',
    getRaw: (v) => v.ownership,
    format: (v) => (v.ownership ? formatOwnership(v.ownership) : 'Not specified'),
  },
  {
    key: 'insurance',
    label: 'Insurance Validity',
    getRaw: (v) => formatInsurance(v.documents?.insuranceValidUntil),
    format: (v) => formatInsurance(v.documents?.insuranceValidUntil),
  },
  {
    key: 'condition',
    label: 'Overall Condition',
    getRaw: (v) => v.condition?.overall || null,
    format: (v) => v.condition?.overall || 'Not specified',
  },
];

export function ComparePage() {
  const dispatch = useAppDispatch();
  const ids = useAppSelector((state) => state.compare.ids);
  const { data: settings } = usePublicSettings();
  const { data: vehicles = [], isLoading, isSuccess } = useVehiclesBatch(ids);

  useEffect(() => {
    if (isSuccess) {
      const validIds = vehicles.map((v) => v._id);
      if (validIds.length !== ids.length) {
        dispatch(syncCompareIds(validIds));
      }
    }
  }, [isSuccess, vehicles, ids.length, dispatch]);

  const lowestPrice =
    vehicles.length > 1 ? Math.min(...vehicles.map((v) => v.price)) : null;
  const lowestKm =
    vehicles.length > 1 ? Math.min(...vehicles.map((v) => v.kmDriven)) : null;
  const allPricesEqual =
    vehicles.length > 1 && new Set(vehicles.map((v) => v.price)).size === 1;
  const allKmEqual =
    vehicles.length > 1 && new Set(vehicles.map((v) => v.kmDriven)).size === 1;

  const contact = resolveBusinessContact(settings);
  const whatsapp = contact.whatsappEnabled ? contact.whatsapp : '';

  return (
    <div className="mx-auto max-w-container px-4 py-10 sm:px-6">
      <SeoHead
        title="Compare Vehicles | Shree Shayona Auto Point"
        description="Compare up to 3 pre-owned motorcycles and scooters side by side at Shree Shayona Auto Point, Surat."
        canonicalPath="/compare"
        robots="noindex, follow"
      />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="section-label">Side-by-Side ({vehicles.length}/3)</p>
          <h1 className="section-heading mt-1">Compare Vehicles</h1>
          <p className="mt-1 text-sm text-muted">
            Compare up to 3 two-wheelers across key specifications, kilometres, and pricing.
          </p>
        </div>
        {ids.length > 0 && (
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/vehicles">Add More Bikes</Link>
            </Button>
            <Button variant="outline" size="sm" onClick={() => dispatch(clearCompare())}>
              Clear All
            </Button>
          </div>
        )}
      </div>

      {ids.length > 0 && isLoading ? (
        <Card className="mt-8 p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            {ids.map((id) => (
              <Skeleton key={id} className="h-64 w-full" />
            ))}
          </div>
        </Card>
      ) : vehicles.length === 0 ? (
        <Card className="mt-8 p-10 text-center">
          <h2 className="font-display text-2xl font-bold uppercase text-ink">
            No Vehicles Selected For Comparison
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            Select up to 3 motorcycles or scooters from our inventory to compare them side by side.
          </p>
          <Button asChild className="mt-5">
            <Link to="/vehicles">Browse Two-Wheelers</Link>
          </Button>
        </Card>
      ) : (
        <Card className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-canvas align-top">
                <th className="sticky left-0 z-20 w-44 min-w-[155px] border-r border-border bg-canvas p-4 font-display text-lg font-bold uppercase text-ink">
                  Vehicle
                </th>
                {vehicles.map((v) => {
                  const mainImg =
                    v.images?.find((img) => img.isMain)?.url || v.images?.[0]?.url;
                  const title = `${v.brand?.name || ''} ${v.model}`.trim();
                  return (
                    <th key={v._id} className="min-w-[210px] p-4 font-normal">
                      <div className="space-y-3">
                        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-btn border border-border bg-surface">
                          {mainImg ? (
                            <img
                              src={getOptimizedImageUrl(mainImg, { width: 420, height: 260 })}
                              alt={`${v.manufactureYear} ${title}`}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full flex-col items-center justify-center gap-1 text-muted">
                              <Camera className="h-5 w-5" aria-hidden="true" />
                              <span className="text-[11px]">Photos coming soon</span>
                            </div>
                          )}
                          <div className="absolute right-2 top-2">
                            <StatusPill status={v.status} />
                          </div>
                        </div>

                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                              {v.brand?.name} · {v.manufactureYear}
                            </p>
                            <Link
                              to={`/vehicles/${v.slug}`}
                              className="mt-0.5 block font-display text-xl font-bold uppercase text-ink hover:text-accent"
                            >
                              {v.model}
                            </Link>
                            <p className="tabular-nums mt-1 text-lg font-bold text-ink">
                              {formatINR(v.price)}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove ${title} from comparison`}
                            onClick={() => dispatch(removeFromCompare(v._id))}
                            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-btn border border-border bg-surface text-muted hover:text-accent"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {COMPARE_ROWS.map((row) => {
                const rawValues = vehicles.map((v) => String(row.getRaw(v) ?? ''));
                const differs =
                  vehicles.length > 1 && new Set(rawValues).size > 1;

                return (
                  <tr
                    key={row.key}
                    className={cn(differs ? 'bg-status-warning/5' : 'bg-surface')}
                  >
                    <th
                      scope="row"
                      className={cn(
                        'sticky left-0 z-10 border-r border-border p-4 font-semibold text-ink',
                        differs ? 'bg-[#FEFBF3]' : 'bg-surface'
                      )}
                    >
                      {row.label}
                    </th>
                    {vehicles.map((v) => {
                      const isLowestPrice =
                        row.key === 'price' &&
                        !allPricesEqual &&
                        lowestPrice !== null &&
                        v.price === lowestPrice;
                      const isLowestKm =
                        row.key === 'km' &&
                        !allKmEqual &&
                        lowestKm !== null &&
                        v.kmDriven === lowestKm;

                      return (
                        <td key={v._id} className="tabular-nums p-4 text-ink">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                row.key === 'price' && 'font-bold',
                                row.format(v) === 'Not specified' && 'text-muted'
                              )}
                            >
                              {row.format(v)}
                            </span>
                            {isLowestPrice && <Badge variant="available">Lowest Price</Badge>}
                            {isLowestKm && <Badge variant="available">Lowest KM</Badge>}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}

              {/* Actions Row */}
              <tr className="bg-canvas">
                <th
                  scope="row"
                  className="sticky left-0 z-10 border-r border-border bg-canvas p-4 font-semibold text-ink"
                >
                  Actions
                </th>
                {vehicles.map((v) => {
                  const fullName = `${v.manufactureYear} ${v.brand?.name || ''} ${v.model}`.trim();
                  return (
                    <td key={v._id} className="p-4">
                      <div className="flex flex-col gap-2">
                        <Button asChild size="sm" variant="dark">
                          <Link to={`/vehicles/${v.slug}`}>View Details</Link>
                        </Button>
                        <Button asChild size="sm">
                          <Link to={`/vehicles/${v.slug}#vehicle-enquiry-form`}>
                            {v.status === 'reserved' ? 'Check Availability' : 'Enquire'}
                          </Link>
                        </Button>
                        {whatsapp && (
                          <Button asChild size="sm" variant="whatsapp">
                            <a
                              href={buildWhatsAppUrl(
                                whatsapp,
                                `Hello SHREE SHAYONA AUTO POINT, I am interested in ${fullName}. Please share more details.`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <WhatsAppIcon className="h-4 w-4 shrink-0" />
                              WhatsApp
                            </a>
                          </Button>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
