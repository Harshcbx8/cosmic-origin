# Cosmic Origin — Living Knowledge Base

> **Purpose:** Single source of truth for architecture, eras, assets, logic, and each future improvement.  
> **Rule:** After every meaningful change, update the matching section + append **Changelog**.  
> **Baseline date:** 2026-08-09  
> **Stack:** Vite 7 · three@0.178 · gsap@3.13 · lenis@1.3 · `package.json` v2.0.0  
> **Deploy base:** `vite.config.js` → `base: '/Harsh-s-Portfolio/'`

---

## How to maintain this doc

1. Change code → update the era / module section that moved.
2. Append one Changelog row: date · era/id · what · why · files touched.
3. If `eras.range`, `computeSegmentState`, or `KEYFRAMES` drift, fix **Triple clock** section same day.
4. Prefer this file over stale `README.md` / moodboard chapter maps when they conflict.

**Related (research only, partly drift):** `docs/scroll-as-timeline-moodboard.md`  
**Asset credits:** `CREDITS.md`, `public/CREDITS.md`

---

## One-line architecture

```
scroll (#scroll-root 2700vh desktop / 2340vh mobile)
  → Lenis (smooth)
  → GSAP ScrollTrigger scrub → t ∈ [0, 1]
  → CameraPath.apply(t)          // KEYFRAMES
  → MissionScene.setProgress(t)
  → computeSegmentState(t)       // blend weights
  → MissionScene.applySegmentState(state)
  → Hud + Chapters (+ ProjectPanel on pick)
  → RAF MissionScene.update()    // idle spin + bloom render
```

**Metaphor (shipped):** cosmogenesis loop — Home → Well → Bang → Collect → Galaxy → Sun → Worlds → Wormhole → Orbit → Home return.

**Alias note:** `starCollapse` === `starCollect` (dust coalesce). It is **not** `galaxyForm` (spiral morph).

---

## A. Project structure

| Path | Role |
|------|------|
| `index.html` | Shell: `#webgl`, `#bang-flash`, `#mission-hud`, `#scroll-root` (9 chapters), `#project-panel`, module entry `/src/main.js` |
| `src/main.js` | Bootstrap: content bind, Lenis + scrub, pointer/wheel interact, reduced-motion fork |
| `src/experience/Scene.js` | `MissionScene` — god-module (~2708 lines) |
| `src/experience/CameraPath.js` | Scroll-linked camera keyframes |
| `src/experience/Segments.js` | `t` → blend state + active era |
| `src/experience/assets.js` | Path catalogs, procedural textures, ISS resolve, loaders |
| `src/experience/BlackHole.js` | Custom GLSL disc + void (Sketchfab GLB not used for look) |
| `src/experience/GalaxyForm.js` | Bang → spiral particle morph |
| `src/experience/OceanScene.js` | **Wormhole** tube (legacy name “ocean”) |
| `src/data/portfolio.js` | Content + `eras` + `hudChips` |
| `src/ui/Hud.js` | Phase chips + `T+` meter |
| `src/ui/Chapters.js` | Section `.is-active` crossfade |
| `src/ui/ProjectPanel.js` | Planet click project brief |
| `src/styles/mission.css` | Mission HUD visual system |
| `public/assets/` | Runtime textures, GLBs, hire/contact HTML, icons, images |
| `legacy/` | Old static portfolio — **not** bootstrapped by Vite app |
| `vite.config.js` | `base`, `outDir: dist` |

**Scripts:** `npm run dev` · `build` · `preview`

**Legacy vs new:** Deleted root `script.js` / `style.css` / `assets/` live under `legacy/`. Live site serves static files from `public/` via `import.meta.env.BASE_URL`.

---

## B. App bootstrap

### Entry

1. Browser loads `index.html`
2. `<script type="module" src="/src/main.js">`
3. `prefers-reduced-motion: reduce` → `bootReduced()` else `bootMission()`

### `bootReduced()`

- No WebGL (canvas hidden)
- All chapter sections `.is-active`
- HUD chips still jump via `scrollIntoView`
- `#reduced-fallback` shown

