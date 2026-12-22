import { Clock, ExternalLink, Mail, MapPin, Phone, PhoneCall } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { SeoHead } from '@/components/common/SeoHead';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import { EnquiryForm } from '@/features/contact/EnquiryForm';
import { OFFICIAL_BUSINESS_INFO, resolveBusinessContact } from '@/constants/businessInfo';
import { usePublicSettings } from '@/hooks/usePublicData';
import { publicService } from '@/services/publicService';
import { useAppDispatch } from '@/store';
import { setCallbackDialogOpen } from '@/store/uiSlice';
import {
  buildWhatsAppUrl,
  formatDisplayIndianPhone,
  formatTelHref,
} from '@/utils/formatters';

export function ContactPage() {
  const { data: settings } = usePublicSettings();
  const dispatch = useAppDispatch();

  const contact = resolveBusinessContact(settings);
  const {
    shopName,
    businessType,
    phone,
    secondaryPhone,
    whatsapp,
    whatsappEnabled,
    callbackEnabled,
    email,
    address,
    dailySchedule,
    showContactPageHours: showHours,
    showContactPageMap: showMap,
  } = contact;

  const waUrl = whatsappEnabled
    ? buildWhatsAppUrl(whatsapp, OFFICIAL_BUSINESS_INFO.generalWhatsappMessage)
    : '';

  return (
    <div>
      <SeoHead
        title={`Contact & Showroom Location | ${shopName}`}
        description={`Contact ${shopName} in Katargam, Surat. View business hours, showroom location, call or enquire online.`}
        canonicalPath="/contact"
      />

      <section className="bg-charcoal text-white">
        <div className="mx-auto max-w-container px-4 py-14 sm:px-6">
          <p className="section-label">Get In Touch</p>
          <h1 className="mt-2 font-display text-4xl font-bold uppercase tracking-tight text-white sm:text-5xl">
            Contact & Showroom Location
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-white/75 sm:text-base">
            Visit us in Katargam, Surat for test rides and direct dealing, call our desk, or send an enquiry below without creating an account.
          </p>
        </div>
      </section>

      <section data-reveal="up" className="mx-auto max-w-container px-4 py-12 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-5">
            <Card className="p-6">
              <h2 className="font-display text-2xl font-bold uppercase tracking-tight text-ink">
                {shopName}
              </h2>
              <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-muted">
                {businessType}
              </p>

              <ul className="mt-5 space-y-4 text-sm text-ink">
                <li className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Address</p>
                    <p className="text-muted">{address}</p>
                  </div>
                </li>
                {phone && (
                  <li className="flex items-start gap-3">
                    <Phone className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">Mobile Number</p>
                      <a
                        href={formatTelHref(phone)}
                        className="tabular-nums text-muted hover:text-accent"
                      >
                        {formatDisplayIndianPhone(phone)}
                      </a>
                      {secondaryPhone && (
                        <p className="mt-0.5">
                          <a
                            href={formatTelHref(secondaryPhone)}
                            className="tabular-nums text-xs text-muted hover:text-accent"
                          >
                            Alt: {formatDisplayIndianPhone(secondaryPhone)}
                          </a>
                        </p>
                      )}
                    </div>
                  </li>
                )}
                {whatsappEnabled && (
                  <li className="flex items-start gap-3">
                    <WhatsAppIcon className="mt-0.5 h-5 w-5 shrink-0 text-status-available" />
                    <div>
                      <p className="font-semibold">WhatsApp</p>
                      <span className="tabular-nums text-muted">
                        {formatDisplayIndianPhone(whatsapp)}
                      </span>
                    </div>
                  </li>
                )}
                {email && (
                  <li className="flex items-start gap-3">
                    <Mail className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">Email</p>
                      <a href={`mailto:${email}`} className="text-muted hover:text-accent">
                        {email}
                      </a>
                    </div>
                  </li>
                )}
                {showHours && (
                  <li className="flex items-start gap-3">
                    <Clock className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                    <div className="w-full">
                      <p className="font-semibold">Business Hours (Open Every Day)</p>
                      <dl className="mt-1.5 space-y-1 text-xs text-muted">
                        {dailySchedule.map((item) => (
                          <div key={item.day} className="flex justify-between gap-4">
                            <dt className="font-medium text-ink/80">{item.day}</dt>
                            <dd className="tabular-nums">{item.hours}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </li>
                )}
              </ul>

              <div className="mt-6 flex flex-wrap gap-2.5">
                {phone && (
                  <Button asChild variant="dark" className="flex-1">
                    <a href={formatTelHref(phone)}>
                      <Phone className="h-4 w-4" aria-hidden="true" />
                      Call Now
                    </a>
                  </Button>
                )}
                {waUrl && (
                  <Button asChild variant="whatsapp" className="flex-1">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        publicService.trackWhatsAppClick({
                          pageUrl: window.location.href,
                          pageType: 'contact',
                          clickSource: 'contact_page',
                        })
                      }
                    >
                      <WhatsAppIcon className="h-4 w-4 shrink-0" />
                      WhatsApp
                    </a>
                  </Button>
                )}
              </div>

              <div className="mt-3 flex flex-col gap-2">
                {contact.mapLink && (
                  <Button asChild variant="outline" className="w-full">
                    <a href={contact.mapLink} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-4 w-4 text-accent" aria-hidden="true" />
                      Get Directions
                    </a>
                  </Button>
                )}
                {callbackEnabled && (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => dispatch(setCallbackDialogOpen(true))}
                  >
                    <PhoneCall className="h-4 w-4 text-accent" aria-hidden="true" />
                    Request a Callback
                  </Button>
                )}
              </div>
            </Card>

            {showMap && (
              <Card className="overflow-hidden">
                {contact.mapEmbedUrl ? (
                  <iframe
                    title={`${shopName} Katargam Location Map`}
                    src={contact.mapEmbedUrl}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-64 w-full border-0"
                  />
                ) : (
                  <div className="bg-canvas p-6 text-center">
                    <MapPin className="mx-auto h-6 w-6 text-accent" aria-hidden="true" />
                    <p className="mt-2 text-sm font-semibold text-ink">{address}</p>
                    <p className="mt-1 text-xs text-muted">
                      Interactive map preview will appear once configured by the showroom administrator.
                    </p>
                  </div>
                )}
              </Card>
            )}
          </div>

          <div className="lg:col-span-7">
            <Card className="p-6 sm:p-8">
              <h2 className="font-display text-2xl font-bold uppercase tracking-tight text-ink">
                Send Us An Enquiry
              </h2>
              <p className="mt-1 text-sm text-muted">
                {settings?.responseTimeMessage
                  ? settings.responseTimeMessage
                  : 'Looking for a specific motorcycle or scooter, or planning a showroom visit? Send your details below.'}
              </p>

              <div className="mt-6">
                <EnquiryForm
                  type="contact"
                  pageType="contact"
                  showSubject
                  shopPhone={phone}
                  shopWhatsapp={whatsapp}
                  whatsappEnabled={whatsappEnabled}
                  submitLabel="Submit Enquiry"
                />
              </div>
            </Card>
          </div>
        </div>
      </section>
    </div>
  );
}
