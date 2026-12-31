import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import SplitText from '../components/reactbits/SplitText/SplitText.jsx';
import { REACT_BITS_URL, REPO_URL, SOURCE_EMAIL, SOURCE_ORIGIN } from '../lib/constants';

const REACT_BITS_USED = [
  ['LightRays', 'WebGL hero atmosphere'],
  ['SplitText', 'Staggered page + app titles'],
  ['SpotlightCard', 'Cursor-lit popular cards'],
  ['LogoLoop', 'Popular-app ticker'],
  ['StarBorder', 'Hero call to action'],
  ['CountUp', 'Live archive figures'],
  ['Magnet', 'Magnetic header mark + CTA'],
  ['GlareHover', 'App icon glare'],
  ['ShinyText', 'Hero eyebrow shimmer'],
  ['ClickSpark', 'Click feedback sparks']
];

export function AboutPage() {
  return (
    <>
      <header className="page-head page-head--about">
        <div className="container">
          <span className="eyebrow">About this redesign</span>
          <SplitText
            text="Same archive. New rules."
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
            AppDoze has spent years collecting Windows, Mac and Android software. The listings were useful; the journey
            to a download was not. This edition keeps the archive and throws out the obstacle course.
          </p>
          <div className="about-actions">
            <Link to="/apps/" className="btn btn--primary">
              Browse the archive
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link to="/api/" className="btn btn--ghost">
              API &amp; scraper docs
            </Link>
          </div>
        </div>
      </header>

      <section className="section section--about">
        <div className="container">
          <div className="about-principles">
            {[
              {
                n: '01',
                title: 'Zero redirects',
                body: 'No countdown page, no intermediate download URL, no ad script. The mirrors open from the app page itself, and the old ?download=links links now open a panel right here.'
              },
              {
                n: '02',
                title: 'One page per answer',
                body: 'Description, screenshots, version, size, archive password, install notes and comments sit together. You should never need a second tab to decide if an app is right for you.'
              },
              {
                n: '03',
                title: 'Open by default',
                body: 'The whole catalogue is a static JSON API and the scraper is open source. Every sync adds new listings automatically, usually within minutes of the source.'
              }
            ].map((item) => (
              <article key={item.n} className="principle">
                <span className="principle__n">{item.n}</span>
                <h2>{item.title}</h2>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container about-columns">
          <div className="about-prose">
            <span className="eyebrow">What changed</span>
            <h2 className="section-title">
              A calmer front door to <em>the same catalogue.</em>
            </h2>
            <p>
              The original site buried straightforward information under a dark starfield, dense cards and a download
              page that started with a ten-second timer before sending you through an ad redirect to reach a mirror.
              The redesign keeps every listing — all 1,770 of them, plus the category tree, tag pages, static pages and
              archived comments — and reorganises them around one idea: <b>the mirrors belong on the listing</b>.
            </p>
            <p>
              Every URL from the old structure still resolves in place. App listings live at <code>/slug/</code>,
              categories at <code>/category/…/</code>, pages at <code>/privacy-policy/</code>, <code>/copyright/</code>{' '}
              and <code>/sample-page/</code>. Links that pointed at a download page land on the app itself with the
              mirror panel already open. Nothing issues a client-side redirect.
            </p>
            <p>
              The new interface uses components from{' '}
              <a href={REACT_BITS_URL} target="_blank" rel="noopener noreferrer">
                React Bits
              </a>{' '}
              by David Haz (MIT + Commons Clause) for its motion and light: the WebGL LightRays behind the hero, SplitText headlines,
              SpotlightCard for popular picks, LogoLoop for the ticker, StarBorder on the primary call to action and a
              handful of quieter interactions. Everything else is a small, hand-built React + TypeScript system with a
              self-hosted type stack (Inter Tight, Instrument Serif, JetBrains Mono) and no analytics.
            </p>
          </div>

          <aside className="about-spec">
            <div className="fact-card">
              <h2 className="fact-card__title">React Bits in use</h2>
              <ul className="spec-list">
                {REACT_BITS_USED.map(([name, use]) => (
                  <li key={name}>
                    <b>{name}</b>
                    <span>{use}</span>
                  </li>
                ))}
              </ul>
              <a className="fact-card__source" href={REACT_BITS_URL} target="_blank" rel="noopener noreferrer">
                DavidHDev/react-bits
                <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            </div>
          </aside>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="about-sync">
            <div>
              <span className="eyebrow">Always in step</span>
              <h2 className="section-title">
                Add it there, <em>see it here.</em>
              </h2>
              <p>
                A GitHub Actions workflow probes the source every five minutes. When a new listing, edit or comment
                count appears, the scraper fetches only that delta, downloads its icon and screenshots, rebuilds the
                JSON API and redeploys the site automatically. Nothing is hand-copied; if the source grows, this archive
                grows with it.
              </p>
              <Link to="/api/" className="text-link">
                See how the sync and API work
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <div className="about-sync__card">
              <div className="sync-timeline">
                <span>Source gets a new app</span>
                <i aria-hidden="true" />
                <span>Workflow probe spots it</span>
                <i aria-hidden="true" />
                <span>Scraper fetches pages + media</span>
                <i aria-hidden="true" />
                <span>API, routes &amp; site rebuild</span>
                <i aria-hidden="true" />
                <span>Committed &amp; deployed to Pages</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="about-legal">
            <div>
              <h2 className="section-title">Credits &amp; takedown</h2>
              <p>
                Catalogue data, descriptions, screenshots, comments and download mirrors are compiled from the public
                pages and WordPress REST API of{' '}
                <a href={SOURCE_ORIGIN} target="_blank" rel="noopener noreferrer nofollow">
                  appdoze.net
                </a>
                . App names, icons and descriptions belong to their respective owners. Files are hosted by third-party
                services; this site stores none of them. AppDoze is not affiliated with the vendors listed.
              </p>
              <p>
                This is an independent, non-commercial redesign. For takedown or correction requests, use the contact
                on the <Link to="/copyright/">Copyright page</Link> ({SOURCE_EMAIL}) or open an issue in the{' '}
                <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
                  project repository
                </a>
                .
              </p>
            </div>
            <div className="about-legal__links">
              <Link to="/privacy-policy/" className="about-link-card">
                <span className="eyebrow">Page</span>
                <b>Privacy Policy</b>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link to="/copyright/" className="about-link-card">
                <span className="eyebrow">Page</span>
                <b>Copyright</b>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="about-link-card">
                <span className="eyebrow">Source</span>
                <b>GitHub repository</b>
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
