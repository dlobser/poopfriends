// What the body does in every pose, as numbers. Facing right; x in body widths from the feet's middle;
// heights 0 = resting on the ground, 1 = touching the top of the hit box. The bum is NOT here: it is
// p.butt, and the body is strung between that and the chest given here.
import { clamp, num } from './util.js';
const S = Math.sin, C = Math.cos, PI = Math.PI;

/** Reused every call: no garbage per frame. */
const r = { cx: 0, cy: 0, hx: 0, hy: 0, ha: 0, hsx: 1, hsy: 1, nf: [0, 0], ff: [0, 0], nh: [0, 0], fh: [0, 0], fa: 0,
  ear: 0, eyes: '', mouth: '', lx: 0, ly: 0, brow: 0, red: 0, sweat: 0, shake: 0, trunk: '', wing: 0, legFront: false, armFront: false,
  cheek: 1, spin: false, fat: 1, flies: false, steam: false, knee: 0, blow: 0, rump: 1 };
function set(o) { Object.assign(r, o); }
function feet(ax, ay, bx, by) { r.nf[0] = ax; r.nf[1] = ay; r.ff[0] = bx; r.ff[1] = by; }
function hands(ax, ay, bx, by) { r.nh[0] = ax; r.nh[1] = ay; r.fh[0] = bx; r.fh[1] = by; }