### `bootMission()`

1. `bindContent()` — fills DOM from `portfolio.js` (`#sun-bio`, `#home-bio`, year chips, achievements, skill groups, CTAs, socials, bang preview CTAs)
2. `new MissionScene(canvas)` — builds world + async loads
3. `new CameraPath(scene)`
4. `new Chapters(scrollRoot)`, `new ProjectPanel(...)`, `new Hud(...)`
5. Lenis `{ duration: 1.1, smoothWheel, touchMultiplier: 1.2 }` → `ScrollTrigger.update` on scroll; `gsap.ticker` drives Lenis RAF
6. Single scrub: `gsap.to(progressState, { t: 1, ease: 'none', scrollTrigger: { trigger: #scroll-root, start/end: top→bottom, scrub: true } })`
7. `onUpdate` → `applyProgress(t)`:
   - `cameraPath.apply(t)`
   - `scene.setProgress(t)`
   - `state = computeSegmentState(t)` → `scene.applySegmentState(state)`
   - `getActiveChapter(t)` → chapters + HUD
   - `#bang-flash` opacity from `state.bangFlash * 0.85`
8. RAF: `scene.update()` every frame
9. Pointer / wheel / click handlers for space nav, home drag, planet/skill pick

### DOM anchors

| Selector | Role |
|----------|------|
| `#webgl` | Fixed WebGL canvas |
| `#scroll-root` | Tall scroll strip **`2700vh`** desktop / **`2340vh`** mobile |
| `#mission-hud` | Brand + phase chips + progress |
| `#bang-flash` | DOM full-screen flash overlay |
| `#project-panel` | Project brief slide-over |
| `[data-chapter]` | Nine chapter overlays |

**Pointer model:** `#scroll-root` uses `pointer-events: none` so canvas gets picks; HUD / panel stay clickable.

---

## C. Scroll / timeline / camera

### Progress `t`

- Document scroll height of `#scroll-root` mapped **0 → 1** by ScrollTrigger scrub.
- Forward = cosmogenesis forward. Backward = rewind. Same path (scrub is bidirectional).

### Triple clock (keep in sync)

Three parallel time systems — easy to desync:

| System | File | Job |
|--------|------|-----|
| Discrete eras / UI | `portfolio.js` → `eras[].range` | Active chapter id, HUD chip, jump targets |
| Blend weights | `Segments.js` → `computeSegmentState` | Visibility, suck, scale, flash, reveals |
| Camera | `CameraPath.js` → `KEYFRAMES` | Position + lookAt storyboard |

**Chapter jump:** HUD chip → `scrollToChapter` = midpoint of era `range` × max scroll via Lenis.

### `Segments.js` helpers

- `localProgress(t, [start, end])` — 0→1 inside range
- `windowed(t, enter, full, exitEnd, exitStart=full)` — ramp up / hold / ramp down
- `getActiveEra(t)` / `getActiveChapter(t)` — last era with `range[0] <= t`

### Blend windows (`computeSegmentState`)

| Weight | Window / rule |
|--------|----------------|
| `opening` | `1` until `t≈0.06`, fade `0.06–0.1`, then `0` |
| `gravityPull` | window `0.08 → 0.12 → 0.22`, exitStart `0.18` |
| `bang` | local `[0.18, 0.26]` |
| `bangFlash` | sin curve while `t ∈ [0.18, 0.26]` |
| `starCollect` / `starCollapse` | `0.26 → 0.29 → 0.36`, exitStart `0.34` (**alias pair; ≠ `galaxyForm`**) |
| `galaxyForm` | `0.34 → 0.38 → 0.52`, exitStart `0.46` |
| `galaxyDive` | `0.46 → 0.5 → 0.58`, exitStart `0.54` |
| `sunEra` | `0.48 → 0.52 → 0.64`, exitStart `0.6` |
| `worlds` | `0.6 → 0.64 → 0.74`, exitStart `0.7` |
| `ocean` | `0.7 → 0.74 → 0.82`, exitStart `0.79` |
| `orbit` | `0.82 → 0.85 → 0.94`, exitStart `0.9` |
| `homeReturn` | local `[0.9, 1.0]` |

