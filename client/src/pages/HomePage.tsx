import { useMemo } from 'react';
import { HeroSection } from '@/features/home/HeroSection';
import { ShowroomTrustStrip } from '@/features/home/ShowroomTrustStrip';
import { FeaturedVehiclesSection } from '@/features/home/FeaturedVehiclesSection';
import { CategoryBrowseSection } from '@/features/home/CategoryBrowseSection';
import { RecentVehiclesSection } from '@/features/home/RecentVehiclesSection';
import { WhyChooseUsSection } from '@/features/home/WhyChooseUsSection';
import { HowItWorksSection } from '@/features/home/HowItWorksSection';
import { ShowroomIntroSection } from '@/features/home/ShowroomIntroSection';
import { SeoHead } from '@/components/common/SeoHead';
import { resolveBusinessContact } from '@/constants/businessInfo';
import { usePublicSettings } from '@/hooks/usePublicData';
import { getOptimizedImageUrl } from '@/utils/imagekit';

export function HomePage() {
  const { data: settings } = usePublicSettings();
  const contact = resolveBusinessContact(settings);

  const shopName = contact.shopName;
  const seoTitle =
    settings?.seoDefaults?.title ||
    `${shopName} | Two-Wheelers in Katargam, Surat`;
  const seoDescription =
    settings?.seoDefaults?.description ||
    'Explore new and second-hand motorcycles and scooters in Katargam, Surat since 1996. Browse stock online and visit Shree Shayona Auto Point.';
  const rawOgUrl = settings?.seoDefaults?.ogImage?.url || settings?.heroImage?.url;
  const ogImage = rawOgUrl ? getOptimizedImageUrl(rawOgUrl, { width: 1200 }) : undefined;

  const jsonLd = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'AutoDealer',
        name: shopName,
        url: origin || undefined,
        address: {
          '@type': 'PostalAddress',
          streetAddress: contact.address,
          addressLocality: 'Surat',
          addressRegion: 'GJ',
          postalCode: '395004',
          addressCountry: 'IN',
        },
        telephone: `+91${contact.phone}`,
        openingHours: 'Mo-Su 10:00-20:00',
        ...(ogImage ? { image: ogImage } : {}),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: shopName,
        url: origin || undefined,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${origin}/vehicles?search={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    ];
  }, [shopName, contact.address, contact.phone, ogImage]);

  const visibility = settings?.sectionVisibility;
  const show = (key: keyof NonNullable<typeof visibility>) => visibility?.[key] !== false;

  return (
    <>
      <SeoHead
        title={seoTitle}
        description={seoDescription}
        canonicalPath="/"
        ogImage={ogImage}
        jsonLd={jsonLd}
      />
      {show('heroSection') && <HeroSection settings={settings} />}
      {show('trustStrip') && <ShowroomTrustStrip />}
      {show('featuredVehicles') && <FeaturedVehiclesSection />}
      {show('categoriesSection') && <CategoryBrowseSection />}
      {show('recentVehicles') && <RecentVehiclesSection />}
      {show('whyChooseUs') && <WhyChooseUsSection settings={settings} />}
      {show('howItWorks') && <HowItWorksSection settings={settings} />}
      {(show('aboutSection') || show('contactSection')) && (
        <ShowroomIntroSection settings={settings} />
      )}
    </>
  );
}
