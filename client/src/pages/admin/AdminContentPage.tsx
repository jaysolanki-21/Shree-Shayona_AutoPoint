import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  Eye,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { BikeLoader } from '@/components/common/BikeLoader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';
import { BrandLogo } from '@/components/common/BrandLogo';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { SingleImageUpload } from '@/features/admin/SingleImageUpload';
import { adminService } from '@/services/adminService';
import type {
  ApprovedClaims,
  ImageAsset,
  LogoDisplayMode,
  SectionVisibility,
  WebsiteTheme,
} from '@/types';

const DEFAULT_SECTION_VISIBILITY: SectionVisibility = {
  headerLogo: true,
  headerWordmark: true,
  heroSection: true,
  heroBackgroundImage: true,
  heroTitle: true,
  heroDescription: true,
  heroCtaButtons: true,
  trustStrip: true,
  featuredVehicles: true,
  categoriesSection: true,
  recentVehicles: true,
  whyChooseUs: true,
  howItWorks: true,
  aboutSection: true,
  contactSection: true,
  footerSection: true,
};

const THEME_OPTIONS: Array<{
  id: WebsiteTheme;
  name: string;
  description: string;
  swatches: [string, string, string];
}> = [
  {
    id: 'default_red',
    name: 'Default Red',
    description: 'Signature Katargam charcoal & red showroom palette.',
    swatches: ['#111214', '#F5F5F4', '#E5391F'],
  },
  {
    id: 'dark_premium',
    name: 'Dark Premium',
    description: 'Deep carbon surfaces with crisp amber-gold highlights.',
    swatches: ['#0B0D10', '#1B1F27', '#F59E0B'],
  },
  {
    id: 'light_modern',
    name: 'Light Modern',
    description: 'Bright airy white canvas with clean blue accents.',
    swatches: ['#1E293B', '#F8FAFC', '#2563EB'],
  },
  {
    id: 'sporty',
    name: 'Sporty',
    description: 'Bold high-contrast jet black & energetic orange-red.',
    swatches: ['#09090B', '#F4F4F5', '#EA580C'],
  },
];

const LOGO_MODES: Array<{ id: LogoDisplayMode; label: string; description: string }> = [
  {
    id: 'logo_only',
    label: 'Showroom Logo Only',
    description: 'Display only the emblem/logo image without adjacent text.',
  },
  {
    id: 'wordmark_only',
    label: 'Wordmark Only',
    description: 'Display crisp SHREE SHAYONA AUTO POINT typography.',
  },
  {
    id: 'both',
    label: 'Logo + Wordmark',
    description: 'Show the showroom logo next to the dealership wordmark.',
  },
];

const VISIBILITY_GROUPS: Array<{
  group: string;
  items: Array<{ key: keyof SectionVisibility; label: string; hint: string }>;
}> = [
  {
    group: 'Header & Branding',
    items: [
      { key: 'headerLogo', label: 'Showroom Logo', hint: 'Show logo graphic in header & footer' },
      { key: 'headerWordmark', label: 'Wordmark Text', hint: 'Show SHREE SHAYONA text branding' },
    ],
  },
  {
    group: 'Hero Section',
    items: [
      { key: 'heroSection', label: 'Hero Section', hint: 'Show entire top hero banner on Home' },
      { key: 'heroBackgroundImage', label: 'Hero Background Image', hint: 'Show uploaded hero photo behind hero copy' },
      { key: 'heroTitle', label: 'Hero Title', hint: 'Show main hero headline' },
      { key: 'heroDescription', label: 'Hero Description', hint: 'Show supporting tagline below headline' },
      { key: 'heroCtaButtons', label: 'CTA Buttons', hint: 'Show Browse Inventory & WhatsApp buttons' },
    ],
  },
  {
    group: 'Page Sections',
    items: [
      { key: 'trustStrip', label: 'Showroom Highlights Strip', hint: 'Show 4-item trust bar below hero' },
      { key: 'featuredVehicles', label: 'Featured Vehicles', hint: 'Show Featured Two-Wheelers grid' },
      { key: 'categoriesSection', label: 'Browse by Category', hint: 'Show Motorcycle / Scooter category cards' },
      { key: 'recentVehicles', label: 'Recently Added Vehicles', hint: 'Show Fresh Arrivals vehicle grid' },
      { key: 'whyChooseUs', label: 'Why Choose Us', hint: 'Show Dealership Overview features' },
      { key: 'howItWorks', label: 'How It Works', hint: 'Show 4-step showroom process' },
      { key: 'aboutSection', label: 'About Section', hint: 'Show showroom story & photo split' },
      { key: 'contactSection', label: 'Contact & Map Section', hint: 'Show Visit Showroom & map block' },
      { key: 'footerSection', label: 'Website Footer', hint: 'Show global bottom footer across public pages' },
    ],
  },
];