**Derived highlights:**

- `sunScale` — max of opening / dive / sunEra / homeReturn, muted by gravity + ocean + galaxyForm
- `planetReveal` — opening + sunEra + worlds (muted by gravity/ocean)
- `stationVisible` — opening / orbit / homeReturn, muted by gravity
- `constellationScale` / `asteroidBelt` — orbit, fade on homeReturn
- `moonVisible` — opening / homeReturn, mute on gravity
- `homeInteractive` — off (scroll-only camera)
- `cityReveal` / `surfaceReveal` — **always `0`** (dead path)
- `starCollapse` — **export alias of `starCollect`**; do not confuse with `galaxyForm`

### Camera keyframes (narrative tags)

| `t` | Beat | Pos gist | Look gist |
|-----|------|----------|-----------|
| 0.0–0.08 | ORIGIN | left-biased Earth frame | Earth mid-right |
| 0.08–0.18 | WELL | approach hole | hole look |
| 0.18–0.26 | BANG | pull back | flash expand |
| 0.26–0.36 | COLLECT | lingering field | soft gather |
| 0.36–0.48 | GALAXY FORMS | wide pullout | disk center |
| 0.46–0.58 | DIVE | fly disk toward arm star | newborn sun |
| 0.48–0.60 | SUN | helio frame | `homeHelio` |
| 0.60–0.70 | WORLDS | orbit solar | planets |
| 0.70–0.82 | WORMHOLE | mouth → throat → exit | long `-z` |
| 0.82–0.90 | ORBIT | station framing | craft |
| 0.90–1.0 | HOME RETURN | Earth approach | home look |

Sampling: neighbor lerp + smoothstep ease. Explore offsets (`spaceNav` dolly/pan) layered inside `MissionScene.setCamera` when home/origin allow.

---

## D. Eras / chapters (canonical order)

Source of truth: `eras` in `src/data/portfolio.js` + matching `data-chapter` in `index.html`.

| # | `id` | `t` range | Phase | HUD chip | DOM overlay | 3D beat | Extra UI / interact |
|---|------|-----------|-------|----------|-------------|---------|---------------------|
| 1 | `origin` | `[0.0, 0.08]` | HOME | HOME | Hero CDR name, begin | Earth `(3.2,0.05,0)`, Moon; Sun `homeOpen≈(28,1.5,-10)` right peek; ISS/craft; rails muted; near neighbors culled | Scroll only |
| 2 | `well` | `[0.08, 0.18]` | WELL | WELL | “Everything Falls” | Black hole grows; gravity sucks bodies/stars | |
| 3 | `bang` | `[0.18, 0.26]` | BANG | BANG | Big Bang + CTA preview | Collapse flash, bang particles, CMB/shell, DOM flash | CTAs sync `contact` |
| 4 | `collect` | `[0.26, 0.36]` | COLLECT | **BANG** | Matter gathers | Soft afterglow + `starCollect`/`starCollapse` (≠ galaxyForm) | |
| 5 | `stars` | `[0.36, 0.48]` | STARS | **BANG** | Spiral Birth + year chips | `formingGalaxy` disc+arms; dive starts | `#year-chips` |
| 6 | `sun` | `[0.48, 0.6]` | SUN | SUN | The Sun + bio | Arm-birth → `homeHelio(0,1.2,0)`; Earth 1 AU | Resume; `#sun-bio` |
| 7 | `worlds` | `[0.6, 0.7]` | WORLDS | WORLDS | Solar System | Helio planets + orbits; Earth 1 AU | Click planet → panel |
| 8 | `ocean` | `[0.7, 0.82]` | WORMHOLE | GATE | Universe Gate + achievements | Muted wormhole tube (`OceanScene`) | Achievements list |
| 9 | `orbit` | `[0.82, 0.9]` | ORBIT | ORBIT | Orbital Systems | ISS/craft, Bennu belt, skills | Skill pick |
| 10 | `home` | `[0.9, 1.0]` | HOME | HOME | Home Base + bio/CTAs | Mirror open: sun `homeReturn≈(26,1.6,-8)`, Earth 1.15, rails off | Contact CTAs |

