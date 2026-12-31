import type {
  ApiIndex,
  AppDetail,
  AppSummary,
  Category,
  SiteMeta,
  StaticPage,
  Tag
} from './types';

/** Base path Vite was built with, e.g. "/appdoze/" (always starts and ends with a slash). */
export const BASE = import.meta.env.BASE_URL || '/';
export const SITE_ROOT = BASE.replace(/\/$/, '');

/** Turn a repo-relative asset path ("icons/foo.webp") or URL into something the browser can load. */
export function asset(path?: string | null): string {
  if (!path) return '';
  if (/^(?:https?:)?\/\//i.test(path) || path.startsWith('data:')) return path;
  return `${BASE}${path.replace(/^\//, '')}`;
}

/** Absolute URL on this deployment (used for sharing, API docs, copy buttons). */
export function absoluteUrl(path: string): string {
  if (typeof window === 'undefined') return `${SITE_ROOT}${path.startsWith('/') ? path : `/${path}`}`;
  return `${window.location.origin}${SITE_ROOT}${path.startsWith('/') ? path : `/${path}`}`;
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${BASE}api/v1/${path}`, { headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`Request failed (${response.status}) for ${path}`);
  return (await response.json()) as T;
}

const cache = new Map<string, Promise<unknown>>();
function cached<T>(key: string, loader: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) {
    const promise = loader().catch((error) => {
      cache.delete(key);
      throw error;
    });
    cache.set(key, promise);
  }
  return cache.get(key) as Promise<T>;
}

export const loadCatalog = (): Promise<AppSummary[]> => cached('catalog', () => getJson<AppSummary[]>('apps.json'));
export const loadMeta = (): Promise<SiteMeta> => cached('meta', () => getJson<SiteMeta>('meta.json'));
export const loadCategories = (): Promise<Category[]> => cached('categories', () => getJson<Category[]>('categories.json'));
export const loadTags = (): Promise<Tag[]> => cached('tags', () => getJson<Tag[]>('tags.json'));
export const loadPages = (): Promise<StaticPage[]> => cached('pages', () => getJson<StaticPage[]>('pages.json'));
export const loadPopular = (): Promise<string[]> => cached('popular', () => getJson<string[]>('popular.json'));
export const loadApiIndex = (): Promise<ApiIndex> => cached('api-index', () => getJson<ApiIndex>('index.json'));

const detailCache = new Map<string, Promise<AppDetail>>();
export function loadApp(slug: string): Promise<AppDetail> {
  if (!detailCache.has(slug)) {
    const promise = getJson<AppDetail>(`apps/${encodeURIComponent(slug)}.json`).catch((error) => {
      detailCache.delete(slug);
      throw error;
    });
    detailCache.set(slug, promise);
  }
  return detailCache.get(slug) as Promise<AppDetail>;
}

export function clearApiCache() {
  cache.clear();
  detailCache.clear();
}

export const appPath = (slug: string) => `/${slug}/`;
export const categoryPath = (path: string, page = 1) => {
  const base = path.endsWith('/') ? path : `${path}/`;
  return page > 1 ? `${base}page/${page}/` : base;
};
export const tagPath = (slug: string, page = 1) => (page > 1 ? `/tag/${slug}/page/${page}/` : `/tag/${slug}/`);
export const searchPath = (query: string, extra?: Record<string, string | number | undefined>) => {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined && value !== '' && !(key === 'page' && Number(value) <= 1)) params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return `/search/${qs ? `?${qs}` : ''}`;
};
export const appsPath = (page = 1) => (page > 1 ? `/apps/page/${page}/` : '/apps/');
