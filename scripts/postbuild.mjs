#!/usr/bin/env node
/**
 * Post-build: zero-redirect static routing, per-route SEO, sitemap, robots, OG image.
 *
 * GitHub Pages serves files, not SPA rewrites. For every route we copy the built
 * index.html into its own directory so each URL is answered with a 200 and zero
 * redirects. Client-side navigation is handled by React Router; unknown URLs get
 * the SPA shell through 404.html and render the in-app 404 page (no bounce).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const API = path.join(ROOT, 'public', 'api', 'v1');

const SITE_URL = (process.env.SITE_URL || 'https://jaspersoosaar25.github.io/appdoze').replace(/\/+$/, '');
const PAGE_SIZE = 24;

const readJson = async (file, fallback) => {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    return fallback;
  }
};

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const escapeXml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const truncate = (value = '', max = 158) => {
  const clean = String(value).replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).replace(/\s+\S*$/, '').trim()}…`;
};

function applySeo(template, { title, description, canonical, image, type = 'website', robots = 'index,follow', jsonLd }) {
  let html = template;
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(title)}</title>`);
  html = html.replace('<meta name="description" content="__DESCRIPTION__" />', `<meta name="description" content="${escapeHtml(description)}" />`);
  html = html.replace('<meta name="robots" content="index,follow" />', `<meta name="robots" content="${robots}" />`);
  html = html.replace(/(<link rel="canonical" href=")[^"]*(" \/>)/, `$1${escapeHtml(canonical)}$2`);
  html = html.replace(/(<meta property="og:title" content=")[^"]*(" \/>)/, `$1${escapeHtml(title)}$2`);
  html = html.replace(/(<meta property="og:description" content=")[^"]*(" \/>)/, `$1${escapeHtml(description)}$2`);
  html = html.replace(/(<meta property="og:url" content=")[^"]*(" \/>)/, `$1${escapeHtml(canonical)}$2`);
  html = html.replace(/(<meta property="og:type" content=")[^"]*(" \/>)/, `$1${type}$2`);
  html = html.replace(/(<meta name="twitter:title" content=")[^"]*(" \/>)/, `$1${escapeHtml(title)}$2`);
  html = html.replace(/(<meta name="twitter:description" content=")[^"]*(" \/>)/, `$1${escapeHtml(description)}$2`);
  if (image) {
    html = html.replace(/(<meta property="og:image" content=")[^"]*(" \/>)/, `$1${escapeHtml(image)}$2`);
    html = html.replace(/(<meta name="twitter:image" content=")[^"]*(" \/>)/, `$1${escapeHtml(image)}$2`);
  }
  if (jsonLd) {
    html = html.replace('</head>', `    <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>\n  </head>`);
  }
  return html;
}

async function writeRoute(route, template) {
  const rel = route.path === '/' ? '' : route.path.replace(/^\/+|\/+$/g, '');
  const dir = rel ? path.join(DIST, ...rel.split('/')) : DIST;
  await fs.mkdir(dir, { recursive: true });
  const html = applySeo(template, route);
  await fs.writeFile(path.join(dir, 'index.html'), html, 'utf8');
}

async function makeOgImage() {
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      <radialGradient id="glow" cx="78%" cy="0%" r="80%">
        <stop offset="0%" stop-color="#ff5a3c" stop-opacity="0.42"/>
        <stop offset="55%" stop-color="#ff5a3c" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="#08090b" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.07"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </linearGradient>
      <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
        <path d="M60 0H0V60" fill="none" stroke="rgba(255,255,255,0.045)" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="1200" height="630" fill="#08090b"/>
    <rect width="1200" height="630" fill="url(#grid)"/>
    <rect width="1200" height="630" fill="url(#glow)"/>
    <rect x="0.5" y="0.5" width="1199" height="629" fill="none" stroke="rgba(255,255,255,0.09)"/>
    <g transform="translate(72 64)">
      <rect width="52" height="52" rx="14" fill="#101217" stroke="rgba(255,255,255,0.18)"/>
      <path d="M26 11v19m0 0-8-8m8 8 8-8" fill="none" stroke="#ff5a3c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M14 39h24" stroke="#f4efe6" stroke-width="3.6" stroke-linecap="round"/>
      <text x="68" y="35" font-family="Segoe UI, Arial, sans-serif" font-size="31" font-weight="700" fill="#f4efe6" letter-spacing="-1">App<tspan fill="#ff5a3c" font-family="Georgia, serif" font-style="italic" font-weight="400">Doze</tspan></text>
    </g>
    <text x="72" y="232" font-family="Segoe UI, Arial, sans-serif" font-size="92" font-weight="700" fill="#f4efe6" letter-spacing="-4">Every app you need.</text>
    <text x="72" y="344" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="104" fill="#f4efe6" letter-spacing="-1">No runaround<tspan fill="#ff5a3c">.</tspan></text>
    <text x="76" y="420" font-family="Segoe UI, Arial, sans-serif" font-size="27" fill="#9a9da6">Windows · Mac · Android · direct mirrors on every listing</text>
    <g transform="translate(72 500)">
      <rect width="286" height="58" rx="29" fill="#ff5a3c"/>
      <text x="143" y="37" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="700" fill="#1a0905">Browse the archive →</text>
      <text x="326" y="37" font-family="Consolas, monospace" font-size="20" fill="#7c8089">ZERO REDIRECTS · OPEN JSON API</text>
    </g>
    <circle cx="1040" cy="140" r="150" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="1"/>
    <circle cx="1040" cy="140" r="96" fill="none" stroke="rgba(255,90,60,0.3)" stroke-width="1"/>
    <circle cx="1040" cy="140" r="42" fill="rgba(255,90,60,0.18)" stroke="#ff5a3c" stroke-width="1.5"/>
  </svg>`;
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(path.join(DIST, 'og.png'));
}

async function main() {
  const template = await fs.readFile(path.join(DIST, 'index.html'), 'utf8');
  if (!template.includes('__TITLE__')) throw new Error('dist/index.html is missing SEO placeholders');

  const [apps, categories, tags, pages, meta, popular] = await Promise.all([
    readJson(path.join(API, 'apps.json'), []),
    readJson(path.join(API, 'categories.json'), []),
    readJson(path.join(API, 'tags.json'), []),
    readJson(path.join(API, 'pages.json'), []),
    readJson(path.join(API, 'meta.json'), null),
    readJson(path.join(API, 'popular.json'), [])
  ]);

  if (!apps.length) throw new Error('No apps found in public/api/v1/apps.json — run the scraper first.');

  const ogImage = `${SITE_URL}/og.png`;
  const routes = [];
  const sitemap = [];
  const add = (route, { inSitemap = true, priority = 0.5, changefreq = 'weekly', lastmod } = {}) => {
    routes.push({ ...route, canonical: `${SITE_URL}${route.path}`, image: route.image || ogImage, type: route.type || 'website' });
    if (inSitemap) sitemap.push({ loc: `${SITE_URL}${route.path}`, priority, changefreq, lastmod });
  };

  const siteDescription =
    'A calmer, faster index of Windows, Mac and Android software. Every release, its mirrors and install details on one page — no countdowns, redirect pages or link shorteners.';

  add(
    {
      path: '/',
      title: 'AppDoze — Every app you need. No runaround.',
      description: truncate(siteDescription),
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'AppDoze',
        url: `${SITE_URL}/`,
        potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/search/?q={search_term_string}`, 'query-input': 'required name=search_term_string' }
      }
    },
    { priority: 1.0, changefreq: 'daily' }
  );

  add({ path: '/apps/', title: 'All apps — AppDoze', description: `Browse all ${apps.length.toLocaleString('en-US')} apps in the archive. Filter by Windows, Mac, Android or category and open any listing for direct download mirrors.` }, { priority: 0.8, changefreq: 'daily' });
  const appPages = Math.ceil(apps.length / PAGE_SIZE);
  for (let page = 2; page <= appPages; page += 1) {
    add({ path: `/apps/page/${page}/`, title: `All apps · Page ${page} — AppDoze`, description: `Page ${page} of the full AppDoze catalogue — Windows, Mac and Android software with direct mirrors.` }, { priority: 0.35 });
  }

  // Categories + pagination
  for (const category of categories) {
    const count = category.count || 0;
    const path = category.path || `/category/${category.slug}/`;
    const desc =
      category.slug === 'windows'
        ? `All ${count} Windows apps in the archive — office tools, graphics, multimedia, security and system utilities with direct mirrors.`
        : category.slug === 'mac'
          ? `All ${count} Mac apps in the archive — creative tools and everyday utilities for macOS with direct mirrors.`
          : category.slug === 'android'
            ? `All ${count} Android apps in the archive, organised for quick browsing and direct mirrors.`
            : `Browse ${count} ${category.name} apps on AppDoze — versions, screenshots, an install guide and direct download mirrors on every listing.`;
    add({ path, title: `${category.name} apps — AppDoze`, description: truncate(desc) }, { priority: category.parent ? 0.55 : 0.75, changefreq: 'daily' });
    const totalPages = Math.ceil(count / PAGE_SIZE);
    for (let page = 2; page <= totalPages; page += 1) {
      add({ path: `${path}page/${page}/`, title: `${category.name} apps · Page ${page} — AppDoze`, description: truncate(`${category.name} apps — page ${page} of ${totalPages}.`) }, { priority: 0.3 });
    }
  }

  // Tags (query-param pagination doesn't need separate stubs)
  for (const tag of tags) {
    add({ path: `/tag/${tag.slug}/`, title: `#${tag.name} — AppDoze`, description: truncate(`${tag.count} ${tag.count === 1 ? 'app' : 'apps'} tagged “${tag.name}” on AppDoze, with direct download mirrors and install details.`) }, { priority: 0.25 });
  }

  add({ path: '/search/', title: 'Search the archive — AppDoze', description: 'Search every app in the AppDoze archive from one box. Filter results by platform and category, then sort them your way.' }, { priority: 0.3 });
  add({ path: '/api/', title: 'Open JSON API & scraper — AppDoze', description: 'The whole catalogue as static JSON: apps, categories, tags, pages and direct mirrors. Keyless, CORS-open, with an open-source incremental scraper.' }, { priority: 0.5 });
  add({ path: '/about/', title: 'About this redesign — AppDoze', description: 'Same archive, new rules: zero redirects, mirrors on every listing, open JSON data and an automatic incremental sync.' }, { priority: 0.4 });

  for (const page of pages) {
    add({ path: `/${page.slug}/`, title: `${page.name} — AppDoze`, description: truncate(page.excerpt || `${page.name} for AppDoze.`), changefreq: 'monthly' }, { priority: 0.2 });
  }

  // Apps
  for (const app of apps) {
    const title = `${app.name}${app.version ? ` ${app.version}` : ''} — Download mirrors & details — AppDoze`;
    const description = truncate(
      app.excerpt || `Download ${app.name}${app.version ? ` ${app.version}` : ''} from direct third-party mirrors, with screenshots, install notes and details on AppDoze.`
    );
    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: app.name,
      url: `${SITE_URL}/${app.slug}/`,
      description: app.excerpt || description,
      applicationCategory: (app.categories || []).find((slug) => !['windows', 'mac', 'android', 'unix', 'uncategorized'].includes(slug)) || 'Utilities',
      operatingSystem: (app.categories || []).filter((slug) => ['windows', 'mac', 'android', 'unix'].includes(slug)).join(', ') || undefined,
      softwareVersion: app.version || undefined,
      ...(app.votes > 0 && app.rating > 0 ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: app.rating, ratingCount: app.votes } } : {})
    };
    add(
      {
        path: `/${app.slug}/`,
        title,
        description,
        jsonLd,
        image: app.icon ? `${SITE_URL}/${app.icon}` : ogImage
      },
      { priority: 0.6, changefreq: 'weekly', lastmod: app.modifiedAt || app.modified }
    );
  }

  await Promise.all(routes.map((route) => writeRoute(route, template)));
  void popular;

  // 404 shell: served by GitHub Pages for unknown URLs, then the SPA renders <NotFoundPage />.
  const notFound = applySeo(template, {
    title: 'Page not found — AppDoze',
    description: 'That page is not in the archive. Search for the app or head back to the index.',
    canonical: `${SITE_URL}/404/`,
    robots: 'noindex,follow',
    image: ogImage
  });
  await fs.writeFile(path.join(DIST, '404.html'), notFound, 'utf8');

  // sitemap.xml
  const latest = meta?.generatedAt?.slice(0, 10) || new Date().toISOString().slice(0, 10);
  const urls = sitemap
    .map(
      (entry) =>
        `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>\n    <lastmod>${escapeXml((entry.lastmod || latest).slice(0, 10))}</lastmod>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority.toFixed(2)}</priority>\n  </url>`
    )
    .join('\n');
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  await fs.writeFile(path.join(DIST, 'sitemap.xml'), sitemapXml, 'utf8');

  await fs.writeFile(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`, 'utf8');
  await fs.writeFile(path.join(DIST, '.nojekyll'), '', 'utf8');

  await makeOgImage();

  const counts = await fs.readdir(DIST, { recursive: true });
  console.log(`[postbuild] routes written: ${routes.length} (+404.html)`);
  console.log(`[postbuild] sitemap URLs: ${sitemap.length}`);
  console.log(`[postbuild] dist entries: ${counts.length}`);
  console.log(`[postbuild] site URL: ${SITE_URL}`);
}

main().catch((error) => {
  console.error('[postbuild] failed:', error);
  process.exitCode = 1;
});
