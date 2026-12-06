# Harsh Gupta — Cosmic Origin Portfolio

Scroll-driven **cosmogenesis** portfolio: scroll advances cosmic time (void → bang → sun → worlds → ocean → orbit → Earth/Delhi); reverse scroll rewinds. Built with Vite, Three.js, GSAP ScrollTrigger, and Lenis.

## Eras

| Progress | Chip | Cosmic beat | Portfolio content |
|----------|------|-------------|-------------------|
| 0.00–0.14 | VOID | Void + singularity well | Brand / begin mission |
| 0.14–0.32 | BANG | Big bang + star collapse | CTA preview + education years |
| 0.32–0.40 | SUN | Giant sun ignition | About + resume |
| 0.40–0.55 | WORLDS | Textured planets | Projects (click a world) |
| 0.55–0.68 | OCEAN | Ocean dive / flood / evolution | Achievements |
| 0.68–0.82 | ORBIT | ISS + Bennu belt + skill network | Skills |
| 0.82–1.00 | HOME | Earth approach → surface / sky | Full about + social + hire CTAs |

## Develop

```bash
npm install
npm run dev
```

Open the local URL Vite prints (base path `/Harsh-s-Portfolio/`).

Optional: set `localStorage.setItem('cosmic-iss-full','1')` then reload to load the larger NASA ISS model (`iss-full.glb`).

## Build

```bash
npm run build
npm run preview
```

Output lands in `dist/`. GitHub Pages should publish `dist` with base `/Harsh-s-Portfolio/`.

## Project layout

- `src/experience/` — Three.js scene, camera path, segments, black hole, ocean, surface landing
- `src/ui/` — HUD chips, chapter overlays, project panel
- `src/data/portfolio.js` — eras + portfolio content
- `public/assets/` — textures, models, hire/contact HTML
- `legacy/` — archived static HTML/CSS/JS portfolio
- `docs/scroll-as-timeline-moodboard.md` — design research / moodboard

## Asset credits

| Element | Source | License / note |
|---------|--------|----------------|
| Earth, planets, Milky Way, sun maps | [Solar System Scope](https://www.solarsystemscope.com/textures/) | CC-BY 4.0 |
| Earth normal / specular / night | three.js examples + Solar System Scope night map | Surface + city-lights approach |
| ISS (`iss-b.glb`, `iss-full.glb`) | [NASA 3D Resources](https://nasa3d.arc.nasa.gov/) — International Space Station | Public domain (NASA) |
| Asteroid belt (`bennu.glb`) | [NASA Science — Bennu 3D model](https://science.nasa.gov/resource/bennu-3d-model/) | Public domain (NASA) |
| Ocean water + sky | three.js examples (`Water.js`, `Sky.js`, `waternormals.jpg`) | three.js examples / `webgl_shaders_ocean` |
| Lens flare / nebula sprites | three.js examples (`lensflare0.png`, `cloud.png`, `spark1.png`) | three.js examples |
| Night city ground | Procedural canvas texture (this project) | — |
| Black hole (lensed accretion disk) | Custom GLSL inspired by open Schwarzschild WebGL sims ([GodlyDonuts](https://github.com/GodlyDonuts/ThreeJSBlackHoleSimulation), [EnigmaK9](https://github.com/EnigmaK9/black-hole-sim)) | Procedural / MIT-style research demos |

## Accessibility

If `prefers-reduced-motion: reduce` is set, the scrubbed 3D timeline is disabled and era sections stack as a normal readable page. Mobile uses lower particle counts and a lighter Water resolution.
