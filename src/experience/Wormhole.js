import * as THREE from 'three';

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Light-speed wormhole: streaking energy, chromatic swirl, nested tunnel depth. */
const FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uProgress;
  uniform float uOpacity;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec2 uv = vUv - 0.5;
    float r = length(uv) * 2.0;
    float a = atan(uv.y, uv.x);
    float depth = vUv.y;
    float speed = 2.2 + uProgress * 9.0;

    // Forward light-speed streaks (radial + longitudinal)
    float streak = 0.0;
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      float ang = a * (3.0 + fi) + uTime * (0.4 + fi * 0.15);
      float lane = fract(depth * (8.0 + fi * 2.0) - uTime * speed + fi * 0.17);
      float beam = smoothstep(0.12, 0.0, abs(lane - 0.5)) * smoothstep(1.3, 0.2, r);
      streak += beam * (0.55 - fi * 0.08) * (0.6 + 0.4 * sin(ang));
    }

    // Energy rings rushing toward camera
    float rings = fract(depth * 10.0 - uTime * speed * 1.15 + r * 0.5);
    rings = pow(smoothstep(0.55, 0.08, abs(rings - 0.5)), 1.6);

    // Plasma swirl
    float swirl = 0.5 + 0.5 * sin(a * 7.0 - depth * 18.0 + uTime * 3.5);
    float plasma = smoothstep(0.9, 0.15, r) * swirl;

    // Chromatic energy core
    vec3 cool = vec3(0.15, 0.45, 1.0);
    vec3 hot = vec3(0.85, 0.95, 1.0);
    vec3 violet = vec3(0.55, 0.2, 0.95);
    vec3 col = mix(cool, hot, rings);
    col = mix(col, violet, plasma * 0.55);
    col += hot * streak;
    col += vec3(0.2, 0.5, 1.0) * (1.0 - smoothstep(0.0, 0.9, r)) * 0.35;

    // Speckle sparkle (energy particles)
    float spark = step(0.992, hash(vec2(a * 40.0, floor(depth * 80.0 - uTime * speed * 20.0))));
    col += vec3(1.0) * spark * 1.2;

    float fade = smoothstep(1.35, 0.25, r) * uOpacity;
    float mouth = smoothstep(0.0, 0.12, uProgress) * (1.0 - smoothstep(0.82, 1.0, uProgress));
    gl_FragColor = vec4(col, fade * mouth);
  }
`;

/**
 * Scroll-scrubbed light-speed wormhole for Moon-film Beat G.
 */
export function createWormhole() {
  const group = new THREE.Group();
  group.name = 'wormhole';
  group.visible = false;

  const uniforms = {
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uOpacity: { value: 1 },
  };

  const makeTunnel = (radius, length, opacityScale, renderOrder) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: uniforms.uTime,
        uProgress: uniforms.uProgress,
        uOpacity: { value: opacityScale },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      side: THREE.BackSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 0.92, length, 64, 1, true),
      mat
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrder;
    return mesh;
  };

  const outer = makeTunnel(4.2, 56, 1.0, 6);
  const mid = makeTunnel(2.6, 52, 0.85, 7);
  const core = makeTunnel(1.35, 48, 0.7, 8);
  group.add(outer, mid, core);

  // Bright throat disc (event mouth)
  const mouth = new THREE.Mesh(
    new THREE.RingGeometry(0.15, 1.1, 48),
    new THREE.MeshBasicMaterial({
      color: 0xaaccff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  mouth.position.z = -22;
  mouth.renderOrder = 9;
  group.add(mouth);

  group.userData.uniforms = uniforms;
  group.userData.tunnels = [outer, mid, core];
  group.userData.mouth = mouth;
  return group;
}

/**
 * @param {THREE.Group} group
 * @param {number} progress 0→1 tunnel scrub
 * @param {number} dt
 * @param {{ origin?: THREE.Vector3, look?: THREE.Vector3 }} [opts]
 */
export function updateWormhole(group, progress, dt, opts = {}) {
  if (!group) return;
  const p = Math.max(0, Math.min(1, progress));
  group.visible = p > 0.02 && p < 0.98;
  const u = group.userData.uniforms;
  if (u) {
    u.uTime.value += dt * (1.0 + p * 2.5);
    u.uProgress.value = p;
    u.uOpacity.value = Math.min(1, p * 4) * (1 - Math.max(0, (p - 0.78) / 0.22));
  }
  if (opts.origin) group.position.copy(opts.origin);
  if (opts.look) group.lookAt(opts.look);

  const tunnels = group.userData.tunnels || [];
  tunnels.forEach((tunnel, i) => {
    tunnel.position.z = 24 - p * 52 - i * 1.5;
    if (tunnel.material?.uniforms?.uOpacity) {
      tunnel.material.uniforms.uOpacity.value = u.uOpacity.value * (1 - i * 0.12);
    }
  });
  const mouth = group.userData.mouth;
  if (mouth) {
    mouth.position.z = 24 - p * 52 - 18;
    mouth.material.opacity = 0.25 + p * 0.55;
    mouth.rotation.z = u.uTime.value * 0.8;
  }
}
