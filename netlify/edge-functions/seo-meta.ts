import type { Context } from 'https://edge.netlify.com';

const STATIC_EXT_RE = /\.(js|css|png|jpg|jpeg|webp|svg|ico|woff2?|json|map)$/i;

const escapeAttr = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const resolveBackendOrigin = (): string => {
  const candidates = [
    Deno.env.get('API_ORIGIN'),
    Deno.env.get('VITE_API_ORIGIN'),
    Deno.env.get('VITE_API_URL'),
    Deno.env.get('VITE_API_BASE_URL'),
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      return new URL(candidate.trim()).origin;
    } catch {
      const cleaned = candidate.trim().replace(/\/api\/v1\/?$/i, '').replace(/\/+$/, '');
      if (cleaned) return cleaned;
    }
  }
  return '';
};

export default async function handler(request: Request, context: Context) {
  const url = new URL(request.url);
  const apiOrigin = resolveBackendOrigin();

  // Proxy /sitemap.xml and /robots.txt dynamically from the configured Render backend
  if (
    request.method === 'GET' &&
    (url.pathname === '/sitemap.xml' || url.pathname === '/robots.txt') &&
    apiOrigin
  ) {
    try {
      const upstream = await fetch(`${apiOrigin}${url.pathname}`, {
        headers: { Accept: url.pathname === '/sitemap.xml' ? 'application/xml' : 'text/plain' },
      });
      if (upstream.ok) {
        const body = await upstream.text();
        return new Response(body, {
          status: upstream.status,
          headers: {
            'content-type':
              upstream.headers.get('content-type') ||
              (url.pathname === '/sitemap.xml'
                ? 'application/xml; charset=utf-8'
                : 'text/plain; charset=utf-8'),
            'cache-control': 'public, max-age=300',
          },
        });
      }
    } catch {
      // Fall through if upstream is warming up
    }
  }

  // Skip non-HTML assets, API paths, and redirects
  if (
    request.method !== 'GET' ||
    STATIC_EXT_RE.test(url.pathname) ||
    url.pathname === '/sitemap.xml' ||
    url.pathname === '/robots.txt' ||
    url.pathname.startsWith('/api/')
  ) {
    return context.next();
  }

  const response = await context.next();
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html') || !apiOrigin) {
    return response;
  }

  try {
    const metaUrl = `${apiOrigin}/api/public/seo/meta?path=${encodeURIComponent(url.pathname)}`;
    const metaRes = await fetch(metaUrl, {
      headers: { Accept: 'application/json' },
    });
    if (!metaRes.ok) {
      return response;
    }

    const payload = await metaRes.json();
    const meta = payload?.data;
    if (!meta) {
      return response;
    }

    if (meta.redirectTo) {
      return Response.redirect(`${url.origin}${meta.redirectTo}`, 301);
    }

    let html = await response.text();
    const safeTitle = escapeAttr(String(meta.title || 'Shree Shayona Auto Point'));
    const safeDesc = escapeAttr(String(meta.description || ''));
    const safeCanonical = escapeAttr(String(meta.canonicalUrl || url.href));
    const safeRobots = escapeAttr(String(meta.robots || 'index, follow'));
    const safeImage = meta.ogImage ? escapeAttr(String(meta.ogImage)) : '';
    const safeType = escapeAttr(String(meta.ogType || 'website'));

    html = html.replace(/<title>.*?<\/title>/is, `<title>${safeTitle}</title>`);

    const injectedTags = [
      `<meta name="description" content="${safeDesc}" />`,
      `<meta name="robots" content="${safeRobots}" />`,
      `<link rel="canonical" href="${safeCanonical}" />`,
      `<meta property="og:title" content="${safeTitle}" />`,
      `<meta property="og:description" content="${safeDesc}" />`,
      `<meta property="og:type" content="${safeType}" />`,
      `<meta property="og:url" content="${safeCanonical}" />`,
      safeImage ? `<meta property="og:image" content="${safeImage}" />` : '',
      `<meta name="twitter:card" content="${safeImage ? 'summary_large_image' : 'summary'}" />`,
      `<meta name="twitter:title" content="${safeTitle}" />`,
      `<meta name="twitter:description" content="${safeDesc}" />`,
      safeImage ? `<meta name="twitter:image" content="${safeImage}" />` : '',
      meta.jsonLd
        ? `<script id="ssap-edge-jsonld" type="application/ld+json">${JSON.stringify(meta.jsonLd)}</script>`
        : '',
    ]
      .filter(Boolean)
      .join('\n    ');

    html = html.replace('</head>', `    ${injectedTags}\n  </head>`);

    return new Response(html, {
      status: meta.robots?.startsWith('noindex') && url.pathname.startsWith('/vehicles/') ? 404 : response.status,
      headers: {
        ...Object.fromEntries(response.headers.entries()),
        'content-type': 'text/html; charset=utf-8',
      },
    });
  } catch {
    return response;
  }
}
