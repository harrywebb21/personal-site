import { useEffect, useRef, useState } from 'react';
import { nav, pathFor, profile, type SectionId } from '../../data/site';
import GameMenu from './GameMenu';
import { playSound, setSound, soundEnabled } from './sound';

export default function GameHUD({ section }: { section: SectionId }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [sound, updateSound] = useState(false);
  const [visited, setVisited] = useState<string[]>([]);
  const [time, setTime] = useState('––:––');
  const stage = nav.find(item => item.id === section);

  useEffect(() => {
    updateSound(soundEnabled());
    try {
      const saved = JSON.parse(sessionStorage.getItem('arcade-stages') || '[]');
      const stages = Array.isArray(saved) ? saved.filter(id => nav.some(item => item.id === id)) : [];
      const next = [...new Set([...stages, ...(section === 'home' ? [] : [section])])];
      sessionStorage.setItem('arcade-stages', JSON.stringify(next));
      setVisited(next);
    } catch { /* Exploration still works without storage. */ }
    const paint = () => setTime(new Intl.DateTimeFormat('en-GB', { timeZone: profile.timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date()));
    paint();
    const interval = setInterval(paint, 1000);
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]') || section === 'home') return;
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')) return;
      event.preventDefault();
      setOpen(true);
    };
    const close = () => { dialog.current?.close(); setOpen(false); };
    document.addEventListener('keydown', key);
    document.addEventListener('astro:before-swap', close);
    return () => { clearInterval(interval); document.removeEventListener('keydown', key); document.removeEventListener('astro:before-swap', close); };
  }, [section]);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  return <>
    <header className={`game-hud${section === 'home' ? ' home-hud' : ''}`}>
      <a className="hud-brand" href="/" aria-label="Harry Webb, home">HW<span>®</span></a>
      <p className="hud-stage"><span className="hud-live" />{stage ? `Stage ${stage.index} / ${stage.label}` : 'Welcome to my world'}</p>
      <div className="hud-actions">
        <button className="hud-sound" type="button" aria-pressed={sound} aria-label={`UI sound ${sound ? 'on' : 'off'}`} onClick={() => { const value = !sound; updateSound(value); setSound(value); playSound('confirm'); }}><span aria-hidden="true">{sound ? '♫' : '♪'}</span> Sound <b>{sound ? 'on' : 'off'}</b></button>
        {section !== 'home' && <button ref={trigger} className="hud-menu" type="button" aria-haspopup="dialog" aria-expanded={open} aria-controls="pause-menu" onClick={() => { playSound('confirm'); setOpen(true); }}><span aria-hidden="true">Ⅱ</span> Menu <kbd>esc</kbd></button>}
      </div>
    </header>
    {section !== 'home' && <footer className="game-dock">
      <nav aria-label="Stages">{nav.map(item => <a href={pathFor(item.id)} key={item.id} data-astro-prefetch aria-current={item.id === section ? 'page' : undefined}><span>{item.index}</span>{item.label}<i className={visited.includes(item.id) ? 'is-visited' : ''} aria-label={visited.includes(item.id) ? 'Visited' : 'Unvisited'} /></a>)}</nav>
      <p className="exploration">{visited.length}/03 explored <span>·</span> <time>{time}</time> LDN</p>
    </footer>}
    {section === 'home' && <div className="world-caption" aria-hidden="true"><span>London after hours</span><span>{time} LDN · P1</span></div>}
    <dialog ref={dialog} id="pause-menu" className="pause-dialog" aria-label="Pause menu" onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); } }} onCancel={() => setOpen(false)} onClose={() => { setOpen(false); trigger.current?.focus({ preventScroll: true }); }} onClick={event => { if (event.target === event.currentTarget) setOpen(false); }}>
      {open && <div className="pause-stack"><button className="resume-button" onClick={() => { playSound(); setOpen(false); }}>↵ Resume exploring <kbd>esc</kbd></button><GameMenu current={section} onNavigate={() => setOpen(false)} /></div>}
    </dialog>
  </>;
}
