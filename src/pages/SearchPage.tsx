import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Search as SearchIcon, X } from 'lucide-react';
import SplitText from '../components/reactbits/SplitText/SplitText.jsx';
import { AppGrid, AppGridSkeleton, LoadError } from '../components/AppGrid';
import { FilterBar, type FilterKey } from '../components/FilterBar';
import { Pagination } from '../components/Pagination';
import { loadCatalog, loadCategories, searchPath } from '../lib/api';
import { useAsync } from '../lib/hooks';
import {
  filterApps,
  PAGE_SIZE,
  scoreApps,
  SORT_OPTIONS,
  SUGGESTED_QUERIES,
  sortApps
} from '../lib/search';
import { formatNumber, withQuery } from '../lib/format';

export function SearchPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { data: catalog, error, reload } = useAsync(loadCatalog, []);
  const { data: categories } = useAsync(loadCategories, []);

  const q = (searchParams.get('q') || '').trim();
  const platform = searchParams.get('platform') || '';
  const category = searchParams.get('cat') || '';
  const defaultSort = q ? 'relevance' : 'newest';
  const sort = searchParams.get('sort') || defaultSort;
  const pageParam = Math.max(1, Number(searchParams.get('page')) || 1);
  const [input, setInput] = useState(q);

  useEffect(() => {
    setInput(q);
  }, [q]);

  const results = useMemo(() => {
    if (!catalog) return [];
    const base = filterApps(catalog, { platform: platform || undefined, category: category || undefined });
    if (!q) return sortApps(base, sort === 'relevance' ? 'newest' : sort);
    const matched = scoreApps(base, q);
    if (sort === 'relevance') return matched;
    return sortApps(matched, sort);
  }, [catalog, q, platform, category, sort]);

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const safePage = Math.min(pageParam, totalPages);
  const pageApps = results.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const start = results.length ? (safePage - 1) * PAGE_SIZE + 1 : 0;
  const end = Math.min(results.length, safePage * PAGE_SIZE);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = input.trim();
    navigate(
      withQuery('/search/', {
        q: next,
        platform: platform || undefined,
        cat: category || undefined,
        sort: sort === defaultSort ? undefined : sort
      })
    );
  };

  const onChange = (key: FilterKey, value: string) => {
    const next: Record<string, string | undefined> = {
      q: q || undefined,
      platform: platform || undefined,
      cat: category || undefined,
      sort: sort === defaultSort ? undefined : sort
    };
    if (key === 'sort') next.sort = value === defaultSort ? undefined : value;
    else next[key] = value || undefined;
    navigate(withQuery('/search/', next), { replace: true });
  };

  const hrefFor = (target: number) =>
    withQuery('/search/', {
      q: q || undefined,
      platform: platform || undefined,
      cat: category || undefined,
      sort: sort === defaultSort ? undefined : sort,
      page: target > 1 ? target : undefined
    });

  const sortOptions = q ? [{ value: 'relevance', label: 'Best match' }, ...SORT_OPTIONS] : SORT_OPTIONS;
  const title = q ? `Results for “${q}”` : 'What are you looking for?';

  return (
    <>
      <header className="page-head page-head--search">
        <div className="container">
          <span className="eyebrow">Search</span>
          <SplitText
            key={title}
            text={title}
            tag="h1"
            className="page-title page-title--search"
            splitType="words"
            effect="rise"
            delay={30}
            duration={0.85}
            textAlign="left"
            trigger="load"
          />

          <form className="search-page-form" onSubmit={submit} role="search">
            <SearchIcon size={20} aria-hidden="true" />
            <input
              type="search"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Search apps, tools and categories…"
              aria-label="Search apps"
              autoComplete="off"
              spellCheck={false}
            />
            {input && (
              <button type="button" className="icon-btn" aria-label="Clear search" onClick={() => setInput('')}>
                <X size={16} aria-hidden="true" />
              </button>
            )}
            <button type="submit" className="btn btn--primary">
              Search
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </form>

          <div className="search-page-try">
            <span>Try</span>
            {SUGGESTED_QUERIES.map((item) => (
              <Link key={item} to={searchPath(item)}>
                {item}
              </Link>
            ))}
          </div>
        </div>
      </header>

      <section className="section section--catalogue">
        <div className="container">
          <FilterBar
            categories={categories || []}
            platform={platform}
            category={category}
            sort={sort}
            defaultSort={defaultSort}
            onChange={onChange}
            sortOptions={sortOptions}
          />

          {error && !catalog ? (
            <LoadError message={error.message} onRetry={reload} />
          ) : !catalog ? (
            <AppGridSkeleton count={8} />
          ) : results.length === 0 ? (
            <div className="empty-state">
              <h2>{q ? `Nothing matched “${q}”.` : 'No apps match those filters.'}</h2>
              <p>Try a shorter word, check the spelling, or clear the filters to browse the whole archive.</p>
              <div className="empty-state__chips">
                {SUGGESTED_QUERIES.slice(0, 4).map((item) => (
                  <Link key={item} to={searchPath(item)} className="chip chip--link">
                    {item}
                  </Link>
                ))}
              </div>
              <Link to="/apps/" className="btn btn--ghost">
                Browse all apps
              </Link>
            </div>
          ) : (
            <>
              <div className="results-bar">
                <p>
                  {q ? (
                    <>
                      Showing <b>{formatNumber(start)}–{formatNumber(end)}</b> of <b>{formatNumber(results.length)}</b>{' '}
                      matches
                    </>
                  ) : (
                    <>
                      Browsing all <b>{formatNumber(results.length)}</b> apps
                    </>
                  )}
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
