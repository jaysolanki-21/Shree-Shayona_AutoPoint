import { useLocation } from 'react-router-dom';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import { OFFICIAL_BUSINESS_INFO, resolveBusinessContact } from '@/constants/businessInfo';
import { buildWhatsAppUrl } from '@/utils/formatters';
import { publicService } from '@/services/publicService';
import { useAppSelector } from '@/store';
import { cn } from '@/utils/cn';
import type { EnquiryPageType, WebsiteSettings } from '@/types';

interface WhatsAppFloatProps {
  settings?: WebsiteSettings;
}

const inferPageType = (pathname: string): EnquiryPageType => {
  if (pathname === '/') return 'home';
  if (pathname === '/vehicles' || pathname === '/inventory') return 'inventory';
  if (pathname.startsWith('/vehicles/')) return 'vehicle_detail';
  if (pathname === '/contact') return 'contact';
  return 'other';
};

export function WhatsAppFloat({ settings }: WhatsAppFloatProps) {
  const { pathname } = useLocation();
  const compareCount = useAppSelector((state) => state.compare.ids.length);
  const contact = resolveBusinessContact(settings);

  if (
    !contact.whatsappEnabled ||
    !contact.floatingWhatsappEnabled ||
    !contact.whatsapp
  ) {
    return null;
  }

  const href = buildWhatsAppUrl(
    contact.whatsapp,
    OFFICIAL_BUSINESS_INFO.generalWhatsappMessage
  );

  if (!href) return null;

  const handleClick = () => {
    publicService.trackWhatsAppClick({
      pageUrl: window.location.href,
      pageType: inferPageType(pathname),
      clickSource: 'floating_button',
    });
  };

  return (
    <div
      className={cn(
        'group fixed right-5 z-40 transition-all duration-150',
        compareCount > 0 && (pathname === '/vehicles' || pathname === '/inventory')
          ? 'bottom-24 sm:bottom-20'
          : 'bottom-5'
      )}
    >
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full right-0 mb-2 hidden whitespace-nowrap rounded-btn bg-charcoal px-3 py-1.5 text-xs font-medium text-white opacity-0 shadow-card transition-opacity duration-150 group-hover:opacity-100 md:block"
      >
        Chat with us on WhatsApp
      </span>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleClick}
        aria-label="Chat with us on WhatsApp"
        className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#16A34A] px-4 py-3 text-sm font-semibold text-white shadow-card-hover transition-all duration-150 ease-out hover:-translate-y-0.5 hover:bg-[#15803D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      >
        <WhatsAppIcon className="h-5 w-5 shrink-0" />
        <span className="hidden sm:inline">WhatsApp</span>
      </a>
    </div>
  );
}