interface BannerDraft {
  title: string;
  subtitle: string;
  link: string;
  isActive: boolean;
  order: number;
  image: ImageAsset;
}

interface TestimonialDraft {
  customerName: string;
  text: string;
  consentGiven: boolean;
  isApproved: boolean;
  order: number;
}

const CLAIM_CHECKLIST_ITEMS: Array<{
  key: keyof ApprovedClaims;
  label: string;
  helper: string;
}> = [
  {
    key: 'vehicleInspection',
    label: 'Vehicle inspection process',
    helper: 'Only enable if every vehicle undergoes a confirmed showroom inspection process.',
  },
  {
    key: 'rcVerification',
    label: 'RC verification process',
    helper: 'Enable when RC verification promises are confirmed by the owner.',
  },
  {
    key: 'insuranceVerification',
    label: 'Insurance verification',
    helper: 'Enable when insurance status verification statements are confirmed.',
  },
  {
    key: 'pucVerification',
    label: 'PUC verification',
    helper: 'Enable when PUC verification statements are confirmed.',
  },
  {
    key: 'rtoTransferSupport',
    label: 'RTO transfer assistance',
    helper: 'Enable when RTO ownership transfer assistance is confirmed as a showroom service.',
  },
  {
    key: 'newVehicleWarranty',
    label: 'Warranty for new vehicles',
    helper: 'Enable only when warranty coverage terms for new vehicles are confirmed.',
  },
  {
    key: 'authorisedDealerStatus',
    label: 'Manufacturer or authorised dealer status',
    helper: 'Enable only if official manufacturer authorisation exists.',
  },
  {
    key: 'customerTestimonials',
    label: 'Customer testimonials',
    helper: 'Controls displaying consented, approved customer testimonials publicly.',
  },
];

