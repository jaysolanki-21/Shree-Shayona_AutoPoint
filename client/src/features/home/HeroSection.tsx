import { useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, CheckCircle2, MapPin, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { WhatsAppIcon } from '@/components/common/WhatsAppIcon';
import { OFFICIAL_BUSINESS_INFO, resolveBusinessContact } from '@/constants/businessInfo';
import { buildWhatsAppUrl } from '@/utils/formatters';
import { getOptimizedImageUrl } from '@/utils/imagekit';
import { cn } from '@/utils/cn';
import type { WebsiteSettings } from '@/types';

interface HeroSectionProps {
  settings?: WebsiteSettings;
}

const FOCAL_CLASS_MAP: Record<string, string> = {
  center: 'object-center',
  top: 'object-top',
  bottom: 'object-bottom',
  left: 'object-left',
  right: 'object-right',
};

export function HeroSection({ settings }: HeroSectionProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { scrollY } = useScroll();
  const parallaxY = useTransform(scrollY, [0, 500], [0, shouldReduceMotion ? 0 : 40]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchTerm.trim();
    navigate(trimmed ? `/vehicles?search=${encodeURIComponent(trimmed)}` : '/vehicles');
  };

  const visibility = settings?.sectionVisibility;
  const showHeroBg = visibility?.heroBackgroundImage !== false;
  const showHeroTitle = visibility?.heroTitle !== false;
  const showHeroDesc = visibility?.heroDescription !== false;
  const showHeroCtas = visibility?.heroCtaButtons !== false;

  const contact = resolveBusinessContact(settings);
  const desktopImageUrl = settings?.heroImage?.url?.trim() || '';
  const mobileImageUrl = settings?.heroMobileImage?.url?.trim() || desktopImageUrl;
  const hasHeroPhoto = showHeroBg && Boolean(desktopImageUrl) && !imgFailed;
  const focalClass = FOCAL_CLASS_MAP[settings?.heroFocalPoint || 'center'] || 'object-center';

  const heroTitle = settings?.heroTitle?.trim() || 'Find Your Perfect Ride.';
  const rawDesc = settings?.heroDescription?.trim() || '';
  const isLegacyCopy = /inspected motorcycles and scooters|verified paperwork/i.test(rawDesc);
  const heroDescription =
    rawDesc && !isLegacyCopy
      ? rawDesc
      : 'Explore new and second-hand motorcycles and scooters at SHREE SHAYONA AUTO POINT, Katargam, Surat.';

  const claims = settings?.approvedClaims || {};

  return (
    <section className="relative overflow-hidden bg-charcoal text-white">
      {hasHeroPhoto ? (
        <motion.div
          style={{ y: parallaxY }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          <picture>
            {mobileImageUrl && (
              <source
                media="(max-width: 639px)"
                srcSet={getOptimizedImageUrl(mobileImageUrl, { width: 800, quality: 80 })}
              />
            )}
            <img
              src={getOptimizedImageUrl(desktopImageUrl, { width: 1440, quality: 82 })}
              alt=""
              decoding="async"
              fetchPriority="high"
              onError={() => setImgFailed(true)}
              className={cn('h-full w-full object-cover opacity-50', focalClass)}
            />
          </picture>
          <div className="absolute inset-0 bg-gradient-to-r from-charcoal/95 via-charcoal/80 to-charcoal/55" />
        </motion.div>
      ) : (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div
            className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
              backgroundSize: '48px 48px',
            }}
          />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(229,57,31,0.16),transparent_52%)]" />
        </div>
      )}

      <div className="relative mx-auto max-w-container px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-ink/90 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-white/90">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span>Katargam, Surat • Operating Since 1996</span>
            </div>

            {showHeroTitle && (
              <h1 className="mt-4 font-display text-5xl font-bold uppercase leading-[0.96] tracking-tight text-white sm:text-6xl">
                {heroTitle}
              </h1>
            )}

            {showHeroDesc && (
              <p className="mt-4 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
                {heroDescription}
              </p>
            )}

            {/* Quick Vehicle Discovery Links */}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Link
                to="/vehicles"
                className="inline-flex min-h-[36px] items-center rounded-btn border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/20"
              >
                All Two-Wheelers
              </Link>
              <Link
                to="/vehicles?category=motorcycle"
                className="inline-flex min-h-[36px] items-center rounded-btn border border-white/15 bg-ink/80 px-3 text-xs font-medium text-white/85 transition-colors hover:border-white/35 hover:text-white"
              >
                Motorcycles
              </Link>
              <Link
                to="/vehicles?category=scooter"
                className="inline-flex min-h-[36px] items-center rounded-btn border border-white/15 bg-ink/80 px-3 text-xs font-medium text-white/85 transition-colors hover:border-white/35 hover:text-white"
              >
                Scooters
              </Link>
            </div>

            {/* Quick Search Bar */}
            <form
              onSubmit={handleSearch}
              className="mt-5 flex flex-col gap-2.5 rounded-card border border-white/15 bg-ink p-2.5 sm:flex-row sm:items-center"
            >
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search model, brand or scooter (e.g. Activa, Shine, Classic 350)"
                  aria-label="Search two-wheelers"
                  className="min-h-[48px] border-white/10 bg-surface pl-10 text-ink"
                />
              </div>
              <Button type="submit" size="lg" className="shrink-0">
                Search Vehicles
              </Button>
            </form>

            {/* Primary CTAs */}
            {showHeroCtas && (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Button asChild size="lg">
                  <Link to={settings?.heroCtaLink || '/vehicles'}>
                    {settings?.heroCtaLabel || 'Browse Inventory'}
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>
                </Button>
                {contact.whatsappEnabled && (
                  <Button asChild variant="whatsapp" size="lg">
                    <a
                      href={buildWhatsAppUrl(
                        contact.whatsapp,
                        OFFICIAL_BUSINESS_INFO.generalWhatsappMessage
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="WhatsApp Us on +91 80008 77000"
                    >
                      <WhatsAppIcon className="h-4 w-4 shrink-0" />
                      WhatsApp Us
                    </a>
                  </Button>
                )}
              </div>
            )}
          </motion.div>

          {/* Right Panel: Brand Wordmark Showcase + Direct Showroom Standards */}
          <div className="lg:col-span-5">
            <div className="rounded-card border border-white/15 bg-ink/95 p-6 shadow-card-hover sm:p-7">
              {!hasHeroPhoto && (
                <div className="mb-5 rounded-btn border border-white/10 bg-charcoal/90 px-4 py-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-accent">
                    New &amp; Second-Hand Two-Wheelers
                  </p>
                  <p className="mt-1 font-display text-3xl font-bold uppercase tracking-wider text-white">
                    {contact.shopName}
                  </p>
                  <p className="mt-0.5 text-xs uppercase tracking-[0.14em] text-white/65">
                    Katargam · Surat · Since 1996
                  </p>
                </div>
              )}

              <div className="border-b border-white/10 pb-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                  Showroom Dealing
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold uppercase tracking-tight text-white sm:text-3xl">
                  Visit &amp; Decide In Person
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-white/75">
                  Explore available new and second-hand vehicles online, then visit our Katargam showroom to check the vehicle yourself.
                </p>
              </div>

              <ul className="mt-4 space-y-3 text-sm text-white/90">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-available" aria-hidden="true" />
                  <span>No login or customer account required to enquire</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-available" aria-hidden="true" />
                  <span>Deals completed face-to-face at our showroom</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-available" aria-hidden="true" />
                  <span>
                    {claims.rcVerification || claims.insuranceVerification
                      ? 'RC, insurance and PUC status discussed transparently'
                      : 'Contact our team for vehicle and documentation details'}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-available" aria-hidden="true" />
                  <span>Open all 7 days (10:00 AM – 8:00 PM)</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
