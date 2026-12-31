import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SpotlightCard from './reactbits/SpotlightCard/SpotlightCard.jsx';
import { AppIcon } from './AppIcon';
import { Rating } from './Rating';
import { appPath } from '../lib/api';
import { cx, formatDate, platformLabel, platformOf, prettifySlug } from '../lib/format';
import type { AppSummary } from '../lib/types';

interface Props {
  app: AppSummary;
  variant?: 'default' | 'spotlight';
  rank?: number;
  eager?: boolean;
}

export function AppCard({ app, variant = 'default', rank, eager = false }: Props) {
  const platform = platformOf(app.categories);
  const primaryCat = app.categories.find((slug) => !['windows', 'mac', 'android', 'unix', 'uncategorized'].includes(slug));
  const categoryLabel = primaryCat ? prettifySlug(primaryCat) : platformLabel(platform);

  const content = (
    <>
      {rank !== undefined && (
        <span className="app-card__rank" aria-hidden="true">
          {String(rank).padStart(2, '0')}
        </span>
      )}
      <Link to={appPath(app.slug)} className="app-card__hit" aria-label={`${app.name}${app.version ? ` ${app.version}` : ''}`} />
      <div className="app-card__top">
        <AppIcon name={app.name} slug={app.slug} icon={app.icon} size={variant === 'spotlight' ? 62 : 52} eager={eager} />
        <div className="app-card__topmeta">
          <span className="app-card__cat">{categoryLabel}</span>
          <span className={cx('platform-tag', `platform-tag--${platform}`)}>
            <i aria-hidden="true" />
            {platformLabel(platform)}
          </span>
        </div>
        <span className="app-card__arrow" aria-hidden="true">
          <ArrowUpRight size={15} />
        </span>
      </div>
      <h3 className="app-card__title">{app.name}</h3>
      {app.excerpt && <p className="app-card__excerpt">{app.excerpt}</p>}
      <div className="app-card__foot">
        <span className="chip chip--mono">{app.version ? `v${app.version}` : 'Latest'}</span>
        <span className="app-card__meta">
          {app.votes > 0 ? (
            <>
              <Rating value={app.rating} votes={app.votes} compact />
              <i aria-hidden="true">·</i>
              <span>{formatDate(app.date)}</span>
            </>
          ) : (
            <span>Added {formatDate(app.date)}</span>
          )}
        </span>
      </div>
    </>
  );

  if (variant === 'spotlight') {
    return (
      <SpotlightCard
        className="app-card app-card--spot"
        spotlightColor="#ff5a3c"
        intensity={0.15}
        spotlightSize={360}
        borderGlow={0.7}
        proximity={70}
        flare={false}
        grain={0}
        theme="dark"
      >
        {content}
      </SpotlightCard>
    );
  }

  return <article className="app-card">{content}</article>;
}
