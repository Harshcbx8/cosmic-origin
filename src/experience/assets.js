import * as THREE from 'three';

const BASE = import.meta.env.BASE_URL;

export const TEXTURES = {
  earthDay: `${BASE}assets/textures/planets/2k_earth_daymap.jpg`,
  earthNight: `${BASE}assets/textures/planets/2k_earth_nightmap.jpg`,
  earthClouds: `${BASE}assets/textures/planets/2k_earth_clouds.jpg`,
  earthNormal: `${BASE}assets/textures/planets/earth_normal_2048.jpg`,
  earthSpec: `${BASE}assets/textures/planets/earth_specular_2048.jpg`,
  /** @deprecated prefer SPACE_TEXTURES.milkyWay — kept as fallback */
  milkyWay: `${BASE}assets/textures/planets/2k_stars_milky_way.jpg`,
  sun: `${BASE}assets/textures/planets/2k_sun.jpg`,
  moon: `${BASE}assets/textures/planets/8k_moon.jpg`,
  moon2k: `${BASE}assets/textures/planets/2k_moon.jpg`,
  moonAlt: `${BASE}assets/textures/planets/2k_moon.jpg`,
  /** Albedo doubles as bump — 8k crater contrast for FPP relief */
  moonBump: `${BASE}assets/textures/planets/8k_moon.jpg`,
  mars: `${BASE}assets/textures/planets/8k_mars.jpg`,
  mars2k: `${BASE}assets/textures/planets/2k_mars.jpg`,
  jupiter: `${BASE}assets/textures/planets/8k_jupiter.jpg`,
  jupiter2k: `${BASE}assets/textures/planets/2k_jupiter.jpg`,
  mercury: `${BASE}assets/textures/planets/8k_mercury.jpg`,
  mercury2k: `${BASE}assets/textures/planets/2k_mercury.jpg`,
  venus: `${BASE}assets/textures/planets/2k_venus_surface.jpg`,
  venusAtmosphere: `${BASE}assets/textures/planets/2k_venus_atmosphere.jpg`,
  saturn: `${BASE}assets/textures/planets/8k_saturn.jpg`,
  saturn2k: `${BASE}assets/textures/planets/2k_saturn.jpg`,
  saturnRing: `${BASE}assets/textures/planets/saturn_ring.png`,
  neptune: `${BASE}assets/textures/planets/2k_neptune.jpg`,
  uranus: `${BASE}assets/textures/planets/2k_uranus.jpg`,
  // Note: SSS publishes Uranus/Neptune at 2k max in the free pack; 8k used where available (mars/jupiter/saturn)
  cloud: `${BASE}assets/textures/space/cloud.png`,
  spark: `${BASE}assets/textures/space/spark1.png`,
  cityNight: `${BASE}assets/textures/earth/city_night.jpg`,
};

/** Deep-sky equirects — NASA SVS Deep Star Maps (public domain) */
export const SPACE_TEXTURES = {
  milkyWay: `${BASE}assets/textures/space/nasa_starmap_4k.jpg`,
  galacticBand: `${BASE}assets/textures/space/nasa_starmap_g4k.jpg`,
  /** Face-on spiral still (NGC 4414 / Hubble) for post-white galaxy disc */
  spiralGalaxy: `${BASE}assets/textures/space/milky_way_spiral.jpg`,
  spark: `${BASE}assets/textures/space/spark1.png`,
  cloud: `${BASE}assets/textures/space/cloud.png`,
};

/** Era lazy-load hooks (procedural BH — no video plate) */
export const ERA_TEXTURES = {
  bh: {},
  bang: {},
  galaxies: {},
  nebulae: {},
};

/** Prefer mid-size NASA ISS; full model behind quality flag. */
export const MODELS = {
  iss: `${BASE}assets/models/iss-b.glb`,
  issFull: `${BASE}assets/models/iss-full.glb`,
  bennu: `${BASE}assets/models/bennu.glb`,
  hubble: `${BASE}assets/models/craft/hubble.glb`,
  jwst: `${BASE}assets/models/craft/jwst.glb`,
  /** NASA CubeSat – ICECube (small satellite) */
  cubesat: `${BASE}assets/models/craft/icecube.glb`,
  /** NASA Astronaut (Moon film fallback) */
  astronaut: `${BASE}assets/models/astronaut/Astronaut.glb`,
  /** NASA Extravehicular Mobility Unit — realistic suit */
  emu: `${BASE}assets/models/astronaut/Extravehicular_Mobility_Unit.glb`,
  /** User-supplied Iron Man OBJ (Downloads → public) */
  ironmanBase: `${BASE}assets/models/ironman/`,
};

