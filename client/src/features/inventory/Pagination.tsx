import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/utils/cn';

interface PaginationProps {
  page: number;
  totalPages: number;
  totalRecords: number;
  onPageChange: (nextPage: number) => void;
}

export function Pagination({
  page,
  totalPages,
  totalRecords,
  onPageChange,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages: number[] = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }

  return (
    <nav
      aria-label="Inventory pagination"
      className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row"
    >
      <p className="tabular-nums text-sm text-muted">
        Page <span className="font-semibold text-ink">{page}</span> of{' '}
        <span className="font-semibold text-ink">{totalPages}</span> ({totalRecords} vehicles)
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Previous
        </Button>

        {start > 1 && (
          <>
            <button
              type="button"
              onClick={() => onPageChange(1)}
              className="tabular-nums inline-flex h-11 min-w-[44px] items-center justify-center rounded-btn border border-border bg-surface px-3 text-sm font-medium text-ink hover:bg-canvas"
            >
              1
            </button>
            {start > 2 && <span className="px-1 text-muted">…</span>}
          </>
        )}

        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            aria-current={p === page ? 'page' : undefined}
            className={cn(
              'tabular-nums inline-flex h-11 min-w-[44px] items-center justify-center rounded-btn border px-3 text-sm font-semibold transition-colors',
              p === page
                ? 'border-charcoal bg-charcoal text-white'
                : 'border-border bg-surface text-ink hover:bg-canvas'
            )}
          >
            {p}
          </button>
        ))}

        {end < totalPages && (
          <>
            {end < totalPages - 1 && <span className="px-1 text-muted">…</span>}
            <button
              type="button"
              onClick={() => onPageChange(totalPages)}
              className="tabular-nums inline-flex h-11 min-w-[44px] items-center justify-center rounded-btn border border-border bg-surface px-3 text-sm font-medium text-ink hover:bg-canvas"
            >
              {totalPages}
            </button>
          </>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