export function AdminContentPage() {
  const { showToast } = useToast();
  const { hasPermission } = useAdminAuth();
  const queryClient = useQueryClient();

  const canEditContent = hasPermission(['content:manage', 'content.update']);
  const canManageVisibility = hasPermission(['content:manage', 'content.manage_visibility']);
  const canManageAppearance = hasPermission(['content:manage', 'appearance.manage']);

  const [tab, setTab] = useState<
    | 'hero'
    | 'appearance'
    | 'visibility'
    | 'about'
    | 'claims'
    | 'banners'
    | 'social'
    | 'seo'
    | 'testimonials'
  >('hero');
  const [previewOpen, setPreviewOpen] = useState(false);

  // CMS state fields
  const [logo, setLogo] = useState<ImageAsset>({ url: '', fileId: '' });
  const [logoDisplayMode, setLogoDisplayMode] = useState<LogoDisplayMode>('both');
  const [theme, setTheme] = useState<WebsiteTheme>('default_red');
  const [sectionVisibility, setSectionVisibility] = useState<SectionVisibility>({
    ...DEFAULT_SECTION_VISIBILITY,
  });

  const [heroTitle, setHeroTitle] = useState('');
  const [heroDescription, setHeroDescription] = useState('');
  const [heroCtaLabel, setHeroCtaLabel] = useState('Browse Inventory');
  const [heroCtaLink, setHeroCtaLink] = useState('/vehicles');
  const [heroImage, setHeroImage] = useState<ImageAsset>({ url: '', fileId: '' });
  const [heroMobileImage, setHeroMobileImage] = useState<ImageAsset>({ url: '', fileId: '' });
  const [heroFocalPoint, setHeroFocalPoint] = useState<'center' | 'top' | 'bottom' | 'left' | 'right'>('center');
  const [heroIsActive, setHeroIsActive] = useState(true);

  const [banners, setBanners] = useState<BannerDraft[]>([]);
  const [aboutHeading, setAboutHeading] = useState('');
  const [aboutBody, setAboutBody] = useState('');
  const [establishedYear, setEstablishedYear] = useState(1996);
  const [highlightsText, setHighlightsText] = useState('');
  const [aboutImages, setAboutImages] = useState<ImageAsset[]>([]);
  const [approvedClaims, setApprovedClaims] = useState<ApprovedClaims>({});

  const [instagram, setInstagram] = useState('');
  const [facebook, setFacebook] = useState('');
  const [youtube, setYoutube] = useState('');

  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [seoKeywords, setSeoKeywords] = useState('');
  const [ogImage, setOgImage] = useState<ImageAsset>({ url: '', fileId: '' });
  const [canonicalDomain, setCanonicalDomain] = useState('');

  const [testimonials, setTestimonials] = useState<TestimonialDraft[]>([]);

  const { data: cmsState, isLoading } = useQuery({
    queryKey: ['admin', 'content'],
    queryFn: adminService.getCmsState,
  });

  useEffect(() => {
    if (!cmsState) return;
    const src = (cmsState.draft || cmsState.live || {}) as Record<string, any>;
    setLogo(src.logo || { url: '', fileId: '' });
    setLogoDisplayMode(src.logoDisplayMode || 'both');
    setTheme(src.theme || 'default_red');
    setSectionVisibility({
      ...DEFAULT_SECTION_VISIBILITY,
      ...(src.sectionVisibility || {}),
      heroSection:
        src.sectionVisibility?.heroSection !== undefined
          ? src.sectionVisibility.heroSection
          : src.heroIsActive !== false,
    });
    setHeroTitle(src.heroTitle || '');
    setHeroDescription(src.heroDescription || '');
    setHeroCtaLabel(src.heroCtaLabel || 'Browse Inventory');
    setHeroCtaLink(src.heroCtaLink || '/vehicles');
    setHeroImage(src.heroImage || { url: '', fileId: '' });
    setHeroMobileImage(src.heroMobileImage || { url: '', fileId: '' });
    setHeroFocalPoint(src.heroFocalPoint || 'center');
    setHeroIsActive(src.heroIsActive !== false);
    setBanners(src.banners || []);
    setAboutHeading(src.aboutContent?.heading || '');
    setAboutBody(src.aboutContent?.body || '');
    setEstablishedYear(src.aboutContent?.establishedYear || 1996);
    setHighlightsText((src.aboutContent?.highlights || []).join('\n'));
    setAboutImages(src.aboutContent?.images || []);
    setApprovedClaims(src.approvedClaims || {});
    setInstagram(src.socialLinks?.instagram || '');
    setFacebook(src.socialLinks?.facebook || '');
    setYoutube(src.socialLinks?.youtube || '');
    setSeoTitle(src.seoDefaults?.title || '');
    setSeoDescription(src.seoDefaults?.description || '');
    setSeoKeywords((src.seoDefaults?.keywords || []).join(', '));
    setOgImage(src.seoDefaults?.ogImage || { url: '', fileId: '' });
    setCanonicalDomain(src.seoDefaults?.canonicalDomain || '');
    setTestimonials(src.testimonials || []);
  }, [cmsState]);

  const buildPayload = () => ({
    ...(canEditContent
      ? {
          logo,
          logoDisplayMode,
          heroTitle,
          heroDescription,
          heroCtaLabel,
          heroCtaLink,
          heroImage,
          heroMobileImage,
          heroFocalPoint,
          heroIsActive,
          banners,
          aboutContent: {
            heading: aboutHeading,
            body: aboutBody,
            establishedYear: Number(establishedYear) || 1996,
            highlights: highlightsText
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean),
            images: aboutImages.filter((img) => img.url),
          },
          approvedClaims,
          socialLinks: { instagram, facebook, youtube },
          seoDefaults: {
            title: seoTitle,
            description: seoDescription,
            keywords: seoKeywords
              .split(',')
              .map((k) => k.trim())
              .filter(Boolean),
            ogImage,
            canonicalDomain,
          },
          testimonials,
        }
      : {}),
    ...(canManageAppearance ? { theme } : {}),
    ...(canManageVisibility ? { sectionVisibility } : {}),
  });

  const toggleVisibilityKey = (key: keyof SectionVisibility) => {
    setSectionVisibility((prev) => {
      const nextVal = !prev[key];
      if (key === 'heroSection') {
        setHeroIsActive(nextVal);
      }
      return { ...prev, [key]: nextVal };
    });
  };

  const resetAppearanceAndVisibilityDefaults = () => {
    setLogoDisplayMode('both');
    setTheme('default_red');
    setSectionVisibility({ ...DEFAULT_SECTION_VISIBILITY });
    setHeroIsActive(true);
    showToast('Logo mode, theme & visibility reset in editor. Click Publish Live or Save Draft to apply.', 'info');
  };

  const draftMut = useMutation({
    mutationFn: () => adminService.saveCmsDraft(buildPayload()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'content'] });
      showToast('Draft saved. Public website remains unchanged until published.', 'success');
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const publishMut = useMutation({
    mutationFn: () => adminService.publishCms(buildPayload()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'content'] });
      queryClient.invalidateQueries({ queryKey: ['public', 'settings'] });
      showToast('Website content published live!', 'success');
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const restoreMut = useMutation({
    mutationFn: () => adminService.restorePreviousCms(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'content'] });
      queryClient.invalidateQueries({ queryKey: ['public', 'settings'] });
      showToast('Restored previous published version', 'success');
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  if (isLoading) return <BikeLoader variant="section" label="Loading website content..." />;

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-3xl font-bold uppercase text-ink">
              Website Content (CMS)
            </h1>
            <Badge variant={cmsState?.hasDraft ? 'warning' : 'available'}>
              {cmsState?.hasDraft ? 'Unpublished Draft' : 'Live & Synced'}
            </Badge>
          </div>
          <p className="text-sm text-muted">
            Save drafts safely, preview changes, or publish live without code redeployment.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {cmsState?.hasPreviousVersion && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={restoreMut.isPending}
              onClick={() => restoreMut.mutate()}
            >
              <RotateCcw className="h-4 w-4" />
              Restore Previous
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={() => setPreviewOpen(true)}>
            <Eye className="h-4 w-4" />
            Preview Draft
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={draftMut.isPending}
            onClick={() => draftMut.mutate()}
          >
            <Save className="h-4 w-4" />
            Save Draft
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={publishMut.isPending}
            onClick={() => publishMut.mutate()}
          >
            <Check className="h-4 w-4" />
            Publish Live
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['hero', 'Hero & Logo'],
            ['appearance', 'Themes & Appearance'],
            ['visibility', 'Show / Hide Sections'],
            ['about', 'About & Showroom Photos'],
            ['claims', 'Owner Claims Checklist'],
            ['banners', 'Banners'],
            ['social', 'Social Links'],
            ['seo', 'SEO Defaults'],
            ['testimonials', 'Testimonials'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`min-h-[40px] rounded-btn border px-3.5 text-xs font-semibold transition-colors ${
              tab === key
                ? 'border-charcoal bg-charcoal text-white'
                : 'border-border bg-surface text-ink hover:bg-canvas'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Live Website Appearance Preview (Always visible on design/layout tabs) */}
      {(tab === 'hero' || tab === 'appearance' || tab === 'visibility') && (
        <Card className="space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold uppercase text-ink">
                Live Website Preview
              </h2>
              <p className="text-xs text-muted">
                Updates immediately as you change logo display mode, section visibility, theme, or hero text.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="neutral">Theme: {THEME_OPTIONS.find((t) => t.id === theme)?.name || theme}</Badge>
              <Badge variant="reserved">
                Logo: {LOGO_MODES.find((m) => m.id === logoDisplayMode)?.label || logoDisplayMode}
              </Badge>
            </div>
          </div>

          <div
            data-theme={theme}
            className="ssap-themed-public overflow-hidden rounded-card border border-border bg-canvas text-ink shadow-card"
          >
            {/* Preview Header */}
            <div className="flex items-center justify-between border-b border-white/10 bg-charcoal px-4 py-3 text-white">
              <BrandLogo
                variant="light"
                logoUrl={logo?.url}
                mode={logoDisplayMode}
                showLogo={sectionVisibility.headerLogo}
                showWordmark={sectionVisibility.headerWordmark}
                disableLink
              />
              {!sectionVisibility.headerLogo && !sectionVisibility.headerWordmark && (
                <span className="text-[11px] italic text-white/50">Logo &amp; wordmark hidden</span>
              )}
              <div className="hidden items-center gap-3 text-[11px] text-white/75 sm:flex">
                <span>Home</span>
                <span>Explore Bikes</span>
                <span>Compare</span>
                <span>Contact</span>
              </div>
            </div>

            {/* Preview Hero */}
            {sectionVisibility.heroSection ? (
              <div className="relative overflow-hidden bg-charcoal px-5 py-6 text-white">
                {sectionVisibility.heroBackgroundImage && heroImage?.url && (
                  <img
                    src={heroImage.url}
                    alt=""
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
                  />
                )}
                <div className="relative z-10 max-w-lg space-y-2">
                  {sectionVisibility.heroTitle && (
                    <p className="font-display text-2xl font-bold uppercase tracking-tight text-white">
                      {heroTitle || 'Find Your Perfect Ride.'}
                    </p>
                  )}
                  {sectionVisibility.heroDescription && (
                    <p className="text-xs leading-relaxed text-white/80">
                      {heroDescription ||
                        'Explore new and second-hand motorcycles and scooters at SHREE SHAYONA AUTO POINT, Katargam, Surat.'}
                    </p>
                  )}
                  {sectionVisibility.heroCtaButtons && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <span className="inline-flex rounded-btn bg-accent px-3 py-1.5 text-[11px] font-semibold text-white">
                        {heroCtaLabel || 'Browse Inventory'}
                      </span>
                      <span className="inline-flex rounded-btn bg-[#16A34A] px-3 py-1.5 text-[11px] font-semibold text-white">
                        WhatsApp Us
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="border-b border-border bg-surface px-4 py-2 text-center text-[11px] text-muted">
                Hero Section hidden — next enabled section moves cleanly to top
              </div>
            )}

            {/* Preview Body Blocks */}
            <div className="grid gap-2 bg-canvas p-4 sm:grid-cols-3">
              {sectionVisibility.trustStrip && (
                <div className="rounded-btn border border-border bg-ink px-3 py-2 text-[11px] font-medium text-white sm:col-span-3">
                  Showroom Highlights Strip
                </div>
              )}
              {sectionVisibility.featuredVehicles && (
                <div className="rounded-btn border border-border bg-surface p-3 text-xs font-semibold text-ink">
                  Featured Vehicles Grid
                </div>
              )}
              {sectionVisibility.categoriesSection && (
                <div className="rounded-btn border border-border bg-surface p-3 text-xs font-semibold text-ink">
                  Browse By Category
                </div>
              )}
              {sectionVisibility.recentVehicles && (
                <div className="rounded-btn border border-border bg-surface p-3 text-xs font-semibold text-ink">
                  Recently Added Bikes
                </div>
              )}
              {sectionVisibility.whyChooseUs && (
                <div className="rounded-btn border border-border bg-charcoal p-3 text-xs font-semibold text-white">
                  Why Choose Us
                </div>
              )}
              {sectionVisibility.howItWorks && (
                <div className="rounded-btn border border-border bg-surface p-3 text-xs font-semibold text-ink">
                  How It Works
                </div>
              )}
              {sectionVisibility.aboutSection && (
                <div className="rounded-btn border border-border bg-surface p-3 text-xs font-semibold text-ink">
                  About Showroom
                </div>
              )}
              {sectionVisibility.contactSection && (
                <div className="rounded-btn border border-border bg-surface p-3 text-xs font-semibold text-ink sm:col-span-3">
                  Visit Showroom &amp; Map Section
                </div>
              )}
            </div>

            {sectionVisibility.footerSection && (
              <div className="border-t border-white/10 bg-charcoal px-4 py-2.5 text-[11px] text-white/75">
                Footer • Shree Shayona Auto Point, Katargam, Surat
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Hero & Logo Tab */}
      {tab === 'hero' && (
        <div className="space-y-5">
          {!heroImage?.url && (
            <div className="flex items-center gap-3 rounded-card border border-status-warning/40 bg-status-warning/10 px-4 py-3 text-sm text-ink">
              <AlertCircle className="h-4 w-4 shrink-0 text-status-warning" aria-hidden="true" />
              <span>
                Until a hero photo is uploaded below, the public homepage displays the dark SHREE SHAYONA AUTO POINT wordmark fallback.
              </span>
            </div>
          )}

          <Card className="space-y-5 p-6">
            <div>
              <h2 className="font-display text-xl font-bold uppercase text-ink">
                Showroom Logo Display Mode &amp; Upload
              </h2>
              <p className="text-xs text-muted">
                Choose how your showroom emblem and wordmark appear across header, footer, and maintenance pages.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {LOGO_MODES.map((modeOpt) => {
                const selected = logoDisplayMode === modeOpt.id;
                return (
                  <button
                    key={modeOpt.id}
                    type="button"
                    disabled={!canEditContent}
                    onClick={() => setLogoDisplayMode(modeOpt.id)}
                    className={`flex flex-col items-start rounded-card border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-charcoal bg-charcoal text-white'
                        : 'border-border bg-surface text-ink hover:bg-canvas'
                    }`}
                  >
                    <span className="text-sm font-semibold">{modeOpt.label}</span>
                    <span className={`mt-1 text-xs ${selected ? 'text-white/75' : 'text-muted'}`}>
                      {modeOpt.description}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-5 sm:grid-cols-2 sm:items-center">
              <SingleImageUpload
                value={logo}
                onChange={setLogo}
                folder="/shree-shayona-auto-point/branding"
                label="Upload Custom Logo (PNG / SVG, defaults to /assets/logo.png)"
                allowSvg
              />
              <div className="rounded-card border border-white/10 bg-charcoal px-5 py-4 text-white">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-white/60">
                  Selected Header Brand Mode
                </p>
                <BrandLogo
                  variant="light"
                  logoUrl={logo?.url}
                  mode={logoDisplayMode}
                  showLogo={sectionVisibility.headerLogo}
                  showWordmark={sectionVisibility.headerWordmark}
                  disableLink
                />
              </div>
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <h2 className="font-display text-xl font-bold uppercase text-ink">
              Hero Section Content &amp; Photography
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-ink">Hero Headline</label>
                <Input
                  disabled={!canEditContent}
                  value={heroTitle}
                  onChange={(e) => setHeroTitle(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-ink">Hero Description</label>
                <Textarea
                  disabled={!canEditContent}
                  value={heroDescription}
                  onChange={(e) => setHeroDescription(e.target.value)}
                  className="min-h-[84px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">CTA Label</label>
                <Input
                  disabled={!canEditContent}
                  value={heroCtaLabel}
                  onChange={(e) => setHeroCtaLabel(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">CTA Destination</label>
                <Input
                  disabled={!canEditContent}
                  value={heroCtaLink}
                  onChange={(e) => setHeroCtaLink(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Desktop Hero Image
                </label>
                <SingleImageUpload
                  value={heroImage}
                  onChange={setHeroImage}
                  folder="/shree-shayona-auto-point/hero"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Mobile Hero Image (Optional)
                </label>
                <SingleImageUpload
                  value={heroMobileImage}
                  onChange={setHeroMobileImage}
                  folder="/shree-shayona-auto-point/hero"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">Focal Point</label>
                <select
                  disabled={!canEditContent}
                  value={heroFocalPoint}
                  onChange={(e) => setHeroFocalPoint(e.target.value as typeof heroFocalPoint)}
                  className="min-h-[44px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
                >
                  <option value="center">Center</option>
                  <option value="top">Top</option>
                  <option value="bottom">Bottom</option>
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                </select>
              </div>
              <label className="flex cursor-pointer items-center gap-2 pt-6 text-sm">
                <input
                  type="checkbox"
                  disabled={!canManageVisibility && !canEditContent}
                  checked={heroIsActive}
                  onChange={(e) => {
                    setHeroIsActive(e.target.checked);
                    setSectionVisibility((prev) => ({ ...prev, heroSection: e.target.checked }));
                  }}
                  className="h-4 w-4 accent-[#2563EB]"
                />
                <span>Hero Section Active</span>
              </label>
            </div>
          </Card>
        </div>
      )}

      {/* Themes & Appearance Tab */}
      {tab === 'appearance' && (
        <Card className="space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold uppercase text-ink">
                Website Theme &amp; Color Palette
              </h2>
              <p className="text-xs text-muted">
                Choose a curated dealership theme. Remember to click Save Draft or Publish Live to persist your selection.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resetAppearanceAndVisibilityDefaults}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset to Default
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {THEME_OPTIONS.map((t) => {
              const selected = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={!canManageAppearance}
                  onClick={() => setTheme(t.id)}
                  className={`flex flex-col justify-between rounded-card border p-4 text-left transition-all ${
                    selected
                      ? 'border-charcoal ring-2 ring-accent bg-canvas'
                      : 'border-border bg-surface hover:bg-canvas/50'
                  }`}
                >
                  <div>
                    <div className="mb-3 flex h-10 overflow-hidden rounded-btn border border-border">
                      <span className="flex-1" style={{ backgroundColor: t.swatches[0] }} />
                      <span className="flex-1" style={{ backgroundColor: t.swatches[1] }} />
                      <span className="w-8" style={{ backgroundColor: t.swatches[2] }} />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-ink">{t.name}</p>
                      {selected && <Badge variant="available">Selected</Badge>}
                    </div>
                    <p className="mt-1 text-xs text-muted">{t.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {/* Show / Hide Sections Tab */}
      {tab === 'visibility' && (
        <Card className="space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold uppercase text-ink">
                Show / Hide Website Sections &amp; Elements
              </h2>
              <p className="text-xs text-muted">
                Toggle sections or header branding on or off without leaving empty gaps. Click Publish Live to apply to visitors.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canManageVisibility}
              onClick={resetAppearanceAndVisibilityDefaults}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset to Default
            </Button>
          </div>

          <div className="space-y-5">
            {VISIBILITY_GROUPS.map((group) => (
              <div key={group.group} className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">
                  {group.group}
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((item) => {
                    const checked = sectionVisibility[item.key] !== false;
                    return (
                      <label
                        key={item.key}
                        className="flex cursor-pointer items-start justify-between gap-3 rounded-btn border border-border bg-surface p-3.5 hover:bg-canvas/50"
                      >
                        <div>
                          <span className="block text-sm font-semibold text-ink">{item.label}</span>
                          <span className="block text-xs text-muted">{item.hint}</span>
                        </div>
                        <input
                          type="checkbox"
                          disabled={!canManageVisibility}
                          checked={checked}
                          onChange={() => toggleVisibilityKey(item.key)}
                          className="mt-1 h-4 w-4 shrink-0 accent-[#E5391F]"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Banners Tab */}
      {tab === 'banners' && (
        <Card className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold uppercase text-ink">
              Promotional Banners
            </h2>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setBanners((prev) => [
                  ...prev,
                  {
                    title: '',
                    subtitle: '',
                    link: '/vehicles',
                    isActive: true,
                    order: prev.length,
                    image: { url: '', fileId: '' },
                  },
                ])
              }
            >
              <Plus className="h-4 w-4" />
              Add Banner
            </Button>
          </div>

          {banners.length === 0 ? (
            <p className="text-sm text-muted">No banners added.</p>
          ) : (
            <div className="space-y-4">
              {banners.map((b, idx) => (
                <div key={idx} className="space-y-3 rounded-btn border border-border p-4">
                  <div className="flex justify-between">
                    <span className="text-xs font-bold uppercase text-muted">
                      Banner #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => setBanners((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-accent"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      placeholder="Banner title"
                      value={b.title}
                      onChange={(e) =>
                        setBanners((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, title: e.target.value } : item
                          )
                        )
                      }
                    />
                    <Input
                      placeholder="Destination link (e.g. /vehicles)"
                      value={b.link}
                      onChange={(e) =>
                        setBanners((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, link: e.target.value } : item
                          )
                        )
                      }
                    />
                    <Input
                      placeholder="Subtitle"
                      value={b.subtitle}
                      onChange={(e) =>
                        setBanners((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, subtitle: e.target.value } : item
                          )
                        )
                      }
                    />
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={b.isActive}
                        onChange={(e) =>
                          setBanners((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, isActive: e.target.checked } : item
                            )
                          )
                        }
                        className="h-4 w-4 accent-[#2563EB]"
                      />
                      <span>Active</span>
                    </label>
                  </div>
                  <SingleImageUpload
                    value={b.image}
                    onChange={(img) =>
                      setBanners((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, image: img } : item))
                      )
                    }
                    folder="/shree-shayona-auto-point/banners"
                  />
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* About & Showroom Photos Tab */}
      {tab === 'about' && (
        <div className="space-y-5">
          <Card className="space-y-4 p-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-ink">About Heading</label>
                <Input value={aboutHeading} onChange={(e) => setAboutHeading(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">Established Year</label>
                <Input
                  type="number"
                  value={establishedYear}
                  onChange={(e) => setEstablishedYear(Number(e.target.value))}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">About Introduction</label>
              <Textarea
                value={aboutBody}
                onChange={(e) => setAboutBody(e.target.value)}
                className="min-h-[120px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Dealership Highlights (one per line)
              </label>
              <Textarea
                value={highlightsText}
                onChange={(e) => setHighlightsText(e.target.value)}
                className="min-h-[96px]"
              />
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold uppercase text-ink">
                  Showroom Photographs
                </h2>
                <p className="text-xs text-muted">
                  Upload authentic photos of your Katargam showroom and stock for the About &amp; Showroom split section.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={aboutImages.length >= 10}
                onClick={() => setAboutImages((prev) => [...prev, { url: '', fileId: '' }])}
              >
                <Plus className="h-4 w-4" />
                Add Showroom Photo
              </Button>
            </div>

            {aboutImages.length === 0 ? (
              <p className="text-sm text-muted">
                No showroom photographs uploaded yet. Public pages will show a clean text/location layout instead of stock images.
              </p>
            ) : (
              <div className="space-y-3">
                {aboutImages.map((img, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-btn border border-border p-3"
                  >
                    <SingleImageUpload
                      value={img}
                      onChange={(updated) =>
                        setAboutImages((prev) =>
                          prev.map((item, i) => (i === idx ? updated : item))
                        )
                      }
                      folder="/shree-shayona-auto-point/showroom"
                      label={`Upload Showroom Photo #${idx + 1}`}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setAboutImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 className="h-4 w-4 text-accent" />
                      Remove Slot
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Owner Claims Checklist Tab */}
      {tab === 'claims' && (
        <Card className="space-y-4 p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-btn bg-accent/10 text-accent">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold uppercase text-ink">
                Owner-Approved Claims Checklist
              </h2>
              <p className="text-xs text-muted">
                Keep each claim unchecked until explicitly confirmed by the showroom owner. Unchecked items render neutral informational copy publicly.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {CLAIM_CHECKLIST_ITEMS.map((item) => (
              <label
                key={item.key}
                className="flex cursor-pointer items-start gap-3 rounded-btn border border-border bg-canvas p-4 transition-colors hover:border-ink/40"
              >
                <input
                  type="checkbox"
                  checked={Boolean(approvedClaims[item.key])}
                  onChange={(e) =>
                    setApprovedClaims((prev) => ({
                      ...prev,
                      [item.key]: e.target.checked,
                    }))
                  }
                  className="mt-1 h-4 w-4 shrink-0 accent-[#2563EB]"
                />
                <div>
                  <span className="block text-sm font-semibold text-ink">{item.label}</span>
                  <span className="mt-0.5 block text-xs text-muted">{item.helper}</span>
                </div>
              </label>
            ))}
          </div>
        </Card>
      )}

      {/* Social Links Tab */}
      {tab === 'social' && (
        <Card className="space-y-4 p-6">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink">Instagram URL</label>
            <Input type="url" value={instagram} onChange={(e) => setInstagram(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink">Facebook URL</label>
            <Input type="url" value={facebook} onChange={(e) => setFacebook(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink">YouTube URL</label>
            <Input type="url" value={youtube} onChange={(e) => setYoutube(e.target.value)} />
          </div>
        </Card>
      )}

      {/* SEO Tab */}
      {tab === 'seo' && (
        <Card className="space-y-4 p-6">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink">Default SEO Title</label>
            <Input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink">
              Default Meta Description
            </label>
            <Textarea
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              className="min-h-[84px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink">
              Keywords (comma-separated)
            </label>
            <Input value={seoKeywords} onChange={(e) => setSeoKeywords(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink">
              Canonical Domain (Optional)
            </label>
            <Input
              type="url"
              placeholder="https://shreeshayonaauto.in"
              value={canonicalDomain}
              onChange={(e) => setCanonicalDomain(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink">Default OG Image</label>
            <SingleImageUpload
              value={ogImage}
              onChange={setOgImage}
              folder="/shree-shayona-auto-point/seo"
            />
          </div>
        </Card>
      )}

      {/* Testimonials Tab */}
      {tab === 'testimonials' && (
        <Card className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold uppercase text-ink">
                Customer Testimonials
              </h2>
              <p className="text-xs text-muted">
                Customer consent is mandatory before any testimonial can be approved and published.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setTestimonials((prev) => [
                  ...prev,
                  {
                    customerName: '',
                    text: '',
                    consentGiven: false,
                    isApproved: false,
                    order: prev.length,
                  },
                ])
              }
            >
              <Plus className="h-4 w-4" />
              Add Testimonial
            </Button>
          </div>

          {testimonials.length === 0 ? (
            <p className="text-sm text-muted">No genuine customer testimonials added yet.</p>
          ) : (
            <div className="space-y-4">
              {testimonials.map((t, idx) => (
                <div key={idx} className="space-y-3 rounded-btn border border-border p-4">
                  <div className="flex justify-between">
                    <Input
                      placeholder="Customer Name"
                      value={t.customerName}
                      onChange={(e) =>
                        setTestimonials((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, customerName: e.target.value } : item
                          )
                        )
                      }
                      className="max-w-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setTestimonials((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-accent"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <Textarea
                    placeholder="Genuine customer feedback..."
                    value={t.text}
                    onChange={(e) =>
                      setTestimonials((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item))
                      )
                    }
                    className="min-h-[72px]"
                  />
                  <div className="flex flex-wrap gap-4 text-xs">
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={t.consentGiven}
                        onChange={(e) =>
                          setTestimonials((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    consentGiven: e.target.checked,
                                    isApproved: e.target.checked ? item.isApproved : false,
                                  }
                                : item
                            )
                          )
                        }
                        className="h-4 w-4 accent-[#2563EB]"
                      />
                      <span>Customer Consent Confirmed</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        disabled={!t.consentGiven}
                        checked={t.isApproved}
                        onChange={(e) =>
                          setTestimonials((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, isApproved: e.target.checked } : item
                            )
                          )
                        }
                        className="h-4 w-4 accent-[#2563EB]"
                      />
                      <span>Approved for Public Website</span>
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Preview Modal */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Homepage Draft Preview ({THEME_OPTIONS.find((t) => t.id === theme)?.name || theme})</DialogTitle>
            <Badge variant="warning">Draft Appearance Preview</Badge>
          </DialogHeader>
          <div data-theme={theme} className="ssap-themed-public space-y-3 rounded-card border border-border bg-canvas p-4 text-ink">
            <div className="flex items-center justify-between rounded-btn bg-charcoal px-4 py-2.5 text-white">
              <BrandLogo
                variant="light"
                logoUrl={logo?.url}
                mode={logoDisplayMode}
                showLogo={sectionVisibility.headerLogo}
                showWordmark={sectionVisibility.headerWordmark}
                disableLink
              />
              <span className="text-[11px] text-white/70">Navigation Preview</span>
            </div>
            {sectionVisibility.heroSection && (
              <div className="space-y-3 rounded-card bg-charcoal p-5 text-white">
                {sectionVisibility.heroTitle && (
                  <h2 className="font-display text-3xl font-bold uppercase">{heroTitle || 'Hero Title'}</h2>
                )}
                {sectionVisibility.heroDescription && (
                  <p className="text-sm text-white/80">{heroDescription}</p>
                )}
                {sectionVisibility.heroCtaButtons && (
                  <span className="inline-block rounded-btn bg-accent px-4 py-2 text-xs font-semibold">
                    {heroCtaLabel}
                  </span>
                )}
              </div>
            )}
            {sectionVisibility.aboutSection && (
              <div className="rounded-card border border-border bg-surface p-4">
                <p className="text-xs font-bold uppercase text-muted">About Preview</p>
                <p className="mt-1 font-semibold text-ink">{aboutHeading}</p>
                <p className="mt-1 text-xs text-muted">{aboutBody}</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
