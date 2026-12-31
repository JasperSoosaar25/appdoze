import { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, ExternalLink, KeyRound, ShieldCheck, X } from 'lucide-react';
import { AppIcon } from './AppIcon';
import { RichHtml } from './RichHtml';
import { useCopy, useLockBody } from '../lib/hooks';
import { cx, stripHtml, toneOf } from '../lib/format';
import type { AppDetail, DownloadLink } from '../lib/types';

interface Props {
  app: AppDetail;
  onClose: () => void;
}

function MirrorRow({ link }: { link: DownloadLink }) {
  const { copied, copy } = useCopy();
  return (
    <li className="mirror">
      <span className={cx('mirror__badge', toneOf(link.host))} aria-hidden="true">
        {link.hostLabel.slice(0, 1).toUpperCase()}
      </span>
      <div className="mirror__info">
        <b>{link.hostLabel}</b>
        <span title={link.file || link.url}>{link.file || link.host}</span>
      </div>
      <div className="mirror__actions">
        <button
          type="button"
          className={cx('icon-btn', copied && 'is-copied')}
          onClick={() => copy(link.url)}
          aria-label={copied ? `${link.hostLabel} link copied` : `Copy ${link.hostLabel} link`}
          title="Copy link"
        >
          {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
        </button>
        <a
          className="btn btn--primary btn--sm"
          href={link.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
        >
          Open mirror
          <ExternalLink size={14} aria-hidden="true" />
        </a>
      </div>
    </li>
  );
}

export function DownloadModal({ app, onClose }: Props) {
  const modalRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const { copied, copy } = useCopy();
  useLockBody(true);

  const notesText = useMemo(() => stripHtml(app.installNotesHtml), [app.installNotesHtml]);
  const showNotes = useMemo(() => {
    if (!app.installNotesHtml || !notesText) return false;
    const withoutPassword = notesText.replace(/password\s*[:\-]?\s*\S+/gi, '').trim();
    return withoutPassword.length > 12;
  }, [app.installNotesHtml, notesText]);

  useEffect(() => {
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const timer = window.setTimeout(() => closeRef.current?.focus(), 40);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const root = modalRef.current;
      if (!root) return;
      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), summary, input, select, textarea')
      ).filter((el) => el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
      previousFocus.current?.focus?.();
    };
  }, [onClose]);

  return createPortal(
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="download-modal-title" ref={modalRef}>
        <div className="modal__head">
          <AppIcon name={app.name} slug={app.slug} icon={app.icon} size={48} eager />
          <div className="modal__title">
            <span className="eyebrow">Download mirrors</span>
            <h2 id="download-modal-title">{app.name}</h2>
            <p>
              {[app.version ? `v${app.version}` : null, app.size || null, `${app.downloads.length} ${app.downloads.length === 1 ? 'mirror' : 'mirrors'}`]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <button type="button" className="icon-btn modal__close" onClick={onClose} aria-label="Close download mirrors" ref={closeRef}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="modal__body">
          {app.downloads.length > 0 ? (
            <>
              <p className="modal__intro">
                Pick a host and the file opens in a new tab — straight from this page. No countdown, no redirect page, no
                shortener.
              </p>
              <ul className="mirror-list">
                {app.downloads.map((link) => (
                  <MirrorRow key={link.url} link={link} />
                ))}
              </ul>
            </>
          ) : (
            <div className="modal__empty">
              <h3>No mirrors recorded yet.</h3>
              <p>
                The source listing did not expose any download links when this snapshot was taken. The archive syncs
                automatically and will list them here as soon as they appear.
              </p>
            </div>
          )}

          {app.password && (
            <div className="modal__password">
              <span className="modal__password-label">
                <KeyRound size={15} aria-hidden="true" />
                Archive password
              </span>
              <code>{app.password}</code>
              <button
                type="button"
                className={cx('copy-btn', copied && 'is-copied')}
                onClick={() => copy(app.password)}
                aria-label="Copy archive password"
              >
                {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}

          {showNotes && (
            <details className="modal__notes">
              <summary>Install notes</summary>
              <RichHtml html={app.installNotesHtml} className="rich--note" />
            </details>
          )}
        </div>

        <div className="modal__foot">
          <p>
            <ShieldCheck size={14} aria-hidden="true" />
            Mirrors are third-party hosts. AppDoze does not store files or wrap links.
          </p>
          <span className="modal__host-count">
            {app.downloads.length ? `${new Set(app.downloads.map((link) => link.host)).size} hosts listed` : 'Awaiting links'}
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
}
