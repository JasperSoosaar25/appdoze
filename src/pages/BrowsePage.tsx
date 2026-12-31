import { useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import SplitText from '../components/reactbits/SplitText/SplitText.jsx';
import { AppGrid, AppGridSkeleton, LoadError } from '../components/AppGrid';
import { FilterBar, type FilterKey } from '../components/FilterBar';
import { Pagination } from '../components/Pagination';
import { loadCatalog, loadCategories } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { filterApps, PAGE_SIZE, sortApps } from '../lib/search';
import { formatNumber, withQuery } from '../lib/format';
import { NotFoundPage } from './NotFoundPage';

function parseSplatPage(splat?: string): number | null {
  if (!splat) return 1;
  const match = splat.replace(/^\/+|\/+$/g, '').match(/^page\/(\d+)$/);
  if (!match) return null;
  return Math.max(1, Number(match[1]));
}

export function BrowsePage() {
  const { '*': splat } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const page = parseSplatPage(splat);
  const { data: catalog, error, reload } = useAsync(loadCatalog, []);
  const { data: categories } = useAsync(loadCategories, []);

  const platform = searchParams.get('platform') || '';
  const category = searchParams.get('cat') || '';
  const sort = searchParams.get('sort') || 'newest';

  const filtered = useMemo(() => {
    if (!catalog) return [];
    return sortApps(filterApps(catalog, { platform: platform || undefined, category: category || undefined }), sort);
  }, [catalog, platform, category, sort]);

  if (page === null) return <NotFoundPage />;

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageApps = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const start = filtered.length ? (safePage - 1) * PAGE_SIZE + 1 : 0;
  const end = Math.min(filtered.length, safePage * PAGE_SIZE);

  const hrefFor = (target: number) =>
    withQuery(target > 1 ? `/apps/page/${target}/` : '/apps/', {
      platform,
      cat: category,
      sort: sort === 'newest' ? undefined : sort
    });

  const onChange = (key: FilterKey, value: string) => {
    const next: Record<string, string | undefined> = {
      platform: platform || undefined,
      cat: category || undefined,
      sort: sort === 'newest' ? undefined : sort
    };
    if (key === 'sort' && value === 'newest') next.sort = undefined;
    else next[key] = value || undefined;
    navigate(withQuery('/apps/', next), { replace: true });
  };

  const categoryName = categories?.find((item) => item.slug === category)?.name;
  const platformName = platform && platform !== 'other' ? platform.charAt(0).toUpperCase() + platform.slice(1) : platform === 'other' ? 'Other' : '';
  const scopeLabel = [platformName, categoryName].filter(Boolean).join(' · ');

  return (
    <>
      <header className="page-head">
        <div className="container">
          <span className="eyebrow">The full catalogue</span>
          <SplitText
            text="Every app in the archive."
            tag="h1"
            className="page-title"
            splitType="words"
            effect="rise"
            delay={38}
            duration={0.9}
            textAlign="left"
            trigger="load"
          />
          <p className="page-head__lede">
            {catalog ? `${formatNumber(catalog.length)} listings` : 'Loading listings'} across Windows, Mac and Android.
            Filter by platform or category, sort them your way, and open any listing for its mirrors.
          </p>
        </div>
      </header>

      <section className="section section--catalogue">
        <div className="container">
          <FilterBar
            categories={categories || []}
            platform={platform}
            category={category}
            sort={sort}
            defaultSort="newest"
            onChange={onChange}
          />

          {error && !catalog ? (
            <LoadError message={error.message} onRetry={reload} />
          ) : !catalog ? (
            <AppGridSkeleton count={12} />
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <h2>Nothing here under that filter.</h2>
              <p>Try a different platform or category — or wipe the filters and start over.</p>
              <button type="button" className="btn btn--ghost" onClick={() => navigate('/apps/', { replace: true })}>
                Show all apps
              </button>
            </div>
          ) : (
            <>
              <div className="results-bar">
                <p>
                  Showing <b>{formatNumber(start)}–{formatNumber(end)}</b> of <b>{formatNumber(filtered.length)}</b> apps
                  {scopeLabel ? ` · ${scopeLabel}` : ''}
                </p>
                <p className="results-bar__page">
                  Page {safePage} of {totalPages}
                </p>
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
