// Procedural 3D models for COUNTERVOID. All geometry/material instances are shared.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const COLORS = {
  accent: 0x2bf5ff,
  accentDim: 0x0e7c8c,
  hostile: 0xff2e88,
  hostileShot: 0xff6a3d,
  gold: 0xffc93c,
  shield: 0x6cffb0,
  bomb: 0xb36bff,
  white: 0xffffff,
};

// ---------- shared materials ----------
export const MAT = {
  hull: new THREE.MeshStandardMaterial({ color: 0x8a97b0, metalness: 0.75, roughness: 0.32, flatShading: true }),
  hullDark: new THREE.MeshStandardMaterial({ color: 0x323a4e, metalness: 0.7, roughness: 0.4, flatShading: true }),
  enemyDetail: new THREE.MeshStandardMaterial({ color: 0x6a6e8c, emissive: 0x1a0c22, metalness: 0.5, roughness: 0.4, flatShading: true }),
  enemyHull: new THREE.MeshStandardMaterial({ color: 0xc0587f, emissive: 0x4a1028, metalness: 0.35, roughness: 0.4, flatShading: true }),
  enemyHull2: new THREE.MeshStandardMaterial({ color: 0x8890b8, emissive: 0x241238, metalness: 0.45, roughness: 0.35, flatShading: true }),
  glass: new THREE.MeshStandardMaterial({ color: 0x0a2a35, emissive: 0x1aa8c0, emissiveIntensity: 0.8, metalness: 0.2, roughness: 0.1 }),
  accentGlow: new THREE.MeshBasicMaterial({ color: new THREE.Color(COLORS.accent).multiplyScalar(2.2) }),
  hostileGlow: new THREE.MeshBasicMaterial({ color: new THREE.Color(COLORS.hostile).multiplyScalar(2.2) }),
  goldGlow: new THREE.MeshBasicMaterial({ color: new THREE.Color(COLORS.gold).multiplyScalar(2) }),
  flame: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x55ddff).multiplyScalar(2.5), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
  rock: new THREE.MeshStandardMaterial({ color: 0x6b6460, metalness: 0.1, roughness: 0.9, flatShading: true }),
  shieldBubble: new THREE.MeshBasicMaterial({ color: new THREE.Color(COLORS.shield).multiplyScalar(1.4), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, wireframe: true }),
};

function centerZ(g: THREE.BufferGeometry) {
  g.computeBoundingBox();
  const b = g.boundingBox!;
  g.translate(0, 0, -(b.min.z + b.max.z) / 2);
  return g;
}

function extrude(points: [number, number][], depth: number, bevel = 0.1, bevelSegs = 1) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: bevelSegs, curveSegments: 4 });
  return centerZ(g);
}

function mirrorY(pts: [number, number][]): [number, number][] {
  // pts describe upper half from nose to tail; produce closed outline
  const lower = pts.slice(1, -1).reverse().map(([x, y]) => [x, -y] as [number, number]);
  return [...pts, ...lower];
}

function nonIndexed(g: THREE.BufferGeometry) {
  return g.index ? g.toNonIndexed() : g;
}
function merge(list: THREE.BufferGeometry[]) {
  const norm = list.map((g) => {
    let n = nonIndexed(g);
    // strip attributes so merge works
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
    return n;
  });
  const m = mergeGeometries(norm, false)!;
  m.computeVertexNormals();
  return m;
}

