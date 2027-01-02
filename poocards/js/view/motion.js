// How the card moves: floating, turning, opening, shutting, the confetti. Pure numbers with a clock of its own (step(dt)), so the live
// view, the video and the tests all see the same movement. The scene draws what is in `m`; nothing in here touches the page.
//   leaf    0 shut .. PI open: the front leaf's angle on the fold (a flat card: how far it has flipped)
//   near    0..1: somebody is looking closely (zoom.js): it hangs nearly still and does not twirl, or it could not be read
//   wide    0..1: how much room it wants, one face or two     spin, tip, roll: how the whole card is turned
import { rngFrom } from './dsp.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const AJAR = 0.085, OPEN = Math.PI - 0.24;             // stock is never quite flat: a shut card gapes a little, an open one keeps a shallow V
const COLORS = [[0.94, 0.19, 0.5], [0.97, 0.74, 0.2], [0.42, 0.75, 0.55], [0.24, 0.62, 0.78], [0.75, 0.61, 0.81], [0.96, 0.92, 0.84]];

export function createMotion({ fold = 'side', w = 0.65, h = 1, calm = false, seed = 5 } = {}) {
  const flat = fold === 'none', r = rngFrom(seed), shut = flat ? 0 : AJAR, wideOpen = flat ? Math.PI : OPEN;
  const m = { t: 0, leaf: shut, bend: 0, wide: 0, spin: 0, tip: 0, roll: 0, x: 0, y: 0, z: 0, intro: calm ? 1 : 0, open: false, moved: true, bits: [], near: 0, flat, fold };
  let v = 0, ramp = 0, wv = 0, sv = 0, goal = 0, own = 0, tipOwn = 0, held = false, let_go = -99, spinV = 0, started = false, nextTwirl = 9, lean = [0, 0], aim = [0, 0], amp = 1;

  const spring = (x, vel, to, k, c, dt) => { vel += ((to - x) * k - vel * c) * dt; return [x + vel * dt, vel]; };
  function burst() {
    if (calm) return; const s = Math.max(w, h);
    for (let i = 0; i < 54; i++) { const a = r() * TAU, u = 0.35 + r() * 0.95; m.bits.push({ kind: 1, x: (r() - 0.5) * w * 0.5, y: (r() - 0.5) * h * 0.4, z: 0.12 + r() * 0.15, vx: Math.cos(a) * u * s, vy: (Math.sin(a) * 0.75 + 0.75) * u * s, vz: 0.1 + r() * 0.55, a: r() * TAU, va: (r() - 0.5) * 14, f: r() * TAU, vf: 6 + r() * 12, s: (0.013 + r() * 0.012) * s, c: COLORS[i % COLORS.length], life: 1.7 + r() * 0.9, age: -r() * 0.06 }); }
    for (const d of [-1, 1]) m.bits.push({ kind: 2, x: d * 0.04, y: 0, z: 0.3, vx: d * (0.34 + r() * 0.12) * s, vy: (1.25 + r() * 0.2) * s, vz: 0.2, a: 0, va: d * -4.5, f: 0, vf: 0, s: 0.05 * s, c: [1, 1, 1], life: 1.9, age: d > 0 ? -0.1 : 0 });
  }
  function one(dt) {
    m.t += dt; const now = m.t;
    if (started && m.intro < 1) m.intro = Math.min(1, m.intro + dt / 1.25);
    // the leaf: its goal is carried over by hand, and the card follows on a spring
    const to = m.open ? 1 : 0, speed = calm ? 4.5 : flat ? 1.25 : m.open ? 1.35 : 1.5; if (ramp !== to) ramp = clamp(ramp + Math.sign(to - ramp) * dt * speed, 0, 1);
    const g = shut + (wideOpen - shut) * smooth(ramp);
    if (calm) { v = (g - m.leaf) / dt; m.leaf = g; m.bend = 0; } else { [m.leaf, v] = spring(m.leaf, v, g, 120, 12.5, dt); if (!flat && m.leaf < 0.02) { m.leaf = 0.02; v = Math.abs(v) * 0.25; } if (!flat && m.leaf > Math.PI - 0.02) { m.leaf = Math.PI - 0.02; v = -Math.abs(v) * 0.25; } m.bend += (clamp(-v * 0.016, -0.09, 0.09) - m.bend) * Math.min(1, dt * 14); }
    [m.wide, wv] = calm ? [smooth(ramp), 0] : spring(m.wide, wv, smooth(ramp), 60, 15.5, dt);
    // turning: what the hand did, then home again after a while; and now and then once round, to show the back
    if (!calm && started && !m.open && !held && m.near < 0.1 && now > nextTwirl && now - let_go > 5) { goal += TAU; nextTwirl = now + 17; }
    if (held) { spinV *= Math.exp(-dt * 10); } else if (now - let_go < 2.4 && !m.open) { own += spinV * dt; spinV *= Math.exp(-dt * 2.2); goal = own; } else {
      if (let_go > 0) { goal = Math.round(own / TAU) * TAU; let_go = -99; tipOwn = 0; sv = 0; }
      if (calm) { own += (goal - own) * Math.min(1, dt * 14); } else { const lim = m.open || Math.abs(goal - own) < 1 ? 12 : 2.7; sv += clamp((goal - own) * 22 - sv * 9.4, -40, 40) * dt; sv = clamp(sv, -lim, lim); own += sv * dt; }
    }
    for (const i of [0, 1]) lean[i] += (aim[i] - lean[i]) * Math.min(1, dt * 5);
    amp += ((m.open ? 0.16 : 1) - amp) * Math.min(1, dt * 3); const far = 1 - 0.94 * m.near, s = calm ? 0 : amp * far, e = m.intro >= 1 ? 1 : 1 - Math.pow(1 - m.intro, 3), back = m.intro >= 1 ? 0 : Math.sin(m.intro * Math.PI) * 0.06, L = (m.open ? 0.4 : 1) * far;
    m.spin = own + s * (0.34 * Math.sin(now * 0.72 + 0.4) - 0.1) + lean[0] * 0.3 * L - (1 - e) * 2.6; m.tip += ((tipOwn + s * 0.075 * Math.sin(now * 0.53 + 1) + 0.03 * s + lean[1] * 0.2 * L) - m.tip) * Math.min(1, dt * 12); m.roll = s * 0.028 * Math.sin(now * 0.61);
    m.y = s * 0.022 * Math.sin(now * 1.15) - (1 - e) * 1.5 + back; m.x = s * 0.008 * Math.sin(now * 0.47); m.z = -(1 - e) * 0.9;
    for (const b of m.bits) { b.age += dt; if (b.age < 0) continue; const drag = b.kind === 1 ? 2.1 : 0.25; b.vx *= Math.exp(-dt * drag); b.vy = b.vy * Math.exp(-dt * drag) - (b.kind === 1 ? 1.05 : 2.5) * dt; b.vz *= Math.exp(-dt * drag); b.x += b.vx * dt + (b.kind === 1 ? Math.sin(b.f * 0.7) * 0.05 * dt : 0); b.y += b.vy * dt; b.z += b.vz * dt; b.a += b.va * dt; b.f += b.vf * dt; }
    if (m.bits.length) m.bits = m.bits.filter((b) => b.age < b.life);
  }
  return Object.defineProperties(m, Object.getOwnPropertyDescriptors({      // (Object.assign would read still and busy once and keep the answer)
    /** the pictures are there: float in */
    start() { started = true; },
    step(dt) { dt = clamp(dt, 0, 0.5); const n = Math.max(1, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) one(dt / n || 1e-6); },
    openIt() { if (m.open) return false; m.open = true; held = false; goal = own = own - Math.round(own / TAU) * TAU; goal = 0; let_go = -99; tipOwn = 0; spinV = 0; burst(); return true; },
    shutIt() { if (!m.open) return false; m.open = false; held = false; own -= Math.round(own / TAU) * TAU; goal = 0; let_go = -99; tipOwn = 0; nextTwirl = m.t + 12; return true; },
    /** the pointer, -1..1 across and down the window */
    lean(x, y) { aim = calm ? [0, 0] : [clamp(x, -1, 1), clamp(y, -1, 1)]; },
    grab() { held = true; spinV = 0; sv = 0; }, drag(dx, dy, dt) { own += dx; tipOwn = clamp(tipOwn + dy, -0.75, 0.75); if (dt > 0) spinV = spinV * 0.6 + 0.4 * clamp(dx / dt, -9, 9); }, drop() { held = false; let_go = m.t; goal = own; },
    /** nothing is moving and nothing will by itself */
    get still() { return calm && !held && !m.bits.length && m.intro >= 1 && ramp === (m.open ? 1 : 0) && Math.abs(goal - own) < 1e-3 && let_go < 0; },
    get busy() { return held || m.bits.length > 0 || m.intro < 1 || ramp !== (m.open ? 1 : 0) || Math.abs(v) > 0.02 || m.t - let_go < 2.4 || Math.abs(sv) > 0.05; },
  }));
}
