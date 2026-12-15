import { useEffect } from 'react';

interface SeoHeadProps {
  title: string;
  description: string;
  canonicalPath?: string;
  ogImage?: string;
  ogType?: 'website' | 'product';
  robots?: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>> | null;
}

const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
};

const removeMeta = (attr: 'name' | 'property', key: string) => {
  const el = document.querySelector(`meta[${attr}="${key}"]`);
  if (el) el.remove();
};

const normalizePath = (rawPath: string) => {
  if (!rawPath || rawPath === '/') return '/';
  return rawPath.replace(/\/+$/, '');
};

export function SeoHead({
  title,
  description,
  canonicalPath,
  ogImage,
  ogType = 'website',
  robots = 'index, follow',
  jsonLd = null,
}: SeoHeadProps) {
  useEffect(() => {
    const origin = window.location.origin.replace(/\/+$/, '');
    const normalizedPath = canonicalPath
      ? normalizePath(canonicalPath)
      : normalizePath(window.location.pathname);
    const canonicalUrl = normalizedPath === '/' ? `${origin}/` : `${origin}${normalizedPath}`;

    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', robots);
    upsertMeta('property', 'og:site_name', 'Shree Shayona Auto Point');
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:url', canonicalUrl);

    upsertMeta('name', 'twitter:card', ogImage ? 'summary_large_image' : 'summary');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);

    if (ogImage) {
      upsertMeta('property', 'og:image', ogImage);
      upsertMeta('name', 'twitter:image', ogImage);
    } else {
      removeMeta('property', 'og:image');
      removeMeta('name', 'twitter:image');
    }

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    const scriptId = 'ssap-structured-data';
    const existingScript = document.getElementById(scriptId);
    if (existingScript) {
      existingScript.remove();
    }

    if (jsonLd) {
      const payload = Array.isArray(jsonLd)
        ? jsonLd.length === 1
          ? jsonLd[0]
          : { '@context': 'https://schema.org', '@graph': jsonLd.map(({ '@context': _c, ...rest }) => rest) }
        : jsonLd;
      const script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(payload);
      document.head.appendChild(script);
    }

    return () => {
      const s = document.getElementById(scriptId);
      if (s) s.remove();
    };
  }, [title, description, canonicalPath, ogImage, ogType, robots, jsonLd]);

  return null;
}
