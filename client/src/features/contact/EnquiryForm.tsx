import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, CheckCircle2, Copy, Phone } from 'lucide-react';
import { BikeWheelSpinner } from '@/components/common/BikeLoader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Badge } from '@/components/ui/Badge';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import { OFFICIAL_BUSINESS_INFO } from '@/constants/businessInfo';
import { publicService } from '@/services/publicService';
import {
  buildWhatsAppUrl,
  formatTelHref,
  TEN_DIGIT_INDIAN_MOBILE_REGEX,
} from '@/utils/formatters';
import type { EnquiryPageType } from '@/types';

const makeIdempotencyKey = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const buildEnquirySchema = (type: 'vehicle' | 'contact', requireConsent: boolean) =>
  z.object({
    customerName: z
      .string()
      .trim()
      .min(2, 'Please enter your name (2–80 characters)')
      .max(80, 'Name cannot exceed 80 characters'),
    mobile: z
      .string()
      .trim()
      .regex(
        TEN_DIGIT_INDIAN_MOBILE_REGEX,
        'Enter a valid 10-digit Indian mobile number starting with 6–9'
      ),
    email: z.string().trim().email('Enter a valid email address').or(z.literal('')).optional(),
    preferredContact: z.enum(['Phone', 'WhatsApp', 'Email']).default('Phone'),
    subject: z.string().trim().max(120).optional(),
    message:
      type === 'contact'
        ? z
            .string()
            .trim()
            .min(5, 'Please enter a message (at least 5 characters)')
            .max(1000, 'Message cannot exceed 1,000 characters')
        : z
            .string()
            .trim()
            .max(1000, 'Message cannot exceed 1,000 characters')
            .optional()
            .default(''),
    honeypot: z.string().optional().default(''),
    consent: requireConsent
      ? z.boolean().refine((v) => v === true, 'Please agree to be contacted regarding this enquiry')
      : z.boolean().optional(),
  });

type EnquiryFormValues = z.infer<ReturnType<typeof buildEnquirySchema>>;

interface EnquiryFormProps {
  type?: 'vehicle' | 'contact';
  vehicleId?: string | null;
  vehicleLabel?: string;
  pageType?: EnquiryPageType;
  showSubject?: boolean;
  requireConsent?: boolean;
  submitLabel?: string;
  shopPhone?: string;
  shopWhatsapp?: string;
  whatsappEnabled?: boolean;
  onSuccessDone?: () => void;
}

