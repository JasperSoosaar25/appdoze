import { ChevronDown, RotateCcw } from 'lucide-react';
import { SORT_OPTIONS } from '../lib/search';
import { cx } from '../lib/format';
import type { Category } from '../lib/types';

export type FilterKey = 'platform' | 'cat' | 'sort';

interface Props {
  categories: Category[];
  platform?: string;
  category?: string;
  sort: string;
  defaultSort: string;
  onChange: (key: FilterKey, value: string) => void;
  showPlatform?: boolean;
  showCategory?: boolean;
  showSort?: boolean;
  sortOptions?: { value: string; label: string }[];
}

const PLATFORMS = [
  { value: '', label: 'All platforms' },
  { value: 'windows', label: 'Windows' },
  { value: 'mac', label: 'Mac' },
  { value: 'android', label: 'Android' },
  { value: 'other', label: 'Other' }
];

const TOP_ORDER = ['windows', 'mac', 'android', 'unix', 'uncategorized'];

export function FilterBar({
  categories,
  platform = '',
  category = '',
  sort,
  defaultSort,
  onChange,
  showPlatform = true,
  showCategory = true,
  showSort = true,
  sortOptions = SORT_OPTIONS
}: Props) {
  const tops = categories
    .filter((item) => !item.parent)
    .sort((a, b) => {
      const ai = TOP_ORDER.indexOf(a.slug);
      const bi = TOP_ORDER.indexOf(b.slug);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });
  const dirty = platform !== '' || category !== '' || sort !== defaultSort;

  return (
    <div className="filter-bar">
      {showPlatform && (
        <div className="filter-pills" role="group" aria-label="Filter by platform">
          {PLATFORMS.map((item) => (
            <button
              key={item.value || 'all'}
              type="button"
              className={cx('filter-pill', platform === item.value && 'is-active')}
              aria-pressed={platform === item.value}
              onClick={() => onChange('platform', item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      <div className="filter-selects">
        {showCategory && (
          <label className="select-wrap">
            <span className="sr-only">Category</span>
            <select value={category} onChange={(event) => onChange('cat', event.target.value)} aria-label="Filter by category">
              <option value="">All categories</option>
              {tops.map((top) => {
                const children = categories.filter((item) => item.parent === top.id);
                if (!children.length) {
                  return (
                    <option key={top.slug} value={top.slug}>
                      {top.name} ({top.count})
                    </option>
                  );
                }
                return (
                  <optgroup key={top.slug} label={`${top.name} (${top.count})`}>
                    <option value={top.slug}>{`All ${top.name}`}</option>
                    {children.map((child) => (
                      <option key={child.slug} value={child.slug}>
                        {`${child.name} (${child.count})`}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
            <ChevronDown size={14} aria-hidden="true" />
          </label>
        )}

        {showSort && (
          <label className="select-wrap">
            <span className="sr-only">Sort by</span>
            <select value={sort} onChange={(event) => onChange('sort', event.target.value)} aria-label="Sort results">
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown size={14} aria-hidden="true" />
          </label>
        )}

        {dirty && (
          <button
            type="button"
            className="filter-reset"
            onClick={() => {
              if (platform) onChange('platform', '');
              if (category) onChange('cat', '');
              if (sort !== defaultSort) onChange('sort', defaultSort);
            }}
          >
            <RotateCcw size={13} aria-hidden="true" />
            Reset
          </button>
        )}
      </div>
    </div>
  );
}
