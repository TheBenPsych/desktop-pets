// A living 3D pet: builds the body, then moves it with a small muscle system.
//
// Movement is not a set of recorded clips. Every pose is a list of numbers
// (hip height, spine bend, where each paw is...). The pet always glides from its
// current numbers to the wanted ones, legs are solved so paws reach the ground,
// and walking, breathing, tail wags and blinking are added on top.
import * as THREE from 'three';
import { sculpt, paint, makeField } from './sculpt.js';
import { SPECIES, BREEDS } from './species.js';
import { furMaterial, eyeMaterial, plainMaterial, shadowMaterial } from './materials.js';
import { POSES, ACTIONS } from './poses.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Z = V(0, 0, 1), Y = V(0, 1, 0), X = V(1, 0, 0);
const { clamp, smoothstep, lerp } = THREE.MathUtils;
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
const turn = (yaw, pitch, roll = 0, out = new THREE.Quaternion()) =>
  out.setFromAxisAngle(Y, yaw).multiply(qa.setFromAxisAngle(Z, pitch)).multiply(qb.setFromAxisAngle(X, roll));

const cache = {};
function anatomy(kind) {
  if (cache[kind]) return cache[kind];
  const sp = SPECIES[kind], J = {};
  for (const [k, p] of Object.entries(sp.joints)) { J[k] = V(...p); if (k.endsWith('L')) J[k.slice(0, -1) + 'R'] = V(p[0], p[1], -p[2]); }
  const bones = Object.keys(J);
  const geos = [sculpt(sp.body(), bones, sp.cell), sculpt(sp.head(), bones, sp.headCell)];
  if (sp.jawBlobs) geos.push(sculpt(sp.jawBlobs(), bones, sp.headCell));
  return (cache[kind] = { sp, J, bones, geos, headField: makeField(sp.head()) });
}

/** Builds the heavy geometry ahead of time, so a loading bar can move. */
export const prepare = (kind) => void anatomy(kind);

const SPINE = ['pelvis', 'spine1', 'spine2', 'chest', 'neck', 'head'];
const TAIL = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'];
const LEGS = ['fL', 'fR', 'hL', 'hR'];

export class Pet {
  constructor({ breed, coat, name = '', quality = 1 }) {
    const b = BREEDS[breed], A = anatomy(b.species);
    Object.assign(this, { breed, name, kind: b.species, A, sp: A.sp, J: A.J });
    this.group = new THREE.Group();       // position on the ground + heading
    this.body = new THREE.Group(); this.body.scale.set(...A.sp.build); this.group.add(this.body);
    this.bone = {};
    const bones = A.bones.map((n) => { const o = new THREE.Bone(); o.position.copy(A.J[n]); this.body.add(o); this.bone[n] = o; return o; });
    const inv = A.bones.map((n) => new THREE.Matrix4().makeTranslation(-A.J[n].x, -A.J[n].y, -A.J[n].z));
    this.skeleton = new THREE.Skeleton(bones, inv);
    this.geos = A.geos.map((g) => { const c = g.clone(); c.userData = g.userData; return c; });
    this.fur = furMaterial({ layers: 1, density: A.sp.density });
    this.skins = this.geos.map((g) => {
      const m = new THREE.SkinnedMesh(g, this.fur);
      m.bind(this.skeleton, new THREE.Matrix4());
      m.frustumCulled = false; this.body.add(m); return m;
    });
    this.setQuality(quality);
    this.addFace(); this.addCollar();
    this.setCoat(coat || b.coats[0]);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMaterial());
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.renderOrder = -1; this.group.add(this.shadow);

