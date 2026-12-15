import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Download,
  Eye,
  IndianRupee,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { adminService, type AdminSale } from '@/services/adminService';
import { SaleFormDialog } from '@/features/admin/components/SaleFormDialog';
import {
  formatDateIST,
  formatDateTimeIST,
  formatDisplayIndianPhone,
  formatINR,
} from '@/utils/formatters';

export function AdminSalesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [from, setFrom] = useState(searchParams.get('from') || '');
  const [to, setTo] = useState(searchParams.get('to') || '');
  const [paymentMethod, setPaymentMethod] = useState(searchParams.get('paymentMethod') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);
  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [detailSale, setDetailSale] = useState<AdminSale | null>(null);
  const [reverseTarget, setReverseTarget] = useState<AdminSale | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [restoreStatus, setRestoreStatus] = useState<'available' | 'reserved'>('available');
  const [exporting, setExporting] = useState<'csv' | 'xlsx' | null>(null);

  const { hasPermission } = useAdminAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const canWrite = hasPermission('sale:write');
  const canReverse = hasPermission('sale:reverse');

  useEffect(() => {
    const preVehicle = searchParams.get('sellVehicleId');
    if (preVehicle && canWrite) {
      setSaleModalOpen(true);
    }
  }, [searchParams, canWrite]);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'sales', { page, search, from, to, paymentMethod, sort }],
    queryFn: () =>
      adminService.listSales({
        page,
        limit: 20,
        search: search.trim() || undefined,
        from: from || undefined,
        to: to || undefined,
        paymentMethod: paymentMethod || undefined,
        sort,
      }),
  });

  const reverseMut = useMutation({
    mutationFn: () =>
      adminService.reverseSale(reverseTarget!._id, {
        reason: reverseReason.trim(),
        restoreStatus,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'sales'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'vehicles'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'enquiries'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      showToast('Sale reversed and vehicle restored (kept unpublished)', 'success');
      setReverseTarget(null);
      setReverseReason('');
      setDetailSale(null);
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not reverse sale';
      showToast(msg, 'error');
    },
  });

  const handleExport = async (format: 'csv' | 'xlsx') => {
    try {
      setExporting(format);
      await adminService.downloadSalesExport(
        {
          search: search.trim() || undefined,
          from: from || undefined,
          to: to || undefined,
          paymentMethod: paymentMethod || undefined,
          sort,
        },
        format
      );
      showToast(`Sales ${format.toUpperCase()} downloaded`, 'success');
    } catch {
      showToast('Could not export sales', 'error');
    } finally {
      setExporting(null);
    }
  };

  const sales = data?.data || [];
  const summary = data?.meta?.summary || {
    totalSales: 0,
    totalRevenue: 0,
    averageSellingPrice: 0,
  };
  const totalPages = data?.meta?.totalPages || 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase text-ink">
            Sales Register
          </h1>
          <p className="text-sm text-muted">
            Completed showroom vehicle sales. Private buyer details are visible only to authorized staff/admins.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={exporting === 'csv'}
            onClick={() => handleExport('csv')}
          >
            <Download className="h-3.5 w-3.5" />
            {exporting === 'csv' ? 'Exporting...' : 'CSV'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={exporting === 'xlsx'}
            onClick={() => handleExport('xlsx')}
          >
            <Download className="h-3.5 w-3.5" />
            {exporting === 'xlsx' ? 'Exporting...' : 'Excel'}
          </Button>
          {canWrite && (
            <Button onClick={() => setSaleModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Record New Sale
            </Button>
          )}
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Total Vehicles Sold
          </p>
          <p className="tabular-nums mt-1 font-display text-3xl font-bold text-ink">
            {summary.totalSales}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Total Gross Revenue
          </p>
          <p className="tabular-nums mt-1 font-display text-3xl font-bold text-status-available">
            {formatINR(summary.totalRevenue)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Average Selling Price
          </p>
          <p className="tabular-nums mt-1 font-display text-3xl font-bold text-ink">
            {formatINR(summary.averageSellingPrice)}
          </p>
        </Card>
      </div>

      {/* Filters */}
      <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search sale ID, vehicle, buyer name or mobile..."
            className="pl-9"
          />
        </div>
        <select
          aria-label="Filter by payment mode"
          value={paymentMethod}
          onChange={(e) => {
            setPaymentMethod(e.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-btn border border-border bg-surface px-3 text-sm"
        >
          <option value="">All Payment Modes</option>
          <option value="Cash">Cash</option>
          <option value="UPI">UPI</option>
          <option value="Bank Transfer">Bank Transfer</option>
          <option value="Cheque">Cheque</option>
          <option value="Other">Other</option>
        </select>
        <Input
          type="date"
          aria-label="Sale from date"
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
            setPage(1);
          }}
        />
        <div className="flex gap-2">
          <Input
            type="date"
            aria-label="Sale to date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
          <select
            aria-label="Sort sales"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="min-h-[44px] rounded-btn border border-border bg-surface px-2 text-xs"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="price_desc">Price High</option>
            <option value="price_asc">Price Low</option>
          </select>
        </div>
      </Card>

      {/* Sales Table (Desktop) */}
      <Card className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[880px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-canvas text-xs font-semibold uppercase tracking-wider text-muted">
              <th className="p-3.5">Sale Ref</th>
              <th className="p-3.5">Vehicle</th>
              <th className="p-3.5">Final Price</th>
              <th className="p-3.5">Payment</th>
              <th className="p-3.5">Buyer (Private)</th>
              <th className="p-3.5">Linked Lead</th>
              <th className="p-3.5">Sold By</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-muted">
                  Loading sales register...
                </td>
              </tr>
            ) : sales.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-muted">
                  No completed sales found for the selected filters.
                </td>
              </tr>
            ) : (
              sales.map((s) => (
                <tr key={s._id} className="hover:bg-canvas/60">
                  <td className="p-3.5">
                    <span className="font-semibold text-ink">{s.saleId}</span>
                    <p className="text-[11px] text-muted">{formatDateIST(s.saleDate)}</p>
                  </td>
                  <td className="p-3.5 font-medium text-ink">
                    {s.vehicleSnapshot?.title ||
                      `${s.vehicle?.brand?.name || ''} ${s.vehicle?.model || ''}`}
                  </td>
                  <td className="tabular-nums p-3.5 font-bold text-status-available">
                    {formatINR(s.finalPrice)}
                  </td>
                  <td className="p-3.5 text-xs">
                    <Badge variant="neutral">{s.paymentMethod || 'Showroom'}</Badge>
                  </td>
                  <td className="p-3.5 text-xs">
                    <p className="font-semibold text-ink">{s.buyer?.name}</p>
                    <p className="tabular-nums text-muted">
                      {s.buyer?.mobile ? formatDisplayIndianPhone(s.buyer.mobile) : ''}
                    </p>
                  </td>
                  <td className="p-3.5 text-xs">
                    {s.enquiry ? (
                      <Link
                        to={`/admin/enquiries/${s.enquiry._id}`}
                        className="font-semibold text-[#2563EB] hover:underline"
                      >
                        {s.enquiry.enquiryId}
                      </Link>
                    ) : (
                      <span className="text-muted">Direct Walk-in</span>
                    )}
                  </td>
                  <td className="p-3.5 text-xs text-muted">{s.soldBy?.name || '—'}</td>
                  <td className="p-3.5 text-right">
                    <Button size="sm" variant="outline" onClick={() => setDetailSale(s)}>
                      <Eye className="h-3.5 w-3.5" />
                      Details
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>

      {/* Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {sales.map((s) => (
          <Card key={s._id} className="space-y-2 p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold text-muted">{s.saleId}</p>
                <p className="font-semibold text-ink">
                  {s.vehicleSnapshot?.title || s.vehicle?.model}
                </p>
              </div>
              <p className="tabular-nums font-bold text-status-available">
                {formatINR(s.finalPrice)}
              </p>
            </div>
            <p className="text-xs text-muted">
              Buyer: {s.buyer?.name} ({formatDisplayIndianPhone(s.buyer?.mobile || '')})
            </p>
            <div className="flex items-center justify-between pt-1 text-xs">
              <span className="text-muted">{formatDateIST(s.saleDate)}</span>
              <Button size="sm" variant="outline" onClick={() => setDetailSale(s)}>
                View Details
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-sm text-muted">
          <span className="tabular-nums">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Record Sale Modal */}
      <SaleFormDialog
        open={saleModalOpen}
        onOpenChange={(o) => {
          setSaleModalOpen(o);
          if (!o && searchParams.get('sellVehicleId')) {
            const next = new URLSearchParams(searchParams);
            next.delete('sellVehicleId');
            setSearchParams(next, { replace: true });
          }
        }}
      />

      {/* Sale Detail Dialog */}
      <Dialog open={Boolean(detailSale)} onOpenChange={(o) => !o && setDetailSale(null)}>
        <DialogContent className="max-w-lg">
          {detailSale && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <IndianRupee className="h-5 w-5 text-status-available" />
                  {detailSale.saleId}
                </DialogTitle>
                <DialogDescription>
                  Recorded {formatDateTimeIST(detailSale.createdAt)} by{' '}
                  {detailSale.soldBy?.name || 'Admin'}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-2 rounded-btn border border-border bg-canvas p-3 text-xs">
                <p className="text-sm font-bold text-ink">{detailSale.vehicleSnapshot?.title}</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-muted">Asking Price:</span>{' '}
                    <span className="tabular-nums font-semibold">
                      {detailSale.vehicleSnapshot?.askingPrice
                        ? formatINR(detailSale.vehicleSnapshot.askingPrice)
                        : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted">Final Selling Price:</span>{' '}
                    <span className="tabular-nums font-bold text-status-available">
                      {formatINR(detailSale.finalPrice)}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted">Sale Date:</span>{' '}
                    <span>{formatDateIST(detailSale.saleDate)}</span>
                  </div>
                  <div>
                    <span className="text-muted">Payment Mode:</span>{' '}
                    <span>{detailSale.paymentMethod || '—'}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 rounded-btn border border-border p-3 text-xs">
                <p className="font-bold uppercase tracking-wider text-muted">
                  Private Buyer Details
                </p>
                <p className="font-semibold text-ink">{detailSale.buyer?.name}</p>
                <p className="tabular-nums text-ink">
                  {formatDisplayIndianPhone(detailSale.buyer?.mobile || '')}
                </p>
                {detailSale.buyer?.email && <p className="text-muted">{detailSale.buyer.email}</p>}
                {detailSale.buyer?.address && <p className="text-muted">{detailSale.buyer.address}</p>}
                {detailSale.notes && (
                  <p className="border-t border-border pt-2 text-ink">
                    <strong>Notes:</strong> {detailSale.notes}
                  </p>
                )}
              </div>

              <div className="flex justify-between gap-2 pt-2">
                {canReverse && !detailSale.isReversed ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="border-accent text-accent"
                    onClick={() => setReverseTarget(detailSale)}
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reverse Sale
                  </Button>
                ) : (
                  <span />
                )}
                <Button variant="outline" onClick={() => setDetailSale(null)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Sale Reversal Modal */}
      <Dialog open={Boolean(reverseTarget)} onOpenChange={(o) => !o && setReverseTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reverse Sale {reverseTarget?.saleId}</DialogTitle>
            <DialogDescription>
              Reverses this sale, records an audit log entry, and restores the vehicle to unpublished inventory.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Restore Vehicle Status
              </label>
              <select
                value={restoreStatus}
                onChange={(e) => setRestoreStatus(e.target.value as 'available' | 'reserved')}
                className="min-h-[42px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
              >
                <option value="available">Available (Unpublished)</option>
                <option value="reserved">Reserved (Unpublished)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Reason for Reversal *
              </label>
              <Textarea
                rows={3}
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                placeholder="Explain why this sale is being reversed (min 5 characters)..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReverseTarget(null)}>
                Cancel
              </Button>
              <Button
                disabled={reverseReason.trim().length < 5 || reverseMut.isPending}
                onClick={() => reverseMut.mutate()}
              >
                {reverseMut.isPending ? 'Reversing...' : 'Confirm Reversal'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
