import type { AppSummary } from './types';

export const PAGE_SIZE = 24;

export interface SearchOptions {
  platform?: string;
  category?: string;
}

export function filterApps(apps: AppSummary[], options: SearchOptions = {}): AppSummary[] {
  const { platform, category } = options;
  return apps.filter((app) => {
    if (category && !app.categories.includes(category)) return false;
    if (platform) {
      if (platform === 'other') {
        if (app.categories.some((slug) => ['windows', 'mac', 'android', 'unix'].includes(slug))) return false;
      } else if (!app.categories.includes(platform)) {
        return false;
      }
    }
    return true;
  });
}

export function sortApps(apps: AppSummary[], sort = 'newest'): AppSummary[] {
  const list = [...apps];
  switch (sort) {
    case 'name':
      return list.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
    case 'updated':
      return list.sort((a, b) => (b.modifiedAt || b.modified || '').localeCompare(a.modifiedAt || a.modified || '') || b.id - a.id);
    case 'rating':
      return list.sort((a, b) => b.rating - a.rating || b.votes - a.votes || b.id - a.id);
    case 'rated':
      return list.sort((a, b) => b.votes - a.votes || b.rating - a.rating || b.id - a.id);
    case 'oldest':
      return list.sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.id - b.id);
    case 'newest':
    default:
      return list.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id - a.id);
  }
}

export function scoreApps(apps: AppSummary[], query: string): AppSummary[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  const compact = q.replace(/\s+/g, '');
  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: Array<{ app: AppSummary; score: number }> = [];
  for (const app of apps) {
    const name = app.name.toLowerCase();
    const nameCompact = name.replace(/\s+/g, '');
    const tags = app.tags.map((tag) => tag.toLowerCase());
    const cats = app.categories.map((cat) => cat.toLowerCase());
    let score = 0;
    if (name === q || nameCompact === compact) score = 120;
    else if (name.startsWith(q) || nameCompact.startsWith(compact)) score = 90;
    else if (name.includes(q) || (compact.length > 3 && nameCompact.includes(compact))) score = 70;
    else if (tags.some((tag) => tag === compact || tag === q)) score = 55;
    else if (tokens.every((token) => name.includes(token) || tags.some((tag) => tag.includes(token)) || cats.some((cat) => cat.includes(token)))) score = 40;
    else if (q.length > 3 && tags.some((tag) => tag.includes(q) || q.includes(tag))) score = 25;
    if (!score) continue;
    score += Math.min(app.votes, 300) / 60;
    if (app.version) score += 1;
    scored.push({ app, score });
  }
  return scored.sort((a, b) => b.score - a.score).map((entry) => entry.app);
}

export const SUGGESTED_QUERIES = ['Photoshop', 'VPN', 'Office', 'Antivirus', 'Video editor', 'PDF'];

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'updated', label: 'Recently updated' },
  { value: 'name', label: 'Name A–Z' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'rated', label: 'Most votes' },
  { value: 'oldest', label: 'Oldest first' }
];
