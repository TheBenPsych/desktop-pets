// Sculpts smooth animal bodies out of simple rounded shapes.
//
// Each "blob" is a tapered capsule or an ellipsoid. Blobs melt into each other
// (a signed distance field with smooth unions), and the result is turned into
// one continuous skin of triangles, already attached to the skeleton.
import * as THREE from 'three';

const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

/** Tapered capsule from a to b. `flat` = [axis, factor] squashes it along an axis. */
export const cone = (bone, a, b, r1, r2, o = {}) => ({ t: 0, bone, a, b, r1, r2, k: 0.03, tag: 'body', ...o });
/** Ellipsoid with centre c and radii r, tilted by `rz` radians in the side view. */
export const ball = (bone, c, r, o = {}) => ({ t: 1, bone, c, r: Array.isArray(r) ? r : [r, r, r], k: 0.03, tag: 'body', ...o });

const flipBone = (b) => b.replace(/L$/, 'R');
/** Returns the blobs plus a copy mirrored to the other side of the body. */
export function both(blobs) {
  const m = (v) => v && [v[0], v[1], -v[2]];
  return blobs.concat(blobs.map((p) => ({
    ...p, bone: flipBone(p.bone), a: m(p.a), b: m(p.b), c: m(p.c),
    comb: m(p.comb), flat: p.flat && [m(p.flat[0]), p.flat[1]], side: -1,
  })));
}

function prep(p) {
  if (p.t === 0) {
    const [ax, ay, az] = p.a, [bx, by, bz] = p.b;
    p.d = [bx - ax, by - ay, bz - az];
    p.dd = p.d[0] ** 2 + p.d[1] ** 2 + p.d[2] ** 2 || 1e-9;
    if (p.flat) {
      const l = len3(...p.flat[0]);
      p.fx = p.flat[0].map((v) => v / l);
      p.ff = p.flat[1] - 1;
    }
  } else {
    p.cs = Math.cos(p.rz || 0); p.sn = Math.sin(p.rz || 0);
    p.mr = Math.min(...p.r);
  }
  if (!p.comb) {
    const d = p.t === 0 ? p.d : [-1, -0.2, 0];
    const l = len3(...d) || 1;
    p.comb = d.map((v) => v / l);
  }
  return p;
}

function dist(p, x, y, z) {
  if (p.t === 0) {
    const px = x - p.a[0], py = y - p.a[1], pz = z - p.a[2];
    let t = (px * p.d[0] + py * p.d[1] + pz * p.d[2]) / p.dd;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    let dx = px - p.d[0] * t, dy = py - p.d[1] * t, dz = pz - p.d[2] * t;
    if (p.fx) {
      const s = (dx * p.fx[0] + dy * p.fx[1] + dz * p.fx[2]) * p.ff;
      dx += p.fx[0] * s; dy += p.fx[1] * s; dz += p.fx[2] * s;
    }
    return len3(dx, dy, dz) - (p.r1 + (p.r2 - p.r1) * t);
  }
  const qx = x - p.c[0], qy = y - p.c[1], qz = z - p.c[2];
  const lx = qx * p.cs + qy * p.sn, ly = -qx * p.sn + qy * p.cs;
  const k0 = len3(lx / p.r[0], ly / p.r[1], qz / p.r[2]);
  const k1 = len3(lx / p.r[0] ** 2, ly / p.r[1] ** 2, qz / p.r[2] ** 2);
  return k1 < 1e-6 ? -p.mr : (k0 * (k0 - 1)) / k1;
}

/** Combines blobs into one distance function. */
export function makeField(blobs) {
  const ps = blobs.map(prep);
  const f = (x, y, z) => {
    let d = 1e3;
    for (const p of ps) {
      const e = dist(p, x, y, z), k = p.k;
      if (p.cut) {
        const h = Math.max(k - Math.abs(d + e), 0) / k;
        d = Math.max(d, -e) + h * h * k * 0.25;
      } else {
        const h = Math.max(k - Math.abs(d - e), 0) / k;
        d = Math.min(d, e) - h * h * k * 0.25;
      }
    }
    return d;
  };
  f.blobs = ps;
  f.grad = (x, y, z, out = new THREE.Vector3()) => {
    const e = 0.0015;
    return out.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z),
      f(x, y, z + e) - f(x, y, z - e)).normalize();
  };
  /** Slides a point onto the skin. */
  f.project = (v, lift = 0) => {
    const g = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      f.grad(v.x, v.y, v.z, g);
      v.addScaledVector(g, -(f(v.x, v.y, v.z) - lift));
    }
    return v;
  };
  return f;
}