    this.base = { ...POSES.stand, ...(POSES[this.kind + 'Stand'] || {}) };
    this.cur = { ...this.base };
    this.t = Math.random() * 100; this.phase = 0; this.speed = 0; this.heading = 0; this.wantHeading = 0; this.side = 1;
    this.action = 'stand'; this.actionT = 0; this.blinkT = 2; this.blink = 0; this.look = null; this.gaze = V(1, 0, 0);
    this.lookW = 0; this.lookYaw = 0; this.lookPitch = 0; this.earV = 0; this.earA = 0; this.happy = 0; this.lastY = 0;
    this.update(0.001);
  }

  // ---------------------------------------------------------------- building
  setQuality(q) {
    const n = Math.max(6, Math.round(this.sp.layers * q));
    this.geos.forEach((g) => { g.instanceCount = n; }); this.fur.uniforms.uLayers.value = n;
  }

  setCoat(coat) {
    const c = this.sp.coats[coat]; this.coat = coat;
    const brush = this.sp.brush(coat);
    this.geos.forEach((g) => paint(g, brush));
    this.fur.uniforms.uStripe.value.set(c.stripe || '#000'); this.fur.uniforms.uGloss.value = c.gloss;
    for (const m of this.lidMats) m.uniforms.uCol.value.set(c.lid || c.base);
    this.noseMat.uniforms.uCol.value.set(c.nose || this.sp.nose.color);
    this.collarMat.uniforms.uCol.value.set(c.collar);
    for (const e of this.eyes) { e.ball.material.uniforms.uIris.value.set(c.iris || this.sp.eye.iris); e.ball.material.uniforms.uIris2.value.set(c.iris2 || this.sp.eye.iris2); }
  }

  /** Attaches an object to a bone, given its place in the sculpting pose. */
  attach(bone, obj) { obj.position.sub(this.J[bone]); this.bone[bone].add(obj); return obj; }

  addFace() {
    const { eye, nose } = this.sp, dog = this.kind === 'dog', F = this.A.headField;
    this.eyes = []; this.lidMats = [];
    for (const s of [1, -1]) {
      const g = new THREE.Group(); g.position.set(eye.at[0], eye.at[1], eye.at[2] * s);
      g.quaternion.setFromUnitVectors(Z, V(eye.dir[0], eye.dir[1], eye.dir[2] * s).normalize());
      g.rotation.setFromQuaternion(g.quaternion);
      const f = V(eye.dir[0], eye.dir[1], eye.dir[2] * s).normalize(), r = V().crossVectors(Y, f).normalize();
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, V().crossVectors(f, r), f));
      const ball = new THREE.Mesh(new THREE.SphereGeometry(eye.r, 32, 24), eyeMaterial(eye));
      const lm = plainMaterial('#333', { gloss: 0.1, side: THREE.DoubleSide }); this.lidMats.push(lm);
      const dome = new THREE.SphereGeometry(eye.r * 1.07, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
      const up = new THREE.Mesh(dome, lm), low = new THREE.Mesh(dome, lm); low.scale.y = -1;
      const lash = new THREE.Mesh(new THREE.TorusGeometry(eye.r * 1.07, eye.r * 0.045, 6, 40), this.inkMat || (this.inkMat = plainMaterial('#120c0a', { gloss: 0.1 })));
      lash.rotation.x = Math.PI / 2; up.add(lash); g.add(ball, up, low); this.attach('head', g);
      this.eyes.push({ g, ball, up, low, inv: g.quaternion.clone().invert() });
    }
    // nose: a rounded triangle with nostrils
    this.noseMat = plainMaterial(nose.color, { gloss: dog ? 0.75 : 0.3, sharp: dog ? 50 : 24 });
    const ng = new THREE.SphereGeometry(1, 28, 20), P = ng.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i), z = P.getZ(i), x = P.getX(i);
      const w = 0.72 + 0.34 * smoothstep(y, -0.9, 0.5);
      const hole = Math.exp(-(((Math.abs(z) - 0.46) / 0.17) ** 2) - (((y + 0.12) / 0.2) ** 2)) * (x > 0 ? 0.42 : 0);
      const groove = Math.exp(-((z / 0.09) ** 2)) * (y < 0.1 && x > 0 ? 0.14 : 0);
      P.setXYZ(i, x * (1 - hole - groove), y, z * w);
    }
    ng.scale(...nose.r); ng.computeVertexNormals();
    const n = new THREE.Mesh(ng, this.noseMat); n.position.set(...nose.at); n.rotation.z = dog ? 0.18 : -0.1; this.attach('head', n);
    // mouth line, drawn right on the skin
    const ink = plainMaterial(dog ? '#120d0b' : '#5b3229', { gloss: 0 });
    const line = (pts, r) => {
      const c = new THREE.CatmullRomCurve3(pts.map((p) => F.project(V(...p), dog ? 0.003 : 0.0032)));
      return this.attach('head', new THREE.Mesh(new THREE.TubeGeometry(c, 20, r, 5), ink));
    };
    const [nx, ny] = nose.at, m = this.sp.mouthY;
    if (dog) {
      line([[nx + 0.01, ny - 0.02, 0], [nx + 0.01, ny - 0.035, 0], [nx, m + 0.01, 0]], 0.0022);
      for (const s of [1, -1]) line([[nx, m + 0.01, 0.002 * s], [nx - 0.012, m - 0.004, 0.025 * s], [nx - 0.05, m - 0.012, 0.05 * s], [nx - 0.1, m - 0.004, 0.065 * s], [nx - 0.145, m + 0.012, 0.08 * s]], 0.0019);
    } else {
      line([[nx + 0.01, ny - 0.005, 0], [nx + 0.01, m + 0.01, 0], [nx + 0.005, m + 0.003, 0]], 0.0011);
      for (const s of [1, -1]) line([[nx + 0.005, m + 0.003, 0], [nx, m - 0.006, 0.012 * s], [nx - 0.02, m - 0.003, 0.03 * s], [nx - 0.035, m + 0.004, 0.042 * s]], 0.0011);
      const wm = new THREE.MeshBasicMaterial({ color: '#fff6e8', transparent: true, opacity: 0.75 });
      for (const s of [1, -1]) for (let i = 0; i < 4; i++) {
        const a = F.project(V(0.436, 0.494 - (i % 2) * 0.01, (0.024 + i * 0.003) * s), -0.001);
        const e = V(a.x + 0.012 - i * 0.022, a.y + 0.012 - i * 0.013, a.z + (0.1 - i * 0.006) * s), mid = a.clone().lerp(e, 0.5).add(V(0.008, 0.007, 0));
        const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, mid, e]), 10, 0.0009, 4); this.attach('head', new THREE.Mesh(g, wm));
      }
    }
    if (dog) { // open mouth and tongue
      const inside = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), plainMaterial('#4a1418', { gloss: 0.2 }));
      inside.scale.set(0.085, 0.012, 0.03); inside.position.set(0.7, 0.822, 0); this.attach('jaw', inside);
      this.tongueMat = plainMaterial('#e0667a', { gloss: 0.35, sharp: 30 });
      const tg = new THREE.SphereGeometry(1, 24, 16), T = tg.attributes.position;
      for (let i = 0; i < T.count; i++) {
        const x = T.getX(i), u = (x + 1) / 2, y = T.getY(i), z = T.getZ(i), over = Math.max(0, u - 0.62);
        T.setXYZ(i, 0.69 + u * 0.1 - over * over * 0.05, 0.829 + y * 0.0065 - Math.exp(-((z / 0.25) ** 2)) * 0.004 * (y > 0 ? 1 : 0) - over * over * 0.3, z * (0.021 + 0.006 * Math.sin(u * 2.6)));
      }
      tg.computeVertexNormals();
      this.tongue = this.attach('jaw', new THREE.Mesh(tg, this.tongueMat));
    }
  }

  addCollar() {
    const c = this.sp.collar, s = c.r / 0.116;
    this.collarMat = plainMaterial('#d33', { gloss: 0.18, sharp: 20 });
    const g = new THREE.Group(); g.position.set(...c.a);
    g.quaternion.setFromUnitVectors(Z, V(...c.dir).normalize());
    const band = new THREE.TorusGeometry(c.r, 0.011 * s, 10, 48); band.scale(1, 1, 1.7);
    g.add(new THREE.Mesh(band, this.collarMat)); this.attach(c.bone, g);
    const gold = plainMaterial('#e3a93a', { gloss: 0.9, sharp: 30 });
    this.tagPivot = new THREE.Group();
    const front = V(c.dir[1], -c.dir[0], 0).normalize().multiplyScalar(c.r + 0.008 * s).add(V(...c.a));
    this.tagPivot.position.copy(front);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.009 * s, 0.0022 * s, 6, 16), gold);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.023 * s, 0.023 * s, 0.006 * s, 28), gold);
    disc.rotation.z = Math.PI / 2; disc.position.y = -0.03 * s; ring.position.y = -0.004 * s;
    this.tagPivot.add(ring, disc); this.attach(c.bone, this.tagPivot);
  }

  // ---------------------------------------------------------------- control
  /** Starts an action such as 'sit', 'sleep', 'play'. See poses.js. */
  do(action) {
    if (action === this.action) return;
    this.action = action; this.actionT = 0;
    this.side = Math.cos(this.wantHeading) >= 0 ? 1 : -1;
  }

  /** dir: 1 = right, -1 = left. amount: units per second. */
  move(dir, amount) { this.wantSpeed = amount; if (dir) this.wantHeading = dir > 0 ? 0 : Math.PI; }

  // ---------------------------------------------------------------- animation
  update(dt) {
    dt = Math.min(Math.max(dt, 1e-4), 0.05); this.t += dt; this.actionT += dt;
    const t = this.t, c = this.cur, dog = this.kind === 'dog', J = this.J;
    this.speed += ((this.wantSpeed || 0) - this.speed) * (1 - Math.exp(-dt * 5));
    // turn towards the wanted heading, always swinging past the viewer
    let dh = this.wantHeading - this.heading;
    this.heading += dh * (1 - Math.exp(-dt * 7)); this.group.rotation.y = -this.heading + (this.viewYaw || 0);

    // 1. glide towards the pose of the current action
    const act = ACTIONS[this.kind][this.action] || ACTIONS[this.kind].stand;
    const want = { ...this.base, ...(POSES[act.pose] || {}) };
    const live = act.live ? act.live(this.actionT, t, this) : null;
    const rate = act.rate || 5;
    for (const k in this.base) c[k] += (want[k] - c[k]) * (1 - Math.exp(-dt * rate));
    const p = { ...c }; if (live) for (const k in live) p[k] = (p[k] || 0) + live[k] * smoothstep(this.actionT, 0.15, 0.7);
    const S = this.side; for (const k of ['cy', 'py', 'ny', 'hy', 'hr', 'ty', 'roll']) p[k] *= S;

    // 2. walking and running
    const v = this.speed, run = smoothstep(v, dog ? 1.1 : 0.95, dog ? 1.7 : 1.5), mv = smoothstep(v, 0.03, 0.25);
    const size = dog ? 1 : 0.62, T = lerp(lerp(0.95, 0.62, smoothstep(v, 0.2, 1.1)), 0.4, run) * (dog ? 1 : 0.85);
    this.phase = (this.phase + dt / T) % 1; const ph = this.phase, w = ph * Math.PI * 2;
    const duty = lerp(0.62, 0.34, run), walkOff = [0.25, 0.75, 0, 0.5], runOff = [0.5, 0.6, 0, 0.09];
    const legs = LEGS.map((n, i) => {
      const u = (ph + lerp(walkOff[i], runOff[i], run)) % 1, st = v * T * duty, stance = u < duty;
      const q = stance ? u / duty : (u - duty) / (1 - duty), e = q * q * (3 - 2 * q);
      return { x: (stance ? 0.5 - q : -0.5 + e) * st * mv, y: stance ? 0 : Math.sin(q * Math.PI) * lerp(0.075, 0.13, run) * size * mv, bend: stance ? Math.max(0, q - 0.65) * 1.5 * mv : Math.sin(Math.min(1, q * 1.25) * Math.PI) * mv * (i < 2 ? 1.35 : 0.75) };
    });
    p.y += mv * size * (Math.sin(w * 2) * 0.008 * (1 - run) + (Math.sin(w + 0.6) * 0.04 + 0.005) * run);
    const flex = Math.sin(w - 0.4) * run * mv;
    p.rp += flex * 0.17; p.cp -= flex * 0.13; p.np += -run * 0.22 * mv + mv * 0.03 * Math.sin(w * 2 + 1); p.hp += mv * -0.02 * Math.sin(w * 2) + flex * 0.05;
    p.py += Math.sin(w) * 0.05 * mv * (1 - run); p.cy -= Math.sin(w) * 0.05 * mv * (1 - run); p.roll += Math.sin(w) * 0.03 * mv * (1 - run);

    // 3. breathing, tail, head following, blinking
    const asleep = act.eyes === 0, br = Math.sin(t * (asleep ? 1.5 : lerp(2.6, 7, Math.min(1, p.jaw * 2.4)))) * (asleep ? 1.4 : 0.8);
    p.jaw += dog ? Math.max(0, br) * 0.05 * Math.min(1, p.jaw * 4) : 0;
    const wag = dog ? (act.wag ?? 0.35) + this.happy * 0.8 + mv * 0.25 : (act.wag ?? 0.16);
    const wagSpeed = dog ? 9 + wag * 5 : 1.5 + (act.tailSpeed || 0);
    if (this.look && !asleep && act.look !== 0) {
      const l = this.body.worldToLocal(this.look.clone()).sub(this.bone.head.position);
      const yaw = Math.atan2(-l.z, Math.max(l.x, -0.3)), pit = Math.atan2(l.y, Math.hypot(l.x, l.z));
      const k = 1 - Math.exp(-dt * 6);
      this.lookYaw += (clamp(yaw, -1.05, 1.05) - this.lookYaw) * k; this.lookPitch += (clamp(pit, -0.5, 0.75) - this.lookPitch) * k; this.lookW += (1 - this.lookW) * k;
    } else this.lookW *= Math.exp(-dt * 5);
    const lw = this.lookW * (act.look ?? 1);
    p.ny += this.lookYaw * lw * 0.4; p.hy += this.lookYaw * lw * 0.85; p.hp += (this.lookPitch - p.hp * 0.6) * lw * 0.75; p.np += this.lookPitch * lw * 0.18;

    this.blinkT -= dt; if (this.blinkT < 0) { this.blink = 1; this.blinkT = 1.6 + Math.random() * 4; }
    this.blink = Math.max(0, this.blink - dt * 7);
    const open = clamp((act.eyes ?? 1) * 1, 0, 1); this.open = lerp(this.open ?? 1, open, 1 - Math.exp(-dt * 5));
    const lid = this.open * (1 - Math.sin(Math.min(1, this.blink) * Math.PI)) * (1 - 0.3 * this.happy);

    // 4. solve the skeleton
    const B = this.bone, Q = this.Q || (this.Q = {}), pos = (n, q, parent, pq) => B[n].position.copy(J[n]).sub(J[parent]).applyQuaternion(pq).add(B[parent].position);
    const set = (n, yaw, pitch, roll) => { Q[n] = turn(yaw, pitch, roll, Q[n]); B[n].quaternion.copy(Q[n]); };
    B.pelvis.position.copy(J.pelvis).add(V(p.x, p.y, 0));
    set('pelvis', p.py, p.rp, p.roll);
    ['spine1', 'spine2', 'chest'].forEach((n, i) => { const k = (i + 1) / 3, par = SPINE[i]; pos(n, 0, par, Q[par]); set(n, lerp(p.py, p.cy, k), lerp(p.rp, p.cp, k) + p.arch * Math.sin(k * Math.PI), p.roll); });
    pos('neck', 0, 'chest', Q.chest); set('neck', p.ny, p.np, p.roll * 0.5);
    pos('head', 0, 'neck', Q.neck); set('head', p.hy, p.hp, p.hr);
    B.chest.scale.set(1, 1 + br * 0.008, 1 + br * 0.012); B.spine2.scale.set(1, 1 + br * 0.01, 1 + br * 0.014);
    const hs = this.sp.headScale; B.head.scale.setScalar(hs); B.jaw.scale.setScalar(hs);
    const headPos = (n) => B[n].position.copy(J[n]).sub(J.head).multiplyScalar(hs).applyQuaternion(Q.head).add(B.head.position);
    headPos('jaw'); B.jaw.quaternion.copy(Q.head).multiply(qc.setFromAxisAngle(Z, -p.jaw));
    if (this.tongue) { const o = smoothstep(p.jaw, 0.05, 0.22); this.tongue.scale.setScalar(Math.max(0.001, o)); this.tongue.position.x = -J.jaw.x * 1 + (1 - o) * 0.7; this.tongue.position.y = -J.jaw.y + (1 - o) * 0.82; }

    // floppy or pointy ears react to movement
    const hv = (B.head.position.y - this.lastY) / dt; this.lastY = B.head.position.y;
    this.earV += (-this.earA * 160 - this.earV * 9 - clamp(hv, -2, 2) * (dog ? 26 : 3)) * dt; this.earA = clamp(this.earA + this.earV * dt, -0.5, 0.9);
    for (const s of [1, -1]) {
      const n = s > 0 ? 'earL' : 'earR'; headPos(n); B[n].scale.setScalar(hs);
      const tw = dog ? 0 : Math.max(0, Math.sin(t * 0.9 + s * 1.3) - 0.93) * 5 * Math.sin(t * 30);
      B[n].quaternion.copy(Q.head).multiply(qc.setFromEuler(new THREE.Euler(dog ? -s * (0.02 + Math.max(0, this.earA) * 0.9 + p.ear * 0.5) : -s * p.ear * 0.5, s * (dog ? 0 : -p.ear * 0.7 + tw), dog ? p.ear * 0.25 : p.ear * 0.55)));
    }
    TAIL.forEach((n, i) => {
      const par = i ? TAIL[i - 1] : 'pelvis'; pos(n, 0, par, Q[par]);
      const sway = Math.sin(t * wagSpeed - i * (dog ? 0.5 : 0.8)) * wag * (dog ? (i ? 0.16 : 0.5) : 0.16 + i * 0.05) + p.ty * (i ? 1 : 0.6);
      const curl = p.tc * (i / 4) + (dog ? 0 : Math.sin(t * 1.1 - i * 0.7) * wag * 0.4);
      Q[n] = (Q[n] || new THREE.Quaternion()).copy(Q[par]).multiply(turn(sway, -(i ? curl : p.tp), 0, qc)); B[n].quaternion.copy(Q[n]);
    });
    // legs: place the paw, then find where the knee or elbow must go
    LEGS.forEach((L, i) => {
      const front = i < 2, s = i % 2 ? -1 : 1, f = L[0], q = i % 2 ? 'R' : 'L', g = legs[i];
      const [up, lo, pa, to] = ['Up', 'Lo', 'Pa', 'To'].map((m) => f + m + q), par = front ? 'chest' : 'pelvis';
      pos(up, 0, par, Q[par]);
      const near = s === S; // the leg closest to the viewer
      const paw = V(J[to].x + p[f + 'x'] + (near ? p[f + 'dx'] : -p[f + 'dx']) + g.x, J[to].y + p[front ? 'fy' : 'hy2'] + (near ? p[f + 'ly'] : 0) + g.y, J[to].z * p[f + 'w'] + p[f + 'sz'] * S);
      if (near) paw.x += p[f + 'lx'];
      const ang = p[f + 'pa'] + (near ? p[f + 'la'] : 0) - g.bend * (front ? 1 : 0.8);
      const wrist = J[pa].clone().sub(J[to]).applyAxisAngle(Z, ang).add(paw);
      const H = B[up].position, l1 = J[up].distanceTo(J[lo]), l2 = J[lo].distanceTo(J[pa]);
      const D = wrist.clone().sub(H); let d = D.length(); const mx = (l1 + l2) * 0.997;
      if (d > mx) { D.multiplyScalar(mx / d); wrist.copy(H).add(D); d = mx; paw.copy(wrist).sub(J[pa].clone().sub(J[to]).applyAxisAngle(Z, ang)); }
      d = Math.max(d, Math.abs(l1 - l2) + 0.004); D.normalize();
      const a = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
      const pole = front ? V(-1, -0.35 + p.fel, 0.12 * s) : V(1, 0.4, p.hkz * s); pole.addScaledVector(D, -pole.dot(D)).normalize();
      const knee = H.clone().addScaledVector(D, l1 * a).addScaledVector(pole, l1 * Math.sqrt(1 - a * a));
      knee.y = Math.max(knee.y, dog ? (front ? 0.06 : 0.075) : (front ? 0.04 : 0.05));
      const seg = (n, from, dir, ref) => { const b = qc.set(0, 0, 0, 1).slerp(Q[par], ref); const bd = dir.clone().normalize().applyQuaternion(b); B[n].quaternion.setFromUnitVectors(bd, from).multiply(qc); };
      B[lo].position.copy(knee); B[pa].position.copy(wrist); B[to].position.copy(paw);
      seg(up, knee.clone().sub(H).normalize(), J[lo].clone().sub(J[up]), 1);
      seg(lo, wrist.clone().sub(knee).normalize(), J[pa].clone().sub(J[lo]), 0.5);
      seg(pa, paw.clone().sub(wrist).normalize(), J[to].clone().sub(J[pa]), 0);
      B[to].quaternion.setFromAxisAngle(Z, p[f + 'pp'] + (near ? p[f + 'lp'] : 0) - g.bend * 0.9);
    });
    if (this.tagPivot) this.tagPivot.quaternion.copy(Q.neck).invert().multiply(qc.setFromAxisAngle(Z, this.earA * 0.3));

    // 5. eyes
    const target = this.look && !asleep ? this.body.worldToLocal(this.look.clone()).sub(B.head.position).normalize() : V(1, Math.sin(t * 0.37) * 0.12, Math.sin(t * 0.53) * 0.5 * S).applyQuaternion(Q.head).normalize();
    this.gaze.lerp(target, 1 - Math.exp(-dt * 12)).normalize();
    for (const e of this.eyes) {
      const g = this.gaze.clone().applyQuaternion(qc.copy(Q.head).invert()).applyQuaternion(e.inv);
      g.z = Math.max(g.z, 0.1); const o = Math.hypot(g.x, g.y), m = 0.34; if (o > m) { g.x *= m / o; g.y *= m / o; } g.z = Math.sqrt(1 - g.x * g.x - g.y * g.y);
      e.ball.material.uniforms.uGaze.value.copy(g); e.ball.material.uniforms.uPupil.value = act.pupil ?? (0.42 + this.happy * 0.4);
      const o2 = lid * (act.squint ?? 1); e.up.rotation.x = lerp(0.42, dog ? -1.32 : -1.5, o2); e.low.rotation.x = lerp(0.42, dog ? 1.25 : 1.4, o2);
    }
    this.happy = Math.max(0, this.happy - dt * 0.25);

    // 6. shadow
    const mid = B.spine2.position, long = dog ? 1.35 : 0.95; this.shadow.position.set((mid.x + B.pelvis.position.x) / 2 + 0.05, 0.002 - this.body.position.y * 0, mid.z * 0.5);
    this.shadow.scale.set(long * (asleep && !dog ? 0.8 : 1), dog ? 0.62 : 0.5, 1);
    this.shadow.material.uniforms.uA.value = 0.5 * clamp(1 - this.body.position.y * 1.2, 0.1, 1);
    this.fur.uniforms.uMotion.value.set(-Math.min(0.5, v * 0.18), 0, 0);
  }

  /** Where the pet's head is on the stage (for hearts, name tags, petting). */
  headPoint(out = V()) { return this.bone.head.getWorldPosition(out); }
}
