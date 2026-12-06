# Scroll-as-Timeline Moodboard & Implementation Spec

Research deliverable for Harsh’s portfolio rebuild: **space/tech journey where scroll = time** (forward = future, back = past).

---

## 1. Tier S study notes (interaction beats)

### 1.1 ÆTHER — Birth of a Star

| | |
|---|---|
| **Live / source** | [Devpost](https://devpost.com/software/aether-birth-of-a-star) · [GitHub](https://github.com/Mateuszl28/-THER-Birth-of-a-Star) |
| **Core mechanic** | Scrollbar = **cosmic timeline**. One continuous shot; progress morphs ~46k GPU particles. |
| **Acts (scrubbed)** | Galaxy → collapsing core → supernova → protoplanetary disk / living system |
| **Bidirectional** | Yes — scroll back rewinds morph stages |
| **Extra interactions** | Mouse bends cosmos; click = shockwave + chime; click planets for lore; SOUND / TOUR / photo mode |
| **Stack cues** | Three.js, custom GLSL morph + curl noise, EffectComposer (bloom, god rays), Web Audio + FFT |
| **Steal for portfolio** | Continuous morph language; chapters as **era morphs**, not page jumps; clickable worlds = projects |

**Beat sheet**

1. Land in spiral galaxy (idle motion).
2. Scroll advances collapse — UI copy fades in/out per act.
3. Peak energy at supernova (visual climax).
4. Settle into explorable system (hand control back to user).

---

### 1.2 Flight 12 (Starship)

| | |
|---|---|
| **Live** | https://flight12.vercel.app |
| **Core mechanic** | Scrollbar = **flight clock**. Launch timeline scrubbed in real-time 3D. |
| **Phases labeled** | Launch → Ascent → Hot staging → Boostback → Flip → Entry → Landing / splashdown |
| **Bidirectional** | Yes — scrubbing rewinds/forwards the mission clock |
| **Extra interactions** | Dedicated orbit/inspect 3D view separate from scroll story; stats HUD overlays |
| **Stack cues** | Real-time WebGL glTF scene; scroll-bound camera + animation channels |
| **Steal for portfolio** | Explicit **mission-phase labels** on the scrubber; HUD metrics; alternate free-look mode |

**Beat sheet**

1. Hero title + vehicle at pad (progress ≈ 0).
2. Scroll lights engines / lifts off — copy and phase chips update.
3. Mid-scroll: stage separation, boostback, coast.
4. End: entry / landing — then optional “View in 3D” escape hatch.

---

### 1.3 OMEGA Clearspace

| | |
|---|---|
| **Live** | https://www.omegawatches.com/en-us/clearspace |
| **Case** | [Immersive Garden](https://immersive-g.com/projects/omega-clearspace/) · [WebGPU write-up](https://www.webgpu.com/showcase/omega-clearspace-orbital-debris-threejs/) |
| **Core mechanic** | Scroll-driven **orbital camera narrative** in LEO; debris + ClearSpace-1 capture craft |
| **Visual signature** | Textured ↔ wireframe transitions as engineering “reveal” |
| **Pacing** | Deliberate breathing room between beats; audio layers deepen with depth |
| **Stack cues** | Three.js, optimized models/textures, continuous camera path (not hard cuts) |
| **Steal for portfolio** | Wireframe reveal for “how I build”; orbital debris as **skills/tools**; calm pacing |

**Beat sheet**

1. Establish Earth / orbit emptiness.
2. Introduce debris field (problem / context).
3. Vessel enters; arms extend (capability).
4. Capture / mission payoff (proof).
5. Closing thesis without lecture.

---

### 1.4 Apple product scroll sequences (AirPods / Mac pattern)

| | |
|---|---|
| **Reference** | [CSS-Tricks breakdown](https://css-tricks.com/lets-make-one-of-those-fancy-scrolling-animations-used-on-apple-product-pages/) |
| **Core mechanic** | `canvas` flipbook: `scrollProgress → frameIndex`; **perfect bidirectional scrub** |
| **Structure** | Fixed/sticky canvas + tall scroll body (`N × 100vh`); sticky typography fades on cue |
| **Bidirectional** | Instant — no video seek lag |
| **Steal for portfolio** | Mental model for scrubbing; optional fallback when full WebGL is too heavy on mobile |

**Beat sheet**

1. Pin stage.
2. Map `scrollY / maxScroll` → `0…1`.
3. Draw frame or drive Three.js uniform from that value.
4. Overlay copy with opacity keyed to progress windows.

---

### 1.5 ZERO — interactive narrative (Codrops)

| | |
|---|---|
| **Write-up** | https://tympanus.net/codrops/2026/07/17/zero-the-engineering-behind-a-defiant-interactive-narrative/ |
| **Core mechanic** | **Virtual scroll** (wheel/touch → eased progress). No native ScrollTrigger; **one number drives everything**. |
| **Structure** | Six stages, five **interactive gates** (draw zero, hold to shatter, hold to launch) |
| **Segments API** | `{ scrollVh, enter, scrub(p), update, teardown }` per chapter |
| **Stack cues** | Three.js, GSAP, Howler, Vite; Draco + KTX2; adaptive quality tiers; idle texture uploads |
| **Steal for portfolio** | Chapter segments; optional “gates” before projects; performance playbook |

**Beat sheet**

1. Gate unlock (attention hook).
2. Scroll stages with local `p ∈ [0,1]`.
3. Hold/gesture gates pause narrative until user acts.
4. Final stage hands free exploration (map).

---

### Bonus IA reference — Simone (space portfolio)

- https://simone-dev.com/ — planets / map navigation = sections; `/space` open-world + VR as **optional depth**, not only scroll.
- Pattern to keep: **scroll mode for story + explore mode for depth**.

---

## 2. Locked metaphor

**Chosen: Mission Timeline** (not pure Star Lifecycle, not pure open Solar System).

| Decision | Choice |
|----------|--------|
| **Metaphor** | You board a career mission. Scroll advances the **mission clock** into the future; scroll back rewinds to earlier eras. |
| **Why** | Combines Flight 12’s clock clarity + Clearspace’s orbital craft + ÆTHER’s continuous world + Simone’s portfolio IA. |
| **World** | Persistent spaceship / orbital deck + starfield; planets/stations appear as chapters. |
| **Rejected (for v1)** | Full open-world only (too heavy); star-lifecycle-only (harder to map Contact/Hire); campaign editorial without time axis. |

**Career ↔ mission mapping**

| Career meaning | Mission beat |
|----------------|--------------|
| Intro / brand | Launch pad / boarding |
| About | Entering orbit |
| Projects | Visiting planets / stations |
| Skills | Constellation / HUD systems |
| Contact | Outgoing signal / beacon |

---

## 3. Chapter map (implementation blueprint)

Progress `t ∈ [0, 1]` drives camera, world, and HTML overlays. Reverse scroll rewinds the same path.

```mermaid
flowchart TB
  subgraph mission [MissionTimeline_t_0_to_1]
    L[Launch_0.00_0.15]
    O[Orbit_0.15_0.30]
    P[Planets_0.30_0.65]
    C[Constellation_0.65_0.80]
    S[Signal_0.80_1.00]
  end
  L --> O --> P --> C --> S
```

### Chapter specs

| ID | Progress | Viewport job | 3D world | HTML / HUD | Interaction |
|----|----------|--------------|----------|------------|-------------|
| **Launch** | 0.00–0.15 | Brand hero only | Ship on pad / Earth limb; engines idle → ignition | Name as hero signal; one line; CTA “Begin mission” (scroll cue) | Pointer parallax on starfield; no cards |
| **Orbit** | 0.15–0.30 | About | Camera pulls to orbit; Earth rotates; HUD ring | Short bio + role; timeline year chips | Optional hold-to-dock gate (ZERO-style) |
| **Planets** | 0.30–0.65 | Projects | 3–5 planets/stations along path; wireframe→textured on focus | Project title, stack, links as HUD panels | Click/tap planet = expand project; drag orbit inspect |
| **Constellation** | 0.65–0.80 | Skills | Particle constellation / debris field → linked nodes | Skill labels on nodes | Hover/focus lights connections |
| **Signal** | 0.80–1.00 | Contact | Beacon / antenna dish; pulse toward camera | Contact + hire CTAs | Form or mailto; pulse intensity follows remaining scroll |

**Scroll UX rules**

- One pinned full-bleed WebGL canvas behind all chapters.
- Sticky chapter title + one supporting sentence per chapter (Apple overlay pattern).
- Mission-phase chip strip (Flight 12 style): `LAUNCH · ORBIT · PLANETS · SYSTEMS · SIGNAL`.
- `prefers-reduced-motion`: static chapter snaps + no scrub morph.
- Mobile: lower particle count, no free-look inspect, shorter scroll length.

---

## 4. Primary references (build from these three)

| Priority | Site | Use for |
|----------|------|---------|
| 1 | **Flight 12** + **ÆTHER** | Scrub model, phase labels, continuous world morph |
| 2 | **OMEGA Clearspace** | Orbital look, wireframe reveals, pacing |
| 3 | **Simone-dev** | Portfolio section → planet IA |

Build recipes: Apple canvas scrub mental model + [Codrops cinematic 3D scroll / GSAP](https://tympanus.net/codrops/2025/11/19/how-to-build-cinematic-3d-scroll-experiences-with-gsap/) + ZERO segment architecture for chapter code.

---

## 5. Recommended tech stack

| Layer | Choice | Role |
|-------|--------|------|
| Scaffold | **Vite** | Fast DX; matches ZERO-style WebGL apps |
| 3D | **Three.js** (vanilla first) | Persistent scene, camera path, particles |
| Optional React path | React Three Fiber later | Only if you rewrite UI in React |
| Motion / scrub | **GSAP + ScrollTrigger** (`scrub: true`) | Bind `t` to camera + overlays |
| Smooth scroll | **Lenis** | Inertial feel (agency default) |
| Audio (phase 2) | Howler or Web Audio | Ambient bed like Clearspace / ÆTHER |
| Assets | glTF + **Draco**; textures **KTX2** where needed | Perf from ZERO playbook |
| Hosting | GitHub Pages or Vercel | Fits current portfolio deploy |

**Architecture sketch**

```
fixed Canvas (Three.js)
  └─ Scene: starfield, ship, earth, planets, constellation, beacon
tall scroll root (Lenis)
  └─ GSAP timeline scrubbed 0→1
       ├─ camera.keyframe path
       ├─ mesh / material morphs
       └─ HTML chapter overlays (opacity / translate keyed to t)
```

**Segment shape (from ZERO, adapted)**

```js
{
  id: 'planets',
  range: [0.30, 0.65],
  enter(ctx) { /* spawn/focus project planets */ },
  scrub(ctx, localP) { /* localP 0..1 within chapter */ },
  update(ctx, dt) { /* idle spin */ },
  teardown(ctx) { /* dispose heavy GPU objects if needed */ },
}
```

---

## 6. Visual direction (space/tech, non-generic)

| Token | Direction |
|-------|-----------|
| Atmosphere | Deep space navy → near-black with cool cyan / amber instrument accents (not purple-glow cliché) |
| Typography | Expressive display for mission titles + monospace HUD for phase chips / metrics |
| Motion | 2–3 signature moves: scrubbed camera fly, wireframe→lit planet, signal pulse |
| Background | Full-bleed WebGL world (not flat color); Earth/ship as real visual anchors |
| UI | Prefer HUD overlays over cards; cards only for expandable project panels |

---

## 7. Build phases (after this research)

1. **Prototype** — Vite + Three.js scene + Lenis + one GSAP scrubbed camera path through 5 empty chapter markers.
2. **Content bind** — Map existing portfolio projects/skills/contact into Planets / Constellation / Signal.
3. **Polish** — Wireframe reveals, phase chips, mobile quality tiers, reduced-motion.
4. **Optional** — Audio bed, hold-gates, free-look inspect mode.

---

## 8. Source checklist (study these live)

- [ ] https://flight12.vercel.app — scrub = clock  
- [ ] ÆTHER demo (from GitHub / Devpost link) — scroll = cosmic time  
- [ ] https://www.omegawatches.com/en-us/clearspace — orbital craft  
- [ ] Apple AirPods / Mac product page — canvas scrub feel  
- [ ] ZERO Codrops article — segments + gates + perf  
- [ ] https://simone-dev.com/ — portfolio-as-space IA  
- [ ] https://lusion.co/projects/zero_tech/ — tech scroll + 3D  

---

*Deliverable status: Tier S beats documented · metaphor locked (Mission Timeline) · chapter map + stack specified. Ready for implementation when you green-light Build phase 1.*