// fresnel energy bubble with travelling hex-ish bands
export const SHIELD_MAT = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(COLORS.shield).multiplyScalar(1.6) } },
  vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
    void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform float uTime; uniform vec3 uColor; varying vec3 vN; varying vec3 vV; varying vec3 vP;
    void main(){
      // clamp: dot() can exceed 1.0 by rounding; pow() of a negative base is NaN on ANGLE/D3D (Edge, Chrome on Windows) and bloom smears it into black blocks
      float f = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.2);
      float breathe = 0.85 + 0.15 * sin(uTime * 3.0);
      float band = smoothstep(0.92, 1.0, sin(vP.y * 3.0 - uTime * 1.5) * 0.5 + 0.5) * 0.25;
      gl_FragColor = vec4(uColor * (f * 0.75 * breathe + band * f + 0.015), 1.0);
    }`,
});

// ---------- PLAYER ----------
const G_PLAYER = (() => {
  const body = extrude(
    mirrorY([
      [-2.1, 0],
      [-1.2, 0.28],
      [-0.2, 0.42],
      [0.25, 1.45],
      [0.95, 1.55],
      [0.75, 0.5],
      [1.25, 0.4],
      [1.25, 0],
    ]),
    0.32,
    0.12,
    2,
  );
  const spine = extrude(mirrorY([[-1.6, 0], [-0.4, 0.18], [1.0, 0.22], [1.0, 0]]), 0.62, 0.06);
  const finTop = new THREE.BoxGeometry(0.7, 0.08, 0.5);
  finTop.translate(0.7, 1.15, 0.12);
  const finBot = finTop.clone();
  finBot.translate(0, -2.3, 0);
  const hull = merge([body, spine, finTop, finBot]);

  const cockpit = new THREE.SphereGeometry(0.5, 12, 8);
  cockpit.scale(1.5, 0.45, 0.5);
  cockpit.translate(-0.75, 0, 0.3);

  const trimA = new THREE.BoxGeometry(0.9, 0.05, 0.05);
  trimA.rotateZ(-1.15);
  trimA.translate(0.35, 0.95, 0.2);
  const trimB = trimA.clone();
  trimB.scale(1, -1, 1);
  const nosetrim = new THREE.BoxGeometry(0.8, 0.04, 0.04);
  nosetrim.translate(-1.5, 0, 0.18);
  const trims = merge([trimA, trimB, nosetrim]);

  const nozzle = new THREE.CylinderGeometry(0.2, 0.26, 0.4, 8);
  nozzle.rotateZ(Math.PI / 2);
  const n1 = nozzle.clone().translate(1.35, 0.22, 0);
  const n2 = nozzle.clone().translate(1.35, -0.22, 0);
  const nozzles = merge([n1, n2]);

  const glowDisc = new THREE.CircleGeometry(0.17, 10);
  glowDisc.rotateY(Math.PI / 2);
  const gd1 = glowDisc.clone().translate(1.56, 0.22, 0);
  const gd2 = glowDisc.clone().translate(1.56, -0.22, 0);
  const engineGlow = merge([gd1, gd2]);

  const flame = new THREE.ConeGeometry(0.16, 1, 8, 1, true);
  flame.rotateZ(-Math.PI / 2); // tip to +x
  flame.translate(0.5, 0, 0);
  return { hull, cockpit, trims, nozzles, engineGlow, flame };
})();

export function buildPlayer() {
  const root = new THREE.Group();
  const roll = new THREE.Group(); // banking happens here
  root.add(roll);
  roll.add(new THREE.Mesh(G_PLAYER.hull, MAT.hull));
  roll.add(new THREE.Mesh(G_PLAYER.cockpit, MAT.glass));
  roll.add(new THREE.Mesh(G_PLAYER.trims, MAT.accentGlow));
  roll.add(new THREE.Mesh(G_PLAYER.nozzles, MAT.hullDark));
  roll.add(new THREE.Mesh(G_PLAYER.engineGlow, MAT.accentGlow));
  const flames: THREE.Mesh[] = [];
  for (const y of [0.22, -0.22]) {
    const f = new THREE.Mesh(G_PLAYER.flame, MAT.flame);
    f.position.set(1.55, y, 0);
    roll.add(f);
    flames.push(f);
  }
  // hitbox core indicator
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  core.position.z = 0.45;
  roll.add(core);
  // focus-mode hitbox ring
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(1.5), transparent: true, opacity: 0.9, depthWrite: false, depthTest: false }));
  ring.renderOrder = 12;
  ring.visible = false;
  ring.scale.setScalar(0.01);
  root.add(ring);
  // calm bubble aligned with the ship (no tumbling: a squashed ellipsoid that rotates reads as a flipping plate)
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.0, 32, 20), SHIELD_MAT);
  shield.scale.set(1.15, 0.9, 0.9);
  shield.position.x = 0.1;
  shield.visible = false;
  root.add(shield);
  return { root, roll, flames, shield, core, ring };
}

// ---------- ENEMIES ----------
const G_DART = (() => {
  const hull = extrude(mirrorY([[1.3, 0], [0.2, 0.3], [-0.6, 0.9], [-0.9, 0.85], [-0.5, 0.25], [-0.9, 0.2], [-0.9, 0]]), 0.3, 0.08);
  const eye = new THREE.OctahedronGeometry(0.22, 0);
  eye.scale(1.4, 0.8, 0.8);
  eye.translate(0.45, 0, 0.22);
  const spikes = merge([
    new THREE.ConeGeometry(0.08, 0.6, 4).rotateZ(Math.PI / 2).translate(-0.9, 0.55, 0),
    new THREE.ConeGeometry(0.08, 0.6, 4).rotateZ(Math.PI / 2).translate(-0.9, -0.55, 0),
  ]);
  return { hull, eye, spikes };
})();

const G_SPINNER = (() => {
  const ring = new THREE.TorusGeometry(0.95, 0.18, 6, 16);
  const core = new THREE.OctahedronGeometry(0.5, 0);
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const b = new THREE.BoxGeometry(0.25, 0.7, 0.12);
    b.translate(0, 1.25, 0);
    b.rotateZ((i / 4) * Math.PI * 2);
    blades.push(b);
  }
  return { ring, core, blades: merge(blades) };
})();

const G_GUNSHIP = (() => {
  const hull = extrude(
    mirrorY([[1.8, 0], [1.4, 0.55], [0.4, 0.75], [-0.4, 1.4], [-1.4, 1.4], [-1.1, 0.6], [-1.6, 0.5], [-1.6, 0]]),
    0.7,
    0.15,
    2,
  );
  const deck = extrude(mirrorY([[1.0, 0], [0.4, 0.35], [-1.0, 0.4], [-1.0, 0]]), 1.1, 0.08);
  const body = merge([hull, deck]);
  const turret = new THREE.CylinderGeometry(0.28, 0.34, 0.3, 8).rotateX(Math.PI / 2);
  const barrel = new THREE.BoxGeometry(0.7, 0.1, 0.1).translate(0.4, 0, 0);
  const t1 = merge([turret.clone(), barrel.clone()]).translate(-0.5, 0.95, 0.45);
  const t2 = merge([turret.clone(), barrel.clone()]).translate(-0.5, -0.95, 0.45);
  const turrets = merge([t1, t2]);
  const lights = merge([
    new THREE.BoxGeometry(0.9, 0.07, 0.07).translate(0.6, 0.42, 0.42),
    new THREE.BoxGeometry(0.9, 0.07, 0.07).translate(0.6, -0.42, 0.42),
    new THREE.SphereGeometry(0.16, 8, 6).translate(1.45, 0, 0.2),
  ]);
  // detail pass: dorsal ridge, side fins, engine pods, greebles, antenna, panel lights
  const detail = merge([
    extrude(mirrorY([[1.3, 0], [0.6, 0.16], [-1.3, 0.2], [-1.3, 0]]), 1.5, 0.05).translate(0, 0, 0.05), // dorsal ridge
    ...[1, -1].map((sy) => extrude([[-0.2, 1.35 * sy], [-1.5, 1.95 * sy], [-1.7, 1.85 * sy], [-1.0, 1.3 * sy]], 0.12, 0.03)), // swept fins
    ...[0.62, -0.62].map((y) => new THREE.CylinderGeometry(0.26, 0.32, 0.8, 10).rotateZ(Math.PI / 2).translate(-1.75, y, 0)), // engine pods
    ...[0.62, -0.62].map((y) => new THREE.TorusGeometry(0.27, 0.05, 5, 12).rotateY(Math.PI / 2).translate(-1.5, y, 0)), // pod rings
    ...[-0.6, -0.2, 0.2].flatMap((x) => [1, -1].map((sy) => new THREE.BoxGeometry(0.22, 0.14, 0.18).translate(x, 0.62 * sy, 0.5))), // deck greebles
    new THREE.CylinderGeometry(0.025, 0.025, 0.9, 4).rotateX(Math.PI / 2).translate(-0.7, 0, 1.1), // antenna mast
    new THREE.BoxGeometry(0.5, 0.04, 0.04).translate(-0.7, 0, 1.5), // antenna yard
    new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0.75, 0, 0.6), // bridge dome
  ]);
  const detailGlow = merge([
    ...[0.62, -0.62].map((y) => new THREE.CircleGeometry(0.22, 12).rotateY(-Math.PI / 2).translate(-2.16, y, 0)), // engine glow
    ...[1, -1].map((sy) => new THREE.BoxGeometry(1.1, 0.04, 0.04).translate(-0.9, 1.6 * sy, 0.08)), // fin light strips
    ...[0, 1, 2, 3].map((i) => new THREE.BoxGeometry(0.06, 0.06, 0.06).translate(0.9 - i * 0.35, 0, 0.82)), // ridge lights
  ]);
  return { body, turrets, lights, detail, detailGlow };
})();

const G_MINE = (() => {
  const core = new THREE.IcosahedronGeometry(0.55, 0);
  const spikes: THREE.BufferGeometry[] = [];
  const ico = new THREE.IcosahedronGeometry(1, 0);
  const pos = ico.getAttribute('position');
  const seen = new Set<string>();
  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i).normalize();
    const key = v.toArray().map((n) => n.toFixed(2)).join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    const c = new THREE.ConeGeometry(0.1, 0.5, 4);
    c.translate(0, 0.7, 0);
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v));
    spikes.push(c);
  }
  return { core, spikes: merge(spikes) };
})();

function makeRock(seed: number) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const pos = g.getAttribute('position');
  const v = new THREE.Vector3();
  // deterministic pseudo-noise per vertex position, keeps shared vertices welded
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.7 + seed * 1.7) * Math.sin(v.z * 3.3 + seed * 0.3);
    v.multiplyScalar(1 + n * 0.28 + Math.sin(seed + v.x * 7) * 0.05);
    pos.setXYZ(i, v.x, v.y * 0.85, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const G_ROCKS = [makeRock(1.3), makeRock(4.1), makeRock(7.7)];
const G_ORE = (() => {
  const parts: THREE.BufferGeometry[] = [];
  const dirs = [[0.6, 0.7, 0.4], [-0.7, 0.2, 0.7], [0.1, -0.8, 0.6], [0.8, -0.3, -0.5]];
  for (const [x, y, z] of dirs) {
    const v = new THREE.Vector3(x, y, z).normalize();
    const c = new THREE.OctahedronGeometry(0.22, 0).scale(0.7, 1.8, 0.7);
    c.translate(0, 0.95, 0);
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v));
    parts.push(c);
  }
  return merge(parts);
})();

export type EnemyKind = 'dart' | 'spinner' | 'gunship' | 'mine' | 'rock' | 'lancer';

export interface EnemyModel {
  root: THREE.Group;
  spin: THREE.Object3D; // part that rotates
  flashMats: THREE.MeshStandardMaterial[]; // materials that flash white on hit
  beam?: { tele: THREE.Mesh; core: THREE.Mesh; teleMat: THREE.MeshBasicMaterial; coreMat: THREE.MeshBasicMaterial };
}

const G_LANCER = (() => {
  const body = extrude(mirrorY([[1.6, 0], [0.6, 0.22], [-0.8, 0.35], [-1.3, 0.2], [-1.3, 0]]), 0.4, 0.08);
  const prongA = extrude([[1.9, 0.5], [0.2, 0.75], [-0.6, 1.1], [-0.4, 0.45], [0.4, 0.38]], 0.22, 0.05).translate(0, 0, 0);
  const prongB = prongA.clone().scale(1, -1, 1);
  const hull = merge([body, prongA, prongB]);
  const lens = new THREE.SphereGeometry(0.26, 10, 8).translate(1.55, 0, 0);
  const beam = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0, 0);
  return { hull, lens, beam };
})();

function hullMat(base: THREE.MeshStandardMaterial) {
  // each enemy gets its own clone of hull material so the hit-flash is per-enemy (pooled → created once)
  return base.clone();
}

export function buildEnemy(kind: EnemyKind, variant = 0): EnemyModel {
  const root = new THREE.Group();
  const spin = new THREE.Group();
  root.add(spin);
  const flashMats: THREE.MeshStandardMaterial[] = [];
  if (kind === 'dart') {
    const m = hullMat(MAT.enemyHull);
    flashMats.push(m);
    spin.add(new THREE.Mesh(G_DART.hull, m));
    spin.add(new THREE.Mesh(G_DART.eye, MAT.hostileGlow));
    spin.add(new THREE.Mesh(G_DART.spikes, MAT.enemyDetail));
  } else if (kind === 'spinner') {
    const m = hullMat(MAT.enemyHull2);
    flashMats.push(m);
    spin.add(new THREE.Mesh(G_SPINNER.ring, m));
    spin.add(new THREE.Mesh(G_SPINNER.blades, m));
    const core = new THREE.Mesh(G_SPINNER.core, MAT.hostileGlow);
    root.add(core);
  } else if (kind === 'gunship') {
    const m = hullMat(MAT.enemyHull);
    flashMats.push(m);
    spin.add(new THREE.Mesh(G_GUNSHIP.body, m));
    spin.add(new THREE.Mesh(G_GUNSHIP.turrets, MAT.enemyDetail));
    spin.add(new THREE.Mesh(G_GUNSHIP.lights, MAT.hostileGlow));
    spin.add(new THREE.Mesh(G_GUNSHIP.detail, MAT.enemyDetail));
    spin.add(new THREE.Mesh(G_GUNSHIP.detailGlow, MAT.hostileGlow));
    spin.scale.setScalar(1.1);
  } else if (kind === 'mine') {
    const m = hullMat(MAT.enemyHull2);
    flashMats.push(m);
    spin.add(new THREE.Mesh(G_MINE.spikes, m));
    spin.add(new THREE.Mesh(G_MINE.core, MAT.hostileGlow));
  } else if (kind === 'lancer') {
    const m = hullMat(MAT.enemyHull);
    flashMats.push(m);
    spin.add(new THREE.Mesh(G_LANCER.hull, m));
    spin.add(new THREE.Mesh(G_LANCER.lens, MAT.hostileGlow));
    const teleMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(COLORS.hostile).multiplyScalar(1.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd0e8).multiplyScalar(2.6), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
    const tele = new THREE.Mesh(G_LANCER.beam, teleMat);
    const core = new THREE.Mesh(G_LANCER.beam, coreMat);
    tele.visible = core.visible = false;
    tele.position.x = core.position.x = 1.7;
    tele.renderOrder = core.renderOrder = 9;
    root.add(tele, core); // not in spin: beam stays flat on the play plane
    return { root, spin, flashMats, beam: { tele, core, teleMat, coreMat } };
  } else {
    const m = hullMat(MAT.rock);
    flashMats.push(m);
    spin.add(new THREE.Mesh(G_ROCKS[variant % G_ROCKS.length], m));
    if (variant % 3 === 0) spin.add(new THREE.Mesh(G_ORE, MAT.goldGlow)); // ore-bearing rock
  }
  return { root, spin, flashMats };
}

// ---------- BOSS ----------
export function buildBoss() {
  const root = new THREE.Group();
  const hullM = new THREE.MeshStandardMaterial({ color: 0x5a6288, emissive: 0x1e0a1c, metalness: 0.8, roughness: 0.3, flatShading: true });
  const plateM = MAT.enemyHull.clone();
  const body = extrude(
    mirrorY([[3.2, 0], [2.6, 1.2], [1.0, 1.6], [0.2, 3.4], [-1.6, 3.6], [-1.2, 1.8], [-2.8, 1.4], [-3.4, 0.6], [-3.4, 0]]),
    1.6,
    0.25,
    3,
  );
  const top = extrude(mirrorY([[2.0, 0], [1.2, 0.8], [-2.2, 0.9], [-2.6, 0]]), 2.6, 0.12);
  const hull = new THREE.Mesh(merge([body, top]), hullM);
  root.add(hull);
  // core (weak point)
  const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(COLORS.hostile).multiplyScalar(2.5) });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), coreMat);
  core.position.set(1.6, 0, 1.0);
  root.add(core);
  // rotating armor ring
  const ring = new THREE.Group();
  ring.position.copy(core.position);
  const plateG = new THREE.BoxGeometry(0.5, 0.9, 0.35);
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(plateG, plateM);
    const a = (i / 6) * Math.PI * 2;
    p.position.set(Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0);
    p.rotation.z = a;
    ring.add(p);
  }
  root.add(ring);
  // turrets
  const turrets: THREE.Group[] = [];
  const tg = merge([new THREE.CylinderGeometry(0.4, 0.5, 0.5, 8).rotateX(Math.PI / 2), new THREE.BoxGeometry(1.1, 0.16, 0.16).translate(0.6, 0, 0)]);
  for (const [x, y] of [[-0.6, 2.7], [-0.6, -2.7], [-2.2, 1.1], [-2.2, -1.1]]) {
    const t = new THREE.Group();
    t.position.set(x, y, 0.9);
    t.add(new THREE.Mesh(tg, MAT.hullDark));
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 4), MAT.hostileGlow);
    light.position.z = 0.3;
    t.add(light);
    root.add(t);
    turrets.push(t);
  }
  // engine glows (back is -x for enemies)
  const eg = new THREE.Mesh(merge([new THREE.BoxGeometry(0.2, 1.2, 0.5).translate(-3.5, 0.6, 0), new THREE.BoxGeometry(0.2, 1.2, 0.5).translate(-3.5, -0.6, 0)]), MAT.hostileGlow);
  root.add(eg);
  // detail pass: armour bands, engine block with nozzles, wing spines, antenna spires, sensor dishes, vents
  const detail = merge([
    ...[-2.2, -1.4, -0.6, 0.2].map((x) => new THREE.BoxGeometry(0.28, 1.9, 0.16).translate(x, 0, 1.38)), // dorsal armour bands
    ...[1, -1].flatMap((sy) => [0, 1, 2].map((i) => new THREE.BoxGeometry(0.55, 0.32, 0.22).translate(-0.9 - i * 0.62, (2.3 + i * 0.35) * sy, 0.82))), // wing plating
    ...[1, -1].map((sy) => extrude([[0.0, 3.3 * sy], [-1.4, 4.4 * sy], [-1.7, 4.2 * sy], [-1.0, 3.2 * sy]], 0.18, 0.04)), // wing spines
    new THREE.BoxGeometry(1.2, 2.6, 1.3).translate(-3.6, 0, 0), // engine block
    ...[-0.8, 0, 0.8].map((y) => new THREE.CylinderGeometry(0.34, 0.44, 0.9, 12).rotateZ(Math.PI / 2).translate(-4.4, y, 0)), // nozzles
    ...[1, -1].map((sy) => new THREE.CylinderGeometry(0.04, 0.06, 1.6, 5).rotateX(Math.PI / 2).translate(-1.2, 1.0 * sy, 2.1)), // antenna spires
    ...[1, -1].map((sy) => new THREE.CylinderGeometry(0.35, 0.05, 0.18, 12).rotateX(Math.PI / 2).translate(0.6, 1.25 * sy, 1.45)), // sensor dishes
    ...[0, 1, 2, 3, 4].map((i) => new THREE.BoxGeometry(0.12, 0.5, 0.1).translate(1.6 + i * 0.22, 0, -0.85)), // ventral vents
    new THREE.TorusGeometry(1.15, 0.12, 6, 24).translate(1.6, 0, 1.0), // core collar
  ]);
  root.add(new THREE.Mesh(detail, MAT.enemyDetail));
  const detailGlow = merge([
    ...[-0.8, 0, 0.8].map((y) => new THREE.CircleGeometry(0.3, 14).rotateY(-Math.PI / 2).translate(-4.86, y, 0)), // nozzle glow
    ...[1, -1].flatMap((sy) => [0, 1, 2, 3, 4, 5].map((i) => new THREE.BoxGeometry(0.16, 0.06, 0.06).translate(1.9 - i * 0.55, 1.45 * sy, 0.84))), // window strips
    ...[1, -1].map((sy) => new THREE.SphereGeometry(0.08, 6, 4).translate(-1.2, 1.0 * sy, 2.95)), // spire beacons
    ...[1, -1].map((sy) => new THREE.BoxGeometry(1.2, 0.05, 0.05).translate(-0.9, 4.0 * sy, 0.1)), // spine light strips
  ]);
  root.add(new THREE.Mesh(detailGlow, MAT.hostileGlow));
  root.scale.setScalar(1.15);
  return { root, core, coreMat, ring, turrets, flashMats: [hullM, plateM], coreX: 1.6, kind: 1, name: 'VOID TITAN' };
}

// ---------- POWERUPS ----------
export type PowerKind = 'weapon' | 'shield' | 'life' | 'bomb';
const G_PU_GEM = new THREE.OctahedronGeometry(0.45, 0);
const G_PU_RING = new THREE.TorusGeometry(0.75, 0.07, 6, 20);
const PU_COLORS: Record<PowerKind, number> = { weapon: COLORS.gold, shield: COLORS.shield, life: 0xff7ab8, bomb: COLORS.bomb };
const PU_MATS = Object.fromEntries(
  (Object.keys(PU_COLORS) as PowerKind[]).map((k) => [k, new THREE.MeshBasicMaterial({ color: new THREE.Color(PU_COLORS[k]).multiplyScalar(k === 'life' || k === 'bomb' ? 3.2 : 2) })]),
) as Record<PowerKind, THREE.MeshBasicMaterial>;
// distinct silhouettes per power-up (not only colour): gem, orb, heart, spiked bomb
const G_PU_SHAPES: Record<PowerKind, THREE.BufferGeometry> = {
  weapon: G_PU_GEM,
  shield: new THREE.IcosahedronGeometry(0.42, 1),
  life: (() => {
    const a = new THREE.SphereGeometry(0.24, 10, 8).translate(-0.17, 0.12, 0);
    const b = new THREE.SphereGeometry(0.24, 10, 8).translate(0.17, 0.12, 0);
    const c = new THREE.ConeGeometry(0.4, 0.55, 12).rotateZ(Math.PI).translate(0, -0.22, 0);
    return merge([a, b, c]);
  })(),
  bomb: (() => {
    const parts: THREE.BufferGeometry[] = [new THREE.IcosahedronGeometry(0.3, 1)];
    for (const v of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const c = new THREE.ConeGeometry(0.09, 0.3, 4).translate(0, 0.4, 0);
      c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...(v as [number, number, number]))));
      parts.push(c);
    }
    return merge(parts);
  })(),
};
export function buildPowerup(kind: PowerKind) {
  const root = new THREE.Group();
  const gem = new THREE.Mesh(G_PU_SHAPES[kind], PU_MATS[kind]);
  const ring = new THREE.Mesh(G_PU_RING, MAT.hull);
  const ring2 = new THREE.Mesh(G_PU_RING, PU_MATS[kind]);
  ring2.scale.setScalar(0.8);
  root.add(gem, ring, ring2);
  return { root, gem, ring, ring2 };
}
export const POWER_COLORS = PU_COLORS;

// ---------- PROJECTILES (instanced) ----------
export const G_PLAYER_SHOT = (() => {
  const g = new THREE.CapsuleGeometry(0.05, 1.5, 2, 6);
  g.rotateZ(Math.PI / 2);
  return g;
})();
export const G_ENEMY_SHOT = new THREE.IcosahedronGeometry(0.24, 1);
export const G_MISSILE = (() => {
  const g = new THREE.ConeGeometry(0.12, 0.55, 6);
  g.rotateZ(Math.PI / 2); // point -x
  return g;
})();

// ---------- OPTION DRONE ----------
const G_DRONE_CORE = new THREE.OctahedronGeometry(0.32, 0);
const G_DRONE_SHELL = (() => {
  const a = new THREE.TorusGeometry(0.5, 0.07, 5, 14);
  const b = new THREE.BoxGeometry(0.5, 0.12, 0.12).translate(-0.45, 0, 0);
  return merge([a, b]);
})();
export function buildDrone() {
  const root = new THREE.Group();
  const core = new THREE.Mesh(G_DRONE_CORE, MAT.accentGlow);
  const shell = new THREE.Mesh(G_DRONE_SHELL, MAT.hull);
  root.add(core, shell);
  return { root, core, shell };
}

// ---------- BOSS 2: HIVE CARRIER ----------
export function buildCarrier() {
  const root = new THREE.Group();
  const hullM = new THREE.MeshStandardMaterial({ color: 0x5a6288, emissive: 0x1e0a1c, metalness: 0.8, roughness: 0.3, flatShading: true });
  const podM = new THREE.MeshStandardMaterial({ color: 0xb0507a, emissive: 0x3a0c22, metalness: 0.6, roughness: 0.35, flatShading: true });
  // outer hull: thick hexagonal ring with spikes
  const ringHull = new THREE.TorusGeometry(2.9, 0.65, 6, 6);
  const spikes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const c = new THREE.ConeGeometry(0.35, 1.4, 4);
    c.translate(0, 3.9, 0);
    c.rotateZ(a);
    spikes.push(c);
  }
  const hull = new THREE.Mesh(merge([ringHull, ...spikes]), hullM);
  root.add(hull);
  // inner cross braces
  const brace = new THREE.Mesh(merge([new THREE.BoxGeometry(5.2, 0.35, 0.35), new THREE.BoxGeometry(0.35, 5.2, 0.35)]), MAT.hullDark);
  root.add(brace);
  const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(COLORS.hostile).multiplyScalar(2.5) });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0, 1), coreMat);
  core.position.z = 0.6;
  root.add(core);
  // rotating pod ring (turrets/hatches)
  const ring = new THREE.Group();
  const podG = merge([new THREE.OctahedronGeometry(0.55, 0).scale(1.3, 0.8, 0.8), new THREE.BoxGeometry(0.9, 0.2, 0.2).translate(0.6, 0, 0)]);
  const turrets: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const t = new THREE.Group();
    const a = (i / 6) * Math.PI * 2;
    t.position.set(Math.cos(a) * 2.9, Math.sin(a) * 2.9, 0.75);
    t.add(new THREE.Mesh(podG, podM));
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4), MAT.hostileGlow);
    light.position.z = 0.35;
    t.add(light);
    ring.add(t);
    turrets.push(t);
  }
  root.add(ring);
  // detail pass: hull segment blocks, inner cage around the core, spoke lights, outer sensor masts
  const detail = merge([
    ...Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
      return new THREE.BoxGeometry(0.5, 0.9, 0.5).rotateZ(a).translate(Math.cos(a) * 2.9, Math.sin(a) * 2.9, 0.55);
    }), // segment blocks
    new THREE.TorusGeometry(1.45, 0.09, 6, 24).translate(0, 0, 0.2), // inner cage
    new THREE.TorusGeometry(1.45, 0.09, 6, 24).rotateX(Math.PI / 2), // cage cross
    new THREE.TorusGeometry(1.45, 0.09, 6, 24).rotateY(Math.PI / 2),
    ...Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      return new THREE.CylinderGeometry(0.05, 0.08, 1.4, 5).translate(0, 4.5, 0).rotateZ(a - Math.PI / 2);
    }), // sensor masts beyond the spikes
  ]);
  root.add(new THREE.Mesh(detail, MAT.enemyDetail));
  const detailGlow = merge([
    ...Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
      return new THREE.BoxGeometry(0.08, 0.5, 0.06).rotateZ(a).translate(Math.cos(a) * 2.9, Math.sin(a) * 2.9, 0.83);
    }), // segment lights
    ...[0, 1, 2, 3].map((i) => new THREE.BoxGeometry(0.12, 0.12, 0.12).translate(0, 0, 0).translate((i % 2 ? 0 : 1) * (i < 2 ? 1.9 : -1.9), (i % 2 ? 1 : 0) * (i < 2 ? 1.9 : -1.9), 0.25)), // brace lights
  ]);
  root.add(new THREE.Mesh(detailGlow, MAT.hostileGlow));
  root.scale.setScalar(1.1);
  return { root, core, coreMat, ring, turrets, flashMats: [hullM, podM], coreX: 0, kind: 2, name: 'HIVE CARRIER' };
}

// ---------- BACKGROUND: derelict capital ship ----------
export function buildCapitalShip() {
  const g = new THREE.Group();
  const hullM = new THREE.MeshStandardMaterial({ color: 0x1a1e2c, metalness: 0.7, roughness: 0.6, flatShading: true });
  const parts: THREE.BufferGeometry[] = [];
  parts.push(extrude(mirrorY([[22, 0], [14, 2.6], [-6, 3.4], [-14, 4.4], [-22, 4.0], [-24, 0]]), 3.2, 0.4));
  parts.push(new THREE.BoxGeometry(18, 2.2, 5).translate(-6, 0, 2.6));
  parts.push(new THREE.BoxGeometry(5, 3.2, 3).translate(-12, 0, 5.2)); // bridge tower
  for (let i = 0; i < 7; i++) parts.push(new THREE.BoxGeometry(1.6, 0.6, 1.2).translate(10 - i * 4.2, 3.2, 1.6)); // greebles
  for (let i = 0; i < 7; i++) parts.push(new THREE.BoxGeometry(1.6, 0.6, 1.2).translate(10 - i * 4.2, -3.2, 1.6));
  for (const y of [-2.2, 0, 2.2]) parts.push(new THREE.CylinderGeometry(1.0, 1.3, 3, 8).rotateZ(Math.PI / 2).translate(-25, y, 0)); // engines
  g.add(new THREE.Mesh(merge(parts), hullM));
  // window strips / running lights
  const lights: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) lights.push(new THREE.BoxGeometry(0.35, 0.14, 0.14).translate(16 - i * 1.4, (i % 2 ? 1 : -1) * (1.6 + (i % 3) * 0.6), 2.1 + (i < 12 ? 0 : 3.1)));
  lights.push(new THREE.BoxGeometry(3, 0.15, 0.15).translate(-12, 0, 6.85));
  g.add(new THREE.Mesh(merge(lights), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb36b).multiplyScalar(1.2) })));
  const eng = merge([-2.2, 0, 2.2].map((y) => new THREE.CircleGeometry(0.9, 10).rotateY(-Math.PI / 2).translate(-26.6, y, 0)));
  g.add(new THREE.Mesh(eng, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6a8cff).multiplyScalar(0.8) })));
  g.scale.setScalar(0.7);
  return g;
}

// ---------- ELITE ARMOR SHELL ----------
export const ARMOR_MAT = new THREE.MeshStandardMaterial({ color: 0x8090a8, emissive: 0x0a3a44, metalness: 0.9, roughness: 0.25, flatShading: true });
export const G_ARMOR = (() => {
  // open cage of plates around the hull
  const parts: THREE.BufferGeometry[] = [];
  const ico = new THREE.IcosahedronGeometry(1, 0);
  const pos = ico.getAttribute('position');
  for (let i = 0; i < pos.count; i += 3) {
    const c = new THREE.Vector3();
    for (let k = 0; k < 3; k++) c.add(new THREE.Vector3().fromBufferAttribute(pos, i + k));
    c.divideScalar(3);
    if ((i / 3) % 2) continue; // every other face → gaps show the hull
    const plate = new THREE.BoxGeometry(0.55, 0.55, 0.08);
    plate.lookAt(c);
    plate.translate(c.x * 1.05, c.y * 1.05, c.z * 1.05);
    parts.push(plate);
  }
  return merge(parts);
})();