export const PROJECT_TEXTURE_KEYS = ['mars', 'jupiter', 'mercury', 'venus', 'saturn'];
export const MOON_TEXTURE_KEYS = ['moon', 'uranus', 'neptune', 'moonAlt', 'moon'];

export function resolveIssModel(preferFull = false) {
  // Desktop: high-quality NASA full ISS; mobile: mid-size iss-b
  if (preferFull) {
    try {
      const forceMid = localStorage.getItem('cosmic-iss-full') === '0';
      if (forceMid) return MODELS.iss;
    } catch {
      /* ignore */
    }
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 820px)').matches) {
      return MODELS.iss;
    }
    return MODELS.issFull;
  }
  return MODELS.iss;
}

export function createGlowTexture(size = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  // Warm-only glow — cool blue stops read as a flat “slice” across planets
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,248,230,1)');
  g.addColorStop(0.42, 'rgba(255,210,140,0.45)');
  g.addColorStop(0.7, 'rgba(255,160,80,0.1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Crisp point-star sprite — hard white core, minimal halo (no soft glow blobs). */
export function createSharpStarTexture(size = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);
  // Tiny hard disk + razor edge — reads as a real star, not a blur spot
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.14);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,1)');
  g.addColorStop(0.72, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** Soft spiral galaxy sprite for distant background galaxies. */
export function createGalaxySpriteTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  // Denser spiral arms with clearer structure
  for (let arm = 0; arm < 4; arm++) {
    for (let i = 0; i < 850; i++) {
      const t = i / 850;
      const r = t * size * 0.44;
      const a = t * Math.PI * 3.8 + (arm * Math.PI * 2) / 4;
      const x = cx + Math.cos(a) * r + (Math.random() - 0.5) * 4;
      const y = cy + Math.sin(a) * r * 0.52 + (Math.random() - 0.5) * 3;
      const alpha = (1 - t) * 0.55 * (0.5 + Math.random() * 0.5);
      const bright = 180 + Math.random() * 75;
      ctx.fillStyle = `rgba(${bright},${190 + Math.random() * 50},${255},${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.1 + Math.random() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Brighter, clearer core
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.15);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(0.3, 'rgba(255,230,190,0.8)');
  core.addColorStop(0.7, 'rgba(255,200,150,0.35)');
  core.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.15, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Large hero spiral — bright core + luminous arms for upper-left showcase. */
export function createHeroGalaxyTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  // Soft halo
  const halo = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.48);
  halo.addColorStop(0, 'rgba(255, 230, 200, 0.65)');
  halo.addColorStop(0.25, 'rgba(140, 180, 255, 0.38)');
  halo.addColorStop(0.55, 'rgba(90, 120, 220, 0.18)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Denser spiral arms
  for (let arm = 0; arm < 5; arm++) {
    for (let i = 0; i < 1400; i++) {
      const t = i / 1400;
      const r = t * size * 0.47;
      const a = t * Math.PI * 4.2 + (arm * Math.PI * 2) / 5;
      const x = cx + Math.cos(a) * r + (Math.random() - 0.5) * 8;
      const y = cy + Math.sin(a) * r * 0.54 + (Math.random() - 0.5) * 6;
      const alpha = (1 - t) * 0.65 * (0.5 + Math.random() * 0.5);
      const warm = arm % 2 === 0;
      ctx.fillStyle = warm
        ? `rgba(${230 + Math.random() * 25},${210 + Math.random() * 35},${180},${alpha})`
        : `rgba(${160 + Math.random() * 60},${190 + Math.random() * 45},${255},${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.3 + Math.random() * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Brighter, clearer core
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.18);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(0.25, 'rgba(255,245,220,0.95)');
  core.addColorStop(0.6, 'rgba(255,200,130,0.5)');
  core.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.18, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft oval “universe window” / multiverse membrane. */
export function createUniversePortalTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  const g = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.48);
  g.addColorStop(0, 'rgba(200, 230, 255, 0.55)');
  g.addColorStop(0.35, 'rgba(120, 160, 255, 0.28)');
  g.addColorStop(0.7, 'rgba(80, 40, 140, 0.12)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, size * 0.46, size * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ring
  ctx.strokeStyle = 'rgba(180, 220, 255, 0.45)';
  ctx.lineWidth = size * 0.018;
  ctx.beginPath();
  ctx.ellipse(cx, cy, size * 0.38, size * 0.26, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Specks inside
  for (let i = 0; i < 80; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = Math.random() * size * 0.28;
    ctx.fillStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.5})`;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.7, 0.6 + Math.random() * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function loadTexture(loader, url, { srgb = true, colorSpace } = {}) {
  return new Promise((resolve) => {
    loader.load(
      url,
      (tex) => {
        if (srgb) tex.colorSpace = colorSpace || THREE.SRGBColorSpace;
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });
}

/** Soft circular alpha so photographic galaxy stills bloom as sprites. */
export function makeSoftGalaxyMap(sourceTex, size = 512) {
  if (!sourceTex?.image) return sourceTex;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = sourceTex.image;
  const scale = Math.max(size / img.width, size / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
  const data = ctx.getImageData(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;
  const rMax = size * 0.48;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const dx = x - cx;
      const dy = y - cy;
      const r = Math.sqrt(dx * dx + dy * dy) / rMax;
      const edge = Math.max(0, 1 - r);
      const lum = (data.data[i] + data.data[i + 1] + data.data[i + 2]) / 3 / 255;
      data.data[i + 3] = Math.min(255, edge * edge * (0.15 + lum * 0.95) * 255);
    }
  }
  ctx.putImageData(data, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createLabelSprite(text, { color = '#e8f4ff', fontSize = 64 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  ctx.font = `600 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.lineWidth = 6;
  ctx.strokeText(text, 256, 64);
  ctx.fillStyle = color;
  ctx.fillText(text, 256, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.4, 0.6, 1);
  sprite.userData.isLabel = true;
  return sprite;
}


export function createCityNightTexture(size = 1024) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const g = ctx.createRadialGradient(size * 0.48, size * 0.52, size * 0.05, size * 0.5, size * 0.5, size * 0.7);
  g.addColorStop(0, '#1a1420');
  g.addColorStop(0.45, '#0a0c14');
  g.addColorStop(1, '#020408');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Arterial roads
  ctx.strokeStyle = 'rgba(255, 200, 120, 0.18)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    const y = (i / 18) * size + (Math.random() - 0.5) * 20;
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(size * 0.5, y + (Math.random() - 0.5) * 40, size, y + (Math.random() - 0.5) * 30);
    ctx.stroke();
  }
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    const x = (i / 14) * size;
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + (Math.random() - 0.5) * 40, size * 0.5, x + (Math.random() - 0.5) * 20, size);
    ctx.stroke();
  }

  // Building light clusters
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const dx = x - size * 0.48;
    const dy = y - size * 0.52;
    const dens = Math.exp(-(dx * dx + dy * dy) / (size * size * 0.12));
    if (Math.random() > dens) continue;
    const warm = Math.random() > 0.35;
    const a = 0.25 + Math.random() * 0.7 * dens;
    ctx.fillStyle = warm
      ? `rgba(255, ${170 + Math.random() * 60 | 0}, 80, ${a})`
      : `rgba(120, ${180 + Math.random() * 50 | 0}, 255, ${a * 0.85})`;
    const w = 1 + Math.random() * 3;
    const h = 1 + Math.random() * 4;
    ctx.fillRect(x, y, w, h);
  }

  // Soft glow haze over dense core
  const haze = ctx.createRadialGradient(size * 0.48, size * 0.52, 0, size * 0.48, size * 0.52, size * 0.28);
  haze.addColorStop(0, 'rgba(255, 180, 90, 0.22)');
  haze.addColorStop(0.5, 'rgba(80, 120, 200, 0.08)');
  haze.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function latLonToVector3(lat, lon, radius = 1) {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}
