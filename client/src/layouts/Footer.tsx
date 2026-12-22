import { Link } from 'react-router-dom';
import { Clock, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import { OFFICIAL_BUSINESS_INFO, resolveBusinessContact } from '@/constants/businessInfo';
import {
  buildWhatsAppUrl,
  formatDisplayIndianPhone,
  formatTelHref,
} from '@/utils/formatters';
import { publicService } from '@/services/publicService';
import type { WebsiteSettings } from '@/types';

interface FooterProps {
  settings?: WebsiteSettings;
}

export function Footer({ settings }: FooterProps) {
  if (settings?.sectionVisibility?.footerSection === false) {
    return null;
  }

  const contact = resolveBusinessContact(settings);
  const year = new Date().getFullYear();

  const waUrl = contact.whatsappEnabled
    ? buildWhatsAppUrl(contact.whatsapp, OFFICIAL_BUSINESS_INFO.generalWhatsappMessage)
    : '';

  return (
    <footer className="border-t border-white/10 bg-charcoal text-white">
      <div className="mx-auto grid max-w-container gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-4">
          <BrandLogo
            variant="light"
            logoUrl={settings?.logo?.url}
            shopName={contact.shopName}
            mode={settings?.logoDisplayMode || 'both'}
            showLogo={settings?.sectionVisibility?.headerLogo ?? true}
            showWordmark={settings?.sectionVisibility?.headerWordmark ?? true}
          />
          <p className="text-sm leading-relaxed text-white/75">
            New &amp; Used Motorcycle &amp; Scooter Dealership in Katargam, Surat, operating since 1996. Explore stock online and complete your purchase in person at our showroom.
          </p>
        </div>

        <div>
          <h2 className="font-display text-lg font-bold uppercase tracking-wider text-white">
            Showroom Links
          </h2>
          <ul className="mt-4 space-y-2 text-sm text-white/75">
            <li>
              <Link to="/" className="inline-flex min-h-[36px] items-center hover:text-white">
                Home
              </Link>
            </li>
            <li>
              <Link to="/vehicles" className="inline-flex min-h-[36px] items-center hover:text-white">
                Explore Two-Wheelers
              </Link>
            </li>
            <li>
              <Link to="/compare" className="inline-flex min-h-[36px] items-center hover:text-white">
                Compare Vehicles
              </Link>
            </li>
            <li>
              <Link to="/about" className="inline-flex min-h-[36px] items-center hover:text-white">
                About Us
              </Link>
            </li>
            <li>
              <Link to="/contact" className="inline-flex min-h-[36px] items-center hover:text-white">
                Contact &amp; Location
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="font-display text-lg font-bold uppercase tracking-wider text-white">
            Contact Details
          </h2>
          <ul className="mt-4 space-y-3 text-sm text-white/75">
            <li className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span>{contact.address}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <a href={formatTelHref(contact.phone)} className="tabular-nums hover:text-white">
                {formatDisplayIndianPhone(contact.phone)}
              </a>
            </li>
            {contact.email && (
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <a href={`mailto:${contact.email}`} className="hover:text-white">
                  {contact.email}
                </a>
              </li>
            )}
            <li className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span>{contact.hours}</span>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="font-display text-lg font-bold uppercase tracking-wider text-white">
            Connect With Us
          </h2>
          <div className="mt-4 flex flex-col gap-2.5">
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  publicService.trackWhatsAppClick({
                    pageUrl: window.location.href,
                    pageType: 'other',
                    clickSource: 'other',
                  })
                }
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-btn bg-[#16A34A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#15803D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-charcoal"
              >
                <WhatsAppIcon className="h-4 w-4 shrink-0" />
                WhatsApp Showroom
              </a>
            )}
            <a
              href={contact.mapLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-btn border border-white/20 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Open in Google Maps
            </a>
          </div>
          <p className="mt-4 text-xs text-white/55">
            No online payments or deposits. Inspect and deal directly at Katargam, Surat.
          </p>
        </div>
      </div>

      <div className="border-t border-white/10 bg-ink">
        <div className="mx-auto flex max-w-container flex-col items-center justify-between gap-2 px-4 pb-20 pt-4 text-xs text-white/60 sm:flex-row sm:px-6 sm:pb-4 sm:pr-44">
          <p>
            © {year} {contact.shopName}. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <Link to="/admin/login" className="hover:text-white">
              Staff Portal
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
