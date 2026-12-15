import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  Kanban,
  Phone,
  Search,
  Table2,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { adminService, type AdminEnquiry } from '@/services/adminService';
import {
  buildWhatsAppUrl,
  formatDateIST,
  formatDateTimeIST,
  formatDisplayIndianPhone,
  formatTelHref,
} from '@/utils/formatters';
import { cn } from '@/utils/cn';

const TYPE_TABS = [
  { value: '', label: 'All Leads' },
  { value: 'vehicle_enquiry', label: 'Vehicle' },
  { value: 'contact', label: 'Contact' },
  { value: 'callback', label: 'Callback' },
  { value: 'whatsapp_click', label: 'WhatsApp Clicks' },
];

const KANBAN_COLUMNS = [
  'New',
  'Contacted',
  'Follow-up',
  'Interested',
  'Negotiation',
  'Converted',
  'Closed / Lost',
  'Spam',
];

const ALL_STATUS_OPTIONS = [
  'New',
  'Contacted',
  'Follow-up',
  'Follow-up Required',
  'Interested',
  'Negotiation',
  'Converted',
  'Closed',
  'Closed / Lost',
  'Not Interested',
  'Spam',
];

const typeLabel = (t: string, isWa?: boolean) => {
  if (isWa || t === 'whatsapp_click') return 'WhatsApp Click';
  if (t === 'vehicle_enquiry' || t === 'vehicle') return 'Vehicle Enquiry';
  if (t === 'callback') return 'Callback';
  return 'Contact';
};

const statusBadgeVariant = (status: string) => {
  if (status === 'New') return 'reserved';
  if (status === 'Converted' || status === 'Interested') return 'available';
  if (status === 'Closed' || status === 'Closed / Lost' || status === 'Not Interested' || status === 'Spam') {
    return 'neutral';
  }
  return 'warning';
};

const normalizeKanbanCol = (status: string) => {
  if (status === 'Follow-up Required') return 'Follow-up';
  if (status === 'Closed' || status === 'Not Interested') return 'Closed / Lost';
  return KANBAN_COLUMNS.includes(status) ? status : 'New';
};

const toLocalDateTimeInput = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
};

