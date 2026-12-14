import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { gsap } from 'gsap';
import { nav, pathFor, profile, type SectionId } from '../../data/site';
import { playSound } from './sound';

const destinations = {
  home: { title: 'Back to the city.', type: 'Title screen', description: 'A software engineer. A city after dark. A few things to explore.', icon: '⌂' },
  about: { title: 'Meet the player.', type: 'Player profile', description: 'The person behind the screen. London, code, and a toolkit for building things.', icon: '✳' },
  work: { title: 'Experience earned.', type: 'Mission log', description: 'Real teams. Real products. A look at where I’ve worked and what I’ve built.', icon: '⚑' },
  projects: { title: 'Pick a cartridge.', type: 'Project library', description: 'A collection of personal projects. Take a closer look at what’s on the shelf.', icon: '▦' },
};

type Props = { titleScreen?: boolean; current?: SectionId; onNavigate?: () => void };

export default function GameMenu({ titleScreen = false, current = 'home', onNavigate }: Props) {
  const entries = titleScreen ? nav : [{ id: 'home' as const, label: 'Home', index: '00' }, ...nav];
  const [cursor, setCursor] = useState(() => Math.max(0, entries.findIndex(item => item.id === current)));
  const root = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const selected = entries[cursor];
  const destination = destinations[selected.id];

  function select(index: number) {
    if (index !== cursor) playSound();
    setCursor(index);
  }

  useEffect(() => {
    if (!titleScreen) return;
    const key = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (root.current?.contains(target) || target.closest('a, button, input, textarea, select, [contenteditable]'))) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        root.current?.querySelectorAll<HTMLAnchorElement>('.game-menu-item')[cursor]?.click();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const next = (cursor + (event.key === 'ArrowDown' ? 1 : -1) + entries.length) % entries.length;
        root.current?.querySelectorAll<HTMLAnchorElement>('.game-menu-item')[next]?.focus();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [titleScreen, cursor, entries.length]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.from('.menu-enter', { y: 18, opacity: 0, stagger: 0.055, duration: 0.65, ease: 'power3.out', clearProps: 'all' });
    }, root);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const reveal = reduced ? null : gsap.fromTo(preview.current, { y: 7, opacity: 0.35 }, { y: 0, opacity: 1, duration: 0.3, overwrite: true });
    return () => { reveal?.kill(); };
  }, [cursor]);

  function handleKey(event: ReactKeyboardEvent) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? entries.length - 1 : (cursor + (event.key === 'ArrowDown' ? 1 : -1) + entries.length) % entries.length;
    select(index);
    root.current?.querySelectorAll<HTMLAnchorElement>('.game-menu-item')[index]?.focus();
  }

  return (
    <div ref={root} className="game-menu command-menu" onKeyDown={handleKey} data-game-menu>
      <div className="menu-topline menu-enter"><span><i /> {titleScreen ? 'Single player / Portfolio' : 'Paused / Fast travel'}</span><span>HW—01</span></div>
      <div className="menu-identity menu-enter">
        {titleScreen ? <h1 id="section-title" tabIndex={-1} className="game-title"><span>{profile.first}</span><span>{profile.last}<b aria-hidden="true">®</b></span></h1> : <h2 className="pause-title">Where to next<span>?</span></h2>}
        <p className="game-menu-role">{profile.role.join(' ')} <span>· London, UK</span></p>
      </div>
      <div className="menu-body">
        <div className="menu-choices menu-enter">
          <p className="menu-label">{titleScreen ? 'Select your stage' : 'Jump to a stage'} <span>↓</span></p>
          <nav className="game-menu-list" aria-label={titleScreen ? 'Primary' : 'Fast travel'}>
            <span className="menu-selector" style={{ transform: `translateY(calc(${cursor} * (var(--menu-row-height) + .3rem)))` }} aria-hidden="true" />
            {entries.map((item, index) => <a key={item.id} href={pathFor(item.id)} data-astro-prefetch
              aria-current={current === item.id ? 'page' : undefined}
              className={`game-menu-item${cursor === index ? ' is-selected' : ''}`}
              onPointerEnter={() => select(index)} onFocus={() => select(index)}
              onClick={() => { playSound('confirm'); onNavigate?.(); }}>
              <span className="game-menu-mark" aria-hidden="true">▸</span><span className="menu-index">{item.index}</span><span className="menu-item-label">{item.label}</span><span className="menu-item-arrow" aria-hidden="true">↗</span>
            </a>)}
          </nav>
        </div>
        <div ref={preview} className="menu-preview menu-enter" aria-hidden="true">
          <div className={`preview-art preview-${selected.id}`}><span className="preview-grid" /><span className="preview-orbit" /><span className="preview-symbol">{destination.icon}</span><span className="preview-coordinate">STAGE / {selected.index}</span></div>
          <p className="preview-type">{destination.type}</p><h3>{destination.title}</h3><p className="preview-copy">{destination.description}</p>
        </div>
      </div>
      <div className="menu-footer menu-enter"><p><span className="avail-dot" />{profile.availability}<span className="footer-divider">/</span><span className="footer-ready">Ready to explore</span></p><span className="menu-controls"><kbd>↑</kbd><kbd>↓</kbd> select <kbd>↵</kbd> enter</span></div>
    </div>
  );
}
