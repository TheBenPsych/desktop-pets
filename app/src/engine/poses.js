// Poses are lists of numbers; actions pick a pose and add life to it.
//
//  x, y      move the hips            rp, cp   pitch of hips / chest
//  py, cy    sideways bend            np, hp   pitch of neck / head (absolute)
//  ny, hy    neck / head turn         hr       head tilt
//  tp, tc    tail lift / curl         ty       tail wrapped sideways
//  f*, h*    front / hind paws: x, y, w (spread), pa (ankle), pp (paw tilt),
//            dx (stagger), and lx, ly, la, lp for the paw nearest the viewer
const zero = 'x y rp cp py cy roll arch np ny hp hy hr tp tc ty jaw ear fel hkz fx fy fpa fpp fdx fsz flx fly fla flp hx hy2 hpa hpp hdx hsz hlx hly hla hlp'.split(' ');
const stand = Object.fromEntries(zero.map((k) => [k, 0])); stand.fw = 1; stand.hw = 1;

export const POSES = {
  stand,
  dogStand: { tp: 0.35, tc: 0.12, jaw: 0.0, fdx: 0.02, hdx: -0.03 },
  catStand: { tp: 0.75, tc: 0.35, fdx: 0.012, hdx: -0.02, y: -0.004 },

  dogSit: { x: 0.02, y: -0.4, rp: 0.62, cp: 0.72, np: 0.12, hp: 0.02, tp: 0.6, tc: 0, fx: -0.06, hx: 0.23, hpa: 1.12, hw: 1.35, hkz: 0.35, jaw: 0.2, fdx: 0.01, hdx: 0 },
  dogLie: { y: -0.4, rp: 0.03, cp: 0.05, np: -0.1, hp: 0, tp: 0.0, tc: 0, fx: 0.2, fpa: 1.2, fw: 1.1, hx: 0.26, hpa: 1.2, hw: 1.6, hkz: 0.4, jaw: 0.18, hdx: 0 },
  dogSleep: { y: -0.415, rp: 0.04, cp: 0.0, np: -1.32, hp: -0.04, tp: 0.0, tc: 0, ty: 0.12, fx: 0.23, fpa: 1.25, fw: 1.15, hx: 0.26, hpa: 1.2, hw: 1.6, hkz: 0.4, jaw: 0, ear: 0.2, cy: -0.1, ny: -0.3, hy: -0.45, hdx: 0 },
  dogBow: { x: -0.02, y: 0.0, rp: -0.5, cp: -0.46, np: 0.3, hp: 0.28, tp: 0.75, tc: 0.25, fx: 0.24, fpa: 1.05, fw: 1.25, hx: -0.02, hw: 1.15, jaw: 0.32 },
  dogEat: { np: -1.75, hp: -0.95, cp: -0.1, y: -0.02, fw: 1.1, fx: 0.03, jaw: 0.08 },
  dogHeld: { y: 0.1, rp: 0.1, cp: 0.25, np: 0.1, hp: 0.05, tp: -0.5, fy: -0.02, fx: 0.04, fpa: -0.9, fpp: -0.9, hx: 0.02, hpa: -0.5, hpp: -0.8, ear: 0.2 },
  dogJump: { rp: 0.12, cp: 0.12, np: 0.05, tp: 0.5, fx: 0.14, fy: 0.14, fpa: 0.2, hx: -0.18, hy2: 0.1, hpa: -0.7, hpp: -0.7, jaw: 0.25, ear: 0.3 },

  catSit: { x: 0.02, y: -0.222, rp: 0.52, cp: 0.62, np: 0.42, hp: 0.0, tp: 0.6, tc: -0.03, ty: 0.55, fx: -0.085, fw: 0.8, hx: 0.16, hpa: 1.15, hw: 1.25, hkz: 0.35, fdx: 0.006, hdx: 0 },
  catLoaf: { y: -0.225, rp: 0.02, cp: 0.06, np: -0.12, hp: 0.0, tp: -0.02, tc: 0, ty: 0.6, fx: 0.05, fpa: 1.35, fw: 0.75, hx: 0.17, hpa: 1.2, hw: 1.15, hkz: 0.3, hdx: 0, ear: 0.08 },
  catSleep: { y: -0.232, rp: 0.0, cp: -0.05, py: 0.5, cy: -0.72, np: -1.05, ny: -1.75, hp: -0.12, hy: -2.25, hr: 0.18, tp: 0, tc: 0, ty: 0.66, fx: -0.02, fpa: 1.35, fw: 0.6, fsz: 0.09, hx: 0.14, hsz: 0.05, hpa: 1.2, hw: 1, hkz: 0.3, ear: 0.12, hdx: 0 },
  catCrouch: { x: -0.02, y: -0.1, rp: -0.12, cp: -0.06, np: -0.5, hp: 0.12, tp: 0.1, tc: 0.1, fx: 0.06, fpa: 0.7, hx: 0.05, hpa: 0.25, fw: 1.1, hw: 1.15, ear: -0.05 },
  catStretch: { x: -0.05, y: 0.0, rp: -0.55, cp: -0.5, np: 0.35, hp: 0.35, tp: 1.3, tc: 0.4, fx: 0.17, fpa: 1.1, fw: 1.2, hx: -0.02, jaw: 0.3, ear: 0.4 },
  catEat: { np: -1.6, hp: -0.85, cp: -0.12, y: -0.03, fw: 1.1, tp: 0.1, tc: 0.1 },
  catHeld: { y: 0.06, rp: 0.55, cp: 0.8, np: 0.2, hp: 0, tp: -0.75, tc: -0.1, fx: 0.02, fy: 0.03, fpa: -0.6, fpp: -0.8, hx: 0.1, hpa: -0.3, hpp: -0.6 },
  catJump: { rp: 0.25, cp: 0.1, np: 0.05, tp: 0.3, tc: 0.2, fx: 0.13, fy: 0.11, fpa: 0.3, hx: -0.14, hy2: 0.05, hpa: -0.8, hpp: -0.8, ear: 0.2 },
};

