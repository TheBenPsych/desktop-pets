// The anatomy and coats of the pets. Units: 1 = roughly the length of a Labrador.
// Pets are sculpted standing, facing +x, with the ground at y = 0.
import * as THREE from 'three';
import { cone, ball, both } from './sculpt.js';

const col = (h) => new THREE.Color(h);
const { smoothstep, clamp } = THREE.MathUtils;
const mix = (a, b, t) => a.clone().lerp(b, clamp(t, 0, 1));

function paw(bone, x, y, z, s, claw) {
  const o = { tag: 'paw', k: 0.012 * s };
  return [
    ball(bone, [x, y + 0.004 * s, z], [0.05 * s, 0.034 * s, 0.043 * s], { ...o, k: 0.02 * s }),
    ...[-0.03, -0.011, 0.011, 0.03].map((dz, i) => ball(bone, [x + (i === 0 || i === 3 ? 0.029 : 0.042) * s, y - 0.006 * s, z + dz * s], [0.022 * s, 0.021 * s, 0.0145 * s], { ...o, k: 0.006 * s })),
  ];
}

// ------------------------------------------------------------------ Labrador
const lab = {
  kind: 'dog', headScale: 1.2, build: [0.91, 1, 1.06], density: 215, layers: 12, cell: 0.0145, headCell: 0.0105,
  joints: {
    pelvis: [-0.36, 0.555, 0], spine1: [-0.16, 0.565, 0], spine2: [0.06, 0.555, 0], chest: [0.24, 0.55, 0],
    neck: [0.36, 0.635, 0], head: [0.515, 0.825, 0], jaw: [0.585, 0.80, 0],
    earL: [0.535, 0.935, 0.085],
    tail1: [-0.475, 0.605, 0], tail2: [-0.575, 0.59, 0], tail3: [-0.675, 0.57, 0], tail4: [-0.765, 0.555, 0], tail5: [-0.845, 0.545, 0],
    fUpL: [0.325, 0.46, 0.09], fLoL: [0.235, 0.33, 0.1], fPaL: [0.27, 0.105, 0.1], fToL: [0.285, 0.036, 0.1],
    hUpL: [-0.38, 0.5, 0.085], hLoL: [-0.285, 0.315, 0.105], hPaL: [-0.445, 0.155, 0.105], hToL: [-0.41, 0.036, 0.105],
  },
  body() {
    const J = this.joints;
    return [
      cone('pelvis', [-0.375, 0.55, 0], [-0.16, 0.555, 0], 0.137, 0.137, { k: 0.012, soft: 0.05, comb: [-1, -0.25, 0] }),
      cone('spine1', [-0.16, 0.553, 0], [0.06, 0.535, 0], 0.137, 0.16, { k: 0.012, soft: 0.05, comb: [-1, -0.3, 0] }),
      cone('spine2', [0.06, 0.535, 0], [0.22, 0.52, 0], 0.16, 0.176, { k: 0.012, soft: 0.05, comb: [-1, -0.35, 0] }),
      cone('chest', [0.22, 0.52, 0], [0.33, 0.535, 0], 0.176, 0.145, { k: 0.012, soft: 0.05, comb: [-0.8, -0.7, 0] }),
      ball('chest', [0.345, 0.47, 0], [0.09, 0.12, 0.1], { k: 0.08, comb: [-0.3, -1, 0] }),
      cone('neck', [0.33, 0.6, 0], [0.5, 0.8, 0], 0.13, 0.097, { k: 0.08, soft: 0.05, comb: [-0.75, -0.8, 0] }),
      cone('tail1', J.tail1, J.tail2, 0.05, 0.046, { k: 0.05, tag: 'tail' }), cone('tail2', J.tail2, J.tail3, 0.046, 0.04, { tag: 'tail', k: 0.008 }),
      cone('tail3', J.tail3, J.tail4, 0.04, 0.032, { tag: 'tail', k: 0.008 }), cone('tail4', J.tail4, J.tail5, 0.032, 0.025, { tag: 'tail', k: 0.008 }),
      cone('tail5', J.tail5, [-0.925, 0.54, 0], 0.025, 0.012, { tag: 'tail', k: 0.008 }),
      ...both([
        cone('fUpL', [0.3, 0.47, 0.082], J.fLoL, 0.095, 0.058, { k: 0.06, tag: 'leg', comb: [-0.5, -1, 0], soft: 0.03 }),
        cone('fLoL', J.fLoL, J.fPaL, 0.055, 0.039, { tag: 'leg' }),
        cone('fPaL', J.fPaL, [0.28, 0.045, 0.1], 0.039, 0.037, { tag: 'leg', k: 0.02 }),
        ...paw('fToL', 0.297, 0.034, 0.1, 1.08),
        cone('hUpL', [-0.37, 0.5, 0.07], [-0.3, 0.34, 0.1], 0.125, 0.078, { k: 0.06, tag: 'leg', comb: [-0.4, -1, 0], soft: 0.035 }),
        cone('hLoL', J.hLoL, J.hPaL, 0.07, 0.036, { tag: 'leg', k: 0.035 }),
        cone('hPaL', J.hPaL, [-0.418, 0.045, 0.105], 0.036, 0.034, { tag: 'leg', k: 0.02 }),
        ...paw('hToL', -0.396, 0.034, 0.105, 1.02),
      ]),
    ];
  },
  head() {
    const h = { tag: 'head', k: 0.035 };
    return [
      cone('neck', [0.44, 0.735, 0], [0.505, 0.815, 0], 0.104, 0.1, { k: 0.05, comb: [-0.75, -0.8, 0] }),
      ball('head', [0.555, 0.885, 0], [0.122, 0.105, 0.108], { ...h, comb: [-1, 0.05, 0] }),
      cone('head', [0.63, 0.865, 0], [0.765, 0.848, 0], 0.07, 0.05, { ...h, k: 0.045, comb: [-1, 0, 0], flat: [[0, 0, 1], 0.86] }),
      cone('head', [0.66, 0.905, 0], [0.79, 0.872, 0], 0.03, 0.026, { ...h, k: 0.04 }),
      ...both([
        ball('head', [0.59, 0.842, 0.055], [0.075, 0.064, 0.05], { ...h, comb: [-1, -0.3, 0] }),
        ball('head', [0.625, 0.932, 0.042], [0.045, 0.035, 0.036], h),
        ball('head', [0.752, 0.822, 0.026], [0.056, 0.042, 0.034], { ...h, k: 0.025, comb: [-0.9, -0.5, 0] }),
        ball('head', [0.668, 0.896, 0.073], 0.024, { ...h, cut: true, k: 0.02 }),
        cone('earL', [0.53, 0.93, 0.09], [0.53, 0.86, 0.126], 0.046, 0.058, { tag: 'ear', k: 0.014, flat: [[0.1, 0.2, 1], 3.4], comb: [0, -1, 0.2] }),
        cone('earL', [0.53, 0.86, 0.126], [0.552, 0.785, 0.136], 0.058, 0.032, { tag: 'ear', k: 0.012, flat: [[0.1, 0.12, 1], 3.4], comb: [0.1, -1, 0] }),
      ]),
    ];
  },
  jawBlobs: () => [
    cone('jaw', [0.6, 0.808, 0], [0.738, 0.795, 0], 0.044, 0.03, { tag: 'jaw', comb: [-1, 0, 0] }),
    ball('jaw', [0.76, 0.797, 0], [0.026, 0.02, 0.03], { tag: 'jaw' }),
  ],
  eye: { at: [0.668, 0.898, 0.061], dir: [0.86, 0.1, 0.5], r: 0.0285, iris: '#7a4218', iris2: '#3c1c08', slit: 0, size: 0.78 },
  nose: { at: [0.818, 0.868, 0], r: [0.026, 0.024, 0.034], color: '#17120f' },
  collar: { a: [0.445, 0.715, 0], dir: [0.64, 0.77, 0], r: 0.116, bone: 'neck' },
  mouthY: 0.807,
  coats: {
    black: { label: 'Black Lab', base: '#1a1918', dark: '#0d0c0c', lit: '#24221f', collar: '#d8402f', gloss: 0.55 },
    chocolate: { label: 'Chocolate Lab', base: '#4f2a16', dark: '#371b0d', lit: '#6b3d20', collar: '#2f8fb5', gloss: 0.4, nose: '#3a2016', iris: '#b0702a', iris2: '#5e3410' },
  },
  brush(coat) {
    const c = this.coats[coat], base = col(c.base), dark = col(c.dark), lit = col(c.lit);
    const e = new THREE.Vector3(...this.eye.at), q = new THREE.Vector3();
    return (p, n, t) => {
      let k = mix(base, lit, smoothstep(n.y, 0.1, 1) * 0.6 + (t.leg || 0) * 0.15);
      k = mix(k, dark, (t.ear || 0) * 0.65 + smoothstep(-n.y, 0.2, 1) * 0.35);
      let len = 0.0125 + 0.004 * (t.tail || 0) - 0.004 * (t.leg || 0) - 0.0075 * (t.paw || 0) - 0.005 * (t.head || 0) - 0.005 * (t.ear || 0) - 0.006 * (t.jaw || 0);
      if (t.body && p.x > 0.3 && n.x > 0.2) len += 0.004;
      if (p.x > 0.5) {
        q.set(p.x, p.y, Math.abs(p.z));
        const de = q.distanceTo(e);
        len *= smoothstep(de, 0.03, 0.06) * 0.85 + 0.15;
        k = mix(k, dark, 1 - smoothstep(de, 0.03, 0.042));
        len *= 1 - 0.55 * smoothstep(p.x, 0.66, 0.76);
      }
      return { c: k, len: Math.max(len, 0.0035) };
    };
  },
};

