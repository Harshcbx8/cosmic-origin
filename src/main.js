import './styles/mission.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  profile,
  timeline,
  social,
  contact,
  achievements,
  skillGroups,
} from './data/portfolio.js';
import { MissionScene } from './experience/Scene.js';
import { CameraPath } from './experience/CameraPath.js';
import { computeSegmentState, getActiveChapter } from './experience/Segments.js';
import { Hud } from './ui/Hud.js';
import { Chapters } from './ui/Chapters.js';
import { ProjectPanel } from './ui/ProjectPanel.js';

gsap.registerPlugin(ScrollTrigger);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.querySelector('#webgl');
const scrollRoot = document.querySelector('#scroll-root');
const bangFlashEl = document.querySelector('#bang-flash');
const progressState = { t: 0 };

function bindContent() {
  const sunBio = document.querySelector('#sun-bio');
  const homeBio = document.querySelector('#home-bio');
  const homeLocation = document.querySelector('#home-location');
  const yearChips = document.querySelector('#year-chips');
  const resume = document.querySelector('#resume-link');
  const ctaRow = document.querySelector('#cta-row');
  const socialRow = document.querySelector('#social-row');
  const skillReadout = document.querySelector('#skill-readout');
  const achieveList = document.querySelector('#achieve-list');
  const skillGroupsEl = document.querySelector('#skill-groups');

  if (sunBio) sunBio.textContent = profile.bio;
  if (homeBio) homeBio.textContent = profile.bio;
  if (homeLocation) homeLocation.textContent = profile.location;
  if (resume) resume.href = profile.resume;

  if (yearChips) {
    yearChips.innerHTML = timeline
      .map((item) => `<li><strong>${item.year}</strong>${item.label}</li>`)
      .join('');
  }

  if (achieveList) {
    achieveList.innerHTML = achievements
      .map(
        (a) =>
          `<li><a href="${a.href}" target="_blank" rel="noopener"><strong>${a.title}</strong><span>${a.short}</span></a></li>`
      )
      .join('');
  }

  if (skillGroupsEl) {
    skillGroupsEl.innerHTML = skillGroups
      .map(
        (g) =>
          `<div class="skill-group"><p class="skill-group-title">${g.title}</p><div class="skill-group-items">${g.items
            .map((item) => `<span>${item}</span>`)
            .join('')}</div></div>`
      )
      .join('');
  }

  if (ctaRow) {
    ctaRow.innerHTML = `
      <a class="btn" href="${contact.hire}">Invite</a>
      <a class="btn btn--ghost" href="${contact.contribute}">Contribute</a>
    `;
  }

  if (socialRow) {
    socialRow.innerHTML = `
      <a href="${social.linkedin}" target="_blank" rel="noopener">LinkedIn</a>
      <a href="${social.github}" target="_blank" rel="noopener">GitHub</a>
      <a href="${social.instagram}" target="_blank" rel="noopener">Instagram</a>
      <a href="${social.x}" target="_blank" rel="noopener">X</a>
    `;
  }

  // Bang-era CTA preview (static hrefs already in HTML; keep in sync)
  document.querySelectorAll('.cta-row--preview .btn').forEach((btn, i) => {
    btn.href = i === 0 ? contact.hire : contact.contribute;
  });

  return { skillReadout };
}

function scrollToChapter(chapter) {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const mid = (chapter.range[0] + chapter.range[1]) / 2;
  const target = mid * max;
  if (window.__lenis) {
    window.__lenis.scrollTo(target, { duration: 1.1 });
  } else {
    window.scrollTo({ top: target, behavior: 'smooth' });
  }
}

function bootReduced() {
  document.body.classList.add('is-reduced');
  document.querySelector('#reduced-fallback').hidden = false;
  canvas.style.display = 'none';
  bindContent();
  const chapterUi = new Chapters(scrollRoot);
  chapterUi.sections.forEach((section) => section.classList.add('is-active'));

  const hud = new Hud({
    chipsEl: document.querySelector('#phase-chips'),
    fillEl: document.querySelector('#progress-fill'),
    readoutEl: document.querySelector('#clock-readout'),
    onPhaseClick: (chapter) => {
      const el = scrollRoot.querySelector(`[data-chapter="${chapter.id}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
  });
  hud.setProgress(0, 'origin');
}

function bootMission() {
  const { skillReadout } = bindContent();
  const scene = new MissionScene(canvas);
  const cameraPath = new CameraPath(scene);
  const chapterUi = new Chapters(scrollRoot);
  const panel = new ProjectPanel(document.querySelector('#project-panel'));

  const hud = new Hud({
    chipsEl: document.querySelector('#phase-chips'),
    fillEl: document.querySelector('#progress-fill'),
    readoutEl: document.querySelector('#clock-readout'),
    onPhaseClick: scrollToChapter,
  });

  // Near-instant wheel→scroll so T stays linear with page distance (no soft lag)
  const lenis = new Lenis({
    duration: 0.28,
    easing: (x) => x,
    smoothWheel: true,
    touchMultiplier: 1,
    wheelMultiplier: 1,
  });
  window.__lenis = lenis;

  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);

  const applyProgress = (t) => {
    progressState.t = t;
    scene.setProgress(t);
    cameraPath.apply(t);
    const state = computeSegmentState(t);
    scene.applySegmentState(state);
    const active = getActiveChapter(t);
    chapterUi.setActive(active.id);
    hud.setProgress(t, active.id);
    // DOM flash only pre-handoff — hard off at/after galaxy handoff
    if (bangFlashEl) {
      // Hard off at galaxy handoff — sticky white screen was this overlay
      const flash =
        progressState.t >= 0.405 ? 0 : Math.min(0.35, state.bangFlash || 0);
      bangFlashEl.style.opacity = String(flash > 0.04 ? flash : 0);
    }
  };
  window.__mission = { scene, cameraPath, applyProgress, progressState };

  gsap.to(progressState, {
    t: 1,
    ease: 'none', // T tracks scroll 1:1 — no easing / phase jumps
    scrollTrigger: {
      trigger: scrollRoot,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => applyProgress(self.progress),
    },
  });

  applyProgress(0);

  // Planet / skill picks only — no drag, zoom, or body control
  canvas.addEventListener('click', (event) => {
    if (progressState.t >= 0.9) return;
    const hit = scene.pick(event.clientX, event.clientY);
    if (!hit) {
      panel.close();
      scene.highlightSkill(null);
      if (skillReadout) skillReadout.textContent = '';
      return;
    }
    if (hit.type === 'planet' && progressState.t >= 0.6 && progressState.t <= 0.7) {
      scene.setPlanetFocus(hit.index);
      panel.open(hit.id);
    }
    if (hit.type === 'skill' && progressState.t >= 0.82 && progressState.t <= 0.9) {
      scene.highlightSkill(hit.index);
      if (skillReadout) skillReadout.textContent = hit.label;
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const t = progressState.t;
    if (t >= 0.9) return;
    const hit = scene.pick(event.clientX, event.clientY);
    if (t >= 0.6 && t <= 0.7 && hit?.type === 'planet') {
      canvas.style.cursor = 'pointer';
      return;
    }
    if (t >= 0.82 && t <= 0.9) {
      if (hit?.type === 'skill') {
        scene.highlightSkill(hit.index);
        if (skillReadout) skillReadout.textContent = hit.label;
        canvas.style.cursor = 'pointer';
        return;
      }
    }
    canvas.style.cursor = 'default';
  });

  const tick = () => {
    scene.update();
    requestAnimationFrame(tick);
  };
  tick();
}

if (reducedMotion) {
  bootReduced();
} else {
  bootMission();
}
