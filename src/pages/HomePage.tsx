import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Code2,
  Copy,
  Search
} from 'lucide-react';
import LightRays from '../components/reactbits/LightRays/LightRays.jsx';
import SplitText from '../components/reactbits/SplitText/SplitText.jsx';
import ShinyText from '../components/reactbits/ShinyText/ShinyText.jsx';
import CountUp from '../components/reactbits/CountUp/CountUp.jsx';
import StarBorder from '../components/reactbits/StarBorder/StarBorder.jsx';
import Magnet from '../components/reactbits/Magnet/Magnet.jsx';
import LogoLoop from '../components/reactbits/LogoLoop/LogoLoop.jsx';
import { AppGrid, AppGridSkeleton, LoadError } from '../components/AppGrid';
import { AppIcon } from '../components/AppIcon';
import { SectionHead } from '../components/SectionHead';
import { Reveal } from '../components/Reveal';
import { absoluteUrl, appPath, asset, loadCatalog, loadCategories, loadMeta, loadPopular, searchPath } from '../lib/api';
import { useAsync, useCopy } from '../lib/hooks';
import { SUGGESTED_QUERIES } from '../lib/search';
import { cx, formatDate, formatNumber } from '../lib/format';

const PLATFORM_META: Record<string, { index: string; blurb: string }> = {
  windows: { index: '01', blurb: 'The widest shelf — design suites, office tools, media gear and the utilities that keep a PC in shape.' },
  mac: { index: '02', blurb: 'Creative apps and everyday tools picked for Apple’s desktop.' },
  android: { index: '03', blurb: 'Apps and utilities for phones and tablets, organised for sideloading.' }
};

