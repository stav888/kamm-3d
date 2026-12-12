import * as THREE from 'three';

// A ski built from seven real layers. Length runs along local X, thickness along Y,
// width along Z. Every layer follows the same planform, rocker and camber.

export const SKI_LEN = 4.2;
const MM = 0.003; // width scale, slightly exaggerated so the shape reads at a distance
const N = 180;    // segments along the length

function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

function planform(spec) {
  const uTail = 0.07, uWaist = 0.53, uTip = 0.86;
  const w = spec.waist * MM / 2, wt = spec.tip * MM / 2, wl = spec.tail * MM / 2;
  return function half(u) {
    if (u >= uTip) { const s = (u - uTip) / (1 - uTip); return Math.max(0.004, wt * Math.sqrt(Math.max(0, 1 - s * s))); }
    if (u <= uTail) { const s = (uTail - u) / uTail; return Math.max(0.004, wl * Math.sqrt(Math.max(0, 1 - Math.pow(s, 3.2)))); }
    if (u >= uWaist) { const s = (u - uWaist) / (uTip - uWaist); return w + (wt - w) * s * s; }
    const s = (uWaist - u) / (uWaist - uTail); return w + (wl - w) * s * s;
  };
}

function bendFn(spec) {
  const { tip, tail, rise } = spec.rocker;
  return function bend(u) {
    let y = 0;
    if (u > 1 - tip) { const s = (u - (1 - tip)) / tip; y += rise * s * s * (1.2 - 0.2 * s); }
    if (u < tail) { const s = (tail - u) / tail; y += rise * 0.62 * s * s; }
    const a = tail, b = 1 - tip;
    if (u > a && u < b) y += spec.camber * Math.sin(Math.PI * (u - a) / (b - a));
    return y;
  };
}

// Core is thick under foot and thin at the ends.
function coreProfile(u) { return 0.28 + 0.72 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), 0.55); }

/**
 * One layer as four separate surfaces (top, bottom, two sides) so normals stay crisp
 * at the corners. zL/zR give the cross position, yB/yT the vertical span, per u.
 */
