import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAdminAuth } from './AdminAuthContext';

interface PermissionGuardProps {
  permission: string | string[];
  children: React.ReactNode;
}

export function PermissionGuard({ permission, children }: PermissionGuardProps) {
  const { hasPermission } = useAdminAuth();

  const allowed = Array.isArray(permission)
    ? permission.some((p) => hasPermission(p))
    : hasPermission(permission);

  if (!allowed) {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-accent" aria-hidden="true" />
        <h1 className="mt-4 font-display text-2xl font-bold uppercase text-ink">
          Access Restricted
        </h1>
        <p className="mt-2 text-sm text-muted">
          Your role does not have permission to view or manage this module.
        </p>
        <Button asChild variant="outline" className="mt-5">
          <Link to="/admin/dashboard">Back to Dashboard</Link>
        </Button>
      </Card>
    );
  }

  return <>{children}</>;
}