### `hudChips` (7 chips → 10 eras)

```
HOME  → origin, home
WELL  → well
BANG  → bang, collect, stars
SUN   → sun
WORLDS→ worlds
GATE  → ocean
ORBIT → orbit
```

---

## E. Core modules

### `MissionScene` (`Scene.js`) — region map

| Approx lines | Region | Responsibility |
|--------------|--------|----------------|
| 34–122 | ctor | Renderer (ACES), bloom composer, camera, build subsystems, kick async load |
| 124–134 | `_buildComposer` | EffectComposer + UnrealBloomPass |
| 136–160 | lights / milky | Amb + dir + hemi; sky sphere radius ~220 |
| 162–~580 | backdrop | Starfield, distant/deep/hero galaxies, multiverse portals, nebulae (mobile particle cuts) |
| 583–714 | Earth / Sun | Earth + Moon; Sun layouts: `homeOpen≈(28,1.5,-10)` · `homeHelio(0,1.2,0)` · `homeReturn≈(26,1.6,-8)`; arm birth `(5,1.4,-1.5)` |
| 715–~900 | station / sat / planets | Placeholder then GLB; project planets |
| 915–~1066 | debris / Bennu / constellation | Asteroids; skills from `skills[]` |
| 1068–1144 | ocean / BH / bang / formingGalaxy / city | Story FX; `_buildCity` empty stub |
| 1146–1571 | loaders | `_loadTexturesAndModels`, `_ensureEraAssets` / `_loadEra*` lazy NASA packs by `t` |
| 1573–1778 | camera + space nav | Dolly/pan, Earth/Moon clip push, gesture APIs |
| 1778 | `setPlanetFocus` | **Empty stub** |
| 1780–2336 | `applySegmentState` | Story brain: visibility, suck, bang, galaxy, bloom |
| 2338–2524 | pick / drag / skill | Raycast interact |
| 2526–2706 | resize / `update` / `dispose` | Idle anim + `composer.render()` |

**Public API used by `main.js`:** `setCamera`, `setProgress`, `applySegmentState`, `pick`, `highlightSkill`, `setPlanetFocus`, home/nav methods, `update`, `canSpaceNavigate`, `_homeInteractive`, `_drag`, `_spaceNavigating`, `_spacePan`.

### Other experience modules

| File | Class / export | Notes |
|------|----------------|-------|
| `CameraPath.js` | `CameraPath`, `KEYFRAMES` | Scrub camera only |
| `Segments.js` | `computeSegmentState`, etc. | Blend math |
| `assets.js` | `TEXTURES`, `ERA_TEXTURES`, `MODELS`, helpers | Paths + procedural canvases |
| `BlackHole.js` | MotionArray MP4 VideoTexture | Scroll-scrub `currentTime`; pull 0→1 = start→end zoom; scroll up → start |
| `GalaxyForm.js` | spiral points (~12k/36k) + photo disc | Prefer discMap; arms fade on dive; `branches=4` |
| `OceanScene.js` | `createOceanScene` / `updateOcean` / … | Muted teal→indigo→warm-tan tube; fewer throat rings; soft-mapped mouth galaxies |
| `SpaceBackdrop.js` | `createSpaceBackdrop` | Persistent deep sky: NASA equirect + dust, multi-shell stars, galaxies, nebula stacks, far rocks; `applyCosmosState` / `applyMaps` / `update` |

Ctor wires via `MissionScene._initSpaceBackdrop()` — ambient builders removed from Scene.

---

## F. Data (`portfolio.js`)

| Export | Feeds |
|--------|-------|
| `profile` | bio, resume, location → sun + home DOM |
| `timeline` | `#year-chips` (stars chapter) |
| `projects` (5) | planet labels/colors + `ProjectPanel` |
| `skills` (16) | 3D constellation nodes |
| `skillGroups` | Orbit chapter DOM grid |
| `achievements` | Ocean chapter list |
| `social` / `contact` | Home + bang CTAs → `assets/html/hire.html`, `contactme.html` |
| `eras` | Ranges + titles (canonical timeline) |
| `hudChips` | Phase chip strip |
| `chapters` | alias of `eras` |

