import * as THREE from 'three';

/**
 * Gargantua / Saturn-continuous accretion disk (restored look):
 * - Solid black photon silhouette
 * - Front + far plate connected via lensing
 * - Orange → white energy-flow filaments
 */

const _tmp = new THREE.Vector3();

const VERT = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uFade;
  uniform float uEnergy;
  uniform float uZoom;
  uniform float uMotion;
  uniform vec3 uBhCenter;
  uniform float uBhScale;
  uniform vec2 uResolution;
  uniform float uQuality;
  varying vec3 vWorldPos;

  const float HORIZON = 1.0;
  const float PHOTON = 2.598;
  const float DISK_INNER = 2.85;
  const float DISK_OUTER = 10.4;

  float hash21(vec2 p) {
    vec2 q = fract(p * vec2(127.1, 311.7));
    q += dot(q, q + 19.19);
    return fract(q.x * q.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p0) {
    vec2 p = p0;
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = m * p;
      a *= 0.5;
    }
    return v;
  }

  vec3 geodesicAcc(vec3 pos, vec3 vel) {
    float r2 = max(dot(pos, pos), 1e-4);
    vec3 L = cross(pos, vel);
    float h2 = dot(L, L);
    return -1.5 * h2 * pos / (r2 * r2 * sqrt(r2));
  }

  vec4 diskSample(vec3 p, vec3 rayVel, float tAnim) {
    float R = length(p.xz);
    float h = abs(p.y);
    if (R < DISK_INNER || R > DISK_OUTER) return vec4(0.0);

    float thick = mix(0.055, 0.24, smoothstep(DISK_INNER, DISK_OUTER, R));
    if (h > thick * 3.4) return vec4(0.0);
    float vert = exp(-pow(h / max(thick, 0.02), 2.0) * 2.8);

    float omega = 0.52 / pow(max(R, DISK_INNER), 1.5);
    float swirl = 2.7 * log(max(R, DISK_INNER));
    float ang = tAnim * omega + swirl;
    float c = cos(ang), s = sin(ang);
    vec2 rc = vec2(c * p.x - s * p.z, s * p.x + c * p.z);

    float n1 = fbm(rc * 0.8 + vec2(0.0, tAnim * 0.02));
    float n2 = fbm(rc * 2.5 + n1 * 1.7);
    float n3 = fbm(rc * 6.8 - vec2(tAnim * 0.055, n1));
    float n4 = fbm(rc * 14.0 + n3 * 2.0);
    float flow = n1 * 0.38 + n2 * 0.32 + n3 * 0.2 + n4 * 0.1;
    float filaments = smoothstep(0.2, 0.75, flow);
    float gaps = 1.0 - 0.38 * smoothstep(0.48, 0.92, n3);

    float inner = smoothstep(DISK_INNER, DISK_INNER + 0.45, R);
    float outer = 1.0 - smoothstep(DISK_OUTER - 3.0, DISK_OUTER, R);
    float dens = vert * inner * outer * filaments * gaps * 1.65;

    // White-hot inner → amber → fiery orange outer
    float heat = pow(clamp((DISK_OUTER - R) / (DISK_OUTER - DISK_INNER), 0.0, 1.0), 0.8);
    vec3 cOuter = vec3(1.15, 0.28, 0.05);
    vec3 cMid = vec3(1.25, 0.55, 0.12);
    vec3 cWhite = vec3(1.2, 1.12, 1.02);
    vec3 cBlue = vec3(0.65, 0.82, 1.2);
    vec3 thermal = mix(cOuter, cMid, smoothstep(0.0, 0.38, heat));
    thermal = mix(thermal, cWhite, smoothstep(0.4, 0.85, heat));
    thermal = mix(thermal, cBlue, smoothstep(0.75, 1.0, heat) * 0.35);

    vec3 tang = normalize(vec3(-p.z, 0.0, p.x));
    float vOrb = min(0.7, 1.0 / sqrt(max(R - HORIZON, 0.35)));
    float approach = dot(tang, -normalize(rayVel));
    float doppler = pow(clamp(1.0 / (1.0 - vOrb * approach), 0.55, 2.0), 1.4);
    float gRed = sqrt(max(1.0 - HORIZON / R, 0.02));

    float boost = 1.55 * (0.9 + uEnergy * 0.15);
    vec3 emit = thermal * dens * doppler * gRed * boost;
    return vec4(emit, dens * 1.5);
  }

  void main() {
    float live = clamp(uFade, 0.0, 1.0);
    if (live < 0.02) discard;

    float sc = max(uBhScale, 1e-4);
    vec3 ro = (cameraPosition - uBhCenter) / sc;
    vec3 rd = normalize(vWorldPos - cameraPosition);

    float tip = 0.58;
    float ct = cos(tip), st = sin(tip);
    mat3 tipM = mat3(1.0, 0.0, 0.0, 0.0, ct, -st, 0.0, st, ct);
    ro = tipM * ro;
    rd = normalize(tipM * rd);

    float b0 = length(cross(ro, rd));
    float sil = 1.0 - smoothstep(PHOTON * 0.92, PHOTON * 1.06, b0);

    vec3 pos = ro;
    vec3 vel = rd;
    vec3 prev = pos;
    vec3 accCol = vec3(0.0);
    float transm = 1.0;
    bool hitH = false;
    float tAnim = uTime * max(uMotion, 0.75);

    int steps = uQuality > 0.75 ? 110 : uQuality > 0.45 ? 72 : 48;

    for (int i = 0; i < 128; i++) {
      if (i >= steps) break;
      float r = length(pos);
      if (r < HORIZON * 1.02) { hitH = true; break; }
      if (r > 30.0 && i > 16 && dot(pos, vel) > 0.0) break;

      float ds = clamp((r - HORIZON) * 0.06, 0.01, 0.2);
      float rxz = length(pos.xz);
      if (rxz > DISK_INNER - 1.0 && rxz < DISK_OUTER + 1.0) {
        float slab = mix(0.05, 0.22, smoothstep(DISK_INNER, DISK_OUTER, rxz));
        float vy = max(abs(vel.y), 0.001);
        float band = slab * 3.0;
        float ay = abs(pos.y);
        if (ay < band) ds = min(ds, (slab * 0.3) / vy);
        else if (pos.y * vel.y < 0.0) ds = min(ds, (ay - band) / vy);
        ds = max(ds, 0.003);
      }

      prev = pos;
      vec3 a0 = geodesicAcc(pos, vel);
      vel += a0 * (0.5 * ds);
      pos += vel * ds;
      vec3 a1 = geodesicAcc(pos, vel);
      vel += a1 * (0.5 * ds);
      vel = normalize(vel);

      vec3 mid = mix(prev, pos, 0.5);
      bool nearHemi = dot(mid, ro) > 0.0;
      float midY = abs(mid.y);
      if (sil > 0.95) continue;
      if (sil > 0.5 && !nearHemi && midY < 0.12) continue;

      vec4 vol = diskSample(mid, vel, tAnim);
      if (vol.a > 1e-4 && transm > 0.01) {
        float lobe = smoothstep(0.01, 0.25, midY);
        float w = 1.0 + lobe * 1.15;
        float od = vol.a * ds * w;
        float absb = 1.0 - exp(-od);
        accCol += vol.rgb * transm * absb / max(vol.a, 0.001);
        transm *= exp(-od);
      }
      if (transm < 0.01) break;
    }

    if (hitH) sil = max(sil, 1.0);

    float camDist = length(ro);

    vec3 frontCol = vec3(0.0);
    float frontW = 0.0;
    if (abs(rd.y) > 0.0008) {
      float tHit = -ro.y / rd.y;
      if (tHit > 0.03 && tHit < camDist * 0.98) {
        vec3 pf = ro + rd * tHit;
        float pR = length(pf.xz);
        if (pR > DISK_INNER * 0.9 && pR < DISK_OUTER && length(pf) > HORIZON * 1.1 && dot(pf, ro) > 0.0) {
          float closer = smoothstep(camDist, camDist * 0.2, tHit);
          vec4 fv = diskSample(pf, rd, tAnim);
          frontCol = fv.rgb * (2.4 * (0.5 + closer));
          frontW = length(frontCol);
        }
      }
    }
    float frontMask = smoothstep(0.03, 0.28, frontW);

    vec3 farCol = vec3(0.0);
    if (abs(rd.y) > 0.0008) {
      float tFar = -ro.y / rd.y;
      if (tFar > camDist * 1.02 && tFar < camDist * 4.0) {
        vec3 pFar = ro + rd * tFar;
        float fR = length(pFar.xz);
        if (fR > DISK_INNER && fR < DISK_OUTER && dot(pFar, ro) < 0.0) {
          vec4 farV = diskSample(pFar, rd, tAnim);
          float ring = exp(-pow((b0 - PHOTON * 1.15) * 2.2, 2.0));
          float wing = exp(-pow((b0 - PHOTON * 1.55) * 1.1, 2.0)) * 0.35;
          farCol = farV.rgb * (ring + wing);
        }
      }
    }

    vec3 color;
    float alpha;
    if (sil > 0.72) {
      color = frontCol * frontMask;
      alpha = live;
    } else {
      color = accCol;
      color += farCol * 0.95;
      color += frontCol * frontMask * 0.7;
      float ph = exp(-pow((b0 - PHOTON) * 5.2, 2.0));
      float phG = exp(-pow((b0 - PHOTON) * 1.9, 2.0));
      color += vec3(1.15, 1.08, 1.0) * ph * (0.7 + uEnergy * 0.15);
      color += vec3(0.55, 0.75, 1.15) * phG * 0.2;
      color += vec3(1.1, 0.55, 0.2) * ph * 0.15;
      alpha = clamp(length(color) * 0.55 + (1.0 - transm) * 0.45, 0.0, 1.0) * live;
    }

    float bridge = smoothstep(0.75, 0.15, sil) * smoothstep(1.0, 0.65, sil);
    float phB = exp(-pow((b0 - PHOTON) * 4.2, 2.0));
    float sideCue = exp(-pow((b0 - PHOTON * 1.4) * 1.4, 2.0));
    color += vec3(1.1, 0.95, 0.85) * phB * bridge * 0.55;
    color += farCol * (bridge * 0.55 + sideCue * 0.45);
    color += accCol * sideCue * 0.35;

    color = color / (1.0 + color * 0.95);
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    color = mix(vec3(luma), color, 1.45);
    color = max(color, vec3(0.0));
    color.r = min(color.r * 1.12, 1.5);
    color.g = min(color.g * 0.95, 1.25);
    color.b = min(color.b * 0.92, 1.2);
    color = pow(color, vec3(0.92));
    color *= live;

    if (alpha < 0.01) discard;
    gl_FragColor = vec4(color, alpha);
  }
