import { AppCard } from './AppCard';
import { Reveal } from './Reveal';
import { cx } from '../lib/format';
import type { AppSummary } from '../lib/types';

interface Props {
  apps: AppSummary[];
  variant?: 'default' | 'spotlight';
  eagerCount?: number;
  className?: string;
}

export function AppGrid({ apps, variant = 'default', eagerCount = 0, className = '' }: Props) {
  return (
    <div className={cx('app-grid', variant === 'spotlight' && 'app-grid--spotlight', className)}>
      {apps.map((app, index) => (
        <Reveal key={app.slug} delay={(index % 4) * 55} className="app-grid__cell">
          <AppCard app={app} variant={variant} eager={index < eagerCount} />
        </Reveal>
      ))}
    </div>
  );
}

export function AppGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="app-grid" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="app-card sk-card">
          <div className="sk-card__top">
            <span className="sk sk--icon" />
            <span className="sk-card__lines">
              <span className="sk sk--line" style={{ width: '45%' }} />
              <span className="sk sk--line" style={{ width: '30%' }} />
            </span>
          </div>
          <span className="sk sk--line sk--title" />
          <span className="sk sk--line" style={{ width: '92%' }} />
          <span className="sk sk--line" style={{ width: '68%' }} />
          <div className="sk-card__foot">
            <span className="sk sk--pill" />
            <span className="sk sk--line" style={{ width: '30%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function LoadError({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="load-error" role="alert">
      <p>{message || 'Something went wrong while loading the archive.'}</p>
      {onRetry && (
        <button type="button" className="btn btn--ghost btn--sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
