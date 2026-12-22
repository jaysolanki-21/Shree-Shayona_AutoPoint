import { Link, Outlet, useMatch } from 'react-router-dom';
import { Clock, MapPin, Phone, ShieldAlert, Wrench } from 'lucide-react';
import { Header } from './Header';
import { Footer } from './Footer';
import { BrandLogo } from '@/components/common/BrandLogo';
import { RouteStage } from '@/components/common/PageTransition';
import { WhatsAppFloat } from '@/components/common/WhatsAppFloat';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import { Button } from '@/components/ui/Button';
import { CallbackModal } from '@/features/contact/CallbackModal';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { usePublicSettings } from '@/hooks/usePublicData';
import { OFFICIAL_BUSINESS_INFO, resolveBusinessContact } from '@/constants/businessInfo';
import { buildWhatsAppUrl, formatDisplayIndianPhone, formatTelHref } from '@/utils/formatters';

export function PublicLayout() {
  const { data: settings } = usePublicSettings();
  const { user, hasPermission } = useAdminAuth();
  const isVehicleDetail = Boolean(useMatch('/vehicles/:slug'));

  const activeTheme = settings?.theme || 'default_red';
  const maintenance = settings?.maintenanceMode;
  const isMaintenanceActive = Boolean(maintenance?.enabled);
  const canBypassMaintenance =
    user?.role === 'super_admin' || hasPermission('maintenance.bypass');

  const contact = resolveBusinessContact(settings);

  if (isMaintenanceActive && !canBypassMaintenance) {
    const waUrl = contact.whatsappEnabled
      ? buildWhatsAppUrl(contact.whatsapp, OFFICIAL_BUSINESS_INFO.generalWhatsappMessage)
      : '';

    return (
      <div
        data-theme={activeTheme}
        className="ssap-themed-public flex min-h-screen flex-col items-center justify-center bg-charcoal px-4 py-12 text-white"
      >
        <div className="w-full max-w-xl rounded-card border border-white/15 bg-ink p-8 text-center shadow-card-hover sm:p-10">
          <div className="flex justify-center">
            <BrandLogo
              variant="light"
              logoUrl={settings?.logo?.url}
              shopName={contact.shopName}
              mode={settings?.logoDisplayMode || 'both'}
              showLogo={settings?.sectionVisibility?.headerLogo ?? true}
              showWordmark={settings?.sectionVisibility?.headerWordmark ?? true}
              disableLink
            />
          </div>

          <div className="mx-auto mt-6 flex h-14 w-14 items-center justify-center rounded-full border border-accent/30 bg-accent/15 text-accent">
            <Wrench className="h-7 w-7" aria-hidden="true" />
          </div>

          <h1 className="mt-5 font-display text-3xl font-bold uppercase tracking-wide text-white sm:text-4xl">
            Website Under Scheduled Maintenance
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-white/80 sm:text-base">
            {maintenance?.message?.trim() ||
              'Our digital showroom is currently undergoing scheduled maintenance. Please call or WhatsApp our showroom directly for live two-wheeler availability.'}
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg">
              <a href={formatTelHref(contact.phone)}>
                <Phone className="h-4 w-4" aria-hidden="true" />
                Call {formatDisplayIndianPhone(contact.phone)}
              </a>
            </Button>
            {waUrl && (
              <Button asChild variant="whatsapp" size="lg">
                <a href={waUrl} target="_blank" rel="noopener noreferrer">
                  <WhatsAppIcon className="h-4 w-4" />
                  WhatsApp Showroom
                </a>
              </Button>
            )}
          </div>

          <div className="mt-7 space-y-2 border-t border-white/10 pt-5 text-xs text-white/65">
            <p className="flex items-center justify-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span>{contact.address}</span>
            </p>
            <p className="flex items-center justify-center gap-1.5">
              <Clock className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span>{contact.hours}</span>
            </p>
          </div>

          <div className="mt-5">
            <Link
              to="/admin/login"
              className="text-xs font-medium text-white/50 underline-offset-4 hover:text-white hover:underline"
            >
              Authorized Admin / Staff Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-theme={activeTheme}
      className="ssap-themed-public flex min-h-screen flex-col bg-canvas text-ink"
    >
      {isMaintenanceActive && canBypassMaintenance && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-500 px-4 py-1.5 text-xs font-semibold text-charcoal sm:px-6">
          <span className="inline-flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            Maintenance Mode is active — you are previewing the public site via authorized bypass access.
          </span>
          <Link to="/admin/settings" className="underline hover:opacity-80">
            Manage in Settings
          </Link>
        </div>
      )}
      <Header settings={settings} />
      <main className="flex-1">
        <RouteStage>
          <Outlet />
        </RouteStage>
      </main>
      <Footer settings={settings} />
      {!isVehicleDetail && <WhatsAppFloat settings={settings} />}
      <CallbackModal />
    </div>
  );
}