function strip({ zL, zR, yB, yT, bend }) {
  const pos = [], uv = [], idx = [];
  const groups = [];
  function surface(fn, matIndex) {
    const start = pos.length / 3, istart = idx.length;
    for (let i = 0; i <= N; i++) {
      const u = i / N, x = (u - 0.5) * SKI_LEN, b = bend(u);
      const [a, c] = fn(u);
      pos.push(x, a[0] + b, a[1], x, c[0] + b, c[1]);
      uv.push(u, 0, u, 1);
    }
    for (let i = 0; i < N; i++) {
      const k = start + i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    groups.push([istart, idx.length - istart, matIndex]);
  }
  // [y, z] pairs. Winding chosen so every face points outward.
  surface((u) => [[yT(u), zL(u)], [yT(u), zR(u)]], 0);           // top, faces +Y
  surface((u) => [[yB(u), zR(u)], [yB(u), zL(u)]], 0);           // bottom, faces -Y
  surface((u) => [[yB(u), zL(u)], [yT(u), zL(u)]], 1);           // left side
  surface((u) => [[yT(u), zR(u)], [yB(u), zR(u)]], 1);           // right side
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  groups.forEach(([s, c, m]) => g.addGroup(s, c, m));
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------------------ textures -- */

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, renderer, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 1;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

function topsheetCanvas(spec) {
  const W = 2048, H = 256, c = canvas(W, H), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, spec.color2); g.addColorStop(0.35, spec.color); g.addColorStop(0.8, spec.color); g.addColorStop(1, spec.color2);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // tip panel
  x.fillStyle = spec.tipColor; x.beginPath();
  x.moveTo(W * 0.83, 0); x.lineTo(W, 0); x.lineTo(W, H); x.lineTo(W * 0.79, H); x.closePath(); x.fill();
  // tail block
  x.fillStyle = spec.color2; x.fillRect(0, 0, W * 0.035, H);
  // centre stripe, broken around the binding zone
  x.fillStyle = spec.stripe;
  x.fillRect(W * 0.04, H * 0.47, W * 0.33, H * 0.06);
  x.fillRect(W * 0.6, H * 0.47, W * 0.2, H * 0.06);
  // binding marks
  x.globalAlpha = 0.5; x.fillStyle = spec.ink;
  for (let i = 0; i < 9; i++) x.fillRect(W * (0.44 + i * 0.012), H * 0.12, 3, H * 0.12);
  x.globalAlpha = 1;
  // wordmark
  x.fillStyle = spec.ink;
  x.font = '900 150px "Archivo", "Arial Black", sans-serif';
  x.textBaseline = 'middle';
  x.save(); x.translate(W * 0.1, H * 0.5); x.scale(1.25, 1); x.fillText('KAMM', 0, 6); x.restore();
  x.font = '700 64px "Archivo", Arial, sans-serif';
  x.fillText(spec.name.toUpperCase(), W * 0.6, H * 0.76);
  x.font = '500 34px "Geist Mono", ui-monospace, monospace';
  x.globalAlpha = 0.8;
  x.fillText('No. ' + spec.no + '  ·  ' + spec.waist + ' MM  ·  ' + spec.profile.toUpperCase(), W * 0.6, H * 0.24);
  x.globalAlpha = 1;
  // fine edge line
  x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(0, 4, W, 3); x.fillRect(0, H - 7, W, 3);
  return c;
}

function woodCanvas() {
  const W = 1024, H = 128, c = canvas(W, H), x = c.getContext('2d');
  const strips = 12;
  for (let s = 0; s < strips; s++) {
    const y0 = (s / strips) * H, h = H / strips;
    x.fillStyle = s % 2 ? '#C99A62' : '#E2C394';
    x.fillRect(0, y0, W, h + 1);
    x.globalAlpha = 0.18;
    for (let k = 0; k < 14; k++) {
      x.strokeStyle = s % 2 ? '#7D5631' : '#A57A48';
      x.lineWidth = 1 + Math.random() * 1.5;
      x.beginPath();
      const yy = y0 + Math.random() * h;
      x.moveTo(0, yy);
      for (let px = 0; px <= W; px += 64) x.lineTo(px, yy + Math.sin(px * 0.01 + k) * 2);
      x.stroke();
    }
    x.globalAlpha = 1;
    x.fillStyle = 'rgba(60,40,20,0.35)'; x.fillRect(0, y0, W, 1);
  }
  return c;
}

function weaveCanvas(tri) {
  const S = 64, c = canvas(S, S), x = c.getContext('2d');
  x.fillStyle = '#E6E8D2'; x.fillRect(0, 0, S, S);
  x.strokeStyle = 'rgba(150,160,110,0.55)'; x.lineWidth = 4;
  for (let i = -S; i < S * 2; i += 12) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i + S, S); x.stroke();
    x.beginPath(); x.moveTo(i, S); x.lineTo(i + S, 0); x.stroke();
  }
  if (tri) { x.strokeStyle = 'rgba(120,130,90,0.45)'; x.lineWidth = 3; for (let i = 0; i < S; i += 10) { x.beginPath(); x.moveTo(0, i); x.lineTo(S, i); x.stroke(); } }
  return c;
}

function baseCanvas() {
  const W = 1024, H = 128, c = canvas(W, H), x = c.getContext('2d');
  x.fillStyle = '#141A21'; x.fillRect(0, 0, W, H);
  x.globalAlpha = 0.08; x.strokeStyle = '#ffffff';
  for (let i = 0; i < 90; i++) { x.beginPath(); const y = Math.random() * H; x.moveTo(0, y); x.lineTo(W, y + (Math.random() - 0.5) * 3); x.stroke(); }
  x.globalAlpha = 0.16; x.fillStyle = '#9fb0c0';
  x.font = '900 70px "Archivo", Arial, sans-serif'; x.textBaseline = 'middle';
  x.fillText('KAMM', W * 0.42, H * 0.52);
  x.globalAlpha = 1;
  return c;
}

/* ---------------------------------------------------------------- model -- */

const ACCENT = new THREE.Color('#FF5A1F');

export class SkiModel {
  constructor(renderer, { layered = true } = {}) {
    this.renderer = renderer;
    this.layered = layered;
    this.group = new THREE.Group();
    this.layers = [];
    this.explode = 0;
    this.glow = new Array(7).fill(0);
    this.shared = {
      wood: tex(woodCanvas(), renderer),
      triax: tex(weaveCanvas(true), renderer, [40, 1]),
      biax: tex(weaveCanvas(false), renderer, [40, 1]),
      base: tex(baseCanvas(), renderer)
    };
    this.shared.base.flipY = false;
  }

