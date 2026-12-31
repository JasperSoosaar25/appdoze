import { useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, ChevronRight } from 'lucide-react';
import SplitText from '../components/reactbits/SplitText/SplitText.jsx';
import { AppGrid, AppGridSkeleton, LoadError } from '../components/AppGrid';
import { FilterBar } from '../components/FilterBar';
import { Pagination } from '../components/Pagination';
import { loadCatalog, loadCategories } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { filterApps, PAGE_SIZE, SORT_OPTIONS, sortApps } from '../lib/search';
import { cx, formatNumber, withQuery } from '../lib/format';
import { NotFoundPage } from './NotFoundPage';

interface ParsedCategory {
  segments: string[];
  page: number;
}

function parseCategorySplat(splat = ''): ParsedCategory | null {
  const parts = splat.split('/').filter(Boolean);
  const pageIndex = parts.indexOf('page');
  if (pageIndex !== -1) {
    if (pageIndex !== parts.length - 2) return null;
    const page = Number(parts[parts.length - 1]);
    if (!Number.isInteger(page) || page < 1) return null;
    return { segments: parts.slice(0, pageIndex), page };
  }
  return { segments: parts, page: 1 };
}

export function CategoryPage() {
  const { '*': splat } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const parsed = parseCategorySplat(splat);
  const { data: catalog, error, reload } = useAsync(loadCatalog, []);
  const { data: categories, error: catError, reload: reloadCats } = useAsync(loadCategories, []);
  const sort = searchParams.get('sort') || 'newest';

  const category = useMemo(() => {
    if (!categories || !parsed) return undefined;
    const path = `/category/${parsed.segments.join('/')}/`;
    return categories.find((item) => item.path === path);
  }, [categories, parsed]);

  const apps = useMemo(() => {
    if (!catalog || !category) return [];
    return sortApps(filterApps(catalog, { category: category.slug }), sort);
  }, [catalog, category, sort]);

  if (!parsed) return <NotFoundPage />;

  if (categories && !category) return <NotFoundPage />;

  if ((catError && !categories) || (error && !catalog)) {
    return (
      <div className="container section">
        <LoadError message={(catError || error)?.message} onRetry={() => { reloadCats(); reload(); }} />
      </div>
    );
  }

  if (!categories || !catalog || !category) {
    return (
      <div className="container section">
        <div className="sk sk--line sk--title" style={{ width: '40%', marginBottom: 24 }} />
        <AppGridSkeleton count={8} />
      </div>
    );
  }

  const parent = category.parent ? categories.find((item) => item.id === category.parent) : undefined;
  const children = categories.filter((item) => item.parent === category.id).sort((a, b) => b.count - a.count);
  const root = parent || category;
  const chain = parent ? [parent, category] : [category];

  const page = parsed.page;
  const totalPages = Math.max(1, Math.ceil(apps.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageApps = apps.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const start = apps.length ? (safePage - 1) * PAGE_SIZE + 1 : 0;
  const end = Math.min(apps.length, safePage * PAGE_SIZE);

  const hrefFor = (target: number) =>
    withQuery(target > 1 ? `${category.path}page/${target}/` : category.path, {
      sort: sort === 'newest' ? undefined : sort
    });

  const changeSort = (key: string, value: string) => {
    navigate(withQuery(category.path, { sort: value === 'newest' ? undefined : value }), { replace: true });
  };

  return (
    <>
      <header className={cx('page-head', 'page-head--category', `page-head--${root.slug}`)}>
        <div className="page-head__wash" aria-hidden="true" />
        <div className="container">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={12} aria-hidden="true" />
            <Link to="/apps/">Apps</Link>
            {chain.map((item, index) => (
              <span key={item.slug} className="crumbs__part">
                <ChevronRight size={12} aria-hidden="true" />
                {index === chain.length - 1 ? <span aria-current="page">{item.name}</span> : <Link to={item.path}>{item.name}</Link>}
              </span>
            ))}
          </nav>

          <span className="eyebrow">
            <i aria-hidden="true">{root.name.slice(0, 1)}</i>
            {parent ? `${parent.name} category` : 'Platform'}
          </span>
          <SplitText
            key={category.slug}
            text={category.name}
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
            {formatNumber(apps.length)} {apps.length === 1 ? 'app' : 'apps'} in this category
            {safePage > 1 ? ` · page ${safePage} of ${totalPages}` : ''}.
            {category.slug === 'windows' && ' From design suites to system utilities, every Windows listing in the archive.'}
            {category.slug === 'mac' && ' Desktop software picked for macOS, from creative tools to everyday utilities.'}
            {category.slug === 'android' && ' Apps and tools for Android phones and tablets.'}
          </p>

          {children.length > 0 && (
            <div className="cat-chips" aria-label="Subcategories">
              <Link to={category.path} className="cat-chip is-active" aria-current="page">
                All {category.name}
                <span>{formatNumber(category.count)}</span>
              </Link>
              {children.map((child) => (
                <Link key={child.slug} to={child.path} className={cx('cat-chip', child.count === 0 && 'is-empty')}>
                  {child.name}
                  <span>{formatNumber(child.count)}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </header>

      <section className="section section--catalogue">
        <div className="container">
          <FilterBar
            categories={categories}
            sort={sort}
            defaultSort="newest"
            onChange={changeSort}
            showPlatform={false}
            showCategory={false}
            sortOptions={SORT_OPTIONS}
          />

          {apps.length === 0 ? (
            <div className="empty-state">
              <h2>No apps land here yet.</h2>
              <p>This category is part of the taxonomy but has no listings in the current snapshot.</p>
              <Link to="/apps/" className="btn btn--ghost">
                Browse all apps
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <>
              <div className="results-bar">
                <p>
                  Showing <b>{formatNumber(start)}–{formatNumber(end)}</b> of <b>{formatNumber(apps.length)}</b> apps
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
