import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Clock3,
  Download,
  Image as ImageIcon,
  MessageSquare,
  ShieldCheck
} from 'lucide-react';
import SplitText from '../components/reactbits/SplitText/SplitText.jsx';
import GlareHover from '../components/reactbits/GlareHover/GlareHover.jsx';
import { AppIcon } from '../components/AppIcon';
import { AppGrid, AppGridSkeleton, LoadError } from '../components/AppGrid';
import { Rating } from '../components/Rating';
import { RichHtml } from '../components/RichHtml';
import { SectionHead } from '../components/SectionHead';
import { DownloadModal } from '../components/DownloadModal';
import { Lightbox } from '../components/Lightbox';
import { appPath, asset, loadApp, loadCatalog, loadCategories, tagPath } from '../lib/api';
import { useAsync } from '../lib/hooks';
import {
  cx,
  formatDate,
  formatNumber,
  initialsOf,
  platformLabel,
  platformOf,
  prettifySlug,
  readingTime,
  toneOf
} from '../lib/format';
import type { AppDetail, AppSummary, Category, Screenshot } from '../lib/types';
import { NotFoundPage } from './NotFoundPage';

function ScreenshotGallery({ shots, name }: { shots: Screenshot[]; name: string }) {
  const [failed, setFailed] = useState<Record<number, boolean>>({});
  const [lightbox, setLightbox] = useState<number | null>(null);
  const visible = shots.filter((_, index) => !failed[index]);
  const originalIndexes = shots.map((_, index) => index).filter((index) => !failed[index]);

  if (!visible.length) return null;

  const openLightbox = (visibleIndex: number) => setLightbox(visibleIndex);

  return (
    <>
      <section className="app-shots" aria-label={`${name} screenshots`}>
        <div className="app-shots__head">
          <span className="eyebrow">
            <ImageIcon size={12} aria-hidden="true" />
            Screenshots
          </span>
          <span className="app-shots__count">{visible.length}</span>
        </div>
        <button type="button" className="shot-main" onClick={() => openLightbox(0)} aria-label={`Open screenshot 1 of ${visible.length}`}>
          <img
            src={asset(visible[0].src)}
            alt={visible[0].alt || `${name} screenshot 1`}
            loading="eager"
            draggable={false}
            onError={() => setFailed((state) => ({ ...state, [originalIndexes[0]]: true }))}
          />
          <span className="shot-main__hint">Click to enlarge</span>
        </button>
        {visible.length > 1 && (
          <div className="shot-thumbs">
            {visible.slice(1, 5).map((shot, position) => {
              const visibleIndex = position + 1;
              return (
                <button
                  key={`${shot.src}-${position}`}
                  type="button"
                  className="shot-thumb"
                  onClick={() => openLightbox(visibleIndex)}
                  aria-label={`Open screenshot ${visibleIndex + 1} of ${visible.length}`}
                >
                  <img
                    src={asset(shot.src)}
                    alt={shot.alt || `${name} screenshot ${visibleIndex + 1}`}
                    loading="lazy"
                    draggable={false}
                    onError={() => setFailed((state) => ({ ...state, [originalIndexes[visibleIndex]]: true }))}
                  />
                </button>
              );
            })}
          </div>
        )}
      </section>
      {lightbox !== null && visible[lightbox] && (
        <Lightbox shots={visible} index={lightbox} onIndex={setLightbox} onClose={() => setLightbox(null)} />
      )}
    </>
  );
}

