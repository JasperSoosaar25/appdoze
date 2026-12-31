import { useMemo } from 'react';
import { cx, localizeHtml } from '../lib/format';

interface Props {
  html?: string;
  className?: string;
}

/** Renders pre-sanitised catalogue HTML, rewriting appdoze.net links to local routes. */
export function RichHtml({ html, className = '' }: Props) {
  const clean = useMemo(() => localizeHtml(html || ''), [html]);
  if (!clean) return null;
  return <div className={cx('rich', className)} dangerouslySetInnerHTML={{ __html: clean }} />;
}
