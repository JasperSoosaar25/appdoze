import { useState } from 'react';
import { asset } from '../lib/api';
import { cx, initialsOf, toneOf } from '../lib/format';

interface Props {
  name: string;
  slug: string;
  icon?: string;
  size?: number;
  className?: string;
  eager?: boolean;
}

export function AppIcon({ name, slug, icon, size = 52, className = '', eager = false }: Props) {
  const [failed, setFailed] = useState(false);
  const src = icon ? asset(icon) : '';
  const style = { width: size, height: size };
  if (!src || failed) {
    return (
      <span
        className={cx('app-icon', 'app-icon--fallback', toneOf(slug), className)}
        style={{ ...style, fontSize: Math.max(12, Math.round(size * 0.3)) }}
        aria-hidden="true"
      >
        {initialsOf(name)}
      </span>
    );
  }
  return (
    <span className={cx('app-icon', className)} style={style}>
      <img
        src={src}
        width={size}
        height={size}
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        onError={() => setFailed(true)}
      />
    </span>
  );
}
