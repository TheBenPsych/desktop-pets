// The pets' world: gravity, window tops, toys, bowls, and what each pet decides to do.
// Positions are in screen pixels. y counts upwards from the bottom of the desktop.
import * as THREE from 'three';
import { Pet } from '../engine/pet.js';
import { BREEDS } from '../engine/species.js';
import { makeToy, TOYS } from '../engine/toys.js';
import { shadowMaterial } from '../engine/materials.js';

const G = 2400, SIZES = { small: 95, medium: 130, large: 175 };
const rnd = (a, b) => a + Math.random() * (b - a);
const { clamp } = THREE.MathUtils;
const TILT = 0.13;

// How each kind of pet likes to spend its day: [activity, how often]
const DAY = {
  dog: [['walk', 4], ['run', 3], ['sit', 3], ['lie', 2], ['play', 2], ['chase', 3], ['toy', 4], ['climb', 0.7], ['friend', 1.5], ['sleep', 1.5]],
  cat: [['walk', 3], ['sit', 3], ['lie', 2.5], ['groom', 2.5], ['stretch', 1.2], ['play', 1.2], ['chase', 1.8], ['toy', 2.5], ['climb', 3], ['run', 0.6], ['sleep', 4]],
};

export class World {
  constructor(data) {
    this.scene = new THREE.Scene(); this.pets = []; this.toys = []; this.cursor = { x: -1e4, y: 0, speed: 0, still: 99 };
    this.w = 1; this.h = 1; this.outer = []; this.sharp = 1.5; this.quality = 1; this.setLedges([]); this.configure(data);
  }

  configure(d) {
    this.data = d; this.S = SIZES[d.size] || 130; this.chase = d.chase;
    d.pets.forEach((c) => {
      let p = this.pets.find((q) => q.breed === c.breed);
      if (!c.on) { if (p) { this.scene.remove(p.holder); this.pets.splice(this.pets.indexOf(p), 1); } return; }
      if (!p) p = this.addPet(c); else if (p.coat !== c.coat) p.setCoat(c.coat);
      p.name = c.name; p.showName = 4; p.holder.scale.setScalar(this.S);
    });
    this.toys.forEach((t) => t.obj.scale.setScalar(this.S)); this.setSharpness(this.sharp);
  }

  addPet(c) {
    const p = new Pet({ breed: c.breed, coat: c.coat, quality: this.quality }), i = this.pets.length;
    Object.assign(p, { isPet: true, title: BREEDS[c.breed].title, x: rnd(0.2, 0.8) * this.w, y: this.h + 80 + i * 160, vx: 0, vy: 0, on: null, goal: null, left: 0, energy: rnd(0.6, 1), dir: Math.random() < 0.5 ? 1 : -1, z: i * 500 });
    p.holder = new THREE.Group(); p.holder.rotation.x = TILT; p.holder.add(p.group); this.scene.add(p.holder); this.pets.push(p); p.do('held'); return p;
  }

  resize(w, h) {
    const first = this.w === 1; this.w = w; this.h = h; this.ledges[0].x2 = w;
    for (const p of this.pets) if (first) { p.x = rnd(0.15, 0.85) * w; p.y = h + p.y % 400; } else p.x = clamp(p.x, 40, w - 40);
  }
  setSharpness(pr) { this.sharp = pr; for (const p of this.pets) p.fur.uniforms.uDensity.value = Math.min(p.sp.density, (this.S * pr) / 1.25); }
  setQuality(q) { this.quality = q; this.pets.forEach((p) => p.setQuality(q)); }

