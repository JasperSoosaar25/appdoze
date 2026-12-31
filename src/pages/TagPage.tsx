import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import SplitText from '../components/reactbits/SplitText/SplitText.jsx';
import { AppGrid, AppGridSkeleton, LoadError } from '../components/AppGrid';
import { Pagination } from '../components/Pagination';
import { loadCatalog, loadTags, tagPath } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { PAGE_SIZE, sortApps } from '../lib/search';
import { formatNumber, prettifySlug, withQuery } from '../lib/format';

export function TagPage() {
  const { slug = '' } = useParams();
  const [searchParams] = useSearchParams();
  const pageParam = Math.max(1, Number(searchParams.get('page')) || 1);
  const { data: catalog, error, reload } = useAsync(loadCatalog, []);
  const { data: tags } = useAsync(loadTags, []);
  const tag = (tags || []).find((item) => item.slug === slug);
  const label = tag?.name || prettifySlug(slug);

  const apps = useMemo(() => {
    if (!catalog) return [];
    return sortApps(catalog.filter((app) => app.tags.includes(slug)), 'newest');
  }, [catalog, slug]);

  const totalPages = Math.max(1, Math.ceil(apps.length / PAGE_SIZE));
  const safePage = Math.min(pageParam, totalPages);
  const pageApps = apps.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const start = apps.length ? (safePage - 1) * PAGE_SIZE + 1 : 0;
  const end = Math.min(apps.length, safePage * PAGE_SIZE);
  const hrefFor = (target: number) => withQuery(tagPath(slug), { page: target > 1 ? target : undefined });

  return (
    <>
      <header className="page-head page-head--tag">
        <div className="container">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <Link to="/apps/">Apps</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Tag</span>
          </nav>
          <span className="eyebrow">Tag</span>
          <SplitText
            key={slug}
            text={label}
            tag="h1"
            className="page-title"
            splitType="words"
            effect="rise"
            delay={36}
            duration={0.9}
            textAlign="left"
            trigger="load"
          />
          <p className="page-head__lede">
            {catalog ? `${formatNumber(apps.length)} ${apps.length === 1 ? 'app' : 'apps'} tagged “${label}”` : 'Loading tagged apps…'}
          </p>
        </div>
      </header>

      <section className="section section--catalogue">
        <div className="container">
          {error && !catalog ? (
            <LoadError message={error.message} onRetry={reload} />
          ) : !catalog ? (
            <AppGridSkeleton count={8} />
          ) : apps.length === 0 ? (
            <div className="empty-state">
              <h2>No apps carry this tag yet.</h2>
              <Link to="/apps/" className="btn btn--ghost">
                Browse all apps
              </Link>
            </div>
          ) : (
            <>
              <div className="results-bar">
                <p>
                  Showing <b>{formatNumber(start)}–{formatNumber(end)}</b> of <b>{formatNumber(apps.length)}</b> tagged apps
                </p>
                <Link to="/apps/" className="text-link text-link--sm">
                  Browse the full archive
                </Link>
              </div>
              <AppGrid apps={pageApps} eagerCount={4} />
              <Pagination page={safePage} totalPages={totalPages} hrefFor={hrefFor} />
            </>
          )}
        </div>
      </section>
    </>
  );
}