**Project IDs:** `findit`, `visual-ai`, `cadv`, `sih`, `sports`  
**Planet textures cycle:** `PROJECT_TEXTURE_KEYS = ['mars','jupiter','mercury','venus','saturn']`

---

## G. Assets

Paths use `import.meta.env.BASE_URL` → e.g. `/Harsh-s-Portfolio/assets/...`.

### Deep sky (`SPACE_TEXTURES`) — always-on backdrop

| Key | File | Role |
|-----|------|------|
| `milkyWay` | `textures/space/nasa_starmap_4k.jpg` | NASA SVS 3895 celestial 4K equirect on sky sphere |
| `galacticBand` | `textures/space/nasa_starmap_g4k.jpg` | Galactic-coord map; additive dust sphere (tilted band) |
| `spark` | `textures/space/spark1.png` | Bright near-star Points map |
| `cloud` | `textures/space/cloud.png` | Nebula fill before NASA stills |

Fallback sky if 4K missing: `TEXTURES.milkyWay` (`2k_stars_milky_way.jpg`).

### Layer rules (WELL/BANG)

- **Far (persist):** sky, dust, `starsOuter` / `starsMid`, `starDust`, deep/mid galaxies, hero galaxy, nebula stacks, `farRocks` — opacity floor ~0.88; never gravity targets; never hard-hide on pull.
- **Near (story):** `stars` near shell + sparkles (silhouette push / soft dim); Earth/Sun/planets/station/solar debris still suck into well.

### Core textures (`TEXTURES`)

Planets under `public/assets/textures/planets/`.  
Space sprites: `cloud.png`, `spark1.png`, `lensflare0.png`, `lensflare3.png`.  
**Declared unused:** `waterNormals` (old Water.js era).  
**Missing on disk:** `cityNight` → `assets/textures/earth/city_night.jpg` (city path abandoned).

### Era packs (`ERA_TEXTURES`) — lazy by `t`

- **bh:** `MODELS.blackHole` GLB only (NASA stills/videos removed)
- **bang:** bigbang_print, cmb_wmap
- **galaxies:** andromeda, whirlpool, sombrero, ngc1300, ngc4414, whirlpool_core → soft maps via `backdrop.applyMaps`
- **nebulae:** pillars, eagle, orion → parallax stacks at boot (`_loadEraNebulaeHome`)

### Models (`MODELS`)

| Key | File | Use |
|-----|------|-----|
| `iss` | `iss-b.glb` | Mid ISS |
| `issFull` | `iss-full.glb` | Desktop full (unless `localStorage cosmic-iss-full=0` or mobile) |
| `bennu` | `bennu.glb` | Solar belt clones + far-field flecks (`attachFarRocks`) |
| `hubble` / `jwst` / `cubesat` | `craft/*.glb` | Home craft lazy load |
| `blackHole` | `blackhole/blackhole.glb` | Loaded / ignored for final look |

Also on disk: `iss.glb` (not keyed). Portfolio marketing images under `public/assets/images/` — **not** wired into Three scene.

### Procedural (in `assets.js`)

`createGlowTexture`, `createGalaxySpriteTexture`, `createHeroGalaxyTexture`, soft crop helpers, `loadTexture`, `resolveIssModel`.

---

## H. UI layer

| Module | Behavior |
|--------|----------|
| `Hud` | Builds buttons from `hudChips`; `setProgress` fills bar, `T+0.xx`, active chip by era `.chip` |
| `Chapters` | Toggles `.is-active` on `[data-chapter=id]` (opacity crossfade) |
| `ProjectPanel` | Title / short / tech / github / live from `projects`; close |
| `mission.css` | CSS vars navy/cyan/amber; fonts **Syne / IBM Plex Mono / Share Tech Mono**; fixed HUD; **2700vh** / mobile **2340vh**; panel slide; reduced-motion; body hooks `is-space-navigating`, `is-home-interactive`, `is-origin-home` |

