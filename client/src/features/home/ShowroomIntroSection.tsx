import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Clock, ExternalLink, MapPin, Phone, PhoneCall } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import { OFFICIAL_BUSINESS_INFO, resolveBusinessContact } from '@/constants/businessInfo';
import { useAppDispatch } from '@/store';
import { setCallbackDialogOpen } from '@/store/uiSlice';
import {
  buildWhatsAppUrl,
  formatDisplayIndianPhone,
  formatTelHref,
} from '@/utils/formatters';
import { getOptimizedImageUrl } from '@/utils/imagekit';
import type { WebsiteSettings } from '@/types';

interface ShowroomIntroSectionProps {
  settings?: WebsiteSettings;
}

export function ShowroomIntroSection({ settings }: ShowroomIntroSectionProps) {
  const dispatch = useAppDispatch();
  const contact = resolveBusinessContact(settings);

  const rawHeading = settings?.aboutContent?.heading?.trim() || '';
  const aboutHeading =
    rawHeading && rawHeading !== 'Decades of Honest Two-Wheeler Dealing in Katargam'
      ? rawHeading
      : 'Decades of Neighbourhood Two-Wheeler Dealing in Katargam';

  const rawBody = settings?.aboutContent?.body?.trim() || '';
  const isLegacyBody = /physically inspected at our showroom|clear RTO transfer support/i.test(
    rawBody
  );
  const aboutBody =
    rawBody && !isLegacyBody
      ? rawBody
      : 'Shree Shayona Auto Point has served Surat riders since 1996. Whether you are looking for a new two-wheeler or a dependable second-hand motorcycle or scooter, explore available options online and visit us to discuss pricing and paperwork in person.';

  const establishedYear = settings?.aboutContent?.establishedYear || 1996;
  const showroomImages = (settings?.aboutContent?.images || []).filter((img) => Boolean(img.url));
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [photoFailed, setPhotoFailed] = useState<Record<number, boolean>>({});
  const currentPhoto = showroomImages[activePhotoIndex];
  const showAbout = settings?.sectionVisibility?.aboutSection !== false;
  const showContact = settings?.sectionVisibility?.contactSection !== false;

  if (!showAbout && !showContact) {
    return null;
  }

  return (
    <>
      {/* Part A: Photo-led Split About & Showroom Section */}
      {showAbout && (
      <section data-reveal="up" className="border-t border-border bg-surface">
        <div className="mx-auto grid max-w-container items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            {currentPhoto?.url && !photoFailed[activePhotoIndex] ? (
              <div className="space-y-3">
                <div className="aspect-[16/10] w-full overflow-hidden rounded-card border border-border bg-canvas shadow-card">
                  <img
                    src={getOptimizedImageUrl(currentPhoto.url, { width: 960 })}
                    alt={`${contact.shopName} Katargam showroom`}
                    loading="lazy"
                    decoding="async"
                    onError={() =>
                      setPhotoFailed((prev) => ({ ...prev, [activePhotoIndex]: true }))
                    }
                    className="h-full w-full object-cover"
                  />
                </div>
                {showroomImages.length > 1 && (
                  <div className="flex gap-2.5 overflow-x-auto pb-1">
                    {showroomImages.map((img, idx) => (
                      <button
                        key={`${img.url}-${idx}`}
                        type="button"
                        onClick={() => setActivePhotoIndex(idx)}
                        aria-label={`View showroom photo ${idx + 1}`}
                        className={`h-16 w-24 shrink-0 overflow-hidden rounded-btn border transition-colors ${
                          idx === activePhotoIndex
                            ? 'border-accent ring-2 ring-accent/30'
                            : 'border-border opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={getOptimizedImageUrl(img.url, { width: 240 })}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="relative overflow-hidden rounded-card border border-white/10 bg-charcoal p-8 text-white shadow-card sm:p-10">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom_right,rgba(229,57,31,0.16),transparent_55%)]"
                />
                <div className="relative space-y-6">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-btn bg-accent/15 text-accent">
                    <Building2 className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
                      Operating Since {establishedYear}
                    </p>
                    <p className="mt-2 font-display text-3xl font-bold uppercase tracking-tight text-white sm:text-4xl">
                      {contact.shopName}
                    </p>
                    <p className="mt-2 text-sm text-white/75">
                      Sardar Complex · Katargam · Surat, Gujarat
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-4 border-t border-white/10 pt-5 text-xs text-white/80">
                    <div>
                      <p className="font-semibold text-white">Vehicles</p>
                      <p className="mt-0.5 text-white/70">New &amp; Second-Hand Two-Wheelers</p>
                    </div>
                    <div>
                      <p className="font-semibold text-white">Showroom Hours</p>
                      <p className="mt-0.5 text-white/70">All 7 Days · 10 AM – 8 PM</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-6">
            <p className="section-label">About Our Dealership</p>
            <h2 className="section-heading mt-1">{aboutHeading}</h2>
            <p className="mt-4 text-base leading-relaxed text-muted">{aboutBody}</p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild variant="dark">
                <Link to="/about">Read Our Story</Link>
              </Button>
              {contact.callbackEnabled && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => dispatch(setCallbackDialogOpen(true))}
                >
                  <PhoneCall className="h-4 w-4 text-accent" aria-hidden="true" />
                  Request a Callback
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Part B: Visit Showroom & Embedded Map */}
      {showContact && (
      <section data-reveal="up" className="border-t border-border bg-canvas">
        <div className="mx-auto grid max-w-container gap-8 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-stretch">
          <div className="flex flex-col justify-between rounded-card border border-border bg-surface p-6 shadow-card lg:col-span-5">
            <div>
              <p className="section-label">Katargam Showroom</p>
              <h2 className="mt-1 font-display text-3xl font-bold uppercase tracking-tight text-ink">
                Visit Our Showroom
              </h2>

              <ul className="mt-5 space-y-4 text-sm text-ink">
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>{contact.address}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>{contact.hours}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <a
                    href={formatTelHref(contact.phone)}
                    className="tabular-nums font-semibold hover:text-accent"
                  >
                    {formatDisplayIndianPhone(contact.phone)}
                  </a>
                </li>
              </ul>
            </div>

            <div className="mt-6 flex flex-wrap gap-2.5">
              <Button asChild variant="dark" className="flex-1">
                <a href={formatTelHref(contact.phone)}>
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  Call Now
                </a>
              </Button>
              {contact.whatsappEnabled && (
                <Button asChild variant="whatsapp" className="flex-1">
                  <a
                    href={buildWhatsAppUrl(
                      contact.whatsapp,
                      OFFICIAL_BUSINESS_INFO.generalWhatsappMessage
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <WhatsAppIcon className="h-4 w-4 shrink-0" />
                    WhatsApp
                  </a>
                </Button>
              )}
              <Button asChild variant="outline" className="w-full">
                <a href={contact.mapLink} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4 text-accent" aria-hidden="true" />
                  Open Directions in Google Maps
                </a>
              </Button>
            </div>
          </div>

          <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card lg:col-span-7">
            {contact.mapEmbedUrl ? (
              <div className="flex h-full min-h-[300px] flex-col">
                <iframe
                  title={`${contact.shopName} Katargam Location Map`}
                  src={contact.mapEmbedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="h-full min-h-[300px] w-full flex-1 border-0"
                />
              </div>
            ) : (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center bg-canvas p-8 text-center">
                <MapPin className="h-8 w-8 text-accent" aria-hidden="true" />
                <p className="mt-3 text-base font-bold text-ink">{contact.shopName}</p>
                <p className="mt-1 max-w-md text-sm text-muted">{contact.address}</p>
                <Button asChild variant="outline" className="mt-5">
                  <a href={contact.mapLink} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 text-accent" aria-hidden="true" />
                    Open in Google Maps
                  </a>
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>
      )}
    </>
  );
}
