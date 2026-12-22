import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  History,
  IndianRupee,
  Phone,
  Send,
  UserCheck,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { BikeLoader } from '@/components/common/BikeLoader';
import { useToast } from '@/components/ui/Toast';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import type { AdminApiError } from '@/services/adminClient';
import { adminService } from '@/services/adminService';
import { publicService } from '@/services/publicService';
import { SaleFormDialog } from '@/features/admin/components/SaleFormDialog';
import {
  buildWhatsAppUrl,
  formatDateTimeIST,
  formatDisplayIndianPhone,
  formatINR,
  formatTelHref,
} from '@/utils/formatters';
import { cn } from '@/utils/cn';

const CRM_STATUSES = [
  'New',
  'Contacted',
  'Follow-up',
  'Interested',
  'Negotiation',
  'Converted',
  'Closed / Lost',
  'Spam',
];

const statusVariant = (status: string) => {
  if (status === 'New') return 'reserved';
  if (status === 'Converted' || status === 'Interested') return 'available';
  if (status === 'Spam' || status === 'Closed' || status === 'Closed / Lost' || status === 'Not Interested') {
    return 'neutral';
  }
  return 'warning';
};

export function AdminEnquiryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasPermission } = useAdminAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [noteText, setNoteText] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpNote, setFollowUpNote] = useState('');
  const [rescheduleTargetId, setRescheduleTargetId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleNote, setRescheduleNote] = useState('');
  const [saleModalOpen, setSaleModalOpen] = useState(false);

  const canAssign = hasPermission('enquiry:assign');
  const canUpdateStatus = hasPermission(['enquiry:write', 'enquiry:status:assigned']);
  const canAddNote = hasPermission(['enquiry:write', 'enquiry:note']);
  const canFollowUp = hasPermission(['enquiry:write', 'enquiry:followup']);
  const canRecordSale = hasPermission('sale:write');

  const {
    data: enquiry,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'enquiry', id],
    queryFn: () => adminService.getEnquiry(id!),
    enabled: Boolean(id),
    retry: (failureCount, err) => {
      const status = (err as AdminApiError)?.status;
      if (status === 403 || status === 404) return false;
      return failureCount < 1;
    },
  });

  const targetId = enquiry?._id || id!;

  const { data: settings } = useQuery({
    queryKey: ['public', 'settings'],
    queryFn: publicService.getSettings,
    staleTime: 5 * 60 * 1000,
  });

  const { data: staffOptions = [] } = useQuery({
    queryKey: ['admin', 'staff-options'],
    queryFn: adminService.listAssignableStaff,
    enabled: canAssign,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'enquiry', id] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'enquiries'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
  };

  const statusMut = useMutation({
    mutationFn: (status: string) => adminService.updateEnquiryStatus(targetId, status),
    onSuccess: () => {
      invalidate();
      showToast('Enquiry status updated', 'success');
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Could not update enquiry status';
      showToast(msg, 'error');
    },
  });

  const assignMut = useMutation({
    mutationFn: (assignedTo: string | null) => adminService.assignEnquiry(targetId, assignedTo),
    onSuccess: () => {
      invalidate();
      showToast('Enquiry assignment updated', 'success');
    },
    onError: (err: unknown) =>
      showToast(err instanceof Error ? err.message : 'Failed to update assignment', 'error'),
  });

  const noteMut = useMutation({
    mutationFn: (text: string) => adminService.addEnquiryNote(targetId, text),
    onSuccess: () => {
      setNoteText('');
      invalidate();
      showToast('Private note saved', 'success');
    },
    onError: (err: unknown) =>
      showToast(err instanceof Error ? err.message : 'Could not save note', 'error'),
  });

  const scheduleFollowUpMut = useMutation({
    mutationFn: () =>
      adminService.scheduleFollowUp(targetId, {
        scheduledAt: new Date(followUpDate).toISOString(),
        note: followUpNote.trim(),
      }),
    onSuccess: () => {
      setFollowUpDate('');
      setFollowUpNote('');
      invalidate();
      showToast('Follow-up scheduled', 'success');
    },
    onError: (err: unknown) =>
      showToast(err instanceof Error ? err.message : 'Could not schedule follow-up', 'error'),
  });

  const updateFollowUpEntryMut = useMutation({
    mutationFn: ({
      followUpId,
      action,
      scheduledAt,
      note,
    }: {
      followUpId: string;
      action: 'complete' | 'reschedule' | 'miss';
      scheduledAt?: string;
      note?: string;
    }) => adminService.updateFollowUpEntry(targetId, followUpId, { action, scheduledAt, note }),
    onSuccess: () => {
      setRescheduleTargetId(null);
      setRescheduleDate('');
      setRescheduleNote('');
      invalidate();
      showToast('Follow-up updated', 'success');
    },
    onError: (err: unknown) =>
      showToast(err instanceof Error ? err.message : 'Could not update follow-up entry', 'error'),
  });

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => {
      showToast(`${label} copied`, 'success');
    });
  };

  if (isLoading) {
    return (
      <BikeLoader
        variant="section"
        label="Loading enquiry details..."
        sublabel="Fetching lead timeline & follow-up notes"
      />
    );
  }

  if (isError || !enquiry) {
    const errStatus = (error as AdminApiError | null)?.status;
    const errMessage =
      errStatus === 403
        ? 'Access Denied — This enquiry is not assigned to your account.'
        : errStatus === 404
        ? 'Enquiry Not Found'
        : (error instanceof Error && error.message) || 'Could not load enquiry details';

    return (
      <Card className="p-8 text-center">
        <p className="font-semibold text-ink">{errMessage}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {errStatus !== 403 && errStatus !== 404 && (
            <Button type="button" variant="outline" onClick={() => void refetch()}>
              Retry
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/admin/enquiries">Back to CRM</Link>
          </Button>
        </div>
      </Card>
    );
  }

  const waUrl =
    settings?.whatsapp && enquiry.mobile
      ? buildWhatsAppUrl(
          enquiry.mobile,
          `Hello ${enquiry.customerName || ''}, thank you for contacting ${
            settings.shopName || 'SHREE SHAYONA AUTO POINT'
          } regarding ${enquiry.vehicleSnapshot?.title || 'our two-wheelers'} (Ref: ${
            enquiry.enquiryId
          }).`
        )
      : '';

  const isClosed = ['Closed', 'Closed / Lost', 'Not Interested', 'Converted', 'Spam'].includes(
    enquiry.status
  );
  const canReopen = hasPermission('enquiry:reopen');

  return (
    <div className="min-w-0 space-y-6">
      {/* Header */}
      <div className="flex min-w-0 flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0"
            onClick={() => navigate('/admin/enquiries')}
          >
            <ArrowLeft className="h-4 w-4" />
            All Leads
          </Button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold uppercase text-ink sm:text-3xl">
                {enquiry.enquiryId}
              </h1>
              <Badge variant={statusVariant(enquiry.status)}>{enquiry.status}</Badge>
            </div>
            <p className="text-xs text-muted">
              Created {formatDateTimeIST(enquiry.createdAt)} • Source:{' '}
              <span className="capitalize">{enquiry.source?.channel || 'website'}</span>
            </p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-2">
          {enquiry.mobile && (
            <>
              <Button asChild size="sm" variant="outline">
                <a href={formatTelHref(enquiry.mobile)}>
                  <Phone className="h-4 w-4" />
                  Call Customer
                </a>
              </Button>
              {waUrl && (
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="border-status-available text-status-available"
                >
                  <a href={waUrl} target="_blank" rel="noopener noreferrer">
                    <WhatsAppIcon className="h-4 w-4 shrink-0" />
                    Open WhatsApp
                  </a>
                </Button>
              )}
            </>
          )}
          {canRecordSale && enquiry.vehicle && enquiry.vehicle.status !== 'sold' && !enquiry.linkedSale && (
            <Button size="sm" onClick={() => setSaleModalOpen(true)}>
              <IndianRupee className="h-4 w-4" />
              Mark Sold / Convert
            </Button>
          )}
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2 Columns */}
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {/* Customer & Message */}
          <Card className="min-w-0 space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <h2 className="font-display text-lg font-bold uppercase text-ink">
                Customer Information
              </h2>
              <button
                type="button"
                onClick={() => copyText(enquiry.enquiryId, 'Enquiry ID')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-ink"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Ref
              </button>
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div className="min-w-0">
                <span className="text-xs text-muted">Full Name</span>
                <p className="break-words font-semibold text-ink">{enquiry.customerName || '—'}</p>
              </div>
              <div className="min-w-0">
                <span className="text-xs text-muted">Mobile Number</span>
                <div className="flex items-center gap-2">
                  <p className="tabular-nums font-semibold text-ink">
                    {enquiry.mobile ? formatDisplayIndianPhone(enquiry.mobile) : '—'}
                  </p>
                  {enquiry.mobile && (
                    <button
                      type="button"
                      onClick={() => copyText(enquiry.mobile, 'Mobile number')}
                      aria-label="Copy mobile number"
                      className="text-muted hover:text-ink"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div className="min-w-0">
                <span className="text-xs text-muted">Email</span>
                <p className="break-all text-ink">{enquiry.email || '—'}</p>
              </div>
              <div className="min-w-0">
                <span className="text-xs text-muted">Preferred Contact & Slot</span>
                <p className="break-words text-ink">
                  {enquiry.preferredContact}
                  {enquiry.preferredTimeSlot ? ` (${enquiry.preferredTimeSlot})` : ''}
                </p>
              </div>
            </div>

            {enquiry.message && (
              <div className="min-w-0 rounded-btn border border-border bg-canvas p-3 text-sm text-ink">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                  Customer Message
                </span>
                <p className="whitespace-pre-wrap break-words">{enquiry.message}</p>
              </div>
            )}
          </Card>

          {/* Safe Vehicle Snapshot */}
          {(enquiry.vehicleSnapshot?.title || enquiry.vehicle) && (
            <Card className="min-w-0 p-5">
              <h2 className="mb-3 font-display text-lg font-bold uppercase text-ink">
                Vehicle of Interest
              </h2>
              <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  {enquiry.vehicleSnapshot?.thumbnailUrl && (
                    <img
                      src={enquiry.vehicleSnapshot.thumbnailUrl}
                      alt={enquiry.vehicleSnapshot.title}
                      className="h-16 w-24 shrink-0 rounded-btn border border-border object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="break-words font-semibold text-ink">
                      {enquiry.vehicleSnapshot?.title ||
                        `${enquiry.vehicle?.brand?.name || ''} ${enquiry.vehicle?.model || ''}`}
                    </p>
                    <p className="break-words tabular-nums text-xs text-muted">
                      {enquiry.vehicleSnapshot?.priceAtEnquiry
                        ? `Asking at enquiry: ${formatINR(enquiry.vehicleSnapshot.priceAtEnquiry)}`
                        : enquiry.vehicle?.price
                        ? `Price: ${formatINR(enquiry.vehicle.price)}`
                        : ''}
                      {enquiry.vehicle?.status && ` • Current Status: ${enquiry.vehicle.status.toUpperCase()}`}
                    </p>
                  </div>
                </div>
                {enquiry.vehicle?.slug && enquiry.vehicle.status !== 'sold' && (
                  <Button asChild size="sm" variant="outline" className="shrink-0">
                    <Link to={`/vehicles/${enquiry.vehicle.slug}`} target="_blank">
                      View Listing
                    </Link>
                  </Button>
                )}
              </div>
            </Card>
          )}

          {/* Linked Sale Banner */}
          {enquiry.linkedSale && (
            <Card className="border-status-available/40 bg-status-available/5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-status-available">
                    Converted to Showroom Sale
                  </p>
                  <p className="mt-1 font-semibold text-ink">
                    {enquiry.linkedSale.saleId} — {formatINR(enquiry.linkedSale.finalPrice)} (
                    {enquiry.linkedSale.paymentMethod || 'Showroom Deal'})
                  </p>
                  <p className="text-xs text-muted">
                    Sale Date: {formatDateTimeIST(enquiry.linkedSale.saleDate)}
                  </p>
                </div>
                <Button asChild size="sm" variant="outline">
                  <Link to="/admin/sales">View Sales Register</Link>
                </Button>
              </div>
            </Card>
          )}

          {/* Follow-up Scheduler & Entries */}
          <Card className="min-w-0 space-y-4 p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase text-ink">
              <CalendarClock className="h-5 w-5 shrink-0 text-[#2563EB]" />
              Follow-up Schedule
            </h2>

            {canFollowUp && !isClosed && (
              <div className="grid min-w-0 grid-cols-1 gap-2 rounded-btn border border-border bg-canvas p-3 lg:grid-cols-[minmax(0,220px)_minmax(0,1fr)_auto]">
                <Input
                  type="datetime-local"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  aria-label="Follow-up date and time"
                  className="w-full min-w-0"
                />
                <Input
                  value={followUpNote}
                  onChange={(e) => setFollowUpNote(e.target.value)}
                  placeholder="Call objective / note..."
                  className="w-full min-w-0"
                />
                <Button
                  type="button"
                  disabled={!followUpDate || scheduleFollowUpMut.isPending}
                  onClick={() => scheduleFollowUpMut.mutate()}
                  className="w-full lg:w-auto"
                >
                  {scheduleFollowUpMut.isPending ? 'Scheduling...' : 'Schedule Follow-up'}
                </Button>
              </div>
            )}

            <div className="space-y-2">
              {(enquiry.followUps || []).length === 0 ? (
                <p className="text-xs text-muted">
                  {enquiry.followUpAt
                    ? `Current follow-up: ${formatDateTimeIST(enquiry.followUpAt)}`
                    : 'No follow-ups scheduled yet.'}
                </p>
              ) : (
                [...(enquiry.followUps || [])]
                  .slice()
                  .reverse()
                  .map((fu) => {
                    const isOverdue =
                      fu.status === 'pending' && new Date(fu.scheduledAt).getTime() < Date.now();
                    return (
                      <div
                        key={fu._id}
                        className={cn(
                          'rounded-btn border p-3 text-xs',
                          isOverdue
                            ? 'border-accent/50 bg-accent/5'
                            : 'border-border bg-surface'
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="tabular-nums font-semibold text-ink">
                              {formatDateTimeIST(fu.scheduledAt)}
                            </span>
                            <Badge
                              variant={
                                fu.status === 'completed'
                                  ? 'available'
                                  : isOverdue || fu.status === 'missed'
                                  ? 'warning'
                                  : 'reserved'
                              }
                            >
                              {isOverdue ? 'OVERDUE' : fu.status}
                            </Badge>
                          </div>

                          {canFollowUp && fu.status === 'pending' && (
                            <div className="flex flex-wrap gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  updateFollowUpEntryMut.mutate({
                                    followUpId: fu._id,
                                    action: 'complete',
                                    note: 'Completed',
                                  })
                                }
                              >
                                <Check className="h-3.5 w-3.5" />
                                Complete
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setRescheduleTargetId(fu._id);
                                  setRescheduleDate('');
                                }}
                              >
                                Reschedule
                              </Button>
                            </div>
                          )}
                        </div>
                        {fu.note && <p className="mt-1 break-words text-muted">{fu.note}</p>}
                        {rescheduleTargetId === fu._id && (
                          <div className="mt-2 flex min-w-0 flex-col gap-2 border-t border-border pt-2 sm:flex-row sm:flex-wrap">
                            <Input
                              type="datetime-local"
                              value={rescheduleDate}
                              onChange={(e) => setRescheduleDate(e.target.value)}
                              className="w-full min-w-0 sm:w-auto sm:max-w-[215px]"
                            />
                            <Input
                              value={rescheduleNote}
                              onChange={(e) => setRescheduleNote(e.target.value)}
                              placeholder="Reason for rescheduling"
                              className="w-full min-w-0 sm:flex-1"
                            />
                            <Button
                              type="button"
                              size="sm"
                              disabled={!rescheduleDate}
                              onClick={() =>
                                updateFollowUpEntryMut.mutate({
                                  followUpId: fu._id,
                                  action: 'reschedule',
                                  scheduledAt: new Date(rescheduleDate).toISOString(),
                                  note: rescheduleNote.trim(),
                                })
                              }
                            >
                              Save
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })
              )}
            </div>
          </Card>

          {/* Private Internal Notes */}
          <Card className="min-w-0 space-y-4 p-5">
            <h2 className="font-display text-lg font-bold uppercase text-ink">
              Private Notes (Internal Staff Only)
            </h2>
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {enquiry.notes.length === 0 ? (
                <p className="text-xs text-muted">No internal notes recorded yet.</p>
              ) : (
                enquiry.notes
                  .slice()
                  .reverse()
                  .map((n) => (
                    <div key={n._id} className="min-w-0 rounded-btn border border-border bg-canvas p-3 text-xs">
                      <p className="whitespace-pre-wrap break-words text-ink">{n.text}</p>
                      <p className="mt-1 text-[11px] text-muted">
                        By {typeof n.by === 'string' ? n.by : n.by?.name || 'Staff'} •{' '}
                        {formatDateTimeIST(n.at)}
                      </p>
                    </div>
                  ))
              )}
            </div>
            {canAddNote && (
              <div className="space-y-2">
                <Textarea
                  rows={2}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Write private follow-up summary or negotiation notes..."
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={!noteText.trim() || noteMut.isPending}
                  onClick={() => noteMut.mutate(noteText.trim())}
                >
                  <Send className="h-3.5 w-3.5" />
                  {noteMut.isPending ? 'Saving...' : 'Add Private Note'}
                </Button>
              </div>
            )}
          </Card>
        </div>

        {/* Right Column: Status, Assignment, Activity Timeline */}
        <div className="min-w-0 space-y-6">
          {/* Status Card */}
          <Card className="space-y-3 p-5">
            <h2 className="font-display text-base font-bold uppercase text-ink">
              CRM Pipeline Status
            </h2>
            <select
              aria-label="CRM pipeline status"
              value={enquiry.status}
              disabled={!canUpdateStatus || statusMut.isPending || (isClosed && !canReopen)}
              onChange={(e) => {
                const next = e.target.value;
                if (next === 'Converted') {
                  if (canRecordSale && enquiry.vehicle && enquiry.vehicle.status !== 'sold') {
                    setSaleModalOpen(true);
                  } else {
                    showToast('Use Mark Sold / Record Sale to convert an enquiry.', 'error');
                  }
                  return;
                }
                statusMut.mutate(next);
              }}
              className="min-h-[44px] w-full rounded-btn border border-border bg-surface px-3 text-sm font-semibold"
            >
              {CRM_STATUSES.map((s) => (
                <option key={s} value={s} disabled={s === 'Converted' && !enquiry.linkedSale}>
                  {s}
                </option>
              ))}
            </select>
            {isClosed && !canReopen && (
              <p className="text-[11px] text-muted">
                Only Admin / Super Admin can reopen a closed or converted enquiry.
              </p>
            )}
          </Card>

          {/* Assignment Card */}
          <Card className="space-y-3 p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold uppercase text-ink">
              <UserCheck className="h-4 w-4 text-muted" />
              Staff Assignment
            </h2>
            {canAssign ? (
              <select
                aria-label="Assign staff member"
                value={enquiry.assignedTo?._id || ''}
                disabled={assignMut.isPending}
                onChange={(e) => assignMut.mutate(e.target.value || null)}
                className="min-h-[44px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
              >
                <option value="">Unassigned</option>
                {staffOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.role.replace('_', ' ')})
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-sm font-semibold text-ink">
                {enquiry.assignedTo?.name || 'Unassigned'}
              </p>
            )}
            {enquiry.assignedAt && (
              <p className="text-[11px] text-muted">
                Assigned {formatDateTimeIST(enquiry.assignedAt)}
                {enquiry.assignedBy ? ` by ${enquiry.assignedBy.name}` : ''}
              </p>
            )}
          </Card>

          {/* Chronological Activity History */}
          <Card className="space-y-3 p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold uppercase text-ink">
              <History className="h-4 w-4 text-muted" />
              Activity Timeline
            </h2>
            <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
              {(enquiry.history || []).length === 0 ? (
                <p className="text-xs text-muted">No recorded history events.</p>
              ) : (
                [...(enquiry.history || [])]
                  .slice()
                  .reverse()
                  .map((h, i) => (
                    <div key={`${h.action}-${i}`} className="border-l-2 border-border pl-3 text-xs">
                      <div className="flex items-center gap-1.5 font-semibold text-ink">
                        {h.action.includes('CONVERT') || h.action.includes('COMPLET') ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-status-available" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 text-muted" />
                        )}
                        <span>{h.action.replace(/_/g, ' ')}</span>
                      </div>
                      {h.details && <p className="mt-0.5 break-words text-muted">{h.details}</p>}
                      <p className="mt-0.5 text-[10px] text-muted">
                        {h.by?.name ? `${h.by.name} • ` : ''}
                        {formatDateTimeIST(h.at)}
                      </p>
                    </div>
                  ))
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Sale Conversion Dialog */}
      {canRecordSale && enquiry.vehicle && (
        <SaleFormDialog
          open={saleModalOpen}
          onOpenChange={setSaleModalOpen}
          preselectedEnquiry={{
            _id: enquiry._id,
            enquiryId: enquiry.enquiryId,
            customerName: enquiry.customerName,
            mobile: enquiry.mobile,
            email: enquiry.email,
            vehicleId: enquiry.vehicle._id,
          }}
          onSuccess={() => invalidate()}
        />
      )}
    </div>
  );
}
