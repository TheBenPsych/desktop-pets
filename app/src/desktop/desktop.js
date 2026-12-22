// The desktop layer: draws the pets, and turns mouse actions into petting, throwing and feeding.
import * as THREE from 'three';
import { World } from './world.js';
import { TOYS } from '../engine/toys.js';

const bridge = window.bridge, menu = document.getElementById('menu');
const HEART = '<svg viewBox="0 0 26 24"><path fill="#ff5a6e" d="M13 23C4 16 0 12 0 7a6.5 6.5 0 0 1 13-2 6.5 6.5 0 0 1 13 2c0 5-4 9-13 16z"/></svg>';
let frames = 0, paused = false, interactive = false, hover = null, grab = null, stroke = 0, lastMove = null, menuPet = null;

const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
gl.setClearColor(0, 0); document.body.prepend(gl.domElement);
const cam = new THREE.OrthographicCamera(0, 1, 1, 0, -4000, 4000);
const data = await bridge.load(), world = new World(data);
world.onHeart = (p) => float(p, 'heart', HEART); world.onSnore = (p) => float(p, 'z', 'z');

let sharp = 1.5;
function resize() {
  const w = innerWidth, h = innerHeight; world.resize(w, h);
  const pr = Math.min(Math.max(devicePixelRatio, sharp), Math.sqrt(7e6 / (w * h)));
  gl.setPixelRatio(pr); gl.setSize(w, h, false); cam.right = w; cam.top = h; cam.updateProjectionMatrix(); world.setSharpness(pr);
}
addEventListener('resize', resize); resize();

function float(p, cls, html) {
  const e = document.createElement('div'), h = world.headOnScreen(p); e.className = cls; e.innerHTML = html;
  e.style.cssText = `left:${h.x}px;top:${h.y - 24}px;--dx:${(Math.random() - 0.3) * 60}px`; document.body.append(e); setTimeout(() => e.remove(), 2800);
}

const tags = new Map();
function drawTags() {
  for (const p of world.pets) {
    let t = tags.get(p); if (!t) { t = document.createElement('div'); t.className = 'tag'; document.body.append(t); tags.set(p, t); }
    if (t.textContent !== p.name) t.textContent = p.name;
    const on = !!p.name && (hover === p || p.showName > 0) && menuPet !== p; t.classList.toggle('on', on);
    if (on) { const h = world.headOnScreen(p); t.style.transform = `translate(${Math.round(h.x)}px,${Math.round(h.y - 62)}px) translateX(-50%)`; }
  }
  for (const [p, t] of tags) if (!world.pets.includes(p)) { t.remove(); tags.delete(p); }
}

// ------------------------------------------------------------ mouse
function setInteractive(v) { if (v !== interactive) { interactive = v; bridge.interactive(v); } document.body.style.cursor = grab ? 'grabbing' : hover ? 'grab' : 'default'; }
addEventListener('mousemove', (e) => {
  const x = e.clientX, y = e.clientY; world.cursorMoved(x, y);
  if (grab) {
    if (!grab.moved && Math.hypot(x - grab.x0, y - grab.y0) > 6) { grab.moved = true; world.pickUp(grab.thing); }
    if (grab.moved) world.dragTo(grab.thing, x, y);
  } else {
    hover = world.hit(x, y);
    if (hover?.isPet && lastMove) { stroke += Math.hypot(x - lastMove.x, y - lastMove.y); if (stroke > 260) { stroke = 0; world.love(hover); } } else stroke = 0;
  }
  lastMove = { x, y };
  setInteractive(!!grab || !!hover || (menuPet && inMenu(x, y)) || !!menuPet);
});
addEventListener('mousedown', (e) => {
  if (menuPet) { if (!inMenu(e.clientX, e.clientY)) closeMenu(); return; }
  if (e.button !== 0) return; const t = world.hit(e.clientX, e.clientY); if (t) grab = { thing: t, x0: e.clientX, y0: e.clientY, moved: false };
});
addEventListener('mouseup', (e) => {
  if (!grab) return; const g = grab; grab = null;
  if (g.moved) world.letGo(g.thing); else if (g.thing.isPet) world.love(g.thing); else world.poke(g.thing);
  hover = world.hit(e.clientX, e.clientY); setInteractive(!!hover);
});
addEventListener('contextmenu', (e) => { e.preventDefault(); const t = world.hit(e.clientX, e.clientY); if (t?.isPet) openMenu(t, e.clientX, e.clientY); else if (t) world.removeToy(t); });

function inMenu(x, y) { const r = menu.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }
function openMenu(p, x, y) {
  menuPet = p; world.pause(p, true); menu.replaceChildren();
  const h = document.createElement('h2'); h.textContent = p.name || p.title; menu.append(h);
  const grid = (items) => { const g = document.createElement('div'); g.className = 'grid'; for (const [label, fn, cls] of items) { const b = document.createElement('button'); b.textContent = label; b.className = cls || ''; b.onclick = () => { closeMenu(); fn(); }; g.append(b); } menu.append(g); };
  const title = (t) => { const e = document.createElement('p'); e.textContent = t; menu.append(e); };
  grid([['Feed', () => world.feed(p)], ['Nap', () => world.nap(p)], ['Play', () => world.act(p, 'play', 6)], [p.kind === 'dog' ? 'Zoomies' : 'Climb up', () => (p.kind === 'dog' ? world.zoom(p) : world.climb(p))]]);
  title('Toss a toy'); grid(Object.entries(TOYS).filter(([, t]) => t.likes.includes(p.kind)).map(([k, t]) => [t.label, () => world.toss(k, p)]));
  title('App'); grid([['Settings', () => bridge.home(), 'plain'], ['Quit', () => bridge.quit(), 'plain']]);
  menu.classList.add('on'); const r = menu.getBoundingClientRect();
  menu.style.left = `${Math.max(8, Math.min(innerWidth - r.width - 8, x + 14))}px`; menu.style.top = `${Math.max(8, Math.min(innerHeight - r.height - 8, y - r.height / 2))}px`; setInteractive(true);
}
function closeMenu() { menu.classList.remove('on'); if (menuPet) world.pause(menuPet, false); menuPet = null; hover = null; setInteractive(false); }

// ------------------------------------------------------------ messages from the app
bridge.onCursor((c) => { if (!interactive) world.cursorMoved(c.x, c.y); });
bridge.onLedges((l) => world.setLedges(l));
bridge.onPause((v) => { paused = v; });
bridge.onSettings((d) => world.configure(d));
bridge.onCommand((c) => world.command(c));
bridge.ready();

let last = performance.now(), slow = 0, q = 1;
function step(dt) { world.update(dt); gl.render(world.scene, cam); drawTags(); frames++; }
function loop(now) {
  if (!window.manual) requestAnimationFrame(loop); if (paused) { last = now; return; }
  const gap = now - last; if (gap < (world.quiet() ? 48 : 15)) return; last = now; // rest when everyone sleeps
  slow = gap > 30 && gap < 400 && !world.quiet() ? slow + 1 : Math.max(0, slow - 0.5);
  if (slow > 40 && q > 0.4) { q -= 0.2; slow = 0; sharp = Math.max(1, sharp - 0.25); world.setQuality(q); resize(); }
  step(Math.min(gap / 1000, 0.05));
}
requestAnimationFrame(loop);
window.report = () => ({ pets: world.pets.length, frames, size: [innerWidth, innerHeight], ledges: world.ledges.length - 1, quality: q });
window.world = world; window.step = step;
