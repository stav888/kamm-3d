import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeNoise } from './noise';
import { SkiModel, SKI_LEN } from './ski';
import { SKIS } from './data';

/* The mountain, the weather and the ski. One canvas behind the whole page. */

const PALETTES = {
  powder:  { top: '#7F93A8', horizon: '#DCE4EB', sun: '#FFF3E4', sunI: 1.3, hemi: 1.25, fogNear: 4,  fogFar: 62,  snow: 1,    sunDir: [0.25, 0.3, -1], exposure: 1.02, glow: 0.25, terrain: '#E3E8EE' },
  groomed: { top: '#1A5FC4', horizon: '#A9CDEE', sun: '#FFF0DA', sunI: 3.4, hemi: 0.7, fogNear: 55, fogFar: 320, snow: 0.06, sunDir: [0.55, 0.42, -0.75], exposure: 1.12, glow: 1, terrain: '#FFFFFF' },
  ice:     { top: '#14223A', horizon: '#B4C3D6', sun: '#E2F0FF', sunI: 2.6, hemi: 0.7,  fogNear: 18, fogFar: 170, snow: 0.025, sunDir: [0.85, 0.1, -0.55], exposure: 0.94, glow: 0.8, terrain: '#C9DAEC' }
};
const STUDIO = { top: '#05080C', horizon: '#18232E', sun: '#3E5A78', sunI: 3.2, hemi: 0.3, fogNear: 2, fogFar: 16, snow: 0, exposure: 1.05, glow: 1, sunDir: [0.35, 0.05, -1] };

const lerp = THREE.MathUtils.lerp;
const damp = THREE.MathUtils.damp;
function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function mix3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

const SKY_VERT = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
    vec4 p = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }`;
const SKY_FRAG = /* glsl */`
  uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunDir; uniform float uGlow;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, -0.2, 1.0);
    vec3 col = mix(uHorizon, uTop, pow(max(h, 0.0), 0.38));
    float s = max(dot(d, normalize(uSunDir)), 0.0);
    col += uSun * (pow(s, 900.0) * 3.0 * step(0.0, d.y) + pow(s, 12.0) * 0.28 + pow(s, 3.0) * 0.1) * uGlow;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const SNOW_VERT = /* glsl */`
  attribute float aSeed;
  uniform float uTime; uniform float uDensity; uniform float uSize; uniform float uPR;
  varying float vA;
  void main() {
    vec3 p = position;
    float sp = 0.55 + aSeed * 0.9;
    p.y = mod(p.y - uTime * sp, 13.0) - 2.0;
    p.x += sin(uTime * 0.7 + aSeed * 40.0) * 0.35 + uTime * 0.25;
    p.x = mod(p.x + 14.0, 28.0) - 14.0;
    p.z += cos(uTime * 0.5 + aSeed * 23.0) * 0.25;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float on = step(aSeed, uDensity);
    gl_PointSize = on * uSize * uPR * (0.45 + aSeed * 0.9) * (9.0 / -mv.z);
    vA = on * smoothstep(-0.5, -3.0, mv.z);
  }`;
const SNOW_FRAG = /* glsl */`
  uniform float uOpacity;
  varying float vA;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float a = smoothstep(0.5, 0.0, length(c));
    gl_FragColor = vec4(vec3(1.0), a * vA * uOpacity);
  }`;

