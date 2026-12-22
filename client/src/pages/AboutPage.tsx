import { Link } from 'react-router-dom';
import { CheckCircle2, MapPin, ShieldCheck, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { SeoHead } from '@/components/common/SeoHead';
import { resolveBusinessContact } from '@/constants/businessInfo';
import { usePublicSettings } from '@/hooks/usePublicData';
import { getOptimizedImageUrl } from '@/utils/imagekit';

export function AboutPage() {
  const { data: settings } = usePublicSettings();
  const contact = resolveBusinessContact(settings);
  const claims = settings?.approvedClaims || {};

  const establishedYear = settings?.aboutContent?.establishedYear || 1996;
  const rawHeading = settings?.aboutContent?.heading?.trim() || '';
  const heading =
    rawHeading && rawHeading !== 'Decades of Honest Two-Wheeler Dealing in Katargam'
      ? rawHeading
      : 'Decades of Neighbourhood Two-Wheeler Dealing in Katargam';

  const rawBody = settings?.aboutContent?.body?.trim() || '';
  const isLegacyBody = /physically inspected at our showroom|clear RTO transfer support/i.test(
    rawBody
  );
  const body =
    rawBody && !isLegacyBody
      ? rawBody
      : 'Shree Shayona Auto Point is a two-wheeler dealership in Katargam, Surat, operating since 1996. Explore available new and second-hand motorcycles and scooters online and visit our showroom to inspect vehicles and complete deals in person.';

  const defaultHighlights = [
    'Two-wheeler dealership in Katargam, Surat since 1996',
    'New and second-hand motorcycles and scooters',
    claims.rcVerification || claims.insuranceVerification || claims.pucVerification
      ? 'RC, insurance and PUC details verified with our team'
      : 'Contact our team for vehicle and documentation details',
    claims.rtoTransferSupport
      ? 'RTO transfer support available at our showroom'
      : 'Ask our showroom team about the purchase and transfer process',
  ];

  const savedHighlights = (settings?.aboutContent?.highlights || []).filter(
    (h) => !/physical showroom inspection|verified rc/i.test(h)
  );
  const highlights = savedHighlights.length > 0 ? savedHighlights : defaultHighlights;
  const showroomImages = (settings?.aboutContent?.images || []).filter((img) => Boolean(img.url));
  const address = contact.address;

  return (
    <div>
      <SeoHead
        title={`About Us | ${settings?.shopName || 'Shree Shayona Auto Point'}`}
        description={`Serving two-wheeler riders in Katargam, Surat since ${establishedYear}. Explore new and second-hand motorcycles and scooters at Shree Shayona Auto Point.`}
        canonicalPath="/about"
      />
      <section className="bg-charcoal text-white">
        <div className="mx-auto max-w-container px-4 py-14 sm:px-6 sm:py-20">
          <p className="section-label">Since {establishedYear}</p>
          <h1 className="mt-2 font-display text-4xl font-bold uppercase tracking-tight text-white sm:text-6xl">
            Shree Shayona Auto Point
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg">
            {heading}
          </p>
        </div>
      </section>

      <section data-reveal="up" className="mx-auto max-w-container px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <h2 className="font-display text-3xl font-bold uppercase tracking-tight text-ink">
              Our Experience &amp; Approach
            </h2>
            <p className="text-base leading-relaxed text-muted">{body}</p>
            <p className="text-base leading-relaxed text-muted">
              Whether you are looking for a new scooter or motorcycle or exploring second-hand two-wheelers for daily city travel, our team assists you face-to-face at our Katargam showroom from initial enquiry through final handover.
            </p>

            {showroomImages.length > 0 && (
              <div className="grid gap-4 pt-2 sm:grid-cols-2">
                {showroomImages.map((img, idx) => (
                  <div
                    key={`${img.url}-${idx}`}
                    className="aspect-[16/10] overflow-hidden rounded-card border border-border bg-canvas shadow-card"
                  >
                    <img
                      src={getOptimizedImageUrl(img.url, { width: 720 })}
                      alt={`${contact.shopName} showroom photo ${idx + 1}`}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2">
              <h3 className="font-display text-2xl font-bold uppercase tracking-tight text-ink">
                What We Offer
              </h3>
              <ul className="mt-4 space-y-3">
                {highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-ink">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-available" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-card border border-border bg-surface p-6 shadow-card">
              <div className="flex items-center gap-3">
                <Wrench className="h-5 w-5 text-accent" aria-hidden="true" />
                <h3 className="font-display text-2xl font-bold uppercase tracking-tight text-ink">
                  Buying &amp; Selling Services
                </h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Explore available new and second-hand two-wheelers or bring your existing motorcycle or scooter to our Katargam showroom to discuss trade-in or sale options.
              </p>
            </div>

            <div className="rounded-card border border-border bg-surface p-6 shadow-card">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 text-accent" aria-hidden="true" />
                <h3 className="font-display text-2xl font-bold uppercase tracking-tight text-ink">
                  Privacy & Document Safety
                </h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                We mask full registration numbers online and never publish owner personal details or documents. Complete paperwork is verified privately with serious buyers at the showroom.
              </p>
            </div>

            <div className="rounded-card border border-border bg-canvas p-6">
              <div className="flex items-start gap-2.5 text-sm text-ink">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Showroom Address</p>
                  <p className="mt-1 text-muted">{address}</p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button asChild>
                  <Link to="/vehicles">Explore Inventory</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/contact">Contact Showroom</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
