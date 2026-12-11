// soup.js — the star of the show: a big ceramic bowl of animated broth with
// floating veggies, meat chunks, (very unfortunately) poop, a chrome spoon,
// rising steam, splash particles, and a fly that likes the poop.
import * as THREE from 'three';
import { LAYOUT } from './diner.js';

// ---------------------------------------------------------------- catalog
export const DEFS = {
  pea:      { points: 10,  kind: 'veggie', hit: 0.052, lift: -0.010 },
  carrot:   { points: 10,  kind: 'veggie', hit: 0.058, lift: -0.004 },
  bean:     { points: 15,  kind: 'veggie', hit: 0.062, lift: -0.006 },
  corn:     { points: 10,  kind: 'veggie', hit: 0.048, lift: -0.007 },
  potato:   { points: 15,  kind: 'veggie', hit: 0.068, lift: -0.006 },
  mushroom: { points: 15,  kind: 'veggie', hit: 0.062, lift: 0.000 },
  tomato:   { points: 15,  kind: 'veggie', hit: 0.066, lift: -0.005 },
  meat:     { points: 25,  kind: 'meat',   hit: 0.082, lift: 0.002 },
  bone:     { points: 50,  kind: 'meat',   hit: 0.098, lift: 0.004 },
  poop:     { points: -50, kind: 'poop',   hit: 0.075, lift: -0.048 },
};

// Relative spawn weights for the vegetable varieties.
export const VEG_WEIGHTS = {
  pea: 1.5, carrot: 1.4, corn: 1.3, bean: 1.1,
  mushroom: 1.0, potato: 0.9, tomato: 0.8,
};

// ---------------------------------------------------------------- shared assets
const std = (color, rough = 0.55) => new THREE.MeshStandardMaterial({ color, roughness: rough });

const M = {
  pea: std(0x6fae3f, 0.5),
  carrot: std(0xe8722a, 0.5),
  carrotCore: std(0xf5a35c, 0.5),
  bean: std(0x4c8f39, 0.5),
  corn: std(0xf0c33c, 0.45),
  potato: std(0xe7d4a4, 0.62),
  mushCap: std(0xead9bd, 0.55),
  mushGill: std(0xd2ba92, 0.7),
  tomato: std(0xd64530, 0.38),
  meat: std(0x8a4a33, 0.62),
  meatDark: std(0x6f3826, 0.66),
  bone: std(0xefe6d2, 0.4),
  poop: new THREE.MeshPhysicalMaterial({
    color: 0x4a2d15, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25,
  }),
};

const GEO = {
  pea: new THREE.SphereGeometry(0.022, 12, 10),
  carrotCoin: new THREE.CylinderGeometry(0.034, 0.037, 0.018, 14),
  carrotCore: new THREE.CylinderGeometry(0.015, 0.015, 0.021, 10),
  bean: new THREE.CapsuleGeometry(0.013, 0.05, 4, 10),
  corn: new THREE.SphereGeometry(0.017, 10, 8),
  potato: new THREE.DodecahedronGeometry(0.036, 0),
  mushCap: new THREE.CylinderGeometry(0.032, 0.037, 0.014, 14),
  mushGill: new THREE.CylinderGeometry(0.030, 0.034, 0.007, 14),
  tomato: new THREE.BoxGeometry(0.048, 0.034, 0.048),
  meatBlob: new THREE.IcosahedronGeometry(0.055, 1),
  meatBit: new THREE.IcosahedronGeometry(0.028, 0),
  boneShaft: new THREE.CapsuleGeometry(0.011, 0.085, 4, 8),
  boneEnd: new THREE.SphereGeometry(0.018, 10, 8),
  poopRing1: new THREE.TorusGeometry(0.050, 0.021, 12, 20),
  poopRing2: new THREE.TorusGeometry(0.037, 0.017, 12, 18),
  poopRing3: new THREE.TorusGeometry(0.025, 0.0135, 10, 16),
  poopTip: new THREE.ConeGeometry(0.013, 0.034, 10),
  poopStain: new THREE.CircleGeometry(0.055, 20),
};

