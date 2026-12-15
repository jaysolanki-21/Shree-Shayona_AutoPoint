import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

export function AdminPhase6NoticePage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Card className="mx-auto max-w-xl p-8 text-center">
      <p className="section-label">Phase 6 Integration</p>
      <h1 className="mt-2 font-display text-3xl font-bold uppercase text-ink">{title}</h1>
      <p className="mt-2 text-sm text-muted">{description}</p>
      <div className="mt-6 flex justify-center gap-3">
        <Button asChild variant="outline">
          <Link to="/admin/dashboard">Dashboard</Link>
        </Button>
        <Button asChild>
          <Link to="/admin/vehicles">Manage Vehicles</Link>
        </Button>
      </div>
    </Card>
  );
}