Hire/contact pages: static HTML under `public/assets/html/` (legacy copies) — outside Three mission.

---

## I. Design intent / docs drift

### Moodboard intent (`docs/scroll-as-timeline-moodboard.md`)

- Tier-S refs: ÆTHER, Flight 12, OMEGA Clearspace, Apple scrub, ZERO
- Locked metaphor originally: **Mission Timeline**
- Early map: Launch → Orbit → Planets → Constellation → Signal
- Stack matches shipped (Vite/Three/GSAP/Lenis)
- Optional still open: audio, hold-gates, Draco/KTX2

### Shipped drift

Story became **cosmogenesis loop** (Home suck → Bang → rebuild → wormhole → Orbit → Home).  
`OceanScene` = wormhole, **not** water planet. README era table **stale** vs live `eras`.

---

## J. Known pain / incomplete (improvement backlog)

Use as seed list; tick/resolve in Changelog when fixed.

1. **Docs drift** — README + moodboard chapter maps ≠ live `eras` / wormhole.
2. **`Scene.js` still large** — ambient moved to `SpaceBackdrop.js`; story FX still in Scene.
3. **Triple clock desync risk** — `eras.range` vs blend windows vs `KEYFRAMES`.
4. **Stars HUD** — era `stars` shares chip `BANG`; id vs chip confusing.
5. **Empty stubs** — `setPlanetFocus()`, city/surface always off; unused waterNormals / cityNight; black hole GLB unused for look.
6. **Perf** — multi-shell stars + bloom; mobile cuts exist; no Draco/KTX2 yet.
7. **Lazy-load races** — scrub back/forward can flash missing maps briefly.
8. **Interact vs scrub** — Lenis pause on drag/pan; edge cases if flags stick.
9. **Planet focus no-op** — panel opens, camera focus tween missing.
10. **Achievements** — HTML in ocean era only; not tied to wormhole exit event.
11. **ISS localStorage docs** — wording mismatch vs `resolveIssModel` (`'0'` forces mid; full default desktop).
12. **Legacy forms** — hire/contact static, not mission-integrated.
13. **No audio** — moodboard phase-2 still open.
14. **Reduced motion** — loses scrub story; no alternate 3D stills.
15. ~~Flat wallpaper-only sky~~ — **addressed 2026-08-09** via SpaceBackdrop + NASA SVS maps + far persist.

---

## Interaction reference (`main.js`)

| Input | Condition | Effect |
|-------|-----------|--------|
| Scroll | always | Drive `t` / camera storyboard |
| Click planet | `t ∈ [0.58, 0.7]` | Open project panel |
| Click skill | `t ∈ [0.8, 0.9]` | Highlight + `#skill-readout` |
| Click after `t ≥ 0.9` | — | Planet/skill pick ignored |

**Removed (2026-08-09):** free explore — body drag/rotate, wheel/pinch zoom, two-finger pan, Alt/right-drag pan.

---

## Era deep cards (edit when polishing)

Copy pattern when updating an era:

```markdown
### ERA: <id>  |  t=[a,b]  |  Status: baseline | polished
- Story beat:
- DOM:
- 3D objects:
- Camera keyframes involved:
- Segment weights involved:
- Interact:
- Known issues:
- Last change:
```

### ERA: origin | t=[0.0, 0.08] | Status: polished

- Story: Home system before well — brand hero next to Earth.
- DOM: `data-chapter="origin"` — CDR name, scroll hint.
- 3D: Close Earth; distant sun right peek `homeOpen≈(28,1.5,-10)`; neighbor planets on AU rings **around far sun** (culled near Earth); orbit rails muted.
- Camera: closer to Earth `z≈7–8.5`.
- Weights: `opening`, `planetReveal` (opening boost), `moonVisible`, `stationVisible`.
- Interact: scroll only.
- Last change: 2026-08-09 — Full Cosmic Journey remaster (2700vh clock).