const hash3 = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

// Lumpy, hand-displaced meat blob (unique geometry per chunk).
function jitteredMeatGeo() {
  const geo = GEO.meatBlob.clone();
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = 1 + (hash3(v.x * 12.9, v.y * 78.2, v.z * 37.7) - 0.5) * 0.5;
    v.multiplyScalar(n);
    v.y *= 0.82;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------- ingredient factories
function makePea() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(GEO.pea, M.pea);
  m.scale.set(1, 0.88, 1);
  g.add(m);
  return g;
}

function makeCarrot() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(GEO.carrotCoin, M.carrot));
  g.add(new THREE.Mesh(GEO.carrotCore, M.carrotCore));
  return g;
}

function makeBean() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(GEO.bean, M.bean);
  m.rotation.z = Math.PI / 2;
  g.add(m);
  return g;
}

function makeCorn() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(GEO.corn, M.corn);
  m.scale.set(1, 0.72, 0.85);
  g.add(m);
  return g;
}

function makePotato() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(GEO.potato, M.potato);
  m.scale.set(1.1, 0.8, 1);
  g.add(m);
  return g;
}

function makeMushroom() {
  const g = new THREE.Group();
  const cap = new THREE.Mesh(GEO.mushCap, M.mushCap);
  cap.position.y = 0.008;
  const gill = new THREE.Mesh(GEO.mushGill, M.mushGill);
  gill.position.y = -0.002;
  g.add(cap, gill);
  return g;
}

function makeTomato() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(GEO.tomato, M.tomato);
  m.scale.setScalar(0.9 + Math.random() * 0.2);
  g.add(m);
  return g;
}

function makeMeat() {
  const g = new THREE.Group();
  const blob = new THREE.Mesh(jitteredMeatGeo(), M.meat);
  blob.castShadow = true;
  blob.userData.ownGeo = true;
  const bit = new THREE.Mesh(GEO.meatBit, M.meatDark);
  bit.position.set(0.032, 0.018, -0.022);
  g.add(blob, bit);
  g.userData.ownGeos = [blob.geometry];
  return g;
}

function makeBoneMeat() {
  const g = makeMeat();
  const bone = new THREE.Group();
  const shaft = new THREE.Mesh(GEO.boneShaft, M.bone);
  shaft.rotation.z = Math.PI / 2;
  bone.add(shaft);
  for (const s of [-1, 1]) {
    for (const o of [-1, 1]) {
      const end = new THREE.Mesh(GEO.boneEnd, M.bone);
      end.position.set(s * 0.052, 0, o * 0.011);
      bone.add(end);
    }
  }
  bone.position.y = 0.032;
  bone.rotation.z = 0.18;
  g.add(bone);
  return g;
}

function makePoop() {
  const g = new THREE.Group();
  const rings = [
    [GEO.poopRing1, 0.021, 0],
    [GEO.poopRing2, 0.052, 0.004],
    [GEO.poopRing3, 0.079, -0.003],
  ];
  for (const [geo, y, off] of rings) {
    const m = new THREE.Mesh(geo, M.poop);
    m.rotation.x = -Math.PI / 2;
    m.position.set(off, y, -off * 0.6);
    g.add(m);
  }
  const tip = new THREE.Mesh(GEO.poopTip, M.poop);
  tip.position.y = 0.104;
  g.add(tip);
  // iceberg hint: a faint stain in the broth where the submerged mass sits
  const stain = new THREE.Mesh(GEO.poopStain, new THREE.MeshBasicMaterial({
    color: 0x241505, transparent: true, opacity: 0.26, depthWrite: false,
  }));
  stain.name = 'stain';
  stain.rotation.x = -Math.PI / 2;
  g.add(stain);
  g.scale.setScalar(0.58 + Math.random() * 0.16);
  return g;
}

