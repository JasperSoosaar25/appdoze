export interface Category {
  id: number;
  slug: string;
  name: string;
  parent: number;
  path: string;
  description: string;
  count: number;
}

export interface Tag {
  id: number;
  slug: string;
  name: string;
  count: number;
}

export interface AppSummary {
  id: number;
  slug: string;
  name: string;
  version: string;
  date: string;
  modified: string;
  modifiedAt?: string;
  size: string;
  rating: number;
  votes: number;
  excerpt: string;
  icon: string;
  categories: string[];
  tags: string[];
  downloads: number;
  screenshots: number;
  comments: number;
  path: string;
  api: string;
}

export interface DownloadLink {
  url: string;
  host: string;
  hostLabel: string;
  label: string;
  file?: string;
}

export interface Screenshot {
  src: string;
  full: string;
  alt: string;
}

export interface AppComment {
  id: number;
  author: string;
  authorUrl?: string;
  date: string;
  html: string;
  isAdmin: boolean;
}

export interface AppDetail {
  id: number;
  slug: string;
  name: string;
  version: string;
  date: string;
  modified: string;
  modifiedAt?: string;
  size: string;
  rating: number;
  votes: number;
  shortDescription: string;
  excerpt: string;
  icon: string;
  categories: string[];
  tags: string[];
  descriptionHtml: string;
  whatsNewHtml: string;
  screenshots: Screenshot[];
  downloads: DownloadLink[];
  password: string;
  installNotesHtml: string;
  comments: AppComment[];
  path: string;
  api: string;
  sourceUrl: string;
  originalDownloadsUrl: string;
}

export interface StaticPage {
  id: number;
  slug: string;
  name: string;
  modified: string;
  path: string;
  excerpt: string;
  contentHtml: string;
  sourceUrl: string;
}

export interface SiteMeta {
  name: string;
  tagline: string;
  description: string;
  source: string;
  generatedAt: string;
  apiVersion: string;
  counts: {
    apps: number;
    categories: number;
    topCategories: number;
    tags: number;
    pages: number;
    screenshots: number;
    comments: number;
    downloadLinks: number;
    appsWithDirectLinks: number;
    appsWithoutLinks: number;
    appsWithScreenshots: number;
    appsWithIcons: number;
  };
  platforms: { slug: string; name: string; count: number; path: string }[];
  latestUpdate: string;
  popular: string[];
  lastPostModified?: string;
  totalPosts?: number;
  totalComments?: number;
}

export interface ApiEndpoint {
  method: string;
  path: string;
  description: string;
}

export interface ApiIndex {
  name: string;
  version: string;
  description: string;
  generatedAt: string;
  source: string;
  license: string;
  endpoints: ApiEndpoint[];
  examples: Record<string, string>;
  scraper: { command: string; location: string; cache: string };
}
