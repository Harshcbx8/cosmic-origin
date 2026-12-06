import * as THREE from 'three';
import { FILM } from './FilmTiming.js';

/**
 * Camera after opening film (t ≥ FILM.systemEnd).
 * Stay OUTSIDE the large galaxy plate → after 0.68 dive RIGHT arm → sun at 0.73.
 */
export const KEYFRAMES = [
  { t: FILM.systemEnd, pos: [220, 110, 300], look: [0, 0, 0] },
  { t: FILM.galaxyPeak ?? 0.45, pos: [180, 90, 250], look: [0, 0, 0] },
  { t: 0.55, pos: [150, 72, 210], look: [10, 0, -4] },
  { t: 0.65, pos: [120, 55, 160], look: [40, 2, -10] },
  // t≥0.68: zoom into right-side particles
  { t: 0.68, pos: [95, 38, 110], look: [70, 4, -14] },
  { t: 0.71, pos: [70, 22, 70], look: [85, 4, -16] },
  { t: 0.73, pos: [28, 8, 32], look: [10, 2, 2] },
  { t: FILM.reverseStart - 0.01, pos: [5, 2.6, 13], look: [0, 1.2, 0] },
  { t: 1.0, pos: [0.05, 1.05, 8.5], look: [0, 1.2, 0] },
];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function sampleKeyframes(t) {
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  let i = 0;
  while (i < KEYFRAMES.length - 1 && KEYFRAMES[i + 1].t < clamped) i += 1;
  const a = KEYFRAMES[i];
  const b = KEYFRAMES[Math.min(i + 1, KEYFRAMES.length - 1)];
  const span = Math.max(b.t - a.t, 1e-6);
  const local = THREE.MathUtils.clamp((clamped - a.t) / span, 0, 1);
  const eased = local * local * (3 - 2 * local);

  return {
    pos: [
      lerp(a.pos[0], b.pos[0], eased),
      lerp(a.pos[1], b.pos[1], eased),
      lerp(a.pos[2], b.pos[2], eased),
    ],
    look: [
      lerp(a.look[0], b.look[0], eased),
      lerp(a.look[1], b.look[1], eased),
      lerp(a.look[2], b.look[2], eased),
    ],
  };
}

export class CameraPath {
  constructor(scene) {
    this.scene = scene;
  }

  _origin() {
    return (
      this.scene.formingGalaxy?.position ||
      this.scene.blackHole?.userData?.home ||
      this.scene.blackHole?.position ||
      this.scene.sunGroup?.position ||
      null
    );
  }

  apply(t) {
    const rev = FILM.reverseStart ?? 0.73;
    if (t >= rev) {
      this.scene._openingMirrorT = THREE.MathUtils.mapLinear(t, rev, 1, FILM.sunSwellStart, 0);
      return;
    }
    this.scene._openingMirrorT = null;
    if (t < FILM.systemEnd) return;

    const peak = FILM.galaxyPeak ?? 0.45;
    if (t <= peak + 0.02 && this.scene.applyGalaxyTravelCamera?.(t)) return;

    const origin = this._origin();
    const sample = sampleKeyframes(t);
    if (origin) {
      sample.pos = [
        origin.x + sample.pos[0],
        origin.y + sample.pos[1],
        origin.z + sample.pos[2],
      ];
      sample.look = [
        origin.x + sample.look[0],
        origin.y + sample.look[1],
        origin.z + sample.look[2],
      ];
    }

    const sun = this.scene.sunGroup?.position;
    if (sun && t >= 0.73 && t < rev) {
      const enter = THREE.MathUtils.smoothstep(t, 0.73, Math.min(rev, 0.78));
      sample.look = [
        THREE.MathUtils.lerp(sample.look[0], sun.x, enter),
        THREE.MathUtils.lerp(sample.look[1], sun.y, enter),
        THREE.MathUtils.lerp(sample.look[2], sun.z, enter),
      ];
      sample.pos = [
        THREE.MathUtils.lerp(sample.pos[0], sun.x + 5, enter),
        THREE.MathUtils.lerp(sample.pos[1], sun.y + 2.4, enter),
        THREE.MathUtils.lerp(sample.pos[2], sun.z + 15, enter),
      ];
    }

    this.scene.setCamera(sample.pos, sample.look);
  }
}
