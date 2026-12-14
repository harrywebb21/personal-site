import { HolographicShader } from 'holographic-react/core';

export function mountCollector(space: HTMLElement) {
  const card = space.querySelector<HTMLElement>('.collector')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = card.querySelector<HTMLElement>('.portrait')!;
  let foil: HolographicShader | undefined;
  let visible = false;
  let previousBounds = '';

  function fitMask() {
    // Layout offsets stay in card coordinates even while the card tilts.
    const width = card.clientWidth;
    const height = card.clientHeight;
    if (!width || !height) return;
    const x = portrait.offsetLeft;
    const y = portrait.offsetTop;
    const radius = parseFloat(getComputedStyle(portrait).borderTopLeftRadius);
    const bounds = [width, height, x, y, portrait.offsetWidth, portrait.offsetHeight, radius].join(',');
    if (bounds === previousBounds) return;
    previousBounds = bounds;

    const mask = document.createElement('canvas');
    mask.width = width * 2;
    mask.height = height * 2;
    const context = mask.getContext('2d')!;
    context.scale(2, 2);
    context.fillStyle = 'black';
    context.fillRect(0, 0, width, height);
    context.fillStyle = 'white';
    context.beginPath();
    context.roundRect(x, y, portrait.offsetWidth, portrait.offsetHeight, radius);
    context.fill();

    foil?.destroy();
    const renderer = new HolographicShader({
      element: card,
      style: 'prismatic',
      foilMap: mask.toDataURL(),
      maskMode: 'luminance',
      maskInvert: true,
      interactionElement: space,
      colourMode: 'tritone',
      primaryColour: [1, .41, .31],
      secondaryColour: [1, .85, .66],
      tertiaryColour: [.57, .73, 1],
      intensity: 0.48,
      density: 0.85,
      speed: 0.17,
      highlightStyle: 'soft-band',
      interactive: true,
    });
    foil = renderer;
    void renderer.init().then(supported => {
      if (!supported || foil !== renderer) return;
      if (visible) renderer.start();
      else renderer.stop();
    }).catch(console.warn);
  }

  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) foil?.start();
    else foil?.stop();
  });
  visibility.observe(space);
  const layout = new ResizeObserver(fitMask);
  layout.observe(card);
  layout.observe(portrait);

  // Measure the stationary wrapper so the moving corners never feed back into tilt.
  function axis(position: number, size: number) {
    return Math.max(-1, Math.min(1, 2 * position / size - 1));
  }
  function reset() {
    card.style.removeProperty('--pitch');
    card.style.removeProperty('--yaw');
    card.style.removeProperty('--skew');
  }
  space.onpointermove = event => {
    if (reduced.matches) return;
    const bounds = space.getBoundingClientRect();
    const x = axis(event.clientX - bounds.left, bounds.width);
    const y = axis(event.clientY - bounds.top, bounds.height);
    card.style.setProperty('--pitch', -14 * y + 'deg');
    card.style.setProperty('--yaw', 18 * x + 'deg');
    card.style.setProperty('--skew', -2 * x + 'deg');
  };
  space.onpointerleave = reset;
  space.onpointercancel = reset;
  space.onpointerup = event => { if (event.pointerType === 'touch') reset(); };
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    visibility.disconnect();
    layout.disconnect();
    foil?.destroy();
    foil = undefined;
  });
}