`;

export function createBlackHole({ mobile = false } = {}) {
  const group = new THREE.Group();
  group.name = 'proceduralBlackHole';

  const horizon = new THREE.Mesh(
    new THREE.SphereGeometry(1, mobile ? 16 : 28, mobile ? 12 : 20),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      toneMapped: false,
      fog: false,
      depthWrite: true,
      depthTest: true,
    })
  );
  horizon.name = 'horizon';
  horizon.scale.setScalar(2.48);
  horizon.renderOrder = 2;
  horizon.visible = false;
  horizon.userData.voidR = 2.48;

  const uniforms = {
    uTime: { value: 0 },
    uFade: { value: 0 },
    uEnergy: { value: 0 },
    uZoom: { value: 0 },
    uMotion: { value: 0.9 },
    uBhCenter: { value: new THREE.Vector3() },
    uBhScale: { value: 1 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uQuality: { value: mobile ? 0.55 : 0.92 },
  };

  const diskMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.BackSide,
    toneMapped: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });

  const diskVolume = new THREE.Mesh(
    new THREE.SphereGeometry(1, mobile ? 16 : 32, mobile ? 12 : 24),
    diskMat
  );
  diskVolume.name = 'diskVolume';
  diskVolume.scale.setScalar(52);
  diskVolume.renderOrder = 6;
  diskVolume.frustumCulled = false;

  group.add(horizon, diskVolume);
  group.userData = {
    uniforms,
    horizon,
    voidDisc: null,
    diskVolume,
    disc: diskVolume,
    discMat: diskMat,
    voidPlate: horizon,
    voidSphere: horizon,
    hasNasaDisk: true,
    time: 0,
    mobile,
  };
  group.visible = false;
  return group;
}

export function updateBlackHole(
  group,
  dt,
  pull = 0,
  collapse = 0,
  camera = null,
  fade = 1,
  energy = 0,
  zoom = 0,
  scrollSpin = 0
) {
  if (!group) return;
  const ud = group.userData;
  const { uniforms, diskVolume, horizon } = ud;

  const fadeAmt = Math.max(0, Math.min(1, fade));
  const live = Math.max(0, 1 - collapse) * fadeAmt;
  const p = Math.max(0, Math.min(1, pull));
  const visible = live > 0.02 && (p > 0.01 || fadeAmt > 0.02);
  group.visible = visible;
  if (!visible) return;

  ud.time = (ud.time || 0) + dt;
  void scrollSpin;

  group.getWorldPosition(_tmp);
  const s = Math.max(0.01, Math.abs(group.scale.x) || 1);

  uniforms.uTime.value = ud.time;
  uniforms.uFade.value = live;
  uniforms.uEnergy.value = Math.max(0, Math.min(1.5, energy));
  uniforms.uZoom.value = Math.max(0, Math.min(1, zoom));
  uniforms.uMotion.value = 0.9;
  uniforms.uBhCenter.value.copy(_tmp);
  uniforms.uBhScale.value = s;
  uniforms.uQuality.value = ud.mobile ? 0.55 : 0.92;
  if (typeof window !== 'undefined') {
    uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
  }

  if (horizon) {
    horizon.visible = live > 0.05;
    horizon.scale.setScalar(horizon.userData.voidR || 2.48);
  }
  if (diskVolume) {
    diskVolume.scale.setScalar(52);
    diskVolume.visible = true;
  }
}
