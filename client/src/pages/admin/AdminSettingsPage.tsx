import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Bell,
  Building2,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquare,
  RotateCcw,
  Save,
  ShieldCheck,
  Store,
  Wrench,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/components/ui/Toast';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { adminService } from '@/services/adminService';
import type { WebsiteSettings } from '@/types';

type ContactSettingsForm = {
  shopName: string;
  phone: string;
  secondaryPhone: string;
  whatsapp: string;
  email: string;
  address: string;
  openingTime: string;
  closingTime: string;
  weeklyOffDays: string;
  hours: string;
  mapLink: string;
  mapEmbedUrl: string;
  whatsappEnabled: boolean;
  floatingWhatsappEnabled: boolean;
  callbackEnabled: boolean;
  showContactPageMap: boolean;
  showContactPageHours: boolean;
  responseTimeMessage: string;
  emailOnEnquiry: boolean;
  soundEnabled: boolean;
  maxLoginAttempts: number;
  lockMinutes: number;
};

function isValidHttpUrl(value?: string): boolean {
  if (!value || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const CONTACT_TOGGLES: ReadonlyArray<{
  field:
    | 'whatsappEnabled'
    | 'floatingWhatsappEnabled'
    | 'callbackEnabled'
    | 'showContactPageMap'
    | 'showContactPageHours';
  label: string;
  description: string;
}> = [
  {
    field: 'whatsappEnabled',
    label: 'Enable WhatsApp integration',
    description: 'Show WhatsApp contact actions on vehicle and contact pages.',
  },
  {
    field: 'floatingWhatsappEnabled',
    label: 'Show floating WhatsApp button',
    description: 'Display the quick-chat floating button across public pages.',
  },
  {
    field: 'callbackEnabled',
    label: 'Enable Request-a-Callback modal',
    description: 'Allow visitors to request a phone callback from the showroom team.',
  },
  {
    field: 'showContactPageMap',
    label: 'Show map on Contact page',
    description: 'Display the embedded Google Map on the public Contact page.',
  },
  {
    field: 'showContactPageHours',
    label: 'Show hours on Contact page',
    description: 'Display daily showroom opening hours on the public Contact page.',
  },
];

export function AdminSettingsPage() {
  const { showToast } = useToast();
  const { hasPermission } = useAdminAuth();
  const queryClient = useQueryClient();

  const canEnableMaintenance = hasPermission('maintenance.enable');
  const canDisableMaintenance = hasPermission('maintenance.disable');
  const canEditMaintenanceMsg = hasPermission('maintenance.edit_message');
  const canManageRoles = hasPermission(['roles.manage', 'permissions.manage']);

  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    'Our website is currently undergoing scheduled maintenance. Please call or WhatsApp our showroom directly for vehicle enquiries.'
  );

  const { data: settings, isLoading } = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: adminService.getSettings,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { isDirty },
  } = useForm<ContactSettingsForm>();

  useEffect(() => {
    if (settings) {
      const s = settings as WebsiteSettings & {
        notificationPrefs?: { emailOnEnquiry?: boolean; soundEnabled?: boolean };
        securityPrefs?: { maxLoginAttempts?: number; lockMinutes?: number };
      };
      setMaintenanceEnabled(Boolean(s.maintenanceMode?.enabled));
      if (s.maintenanceMode?.message) {
        setMaintenanceMessage(s.maintenanceMode.message);
      }
      reset({
        shopName: s.shopName || '',
        phone: s.phone || '',
        secondaryPhone: s.secondaryPhone || '',
        whatsapp: s.whatsapp || '',
        email: s.email || '',
        address: s.address || '',
        openingTime: s.openingTime || '',
        closingTime: s.closingTime || '',
        weeklyOffDays: s.weeklyOffDays || '',
        hours: s.hours || '',
        mapLink: s.mapLink || '',
        mapEmbedUrl: s.mapEmbedUrl || '',
        whatsappEnabled: s.whatsappEnabled !== false,
        floatingWhatsappEnabled: s.floatingWhatsappEnabled !== false,
        callbackEnabled: s.callbackEnabled !== false,
        showContactPageMap: s.showContactPageMap !== false,
        showContactPageHours: s.showContactPageHours !== false,
        responseTimeMessage: s.responseTimeMessage || '',
        emailOnEnquiry: Boolean(s.notificationPrefs?.emailOnEnquiry),
        soundEnabled: s.notificationPrefs?.soundEnabled !== false,
        maxLoginAttempts: s.securityPrefs?.maxLoginAttempts || 5,
        lockMinutes: s.securityPrefs?.lockMinutes || 15,
      });
    }
  }, [settings, reset]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const updateMut = useMutation({
    mutationFn: (values: ContactSettingsForm) => {
      const { emailOnEnquiry, soundEnabled, maxLoginAttempts, lockMinutes, ...rest } = values;
      return adminService.updateSettings({
        ...rest,
        notificationPrefs: { emailOnEnquiry, soundEnabled },
        securityPrefs: {
          maxLoginAttempts: Number(maxLoginAttempts) || 5,
          lockMinutes: Number(lockMinutes) || 15,
        },
      } as Partial<WebsiteSettings>);
    },
    onSuccess: (_data, values) => {
      reset(values);
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      queryClient.invalidateQueries({ queryKey: ['public', 'settings'] });
      showToast('Dealership settings saved and published', 'success');
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const maintenanceMut = useMutation({
    mutationFn: (payload: { enabled: boolean; message?: string }) =>
      adminService.updateMaintenanceMode(payload),
    onSuccess: (updated) => {
      setMaintenanceEnabled(Boolean(updated.enabled));
      if (updated.message) setMaintenanceMessage(updated.message);
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      queryClient.invalidateQueries({ queryKey: ['public', 'settings'] });
      showToast(
        updated.enabled
          ? 'Maintenance Mode enabled for public website'
          : 'Website is now live to the public',
        'success'
      );
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const mapLinkValue = watch('mapLink');
  const mapEmbedUrlValue = watch('mapEmbedUrl');
  const hasValidMapLink = isValidHttpUrl(mapLinkValue);
  const hasValidMapEmbed = isValidHttpUrl(mapEmbedUrlValue);

  if (isLoading) {
    return (
      <div className="w-full space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <Skeleton className="h-9 w-64" />
            <Skeleton className="h-4 w-96 max-w-full" />
          </div>
          <Skeleton className="h-7 w-40 rounded-full" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-card" />
          <Skeleton className="h-80 w-full rounded-card" />
        </div>
        <Skeleton className="h-64 w-full rounded-card" />
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase tracking-tight text-ink">
            Dealership Settings
          </h1>
          <p className="mt-1 text-sm text-muted">
            Centralized business contact, hours, WhatsApp, notifications, security, and media status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isDirty && <Badge variant="warning">Unsaved changes</Badge>}
          <Badge variant={settings?.imagekitConfigured ? 'available' : 'warning'}>
            {settings?.imagekitConfigured ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ImageKit Connected
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                ImageKit Keys Not Set
              </>
            )}
          </Badge>
        </div>
      </div>

      <form
        onSubmit={handleSubmit((values) => updateMut.mutate(values))}
        className="space-y-6"
      >
        {/* Row 1: Business & Contact + Showroom Information */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Business & Contact */}
          <Card className="flex flex-col p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-2.5 border-b border-border pb-3.5">
              <Building2 className="h-5 w-5 shrink-0 text-[#2563EB]" aria-hidden="true" />
              <div>
                <h2 className="font-display text-xl font-bold uppercase tracking-tight text-ink">
                  Business & Contact
                </h2>
                <p className="text-xs text-muted">
                  Showroom name, phone numbers, WhatsApp, and enquiry email.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="setting-shopName"
                  className="mb-1.5 block text-sm font-medium text-ink"
                >
                  Business Display Name
                </label>
                <Input id="setting-shopName" {...register('shopName')} />
              </div>

              <div>
                <label
                  htmlFor="setting-phone"
                  className="mb-1.5 block text-sm font-medium text-ink"
                >
                  Primary Phone (10 digits)
                </label>
                <Input id="setting-phone" {...register('phone')} placeholder="8000877000" />
              </div>

              <div>
                <label
                  htmlFor="setting-secondaryPhone"
                  className="mb-1.5 block text-sm font-medium text-ink"
                >
                  Secondary Phone (Optional)
                </label>
                <Input
                  id="setting-secondaryPhone"
                  {...register('secondaryPhone')}
                  placeholder="Optional"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-whatsapp"
                  className="mb-1.5 block text-sm font-medium text-ink"
                >
                  WhatsApp Number (10 digits)
                </label>
                <Input
                  id="setting-whatsapp"
                  {...register('whatsapp')}
                  placeholder="8000877000"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-email"
                  className="mb-1.5 block text-sm font-medium text-ink"
                >
                  Email
                </label>
                <Input id="setting-email" type="email" {...register('email')} />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="setting-responseTimeMessage"
                  className="mb-1.5 block text-sm font-medium text-ink"
                >
                  Optional Response-Time Message
                </label>
                <Input
                  id="setting-responseTimeMessage"
                  {...register('responseTimeMessage')}
                  placeholder="e.g. Our showroom team responds during working hours."
                />
              </div>
            </div>
          </Card>

          {/* Showroom Information */}
          <Card className="flex flex-col p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-2.5 border-b border-border pb-3.5">
              <Store className="h-5 w-5 shrink-0 text-[#2563EB]" aria-hidden="true" />
              <div>
                <h2 className="font-display text-xl font-bold uppercase tracking-tight text-ink">
                  Showroom Information
                </h2>
                <p className="text-xs text-muted">
                  Physical showroom address and daily operating hours.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="setting-address"
                  className="mb-1.5 block text-sm font-medium text-ink"
                >
                  Showroom Address
                </label>
                <Textarea
                  id="setting-address"
                  {...register('address')}
                  className="min-h-[96px]"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-openingTime"
                  className="mb-1.5 block text-sm font-medium text-ink"
                >
                  Opening Time
                </label>
                <Input
                  id="setting-openingTime"
                  {...register('openingTime')}
                  placeholder="10:00 AM"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-closingTime"
                  className="mb-1.5 block text-sm font-medium text-ink"
                >
                  Closing Time
                </label>
                <Input
                  id="setting-closingTime"
                  {...register('closingTime')}
                  placeholder="8:00 PM"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-weeklyOffDays"
                  className="mb-1.5 block text-sm font-medium text-ink"
                >
                  Weekly Off / Note
                </label>
                <Input
                  id="setting-weeklyOffDays"
                  {...register('weeklyOffDays')}
                  placeholder="None — Open All 7 Days"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-hours"
                  className="mb-1.5 block text-sm font-medium text-ink"
                >
                  Display Hours Summary
                </label>
                <Input id="setting-hours" {...register('hours')} />
              </div>
            </div>
          </Card>
        </div>

        {/* Row 2: Google Maps & Location */}
        <Card className="p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2.5 border-b border-border pb-3.5">
            <MapPin className="h-5 w-5 shrink-0 text-[#2563EB]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-xl font-bold uppercase tracking-tight text-ink">
                Google Maps & Location
              </h2>
              <p className="text-xs text-muted">
                Directions link and embedded showroom map displayed on the Contact page.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="setting-mapLink"
                    className="block text-sm font-medium text-ink"
                  >
                    Google Maps Directions URL
                  </label>
                  {hasValidMapLink && (
                    <a
                      href={mapLinkValue.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
                    >
                      Test Link
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
                <Input
                  id="setting-mapLink"
                  type="url"
                  {...register('mapLink')}
                  placeholder="https://maps.app.goo.gl/..."
                />
              </div>

              <div>
                <label
                  htmlFor="setting-mapEmbedUrl"
                  className="mb-1.5 block text-sm font-medium text-ink"
                >
                  Google Maps Embed Iframe URL
                </label>
                <Input
                  id="setting-mapEmbedUrl"
                  type="url"
                  {...register('mapEmbedUrl')}
                  placeholder="https://www.google.com/maps/embed?pb=..."
                />
                <p className="mt-1.5 text-xs text-muted">
                  Paste the embed URL from Google Maps &ldquo;Share &rarr; Embed a map&rdquo; to show an interactive preview.
                </p>
              </div>
            </div>

            <div className="lg:col-span-5">
              <p className="mb-1.5 text-sm font-medium text-ink">Map Preview</p>
              {hasValidMapEmbed ? (
                <div className="overflow-hidden rounded-btn border border-border bg-canvas">
                  <iframe
                    title="Showroom Google Maps Preview"
                    src={mapEmbedUrlValue.trim()}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-52 w-full border-0"
                  />
                </div>
              ) : (
                <div className="flex h-52 flex-col items-center justify-center rounded-btn border border-dashed border-border bg-canvas p-5 text-center">
                  <MapPin className="h-6 w-6 text-muted" aria-hidden="true" />
                  <p className="mt-2 text-sm font-medium text-ink">
                    {mapEmbedUrlValue?.trim()
                      ? 'Invalid embed URL'
                      : 'No map preview available'}
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-muted">
                    {mapEmbedUrlValue?.trim()
                      ? 'Enter a valid http:// or https:// Google Maps embed URL to render the preview.'
                      : 'Add a Google Maps Embed Iframe URL to preview the showroom location here.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Row 3: Contact & WhatsApp Controls */}
        <Card className="p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2.5 border-b border-border pb-3.5">
            <MessageSquare className="h-5 w-5 shrink-0 text-[#2563EB]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-xl font-bold uppercase tracking-tight text-ink">
                Contact & WhatsApp Controls
              </h2>
              <p className="text-xs text-muted">
                Manage public lead capture widgets and Contact page visibility options.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {CONTACT_TOGGLES.map(({ field, label, description }) => (
              <label
                key={field}
                className="flex cursor-pointer items-start gap-3 rounded-btn border border-border bg-canvas/50 p-3.5 transition-colors hover:border-ink/30 hover:bg-canvas"
              >
                <input
                  type="checkbox"
                  {...register(field)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-[#2563EB]"
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium text-ink">{label}</span>
                  <span className="block text-xs text-muted">{description}</span>
                </span>
              </label>
            ))}
          </div>
        </Card>

        {/* Row 4: Notification Settings + Security & System Settings */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Notification Settings */}
          <Card className="flex flex-col p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-2.5 border-b border-border pb-3.5">
              <Bell className="h-5 w-5 shrink-0 text-[#2563EB]" aria-hidden="true" />
              <div>
                <h2 className="font-display text-xl font-bold uppercase tracking-tight text-ink">
                  Notification Settings
                </h2>
                <p className="text-xs text-muted">
                  Control real-time admin alert sounds and enquiry digest flags.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <label className="flex cursor-pointer items-start gap-3 rounded-btn border border-border bg-canvas/50 p-3.5 transition-colors hover:border-ink/30 hover:bg-canvas">
                <input
                  type="checkbox"
                  {...register('soundEnabled')}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-[#2563EB]"
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium text-ink">
                    Real-time dashboard alert sound
                  </span>
                  <span className="block text-xs text-muted">
                    Play a subtle chime in the admin portal when a new enquiry arrives.
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-btn border border-border bg-canvas/50 p-3.5 transition-colors hover:border-ink/30 hover:bg-canvas">
                <input
                  type="checkbox"
                  {...register('emailOnEnquiry')}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-[#2563EB]"
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium text-ink">
                    Flag enquiries for email digest
                  </span>
                  <span className="block text-xs text-muted">
                    Mark incoming customer enquiries for periodic email digest summaries.
                  </span>
                </span>
              </label>
            </div>
          </Card>

          {/* Security & System Settings */}
          <Card className="flex flex-col p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-2.5 border-b border-border pb-3.5">
              <ShieldCheck className="h-5 w-5 shrink-0 text-[#2563EB]" aria-hidden="true" />
              <div>
                <h2 className="font-display text-xl font-bold uppercase tracking-tight text-ink">
                  Security & System Settings
                </h2>
                <p className="text-xs text-muted">
                  Configure brute-force login protection thresholds for admin accounts.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="setting-maxLoginAttempts"
                  className="mb-1.5 block text-sm font-medium text-ink"
                >
                  Max Failed Login Attempts
                </label>
                <Input
                  id="setting-maxLoginAttempts"
                  type="number"
                  min={3}
                  max={15}
                  {...register('maxLoginAttempts')}
                />
                <p className="mt-1.5 text-xs text-muted">Allowed range: 3 to 15 attempts</p>
              </div>

              <div>
                <label
                  htmlFor="setting-lockMinutes"
                  className="mb-1.5 block text-sm font-medium text-ink"
                >
                  Lockout Duration (Minutes)
                </label>
                <Input
                  id="setting-lockMinutes"
                  type="number"
                  min={5}
                  max={60}
                  {...register('lockMinutes')}
                />
                <p className="mt-1.5 text-xs text-muted">Allowed range: 5 to 60 minutes</p>
              </div>
            </div>

            {canManageRoles && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-btn border border-border bg-canvas/60 p-3.5">
                <div>
                  <p className="text-sm font-semibold text-ink">Roles &amp; Permissions Matrix</p>
                  <p className="text-xs text-muted">
                    Configure custom showroom roles and granular module permissions.
                  </p>
                </div>
                <Button asChild size="sm" variant="outline">
                  <Link to="/admin/settings/roles">Manage Roles &amp; Permissions</Link>
                </Button>
              </div>
            )}
          </Card>
        </div>

        {/* Row 5: Website Maintenance Mode */}
        {(canEnableMaintenance || canDisableMaintenance || canEditMaintenanceMsg) && (
          <Card className="space-y-4 border-amber-300/60 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3.5">
              <div className="flex items-center gap-2.5">
                <Wrench className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-xl font-bold uppercase tracking-tight text-ink">
                    Website Maintenance Mode
                  </h2>
                  <p className="text-xs text-muted">
                    Temporarily pause public showroom browsing and public APIs while displaying a maintenance notice. Admin portal remains accessible.
                  </p>
                </div>
              </div>
              <Badge variant={maintenanceEnabled ? 'warning' : 'available'}>
                {maintenanceEnabled ? 'Maintenance Mode Active' : 'Public Site Online'}
              </Badge>
            </div>

            <div className="grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <label className="flex cursor-pointer items-start gap-3 rounded-btn border border-border bg-canvas/60 p-4">
                  <input
                    type="checkbox"
                    checked={maintenanceEnabled}
                    disabled={
                      maintenanceEnabled ? !canDisableMaintenance : !canEnableMaintenance
                    }
                    onChange={(e) => setMaintenanceEnabled(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#E5391F]"
                  />
                  <div>
                    <span className="block text-sm font-semibold text-ink">
                      {maintenanceEnabled
                        ? 'Maintenance Mode Enabled'
                        : 'Enable Maintenance Mode'}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">
                      Super Admin (and roles with maintenance.bypass) can still preview the live site.
                    </span>
                  </div>
                </label>
              </div>

              <div className="space-y-2 lg:col-span-7">
                <label
                  htmlFor="maintenance-custom-message"
                  className="block text-xs font-semibold text-ink"
                >
                  Custom Maintenance Banner Message
                </label>
                <Textarea
                  id="maintenance-custom-message"
                  rows={3}
                  disabled={!canEditMaintenanceMsg}
                  value={maintenanceMessage}
                  onChange={(e) => setMaintenanceMessage(e.target.value)}
                  placeholder="Enter message shown to visitors during maintenance..."
                />
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="dark"
                    disabled={maintenanceMut.isPending}
                    onClick={() =>
                      maintenanceMut.mutate({
                        enabled: maintenanceEnabled,
                        message: maintenanceMessage.trim(),
                      })
                    }
                  >
                    {maintenanceMut.isPending
                      ? 'Applying...'
                      : maintenanceEnabled
                      ? 'Apply Maintenance Mode'
                      : 'Save Maintenance Settings'}
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* Save Settings Action Bar */}
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2 text-xs text-muted">
            {isDirty ? (
              <span className="font-medium text-[#B45309]">
                You have unsaved changes. Save before leaving this page.
              </span>
            ) : (
              <span>All dealership settings are up to date.</span>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center">
            {isDirty && (
              <Button
                type="button"
                variant="outline"
                disabled={updateMut.isPending}
                onClick={() => reset()}
                className="w-full sm:w-auto"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Discard Changes
              </Button>
            )}
            <Button
              type="submit"
              disabled={updateMut.isPending}
              variant="dark"
              className="w-full sm:w-auto"
            >
              {updateMut.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              Save Settings
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
