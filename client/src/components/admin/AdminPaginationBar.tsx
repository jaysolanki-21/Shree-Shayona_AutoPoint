import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/utils/cn';

interface AdminPaginationBarProps {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  itemLabel?: string;
  onPageChange: (nextPage: number) => void;
  onLimitChange: (nextLimit: number) => void;
  pageSizeOptions?: number[];
  className?: string;
}

const DEFAULT_PAGE_SIZES = [10, 20, 50, 100];

export function AdminPaginationBar({
  page,
  limit,
  total,
  totalPages,
  itemLabel = 'records',
  onPageChange,
  onLimitChange,
  pageSizeOptions = DEFAULT_PAGE_SIZES,
  className,
}: AdminPaginationBarProps) {
  const safeTotalPages = Math.max(1, totalPages || 1);
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = total === 0 ? 0 : Math.min(total, page * limit);

  const visiblePages: Array<number | 'ellipsis-left' | 'ellipsis-right'> = [];
  if (safeTotalPages <= 7) {
    for (let i = 1; i <= safeTotalPages; i += 1) visiblePages.push(i);
  } else {
    visiblePages.push(1);
    if (page > 3) visiblePages.push('ellipsis-left');
    const winStart = Math.max(2, page - 1);
    const winEnd = Math.min(safeTotalPages - 1, page + 1);
    for (let i = winStart; i <= winEnd; i += 1) visiblePages.push(i);
    if (page < safeTotalPages - 2) visiblePages.push('ellipsis-right');
    visiblePages.push(safeTotalPages);
  }

  return (
    <div
      className={cn(
        'flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between',
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
        <span className="tabular-nums">
          {total === 0
            ? `Showing 0 of 0 ${itemLabel}`
            : `Showing ${start}–${end} of ${total} ${itemLabel}`}
        </span>
        <label className="inline-flex items-center gap-1.5">
          <span>Rows per page:</span>
          <select
            aria-label={`Records per page for ${itemLabel}`}
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            className="min-h-[36px] rounded-btn border border-border bg-surface px-2 text-xs font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Previous
        </Button>

        {visiblePages.map((entry) =>
          typeof entry === 'string' ? (
            <span key={entry} className="px-1.5 text-xs text-muted">
              ...
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              onClick={() => onPageChange(entry)}
              aria-current={entry === page ? 'page' : undefined}
              className={cn(
                'tabular-nums inline-flex h-9 min-w-[36px] items-center justify-center rounded-btn border px-2 text-xs font-semibold transition-colors',
                entry === page
                  ? 'border-charcoal bg-charcoal text-white'
                  : 'border-border bg-surface text-ink hover:bg-canvas'
              )}
            >
              {entry}
            </button>
          )
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          Next
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
