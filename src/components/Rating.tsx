import { Star } from 'lucide-react';
import { cx, formatNumber } from '../lib/format';

interface Props {
  value: number;
  votes: number;
  compact?: boolean;
  className?: string;
}

export function Rating({ value, votes, compact = false, className = '' }: Props) {
  if (!votes) {
    return (
      <span className={cx('rating', 'rating--empty', className)} title="No ratings yet">
        <Star size={13} aria-hidden="true" />
        {compact ? 'Unrated' : 'No ratings yet'}
      </span>
    );
  }
  return (
    <span className={cx('rating', className)} title={`${value} out of 5 from ${votes} votes`}>
      <Star size={13} aria-hidden="true" fill="currentColor" strokeWidth={0} />
      <b>{value.toFixed(1)}</b>
      {!compact && <span className="rating__votes">{formatNumber(votes)} {votes === 1 ? 'vote' : 'votes'}</span>}
    </span>
  );
}
