import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cx } from '../lib/format';

interface Props {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
  className?: string;
}

function pageList(page: number, total: number): Array<number | 'gap'> {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const pages = new Set<number>([1, total, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((value) => pages.add(value));
  if (page >= total - 2) [total - 3, total - 2, total - 1].forEach((value) => pages.add(value));
  const sorted = [...pages].filter((value) => value >= 1 && value <= total).sort((a, b) => a - b);
  const result: Array<number | 'gap'> = [];
  let previous = 0;
  for (const value of sorted) {
    if (previous && value - previous > 1) result.push('gap');
    result.push(value);
    previous = value;
  }
  return result;
}

export function Pagination({ page, totalPages, hrefFor, className = '' }: Props) {
  if (totalPages <= 1) return null;
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pages = pageList(safePage, totalPages);
  return (
    <nav className={cx('pagination', className)} aria-label="Pagination">
      {safePage > 1 ? (
        <Link to={hrefFor(safePage - 1)} className="page-btn" rel="prev">
          <ChevronLeft size={16} aria-hidden="true" />
          <span>Previous</span>
        </Link>
      ) : (
        <span className="page-btn is-disabled" aria-disabled="true">
          <ChevronLeft size={16} aria-hidden="true" />
          <span>Previous</span>
        </span>
      )}
      <span className="page-list">
        {pages.map((value, index) =>
          value === 'gap' ? (
            <span key={`gap-${index}`} className="page-gap" aria-hidden="true">
              …
            </span>
          ) : value === safePage ? (
            <span key={value} className="page-num is-current" aria-current="page">
              {value}
            </span>
          ) : (
            <Link key={value} to={hrefFor(value)} className="page-num" aria-label={`Page ${value}`}>
              {value}
            </Link>
          )
        )}
      </span>
      {safePage < totalPages ? (
        <Link to={hrefFor(safePage + 1)} className="page-btn" rel="next">
          <span>Next</span>
          <ChevronRight size={16} aria-hidden="true" />
        </Link>
      ) : (
        <span className="page-btn is-disabled" aria-disabled="true">
          <span>Next</span>
          <ChevronRight size={16} aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
