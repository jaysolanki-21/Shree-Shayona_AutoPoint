import { useEffect, useState } from 'react';
import {
  Bike,
  FileDown,
  LayoutGrid,
  List,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { BikeLoader, BikeWheelSpinner } from '@/components/common/BikeLoader';
import { VehicleCard } from '@/components/common/VehicleCard';
import { VehicleCardSkeleton } from '@/components/common/VehicleCardSkeleton';
import { SeoHead } from '@/components/common/SeoHead';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { usePublicSettings, usePublicVehicles } from '@/hooks/usePublicData';
import { publicService } from '@/services/publicService';
import { buildWhatsAppUrl } from '@/utils/formatters';
import { cn } from '@/utils/cn';
import { useVehicleFilters } from '@/features/inventory/useVehicleFilters';
import { FilterPanel } from '@/features/inventory/FilterPanel';
import { MobileFilterDrawer } from '@/features/inventory/MobileFilterDrawer';
import { ActiveFilterChips } from '@/features/inventory/ActiveFilterChips';
import { Pagination } from '@/features/inventory/Pagination';
import { CompareTray } from '@/features/inventory/CompareTray';
import type { VehicleSortOption } from '@/types';

const VIEW_STORAGE_KEY = 'ssap_inventory_view';

const loadPreferredView = (): 'grid' | 'list' => {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
};

export function InventoryPage() {
  const { filters, apiQuery, appliedCount, applyUpdates, toggleMulti, clearAll } =
    useVehicleFilters();
  const [searchInput, setSearchInput] = useState(filters.search);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(loadPreferredView);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [downloadingCatalogue, setDownloadingCatalogue] = useState(false);
  const { showToast } = useToast();

  const { data: settings } = usePublicSettings();
  const { data, isLoading, isError, refetch } = usePublicVehicles(apiQuery);

  const handleDownloadCatalogue = async () => {
    setDownloadingCatalogue(true);
    try {
      await publicService.downloadCataloguePdf();
      showToast('Shree Shayona Auto Point PDF catalogue is ready.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Unable to generate PDF catalogue right now. Please try again.',
        'error'
      );
    } finally {
      setDownloadingCatalogue(false);
    }
  };

  // Keep search input synced on browser back/forward or Clear All
  useEffect(() => {
    setSearchInput(filters.search);
  }, [filters.search]);

  // Debounce search input (350ms)
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === filters.search) return undefined;
    const timer = window.setTimeout(() => {
      applyUpdates({ search: trimmed || undefined }, true);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput, filters.search, applyUpdates]);

  const changeViewMode = (mode: 'grid' | 'list') => {
    setViewMode(mode);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  };

  const vehicles = data?.data || [];
  const pagination = data?.pagination;
  const facets = data?.facets;
  const totalRecords = pagination?.totalRecords ?? 0;
  const totalPages = pagination?.totalPages ?? 0;

  return (
    <div className="pb-20">
      <SeoHead
        title="Explore Our Collection | Shree Shayona Auto Point"
        description="Browse new and second-hand motorcycles and scooters in Katargam, Surat. Filter by brand, price, year, kilometres, and fuel type."
        canonicalPath="/vehicles"
      />

      <section className="bg-charcoal text-white">
        <div className="mx-auto flex max-w-container flex-col justify-between gap-4 px-4 py-12 sm:flex-row sm:items-end sm:px-6">
          <div>
            <p className="section-label">Live Showroom Stock</p>
            <h1 className="mt-1 font-display text-4xl font-bold uppercase tracking-tight sm:text-5xl">
              Explore Our Collection
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-white/75 sm:text-base">
              Find the right motorcycle or scooter that matches your needs and budget.
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            size="default"
            disabled={downloadingCatalogue}
            onClick={handleDownloadCatalogue}
            className="shrink-0 shadow-card"
          >
            {downloadingCatalogue ? (
              <BikeWheelSpinner size="sm" />
            ) : (
              <FileDown className="h-4 w-4" aria-hidden="true" />
            )}
            {downloadingCatalogue ? 'Preparing PDF Catalogue...' : 'Download Vehicle Catalogue'}
          </Button>
        </div>
      </section>

      <section className="mx-auto max-w-container px-4 py-8 sm:px-6">
        {/* Top Search & Controls Toolbar */}
        <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setSearchInput('');
                  applyUpdates({ search: undefined }, true);
                }
              }}
              placeholder="Search by brand, model, or variant (e.g. Honda, Shine, Activa)..."
              aria-label="Search vehicles by brand, model, or variant"
              className="pl-10 pr-10"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchInput('');
                  applyUpdates({ search: undefined }, true);
                }}
                className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-muted hover:bg-canvas hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="hidden lg:inline-flex"
              onClick={() => setSidebarOpen((prev) => !prev)}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{sidebarOpen ? 'Hide Filters' : 'Show Filters'}</span>
              {appliedCount > 0 && (
                <span className="tabular-nums rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white">
                  {appliedCount}
                </span>
              )}
            </Button>

            <MobileFilterDrawer
              open={mobileDrawerOpen}
              onOpenChange={setMobileDrawerOpen}
              appliedCount={appliedCount}
              filters={filters}
              facets={facets}
              onApplyPatch={(patch) => applyUpdates(patch, true)}
              onToggleMulti={toggleMulti}
              onClearAll={clearAll}
            />

            <select
              aria-label="Sort vehicles"
              value={filters.sort}
              onChange={(e) =>
                applyUpdates({ sort: e.target.value as VehicleSortOption }, true)
              }
              className="min-h-[44px] rounded-btn border border-border bg-surface px-3 text-sm font-medium text-ink"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="km_asc">Lowest Kilometres</option>
              <option value="km_desc">Highest Kilometres</option>
            </select>

            <div
              role="group"
              aria-label="View mode"
              className="inline-flex rounded-btn border border-border bg-canvas p-1"
            >
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                onClick={() => changeViewMode('grid')}
                className={cn(
                  'inline-flex h-9 w-9 items-center justify-center rounded text-sm transition-colors',
                  viewMode === 'grid'
                    ? 'bg-charcoal text-white'
                    : 'text-muted hover:text-ink'
                )}
              >
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                onClick={() => changeViewMode('list')}
                className={cn(
                  'inline-flex h-9 w-9 items-center justify-center rounded text-sm transition-colors',
                  viewMode === 'list'
                    ? 'bg-charcoal text-white'
                    : 'text-muted hover:text-ink'
                )}
              >
                <List className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-start">
          {/* Desktop Sidebar */}
          {sidebarOpen && (
            <aside
              aria-label="Vehicle filters"
              className="hidden w-72 shrink-0 rounded-card border border-border bg-surface p-4 shadow-card lg:block"
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="font-display text-xl font-bold uppercase tracking-tight text-ink">
                  Filters {appliedCount > 0 ? `(${appliedCount})` : ''}
                </h2>
                {appliedCount > 0 && (
                  <button
                    type="button"
                    onClick={clearAll}
                    className="text-xs font-semibold text-accent hover:underline"
                  >
                    Clear All
                  </button>
                )}
              </div>

              <FilterPanel
                filters={filters}
                facets={facets}
                onApplyPatch={(patch) => applyUpdates(patch, true)}
                onToggleMulti={toggleMulti}
                onClearAll={clearAll}
              />
            </aside>
          )}

          {/* Main Results Area */}
          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
              <div className="tabular-nums">
                {isLoading ? (
                  <BikeLoader variant="inline" label="Loading available vehicles..." />
                ) : (
                  <p>
                    Showing <span className="font-semibold text-ink">{vehicles.length}</span> of{' '}
                    <span className="font-semibold text-ink">{totalRecords}</span> matching
                    vehicle{totalRecords === 1 ? '' : 's'}
                  </p>
                )}
              </div>
            </div>

            <ActiveFilterChips
              filters={filters}
              facets={facets}
              onApplyPatch={(patch) => applyUpdates(patch, true)}
              onToggleMulti={toggleMulti}
              onClearAll={clearAll}
            />

            {isLoading ? (
              <div className="space-y-4">
                <BikeLoader
                  variant="card"
                  label="Loading showroom inventory..."
                  sublabel="Checking live availability & specifications"
                  className="py-10"
                />
                <div
                  className={cn(
                    'grid gap-5',
                    viewMode === 'grid'
                      ? sidebarOpen
                        ? 'sm:grid-cols-2 xl:grid-cols-3'
                        : 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                      : 'grid-cols-1'
                  )}
                >
                  {Array.from({ length: 3 }).map((_, i) => (
                    <VehicleCardSkeleton key={i} />
                  ))}
                </div>
              </div>
            ) : isError ? (
              <Card className="p-10 text-center">
                <h2 className="font-display text-2xl font-bold uppercase text-ink">
                  Unable To Load Inventory
                </h2>
                <p className="mt-1.5 text-sm text-muted">
                  Please check your connection and try again, or contact our showroom directly.
                </p>
                <div className="mt-5 flex justify-center gap-3">
                  <Button type="button" onClick={() => refetch()}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Retry
                  </Button>
                </div>
              </Card>
            ) : vehicles.length === 0 ? (
              <Card className="flex flex-col items-center p-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-canvas text-muted">
                  <Bike className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="mt-4 font-display text-2xl font-bold uppercase text-ink">
                  No bikes match your filters.
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-muted">
                  Try adjusting your filters or tell us what type of vehicle you are looking for.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  {appliedCount > 0 && (
                    <Button type="button" variant="outline" onClick={clearAll}>
                      Clear Filters
                    </Button>
                  )}
                  {settings?.whatsappEnabled !== false && settings?.whatsapp && (
                    <Button asChild variant="whatsapp">
                      <a
                        href={buildWhatsAppUrl(
                          settings.whatsapp,
                          'Hello SHREE SHAYONA AUTO POINT, I am looking for a specific two-wheeler. Please let me know what is available.'
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <WhatsAppIcon className="h-4 w-4 shrink-0" />
                        WhatsApp: Tell Us What You Need
                      </a>
                    </Button>
                  )}
                </div>
              </Card>
            ) : (
              <>
                <div
                  className={cn(
                    'grid gap-5',
                    viewMode === 'grid'
                      ? sidebarOpen
                        ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
                        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                      : 'grid-cols-1'
                  )}
                >
                  {vehicles.map((vehicle) => (
                    <VehicleCard key={vehicle._id} vehicle={vehicle} variant={viewMode} />
                  ))}
                </div>

                <Pagination
                  page={filters.page}
                  totalPages={totalPages}
                  totalRecords={totalRecords}
                  onPageChange={(nextPage) => {
                    applyUpdates({ page: nextPage }, false);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </>
            )}
          </div>
        </div>
      </section>

      <CompareTray />
    </div>
  );
}
