import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CornerDownLeft, Search, X } from 'lucide-react';
import { appPath, loadCatalog, searchPath } from '../lib/api';
import { useAsync, useLockBody } from '../lib/hooks';
import { scoreApps, SUGGESTED_QUERIES } from '../lib/search';
import { cx, platformLabel, platformOf, prettifySlug } from '../lib/format';
import { AppIcon } from './AppIcon';

interface Props {
  onClose: () => void;
}

export function SearchOverlay({ onClose }: Props) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const { data: catalog } = useAsync(loadCatalog, []);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  useLockBody(true);

  useEffect(() => {
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const trimmed = query.trim();
  const results = useMemo(() => {
    const apps = catalog || [];
    if (!trimmed) return apps.slice(0, 6);
    return scoreApps(apps, trimmed).slice(0, 8);
  }, [catalog, trimmed]);

  useEffect(() => {
    setActive(-1);
  }, [trimmed]);

  useEffect(() => {
    if (active < 0 || !listRef.current) return;
    const node = listRef.current.querySelector<HTMLElement>(`[data-index="${active}"]`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const go = (to: string) => {
    onClose();
    navigate(to);
  };

  const submit = () => {
    if (active >= 0 && results[active]) {
      go(appPath(results[active].slug));
      return;
    }
    if (trimmed) {
      go(searchPath(trimmed));
    } else if (results[0]) {
      go(appPath(results[0].slug));
    }
  };

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((value) => (results.length ? Math.min(results.length - 1, value + 1) : -1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((value) => Math.max(-1, value - 1));
    }
  };

  const title = trimmed ? 'Best matches' : 'Recently added';
  const content = createPortal(
    <div className="search-overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="search-dialog" role="dialog" aria-modal="true" aria-label="Search apps">
        <form
          className="search-dialog__bar"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Search size={19} aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onInputKeyDown}
            type="search"
            placeholder={`Search ${catalog ? catalog.length.toLocaleString('en-US') : 'all'} apps…`}
            aria-label="Search apps"
            autoComplete="off"
            spellCheck={false}
          />
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close search">
            <X size={17} aria-hidden="true" />
          </button>
        </form>

        {!trimmed && (
          <div className="search-dialog__chips">
            <span>Try</span>
            {SUGGESTED_QUERIES.slice(0, 5).map((item) => (
              <button key={item} type="button" onClick={() => setQuery(item)}>
                {item}
              </button>
            ))}
          </div>
        )}

        <div className="search-dialog__label">
          <span>{title}</span>
          <span className="search-dialog__count">{trimmed ? `${results.length} shown` : ''}</span>
        </div>

        <div className="search-dialog__results" ref={listRef}>
          {!catalog && !trimmed && <div className="search-dialog__empty">Loading the archive…</div>}
          {catalog && results.length === 0 && (
            <div className="search-dialog__empty">
              <p>Nothing matched “{trimmed}”.</p>
              <span>Try a shorter word, or browse every app.</span>
            </div>
          )}
          {results.map((app, index) => {
            const platform = platformOf(app.categories);
            const primary = app.categories.find((slug) => !['windows', 'mac', 'android', 'unix', 'uncategorized'].includes(slug));
            return (
              <button
                key={app.slug}
                type="button"
                data-index={index}
                className={cx('search-hit', active === index && 'is-active')}
                onMouseEnter={() => setActive(index)}
                onClick={() => go(appPath(app.slug))}
              >
                <AppIcon name={app.name} slug={app.slug} icon={app.icon} size={40} />
                <span className="search-hit__main">
                  <span className="search-hit__name">{app.name}</span>
                  <span className="search-hit__meta">
                    {primary ? prettifySlug(primary) : platformLabel(platform)}
                    {app.version ? ` · v${app.version}` : ''}
                  </span>
                </span>
                <span className={cx('platform-tag', `platform-tag--${platform}`)}>
                  <i aria-hidden="true" />
                  {platformLabel(platform)}
                </span>
                <ArrowRight size={15} className="search-hit__arrow" aria-hidden="true" />
              </button>
            );
          })}
        </div>

        <div className="search-dialog__foot">
          <span className="search-dialog__hint">
            <kbd>↑</kbd>
            <kbd>↓</kbd> browse
            <span className="dot">·</span>
            <kbd>
              <CornerDownLeft size={11} aria-hidden="true" />
            </kbd>{' '}
            {active >= 0 ? 'open app' : trimmed ? 'search all' : 'open first'}
          </span>
          {trimmed && (
            <button type="button" className="search-dialog__all" onClick={() => go(searchPath(trimmed))}>
              See all results
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );

  return content;
}
