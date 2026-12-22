import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, ArrowUpRight, Bike, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { usePublicBrands, usePublicCategories } from '@/hooks/usePublicData';
import type { Category } from '@/types';

const PRIMARY_SLUGS = new Set(['motorcycle', 'scooter']);

const DEFAULT_DESCRIPTIONS: Record<string, string> = {
  motorcycle: 'New and second-hand commuter, street, sports, and cruiser motorcycles.',
  scooter: 'New and second-hand gearless city and family scooters for daily riding.',
};

function CategoryFeatureCard({ category }: { category: Category }) {
  const description =
    category.description?.trim() ||
    DEFAULT_DESCRIPTIONS[category.slug] ||
    'Explore available models in this category at our Katargam showroom.';

  return (
    <Link
      to={`/vehicles?category=${encodeURIComponent(category.slug)}`}
      className="group relative flex flex-col justify-between overflow-hidden rounded-card border border-border bg-surface p-6 shadow-card transition-all duration-150 ease-out hover:-translate-y-0.5 hover:border-ink/40 hover:shadow-card-hover sm:flex-row sm:items-center sm:gap-6"
    >
      <div className="min-w-0 flex-1">
        <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
          Category
        </span>
        <h3 className="mt-1 font-display text-3xl font-bold uppercase tracking-tight text-ink">
          {category.name}
        </h3>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">{description}</p>
        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink transition-colors group-hover:text-accent">
          Explore {category.name}
          <ArrowRight
            className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </div>

      <div className="mt-5 flex h-24 w-full shrink-0 items-center justify-center overflow-hidden rounded-btn border border-border bg-canvas sm:mt-0 sm:h-28 sm:w-36">
        {category.logo?.url ? (
          <img
            src={category.logo.url}
            alt={category.name}
            loading="lazy"
            className="h-full w-full object-contain p-3 transition-transform duration-200 group-hover:scale-105"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-1.5 text-ink/75 transition-colors group-hover:text-accent">
            <Bike className="h-8 w-8" aria-hidden="true" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              {category.name}
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}

export function CategoryBrowseSection() {
  const {
    data: categories = [],
    isLoading: catLoading,
    isError: catError,
    refetch: refetchCategories,
  } = usePublicCategories();
  const {
    data: brands = [],
    isLoading: brandLoading,
    isError: brandError,
  } = usePublicBrands();

  if (!catLoading && !catError && categories.length === 0 && !brandLoading && brands.length === 0) {
    return null;
  }

  const primaryCategories = categories
    .filter((c) => PRIMARY_SLUGS.has(c.slug))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const fallbackPrimary = primaryCategories.length > 0 ? primaryCategories : categories.slice(0, 2);
  const primaryIds = new Set(fallbackPrimary.map((c) => c._id));
  const secondaryCategories = categories.filter((c) => !primaryIds.has(c._id));

  return (
    <section
      data-reveal="up"
      className="mx-auto max-w-container px-4 py-14 sm:px-6"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="section-label">Vehicle Categories</p>
          <h2 className="section-heading mt-1">Browse By Category</h2>
          <p className="mt-1.5 text-sm text-muted">
            Select a vehicle type or popular manufacturer to filter our live showroom stock.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/vehicles">
            View Full Inventory
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      {catLoading ? (
        <div className="mt-6 grid gap-5 md:grid-cols-2" aria-busy="true">
          <Skeleton className="h-44 w-full rounded-card" />
          <Skeleton className="h-44 w-full rounded-card" />
        </div>
      ) : catError ? (
        <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-card border border-border bg-surface p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
            <p className="text-sm text-muted">
              Categories are temporarily unavailable. You can still browse all vehicles directly.
            </p>
          </div>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => refetchCategories()}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
            <Button asChild size="sm">
              <Link to="/vehicles">All Vehicles</Link>
            </Button>
          </div>
        </div>
      ) : categories.length > 0 ? (
        <>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {fallbackPrimary.map((category) => (
              <CategoryFeatureCard key={category._id} category={category} />
            ))}
          </div>

          {secondaryCategories.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-muted">
                More styles:
              </span>
              {secondaryCategories.map((category) => (
                <Link
                  key={category._id}
                  to={`/vehicles?category=${encodeURIComponent(category.slug)}`}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-btn border border-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:border-ink hover:bg-canvas"
                >
                  <span>{category.name}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                </Link>
              ))}
            </div>
          )}
        </>
      ) : null}

      {/* Standard Brands Strip */}
      {!brandLoading && !brandError && brands.length > 0 && (
        <div className="mt-8 rounded-card border border-border bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-ink">Browse by brand</h3>
              <p className="text-xs text-muted">
                Filter available new and second-hand vehicles by manufacturer.
              </p>
            </div>
            <Link
              to="/vehicles"
              className="text-xs font-semibold uppercase tracking-wider text-accent hover:underline"
            >
              All Brands
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
            {brands.map((brand) => (
              <Link
                key={brand._id}
                to={`/vehicles?brand=${encodeURIComponent(brand.slug)}`}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-btn border border-border bg-canvas px-3 text-sm font-semibold text-ink transition-colors hover:border-ink hover:bg-surface"
              >
                {brand.logo?.url && (
                  <img src={brand.logo.url} alt="" className="h-5 w-5 shrink-0 object-contain" />
                )}
                <span className="truncate">{brand.name}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