const MAKERS = {
  pea: makePea, carrot: makeCarrot, bean: makeBean, corn: makeCorn,
  potato: makePotato, mushroom: makeMushroom, tomato: makeTomato,
  meat: makeMeat, bone: makeBoneMeat, poop: makePoop,
};

// ---------------------------------------------------------------- soup surface shader
const SOUP_VERT = /* glsl */`
uniform float uTime;
uniform vec4 uRipples[6];
varying vec3 vPos;
varying float vWave;

void main() {
  vec3 p = position;
  float w = 0.0;
  w += sin(p.x * 17.0 + uTime * 1.6) * 0.0045;
  w += sin(p.z * 21.0 - uTime * 2.2) * 0.0040;
  w += sin((p.x + p.z) * 29.0 + uTime * 2.9) * 0.0025;
  w += sin((p.x - p.z * 1.7) * 43.0 - uTime * 3.7) * 0.0015;
  for (int i = 0; i < 6; i++) {
    vec4 r = uRipples[i];
    float age = uTime - r.z;
    if (r.w > 0.001 && age > 0.0 && age < 2.5) {
      float d = distance(p.xz, r.xy);
      float ring = sin(d * 60.0 - age * 13.0);
      w += ring * exp(-d * 5.0) * exp(-age * 2.0) * r.w * 0.022;
    }
  }
  p.y += w;
  vWave = w;
  vPos = p;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const SOUP_FRAG = /* glsl */`
uniform float uTime;
uniform float uRadius;
uniform vec3 uSpoon; // xz = aim point on the broth, z-comp = shadow strength
varying vec3 vPos;
varying float vWave;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p *= 2.13;
    a *= 0.5;
  }
  return v;
}

