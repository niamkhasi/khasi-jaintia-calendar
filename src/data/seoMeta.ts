export interface RouteSeoMeta {
  title: string;
  description: string;
  canonical: string;
  robots: 'index, follow' | 'noindex, nofollow';
}

export const SITE_ORIGIN = 'https://khasijaintiacalendar.com';
export const DEFAULT_SEO_IMAGE = `${SITE_ORIGIN}/khasi-jaintia-logo-2026.png?v=20261111`;
export const SITE_NAME = 'Khasi Jaintia Calendar';

export const SEO_ROUTES: Record<string, RouteSeoMeta> = {
  '/': {
    title: 'Khasi Jaintia Calendar | 8 Sngi Iew, Holidays & Finder',
    description:
      'Traditional Khasi Jaintia calendar with 8-day week, 13 months of 28 days, Sngi Iew dates, holidays and market day finder.',
    canonical: `${SITE_ORIGIN}/`,
    robots: 'index, follow',
  },
  '/about': {
    title: 'About Khasi Jaintia Calendar | History & Tradition',
    description:
      'Learn about the Khasi Jaintia calendar, its 8 Sngi Iew week, 13 months, and how this traditional calendar is used today.',
    canonical: `${SITE_ORIGIN}/about`,
    robots: 'index, follow',
  },
  '/finder': {
    title: 'Sngi Iew Finder | Find Khasi Market Day by Date',
    description:
      'Find Sngi Iew for any date instantly. Enter a date to know which Khasi market day it is, with past and future dates.',
    canonical: `${SITE_ORIGIN}/finder`,
    robots: 'index, follow',
  },
  '/holidays': {
    title: 'Khasi Jaintia Holidays 2026 | Holiday List & Dates',
    description:
      'See Khasi Jaintia holidays with dates, including traditional festivals and public holidays in Meghalaya for the full year.',
    canonical: `${SITE_ORIGIN}/holidays`,
    robots: 'index, follow',
  },
  '/guide': {
    title: 'How Khasi Jaintia Calendar Works | Complete Guide',
    description:
      'Simple guide to the Khasi Jaintia calendar: 8-day week, 13 months of 28 days, month names, and how to read Sngi Iew dates.',
    canonical: `${SITE_ORIGIN}/guide`,
    robots: 'index, follow',
  },
  '/articles': {
    title: 'Khasi Jaintia Articles | Culture, Calendar & Festivals',
    description:
      'Read articles about Khasi Jaintia culture, calendar, Sngi Iew, traditional festivals, history and important dates.',
    canonical: `${SITE_ORIGIN}/articles`,
    robots: 'index, follow',
  },
  '/contact': {
    title: 'Contact Us | Khasi Jaintia Calendar',
    description:
      'Contact Khasi Jaintia Calendar for corrections, holiday updates, suggestions or any question about Sngi Iew dates.',
    canonical: `${SITE_ORIGIN}/contact`,
    robots: 'index, follow',
  },
  '/terms': {
    title: 'Terms & Privacy | Khasi Jaintia Calendar',
    description:
      'Terms of use and privacy policy for Khasi Jaintia Calendar app and website. Read how we handle your data and content.',
    canonical: `${SITE_ORIGIN}/terms`,
    robots: 'index, follow',
  },
  '/add-holiday': {
    title: 'Add Holiday | Khasi Jaintia Calendar',
    description:
      'Submit a Khasi Jaintia holiday or festival date for review and help keep the holiday list correct for everyone.',
    canonical: `${SITE_ORIGIN}/add-holiday`,
    robots: 'index, follow',
  },
  '/upcoming-festivals': {
    title: 'Upcoming Festivals | Khasi Jaintia Calendar',
    description:
      'Discover upcoming Khasi and Jaintia festivals and Meghalaya public holidays with dates, Khasi month names, Sngi Iew days and cultural details.',
    canonical: `${SITE_ORIGIN}/upcoming-festivals`,
    robots: 'index, follow',
  },
  '/rules': {
    title: 'Holiday Submission Rules | Khasi Jaintia Calendar',
    description:
      'Read Jingmana and submission rules for adding public holidays to Khasi Jaintia Calendar, including temporary and permanent slots and review standards.',
    canonical: `${SITE_ORIGIN}/rules`,
    robots: 'index, follow',
  },
  '/help': {
    title: 'Help & Support | Khasi Jaintia Calendar',
    description:
      'Get help and support for Khasi Jaintia Calendar. Contact admin on WhatsApp or email, report incorrect holiday dates, or ask about submissions.',
    canonical: `${SITE_ORIGIN}/help`,
    robots: 'index, follow',
  },
  '/privacy-policy': {
    title: 'Privacy Policy | Khasi Jaintia Calendar',
    description:
      'Read the Khasi Jaintia Calendar privacy policy to learn how we handle public holiday submissions, Google Sign-In, device-only marks and ads.',
    canonical: `${SITE_ORIGIN}/privacy-policy`,
    robots: 'index, follow',
  },
  '/sources-disclaimer': {
    title: 'Sources & Disclaimer | Khasi Jaintia Calendar',
    description:
      'Read the official disclaimer and public sources for Khasi Jaintia Calendar. KJ Calendar is an independent community calendar app, not government.',
    canonical: `${SITE_ORIGIN}/sources-disclaimer`,
    robots: 'index, follow',
  },
  '/add-widget': {
    title: 'Add Home Screen Widget | Khasi Jaintia Calendar',
    description:
      'Preview and pin Khasi Jaintia Calendar home screen widgets on Android to check today’s Khasi date and Sngi Iew market day.',
    canonical: `${SITE_ORIGIN}/add-widget`,
    robots: 'noindex, nofollow',
  },
  '/admin': {
    title: 'Admin | Khasi Jaintia Calendar',
    description: 'Administrator area for Khasi Jaintia Calendar.',
    canonical: `${SITE_ORIGIN}/admin`,
    robots: 'noindex, nofollow',
  },
};

export function normalizeSeoPath(pathname: string): string {
  if (!pathname) return '/';
  const cleaned = pathname.split('?')[0].split('#')[0].trim().toLowerCase().replace(/\/+$/, '');
  return cleaned === '' ? '/' : cleaned;
}

export function getSeoForPath(pathname: string): RouteSeoMeta {
  const normalized = normalizeSeoPath(pathname);
  if (normalized === '/admin' || normalized.startsWith('/admin/')) {
    return SEO_ROUTES['/admin'];
  }
  return SEO_ROUTES[normalized] ?? SEO_ROUTES['/'];
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function injectSeoIntoHtml(html: string, pathname: string): string {
  const seo = getSeoForPath(pathname);
  const title = escapeHtmlAttr(seo.title);
  const description = escapeHtmlAttr(seo.description);
  const canonical = escapeHtmlAttr(seo.canonical);
  const robots = escapeHtmlAttr(seo.robots);

  let updated = html;
  updated = updated.replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`);
  updated = updated.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${description}" />`
  );
  updated = updated.replace(
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="robots" content="${robots}" />`
  );
  updated = updated.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${canonical}" />`
  );
  updated = updated.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${title}" />`
  );
  updated = updated.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${description}" />`
  );
  updated = updated.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${canonical}" />`
  );
  updated = updated.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${title}" />`
  );
  updated = updated.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${description}" />`
  );

  return updated;
}
