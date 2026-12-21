// 3D toys and food bowls, sculpted with the same blobs as the pets.
import * as THREE from 'three';
import { cone, ball, both, sculpt } from './sculpt.js';
import { plainMaterial } from './materials.js';

const cache = {};
function blob(key, blobs, cell) {
  if (!cache[key]) { cache[key] = sculpt(blobs.map((b) => ({ bone: 'b', ...b })), ['b'], cell); cache[key].instanceCount = 1; }
  return cache[key];
}
const mesh = (g, m, at) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; if (at) o.position.set(...at); return o; };
const dot = (r, color, at, gloss = 0.8) => mesh(new THREE.SphereGeometry(r, 16, 12), plainMaterial(color, { gloss }), at);
const c = (a, b, r1, r2, o) => cone('b', a, b, r1, r2, o), b = (p, r, o) => ball('b', p, r, o);

const BUILD = {
  bone() {
    return [mesh(blob('bone', [c([-0.1, 0, 0], [0.1, 0, 0], 0.026, 0.026, { k: 0.02 }), ...[-1, 1].flatMap((s) => [b([0.115 * s, 0.025, 0], 0.036, { k: 0.015 }), b([0.115 * s, -0.025, 0], 0.036, { k: 0.015 })])], 0.009), plainMaterial('#f3e6c8', { gloss: 0.25, sharp: 18 }))];
  },
  bear() { // the big stuffed chew toy
    const fuzz = plainMaterial('#5aa6d8', { gloss: 0, rough: 1 }), pale = plainMaterial('#f6e7cf', { gloss: 0, rough: 1 });
    return [
      mesh(blob('bear', [b([0, 0, 0], [0.115, 0.12, 0.1]), b([0, 0.165, 0.01], [0.1, 0.09, 0.09], { k: 0.015 }),
        ...[-1, 1].flatMap((s) => [b([0.075 * s, 0.24, 0], 0.036, { k: 0.012 }), c([0.09 * s, 0.05, 0.02], [0.165 * s, -0.01, 0.05], 0.045, 0.042, { k: 0.015 }), c([0.06 * s, -0.08, 0.03], [0.1 * s, -0.105, 0.12], 0.052, 0.05, { k: 0.015 })])], 0.012), fuzz),
      mesh(blob('snout', [b([0, 0.145, 0.085], [0.045, 0.035, 0.03]), b([0, -0.005, 0.045], [0.075, 0.08, 0.066])], 0.01), pale),
      dot(0.012, '#1a1412', [-0.036, 0.185, 0.09]), dot(0.012, '#1a1412', [0.036, 0.185, 0.09]), dot(0.014, '#3a2420', [0, 0.158, 0.114]),
    ];
  },
  mouse() { // catnip mouse
    const tail = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.06, -0.015, 0], [-0.1, -0.02, 0.01], [-0.13, 0.005, 0], [-0.165, 0, -0.01]].map((p) => new THREE.Vector3(...p))), 24, 0.0045, 6);
    return [
      mesh(blob('mouse', [b([-0.015, 0, 0], [0.056, 0.036, 0.036]), c([0.02, -0.004, 0], [0.066, -0.01, 0], 0.025, 0.009)], 0.006), plainMaterial('#8f8aa8', { gloss: 0, rough: 1 })),
      mesh(blob('mouseEars', both([c([0.018, 0.032, 0.022], [0.016, 0.042, 0.026], 0.016, 0.016, { flat: [[1, 0, 0.3], 3] })]), 0.0045), plainMaterial('#e79aa6', { gloss: 0 })),
      mesh(tail, plainMaterial('#e79aa6', { gloss: 0.1 })), dot(0.0055, '#16110f', [0.045, 0.006, 0.013]), dot(0.0055, '#16110f', [0.045, 0.006, -0.013]), dot(0.006, '#e06a7c', [0.076, -0.01, 0]),
    ];
  },
  ball() {
    const pts = []; for (let i = 0; i <= 90; i++) { const t = (i / 90) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(t) + 0.32 * Math.cos(3 * t), Math.sin(t) - 0.32 * Math.sin(3 * t), 1.05 * Math.sin(2 * t)).normalize().multiplyScalar(0.0595)); }
    return [mesh(new THREE.SphereGeometry(0.06, 32, 24), plainMaterial('#c9e03a', { gloss: 0.02, rough: 1 })), mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 120, 0.0035, 6, true), plainMaterial('#fbfbef', { gloss: 0 }))];
  },
  bowl(o) {
    const s = o === 'cat' ? 0.75 : 1, P = [[0, 0.012], [0.075, 0.012], [0.098, 0.062], [0.108, 0.064], [0.125, 0.004], [0.12, 0], [0, 0]].map((p) => new THREE.Vector2(p[0] * s, p[1] * s));
    const m = [mesh(new THREE.LatheGeometry(P, 40), plainMaterial(o === 'cat' ? '#ef7f9a' : '#3f7fd6', { gloss: 0.5, sharp: 30, side: THREE.DoubleSide }))];
    const food = new THREE.Group(), km = plainMaterial(o === 'cat' ? '#a8643a' : '#8a4f28', { gloss: 0.1 }), kg = new THREE.SphereGeometry(0.014 * s, 8, 6);
    for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 0.012 * Math.sqrt(i) * s; const k = mesh(kg, km, [Math.cos(a) * r, (0.056 + (1 - i / 46) * 0.02) * s, Math.sin(a) * r]); k.scale.y = 0.7; food.add(k); }
    m.push(food); return m;
  },
};

export const TOYS = {
  bone: { r: 0.055, bounce: 0.3, likes: ['dog'], label: 'Bone' },
  bear: { r: 0.13, bounce: 0.25, likes: ['dog'], label: 'Stuffed bear' },
  mouse: { r: 0.036, bounce: 0.3, likes: ['cat'], label: 'Catnip mouse' },
  ball: { r: 0.06, bounce: 0.68, likes: ['dog', 'cat'], label: 'Ball' },
};

export function makeToy(kind, option) {
  const g = new THREE.Group(); g.add(...BUILD[kind](option)); g.userData.food = kind === 'bowl' ? g.children[1] : null;
  return g;
}
