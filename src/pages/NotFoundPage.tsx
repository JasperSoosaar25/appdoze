import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { AppGrid, AppGridSkeleton } from '../components/AppGrid';
import { loadCatalog, searchPath } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { SUGGESTED_QUERIES } from '../lib/search';

export function NotFoundPage() {
  const { data: catalog } = useAsync(loadCatalog, []);
  const suggestions = (catalog || []).slice(0, 4);

  return (
    <>
      <section className="notfound">
        <div className="container">
          <span className="eyebrow">Error 404</span>
          <div className="notfound__code" aria-hidden="true">
            404
          </div>
          <h1 className="notfound__title">
            This page went <em>missing.</em>
          </h1>
          <p className="notfound__lede">
            The link may be old or mistyped — but the archive is still right where you left it. Search for the app, or
            start again from the index.
          </p>
          <div className="notfound__actions">
            <Link to="/" className="btn btn--primary">
              Back to home
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link to="/apps/" className="btn btn--ghost">
              Browse all apps
            </Link>
            <Link to={searchPath('')} className="btn btn--ghost">
              <Search size={15} aria-hidden="true" />
              Search
            </Link>
          </div>
          <div className="notfound__try">
            <span>Popular searches</span>
            {SUGGESTED_QUERIES.slice(0, 4).map((item) => (
              <Link key={item} to={searchPath(item)} className="chip chip--link">
                {item}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="section-head">
            <div className="section-head__main">
              <span className="eyebrow">While you’re here</span>
              <h2 className="section-title">
                Recently <em>added.</em>
              </h2>
            </div>
            <div className="section-head__action">
              <Link to="/apps/" className="text-link">
                View all apps
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
          {suggestions.length ? <AppGrid apps={suggestions} /> : <AppGridSkeleton count={4} />}
        </div>
      </section>
    </>
  );
}
