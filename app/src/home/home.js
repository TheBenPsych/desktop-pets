// The first screen: meet the pets, name them, choose settings.
import * as THREE from 'three';
import { Pet } from '../engine/pet.js';
import { BREEDS, SPECIES } from '../engine/species.js';

const $ = (i) => document.getElementById(i), data = await window.bridge.load();
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const IDEAS = ['Biscuit', 'Olive', 'Mango'];
const pill = (type, name, text, checked, fn, value = '') => { const i = el('input', { type, name, checked, value }); i.onchange = () => fn(i); return el('label', { className: 'pill' }, i, text); };

if (data.ready) { $('title').textContent = 'Your pets'; $('sub').textContent = 'Change names, coats and settings here.'; $('go').textContent = 'Save'; }
const pets = data.pets.map((c, i) => {
  const p = new Pet({ breed: c.breed, coat: c.coat }), title = BREEDS[c.breed].title; p.do(i === 1 ? 'stand' : 'sit'); p.next = 4 + i * 2;
  const spot = el('button', { type: 'button', className: 'stage' }); spot.setAttribute('aria-label', `Stroke the ${title}`); spot.onclick = () => { p.happy = 1; p.do('love'); p.next = 3; }; $('pets').append(spot); p.spot = spot;
  const name = el('input', { type: 'text', id: `name${i}`, value: c.name, maxLength: 24, placeholder: `Name, like ${IDEAS[i]}` }); name.setAttribute('aria-label', `Name for the ${title}`); name.oninput = () => { c.name = name.value; $('note').textContent = ''; };
  const row = el('div', { className: 'row' }), box = el('div', {}, name, row); box.classList.toggle('off', !c.on);
  row.append(pill('checkbox', `on${i}`, title, c.on, (x) => { c.on = x.checked; box.classList.toggle('off', !c.on); }));
  const coats = BREEDS[c.breed].coats; if (coats.length > 1) coats.forEach((k) => row.append(pill('radio', `coat${i}`, SPECIES[BREEDS[c.breed].species].coats[k].label.replace(' Lab', ''), c.coat === k, () => { c.coat = k; p.setCoat(k); }, k)));
  $('info').append(box); return p;
});
document.querySelectorAll('[name=size]').forEach((r) => { r.checked = r.value === data.size; r.onchange = () => { data.size = r.value; }; });
for (const k of ['chase', 'autostart']) { $(k).checked = data[k]; $(k).onchange = () => { data[k] = $(k).checked; }; }
$('f').onsubmit = (e) => {
  e.preventDefault(); const on = data.pets.filter((p) => p.on);
  if (!on.length) { $('note').textContent = 'Pick at least one pet to let out.'; return; }
  const i = data.pets.findIndex((p) => p.on && !p.name.trim()); if (i >= 0) { $('note').textContent = `Give the ${BREEDS[data.pets[i].breed].title} a name first.`; $(`name${i}`).focus(); return; }
  window.bridge.save(data);
};

const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true }), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30); document.body.prepend(gl.domElement);
const size = () => { gl.setPixelRatio(Math.min(2, Math.max(1.5, devicePixelRatio))); gl.setSize(innerWidth, innerHeight); }; addEventListener('resize', size); size();
let mx = 0, my = 0, seen = -1e9, frames = 0, last = performance.now(); addEventListener('mousemove', (e) => { mx = e.clientX; my = e.clientY; seen = performance.now(); });
gl.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; gl.setScissorTest(false); gl.clear(); gl.setScissorTest(true);
  pets.forEach((p, i) => {
    const r = p.spot.getBoundingClientRect(), dog = p.kind === 'dog', half = Math.max(dog ? 0.56 : 0.42, (dog ? 0.72 : 0.52) * r.height / r.width), a = r.width / r.height, cy = dog ? 0.44 : 0.31;
    p.next -= dt; if (p.next < 0) { const L = dog ? ['sit', 'play', 'stand', 'lie'] : ['sit', 'groom', 'stand', 'lie', 'stretch']; p.do(L[Math.floor(Math.random() * L.length)]); p.next = 4 + Math.random() * 5; }
    p.viewYaw = -0.62; const u = (mx - r.left - r.width / 2) / (r.height / 2) * half, v = cy - (my - r.top - r.height / 2) / (r.height / 2) * half; p.look = now - seen < 5000 ? new THREE.Vector3(u, v, 0.9) : null;
    p.update(dt); scene.clear(); scene.add(p.group);
    cam.left = -half * a; cam.right = half * a; cam.top = half; cam.bottom = -half; cam.position.set(0, cy + 0.8, 5); cam.lookAt(0, cy, 0); cam.updateProjectionMatrix();
    const y = innerHeight - r.bottom; gl.setViewport(r.left, y, r.width, r.height); gl.setScissor(r.left, y, r.width, r.height); gl.render(scene, cam);
  });
  frames++;
});
window.homeReport = () => ({ ok: pets.length === 3 && frames >= 2, frames });