const POSE = {
  idle(t, T) {
    const b = S(T * 3.2); r.hy = 1 + b * 0.012; r.cy += b * 0.01; r.ear = 0.04 * S(T * 2.1);
    r.lx = S(T * 0.7) > 0.75 ? -0.5 : 0.25;
  },
  run(t, T, p) {
    const ph = num(p.x) * (p.facing < 0 ? -1 : 1) * 0.055, a = S(ph), b = S(ph + PI);
    feet(a * 0.42, Math.max(0, C(ph)) * 0.2, b * 0.42 + 0.06, Math.max(0, C(ph + PI)) * 0.2);
    hands(-a * 0.4 + 0.1, 0.38, -b * 0.4 + 0.22, 0.4);
    set({ cx: 0.13, hx: 0.24, hy: 0.95 + Math.abs(a) * 0.07, ha: 0.1, ear: 0.55 + a * 0.12, mouth: 'grin', wing: 0.35 + a * 0.2, trunk: 'fwd2' });
  },
  jump(t) {
    const k = clamp(1 - t * 5, 0, 1);
    feet(-0.26, 0.02 + k * 0.05, 0.2, 0.16); hands(-0.2, 0.8, 0.52, 0.86);
    set({ cy: 0.36, hy: 1.06 + k * 0.06, hx: 0.12, ha: -0.16, hsx: 0.96, hsy: 1.06, ear: 0.7, mouth: 'grin', eyes: 'open', ly: -0.5, wing: 1, trunk: 'up' });
  },
  fall(t, T) {
    const w = S(T * 26) * 0.08;
    feet(-0.3, 0.1 + w, 0.36, 0.12 - w); hands(-0.45, 0.95 + w, 0.62, 0.95 - w);
    set({ cy: 0.36, hy: 1.02, ha: 0.12, ear: -0.35, eyes: 'wide', mouth: 'wobble', ly: 0.5, wing: 0.9 + w * 3, trunk: 'up' });
  },
  land(t) {
    const k = clamp(1 - t * 6, 0, 1);
    feet(-0.28 - k * 0.08, 0, 0.3 + k * 0.08, 0); hands(-0.4, 0.2, 0.55, 0.2);
    set({ cy: 0.3 - 0.16 * k, hy: 1 - 0.42 * k, hsx: 1 + 0.14 * k, hsy: 1 - 0.16 * k, ear: -0.5 * k, eyes: k > 0.2 ? 'squeeze' : 'open', mouth: 'grit' });
  },
  strain(t, T, p) {
    const q = clamp(num(p.move && p.move.charge, 0.7), 0, 1), j = S(T * 62) * (0.4 + q);
    feet(-0.16, 0, 0.2, 0); hands(0.2, 0.02, 0.5, 0.02);
    set({ rump: 0.84, cx: 0.2, cy: 0.38, hx: 0.5 + j * 0.008, hy: 0.24 + j * 0.01, ha: 0.26 + j * 0.02, hsx: 1.06, hsy: 0.95, ear: 0.9, eyes: 'squeeze', mouth: 'grit',
      red: 0.35 + 0.4 * q, sweat: 0.4 + q, shake: 0.5 + q, cheek: 1.04 + 0.1 * q + j * 0.03, brow: 0.5, trunk: 'curl', knee: 0.1, wing: 0.2 });
  },
  lob(t, T, p) {
    POSE.strain(t, T, p);
    set({ eyes: 'bulge', mouth: 'yell', ha: 0.0, hy: 0.4, red: 0.45, cheek: 1.24, trunk: 'fwd', ear: -0.2, wing: 0.8, brow: 0 });
  },
  toot(t, T) {
    feet(-0.02, 0, 0.12, 0); hands(-0.2, 0.42, 0.34, 0.8);
    set({ cx: 0.1, hy: 0.96, ha: 0.08, hx: 0.14, eyes: 'open', lx: -0.95, ly: 0.3, mouth: 'smallo', red: 0.28, sweat: 0.2, knee: 0.1, brow: -0.6, ear: 0.5, cheek: 0.94 + 0.08 * S(T * 40) });
  },
  squat(t, T) {
    const j = S(T * 58);
    feet(-0.42, 0, 0.44, 0); hands(0.16, 0.3, 0.56, 0.24);
    set({ cx: 0.06, cy: 0.22, hx: 0.1 + j * 0.008, hy: 0.68, hsx: 1.1, hsy: 0.92, ear: -0.2, eyes: 'squeeze', mouth: 'grit', red: 0.5, sweat: 1, shake: 0.8, knee: 0.34, cheek: 1.1 + j * 0.04, brow: 0.6, trunk: 'curl', wing: 0.25 });
  },
  bomb(t, T) {
    const w = S(T * 30) * 0.04;
    feet(-0.72, 0.36 + w, 0.76, 0.38 - w); hands(-0.5, 0.95 + w, 0.62, 0.98 - w);
    set({ cx: 0.02, cy: 0.42, hx: 0.05, hy: 1.02, ha: -0.12, eyes: 'relief', mouth: 'grin', ear: -0.3, cheek: 1.16 + w, legFront: true, trunk: 'up', wing: 1, red: 0.12 });
  },
  slam(t, T) {
    const w = S(T * 40) * 0.03;
    feet(-0.68, 0.6 + w, 0.7, 0.58 - w); hands(-0.36, 1.14 + w, 0.4, 1.22 - w);
    set({ cx: -0.02, cy: 0.4, hx: 0.0, hy: 0.98, ha: -0.1, hsx: 0.96, hsy: 1.06, eyes: 'angry', mouth: 'yell', ear: -1.0, cheek: 1.24, legFront: true, trunk: 'up', wing: 1.2 });
  },
  hit(t, T) {
    const j = S(T * 50) * 0.02;
    feet(-0.05, 0, 0.42, 0.14); hands(-0.52, 0.66, 0.6, 0.62);
    set({ cx: 0.02, cy: 0.32, hx: -0.12 + j, hy: 0.96, ha: -0.4, eyes: 'wince', mouth: 'tongue', ear: 0.6, trunk: 'up', wing: 0.8, brow: -0.6 });
  },
  stun(t, T) {
    const s = S(T * 4);
    feet(-0.22, 0, 0.3, 0); hands(-0.3, 0.12, 0.5, 0.12);
    set({ cx: 0.05 + s * 0.05, hx: 0.08 + s * 0.16, hy: 0.94, ha: s * 0.24, eyes: 'dizzy', mouth: 'tongue', ear: -0.6 + s * 0.2, trunk: 'droop', wing: 0.1 });
  },
  buried(t, T) {
    feet(-0.1, 0, 0.2, 0); hands(-0.36, 0.9, 0.5, 0.9);
    set({ cy: 0.3, hy: 0.94, hx: 0.08, eyes: 'wide', lx: S(T * 5) * 1.6, mouth: 'wobble', brow: -0.8, ear: S(T * 9) * 0.1, trunk: 'up', wing: 0.3 });
  },
  squashed(t, T) {
    feet(-0.86, 0, 0.9, 0); hands(-0.6, 0, 0.7, 0);
    set({ cx: 0, cy: 0, hx: 0.16, hy: 0, eyes: 'pop', mouth: 'tongue', ear: -1.1, trunk: 'fwd2', wing: 0.05, lx: S(T * 7) * 0.8 });
  },
  slip(t, T) {
    const k = S(T * 17) * 0.1;
    feet(0.24 + k, 0.78, 0.56 - k, 0.66); hands(-0.72, 0.5 + k, -0.2, 0.62 - k);
    set({ cx: -0.16, cy: 0.02, hx: -0.5, hy: 0.06, ha: -0.55, eyes: 'wide', mouth: 'yell', ear: -0.4, trunk: 'up', legFront: true, wing: 0.9, cheek: 0.72 });
  },
  eat(t, T) {
    const m = S(T * 22); feet(-0.12, 0, 0.18, 0); hands(0.4, 0.4, 0.62, 0.46);
    set({  hsx: 1.08 + m * 0.05, hsy: 0.98 - m * 0.04, hy: 0.97, eyes: 'happy', mouth: 'cheeks', trunk: 'curl', wing: 0.5 });
  },
  win(t, T) {
    const s = S(T * 8), u = Math.abs(C(T * 8));
    feet(-0.2, s > 0 ? 0.12 * s : 0, 0.26, s < 0 ? -0.12 * s : 0);
    hands(-0.46, 0.9 + s * 0.24, 0.62, 0.9 - s * 0.24);
    set({ cx: 0.06 - s * 0.06, hx: 0.1 + s * 0.12, hy: 1 + u * 0.05, ha: s * 0.2, hsx: 1.03 - u * 0.04, hsy: 0.98 + u * 0.05, eyes: 'happy', mouth: 'grin', ear: s * 0.4, trunk: 'up', wing: 0.9 + s * 0.3, cheek: 1.1 });
  },
  lose(t, T) {
    const b = S(T * 2); feet(0.42, 0, 0.62, 0); hands(-0.02, 0, 0.34, 0.02);
    set({ cx: 0.02, cy: 0.12, hx: 0.16, hy: 0.52 + b * 0.02, ha: 0.32, eyes: 'sad', lx: 0.1, ly: 0.7, mouth: 'frown', ear: -0.9, brow: -1, trunk: 'droop', wing: 0, flies: true });
  },
  /* abilities */
  storm(t, T, p) {
    POSE.strain(t, T, p); const j = S(T * 90);
    set({ hx: 0.42, hy: 0.55 + j * 0.02, ha: -0.1, eyes: 'manic', mouth: 'grin', lx: -0.8, red: 0.1, cheek: 1.1 + j * 0.12, sweat: 0, ear: 0.4 + j * 0.1, shake: 1 });
  },
  thump(t, T, p) {
    if (num(p.vy) > 60) { feet(-0.1, -0.02, 0.22, -0.02); hands(-0.4, 1, 0.55, 1); set({ cy: 0.4, hy: 1.08, eyes: 'angry', mouth: 'grit', ear: -0.9, hsy: 1.08, hsx: 0.95 }); }
    else { POSE.jump(0.02); set({ eyes: 'manic', ear: 1.1 }); }
  },
  lay(t, T) { POSE.squat(t, T); set({ hy: 0.74, eyes: 'smug', mouth: 'smug', lx: -0.9, red: 0, sweat: 0, shake: 0, ha: -0.08 }); },
  shield(t, T) {
    feet(-0.24, 0, 0.26, 0); hands(-0.02, 0.36, 0.5, 0.3);
    set({ cx: 0.16, hx: 0.24, hy: 0.88, ha: -0.12, eyes: 'smug', mouth: 'smug', lx: -1, cheek: 1.34 + S(T * 9) * 0.03, ear: 0.1 });
  },
  pie(t, T, p) { POSE.squat(t, T, p); set({ eyes: 'relief', mouth: 'o', cheek: 1.4, red: 0.3, hy: 0.76 }); if (p && !p.onGround && p.onGround !== undefined) feet(-0.7, 0.2, 0.75, 0.2); },
  charge(t, T, p) {
    POSE.run(t, T, p); const g = S(T * 30); feet(g * 0.5, Math.max(0, C(T * 30)) * 0.22, -g * 0.5 + 0.05, Math.max(0, -C(T * 30)) * 0.22);
    set({ cx: 0.24, cy: 0.38, hx: 0.52, hy: 0.52, ha: 0.42, eyes: 'angry', mouth: 'grit', steam: true, ear: 0.9, red: 0.2, trunk: 'curl' });
  },
  fly(t, T) {
    const f = S(T * 24); feet(-0.2, 0.06, 0.05, 0.02);
    set({ cx: 0.14, cy: 0.42, hx: 0.3, hy: 0.9 - f * 0.03, ha: 0.06, wing: 0.75 + f * 0.75, eyes: 'manic', mouth: 'grin', ly: 0.8, ear: 0.7 }); hands(-0.5, 0.7 + f * 0.3, 0.6, 0.7 + f * 0.3);
  },
  gust(t, T) {
    const f = clamp(t * 7, 0, 1); feet(-0.24, 0, 0.26, 0); hands(-0.5, 1 - f * 0.5, 0.95, 1 - f * 0.6);
    set({ hx: 0.1, hy: 1.0, ha: -0.1, wing: 1.35 - f * 0.7, eyes: 'angry', mouth: 'yell', blow: 1 });
  },
  spin(t, T, p) { POSE.strain(t, T, p); set({ hx: 0.44, hy: 0.46, ha: -0.04, eyes: 'manic', mouth: 'grin', lx: -0.8, red: 0, sweat: 0, spin: true, cheek: 1.12 + S(T * 50) * 0.05 }); },
  flop(t, T) {
    const w = S(T * 28) * 0.05; feet(-0.66, 0.14 + w, -0.5, 0.52 - w); hands(0.1, 0.0 + w, 0.62, 0.74 - w);
    set({ cx: 0.16, cy: 0.26, hx: 0.6, hy: 0.52, ha: 0.1, eyes: 'wide', mouth: 'grin', ear: 0.9, trunk: 'fwd', fat: 1.1, wing: 1 });
  },
  jet(t, T) {
    const j = S(T * 80) * 0.01; feet(0.22, 0, 0.44, 0); hands(-0.1, 0.62, 0.6, 0.62);
    set({ cx: 0.14, cy: 0.28, hx: 0.3 + j, hy: 0.84, ha: 0.2, hsx: 1.05, eyes: 'squeeze', mouth: 'yell', red: 0.25, cheek: 1.2 + j * 6, wing: 0.9, shake: 1 });
  },
  slide(t, T) {
    const w = S(T * 20) * 0.04; feet(-0.92, 0.26 + w, -0.86, 0.12 - w); hands(-0.2, 0.36 + w, 0.1, 0.44);
    set({ cx: 0.18, cy: 0.0, hx: 0.58, hy: 0.12, ha: -0.06, eyes: 'happy', mouth: 'grin', ear: 1, wing: 0.55, trunk: 'fwd' });
  },
  honk(t, T) {
    const j = S(T * 70) * 0.02, k = clamp(t * 6, 0, 1); feet(-0.24, 0, 0.3, 0); hands(-0.5, 0.8, 0.5, 0.86);
    set({ cx: 0.1, cy: 0.3, hx: 0.12 + 0.5 * k + j, hy: 0.86 + j, ha: -0.05, hsx: 1 + 0.3 * k, hsy: 1 + 0.3 * k, eyes: 'angry', mouth: 'honk', wing: 1.1 + j * 4, trunk: 'fwd', red: 0.15 * k, ear: 0.8 });
  },
  carpet(t, T, p) { POSE.run(t, T, p); set({ cx: 0.2, hx: 0.55, hy: 0.62, eyes: 'manic', mouth: 'grin', wing: 0.9 + S(T * 26) * 0.2, cheek: 1.12 }); },
  mega(t, T, p) { POSE.squat(t, T, p); const j = S(T * 74); set({ red: 0.85, eyes: 'bulge', shake: 2, hsx: 1.14 + j * 0.02, hsy: 0.9, cheek: 1.3 + j * 0.05, steam: true, sweat: 1.5, ear: -0.4 + j * 0.15 }); },
  trunk(t, T) {
    const j = S(T * 44) * 0.01; feet(-0.26, 0, 0.26, 0); hands(0.1, 0.24, 0.4, 0.22);
    set({ cx: 0.04, hx: 0.08 + j, hy: 0.96, ha: 0.02, eyes: 'angry', mouth: 'cheeks', trunk: 'blow', ear: 0.8, fat: 1.12 });
  },
};

export function poseRig(p, T) {
  const t = num(p.poseT, 0);
  set({ cx: 0.07, cy: 0.3, hx: 0.12, hy: 1, ha: 0, hsx: 1, hsy: 1, fa: 0, ear: 0, eyes: 'open', mouth: 'smile', lx: 0.25, ly: 0, brow: 0, red: 0,
    sweat: 0, shake: 0, trunk: 'rest', wing: 0.05, legFront: false, armFront: false, cheek: 1, spin: false, fat: 1, flies: false, steam: false, knee: 0, blow: 0, rump: 1 });
  feet(-0.14, 0, 0.18, 0); hands(-0.1, 0.3, 0.36, 0.3);
  (Object.hasOwn(POSE, p.pose) ? POSE[p.pose] : POSE.idle)(t, T, p);
  if ((r.eyes === 'open' || r.eyes === 'angry') && (T * 0.31 + num(p.i) * 0.37) % 1 < 0.035) r.eyes = 'blink';
  return r;
}
