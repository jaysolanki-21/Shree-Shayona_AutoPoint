import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';

export function VehicleCardSkeleton() {
  return (
    <Card className="overflow-hidden border-border bg-surface shadow-card">
      <Skeleton className="aspect-[16/10] w-full rounded-none bg-border/80" />
      <div className="space-y-3 p-4">
        <div className="flex justify-between">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-3.5 w-10" />
        </div>
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-7 w-1/3" />
        <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-20" />
        </div>
        <div className="flex gap-2 pt-1">
          <Skeleton className="h-11 flex-1" />
          <Skeleton className="h-11 w-11" />
        </div>
      </div>
    </Card>
  );
}
