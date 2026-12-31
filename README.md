# AppDoze — redesigned, with zero redirects, a public API and an auto-syncing scraper

A full redesign of [appdoze.net](https://appdoze.net) built with React 19, Vite and components from [React Bits](https://github.com/DavidHDev/react-bits). Every page of the original catalogue is reproduced as a static site with **no redirects, no ad interstitials and no timers**: downloads open in an in-page modal and open the mirror links directly.

The whole catalogue is published as a **read-only static JSON API**, and the scraper that builds it is open source. A GitHub Actions workflow probes the source every five minutes and automatically adds anything new or changed.

- **Live site:** <https://jaspersoosaar25.github.io/appdoze/>
- **API base URL:** <https://jaspersoosaar25.github.io/appdoze/api/v1/>
- **API docs page:** <https://jaspersoosaar25.github.io/appdoze/api/>
- **Source and scraper:** <https://github.com/JasperSoosaar25/appdoze>

## What is covered

| Area | Routes |
| --- | --- |
| Home | `/` |
| Full app index + pagination | `/apps/`, `/apps/page/2/` … |
| App pages (desktop app details) | `/<slug>/` for every listing, e.g. `/adobe-photoshop-2027/` |
| Legacy download URLs | `/<slug>/?download=links` (also `?download=1`) opens the download modal in place |
| Category taxonomy | `/category/<slug>/`, `/category/windows/<subcategory>/`, paginated |
| Search and filters | `/search/`, `/search/?q=…&platform=…&category=…&sort=…` |
| Tags | `/tag/<slug>/`, paginated |
| Static pages | `/privacy-policy/`, `/copyright/`, `/sample-page/` |
| API, about, 404 | `/api/`, `/about/`, any unknown URL renders the in-app 404 |

Every route is pre-rendered to its own `index.html` by `scripts/postbuild.mjs`, so GitHub Pages answers each URL with HTTP 200 and no server-side redirects. Client-side navigation is handled by React Router with `<Link>` and `navigate()` only — there are no `<Navigate>` redirects, meta refreshes or `location.href` hand-offs in the app.

### Zero-redirect downloads

The original site sends "download" clicks through a JavaScript redirect to an ad/redirect host after a countdown. In this redesign:

- all intermediate redirect pages, timers, pop-unders and link shorteners are removed;
- clicking **Get downloads** opens a modal (`DownloadModal.tsx`) that lists the direct mirror links found behind the source's link shorteners, each opening in a new tab (`rel="noopener noreferrer nofollow"`);
- the archive password and file notes are shown in the modal with one-click copy;
- old `?download=links` URLs open the same modal instead of redirecting;
- if a listing has no mirrors, the modal shows a clear empty state.

## Tech stack

- **React 19**, **React Router 6**, **TypeScript** source, **Vite 6**
- Plain CSS with design tokens in `src/styles/` (dark warm-ink archive look: vermilion `#ff5a3c`, amber `#ffb44a`)
- **React Bits** components copied locally into `src/components/reactbits/`:
  LightRays, SplitText, ShinyText, StarBorder, Magnet, CountUp, LogoLoop, SpotlightCard, GlareHover, ClickSpark, BlurText
- GSAP + OGL (via React Bits), `motion`, `lucide-react`
- Self-hosted fonts in `public/fonts/` (SIL Open Font License)
- Scraper: Node.js ESM with `cheerio`, `sanitize-html`, `sharp` (image optimisation to WebP)
- CI/CD: GitHub Actions + GitHub Pages

## How the automatic sync works

The user-facing promise is simple: when the source publishes a new app (or edits one, adds screenshots, or a new comment appears), the redesign picks it up without anyone touching the repo.

```
source (WordPress REST API)
        │  cheap probe: 4 requests
        ▼
scraper/scrape.mjs --incremental
        │  only if something changed:
        │  re-fetch changed posts + comments + pages + taxonomy
        │  merge with existing public/api/v1 (keyed by slug)
        │  download only new icons/screenshots, prune removed ones
        ▼
public/api/v1/*.json  +  public/icons  +  public/screenshots
        │  committed by the workflow if git diff is non-empty
        ▼
npm run build  →  dist (per-route HTML, sitemap, API, assets)
        ▼
actions/deploy-pages  →  GitHub Pages
```

- **Schedule:** `.github/workflows/sync-and-deploy.yml` runs every 5 minutes (`cron: '*/5 * * * *'`, the minimum interval GitHub Actions allows), on manual `workflow_dispatch`, and on every push to `main`.
- **Probe first:** the incremental run asks WordPress for the latest modified post, total post count, newest comment id, pages and popular list. If nothing changed it exits in a few seconds without writing files, committing or deploying (scheduled runs skip the build/deploy steps).
- **Only changed work:** changed/new posts are scraped individually; comments are refetched only when a new approved comment appears; taxonomy only when the probe shows a change. New posts get their full app page, icon and screenshots downloaded and optimised; removed posts are pruned from the JSON bundle and media.
- **Commits:** if `public/api`, `public/icons` or `public/screenshots` changed, the workflow commits with `chore(sync): refresh catalogue from source [skip ci]` and pushes. `GITHUB_TOKEN` pushes do not re-trigger workflows, so the same run builds and deploys the updated catalogue.
- **Manual trigger:** `gh workflow run sync-and-deploy.yml` (or the Actions tab) syncs and redeploys immediately.

**Honest caveat about "instant":** the source has no push webhook we can subscribe to, so detection is polling. GitHub Actions scheduled workflows are best-effort: while the cron asks for every 5 minutes, GitHub may delay runs under load (especially at the top of the hour). Brand-new repositories can also take anywhere from several minutes to a few hours before GitHub activates their first scheduled run — if the first cron has not fired yet, run `gh workflow run sync-and-deploy.yml` once from this repo to trigger it immediately. Once active, new content typically appears within a few minutes, not literally the same second. `npm run scrape:sync` (or `workflow_dispatch`) forces a sync at any moment. Running the full refresh locally is `npm run scrape` (`--refresh` ignores the cache).

### Running the scraper locally

```bash
npm install
npm run scrape          # full scrape (uses .scraper-cache/ when present)
npm run scrape:refresh  # full scrape, ignore cached files
npm run scrape:sync     # incremental sync (what CI runs)
```

The cache lives in `.scraper-cache/` (git-ignored). The scraper respects the source site with bounded concurrency and retries; it writes only to `public/api/v1`, `public/icons`, `public/screenshots` and the cache.

## Public API

All endpoints are static JSON files served from `/api/v1/` on GitHub Pages with `Access-Control-Allow-Origin: *`, no key, no rate limit, no server.

| Endpoint | Description |
| --- | --- |
| `GET /api/v1/index.json` | API directory and examples |
| `GET /api/v1/meta.json` | Snapshot counts, platforms, last sync metadata |
| `GET /api/v1/apps.json` | All apps (summary records, newest first) |
| `GET /api/v1/apps/{slug}.json` | One app: description HTML, screenshots, direct download links, notes, comments |
| `GET /api/v1/categories.json` | Category tree with real counts and site paths |
| `GET /api/v1/tags.json` | Tags with counts |
| `GET /api/v1/pages.json` | Static pages (privacy, copyright, sample) |
| `GET /api/v1/popular.json` | Popular app slugs in source order |

```js
const base = 'https://jaspersoosaar25.github.io/appdoze/api/v1';
const apps = await fetch(`${base}/apps.json`).then((r) => r.json());
const detail = await fetch(`${base}/apps/${apps[0].slug}.json`).then((r) => r.json());
console.log(detail.name, detail.downloads.map((mirror) => mirror.url));
```

```bash
curl -s https://jaspersoosaar25.github.io/appdoze/api/v1/apps.json | jq '.[0]'
curl -s https://jaspersoosaar25.github.io/appdoze/api/v1/apps/internet-download-manager.json | jq '{name, version, downloads}'
```

Each summary and detail carries `modifiedAt` (ISO timestamp from the source). Summaries include `id`, `slug`, `name`, `version`, `date`, `modified`, `size`, `rating`, `votes`, `excerpt`, `icon`, `categories`, `tags`, `downloads`, `screenshots` and `comments` counts, `path` and `api`. Details add `shortDescription`, `descriptionHtml`, `whatsNewHtml`, `screenshots` (`src`, `full`, `alt`), `downloads` (`url`, `host`, `hostLabel`, `label`, `file`), `password`, `installNotesHtml`, `comments` (`id`, `author`, `authorUrl`, `date`, `html`, `isAdmin`), `sourceUrl` and `originalDownloadsUrl`.

## Project structure

```
.github/workflows/sync-and-deploy.yml   probe → commit if changed → build → deploy Pages
scraper/scrape.mjs                      full + incremental scraper and API generator
scripts/postbuild.mjs                   per-route HTML, SEO, sitemap, robots, 404, OG image
src/
  pages/                                Home, Apps, App, Category, Tag, Search, Api, About, Static, NotFound
  components/                           Header, Footer, DownloadModal, Lightbox, SearchOverlay, cards…
  components/reactbits/                 locally vendored React Bits components (see notices)
  lib/                                  typed static-API client, formatting, hooks, constants
  styles/                               plain CSS design system and page styles
public/
  api/v1/                               generated JSON API (1,770 apps + taxonomy + meta)
  icons/  screenshots/                  scraped, optimised WebP media
  fonts/                                self-hosted fonts
index.html                              Vite entry with SEO placeholders
```

## Local development

```bash
npm install
npm run dev       # http://localhost:5173/appdoze/
npm run build     # Vite build + postbuild route generation into dist/
npm run preview   # serve dist locally at http://localhost:4173/appdoze/
```

Optional environment variables: `VITE_BASE` (default `/appdoze/`) and `SITE_URL` (default `https://jaspersoosaar25.github.io/appdoze`), both injected at build time. `npm run routes` re-runs the postbuild step on an existing `dist/`.

## Deployment

1. The repository is public and Pages is configured with **Source: GitHub Actions**.
2. Pushing to `main` triggers the workflow, which syncs, builds and deploys.
3. Scheduled runs keep the catalogue fresh; the site is a pure static artifact on GitHub Pages.

## Credits, licenses and disclaimer

- **Design and code** in this repository: MIT — see [LICENSE](LICENSE).
- **React Bits** components in `src/components/reactbits/` are by David Haz, licensed under MIT + Commons Clause v1.0 — see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). They are used as part of this site and are not sold or redistributed as components.
- **Fonts** in `public/fonts/` are licensed under the SIL Open Font License.
- **Catalogue data, icons, screenshots and mirror links** are compiled from the publicly accessible appdoze.net site and belong to their respective owners; this project is an independent redesign/archive and is not affiliated with appdoze.net. Files are hosted by third-party mirrors, not by this site. Rights-holders can open an issue in the repository or contact the source site's listed address.