// GPT photographs of the range, one per snow, drawn behind everything and cover-fitted.
const BG_VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.9999, 1.0); }`;
const BG_FRAG = /* glsl */`
  uniform sampler2D uA; uniform sampler2D uB; uniform float uAspA; uniform float uAspB; uniform float uMix;
  uniform float uScreen; uniform float uZoom; uniform vec2 uOff; uniform vec2 uCenter;
  uniform float uDim; uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uHalo;
  varying vec2 vUv;
  vec2 cover(vec2 uv, float asp) {
    vec2 s = vec2(1.0);
    if (uScreen > asp) s.y = asp / uScreen; else s.x = uScreen / asp;
    vec2 c = clamp(uCenter + uOff, s * 0.5 / uZoom, 1.0 - s * 0.5 / uZoom);
    return (uv - 0.5) * s / uZoom + c;
  }
  void main() {
    vec3 a = texture2D(uA, cover(vUv, uAspA)).rgb;
    vec3 b = texture2D(uB, cover(vUv, uAspB)).rgb;
    vec3 col = mix(a, b, uMix);
    vec3 studio = mix(uHorizon, uTop, pow(vUv.y, 0.8));
    vec2 q = (vUv - vec2(0.66, 0.56)) * vec2(uScreen, 1.0);
    studio += uHalo * smoothstep(0.75, 0.0, length(q)) * 0.55;
    col = mix(col, studio, uDim);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

export class World {
  constructor(canvas, { reduce = false, base = '' } = {}) {
    this.base = base;
    this.canvas = canvas;
    this.reduce = reduce;
    this.mobile = false;
    this.time = 0;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 600);
    this.look = new THREE.Vector3(0, 1.6, 0);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    this.pal = { ...PALETTES.groomed, top: new THREE.Color(), horizon: new THREE.Color(), sun: new THREE.Color() };
    this.palFrom = null; this.palTo = PALETTES.groomed; this.palT = 1;

    this.buildSky();
    this.sky.visible = false;
    this.buildLights();
    this.ready = this.buildBackdrop();
    this.buildSnow();
    this.buildSki();

    this.cur = null;
    this.tgt = null;
    this.spin = null;
    this.resize();
  }

  /* ------------------------------------------------------------ build -- */
  buildSky() {
    this.skyU = {
      uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
      uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0.5, 0.4, -0.8) }, uGlow: { value: 1 }
    };
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(400, 32, 16),
      new THREE.ShaderMaterial({ uniforms: this.skyU, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false })
    );
    sky.frustumCulled = false;
    this.sky = sky;
    sky.renderOrder = -1;
    this.scene.add(sky);
    this.scene.fog = new THREE.Fog('#cfe3f4', 40, 260);
  }

  buildLights() {
    this.hemi = new THREE.HemisphereLight('#dbe8f5', '#8a97a6', 0.9);
    this.sun = new THREE.DirectionalLight('#fff0da', 3);
    this.sun.position.set(6, 8, 6);
    this.rim = new THREE.DirectionalLight('#FF6A2B', 0);
    this.rim.position.set(-6, 3, -5);
    this.fill = new THREE.DirectionalLight('#9EC3FF', 0);
    this.fill.position.set(5, -2, 6);
    this.key = new THREE.DirectionalLight('#FFFFFF', 1.6);
    this.key.position.set(-6, 5, 8);
    this.scene.add(this.hemi, this.sun, this.rim, this.fill, this.key);
  }

  buildTerrain() {
    const { fbm, ridged } = makeNoise(11);
    const seg = typeof window !== 'undefined' && window.innerWidth < 760 ? 150 : 230;
    const geo = new THREE.PlaneGeometry(420, 300, seg, seg);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -100);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const far = smooth(-25, -150, z);
      const dunes = fbm(x * 0.06, z * 0.06, 4) * 0.35 + fbm(x * 0.22, z * 0.22, 2) * 0.04;
      const r = ridged(x * 0.008 + 3.1, z * 0.008 - 1.7, 4);
      const side = 0.55 + 0.45 * smooth(10, 70, Math.abs(x));
      const hills = fbm(x * 0.018, z * 0.018, 3) * 5 * smooth(-10, -50, z);
      const mount = (Math.pow(r, 2.2) * 58 + fbm(x * 0.02, z * 0.02, 3) * 6) * far * side + Math.max(0, hills);
      const slope = smooth(6, -30, z) * 0; // foreground stays level
      p.setY(i, -1 + dunes * (1 - far * 0.6) + mount + slope);
    }
    geo.computeVertexNormals();
    const n = geo.attributes.normal;
    const col = new Float32Array(p.count * 3);
    const snow = new THREE.Color('#F4F8FB'), shade = new THREE.Color('#DCE6F0'), rock = new THREE.Color('#38414B');
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const ny = n.getY(i), y = p.getY(i), x = p.getX(i), z = p.getZ(i);
      const rockAmt = smooth(0.78, 0.5, ny) * smooth(2, 10, y) * (0.75 + 0.25 * fbm(x * 0.2, z * 0.2, 2));
      c.copy(snow).lerp(shade, smooth(0.95, 0.75, ny) * 0.6).lerp(rock, Math.min(1, Math.max(0, rockAmt)));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, envMapIntensity: 0.25 });
    this.terrain = new THREE.Mesh(geo, this.terrainMat);
    this.scene.add(this.terrain);
  }

  buildBackdrop() {
    this.bgTex = {};
    this.snowFrom = 'groomed'; this.snowTo = 'groomed';
    this.bgU = {
      uA: { value: null }, uB: { value: null }, uAspA: { value: 1.5 }, uAspB: { value: 1.5 }, uMix: { value: 1 },
      uScreen: { value: 1.6 }, uZoom: { value: 1.05 }, uOff: { value: new THREE.Vector2() }, uCenter: { value: new THREE.Vector2(0.5, 0.5) },
      uDim: { value: 0 }, uTop: { value: new THREE.Color(STUDIO.top) }, uHorizon: { value: new THREE.Color(STUDIO.horizon) }, uHalo: { value: new THREE.Color('#3E5A78') }
    };
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.bgU, vertexShader: BG_VERT, fragmentShader: BG_FRAG, depthWrite: false, depthTest: false
    }));
    bg.frustumCulled = false;
    bg.renderOrder = -10;
    this.bg = bg;
    this.scene.add(bg);
    const loader = new THREE.TextureLoader();
    return Promise.all(['powder', 'groomed', 'ice'].map((m) => new Promise((res) => {
      loader.load(this.base + '/assets/world-' + m + '.webp', (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
        t.userData.asp = t.image.width / t.image.height;
        this.bgTex[m] = t; res();
      }, undefined, () => res());
    })));
  }

  buildSnow() {
    const count = typeof window !== 'undefined' && window.innerWidth < 760 ? 3800 : 9000;
    const pos = new Float32Array(count * 3), seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 28;
      pos[i * 3 + 1] = Math.random() * 13;
      pos[i * 3 + 2] = -18 + Math.random() * 26;
      seed[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.snowU = { uTime: { value: 0 }, uDensity: { value: 0 }, uSize: { value: 5.5 }, uPR: { value: 1 }, uOpacity: { value: 0.9 } };
    this.snow = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.snowU, vertexShader: SNOW_VERT, fragmentShader: SNOW_FRAG, transparent: true, depthWrite: false
    }));
    this.snow.frustumCulled = false;
    this.scene.add(this.snow);
  }

  buildSki() {
    this.turntable = new THREE.Group();
    this.rig = new THREE.Group();
    this.rig.rotation.order = 'ZYX';
    this.spinner = new THREE.Group();
    this.skiA = new SkiModel(this.renderer);
    this.skiB = new SkiModel(this.renderer);
    this.spinner.add(this.skiA.group);
    this.pairGroup = new THREE.Group();
    this.pairGroup.add(this.skiB.group);
    this.spinner.add(this.pairGroup);
    this.rig.add(this.spinner);
    this.turntable.add(this.rig);
    this.scene.add(this.turntable);
    this.modelId = null;
    const sc = document.createElement('canvas'); sc.width = sc.height = 128;
    const sx = sc.getContext('2d'); const gr = sx.createRadialGradient(64, 64, 2, 64, 64, 62);
    gr.addColorStop(0, 'rgba(20,30,45,0.55)'); gr.addColorStop(0.45, 'rgba(20,30,45,0.22)'); gr.addColorStop(1, 'rgba(20,30,45,0)');
    sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
    this.shadowTex = new THREE.CanvasTexture(sc);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, depthTest: false, opacity: 0 }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.renderOrder = 1;
    this.scene.add(this.shadow);
  }

  /* -------------------------------------------------------------- api -- */
  setModel(id, instant) {
    if (id === this.modelId && !this.pendingModel) return;
    if (!this.modelId || instant || this.reduce) {
      this.modelId = id; this.pendingModel = null;
      this.skiA.build(SKIS[id]); this.skiB.build(SKIS[id]);
      return;
    }
    if (this.spin && this.pendingModel) { this.pendingModel = id; return; }
    this.pendingModel = id;
    this.spin = { t: 0, dur: 1.05, swapped: false };
  }

  rebuildModel() {
    if (!this.modelId) return;
    this.skiA.build(SKIS[this.modelId]); this.skiB.build(SKIS[this.modelId]);
  }

  setSnow(mode, instant) {
    const to = PALETTES[mode];
    if (instant || this.reduce || !this.palTo) { this.palFrom = null; this.palTo = to; this.palT = 1; this.snowFrom = this.snowTo = mode; return; }
    this.snowFrom = this.palFrom && this.palT < 0.5 ? this.snowFrom : this.snowTo;
    this.snowTo = mode;
    this.palFrom = this.blendPalette(1);
    this.palTo = to; this.palT = 0;
  }

  /** chapter: hero | collection | inside | sizing | pair; p: 0..1 within it. */
  setScroll(chapter, p, opts = {}) {
    this.chapter = chapter; this.p = p; this.opts = opts;
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, w < 760 ? 1.6 : 1.8);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 44 : 33;
    this.camera.updateProjectionMatrix();
    this.mobile = w / h < 0.85;
    this.asp = w / h;
    if (this.bgU) { this.bgU.uScreen.value = w / h; this.bgU.uCenter.value.set(this.mobile ? 0.6 : 0.5, 0.5); }
    this.snowU.uPR.value = pr * (h / 900);
  }

  /* ------------------------------------------------------- keyframes -- */
  target() {
    const ch = this.chapter || 'hero';
    let p = this.p || 0;
    const o = this.opts || {};
    if (this.reduce && ch !== 'inside') p = 0.5;
    const m = this.mobile;
    const UP = [Math.PI / 2, 0, Math.PI / 2];
    const stand = (s) => -1 + (SKI_LEN * s) / 2 - 0.32;
    let t;
    if (ch === 'hero') {
      // short phones (360x640 and the like): smaller pair, lifted clear of the snow switch
      const short = m ? smooth(0.47, 0.58, this.asp || 0.46) : 0;
      const s = m ? 0.62 - 0.1 * short : 0.95;
      t = m
        ? { cam: mix3([0, 1.35, 10.5], [0, 1.25, 9.3], p), look: [0, 1.0 - 0.75 * short, 0], pos: [0.2, stand(s), 1.2], rot: [UP[0], 0, UP[2] - 0.05], turn: -0.45 + p * 0.9, s, pair: 1, explode: 0, dim: 0 }
        : { cam: mix3([0, 1.6, 11.4], [0, 1.35, 9.6], p), look: [0, 1.15, 0], pos: [2.35, stand(s), 1.2], rot: [UP[0], 0, UP[2] - 0.06], turn: -0.55 + p * 0.95, s, pair: 1, explode: 0, dim: 0 };
    } else if (ch === 'collection') {
      t = m
        // on short phones the card takes more of the screen, so the ski moves up and shrinks
        ? { cam: [0, 1.5, 9.6], look: [0, 1.5, 0], pos: [0, 2.45 + 0.47 * smooth(0.47, 0.66, this.asp || 0.46), 3.3], rot: [1.15, 0, 0.6], turn: (p - 0.5) * 0.5, s: 0.5 - 0.18 * smooth(0.47, 0.66, this.asp || 0.46), pair: 0, explode: 0, dim: 0.15 }
        : { cam: [0, 1.5, 9.4], look: [0, 1.4, 0], pos: [1.15, 1.4, 3.2], rot: [1.16, 0, 0.3], turn: (p - 0.5) * 0.55, s: 0.74, pair: 0, explode: 0, dim: 0.15 };
    } else if (ch === 'inside') {
      const e = this.reduce ? 1 : smooth(0.04, 0.4, p);
      t = m
        ? { cam: [0, 1.6, 9.4], look: [0, 1.6, 0], pos: [0, 2.45, 3.3], rot: [0.6, 0, 0.32], turn: -0.25 + p * 0.25, s: 0.5, pair: 0, explode: e, dim: 1 }
        : { cam: [0, 1.6, 8.8], look: [0, 1.4, 0], pos: [1.05, 1.2, 3.2], rot: [0.62, 0, 0.2], turn: -0.42 + p * 0.28, s: 0.74, pair: 0, explode: e, dim: 1 };
    } else if (ch === 'sizing') {
      const k = (o.length || 175) / 175;
      const s = (m ? 0.58 : 0.74) * k;
      t = m
        ? { cam: [0, 1.3, 9.6], look: [0, 1.0, 0], pos: [0, 2.6, 3.0], rot: [1.2, 0, 0.12], turn: -0.15, s: 0.4 * k, pair: 1, explode: 0, dim: 0.35 }
        : { cam: [0, 1.4, 9.8], look: [0, 1.15, 0], pos: [2.4, stand(s), 2.0], rot: [UP[0], 0, UP[2] - 0.04], turn: -0.25, s, pair: 1, explode: 0, dim: 0.1 };
    } else {
      const s = m ? 0.36 : 0.72;
      t = m
        ? { cam: [0, 1.3, 9.6], look: [0, 1.0, 0], pos: [0, 2.95, 3.0], rot: [1.2, 0, 0.08], turn: 0.1 + p * 0.2, s, pair: 1, explode: 0, dim: 0.45 }
        : { cam: [0, 1.4, 9.8], look: [0, 1.15, 0], pos: [-2.45, stand(s), 2.0], rot: [UP[0], 0, UP[2] + 0.04], turn: 0.25 + p * 0.35, s, pair: 1, explode: 0, dim: 0.15 };
    }
    const BG = {
      hero: [1.03 + p * 0.06, 0, -p * 0.02],
      collection: [1.14, -0.02 + (p - 0.5) * 0.04, -0.035],
      inside: [1.2, 0, -0.04],
      sizing: [1.07, 0.02, -0.01],
      pair: [1.07, -0.02, -0.01]
    };
    t.bg = (BG[ch] || BG.hero).slice();
    t.focus = o.focus == null ? -1 : o.focus;
    return t;
  }

  /* ---------------------------------------------------------- palette -- */
  blendPalette() {
    const a = this.palFrom, b = this.palTo, t = this.palFrom ? this.palT : 1;
    const ca = (k) => new THREE.Color(a ? a[k] : b[k]);
    const out = {};
    ['top', 'horizon', 'sun', 'terrain'].forEach((k) => { out[k] = ca(k).lerp(new THREE.Color(b[k]), t).getStyle(); });
    ['sunI', 'hemi', 'fogNear', 'fogFar', 'snow', 'exposure', 'glow'].forEach((k) => { out[k] = lerp(a ? a[k] : b[k], b[k], t); });
    out.sunDir = mix3(a ? a.sunDir : b.sunDir, b.sunDir, t);
    return out;
  }

  /* ------------------------------------------------------------ frame -- */
  frame(dt) {
    dt = Math.min(dt, 0.05);
    if (!this.reduce) this.time += dt;
    const tgt = this.target();
    if (!this.cur || this.reduce) this.cur = JSON.parse(JSON.stringify(tgt));
    const c = this.cur, L = 3.2;
    const dv = (a, b) => { for (let i = 0; i < a.length; i++) a[i] = damp(a[i], b[i], L, dt); };
    dv(c.cam, tgt.cam); dv(c.look, tgt.look); dv(c.pos, tgt.pos); dv(c.rot, tgt.rot); dv(c.bg, tgt.bg);
    c.turn = damp(c.turn, tgt.turn, L, dt);
    c.s = damp(c.s, tgt.s, L, dt);
    c.pair = damp(c.pair, tgt.pair, 4, dt);
    c.explode = damp(c.explode, tgt.explode, 5, dt);
    c.dim = damp(c.dim, tgt.dim, 2.6, dt);
    c.focus = tgt.focus;

    // palette transition
    if (this.palFrom && this.palT < 1) { this.palT = Math.min(1, this.palT + dt / 1.4); if (this.palT >= 1) this.palFrom = null; }
    const P = this.blendPalette();
    const d = smooth(0, 1, c.dim);
    const col = (k) => new THREE.Color(P[k]).lerp(new THREE.Color(STUDIO[k]), d);
    this.skyU.uTop.value.copy(col('top'));
    this.skyU.uHorizon.value.copy(col('horizon'));
    this.skyU.uSun.value.copy(new THREE.Color(P.sun).lerp(new THREE.Color(STUDIO.sun), d));
    this.skyU.uSunDir.value.set(...mix3(P.sunDir, STUDIO.sunDir, d));
    this.skyU.uGlow.value = lerp(P.glow, 1, d);

    this.scene.fog.color.copy(col('horizon'));
    this.scene.fog.near = lerp(P.fogNear, STUDIO.fogNear + 6, d);
    this.scene.fog.far = lerp(P.fogFar, STUDIO.fogFar + 6, d);
    this.renderer.toneMappingExposure = lerp(P.exposure, STUDIO.exposure, d);
    this.sun.color.copy(new THREE.Color(P.sun).lerp(new THREE.Color('#ffffff'), d));
    this.sun.intensity = lerp(P.sunI, STUDIO.sunI, d);
    const sd = new THREE.Vector3(...P.sunDir).normalize();
    this.sun.position.set(lerp(sd.x * 10, -3, d), lerp(Math.max(sd.y, 0.35) * 10, 7, d), lerp(sd.z * -4 + 4, 6, d));
    this.hemi.intensity = lerp(P.hemi, STUDIO.hemi, d);
    this.rim.intensity = d * 6 + (1 - d) * 1.2;
    this.fill.intensity = d * 1.4 + (1 - d) * 0.5;
    this.key.intensity = lerp(1.6, 0.6, d);
    this.scene.environmentIntensity = lerp(0.55, 0.9, d);
    this.snowU.uDensity.value = P.snow * (1 - d) * (this.reduce ? 0.35 : 1);
    this.snowU.uTime.value = this.time;
    this.snowU.uSize.value = lerp(3.2, 6, Math.min(1, P.snow * 2));
    // the photograph: crossfade on the snow switch, slow push-in per chapter, studio dim
    const A = this.bgTex[this.snowFrom] || this.bgTex[this.snowTo], B = this.bgTex[this.snowTo] || A;
    if (A && B) {
      this.bgU.uA.value = A; this.bgU.uB.value = B;
      this.bgU.uAspA.value = A.userData.asp; this.bgU.uAspB.value = B.userData.asp;
      this.bgU.uMix.value = this.palFrom ? smooth(0, 1, this.palT) : 1;
    }
    this.bg.visible = !!(A && B);
    this.bgU.uZoom.value = c.bg[0];
    this.bgU.uOff.value.set(c.bg[1] + (this.reduce ? 0 : Math.sin(this.time * 0.21) * 0.003), c.bg[2]);
    this.bgU.uDim.value = d;

    // camera
    this.camera.position.set(...c.cam);
    if (!this.reduce) { this.camera.position.x += Math.sin(this.time * 0.21) * 0.06; this.camera.position.y += Math.sin(this.time * 0.17) * 0.04; }
    this.look.set(...c.look);
    this.camera.lookAt(this.look);

    // ski rig
    this.turntable.position.set(...c.pos);
    this.turntable.rotation.y = c.turn;
    this.rig.rotation.set(c.rot[0], c.rot[1], c.rot[2]);
    this.rig.scale.setScalar(c.s);
    const float = this.reduce ? 0 : Math.sin(this.time * 0.9) * 0.025;
    this.spinner.position.y = float;
    const pairAmt = Math.max(0.0001, c.pair);
    this.pairGroup.visible = c.pair > 0.02;
    this.pairGroup.position.set(0.05 * pairAmt, -0.015 * pairAmt, -0.5 * pairAmt);
    this.pairGroup.rotation.set(0, 0, 0.035 * pairAmt);
    this.pairGroup.scale.setScalar(Math.min(1, pairAmt * 1.2));

    // contact shadow under a standing pair
    const standing = ['hero', 'sizing', 'pair'].includes(this.chapter || 'hero') ? 1 : 0;
    c.stand = damp(c.stand == null ? standing : c.stand, standing, 4, dt);
    this.shadow.position.set(c.pos[0] - 0.12 * c.s, -0.95, c.pos[2] - 0.1);
    this.shadow.scale.set(2.4 * c.s, 1.3 * c.s, 1);
    this.shadow.material.opacity = c.stand * (1 - d);

    // spin swap
    if (this.spin) {
      this.spin.t += dt / this.spin.dur;
      const t = Math.min(1, this.spin.t);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.skiA.group.rotation.x = e * Math.PI * 2;
      this.skiB.group.rotation.x = -e * Math.PI * 2;
      if (!this.spin.swapped && t >= 0.5) {
        this.spin.swapped = true;
        this.modelId = this.pendingModel; this.pendingModel = null;
        this.rebuildModel();
      }
      if (t >= 1) {
        this.skiA.group.rotation.x = 0; this.skiB.group.rotation.x = 0;
        const next = this.pendingModel; this.spin = null;
        if (next && next !== this.modelId) { this.pendingModel = next; this.spin = { t: 0, dur: 0.9, swapped: false }; }
      }
    }

    // layers
    this.skiA.setExplode(c.explode);
    for (let i = 0; i < 7; i++) {
      const on = c.focus === i ? 1 : 0;
      this.skiA.glow[i] = this.reduce ? on : damp(this.skiA.glow[i] || 0, on, 6, dt);
    }
    this.skiA.apply();

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.skiA.dispose(); this.skiB.dispose();
    this.bg.geometry.dispose(); this.bg.material.dispose();
    Object.values(this.bgTex).forEach((t) => t.dispose());
    this.snow.geometry.dispose(); this.snow.material.dispose();
    this.envTex.dispose();
    this.shadowTex.dispose(); this.shadow.geometry.dispose(); this.shadow.material.dispose();
    this.renderer.dispose();
  }
}