export function AdminEnquiriesPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const viewMode = searchParams.get('view') === 'kanban' ? 'kanban' : 'table';
  const typeFilter = searchParams.get('type') || '';
  const statusFilter = searchParams.get('status') || '';
  const assignedToFilter = searchParams.get('assignedTo') || '';
  const followUpDue = searchParams.get('followUpDue') || '';
  const fromDate = searchParams.get('from') || '';
  const toDate = searchParams.get('to') || '';
  const sort = searchParams.get('sort') || 'newest';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('id'));
  const [noteText, setNoteText] = useState('');
  const [followUpInput, setFollowUpInput] = useState('');
  const [draggedEnquiryId, setDraggedEnquiryId] = useState<string | null>(null);
  const [exporting, setExporting] = useState<'csv' | 'xlsx' | null>(null);
  const [showTodayPanel, setShowTodayPanel] = useState(true);

  const { hasPermission } = useAdminAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const updateParams = (updates: Record<string, string | undefined>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([k, v]) => {
      if (!v) next.delete(k);
      else next.set(k, v);
    });
    if (resetPage && updates.page === undefined) {
      next.set('page', '1');
    }
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    const t = window.setTimeout(() => {
      const current = searchParams.get('search') || '';
      if (searchInput.trim() !== current) {
        updateParams({ search: searchInput.trim() || undefined });
      }
    }, 350);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  useEffect(() => {
    const paramId = searchParams.get('id');
    if (paramId) setSelectedId(paramId);
  }, [searchParams]);

  const queryParams = {
    page: viewMode === 'kanban' ? 1 : page,
    limit: viewMode === 'kanban' ? 100 : 20,
    type: typeFilter || undefined,
    status: statusFilter || undefined,
    assignedTo: assignedToFilter || undefined,
    followUpDue: followUpDue || undefined,
    from: fromDate || undefined,
    to: toDate || undefined,
    sort,
    search: searchParams.get('search') || undefined,
    includeWhatsappClicks: typeFilter === 'whatsapp_click' ? 'true' : 'false',
  };

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'enquiries', queryParams],
    queryFn: () => adminService.listEnquiries(queryParams),
  });

  const { data: todayFollowUpRes } = useQuery({
    queryKey: ['admin', 'enquiries', 'today-followups'],
    queryFn: () =>
      adminService.listEnquiries({
        followUpDue: 'today',
        sort: 'followup',
        limit: 12,
        includeWhatsappClicks: 'false',
      }),
    staleTime: 30 * 1000,
  });

  const todayFollowUps: AdminEnquiry[] = todayFollowUpRes?.data || [];
  const todayFollowUpTotal =
    todayFollowUpRes?.meta && 'total' in todayFollowUpRes.meta
      ? todayFollowUpRes.meta.total
      : todayFollowUps.length;

  const { data: detail } = useQuery({
    queryKey: ['admin', 'enquiry', selectedId],
    queryFn: () => adminService.getEnquiry(selectedId!),
    enabled: Boolean(selectedId),
  });

  const { data: staffOptions = [] } = useQuery({
    queryKey: ['admin', 'staff-options'],
    queryFn: adminService.listAssignableStaff,
    enabled: hasPermission('enquiry:assign'),
  });

  useEffect(() => {
    if (detail?.followUpAt) {
      setFollowUpInput(toLocalDateTimeInput(detail.followUpAt));
    } else {
      setFollowUpInput('');
    }
  }, [detail]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'enquiries'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'enquiry'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
  };

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      adminService.updateEnquiryStatus(id, status),
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: ['admin', 'enquiries', queryParams] });
      const prev = queryClient.getQueryData(['admin', 'enquiries', queryParams]);
      queryClient.setQueryData(['admin', 'enquiries', queryParams], (old: typeof data) => {
        if (!old) return old;
        return {
          ...old,
          data: old.data.map((item) => (item._id === id ? { ...item, status } : item)),
        };
      });
      return { prev };
    },
    onSuccess: () => {
      invalidate();
      showToast('Status updated', 'success');
    },
    onError: (err: unknown, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['admin', 'enquiries', queryParams], ctx.prev);
      }
      const msg = err instanceof Error ? err.message : 'Could not update status';
      showToast(msg, 'error');
    },
  });

  const assignMut = useMutation({
    mutationFn: ({ id, assignedTo }: { id: string; assignedTo: string | null }) =>
      adminService.assignEnquiry(id, assignedTo),
    onSuccess: () => {
      invalidate();
      showToast('Lead assigned', 'success');
    },
    onError: (err: unknown) =>
      showToast(err instanceof Error ? err.message : 'Assignment failed', 'error'),
  });

  const noteMut = useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) =>
      adminService.addEnquiryNote(id, text),
    onSuccess: () => {
      setNoteText('');
      invalidate();
      showToast('Note added', 'success');
    },
    onError: (err: unknown) =>
      showToast(err instanceof Error ? err.message : 'Could not add note', 'error'),
  });

  const followUpMut = useMutation({
    mutationFn: ({ id, followUpAt }: { id: string; followUpAt: string | null }) =>
      adminService.updateFollowUp(id, followUpAt),
    onSuccess: () => {
      invalidate();
      showToast('Follow-up scheduled', 'success');
    },
    onError: (err: unknown) =>
      showToast(err instanceof Error ? err.message : 'Could not update follow-up', 'error'),
  });

  const handleExport = async (format: 'csv' | 'xlsx') => {
    try {
      setExporting(format);
      await adminService.downloadEnquiriesExport(
        {
          type: typeFilter || undefined,
          status: statusFilter || undefined,
          assignedTo: assignedToFilter || undefined,
          followUpDue: followUpDue || undefined,
          from: fromDate || undefined,
          to: toDate || undefined,
          sort,
          search: searchParams.get('search') || undefined,
          includeWhatsappClicks: typeFilter === 'whatsapp_click' ? 'true' : 'false',
        },
        format
      );
      showToast(`Exported ${format.toUpperCase()}`, 'success');
    } catch {
      showToast('Export failed', 'error');
    } finally {
      setExporting(null);
    }
  };

  const enquiries: AdminEnquiry[] = data?.data || [];
  const totalPages = data?.meta && 'totalPages' in data.meta ? data.meta.totalPages : 1;
  const totalRecords = data?.meta && 'total' in data.meta ? data.meta.total : enquiries.length;
  const canWrite = hasPermission(['enquiry:write', 'enquiry:status:assigned']);
  const canAssign = hasPermission('enquiry:assign');
  const hasActiveFilters = Boolean(
    typeFilter ||
      statusFilter ||
      assignedToFilter ||
      followUpDue ||
      fromDate ||
      toDate ||
      searchParams.get('search')
  );

  const clearAllFilters = () => {
    setSearchInput('');
    const next = new URLSearchParams();
    if (viewMode === 'kanban') next.set('view', 'kanban');
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex min-w-0 flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-3xl font-bold uppercase text-ink">
            Enquiry CRM
          </h1>
          <p className="text-sm text-muted">
            Manage vehicle enquiries, callbacks, staff follow-ups, and conversions ({totalRecords}{' '}
            matching records).
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="inline-flex rounded-btn border border-border bg-surface p-0.5">
            <button
              type="button"
              onClick={() => updateParams({ view: 'table' }, false)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold',
                viewMode === 'table' ? 'bg-charcoal text-white' : 'text-muted hover:text-ink'
              )}
            >
              <Table2 className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => updateParams({ view: 'kanban' }, false)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold',
                viewMode === 'kanban' ? 'bg-charcoal text-white' : 'text-muted hover:text-ink'
              )}
            >
              <Kanban className="h-3.5 w-3.5" />
              Kanban
            </button>
          </div>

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
        </div>
      </div>

      {/* Type Tabs + Today's Follow-ups Quick Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {TYPE_TABS.map((t) => (
            <button
              key={t.value || 'all'}
              type="button"
              onClick={() => updateParams({ type: t.value || undefined })}
              className={cn(
                'min-h-[38px] rounded-full border px-4 text-xs font-semibold transition-colors',
                typeFilter === t.value
                  ? 'border-charcoal bg-charcoal text-white'
                  : 'border-border bg-surface text-muted hover:text-ink'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() =>
            followUpDue === 'today'
              ? updateParams({ followUpDue: undefined, sort: 'newest' })
              : updateParams({ followUpDue: 'today', sort: 'followup', type: undefined })
          }
          className={cn(
            'inline-flex min-h-[38px] items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors',
            followUpDue === 'today'
              ? 'border-[#2563EB] bg-[#2563EB] text-white'
              : 'border-border bg-surface text-ink hover:border-[#2563EB]'
          )}
        >
          <CalendarClock className="h-3.5 w-3.5 shrink-0" />
          <span>Today&apos;s Follow-ups</span>
          <span
            className={cn(
              'inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums',
              followUpDue === 'today'
                ? 'bg-white/20 text-white'
                : todayFollowUpTotal > 0
                ? 'bg-[#2563EB]/10 text-[#2563EB]'
                : 'bg-canvas text-muted'
            )}
          >
            {todayFollowUpTotal}
          </span>
        </button>
      </div>

      {/* Today's Follow-ups Spotlight Section */}
      {todayFollowUps.length > 0 && (
        <Card className="min-w-0 border-[#2563EB]/25 bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <CalendarClock className="h-4 w-4 shrink-0 text-[#2563EB]" />
              <h2 className="font-display text-base font-bold uppercase text-ink">
                Today&apos;s Follow-ups ({todayFollowUpTotal})
              </h2>
              <span className="hidden text-xs text-muted sm:inline">
                Scheduled for today (IST)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {followUpDue !== 'today' && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    updateParams({ followUpDue: 'today', sort: 'followup', type: undefined })
                  }
                >
                  Filter in Table
                </Button>
              )}
              <button
                type="button"
                aria-label={showTodayPanel ? "Collapse Today's Follow-ups" : "Expand Today's Follow-ups"}
                onClick={() => setShowTodayPanel((v) => !v)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-btn border border-border text-muted hover:text-ink"
              >
                {showTodayPanel ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {showTodayPanel && (
            <div className="mt-3 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {todayFollowUps.slice(0, 8).map((item) => {
                const isPastDueTime =
                  item.followUpAt && new Date(item.followUpAt).getTime() < Date.now();
                return (
                  <div
                    key={item._id}
                    className={cn(
                      'flex min-w-0 flex-col justify-between gap-2.5 rounded-btn border p-3 text-xs',
                      isPastDueTime
                        ? 'border-accent/40 bg-accent/5'
                        : 'border-border bg-canvas/60'
                    )}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          to={`/admin/enquiries/${item._id}`}
                          className="font-bold text-[#2563EB] hover:underline"
                        >
                          {item.enquiryId}
                        </Link>
                        <Badge variant={isPastDueTime ? 'warning' : 'reserved'}>
                          {isPastDueTime ? 'OVERDUE' : 'DUE TODAY'}
                        </Badge>
                      </div>
                      <p className="truncate font-semibold text-ink">
                        {item.customerName || 'Customer'}
                      </p>
                      <p className="truncate text-muted">
                        {item.vehicleSnapshot?.title || 'General Enquiry'}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted">
                        <span className="tabular-nums font-medium text-ink">
                          {item.followUpAt ? formatDateTimeIST(item.followUpAt) : ''}
                        </span>
                        {canAssign && (
                          <span className="truncate">{item.assignedTo?.name || 'Unassigned'}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-2">
                      {item.mobile && (
                        <>
                          <Button asChild size="sm" variant="outline" className="h-8 px-2 text-xs">
                            <a href={formatTelHref(item.mobile)} aria-label={`Call ${item.customerName}`}>
                              <Phone className="h-3.5 w-3.5" />
                              Call
                            </a>
                          </Button>
                          <Button
                            asChild
                            size="sm"
                            variant="outline"
                            className="h-8 border-status-available px-2 text-xs text-status-available"
                          >
                            <a
                              href={buildWhatsAppUrl(
                                item.mobile,
                                `Hello ${item.customerName || ''}, following up on your enquiry ${item.enquiryId} at SHREE SHAYONA AUTO POINT.`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`WhatsApp ${item.customerName}`}
                            >
                              <WhatsAppIcon className="h-3.5 w-3.5 shrink-0" />
                            </a>
                          </Button>
                        </>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="ml-auto h-8 px-2.5 text-xs"
                        onClick={() => setSelectedId(item._id)}
                      >
                        Quick View
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* Filter Bar */}
      <Card className="grid min-w-0 grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-12">
        <div className="relative min-w-0 sm:col-span-2 lg:col-span-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search name, +91 mobile, ID, or bike..."
            className="w-full min-w-0 pl-9"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => updateParams({ status: e.target.value || undefined })}
          className="min-h-[44px] w-full min-w-0 rounded-btn border border-border bg-surface px-3 text-sm lg:col-span-2"
        >
          <option value="">All Statuses</option>
          {ALL_STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        {canAssign && (
          <select
            aria-label="Filter by assigned staff"
            value={assignedToFilter}
            onChange={(e) => updateParams({ assignedTo: e.target.value || undefined })}
            className="min-h-[44px] w-full min-w-0 rounded-btn border border-border bg-surface px-3 text-sm lg:col-span-2"
          >
            <option value="">All Staff</option>
            <option value="unassigned">Unassigned Only</option>
            {staffOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}

        <select
          aria-label="Follow-up due filter"
          value={followUpDue}
          onChange={(e) => updateParams({ followUpDue: e.target.value || undefined })}
          className={cn(
            'min-h-[44px] w-full min-w-0 rounded-btn border border-border bg-surface px-3 text-sm',
            canAssign ? 'lg:col-span-2' : 'lg:col-span-3'
          )}
        >
          <option value="">All Follow-ups</option>
          <option value="today">Today&apos;s Follow-ups</option>
          <option value="overdue">Overdue Follow-ups</option>
          <option value="upcoming">Upcoming</option>
          <option value="scheduled">Any Scheduled</option>
        </select>

        <select
          aria-label="Sort enquiries"
          value={sort}
          onChange={(e) => updateParams({ sort: e.target.value }, false)}
          className={cn(
            'min-h-[44px] w-full min-w-0 rounded-btn border border-border bg-surface px-3 text-sm',
            canAssign ? 'lg:col-span-2' : 'lg:col-span-3'
          )}
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="updated">Recently Updated</option>
          <option value="followup">Follow-up Date</option>
          <option value="customer">Customer Name</option>
        </select>

        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-12">
          <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:max-w-md sm:grid-cols-2">
            <Input
              type="date"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => updateParams({ from: e.target.value || undefined })}
              className="w-full min-w-0"
            />
            <Input
              type="date"
              aria-label="To date"
              value={toDate}
              onChange={(e) => updateParams({ to: e.target.value || undefined })}
              className="w-full min-w-0"
            />
          </div>
          {hasActiveFilters && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={clearAllFilters}
              className="sm:ml-auto"
            >
              Clear Filters
            </Button>
          )}
        </div>
      </Card>

      {isLoading ? (
        <Card className="p-8 text-center text-sm text-muted">Loading CRM enquiries...</Card>
      ) : viewMode === 'kanban' ? (
        /* Kanban View */
        <div className="min-w-0 max-w-full overflow-x-auto pb-4">
          <div className="flex w-max gap-4">
          {KANBAN_COLUMNS.map((col) => {
            const colItems = enquiries.filter((e) => normalizeKanbanCol(e.status) === col);
            return (
              <div
                key={col}
                onDragOver={(ev) => ev.preventDefault()}
                onDrop={() => {
                  if (!draggedEnquiryId || !canWrite) return;
                  if (col === 'Converted') {
                    showToast('Convert via Vehicle Detail -> Mark Sold workflow.', 'error');
                    setDraggedEnquiryId(null);
                    return;
                  }
                  const target = enquiries.find((item) => item._id === draggedEnquiryId);
                  if (target && normalizeKanbanCol(target.status) !== col) {
                    statusMut.mutate({ id: target._id, status: col });
                  }
                  setDraggedEnquiryId(null);
                }}
                className="flex min-h-[420px] w-72 shrink-0 flex-col rounded-card border border-border bg-surface p-3"
              >
                <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink">{col}</span>
                  <Badge variant="neutral">{colItems.length}</Badge>
                </div>

                <div className="flex-1 space-y-2.5">
                  {colItems.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted">No leads in {col}</p>
                  ) : (
                    colItems.map((item) => {
                      const isOverdue =
                        item.followUpAt &&
                        new Date(item.followUpAt).getTime() < Date.now() &&
                        col !== 'Converted' &&
                        col !== 'Closed / Lost';
                      return (
                        <div
                          key={item._id}
                          draggable={canWrite && col !== 'Converted'}
                          onDragStart={() => setDraggedEnquiryId(item._id)}
                          className="cursor-grab rounded-btn border border-border bg-canvas p-3 transition-shadow hover:shadow-card"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={`/admin/enquiries/${item._id}`}
                              className="text-xs font-bold text-[#2563EB] hover:underline"
                            >
                              {item.enquiryId}
                            </Link>
                            <span className="text-[10px] text-muted">
                              {formatDateIST(item.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 font-semibold text-ink">
                            {item.customerName || 'WhatsApp Click'}
                          </p>
                          {item.mobile && (
                            <p className="tabular-nums text-xs text-muted">
                              {formatDisplayIndianPhone(item.mobile)}
                            </p>
                          )}
                          {item.vehicleSnapshot?.title && (
                            <p className="mt-1 line-clamp-1 text-xs font-medium text-ink">
                              {item.vehicleSnapshot.title}
                            </p>
                          )}
                          <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                            <span>{item.assignedTo?.name || 'Unassigned'}</span>
                            {isOverdue && (
                              <span className="font-bold text-accent">Follow-up Overdue</span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
          </div>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden min-w-0 max-w-full overflow-hidden md:block">
            <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-canvas text-xs font-semibold uppercase tracking-wider text-muted">
                  <th className="p-3.5">Enquiry</th>
                  <th className="p-3.5">Customer</th>
                  <th className="p-3.5">Vehicle</th>
                  <th className="p-3.5">Source / Type</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Follow-up</th>
                  <th className="p-3.5">Assigned</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {enquiries.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-muted">
                      No enquiries match your current filters.
                    </td>
                  </tr>
                ) : (
                  enquiries.map((e) => {
                    const isOverdue =
                      e.followUpAt &&
                      new Date(e.followUpAt).getTime() < Date.now() &&
                      !['Converted', 'Closed', 'Closed / Lost', 'Spam'].includes(e.status);
                    return (
                      <tr key={e._id} className="hover:bg-canvas/60">
                        <td className="p-3.5">
                          <Link
                            to={`/admin/enquiries/${e._id}`}
                            className="font-semibold text-[#2563EB] hover:underline"
                          >
                            {e.enquiryId}
                          </Link>
                          <p className="text-[11px] text-muted">{formatDateTimeIST(e.createdAt)}</p>
                        </td>
                        <td className="p-3.5">
                          <p className="font-semibold text-ink">
                            {e.customerName || 'Anonymous Click'}
                          </p>
                          {e.mobile && (
                            <p className="tabular-nums text-xs text-muted">
                              {formatDisplayIndianPhone(e.mobile)}
                            </p>
                          )}
                        </td>
                        <td className="p-3.5 text-xs text-ink">
                          {e.vehicleSnapshot?.title || 'General Showroom'}
                        </td>
                        <td className="p-3.5 text-xs">
                          <Badge variant={e.isWhatsAppClick ? 'neutral' : 'reserved'}>
                            {typeLabel(e.type, e.isWhatsAppClick)}
                          </Badge>
                          <p className="mt-1 text-[11px] capitalize text-muted">
                            {e.source?.channel || 'website'}
                          </p>
                        </td>
                        <td className="p-3.5">
                          <Badge variant={statusBadgeVariant(e.status)}>{e.status}</Badge>
                        </td>
                        <td className="p-3.5 text-xs">
                          {e.followUpAt ? (
                            <span className={cn('tabular-nums', isOverdue && 'font-bold text-accent')}>
                              {formatDateTimeIST(e.followUpAt)}
                            </span>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td className="p-3.5 text-xs text-ink">
                          {e.assignedTo?.name || 'Unassigned'}
                        </td>
                        <td className="p-3.5 text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button asChild size="sm" variant="outline">
                              <Link to={`/admin/enquiries/${e._id}`}>
                                <Eye className="h-3.5 w-3.5" />
                                Open
                              </Link>
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedId(e._id)}
                            >
                              Quick View
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            </div>
          </Card>

          {/* Mobile Responsive Cards (<768px) */}
          <div className="min-w-0 space-y-3 md:hidden">
            {enquiries.length === 0 ? (
              <Card className="p-6 text-center text-sm text-muted">
                No enquiries match your current filters.
              </Card>
            ) : (
              enquiries.map((e) => (
                <Card key={e._id} className="min-w-0 space-y-2.5 p-4">
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/admin/enquiries/${e._id}`}
                        className="text-xs font-bold text-[#2563EB] hover:underline"
                      >
                        {e.enquiryId}
                      </Link>
                      <p className="break-words font-semibold text-ink">
                        {e.customerName || 'WhatsApp Click'}
                      </p>
                      {e.mobile && (
                        <p className="tabular-nums text-xs text-muted">
                          {formatDisplayIndianPhone(e.mobile)}
                        </p>
                      )}
                    </div>
                    <Badge variant={statusBadgeVariant(e.status)} className="shrink-0">{e.status}</Badge>
                  </div>
                  <p className="break-words text-xs text-ink">
                    {e.vehicleSnapshot?.title || 'General Enquiry'}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                    <span>{e.assignedTo?.name || 'Unassigned'}</span>
                    <span>{formatDateTimeIST(e.createdAt)}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button asChild size="sm" variant="outline" className="flex-1">
                      <Link to={`/admin/enquiries/${e._id}`}>Full CRM Detail</Link>
                    </Button>
                    {e.mobile && (
                      <Button asChild size="sm" variant="outline">
                        <a href={formatTelHref(e.mobile)}>
                          <Phone className="h-3.5 w-3.5" />
                        </a>
                      </Button>
                    )}
                  </div>
                </Card>
              ))
            )}
          </div>
        </>
      )}

      {viewMode === 'table' && totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-sm text-muted">
          <span className="tabular-nums">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => updateParams({ page: String(page - 1) }, false)}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => updateParams({ page: String(page + 1) }, false)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Quick Detail Dialog */}
      <Dialog
        open={Boolean(selectedId)}
        onOpenChange={(o) => {
          if (!o) {
            setSelectedId(null);
            if (searchParams.get('id')) {
              const next = new URLSearchParams(searchParams);
              next.delete('id');
              setSearchParams(next, { replace: true });
            }
          }
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          {detail && (
            <div className="space-y-4">
              <DialogHeader>
                <div className="flex items-center justify-between gap-2">
                  <DialogTitle>
                    {detail.enquiryId} — {detail.customerName || 'WhatsApp Click'}
                  </DialogTitle>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/admin/enquiries/${detail._id}`}>Open Full Page</Link>
                  </Button>
                </div>
              </DialogHeader>

              <div className="grid grid-cols-1 gap-3 rounded-btn border border-border bg-canvas p-3 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-muted">Mobile:</span>{' '}
                  <strong className="tabular-nums">
                    {detail.mobile ? formatDisplayIndianPhone(detail.mobile) : '—'}
                  </strong>
                </div>
                <div>
                  <span className="text-muted">Preferred Contact:</span>{' '}
                  <strong>{detail.preferredContact}</strong>
                </div>
                <div>
                  <span className="text-muted">Vehicle:</span>{' '}
                  <strong>{detail.vehicleSnapshot?.title || 'General'}</strong>
                </div>
                <div>
                  <span className="text-muted">Created:</span>{' '}
                  <strong>{formatDateTimeIST(detail.createdAt)}</strong>
                </div>
              </div>

              {detail.mobile && (
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline">
                    <a href={formatTelHref(detail.mobile)}>
                      <Phone className="h-4 w-4" />
                      Call
                    </a>
                  </Button>
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="border-status-available text-status-available"
                  >
                    <a
                      href={buildWhatsAppUrl(
                        detail.mobile,
                        `Hello ${detail.customerName}, regarding your enquiry ${detail.enquiryId} at SHREE SHAYONA AUTO POINT.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <WhatsAppIcon className="h-4 w-4 shrink-0" />
                      Open WhatsApp
                    </a>
                  </Button>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">Status</label>
                  <select
                    aria-label="Update enquiry status"
                    disabled={!canWrite || statusMut.isPending}
                    value={detail.status}
                    onChange={(e) => statusMut.mutate({ id: detail._id, status: e.target.value })}
                    className="min-h-[42px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
                  >
                    {ALL_STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s} disabled={s === 'Converted' && !detail.linkedSale}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                {canAssign && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-ink">Assigned To</label>
                    <select
                      aria-label="Assign staff"
                      disabled={assignMut.isPending}
                      value={detail.assignedTo?._id || ''}
                      onChange={(e) =>
                        assignMut.mutate({
                          id: detail._id,
                          assignedTo: e.target.value || null,
                        })
                      }
                      className="min-h-[42px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
                    >
                      <option value="">Unassigned</option>
                      {staffOptions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.role})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Next Follow-up Date & Time
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    type="datetime-local"
                    value={followUpInput}
                    onChange={(e) => setFollowUpInput(e.target.value)}
                    className="w-full min-w-0 flex-1"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!canWrite || followUpMut.isPending}
                    onClick={() =>
                      followUpMut.mutate({
                        id: detail._id,
                        followUpAt: followUpInput ? new Date(followUpInput).toISOString() : null,
                      })
                    }
                  >
                    Save
                  </Button>
                </div>
              </div>

              <div className="space-y-2 border-t border-border pt-3">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">
                  Private Internal Notes ({detail.notes.length})
                </p>
                <div className="max-h-40 space-y-2 overflow-y-auto">
                  {detail.notes.map((n) => (
                    <div key={n._id} className="rounded-btn bg-canvas p-2.5 text-xs">
                      <p className="text-ink">{n.text}</p>
                      <p className="mt-1 text-[10px] text-muted">
                        By {typeof n.by === 'string' ? n.by : n.by?.name || 'Staff'} •{' '}
                        {formatDateTimeIST(n.at)}
                      </p>
                    </div>
                  ))}
                </div>
                {hasPermission(['enquiry:write', 'enquiry:note']) && (
                  <div className="flex gap-2">
                    <Textarea
                      rows={2}
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Add internal note..."
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={!noteText.trim() || noteMut.isPending}
                      onClick={() => noteMut.mutate({ id: detail._id, text: noteText.trim() })}
                    >
                      Add
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
