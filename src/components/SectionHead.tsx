import type { ReactNode } from 'react';

interface Props {
  index?: string;
  eyebrow: string;
  title: ReactNode;
  action?: ReactNode;
  align?: 'left' | 'center';
}

export function SectionHead({ index, eyebrow, title, action, align = 'left' }: Props) {
  return (
    <div className={`section-head section-head--${align}`}>
      <div className="section-head__main">
        <span className="eyebrow">
          {index && <i aria-hidden="true">{index}</i>}
          {eyebrow}
        </span>
        <h2 className="section-title">{title}</h2>
      </div>
      {action && <div className="section-head__action">{action}</div>}
    </div>
  );
}
