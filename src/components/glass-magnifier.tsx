import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { type GlassMagnifierOptions, useGlassMagnifier } from './use-glass-magnifier';

export type GlassMagnifierProps = GlassMagnifierOptions & {
  image?: ComponentPropsWithoutRef<'img'> & { src: string; alt: string };
  children?: ReactNode;
  fit?: 'contain' | 'cover';
  className?: string;
};

export default function GlassMagnifier({ image, children, fit = 'cover', className, ...options }: GlassMagnifierProps) {
  const lens = useGlassMagnifier({ hoverSize: 120, ...options, imageKey: image?.src ?? null, objectFit: fit, glassOnly: !image });

  return (
    <div
      ref={lens.stage}
      className={['glass-magnifier-card', 'glass-magnifier-frame', 'glass-magnifier-stage', !image && 'glass-magnifier-card--glass', lens.expanded && 'is-inspecting', className].filter(Boolean).join(' ')}
      {...lens.stageHandlers}
      onClick={event => {
        if (!image && event.target === event.currentTarget) lens.toggleInspection(event);
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && lens.expanded) {
          event.stopPropagation();
          lens.collapse();
        }
      }}
    >
      {image && <img
        {...image}
        className={['glass-magnifier-card__image', image.className].filter(Boolean).join(' ')}
        style={{ ...image.style, objectFit: fit }}
        data-magnifier-source=""
        draggable={false}
        onClick={event => {
          image.onClick?.(event);
          if (!event.defaultPrevented) lens.toggleInspection(event);
        }}
        onLoad={event => {
          lens.refresh();
          image.onLoad?.(event);
        }}
      />}
      {children}
      {lens.overlay}
      <button
        type="button"
        className="glass-magnifier-card__toggle"
        aria-label={image
          ? (lens.expanded ? 'Close magnifier' : 'Expand magnifier')
          : (lens.expanded ? 'Close glass lens' : 'Expand glass lens')}
        aria-pressed={lens.expanded}
        onClick={() => lens.toggleInspection()}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <circle cx="10" cy="10" r="6" />
          <path d={lens.expanded ? 'M7 10h6m1.5 4.5 5 5' : 'M7 10h6m-3-3v6m4.5 1.5 5 5'} />
        </svg>
      </button>
    </div>
  );
}
