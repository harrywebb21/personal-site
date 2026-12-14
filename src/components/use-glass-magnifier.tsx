import { type CSSProperties, type MouseEvent, type PointerEvent, type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';

const magnifierStyles = `
.glass-magnifier__lens-defs{position:absolute;pointer-events:none}
.glass-magnifier__lens{--lens-size:152px;position:absolute;top:0;left:0;z-index:3;display:none;width:var(--lens-size);height:var(--lens-size);transform:translate3d(var(--lens-x,0px),var(--lens-y,0px),0) translate(-50%,-50%) scale(var(--lens-stretch-x,1),var(--lens-stretch-y,1));transform-origin:calc(50% - var(--lens-pull-x,0px) * 1.6) calc(50% - var(--lens-pull-y,0px) * 1.6);pointer-events:none;overflow:hidden;border-radius:50%}
.glass-magnifier__lens-photo{position:absolute;top:50%;left:50%;width:var(--lens-image-width);height:var(--lens-image-height);max-width:none;max-height:none;object-fit:fill}
.glass-magnifier__lens::before,.glass-magnifier__lens::after{
  background-repeat:no-repeat;
  background-size:calc(var(--lens-image-width) * var(--lens-refraction)) calc(var(--lens-image-height) * var(--lens-refraction));
  background-position:
    calc(var(--lens-size) / 2 + var(--lens-rim-outset,0px) - var(--lens-image-x) * var(--lens-refraction) + var(--lens-pull-x,0px))
    calc(var(--lens-size) / 2 + var(--lens-rim-outset,0px) - var(--lens-image-y) * var(--lens-refraction) + var(--lens-pull-y,0px));
}
.glass-magnifier__lens::before,.glass-magnifier__lens::after{content:"";position:absolute;inset:0;background-image:var(--lens-source)}
.glass-magnifier__lens::before{
  z-index:1;
  --lens-refraction:1.23;
  filter:blur(1.5px) saturate(1.3);
  mask-image:radial-gradient(circle closest-side,transparent 49%,#0001 60%,#0003 70%,#0006 80%,#000a 90%,#000c 100%);
}
.glass-magnifier__lens::after{
  z-index:2;
  --lens-refraction:1.72;
  filter:blur(3px) saturate(1.3) brightness(1.05);
  mask-image:radial-gradient(circle closest-side,transparent 67%,#0001 75%,#0003 83%,#0008 92%,#000c 100%);
}
@media(hover:hover) and (pointer:fine){.glass-magnifier__lens:not([hidden]){display:grid}.glass-magnifier-frame:has(.glass-magnifier__lens:not([hidden])) img[data-magnifier-source]{cursor:none}}

.glass-magnifier__lens.is-expanded:not([hidden]){display:grid;overflow:visible}
.glass-magnifier__lens.is-expanded::before,.glass-magnifier__lens.is-expanded::after{
  inset:calc(-1 * var(--lens-rim-outset,112px));
  mask-image:var(--inspection-rim-mask);
  mask-size:100% 100%;
}
.glass-magnifier__lens.is-expanded::before{opacity:.72}
.glass-magnifier__lens.is-expanded::after{opacity:.32}

.glass-magnifier__lens.is-expanded.is-compact::before {
  opacity:.72;
  mask-image:radial-gradient(circle at center,
    transparent calc(var(--lens-size) * .34),
    #0003 calc(var(--lens-size) * .41),
    #000a calc(var(--lens-size) * .49),
    #000 calc(var(--lens-size) * .58));
}
.glass-magnifier__lens.is-expanded.is-compact::after {
  opacity:.26;
  mask-image:radial-gradient(circle at center,
    transparent calc(var(--lens-size) * .41),
    #0003 calc(var(--lens-size) * .47),
    #000b calc(var(--lens-size) * .54),
    #000 calc(var(--lens-size) * .62));
}

.glass-magnifier-stage.is-inspecting{touch-action:none}

.glass-magnifier-card {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  aspect-ratio: var(--glass-magnifier-aspect-ratio, 4 / 3);
  border-radius: var(--glass-magnifier-radius, 12px);
  background: var(--glass-magnifier-background, #171717);
}

.glass-magnifier-card__image {
  display: block;
  width: 100%;
  height: 100%;
  object-position: center;
  cursor: pointer;
  user-select: none;
}

.glass-magnifier-card__toggle {
  position: absolute;
  inset-inline-end: 10px;
  inset-block-end: 10px;
  z-index: 4;
  display: grid;
  place-items: center;
  inline-size: 44px;
  block-size: 44px;
  padding: 0;
  border: 1px solid #ffffff50;
  border-radius: 8px;
  background: #151515e6;
  color: #fff;
  cursor: pointer;
}

.glass-magnifier-card__toggle:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

.glass-magnifier-card--glass {
  background: var(--glass-magnifier-background, radial-gradient(ellipse at 76% 20%, #464b54, transparent 64%), linear-gradient(145deg, #25272b, #141518 76%));
}

.glass-magnifier__lens.is-glass-only {
  background: linear-gradient(140deg, #fff2, transparent 54%, #0002);
  box-shadow: inset 0 0 22px #fff2;
}

.glass-magnifier__lens.is-glass-only::before {
  background: linear-gradient(145deg, #fff5, transparent 45%, #0004);
  -webkit-backdrop-filter: blur(3px) saturate(1.35);
  backdrop-filter: blur(3px) saturate(1.35);
}

.glass-magnifier__lens.is-glass-only::after {
  background: linear-gradient(165deg, #fff4, transparent 36%, #0004);
  -webkit-backdrop-filter: blur(6px) saturate(1.55);
  backdrop-filter: blur(6px) saturate(1.55);
}
`;

let nextLensId = 0;

type Point = { x: number; y: number };

export type GlassMagnifierOptions = {
  magnification?: number;
  hoverSize?: number;
  expandedSize?: number;
  defaultExpanded?: boolean;
};

type LensOptions = GlassMagnifierOptions & {
  active?: boolean;
  imageKey: string | number | null;
  objectFit?: 'contain' | 'cover';
  glassOnly?: boolean;
  frameRef?: RefObject<HTMLElement | null>;
};

function photoBounds(image: HTMLImageElement, fit: 'contain' | 'cover') {
  const frame = image.getBoundingClientRect();
  const scale = (fit === 'cover' ? Math.max : Math.min)(frame.width / image.naturalWidth, frame.height / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  return {
    left: frame.left + (frame.width - width) / 2,
    top: frame.top + (frame.height - height) / 2,
    width,
    height,
  };
}

function inspectionLensShape(size: number, x: number, y: number, opening: number) {
  const distance = Math.min(Math.hypot(x, y), size * .42);
  const tension = Math.min(1, distance / 76);
  const direction = Math.atan2(y, x);
  const radius = size / 2;
  const segments = 24;
  const roundness = 2 + 1.4 * opening;
  const points = Array.from({ length: segments }, (_, index) => {
    const angle = index * (2 * Math.PI / segments);
    const relative = angle - direction;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    // Blend the resting rounded square into a fluid outline as the pull grows.
    const squareRadius = radius / (Math.abs(cos) ** roundness + Math.abs(sin) ** roundness) ** (1 / roundness);
    const restingRadius = squareRadius + (radius - squareRadius) * tension;
    const leading = Math.max(0, Math.cos(relative)) ** 4;
    const trailing = Math.max(0, -Math.cos(relative)) ** 6;
    const waist = Math.sin(relative) ** 2;
    const edge = restingRadius + distance * (.74 * leading + .24 * trailing - .33 * waist);
    return { x: radius + cos * edge, y: radius + sin * edge };
  });
  const curves = points.map((point, index) => {
    const previous = points[(index + segments - 1) % segments];
    const next = points[(index + 1) % segments];
    const after = points[(index + 2) % segments];
    return `C ${point.x + (next.x - previous.x) / 6} ${point.y + (next.y - previous.y) / 6}
      ${next.x - (after.x - point.x) / 6} ${next.y - (after.y - point.y) / 6} ${next.x} ${next.y}`;
  });
  return `M ${points[0].x} ${points[0].y} ${curves.join(' ')} Z`.replace(/\s+/g, ' ');
}

export function useGlassMagnifier({
  active = true,
  imageKey,
  frameRef,
  objectFit = 'contain',
  glassOnly = false,
  magnification = 2,
  hoverSize = 152,
  expandedSize = 340,
  defaultExpanded = false,
}: LensOptions) {
  const stage = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  const lensPhoto = useRef<HTMLImageElement>(null);
  const rimCutout = useRef<SVGPathElement>(null);
  const rimBlur = useRef<SVGFEGaussianBlurElement>(null);
  const [lensId, setLensId] = useState<string>();
  const rimMaskId = lensId && `${lensId}-mask`;
  const rimFilterId = lensId && `${lensId}-blur`;
  const pointer = useRef<Point | null>(null);
  const touchDrag = useRef<{ id: number; start: Point; focus: Point; moved: boolean } | null>(null);
  const pressPoint = useRef<Point | null>(null);
  const trackedPoint = useRef<Point | null>(null);
  const targetPoint = useRef<Point | null>(null);
  const followPointer = useRef<((point: Point, snap: boolean) => void) | null>(null);
  const [inspection, setInspection] = useState<{ key: string | number | null; x: number; y: number } | null>(null);
  const pinned = active && inspection?.key === imageKey ? inspection : null;

  useLayoutEffect(() => {
    if (active && !lensId) setLensId(`glass-magnifier-${++nextLensId}`);
  }, [active, lensId]);

  function getPhoto() {
    return stage.current?.querySelector<HTMLImageElement>('img[data-magnifier-source]');
  }

  function sourceBounds(photo = getPhoto()) {
    if (glassOnly) return stage.current?.getBoundingClientRect();
    if (photo?.naturalWidth) return photoBounds(photo, objectFit);
  }

  function expandedLensSize(width: number, height: number) {
    return Math.max(1, Math.min(expandedSize, width - 32, height - 32));
  }

  useLayoutEffect(() => {
    setInspection(active && defaultExpanded ? { key: imageKey, x: .5, y: .5 } : null);
    pointer.current = null;
    touchDrag.current = null;
    pressPoint.current = null;
  }, [active, imageKey, defaultExpanded]);

  function toggleInspection(event?: Pick<MouseEvent, 'clientX' | 'clientY'>) {
    if (pinned) {
      setInspection(null);
      return;
    }
    const bounds = sourceBounds();
    if (!bounds?.width || !bounds.height) return;
    const x = event ? (event.clientX - bounds.left) / bounds.width : .5;
    const y = event ? (event.clientY - bounds.top) / bounds.height : .5;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    setInspection({ key: imageKey, x, y });
  }

  function updateLens() {
    const lens = cursor.current;
    const frame = frameRef?.current ?? stage.current;
    const detail = lensPhoto.current;
    if (!lens || !frame) return;
    const viewport = stage.current;
    const photo = getPhoto();
    const bounds = sourceBounds(photo);
    if (!active || (!pinned && !pointer.current) || !viewport || !bounds?.width || !bounds.height) {
      lens.hidden = true;
      return;
    }
    const focus = trackedPoint.current ?? pinned;
    const point = focus
      ? {
        x: bounds.left + gsap.utils.clamp(0, 1, focus.x) * bounds.width,
        y: bounds.top + gsap.utils.clamp(0, 1, focus.y) * bounds.height,
      }
      : pointer.current!;
    let x = point.x - bounds.left;
    let y = point.y - bounds.top;
    const area = viewport.getBoundingClientRect();
    if (x < 0 || x > bounds.width || y < 0 || y > bounds.height ||
      (!pinned && (point.x < area.left || point.x > area.right || point.y < area.top || point.y > area.bottom))) {
      lens.hidden = true;
      return;
    }

    const viewer = frame.getBoundingClientRect();
    const size = expandedLensSize(area.width, area.height);
    if (pinned) {
      const marginX = Math.min(bounds.width / 2, size / (2 * magnification));
      const marginY = Math.min(bounds.height / 2, size / (2 * magnification));
      x = Math.min(bounds.width - marginX, Math.max(marginX, x));
      y = Math.min(bounds.height - marginY, Math.max(marginY, y));
    }
    const inset = size / 2 + Math.max(0, Math.min(12, (Math.min(area.width, area.height) - size) / 2));
    const centerX = pinned ? Math.min(area.right - inset, Math.max(area.left + inset, point.x)) : point.x;
    const centerY = pinned ? Math.min(area.bottom - inset, Math.max(area.top + inset, point.y)) : point.y;
    const lensSize = Number.parseFloat(lens.style.getPropertyValue('--lens-size')) || hoverSize;
    lens.style.setProperty('--lens-x', `${centerX - viewer.left - frame.clientLeft}px`);
    lens.style.setProperty('--lens-y', `${centerY - viewer.top - frame.clientTop}px`);
    if (photo && detail) {
      const source = photo.currentSrc || photo.src;
      if (detail.getAttribute('src') !== source) {
        detail.src = source;
        lens.style.setProperty('--lens-source', `url(${JSON.stringify(source)})`);
      }
      detail.style.transform = `translate(${-x * magnification}px, ${-y * magnification}px)`;
      lens.style.setProperty('--lens-image-width', `${bounds.width * magnification}px`);
      lens.style.setProperty('--lens-image-height', `${bounds.height * magnification}px`);
      lens.style.setProperty('--lens-image-x', `${x * magnification}px`);
      lens.style.setProperty('--lens-image-y', `${y * magnification}px`);
    }
    const target = targetPoint.current;
    const deltaX = target && focus ? (target.x - focus.x) * bounds.width : 0;
    const deltaY = target && focus ? (target.y - focus.y) * bounds.height : 0;
    const pullX = gsap.utils.clamp(-22, 22, deltaX * .22);
    const pullY = gsap.utils.clamp(-22, 22, deltaY * .22);
    lens.style.setProperty('--lens-pull-x', `${pullX}px`);
    lens.style.setProperty('--lens-pull-y', `${pullY}px`);
    lens.style.setProperty('--lens-stretch-x', String(pinned ? 1 : 1 + Math.abs(pullX) / 190));
    lens.style.setProperty('--lens-stretch-y', String(pinned ? 1 : 1 + Math.abs(pullY) / 190));
    const blobX = gsap.utils.clamp(-105, 105, deltaX * 1.02);
    const blobY = gsap.utils.clamp(-105, 105, deltaY * 1.02);
    lens.hidden = false;
    const opening = size !== hoverSize ? gsap.utils.clamp(0, 1, (lensSize - hoverSize) / (size - hoverSize)) : 1;
    if (pinned) {
      const compact = size < 280 || window.innerWidth <= 600;
      const proportion = Math.min(1, lensSize / 340);
      lens.classList.toggle('is-compact', compact);
      const outline = inspectionLensShape(lensSize, blobX * proportion, blobY * proportion, opening);
      lens.style.clipPath = `path("${outline}")`;
      rimCutout.current?.setAttribute('d', outline);
      const outset = 112 * proportion;
      lens.style.setProperty('--lens-rim-outset', `${outset}px`);
      const innerScale = compact ? .88 : .8;
      const innerOffset = outset + lensSize * (1 - innerScale) / 2;
      rimCutout.current?.setAttribute('transform', `translate(${innerOffset} ${innerOffset}) scale(${innerScale})`);
      const blur = String(compact ? Math.max(2, Math.round(11 * proportion)) : 17);
      if (rimBlur.current?.getAttribute('stdDeviation') !== blur) rimBlur.current?.setAttribute('stdDeviation', blur);
    } else {
      lens.classList.remove('is-compact');
      lens.style.clipPath = '';
      lens.style.removeProperty('--lens-rim-outset');
    }
  }

  function moveCursor(event: PointerEvent<HTMLDivElement>) {
    const bounds = sourceBounds();
    if (event.pointerType === 'touch') {
      const drag = touchDrag.current;
      if (!pinned || !drag || drag.id !== event.pointerId || !bounds?.width || !bounds.height) return;
      const dx = event.clientX - drag.start.x;
      const dy = event.clientY - drag.start.y;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) <= 6) return;
        drag.moved = true;
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      followPointer.current?.({
        x: gsap.utils.clamp(0, 1, drag.focus.x + dx / bounds.width),
        y: gsap.utils.clamp(0, 1, drag.focus.y + dy / bounds.height),
      }, false);
      return;
    }
    if (event.pointerType !== 'mouse' || !bounds?.width || !bounds.height) {
      pointer.current = null;
      updateLens();
      return;
    }
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    if (!pinned && (x < 0 || x > 1 || y < 0 || y > 1)) {
      pointer.current = null;
      updateLens();
      return;
    }
    const snap = !pinned && (!pointer.current || !trackedPoint.current);
    pointer.current = { x: event.clientX, y: event.clientY };
    followPointer.current?.({ x: gsap.utils.clamp(0, 1, x), y: gsap.utils.clamp(0, 1, y) }, snap);
  }

  useLayoutEffect(() => {
    if (!active) return;
    const position = { x: pinned?.x ?? .5, y: pinned?.y ?? .5 };
    trackedPoint.current = pinned ? position : null;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const settings = { duration: pinned ? .42 : .32, ease: 'back.out(1.15)' };
    const moveX = gsap.quickTo(position, 'x', settings);
    const moveY = gsap.quickTo(position, 'y', { ...settings, onUpdate: updateLens });
    followPointer.current = (point, snap) => {
      trackedPoint.current = position;
      if (snap || reducedMotion.matches) {
        moveX.tween.pause();
        moveY.tween.pause();
        Object.assign(position, point);
        targetPoint.current = null;
        updateLens();
        return;
      }
      targetPoint.current = point;
      moveX(point.x, position.x);
      moveY(point.y, position.y);
    };
    return () => {
      moveX.tween.kill();
      moveY.tween.kill();
      followPointer.current = null;
      trackedPoint.current = null;
      targetPoint.current = null;
    };
  }, [active, pinned, imageKey, hoverSize, expandedSize, magnification, objectFit, glassOnly]);

  useLayoutEffect(() => {
    const lens = cursor.current;
    const viewport = stage.current;
    if (!lens || !viewport) return;
    const size = pinned ? expandedLensSize(viewport.clientWidth, viewport.clientHeight) : hoverSize;
    if (lens.hidden) {
      gsap.set(lens, { '--lens-size': `${size}px`, borderRadius: pinned ? '28%' : '50%' });
      updateLens();
      return;
    }
    const tween = gsap.to(lens, {
      '--lens-size': `${size}px`,
      borderRadius: pinned ? '28%' : '50%',
      duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : pinned ? .65 : .35,
      ease: pinned ? 'elastic.out(1, 0.78)' : 'power3.out',
      onUpdate: updateLens,
    });
    return () => { tween.kill(); };
  }, [active, pinned, imageKey, hoverSize, expandedSize, magnification, objectFit, glassOnly]);

  useLayoutEffect(() => {
    const viewport = stage.current;
    if (!active || !viewport || typeof ResizeObserver === 'undefined') return;
    let size = expandedLensSize(viewport.clientWidth, viewport.clientHeight);
    const observer = new ResizeObserver(() => {
      const nextSize = expandedLensSize(viewport.clientWidth, viewport.clientHeight);
      const lens = cursor.current;
      if (lens && pinned && nextSize !== size) {
        gsap.killTweensOf(lens);
        lens.style.setProperty('--lens-size', `${nextSize}px`);
      }
      size = nextSize;
      updateLens();
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [active, pinned, imageKey, hoverSize, expandedSize, magnification, objectFit, glassOnly]);

  useLayoutEffect(() => {
    updateLens();
  });

  const stageHandlers = {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      if (!event.isPrimary) return;
      touchDrag.current = pinned && event.pointerType === 'touch' ? {
        id: event.pointerId,
        start: { x: event.clientX, y: event.clientY },
        focus: { ...(trackedPoint.current ?? pinned) },
        moved: false,
      } : null;
      pressPoint.current = pinned && event.pointerType === 'mouse' ? { x: event.clientX, y: event.clientY } : null;
    },
    onClickCapture: (event: MouseEvent<HTMLDivElement>) => {
      const start = pressPoint.current;
      pressPoint.current = null;
      const dragged = touchDrag.current?.moved;
      touchDrag.current = null;
      if (dragged || (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6)) {
        event.stopPropagation();
      }
    },
    onPointerMove: moveCursor,
    onPointerCancel: () => { touchDrag.current = null; },
    onPointerLeave: () => { pointer.current = null; updateLens(); },
    onScroll: updateLens,
  };

  const overlay = <>
    <style href="motech-glass-magnifier" precedence="default">{magnifierStyles}</style>
    <svg className="glass-magnifier__lens-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <filter id={rimFilterId} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur ref={rimBlur} stdDeviation="17" />
        </filter>
        <mask id={rimMaskId} x="0" y="0" width="1" height="1">
          <rect width="640" height="640" fill="white" />
          <path ref={rimCutout} fill="black" filter={rimFilterId ? `url(#${rimFilterId})` : undefined} />
        </mask>
      </defs>
    </svg>
    <span ref={cursor} className={`glass-magnifier__lens${glassOnly ? ' is-glass-only' : ''}${pinned ? ' is-expanded' : ''}`} hidden aria-hidden="true" style={rimMaskId ? { '--inspection-rim-mask': `url("#${rimMaskId}")` } as CSSProperties : undefined}>{!glassOnly && <img ref={lensPhoto} className="glass-magnifier__lens-photo" alt="" draggable={false} />}</span>
  </>;

  return {
    stage,
    stageHandlers,
    overlay,
    expanded: Boolean(pinned),
    collapse: () => setInspection(null),
    toggleInspection,
    refresh: updateLens,
  };
}
