import { Phone, Send } from 'lucide-react';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import { buildWhatsAppUrl, formatTelHref } from '@/utils/formatters';
import { publicService } from '@/services/publicService';

interface MobileActionBarProps {
  phone?: string;
  whatsapp?: string;
  whatsappEnabled?: boolean;
  vehicleId: string;
  vehicleLabel: string;
  isReserved?: boolean;
  onEnquireClick: () => void;
}

export function MobileActionBar({
  phone,
  whatsapp,
  whatsappEnabled = true,
  vehicleId,
  vehicleLabel,
  isReserved = false,
  onEnquireClick,
}: MobileActionBarProps) {
  const waMessage = isReserved
    ? `Hello SHREE SHAYONA AUTO POINT, I saw ${vehicleLabel} is marked Reserved. Please let me know if it becomes available.\n\nVehicle link: ${window.location.href}`
    : `Hello SHREE SHAYONA AUTO POINT, I am interested in ${vehicleLabel}. Please share more details and the final price.\n\nVehicle link: ${window.location.href}`;

  const waUrl = whatsappEnabled && whatsapp ? buildWhatsAppUrl(whatsapp, waMessage) : '';

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] pt-2.5 shadow-card-hover backdrop-blur-sm lg:hidden">
      <div className="flex gap-2">
        {phone && (
          <a
            href={formatTelHref(phone)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-btn border border-border bg-canvas px-2 text-xs font-semibold text-ink"
          >
            <Phone className="h-4 w-4 text-ink" aria-hidden="true" />
            <span>Call</span>
          </a>
        )}
        {waUrl && (
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              publicService.trackWhatsAppClick({
                vehicleId,
                pageUrl: window.location.href,
                pageType: 'vehicle_detail',
                clickSource: 'vehicle_detail',
              })
            }
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-btn bg-[#16A34A] px-2 text-xs font-semibold text-white"
          >
            <WhatsAppIcon className="h-4 w-4 shrink-0" />
            <span>WhatsApp</span>
          </a>
        )}
        <button
          type="button"
          onClick={onEnquireClick}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-btn bg-accent px-2 text-xs font-semibold text-white"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>Enquire</span>
        </button>
      </div>
    </div>
  );
}
