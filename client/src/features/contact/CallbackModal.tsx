import { useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, CheckCircle2, Copy } from 'lucide-react';
import { BikeWheelSpinner } from '@/components/common/BikeLoader';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { publicService } from '@/services/publicService';
import { TEN_DIGIT_INDIAN_MOBILE_REGEX } from '@/utils/formatters';
import { useAppDispatch, useAppSelector } from '@/store';
import { setCallbackDialogOpen } from '@/store/uiSlice';
import type { EnquiryPageType } from '@/types';

const callbackSchema = z.object({
  customerName: z.string().trim().min(2, 'Enter your full name').max(80),
  mobile: z
    .string()
    .trim()
    .regex(
      TEN_DIGIT_INDIAN_MOBILE_REGEX,
      'Enter a valid 10-digit Indian mobile number starting with 6–9'
    ),
  preferredTimeSlot: z.enum(['Morning', 'Afternoon', 'Evening', 'Any time']),
  honeypot: z.string().optional().default(''),
});

type CallbackFormValues = z.infer<typeof callbackSchema>;

const makeKey = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `cb-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const inferPageType = (pathname: string): EnquiryPageType => {
  if (pathname === '/') return 'home';
  if (pathname === '/vehicles' || pathname === '/inventory') return 'inventory';
  if (pathname.startsWith('/vehicles/')) return 'vehicle_detail';
  if (pathname === '/contact') return 'contact';
  return 'other';
};

export function CallbackModal() {
  const open = useAppSelector((state) => state.ui.isCallbackDialogOpen);
  const dispatch = useAppDispatch();
  const { pathname } = useLocation();

  const [serverError, setServerError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [submitted, setSubmitted] = useState<{
    enquiryId: string;
    message: string;
  } | null>(null);

  const idempotencyKeyRef = useRef(makeKey());

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CallbackFormValues>({
    resolver: zodResolver(callbackSchema),
    defaultValues: {
      customerName: '',
      mobile: '',
      preferredTimeSlot: 'Any time',
      honeypot: '',
    },
  });

  const handleOpenChange = (nextOpen: boolean) => {
    dispatch(setCallbackDialogOpen(nextOpen));
    if (!nextOpen) {
      setServerError(null);
      setSubmitted(null);
    }
  };

  const onSubmit = async (values: CallbackFormValues) => {
    setServerError(null);
    try {
      const response = await publicService.submitCallbackEnquiry({
        customerName: values.customerName,
        mobile: values.mobile,
        preferredTimeSlot: values.preferredTimeSlot,
        pageUrl: window.location.href,
        pageType: inferPageType(pathname),
        honeypot: values.honeypot || '',
        idempotencyKey: idempotencyKeyRef.current,
      });
      setSubmitted({
        enquiryId: response.enquiryId,
        message: response.message,
      });
      idempotencyKeyRef.current = makeKey();
      reset();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to request callback.');
    }
  };

  const handleCopy = async () => {
    if (!submitted?.enquiryId) return;
    try {
      await navigator.clipboard.writeText(submitted.enquiryId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request a Showroom Callback</DialogTitle>
          <DialogDescription>
            Share your mobile number and preferred time slot. Our Katargam showroom team will call you back.
          </DialogDescription>
        </DialogHeader>

        {submitted ? (
          <div className="space-y-4 rounded-card border border-status-available/30 bg-status-available/5 p-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-status-available" />
              <div className="space-y-1.5">
                <p className="font-semibold text-ink">Callback Request Registered</p>
                <p className="text-sm text-muted">{submitted.message}</p>
                <div className="flex items-center justify-between gap-2 rounded-btn border border-border bg-surface px-3 py-2 text-sm">
                  <span>
                    Ref: <strong className="tabular-nums">{submitted.enquiryId}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>
            <Button type="button" variant="outline" className="w-full" onClick={() => handleOpenChange(false)}>
              Close
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div aria-hidden="true" className="hidden">
              <input type="text" tabIndex={-1} autoComplete="off" {...register('honeypot')} />
            </div>

            <div>
              <label htmlFor="cb-name" className="mb-1.5 block text-sm font-medium text-ink">
                Full Name <span className="text-accent">*</span>
              </label>
              <Input id="cb-name" placeholder="e.g. Rajesh Patel" {...register('customerName')} />
              {errors.customerName && (
                <p className="mt-1 text-xs text-accent">{errors.customerName.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="cb-mobile" className="mb-1.5 block text-sm font-medium text-ink">
                Mobile Number <span className="text-accent">*</span>
              </label>
              <div className="flex">
                <span className="inline-flex min-h-[44px] items-center rounded-l-btn border border-r-0 border-border bg-canvas px-3 text-sm font-semibold text-ink tabular-nums">
                  +91
                </span>
                <Input
                  id="cb-mobile"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="8000877000"
                  className="rounded-l-none tabular-nums"
                  {...register('mobile')}
                />
              </div>
              {errors.mobile && (
                <p className="mt-1 text-xs text-accent">{errors.mobile.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="cb-slot" className="mb-1.5 block text-sm font-medium text-ink">
                Preferred Time Slot
              </label>
              <select
                id="cb-slot"
                {...register('preferredTimeSlot')}
                className="flex min-h-[44px] w-full rounded-btn border border-border bg-surface px-3.5 py-2 text-sm text-ink focus-visible:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25"
              >
                <option value="Morning">Morning</option>
                <option value="Afternoon">Afternoon</option>
                <option value="Evening">Evening</option>
                <option value="Any time">Any time</option>
              </select>
            </div>

            {serverError && (
              <p role="alert" className="rounded-btn border border-accent/30 bg-accent/10 px-3 py-2 text-xs text-accent">
                {serverError}
              </p>
            )}

            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting && <BikeWheelSpinner size="sm" />}
              Request Callback
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
