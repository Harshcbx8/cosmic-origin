import { eras } from '../data/portfolio.js';
import { FILM } from './FilmTiming.js';

function localProgress(t, range) {
  const [start, end] = range;
  if (t <= start) return 0;
  if (t >= end) return 1;
  return (t - start) / (end - start);
}

function windowed(t, enter, full, exitEnd, exitStart = full) {
  if (t <= enter || t >= exitEnd) return 0;
  if (t < full) return (t - enter) / Math.max(1e-6, full - enter);
  if (t <= exitStart) return 1;
  return 1 - (t - exitStart) / Math.max(1e-6, exitEnd - exitStart);
}

function smoothstep(t, edge0, edge1) {
  const x = Math.max(0, Math.min(1, (t - edge0) / Math.max(1e-6, edge1 - edge0)));
  return x * x * (3 - 2 * x);
}

export function getActiveEra(t) {
  for (let i = eras.length - 1; i >= 0; i--) {
    if (t >= eras[i].range[0]) return eras[i];
  }
  return eras[0];
}

export function getActiveChapter(t) {
  return getActiveEra(t);
}

/**
 * Opening film (camera owner while t < FILM.systemEnd):
 * moon → flip@0.10 outbound → Neptune@0.35 → look-back overview → blast@0.42
 */
export function getFilmBeat(t) {
  if (t < FILM.moonEnd)
    return {
      id: 'moonZoomOut',
      local: t / FILM.moonEnd,
      flags: { openingSurface: 1, sunArc: 1, moonRise: 1, fullMoon: t > FILM.moonEnd * 0.75 ? 1 : 0 },
    };
  if (t < FILM.sunFaceEnd)
    return {
      id: 'earthSwing',
      local: (t - FILM.moonEnd) / Math.max(1e-6, FILM.sunFaceEnd - FILM.moonEnd),
      flags: { systemZoom: 1, fullMoon: 1 },
    };
  if (t < FILM.zoomEnd)
    return {
      id: 'systemZoom',
      local: (t - FILM.sunFaceEnd) / Math.max(1e-6, FILM.zoomEnd - FILM.sunFaceEnd),
      flags: { systemZoom: 1, fullMoon: 1 },
    };
  if (t < FILM.systemEnd)
    return {
      id: 'bhHold',
      local: (t - FILM.zoomEnd) / (FILM.systemEnd - FILM.zoomEnd),
      flags: { bhHold: 1, fullMoon: 1, systemZoom: 1 },
    };
  return { id: null, local: 0, flags: {} };
}