// ------------------------------------------------------------------ cats
const cat = {
  kind: 'cat', headScale: 1.16, build: [0.97, 1, 1.04], density: 225, layers: 18, cell: 0.0105, headCell: 0.0075,
  joints: {
    pelvis: [-0.25, 0.335, 0], spine1: [-0.12, 0.35, 0], spine2: [0.02, 0.345, 0], chest: [0.14, 0.335, 0],
    neck: [0.215, 0.385, 0], head: [0.3, 0.48, 0], jaw: [0.35, 0.462, 0],
    earL: [0.305, 0.585, 0.055],
    tail1: [-0.325, 0.355, 0], tail2: [-0.4, 0.35, 0], tail3: [-0.475, 0.345, 0], tail4: [-0.55, 0.34, 0], tail5: [-0.62, 0.335, 0],
    fUpL: [0.185, 0.27, 0.055], fLoL: [0.13, 0.19, 0.062], fPaL: [0.155, 0.06, 0.062], fToL: [0.165, 0.024, 0.062],
    hUpL: [-0.265, 0.29, 0.055], hLoL: [-0.195, 0.18, 0.068], hPaL: [-0.3, 0.09, 0.068], hToL: [-0.275, 0.024, 0.068],
  },
  body() {
    const J = this.joints;
    return [
      cone('pelvis', [-0.255, 0.325, 0], [-0.12, 0.325, 0], 0.096, 0.1, { k: 0.012, soft: 0.035, comb: [-1, -0.25, 0] }),
      cone('spine1', [-0.12, 0.325, 0], [0.02, 0.315, 0], 0.1, 0.106, { k: 0.012, soft: 0.035, comb: [-1, -0.3, 0] }),
      cone('spine2', [0.02, 0.315, 0], [0.12, 0.318, 0], 0.106, 0.103, { k: 0.012, soft: 0.035, comb: [-1, -0.35, 0] }),
      cone('chest', [0.12, 0.318, 0], [0.19, 0.33, 0], 0.103, 0.085, { k: 0.012, soft: 0.035, comb: [-0.8, -0.7, 0] }),
      ball('chest', [0.205, 0.31, 0], [0.055, 0.075, 0.062], { k: 0.05, comb: [-0.3, -1, 0] }),
      cone('neck', [0.19, 0.365, 0], [0.295, 0.475, 0], 0.083, 0.07, { k: 0.05, soft: 0.035, comb: [-0.75, -0.8, 0] }),
      cone('tail1', J.tail1, J.tail2, 0.034, 0.031, { k: 0.04, tag: 'tail' }), cone('tail2', J.tail2, J.tail3, 0.031, 0.029, { tag: 'tail', k: 0.008 }),
      cone('tail3', J.tail3, J.tail4, 0.029, 0.027, { tag: 'tail', k: 0.008 }), cone('tail4', J.tail4, J.tail5, 0.027, 0.024, { tag: 'tail', k: 0.008 }),
      cone('tail5', J.tail5, [-0.69, 0.33, 0], 0.024, 0.017, { tag: 'tail', k: 0.008 }),
      ...both([
        cone('fUpL', [0.17, 0.285, 0.05], J.fLoL, 0.06, 0.038, { k: 0.04, tag: 'leg', comb: [-0.5, -1, 0], soft: 0.02 }),
        cone('fLoL', J.fLoL, J.fPaL, 0.037, 0.027, { tag: 'leg', k: 0.02 }),
        cone('fPaL', J.fPaL, [0.16, 0.03, 0.062], 0.027, 0.026, { tag: 'leg', k: 0.015 }),
        ...paw('fToL', 0.172, 0.023, 0.062, 0.76),
        cone('hUpL', [-0.255, 0.29, 0.045], [-0.205, 0.195, 0.065], 0.085, 0.054, { k: 0.045, tag: 'leg', comb: [-0.4, -1, 0], soft: 0.025 }),
        cone('hLoL', J.hLoL, J.hPaL, 0.049, 0.026, { tag: 'leg', k: 0.025 }),
        cone('hPaL', J.hPaL, [-0.28, 0.03, 0.068], 0.026, 0.024, { tag: 'leg', k: 0.015 }),
        ...paw('hToL', -0.265, 0.023, 0.068, 0.74),
      ]),
    ];
  },
  head() {
    const h = { tag: 'head', k: 0.028 };
    return [
      cone('neck', [0.25, 0.425, 0], [0.295, 0.475, 0], 0.077, 0.075, { k: 0.04, comb: [-0.75, -0.8, 0] }),
      ball('head', [0.335, 0.515, 0], [0.1, 0.087, 0.1], { ...h, comb: [-1, 0.05, 0] }),
      cone('head', [0.39, 0.54, 0], [0.432, 0.515, 0], 0.032, 0.02, { ...h, k: 0.03, comb: [-1, 0.3, 0] }),
      ball('jaw', [0.418, 0.463, 0], [0.021, 0.015, 0.022], { ...h, tag: 'muzzle', k: 0.012 }),
      ...both([
        ball('head', [0.362, 0.487, 0.046], [0.056, 0.05, 0.05], { ...h, tag: 'cheek', comb: [-1, -0.35, 0.3] }),
        ball('head', [0.423, 0.488, 0.017], [0.0235, 0.0195, 0.0215], { ...h, tag: 'muzzle', k: 0.014, comb: [-0.7, -0.4, 0.6] }),
        ball('head', [0.415, 0.533, 0.047], 0.021, { ...h, cut: true, k: 0.018 }),
        cone('earL', [0.31, 0.578, 0.056], [0.3, 0.652, 0.08], 0.047, 0.008, { tag: 'ear', k: 0.02, flat: [[1, 0.05, 0.42], 2.6], comb: [0, 1, 0.2] }),
        cone('earL', [0.337, 0.585, 0.071], [0.313, 0.634, 0.082], 0.031, 0.004, { tag: 'ear', cut: true, k: 0.01, flat: [[1, 0.05, 0.42], 2.0] }),
      ]),
    ];
  },
  eye: { at: [0.404, 0.533, 0.0435], dir: [0.88, 0.06, 0.42], r: 0.0262, iris: '#c9a227', iris2: '#7fae3a', slit: 1, size: 0.9 },
  nose: { at: [0.4455, 0.503, 0], r: [0.0095, 0.0092, 0.0145], color: '#c9746c' },
  collar: { a: [0.245, 0.42, 0], dir: [0.66, 0.75, 0], r: 0.093, bone: 'neck' },
  mouthY: 0.476,
  coats: {
    tabby: { label: 'Tabby', base: '#8a7258', lit: '#a58c6c', belly: '#c9b494', stripe: '#1d140e', white: 0, collar: '#2c9c7c', gloss: 0.3, lid: '#a58c6c', amt: 0.95, wide: 1 },
    orange: { label: 'Orange American Shorthair', base: '#d5853c', lit: '#e59a4c', belly: '#f7dfbd', stripe: '#a8480f', white: 1, collar: '#3b5bd1', gloss: 0.3, lid: '#e8ab68', amt: 0.85, wide: 0.86, iris: '#d98a1c', iris2: '#e8b23a' },
  },
  brush(coat) {
    const c = this.coats[coat], base = col(c.base), lit = col(c.lit), belly = col(c.belly), white = col('#fbf3e6'), pink = col('#d9978a'), rim = col('#2a1c18');
    const e = new THREE.Vector3(...this.eye.at), q = new THREE.Vector3(), J = this.joints;
    return (p, n, t) => {
      const az = Math.abs(p.z), T = (k) => t[k] || 0;
      let k = mix(base, lit, smoothstep(n.y, 0, 1) * 0.5), s = 0, amt = 0;
      let len = 0.021 + 0.008 * T('tail') - 0.009 * T('leg') - 0.0165 * T('paw') - 0.0105 * T('head') - 0.005 * T('cheek') - 0.0165 * T('muzzle') - 0.014 * T('ear');
      // belly and chest are paler
      const under = smoothstep(-n.y, 0.25, 0.85) * T('body');
      k = mix(k, belly, under * 0.9);
      const f = c.wide;
      if (p.x > 0.27 && p.y > 0.4) { // head
        s = p.z * 175; // forehead lines that make the tabby M
        const brow = smoothstep(p.y, 0.545, 0.575) * smoothstep(0.06 - az, 0, 0.012);
        const cheek = smoothstep(az, 0.055, 0.075) * (1 - smoothstep(p.y, 0.53, 0.55)) * smoothstep(0.41 - p.x, 0, 0.03);
        if (cheek > brow) s = (p.y + p.x * 0.35) * 190;
        amt = Math.max(brow, cheek * 0.9) * (1 - T('ear')) * (1 - T('muzzle'));
        q.set(p.x, p.y, az);
        const de = q.distanceTo(e);
        k = mix(k, belly, (1 - smoothstep(de, 0.03, 0.05)) * 0.75);
        k = mix(k, rim, 1 - smoothstep(de, 0.026, 0.031));
        amt *= smoothstep(de, 0.032, 0.045);
        len *= smoothstep(de, 0.028, 0.055) * 0.9 + 0.1;
        len *= smoothstep(Math.hypot(p.x - this.nose.at[0], p.y - this.nose.at[1], p.z * 0.75), 0.011, 0.022) * 0.95 + 0.05;
        k = mix(k, c.white ? white : belly, Math.max(T('muzzle') * 1.2, smoothstep(0.482 - p.y, 0, 0.02) * smoothstep(p.x, 0.36, 0.41)));
        if (c.white) k = mix(k, white, smoothstep(0.014 - az, 0, 0.008) * smoothstep(p.x, 0.4, 0.42));
        const inner = T('ear') * smoothstep(n.x + n.z * Math.sign(p.z) * 0.2, 0.25, 0.7) * smoothstep(p.y, 0.588, 0.605);
        k = mix(k, pink, inner); len *= 1 - 0.8 * inner;
      } else {
        // body bands, leg bars and tail rings
        const body = T('body') * (1 - under) * (1 - smoothstep(p.x, 0.2, 0.27));
        const spine = smoothstep(0.022 - az, 0, 0.012) * smoothstep(n.y, 0.5, 0.8) * T('body');
        s = (p.x + (p.y - 0.33) * 0.45 * Math.sin(p.x * 13)) * 92 * f; amt = body;
        if (spine > 0.4) { s = 1.57; amt = spine; }
        if (T('leg') + T('paw') > 0.55 && p.y < 0.235) { s = (p.y + 0.12 * p.x) * 150 * f; amt = T('leg') * smoothstep(0.235 - p.y, 0, 0.04) * smoothstep(p.y, 0.05, 0.075); }
        if (T('tail') > 0.5) { s = p.x * 98; amt = T('tail') * smoothstep(-p.x, 0.36, 0.42); if (p.x < -0.655) { s = 1.57; amt = 1; } }
        if (c.white) {
          const sock = 1 - smoothstep(p.y, 0.055, 0.07);
          const bib = smoothstep(p.x, 0.15, 0.225) * smoothstep(n.x - 0.6 * n.y, 0.1, 0.6) * (1 - T('leg') * 0.6);
          const w = Math.max(sock, bib);
          k = mix(k, white, w); amt *= 1 - w;
        } else if (T('paw') > 0.5) k = mix(k, belly, 0.35);
      }
      return { c: k, len: Math.max(len, 0.003), s, amt: amt * c.amt };
    };
  },
};

export const SPECIES = { dog: lab, cat };

/** The three pets: the Labrador, the Tabby and the orange American Shorthair. */
export const BREEDS = {
  lab: { species: 'dog', coats: ['black', 'chocolate'], title: 'Labrador' },
  tabby: { species: 'cat', coats: ['tabby'], title: 'Tabby cat' },
  orange: { species: 'cat', coats: ['orange'], title: 'American Shorthair' },
};
