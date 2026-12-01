// Particles, shockwaves, starfield, nebula. Everything pooled / instanced.
import * as THREE from 'three';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();

/** Generic instanced particle system with CPU simulation. */
export class Particles {
  mesh: THREE.InstancedMesh;
  n = 0;
  private x: Float32Array; private y: Float32Array; private z: Float32Array;
  private vx: Float32Array; private vy: Float32Array; private vz: Float32Array;
  private life: Float32Array; private max: Float32Array; private size: Float32Array;
  private rot: Float32Array; private rv: Float32Array; private drag: Float32Array;
  private col: Float32Array;
  constructor(public cap: number, geo: THREE.BufferGeometry, mat: THREE.Material, private stretch = false) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color());
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    const f = () => new Float32Array(cap);
    this.x = f(); this.y = f(); this.z = f(); this.vx = f(); this.vy = f(); this.vz = f();
    this.life = f(); this.max = f(); this.size = f(); this.rot = f(); this.rv = f(); this.drag = f();
    this.col = new Float32Array(cap * 3);
  }
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, color: THREE.Color, drag = 2.5) {
    let i = this.n;
    if (i >= this.cap) i = (Math.random() * this.cap) | 0; // overwrite random when full
    else this.n++;
    this.x[i] = x; this.y[i] = y; this.z[i] = z;
    this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
    this.life[i] = life; this.max[i] = life; this.size[i] = size;
    this.rot[i] = Math.random() * 6.28; this.rv[i] = (Math.random() - 0.5) * 12; this.drag[i] = drag;
    this.col[i * 3] = color.r; this.col[i * 3 + 1] = color.g; this.col[i * 3 + 2] = color.b;
  }
  update(dt: number, scrollVx = 0) {
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        // swap-remove
        const j = --this.n;
        this.x[i] = this.x[j]; this.y[i] = this.y[j]; this.z[i] = this.z[j];
        this.vx[i] = this.vx[j]; this.vy[i] = this.vy[j]; this.vz[i] = this.vz[j];
        this.life[i] = this.life[j]; this.max[i] = this.max[j]; this.size[i] = this.size[j];
        this.rot[i] = this.rot[j]; this.rv[i] = this.rv[j]; this.drag[i] = this.drag[j];
        this.col[i * 3] = this.col[j * 3]; this.col[i * 3 + 1] = this.col[j * 3 + 1]; this.col[i * 3 + 2] = this.col[j * 3 + 2];
        continue;
      }
      const d = Math.exp(-this.drag[i] * dt);
      this.vx[i] *= d; this.vy[i] *= d; this.vz[i] *= d;
      this.x[i] += (this.vx[i] + scrollVx) * dt; this.y[i] += this.vy[i] * dt; this.z[i] += this.vz[i] * dt;
      this.rot[i] += this.rv[i] * dt;
      const t = this.life[i] / this.max[i];
      const s = this.size[i] * (0.25 + 0.75 * t);
      if (this.stretch) {
        const sp = Math.hypot(this.vx[i], this.vy[i]);
        _e.set(0, 0, Math.atan2(this.vy[i], this.vx[i]));
        _s.set(s * (1 + sp * 0.08), s * 0.35, s * 0.35);
      } else {
        _e.set(this.rot[i], this.rot[i] * 0.7, 0);
        _s.set(s, s, s);
      }
      _q.setFromEuler(_e);
      _p.set(this.x[i], this.y[i], this.z[i]);
      _m.compose(_p, _q, _s);
      this.mesh.setMatrixAt(i, _m);
      const fade = Math.min(1, t * 1.6);
      _c.setRGB(this.col[i * 3] * fade, this.col[i * 3 + 1] * fade, this.col[i * 3 + 2] * fade);
      this.mesh.setColorAt(i, _c);
      i++;
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  clear() {
    this.n = 0;
    this.mesh.count = 0;
  }
}

