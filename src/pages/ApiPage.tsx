import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Check, Copy, Terminal } from 'lucide-react';
import SplitText from '../components/reactbits/SplitText/SplitText.jsx';
import CountUp from '../components/reactbits/CountUp/CountUp.jsx';
import { LoadError } from '../components/AppGrid';
import { absoluteUrl, loadApiIndex, loadMeta } from '../lib/api';
import { useAsync, useCopy } from '../lib/hooks';
import { formatDate, formatNumber } from '../lib/format';
import { REPO_URL, SOURCE_ORIGIN } from '../lib/constants';
import { NotFoundPage } from './NotFoundPage';

function CodeCard({ title, code, language = 'js' }: { title: string; code: string; language?: string }) {
  const { copied, copy } = useCopy();
  return (
    <div className="code-card code-card--doc">
      <div className="code-card__bar">
        <span className="code-card__file">
          <Terminal size={13} aria-hidden="true" />
          {title}
        </span>
        <button
          type="button"
          className={`copy-btn${copied ? ' is-copied' : ''}`}
          onClick={() => copy(code)}
          aria-label={`Copy ${title} snippet`}
        >
          {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="code-card__code" data-lang={language}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function EndpointRow({ method, path, description }: { method: string; path: string; description: string }) {
  const url = absoluteUrl(`/${path}`);
  const { copied, copy } = useCopy();
  return (
    <li className="endpoint">
      <span className="endpoint__method">{method}</span>
      <div className="endpoint__body">
        <code className="endpoint__path">/{path}</code>
        <p>{description}</p>
      </div>
      <div className="endpoint__actions">
        <button
          type="button"
          className={`icon-btn${copied ? ' is-copied' : ''}`}
          onClick={() => copy(url)}
          aria-label={`Copy URL for /${path}`}
          title="Copy URL"
        >
          {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
        </button>
        <a className="icon-btn" href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open /${path}`} title="Open in new tab">
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>
    </li>
  );
}

export function ApiPage() {
  const { data: api, error, reload } = useAsync(loadApiIndex, []);
  const { data: meta } = useAsync(loadMeta, []);

  const base = absoluteUrl('/api/v1/');
  const curlExample = useMemo(
    () =>
      [
        '# 1. Every app, newest first',
        `curl -s "${absoluteUrl('/api/v1/apps.json')}" | jq '.[0]'`,
        '',
        '# 2. One listing with mirrors, notes and comments',
        `curl -s "${absoluteUrl('/api/v1/apps/internet-download-manager.json')}" | jq '{name, version, downloads}'`,
        '',
        '# 3. Categories with real counts',
        `curl -s "${absoluteUrl('/api/v1/categories.json')}" | jq '.[] | {slug, count}'`
      ].join('\n'),
    []
  );
  const jsExample = useMemo(
    () =>
      [
        "const base = '" + absoluteUrl('/api/v1') + "';",
        '',
        '// The catalog index is one request and powers client-side search.',
        "const apps = await fetch(`${base}/apps.json`).then((r) => r.json());",
        '',
        "const hits = apps.filter((app) => app.name.toLowerCase().includes('photo'));",
        '',
        '// Fetch details (description, screenshots, mirrors, comments) on demand.',
        'const detail = await fetch(`${base}/apps/${hits[0].slug}.json`).then((r) => r.json());',
        '',
        "console.log(detail.name, detail.downloads.map((mirror) => mirror.url));"
      ].join('\n'),
    []
  );
  const pythonExample = useMemo(
    () =>
      [
        'import requests',
        '',
        `BASE = "${absoluteUrl('/api/v1')}"`,
        '',
        'apps = requests.get(f"{BASE}/apps.json", timeout=20).json()',
        "photoshop = next(app for app in apps if app[\"slug\"] == \"adobe-photoshop-2027\")",
        'detail = requests.get(f"{BASE}/apps/{photoshop[\"slug\"]}.json", timeout=20).json()',
        '',
        'for mirror in detail["downloads"]:',
        '    print(mirror["hostLabel"], mirror["url"])'
      ].join('\n'),
    []
  );

  if (error) {
    if (/\(404\)|404/.test(error.message)) return <NotFoundPage />;
    return (
      <div className="container section">
        <LoadError message={error.message} onRetry={reload} />
      </div>
    );
  }

  const counts = meta?.counts;

  return (
    <>
      <header className="page-head page-head--api">
        <div className="container">
          <span className="eyebrow">Open data</span>
          <SplitText
            text="The catalogue is open."
            tag="h1"
            className="page-title"
            splitType="words"
            effect="rise"
            delay={40}
            duration={0.9}
            textAlign="left"
            trigger="load"
          />
          <p className="page-head__lede">
            Every app, category, mirror and static page on this site comes from a plain JSON API published beside it.
            Read-only, keyless, CORS-open, and generated by the same open scraper that keeps the archive synced with{' '}
            <a href={SOURCE_ORIGIN} target="_blank" rel="noopener noreferrer nofollow">
              appdoze.net
            </a>
            .
          </p>
          {counts && (
            <dl className="api-stats">
              <div>
                <dt>
                  <CountUp to={counts.apps} duration={1.6} separator="," />
                </dt>
                <dd>app records</dd>
              </div>
              <div>
                <dt>
                  <CountUp to={counts.downloadLinks} duration={1.6} separator="," />
                </dt>
                <dd>direct mirror links</dd>
              </div>
              <div>
                <dt>
                  <CountUp to={counts.categories} duration={1.6} separator="," />
                </dt>
                <dd>categories</dd>
              </div>
              <div>
                <dt>
                  <CountUp to={counts.comments} duration={1.6} separator="," />
                </dt>
                <dd>archived comments</dd>
              </div>
            </dl>
          )}
        </div>
      </header>

      <section className="section section--api">
        <div className="container">
          {!api ? (
            <LoadError onRetry={reload} message="Loading the API directory…" />
          ) : (
            <>
              <div className="api-base">
                <span className="eyebrow">Base URL</span>
                <div className="api-base__row">
                  <code>{base}</code>
                  <CopyButton text={base} label="Copy base URL" />
                </div>
                <p>
                  Responses are static files with <code>Content-Type: application/json</code> and{' '}
                  <code>Access-Control-Allow-Origin: *</code>. No API key, no rate limit, no server to wake up. Snapshot
                  generated {formatDate(api.generatedAt)}.
                </p>
              </div>

              <div className="api-layout">
                <div className="api-endpoints">
                  <h2 className="api-subtitle">
                    <span className="eyebrow">Endpoints</span>
                    Eight files, one directory
                  </h2>
                  <ul className="endpoint-list">
                    {api.endpoints.map((endpoint) => (
                      <EndpointRow key={endpoint.path} method={endpoint.method} path={endpoint.path} description={endpoint.description} />
                    ))}
                  </ul>

                  <div className="api-note">
                    <h3>What’s inside an app record?</h3>
                    <p>
                      Each file in <code>api/v1/apps/</code> carries the name, version, size, rating, categories, tags,
                      cleaned description HTML, “what’s new”, screenshot paths, every mirror (host, label, URL), the
                      archive password when present, install notes and archived comments. Records never include the
                      original download-page redirect.
                    </p>
                    <p>
                      The catalogue index (<code>apps.json</code>) is flat and compact, so searching 1,700+ apps in the
                      browser is instant — that is exactly how the search bar on this site works.
                    </p>
                  </div>
                </div>

                <div className="api-examples">
                  <CodeCard title="cURL" code={curlExample} language="bash" />
                  <CodeCard title="JavaScript (browser or Node 18+)" code={jsExample} language="js" />
                  <CodeCard title="Python" code={pythonExample} language="python" />
                </div>
              </div>

              <div className="api-sync">
                <div className="api-sync__copy">
                  <span className="eyebrow">Scraper &amp; automatic sync</span>
                  <h2 className="section-title">
                    New on the source, <em>new here.</em>
                  </h2>
                  <p>
                    The scraper lives in <code>scraper/scrape.mjs</code> and runs on GitHub Actions every five minutes.
                    It asks the source WordPress API for its newest posts, compares them with the last snapshot, and
                    only fetches pages and media for what actually changed. New apps are added to the JSON API, images
                    and site, then committed and redeployed — no manual step.
                  </p>
                  <div className="api-sync__commands">
                    <code>npm install</code>
                    <code>npm run scrape</code>
                    <code>npm run scrape:refresh</code>
                    <code>npm run build</code>
                  </div>
                  <p className="api-sync__meta">
                    Snapshot: <b>{formatNumber(api.generatedAt ? counts?.apps ?? 0 : 0)}</b> apps · latest source change{' '}
                    <b>{meta?.lastPostModified ? formatDate(meta.lastPostModified) : formatDate(api.generatedAt)}</b> ·{' '}
                    <a href={`${REPO_URL}/blob/main/scraper/scrape.mjs`} target="_blank" rel="noopener noreferrer">
                      read the scraper on GitHub
                    </a>
                  </p>
                </div>
                <div className="api-sync__steps">
                  {[
                    ['01', 'Probe', 'One lightweight request checks post count, newest modification time and comment count.'],
                    ['02', 'Diff & fetch', 'Only new or edited apps are scraped; their pages, icons and screenshots are downloaded.'],
                    ['03', 'Rebuild', 'JSON files, routes and sitemap are regenerated, committed and deployed to Pages.']
                  ].map(([n, title, body]) => (
                    <div key={n} className="sync-step">
                      <span>{n}</span>
                      <div>
                        <b>{title}</b>
                        <p>{body}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="api-license">
                <p>
                  <b>License &amp; attribution.</b> {api.license} The scraper and redesigned interface are released under
                  the MIT license in the <a href={REPO_URL} target="_blank" rel="noopener noreferrer">project repository</a>.
                  App names, logos and descriptions remain the property of their respective owners.
                </p>
                <Link to="/apps/" className="text-link">
                  See the API power the archive
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const { copied, copy } = useCopy();
  return (
    <button type="button" className={`copy-btn${copied ? ' is-copied' : ''}`} onClick={() => copy(text)} aria-label={label}>
      {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}
