import { useEffect, useMemo, useRef } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  GitCompare,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { publicService } from '@/services/publicService';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import { usePublicSettings, usePublicVehicles } from '@/hooks/usePublicData';
import { StatusPill } from '@/components/common/StatusPill';
import { VehicleCard } from '@/components/common/VehicleCard';
import { SeoHead } from '@/components/common/SeoHead';
import { resolveBusinessContact } from '@/constants/businessInfo';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { EnquiryForm } from '@/features/contact/EnquiryForm';
import { VehicleGallery } from '@/features/vehicleDetail/VehicleGallery';
import { MobileActionBar } from '@/features/vehicleDetail/MobileActionBar';
import { SimilarVehiclesSection } from '@/features/vehicleDetail/SimilarVehiclesSection';
import { RecentlyViewedSection } from '@/features/vehicleDetail/RecentlyViewedSection';
import { useAppDispatch, useAppSelector } from '@/store';
import { addRecentlyViewed } from '@/store/recentlyViewedSlice';
import { toggleCompare } from '@/store/compareSlice';
import {
  buildWhatsAppUrl,
  formatINR,
  formatKm,
  formatOwnership,
  formatTelHref,
} from '@/utils/formatters';
import { getOptimizedImageUrl } from '@/utils/imagekit';
import { cn } from '@/utils/cn';

const formatDateShort = (value?: string | null) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
};

const conditionVariant = (level?: string) => {
  if (level === 'Excellent') return 'available';
  if (level === 'Good') return 'neutral';
  return 'warning';
};