/** Expanding rings / flashes. */
export class Shockwaves {
  private pool: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number; dur: number; size: number; active: boolean; flash: boolean }[] = [];
  constructor(scene: THREE.Scene, count = 16) {
    const ring = new THREE.RingGeometry(0.85, 1, 40);
    const disc = new THREE.CircleGeometry(1, 20);
    for (let i = 0; i < count; i++) {
      const flash = i % 2 === 1;
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
      const mesh = new THREE.Mesh(flash ? disc : ring, mat);
      mesh.visible = false;
      mesh.renderOrder = 5;
      scene.add(mesh);
      this.pool.push({ mesh, mat, t: 0, dur: 1, size: 1, active: false, flash });
    }
  }
  spawn(x: number, y: number, size: number, color: THREE.Color, dur = 0.45, flash = false) {
    const p = this.pool.find((p) => !p.active && p.flash === flash) || this.pool.find((p) => p.flash === flash)!;
    p.active = true; p.t = 0; p.dur = dur; p.size = size;
    p.mat.color.copy(color);
    p.mesh.position.set(x, y, 0.5);
    p.mesh.visible = true;
  }
  update(dt: number, scrollVx = 0) {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.t += dt;
      const k = p.t / p.dur;
      if (k >= 1) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const e = 1 - Math.pow(1 - k, 3);
      const s = p.flash ? p.size * (0.6 + 0.6 * e) : p.size * (0.2 + e);
      p.mesh.scale.set(s, s, s);
      p.mesh.position.x += scrollVx * dt;
      p.mat.opacity = p.flash ? (1 - k) * (1 - k) : (1 - k) * 0.9;
    }
  }
  clear() {
    for (const p of this.pool) {
      p.active = false;
      p.mesh.visible = false;
    }
  }
}

/** 3 layer parallax starfield (points) + speed streaks. Stars flow +x (we fly toward -x). */
export class Starfield {
  layers: { pts: THREE.Points; speed: number; width: number }[] = [];
  constructor(scene: THREE.Scene) {
    const defs = [
      { n: 900, z: -60, speed: 1.2, size: 0.18, spread: 1.0 },
      { n: 500, z: -30, speed: 3.5, size: 0.16, spread: 0.7 },
      { n: 160, z: -8, speed: 9, size: 0.12, spread: 0.55 },
    ];
    for (const d of defs) {
      const width = 260 * d.spread;
      const height = 160 * d.spread;
      const pos = new Float32Array(d.n * 3);
      const col = new Float32Array(d.n * 3);
      const c = new THREE.Color();
      for (let i = 0; i < d.n; i++) {
        pos[i * 3] = (Math.random() - 0.5) * width;
        pos[i * 3 + 1] = (Math.random() - 0.5) * height;
        pos[i * 3 + 2] = d.z + (Math.random() - 0.5) * 6;
        const r = Math.random();
        c.setHSL(r < 0.2 ? 0.08 : r < 0.5 ? 0.55 : 0.62, r < 0.5 ? 0.5 : 0.2, 0.6 + Math.random() * 0.4);
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const m = new THREE.PointsMaterial({ size: d.size * (d.z > -20 ? 1.4 : 1) * 3, vertexColors: true, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: starTex() });
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      const twin = new THREE.Points(g, m);
      twin.frustumCulled = false;
      twin.position.x = -width;
      pts.add(twin);
      scene.add(pts);
      this.layers.push({ pts, speed: d.speed, width });
    }
  }
  update(dt: number, speedMul = 1) {
    for (const l of this.layers) {
      l.pts.position.x += l.speed * speedMul * dt;
      if (l.pts.position.x > l.width) l.pts.position.x -= l.width;
    }
  }
}

let _starTex: THREE.Texture | null = null;
function starTex() {
  if (_starTex) return _starTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.8)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 32, 32);
  _starTex = new THREE.CanvasTexture(c);
  return _starTex;
}

