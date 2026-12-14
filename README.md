# Harry Webb — interactive portfolio

An Astro portfolio set in a procedural pixel city. The original dark, lime, framed-menu design is retained, with a stage-selection menu and a shared game interface.

## Development

```sh
npm install
npx astro dev --background
npx astro dev status
npx astro dev logs
npx astro dev stop
npm run build
```

## Exploring

- Point at, focus, or tap a stage to navigate. On the title screen, ↑ / ↓ select and Enter opens the selected stage. Home / End work while inside the menu.
- On inner pages, Menu or Escape opens the pause/fast-travel dialog. Escape, Resume, or the backdrop closes it. Native dialogs keep focus inside the overlay and restore it on close.
- The dock records stages explored during the current browser session. Next stage links form a complete loop through the portfolio.
- Select a project to inspect its artwork; close with Escape or the close button. Live project URLs have not been supplied, so inspection does not invent destinations.
- UI sounds are off by default. The sound button saves an opt-in preference locally; tones are synthesized, with no downloaded audio.
- Motion follows the visitor’s reduced-motion preference. All navigation uses real links and works without JavaScript.

## Structure

`src/pages/[...section].astro` generates the four real routes. Astro’s ClientRouter handles navigation, history, prefetching, titles, and route announcements. The city is a persisted React island, so its canvas continues between pages. About and Work render as static HTML; React hydrates the menu, HUD, and project inspector only where needed.

`src/components/portfolio/page-motion.ts` owns GSAP page entrances and ScrollTrigger effects. It animates static content and cleans up before Astro swaps pages. Interactive islands own their GSAP effects after React hydrates. CSS view transitions add a brief stage reveal; menu selection uses a responsive sliding highlight, with GSAP entrance and destination-preview animation.

Content lives in `src/data/site.ts`; styling lives in `src/styles/global.css`.

## Design references

These informed the interaction language, rather than supplying copied assets:

- [Persona 5 interface design](https://www.siliconera.com/atlus-reveals-design-secrets-behind---persona-5s-distinctive-ui/): expressive selection and motion as part of the visual identity.
- [Metroid Prime Remastered menus, by UI artist Jon Wofford](https://waffledoodle.artstation.com/projects/04A83Y?album_id=1315876): a consistent interface connecting navigation with the world.
- [Metroid Prime Hunters manual](https://metroiddatabase.com/wp-content/uploads/Metroid-Prime-Hunters/mph_manual.pdf): clear mission selection and control prompts.
- [Astro view transitions](https://docs.astro.build/en/guides/view-transitions/): persisted islands and page lifecycle events.
