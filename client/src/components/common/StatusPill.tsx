import { Badge } from '@/components/ui/Badge';

const STATUS_LABELS: Record<'available' | 'reserved' | 'sold', string> = {
  available: 'Available',
  reserved: 'Reserved',
  sold: 'Sold',
};

export function StatusPill({ status }: { status: 'available' | 'reserved' | 'sold' }) {
  return <Badge variant={status}>{STATUS_LABELS[status] || 'Available'}</Badge>;
}