/** Turns the blobs into a skinned geometry. `bones` is the list of bone names. */
export function sculpt(blobs, bones, cell) {
  const f = makeField(blobs);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of f.blobs) {
    if (p.cut) continue;
    const pts = p.t === 0 ? [[p.a, p.r1], [p.b, p.r2]] : [[p.c, Math.max(...p.r)]];
    for (const [c, r] of pts) for (let i = 0; i < 3; i++) {
      lo[i] = Math.min(lo[i], c[i] - r - cell * 3); hi[i] = Math.max(hi[i], c[i] + r + cell * 3);
    }
  }
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
  const g = new Float32Array(nx * ny * nz);
  const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx;) {
    const d = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
    g[at(i, j, k)] = d; i++;
    // far outside: skip ahead, the skin cannot be nearer than this
    for (let s = Math.floor(Math.abs(d) * 0.3 / cell) - 1; s > 0 && i < nx; s--) g[at(i++, j, k)] = d;
  }
  // surface nets: one vertex per cell that the skin passes through
  const vid = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [], idx = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const c = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let n = 0; n < 8; n++) { c[n] = g[at(i + (n & 1), j + ((n >> 1) & 1), k + (n >> 2))]; if (c[n] < 0) mask |= 1 << n; }
    if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, cnt = 0;
    for (const [a, b] of E) {
      if ((c[a] < 0) === (c[b] < 0)) continue;
      const t = c[a] / (c[a] - c[b]);
      x += (a & 1) + ((b & 1) - (a & 1)) * t;
      y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
      z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; cnt++;
    }
    vid[at(i, j, k)] = pos.length / 3;
    pos.push(lo[0] + (i + x / cnt) * cell, lo[1] + (j + y / cnt) * cell, lo[2] + (k + z / cnt) * cell);
  }
  const quad = (a, b, c2, d, flip) => { if (flip) idx.push(a, c2, b, a, d, c2); else idx.push(a, b, c2, a, c2, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[at(i, j, k)] < 0;
    if (s !== g[at(i + 1, j, k)] < 0) quad(vid[at(i, j - 1, k - 1)], vid[at(i, j, k - 1)], vid[at(i, j, k)], vid[at(i, j - 1, k)], !s);
    if (s !== g[at(i, j + 1, k)] < 0) quad(vid[at(i - 1, j, k - 1)], vid[at(i - 1, j, k)], vid[at(i, j, k)], vid[at(i, j, k - 1)], !s);
    if (s !== g[at(i, j, k + 1)] < 0) quad(vid[at(i - 1, j - 1, k)], vid[at(i, j - 1, k)], vid[at(i, j, k)], vid[at(i - 1, j, k)], !s);
  }
  // smooth onto the true surface, then record how each point follows the bones
  const n = pos.length / 3;
  const P = new Float32Array(pos), N = new Float32Array(n * 3), C = new Float32Array(n * 3), AO = new Float32Array(n);
  const SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
  const tags = [], v = new THREE.Vector3(), gr = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromArray(P, i * 3);
    for (let q = 0; q < 2; q++) { f.grad(v.x, v.y, v.z, gr); v.addScaledVector(gr, -THREE.MathUtils.clamp(f(v.x, v.y, v.z), -cell, cell)); }
    f.grad(v.x, v.y, v.z, gr);
    v.toArray(P, i * 3); gr.toArray(N, i * 3);
    let occ = 0;
    for (let s = 1; s <= 5; s++) { const h = 0.022 * s; occ += (h - f(v.x + gr.x * h, v.y + gr.y * h, v.z + gr.z * h)) / h / (s + 1); }
    AO[i] = THREE.MathUtils.clamp(1 - occ * 0.75, 0.15, 1);
    let dm = 1e9; const ds = f.blobs.map((p) => { const d = p.cut ? 1e9 : dist(p, v.x, v.y, v.z); dm = Math.min(dm, d); return d; });
    const bw = {}, tw = {}; let cx = 0, cy = 0, cz = 0, W = 0;
    f.blobs.forEach((p, q) => {
      const w = Math.exp(-(ds[q] - dm) / (p.soft || 0.018));
      if (w < 0.004) return;
      bw[p.bone] = Math.max(bw[p.bone] || 0, w); tw[p.tag] = Math.max(tw[p.tag] || 0, w);
      cx += p.comb[0] * w; cy += p.comb[1] * w; cz += p.comb[2] * w; W += w;
    });
    C.set([cx / W, cy / W, cz / W], i * 3);
    const top = Object.entries(bw).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((a, t) => a + t[1], 0);
    top.forEach(([b, w], q) => { SI[i * 4 + q] = bones.indexOf(b); SW[i * 4 + q] = w / sum; });
    const ts = Object.values(tw).reduce((a, b) => a + b, 0);
    for (const t in tw) tw[t] /= ts;
    tags.push(tw);
  }
  const geo = new THREE.InstancedBufferGeometry();
  const A = (name, arr, s) => geo.setAttribute(name, new THREE.BufferAttribute(arr, s));
  A('position', P, 3); A('normal', N, 3); A('comb', C, 3); A('ao', AO, 1);
  A('skinIndex', SI, 4); A('skinWeight', SW, 4);
  A('tint', new Float32Array(n * 3), 3); A('coat', new Float32Array(n * 3), 3); // coat = fur length, stripe position, stripe strength
  geo.setIndex(idx);
  geo.userData = { tags, field: f };
  return geo;
}

/** Fills in colour, fur length and stripes. Can be called again to change the coat. */
export function paint(geo, brush) {
  const P = geo.attributes.position, N = geo.attributes.normal, T = geo.attributes.tint, F = geo.attributes.coat;
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i);
    const r = brush(p, n, geo.userData.tags[i]);
    T.setXYZ(i, r.c.r, r.c.g, r.c.b); F.setXYZ(i, r.len, r.s || 0, r.amt || 0);
  }
  T.needsUpdate = F.needsUpdate = true;
}
