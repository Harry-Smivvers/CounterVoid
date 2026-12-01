// COUNTERVOID core game: states, entities, waves, boss, collisions, juice.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {
  buildPlayer, buildDrone, SHIELD_MAT, ARMOR_MAT, G_ARMOR, buildEnemy, buildBoss, buildCarrier, buildPowerup, EnemyKind, EnemyModel, PowerKind, COLORS, MAT,
  G_PLAYER_SHOT, G_ENEMY_SHOT, G_MISSILE, POWER_COLORS,
} from './models';
import { Particles, Shockwaves, Starfield, buildNebula, BulletPool, buildPlanet, FarDebris } from './fx';
import { buildLogo } from './logo';
import { Trail } from './trail';
import { buildCapitalShip } from './models';
import { Audio } from './audio';
import { Input } from './input';
import { UI } from './ui';

type State = 'menu' | 'playing' | 'paused' | 'gameover';
type Pattern = 'line' | 'sine' | 'dive' | 'pincer' | 'hover' | 'drift' | 'zigzag' | 'loop';

interface Enemy {
  kind: EnemyKind;
  model: EnemyModel;
  x: number; y: number; vx: number; vy: number;
  hp: number; maxHp: number; r: number; score: number;
  t: number; pattern: Pattern; p: number[]; // pattern params
  fireT: number; flash: number; group: number; roll: number;
  spinX: number; spinY: number; spinZ: number; scale: number; variant: number;
  alive: boolean; mini?: boolean; armor?: number; tele?: boolean; beamState?: number; beamT?: number;
}
interface Powerup { kind: PowerKind; m: ReturnType<typeof buildPowerup>; x: number; y: number; t: number; }
interface Spawn { at: number; fn: () => void; }

const TMP_COLOR = new THREE.Color();
const TMP_M4 = new THREE.Matrix4();
const TMP_V3 = new THREE.Vector3();
const TMP_EULER = new THREE.Euler();
const ENTRY_MARGIN = 2.5; // enemies are invulnerable until this far inside the screen edge
const SECTORS = [
  { name: 'OUTER RIM', a: 0x2bf5ff, b: 0xff2e88 },
  { name: 'EMBER REACH', a: 0xff9a3c, b: 0x7a3cff },
  { name: 'VERDANT WASTE', a: 0x3cff9a, b: 0xff3c5a },
  { name: 'THE DEEP VOID', a: 0x6a8cff, b: 0xff2eff },
];
const TELE = 0.45; // telegraph duration before shooters fire
const C = (hex: number, mul = 1) => new THREE.Color(hex).multiplyScalar(mul);
const COL_ACCENT = C(COLORS.accent, 2);
const COL_HOSTILE = C(COLORS.hostile, 2);
const COL_ORANGE = C(COLORS.hostileShot, 2.2);
const COL_WHITE = C(0xffffff, 2.5);
const COL_GOLD = C(COLORS.gold, 2);
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const damp = (cur: number, target: number, k: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-k * dt));

export class Game {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  keyLight!: THREE.DirectionalLight;
  caPass!: ShaderPass;
  caK = 0;
  audio = new Audio();
  input: Input;
  ui = new UI();

  state: State = 'menu';
  bounds = { minX: -20, maxX: 20, minY: -10, maxY: 10 };
  camBase = new THREE.Vector3(3.2, -6, 40); // further out: ~33% larger play field, ships appear smaller
  camLook = new THREE.Vector3(0, 0, 0);

  // entities
  player = buildPlayer();
  drones = [buildDrone(), buildDrone()];
  trail: { x: number; y: number }[] = [];
  cine = 0; // boss intro cinematic timer
  cineK = 0;
  fireTick = 0;
  respawn = 0;
  lastGrazeRing = 0;
  drsUps = 0;
  logoIntro = 1;
  od = 0; odT = 0; // overdrive meter / active timer
  warden: Enemy | null = null;
  continues = 0;
  capital = buildCapitalShip(); capitalT = 8;
  sectorHits = 0;
  trails: Trail[] = [];
  bossTint = new THREE.Color(COLORS.hostile);
  hemi!: THREE.HemisphereLight; flashLight!: THREE.PointLight; lightK = 0;
  menuAt = 0;
  settings = { shake: true, quality: 'auto' as 'auto' | 'high' | 'low', autofire: true };
  px = 0; py = 0; pvx = 0; pvy = 0;
  lives = 3; bombs = 2; weapon = 1; shield = false;
  invuln = 0; fireCd = 0; missileCd = 0; dead = false; deadT = 0;
  enemies: Enemy[] = [];
  pools: Record<EnemyKind, EnemyModel[]> = { dart: [], spinner: [], gunship: [], mine: [], rock: [], lancer: [] };
  powerups: Powerup[] = [];
  puPool: Record<PowerKind, ReturnType<typeof buildPowerup>[]> = { weapon: [], shield: [], life: [], bomb: [] };
  pShots: BulletPool; eShots: BulletPool; missiles: BulletPool; needles!: THREE.InstancedMesh;
  glow: Particles; debris: Particles; sparks: Particles; smoke: Particles;
  waves: Shockwaves; stars: Starfield; nebula = buildNebula(matchMedia('(pointer: coarse)').matches); planet = buildPlanet(); farDebris!: FarDebris;
  logo = buildLogo();
  boss: (ReturnType<typeof buildBoss> & { x: number; y: number; hp: number; maxHp: number; t: number; phase: number; fireA: number; fireB: number; flash: number; entering: boolean; mt: number; ex: number; dying: number; spiral: number; coreX: number; kind: number; name: string; beamState: number; beamT: number; beamA: number; beamDir: number; beamCd: number }) | null = null;
  bossBeam!: { tele: THREE.Mesh; core: THREE.Mesh; teleMat: THREE.MeshBasicMaterial; coreMat: THREE.MeshBasicMaterial };
  bossModel = buildBoss();
  carrierModel = buildCarrier();

  // progression
  score = 0; hiscore = 0; mult = 1; chainT = 0; kills = 0; grazes = 0; shotsFired = 0; shotsHit = 0; maxMult = 1;
  wave = 0; spawns: Spawn[] = []; waveT = 0; groupId = 0; groupLeft = new Map<number, number>(); waveCleared = true;
  loop = 0;
  time = 0;

  // juice
  trauma = 0; freeze = 0; slowmo = 1; flashT = 0;
  // perf
  fps = 60; frameTimes: number[] = []; quality = 2; qualityTimer = 0;
  touch = false; tablet = false; upgraded = false;
  fieldK = 1; // world-speed scale relative to the reference field (camera distance 40)
  autoplay = false; god = false; lockQuality = false; startWave = 0; startPwr = 1;

  constructor(canvas: HTMLCanvasElement) {
    const params = new URLSearchParams(location.search);
    this.autoplay = params.has('autoplay');
    this.god = params.has('god');
    if (params.has('q')) { this.quality = parseInt(params.get('q')!, 10); this.lockQuality = true; }
    this.startWave = parseInt(params.get('wave') || '0', 10);
    this.startPwr = parseInt(params.get('pwr') || '1', 10);
    const touch = matchMedia('(pointer: coarse)').matches;
    this.touch = touch;
    // tablet = touch device with a big screen (iPad): larger play field, smaller-looking ships
    this.tablet = touch && Math.min(screen.width, screen.height) >= 600;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    // big tablet screens are fill-rate heavy: start at 1.5, dynamic resolution may raise it
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.tablet ? 1.5 : 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.5, 300);
    this.scene.background = new THREE.Color(0x05060b);

    // lights
    this.hemi = new THREE.HemisphereLight(0x6fa8ff, 0x1a0a20, 0.9);
    this.scene.add(this.hemi);
    this.flashLight = new THREE.PointLight(0xffaa66, 0, 40, 1.6);
    this.scene.add(this.flashLight);
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    this.keyLight = key;
    key.position.set(-6, 10, 14);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(COLORS.accent, 1.6);
    rim.position.set(10, -4, -8);
    this.scene.add(rim);
    const rim2 = new THREE.DirectionalLight(COLORS.hostile, 1.0);
    rim2.position.set(-12, 2, -6);
    this.scene.add(rim2);

    this.scene.add(this.nebula.mesh);
    this.buildEnvironment();
    this.stars = new Starfield(this.scene);
    this.scene.add(this.planet.group);
    this.capital.visible = false;
    this.scene.add(this.capital);
    this.farDebris = new FarDebris(this.scene);