export function computeSegmentState(t) {
  const handoff = FILM.systemEnd; // 0.41 white → galaxy
  const fadeStart = handoff - 0.008;
  const opening = t >= handoff ? 0 : t <= fadeStart ? 1 : 1 - (t - fadeStart) / 0.008;
  const gravityPull = windowed(t, handoff, handoff + 0.012, handoff + 0.06, handoff + 0.04);

  // One-scroll white at 0.40→0.41 — hard zero after handoff (no wash to 0.73)
  const bangStart = FILM.bhFadeStart ?? 0.4;
  const bangEnd = handoff; // 0.41
  const bang = localProgress(t, [bangStart, bangEnd]);
  // Brief flash only — soft peak, zero at handoff (no sticky white filter)
  const bangFlash =
    t >= bangStart && t < bangEnd
      ? Math.min(0.28, Math.sin(Math.min(1, bang) * Math.PI) ** 1.25)
      : 0;

  // No post-white BH energy era (was keeping screen white until ~0.73)
  const energyStart = bangEnd;
  const energyPeak = FILM.galaxyPeak ?? 0.45;
  const wellVideo = 0;
  const wellVideoScrub = 0;
  const bhEnergy = 0;
  const bhZoom = 0;

  const starCollect = windowed(t, energyStart, energyStart + 0.02, energyPeak, energyPeak - 0.02);
  // Galaxy plate forms → stays large/loose → fades as we dive into right arm → sun
  const rev = FILM.reverseStart ?? 0.73;
  let galaxyForm = 0;
  if (t >= handoff && t < rev) {
    if (t < handoff + 0.015) galaxyForm = 0.3 + 0.7 * ((t - handoff) / 0.015);
    else if (t < 0.68) galaxyForm = 1;
    else galaxyForm = 1 - (t - 0.68) / Math.max(1e-6, rev - 0.68);
  }
  // After t=0.68: zoom into right-side particles; sun from t=0.73
  const galaxyDive = windowed(t, 0.68, 0.715, 0.78, 0.74);
  const sunEra = windowed(t, 0.73, 0.76, rev, 0.78);
  const worlds = 0;
  const ocean = 0;
  const orbit = 0;
  // Last stretch = reverse opening → Earth (camera mirrors opening)
  const homeReturn = localProgress(t, [rev, 1.0]);

  const earthVisible = Math.max(opening, homeReturn, sunEra * 0.9, worlds * 0.95);
  const oceanDepth = ocean;
  const floodSurge = ocean > 0 ? Math.max(0, (ocean - 0.35) / 0.65) : 0;
  const evolutionBloom = ocean > 0 ? Math.max(0, (ocean - 0.7) / 0.3) : 0;

  const sunFromDive = Math.pow(Math.max(0, galaxyDive), 0.85) * 1.35;
  // Don't let lingering galaxyForm kill the sun after t=0.73
  const sunScale =
    Math.max(opening * 0.85, sunFromDive, sunEra * 1.35, homeReturn * 0.95) *
    (1 -
      Math.min(
        1,
        gravityPull * 1.2 +
          ocean * 0.5 +
          (t < 0.73 ? Math.max(0, galaxyForm - galaxyDive) * 0.85 : 0)
      ));

  const film = getFilmBeat(t);
  const era = getActiveEra(t);

  return {
    voidFade: 1 - opening,
    opening,
    gravityPull: Math.max(0, Math.min(1, gravityPull)),
    bangFlash,
    galaxyForm,
    galaxyDive,
    starCollect,
    starCollapse: starCollect,
    sunScale,
    sunEra,
    worlds,
    planetReveal: Math.max(
      opening * 0.95,
      sunEra * 0.55,
      worlds * (1 - Math.min(1, gravityPull + ocean * 0.8))
    ),
    systemReveal: Math.max(opening * 0.95, sunEra * 0.7, worlds),
    oceanDepth,
    floodSurge,
    evolutionBloom,
    stationVisible: Math.max(opening * 0.9, orbit, homeReturn) * (1 - Math.min(1, gravityPull * 1.4)),
    earthDive: homeReturn,
    earthVisible,
    homeInteractive: homeReturn > 0.85,
    homeReturn,
    cityReveal: 0,
    surfaceReveal: 0,
    constellationScale: Math.max(0, orbit) * (1 - Math.min(1, homeReturn * 0.4)),
    beaconPulse: homeReturn,
    asteroidBelt: Math.max(0, orbit) * (1 - Math.min(1, homeReturn)),
    moonVisible: Math.max(opening * 0.85, homeReturn * 0.7) * (1 - Math.min(1, gravityPull)),
    filmBeat: film.id,
    filmLocal: film.local,
    sunArc: film.flags.sunArc || 0,
    moonRise: film.flags.moonRise || 0,
    fullMoon: film.flags.fullMoon || 0,
    systemZoom: film.flags.systemZoom || 0,
    sunGiant: 0,
    polarEnergy: 0,
    sunBlast: 0,
    dimensions: 0,
    handoff: 0,
    revealAstronaut: 0,
    fppToTpp: 0,
    heroSettle: 0,
    suitFly: 0,
    helmetEnter: 0,
    boardCraft: 0,
    flyby: 0,
    wormhole: 0,
    wellVideo,
    wellVideoScrub,
    bhEnergy,
    bhZoom,
    openingSurface: film.flags.openingSurface || (t < FILM.moonEnd * 0.85 ? 1 : 0),
    activeId: era.id,
    activeChip: era.chip,
    t,
  };
}

export { eras, localProgress, windowed, FILM };
