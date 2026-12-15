import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Bike,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  Inbox,
  IndianRupee,
  Plus,
  RotateCcw,
  Tags,
  TrendingUp,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { usePublicSettings } from '@/hooks/usePublicData';
import { adminService } from '@/services/adminService';
import { formatDateTimeIST, formatDisplayIndianPhone, formatINR } from '@/utils/formatters';
import { cn } from '@/utils/cn';

const STATUS_COLORS: Record<string, string> = {
  available: '#16A34A',
  reserved: '#2563EB',
  sold: '#6B7280',
};

function InventoryDonutChart({
  data,
}: {
  data: Array<{ label: string; count: number }>;
}) {
  const total = data.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) {
    return <p className="py-10 text-center text-xs text-muted">No inventory records yet.</p>;
  }

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img" aria-label="Inventory distribution chart">
          {data.map((slice) => {
            const pct = slice.count / total;
            const dash = pct * circumference;
            const strokeDashoffset = -offset;
            offset += dash;
            const color = STATUS_COLORS[slice.label] || '#E5391F';
            return (
              <circle
                key={slice.label}
                cx="70"
                cy="70"
                r={radius}
                fill="transparent"
                stroke={color}
                strokeWidth="18"
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={strokeDashoffset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="tabular-nums font-display text-2xl font-bold text-ink">{total}</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
            Units
          </span>
        </div>
      </div>

      <div className="w-full space-y-2 text-xs">
        {data.map((slice) => {
          const pct = ((slice.count / total) * 100).toFixed(1);
          const color = STATUS_COLORS[slice.label] || '#E5391F';
          return (
            <div key={slice.label} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <span className="capitalize font-medium text-ink">{slice.label}</span>
              </div>
              <span className="tabular-nums text-muted">
                <strong className="text-ink">{slice.count}</strong> ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MonthlyEnquiryLineChart({
  data,
}: {
  data: Array<{ month: string; label: string; total: number; converted: number }>;
}) {
  const maxVal = Math.max(1, ...data.map((d) => d.total));
  if (data.every((d) => d.total === 0)) {
    return (
      <p className="py-10 text-center text-xs text-muted">
        No enquiry volume recorded in the selected window yet.
      </p>
    );
  }

  const width = 420;
  const height = 160;
  const padX = 28;
  const padY = 20;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const pointsTotal = data.map((d, idx) => {
    const x = padX + (data.length > 1 ? (idx / (data.length - 1)) * plotW : plotW / 2);
    const y = padY + plotH - (d.total / maxVal) * plotH;
    return { x, y, ...d };
  });

  const polyline = pointsTotal.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full" role="img" aria-label="Monthly enquiries line chart">
        <line x1={padX} y1={padY + plotH} x2={width - padX} y2={padY + plotH} stroke="#E4E4E1" strokeWidth="1" />
        <polyline fill="none" stroke="#2563EB" strokeWidth="2.5" points={polyline} />
        {pointsTotal.map((p) => (
          <g key={p.month}>
            <circle cx={p.x} cy={p.y} r="4" fill="#2563EB" />
            <text
              x={p.x}
              y={p.y - 8}
              textAnchor="middle"
              className="fill-ink text-[10px] font-semibold"
            >
              {p.total}
            </text>
            <text
              x={p.x}
              y={height - 4}
              textAnchor="middle"
              className="fill-muted text-[9px]"
            >
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function MonthlySalesBarChart({
  data,
}: {
  data: Array<{ month: string; label: string; count: number; revenue: number }>;
}) {
  const maxRev = Math.max(1, ...data.map((d) => d.revenue));
  if (data.every((d) => d.count === 0)) {
    return (
      <p className="py-10 text-center text-xs text-muted">
        No showroom sales completed yet in this 6-month window.
      </p>
    );
  }

  return (
    <div className="grid h-44 grid-cols-6 items-end gap-2 pt-4">
      {data.map((m) => {
        const heightPct = m.revenue > 0 ? Math.max(12, Math.round((m.revenue / maxRev) * 100)) : 4;
        return (
          <div key={m.month} className="flex h-full flex-col items-center justify-end gap-1">
            <span className="tabular-nums text-[10px] font-semibold text-ink">
              {m.count > 0 ? `${m.count}x` : '0'}
            </span>
            <div className="flex w-full flex-1 items-end justify-center">
              <div
                title={`${m.label}: ${m.count} sold — ${formatINR(m.revenue)}`}
                className={cn(
                  'w-8 rounded-t transition-all',
                  m.count > 0 ? 'bg-status-available' : 'bg-border'
                )}
                style={{ height: `${heightPct}%` }}
              />
            </div>
            <span className="text-[10px] text-muted">{m.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export function AdminDashboardPage() {
  const { user, hasPermission } = useAdminAuth();
  const { data: publicSettings } = usePublicSettings();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const canReadSales = hasPermission('sale:read');
  const canManageContent = hasPermission('content:write');

  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchStats,
  } = useQuery({
    queryKey: ['admin', 'dashboard', 'stats', { from, to }],
    queryFn: () => adminService.getDashboardStats({ from: from || undefined, to: to || undefined }),
  });

  const { data: distribution } = useQuery({
    queryKey: ['admin', 'dashboard', 'distribution'],
    queryFn: adminService.getDashboardInventoryDistribution,
  });

  const { data: monthlyEnquiries = [] } = useQuery({
    queryKey: ['admin', 'dashboard', 'monthly-enquiries'],
    queryFn: () => adminService.getDashboardMonthlyEnquiries(6),
  });

  const { data: monthlySales = [] } = useQuery({
    queryKey: ['admin', 'dashboard', 'monthly-sales'],
    queryFn: () => adminService.getDashboardMonthlySales(6),
    enabled: canReadSales,
  });

  const { data: followUps = [] } = useQuery({
    queryKey: ['admin', 'dashboard', 'follow-ups'],
    queryFn: () => adminService.getDashboardFollowUps(8),
  });

  const { data: activity, isLoading: activityLoading } = useQuery({
    queryKey: ['admin', 'dashboard', 'activity'],
    queryFn: adminService.getRecentActivity,
  });

  const statCards = stats
    ? [
        { label: 'Total Vehicles', value: stats.totalVehicles, icon: Bike, tone: 'text-ink' },
        {
          label: 'Available',
          value: stats.availableVehicles,
          icon: CheckCircle2,
          tone: 'text-status-available',
        },
        {
          label: 'Reserved',
          value: stats.reservedVehicles,
          icon: Clock,
          tone: 'text-status-reserved',
        },
        { label: 'Sold', value: stats.soldVehicles, icon: IndianRupee, tone: 'text-muted' },
        {
          label: 'Unpublished',
          value: stats.unpublishedVehicles,
          icon: FileText,
          tone: 'text-status-warning',
        },
        { label: 'Total Enquiries', value: stats.totalEnquiries, icon: Inbox, tone: 'text-ink' },
        { label: 'New Leads', value: stats.newEnquiries, icon: Inbox, tone: 'text-accent' },
        {
          label: 'Follow-ups Overdue',
          value: stats.overdueFollowUps ?? 0,
          icon: AlertTriangle,
          tone: 'text-accent',
        },
        {
          label: 'Conversion Rate',
          value: `${stats.conversionRate ?? 0}%`,
          icon: TrendingUp,
          tone: 'text-status-available',
        },
        ...(canReadSales && typeof stats.salesCompleted === 'number'
          ? [
              {
                label: 'Sales Revenue',
                value: formatINR(stats.totalRevenue || 0),
                icon: IndianRupee,
                tone: 'text-status-available',
              },
            ]
          : []),
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase tracking-tight text-ink">
            Dealership Overview
          </h1>
          <p className="text-sm text-muted">
            Welcome back, {user?.name}. Live showroom inventory, CRM leads, and sales metrics from MongoDB.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            aria-label="Filter metrics from date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-auto text-xs"
          />
          <Input
            type="date"
            aria-label="Filter metrics to date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-auto text-xs"
          />
          {(from || to) && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setFrom('');
                setTo('');
              }}
            >
              Reset
            </Button>
          )}
          {hasPermission('vehicle:write') && (
            <Button asChild size="sm" variant="dark">
              <Link to="/admin/vehicles/new">
                <Plus className="h-4 w-4" />
                Add Vehicle
              </Link>
            </Button>
          )}
        </div>
      </div>

      {canManageContent && publicSettings && !publicSettings.heroImage?.url && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-status-warning/40 bg-status-warning/10 px-4 py-3 text-sm text-ink">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-status-warning" aria-hidden="true" />
            <span>Upload hero photo in Admin → Content.</span>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link to="/admin/content">Go to Content</Link>
          </Button>
        </div>
      )}

      {/* KPI Cards */}
      {statsLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-card" />
          ))}
        </div>
      ) : statsError ? (
        <Card className="p-8 text-center">
          <p className="text-sm text-muted">Unable to load dashboard statistics.</p>
          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => refetchStats()}>
            <RotateCcw className="h-4 w-4" />
            Retry
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <Card key={card.label} className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                    {card.label}
                  </span>
                  <Icon className={`h-4 w-4 ${card.tone}`} aria-hidden="true" />
                </div>
                <p className="tabular-nums mt-2 text-2xl font-bold text-ink">{card.value}</p>
              </Card>
            );
          })}
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <h2 className="font-display text-lg font-bold uppercase text-ink">
            Inventory Distribution
          </h2>
          <p className="mb-3 text-xs text-muted">By current availability status</p>
          <InventoryDonutChart data={distribution?.byStatus || []} />
        </Card>

        <Card className="p-5">
          <h2 className="font-display text-lg font-bold uppercase text-ink">
            Monthly Enquiries (6M)
          </h2>
          <p className="mb-2 text-xs text-muted">Customer leads per month (IST)</p>
          <MonthlyEnquiryLineChart data={monthlyEnquiries} />
        </Card>

        {canReadSales ? (
          <Card className="p-5">
            <h2 className="font-display text-lg font-bold uppercase text-ink">
              Monthly Sales & Revenue
            </h2>
            <p className="mb-2 text-xs text-muted">Units sold per month (IST)</p>
            <MonthlySalesBarChart data={monthlySales} />
          </Card>
        ) : (
          <Card className="p-5">
            <h2 className="font-display text-lg font-bold uppercase text-ink">
              Quick Actions
            </h2>
            <div className="mt-4 flex flex-col gap-2">
              <Button asChild size="sm">
                <Link to="/admin/enquiries?followUpDue=overdue">View Overdue Follow-ups</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/admin/enquiries">Open Assigned Leads</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/admin/vehicles">Browse Showroom Stock</Link>
              </Button>
            </div>
          </Card>
        )}
      </div>

      {/* Follow-ups Due Today & Overdue */}
      <Card className="p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-[#2563EB]" />
            <h2 className="font-display text-xl font-bold uppercase text-ink">
              Follow-ups Due Today & Overdue
            </h2>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link to="/admin/enquiries?followUpDue=overdue">View All Due</Link>
          </Button>
        </div>

        {followUps.length === 0 ? (
          <p className="mt-4 text-sm text-muted">
            No follow-ups due today or overdue right now.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {followUps.map((fu) => (
              <Link
                key={fu._id}
                to={`/admin/enquiries/${fu._id}`}
                className={cn(
                  'rounded-btn border p-3 text-xs transition-colors hover:bg-canvas',
                  fu.isOverdue ? 'border-accent/50 bg-accent/5' : 'border-border bg-surface'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#2563EB]">{fu.enquiryId}</span>
                  <Badge variant={fu.isOverdue ? 'warning' : 'reserved'}>
                    {fu.isOverdue ? 'OVERDUE' : 'DUE TODAY'}
                  </Badge>
                </div>
                <p className="mt-1 font-semibold text-ink">{fu.customerName}</p>
                <p className="tabular-nums text-muted">
                  {fu.mobile ? formatDisplayIndianPhone(fu.mobile) : ''}
                </p>
                <p className="mt-1 line-clamp-1 text-ink">
                  {fu.vehicleSnapshot?.title || 'Showroom Enquiry'}
                </p>
                <p className="tabular-nums mt-1 text-[11px] text-muted">
                  {fu.followUpAt ? formatDateTimeIST(fu.followUpAt) : ''}
                </p>
              </Link>
            ))}
          </div>
        )}
      </Card>

      {/* Quick Actions */}
      <Card className="p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-muted">Quick Actions</p>
        <div className="mt-3 flex flex-wrap gap-2.5">
          {hasPermission('vehicle:write') && (
            <Button asChild size="sm">
              <Link to="/admin/vehicles/new">Add New Vehicle</Link>
            </Button>
          )}
          {canReadSales && (
            <Button asChild size="sm" variant="outline">
              <Link to="/admin/sales">Sales Register</Link>
            </Button>
          )}
          {hasPermission('report:read') && (
            <Button asChild size="sm" variant="outline">
              <Link to="/admin/reports">Reports & Exports</Link>
            </Button>
          )}
          <Button asChild size="sm" variant="outline">
            <Link to="/admin/enquiries">Enquiry CRM</Link>
          </Button>
          {hasPermission('catalog:write') && (
            <Button asChild size="sm" variant="outline">
              <Link to="/admin/brands">
                <Tags className="h-4 w-4" />
                Manage Brands
              </Link>
            </Button>
          )}
        </div>
      </Card>

      {/* Recent Vehicles & Enquiries */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-display text-xl font-bold uppercase text-ink">
            Recently Added Vehicles
          </h2>
          {activityLoading ? (
            <div className="mt-4 space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : (activity?.recentlyAddedVehicles || []).length === 0 ? (
            <p className="mt-4 text-sm text-muted">No vehicles added yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-border">
              {activity?.recentlyAddedVehicles.map((v) => (
                <div key={v._id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <Link
                      to={`/admin/vehicles/${v._id}/edit`}
                      className="block truncate font-semibold text-ink hover:text-[#2563EB]"
                    >
                      {v.brand?.name} {v.model} ({v.manufactureYear})
                    </Link>
                    <p className="tabular-nums text-xs text-muted">
                      {formatINR(v.price)} • {v.isPublished ? 'Published' : 'Draft'}
                    </p>
                  </div>
                  <Badge
                    variant={
                      v.status === 'available'
                        ? 'available'
                        : v.status === 'reserved'
                        ? 'reserved'
                        : 'sold'
                    }
                  >
                    {v.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="font-display text-xl font-bold uppercase text-ink">Latest Enquiries</h2>
          {activityLoading ? (
            <div className="mt-4 space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : (activity?.latestEnquiries || []).length === 0 ? (
            <p className="mt-4 text-sm text-muted">No enquiries recorded yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-border">
              {activity?.latestEnquiries.map((e) => (
                <div key={e._id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <Link
                      to={`/admin/enquiries/${e._id}`}
                      className="block truncate font-semibold text-ink hover:text-[#2563EB]"
                    >
                      {e.enquiryId} — {e.customerName}
                    </Link>
                    <p className="truncate text-xs text-muted">
                      {e.vehicleSnapshot?.title || e.type} • {formatDateTimeIST(e.createdAt)}
                    </p>
                  </div>
                  <Badge variant="neutral">{e.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