  /** list: window tops as {id, x1, x2, y} with y measured from the top of the desktop. */
  setLedges(list) {
    const old = new Map((this.ledges || []).map((l) => [l.id, l]));
    const floor = old.get('floor') || { id: 'floor', x1: 0, x2: this.w, up: 0 };
    this.ledges = [floor, ...list.map((l) => ({ ...l, up: this.h - l.y }))];
    for (const b of [...this.pets, ...this.toys]) { // ride along when a window is moved
      if (!b.on || b.on === floor || b.held) continue;
      const was = old.get(b.on.id), now = this.ledges.find((l) => l.id === b.on.id);
      if (!was || !now || Math.abs(now.up - was.up) > 260) { this.drop(b); continue; }
      b.x += now.left - was.left; b.y = now.up; b.on = now; if (b.x < now.x1 - 8 || b.x > now.x2 + 8) this.drop(b);
    }
  }

  drop(b) { b.on = null; b.vy = 0; if (b.isPet) { b.goal = null; b.do('jump'); } }
  quiet() { return this.pets.every((p) => p.action === 'sleep' && p.actionT > 4) && !this.toys.some((t) => !t.on); }
  headOnScreen(p) { const v = p.headPoint(); return { x: v.x, y: this.h - v.y }; }

  // ------------------------------------------------------------ things you can do
  cursorMoved(x, y) {
    const c = this.cursor, d = Math.hypot(x - c.x, y - c.y); if (d > 3) c.still = 0;
    c.travel = (c.travel || 0) + Math.min(d, 400); c.x = x; c.y = y;
  }

  hit(x, y) {
    const Y = this.h - y, v = new THREE.Vector3();
    for (const t of this.toys) if (t.kind !== 'bowl' && !t.mouth && Math.hypot(t.x - x, t.y + t.r - Y) < Math.max(16, t.r * 1.25)) return t;
    let best = null, bd = 1;
    for (const p of this.pets) for (const [b, r] of [['head', 0.17], ['neck', 0.15], ['chest', 0.19], ['spine1', 0.17], ['pelvis', 0.17]]) {
      p.bone[b].getWorldPosition(v); const k = Math.hypot(v.x - x, v.y - Y) / (r * this.S * (p.kind === 'dog' ? 1 : 0.75)); if (k < bd) { bd = k; best = p; }
    }
    return best;
  }