const sin = Math.sin, abs = Math.abs, max = Math.max;
const pulse = (x) => max(0, sin(x));

export const ACTIONS = {
  dog: {
    stand: { wag: 0.35 },
    sit: { pose: 'dogSit', wag: 0.4, rate: 5, live: (a, t) => ({ hr: max(0, sin(t * 0.55) - 0.6) * 0.8 }) },
    lie: { pose: 'dogLie', wag: 0.2, rate: 4 },
    sleep: { pose: 'dogSleep', wag: 0, rate: 2.6, eyes: 0, live: (a, t) => ({ hp: sin(t * 1.5) * 0.015, y: sin(t * 1.5) * 0.003 }) },
    play: { pose: 'dogBow', wag: 1.2, rate: 8, live: (a) => ({ y: abs(sin(a * 7)) * 0.03, rp: sin(a * 7) * 0.05, hr: sin(a * 2.2) * 0.25, fx: pulse(a * 3.5) * 0.02 }) },
    chew: { pose: 'dogLie', wag: 0.6, rate: 5, look: 0, live: (a) => ({ np: -0.95 + sin(a * 5) * 0.05, hp: -0.35 + sin(a * 9) * 0.05, hr: sin(a * 2.3) * 0.3, jaw: -0.1 + abs(sin(a * 9)) * 0.2 }) },
    eat: { pose: 'dogEat', wag: 0.7, rate: 6, look: 0, live: (a) => ({ hp: sin(a * 9) * 0.07, jaw: abs(sin(a * 9)) * 0.16 }) },
    love: { pose: 'dogSit', wag: 1.3, rate: 5, squint: 0.55, live: (a) => ({ hp: 0.22 + sin(a * 3) * 0.05, hr: sin(a * 2.4) * 0.16, ear: 0.35 }) },
    held: { pose: 'dogHeld', wag: 0.4, rate: 9, live: (a) => ({ fx: sin(a * 6) * 0.03, hx: sin(a * 5 + 1) * 0.04 }) },
    jump: { pose: 'dogJump', wag: 0.6, rate: 12 },
    carry: { wag: 0.9, live: () => ({ jaw: 0.14, np: 0.08 }) },
  },
  cat: {
    stand: {},
    sit: { pose: 'catSit', rate: 5, wag: 0.1 },
    lie: { pose: 'catLoaf', rate: 4, wag: 0.05, squint: 0.55 },
    sleep: { pose: 'catSleep', rate: 2.4, eyes: 0, wag: 0.02, live: (a, t) => ({ y: sin(t * 1.5) * 0.003 }) },
    play: { pose: 'catCrouch', rate: 7, wag: 0.7, tailSpeed: 5, pupil: 1, live: (a) => {
      const u = a % 3.4, wiggle = u < 1.6 ? 1 : 0, bat = u > 1.7 ? pulse((u - 1.7) * 7.4) : 0;
      return { py: wiggle * sin(a * 13) * 0.12, rp: wiggle * -0.04, flx: bat * 0.12, fly: bat * 0.13, fla: bat * 0.5, flp: bat * 0.7, cp: bat * 0.16, hp: bat * 0.05, y: bat * 0.03 };
    } },
    chew: { pose: 'catLoaf', rate: 5, wag: 0.5, tailSpeed: 3, look: 0, pupil: 1, live: (a) => ({ np: -0.8 + sin(a * 4) * 0.12, hp: -0.4, hr: sin(a * 3) * 0.6, roll: sin(a * 1.7) * 0.3, fx: 0.09, fly: pulse(a * 6) * 0.05 }) },
    groom: { pose: 'catSit', rate: 5, wag: 0.05, look: 0, squint: 0.35, live: (a) => ({ flx: 0.045, fly: 0.2 + sin(a * 5) * 0.012, fla: 1.0, flp: 1.4, np: -0.5, hp: -0.5 + sin(a * 5) * 0.13, hy: -0.35, ny: -0.2 }) },
    stretch: { pose: 'catStretch', rate: 3.5, squint: 0.1, wag: 0.05 },
    eat: { pose: 'catEat', rate: 6, look: 0, wag: 0.1, live: (a) => ({ hp: sin(a * 10) * 0.06 }) },
    love: { pose: 'catSit', rate: 5, squint: 0.12, wag: 0.12, live: (a) => ({ hp: 0.24 + sin(a * 2.6) * 0.07, hr: sin(a * 1.9) * 0.24, hy: sin(a * 1.9) * 0.14, ear: 0.15 }) },
    held: { pose: 'catHeld', rate: 9, wag: 0.3, pupil: 0.8, live: (a) => ({ hx: sin(a * 4) * 0.02 }) },
    jump: { pose: 'catJump', rate: 12, pupil: 0.8 },
    carry: {},
  },
};
