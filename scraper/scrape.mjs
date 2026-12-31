#!/usr/bin/env node
/**
 * AppDoze scraper
 * ---------------
 * Builds the static JSON API that powers the redesigned site:
 *
 *   public/api/v1/apps.json              catalog index (search, listings, cards)
 *   public/api/v1/apps/<slug>.json       full app detail (description, downloads, comments)
 *   public/api/v1/categories.json        category tree with real counts + paths
 *   public/api/v1/tags.json              tags in use
 *   public/api/v1/pages.json             static pages (privacy, copyright, …)
 *   public/api/v1/popular.json           popular app slugs in source order
 *   public/api/v1/meta.json              snapshot metadata + counts
 *   public/api/v1/index.json             API directory / docs
 *
 * It also downloads and optimises app icons + screenshots into public/icons and
 * public/screenshots (WebP through the Jetpack/Photon resize CDN, sharp locally).
 *
 * Raw responses are cached in .scraper-cache so an interrupted run resumes where
 * it stopped. Use `npm run scrape:refresh` to ignore the cache.
 *
 * The source site is a WordPress blog, so all content comes from its public
 * REST API and public pages. No login, no private endpoints, no redirect URLs.
 */
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cheerio from 'cheerio';
import sanitizeHtml from 'sanitize-html';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(ROOT, '.scraper-cache');
const APP_CACHE_DIR = path.join(CACHE_DIR, 'apps');
const WP_CACHE_DIR = path.join(CACHE_DIR, 'wp');
const PUBLIC_DIR = path.join(ROOT, 'public');
const API_DIR = path.join(PUBLIC_DIR, 'api', 'v1');
const APPS_API_DIR = path.join(API_DIR, 'apps');
const ICON_DIR = path.join(PUBLIC_DIR, 'icons');
const SHOT_DIR = path.join(PUBLIC_DIR, 'screenshots');

const ORIGIN = 'https://appdoze.net';
const USER_AGENT =
  'AppDozeRedesignScraper/1.0 (personal redesign archive; +https://github.com/JasperSoosaar25/appdoze-redesign)';

const args = new Set(process.argv.slice(2));
const REFRESH = args.has('--refresh');
const INCREMENTAL = args.has('--incremental');
const NO_MEDIA = args.has('--no-media');
const NO_PAGES = args.has('--no-pages');
const NO_BUILD = args.has('--no-build');
const argValue = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? Number(hit.split('=')[1]) : fallback;
};
const PAGE_CONCURRENCY = Math.max(1, argValue('concurrency', 5));
const MEDIA_CONCURRENCY = Math.max(1, argValue('media-concurrency', 6));
const LIMIT = argValue('limit', 0);

