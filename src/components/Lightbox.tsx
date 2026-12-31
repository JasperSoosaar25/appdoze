import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { asset } from '../lib/api';
import { useLockBody } from '../lib/hooks';
import type { Screenshot } from '../lib/types';

interface Props {
  shots: Screenshot[];
  index: number;
  onIndex: (index: number) => void;
  onClose: () => void;
}

export function Lightbox({ shots, index, onIndex, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useLockBody(true);
  const shot = shots[index];
  const count = shots.length;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      else if (event.key === 'ArrowRight' && count > 1) onIndex((index + 1) % count);
      else if (event.key === 'ArrowLeft' && count > 1) onIndex((index - 1 + count) % count);
    };
    window.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [index, count, onClose, onIndex]);

  if (!shot) return null;

  return createPortal(
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Screenshot viewer" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="lightbox__bar">
        <span className="lightbox__count">
          {index + 1} / {count}
        </span>
        <button type="button" className="icon-btn lightbox__close" onClick={onClose} aria-label="Close screenshot viewer" ref={closeRef}>
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <div className="lightbox__stage">
        {count > 1 && (
          <button type="button" className="lightbox__nav lightbox__nav--prev" onClick={() => onIndex((index - 1 + count) % count)} aria-label="Previous screenshot">
            <ChevronLeft size={24} aria-hidden="true" />
          </button>
        )}
        <figure className="lightbox__figure">
          <img src={asset(shot.src)} alt={shot.alt} draggable={false} />
          <figcaption>{shot.alt}</figcaption>
        </figure>
        {count > 1 && (
          <button type="button" className="lightbox__nav lightbox__nav--next" onClick={() => onIndex((index + 1) % count)} aria-label="Next screenshot">
            <ChevronRight size={24} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}