  build(spec) {
    this.disposeLayers();
    const half = planform(spec), bend = bendFn(spec);
    const T = { top: 0.012, ti: 0.007, triax: 0.007, core: 0.05, biax: 0.007, base: 0.014 };
    const coreT = (u) => T.core * coreProfile(u);
    const total = (u) => T.base + T.biax + coreT(u) + T.triax + T.ti + T.top;
    const off = (u) => -total(0.5) / 2; // centre the stack on y = 0 under foot
    const yBase0 = (u) => off(u);
    const yBiax0 = (u) => yBase0(u) + T.base;
    const yCore0 = (u) => yBiax0(u) + T.biax;
    const yTri0 = (u) => yCore0(u) + coreT(u);
    const yTi0 = (u) => yTri0(u) + T.triax;
    const yTop0 = (u) => yTi0(u) + T.ti;
    const full = [(u) => -half(u), (u) => half(u)];
    const edgeW = 0.016;

    this.topTex = tex(topsheetCanvas(spec), this.renderer);
    this.topTex.flipY = false;

    const M = {
      top: [new THREE.MeshPhysicalMaterial({ map: this.topTex, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.25 }),
            new THREE.MeshStandardMaterial({ color: spec.color2, roughness: 0.5 })],
      ti: [new THREE.MeshStandardMaterial({ color: '#D3DAE0', metalness: 1, roughness: 0.26 })],
      triax: [new THREE.MeshStandardMaterial({ map: this.shared.triax, roughness: 0.6 })],
      core: [new THREE.MeshStandardMaterial({ map: this.shared.wood, roughness: 0.72 }),
             new THREE.MeshStandardMaterial({ color: '#2A3036', roughness: 0.55 })],
      biax: [new THREE.MeshStandardMaterial({ map: this.shared.biax, roughness: 0.6 })],
      edge: [new THREE.MeshStandardMaterial({ color: '#EEF2F5', metalness: 1, roughness: 0.18 })],
      base: [new THREE.MeshStandardMaterial({ map: this.shared.base, roughness: 0.28, metalness: 0.05 }),
             new THREE.MeshStandardMaterial({ color: '#10151B', roughness: 0.4 })]
    };
    const mat = (arr) => (arr.length === 1 ? [arr[0], arr[0]] : arr);

    const defs = [
      ['top', { zL: full[0], zR: full[1], yB: yTop0, yT: (u) => yTop0(u) + T.top }],
      ['ti', { zL: (u) => -half(u) + 0.006, zR: (u) => half(u) - 0.006, yB: yTi0, yT: (u) => yTi0(u) + T.ti }],
      ['triax', { zL: full[0], zR: full[1], yB: yTri0, yT: (u) => yTri0(u) + T.triax }],
      ['core', { zL: full[0], zR: full[1], yB: yCore0, yT: yTri0 }],
      ['biax', { zL: full[0], zR: full[1], yB: yBiax0, yT: (u) => yBiax0(u) + T.biax }],
      ['edge', null],
      ['base', { zL: (u) => -half(u) + edgeW, zR: (u) => half(u) - edgeW, yB: yBase0, yT: (u) => yBase0(u) + T.base }]
    ];

    defs.forEach(([id, d], i) => {
      const g = new THREE.Group();
      const mats = mat(M[id]);
      if (id === 'edge') {
        const e1 = strip({ zL: (u) => -half(u), zR: (u) => -half(u) + edgeW, yB: yBase0, yT: (u) => yBase0(u) + T.base * 0.9, bend });
        const e2 = strip({ zL: (u) => half(u) - edgeW, zR: (u) => half(u), yB: yBase0, yT: (u) => yBase0(u) + T.base * 0.9, bend });
        g.add(new THREE.Mesh(e1, mats), new THREE.Mesh(e2, mats));
      } else {
        g.add(new THREE.Mesh(strip({ ...d, bend }), mats));
      }
      g.userData = { k: 3 - i, mats: Array.from(new Set(mats)) };
      this.layers.push(g);
      this.group.add(g);
    });
    this.apply();
  }

  setExplode(e) { this.explode = e; }
  setGlow(i, v) { this.glow[i] = v; }

  apply() {
    const e = this.explode;
    this.layers.forEach((g, i) => {
      const k = g.userData.k;
      g.position.set(k * 0.16 * e, k * 0.3 * e, -k * 0.05 * e);
      const v = this.glow[i] || 0;
      g.userData.mats.forEach((m) => { m.emissive = ACCENT; m.emissiveIntensity = v * 0.55; });
    });
  }

  disposeLayers() {
    this.layers.forEach((g) => {
      g.children.forEach((m) => m.geometry.dispose());
      g.userData.mats && g.userData.mats.forEach((m) => m.dispose());
      this.group.remove(g);
    });
    this.layers = [];
    if (this.topTex) { this.topTex.dispose(); this.topTex = null; }
  }

  dispose() {
    this.disposeLayers();
    Object.values(this.shared).forEach((t) => t.dispose());
  }
}