export function EnquiryForm({
  type = 'contact',
  vehicleId = null,
  vehicleLabel,
  pageType = type === 'vehicle' ? 'vehicle_detail' : 'contact',
  showSubject = false,
  requireConsent = false,
  submitLabel = 'Submit Enquiry',
  shopPhone,
  shopWhatsapp,
  whatsappEnabled = true,
  onSuccessDone,
}: EnquiryFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState<{
    enquiryId: string;
    status: string;
    message: string;
    duplicate: boolean;
  } | null>(null);

  const idempotencyKeyRef = useRef<string>(makeIdempotencyKey());
  const schema = buildEnquirySchema(type, requireConsent);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EnquiryFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      customerName: '',
      mobile: '',
      email: '',
      preferredContact: 'Phone',
      subject: '',
      message: vehicleLabel
        ? `I am interested in ${vehicleLabel}. Please share availability and final showroom price.`
        : '',
      honeypot: '',
      consent: true,
    },
  });

  const onSubmit = async (values: EnquiryFormValues) => {
    setServerError(null);
    const finalMessage =
      showSubject && values.subject
        ? `[${values.subject}] ${values.message}`.trim()
        : (values.message || '').trim();

    try {
      const response =
        type === 'vehicle' && vehicleId
          ? await publicService.submitVehicleEnquiry({
              customerName: values.customerName,
              mobile: values.mobile,
              email: values.email || '',
              message: finalMessage,
              preferredContact: values.preferredContact,
              vehicleId,
              pageUrl: window.location.href,
              pageType,
              honeypot: values.honeypot || '',
              idempotencyKey: idempotencyKeyRef.current,
            })
          : await publicService.submitContactEnquiry({
              customerName: values.customerName,
              mobile: values.mobile,
              email: values.email || '',
              message: finalMessage,
              preferredContact: values.preferredContact,
              pageUrl: window.location.href,
              pageType,
              honeypot: values.honeypot || '',
              idempotencyKey: idempotencyKeyRef.current,
            });

      setSubmittedInfo({
        enquiryId: response.enquiryId,
        status: response.data?.status || 'New',
        message: response.message,
        duplicate: Boolean(response.duplicate),
      });
      idempotencyKeyRef.current = makeIdempotencyKey();
      reset();
      if (onSuccessDone) onSuccessDone();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Failed to submit enquiry.');
    }
  };

  const handleCopyRef = async () => {
    if (!submittedInfo?.enquiryId) return;
    try {
      await navigator.clipboard.writeText(submittedInfo.enquiryId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (submittedInfo) {
    return (
      <div className="rounded-card border border-status-available/30 bg-status-available/5 p-5 text-ink">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-status-available" aria-hidden="true" />
          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-xl font-bold uppercase text-ink">
                Enquiry Submitted Successfully
              </h3>
              <Badge variant="available">{submittedInfo.status}</Badge>
            </div>
            <p className="text-sm text-muted">
              {submittedInfo.duplicate
                ? submittedInfo.message
                : 'Thank you for your interest in SHREE SHAYONA AUTO POINT. We will contact you on your preferred method.'}
            </p>
            <div className="rounded-btn border border-border bg-surface p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Reference ID:{' '}
                  <strong className="tabular-nums text-ink">{submittedInfo.enquiryId}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleCopyRef}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-btn border border-border bg-canvas px-2.5 text-xs font-semibold text-ink hover:bg-border/40"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-status-available" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Reference
                    </>
                  )}
                </button>
              </div>
              {vehicleLabel && (
                <p className="mt-1 text-xs text-muted">Vehicle: {vehicleLabel}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSubmittedInfo(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const waUrl =
    whatsappEnabled && shopWhatsapp
      ? buildWhatsAppUrl(
          shopWhatsapp,
          vehicleLabel
            ? `Hello SHREE SHAYONA AUTO POINT, I am interested in ${vehicleLabel}.\n\nVehicle link: ${window.location.href}`
            : OFFICIAL_BUSINESS_INFO.generalWhatsappMessage
        )
      : '';

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {/* Hidden honeypot field for bot protection */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor={`enq-hp-${type}`}>Leave this field empty</label>
        <input
          id={`enq-hp-${type}`}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          {...register('honeypot')}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`enq-name-${type}`} className="mb-1.5 block text-sm font-medium text-ink">
            Full Name <span className="text-accent">*</span>
          </label>
          <Input
            id={`enq-name-${type}`}
            placeholder="e.g. Rajesh Patel"
            {...register('customerName')}
          />
          {errors.customerName && (
            <p className="mt-1 text-xs text-accent">{errors.customerName.message}</p>
          )}
        </div>

        <div>
          <label htmlFor={`enq-mobile-${type}`} className="mb-1.5 block text-sm font-medium text-ink">
            Mobile Number <span className="text-accent">*</span>
          </label>
          <div className="flex">
            <span className="inline-flex min-h-[44px] items-center rounded-l-btn border border-r-0 border-border bg-canvas px-3 text-sm font-semibold text-ink tabular-nums">
              +91
            </span>
            <Input
              id={`enq-mobile-${type}`}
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
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`enq-email-${type}`} className="mb-1.5 block text-sm font-medium text-ink">
            Email (Optional)
          </label>
          <Input
            id={`enq-email-${type}`}
            type="email"
            placeholder="you@example.com"
            {...register('email')}
          />
          {errors.email && (
            <p className="mt-1 text-xs text-accent">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label htmlFor={`enq-pref-${type}`} className="mb-1.5 block text-sm font-medium text-ink">
            Preferred Contact
          </label>
          <select
            id={`enq-pref-${type}`}
            {...register('preferredContact')}
            className="flex min-h-[44px] w-full rounded-btn border border-border bg-surface px-3.5 py-2 text-sm text-ink focus-visible:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25"
          >
            <option value="Phone">Phone</option>
            <option value="WhatsApp">WhatsApp</option>
            <option value="Email">Email</option>
          </select>
        </div>
      </div>

      {showSubject && (
        <div>
          <label htmlFor={`enq-subject-${type}`} className="mb-1.5 block text-sm font-medium text-ink">
            Subject
          </label>
          <Input
            id={`enq-subject-${type}`}
            placeholder="e.g. Showroom visit / Buying / Selling two-wheeler"
            {...register('subject')}
          />
        </div>
      )}

      <div>
        <label htmlFor={`enq-msg-${type}`} className="mb-1.5 block text-sm font-medium text-ink">
          Message {type === 'contact' && <span className="text-accent">*</span>}
        </label>
        <Textarea
          id={`enq-msg-${type}`}
          placeholder="Tell us when you would like to inspect this two-wheeler at our Katargam showroom..."
          {...register('message')}
        />
        {errors.message && (
          <p className="mt-1 text-xs text-accent">{errors.message.message}</p>
        )}
      </div>

      {requireConsent && (
        <div>
          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-muted">
            <input
              type="checkbox"
              {...register('consent')}
              className="mt-0.5 h-4 w-4 rounded border-border accent-[#E5391F]"
            />
            <span>
              I agree to allow Shree Shayona Auto Point to contact me regarding this enquiry.
            </span>
          </label>
          {errors.consent && (
            <p className="mt-1 text-xs text-accent">{errors.consent.message}</p>
          )}
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="space-y-3 rounded-btn border border-accent/30 bg-accent/10 p-3.5 text-sm text-accent"
        >
          <p>{serverError}</p>
          {(shopPhone || waUrl) && (
            <div className="flex flex-wrap gap-2">
              {shopPhone && (
                <Button asChild size="sm" variant="dark">
                  <a href={formatTelHref(shopPhone)}>
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    Call Showroom
                  </a>
                </Button>
              )}
              {waUrl && (
                <Button asChild size="sm" variant="whatsapp">
                  <a href={waUrl} target="_blank" rel="noopener noreferrer">
                    <WhatsAppIcon className="h-3.5 w-3.5 shrink-0" />
                    WhatsApp
                  </a>
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
        {isSubmitting && <BikeWheelSpinner size="sm" />}
        {submitLabel}
      </Button>
    </form>
  );
}