### ERA: well | t=[0.08, 0.18] | Status: remastered

- Story: Gravity well opens; everything falls.
- DOM: “Everything Falls”.
- 3D: MotionArray Interstellar BH plate (`interstellar_bh_720p.mp4`) — scroll-scrub frame-by-frame; mild group scale on pull.
- Camera: approach hole.
- Weights: `gravityPull` peaks; `opening` dies ~0.1.
- Interact: none special.
- Last change: 2026-08-20 — Interstellar-style shader BH (GLB look retired).

### ERA: bang | t=[0.18, 0.26] | Status: remastered

- Story: Singularity collapse → creation flash (softer).
- DOM: bang copy + CTA preview; `#bang-flash`.
- 3D: bang particles / CMB shell; well collapse.
- Camera: pullback around flash.
- Weights: `bang`, `bangFlash` on `[0.18, 0.26]`.
- Interact: CTA links.
- Last change: 2026-08-09 — softer bang / shortened flash window.

### ERA: collect | t=[0.26, 0.36] | Status: polished

- Story: Afterglow dust coalesces — structure forms (new dedicated beat).
- DOM: collect / matter-gathers copy when present.
- 3D: Quiet field; `starCollect` / `starCollapse` weights drive soft gather (alias pair).
- Camera: lingering post-bang.
- Weights: `starCollect` === `starCollapse` — **not** `galaxyForm`.
- Interact: none.
- Last change: 2026-08-09 — new collect era in remapped t.

### ERA: stars | t=[0.36, 0.48] | Status: remastered

- Story: Dust → spiral; dive toward newborn arm star.
- DOM: year chips timeline.
- 3D: `GalaxyForm` photo disc + 4 arms; hold spiral then dive-fade arms, soft disc.
- Camera: form + dive.
- Weights: `galaxyForm`, `galaxyDive`.
- Interact: none.
- Issues: shares HUD chip BANG with bang/collect.
- Last change: 2026-08-09 — disc-prefer galaxy + dive hold.

### ERA: sun | t=[0.48, 0.6] | Status: polished

- Story: Ignition — builder bio; heliocentric system arrives.
- DOM: sun bio + resume.
- 3D: sun arm offset `(5,1.4,-1.5)` → `homeHelio(0,1.2,0)` (arm star, not SMBH); Earth tiny on 1 AU; orbit rails on.
- Camera: wide look at center `[0,1.2,0]`.
- Weights: `sunEra`, `sunScale`, `helio` branch.
- Interact: resume link.
- Last change: 2026-08-09 — arm-birth → helio story.

### ERA: worlds | t=[0.6, 0.7] | Status: polished

- Story: Project planets orbit centered sun on nested AU.
- DOM: worlds copy.
- 3D: 5 planets + moons + rings; Earth on 1 AU rail; labels on.
- Camera: arc around helio center.
- Weights: `worlds` / `planetReveal` / `sunEra`.
- Interact: click → panel; focus stub.
- Last change: 2026-08-09 — heliocentric worlds (unchanged ranges).

### ERA: ocean (GATE / wormhole) | t=[0.7, 0.82] | Status: remastered

- Story: Pass throat into other universe.
- DOM: achievements list.
- 3D: muted teal/indigo/warm-tan wormhole; fewer throat rings; soft-mapped mouth galaxies.
- Camera: fly-through.
- Weights: `ocean` (+ legacy `floodSurge` / `evolutionBloom` names).
- Interact: achievement links only.
- Last change: 2026-08-09 — softer wormhole.

### ERA: orbit | t=[0.82, 0.9] | Status: polished

- Story: Space Age — ISS, belt, skills.
- DOM: skill groups grid + readout.
- 3D: ISS/craft (orbit window only + open/home), Bennu clones, constellation; belt on.
- Camera: station framing.
- Weights: `orbit`, `asteroidBelt`, `constellationScale`, `stationVisible`.
- Interact: skill pick.
- Last change: 2026-08-09 — craft gated to open/orbit/home.

### ERA: home | t=[0.9, 1.0] | Status: polished

