import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { projects } from '../../data/site';
import { playSound } from './sound';

export default function Projects() {
  const root = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<(typeof projects)[number] | null>(null);
  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        gsap.from('h1, [data-reveal]', { y: 24, opacity: 0, duration: .7, stagger: .08, ease: 'power3.out', clearProps: 'all' });
      }, root);
      return () => ctx.revert();
    });
    return () => mm.revert();
  }, []);
  useEffect(() => {
    if (!selected) return;
    dialog.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const close = () => { dialog.current?.close(); setSelected(null); };
    document.addEventListener('astro:before-swap', close);
    return () => { document.body.style.overflow = previous; document.removeEventListener('astro:before-swap', close); };
  }, [selected]);

  return <div ref={root} className="mx-auto w-full max-w-5xl">
    <p className="stage-eyebrow text-xs font-medium tracking-[0.2em] text-lime">03 / Project library</p>
    <h1 id="section-title" tabIndex={-1} className="mt-3 font-display text-5xl font-extrabold tracking-[-0.04em] outline-none sm:text-7xl">Projects</h1>
    <p data-reveal className="mt-5 text-white/60">A few things from the collection. Select a project to inspect.</p>
    <ul className="mt-10 grid gap-5 sm:mt-14 md:grid-cols-2">
      {projects.map((project, index) => <li key={project.name} data-reveal>
        <button type="button" className="project-inspect" aria-label={`Inspect ${project.name}`} aria-haspopup="dialog" onClick={() => { playSound('confirm'); setSelected(project); }}>
          <figure className="overflow-hidden rounded-3xl border border-white/10 bg-black">
            <div className="flex aspect-square items-center justify-center"><img src={project.image.src} width={project.image.width} height={project.image.height} alt={project.image.alt} className="h-full w-full object-contain" /></div>
            <figcaption className="flex items-baseline justify-between gap-3 border-t border-white/10 px-5 py-4"><span className="font-display text-2xl font-bold tracking-[-0.03em]">{project.name}</span><span className="inspect-label">0{index + 1} / Inspect ↗</span></figcaption>
          </figure>
        </button>
      </li>)}
    </ul>
    <dialog ref={dialog} className="project-dialog" aria-label={selected ? `${selected.name} preview` : 'Project preview'} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); dialog.current?.close(); } }} onClose={() => setSelected(null)} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      {selected && <><header><h2>{selected.name}</h2><button type="button" autoFocus aria-label="Close preview" onClick={() => dialog.current?.close()}>✕</button></header><img src={selected.image.src} alt={selected.image.alt} width={selected.image.width} height={selected.image.height} /></>}
    </dialog>
  </div>;
}