  love(p) {
    if (p.held || !p.on) return; p.happy = 1; p.energy = Math.min(1, p.energy + 0.1); this.release(p);
    if (p.action === 'sleep') { this.act(p, p.kind === 'cat' ? 'stretch' : 'sit', 2.4); } else { this.act(p, 'love', 3); }
    p.faceViewer = 3; for (let i = 0; i < 4; i++) setTimeout(() => this.onHeart?.(p), i * 230);
  }
  poke(t) { t.vx = rnd(-200, 200); t.vy = 520; t.on = null; t.fresh = 6; }
  pickUp(b) { b.held = true; b.on = null; b.trail = []; b.goal = null; if (b.isPet) { this.release(b); b.do('held'); b.move(0, 0); } else { for (const p of this.pets) if (p.carry === b) p.carry = null; b.mouth = null; } }
  dragTo(b, x, y) {
    b.x = clamp(x, 0, this.w); b.y = this.h - y - (b.isPet ? (b.kind === 'dog' ? 0.62 : 0.42) * this.S : b.r);
    b.trail.push([performance.now(), b.x, b.y]); if (b.trail.length > 6) b.trail.shift();
  }
  letGo(b) {
    b.held = false; const [a, z] = [b.trail[0], b.trail.at(-1)], old = !z || performance.now() - z[0] > 90, dt = z ? Math.max(0.016, (z[0] - a[0]) / 1000) : 1;
    b.vx = old ? 0 : clamp((z[1] - a[1]) / dt, -1900, 1900) * (b.isPet ? 0.45 : 0.9); b.vy = old ? 0 : clamp((z[2] - a[2]) / dt, -1500, 1700) * (b.isPet ? 0.45 : 0.9);
    if (!b.isPet) { b.fresh = 9; this.excite(b); }
  }
  toss(kind, p) { const t = this.addToy(kind, p.x - p.dir * 40, p.y + this.S * 1.3); t.vx = p.dir * rnd(420, 760); t.vy = 560; t.fresh = 9; this.release(p); p.goal = { type: 'fetch', toy: t, time: 16 }; return t; }
  excite(t) { for (const p of this.pets) if (TOYS[t.kind]?.likes.includes(p.kind) && !p.held && p.on && p.energy > 0.12 && !(p.goal?.type === 'eat') && p.goal?.type !== 'fetch') { this.release(p); p.goal = { type: 'fetch', toy: t, time: 16 }; } }
  addToy(kind, x, y, option) {
    const same = this.toys.filter((t) => t.kind === kind); if (same.length > 1 && kind !== 'bowl') this.removeToy(same[0]);
    const obj = makeToy(kind, option), shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMaterial()), r = (TOYS[kind]?.r ?? 0) * this.S;
    const t = { kind, obj, shadow, r, x, y, vx: 0, vy: 0, spin: 0, a: 0, on: null, age: 0, fresh: 0, food: 1 }; obj.scale.setScalar(this.S); shadow.rotation.x = -Math.PI / 2 + TILT + 0.25; shadow.renderOrder = -1;
    this.scene.add(obj, shadow); this.toys.push(t); return t;
  }
  removeToy(t) { this.scene.remove(t.obj, t.shadow); this.toys = this.toys.filter((o) => o !== t); for (const p of this.pets) { if (p.carry === t) p.carry = null; if (p.goal?.toy === t) p.goal = null; } }
  feed(p) {
    if (!p.on || p.held) return; this.release(p); const L = p.on, d = p.x + p.dir * 1.1 * this.S > L.x2 - 30 || p.x + p.dir * 1.1 * this.S < L.x1 + 30 ? -p.dir : p.dir;
    const t = this.addToy('bowl', clamp(p.x + d * this.S * 1.15, L.x1 + 20, L.x2 - 20), p.y + 160, p.kind); t.owner = p; p.goal = { type: 'eat', toy: t, time: 22 };
  }
  nap(p) { if (p.held || !p.on) return; this.release(p); this.act(p, 'sleep', rnd(25, 45)); }
  zoom(p) { this.release(p); p.goal = { type: 'zoom', laps: 5, time: 9 }; }
  climb(p) { this.release(p); return this.startClimb(p); }
  pause(p, v) { p.paused = v; if (v && p.on) { p.goal = null; p.do(p.action === 'sleep' ? 'sleep' : 'sit'); p.move(0, 0); p.left = 1; } }
  command(c) {
    if (c === 'tidy') [...this.toys].forEach((t) => this.removeToy(t));
    for (const p of this.pets) { if (!p.on) continue; if (c === 'nap') this.nap(p); if (c === 'feed') this.feed(p); if (c === 'come') { this.release(p); p.goal = { type: 'come', time: 9 }; } }
  }
  release(p) { if (p.carry) { const t = p.carry; p.carry = null; t.mouth = null; t.on = null; t.vx = p.dir * 60; t.vy = 60; } p.goal = null; p.chewing = null; }

  // ------------------------------------------------------------ deciding
  act(p, action, secs) { p.goal = null; p.do(action); p.move(0, 0); p.left = secs; }

  decide(p) {
    const tired = 1 - p.energy, L = p.on, near = this.toys.filter((t) => TOYS[t.kind]?.likes.includes(p.kind) && t.on === L && !t.mouth);
    const list = DAY[p.kind].map(([k, w]) => {
      if (k === 'sleep') w *= 0.2 + tired * tired * 6; if (k === 'run' || k === 'play') w *= p.energy * 1.4;
      if (k === 'toy') w = near.length ? w * 1.6 * p.energy : 0; if (k === 'chase') w = this.chase && this.cursor.still < 6 ? w * p.energy : 0;
      if (k === 'climb' && (this.ledges.length < 2 || L !== this.ledges[0])) w = L !== this.ledges[0] ? w * 0.35 : 0; if (k === 'friend' && this.pets.length < 2) w = 0;
      return [k, k === p.lastPick ? w * 0.3 : w];
    });
    let r = Math.random() * list.reduce((a, b) => a + b[1], 0), pick = 'sit'; for (const [k, w] of list) if ((r -= w) <= 0) { pick = k; break; }
    p.lastPick = pick; const cat = p.kind === 'cat';
    if (pick === 'walk' || pick === 'run') p.goal = { type: 'go', x: this.spot(p), run: pick === 'run', time: 14 };
    else if (pick === 'chase') p.goal = { type: 'chase', time: rnd(5, 9), wait: cat ? 1.5 : 0 };
    else if (pick === 'toy') p.goal = { type: 'fetch', toy: near[0], time: 14 };
    else if (pick === 'friend') { const o = this.pets.find((q) => q !== p && q.on === L); if (o) p.goal = { type: 'go', x: o.x + (p.x < o.x ? -1 : 1) * this.S * 1.3, run: true, time: 8, then: 'play', face: o }; else this.act(p, 'sit', 3); }
    else if (pick === 'climb') { if (L === this.ledges[0]) this.startClimb(p); else p.goal = { type: 'off', dir: p.x - L.x1 < L.x2 - p.x ? -1 : 1, time: 12 }; }
    else this.act(p, pick, { sit: rnd(3, 8), lie: rnd(6, 14), sleep: rnd(20, 55), groom: rnd(5, 9), stretch: 2.8, play: rnd(4, 7) }[pick]);
  }

  /** A place to walk to that is not on top of a friend. */
  spot(p) {
    const L = p.on, m = Math.min(this.S * 0.7, (L.x2 - L.x1) * 0.3); let x = 0;
    for (let i = 0; i < 8; i++) { x = rnd(L.x1 + m, L.x2 - m); if (Math.abs(x - p.x) > 90 && !this.pets.some((q) => q !== p && q.on === L && Math.abs(q.x - x) < this.S * 1.1)) break; }
    return x;
  }

  startClimb(p) {
    if (!p.on) return false; const reach = p.kind === 'cat' ? 900 : 460;
    const opts = this.ledges.filter((l) => l !== p.on && l.up - p.y > 40 && l.up - p.y < reach && l.up + this.S < this.h + 20 && l.x2 - l.x1 > this.S);
    if (!opts.length) { this.act(p, 'sit', 3); return false; }
    const L = opts[Math.floor(Math.random() * opts.length)], m = Math.min(this.S * 0.55, (L.x2 - L.x1) / 3), tx = clamp(rnd(L.x1 + m, L.x2 - m), 40, this.w - 40), side = tx > p.x ? -1 : 1;
    p.goal = { type: 'climb', ledge: L.id, tx, x: clamp(tx + side * rnd(90, 190), p.on.x1 + 30, p.on.x2 - 30), time: 16 }; return true;
  }

  // ------------------------------------------------------------ every frame
  /** Walks or runs towards x. Returns true once there. */
  go(p, x, run, stop = 10) {
    const L = p.on, tx = clamp(x, L.x1 + 6, L.x2 - 6), d = tx - p.x, dog = p.kind === 'dog';
    if (Math.abs(d) < stop) { p.move(0, 0); return true; }
    p.dir = Math.sign(d); const top = run ? (dog ? 3.1 : 2.6) : (dog ? 0.75 : 0.55); p.do(p.carry ? 'carry' : 'stand'); p.move(p.dir, Math.min(top, 0.45 + Math.abs(d) / this.S * (run ? 2.4 : 3)));
    return false;
  }

  think(p, dt) {
    const g = p.goal, dog = p.kind === 'dog', S = this.S, c = this.cursor;
    if (!g) { p.left -= dt; if (p.left <= 0 && !p.paused) this.decide(p); return; }
    if ((g.time -= dt) < 0) { this.release(p); this.act(p, 'sit', 2); return; }
    const mouth = (dog ? 0.52 : 0.36) * S;
    switch (g.type) {
      case 'go': if (this.go(p, g.x, g.run)) { if (g.face) { p.dir = Math.sign(g.face.x - p.x) || 1; p.move(p.dir, 0); } this.act(p, g.then || (Math.random() < 0.5 ? 'sit' : 'stand'), g.then ? 5 : rnd(2, 5)); } break;
      case 'zoom': if (g.x === undefined || this.go(p, g.x, true, 40)) { if (!g.laps--) return this.act(p, 'play', 3); const far = p.x < (p.on.x1 + p.on.x2) / 2 ? 1 : -1; g.x = clamp(p.x + far * rnd(350, 800), p.on.x1 + 60, p.on.x2 - 60); } break;
      case 'come': case 'chase': {
        if (g.wait > 0) { g.wait -= dt; p.do('play'); p.dir = Math.sign(c.x - p.x) || 1; p.move(p.dir, 0); break; }
        if (this.go(p, c.x - Math.sign(c.x - p.x) * mouth * 0.8, true, 22)) { if (g.type === 'come') return this.act(p, 'sit', 6); p.do(this.h - c.y - p.y < S * 1.2 ? 'play' : 'sit'); if (c.still > 1.5) g.time -= dt * 3; }
        break; }
      case 'off': if (this.go(p, g.dir > 0 ? p.on.x2 : p.on.x1, false, 8)) { p.vx = g.dir * 170; p.vy = 330; p.x += g.dir * 14; p.on = null; p.goal = null; p.do('jump'); } break;
      case 'climb': {
        const L = this.ledges.find((l) => l.id === g.ledge); if (!L) { p.goal = null; p.left = 1; break; }
        if (!g.set) { g.set = this.go(p, g.x, true, 14); break; }
        if ((g.crouch = (g.crouch || 0) + dt) < 0.55) { p.do('play'); p.dir = Math.sign(g.tx - p.x) || 1; p.move(p.dir, 0); break; }
        const up = L.up - p.y + 36; p.vy = Math.sqrt(2 * G * up); const time = p.vy / G + Math.sqrt((2 * 36) / G); p.vx = (g.tx - p.x) / time; p.on = null; p.aim = L.id; p.goal = null; p.do('jump'); p.after = Math.random() < 0.65 ? 'sleep' : 'sit'; break; }
      case 'fetch': {
        const t = g.toy; if (!this.toys.includes(t) || (t.mouth && t.mouth !== p)) { p.goal = null; p.left = 0.5; break; }
        if (g.enjoy) { t.x = p.x + p.dir * mouth * (dog ? 0.98 : 0.8); t.y = p.y; t.vx = t.vy = 0; p.do('chew'); p.move(0, 0); if ((g.enjoy -= dt) < 0) { t.mouth = null; p.happy = 1; this.act(p, dog ? 'sit' : 'groom', 4); } break; }
        if (p.carry) { if (this.go(p, g.to, true, 24)) { p.carry = null; if (t.kind === 'ball') { t.mouth = null; t.vx = p.dir * 90; t.vy = 120; t.on = null; this.act(p, 'play', 4); } else g.enjoy = rnd(7, 12); } break; }
        if (!t.on && t.y - p.y > S * 0.8) { p.dir = Math.sign(t.x - p.x) || 1; this.go(p, t.x - p.dir * mouth, true, 26); break; }
        if (t.on && t.on !== p.on) { if (t.y < p.y - 20) { p.goal = { type: 'off', dir: t.x < p.x ? -1 : 1, time: 12 }; } else { p.goal = null; p.left = 0.5; } break; }
        const side = Math.sign(t.x - p.x) || 1;
        if (this.go(p, t.x - side * mouth, true, 16)) {
          p.dir = side; p.move(side, 0); p.do('play');
          if (dog) { if ((g.sniff = (g.sniff || 0) + dt) > 0.3) { p.carry = t; t.mouth = p; g.to = clamp(t.kind === 'ball' && c.still < 60 ? c.x : p.x - side * rnd(150, 380), p.on.x1 + S, p.on.x2 - S); g.time = 26; } }
          else if ((g.sniff = (g.sniff || 0) + dt) > 0.75) { g.sniff = 0; g.bats = (g.bats || 0) + 1; if (g.bats > 3 && t.kind === 'mouse') { t.mouth = p; g.enjoy = rnd(7, 12); g.time = 20; } else if (g.bats > 5) this.act(p, 'sit', 4); else { t.vx = side * rnd(220, 520); t.vy = rnd(200, 420); t.on = null; g.time += 2; } }
        }
        break; }
      case 'eat': {
        const t = g.toy; if (!this.toys.includes(t)) { p.goal = null; p.left = 0; break; } if (!t.on) { p.do('sit'); p.move(Math.sign(t.x - p.x), 0); p.dir = Math.sign(t.x - p.x); break; }
        const side = g.side || (g.side = Math.sign(t.x - p.x) || 1), reach = (dog ? 0.7 : 0.49) * S;
        if (g.eat || this.go(p, t.x - side * reach, false, 7)) { g.eat = true; p.dir = side; p.do('eat'); p.move(side, 0); t.food -= dt / 7; if (t.food <= 0) { p.energy = 1; p.happy = 1; t.done = 1.2; this.onHeart?.(p); this.act(p, dog ? 'sit' : 'groom', 5); } }
        break; }
    }
  }

  land(b, before) {
    if (b.vy > 0) return null; let best = null;
    for (const l of this.ledges) if (before >= l.up - 1 && b.y <= l.up && b.x > l.x1 && b.x < l.x2 && (!b.aim || l.id === b.aim || l.id === 'floor') && (!best || l.up > best.up)) best = l;
    return best;
  }

  update(dt) {
    const c = this.cursor, S = this.S; c.still += dt; c.speed += ((c.travel || 0) / dt - c.speed) * 0.1; c.travel = 0;
    for (const p of this.pets) {
      p.showName = Math.max(0, (p.showName || 0) - dt); p.faceViewer = Math.max(0, (p.faceViewer || 0) - dt);
      const busy = p.speed > 1.2 ? 1 / 70 : p.speed > 0.1 ? 1 / 260 : 1 / 600; p.energy = clamp(p.energy + (p.action === 'sleep' ? dt / 45 : -dt * busy), 0, 1);
      if (p.held) p.happy = 0;
      else if (!p.on) {
        const before = p.y; p.vy -= G * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < 30 || p.x > this.w - 30) { p.x = clamp(p.x, 30, this.w - 30); p.vx *= -0.4; }
        if (Math.abs(p.vx) > 20) p.dir = Math.sign(p.vx); p.move(p.dir, 0);
        const L = this.land(p, before);
        if (L) { p.on = L; p.y = L.up; p.squash = Math.min(1, -p.vy / 1300); p.vx = p.vy = 0; const next = p.after && L.id === p.aim ? p.after : 'stand'; p.aim = p.after = null; this.act(p, next, next === 'sleep' ? rnd(25, 60) : rnd(1, 4)); } else if (p.action !== 'held' || p.vy > 0) p.do('jump');
      } else {
        if (c.still < 0.3 && c.speed > 900 && p.action === 'sit' && !p.goal && this.chase && Math.random() < dt * 0.25 && p.energy > 0.3) p.goal = { type: 'chase', time: 6, wait: p.kind === 'cat' ? 1.2 : 0 };
        this.think(p, dt);
        if (p.on) { p.x += p.speed * Math.cos(p.heading) * S * dt; const L = p.on; if (p.goal?.type !== 'off') p.x = clamp(p.x, L.x1, L.x2); p.y = L.up; }
      }
      if (p.action === 'sleep' && (p.snore = (p.snore || 0) + dt) > 3.2) { p.snore = 0; this.onSnore?.(p); }
      // turn a little towards the viewer when resting, so you see the face
      const rest = p.on && p.speed < 0.15 && !['chew', 'eat'].includes(p.action), s = Math.cos(p.heading) >= 0 ? -1 : 1, yaw = rest ? s * (p.faceViewer ? 0.85 : 0.42) : s * 0.12;
      p.viewYaw = (p.viewYaw || 0) + (yaw - (p.viewYaw || 0)) * (1 - Math.exp(-dt * 4));
      const near = c.still < 5 && Math.hypot(c.x - p.x, this.h - c.y - p.y) < 700, watch = p.goal?.toy;
      p.look = watch ? new THREE.Vector3(watch.x, watch.y + watch.r, p.z + S * 0.3) : near ? new THREE.Vector3(c.x, this.h - c.y, p.z + S * 0.9) : null;
      p.squash = Math.max(0, (p.squash || 0) - dt * 4); const q = Math.sin(p.squash * Math.PI) * 0.12;
      p.holder.position.set(p.x, p.y + 3, p.z); p.group.scale.set(1 + q * 0.5, 1 - q, 1 + q * 0.5); p.shadow.visible = !!p.on; p.update(dt); p.holder.updateMatrixWorld(true);
    }
    for (const t of [...this.toys]) {
      t.age += dt; if (t.done && (t.done -= dt) <= 0) { this.removeToy(t); continue; }
      if (t.owner && t.age > 40) { this.removeToy(t); continue; }
      const p = t.mouth;
      if (p && p.carry === t) { const v = p.bone.jaw.localToWorld(new THREE.Vector3(0.15, 0.0, 0)); t.x = v.x; t.y = v.y - t.r; t.on = p.on; t.a = 0; t.z = p.z + (t.kind === 'bear' ? 30 : 0); t.yaw = Math.PI / 2 - p.heading * 0 - 0.5; }
      else if (!t.held && !p) {
        t.yaw = (t.yaw || 0) * (1 - dt * 4);
        if (!t.on) {
          const before = t.y; t.vy -= G * dt; t.x += t.vx * dt; t.y += t.vy * dt; if (t.x < t.r || t.x > this.w - t.r) { t.x = clamp(t.x, t.r, this.w - t.r); t.vx *= -0.6; }
          const L = this.land(t, before); if (L) { t.y = L.up; const k = TOYS[t.kind]?.bounce ?? 0.1; if (-t.vy * k > 90) { t.vy *= -k; t.vx *= 0.8; } else { t.vy = 0; t.on = L; } }
        } else if (Math.abs(t.vx) > 3) { t.vx *= Math.exp(-dt * (t.kind === 'ball' ? 1.1 : 6)); t.x += t.vx * dt; if (t.x < t.r || t.x > this.w - t.r) { t.x = clamp(t.x, t.r, this.w - t.r); t.vx *= -0.6; } if (t.x < t.on.x1 || t.x > t.on.x2) t.on = null; }
        if (t.r) { if (t.kind === 'ball') t.a -= (t.vx * dt) / t.r; else if (!t.on) t.a -= (t.vx * dt) / (t.r * 3); else t.a += (Math.round(t.a / (2 * Math.PI)) * 2 * Math.PI - t.a) * Math.min(1, dt * 10); }
      }
      const z = t.z ?? 300; if (!p) t.z = t.owner ? t.owner.z - 40 : t.kind === 'bowl' ? 100 : 2200; else if (!p.carry) t.z = p.z + 120;
      t.obj.position.set(t.x, t.y + t.r + 3, z); t.obj.rotation.set(t.kind === 'bowl' ? 0.32 : TILT, t.yaw || 0, t.a, 'XYZ');
      if (t.obj.userData.food) { t.obj.userData.food.scale.setScalar(Math.max(0.001, Math.sqrt(Math.max(0, t.food)))); if (t.done) t.obj.scale.setScalar(S * Math.min(1, t.done)); }
      const w = Math.max(t.r * 3.4, t.kind === 'bowl' ? S * 0.36 : 0); t.shadow.visible = !!t.on && !(p && p.carry === t); t.shadow.position.set(t.x, t.y + 3, z - 60); t.shadow.scale.set(w, w * 0.9, 1);
    }
  }
}
