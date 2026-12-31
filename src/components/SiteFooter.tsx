import { Link } from 'react-router-dom';
import { loadCategories, loadMeta } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { formatDate, formatNumber } from '../lib/format';
import { Logo } from './Logo';

export function SiteFooter() {
  const { data: meta } = useAsync(loadMeta, []);
  const { data: categories } = useAsync(loadCategories, []);
  const windowsTools = (categories || [])
    .filter((category) => category.parent === 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer__top">
          <div className="footer__brand">
            <Logo />
            <p className="footer__tagline">
              The software archive, <em>without the runaround.</em>
            </p>
            <p className="footer__note">
              Every listing shows its mirrors right here. No timers, no redirect pages, no link shorteners.
            </p>
          </div>

          <div className="footer__cols">
            <div className="footer__col">
              <h4>Platforms</h4>
              <ul>
                <li><Link to="/category/windows/">Windows</Link></li>
                <li><Link to="/category/mac/">Mac</Link></li>
                <li><Link to="/category/android/">Android</Link></li>
                <li><Link to="/apps/?platform=other">Other platforms</Link></li>
                <li><Link to="/apps/">All apps</Link></li>
              </ul>
            </div>
            <div className="footer__col">
              <h4>Windows tools</h4>
              <ul>
                {windowsTools.map((category) => (
                  <li key={category.slug}>
                    <Link to={category.path}>{category.name}</Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="footer__col">
              <h4>This site</h4>
              <ul>
                <li><Link to="/api/">API &amp; scraper</Link></li>
                <li><Link to="/about/">About this redesign</Link></li>
                <li><Link to="/privacy-policy/">Privacy Policy</Link></li>
                <li><Link to="/copyright/">Copyright</Link></li>
                <li><Link to="/sample-page/">Sample page</Link></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="footer__mega" aria-hidden="true">
          AppDoze
        </div>

        <div className="footer__bottom">
          <span>
            © {year} AppDoze redesign. Independent project, not affiliated with the vendors listed. Files are hosted by
            their respective third-party services.
          </span>
          <span className="footer__sync">
            {meta ? (
              <>
                <i aria-hidden="true" />
                Synced {formatDate(meta.generatedAt)} · {formatNumber(meta.counts.apps)} apps ·{' '}
                {formatNumber(meta.counts.downloadLinks)} direct links
              </>
            ) : null}
          </span>
        </div>
      </div>
    </footer>
  );
}