function pickRelated(app: AppDetail, catalog: AppSummary[], primary?: Category): AppSummary[] {
  const primarySlug = primary?.slug;
  const platform = platformOf(app.categories);
  const scored = catalog
    .filter((item) => item.slug !== app.slug)
    .map((item) => {
      let score = 0;
      if (primarySlug && item.categories.includes(primarySlug)) score += 6;
      if (platform !== 'other' && item.categories.includes(platform)) score += 2;
      if (item.categories.some((slug) => app.categories.includes(slug))) score += 1;
      if (!score) return null;
      return {
        item,
        score: score * 1000 + item.rating * 20 + Math.min(item.votes, 250) + (item.icon ? 5 : 0)
      };
    })
    .filter(Boolean) as Array<{ item: AppSummary; score: number }>;
  scored.sort((a, b) => b.score - a.score);
  const chosen = scored.slice(0, 4).map((entry) => entry.item);
  if (chosen.length < 4) {
    for (const item of catalog) {
      if (chosen.length >= 4) break;
      if (item.slug !== app.slug && !chosen.some((existing) => existing.slug === item.slug)) chosen.push(item);
    }
  }
  return chosen;
}

function AppPageSkeleton() {
  return (
    <div className="container app-page">
      <div className="sk sk--line" style={{ width: '32%', marginBottom: 34 }} />
      <div className="app-hero">
        <span className="sk sk--icon sk--xl" />
        <div className="sk-stack">
          <span className="sk sk--line" style={{ width: '30%' }} />
          <span className="sk sk--line sk--title" style={{ width: '62%' }} />
          <span className="sk sk--line" style={{ width: '88%' }} />
          <span className="sk sk--line" style={{ width: '74%' }} />
          <span className="sk sk--pill sk--pill-lg" />
        </div>
      </div>
      <div className="app-layout">
        <div className="sk-stack">
          <AppGridSkeleton count={3} />
        </div>
        <div className="sk sk--panel" />
      </div>
    </div>
  );
}

