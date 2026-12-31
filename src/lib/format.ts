import { SITE_ROOT } from './api';

const dateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const numberFormatter = new Intl.NumberFormat('en-US');

export function formatDate(value?: string): string {
  if (!value) return '';
  const date = new Date(value.length <= 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return dateFormatter.format(date);
}

export function formatNumber(value: number): string {
  return numberFormatter.format(Number.isFinite(value) ? value : 0);
}

export function initialsOf(name: string): string {
  const words = String(name || '')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

const TONES = ['tone-a', 'tone-b', 'tone-c', 'tone-d', 'tone-e'];
export function toneOf(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return TONES[Math.abs(hash) % TONES.length];
}

export type Platform = 'windows' | 'mac' | 'android' | 'unix' | 'other';
const PLATFORM_ORDER: Platform[] = ['windows', 'mac', 'android', 'unix'];

export function platformOf(categories: string[] = []): Platform {
  for (const platform of PLATFORM_ORDER) {
    if (categories.includes(platform)) return platform;
  }
  return 'other';
}

export function platformLabel(platform: Platform): string {
  switch (platform) {
    case 'windows':
      return 'Windows';
    case 'mac':
      return 'Mac';
    case 'android':
      return 'Android';
    case 'unix':
      return 'Unix';
    default:
      return 'Other';
  }
}

const SMALL_WORDS = new Set(['and', 'or', 'the', 'of', 'for', 'to', 'in', 'on']);
export function prettifySlug(slug = ''): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((word, index) => (index > 0 && SMALL_WORDS.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

/** Append query params to a path, skipping empty/default values. */
export function withQuery(path: string, params: Record<string, string | number | undefined | null> = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (key === 'page' && Number(value) <= 1) continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `${path}${path.includes('?') ? '&' : '?'}${qs}` : path;
}

export function stripHtml(html = ''): string {
  return String(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function readingTime(html = ''): number {
  const words = stripHtml(html).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 210));
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatNumber(count)} ${count === 1 ? singular : plural}`;
}

/**
 * WordPress content still points at appdoze.net. Rewrite those anchors to the
 * matching local routes so the archive stays self-contained in the browser.
 */
export function localizeHtml(html = ''): string {
  if (!html) return '';
  return html.replace(/<a\s([^>]*)>/gi, (match, rawAttrs: string) => {
    const hrefMatch = rawAttrs.match(/href="([^"]+)"/i);
    if (!hrefMatch) return match;
    const href = hrefMatch[1];
    if (!/^https?:\/\/(?:www\.)?appdoze\.net(?:\/|$)/i.test(href)) return match;
    let path = href.replace(/^https?:\/\/(?:www\.)?appdoze\.net/i, '');
    if (!path.startsWith('/')) path = `/${path}`;
    let attrs = rawAttrs.replace(hrefMatch[0], `href="${SITE_ROOT}${path}"`);
    attrs = attrs.replace(/\s+target="_blank"/i, '').replace(/\s+rel="[^"]*"/i, '');
    return `<a ${attrs}>`;
  });
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}