- Story: Earth · Delhi — contact close.
- DOM: bio, location, CTAs, socials.
- 3D: Mirror open solar — sun `homeReturn≈(26,1.6,-8)`, Earth scale 1.15, rails off, near neighbors culled.
- Camera: Earth approach.
- Weights: `homeReturn`, `beaconPulse`.
- Interact: CTAs / scroll; free drag disabled.
- Last change: 2026-08-09 — home mirrors open layout.

---

## Changelog

| Date | Scope | What | Why | Files |
|------|-------|------|-----|-------|
| 2026-08-20 | well / BH | Local MotionArray MP4 scrub: pull→`currentTime`; scroll up returns frame 0; credits + docs | User wants cinematic zoom tied to scroll | `BlackHole.js`, `Scene.js`, `assets.js`, `CREDITS.md`, `interstellar_bh_720p.mp4` |
| 2026-08-20 | well / BH | Raymarched Interstellar-style BH (lensed arcs, temp colors); drop yellow GLB look; grow ~1.15→4 on WELL scroll | Match science refs; yellow sphere+ring wrong | `BlackHole.js`, `Scene.js`, `CREDITS.md` |
| 2026-08-20 | well / BH | Switch WELL to Sketchfab `blackhole.glb`; delete `textures/blackhole/*`; drop NASA still/video path | User wants real 3D model, not image plate | `BlackHole.js`, `Scene.js`, `assets.js`, `CREDITS.md` |
| 2026-08-09 | Full Cosmic Journey remaster | 2700vh scroll, collect era, clean space, helio story, BH video, softer bang/wormhole; disc galaxy + arm→helio sun; craft windows; docs sync | Readable full cosmogenesis film | `mission.css`, `Segments.js`, `CameraPath.js`, `Scene.js`, `GalaxyForm.js`, `OceanScene.js`, `BlackHole.js`, `SpaceBackdrop.js`, `portfolio.js`, `docs/cosmic-origin-knowledge.md` |
| 2026-08-09 | helio story | True layout beat: open/return sun-right + Earth hero; mid sun centered + AU orbits; export `sunEra`; Earth 1 AU mid; mute open orbit rails | Fix overlapping sun/planets; match real solar-system story | `Scene.js`, `Segments.js`, `CameraPath.js` |
| 2026-08-09 | origin | Opening solar system: bigger white–orange sun peek 10–15% right; neighbor planets + Earth orbit path; closer Earth camera | Real heliocentric framing at T=0 | `Scene.js`, `Segments.js`, `CameraPath.js` |
| 2026-08-09 | interact | Disable free explore: no body drag, zoom, pan; scroll camera only; keep planet/skill clicks | Default posed story | `main.js`, `Scene.js`, `Segments.js` |
| 2026-08-09 | origin / sun | Clean space sun: white limb corona, kill yellow fog bloom; homeOpen x=14.6 ~15% peek; opening bloom threshold ↑ | Realistic from-space photosphere | `Scene.js` |
| 2026-08-09 | space polish | Cut galaxy stickers: few tiny distant discs, hero scales ~20, kill multiverse clutter, dim dust/nebulae | Clean minimal void + pin stars | `SpaceBackdrop.js` |
| 2026-08-09 | space / all eras | Persistent SpaceBackdrop: NASA SVS 4K sky + galactic dust, multi-shell stars, nebula stacks, far Bennu; far field stays through WELL/BANG | Realistic depth cosmos behind all story objects | `SpaceBackdrop.js`, `Scene.js`, `assets.js`, `CREDITS.md`, textures `nasa_starmap_*.jpg` |
| 2026-08-09 | docs | Baseline living knowledge (sections A–J + era cards) | Lock context before step-by-step era polish | `docs/cosmic-origin-knowledge.md` |

---

## Working agreement (with Harsh)

1. Improve **one era (or one foundation theme) at a time**.
2. Before code: skim that era card + Triple clock + related Scene region.
3. After code: update era card Status / Last change + Changelog row.
4. Prefer smallest correct diff; no drive-by refactors outside the chosen era unless foundation sync requires it.