export function HomePage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const { data: meta, error: metaError, reload: reloadMeta } = useAsync(loadMeta, []);
  const { data: categories } = useAsync(loadCategories, []);
  const { data: catalog, error: catalogError, reload: reloadCatalog } = useAsync(loadCatalog, []);
  const { data: popularSlugs } = useAsync(loadPopular, []);
  const { copied, copy } = useCopy();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    navigate(searchPath(query.trim()));
  };

  const latest = (catalog || []).slice(0, 12);
  const popular = (popularSlugs || [])
    .map((slug) => (catalog || []).find((app) => app.slug === slug))
    .filter(Boolean)
    .slice(0, 4);
  const spotlightApps = popular.length ? popular : latest.slice(0, 4);
  const ledgerApps = (catalog || []).slice(0, 4);

  const railApps = (popularSlugs || [])
    .map((slug) => (catalog || []).find((app) => app.slug === slug))
    .filter(Boolean)
    .slice(0, 18);
  const railItems = railApps.map((app) => ({
    name: app.name,
    version: app.version,
    icon: app.icon,
    slug: app.slug,
    href: `${import.meta.env.BASE_URL}${app.slug}/`,
    title: app.name,
    ariaLabel: `${app.name}${app.version ? ` ${app.version}` : ''}`
  }));

  const topPlatforms = ['windows', 'mac', 'android'].map((slug) => {
    const category = (categories || []).find((item) => item.slug === slug);
    return { slug, category };
  });

  const windowsChildren = (categories || [])
    .filter((category) => category.parent === 2)
    .sort((a, b) => b.count - a.count);
  const windowsWithApps = windowsChildren.filter((category) => category.count > 0);

  const exampleUrl = absoluteUrl('/api/v1/apps.json');
  const curlCommand = `curl -s "${exampleUrl}" | jq '.[0]'`;

  return (
    <>
      <section className="hero">
        <div className="hero__bg" aria-hidden="true">
          <div className="hero__fallback" />
          <div className="hero__rays">
            <LightRays
              raysOrigin="top-center"
              raysColor="#ff6a45"
              raysSpeed={0.5}
              lightSpread={0.8}
              rayLength={2.3}
              rayDensity={0.8}
              raySharpness={0.5}
              glow={0.55}
              haze={0.3}
              atmosphere={0.7}
              intensity={0.85}
              fadeDistance={1.2}
              pulsating={false}
              followMouse
              mouseInfluence={0.07}
              cursorShadow={false}
              noiseAmount={0.04}
              distortion={0.03}
              intro
              opacity={0.9}
            />
          </div>
          <div className="hero__grid" />
        </div>

        <div className="container hero__inner">
          <div className="hero__copy">
            <div className="hero__status">
              <ShinyText text="The software archive, rebuilt" color="#cfc7b8" shineColor="#ffffff" speed={3.6} className="hero__status-text" />
              <span className="hero__status-sep" aria-hidden="true" />
              <span className="hero__status-meta">
                <i aria-hidden="true" />
                {meta ? `Indexed ${formatDate(meta.generatedAt)}` : 'Indexing…'}
              </span>
            </div>

            <h1 className="hero__title">
              <SplitText
                text="Every app you need."
                tag="span"
                className="hero__title-main"
                splitType="words"
                effect="rise"
                delay={55}
                duration={1.05}
                textAlign="left"
                trigger="load"
              />
              <span className="hero__title-em">
                <em>
                  No runaround<span className="accent">.</span>
                </em>
              </span>
            </h1>

            <p className="hero__lede">
              A calmer, faster index of Windows, Mac and Android software. Every release, its mirrors and the install
              details live on one page — with nothing between you and the download.
            </p>

            <form className="hero-search" onSubmit={submit} role="search">
              <Search size={20} aria-hidden="true" className="hero-search__icon" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search apps, tools and categories…"
                aria-label="Search apps"
                autoComplete="off"
                spellCheck={false}
              />
              <button type="submit" className="btn btn--primary hero-search__btn">
                Search
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </form>

            <div className="hero__try">
              <span>Try</span>
              {SUGGESTED_QUERIES.slice(0, 4).map((item) => (
                <Link key={item} to={searchPath(item)}>
                  {item}
                </Link>
              ))}
            </div>

            <div className="hero__actions">
              <Magnet padding={70} magnetStrength={2.4} maxOffset={7} wrapperClassName="magnet-cta">
                <StarBorder
                  as={Link}
                  to="/apps/"
                  radius={999}
                  color="#ff5a3c"
                  trailColor="#ffb44a"
                  thickness={1.4}
                  duration={5}
                  hover="lap"
                  backgroundColor="#15110f"
                  textColor="#f4efe6"
                  className="hero__cta"
                >
                  Browse the archive
                  <ArrowRight size={16} aria-hidden="true" />
                </StarBorder>
              </Magnet>
              <Link to="/api/" className="btn btn--ghost">
                <Code2 size={16} aria-hidden="true" />
                Open data API
              </Link>
            </div>

            <dl className="hero__stats">
              {meta ? (
                [
                  { value: meta.counts.apps, label: 'apps indexed' },
                  { value: meta.counts.downloadLinks, label: 'direct mirrors' },
                  { value: meta.counts.categories, label: 'categories' },
                  { value: meta.counts.comments, label: 'reader notes' }
                ].map((stat) => (
                  <div key={stat.label} className="hero__stat">
                    <dt>
                      <CountUp to={stat.value} duration={1.9} separator="," />
                    </dt>
                    <dd>{stat.label}</dd>
                  </div>
                ))
              ) : (
                <div className="hero__stat hero__stat--loading">
                  <dt>—</dt>
                  <dd>loading snapshot</dd>
                </div>
              )}
            </dl>
          </div>

          <aside className="hero__aside" aria-label="Recently indexed apps">
            <div className="ledger">
              <div className="ledger__head">
                <span className="ledger__live">
                  <i aria-hidden="true" />
                  Recently indexed
                </span>
                <span className="ledger__meta">{meta ? formatNumber(meta.counts.apps) : '—'} apps</span>
              </div>
              <ul className="ledger__list">
                {ledgerApps.length === 0 &&
                  Array.from({ length: 4 }).map((_, index) => (
                    <li key={index} className="ledger__row ledger__row--skeleton" aria-hidden="true">
                      <span className="sk sk--icon sk--sm" />
                      <span className="ledger__body">
                        <span className="sk sk--line" style={{ width: '72%' }} />
                        <span className="sk sk--line" style={{ width: '46%' }} />
                      </span>
                    </li>
                  ))}
                {ledgerApps.map((app) => (
                  <li key={app.slug}>
                    <Link to={appPath(app.slug)} className="ledger__row">
                      <AppIcon name={app.name} slug={app.slug} icon={app.icon} size={42} eager />
                      <span className="ledger__body">
                        <span className="ledger__name">{app.name}</span>
                        <span className="ledger__sub">
                          {app.version ? `v${app.version}` : 'Latest'} · {app.downloads} {app.downloads === 1 ? 'mirror' : 'mirrors'}
                        </span>
                      </span>
                      <ArrowUpRight size={15} aria-hidden="true" className="ledger__arrow" />
                    </Link>
                  </li>
                ))}
              </ul>
              <Link to="/apps/" className="ledger__foot">
                <span>See everything new</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <p className="hero__aside-note">
              <span className="tick" aria-hidden="true">
                <Check size={12} />
              </span>
              Mirrors open directly. No countdown, no redirect page.
            </p>
          </aside>
        </div>
      </section>

      {railItems.length > 4 && (
        <section className="rail" aria-label="Popular apps">
          <div className="container rail__inner">
            <div className="rail__label">
              <span className="eyebrow">Most opened</span>
              <Link to="/apps/" className="rail__link">
                All apps <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
            <div className="rail__loop">
              <LogoLoop
                logos={railItems}
                speed={68}
                direction="left"
                logoHeight={42}
                gap={12}
                fadeOut
                fadeOutWidth={0.1}
                pauseOnHover
                intro
                ariaLabel="Popular apps in the archive"
                renderItem={(item: { name: string; version: string; icon: string; slug: string }) => (
                  <span
                    className="rail-pill"
                    onClick={(event: React.MouseEvent<HTMLSpanElement>) => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                      event.preventDefault();
                      navigate(appPath(item.slug));
                    }}
                  >
                    <AppIcon name={item.name} slug={item.slug} icon={item.icon} size={28} />
                    <span className="rail-pill__text">
                      <b>{item.name}</b>
                      <i>{item.version ? `v${item.version}` : 'Latest'}</i>
                    </span>
                  </span>
                )}
              />
            </div>
          </div>
        </section>
      )}

      <section className="section platforms-section">
        <div className="container">
          <Reveal>
            <SectionHead
              index="01"
              eyebrow="Browse by platform"
              title={
                <>
                  Pick your <em>platform.</em>
                </>
              }
            />
          </Reveal>
          <div className="platform-grid">
            {topPlatforms.map(({ slug, category }, index) => (
              <Reveal
                key={slug}
                delay={index * 80}
                className={cx('platform-cell', `platform-cell--${slug}`, slug === 'windows' && 'platform-cell--wide')}
              >
                <article className={cx('platform-tile', `platform-tile--${slug}`)}>
                  <div className="platform-tile__glow" aria-hidden="true" />
                  <div className="platform-tile__top">
                    <span className="platform-tile__index">{PLATFORM_META[slug].index}</span>
                    <span className={cx('platform-tag', `platform-tag--${slug}`)}>
                      <i aria-hidden="true" />
                      {category?.name || slug}
                    </span>
                  </div>
                  <div className="platform-tile__body">
                    <Link to={category?.path || `/category/${slug}/`} className="platform-tile__title-link">
                      <h3 className="platform-tile__title">
                        {category?.name || slug}
                        <ArrowUpRight size={22} aria-hidden="true" />
                      </h3>
                    </Link>
                    <p className="platform-tile__count">
                      {category ? <CountUp to={category.count} duration={1.6} separator="," /> : '—'}{' '}
                      <span>{category?.count === 1 ? 'app' : 'apps'}</span>
                    </p>
                    <p className="platform-tile__blurb">{PLATFORM_META[slug].blurb}</p>
                  </div>
                  {slug === 'windows' && windowsWithApps.length > 0 && (
                    <ul className="platform-tile__subs">
                      {windowsWithApps.slice(0, 6).map((child) => (
                        <li key={child.slug}>
                          <Link to={child.path}>
                            {child.name}
                            <span>{formatNumber(child.count)}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="platform-tile__foot">
                    <Link to={category?.path || `/category/${slug}/`} className="text-link">
                      Browse {category?.name || slug}
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                    {slug === 'windows' && windowsWithApps.length > 6 && (
                      <span className="platform-tile__more">+{windowsWithApps.length - 6} more categories</span>
                    )}
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <Reveal>
            <SectionHead
              index="02"
              eyebrow="What people are opening"
              title={
                <>
                  Popular <em>right now.</em>
                </>
              }
              action={
                <Link to="/apps/?sort=rating" className="text-link">
                  Top rated
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              }
            />
          </Reveal>
          {catalogError && !catalog ? (
            <LoadError onRetry={reloadCatalog} message={catalogError.message} />
          ) : spotlightApps.length ? (
            <AppGrid apps={spotlightApps} variant="spotlight" />
          ) : (
            <AppGridSkeleton count={4} />
          )}
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <Reveal>
            <SectionHead
              index="03"
              eyebrow="Fresh off the index"
              title={
                <>
                  Latest <em>releases.</em>
                </>
              }
              action={
                <Link to="/apps/" className="text-link">
                  View all {catalog ? formatNumber(catalog.length) : ''} apps
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              }
            />
          </Reveal>
          {metaError && !meta ? (
            <LoadError onRetry={reloadMeta} message={metaError.message} />
          ) : latest.length ? (
            <AppGrid apps={latest} eagerCount={3} />
          ) : (
            <AppGridSkeleton count={8} />
          )}
        </div>
      </section>

      <section className="section how-section" id="how">
        <div className="container how-grid">
          <Reveal className="how-intro">
            <span className="eyebrow">
              <i aria-hidden="true">04</i>
              How this works
            </span>
            <h2 className="section-title">
              Downloads, minus <em>the obstacle course.</em>
            </h2>
            <p className="how-intro__copy">
              The old way: hit download, wait out a timer, land on an ad, get bounced through a redirect page, and
              maybe arrive at a mirror. Here, the mirrors are the page.
            </p>
            <Link to="/about/" className="text-link">
              Why we rebuilt it
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </Reveal>
          <ol className="how-steps">
            {[
              {
                n: '01',
                title: 'Find it.',
                body: 'Search the whole archive from the header, or walk in through a platform and category. Every listing shows version, size and rating before you commit.'
              },
              {
                n: '02',
                title: 'Open the mirrors.',
                body: 'Hit “Get downloads” and every host appears on the same page. No countdown, no redirect page, no shortener in the middle. The URL never changes.'
              },
              {
                n: '03',
                title: 'Download at the host.',
                body: 'Pick a mirror, copy the archive password if one is listed, and open the host in a new tab. Install notes stay right beside the links.'
              }
            ].map((step, index) => (
              <Reveal as="li" key={step.n} delay={index * 80} className="how-step">
                <span className="how-step__n">{step.n}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="section api-section">
        <div className="container">
          <Reveal>
            <div className="api-band">
              <div className="api-band__glow" aria-hidden="true" />
              <div className="api-band__copy">
                <span className="eyebrow">
                  <i aria-hidden="true">05</i>
                  Open data
                </span>
                <h2 className="section-title">
                  The whole catalogue, <em>as JSON.</em>
                </h2>
                <p>
                  Every app, category, download mirror and static page is published as plain JSON next to this page.
                  A read-only API with no keys, no rate limits and no redirects — built by the same open scraper that
                  keeps the archive fresh.
                </p>
                <div className="api-band__meta">
                  <span>
                    <b>Static</b> JSON over HTTPS
                  </span>
                  <span>
                    <b>CORS</b> open by default
                  </span>
                  <span>
                    <b>MIT</b> scraper source
                  </span>
                </div>
                <div className="api-band__actions">
                  <Link to="/api/" className="btn btn--primary">
                    Read the API docs
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <Link to="/about/" className="btn btn--ghost">
                    How sync works
                  </Link>
                </div>
              </div>
              <div className="api-band__code">
                <div className="code-card">
                  <div className="code-card__bar">
                    <span className="code-card__dots" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className="code-card__file">first-app.sh</span>
                    <button
                      type="button"
                      className={cx('copy-btn', copied && 'is-copied')}
                      onClick={() => copy(curlCommand)}
                      aria-label="Copy curl command"
                    >
                      {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="code-card__code">
                    <code>
                      <span className="tok-prompt">$</span> curl -s <span className="tok-str">"{exampleUrl}"</span> | jq{' '}
                      <span className="tok-fn">'.[0]'</span>
                      {'\n'}
                      <span className="tok-punc">{'{'}</span>
                      {'\n'}  <span className="tok-key">"name"</span>: <span className="tok-str">"Hallmark Card Studio Deluxe"</span>,
                      {'\n'}  <span className="tok-key">"version"</span>: <span className="tok-str">"27.0.0.16"</span>,
                      {'\n'}  <span className="tok-key">"categories"</span>: [<span className="tok-str">"graphics-and-design"</span>, <span className="tok-str">"windows"</span>],
                      {'\n'}  <span className="tok-key">"path"</span>: <span className="tok-str">"/hallmark-card-studio-deluxe/"</span>
                      {'\n'}
                      <span className="tok-punc">{'}'}</span>
                    </code>
                  </pre>
                  <div className="code-card__foot">
                    <span>
                      <b>{meta ? formatNumber(meta.counts.apps) : '1,770'}</b> records in the catalogue index
                    </span>
                    <code>/api/v1/apps.json</code>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
