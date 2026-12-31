import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import SplitText from '../components/reactbits/SplitText/SplitText.jsx';
import { RichHtml } from '../components/RichHtml';
import { LoadError } from '../components/AppGrid';
import { loadPages } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { formatDate } from '../lib/format';
import { NotFoundPage } from './NotFoundPage';

interface Props {
  slug: string;
  eyebrow?: string;
}

const TITLES: Record<string, string> = {
  'privacy-policy': 'Privacy Policy',
  copyright: 'Copyright',
  'sample-page': 'Sample Page'
};

export function StaticPage({ slug, eyebrow = 'Site page' }: Props) {
  const { data: pages, error, reload } = useAsync(loadPages, []);
  const page = (pages || []).find((item) => item.slug === slug);

  if (error && !pages) {
    return (
      <div className="container section">
        <LoadError message={error.message} onRetry={reload} />
      </div>
    );
  }

  if (!pages) {
    return (
      <div className="container section container--narrow">
        <span className="sk sk--line" style={{ width: '30%', marginBottom: 20 }} />
        <span className="sk sk--line sk--title" style={{ width: '62%', marginBottom: 34 }} />
        <span className="sk sk--line" style={{ width: '100%', marginBottom: 12 }} />
        <span className="sk sk--line" style={{ width: '94%', marginBottom: 12 }} />
        <span className="sk sk--line" style={{ width: '70%' }} />
      </div>
    );
  }

  if (!page) return <NotFoundPage />;

  const title = TITLES[slug] || page.name;

  return (
    <>
      <header className="page-head page-head--doc">
        <div className="container container--narrow">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={12} aria-hidden="true" />
            <span aria-current="page">{title}</span>
          </nav>
          <span className="eyebrow">{eyebrow}</span>
          <SplitText
            key={slug}
            text={title}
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
            {page.excerpt || `The ${title.toLowerCase()} page for AppDoze, kept from the original site.`}
          </p>
          <p className="page-head__meta">
            Last updated {formatDate(page.modified)} · Kept in the archive and shown here in full.
          </p>
        </div>
      </header>

      <article className="section section--doc">
        <div className="container container--narrow">
          <RichHtml html={page.contentHtml} className="rich rich--doc" />
          <div className="doc-foot">
            <p>
              Questions about this page? The <Link to="/copyright/">Copyright page</Link> lists the contact details used
              by the original site.
            </p>
            <Link to="/" className="text-link">
              Back to the archive
            </Link>
          </div>
        </div>
      </article>
    </>
  );
}