void main() {
  float r = length(vPos.xz) / uRadius;
  vec3 deep = vec3(0.26, 0.12, 0.028);
  vec3 mid  = vec3(0.52, 0.28, 0.065);
  vec3 lite = vec3(0.72, 0.45, 0.15);
  vec3 col = mix(lite, mid, smoothstep(0.05, 0.75, r));
  col = mix(col, deep, smoothstep(0.72, 1.0, r));

  float swirl = fbm(vPos.xz * 7.5 + vec2(uTime * 0.13, -uTime * 0.09));
  col += (swirl - 0.5) * 0.10;

  float glint = pow(vnoise(vPos.xz * 34.0 + uTime * 0.35), 10.0);
  col += vec3(1.0, 0.85, 0.55) * glint * 0.55;

  col += vec3(1.0, 0.9, 0.65) * smoothstep(0.005, 0.013, vWave) * 0.10;

  col = mix(col, col * 0.55, smoothstep(0.88, 1.0, r));

  // soft drop-shadow hint: where the spoon will land
  float sd = distance(vPos.xz, uSpoon.xy);
  col *= 1.0 - uSpoon.z * 0.55 * (1.0 - smoothstep(0.03, 0.11, sd));

  gl_FragColor = vec4(col, 1.0);
}
`;

// ---------------------------------------------------------------- builder
export function buildSoup(scene, camera) {
  const group = new THREE.Group();
  group.position.set(LAYOUT.tableX, LAYOUT.tableTopY, LAYOUT.tableZ);
  scene.add(group);

  // ----- bowl -----------------------------------------------------------------
  const profile = [
    [0.0, 0.012], [0.15, 0.014], [0.27, 0.035], [0.35, 0.08],
    [0.41, 0.15], [0.44, 0.20], [0.447, 0.212],
    [0.432, 0.202], [0.40, 0.14], [0.355, 0.06], [0.30, 0.02],
    [0.22, 0.004], [0.20, 0.0], [0.0, 0.0],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const bowl = new THREE.Mesh(
    new THREE.LatheGeometry(profile, 48),
    new THREE.MeshStandardMaterial({
      color: 0xf7f3ea, roughness: 0.16, side: THREE.DoubleSide,
    })
  );
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  group.add(bowl);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.4435, 0.009, 10, 48),
    new THREE.MeshStandardMaterial({ color: 0x2f8d7d, roughness: 0.3 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.207;
  group.add(rim);

  // ----- soup surface -------------------------------------------------------------
  const soupGeo = new THREE.CircleGeometry(LAYOUT.soupRadius, 72);
  soupGeo.rotateX(-Math.PI / 2);
  const soupUniforms = {
    uTime: { value: 0 },
    uRipples: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -100, 0)) },
    uRadius: { value: LAYOUT.soupRadius },
    uSpoon: { value: new THREE.Vector3(0, 0, 0) },
  };
  const soupMesh = new THREE.Mesh(soupGeo, new THREE.ShaderMaterial({
    uniforms: soupUniforms,
    vertexShader: SOUP_VERT,
    fragmentShader: SOUP_FRAG,
  }));
  soupMesh.position.y = LAYOUT.soupLocalY;
  group.add(soupMesh);

  let rippleIdx = 0;
  function addRipple(x, z, amp) {
    const v = soupUniforms.uRipples.value[rippleIdx];
    v.set(x, z, soupUniforms.uTime.value, amp);
    rippleIdx = (rippleIdx + 1) % 6;
  }

  // ----- spoon: natural shape, gripped at a fixed offset; the sleeve is the arm -----
  const spoon = new THREE.Group();
  // satin steel: mirror chrome under the pendant spot blooms into a white ball
  const matSpoon = new THREE.MeshStandardMaterial({
    color: 0xaeb6bf, metalness: 0.55, roughness: 0.42, side: THREE.DoubleSide,
  });
  const matSkin = new THREE.MeshStandardMaterial({ color: 0xd9a886, roughness: 0.6 });
  const matSleeve = new THREE.MeshStandardMaterial({ color: 0x2f8d7d, roughness: 0.6 });

  // scoop -> fist offset in camera space: the hand floats to the RIGHT of the bowl
  // (clear of the rim), with the sleeve arm reaching in from the right edge
  const GRIP = new THREE.Vector3(0.55, 0.05, 0.15);
  const gripQ = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0), GRIP.clone().normalize()
  );

  const scoop = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    matSpoon
  );
  scoop.scale.set(1.1, 0.5, 0.95); // shallow oval bowl
  scoop.rotation.x = Math.PI / 2;  // opening faces up toward the viewer (scooping)
  scoop.castShadow = true;
  const scoopRim = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.004, 8, 24), matSpoon);
  scoopRim.rotation.x = Math.PI / 2;
  scoopRim.scale.set(1.1, 0.95, 1);
  // a little broth held in the scoop
  const scoopBroth = new THREE.Mesh(
    new THREE.CircleGeometry(0.043, 18),
    new THREE.MeshStandardMaterial({ color: 0x9c6a20, roughness: 0.25 })
  );
  scoopBroth.scale.set(1.05, 0.9, 1);
  scoopBroth.position.z = 0.002;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.07, 8), matSpoon);
  neck.position.copy(GRIP).multiplyScalar(0.12);
  neck.quaternion.copy(gripQ);
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.42, 4, 10), matSpoon);
  handle.position.copy(GRIP).multiplyScalar(0.5);
  handle.quaternion.copy(gripQ);
  handle.castShadow = true;
  const fist = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), matSkin);
  fist.scale.set(1.15, 0.95, 1);
  fist.position.copy(GRIP).multiplyScalar(0.95);
  fist.quaternion.copy(gripQ);
  spoon.add(scoop, scoopRim, scoopBroth, neck, handle, fist);
  spoon.visible = false;
  camera.add(spoon); // first-person: spoon lives in camera space

  // the arm: sleeve reaching in from off-screen right to the floating fist
  const SLEEVE_FROM = new THREE.Vector3(1.25, 0.02, -0.5);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.052, 1, 10), matSleeve);
  sleeve.visible = false;
  camera.add(sleeve);

  const UP_CAM = new THREE.Vector3(0, 1, 0);
  const _aimCam = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _sleeveTo = new THREE.Vector3();
  const _sh = new THREE.Vector3();
  const spoonWorldHit = new THREE.Vector3();
  spoon.position.copy(GRIP);
  let spoonVisible = false;
  let dipT = -1;

  function setSpoonTarget(worldHit, visible) {
    spoonWorldHit.copy(worldHit);
    spoonVisible = visible;
    spoon.visible = visible;
  }

  function scoopDip() { dipT = 0; }

  // ----- steam -----------------------------------------------------------------------
  const STEAM_N = 64;
  const sPos = new Float32Array(STEAM_N * 3);
  const sLife = new Float32Array(STEAM_N);
  const sSize = new Float32Array(STEAM_N);
  const steamData = [];
  for (let i = 0; i < STEAM_N; i++) {
    steamData.push({
      life: Math.random() * 3,
      max: 2.4 + Math.random() * 2,
      r0: 0.05 + Math.random() * 0.26,
      a0: Math.random() * Math.PI * 2,
      swirl: (Math.random() - 0.5) * 1.6,
    });
    sSize[i] = 0.05 + Math.random() * 0.06;
  }
  const steamGeo = new THREE.BufferGeometry();
  steamGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  steamGeo.setAttribute('aLife', new THREE.BufferAttribute(sLife, 1));
  steamGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
  const steamMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */`
      attribute float aLife;
      attribute float aSize;
      varying float vLife;
      void main() {
        vLife = aLife;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (1.0 + vLife * 1.5) * (260.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying float vLife;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float alpha = smoothstep(0.5, 0.06, d);
        float fade = sin(vLife * 3.14159);
        gl_FragColor = vec4(vec3(1.0, 0.94, 0.85), alpha * fade * 0.11);
      }`,
    transparent: true,
    depthWrite: false,
  });
  const steam = new THREE.Points(steamGeo, steamMat);
  steam.frustumCulled = false;
  group.add(steam);

  // ----- splash / sparkle bursts ----------------------------------------------------------
  const bursts = [];
  function burst(pos, color, n = 14, speed = 0.8) {
    const positions = new Float32Array(n * 3);
    const vels = [];
    for (let i = 0; i < n; i++) {
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.9);
      vels.push(new THREE.Vector3(Math.cos(a) * sp * 0.6, (0.5 + Math.random()) * sp, Math.sin(a) * sp * 0.6));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color, size: 0.016, transparent: true, opacity: 1, depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    group.add(pts);
    bursts.push({ pts, vels, age: 0, life: 0.55 });
  }

  // ----- the fly -------------------------------------------------------------------------
  const fly = new THREE.Group();
  const flyBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.0075, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.4 })
  );
  const wingMat = new THREE.MeshBasicMaterial({
    color: 0xdddddd, transparent: true, opacity: 0.45, side: THREE.DoubleSide,
  });
  const wingL = new THREE.Mesh(new THREE.PlaneGeometry(0.016, 0.009), wingMat);
  wingL.position.set(-0.009, 0.005, 0);
  const wingR = new THREE.Mesh(new THREE.PlaneGeometry(0.016, 0.009), wingMat);
  wingR.position.set(0.009, 0.005, 0);
  fly.add(flyBody, wingL, wingR);
  fly.visible = false;
  group.add(fly);
  const flyState = { target: null, angle: 0 };

  // ----- ingredients ---------------------------------------------------------------------------
  const items = [];

  function spawn(type) {
    const def = DEFS[type];
    const mesh = MAKERS[type](def);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    // keep the iceberg stain exactly at broth level regardless of group scale
    if (type === 'poop') {
      const stain = mesh.getObjectByName('stain');
      if (stain) stain.position.y = (0.016 - def.lift) / mesh.scale.y;
    }
    const angle = Math.random() * Math.PI * 2;
    const radius = 0.06 + Math.sqrt(Math.random()) * (LAYOUT.soupRadius - 0.13);
    mesh.position.set(
      Math.cos(angle) * radius,
      LAYOUT.soupLocalY + def.lift,
      Math.sin(angle) * radius
    );
    group.add(mesh);
    const item = {
      mesh, type, def,
      angle, radius,
      phase: Math.random() * Math.PI * 2,
      bobAmp: 0.005 + Math.random() * 0.006,
      bobSpd: 1.1 + Math.random() * 1.4,
      spin: (Math.random() - 0.5) * 0.9,
      driftSpd: (Math.random() - 0.5) * 0.24,
      eating: null,
    };
    items.push(item);
    return item;
  }

  function pickAt(x, z) {
    let best = null;
    let bestD = Infinity;
    for (const item of items) {
      if (item.eating) continue;
      const d = Math.hypot(item.mesh.position.x - x, item.mesh.position.z - z);
      if (d < item.def.hit && d < bestD) { best = item; bestD = d; }
    }
    return best;
  }

  function eatItem(item) {
    // fly toward wherever the spoon currently is (spoon lives in camera space)
    const to = new THREE.Vector3();
    spoon.getWorldPosition(to);
    group.worldToLocal(to);
    item.eating = {
      t0: soupUniforms.uTime.value,
      from: item.mesh.position.clone(),
      to,
    };
    if (flyState.target === item) flyState.target = null;
  }

  function disposeItem(item) {
    group.remove(item.mesh);
    if (item.mesh.userData.ownGeos) {
      for (const g of item.mesh.userData.ownGeos) g.dispose();
    }
    const i = items.indexOf(item);
    if (i >= 0) items.splice(i, 1);
  }

  function countKind(kind) {
    let n = 0;
    for (const it of items) if (it.def.kind === kind && !it.eating) n++;
    return n;
  }

  function clearItems() {
    for (let i = items.length - 1; i >= 0; i--) disposeItem(items[i]);
    flyState.target = null;
  }

  // ----- per-frame update ----------------------------------------------------------------------------
  function update(t, dt) {
    soupUniforms.uTime.value = t;

    // ingredients
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      if (item.eating) {
        const k = (t - item.eating.t0) / 0.24;
        if (k >= 1) { disposeItem(item); continue; }
        const e = 1 - (1 - k) * (1 - k); // ease-out
        item.mesh.position.lerpVectors(item.eating.from, item.eating.to, e);
        item.mesh.position.y += e * 0.1; // lift toward the "mouth"
        const s = Math.max(0.001, 1 - e);
        item.mesh.scale.setScalar(s);
        item.mesh.rotation.y += dt * 7;
      } else {
        item.angle += item.driftSpd * dt;
        const bob = Math.sin(t * item.bobSpd + item.phase) * item.bobAmp;
        item.mesh.position.set(
          Math.cos(item.angle) * item.radius,
          LAYOUT.soupLocalY + item.def.lift + bob,
          Math.sin(item.angle) * item.radius
        );
        item.mesh.rotation.y += item.spin * dt;
        item.mesh.rotation.z = Math.sin(t * 0.9 + item.phase) * 0.06;
      }
    }

    // spoon tracks the aim in camera space; the sleeve arm extends to the fist
    if (spoonVisible) {
      _aimCam.copy(spoonWorldHit);
      camera.worldToLocal(_aimCam);
      const dipK = dipT >= 0 ? Math.sin(Math.PI * Math.min(dipT / 0.3, 1)) : 0;
      if (dipT >= 0) { dipT += dt; if (dipT > 0.32) dipT = -1; }
      // hover above the rim, then plunge along world-down (camera-space approx)
      _aimCam.y += 0.14 - dipK * 0.064;
      _aimCam.z -= dipK * 0.029;
      spoon.position.lerp(_aimCam, 1 - Math.exp(-16 * dt));
      _sleeveTo.copy(spoon.position).addScaledVector(GRIP, 0.82);
      _dir.subVectors(_sleeveTo, SLEEVE_FROM);
      const len = _dir.length();
      sleeve.visible = true;
      sleeve.position.copy(SLEEVE_FROM).addScaledVector(_dir, 0.5);
      sleeve.quaternion.setFromUnitVectors(UP_CAM, _dir.normalize());
      sleeve.scale.set(1, len, 1);
    } else {
      sleeve.visible = false;
    }

    // drop-shadow hint on the broth under the spoon
    _sh.copy(spoonWorldHit);
    group.worldToLocal(_sh);
    soupUniforms.uSpoon.value.set(
      _sh.x, _sh.z,
      THREE.MathUtils.damp(soupUniforms.uSpoon.value.z, spoonVisible ? 1 : 0, 12, dt)
    );

    // steam
    for (let i = 0; i < STEAM_N; i++) {
      const d = steamData[i];
      d.life += dt;
      if (d.life >= d.max) {
        d.life = 0;
        d.r0 = 0.05 + Math.random() * 0.26;
        d.a0 = Math.random() * Math.PI * 2;
        d.swirl = (Math.random() - 0.5) * 1.6;
      }
      const k = d.life / d.max;
      const rr = d.r0 * (1 + k * 1.1);
      const aa = d.a0 + d.life * d.swirl;
      sPos[i * 3] = Math.cos(aa) * rr;
      sPos[i * 3 + 1] = LAYOUT.soupLocalY + 0.02 + k * 0.42;
      sPos[i * 3 + 2] = Math.sin(aa) * rr;
      sLife[i] = k;
    }
    steamGeo.attributes.position.needsUpdate = true;
    steamGeo.attributes.aLife.needsUpdate = true;

    // bursts
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age += dt;
      const k = b.age / b.life;
      if (k >= 1) {
        group.remove(b.pts);
        b.pts.geometry.dispose();
        b.pts.material.dispose();
        bursts.splice(i, 1);
        continue;
      }
      const pos = b.pts.geometry.attributes.position;
      for (let j = 0; j < b.vels.length; j++) {
        const v = b.vels[j];
        v.y -= 2.6 * dt;
        pos.setXYZ(j, pos.getX(j) + v.x * dt, pos.getY(j) + v.y * dt, pos.getZ(j) + v.z * dt);
      }
      pos.needsUpdate = true;
      b.pts.material.opacity = 1 - k;
    }

    // fly: orbit a random poop, or vanish when there's nothing to disturb
    if (flyState.target && (flyState.target.eating || !items.includes(flyState.target))) {
      flyState.target = null;
    }
    if (!flyState.target) {
      const poops = items.filter((it) => it.type === 'poop' && !it.eating);
      flyState.target = poops.length ? poops[(Math.random() * poops.length) | 0] : null;
    }
    if (flyState.target) {
      fly.visible = true;
      flyState.angle += dt * 6.5;
      const p = flyState.target.mesh.position;
      const r = 0.06;
      fly.position.set(
        p.x + Math.cos(flyState.angle) * r,
        LAYOUT.soupLocalY + 0.035 + Math.sin(t * 8) * 0.012,
        p.z + Math.sin(flyState.angle) * r
      );
      fly.rotation.y = -flyState.angle + Math.PI / 2;
      const flap = Math.sin(t * 55) * 0.8;
      wingL.rotation.z = 0.4 + flap;
      wingR.rotation.z = -0.4 - flap;
    } else {
      fly.visible = false;
    }
  }

  return {
    group,
    items,
    spoon,
    soupWorldY: LAYOUT.tableTopY + LAYOUT.soupLocalY,
    surfaceLocalY: LAYOUT.soupLocalY,
    update,
    spawn,
    pickAt,
    eatItem,
    clearItems,
    addRipple,
    setSpoonTarget,
    scoopDip,
    burst,
    countKind,
  };
}