    // pools
    const shotMat = new THREE.MeshBasicMaterial({ color: C(0xffffff, 1.5) });
    this.pShots = new BulletPool(260, G_PLAYER_SHOT, shotMat, true, false, [C(COLORS.accent), C(COLORS.gold)]);
    const eShotMat = new THREE.MeshBasicMaterial({ color: C(COLORS.hostileShot, 1.5), depthTest: false });
    this.eShots = new BulletPool(500, G_ENEMY_SHOT, eShotMat, false);
    this.eShots.mesh.renderOrder = 10; // enemy shots always on top (readability)
    // white core for enemy shots
    const coreMesh = new THREE.InstancedMesh(G_ENEMY_SHOT, new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }), 500);
    coreMesh.renderOrder = 11;
    coreMesh.count = 0;
    coreMesh.frustumCulled = false;
    (this as any).eCore = coreMesh;
    this.missiles = new BulletPool(40, G_MISSILE, new THREE.MeshBasicMaterial({ color: C(COLORS.gold, 2.5) }), true, true);
    {
      const g = new THREE.CapsuleGeometry(0.11, 0.7, 2, 6);
      g.rotateZ(Math.PI / 2);
      this.needles = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: C(0xff4fa8, 2.7), depthTest: false }), 500);
      this.needles.count = 0;
      this.needles.renderOrder = 10;
      this.needles.frustumCulled = false;
      this.needles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
    this.scene.add(this.pShots.mesh, this.eShots.mesh, coreMesh, this.needles, this.missiles.mesh);

    const add = new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    this.glow = new Particles(900, new THREE.OctahedronGeometry(0.18, 0), add);
    this.sparks = new Particles(700, new THREE.BoxGeometry(0.3, 0.3, 0.3), add.clone(), true);
    this.debris = new Particles(300, new THREE.TetrahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.6, roughness: 0.4, flatShading: true }));
    this.smoke = new Particles(200, new THREE.IcosahedronGeometry(0.3, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }));
    this.scene.add(this.smoke.mesh, this.glow.mesh, this.sparks.mesh, this.debris.mesh);
    this.waves = new Shockwaves(this.scene, 20);

    // enemy pools (pre-warm; geometry/materials shared)
    const warm: [EnemyKind, number][] = [['dart', 36], ['spinner', 12], ['gunship', 6], ['mine', 14], ['rock', 16], ['lancer', 6]];
    for (const [k, n] of warm)
      for (let i = 0; i < n; i++) {
        const m = buildEnemy(k, i);
        m.root.visible = false;
        this.scene.add(m.root);
        this.pools[k].push(m);
      }
    for (const k of Object.keys(this.puPool) as PowerKind[])
      for (let i = 0; i < 4; i++) {
        const m = buildPowerup(k);
        m.root.visible = false;
        this.scene.add(m.root);
        this.puPool[k].push(m);
      }
    {
      const g = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0, 0);
      const teleMat = new THREE.MeshBasicMaterial({ color: C(COLORS.hostile, 1.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const coreMat = new THREE.MeshBasicMaterial({ color: C(0xffd0e8, 2.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const tele = new THREE.Mesh(g, teleMat), core = new THREE.Mesh(g, coreMat);
      tele.visible = core.visible = false;
      tele.renderOrder = core.renderOrder = 9;
      this.scene.add(tele, core);
      this.bossBeam = { tele, core, teleMat, coreMat };
    }
    this.bossModel.root.visible = false;
    this.carrierModel.root.visible = false;
    this.scene.add(this.bossModel.root, this.carrierModel.root);
    this.player.root.scale.setScalar(0.85); // smaller ship, more room to manoeuvre
    this.scene.add(this.player.root);
    for (const d of this.drones) { d.root.visible = false; this.scene.add(d.root); }
    {
      // incoming-enemy edge markers (chevrons pointing into the screen)
      const g = new THREE.ConeGeometry(0.35, 0.8, 3);
      g.rotateZ(-Math.PI / 2);
      const m = new THREE.MeshBasicMaterial({ color: C(COLORS.hostile, 2), transparent: true, depthTest: false });
      for (let i = 0; i < 6; i++) {
        const w = new THREE.Mesh(g, m);
        w.visible = false;
        w.renderOrder = 12;
        this.scene.add(w);
        this.warnMarks.push(w);
      }
    }
    // reward crystals: small, no bloom glow, semi-transparent – they fly up to the HUD, never toward the ship
    this.gems = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({ color: C(COLORS.gold, 0.85), transparent: true, opacity: 0.7, depthWrite: false }),
      160,
    );
    this.gems.count = 0;
    this.gems.frustumCulled = false;
    this.gems.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.gems);
    for (let i = 0; i < 2; i++) {
      const tr = new Trail(22, COLORS.accent);
      this.scene.add(tr.mesh);
      this.trails.push(tr);
    }
    this.scene.add(this.logo.root);

    // post
    // desktop: 4x MSAA in the composer target (renderer AA is bypassed by post-processing);
    // touch devices skip it – their high DPR already hides aliasing and fill-rate matters more
    const rtSamples = touch || params.has('noaa') || !this.renderer.capabilities.isWebGL2 ? 0 : 4;
    this.composer = new EffectComposer(
      this.renderer,
      new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, { type: THREE.HalfFloatType, samples: rtSamples }),
    );
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.7, 0.35, 0.85);
    this.composer.addPass(this.bloom);
    // chromatic aberration pulse (enabled only while active → zero cost otherwise)
    this.caPass = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uAmt: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uAmt; varying vec2 vUv;
        void main(){ vec2 d = (vUv - 0.5) * uAmt; vec4 c = texture2D(tDiffuse, vUv);
          gl_FragColor = vec4(texture2D(tDiffuse, vUv + d).r, c.g, texture2D(tDiffuse, vUv - d).b, c.a); }`,
    });
    this.caPass.enabled = false;
    this.composer.addPass(this.caPass);
    this.composer.addPass(new OutputPass());

    this.input = new Input(canvas);
    this.input.onAnyInput = () => this.audio.unlock();
    try {
      this.hiscore = parseInt(localStorage.getItem('cv_hiscore') || '0', 10) || 0;
    } catch {}
    this.ui.bind({
      resume: () => this.setPaused(false),
      quit: () => this.toMenu(),
      restart: () => this.startGame(),
      cont: () => this.startGame(this.wave),
      menu: () => this.toMenu(),
      mute: () => {
        this.audio.unlock();
        this.audio.setMuted(!this.audio.muted);
        this.ui.setMute(this.audio.muted);
      },
      start: () => {
        this.audio.unlock();
        this.startGame();
      },
      level: () => this.setLevel(this.level + 1),
      autofire: () => {
        this.settings.autofire = !this.settings.autofire;
        this.saveSettings();
      },
      shake: () => {
        this.settings.shake = !this.settings.shake;
        this.saveSettings();
      },
      quality: () => {
        const order = ['auto', 'high', 'low'] as const;
        this.settings.quality = order[(order.indexOf(this.settings.quality) + 1) % 3];
        this.applyQuality();
        this.saveSettings();
      },
    });
    // respect the OS "reduce motion" preference unless the player chose explicitly
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.settings.shake = false;
    try {
      Object.assign(this.settings, JSON.parse(localStorage.getItem('cv_settings') || '{}'));
    } catch {}
    if (!params.has('q')) this.applyQuality();
    try {
      this.level = parseInt(localStorage.getItem('cv_level') || '1', 10) % 3;
    } catch {}
    this.ui.setLevel(Game.LEVELS[this.level]);
    this.ui.setSettings(this.settings.shake, this.settings.quality, this.settings.autofire);
    this.ui.setMute(this.audio.muted);
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 200));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.setPaused(true);
    });
    window.addEventListener('blur', () => {
      if (this.state === 'playing' && !this.autoplay) this.setPaused(true);
    });
    matchMedia('(orientation: portrait)').addEventListener?.('change', (e) => {
      if (e.matches && this.touch && this.state === 'playing') this.setPaused(true);
    });
    this.resize();
    this.precompile();
    this.toMenu();
  }

  /** Procedural reflection environment: dark sphere with a few emissive cyan/magenta/white panels → PMREM. */
  buildEnvironment() {
    const env = new THREE.Scene();
    const room = new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: 0x05070f, side: THREE.BackSide }));
    env.add(room);
    const panel = (color: number, mul: number, x: number, y: number, z: number, w: number, h: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(mul), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      env.add(m);
    };
    panel(0xffffff, 3, -6, 12, 10, 10, 3); // key strip (matches key light)
    panel(COLORS.accent, 2.5, 14, -4, -6, 6, 10); // cyan rim
    panel(COLORS.hostile, 2.0, -14, 2, -8, 6, 8); // magenta rim
    panel(0x8090ff, 1.2, 0, -14, 6, 16, 2); // cool floor bounce
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const rt = pmrem.fromScene(env, 0.04);
    this.scene.environment = rt.texture;
    (this.scene as any).environmentIntensity = 0.55;
    pmrem.dispose();
  }

  /** Compile every material once up front (hidden pools, boss, beams, shield…) to avoid first-use stutter on iOS. */
  precompile() {
    const hidden: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    const counts: [THREE.InstancedMesh, number][] = [];
    this.scene.traverse((o) => {
      if ((o as THREE.InstancedMesh).isInstancedMesh) {
        const im = o as THREE.InstancedMesh;
        counts.push([im, im.count]);
        im.count = Math.max(1, im.count);
      }
    });
    try {
      this.renderer.compile(this.scene, this.camera);
      this.composer.render(); // also builds post-processing programs/targets
    } catch (e) {
      console.warn('[COUNTERVOID] precompile skipped', e);
    }
    for (const o of hidden) o.visible = false;
    for (const [im, c] of counts) im.count = c;
  }

  setMSAA(n: number) {
    for (const rt of [this.composer.renderTarget1, this.composer.renderTarget2]) {
      if (rt.samples !== n) {
        rt.samples = n;
        rt.dispose();
      }
    }
  }

  /** resting x when no horizontal input: phones keep the ship clear of the thumb stick, iPad/desktop near the left edge */
  homeX() {
    const B = this.bounds;
    const frac = this.tablet ? 0.07 : this.touch ? 0.3 : 0.24;
    return B.maxX - (B.maxX - B.minX) * frac;
  }

  saveSettings() {
    try {
      localStorage.setItem('cv_settings', JSON.stringify(this.settings));
    } catch {}
    this.ui.setSettings(this.settings.shake, this.settings.quality, this.settings.autofire);
  }
  applyQuality() {
    const q = this.settings.quality;
    this.lockQuality = q !== 'auto';
    this.upgraded = false;
    this.quality = q === 'low' ? 0 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, q === 'low' ? 1 : 2));
    if (this.composer) this.resize();
  }

  // ---------------------------------------------------------------- layout
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    const pr = this.renderer.getPixelRatio();
    const bdiv = this.touch ? 4 : 2;
    this.bloom.resolution.set((w * pr) / bdiv, (h * pr) / bdiv);
    this.camera.aspect = w / h;
    // keep vertical play-space ~19 units; widen for narrow aspect
    const aspect = w / h;
    let camZ = aspect < 1.5 ? 40 * (1.5 / aspect) * 0.9 : 40;
    if (this.tablet) camZ *= 1.45; // iPad: ~45% more play field, ships look smaller
    else if (!this.touch) camZ *= 1.3; // desktop: ~30% more play field, ships look smaller
    this.camBase.z = camZ;
    // speeds scale with the visible field so crossing times feel the same on every device
    this.fieldK = camZ / 40;
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(this.camLook);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    // project screen corners onto z=0 plane → inner rectangle = play bounds
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const hit = (nx: number, ny: number) => {
      ray.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
      const v = new THREE.Vector3();
      ray.ray.intersectPlane(plane, v);
      return v;
    };
    const tl = hit(-1, 1), tr = hit(1, 1), bl = hit(-1, -1), br = hit(1, -1);
    this.bounds = {
      minX: Math.max(tl.x, bl.x),
      maxX: Math.min(tr.x, br.x),
      minY: Math.max(bl.y, br.y),
      maxY: Math.min(tl.y, tr.y),
    };
    // logo fits 80% of width at its depth
    const visW = (this.bounds.maxX - this.bounds.minX) * ((this.camBase.z - 4) / this.camBase.z);
    const s = Math.min(1.25, (visW * 0.82) / this.logo.width);
    this.logo.root.scale.set(-s, s, s); // pre-mirrored so it reads correctly on the mirrored canvas
    this.logo.root.position.set(0, this.bounds.maxY * 0.32, 4);
  }

  // ---------------------------------------------------------------- states
  toMenu() {
    this.audio.setPaused(false);
    this.state = 'menu';
    document.body.classList.remove('playing');
    this.menuAt = this.time;
    this.logoIntro = 0;
    this.attractT = 1.5;
    this.wave = 0;
    this.clearWorld();
    this.logo.root.visible = true;
    this.player.root.visible = true;
    this.px = this.bounds.maxX - 6;
    this.py = this.bounds.minY * 0.35;
    this.ui.showMenu(this.hiscore, this.input.touchMode);
    this.input.setTouchVisible(false);
    this.audio.setIntensity(0);
  }

  toggleFullscreen(force?: boolean) {
    try {
      const d = document as any;
      if (force === false || (force === undefined && document.fullscreenElement)) document.exitFullscreen?.();
      else if (!document.fullscreenElement) (document.documentElement.requestFullscreen || d.documentElement.webkitRequestFullscreen)?.call(document.documentElement)?.catch?.(() => {});
    } catch {}
  }

  startGame(continueWave = 0) {
    const keepLoop = this.loop;
    document.body.classList.add('playing');
    if (this.input.touchMode && !document.fullscreenElement) this.toggleFullscreen(true);
    this.clearWorld();
    this.state = 'playing';
    this.logo.root.visible = false;
    this.player.root.visible = true;
    this.px = this.homeX();
    this.py = 0;
    this.pvx = this.pvy = 0;
    this.lives = [5, 3, 2][this.level]; this.sectorHits = 0; this.od = 0; if (this.odT > 0) { this.odT = 0.0001; }  this.hiPassed = false; this.bombs = 2; this.weapon = clamp(this.startPwr, 1, 5); this.shield = false;
    this.invuln = 2; this.dead = false; this.deadT = 0; this.respawn = 0;
    this.ui.hurt(3);
    this.score = 0; this.mult = 1; this.chainT = 0; this.kills = 0; this.grazes = 0; this.shotsFired = 0; this.shotsHit = 0; this.maxMult = 1;
    this.wave = Math.max(0, this.startWave - 1); this.loop = 0; this.waveCleared = true; this.waveT = 0;
    this.trail.length = 0;
    this.audio.transpose = 0;
    if (continueWave > 1) {
      // continue: resume at the wave you fell on, score resets (arcade rule)
      this.wave = continueWave - 1;
      this.loop = keepLoop;
      this.weapon = Math.max(this.weapon, 2);
      this.audio.transpose = [0, 3, -2, 5][Math.floor((continueWave - 1) / 6) % 4];
      this.continues++;
    } else this.continues = 0;
    this.ui.showHud();
    this.input.setTouchVisible(true);
    this.audio.setIntensity(1);
    this.refreshHud();
    this.ui.banner('SORTIE', 'HOLD THE LINE');
    if (!this.input.touchMode) {
      let seenD = false;
      try {
        seenD = localStorage.getItem('cv_hint_d') === '1';
        localStorage.setItem('cv_hint_d', '1');
      } catch {}
      if (!seenD) setTimeout(() => this.ui.popup('WASD/ARROWS MOVE · SPACE FIRE · SHIFT FOCUS · B BOMB', COLORS.accent, 3500), 1800);
    }
    if (this.input.touchMode) {
      let seen = false;
      try {
        seen = localStorage.getItem('cv_hint') === '1';
        localStorage.setItem('cv_hint', '1');
      } catch {}
      if (!seen) this.ui.touchHint();
    }
  }

  setPaused(p: boolean) {
    if (p && this.state === 'playing') {
      this.state = 'paused';
      this.audio.setPaused(true);
      this.ui.showPause(true, `${Game.LEVELS[this.level]} · WAVE ${this.wave} · ${this.score.toLocaleString('en-US')} PTS`);
      this.input.setTouchVisible(false);
    } else if (!p && this.state === 'paused') {
      this.state = 'playing';
      this.audio.setPaused(false);
      this.ui.showPause(false);
      this.input.setTouchVisible(true);
    }
  }

  gameOver() {
    this.state = 'gameover';
    document.body.classList.remove('playing');
    this.audio.signalLost();
    const isNew = this.score > this.hiscore;
    if (isNew) {
      this.hiscore = this.score;
      try {
        localStorage.setItem('cv_hiscore', String(this.hiscore));
      } catch {}
    }
    this.input.setTouchVisible(false);
    this.ui.hurt(3, false);
    let table: { s: number; w: number }[] = [];
    try {
      table = JSON.parse(localStorage.getItem('cv_scores') || '[]');
    } catch {}
    const entry = { s: this.score, w: this.wave, t: Date.now() };
    table.push(entry);
    table.sort((a, b) => b.s - a.s);
    table = table.slice(0, 5);
    try {
      localStorage.setItem('cv_scores', JSON.stringify(table));
    } catch {}
    const mine = this.score > 0 ? table.indexOf(entry as any) : -1;
    this.ui.showContinue(this.wave);
    this.ui.showGameOver(this.score, this.hiscore, isNew, `${Game.LEVELS[this.level]}${this.continues ? ` · ${this.continues} CONT.` : ''} · WAVE ${this.wave} · ${this.kills} KILLS · ${this.grazes} GRAZES · ACC ${this.shotsFired ? Math.min(100, Math.round((this.shotsHit / this.shotsFired) * 100)) : 0}% · MAX x${this.maxMult.toFixed(1)}`, table, mine, (n) => {
      (entry as any).n = n;
      try {
        localStorage.setItem('cv_scores', JSON.stringify(table));
      } catch {}
    });
    this.audio.setIntensity(0);
  }

  clearWorld() {
    for (const e of this.enemies) this.releaseEnemy(e);
    this.enemies.length = 0;
    for (const p of this.powerups) p.m.root.visible = false;
    this.powerups.length = 0;
    this.pShots.clear(); this.eShots.clear(); this.missiles.clear();
    if (this.needles) this.needles.count = 0;
    ((this as any).eCore as THREE.InstancedMesh).count = 0;
    this.gn = 0;
    if (this.gems) this.gems.count = 0;
    this.glow.clear(); this.smoke.clear(); this.sparks.clear(); this.debris.clear(); this.waves.clear();
    this.spawns.length = 0;
    this.groupLeft.clear();
    if (this.boss) this.boss.root.visible = false;
    this.boss = null;
    if (this.bossBeam) this.bossBeam.tele.visible = this.bossBeam.core.visible = false;
    this.ui.bossBar(null);
    this.warden = null;
    this.player.shield.visible = false;
    for (const d of this.drones) d.root.visible = false;
    this.cine = 0;
    this.warp = 0;
    this.ui.letterbox(false);
    this.trauma = 0; this.freeze = 0; this.slowmo = 1;
  }

  // ---------------------------------------------------------------- spawning
  acquireEnemy(kind: EnemyKind): EnemyModel {
    const pool = this.pools[kind];
    let m = pool.pop();
    if (!m) {
      m = buildEnemy(kind, (Math.random() * 3) | 0);
      this.scene.add(m.root);
    }
    m.root.visible = true;
    return m;
  }
  releaseEnemy(e: Enemy) {
    e.model.root.visible = false;
    if (e.model.beam) e.model.beam.tele.visible = e.model.beam.core.visible = false;
    for (const m of e.model.flashMats) m.emissive.copy(m.userData.base ?? (m.userData.base = m.emissive.clone()));
    this.pools[e.kind].push(e.model);
  }

  spawnEnemy(kind: EnemyKind, x: number, y: number, pattern: Pattern, p: number[] = [], group = 0) {
    const d = this.difficulty();
    const stats: Record<EnemyKind, [number, number, number]> = {
      // hp, radius, score
      dart: [2, 0.9, 100],
      spinner: [7, 1.2, 250],
      gunship: [28, 1.8, 700],
      mine: [4, 0.9, 150],
      rock: [6, 1.2, 60],
      lancer: [12, 1.1, 400],
    };
    const [hp, r, score] = stats[kind];
    const variant = (Math.random() * 3) | 0;
    const e: Enemy = {
      kind, model: this.acquireEnemy(kind), x, y, vx: 0, vy: 0,
      hp: Math.ceil(hp * (0.85 + d * 0.15)), maxHp: hp, r, score,
      t: 0, pattern, p, fireT: rand(0.6, 1.8), flash: 0, group, roll: 0,
      spinX: rand(-2, 2), spinY: rand(-2, 2), spinZ: rand(-1, 1), scale: 1, variant, alive: true,
    };
    if (kind === 'rock') {
      e.scale = p[3] ?? rand(1.0, 1.8);
      e.r = 1.05 * e.scale;
      e.hp = Math.ceil(4 * e.scale * e.scale);
      e.model.root.scale.setScalar(e.scale);
    } else e.model.root.scale.setScalar(1);
    e.beamState = 0;
    e.beamT = 0;
    // elite armour (later waves): plates must be shot off first
    e.armor = 0;
    const shell = this.armorShell(e.model, kind);
    if (shell) shell.visible = false;
    if (shell && this.state === 'playing' && this.wave >= 8 && Math.random() < (this.wave >= 14 ? 0.4 : 0.25)) {
      e.armor = kind === 'dart' ? 4 : 10;
      e.score = Math.round(e.score * 1.6);
      shell.visible = true;
    }
    if (group) this.groupLeft.set(group, (this.groupLeft.get(group) || 0) + 1);
    this.enemies.push(e);
    return e;
  }

  level = 1; // 0 easy, 1 normal, 2 hard
  hiPassed = false;
  prevL = false; prevR = false;
  static LEVELS = ['EASY', 'NORMAL', 'HARD'];
  difficulty() {
    return (1 + this.wave * 0.07 + this.loop * 0.4) * [0.72, 1, 1.3][this.level];
  }
  setLevel(l: number) {
    this.level = (l + 3) % 3;
    try {
      localStorage.setItem('cv_level', String(this.level));
    } catch {}
    this.ui.setLevel(Game.LEVELS[this.level]);
  }

  nextWave() {
    this.wave++;
    this.waveT = 0;
    this.waveCleared = false;
    const w = this.wave;
    const isBoss = w % 6 === 0;
    this.ui.setWave(w, isBoss);
    if (isBoss) {
      this.ui.banner('WARNING', `${Math.floor((w - 1) / 6) % 2 ? 'HIVE CARRIER' : 'VOID TITAN'} APPROACHING`, true);
      this.audio.warning();
      this.spawns.push({ at: 3.0, fn: () => this.spawnBoss() });
      return;
    }
    const sector = Math.floor((w - 1) / 6);
    if (w > 1 && (w - 1) % 6 === 0) {
      const sc = SECTORS[sector % SECTORS.length];
      this.ui.banner(`SECTOR ${sector + 1}`, sc.name);
      this.audio.transpose = [0, 3, -2, 5][sector % 4];
      this.warp = 2.2;
      this.audio.warp();
    } else if (w % 6 === 3) this.ui.banner('WARDEN INBOUND', `WAVE ${w}`, true);
    else if (w > 1) this.ui.banner(`WAVE ${w}`, '');
    const L = this.bounds.minX - 3;
    const H = this.bounds.maxY - 1.6; // keep formations below the HUD row
    if (w % 6 === 3) {
      // mid-sector mini-boss: oversized gunship + escorts
      this.audio.warning();
      this.spawns.push({ at: 2.2, fn: () => this.spawnWarden() });
      const gid = ++this.groupId;
      for (let i = 0; i < 6; i++) this.spawns.push({ at: 6 + i * 0.3, fn: () => this.spawnEnemy('dart', L, (i % 2 ? 1 : -1) * H * 0.6, 'sine', [9, 1.5, 2, i], gid) });
      return;
    }
    let t = 1.2;
    const d = this.difficulty();
    const groups = Math.min(4 + Math.floor(w / 2), 9);
    const pool = ['snake', 'v', 'snake', 'pincer', 'rocks', 'spinners', 'zig'];
    if (w >= 2) pool.push('gunship', 'mines');
    if (w >= 3) pool.push('lancers', 'loop');
    if (w >= 5) pool.push('wall');
    if (w >= 4) pool.push('spinners', 'dive');
    if (w >= 7) pool.push('gunship');
    for (let g = 0; g < groups; g++) {
      const type = pool[(Math.random() * pool.length) | 0];
      const gid = ++this.groupId;
      const g0 = t;
      const y0 = rand(-H * 0.6, H * 0.6);
      const speed = (7 + d * 1.2) * 1.3 * this.fieldK;
      if (type === 'snake') {
        const n = Math.floor(7 + Math.min(5, w / 2));
        for (let i = 0; i < n; i++) this.spawns.push({ at: t + i * 0.22, fn: () => this.spawnEnemy('dart', L, y0, 'sine', [speed, 2.5, 2.2, 0], gid) });
        t += n * 0.22 + 1.2;
      } else if (type === 'v') {
        const offs = [0, 1, -1, 2, -2];
        offs.forEach((o, i) => this.spawns.push({ at: t + Math.abs(o) * 0.25, fn: () => this.spawnEnemy('dart', L, clamp(y0, -H * 0.5, H * 0.5) + o * 1.6, 'line', [speed * 0.9], gid) }));
        t += 2.2;
      } else if (type === 'pincer') {
        for (let i = 0; i < 4; i++) {
          this.spawns.push({ at: t + i * 0.3, fn: () => this.spawnEnemy('dart', L + 2, H + 1.5, 'pincer', [speed, -1], gid) });
          this.spawns.push({ at: t + i * 0.3, fn: () => this.spawnEnemy('dart', L + 2, -H - 1.5, 'pincer', [speed, 1], gid) });
        }
        t += 2.6;
      } else if (type === 'zig') {
        for (let i = 0; i < 5; i++) this.spawns.push({ at: t + i * 0.35, fn: () => this.spawnEnemy('dart', L, y0, 'zigzag', [speed * 0.85, 3.5, i * 0.5], gid) });
        t += 2.8;
      } else if (type === 'dive') {
        for (let i = 0; i < 4; i++) this.spawns.push({ at: t + i * 0.4, fn: () => this.spawnEnemy('dart', L, rand(-H * 0.8, H * 0.8), 'dive', [speed * 1.2], gid) });
        t += 2.4;
      } else if (type === 'spinners') {
        const n = 2 + (w >= 5 ? 1 : 0);
        for (let i = 0; i < n; i++) this.spawns.push({ at: t + i * 0.6, fn: () => this.spawnEnemy('spinner', L, ((i - (n - 1) / 2) * H * 1.1) / n, 'hover', [speed * 0.7, this.bounds.minX + rand(5, 11), 4 + d], gid) });
        t += 3.2;
      } else if (type === 'gunship') {
        const gy = clamp(y0, -H * 0.5, H * 0.5);
        this.spawns.push({ at: t, fn: () => this.spawnEnemy('gunship', L - 1, gy, 'hover', [4.5, this.bounds.minX + 6, 7 + d * 1.5], gid) });
        // escorts sweep past above and below
        const eg = ++this.groupId;
        for (let i = 0; i < 3; i++) {
          this.spawns.push({ at: t + 1 + i * 0.3, fn: () => this.spawnEnemy('dart', L, gy + 3.2, 'sine', [speed, 1.2, 3, 0], eg) });
          this.spawns.push({ at: t + 1 + i * 0.3, fn: () => this.spawnEnemy('dart', L, gy - 3.2, 'sine', [speed, 1.2, 3, Math.PI], eg) });
        }
        t += 4.5;
      } else if (type === 'rocks') {
        const n = 4 + Math.min(4, w);
        for (let i = 0; i < n; i++) this.spawns.push({ at: t + i * rand(0.3, 0.6), fn: () => this.spawnEnemy('rock', L, rand(-H * 0.9, H * 0.9), 'drift', [rand(3, 6), rand(-0.8, 0.8), 0], gid) });
        t += n * 0.4 + 1.5;
      } else if (type === 'loop') {
        const cx = this.bounds.minX + rand(10, 16);
        const cy = clamp(y0, -H * 0.4, H * 0.4);
        const dir = cy > 0 ? -1 : 1;
        for (let i = 0; i < 6; i++) {
          // stagger by time so all reach the loop start at successive moments
          this.spawns.push({ at: t + i * 0.28, fn: () => this.spawnEnemy('dart', L, cy, 'loop', [speed, cx, cy, (cx - L) / speed, dir], gid) });
        }
        t += 4;
      } else if (type === 'wall') {
        // column of mines with a gap to thread through
        const gapY = rand(-H * 0.6, H * 0.6);
        for (let yy = -H + 1; yy <= H - 1; yy += 1.9) {
          if (Math.abs(yy - gapY) < 2.4) continue;
          this.spawns.push({ at: t, fn: () => this.spawnEnemy('mine', L, yy, 'drift', [3.2, 0, 2], gid) });
        }
        t += 4;
      } else if (type === 'lancers') {
        const n = w >= 8 ? 3 : 2;
        for (let i = 0; i < n; i++) {
          const ly = (i - (n - 1) / 2) * H * 0.9 + rand(-1, 1);
          this.spawns.push({ at: t + i * 0.8, fn: () => { const e = this.spawnEnemy('lancer', L, ly, 'hover', [5, this.bounds.minX + rand(3, 6), 9], gid); e.fireT = rand(0.6, 1.4); } });
        }
        t += 5;
      } else if (type === 'mines') {
        for (let i = 0; i < 5; i++) this.spawns.push({ at: t + i * 0.5, fn: () => this.spawnEnemy('mine', L, rand(-H * 0.85, H * 0.85), 'drift', [rand(2.5, 4), rand(-0.4, 0.4), 1], gid) });
        t += 3;
      }
      // overlap groups so the screen never goes quiet; tighter at higher waves
      t = g0 + (t - g0) * Math.max(0.4, 0.6 - w * 0.025);
    }
  }

  spawnWarden() {
    const B = this.bounds;
    const e = this.spawnEnemy('gunship', B.minX - 4, 0, 'hover', [4, B.minX + 7, 26]);
    e.mini = true;
    e.model.root.scale.setScalar(1.9);
    e.r = 3.2;
    e.hp = e.maxHp = Math.round(140 * [0.72, 1, 1.3][this.level] * (1 + this.loop * 0.5));
    e.score = 3000;
    e.fireT = 2.5;
    this.ui.bossName('WARDEN');
    this.ui.bossBar(1);
    this.audio.setIntensity(2);
    this.warden = e;
  }

  spawnBoss() {
    const which = Math.floor((this.wave - 1) / 6) % 2;
    const b = (which === 0 ? this.bossModel : this.carrierModel) as ReturnType<typeof buildBoss>;
    b.root.rotation.set(0, 0, 0);
    const hp = 520 * (1 + this.loop * 0.5) * (which ? 1.1 : 1);
    this.ui.bossName(b.name);
    this.boss = Object.assign(b, {
      x: this.bounds.minX - 8, y: 0, hp, maxHp: hp, t: 0, phase: 0, fireA: 1, fireB: 2, flash: 0, entering: true, mt: 0, ex: 0, dying: 0, spiral: 0, beamState: 0, beamT: 0, beamA: 0, beamDir: 1, beamCd: 2,
    });
    b.root.visible = true;
    const sc = SECTORS[Math.floor((this.wave - 1) / 6) % SECTORS.length];
    this.bossTint.set(sc.b);
    this.cine = 3.2;
    this.ui.letterbox(true);
    this.ui.bossBar(1);
    this.audio.setIntensity(2);
  }

  // ---------------------------------------------------------------- main update
  update(rawDt: number) {
    const dtReal = Math.min(rawDt, 1 / 20);
    this.time += dtReal;
    this.input.update();
    this.trackFps(rawDt);

    if (this.input.pausePressed) {
      if (this.state === 'playing') this.setPaused(true);
      else if (this.state === 'paused') this.setPaused(false);
    }
    if (this.ui.panelOpen()) {
      if (this.input.navDir) this.ui.nav(this.input.navDir);
      if (this.input.uiActivate) this.ui.activate();
    }
    if (this.state === 'menu') {
      if (this.input.keys.has('ArrowLeft') !== this.prevL && this.input.keys.has('ArrowLeft')) this.setLevel(this.level - 1);
      if (this.input.keys.has('ArrowRight') !== this.prevR && this.input.keys.has('ArrowRight')) this.setLevel(this.level + 1);
    }
    this.prevL = this.input.keys.has('ArrowLeft');
    this.prevR = this.input.keys.has('ArrowRight');
    if (this.input.confirmPressed && this.state === 'menu' && this.time - this.menuAt > 0.3) {
      this.audio.unlock();
      this.startGame();
      this.input.consumeEdges();
    }
    if (this.input.keys.has('KeyF') && !(this as any)._fHeld) this.toggleFullscreen();
    (this as any)._fHeld = this.input.keys.has('KeyF');
    if (this.input.keys.has('KeyM') && !(this as any)._mHeld) {
      this.audio.unlock();
      this.audio.setMuted(!this.audio.muted);
      this.ui.setMute(this.audio.muted);
      this.ui.popup(this.audio.muted ? 'SOUND OFF' : 'SOUND ON', COLORS.accent);
    }
    (this as any)._mHeld = this.input.keys.has('KeyM');

    // hit-stop: freeze world but keep rendering
    let dt = dtReal;
    if (this.freeze > 0) {
      this.freeze -= dtReal;
      dt = 0;
    }
    dt *= this.slowmo;
    if (this.slowmo < 1) this.slowmo = Math.min(1, this.slowmo + dtReal * 0.6);
    if (this.state === 'paused') dt = 0;

    const scroll = 4;
    if (this.warp > 0) this.warp -= dtReal;
    const wk = this.warp > 0 ? Math.sin((Math.min(2.2, this.warp) / 2.2) * Math.PI) : 0;
    this.stars.update(dt + (this.state === 'menu' ? dtReal * 0.5 : 0), (this.boss ? 0.6 : 1) + wk * 14);
    if (wk > 0.15 && this.state === 'playing') {
      // warp streaks
      for (let k = 0; k < 5; k++) {
        TMP_COLOR.copy(Math.random() < 0.3 ? COL_WHITE : COL_ACCENT).multiplyScalar(0.4 + Math.random() * 0.5);
        this.sparks.spawn(rand(this.bounds.minX - 2, this.bounds.maxX), rand(this.bounds.minY, this.bounds.maxY), rand(-4, -0.5), 70 * wk + 20, 0, 0, 0.35, rand(0.8, 1.6), TMP_COLOR, 0);
      }
    }
    this.fovKick = Math.max(this.fovKick, wk * 6);
    this.nebula.mat.uniforms.uTime.value += dt + (this.state === 'menu' ? dtReal : 0);
    const bgDt = dt + (this.state === 'menu' ? dtReal * 0.5 : 0);
    this.farDebris.update(bgDt, this.boss ? 0.6 : 1);
    this.planet.planet.rotation.y += bgDt * 0.01;
    this.planet.surf.uniforms.uTime.value += bgDt;
    this.planet.group.position.x += bgDt * 0.25;
    // occasional derelict capital ship gliding by in the mid-ground (scale + depth)
    if (this.capital.visible) {
      this.capital.position.x += bgDt * 3.2;
      this.capital.rotation.x = Math.sin(this.time * 0.1) * 0.08;
      if (this.capital.position.x > 110) this.capital.visible = false;
    } else {
      this.capitalT -= bgDt;
      if (this.capitalT <= 0) {
        this.capitalT = rand(35, 60);
        this.capital.visible = true;
        this.capital.position.set(-110, rand(-14, 14), rand(-55, -40));
        this.capital.rotation.set(0, rand(-0.25, 0.25), rand(-0.08, 0.08));
      }
    }
    // sector colour grading: nebula tints ease toward the current sector theme
    const sc = SECTORS[Math.floor(Math.max(0, this.wave - 1) / 6) % SECTORS.length];
    const u = this.nebula.mat.uniforms;
    (u.uTint.value as THREE.Color).lerp(TMP_COLOR.set(sc.a), 1 - Math.exp(-dtReal * 0.8));
    (u.uTint2.value as THREE.Color).lerp(TMP_COLOR.set(sc.b), 1 - Math.exp(-dtReal * 0.8));
    // key light picks up a hint of the sector colour
    this.keyLight.color.lerp(TMP_COLOR.set(0xffffff).lerp(new THREE.Color(sc.a), 0.25), 1 - Math.exp(-dtReal * 0.8));
    if (this.planet.group.position.x > 150) this.planet.group.position.x = -150;

    this.audio.silent = this.state === 'menu';
    if (this.state === 'menu') this.updateMenu(dtReal);
    if (this.state === 'playing' || this.state === 'gameover') this.updatePlay(dt);
    if (this.state !== 'paused') {
      this.glow.update(dt, scroll * 0.5);
      this.smoke.update(dt, scroll * 0.5);
      this.sparks.update(dt, scroll * 0.3);
      this.debris.update(dt, scroll * 0.5);
      this.waves.update(dt, scroll * 0.4);
    }
    this.updateTrails(this.state === 'paused' ? 0 : dt);
    this.updateCamera(dtReal);
    this.input.consumeEdges();
  }

  attractT = 0;
  gems!: THREE.InstancedMesh;
  gv = new Float32Array(160); gx = new Float32Array(160); gy = new Float32Array(160); gvx = new Float32Array(160); gvy = new Float32Array(160); gt = new Float32Array(160); gn = 0;
  gemChain = 0; gemChainT = 0;
  warp = 0; fovKick = 0; camRoll = 0; deathK = 0;
  warnMarks: THREE.Mesh[] = [];
  lastHitBoss = false;
  updateAttract(dt: number) {
    const B = this.bounds;
    this.attractT -= dt;
    if (this.attractT <= 0 && this.enemies.length < 8) {
      this.attractT = rand(1.6, 2.4);
      const y0 = rand(B.minY * 0.32, B.minY * 0.05);
      const gid = ++this.groupId;
      const kind = Math.random() < 0.75 ? 'dart' : 'spinner';
      const n = kind === 'dart' ? 5 : 1;
      for (let i = 0; i < n; i++) {
        const e = this.spawnEnemy(kind, B.minX - 3 - i * 1.8, y0, kind === 'dart' ? 'sine' : 'line', kind === 'dart' ? [6, 1.6, 2, i * 0.5] : [4], gid);
        e.fireT = 999;
      }
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      this.updateEnemy(e, dt, 1);
      if (!e.alive || e.x > B.maxX + 6) {
        this.releaseEnemy(e);
        this.enemies.splice(i, 1);
      }
    }
    // demo pilot: drift toward the nearest target lane and fire when lined up
    let target: Enemy | null = null;
    for (const e of this.enemies) if (e.x < this.px - 3 && e.x > B.minX + (B.maxX - B.minX) * 0.35 && (!target || e.x > target.x)) target = e;
    this.fireCd -= dt;
    if (target && Math.abs(target.y - this.py) < 1.2 && this.fireCd <= 0) this.firePlayer();
    this.pShots.step(dt, B.minX - 4, B.maxX + 4, B.minY - 4, B.maxY + 4);
    this.collide();
    this.pShots.sync(this.time);
    return target;
  }

  updateMenu(dt: number) {
    const t = this.time;
    // intro: logo flies in from deep space with a spin, then settles into its idle sway
    this.logoIntro = Math.min(1, this.logoIntro + dt / 1.3);
    const li = 1 - Math.pow(1 - this.logoIntro, 3);
    this.logo.root.position.z = 4 - (1 - li) * 60;
    this.logo.root.rotation.y = Math.sin(t * 0.6) * 0.32 + (1 - li) * Math.PI * 1.5;
    this.logo.root.rotation.x = Math.sin(t * 0.43) * 0.1 - 0.05;
    this.logo.face.emissiveIntensity = 1.25 + Math.sin(t * 3) * 0.1;
    // idle ship (attract mode: hunts demo enemies in the lower half)
    const target = this.updateAttract(dt);
    this.px = damp(this.px, this.bounds.maxX - 6 + Math.sin(t * 0.5) * 1.5, 2, dt);
    const ty = target ? damp(this.py, clamp(target.y, this.bounds.minY * 0.45, 0), 2.5, dt) : damp(this.py, this.bounds.minY * 0.4 + Math.sin(t * 0.8) * 1.4, 2, dt);
    const vy = (ty - this.py) / Math.max(dt, 1e-3);
    this.py = ty;
    this.player.root.position.set(this.px, this.py, 0);
    this.player.roll.rotation.x = damp(this.player.roll.rotation.x, clamp(-vy * 0.35, -0.9, 0.9) + Math.sin(t * 0.3) * 0.25, 4, dt);
    this.player.roll.rotation.y = Math.sin(t * 0.7) * 0.15;
    this.updateFlames(t, 0.5);
    this.engineTrail(dt);
  }

  updatePlay(dt: number) {
    const B = this.bounds;
    const d = this.difficulty();
    this.waveT += dt;

    // ----- player
    if (this.respawn > 0 && !this.dead) {
      // warp back in from the right edge after losing a life
      this.respawn -= dt;
      const tx = B.maxX - 5;
      if (this.respawn < 0.7) {
        this.player.root.visible = true;
        this.px = damp(this.px, tx, 7, dt);
        this.py = damp(this.py, 0, 5, dt);
        this.engineTrail(dt);
        this.updateFlames(this.time, 1);
      } else this.player.root.visible = false;
      this.player.root.position.set(this.px, this.py, 0);
      this.player.roll.rotation.x = damp(this.player.roll.rotation.x, Math.sin(this.time * 9) * 0.4, 6, dt);
      this.pvx = this.pvy = 0;
      if (this.respawn <= 0) this.trail.length = 0;
    } else if (!this.dead && this.state === 'playing') {
      let mx = -this.input.moveX, my = this.input.moveY; // screen is mirrored: right on screen = -x in game space
      let fire = this.input.fire || (this.input.touchMode && this.settings.autofire);
      if (this.autoplay) {
        my = Math.sin(this.time * 0.9) * 0.9;
        mx = Math.sin(this.time * 0.37) * 0.4;
        fire = true;
      }
      const focus = this.input.focus;
      const speed = (focus ? 9 : 19) * this.fieldK;
      const accel = this.input.analog ? 30 : 22;
      // no horizontal input → glide back to a home lane ~28% into the screen, clear of the touch stick
      const homeX = this.homeX();
      const targetVx = Math.abs(mx) > 0.05 ? mx * speed : clamp((homeX - this.px) * 1.6, -7, 7);
      this.pvx = damp(this.pvx, targetVx, accel, dt);
      this.pvy = damp(this.pvy, my * speed, accel, dt);
      this.px = clamp(this.px + this.pvx * dt, B.minX + 2, B.maxX - (this.touch && !this.tablet ? 3.4 : 2.6));
      this.py = clamp(this.py + this.pvy * dt, B.minY + 1, B.maxY - Math.max(2.7, (B.maxY - B.minY) * 0.15)); // stay below the HUD row at any field size
      this.player.root.position.set(this.px, this.py, 0);
      // banking: roll around the flight axis + slight pitch/yaw
      this.player.roll.rotation.x = damp(this.player.roll.rotation.x, clamp(-this.pvy / speed, -1, 1) * 0.85, 10, dt);
      this.player.roll.rotation.z = damp(this.player.roll.rotation.z, (this.pvy / speed) * -0.12, 8, dt);
      this.player.roll.rotation.y = damp(this.player.roll.rotation.y, (this.pvx / speed) * 0.25, 8, dt);
      this.updateFlames(this.time, this.pvx < -1 ? 1 : this.pvx > 1 ? 0.3 : 0.6);
      this.engineTrail(dt);
      this.updateDrones(dt);
      // focus mode: hitbox ring becomes visible, ship slows down for precise dodging
      const ring = this.player.ring;
      const rk = damp(ring.scale.x, this.input.focus ? 1 : 0.01, 14, dt);
      ring.scale.setScalar(rk);
      ring.visible = rk > 0.05;
      ring.rotation.z += dt * 3;
      ring.position.set(0, 0, 0.5);

      this.fireCd -= dt;
      this.missileCd -= dt;
      if (fire && this.fireCd <= 0) this.firePlayer();
      if (this.input.bombPressed && this.bombs > 0) this.useBomb();

      if (this.invuln > 0) {
        this.invuln -= dt;
        this.player.root.visible = Math.floor(this.invuln * 20) % 2 === 0 || this.invuln <= 0;
      } else this.player.root.visible = true;
      this.player.shield.visible = this.shield;
      if (this.shield) {
        SHIELD_MAT.uniforms.uTime.value += dt;
      }
    } else if (this.dead) {
      this.deadT += dt;
      if (this.deadT > 2.0 && this.state === 'playing') this.gameOver();
    }

    // ----- chain
    this.ui.chain(this.mult > 1 || this.chainT > 0 ? Math.max(0, this.chainT / 1.6) : 0);
    if (this.chainT > 0) {
      this.chainT -= dt;
      if (this.chainT <= 0 && this.mult > 1) {
        this.mult = 1;
        this.refreshHud();
      }
    }

    // ----- waves
    if (this.state === 'playing') {
      for (let i = this.spawns.length - 1; i >= 0; i--) {
        if (this.waveT >= this.spawns[i].at) {
          const s = this.spawns[i];
          this.spawns.splice(i, 1);
          s.fn();
        }
      }
      if (!this.boss && this.spawns.length === 0 && this.enemies.length === 0) {
        if (!this.waveCleared) {
          this.waveCleared = true;
          this.waveT = 0;
          if (this.wave > 0 && !this.dead) {
            const bonus = 250 * this.wave;
            this.score += bonus;
            this.refreshHud();
            this.ui.popup(`WAVE CLEAR +${bonus}`, COLORS.accent);
          }
        }
        if (this.waveT > (this.wave === 0 ? 1.0 : 1.4)) this.nextWave();
      }
    }

    // ----- enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      this.updateEnemy(e, dt, d);
      if (!e.alive || e.x > B.maxX + 6 || e.y > B.maxY + 8 || e.y < B.minY - 8) {
        if (e.alive && e.group) this.groupLost(e.group);
        if (e === this.warden) { this.warden = null; this.ui.bossBar(null); this.audio.setIntensity(1); }
        this.releaseEnemy(e);
        this.enemies.splice(i, 1);
      }
    }
    if (this.boss) this.updateBoss(dt, d);
    this.updateWarnings();
    this.updateGems(dt);
    this.updateOverdrive(dt);
    if (this.odT > 0) this.ui.overdrive(this.odT / 6, true);

    // ----- bullets
    this.pShots.step(dt, B.minX - 4, B.maxX + 4, B.minY - 4, B.maxY + 4);
    this.eShots.step(dt, B.minX - 4, B.maxX + 4, B.minY - 4, B.maxY + 4);
    this.updateMissiles(dt);
    this.collide();
    this.pShots.sync(this.time);
    this.missiles.sync(this.time);
    this.syncEnemyShots();

    // ----- powerups
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      p.t += dt;
      const pdx = this.px - p.x, pdy = this.py - p.y;
      const pd = Math.hypot(pdx, pdy);
      if (!this.dead && pd < 5.5) {
        // magnet: pull toward the ship when close
        const pull = (1 - pd / 5.5) * 22 * dt;
        p.x += (pdx / pd) * pull;
        p.y += (pdy / pd) * pull;
      }
      p.x += 2.2 * dt;
      p.y += Math.sin(p.t * 2) * dt * 0.8;
      p.m.root.position.set(p.x, p.y, 0.3);
      p.m.gem.rotation.set(p.t * 2, p.t * 3, 0);
      p.m.ring.rotation.set(p.t * 1.3, p.t * 0.6, 0);
      p.m.ring2.rotation.set(-p.t * 0.9, p.t * 1.7, 0);
      const s = 1 + Math.sin(p.t * 6) * 0.08;
      p.m.root.scale.setScalar(s);
      if (!this.dead && Math.hypot(p.x - this.px, p.y - this.py) < 1.8) {
        this.collect(p);
        p.m.root.visible = false;
        this.puPool[p.kind].push(p.m);
        this.powerups.splice(i, 1);
      } else if (p.x > B.maxX + 3) {
        p.m.root.visible = false;
        this.puPool[p.kind].push(p.m);
        this.powerups.splice(i, 1);
      }
    }
  }

  droneCount() {
    return this.dead ? 0 : this.weapon >= 4 ? 2 : this.weapon >= 3 ? 1 : 0;
  }
  updateDrones(dt: number) {
    // Gradius-style options: follow the ship's recent path
    if (dt > 0) {
      const last = this.trail[0];
      if (!last || Math.hypot(last.x - this.px, last.y - this.py) > 0.12) this.trail.unshift({ x: this.px, y: this.py });
      if (this.trail.length > 60) this.trail.length = 60;
    }
    const n = this.droneCount();
    for (let i = 0; i < 2; i++) {
      const d = this.drones[i];
      const on = i < n;
      if (on && !d.root.visible) {
        d.root.position.set(this.px, this.py, 0);
        this.waves.spawn(this.px, this.py, 1.5, COL_ACCENT, 0.3);
      }
      d.root.visible = on && this.player.root.visible;
      if (!on) continue;
      // lagged formation: each drone springs toward its slot beside the ship (never detaches)
      const tx = this.px + 1.0 + i * 0.6, ty = this.py + (i === 0 ? 1.7 : -1.7);
      const k = i === 0 ? 7 : 5;
      d.root.position.x = damp(d.root.position.x, tx, k, dt);
      d.root.position.y = damp(d.root.position.y, ty, k, dt);
      d.root.position.z = Math.sin(this.time * 3 + i * 3) * 0.4;
      d.core.rotation.set(this.time * 3, this.time * 2, 0);
      d.shell.rotation.x = this.time * (i ? -4 : 4);
    }
  }

  /** Dissolve enemy bullets within r into a short gold sparkle; points are credited directly (nothing flies around). */
  cancelBullets(x: number, y: number, r: number) {
    const E = this.eShots;
    let c = 0;
    for (let i = E.n - 1; i >= 0; i--) {
      if ((E.x[i] - x) ** 2 + (E.y[i] - y) ** 2 < r * r) {
        TMP_COLOR.copy(COL_GOLD).multiplyScalar(0.45);
        this.glow.spawn(E.x[i], E.y[i], 0.4, 0, 0, 0, 0.2, 0.7, TMP_COLOR, 0);
        E.kill(i);
        c++;
      }
    }
    if (c > 0) this.creditGems(c * 10);
    return c;
  }

  /** points + overdrive fill for collected reward value */
  creditGems(points: number) {
    this.score += points;
    if (this.odT <= 0) {
      this.od = Math.min(1, this.od + points * 0.0012);
      if (this.od >= 1) this.startOverdrive();
    }
    this.refreshHud();
  }

  /** world point (z≈0.4) under the overdrive bar in the HUD – crystals fly there */
  private hudTarget = new THREE.Vector3();
  private hudDir = new THREE.Vector3();
  updateHudTarget() {
    const el = document.getElementById('od');
    const r = el?.getBoundingClientRect();
    const w = window.innerWidth, h = window.innerHeight;
    let sx = w - 60, sy = 50;
    if (r && r.width > 0) {
      sx = r.left + r.width / 2;
      sy = r.top + r.height / 2;
    }
    // canvas is mirrored horizontally
    const ndcX = -((sx / w) * 2 - 1), ndcY = -((sy / h) * 2 - 1);
    this.hudDir.set(ndcX, ndcY, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    const t = (0.4 - this.camera.position.z) / this.hudDir.z;
    this.hudTarget.copy(this.camera.position).addScaledVector(this.hudDir, t);
  }

  startOverdrive() {
    this.od = 0;
    this.odT = 6;
    this.ui.banner('OVERDRIVE', 'FIRE AT WILL');
    this.audio.milestone(7);
    this.audio.warp();
    this.caK = 0.5;
    this.fovKick = 3;
    this.waves.spawn(this.px, this.py, 6, COL_GOLD, 0.5);
    for (const t of this.trails) (t.mesh.material as THREE.ShaderMaterial).uniforms.uColor.value.set(COLORS.gold).multiplyScalar(1.5);
  }
  updateOverdrive(dt: number) {
    if (this.odT <= 0) return;
    this.odT -= dt;
    if (Math.random() < dt * 30) {
      const a = Math.random() * Math.PI * 2;
      TMP_COLOR.copy(COL_GOLD).multiplyScalar(0.6);
      this.glow.spawn(this.px + Math.cos(a) * 1.4, this.py + Math.sin(a) * 1.0, 0.3, 4, 0, 0, 0.3, 0.6, TMP_COLOR, 1);
    }
    if (this.odT <= 0) {
      for (const t of this.trails) (t.mesh.material as THREE.ShaderMaterial).uniforms.uColor.value.set(COLORS.accent).multiplyScalar(1.3);
      this.ui.popup('OVERDRIVE END', COLORS.gold);
    }
  }

  /** n = reward value in old crystal units (10 pts each); spawns 1 crystal (warden 3, boss 5) carrying the whole value */
  spawnGems(x: number, y: number, n: number) {
    const k = n >= 40 ? 5 : n >= 20 ? 3 : 1;
    for (let j = 0; j < k && this.gn < 160; j++) {
      const i = this.gn++;
      // short upward pop (away from the ship lane), slight spread
      this.gx[i] = x; this.gy[i] = y; this.gvx[i] = rand(-2.5, 2.5); this.gvy[i] = rand(5, 8); this.gt[i] = 0;
      this.gv[i] = (n * 10) / k;
    }
  }
  updateGems(dt: number) {
    if (this.gn > 0) this.updateHudTarget();
    if (this.gemChainT > 0) this.gemChainT -= dt;
    else this.gemChain = 0;
    let i = 0;
    while (i < this.gn) {
      this.gt[i] += dt;
      const t = this.gt[i];
      if (t > 0.15) {
        // fly fast to the overdrive bar in the HUD (upwards, out of the play area)
        const T = this.hudTarget;
        const dx = T.x - this.gx[i], dy = T.y - this.gy[i];
        const d = Math.hypot(dx, dy) || 1;
        const sp = 40 + t * 90;
        this.gvx[i] = damp(this.gvx[i], (dx / d) * sp, 12, dt);
        this.gvy[i] = damp(this.gvy[i], (dy / d) * sp, 12, dt);
        if (d < 1.4 || this.gvx[i] * dx + this.gvy[i] * dy < 0) {
          this.gemChain++;
          this.gemChainT = 0.25;
          this.audio.gem(this.gemChain);
          this.creditGems(this.gv[i]);
          this.ui.odPulse();
          this.kill_gem(i);
          continue;
        }
      } else {
        this.gvx[i] *= Math.exp(-4 * dt);
        this.gvy[i] *= Math.exp(-4 * dt);
      }
      this.gx[i] += this.gvx[i] * dt;
      this.gy[i] += this.gvy[i] * dt;
      if (t > 2.5) { this.creditGems(this.gv[i]); this.kill_gem(i); continue; }
      TMP_M4.makeRotationFromEuler(TMP_EULER.set(t * 6 + i, t * 4, 0)).setPosition(this.gx[i], this.gy[i], 0.4);
      this.gems.setMatrixAt(i, TMP_M4);
      i++;
    }
    this.gems.count = this.gn;
    this.gems.instanceMatrix.needsUpdate = true;
  }
  kill_gem(i: number) {
    const j = --this.gn;
    this.gx[i] = this.gx[j]; this.gy[i] = this.gy[j]; this.gvx[i] = this.gvx[j]; this.gvy[i] = this.gvy[j]; this.gt[i] = this.gt[j]; this.gv[i] = this.gv[j];
  }

  updateWarnings() {
    let k = 0;
    const blink = Math.floor(this.time * 8) % 2 === 0;
    if (this.state === 'playing')
      for (const e of this.enemies) {
        if (k >= this.warnMarks.length) break;
        if (e.x >= this.bounds.minX - 0.5 || e.kind === 'dart' || e.kind === 'rock') continue;
        const w = this.warnMarks[k++];
        w.visible = blink;
        w.position.set(this.bounds.minX + 0.7, clamp(e.y, this.bounds.minY + 0.8, this.bounds.maxY - 0.8), 0.8);
        const s = e.kind === 'gunship' ? 1.4 : 1;
        w.scale.set(s, s, s);
      }
    for (; k < this.warnMarks.length; k++) this.warnMarks[k].visible = false;
  }

  updateTrails(dt: number) {
    // wingtip ribbons: sample the wingtips in world space, stream them with the scroll
    const vis = this.player.root.visible && this.state !== 'paused';
    this.player.root.updateMatrixWorld();
    for (let i = 0; i < 2; i++) {
      TMP_V3.set(0.9, i ? -1.5 : 1.5, 0).applyMatrix4(this.player.roll.matrixWorld);
      this.trails[i].update(TMP_V3, dt, 9, vis);
    }
  }

  updateFlames(t: number, power: number) {
    for (let i = 0; i < this.player.flames.length; i++) {
      const f = this.player.flames[i];
      const fl = 0.75 + Math.sin(t * 50 + i * 2) * 0.12 + Math.random() * 0.15;
      f.scale.set((0.8 + power * 1.4) * fl, 1, 1);
    }
  }
  engineTrail(dt: number) {
    if (Math.random() < dt * 40) {
      const r = this.player.roll.rotation.x;
      const off = (Math.random() < 0.5 ? 0.22 : -0.22);
      TMP_COLOR.copy(COL_ACCENT).multiplyScalar(0.5);
      this.glow.spawn(this.px + 1.8, this.py + off * Math.cos(r), off * Math.sin(r), rand(6, 10), rand(-0.5, 0.5), 0, 0.25, 0.7, TMP_COLOR, 1);
    }
  }

  firePlayer() {
    const w = this.weapon;
    const x = this.px - 1.6, y = this.py;
    const v = -55 * this.fieldK;
    const pierce = w >= 5 || this.odT > 0 ? 1 : 0;
    const shot = (dy: number, ang: number, dmg = 1) => (this.shotsFired++, this.pShots.spawn(x, y + dy, v * Math.cos(ang), -v * Math.sin(ang), 0.35, dmg, pierce));
    // fewer, heavier shots: every bolt stays readable (no shotgun spray)
    if (w === 1) {
      shot(0, 0, 2.6);
    } else if (w === 2) {
      shot(0.22, 0, 2); shot(-0.22, 0, 2);
    } else if (w === 3) {
      shot(0, 0, 2.2); shot(0.3, 0.07, 1.8); shot(-0.3, -0.07, 1.8);
    } else {
      shot(0, 0, 2.8); shot(0.3, 0.06, 2.3); shot(-0.3, -0.06, 2.3);
    }
    if (w >= 4 && this.missileCd <= 0) {
      // one missile at a time, alternating sides
      this.missileCd = w >= 5 ? 0.8 : 1.2;
      const side = this.fireTick % 2 ? 1 : -1;
      this.missiles.spawn(this.px, this.py + 0.6 * side, -8, 10 * side, 0.4, 4);
    }
    this.fireTick++;
    for (let i = 0; i < this.droneCount(); i++) {
      const d = this.drones[i].root.position;
      if (this.fireTick % 4 === i * 2) this.pShots.spawn(d.x - 0.6, d.y, -55, 0, 0.3, 2.6);
    }
    this.fireCd = (w >= 5 ? 0.115 : 0.135) * (this.odT > 0 ? 0.7 : 1);
    // muzzle flash
    TMP_COLOR.copy(COL_ACCENT);
    this.glow.spawn(x - 0.2, y, 0.3, -6, 0, 0, 0.06, 1.6, TMP_COLOR, 0);
    this.player.roll.position.x = 0.12; // tiny recoil
    this.audio.shoot();
  }

  updateMissiles(dt: number) {
    const M = this.missiles;
    for (let i = 0; i < M.n; i++) {
      // find nearest target
      let tx = 0, ty = 0, best = 1e9;
      for (const e of this.enemies) {
        const dd = (e.x - M.x[i]) ** 2 + (e.y - M.y[i]) ** 2;
        if (dd < best && e.x < M.x[i] + 2 && e.x > this.bounds.minX + ENTRY_MARGIN) { best = dd; tx = e.x; ty = e.y; }
      }
      if (this.boss && !this.boss.entering) {
        const dd = (this.boss.x - M.x[i]) ** 2 + (this.boss.y - M.y[i]) ** 2;
        if (dd < best) { best = dd; tx = this.boss.x; ty = this.boss.y; }
      }
      const sp = 30;
      if (best < 1e9) {
        const a = Math.atan2(ty - M.y[i], tx - M.x[i]);
        M.vx[i] = damp(M.vx[i], Math.cos(a) * sp, 5, dt);
        M.vy[i] = damp(M.vy[i], Math.sin(a) * sp, 5, dt);
      } else {
        M.vx[i] = damp(M.vx[i], -sp, 3, dt);
        M.vy[i] = damp(M.vy[i], 0, 3, dt);
      }
      if (Math.random() < 0.6) {
        TMP_COLOR.copy(COL_GOLD).multiplyScalar(0.4);
        this.glow.spawn(M.x[i], M.y[i], 0.3, 0, 0, 0, 0.3, 0.45, TMP_COLOR, 0);
      }
    }
    const B = this.bounds;
    M.step(dt, B.minX - 4, B.maxX + 4, B.minY - 4, B.maxY + 4);
    if (this.player.roll.position.x > 0) this.player.roll.position.x = Math.max(0, this.player.roll.position.x - dt * 2);
  }

  updateEnemy(e: Enemy, dt: number, d: number) {
    e.t += dt;
    const t = e.t, p = e.p;
    const px = e.x, py = e.y;
    switch (e.pattern) {
      case 'line':
        e.x += p[0] * dt;
        break;
      case 'sine':
        e.x += p[0] * dt;
        e.y += Math.cos(t * p[2] + p[3]) * p[1] * p[2] * dt;
        break;
      case 'zigzag':
        e.x += p[0] * dt;
        e.y += Math.sign(Math.sin(t * 2.2 + p[2])) * p[1] * dt;
        break;
      case 'pincer': {
        // swoop from top/bottom edge toward the middle then run right
        const k = Math.min(1, t / 1.6);
        e.x += p[0] * (0.5 + k * 0.6) * dt;
        e.y += p[1] * (1 - k) * 9 * dt;
        break;
      }
      case 'dive': {
        e.x += p[0] * dt;
        if (t > 0.6) e.y = damp(e.y, this.py, 1.6, dt);
        break;
      }
      case 'hover': {
        // fly in to target x, hold, then leave
        const hold = p[2];
        if (t < hold) e.x = damp(e.x, p[1], 2.2, dt);
        else e.x += p[0] * 1.4 * dt;
        if (!e.beamState) e.y += Math.sin(t * 1.3) * 1.2 * dt;
        break;
      }
      case 'loop': {
        // fly in, perform a full vertical loop around (p[1], p[2]), then exit right
        const enter = p[3];
        if (t < enter) e.x += p[0] * dt;
        else if (t < enter + 2.4) {
          const a = ((t - enter) / 2.4) * Math.PI * 2;
          const r = 2.6;
          e.x = p[1] + Math.sin(a) * r;
          e.y = p[2] + (1 - Math.cos(a)) * r * p[4];
        } else e.x += p[0] * 1.2 * dt;
        break;
      }
      case 'drift':
        e.x += p[0] * dt;
        e.y += p[1] * dt;
        break;
    }
    e.vx = (e.x - px) / Math.max(dt, 1e-4);
    e.vy = (e.y - py) / Math.max(dt, 1e-4);

    // damage state: heavies below half HP smoke and spark
    if (dt > 0 && (e.kind === 'gunship' || e.kind === 'lancer' || e.kind === 'spinner') && e.hp < e.maxHp * 0.5 * (0.85 + this.difficulty() * 0.15)) {
      if (Math.random() < dt * 22) {
        TMP_COLOR.setRGB(0.22, 0.2, 0.24);
        this.smoke.spawn(e.x + rand(-0.5, 0.5), e.y + rand(-0.4, 0.4), -0.2, rand(-1, 1) - 3, rand(0.5, 2), 0, rand(0.5, 0.9), rand(0.9, 1.5), TMP_COLOR, 1);
      }
      if (Math.random() < dt * 6) {
        TMP_COLOR.copy(COL_ORANGE);
        this.sparks.spawn(e.x + rand(-0.6, 0.6), e.y + rand(-0.5, 0.5), 0.4, rand(-6, 6), rand(-6, 6), 0, 0.2, 0.4, TMP_COLOR, 3);
      }
    }
    // visuals: bank/rotate so 3D depth shows
    const m = e.model;
    m.root.position.set(e.x, e.y, 0);
    if (dt > 0) {
      if (e.kind === 'dart') {
        e.roll = damp(e.roll, clamp(e.vy * 0.12, -1.2, 1.2), 8, dt);
        m.spin.rotation.set(e.roll, 0, clamp(e.vy * 0.03, -0.4, 0.4));
      } else if (e.kind === 'spinner') {
        m.spin.rotation.z += dt * 4;
        m.spin.rotation.x = Math.sin(t * 1.5) * 0.7;
        m.root.children[1].rotation.set(t * 2, t * 3, 0);
      } else if (e.kind === 'lancer') {
        e.roll += dt * (e.beamState === 2 ? 14 : e.beamState === 1 ? 6 : 1.5);
        m.spin.rotation.set(e.roll, 0, 0);
      } else if (e.kind === 'gunship') {
        e.roll = damp(e.roll, clamp(e.vy * 0.3, -0.6, 0.6), 5, dt);
        m.spin.rotation.set(e.roll + Math.sin(t * 0.8) * 0.15, Math.sin(t * 0.6) * 0.2, 0);
      } else {
        m.spin.rotation.x += e.spinX * dt;
        m.spin.rotation.y += e.spinY * dt;
        m.spin.rotation.z += e.spinZ * dt;
        if (e.kind === 'mine') m.spin.scale.setScalar(1 + Math.sin(t * 6) * 0.08);
      }
    }
    // hit flash + attack telegraph (shooters glow magenta while charging)
    const charging = (e.kind === 'spinner' || e.kind === 'gunship') && e.fireT < TELE && e.x > this.bounds.minX + 0.5 && e.x < this.px - 2.5 && !this.dead;
    if (e.flash > 0 || charging || e.tele) {
      if (e.flash > 0) e.flash -= dt;
      // big hulls flash softer so sustained fire doesn't white them out
      const k = Math.max(0, e.flash / 0.08) * (e.mini ? 0.45 : e.kind === 'gunship' ? 0.9 : e.kind === 'lancer' || e.kind === 'spinner' ? 1.5 : 3);
      const tk = charging ? (1 - Math.max(0, e.fireT) / TELE) * (e.mini ? 0.6 : 1.6) : 0;
      e.tele = charging;
      for (const fm of m.flashMats) {
        const base = (fm.userData.base ??= fm.emissive.clone()) as THREE.Color;
        fm.emissive.setRGB(base.r + k + tk, base.g + k + tk * 0.18, base.b + k + tk * 0.53);
      }
      if (charging && Math.random() < dt * 30) {
        const a = Math.random() * Math.PI * 2;
        const rr = e.r * 2.2;
        TMP_COLOR.copy(COL_HOSTILE);
        this.glow.spawn(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr, 0.4, -Math.cos(a) * rr * 5, -Math.sin(a) * rr * 5, 0, 0.18, 0.5, TMP_COLOR, 0);
      }
    }

    if (e.kind === 'lancer') {
      this.updateLancer(e, dt);
      return;
    }
    // firing (only when on screen and in front of player)
    if (this.dead || this.state !== 'playing') return;
    if (e.x < this.bounds.minX + 0.5 || e.x > this.px - 2.5) return;
    e.fireT -= dt;
    if (e.fireT > 0) return;
    const aim = Math.atan2(this.py - e.y, this.px - e.x);
    const bs = (8.5 + d * 1.2) * this.fieldK;
    if (e.kind === 'dart') {
      e.fireT = rand(4, 7) / Math.min(1.6, d * 0.6);
      if (this.wave >= 2 && Math.random() < 0.35) this.enemyShot(e.x + 1, e.y, aim, bs, true);
    } else if (e.kind === 'spinner') {
      e.fireT = 3.0 / Math.min(1.6, d * 0.7);
      for (let k = 0; k < 2; k++) this.spawns.push({ at: this.waveT + k * 0.12, fn: () => e.alive && this.enemyShot(e.x, e.y, Math.atan2(this.py - e.y, this.px - e.x), bs * 1.1, true) });
    } else if (e.kind === 'gunship' && e.mini) {
      // WARDEN: alternating rotating fans and aimed bursts
      e.fireT = 1.6 / Math.min(1.4, d * 0.6);
      e.p[5] = (e.p[5] || 0) + 1;
      if (e.p[5] % 3 === 0) {
        for (let k = 0; k < 10; k++) this.enemyShot(e.x, e.y, (k / 10) * Math.PI * 2 + e.t * 0.7, bs * 0.6);
      } else {
        for (let k = 0; k < 3; k++) this.enemyShot(e.x + 2.6, e.y + (k - 1) * 0.9, aim + (k - 1) * 0.08, bs, true);
      }
    } else if (e.kind === 'gunship') {
      e.fireT = 2.4 / Math.min(1.6, d * 0.6);
      const n = d > 1.6 ? 5 : 3;
      for (let k = 0; k < n; k++) this.enemyShot(e.x + 1.6, e.y, aim + (k - (n - 1) / 2) * 0.18, bs * 0.9, true);
      if (d > 1.8 && Math.random() < 0.25) for (let k = 0; k < 8; k++) this.enemyShot(e.x, e.y, (k / 8) * Math.PI * 2, bs * 0.6);
    } else e.fireT = 99;
  }

  updateLancer(e: Enemy, dt: number) {
    const bm = e.model.beam!;
    const len = this.bounds.maxX + 6 - (e.x + 1.7);
    const onScreen = e.x > this.bounds.minX + 1 && e.t < e.p[2];
    e.beamT! -= dt;
    if (e.beamState === 0) {
      if (onScreen && !this.dead && this.state === 'playing') {
        e.fireT -= dt;
        if (e.fireT <= 0) { e.beamState = 1; e.beamT = 1.1; this.audio.charge(); }
      }
    } else if (e.beamState === 1) {
      // telegraph: thin pulsing line across the lane
      bm.tele.visible = true;
      const k = 1 - e.beamT! / 1.1;
      bm.tele.scale.set(len, 0.06 + k * 0.1, 0.06);
      bm.teleMat.opacity = 0.25 + 0.35 * Math.abs(Math.sin(e.t * 22)) * k;
      if (e.beamT! <= 0) {
        e.beamState = 2; e.beamT = 0.6;
        bm.tele.visible = false;
        bm.core.visible = true;
        this.audio.laser();
        this.trauma = Math.min(1, this.trauma + 0.25);
      }
    } else if (e.beamState === 2) {
      const k = e.beamT! / 0.6;
      bm.core.scale.set(len, 0.55 * (0.6 + 0.4 * Math.sin(e.t * 60)) * Math.min(1, k * 4), 0.4);
      bm.coreMat.opacity = Math.min(1, k * 3);
      if (Math.random() < dt * 40) {
        TMP_COLOR.copy(COL_HOSTILE);
        this.sparks.spawn(e.x + 1.8, e.y, 0.3, rand(4, 12), rand(-4, 4), 0, 0.2, 0.5, TMP_COLOR, 4);
      }
      // beam hit test: lane in front of the lancer
      if (!this.dead && this.px > e.x && Math.abs(this.py - e.y) < 0.55 + 0.25) this.hitPlayer();
      if (e.beamT! <= 0) { e.beamState = 0; e.fireT = rand(2.2, 3.2); bm.core.visible = false; }
    }
    if (e.beamState && !onScreen) { e.beamState = 0; bm.tele.visible = bm.core.visible = false; }
  }

  syncEnemyShots() {
    // split one logic pool into two looks: orbs (+ white core) and oriented needles
    const E = this.eShots, core = (this as any).eCore as THREE.InstancedMesh, orb = E.mesh, nd = this.needles;
    let o = 0, n = 0;
    for (let i = 0; i < E.n; i++) {
      if (E.aux[i] === 1) {
        TMP_EULER.set(0, 0, Math.atan2(E.vy[i], E.vx[i]));
        TMP_M4.makeRotationFromEuler(TMP_EULER).setPosition(E.x[i], E.y[i], 0.35);
        nd.setMatrixAt(n++, TMP_M4);
      } else {
        const pulse = 1 + Math.sin(this.time * 20 + i) * 0.12;
        TMP_M4.makeScale(pulse, pulse, pulse).setPosition(E.x[i], E.y[i], 0.3);
        orb.setMatrixAt(o, TMP_M4);
        TMP_M4.makeScale(0.45, 0.45, 0.45).setPosition(E.x[i], E.y[i], 0.45);
        core.setMatrixAt(o++, TMP_M4);
      }
    }
    orb.count = core.count = o;
    nd.count = n;
    orb.instanceMatrix.needsUpdate = core.instanceMatrix.needsUpdate = nd.instanceMatrix.needsUpdate = true;
  }

  /** needle = fast aimed shot (elongated, magenta); otherwise round orb for rings/spirals */
  enemyShot(x: number, y: number, ang: number, speed: number, needle = false) {
    // hard cap on simultaneous enemy bullets: the screen never floods (boss gets a little more room)
    const cap = Math.min(this.boss ? 46 : 34, 16 + this.wave * 2);
    if (this.eShots.n >= cap) return;
    this.eShots.spawn(x, y, Math.cos(ang) * speed * (needle ? 1.15 : 1), Math.sin(ang) * speed * (needle ? 1.15 : 1), needle ? 0.16 : 0.22, 1, 0, needle ? 1 : 0);
  }

  updateBoss(dt: number, d: number) {
    const b = this.boss!;
    b.t += dt;
    const B = this.bounds;
    const targetX = B.minX + 6.5;
    if (b.dying > 0) {
      this.bossBeam.tele.visible = this.bossBeam.core.visible = false;
      b.dying += dt;
      b.root.rotation.z += dt * 0.3;
      b.root.position.set(b.x + Math.sin(b.t * 60) * 0.15, b.y - b.dying * 0.6, 0);
      if (Math.random() < dt * 14) {
        this.explosion(b.x + rand(-3.5, 3.5), b.y - b.dying * 0.6 + rand(-3, 3), rand(0.8, 1.6), COL_HOSTILE, true);
        this.trauma = Math.min(1, this.trauma + 0.15);
      }
      if (b.dying > 2.6) {
        this.caK = 1;
        if (this.sectorHits === 0 && !this.dead) {
          const nb = 20000 * [0.7, 1, 1.5][this.level];
          this.score += nb;
          setTimeout(() => this.ui.banner('NO DAMAGE', `PERFECT SECTOR +${nb}`), 1700);
        }
        this.sectorHits = 0;
        this.explosion(b.x, b.y, 4, COL_HOSTILE, true);
        this.waves.spawn(b.x, b.y, 18, COL_WHITE, 1.0);
        this.waves.spawn(b.x, b.y, 12, COL_WHITE, 0.4, true);
        this.trauma = 1;
        this.freeze = 0.12;
        this.audio.explode(3);
        b.root.visible = false;
        this.boss = null;
        this.ui.bossBar(null);
        this.audio.setIntensity(1);
        this.spawnGems(b.x, b.y, 40);
        this.dropPowerup(b.x, b.y, 'life');
        this.dropPowerup(b.x + 2, b.y + 2, 'weapon');
        this.dropPowerup(b.x + 2, b.y - 2, 'bomb');
        this.loop += this.wave % 6 === 0 ? 0.5 : 0;
        this.audio.fanfare();
        this.ui.banner(`${b.name.split(' ')[1]} DESTROYED`, `+${(10000 * this.mult) | 0}`);
      }
      return;
    }
    if (b.entering) {
      b.x = damp(b.x, targetX, 1.7, dt);
      if (Math.abs(b.x - targetX) < 0.3) {
        b.entering = false;
        b.mt = 0; // patrol clock starts here, so the sway begins at y = 0 where the entry left it
        b.ex = b.x - targetX; // leftover entry offset, faded out below instead of snapped
      }
    } else {
      // b.t keeps running through the entry; using it here made the boss jump when the intro ended
      b.mt += dt;
      const ease = Math.min(1, b.mt / 1.5); // ease the sway in so it doesn't start at full vertical speed
      b.y = Math.sin(b.mt * 0.45) * (B.maxY - 4.5) * ease * ease * (3 - 2 * ease);
      b.x = targetX + Math.sin(b.mt * 0.31) * 1.5 + b.ex * Math.exp(-b.mt * 3);
    }
    b.root.position.set(b.x, b.y, 0);
    b.root.rotation.x = Math.cos(b.t * 0.45) * 0.25;
    b.root.rotation.y = Math.sin(b.t * 0.3) * 0.18;
    b.ring.rotation.z += dt * (1 + b.phase * 0.8);
    b.core.rotation.set(b.t * 1.5, b.t, 0);
    if (b.phase > 0 && Math.random() < dt * (8 + b.phase * 10)) {
      // damaged titan: fires and smoke vent from the hull
      const s0 = b.root.scale.x;
      const vx = b.x + rand(-3, 2) * s0, vy = b.y + rand(-2.5, 2.5) * s0;
      TMP_COLOR.copy(Math.random() < 0.5 ? COL_ORANGE : COL_HOSTILE).multiplyScalar(0.6);
      this.glow.spawn(vx, vy, 1, rand(-3, -1), rand(-1, 1), 0, rand(0.4, 0.8), rand(1, 1.8), TMP_COLOR, 1.5);
    }
    const pulse = 2 + Math.sin(b.t * (4 + b.phase * 3)) * 0.8;
    b.coreMat.color.copy(this.bossTint).multiplyScalar(pulse);
    for (const tr of b.turrets) {
      tr.getWorldPosition(TMP_V3);
      tr.rotation.z = Math.atan2(this.py - TMP_V3.y, this.px - TMP_V3.x) * (b.kind === 2 ? 1 : 0.6) - (b.kind === 2 ? b.ring.rotation.z : 0);
    }
    if (b.flash > 0) {
      b.flash -= dt;
      const k = Math.max(0, b.flash / 0.06) * 2;
      for (const m of b.flashMats) {
        const base = (m.userData.base ??= m.emissive.clone()) as THREE.Color;
        m.emissive.setRGB(base.r + k, base.g + k, base.b + k);
      }
    }
    const hpk = b.hp / b.maxHp;
    const phase = hpk > 0.66 ? 0 : hpk > 0.33 ? 1 : 2;
    if (phase !== b.phase) {
      b.phase = phase;
      this.ui.banner(phase === 1 ? 'PHASE II' : 'PHASE III', 'CORE UNSTABLE', true);
      this.trauma = Math.min(1, this.trauma + 0.5);
      this.eShotsBurst(b.x, b.y);
      this.cancelBullets(b.x, b.y, 100);
    }
    if (b.entering || this.dead) {
      this.bossBeam.tele.visible = this.bossBeam.core.visible = false;
      b.beamState = 0;
      return;
    }
    if (phase === 2 && this.updateBossBeam(b, dt)) return; // other attacks pause while the beam sweeps
    const bs = (8.5 + d * 0.9) * this.fieldK;
    b.fireA -= dt;
    b.fireB -= dt;
    const s = b.root.scale.x;
    if (b.kind === 2) {
      this.carrierAttacks(b, phase, bs);
      return;
    }
    if (b.fireA <= 0) {
      // aimed turret volleys
      b.fireA = [2.2, 1.7, 1.4][phase];
      for (const tr of b.turrets) {
        const tx = b.x + tr.position.x * s, ty = b.y + tr.position.y * s;
        const a = Math.atan2(this.py - ty, this.px - tx);
        const n = phase === 0 ? 1 : 2;
        for (let k = 0; k < n; k++) this.enemyShot(tx, ty, a + (k - (n - 1) / 2) * 0.12, bs, true);
      }
    }
    if (b.fireB <= 0) {
      const cx = b.x + b.coreX * s, cy = b.y;
      if (phase === 0) {
        // fan sweep
        b.fireB = 0.24;
        b.spiral += 0.3;
        const a = Math.sin(b.spiral) * 0.9;
        this.enemyShot(cx, cy, a, bs * 0.9);
      } else if (phase === 1) {
        b.fireB = 1.7;
        for (let k = 0; k < 12; k++) this.enemyShot(cx, cy, (k / 12) * Math.PI * 2 + b.t, bs * 0.7);
      } else {
        // double spiral
        b.fireB = 0.14;
        b.spiral += 0.45;
        this.enemyShot(cx, cy, b.spiral, bs * 0.75);
        this.enemyShot(cx, cy, b.spiral + Math.PI, bs * 0.75);
      }
    }
  }
  carrierPod = 0;
  carrierAttacks(b: NonNullable<Game['boss']>, phase: number, bs: number) {
    if (b.fireA <= 0) {
      // pods fire in rotation, aimed
      b.fireA = [0.55, 0.42, 0.32][phase];
      const tr = b.turrets[this.carrierPod++ % b.turrets.length];
      tr.getWorldPosition(TMP_V3);
      const a = Math.atan2(this.py - TMP_V3.y, this.px - TMP_V3.x);
      const n = phase === 0 ? 1 : 2;
      for (let k = 0; k < n; k++) this.enemyShot(TMP_V3.x, TMP_V3.y, a + (k - (n - 1) / 2) * 0.1, bs, true);
    }
    if (b.fireB <= 0) {
      if (phase === 0 || (phase === 2 && Math.random() < 0.5)) {
        // launch a dart swarm from the forward pods
        b.fireB = phase === 0 ? 3.6 : 2.6;
        let k = 0;
        for (const tr of b.turrets) {
          tr.getWorldPosition(TMP_V3);
          if (TMP_V3.x < b.x || k >= 3) continue;
          const e = this.spawnEnemy('dart', TMP_V3.x, TMP_V3.y, 'dive', [9 + this.difficulty()]);
          e.score = 50;
          k++;
        }
        this.waves.spawn(b.x + 2, b.y, 3, COL_HOSTILE, 0.35);
      } else {
        // rotating ring with a gap: dodge through the opening
        b.fireB = phase === 1 ? 1.8 : 1.4;
        const gap = Math.atan2(this.py - b.y, this.px - b.x) + rand(-0.6, 0.6);
        const n = 18;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2;
          const diff = Math.atan2(Math.sin(a - gap), Math.cos(a - gap));
          if (Math.abs(diff) < 0.32) continue;
          this.enemyShot(b.x, b.y, a, bs * 0.65);
        }
      }
    }
  }

  /** Phase III: telegraphed rotating laser sweep from the core. Returns true while active. */
  updateBossBeam(b: NonNullable<Game['boss']>, dt: number) {
    const BB = this.bossBeam;
    const s = b.root.scale.x;
    const cx = b.x + b.coreX * s, cy = b.y;
    const len = 60;
    if (b.beamState === 0) {
      b.beamCd -= dt;
      if (b.beamCd > 0) return false;
      b.beamState = 1;
      b.beamT = 1.2;
      b.beamA = Math.atan2(this.py - cy, this.px - cx);
      b.beamDir = this.py > cy ? -1 : 1; // sweep through the player's side
      b.beamA -= b.beamDir * 0.35;
      this.audio.charge();
    }
    for (const m of [BB.tele, BB.core]) {
      m.position.set(cx, cy, 0.6);
      m.rotation.z = b.beamA;
    }
    b.beamT -= dt;
    if (b.beamState === 1) {
      BB.tele.visible = true;
      const k = 1 - b.beamT / 1.2;
      BB.tele.scale.set(len, 0.08 + k * 0.14, 0.08);
      BB.teleMat.opacity = 0.25 + 0.4 * Math.abs(Math.sin(b.t * 24)) * k;
      if (b.beamT <= 0) {
        b.beamState = 2;
        b.beamT = 1.8;
        BB.tele.visible = false;
        BB.core.visible = true;
        this.audio.laser();
        this.trauma = Math.min(1, this.trauma + 0.4);
      }
      return true;
    }
    // firing: sweep
    b.beamA += b.beamDir * 0.55 * dt;
    const k = b.beamT / 1.8;
    BB.core.scale.set(len, 0.8 * (0.7 + 0.3 * Math.sin(b.t * 60)) * Math.min(1, k * 5), 0.5);
    BB.coreMat.opacity = Math.min(1, k * 4);
    this.trauma = Math.max(this.trauma, 0.25);
    if (Math.random() < dt * 50) {
      TMP_COLOR.copy(COL_HOSTILE);
      this.sparks.spawn(cx, cy, 0.5, Math.cos(b.beamA) * 14 + rand(-4, 4), Math.sin(b.beamA) * 14 + rand(-4, 4), 0, 0.25, 0.6, TMP_COLOR, 3);
    }
    // distance from player to beam ray
    const dx = this.px - cx, dy = this.py - cy;
    const along = dx * Math.cos(b.beamA) + dy * Math.sin(b.beamA);
    const perp = Math.abs(-dx * Math.sin(b.beamA) + dy * Math.cos(b.beamA));
    if (along > 0 && perp < 0.6) this.hitPlayer();
    if (b.beamT <= 0) {
      b.beamState = 0;
      b.beamCd = 5.5;
      BB.core.visible = false;
    }
    return true;
  }

  eShotsBurst(x: number, y: number) {
    this.waves.spawn(x, y, 6, COL_HOSTILE, 0.5);
    this.audio.explode(1.2);
  }

  // ---------------------------------------------------------------- collisions
  collide() {
    const S = this.pShots, M = this.missiles;
    // player shots & missiles vs enemies
    for (const pool of [S, M]) {
      for (let i = pool.n - 1; i >= 0; i--) {
        const x = pool.x[i], y = pool.y[i];
        let hit = false;
        const piercing = pool === S && S.kind[i] === 1;
        for (const e of this.enemies) {
          if (!e.alive || (piercing && e.flash > 0)) continue;
          if (e.x < this.bounds.minX + ENTRY_MARGIN) continue; // still entering: shots pass, give it a chance to show up
          const r = e.r + pool.r[i];
          if (Math.abs(e.x - x) < r && Math.abs(e.y - y) < r && (e.x - x) ** 2 + (e.y - y) ** 2 < r * r) {
            this.damageEnemy(e, pool.dmg[i], x, y);
            hit = true;
            break;
          }
        }
        const b = this.boss;
        if (!hit && b && !b.entering && b.dying === 0) {
          const s = b.root.scale.x;
          // body: ellipse-ish test
          const dx = (x - b.x) / (3.6 * s), dy = (y - b.y) / (3.3 * s);
          if (dx * dx + dy * dy < 1) {
            const coreHit = Math.hypot(x - (b.x + b.coreX * s), y - b.y) < 1.8 * s;
            this.damageBoss(pool.dmg[i] * (coreHit ? 1.5 : 1), x, y);
            hit = true;
            this.lastHitBoss = true;
          }
        }
        // MAX power shots pierce through small enemies (not the boss)
        if (hit && pool === S) this.shotsHit++;
        if (hit && !(pool === S && S.kind[i] === 1 && !this.lastHitBoss)) pool.kill(i);
        this.lastHitBoss = false;
      }
    }
    if (this.dead || this.state !== 'playing') return;
    // enemy shots vs player (small hitbox)
    const E = this.eShots;
    const hr = 0.38;
    for (let i = E.n - 1; i >= 0; i--) {
      const dx = E.x[i] - this.px, dy = E.y[i] - this.py;
      // graze sparks for near misses
      const d2 = dx * dx + dy * dy;
      const r = hr + E.r[i];
      if (d2 < r * r) {
        E.kill(i);
        this.hitPlayer();
        if (this.dead) return;
        continue;
      }
      // graze: near miss → small reward (risk/reward, rewards precise dodging)
      if (E.kind[i] === 0 && d2 < 1.6 * 1.6 && this.invuln <= 0) {
        E.kind[i] = 1;
        this.grazes++;
        if (this.grazes % 25 === 0) {
          this.ui.popup(`GRAZE x${this.grazes} +${this.grazes * 20}`, COLORS.accent);
          this.score += this.grazes * 20;
        }
        this.score += 25 * Math.floor(this.mult);
        this.chainT = Math.max(this.chainT, 0.8);
        this.refreshHud();
        for (let k = 0; k < 4; k++) {
          TMP_COLOR.copy(COL_ACCENT);
          this.sparks.spawn(this.px + dx * 0.5, this.py + dy * 0.5, 0.4, -dx * 6 + rand(-4, 4), -dy * 6 + rand(-4, 4), 0, 0.18, 0.35, TMP_COLOR, 6);
        }
        this.audio.graze();
        if (this.time - this.lastGrazeRing > 0.15) {
          this.lastGrazeRing = this.time;
          this.waves.spawn(this.px, this.py, 1.4, COL_ACCENT, 0.22);
        }
      }
    }
    // body collisions
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const r = e.r * 0.8 + 0.5;
      if ((e.x - this.px) ** 2 + (e.y - this.py) ** 2 < r * r) {
        if (this.invuln <= 0) this.damageEnemy(e, 20, e.x, e.y);
        this.hitPlayer();
        if (this.dead) return;
      }
    }
    const b = this.boss;
    if (b && b.dying === 0) {
      const s = b.root.scale.x;
      const dx = (this.px - b.x) / (3.4 * s), dy = (this.py - b.y) / (3.0 * s);
      if (dx * dx + dy * dy < 1) this.hitPlayer();
    }
  }

  panOf(x: number) {
    const B = this.bounds;
    return -clamp(((x - B.minX) / (B.maxX - B.minX)) * 2 - 1, -1, 1) * 0.75; // mirrored canvas
  }

  armorShell(m: EnemyModel, kind: EnemyKind) {
    if (kind !== 'dart' && kind !== 'spinner') return null;
    let sh = m.root.userData.armor as THREE.Mesh | undefined;
    if (!sh) {
      sh = new THREE.Mesh(G_ARMOR, ARMOR_MAT);
      sh.scale.set(kind === 'dart' ? 1.25 : 1.6, kind === 'dart' ? 0.8 : 1.6, kind === 'dart' ? 0.7 : 0.8);
      m.spin.add(sh);
      m.root.userData.armor = sh;
    }
    return sh;
  }

  damageEnemy(e: Enemy, dmg: number, hx: number, hy: number) {
    if (e.armor && e.armor > 0 && dmg < 20) {
      e.armor -= dmg;
      e.flash = 0.04;
      TMP_COLOR.copy(COL_ACCENT);
      this.sparks.spawn(hx, hy, 0.5, rand(6, 14), rand(-6, 6), rand(-3, 3), 0.2, 0.45, TMP_COLOR, 5);
      this.audio.hit();
      if (e.armor <= 0) {
        // plates burst off
        (e.model.root.userData.armor as THREE.Mesh).visible = false;
        this.waves.spawn(e.x, e.y, 2.2, COL_ACCENT, 0.3);
        for (let k = 0; k < 8; k++) {
          const a = Math.random() * Math.PI * 2;
          TMP_COLOR.setRGB(0.5, 0.56, 0.66);
          this.debris.spawn(e.x, e.y, 0.3, Math.cos(a) * 9, Math.sin(a) * 9, rand(-4, 4), 0.8, 1.1, TMP_COLOR, 1.5);
        }
        this.audio.explode(0.4);
      }
      return;
    }
    e.hp -= dmg;
    e.flash = 0.08;
    this.glow.spawn(hx, hy, 0.6, 2, 0, 0, 0.07, 1.3, COL_WHITE, 0);
    // sparks fly back toward the shooter's direction (right) and outward
    for (let k = 0; k < 2; k++) {
      TMP_COLOR.copy(Math.random() < 0.5 ? COL_WHITE : COL_ORANGE);
      this.sparks.spawn(hx, hy, 0.4, rand(4, 14), rand(-8, 8), rand(-3, 3), rand(0.12, 0.25), 0.5, TMP_COLOR, 5);
    }
    if (e === this.warden) this.ui.bossBar(Math.max(0, e.hp / e.maxHp));
    if (e.hp <= 0) this.killEnemy(e);
    else this.audio.hit(this.panOf(hx));
  }

  killEnemy(e: Enemy) {
    e.alive = false;
    if (e === this.warden) {
      this.warden = null;
      this.ui.bossBar(null);
      this.audio.setIntensity(1);
      this.freeze = 0.15;
      this.trauma = 1;
      this.caK = 0.7;
      this.cancelBullets(e.x, e.y, 100);
      this.explosion(e.x, e.y, 3, COL_HOSTILE, true);
      this.spawnGems(e.x, e.y, 20);
      this.dropPowerup(e.x + 1, e.y + 1.5, 'weapon');
      this.dropPowerup(e.x + 1, e.y - 1.5, Math.random() < 0.5 ? 'shield' : 'bomb');
      this.audio.fanfare();
      this.ui.banner('WARDEN DOWN', `+${Math.round(e.score * this.mult)}`);
    }
    this.kills++;
    const big = e.kind === 'gunship' ? 2 : e.kind === 'spinner' ? 1.3 : e.kind === 'rock' ? 0.7 + e.scale * 0.3 : 1;
    const col = e.kind === 'rock' ? C(0xffaa66, 1.6) : COL_HOSTILE;
    this.explosion(e.x, e.y, big, col, true, (e.model.flashMats[0].color as THREE.Color));
    if (this.state === 'menu') {
      this.explosion(e.x, e.y, 1, COL_HOSTILE, true);
      return;
    }
    this.popScore(e.x, e.y, Math.round(e.score * this.mult), e.score >= 400);
    this.spawnGems(e.x, e.y, e.kind === 'gunship' ? 8 : e.kind === 'lancer' ? 6 : e.kind === 'spinner' ? 4 : e.kind === 'rock' ? (e.model.spin.children.length > 1 ? 5 : 1) : 2);
    this.addScore(e.score);
    this.audio.explode(big, this.panOf(e.x));
    this.trauma = Math.min(1, this.trauma + 0.12 * big);
    if (e.kind === 'gunship' || e.kind === 'lancer' || e.kind === 'spinner') this.cancelBullets(e.x, e.y, e.kind === 'gunship' ? 7 : 4.5);
    if (e.kind === 'gunship') {
      this.freeze = 0.06;
      this.dropPowerup(e.x, e.y, Math.random() < 0.75 ? 'weapon' : 'shield');
    } else if (Math.random() < 0.035) {
      const r = Math.random();
      this.dropPowerup(e.x, e.y, r < 0.55 ? 'weapon' : r < 0.8 ? 'shield' : r < 0.95 ? 'bomb' : 'life');
    }
    // rocks split into smaller rocks
    if (e.kind === 'rock' && e.scale > 1.25) {
      for (let k = 0; k < 2; k++) {
        const child = this.spawnEnemy('rock', e.x, e.y + (k ? 0.6 : -0.6), 'drift', [e.p[0] * 1.2, (k ? 1 : -1) * rand(1.5, 3), 0, e.scale * 0.55]);
        child.score = 40;
      }
    }
    // mines burst into a ring at higher waves
    if (e.kind === 'mine' && this.wave >= 3 && !this.dead && e.p[2] !== 2) {
      for (let k = 0; k < 6; k++) this.enemyShot(e.x, e.y, (k / 6) * Math.PI * 2, 5 + this.difficulty());
    }
    if (e.group) {
      const left = this.groupLost(e.group);
      if (left === 0 && (this.groupKills.get(e.group) || 0) >= 4) {
        // whole formation destroyed → reward
        this.addScore(500);
        this.dropPowerup(e.x, e.y, Math.random() < 0.7 ? 'weapon' : 'shield');
      }
      this.groupKills.set(e.group, (this.groupKills.get(e.group) || 0) + 1);
    }
  }
  popScore(x: number, y: number, v: number, big: boolean) {
    TMP_V3.set(x, y, 0).project(this.camera);
    const sx = (0.5 - TMP_V3.x * 0.5) * window.innerWidth, sy = (-TMP_V3.y * 0.5 + 0.5) * window.innerHeight; // mirrored canvas
    this.ui.scorePop(sx, sy, String(v), big);
  }
  groupKills = new Map<number, number>();
  groupLost(g: number) {
    const left = (this.groupLeft.get(g) || 1) - 1;
    if (left <= 0) {
      this.groupLeft.delete(g);
      // keep groupKills until the reward check in killEnemy has run
      setTimeout(() => this.groupKills.delete(g), 0);
    } else this.groupLeft.set(g, left);
    return left;
  }

  damageBoss(dmg: number, hx: number, hy: number) {
    const b = this.boss!;
    b.hp -= dmg;
    b.flash = 0.06;
    this.score += 10;
    this.refreshHud();
    TMP_COLOR.copy(Math.random() < 0.5 ? COL_WHITE : COL_ORANGE);
    this.sparks.spawn(hx, hy, 0.6, rand(4, 14), rand(-8, 8), rand(-3, 3), rand(0.12, 0.25), 0.55, TMP_COLOR, 5);
    if (Math.random() < 0.3) this.audio.hit();
    this.ui.bossBar(Math.max(0, b.hp / b.maxHp));
    if (b.hp <= 0) {
      b.dying = 0.001;
      this.freeze = 0.25;
      this.slowmo = 0.35;
      this.addScore(10000);
      this.cancelBullets(b.x, b.y, 100);
      this.eShots.clear();
      this.audio.explode(2.5);
      this.trauma = 1;
    }
  }

  hitPlayer() {
    if (this.invuln > 0 || this.dead || this.god) return;
    if (this.shield) {
      this.shield = false;
      this.invuln = 1.2;
      this.waves.spawn(this.px, this.py, 4, C(COLORS.shield, 2), 0.4);
      this.audio.explode(0.6);
      this.trauma = Math.min(1, this.trauma + 0.35);
      this.clearShotsNear(this.px, this.py, 5);
      this.refreshHud();
      return;
    }
    this.lives--;
    this.mult = 1;
    this.chainT = 0;
    this.weapon = Math.max(1, this.weapon - 1);
    this.explosion(this.px, this.py, 1.8, COL_ACCENT, true);
    this.audio.playerHit();
    this.caK = 1;
    this.sectorHits++;
    this.trauma = 1;
    this.freeze = 0.14;
    this.flashT = 0.25;
    this.vibrate(this.lives <= 0 ? [80, 40, 160] : [60]);
    this.clearShotsNear(this.px, this.py, 7);
    if (this.lives <= 0) {
      this.dead = true;
      this.deadT = 0;
      this.player.root.visible = false;
      for (const d of this.drones) d.root.visible = false;
      this.slowmo = 0.3;
      this.explosion(this.px, this.py, 3, COL_ACCENT, true);
    } else {
      this.invuln = 3.4;
      this.respawn = 1.1;
      this.px = this.bounds.maxX + 4;
      // mercy drop: a weapon power-up drifts in so the lost level can be regained quickly
      if (this.weapon < 4) setTimeout(() => this.state === 'playing' && !this.dead && this.dropPowerup(this.bounds.minX + 6, clamp(this.py, this.bounds.minY + 3, this.bounds.maxY - 3), 'weapon'), 1600);
    }
    this.ui.hurt(this.lives);
    this.refreshHud();
  }

  clearShotsNear(x: number, y: number, r: number) {
    const E = this.eShots;
    for (let i = E.n - 1; i >= 0; i--) {
      if ((E.x[i] - x) ** 2 + (E.y[i] - y) ** 2 < r * r) {
        TMP_COLOR.copy(COL_ORANGE).multiplyScalar(0.6);
        this.glow.spawn(E.x[i], E.y[i], 0.3, 0, 0, 0, 0.3, 0.8, TMP_COLOR);
        E.kill(i);
      }
    }
  }

  useBomb() {
    this.bombs--;
    this.caK = 0.8;
    this.fovKick = 5;
    this.audio.bomb();
    this.trauma = 1;
    this.freeze = 0.08;
    this.flashT = 0.35;
    this.vibrate([40, 30, 80]);
    this.waves.spawn(this.px, this.py, 30, C(COLORS.bomb, 2), 0.9);
    this.waves.spawn(this.px, this.py, 16, C(COLORS.bomb, 1.6), 0.5, true);
    this.clearShotsNear(this.px, this.py, 100);
    for (const e of [...this.enemies]) if (e.alive && e.x > this.bounds.minX + ENTRY_MARGIN) this.damageEnemy(e, 25, e.x, e.y);
    if (this.boss && !this.boss.entering && this.boss.dying === 0) this.damageBoss(40, this.boss.x, this.boss.y);
    this.invuln = Math.max(this.invuln, 1.0);
    this.refreshHud();
  }

  dropPowerup(x: number, y: number, kind: PowerKind) {
    const m = this.puPool[kind].pop() || buildPowerup(kind);
    if (!m.root.parent) this.scene.add(m.root);
    m.root.visible = true;
    this.powerups.push({ kind, m, x, y, t: 0 });
  }

  collect(p: Powerup) {
    this.audio.powerup();
    this.vibrate([15]);
    const col = C(POWER_COLORS[p.kind], 2);
    this.waves.spawn(p.x, p.y, 2.5, col, 0.35);
    for (let k = 0; k < 14; k++) {
      const a = Math.random() * Math.PI * 2;
      this.glow.spawn(p.x, p.y, 0.3, Math.cos(a) * 9, Math.sin(a) * 9, 0, 0.4, 0.8, col, 4);
    }
    let label = '';
    if (p.kind === 'weapon') {
      if (this.weapon < 5) {
        this.weapon++;
        label = this.weapon === 5 ? 'MAX POWER' : `POWER ${this.weapon}`;
      } else {
        this.addScore(1000);
        label = '+1000';
      }
    } else if (p.kind === 'shield') {
      if (this.shield) {
        this.addScore(1500);
        label = 'SHIELD +1500';
      } else label = 'SHIELD';
      this.shield = true;
    } else if (p.kind === 'life') {
      if (this.lives >= 5) {
        this.addScore(5000);
        label = 'MAX LIVES +5000';
      } else label = '1UP';
      this.lives = Math.min(5, this.lives + 1);
      this.ui.hurt(this.lives, false);
    } else {
      if (this.bombs >= 5) {
        this.addScore(1000);
        label = 'MAX BOMBS +1000';
      } else label = 'BOMB +1';
      this.bombs = Math.min(5, this.bombs + 1);
    }
    this.ui.popup(label, POWER_COLORS[p.kind]);
    this.refreshHud();
  }

  addScore(base: number) {
    this.score += Math.round(base * this.mult * [0.7, 1, 1.5][this.level]);
    if (!this.hiPassed && this.hiscore > 0 && this.score > this.hiscore) {
      this.hiPassed = true;
      this.ui.banner('NEW HIGHSCORE', 'KEEP GOING');
      this.audio.milestone(12);
    }
    this.chainT = 1.6;
    const prev = Math.floor(this.mult);
    this.mult = Math.min(8, this.mult + 0.1);
    this.maxMult = Math.max(this.maxMult, this.mult);
    const now = Math.floor(this.mult);
    if (now > prev && (now === 2 || now === 4 || now === 8)) {
      this.ui.popup(now === 8 ? 'x8 · MAX CHAIN' : `x${now} CHAIN`, COLORS.gold);
      this.audio.milestone(now);
    }
    this.refreshHud(Math.floor(this.mult) > prev);
  }

  refreshHud(pop = false) {
    this.ui.hud(this.score, this.mult, this.lives, this.weapon, this.bombs, pop);
    this.ui.overdrive(this.odT > 0 ? this.odT / 6 : this.od, this.odT > 0);
  }

  explosion(x: number, y: number, size: number, color: THREE.Color, debris: boolean, debrisCol?: THREE.Color) {
    if (size >= 1.3 && size * 30 > this.lightK) {
      // brief local light burst: lights up nearby hulls (one shared point light)
      this.lightK = size * 30;
      this.flashLight.position.set(x, y, 3);
      this.flashLight.color.copy(color).multiplyScalar(0.5);
    }
    this.waves.spawn(x, y, 1.2 * size, COL_WHITE, 0.18, true);
    this.waves.spawn(x, y, 2.6 * size, color, 0.45);
    const n = Math.floor(14 * size);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(4, 16) * Math.sqrt(size);
      TMP_COLOR.copy(Math.random() < 0.3 ? COL_WHITE : Math.random() < 0.5 ? COL_ORANGE : color);
      this.sparks.spawn(x, y, 0.3, Math.cos(a) * sp, Math.sin(a) * sp, rand(-4, 4), rand(0.25, 0.6), rand(0.5, 0.9), TMP_COLOR, 3);
    }
    for (let k = 0; k < n * 0.8; k++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(1, 6) * size;
      TMP_COLOR.copy(Math.random() < 0.5 ? COL_ORANGE : color).multiplyScalar(0.7);
      this.glow.spawn(x + rand(-0.3, 0.3) * size, y + rand(-0.3, 0.3) * size, 0.2, Math.cos(a) * sp, Math.sin(a) * sp, rand(-2, 2), rand(0.4, 0.9), rand(1.2, 2.4) * Math.sqrt(size), TMP_COLOR, 2.5);
    }
    if (debris)
      for (let k = 0; k < Math.floor(6 * size); k++) {
        const a = Math.random() * Math.PI * 2;
        const sp = rand(3, 10);
        if (debrisCol) TMP_COLOR.copy(debrisCol).multiplyScalar(rand(0.6, 1.1));
        else TMP_COLOR.setRGB(0.35, 0.3, 0.38);
        this.debris.spawn(x, y, 0, Math.cos(a) * sp, Math.sin(a) * sp, rand(-6, 6), rand(0.6, 1.3), rand(0.6, 1.4), TMP_COLOR, 1.2);
      }
  }

  vibrate(p: number[]) {
    try {
      navigator.vibrate?.(p);
    } catch {}
    // gamepad rumble (Chrome/Edge/Firefox with dual-rumble pads)
    try {
      const total = p.reduce((a, b) => a + b, 0);
      for (const gp of navigator.getGamepads ? navigator.getGamepads() : []) {
        const act = (gp as any)?.vibrationActuator;
        if (act?.playEffect) {
          act.playEffect('dual-rumble', { duration: Math.min(400, total), strongMagnitude: Math.min(1, total / 200), weakMagnitude: 0.6 }).catch(() => {});
          break;
        }
      }
    } catch {}
  }

  // ---------------------------------------------------------------- camera & render
  updateCamera(dt: number) {
    // boss intro: slow push-in toward the boss side, then release
    if (this.cine > 0) {
      this.cine -= dt;
      if (this.cine <= 0) this.ui.letterbox(false);
    }
    const ck = this.cine > 0 ? Math.sin(Math.min(1, (3.2 - this.cine) / 0.8) * Math.PI * 0.5) * Math.min(1, this.cine / 0.8) : 0;
    this.cineK = damp(this.cineK, ck, 4, dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    const sh = this.settings.shake ? this.trauma * this.trauma : 0;
    const t = this.time * 40;
    const ox = (Math.sin(t * 1.3) + Math.sin(t * 2.7) * 0.5) * sh * 0.6;
    const oy = (Math.cos(t * 1.7) + Math.sin(t * 3.1) * 0.5) * sh * 0.6;
    const follow = 0; // camera stays level: no bobbing with the ship's vertical movement
    // death cam: slow push toward the wreck before the game-over panel
    this.deathK = damp(this.deathK, this.dead && this.state === 'playing' ? 1 : 0, 1.8, dt);
    const dk = this.deathK;
    const cz = this.cineK;
    const bx = this.bounds.minX + 6.5; // where the boss settles
    this.camera.position.set(this.camBase.x + ox + cz * (bx * 0.3 - 2) + dk * (this.px - this.camBase.x) * 0.85, this.camBase.y + oy + follow + cz * 2.5 + dk * (this.py - this.camBase.y) * 0.6, this.camBase.z - cz * 7 - dk * 12);
    this.camera.lookAt(this.camLook.x + ox * 0.5 + cz * bx * 0.45 + dk * this.px, this.camLook.y + oy * 0.5 + follow + dk * this.py, 0);
    this.camera.rotation.z += Math.sin(t * 0.9) * sh * 0.015;
    // subtle cinematic roll with the ship's vertical motion
    this.camRoll = 0; // no camera roll with vertical movement (felt like the screen was rocking)
    this.camera.rotation.z += this.camRoll;
    this.fovKick = damp(this.fovKick, 0, 3, dt);
    const fov = 38 + this.fovKick;
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    if (this.flashT > 0) this.flashT -= dt;
    this.lightK = Math.max(0, this.lightK - dt * 120);
    this.caK = Math.max(0, this.caK - dt * 2.5);
    this.caPass.enabled = this.caK > 0.01 && this.settings.shake;
    this.caPass.uniforms.uAmt.value = this.caK * 0.012;
    this.flashLight.intensity = this.lightK * 6;
    this.renderer.toneMappingExposure = 1.05 + Math.max(0, this.flashT) * 2.5;
  }

  render() {
    this.renderer.info.autoReset = false;
    this.renderer.info.reset(); // count all passes of the frame
    if (this.quality > 0) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  trackFps(dt: number) {
    this.frameTimes.push(dt);
    if (this.frameTimes.length > 60) this.frameTimes.shift();
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.fps = 1 / avg;
    // adaptive quality: drop pixel ratio, then bloom, if we can't hold ~50 fps
    this.qualityTimer += dt;
    // touch devices: continuous dynamic resolution (0.25 steps between 1.0 and 2.0 px ratio)
    if (this.touch && !this.lockQuality && this.qualityTimer > 2 && this.frameTimes.length >= 60 && this.quality > 0) {
      this.qualityTimer = 0;
      const pr = this.renderer.getPixelRatio();
      const maxPr = Math.min(window.devicePixelRatio, 2);
      let next = pr;
      if (this.fps < 54 && pr > 1) next = Math.max(1, pr - 0.25);
      else if (this.fps > 59 && pr < maxPr && this.drsUps < 4) {
        next = Math.min(maxPr, pr + 0.25);
        this.drsUps++;
      } else if (this.fps < 42 && pr <= 1) {
        this.quality = 0; // last resort: drop bloom
        console.info('[COUNTERVOID] bloom off');
      }
      if (next !== pr) {
        this.renderer.setPixelRatio(next);
        this.resize();
      }
      return;
    }
    if (!this.lockQuality && this.qualityTimer > 3 && this.frameTimes.length >= 60) {
      this.qualityTimer = 0;
      if (this.fps < 48 && this.quality > 0) {
        this.quality--;
        if (this.quality === 1) {
          this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
          this.setMSAA(0); // first thing to go when the GPU struggles
        }
        this.resize();
        console.info(`[COUNTERVOID] quality → ${this.quality} (fps ${this.fps.toFixed(1)})`);
      } else if (this.fps > 58.5 && this.quality < 2 && !this.upgraded) {
        // one-time step back up (e.g. after a transient hitch at load)
        this.upgraded = true;
        this.quality++;
        if (this.quality === 2) this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.resize();
        console.info(`[COUNTERVOID] quality ↑ ${this.quality}`);
      }
    }
  }
}

export { MAT };