/** Large background plane with procedural nebula shader. */
export function buildNebula(cheap = false) {
  const mat = new THREE.ShaderMaterial({
    depthWrite: false,
    defines: cheap ? { CHEAP: 1 } : {},
    uniforms: { uTime: { value: 0 }, uTint: { value: new THREE.Color(0x2bf5ff) }, uTint2: { value: new THREE.Color(0xff2e88) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      precision mediump float;
      varying vec2 vUv; uniform float uTime; uniform vec3 uTint; uniform vec3 uTint2;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      #ifdef CHEAP
      #define OCT 3
      #else
      #define OCT 4
      #endif
      float fbm(vec2 p){ float v=0.0; float a=0.5; for(int i=0;i<OCT;i++){ v+=a*noise(p); p*=2.03; a*=0.5; } return v; }
      void main(){
        vec2 p = vUv * vec2(3.0, 1.8);
        p.x -= uTime * 0.012;
        #ifdef CHEAP
        float n = fbm(p + 0.5 * noise(p * 1.7 + uTime*0.01)); // no full domain warp on mobile
        #else
        float n = fbm(p + fbm(p * 1.7 + uTime*0.01));
        #endif
        float n2 = fbm(p * 2.3 - 3.1);
        vec3 col = vec3(0.012, 0.016, 0.04);
        col += uTint * pow(n, 3.0) * 0.16;
        col += uTint2 * pow(n2, 4.0) * 0.13;
        float v = smoothstep(1.2, 0.2, length(vUv - 0.5) * 1.6);
        gl_FragColor = vec4(col * (0.55 + 0.45 * v), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(400, 240), mat);
  mesh.position.z = -90;
  mesh.renderOrder = -10;
  return { mesh, mat };
}

/** Pool of instanced bullets with simple linear motion. */
export class BulletPool {
  mesh: THREE.InstancedMesh;
  n = 0;
  x: Float32Array; y: Float32Array; vx: Float32Array; vy: Float32Array; r: Float32Array; dmg: Float32Array; age: Float32Array; kind: Uint8Array; aux: Uint8Array;
  constructor(public cap: number, geo: THREE.BufferGeometry, mat: THREE.Material, private orient = true, private spin = false, private kindColors?: THREE.Color[]) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    if (kindColors) {
      this.mesh.setColorAt(0, kindColors[0]);
      this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    }
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    const f = () => new Float32Array(cap);
    this.x = f(); this.y = f(); this.vx = f(); this.vy = f(); this.r = f(); this.dmg = f(); this.age = f();
    this.kind = new Uint8Array(cap);
    this.aux = new Uint8Array(cap);
  }
  spawn(x: number, y: number, vx: number, vy: number, r = 0.2, dmg = 1, kind = 0, aux = 0) {
    if (this.n >= this.cap) return -1;
    const i = this.n++;
    this.aux[i] = aux;
    this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.r[i] = r; this.dmg[i] = dmg; this.age[i] = 0; this.kind[i] = kind;
    return i;
  }
  kill(i: number) {
    const j = --this.n;
    this.x[i] = this.x[j]; this.y[i] = this.y[j]; this.vx[i] = this.vx[j]; this.vy[i] = this.vy[j];
    this.r[i] = this.r[j]; this.dmg[i] = this.dmg[j]; this.age[i] = this.age[j]; this.kind[i] = this.kind[j]; this.aux[i] = this.aux[j];
  }
  step(dt: number, minX: number, maxX: number, minY: number, maxY: number) {
    let i = 0;
    while (i < this.n) {
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.age[i] += dt;
      if (this.x[i] < minX || this.x[i] > maxX || this.y[i] < minY || this.y[i] > maxY) {
        this.kill(i);
        continue;
      }
      i++;
    }
  }
  sync(t: number) {
    for (let i = 0; i < this.n; i++) {
      if (this.orient) _e.set(this.spin ? t * 8 : 0, 0, Math.atan2(this.vy[i], this.vx[i]) + Math.PI);
      else _e.set(t * 3 + i, t * 2 + i, 0);
      _q.setFromEuler(_e);
      const pulse = this.spin ? 1 : 1 + Math.sin(t * 20 + i) * 0.12;
      _s.set(pulse, pulse, pulse);
      _p.set(this.x[i], this.y[i], 0.3);
      _m.compose(_p, _q, _s);
      this.mesh.setMatrixAt(i, _m);
      if (this.kindColors) this.mesh.setColorAt(i, this.kindColors[this.kind[i]] || this.kindColors[0]);
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.kindColors && this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  clear() {
    this.n = 0;
    this.mesh.count = 0;
  }
}

/** Distant planet with banded surface + fresnel atmosphere (single draw call each). */
export function buildPlanet() {
  const group = new THREE.Group();
  const surf = new THREE.ShaderMaterial({
    uniforms: { uLight: { value: new THREE.Vector3(0.6, 0.5, 0.6).normalize() }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vP; varying vec3 vView;
      void main(){ vN = normalize(normalMatrix * normal); vP = position; vec4 mv = modelViewMatrix * vec4(position,1.0); vView = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `precision mediump float; varying vec3 vN; varying vec3 vP; varying vec3 vView; uniform vec3 uLight; uniform float uTime;
      float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
      float noise(vec3 p){ vec3 i=floor(p); vec3 f=fract(p); f=f*f*(3.0-2.0*f);
        float n = mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                      mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); return n; }
      void main(){
        vec3 p = normalize(vP);
        float bands = sin(p.y * 18.0 + noise(p * 4.0 + uTime*0.02) * 3.0) * 0.5 + 0.5;
        float n = noise(p * 9.0);
        vec3 base = mix(vec3(0.05,0.07,0.16), vec3(0.18,0.12,0.30), bands);
        base = mix(base, vec3(0.30,0.20,0.38), n * 0.35);
        float diff = clamp(dot(vN, uLight), 0.0, 1.0);
        float fres = pow(1.0 - clamp(dot(vN, vView), 0.0, 1.0), 3.0);
        vec3 col = base * (0.05 + diff * 0.55) + vec3(0.17,0.96,1.0) * fres * (0.08 + diff * 0.3);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const planet = new THREE.Mesh(new THREE.SphereGeometry(38, 48, 32), surf);
  group.add(planet);
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(41, 48, 32),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
      uniforms: { uLight: { value: new THREE.Vector3(0.6, 0.5, 0.6).normalize() } },
      vertexShader: `varying vec3 vN; varying vec3 vView; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vView = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `precision mediump float; varying vec3 vN; varying vec3 vView; uniform vec3 uLight;
        void main(){ float f = pow(clamp(1.0 + dot(vN, vView), 0.0, 1.0), 2.5); float l = 0.35 + 0.65 * clamp(dot(-vN, uLight) * 0.5 + 0.5, 0.0, 1.0);
          gl_FragColor = vec4(vec3(0.17,0.8,1.0) * f * l * 0.4, 1.0); }`,
    }),
  );
  group.add(atmo);
  // thin ring
  const ringGeo = new THREE.RingGeometry(50, 66, 96, 1);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x6a5a8a, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.set(1.25, 0.2, 0.3);
  group.add(ring);
  group.position.set(-70, -60, -130);
  return { group, planet, surf };
}

/** Mid-ground drifting rocks behind the play plane: strong 3D parallax. */
export class FarDebris {
  mesh: THREE.InstancedMesh;
  private data: { x: number; y: number; z: number; s: number; rx: number; ry: number; v: number }[] = [];
  constructor(scene: THREE.Scene, count = 28) {
    const g = new THREE.IcosahedronGeometry(1, 0);
    const m = new THREE.MeshStandardMaterial({ color: 0x221f2e, roughness: 0.9, metalness: 0.1, flatShading: true });
    this.mesh = new THREE.InstancedMesh(g, m, count);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) {
      const z = -14 - Math.random() * 30;
      this.data.push({ x: (Math.random() - 0.5) * 160, y: (Math.random() - 0.5) * 70, z, s: 0.3 + Math.random() * 1.1, rx: Math.random() * 6, ry: Math.random() * 6, v: 6 * (1 - (-z - 14) / 40) + 1 });
    }
    scene.add(this.mesh);
  }
  update(dt: number, mul = 1) {
    for (let i = 0; i < this.data.length; i++) {
      const d = this.data[i];
      d.x += d.v * dt * mul;
      if (d.x > 80) { d.x = -80; d.y = (Math.random() - 0.5) * 70; }
      d.rx += dt * 0.3; d.ry += dt * 0.2;
      _e.set(d.rx, d.ry, 0); _q.setFromEuler(_e); _p.set(d.x, d.y, d.z); _s.set(d.s, d.s * 0.8, d.s);
      _m.compose(_p, _q, _s);
      this.mesh.setMatrixAt(i, _m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