export function AppPage() {
  const { slug = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: app, error, reload } = useAsync(() => loadApp(slug), [slug]);
  const { data: catalog } = useAsync(loadCatalog, []);
  const { data: categories } = useAsync(loadCategories, []);

  const downloadOpen = searchParams.get('download') === 'links' || searchParams.get('download') === '1';

  const openDownloads = () => {
    const next = new URLSearchParams(searchParams);
    next.set('download', 'links');
    setSearchParams(next);
  };

  const closeDownloads = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('download');
    setSearchParams(next, { replace: true });
  };

  const categoryBySlug = useMemo(() => new Map((categories || []).map((item) => [item.slug, item])), [categories]);

  const related = useMemo(() => {
    if (!app || !catalog) return [];
    const ordered = app.categories
      .map((slugValue) => categoryBySlug.get(slugValue))
      .filter(Boolean)
      .sort((a, b) => (a!.parent ? 1 : 0) - (b!.parent ? 1 : 0)) as Category[];
    const primary = ordered.find((item) => item.parent) || ordered.find((item) => item.slug !== 'uncategorized');
    return pickRelated(app, catalog, primary);
  }, [app, catalog, categoryBySlug]);

  if (error) {
    if (/\(404\)|404/.test(error.message)) return <NotFoundPage />;
    return (
      <div className="container section">
        <LoadError message={`Could not load “${prettifySlug(slug)}”. ${error.message}`} onRetry={reload} />
      </div>
    );
  }

  if (!app) return <AppPageSkeleton />;

  const platform = platformOf(app.categories);
  const orderedCats = app.categories
    .map((slugValue) => categoryBySlug.get(slugValue))
    .filter(Boolean)
    .sort((a, b) => (a!.parent ? 1 : 0) - (b!.parent ? 1 : 0)) as Category[];
  const catChain = orderedCats.filter((item) => item.slug !== 'uncategorized');
  const primary = catChain.find((item) => item.parent) || catChain[0];
  const parent = primary?.parent ? categoryBySlug.get(primary.parent) : undefined;
  const tagSlugs = app.tags || [];

  return (
    <div className="app-page">
      <div className="container">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          {parent && (
            <>
              <ChevronRight size={12} aria-hidden="true" />
              <Link to={parent.path}>{parent.name}</Link>
            </>
          )}
          {primary && primary.slug !== parent?.slug && (
            <>
              <ChevronRight size={12} aria-hidden="true" />
              <Link to={primary.path}>{primary.name}</Link>
            </>
          )}
          <ChevronRight size={12} aria-hidden="true" />
          <span aria-current="page">{app.name}</span>
        </nav>

        <header className="app-hero">
          <div className="app-hero__icon">
            <GlareHover
              width="120px"
              height="120px"
              borderRadius="27px"
              background="transparent"
              borderColor="transparent"
              glareColor="#ffe3d6"
              glareOpacity={0.32}
              glareAngle={-40}
              glareSize={150}
              transitionDuration={650}
              className="app-hero__glare"
            >
              <AppIcon name={app.name} slug={app.slug} icon={app.icon} size={120} eager className="app-icon--hero" />
            </GlareHover>
          </div>

          <div className="app-hero__main">
            <div className="app-hero__tags">
              {catChain.map((item) => (
                <Link key={item.slug} to={item.path} className="chip chip--cat">
                  {item.name}
                </Link>
              ))}
              <span className={cx('platform-tag', `platform-tag--${platform}`)}>
                <i aria-hidden="true" />
                {platformLabel(platform)}
              </span>
            </div>

            <SplitText
              key={app.slug}
              text={app.name}
              tag="h1"
              className="app-title"
              splitType="words"
              effect="rise"
              delay={28}
              duration={0.85}
              textAlign="left"
              trigger="load"
            />

            {(app.shortDescription || app.excerpt) && <p className="app-hero__desc">{app.shortDescription || app.excerpt}</p>}

            <div className="app-hero__meta">
              {app.version && (
                <span className="meta-pair">
                  <i>Version</i>
                  <b>{app.version}</b>
                </span>
              )}
              {app.size && (
                <span className="meta-pair">
                  <i>Size</i>
                  <b>{app.size}</b>
                </span>
              )}
              <span className="meta-pair">
                <i>Updated</i>
                <b>{formatDate(app.modified || app.date)}</b>
              </span>
              <Rating value={app.rating} votes={app.votes} className="app-hero__rating" />
            </div>

            <div className="app-hero__actions">
              <button type="button" className="btn btn--primary btn--lg" onClick={openDownloads}>
                <Download size={17} aria-hidden="true" />
                Get downloads
                <span className="btn__count">{app.downloads.length}</span>
              </button>
              <span className="app-hero__note">
                <ShieldCheck size={15} aria-hidden="true" />
                Mirrors open right here — no timer, no redirect page.
              </span>
            </div>
          </div>
        </header>

        <ScreenshotGallery key={app.slug} shots={app.screenshots || []} name={app.name} />

        <div className="app-layout">
          <div className="app-main">
            <section className="app-section" id="overview">
              <div className="app-section__head">
                <span className="eyebrow">Overview</span>
                <h2 className="app-section__title">
                  About <em>{app.name}</em>
                </h2>
                <p className="app-section__meta">
                  <Clock3 size={13} aria-hidden="true" />
                  {readingTime(app.descriptionHtml)} min read
                  <span aria-hidden="true">·</span>
                  Listing updated {formatDate(app.modified || app.date)}
                </p>
              </div>
              {app.descriptionHtml ? (
                <RichHtml html={app.descriptionHtml} className="app-description" />
              ) : (
                <p className="muted">{app.shortDescription || app.excerpt}</p>
              )}
            </section>

            {app.whatsNewHtml && (
              <section className="app-section">
                <div className="app-section__head">
                  <span className="eyebrow">Changelog</span>
                  <h2 className="app-section__title">What’s new</h2>
                </div>
                <RichHtml html={app.whatsNewHtml} className="rich--note" />
              </section>
            )}

            <section className="app-section comments" aria-label="Comments">
              <div className="app-section__head">
                <span className="eyebrow">
                  <MessageSquare size={12} aria-hidden="true" />
                  From the original listing
                </span>
                <h2 className="app-section__title">
                  Questions &amp; replies{' '}
                  <span className="count-badge">{formatNumber(app.comments.length)}</span>
                </h2>
              </div>

              {app.comments.length > 0 ? (
                <ol className="comment-list">
                  {app.comments.map((comment) => (
                    <li key={comment.id} className={cx('comment', comment.isAdmin && 'comment--admin')}>
                      <span className={cx('comment__avatar', toneOf(comment.author || 'guest'))} aria-hidden="true">
                        {initialsOf(comment.author || 'Guest')}
                      </span>
                      <div className="comment__body">
                        <div className="comment__meta">
                          <b>{comment.author || 'Guest'}</b>
                          {comment.isAdmin && <span className="badge">AppDoze</span>}
                          <time dateTime={comment.date}>{formatDate(comment.date)}</time>
                        </div>
                        <RichHtml html={comment.html} className="comment__text" />
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="muted">No comments were archived for this listing yet.</p>
              )}
              <p className="comments__note">
                Reader comments are archived from the original listing for reference. New replies are closed on this
                static edition.
              </p>
            </section>
          </div>

          <aside className="app-aside" aria-label="App details">
            <div className="fact-card">
              <h2 className="fact-card__title">At a glance</h2>
              <dl>
                {app.version && (
                  <div>
                    <dt>Version</dt>
                    <dd>{app.version}</dd>
                  </div>
                )}
                {app.size && (
                  <div>
                    <dt>Size</dt>
                    <dd>{app.size}</dd>
                  </div>
                )}
                <div>
                  <dt>Updated</dt>
                  <dd>{formatDate(app.modified || app.date)}</dd>
                </div>
                {primary && (
                  <div>
                    <dt>Category</dt>
                    <dd>
                      <Link to={primary.path}>{primary.name}</Link>
                    </dd>
                  </div>
                )}
                <div>
                  <dt>Mirrors</dt>
                  <dd>{app.downloads.length ? `${app.downloads.length} across ${new Set(app.downloads.map((d) => d.host)).size} hosts` : 'None recorded'}</dd>
                </div>
                <div>
                  <dt>Rating</dt>
                  <dd>
                    <Rating value={app.rating} votes={app.votes} />
                  </dd>
                </div>
                {app.password && (
                  <div>
                    <dt>Password</dt>
                    <dd>
                      <code className="inline-code">{app.password}</code>
                    </dd>
                  </div>
                )}
              </dl>
              <button type="button" className="btn btn--primary fact-card__cta" onClick={openDownloads}>
                <Download size={16} aria-hidden="true" />
                Get downloads
                <span className="btn__count">{app.downloads.length}</span>
              </button>
              <a className="fact-card__source" href={app.sourceUrl} target="_blank" rel="noopener noreferrer nofollow">
                Original listing on appdoze.net
                <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            </div>

            {tagSlugs.length > 0 && (
              <div className="fact-card fact-card--tags">
                <h2 className="fact-card__title">Tags</h2>
                <div className="tag-cloud">
                  {tagSlugs.map((tag) => (
                    <Link key={tag} to={tagPath(tag)} className="chip chip--tag">
                      #{prettifySlug(tag)}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="aside-note">
              <span className="tick" aria-hidden="true">
                <ShieldCheck size={13} />
              </span>
              <p>
                <b>Zero redirects.</b> The old download page threw a countdown and an ad redirect at you. That page is
                gone; the mirrors now live in a panel above this listing.
              </p>
            </div>
          </aside>
        </div>

        {related.length > 0 && (
          <section className="related" aria-label="Related apps">
            <SectionHead
              eyebrow="More like this"
              title={
                <>
                  If you like <em>{app.name}</em>
                </>
              }
              action={
                primary ? (
                  <Link to={primary.path} className="text-link">
                    All {primary.name}
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                ) : undefined
              }
            />
            <AppGrid apps={related} />
          </section>
        )}
      </div>

      {downloadOpen && <DownloadModal app={app} onClose={closeDownloads} />}
    </div>
  );
}
