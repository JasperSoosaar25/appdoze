import { Link } from 'react-router-dom';
import { cx } from '../lib/format';

export function LogoMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      className={cx('logo-mark', className)}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="8.5" fill="#101217" stroke="rgba(255,255,255,0.16)" strokeWidth="1.2" />
      <path
        d="M16 6.6v12.1m0 0-5.1-5.1M16 18.7l5.1-5.1"
        stroke="#ff5a3c"
        strokeWidth="2.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M8.6 25h14.8" stroke="#f4efe6" strokeWidth="2.3" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className = '', to = '/', label = 'AppDoze home' }: { className?: string; to?: string; label?: string }) {
  return (
    <Link to={to} className={cx('logo', className)} aria-label={label}>
      <LogoMark />
      <span className="logo__word" aria-hidden="true">
        App<em>Doze</em>
      </span>
    </Link>
  );
}
