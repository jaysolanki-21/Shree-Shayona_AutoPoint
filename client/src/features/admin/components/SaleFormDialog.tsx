import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IndianRupee } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/components/ui/Toast';
import { adminService, type AdminSale, type AdminVehicle } from '@/services/adminService';
import { formatINR } from '@/utils/formatters';

interface SaleFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preselectedVehicle?: AdminVehicle | null;
  preselectedEnquiry?: {
    _id: string;
    enquiryId: string;
    customerName: string;
    mobile: string;
    email?: string;
    vehicleId?: string;
  } | null;
  onSuccess?: (sale: AdminSale) => void;
}

export function SaleFormDialog({
  open,
  onOpenChange,
  preselectedVehicle = null,
  preselectedEnquiry = null,
  onSuccess,
}: SaleFormDialogProps) {
  const [vehicleId, setVehicleId] = useState('');
  const [enquiryId, setEnquiryId] = useState('');
  const [enquirySearch, setEnquirySearch] = useState('');
  const [finalPrice, setFinalPrice] = useState('');
  const [saleDate, setSaleDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [buyerName, setBuyerName] = useState('');
  const [buyerMobile, setBuyerMobile] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [buyerRemarks, setBuyerRemarks] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const queryClient = useQueryClient();
  const { showToast } = useToast();

  // Load sellable vehicles (not sold, not deleted) when no fixed vehicle passed
  const { data: vehiclesData } = useQuery({
    queryKey: ['admin', 'vehicles', 'sellable'],
    queryFn: () => adminService.listVehicles({ limit: 100, includeDeleted: 'false' }),
    enabled: open,
  });

  const sellableVehicles = (vehiclesData?.data || []).filter((v) => v.status !== 'sold');
  const activeVehicle =
    preselectedVehicle || sellableVehicles.find((v) => v._id === vehicleId) || null;

  // Load enquiries linked to selected vehicle (or searched)
  const { data: enquiriesData } = useQuery({
    queryKey: ['admin', 'enquiries', 'for-sale', { vehicleId, enquirySearch }],
    queryFn: () =>
      adminService.listEnquiries({
        limit: 30,
        includeWhatsappClicks: 'false',
        vehicle: vehicleId || undefined,
        search: enquirySearch.trim() || undefined,
      }),
    enabled: open && Boolean(vehicleId),
  });

  const candidateEnquiries = (enquiriesData?.data || []).filter(
    (e) => e.status !== 'Converted' && e.status !== 'Spam'
  );

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    if (preselectedVehicle) {
      setVehicleId(preselectedVehicle._id);
      setFinalPrice(String(preselectedVehicle.price || ''));
    } else if (preselectedEnquiry?.vehicleId) {
      setVehicleId(preselectedEnquiry.vehicleId);
    } else {
      setVehicleId('');
      setFinalPrice('');
    }

    if (preselectedEnquiry) {
      setEnquiryId(preselectedEnquiry._id);
      setBuyerName(preselectedEnquiry.customerName || '');
      setBuyerMobile(preselectedEnquiry.mobile || '');
      setBuyerEmail(preselectedEnquiry.email || '');
    } else {
      setEnquiryId('');
      setBuyerName('');
      setBuyerMobile('');
      setBuyerEmail('');
    }
    setBuyerAddress('');
    setBuyerRemarks('');
    setNotes('');
    setSaleDate(new Date().toISOString().slice(0, 10));
    setPaymentMethod('Cash');
  }, [open, preselectedVehicle, preselectedEnquiry]);

  const handleVehicleChange = (nextId: string) => {
    setVehicleId(nextId);
    setEnquiryId('');
    const found = sellableVehicles.find((v) => v._id === nextId);
    if (found && !finalPrice) {
      setFinalPrice(String(found.price || ''));
    }
  };

  const handleEnquirySelect = (nextEnqId: string) => {
    setEnquiryId(nextEnqId);
    const found = candidateEnquiries.find((e) => e._id === nextEnqId);
    if (found) {
      if (!buyerName.trim() && found.customerName) setBuyerName(found.customerName);
      if (!buyerMobile.trim() && found.mobile) setBuyerMobile(found.mobile);
      if (!buyerEmail.trim() && found.email) setBuyerEmail(found.email);
    }
  };

  const saleMut = useMutation({
    mutationFn: () =>
      adminService.recordSale({
        vehicleId,
        enquiryId: enquiryId || null,
        finalPrice: Number(finalPrice),
        saleDate,
        paymentMethod,
        buyer: {
          name: buyerName.trim(),
          mobile: buyerMobile.trim(),
          email: buyerEmail.trim(),
          address: buyerAddress.trim(),
          remarks: buyerRemarks.trim(),
        },
        notes: notes.trim(),
      }),
    onSuccess: (sale) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'sales'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'vehicles'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'enquiries'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'enquiry'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'notifications'] });
      showToast(`Sale ${sale.saleId} recorded! Vehicle marked as Sold.`, 'success');
      onOpenChange(false);
      if (onSuccess) onSuccess(sale);
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not record sale. Verify fields and vehicle status.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!vehicleId) {
      setErrorMsg('Please select a vehicle to sell.');
      return;
    }
    const priceNum = Number(finalPrice);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setErrorMsg('Final selling price must be greater than ₹0.');
      return;
    }
    if (buyerName.trim().length < 2) {
      setErrorMsg('Buyer full name is required (min 2 characters).');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(buyerMobile.trim())) {
      setErrorMsg('Enter a valid 10-digit Indian mobile number starting with 6-9.');
      return;
    }
    saleMut.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-accent" />
            Complete Vehicle Sale
          </DialogTitle>
          <DialogDescription>
            Records an atomic showroom sale, hides the vehicle from public listings, and marks any linked enquiry as Converted. Buyer details remain strictly private.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-3 space-y-4">
          {errorMsg && (
            <div className="rounded-btn border border-accent/40 bg-accent/10 px-3 py-2 text-xs font-semibold text-accent">
              {errorMsg}
            </div>
          )}

          {/* Vehicle Selection */}
          <div className="space-y-2 rounded-btn border border-border bg-canvas p-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-muted">
              1. Vehicle Information *
            </label>
            {preselectedVehicle ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {preselectedVehicle.images?.[0]?.url && (
                    <img
                      src={preselectedVehicle.images[0].url}
                      alt={preselectedVehicle.model}
                      className="h-12 w-16 rounded object-cover"
                    />
                  )}
                  <div>
                    <p className="text-sm font-bold text-ink">
                      {preselectedVehicle.brand?.name} {preselectedVehicle.model}{' '}
                      {preselectedVehicle.variant} ({preselectedVehicle.manufactureYear})
                    </p>
                    <p className="tabular-nums text-xs text-muted">
                      Asking: {formatINR(preselectedVehicle.price)} • Status:{' '}
                      <span className="uppercase">{preselectedVehicle.status}</span>
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <select
                aria-label="Select vehicle to mark sold"
                value={vehicleId}
                onChange={(e) => handleVehicleChange(e.target.value)}
                required
                className="min-h-[44px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
              >
                <option value="">Select available or reserved vehicle...</option>
                {sellableVehicles.map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.brand?.name} {v.model} ({v.manufactureYear}) — {formatINR(v.price)} [{v.status}]
                  </option>
                ))}
              </select>
            )}
            {activeVehicle && !preselectedVehicle && (
              <p className="tabular-nums text-xs text-muted">
                Asking Price: {formatINR(activeVehicle.price)} • Current Status:{' '}
                <strong className="uppercase">{activeVehicle.status}</strong>
              </p>
            )}
          </div>

          {/* Sale Details */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Final Selling Price (₹) *
              </label>
              <Input
                type="number"
                min={1}
                required
                value={finalPrice}
                onChange={(e) => setFinalPrice(e.target.value)}
                placeholder="e.g. 60000"
                className="tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Sale Date *</label>
              <Input
                type="date"
                required
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Payment Mode</label>
              <select
                aria-label="Payment mode"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="min-h-[44px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cheque">Cheque</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {/* Linked CRM Enquiry (Optional) */}
          {vehicleId && !preselectedEnquiry && (
            <div className="space-y-1.5 rounded-btn border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-muted">
                  Link CRM Enquiry (Optional)
                </label>
                <Input
                  value={enquirySearch}
                  onChange={(e) => setEnquirySearch(e.target.value)}
                  placeholder="Search lead by name / ID..."
                  className="h-8 max-w-[220px] text-xs"
                />
              </div>
              <select
                aria-label="Linked CRM enquiry"
                value={enquiryId}
                onChange={(e) => handleEnquirySelect(e.target.value)}
                className="min-h-[42px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
              >
                <option value="">Direct Showroom Walk-in (No linked enquiry)</option>
                {candidateEnquiries.map((eq) => (
                  <option key={eq._id} value={eq._id}>
                    {eq.enquiryId} — {eq.customerName} (+91 {eq.mobile}) [{eq.status}]
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Private Buyer Info */}
          <div className="space-y-3 rounded-btn border border-border p-3">
            <p className="text-xs font-bold uppercase tracking-wider text-muted">
              Buyer Details (Private — Admin Only)
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">Buyer Name *</label>
                <Input
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Full legal name"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Buyer Mobile (+91) *
                </label>
                <div className="flex">
                  <span className="inline-flex items-center rounded-l-btn border border-r-0 border-border bg-canvas px-3 text-xs font-semibold text-muted">
                    +91
                  </span>
                  <Input
                    required
                    maxLength={10}
                    value={buyerMobile}
                    onChange={(e) => setBuyerMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="8000877000"
                    className="rounded-l-none tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Buyer Email (Optional)
                </label>
                <Input
                  type="email"
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                  placeholder="buyer@example.com"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Buyer Address (Optional)
                </label>
                <Input
                  value={buyerAddress}
                  onChange={(e) => setBuyerAddress(e.target.value)}
                  placeholder="Katargam, Surat"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Sale Remarks / RTO Notes (Optional)
              </label>
              <Textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Documents handed over, RTO transfer notes, etc."
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              disabled={saleMut.isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saleMut.isPending}>
              {saleMut.isPending ? 'Recording Sale...' : 'Confirm & Record Sale'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
