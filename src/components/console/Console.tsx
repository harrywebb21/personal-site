import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { nav, pathFor, sectionFromPath, titles, type SectionId } from '../../data/site';
import About from '../portfolio/About';
import Work from '../portfolio/Work';
import Projects from '../portfolio/Projects';
import LightField from './LightField';
import './console.css';

export default function Console({ initial }: { initial: SectionId }) {
  const [section, setSection] = useState(initial);
  const main = useRef<HTMLElement>(null);
  const navigated = useRef(false);

  function navigate(event: MouseEvent<HTMLAnchorElement>, id: SectionId) {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (section === id) return;
    history.pushState(null, '', pathFor(id));
    navigated.current = true;
    setSection(id);
  }

  useEffect(() => {
    const back = () => {
      navigated.current = true;
      setSection(sectionFromPath(location.pathname));
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);

  useEffect(() => {
    document.title = titles[section];
    if (navigated.current) {
      window.scrollTo(0, 0);
      main.current?.focus({ preventScroll: true });
    }
  }, [section]);

  return (
    <div className={`quiet-site quiet-${section}`}>
      <header className="quiet-header">
        <a className="quiet-wordmark" href="/">Harry Webb</a>
        <nav aria-label="Portfolio">
          {nav.map(item => (
            <a key={item.id} href={pathFor(item.id)} onClick={event => navigate(event, item.id)}
              aria-current={section === item.id ? 'page' : undefined}>{item.label}</a>
          ))}
        </nav>
      </header>
      <main id="content" ref={main} tabIndex={-1} className="quiet-main">
        <div className="quiet-art" aria-hidden="true">
          <LightField stage={nav.findIndex(item => item.id === section) + 1} />
        </div>
        {section === 'home' ? (
          <h1 className="sr-only">Harry Webb</h1>
        ) : (
          <div className="quiet-content">
            {section === 'about' ? <About /> : section === 'work' ? <Work /> : <Projects />}
          </div>
        )}
      </main>
    </div>
  );
}
