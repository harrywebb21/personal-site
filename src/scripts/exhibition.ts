import { mountCollector } from './collector';
import { glassPortrait } from './glassPortrait';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
const main = document.querySelector('main')!;
mountCollector(main.querySelector<HTMLElement>('.card-space')!);
void glassPortrait(main.querySelector<HTMLElement>('.portrait')!).catch(console.warn);
const gallery = document.querySelector<HTMLElement>('#projects')!;
const media = gsap.matchMedia();
media.add('(prefers-reduced-motion: no-preference)', () => {
  gsap.from('.portrait i', {
    rotationY: 88, yPercent: i => i%2 ? 70 : -70, opacity:0,
    stagger:{each:.045,from:'center'}, ease:'power2.out',
    scrollTrigger:{trigger:'.portrait',start:'top 98%',end:'center 57%',scrub:.5},
  });
  gsap.from('.copy',{y:90,opacity:0,scrollTrigger:{trigger:'.copy',start:'top 95%',end:'top 55%',scrub:.4}});
  document.querySelectorAll('#work article').forEach(job=>{
  gsap.from(job.querySelectorAll('h2 span'),{
    rotationX:-100,rotationZ:12,yPercent:130,opacity:0,transformOrigin:'50% 100%',
    stagger:.055,scrollTrigger:{trigger:job.querySelector('h2')!,start:'top 94%',end:'center 51%',scrub:.55},
  });
  gsap.from(job.querySelector('.details'),{clipPath:'inset(0 100% 0 0)',scrollTrigger:{trigger:job.querySelector('.details')!,start:'top 95%',end:'top 62%',scrub:.35}});
  });
});
media.add('(min-width:761px) and (min-height:541px) and (prefers-reduced-motion: no-preference)',()=>{
  gallery.classList.add('horizontal');
  const slides=gallery.querySelectorAll('.piece');
  const sequence=gsap.timeline({defaults:{ease:'none'},scrollTrigger:{
    trigger:gallery,start:'top top',end:'bottom bottom',scrub:.45,
  }});
  gallery.style.setProperty('--gallery-height',(100+120*(slides.length-1))+'svh');
  sequence.to('.track',{xPercent:-100*(slides.length-1),duration:slides.length-1},0);
  slides.forEach((slide,i)=>{
    const art=slide.querySelector('.art');
    if(i){
      sequence.fromTo(art,{rotationY:-60,scale:.62},{rotationY:0,scale:1,duration:.75},i-.8)
        .from(slide.querySelector('.caption'),{y:100,opacity:0,duration:.38},i-.42);
    }
    if(i<slides.length-1) sequence.fromTo(art,{rotationY:0,scale:1},{rotationY:55,scale:.68,duration:.72,immediateRender:false},i);
  });
  return ()=>gallery.classList.remove('horizontal');
});
media.add('(max-width:760px) and (prefers-reduced-motion: no-preference)',()=>{
  gallery.querySelectorAll('.piece').forEach(piece=>{
    gsap.from(piece.querySelector('img'),{clipPath:'inset(47% 0)',scale:.85,
      scrollTrigger:{trigger:piece,start:'top 90%',end:'top 15%',scrub:.35}});
  });
});
const slides = Array.from(gallery.querySelectorAll<HTMLElement>('.piece'));
const [previous, next] = gallery.querySelectorAll<HTMLButtonElement>('.controls button');
const meter = gallery.querySelector<HTMLElement>('.controls span')!;
const navigation = Array.from(main.querySelectorAll<HTMLAnchorElement>('nav a'));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let current = 0;

function showProject(index: number, smooth = false) {
  const slide = slides[index];
  if (!slide) return;
  const behavior = smooth && !reducedMotion.matches ? 'smooth' : 'instant';
  if (!gallery.classList.contains('horizontal')) {
    slide.scrollIntoView({behavior});
    return;
  }
  const distance = gallery.offsetHeight - innerHeight;
  window.scrollTo({top: gallery.offsetTop + distance * index / (slides.length - 1), behavior});
}

previous.onclick = () => showProject(current - 1, true);
next.onclick = () => showProject(current + 1, true);
gallery.addEventListener('focusin', event => {
  const target = event.target as HTMLElement;
  const slide = target.closest<HTMLElement>('.piece');
  if (slide && target.matches(':focus-visible')) showProject(slides.indexOf(slide));
});

for (const surface of main.querySelectorAll<HTMLElement>('.art')) {
  surface.onpointermove = event => {
    if (reducedMotion.matches) return;
    const bounds = surface.getBoundingClientRect();
    surface.style.setProperty('--shine-x', (event.clientX - bounds.left) + 'px');
    surface.style.setProperty('--shine-y', (event.clientY - bounds.top) + 'px');
  };
  surface.onpointerleave = () => surface.style.removeProperty('--shine-x');
}

function sync() {
  const y = window.scrollY;
  const progress = y / Math.max(1, document.documentElement.scrollHeight - innerHeight);
  main.dataset.depart = String(Math.min(1, y / innerHeight));
  main.dataset.travel = String(progress);
  gsap.set('nav i', {scaleX: progress});
  const position = (y - gallery.offsetTop) / Math.max(1, gallery.offsetHeight - innerHeight);
  const fraction = Math.max(0, Math.min(1, position));
  current = Math.round(fraction * (slides.length - 1));
  previous.disabled = current === 0;
  next.disabled = current === slides.length - 1;
  meter.style.setProperty('--filled', ((1 + fraction * (slides.length - 1)) / slides.length * 100) + '%');
  const active = navigation.filter(link =>
    document.querySelector<HTMLElement>(link.hash)!.offsetTop <= y + innerHeight * .4
  ).pop();
  for (const link of navigation) {
    if (link === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

window.addEventListener('scroll', sync, {passive:true});
window.addEventListener('resize', sync);
ScrollTrigger.refresh();
const entry = main.dataset.entry;
if (!location.hash && entry && entry !== 'home' && !scrollY) document.getElementById(entry)?.scrollIntoView();
const requested = new URLSearchParams(location.search).get('project');
if (requested && !location.hash) {
  const index = slides.findIndex(slide => slide.querySelector('a')?.pathname === '/projects/' + requested + '/');
  const restoreProject = () => {
    ScrollTrigger.refresh();
    showProject(index);
    ScrollTrigger.update();
    for (const trigger of ScrollTrigger.getAll()) trigger.getTween()?.progress(1);
  };
  if (document.readyState === 'complete') restoreProject();
  else window.addEventListener('pageshow', restoreProject, {once:true});
}
sync();