export function VehicleDetailPage() {
  const { slug = '' } = useParams();
  const dispatch = useAppDispatch();
  const { showToast } = useToast();
  const enquirySectionRef = useRef<HTMLDivElement | null>(null);

  const compareIds = useAppSelector((state) => state.compare.ids);
  const { data: settings } = usePublicSettings();
  const contact = resolveBusinessContact(settings);

  const {
    data: vehicle,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['public', 'vehicle', slug],
    queryFn: ({ signal }) => publicService.getVehicleBySlug(slug, signal),
    enabled: Boolean(slug),
    retry: false,
  });

  // Fallback inventory if vehicle is unavailable/sold
  const { data: fallbackStock } = usePublicVehicles(
    isError ? { limit: 4, sort: 'newest' } : { limit: 1 }
  );

  useEffect(() => {
    if (vehicle?._id) {
      dispatch(addRecentlyViewed(vehicle._id));
    }
  }, [vehicle?._id, dispatch]);

  const scrollToEnquiry = () => {
    enquirySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const title = vehicle
    ? `${vehicle.brand?.name || ''} ${vehicle.model}${
        vehicle.variant ? ` ${vehicle.variant}` : ''
      }`.trim()
    : '';

  const mainImageUrl = vehicle
    ? vehicle.images?.find((i) => i.isMain)?.url || vehicle.images?.[0]?.url || ''
    : '';

  const jsonLd = useMemo(() => {
    if (!vehicle || vehicle.status === 'sold') return null;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const productSchema = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: `${vehicle.manufactureYear} ${title}`,
      brand: {
        '@type': 'Brand',
        name: vehicle.brand?.name || 'Two-Wheeler',
      },
      model: vehicle.model,
      description:
        vehicle.description ||
        `${vehicle.manufactureYear} ${title} (${formatKm(vehicle.kmDriven)}) available at Shree Shayona Auto Point, Katargam, Surat.`,
      ...(mainImageUrl ? { image: [getOptimizedImageUrl(mainImageUrl, { width: 1200 })] } : {}),
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: vehicle.price,
        url: origin ? `${origin}/vehicles/${vehicle.slug}` : undefined,
        itemCondition: 'https://schema.org/UsedCondition',
        availability:
          vehicle.status === 'available'
            ? 'https://schema.org/InStock'
            : 'https://schema.org/LimitedAvailability',
        seller: {
          '@type': 'AutoDealer',
          name: contact.shopName,
          address: contact.address,
        },
      },
    };
    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
        { '@type': 'ListItem', position: 2, name: 'Buy Bikes', item: `${origin}/vehicles` },
        {
          '@type': 'ListItem',
          position: 3,
          name: `${vehicle.manufactureYear} ${title}`,
          item: `${origin}/vehicles/${vehicle.slug}`,
        },
      ],
    };
    return [productSchema, breadcrumbSchema];
  }, [vehicle, title, mainImageUrl, settings?.address]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-container space-y-6 px-4 py-10 sm:px-6">
        <Skeleton className="h-6 w-64" />
        <div className="grid gap-8 lg:grid-cols-12">
          <Skeleton className="aspect-[16/10] w-full rounded-card lg:col-span-7" />
          <Skeleton className="h-[460px] w-full rounded-card lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (isError || !vehicle) {
    const alternatives = fallbackStock?.data || [];
    return (
      <div className="mx-auto max-w-container px-4 py-14 sm:px-6">
        <SeoHead
          title="Vehicle Unavailable | Shree Shayona Auto Point"
          description="This vehicle is no longer available. Explore other two-wheelers at Shree Shayona Auto Point, Surat."
          robots="noindex, follow"
        />
        <Card className="mx-auto max-w-2xl p-8 text-center sm:p-10">
          <p className="section-label">Unavailable Listing</p>
          <h1 className="mt-2 font-display text-3xl font-bold uppercase text-ink sm:text-4xl">
            This vehicle is no longer available.
          </h1>
          <p className="mt-2 text-sm text-muted sm:text-base">
            Explore other vehicles available at SHREE SHAYONA AUTO POINT.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link to="/vehicles">Browse Inventory</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/contact">Contact Showroom</Link>
            </Button>
          </div>
        </Card>

        {alternatives.length > 0 && (
          <section className="mt-12">
            <h2 className="section-heading">Available Two-Wheelers</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {alternatives.map((item) => (
                <VehicleCard key={item._id} vehicle={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  const isReserved = vehicle.status === 'reserved';
  const isCompared = compareIds.includes(vehicle._id);
  const compareFull = compareIds.length >= 3 && !isCompared;
  const phone = contact.phone;
  const whatsapp = contact.whatsapp;
  const whatsappEnabled = contact.whatsappEnabled;
  const fullVehicleLabel = `${vehicle.manufactureYear} ${title}`;

  const waMessage = isReserved
    ? `Hello SHREE SHAYONA AUTO POINT, I saw ${fullVehicleLabel} is marked Reserved. Please let me know if it becomes available.\n\nVehicle link: ${window.location.href}`
    : `Hello SHREE SHAYONA AUTO POINT, I am interested in ${fullVehicleLabel}. Please share more details and the final price.\n\nVehicle link: ${window.location.href}`;

  const waUrl = whatsappEnabled ? buildWhatsAppUrl(whatsapp, waMessage) : '';

  const specs: Array<{ label: string; value: string | number | null | undefined }> = [
    { label: 'Brand', value: vehicle.brand?.name },
    { label: 'Model', value: vehicle.model },
    { label: 'Variant', value: vehicle.variant },
    { label: 'Category', value: vehicle.category?.name },
    { label: 'Manufacturing Year', value: vehicle.manufactureYear },
    { label: 'Registration Year', value: vehicle.registrationYear },
    { label: 'Engine CC', value: vehicle.engineCC ? `${vehicle.engineCC} cc` : null },
    { label: 'Kilometres Driven', value: formatKm(vehicle.kmDriven) },
    { label: 'Fuel', value: vehicle.fuelType },
    { label: 'Transmission', value: vehicle.transmission },
    { label: 'Colour', value: vehicle.colour },
    { label: 'Ownership', value: formatOwnership(vehicle.ownership) },
    { label: 'Mileage', value: vehicle.mileage ? `${vehicle.mileage} kmpl` : null },
  ].filter((item) => item.value !== undefined && item.value !== null && item.value !== '');

  const insuranceDate = formatDateShort(vehicle.documents?.insuranceValidUntil);
  const pucDate = formatDateShort(vehicle.documents?.pucValidUntil);

  const handleCompareToggle = () => {
    if (compareFull) {
      showToast(
        'You can compare up to 3 vehicles at a time. Remove a vehicle to add another.',
        'warning'
      );
      return;
    }
    dispatch(toggleCompare(vehicle));
  };

  if (vehicle.slug && slug && vehicle.slug !== slug.toLowerCase()) {
    return <Navigate to={`/vehicles/${vehicle.slug}`} replace />;
  }

  return (
    <div className="mx-auto max-w-container px-4 pb-24 pt-6 sm:px-6 lg:pb-14">
      <SeoHead
        title={`${fullVehicleLabel} (${formatINR(vehicle.price)}) | Shree Shayona Auto Point`}
        description={`Used ${fullVehicleLabel} with ${formatKm(vehicle.kmDriven)}, ${formatOwnership(
          vehicle.ownership
        )}, ${vehicle.fuelType} at Shree Shayona Auto Point, Katargam, Surat.`}
        canonicalPath={`/vehicles/${vehicle.slug}`}
        ogImage={mainImageUrl ? getOptimizedImageUrl(mainImageUrl, { width: 1200 }) : undefined}
        ogType="product"
        jsonLd={jsonLd}
      />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-muted sm:text-sm">
        <Link to="/" className="hover:text-ink">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <Link to="/vehicles" className="hover:text-ink">
          Buy Bikes
        </Link>
        {vehicle.brand?.slug && (
          <>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <Link
              to={`/vehicles?brand=${encodeURIComponent(vehicle.brand.slug)}`}
              className="hover:text-ink"
            >
              {vehicle.brand.name}
            </Link>
          </>
        )}
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="font-semibold text-ink">{fullVehicleLabel}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Gallery + Organized Details */}
        <div className="space-y-6 lg:col-span-7">
          <VehicleGallery images={vehicle.images || []} altBase={fullVehicleLabel} />

          {/* Specifications */}
          <Card className="p-6">
            <h2 className="font-display text-2xl font-bold uppercase tracking-tight text-ink">
              Specifications
            </h2>
            <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 border-t border-border pt-4 text-sm sm:grid-cols-2">
              {specs.map((spec) => (
                <div
                  key={spec.label}
                  className="flex items-center justify-between gap-4 border-b border-border/60 pb-2.5"
                >
                  <dt className="text-muted">{spec.label}</dt>
                  <dd className="tabular-nums text-right font-semibold text-ink">{spec.value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          {/* Vehicle Condition */}
          {vehicle.condition && (
            <Card className="p-6">
              <h2 className="font-display text-2xl font-bold uppercase tracking-tight text-ink">
                Vehicle Condition
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {(
                  [
                    ['Overall', vehicle.condition.overall],
                    ['Engine', vehicle.condition.engine],
                    ['Tyres', vehicle.condition.tyres],
                    ['Battery', vehicle.condition.battery],
                  ] as const
                ).map(([label, val]) =>
                  val ? (
                    <div key={label} className="rounded-btn border border-border bg-canvas p-3">
                      <p className="text-xs font-medium text-muted">{label}</p>
                      <div className="mt-1.5">
                        <Badge variant={conditionVariant(val)}>{val}</Badge>
                      </div>
                    </div>
                  ) : null
                )}
              </div>
            </Card>
          )}

          {/* Highlights */}
          {vehicle.highlights && vehicle.highlights.length > 0 && (
            <Card className="p-6">
              <h2 className="font-display text-2xl font-bold uppercase tracking-tight text-ink">
                Highlights
              </h2>
              <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {vehicle.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-ink">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-available" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* Description */}
          {vehicle.description && (
            <Card className="p-6">
              <h2 className="font-display text-2xl font-bold uppercase tracking-tight text-ink">
                Description
              </h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted">
                {vehicle.description}
              </p>
            </Card>
          )}

          {/* Documents & Privacy-Protected Registration */}
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold uppercase tracking-tight text-ink">
                Documents & Registration
              </h2>
              <Badge variant={vehicle.documents?.documentsVerified ? 'available' : 'neutral'}>
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {vehicle.documents?.documentsVerified
                  ? 'Documents Verified at Showroom'
                  : 'Verification at Showroom'}
              </Badge>
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
              <div className="rounded-btn border border-border bg-canvas p-3">
                <dt className="text-xs text-muted">Registration (Masked)</dt>
                <dd className="tabular-nums mt-1 font-semibold text-ink">
                  {vehicle.documents?.registrationNumberMasked || 'GJ05 ••••'}
                </dd>
              </div>
              <div className="rounded-btn border border-border bg-canvas p-3">
                <dt className="text-xs text-muted">Insurance Validity</dt>
                <dd className="mt-1 font-semibold text-ink">
                  {insuranceDate ? `Valid till ${insuranceDate}` : 'Check at showroom'}
                </dd>
              </div>
              <div className="rounded-btn border border-border bg-canvas p-3">
                <dt className="text-xs text-muted">PUC Validity</dt>
                <dd className="mt-1 font-semibold text-ink">
                  {pucDate ? `Valid till ${pucDate}` : 'Check at showroom'}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted">
              Full registration number and RC papers are kept private and shown in person during showroom inspection.
            </p>
          </Card>

          {/* Location */}
          <Card className="p-6">
            <h2 className="font-display text-2xl font-bold uppercase tracking-tight text-ink">
              Showroom Location
            </h2>
            <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-2.5 text-sm text-ink">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <div>
                  <p className="font-semibold">{vehicle.location || 'Katargam, Surat'}</p>
                  <p className="text-muted">{contact.address}</p>
                </div>
              </div>
              {contact.mapLink && (
                <Button asChild variant="outline" size="sm">
                  <a href={contact.mapLink} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    Directions
                  </a>
                </Button>
              )}
            </div>
          </Card>
        </div>

        {/* Right: Sticky Summary Card + Enquiry Form */}
        <div className="space-y-6 lg:col-span-5">
          <div className="space-y-6 lg:sticky lg:top-28">
            <Card className="p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {vehicle.brand?.name} • {vehicle.category?.name}
                </span>
                <StatusPill status={vehicle.status} />
              </div>

              <h1 className="mt-2 font-display text-3xl font-bold uppercase tracking-tight text-ink sm:text-4xl">
                {vehicle.brand?.name} {vehicle.model}
              </h1>
              <p className="mt-1 text-sm text-muted">
                {vehicle.manufactureYear}
                {vehicle.variant ? ` · ${vehicle.variant}` : ''} · {vehicle.fuelType}
              </p>

              <div className="mt-4 flex items-baseline gap-3">
                <span className="tabular-nums text-3xl font-bold text-ink">
                  {formatINR(vehicle.price)}
                </span>
                {vehicle.isNegotiable && (
                  <span className="text-xs font-semibold text-muted">Negotiable</span>
                )}
              </div>

              <p className="tabular-nums mt-3 border-y border-border py-3 text-xs font-medium text-ink sm:text-sm">
                {formatKm(vehicle.kmDriven)} &nbsp;|&nbsp; {vehicle.fuelType} &nbsp;|&nbsp;{' '}
                {formatOwnership(vehicle.ownership)} &nbsp;|&nbsp; {vehicle.transmission}
              </p>

              {isReserved && (
                <div className="mt-4 rounded-btn border border-status-reserved/30 bg-status-reserved/10 p-3 text-xs font-medium text-status-reserved">
                  This vehicle is currently reserved by another customer. You can still enquire to be notified if it becomes available again.
                </div>
              )}

              <div className="mt-5 space-y-2.5">
                <Button type="button" className="w-full" size="lg" onClick={scrollToEnquiry}>
                  {isReserved ? 'Enquire About Availability' : 'Enquire Now'}
                </Button>

                <div className="grid grid-cols-2 gap-2.5">
                  {waUrl && (
                    <Button asChild variant="whatsapp">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          publicService.trackWhatsAppClick({
                            vehicleId: vehicle._id,
                            pageUrl: window.location.href,
                            pageType: 'vehicle_detail',
                            clickSource: 'vehicle_detail',
                          })
                        }
                      >
                        <WhatsAppIcon className="h-4 w-4 shrink-0" />
                        WhatsApp
                      </a>
                    </Button>
                  )}
                  {phone && (
                    <Button asChild variant="dark">
                      <a href={formatTelHref(phone)}>
                        <Phone className="h-4 w-4" aria-hidden="true" />
                        Call Showroom
                      </a>
                    </Button>
                  )}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCompareToggle}
                  className={cn(
                    'w-full',
                    isCompared && 'border-accent bg-accent/10 text-accent hover:bg-accent/15'
                  )}
                >
                  <GitCompare className="h-4 w-4" aria-hidden="true" />
                  {isCompared ? 'Added to Compare (Remove)' : 'Add to Compare'}
                </Button>
              </div>
            </Card>

            <Card id="vehicle-enquiry-form" ref={enquirySectionRef} className="p-6">
              <h2 className="font-display text-2xl font-bold uppercase tracking-tight text-ink">
                {isReserved ? 'Enquire About Availability' : 'Enquire About This Vehicle'}
              </h2>
              <p className="mt-1 text-xs text-muted">
                No login required. Your enquiry goes directly to our Katargam showroom desk.
              </p>
              <div className="mt-4">
                <EnquiryForm
                  type="vehicle"
                  pageType="vehicle_detail"
                  vehicleId={vehicle._id}
                  vehicleLabel={fullVehicleLabel}
                  requireConsent
                  shopPhone={phone}
                  shopWhatsapp={whatsapp}
                  whatsappEnabled={whatsappEnabled}
                  submitLabel={isReserved ? 'Check Availability' : 'Submit Enquiry'}
                />
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* Similar Vehicles & Recently Viewed */}
      <SimilarVehiclesSection vehicleId={vehicle._id} />
      <RecentlyViewedSection excludeVehicleId={vehicle._id} />

      {/* Mobile Sticky Bottom Action Bar */}
      <MobileActionBar
        phone={phone}
        whatsapp={whatsapp}
        whatsappEnabled={whatsappEnabled}
        vehicleId={vehicle._id}
        vehicleLabel={fullVehicleLabel}
        isReserved={isReserved}
        onEnquireClick={scrollToEnquiry}
      />
    </div>
  );
}