const startedAt = Date.now();
const stamp = () => new Date().toISOString().slice(11, 19);
const log = (...parts) => console.log(`[${stamp()}]`, ...parts);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------
function decodeEntities(value = '') {
  return value
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&hellip;/g, '…')
    .replace(/&amp;/g, '&')
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/&#8212;|&mdash;/g, '—')
    .replace(/&#8217;|&rsquo;|&#039;|&apos;/g, "'")
    .replace(/&#8220;|&ldquo;/g, '“')
    .replace(/&#8221;|&rdquo;/g, '”');
}

const compactText = (value = '') => decodeEntities(String(value)).replace(/\s+/g, ' ').trim();

function excerptFrom(text, max = 190) {
  const clean = compactText(text);
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max).replace(/\s+\S*$/, '').trim()}…`;
}

function stripTags(html = '') {
  return compactText(String(html).replace(/<[^>]+>/g, ' '));
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function readJson(file) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

async function writeJson(file, value, pretty = false) {
  await ensureDir(path.dirname(file));
  await fs.writeFile(file, JSON.stringify(value, null, pretty ? 2 : 0), 'utf8');
}

async function fetchWithRetry(url, { as = 'text', retries = 4, timeout = 45000 } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        redirect: 'follow',
        headers: {
          'user-agent': USER_AGENT,
          accept: as === 'json' ? 'application/json,text/plain,*/*' : 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'accept-language': 'en-US,en;q=0.8'
        },
        signal: AbortSignal.timeout(timeout)
      });
      if (!response.ok) {
        if (response.status === 404) return { notFound: true, status: 404 };
        throw new Error(`HTTP ${response.status}`);
      }
      if (as === 'buffer') {
        const buffer = Buffer.from(await response.arrayBuffer());
        return { buffer, status: response.status, contentType: response.headers.get('content-type') || '', url: response.url };
      }
      const text = await response.text();
      if (as === 'json') {
        try {
          return { data: JSON.parse(text), status: response.status, headers: response.headers, url: response.url };
        } catch {
          throw new Error('Invalid JSON response');
        }
      }
      return { text, status: response.status, headers: response.headers, url: response.url };
    } catch (error) {
      lastError = error;
      if (attempt < retries) await sleep(500 * 2 ** (attempt - 1) + Math.random() * 300);
    }
  }
  throw new Error(`fetch failed (${url}): ${lastError?.message || lastError}`);
}

async function pool(items, concurrency, worker, label = 'items') {
  const results = new Array(items.length);
  let next = 0;
  let done = 0;
  const total = items.length;
  const reportEvery = total > 400 ? 100 : Math.max(10, Math.floor(total / 5));
  async function run() {
    while (true) {
      const index = next;
      next += 1;
      if (index >= total) return;
      try {
        results[index] = await worker(items[index], index);
      } catch (error) {
        results[index] = { __error: error.message };
      }
      done += 1;
      if (done % reportEvery === 0 || done === total) {
        const elapsed = (Date.now() - startedAt) / 1000;
        const rate = done / Math.max(elapsed, 0.1);
        const eta = rate > 0 ? Math.round((total - done) / rate) : 0;
        log(`${label}: ${done}/${total} (${rate.toFixed(1)}/s, ~${eta}s left)`);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, total) }, run));
  return results;
}

// ---------------------------------------------------------------------------
// Sanitising scraped WordPress HTML
// ---------------------------------------------------------------------------
const sharedSanitize = {
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  disallowedTagsMode: 'discard',
  transformTags: {
    a(tagName, attribs) {
      let href = (attribs.href || '').trim();
      if (href.startsWith('/')) href = `${ORIGIN}${href}`;
      if (!/^https?:\/\//i.test(href) && !/^mailto:/i.test(href)) return { tagName: 'span', attribs: {} };
      return {
        tagName: 'a',
        attribs: {
          href,
          ...(attribs.title ? { title: attribs.title } : {}),
          target: '_blank',
          rel: 'noopener noreferrer nofollow'
        }
      };
    }
  }
};

function cleanContentHtml(html = '') {
  return sanitizeHtml(String(html), {
    ...sharedSanitize,
    allowedTags: [
      'h2', 'h3', 'h4', 'h5', 'p', 'ul', 'ol', 'li', 'strong', 'em', 'b', 'i', 'br', 'a',
      'blockquote', 'code', 'pre', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'img'
    ],
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'width', 'height', 'loading']
    },
    transformTags: {
      ...sharedSanitize.transformTags,
      img(tagName, attribs) {
        return {
          tagName: 'img',
          attribs: {
            ...(attribs.src ? { src: attribs.src } : {}),
            ...(attribs.alt ? { alt: attribs.alt } : { alt: '' }),
            loading: 'lazy'
          }
        };
      }
    }
  })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cleanNoteHtml(html = '') {
  return sanitizeHtml(String(html), {
    ...sharedSanitize,
    allowedTags: ['p', 'strong', 'em', 'b', 'i', 'br', 'ul', 'ol', 'li', 'a', 'code'],
    allowedAttributes: { a: ['href', 'title', 'target', 'rel'] }
  }).trim();
}

function cleanCommentHtml(html = '') {
  return sanitizeHtml(String(html), {
    ...sharedSanitize,
    allowedTags: ['p', 'a', 'strong', 'em', 'b', 'i', 'br', 'blockquote', 'code'],
    allowedAttributes: { a: ['href', 'title', 'target', 'rel'] }
  }).trim();
}

// ---------------------------------------------------------------------------
// WordPress REST API
// ---------------------------------------------------------------------------
async function fetchWpCollection(endpoint, fields, { refresh = false, label = endpoint } = {}) {
  const cacheFile = path.join(WP_CACHE_DIR, `${label.replace(/[^\w-]+/g, '_')}.json`);
  if (!refresh && !REFRESH) {
    const cached = await readJson(cacheFile);
    if (cached) {
      log(`cache hit wp/${label} (${cached.length})`);
      return cached;
    }
  }
  const all = [];
  let page = 1;
  let totalPages = 1;
  const sep = endpoint.includes('?') ? '&' : '?';
  do {
    const url = `${ORIGIN}/wp-json/wp/v2/${endpoint}${sep}per_page=100&page=${page}${fields ? `&_fields=${fields}` : ''}`;
    const res = await fetchWithRetry(url, { as: 'json' });
    if (res.notFound) break;
    if (!Array.isArray(res.data)) throw new Error(`Unexpected response for ${url}`);
    all.push(...res.data);
    totalPages = Number(res.headers.get('x-wp-totalpages') || 1);
    log(`wp/${label}: page ${page}/${totalPages} (${all.length} rows)`);
    page += 1;
  } while (page <= totalPages);
  await writeJson(cacheFile, all);
  return all;
}

async function fetchWpPages(refresh = false) {
  const cacheFile = path.join(WP_CACHE_DIR, 'pages.json');
  if (!refresh && !REFRESH) {
    const cached = await readJson(cacheFile);
    if (cached) {
      log(`cache hit wp/pages (${cached.length})`);
      return cached;
    }
  }
  const res = await fetchWithRetry(
    `${ORIGIN}/wp-json/wp/v2/pages?per_page=100&_fields=id,date,modified,slug,link,title,content,excerpt`,
    { as: 'json' }
  );
  const data = res.data || [];
  await writeJson(cacheFile, data);
  return data;
}

async function fetchPopular(refresh = false) {
  const cacheFile = path.join(WP_CACHE_DIR, 'popular.json');
  if (!refresh && !REFRESH) {
    const cached = await readJson(cacheFile);
    if (cached) {
      log('cache hit wp/popular');
      return cached;
    }
  }
  const res = await fetchWithRetry(
    `${ORIGIN}/wp-json/wordpress-popular-posts/v1/popular-posts?limit=12`,
    { as: 'json' }
  );
  const slugs = (Array.isArray(res.data) ? res.data : []).map((p) => p.slug).filter(Boolean);
  await writeJson(cacheFile, slugs);
  return slugs;
}

// ---------------------------------------------------------------------------
// Per-app HTML parsing
// ---------------------------------------------------------------------------
function hostLabel(hostname) {
  const host = hostname.replace(/^www\./i, '').toLowerCase();
  const known = {
    'onefiles.net': 'OneFiles',
    'send.now': 'Send',
    'fireload.com': 'Fireload',
    'mediafire.com': 'MediaFire',
    'mega.nz': 'MEGA',
    'drive.google.com': 'Google Drive',
    'dropbox.com': 'Dropbox',
    'pixeldrain.com': 'Pixeldrain',
    'gofile.io': 'GoFile',
    '1fichier.com': '1fichier',
    'katfile.com': 'Katfile',
    'rapidgator.net': 'Rapidgator',
    'nitroflare.com': 'Nitroflare',
    'usersdrive.com': 'UsersDrive',
    'uploadhaven.com': 'UploadHaven',
    'ddownload.com': 'DDownload',
    'turbobit.net': 'TurboBit',
    'filefactory.com': 'FileFactory'
  };
  if (known[host]) return known[host];
  const base = host.split('.').slice(0, -1).join('.') || host;
  return base
    .split(/[.-]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function describeDownload(rawHref) {
  try {
    const url = new URL(rawHref);
    if (!/^https?:$/.test(url.protocol)) return null;
    const host = url.hostname.replace(/^www\./i, '');
    const segments = url.pathname.split('/').filter(Boolean);
    let file = '';
    if (segments.length) {
      const last = segments[segments.length - 1];
      const decoded = (() => {
        try {
          return decodeURIComponent(last.replace(/\+/g, ' '));
        } catch {
          return last.replace(/\+/g, ' ');
        }
      })();
      if (/\.[a-z0-9]{2,5}$/i.test(decoded)) file = decoded;
    }
    return {
      url: url.toString(),
      host,
      hostLabel: hostLabel(host),
      label: file || 'Direct link',
      ...(file ? { file } : {})
    };
  } catch {
    return null;
  }
}

function parseDataBox($) {
  const data = {};
  $('.box-data-app span').each((_, el) => {
    const label = $(el).find('b').first().text().trim().toLowerCase();
    if (!label) return;
    const html = $(el).html() || '';
    const value = compactText(
      html
        .replace(/<b>[\s\S]*?<\/b>/i, '')
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
    );
    if (value) data[label] = value;
  });
  return data;
}

function parseScreenshots($) {
  const shots = [];
  const seen = new Set();
  $('#slideimages img').each((_, el) => {
    const big = $(el).attr('data-big-src') || $(el).attr('src') || '';
    const src = $(el).attr('src') || big;
    if (!big || !/^https?:\/\//i.test(big) || seen.has(big)) return;
    seen.add(big);
    shots.push({ big, src, alt: compactText($(el).attr('alt') || '') });
  });
  return shots;
}

function parseAppMain(slug, html) {
  const $ = cheerio.load(html);
  const data = parseDataBox($);
  const version = compactText($('.app-spe .version').first().text() || $('.app-icb .version').first().text());
  const name = compactText($('h1.main-box-title').first().text());
  const style = $('.app-icb .image-single').first().attr('style') || '';
  const iconMatch = style.match(/url\((['"]?)(.*?)\1\)/i);
  const average = Number(compactText($('.app-icb .rating-average b').first().text())) || 0;
  const votes = Number(compactText($('.app-icb .rating-text span').first().text())) || 0;
  const starsWidth = compactText($('.app-icb .stars').first().attr('style') || '');
  const whatsNewHtml = $('#novedades .box-content').first().html() || '';
  const shortDescription = compactText($('.app-spe .descripcion').first().text());
  return {
    slug,
    name,
    version: version || data.version || '',
    size: data.size || '',
    rating: average,
    votes,
    starsWidth,
    iconUrl: iconMatch ? iconMatch[2] : '',
    shortDescription,
    whatsNewHtml: cleanNoteHtml(whatsNewHtml),
    screenshots: parseScreenshots($),
    status: 'ok'
  };
}

function parseAppDownload(slug, html) {
  const $ = cheerio.load(html);
  const downloads = [];
  const seen = new Set();
  $('#list-downloadlinks a').each((_, el) => {
    const href = ($(el).attr('href') || '').trim();
    if (!href || seen.has(href)) return;
    const described = describeDownload(href);
    if (!described) return;
    seen.add(href);
    downloads.push(described);
  });
  const rawNotes = $('.bx-info-install').first().html() || '';
  const notesHtml = cleanNoteHtml(rawNotes);
  const notesText = stripTags(notesHtml);
  const passwordMatch = notesText.match(/Password\s*[:\-]\s*([^\s,;]+)/i);
  const version = compactText($('.app-spe .version').first().text());
  return {
    slug,
    version: version || '',
    downloads,
    password: passwordMatch ? passwordMatch[1] : '',
    installNotesHtml: notesHtml,
    screenshots: parseScreenshots($),
    status: 'ok'
  };
}

async function scrapeAppPages(post, { force = false } = {}) {
  const cacheFile = path.join(APP_CACHE_DIR, `${post.slug}.json`);
  if (!force && !REFRESH) {
    const cached = await readJson(cacheFile);
    if (cached && cached.main && cached.download) return cached;
  }
  const mainUrl = `${ORIGIN}/${post.slug}/`;
  const downloadUrl = `${ORIGIN}/${post.slug}/?download=links`;
  const [mainRes, dlRes] = await Promise.all([
    fetchWithRetry(mainUrl),
    fetchWithRetry(downloadUrl)
  ]);
  const main = mainRes.notFound ? { slug: post.slug, status: 'missing' } : parseAppMain(post.slug, mainRes.text);
  const download = dlRes.notFound ? { slug: post.slug, status: 'missing', downloads: [] } : parseAppDownload(post.slug, dlRes.text);
  // Download pages carry the same gallery markup; use it as a fallback.
  if (main.status === 'ok' && (!main.screenshots || main.screenshots.length === 0) && download.screenshots?.length) {
    main.screenshots = download.screenshots;
  }
  const parsed = { slug: post.slug, main, download, fetchedAt: new Date().toISOString() };
  await writeJson(cacheFile, parsed);
  return parsed;
}

// ---------------------------------------------------------------------------
// Media download + optimisation
// ---------------------------------------------------------------------------
const PHOTON = 'https://i0.wp.com/';
function photonUrl(url, query) {
  try {
    const parsed = new URL(url);
    if (!/(^|\.)appdoze\.net$/i.test(parsed.hostname)) return null;
    return `${PHOTON}${parsed.host}${parsed.pathname}?${query}`;
  } catch {
    return null;
  }
}

async function fetchImage(url) {
  try {
    const res = await fetchWithRetry(url, { as: 'buffer', retries: 2, timeout: 45000 });
    if (res.notFound || !res.buffer || res.buffer.length < 200) return null;
    if (res.contentType && !/^image\//i.test(res.contentType) && !/octet-stream/i.test(res.contentType)) return null;
    return res.buffer;
  } catch {
    return null;
  }
}

async function downloadIcon(app, refreshMedia) {
  if (!app.iconSource) return '';
  const outFile = path.join(ICON_DIR, `${app.slug}.webp`);
  if (!refreshMedia && existsSync(outFile)) return `icons/${app.slug}.webp`;
  const candidates = [];
  const resized = photonUrl(app.iconSource, 'resize=160,160&quality=82');
  if (resized) candidates.push(resized);
  candidates.push(app.iconSource);
  let buffer = null;
  for (const candidate of candidates) {
    buffer = await fetchImage(candidate);
    if (buffer) break;
  }
  if (!buffer) return '';
  try {
    await sharp(buffer)
      .resize(144, 144, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
        withoutEnlargement: false
      })
      .webp({ quality: 82, alphaQuality: 90, effort: 4 })
      .toFile(outFile);
    return `icons/${app.slug}.webp`;
  } catch {
    return '';
  }
}

async function downloadScreenshot(app, shot, index, refreshMedia) {
  const outFile = path.join(SHOT_DIR, `${app.slug}-${index + 1}.webp`);
  if (!refreshMedia && existsSync(outFile)) return `screenshots/${app.slug}-${index + 1}.webp`;
  const candidates = [];
  const resized = photonUrl(shot.big, 'resize=960,0&quality=70&strip=all');
  if (resized) candidates.push(resized);
  candidates.push(shot.big);
  if (shot.src && shot.src !== shot.big) candidates.push(shot.src);
  let buffer = null;
  for (const candidate of candidates) {
    buffer = await fetchImage(candidate);
    if (buffer) break;
  }
  if (!buffer) return '';
  try {
    await sharp(buffer)
      .rotate()
      .resize({ width: 960, withoutEnlargement: true })
      .webp({ quality: 72, effort: 4 })
      .toFile(outFile);
    return `screenshots/${app.slug}-${index + 1}.webp`;
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// Category paths
// ---------------------------------------------------------------------------
function buildCategoryTree(rawCategories) {
  const byId = new Map(rawCategories.map((c) => [c.id, c]));
  const pathFor = (cat) => {
    const chain = [];
    let current = cat;
    let guard = 0;
    while (current && guard < 10) {
      chain.unshift(current.slug);
      current = current.parent ? byId.get(current.parent) : null;
      guard += 1;
    }
    return `/category/${chain.join('/')}/`;
  };
  return rawCategories.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: compactText(decodeEntities(c.name)),
    parent: c.parent || 0,
    path: pathFor(c),
    description: stripTags(c.description || '')
  }));
}

// ---------------------------------------------------------------------------
// Shared API assembly + writing (used by full and incremental runs)
// ---------------------------------------------------------------------------
function latestModified(values = []) {
  return values
    .filter(Boolean)
    .map((value) => String(value))
    .sort()
    .pop() || '';
}

function mapPages(rawPages = []) {
  return rawPages.map((p) => {
    const contentHtml = cleanContentHtml(p.content?.rendered || '');
    return {
      id: p.id,
      slug: p.slug,
      name: compactText(decodeEntities(p.title?.rendered || p.slug)),
      modified: (p.modified || '').slice(0, 10),
      path: `/${p.slug}/`,
      excerpt: excerptFrom(stripTags(contentHtml), 190),
      contentHtml,
      sourceUrl: `${ORIGIN}/${p.slug}/`
    };
  });
}

function buildCommentsByPost(rawComments = []) {
  const byPost = new Map();
  for (const comment of rawComments) {
    const html = cleanCommentHtml(comment.content?.rendered || '');
    if (!html) continue;
    const list = byPost.get(comment.post) || [];
    list.push({
      id: comment.id,
      author: compactText(decodeEntities(comment.author_name || 'Guest')),
      authorUrl: comment.author_url || '',
      date: comment.date,
      html,
      isAdmin: compactText(comment.author_name || '').toLowerCase() === 'appdoze'
    });
    byPost.set(comment.post, list);
  }
  for (const list of byPost.values()) list.sort((a, b) => (a.date < b.date ? -1 : 1));
  return byPost;
}

function resolvePopular(popularSlugs, appSummaries) {
  const slugSet = new Set(appSummaries.map((a) => a.slug));
  const popular = (popularSlugs || []).filter((slug) => slugSet.has(slug));
  if (popular.length < 10) {
    for (const app of appSummaries) {
      if (popular.length >= 10) break;
      if (!popular.includes(app.slug) && app.rating >= 4.5) popular.push(app.slug);
    }
  }
  return popular;
}

async function writeApiBundle({ appDetails, categoryBase, rawTags, pages, popularSlugs, source }) {
  const usedCategoryIds = new Set();
  const usedTagSlugs = new Set();
  for (const app of appDetails) {
    for (const slug of app.categories || []) {
      const category = categoryBase.find((entry) => entry.slug === slug);
      if (category) usedCategoryIds.add(category.id);
    }
    for (const slug of app.tags || []) usedTagSlugs.add(slug);
  }
  const categoryCount = new Map();
  for (const app of appDetails) {
    for (const slug of app.categories || []) categoryCount.set(slug, (categoryCount.get(slug) || 0) + 1);
  }
  const categories = categoryBase
    .filter((c) => usedCategoryIds.has(c.id) || (c.parent && usedCategoryIds.has(c.parent)))
    .map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      parent: c.parent,
      path: c.path,
      description: c.description || '',
      count: categoryCount.get(c.slug) || 0
    }))
    .sort((a, b) => (a.parent || 0) - (b.parent || 0) || a.id - b.id);

  const tags = rawTags
    .filter((t) => usedTagSlugs.has(t.slug))
    .map((t) => ({ id: t.id, slug: t.slug, name: compactText(decodeEntities(t.name)), count: 0 }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const tagCount = new Map();
  for (const app of appDetails) for (const slug of app.tags || []) tagCount.set(slug, (tagCount.get(slug) || 0) + 1);
  for (const tag of tags) tag.count = tagCount.get(tag.slug) || 0;

  // Newest first, stable by id (matches the full-scrape order).
  const details = [...appDetails].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return b.id - a.id;
  });

  const appSummaries = details.map((app) => ({
    id: app.id,
    slug: app.slug,
    name: app.name,
    version: app.version,
    date: app.date,
    modified: app.modified,
    modifiedAt: app.modifiedAt || '',
    size: app.size,
    rating: app.rating,
    votes: app.votes,
    excerpt: app.excerpt,
    icon: app.icon,
    categories: app.categories,
    tags: app.tags,
    downloads: (app.downloads || []).length,
    screenshots: (app.screenshots || []).length,
    comments: (app.comments || []).length,
    path: app.path,
    api: app.api
  }));

  const stats = {
    comments: details.reduce((sum, app) => sum + (app.comments || []).length, 0),
    downloads: details.reduce((sum, app) => sum + (app.downloads || []).length, 0),
    screenshots: details.reduce((sum, app) => sum + (app.screenshots || []).length, 0),
    noLinks: details.filter((app) => !(app.downloads || []).length).length
  };

  log('Writing API files…');
  await fs.rm(API_DIR, { recursive: true, force: true });
  await ensureDir(APPS_API_DIR);

  await writeJson(path.join(API_DIR, 'apps.json'), appSummaries);
  await pool(
    details,
    Math.max(MEDIA_CONCURRENCY, 8),
    async (app) => {
      const { iconSource, screenshotsRaw, downloadsCount, commentsCount, ...detail } = app;
      await writeJson(path.join(APPS_API_DIR, `${app.slug}.json`), detail);
    },
    'api detail files'
  );
  await writeJson(path.join(API_DIR, 'categories.json'), categories, true);
  await writeJson(path.join(API_DIR, 'tags.json'), tags);
  await writeJson(path.join(API_DIR, 'pages.json'), pages, true);

  const popular = resolvePopular(popularSlugs, appSummaries);
  await writeJson(path.join(API_DIR, 'popular.json'), popular, true);

  const topCategories = categories.filter((c) => !c.parent);
  const meta = {
    name: 'AppDoze',
    tagline: 'The trusted application store',
    description:
      'A catalogue of Windows, Mac and Android software with direct download links. No redirect pages, no countdowns, no link shorteners.',
    source: ORIGIN,
    generatedAt: new Date().toISOString(),
    apiVersion: 'v1',
    lastPostModified: source.lastPostModified || '',
    totalPosts: source.totalPosts ?? appSummaries.length,
    totalComments: source.totalComments ?? stats.comments,
    lastCommentId: source.lastCommentId ?? 0,
    totalPages: source.totalPages ?? pages.length,
    pagesModified: source.pagesModified || '',
    counts: {
      apps: appSummaries.length,
      categories: categories.length,
      topCategories: topCategories.length,
      tags: tags.length,
      pages: pages.length,
      screenshots: stats.screenshots,
      comments: stats.comments,
      downloadLinks: stats.downloads,
      appsWithDirectLinks: details.filter((a) => (a.downloads || []).length > 0).length,
      appsWithoutLinks: stats.noLinks,
      appsWithScreenshots: details.filter((a) => (a.screenshots || []).length > 0).length,
      appsWithIcons: appSummaries.filter((a) => a.icon).length
    },
    platforms: topCategories.map((c) => ({ slug: c.slug, name: c.name, count: c.count, path: c.path })),
    latestUpdate: appSummaries[0]?.date || '',
    popular
  };
  await writeJson(path.join(API_DIR, 'meta.json'), meta, true);

  const apiIndex = {
    name: 'AppDoze JSON API',
    version: 'v1',
    description:
      'Read-only static JSON API generated by the open AppDoze scraper. Every file is a plain GET request with CORS enabled by the static host. No keys, no rate limits, no redirects.',
    generatedAt: meta.generatedAt,
    source: ORIGIN,
    license: 'Catalogue metadata is compiled from appdoze.net for this redesign. App names, logos and descriptions belong to their respective owners.',
    endpoints: [
      { method: 'GET', path: 'api/v1/apps.json', description: 'All apps (summary records, newest first).' },
      { method: 'GET', path: 'api/v1/apps/{slug}.json', description: 'One app with description HTML, screenshots, direct download links, notes and comments.' },
      { method: 'GET', path: 'api/v1/categories.json', description: 'Category tree with real app counts and site paths.' },
      { method: 'GET', path: 'api/v1/tags.json', description: 'Tags with counts.' },
      { method: 'GET', path: 'api/v1/pages.json', description: 'Static pages (privacy policy, copyright, sample page).' },
      { method: 'GET', path: 'api/v1/popular.json', description: 'Popular app slugs, ordered by source popularity.' },
      { method: 'GET', path: 'api/v1/meta.json', description: 'Snapshot counts, platforms and metadata.' },
      { method: 'GET', path: 'api/v1/index.json', description: 'This directory.' }
    ],
    examples: {
      catalog: "const apps = await fetch('/api/v1/apps.json').then(r => r.json());",
      search: "const hits = apps.filter(a => a.name.toLowerCase().includes('photo'));",
      detail: "const app = await fetch('/api/v1/apps/hallmark-card-studio-deluxe.json').then(r => r.json());",
      downloads: "app.downloads.forEach(d => console.log(d.hostLabel, d.url));"
    },
    scraper: {
      command: 'npm run scrape',
      incremental: 'npm run scrape:sync',
      location: 'scraper/scrape.mjs',
      cache: '.scraper-cache/'
    }
  };
  await writeJson(path.join(API_DIR, 'index.json'), apiIndex, true);

  return meta;
}

// ---------------------------------------------------------------------------
// Incremental sync (probe -> fetch only what changed -> merge -> rewrite API)
// ---------------------------------------------------------------------------
async function probeSource() {
  const [postsRes, commentsRes, pagesRes] = await Promise.all([
    fetchWithRetry(`${ORIGIN}/wp-json/wp/v2/posts?per_page=1&orderby=modified&order=desc&_fields=id,modified,slug`, { as: 'json' }),
    fetchWithRetry(`${ORIGIN}/wp-json/wp/v2/comments?per_page=1&orderby=date&order=desc&_fields=id,date`, { as: 'json' }),
    fetchWithRetry(`${ORIGIN}/wp-json/wp/v2/pages?per_page=100&_fields=id,modified`, { as: 'json' })
  ]);
  const pages = Array.isArray(pagesRes.data) ? pagesRes.data : [];
  const latestComment = Array.isArray(commentsRes.data) ? commentsRes.data[0] : null;
  return {
    lastCommentId: Number(latestComment?.id || 0),
    lastCommentDate: latestComment?.date || '',
    totalPosts: Number(postsRes.headers?.get('x-wp-total') || 0),
    lastPostModified: postsRes.data?.[0]?.modified || '',
    totalComments: Number(commentsRes.headers?.get('x-wp-total') || 0),
    totalPages: Number(pagesRes.headers?.get('x-wp-total') || pages.length),
    pagesModified: latestModified(pages.map((p) => p.modified))
  };
}

async function fetchPostsMeta() {
  const fields = 'id,date,modified,slug,link,title,excerpt,categories,tags,featured_media,jetpack_featured_media_url';
  const all = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = await fetchWithRetry(`${ORIGIN}/wp-json/wp/v2/posts?per_page=100&page=${page}&_fields=${fields}`, { as: 'json' });
    if (res.notFound) break;
    if (!Array.isArray(res.data)) throw new Error('Unexpected posts response');
    all.push(...res.data);
    totalPages = Number(res.headers.get('x-wp-totalpages') || 1);
    page += 1;
  } while (page <= totalPages);
  log(`posts meta: ${all.length} rows`);
  return all;
}

async function fetchPostContent(ids = []) {
  const map = new Map();
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const res = await fetchWithRetry(
      `${ORIGIN}/wp-json/wp/v2/posts?include=${chunk.join(',')}&per_page=100&_fields=id,content`,
      { as: 'json' }
    );
    for (const row of res.data || []) map.set(row.id, row.content?.rendered || '');
  }
  log(`post content: ${map.size}/${ids.length} fetched`);
  return map;
}

async function runIncremental() {
  log('AppDoze scraper starting (incremental)');
  for (const dir of [CACHE_DIR, APP_CACHE_DIR, WP_CACHE_DIR, PUBLIC_DIR, API_DIR, APPS_API_DIR, ICON_DIR, SHOT_DIR]) {
    await ensureDir(dir);
  }

  const existingMeta = await readJson(path.join(API_DIR, 'meta.json'));
  const existingSummaries = await readJson(path.join(API_DIR, 'apps.json'));
  const existingPopular = (await readJson(path.join(API_DIR, 'popular.json'))) || [];
  if (!existingMeta || !Array.isArray(existingSummaries) || !existingSummaries.length) {
    log('No existing snapshot found — running a full scrape instead.');
    return main();
  }

  const probe = await probeSource();
  log(
    `probe: posts ${existingMeta.totalPosts ?? '?'} -> ${probe.totalPosts}, newestComment ${existingMeta.lastCommentId ?? '?'} -> ${probe.lastCommentId}, ` +
      `lastModified ${existingMeta.lastPostModified || '?'} -> ${probe.lastPostModified || '?'}, pages ${existingMeta.totalPages ?? '?'} -> ${probe.totalPages}`
  );

  const postsChanged =
    probe.totalPosts !== Number(existingMeta.totalPosts) ||
    probe.lastPostModified !== (existingMeta.lastPostModified || '') ||
    probe.totalPosts !== existingSummaries.length;
  const commentsChanged = probe.lastCommentId !== Number(existingMeta.lastCommentId ?? -1);
  const pagesChanged = probe.totalPages !== Number(existingMeta.totalPages ?? -1) || probe.pagesModified !== (existingMeta.pagesModified || '');

  let popularFresh = existingPopular;
  try {
    popularFresh = resolvePopular(await fetchPopular(true), existingSummaries);
  } catch (error) {
    log(`! popular lookup failed: ${error.message}`);
  }
  const popularChanged = JSON.stringify(popularFresh) !== JSON.stringify(existingPopular);

  if (!postsChanged && !commentsChanged && !pagesChanged && !popularChanged) {
    log('No changes on the source — nothing to do.');
    return;
  }
  log(`changes: posts=${postsChanged} comments=${commentsChanged} pages=${pagesChanged} popular=${popularChanged}`);

  let commentsByPost = null;
  if (commentsChanged) {
    const rawComments = await fetchWpCollection('comments', 'id,post,author_name,author_url,date,content', {
      refresh: true,
      label: 'comments'
    });
    commentsByPost = buildCommentsByPost(rawComments);
    log(`comments: ${rawComments.length} rows grouped into ${commentsByPost.size} posts`);
  }

  const pages = pagesChanged
    ? mapPages(await fetchWpPages(true))
    : (await readJson(path.join(API_DIR, 'pages.json'))) || [];
  if (pagesChanged) log(`pages refreshed: ${pages.length}`);

  let appDetails = [];
  let categoryBase = [];
  let rawTags = [];

  if (!postsChanged) {
    categoryBase = (await readJson(path.join(API_DIR, 'categories.json'))) || [];
    rawTags = (await readJson(path.join(API_DIR, 'tags.json'))) || [];
    for (const summary of existingSummaries) {
      const detail = await readJson(path.join(APPS_API_DIR, `${summary.slug}.json`));
      if (!detail) {
        log(`! missing detail for ${summary.slug}; falling back to a full scrape`);
        return main();
      }
      if (commentsByPost) detail.comments = commentsByPost.get(detail.id) || [];
      appDetails.push(detail);
    }
  } else {
    const [rawCategories, tags, freshPosts] = await Promise.all([
      fetchWpCollection('categories', 'id,name,slug,parent,count,description,link', { refresh: true, label: 'categories' }),
      fetchWpCollection('tags', 'id,name,slug,count', { refresh: true, label: 'tags' }),
      fetchPostsMeta()
    ]);
    categoryBase = buildCategoryTree(rawCategories);
    const categoryById = new Map(categoryBase.map((c) => [c.id, c]));
    rawTags = tags;
    const tagById = new Map(rawTags.map((t) => [t.id, t]));

    const posts = [...freshPosts].sort((a, b) => (a.date < b.date ? 1 : -1));
    const existingBySlug = new Map(existingSummaries.map((s) => [s.slug, s]));
    const changedPosts = [];
    for (const post of posts) {
      const prev = existingBySlug.get(post.slug);
      if (!prev || prev.modifiedAt !== post.modified) changedPosts.push(post);
    }
    log(`posts: ${posts.length} total, ${changedPosts.length} new or modified, ${posts.length - changedPosts.length} unchanged`);

    const changedDetailBySlug = new Map();

    if (changedPosts.length) {
      const contentById = await fetchPostContent(changedPosts.map((p) => p.id));
      const parsedChanged = await pool(
        changedPosts,
        PAGE_CONCURRENCY,
        async (post) => {
          try {
            const fullPost = { ...post, content: { rendered: contentById.get(post.id) || '' } };
            return await scrapeAppPages(fullPost, { force: true });
          } catch (error) {
            log(`! ${post.slug}: ${error.message}`);
            return { slug: post.slug, main: { slug: post.slug, status: 'error' }, download: { slug: post.slug, status: 'error', downloads: [] } };
          }
        },
        'changed app pages'
      );
      const parsedMap = new Map(parsedChanged.map((p) => [p.slug, p]));
      const prepared = [];

      for (const post of changedPosts) {
        const prevDetail = existingBySlug.has(post.slug) ? await readJson(path.join(APPS_API_DIR, `${post.slug}.json`)) : null;
        const parsed = parsedMap.get(post.slug) || { main: {}, download: {} };
        const main = parsed.main?.status === 'ok' ? parsed.main : {};
        const dl = parsed.download?.status === 'ok' ? parsed.download : {};
        const name = compactText(decodeEntities(post.title?.rendered || main.name || post.slug));
        const categorySlugs = (post.categories || []).map((id) => categoryById.get(id)?.slug).filter(Boolean);
        const orderedCategories = [...categorySlugs].sort((a, b) => {
          const ca = rawCategories.find((c) => c.slug === a);
          const cb = rawCategories.find((c) => c.slug === b);
          return (ca?.parent ? 0 : 1) - (cb?.parent ? 0 : 1);
        });
        const tagSlugs = (post.tags || []).map((id) => tagById.get(id)?.slug).filter(Boolean);
        const content = cleanContentHtml(contentById.get(post.id) || post.content?.rendered || '');
        const shortDescription = main.shortDescription || excerptFrom(stripTags(post.excerpt?.rendered || content), 320);
        const excerpt = excerptFrom(shortDescription || stripTags(content), 190);
        const screenshotsRaw = main.screenshots?.length ? main.screenshots : dl.screenshots || [];
        const downloads = dl.downloads || [];
        const version = main.version || dl.version || '';
        const iconSource = post.jetpack_featured_media_url || main.iconUrl || '';
        const detail = {
          id: post.id,
          slug: post.slug,
          name,
          version,
          date: (post.date || '').slice(0, 10),
          modified: (post.modified || '').slice(0, 10),
          modifiedAt: post.modified || '',
          size: main.size || '',
          rating: Number(main.rating) || 0,
          votes: Number(main.votes) || 0,
          shortDescription,
          excerpt,
          icon: '',
          iconSource,
          categories: orderedCategories,
          tags: tagSlugs,
          descriptionHtml: content,
          whatsNewHtml: main.whatsNewHtml || '',
          screenshots: [],
          screenshotsRaw,
          downloads,
          password: dl.password || '',
          installNotesHtml: dl.installNotesHtml || '',
          comments: commentsByPost ? commentsByPost.get(post.id) || [] : prevDetail?.comments || [],
          path: `/${post.slug}/`,
          api: `api/v1/apps/${post.slug}.json`,
          sourceUrl: `${ORIGIN}/${post.slug}/`,
          originalDownloadsUrl: `${ORIGIN}/${post.slug}/?download=links`
        };
        prepared.push({ detail, prevShots: prevDetail?.screenshots?.length || 0 });
        changedDetailBySlug.set(post.slug, detail);
      }

      if (!NO_MEDIA) {
        await pool(
          prepared.map((entry) => entry.detail),
          MEDIA_CONCURRENCY,
          async (app) => {
            app.icon = await downloadIcon(app, true);
          },
          'icons (changed)'
        );
        for (const { detail, prevShots } of prepared) {
          const newCount = detail.screenshotsRaw?.length || 0;
          for (let i = newCount; i < prevShots; i += 1) {
            await fs.rm(path.join(SHOT_DIR, `${detail.slug}-${i + 1}.webp`), { force: true });
          }
        }
        const shotJobs = [];
        for (const { detail } of prepared) {
          (detail.screenshotsRaw || []).forEach((shot, index) => shotJobs.push({ detail, shot, index }));
        }
        if (shotJobs.length) {
          await pool(
            shotJobs,
            MEDIA_CONCURRENCY,
            async ({ detail, shot, index }) => {
              await downloadScreenshot(detail, shot, index, true);
            },
            'screenshots (changed)'
          );
        }
        for (const { detail } of prepared) {
          detail.screenshots = (detail.screenshotsRaw || [])
            .map((shot, index) =>
              existsSync(path.join(SHOT_DIR, `${detail.slug}-${index + 1}.webp`))
                ? {
                    src: `screenshots/${detail.slug}-${index + 1}.webp`,
                    full: shot.big,
                    alt: shot.alt || `${detail.name} screenshot ${index + 1}`
                  }
                : null
            )
            .filter(Boolean);
        }
      }
    }

    for (const post of posts) {
      if (changedDetailBySlug.has(post.slug)) {
        appDetails.push(changedDetailBySlug.get(post.slug));
        continue;
      }
      const old = await readJson(path.join(APPS_API_DIR, `${post.slug}.json`));
      if (!old) {
        log(`! missing detail for unchanged ${post.slug}; falling back to a full scrape`);
        return main();
      }
      if (commentsByPost) old.comments = commentsByPost.get(old.id) || [];
      appDetails.push(old);
    }

    const freshSlugs = new Set(posts.map((post) => post.slug));
    for (const old of existingSummaries) {
      if (freshSlugs.has(old.slug)) continue;
      log(`removing ${old.slug} (no longer on the source)`);
      await fs.rm(path.join(ICON_DIR, `${old.slug}.webp`), { force: true });
      const oldDetail = await readJson(path.join(APPS_API_DIR, `${old.slug}.json`));
      const count = oldDetail?.screenshots?.length || Number(old.screenshots) || 0;
      for (let i = 1; i <= count; i += 1) await fs.rm(path.join(SHOT_DIR, `${old.slug}-${i}.webp`), { force: true });
    }
  }

  const source = {
    totalPosts: Number(existingMeta.totalPosts) || existingSummaries.length,
    lastCommentId: probe.lastCommentId,
    lastPostModified: existingMeta.lastPostModified || '',
    totalPages: pages.length,
    pagesModified: existingMeta.pagesModified || ''
  };
  if (postsChanged) {
    source.totalPosts = probe.totalPosts;
    source.lastPostModified = probe.lastPostModified;
  }
  if (pagesChanged) source.pagesModified = probe.pagesModified;

  const meta = await writeApiBundle({
    appDetails,
    categoryBase,
    rawTags,
    pages,
    popularSlugs: postsChanged || popularChanged ? popularFresh : existingPopular,
    source
  });

  const seconds = Math.round((Date.now() - startedAt) / 1000);
  log('Incremental sync done.');
  log(`counts: ${JSON.stringify(meta.counts)}`);
  log(`elapsed: ${seconds}s`);
  if (NO_BUILD) return;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  log(`AppDoze scraper starting (concurrency ${PAGE_CONCURRENCY}, media ${MEDIA_CONCURRENCY}${REFRESH ? ', refresh' : ''})`);
  for (const dir of [CACHE_DIR, APP_CACHE_DIR, WP_CACHE_DIR, PUBLIC_DIR, API_DIR, APPS_API_DIR, ICON_DIR, SHOT_DIR]) {
    await ensureDir(dir);
  }

  // 1. Source metadata -------------------------------------------------------
  const [rawCategories, rawTags, rawPosts, rawPages, popularSlugs] = await Promise.all([
    fetchWpCollection('categories', 'id,name,slug,parent,count,description,link', { label: 'categories' }),
    fetchWpCollection('tags', 'id,name,slug,count', { label: 'tags' }),
    fetchWpCollection(
      'posts',
      'id,date,modified,slug,link,title,excerpt,content,categories,tags,featured_media,jetpack_featured_media_url',
      { label: 'posts' }
    ),
    fetchWpPages(),
    fetchPopular()
  ]);
  const rawComments = await fetchWpCollection(
    'comments',
    'id,post,author_name,author_url,date,content',
    { label: 'comments' }
  );
  log(`Source: ${rawPosts.length} posts, ${rawCategories.length} categories, ${rawTags.length} tags, ${rawComments.length} comments, ${rawPages.length} pages`);

  const categoryBase = buildCategoryTree(rawCategories);
  const categoryById = new Map(categoryBase.map((c) => [c.id, c]));
  const tagById = new Map(rawTags.map((t) => [t.id, t]));
  const posts = [...rawPosts].sort((a, b) => (a.date < b.date ? 1 : -1));
  const selectedPosts = LIMIT > 0 ? posts.slice(0, LIMIT) : posts;

  // 2. Per-app pages ---------------------------------------------------------
  const existingPages = selectedPosts.filter((p) => existsSync(path.join(APP_CACHE_DIR, `${p.slug}.json`))).length;
  log(`Fetching app pages: ${selectedPosts.length} apps (${existingPages} cached)`);
  const parsedApps = await pool(
    selectedPosts,
    PAGE_CONCURRENCY,
    async (post) => {
      try {
        return await scrapeAppPages(post);
      } catch (error) {
        log(`! ${post.slug}: ${error.message}`);
        return { slug: post.slug, main: { slug: post.slug, status: 'error' }, download: { slug: post.slug, status: 'error', downloads: [] } };
      }
    },
    'app pages'
  );
  const parsedBySlug = new Map(parsedApps.map((p) => [p.slug, p]));

  // 3. Comments grouped by post ---------------------------------------------
  const commentsByPost = new Map();
  for (const comment of rawComments) {
    const html = cleanCommentHtml(comment.content?.rendered || '');
    if (!html) continue;
    const list = commentsByPost.get(comment.post) || [];
    list.push({
      id: comment.id,
      author: compactText(decodeEntities(comment.author_name || 'Guest')),
      authorUrl: comment.author_url || '',
      date: comment.date,
      html,
      isAdmin: compactText(comment.author_name || '').toLowerCase() === 'appdoze'
    });
    commentsByPost.set(comment.post, list);
  }
  for (const list of commentsByPost.values()) list.sort((a, b) => (a.date < b.date ? -1 : 1));

  // 4. Assemble catalog + detail records ------------------------------------
  log('Assembling catalog…');
  const appDetails = [];
  const summaryBySlug = new Map();
  const stats = { comments: 0, downloads: 0, screenshots: 0, noLinks: 0, missingPages: 0 };

  for (const post of selectedPosts) {
    const parsed = parsedBySlug.get(post.slug) || { main: {}, download: {} };
    const main = parsed.main?.status === 'ok' ? parsed.main : {};
    const dl = parsed.download?.status === 'ok' ? parsed.download : {};
    const name = compactText(decodeEntities(post.title?.rendered || main.name || post.slug));
    const categorySlugs = (post.categories || []).map((id) => categoryById.get(id)?.slug).filter(Boolean);
    // Keep category order stable: specific categories first, platform last (matches original breadcrumbs).
    const orderedCategories = [...categorySlugs].sort((a, b) => {
      const ca = rawCategories.find((c) => c.slug === a);
      const cb = rawCategories.find((c) => c.slug === b);
      return (ca?.parent ? 0 : 1) - (cb?.parent ? 0 : 1);
    });
    const tagSlugs = (post.tags || []).map((id) => tagById.get(id)?.slug).filter(Boolean);
    const content = cleanContentHtml(post.content?.rendered || '');
    const shortDescription = main.shortDescription || excerptFrom(stripTags(post.excerpt?.rendered || content), 320);
    const excerpt = excerptFrom(shortDescription || stripTags(content), 190);
    const screenshotsRaw = main.screenshots?.length ? main.screenshots : dl.screenshots || [];
    const downloads = dl.downloads || [];
    const comments = commentsByPost.get(post.id) || [];
    const version = main.version || dl.version || '';
    const iconSource = post.jetpack_featured_media_url || main.iconUrl || '';
    const rating = Number(main.rating) || 0;
    const votes = Number(main.votes) || 0;
    const detail = {
      id: post.id,
      slug: post.slug,
      name,
      version,
      date: (post.date || '').slice(0, 10),
      modified: (post.modified || '').slice(0, 10),
      modifiedAt: post.modified || '',
      size: main.size || '',
      rating,
      votes,
      shortDescription,
      excerpt,
      icon: '',
      iconSource,
      categories: orderedCategories,
      tags: tagSlugs,
      descriptionHtml: content,
      whatsNewHtml: main.whatsNewHtml || '',
      screenshots: [],
      screenshotsRaw,
      downloads,
      password: dl.password || '',
      installNotesHtml: dl.installNotesHtml || '',
      comments,
      commentsCount: comments.length,
      downloadsCount: downloads.length,
      path: `/${post.slug}/`,
      api: `api/v1/apps/${post.slug}.json`,
      sourceUrl: `${ORIGIN}/${post.slug}/`,
      originalDownloadsUrl: `${ORIGIN}/${post.slug}/?download=links`
    };
    if (main.status === 'missing' || parsed.main?.status === 'error') stats.missingPages += 1;
    if (!downloads.length) stats.noLinks += 1;
    stats.comments += comments.length;
    stats.downloads += downloads.length;
    stats.screenshots += screenshotsRaw.length;
    appDetails.push(detail);
  }

  // 5. Media -----------------------------------------------------------------
  if (!NO_MEDIA) {
    log(`Downloading icons + screenshots (${stats.screenshots} screenshots total)…`);
    // Icons first
    await pool(
      appDetails,
      MEDIA_CONCURRENCY,
      async (app) => {
        app.icon = await downloadIcon(app, REFRESH);
      },
      'icons'
    );
    const totalShots = appDetails.reduce((sum, app) => sum + (app.screenshotsRaw?.length || 0), 0);
    if (totalShots > 0) {
      log(`Downloading ${totalShots} screenshots…`);
      let doneShots = 0;
      const shotJobs = [];
      for (const app of appDetails) {
        (app.screenshotsRaw || []).forEach((shot, index) => shotJobs.push({ app, shot, index }));
      }
      await pool(
        shotJobs,
        MEDIA_CONCURRENCY,
        async ({ app, shot, index }) => {
          const local = await downloadScreenshot(app, shot, index, REFRESH);
          doneShots += 1;
          if (doneShots % 100 === 0 || doneShots === shotJobs.length) log(`screenshots: ${doneShots}/${shotJobs.length}`);
          return local ? { src: local, full: shot.big, alt: shot.alt || `${app.name} screenshot ${index + 1}` } : null;
        },
        'screenshots'
      );
      // Re-run deterministically to attach results in order (results array via pool isn't returned here, so redo mapping cheaply).
      for (const app of appDetails) {
        const list = [];
        for (let i = 0; i < (app.screenshotsRaw?.length || 0); i += 1) {
          const file = path.join(SHOT_DIR, `${app.slug}-${i + 1}.webp`);
          if (existsSync(file)) {
            const shot = app.screenshotsRaw[i];
            list.push({
              src: `screenshots/${app.slug}-${i + 1}.webp`,
              full: shot.big,
              alt: shot.alt || `${app.name} screenshot ${i + 1}`
            });
          }
        }
        app.screenshots = list;
      }
    }
  } else {
    log('Skipping media (--no-media). Icon paths will be empty.');
  }

  // 6. Write API -------------------------------------------------------------
  const source = {
    lastPostModified: latestModified(selectedPosts.map((p) => p.modified)),
    totalPosts: posts.length,
    totalComments: rawComments.length,
    lastCommentId: [...rawComments].sort((a, b) => (a.date < b.date ? 1 : -1))[0]?.id || 0,
    totalPages: rawPages.length,
    pagesModified: latestModified(rawPages.map((p) => p.modified))
  };
  const meta = await writeApiBundle({
    appDetails,
    categoryBase,
    rawTags,
    pages: mapPages(rawPages),
    popularSlugs,
    source
  });

  // Useful final stats
  const seconds = Math.round((Date.now() - startedAt) / 1000);
  log('Done.');
  log(`counts: ${JSON.stringify(meta.counts)}`);
  log(`missing/failed app pages: ${stats.missingPages}, apps without links: ${stats.noLinks}`);
  log(`elapsed: ${seconds}s`);

  if (NO_BUILD) return;
}

(INCREMENTAL ? runIncremental() : main()).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
