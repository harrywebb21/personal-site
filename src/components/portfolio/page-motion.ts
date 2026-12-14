import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
let cleanup: (() => void) | undefined;
let hasNavigated = false;

function animatePage() {
  cleanup?.();
  if (hasNavigated) document.getElementById('section-title')?.focus({ preventScroll: true });
  const main = document.querySelector<HTMLElement>('.game-content');
  // React islands own their animations so inline styles never race hydration.
  if (!main || main.querySelector('astro-island')) return;
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const ctx = gsap.context(() => {
      const heading = main.querySelector('h1');
      gsap.from(heading, { y: 35, opacity: 0, duration: 0.75, ease: 'power3.out', clearProps: 'all' });
      gsap.from(main.querySelectorAll('[data-reveal]'), {
        y: 24, opacity: 0, duration: 0.7, stagger: 0.09, delay: 0.14, ease: 'power3.out', clearProps: 'all',
      });
      main.querySelectorAll<HTMLElement>('[data-depth]').forEach(item => {
        gsap.to(item, { y: -20, ease: 'none', scrollTrigger: { trigger: item, start: 'top bottom', end: 'bottom top', scrub: 1 } });
      });
      gsap.from('.next-stage', { y: 15, opacity: 0, duration: 0.5, scrollTrigger: { trigger: '.next-stage', start: 'top 96%', once: true } });
    }, main);
    return () => ctx.revert();
  });
  cleanup = () => mm.revert();
  ScrollTrigger.refresh();
}

document.addEventListener('astro:before-swap', () => { cleanup?.(); cleanup = undefined; hasNavigated = true; });
document.addEventListener('astro:page-load', animatePage);
