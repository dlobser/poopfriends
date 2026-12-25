// The brush you see. For everything that makes paint it is a goofy pink puckered ring: clenched when
// idle, dilating with what comes out, squashing as it is dragged, and snapping shut with a wobble.
// Each one is a few damped springs (Mouth) plus drawPucker().
import { drawToolCursor, ring } from './cursors.js';
import { flingShot } from './make.js';
import { stampPose, traceStamp } from './stamp.js';
import { toolRadius } from './sizes.js';
import { TAU, clamp, lerp, noise1, sat } from './util.js';

const RIDGES = 13, PER = 6, N = RIDGES * PER;
const COS = new Float32Array(N), SIN = new Float32Array(N), RIB = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const a = (i / N) * TAU;
  COS[i] = Math.cos(a); SIN[i] = Math.sin(a); RIB[i] = Math.cos(a * RIDGES);
}
const PUCKER = { spray: 1, tube: 1, pellets: 1, fling: 1, drip: 1, stamp: 1, fart: 1, dripper: 1 };

const css = (c) => `rgb(${Math.round(sat(c[0]) * 255)},${Math.round(sat(c[1]) * 255)},${Math.round(sat(c[2]) * 255)})`;

/** springs of one ring */
export class Mouth {
  constructor() {
    this.open = 0.03; this.v = 0;       // how far open; below 0 = squeezed
    this.jx = 0; this.jy = 0; this.jvx = 0; this.jvy = 0; // the body lags behind the hand
    this.t = Math.random() * 50; this.fade = 1; this.x = 0; this.y = 0; this.seen = false;
  }
  update(dt, target, x, y, kick) {
    this.t += dt;
    if (!this.seen) { this.x = x; this.y = y; this.seen = true; }
    const mx = clamp((x - this.x) / dt, -4000, 4000), my = clamp((y - this.y) / dt, -4000, 4000);
    this.x = x; this.y = y;
    this.v += kick * 9;
    const steps = Math.max(1, Math.ceil(dt * 240)), h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.v += ((target - this.open) * 520 - this.v * 15) * h;
      this.open += this.v * h;
      this.jvx += ((mx * 0.00022 - this.jx) * 420 - this.jvx * 13) * h; this.jx += this.jvx * h;
      this.jvy += ((my * 0.00022 - this.jy) * 420 - this.jvy * 13) * h; this.jy += this.jvy * h;
    }
    this.open = clamp(this.open, -0.45, 1.5);
    this.jx = clamp(this.jx, -0.6, 0.6); this.jy = clamp(this.jy, -0.6, 0.6);
  }
}

/** closed wobbly ring outline of mean radius r. rib > 0: bumps on the ridges, < 0: bumps in the creases */
function rim(ctx, r, rib, wob, t) {
  for (let i = 0; i < N; i++) {
    const w = 1 + rib * RIB[i] + wob * (0.6 * Math.sin((i / N) * TAU * 2 + t * 3.1) + 0.4 * Math.sin((i / N) * TAU * 3 - t * 4.3));
    if (i) ctx.lineTo(COS[i] * r * w, SIN[i] * r * w); else ctx.moveTo(r * w, 0);
  }
  ctx.closePath();
}

/** @param {boolean} plain  ghost copies: same shape, fewer layers */
export function drawPucker(ctx, x, y, R, m, fill, plain) {
  const open = m.open, o = clamp(open, 0, 1.35), squeeze = Math.max(0, -open);
  const out = R * (1 + 0.2 * o - 0.3 * squeeze), hole = R * (0.055 + 0.68 * o) * (1 - squeeze);
  const wob = 0.012 + 0.03 * Math.min(1, Math.abs(m.v) * 0.12), rib = 0.045 + 0.03 * squeeze, t = m.t;
  const at = (k) => lerp(hole, out, k);

  ctx.save();
  ctx.translate(x, y);
  const j = Math.hypot(m.jx, m.jy);
  if (j > 0.01) { // stretch along the way it is moving, thinner across
    const a = Math.atan2(m.jy, m.jx);
    ctx.rotate(a); ctx.scale(1 + j * 0.45, 1 / (1 + j * 0.45)); ctx.rotate(-a);
  }
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  if (!plain) {
    ctx.save(); ctx.translate(R * 0.06, R * 0.11);
    ctx.fillStyle = 'rgba(30,8,14,0.2)';
    ctx.beginPath(); rim(ctx, out * 1.03, rib, wob, t); ctx.fill();
    ctx.restore();
  }
  // plump body: three pinks, darker toward the middle, each ring a bit more pinched than the last
  ctx.beginPath(); rim(ctx, out, rib, wob, t);
  ctx.fillStyle = '#f9b4c1'; ctx.fill();
  ctx.lineWidth = R * 0.075; ctx.strokeStyle = '#5b1c30'; ctx.stroke();
  ctx.beginPath(); rim(ctx, at(0.72), rib * 1.5, wob, t); ctx.fillStyle = '#f398aa'; ctx.fill();
  if (!plain) { ctx.beginPath(); rim(ctx, at(0.4), rib * 2, wob, t); ctx.fillStyle = '#e67a92'; ctx.fill(); }

  // creases: wedges that are wide at the opening and vanish near the outer edge
  ctx.fillStyle = '#b8476a';
  ctx.beginPath();
  for (let i = 0; i < RIDGES; i++) {
    const a = ((i + 0.5) / RIDGES) * TAU, bend = 0.05 * noise1(i * 1.7 + t * 0.8);
    const r0 = at(-0.02), r1 = at(0.7 + 0.2 * noise1(i * 5.3 + 3));
    const wide = Math.min(0.13, (0.045 * R) / Math.max(1e-3, r0) + 0.03);
    ctx.moveTo(Math.cos(a - wide) * r0, Math.sin(a - wide) * r0);
    ctx.quadraticCurveTo(Math.cos(a - 0.05 + bend) * at(0.4), Math.sin(a - 0.05 + bend) * at(0.4), Math.cos(a + bend) * r1, Math.sin(a + bend) * r1);
    ctx.quadraticCurveTo(Math.cos(a + 0.05 + bend) * at(0.4), Math.sin(a + 0.05 + bend) * at(0.4), Math.cos(a + wide) * r0, Math.sin(a + wide) * r0);
    ctx.closePath();
  }
  ctx.fill();

  if (!plain) { // a soft light spot on every ridge that faces the lamp (top left)
    ctx.fillStyle = 'rgba(255,238,240,0.62)';
    const rr = at(0.74), s = (out - hole) * 0.11;
    ctx.beginPath();
    for (let i = 0; i < RIDGES; i++) {
      const a = (i / RIDGES) * TAU, lit = Math.cos(a + 2.35);
      if (lit < 0.05) continue;
      const cx = Math.cos(a) * rr, cy = Math.sin(a) * rr, q = s * (0.45 + 0.6 * lit);
      ctx.moveTo(cx + q, cy); ctx.arc(cx, cy, q, 0, TAU);
    }
    ctx.fill();
  }

  // the way out
  ctx.beginPath(); rim(ctx, Math.max(hole, R * 0.03), 0.17, wob * 1.5, t);
  ctx.fillStyle = '#3b0d1d'; ctx.fill();
  if (!plain) { ctx.lineWidth = R * 0.035; ctx.strokeStyle = '#8c2f4c'; ctx.stroke(); }
  if (fill && o > 0.12) { // what is about to come out, peeking
    ctx.beginPath(); rim(ctx, hole * 0.74 * sat(o * 2.2), 0.05, wob * 2, t * 1.7);
    ctx.fillStyle = fill; ctx.fill();
    if (!plain) {
      ctx.beginPath(); ctx.arc(-hole * 0.24, -hole * 0.26, hole * 0.12, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill();
    }
  }
  if (!plain) {
    ctx.beginPath(); ctx.arc(0, 0, out * 0.88, Math.PI * 1.08, Math.PI * 1.42);
    ctx.lineWidth = R * 0.05; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
  }
  ctx.restore();
}

export function createCursor(app, sym, strokes, pointer) {
  const main = new Mouth();          // the mouse or pen, whether it is down or hovering
  const leaving = [];                // rings of lifted fingers: long enough to see them snap shut
  const shot = { power: 0, time: 0, vx: 0, vy: 0, vz: 0, pull: 0 };
  const pose = { x: 0, y: 0, h: 0, tilt: 0 };
  let fill = '', fr = -1, fg = -1, fb = -1;

  function colour() { // only rebuild the css string when the colour changes
    const c = app.store.state.brush.color;
    if (c[0] !== fr || c[1] !== fg || c[2] !== fb) { fr = c[0]; fg = c[1]; fb = c[2]; fill = css(c); }
    return fill;
  }
  /** world units per css pixel */
  const unit = () => 1 / Math.max(0.05, app.view.scale || 1);
  function ringSize(tool, size) {
    let R = Math.max(12 + 24 * size, 15 * unit());
    if (tool === 'tube') R = Math.max(R, toolRadius('tube', size) * 1.3);
    return R;
  }

  /** target of the opening: idle breathing, or how much is coming */
  const wants = (m, s) => {
    if (!s) return 0.035 + 0.02 * Math.sin(m.t * 2.2);
    if (s.feed < 0) return s.feed;
    const pulse = 1 + 0.1 * Math.sin(m.t * 26) * s.feed;
    return (0.06 + s.feed * lerp(0.62, 0.95, app.store.state.brush.size)) * pulse;
  };

  function drawGhostRings(ctx, x, y, tool, size, m, s) {
    if (sym.n < 2) return;
    ctx.globalAlpha = 0.4;
    for (let k = 1; k < sym.n; k++) {
      sym.map(k, x, y);
      if (sym.x < -60 || sym.y < -60 || sym.x > app.doc.w + 60 || sym.y > app.doc.h + 60) continue;
      if (PUCKER[tool]) drawPucker(ctx, sym.x, sym.y, ringSize(tool, size) * 0.9, m, s ? colour() : '', true);
      else ring(ctx, sym.x, sym.y, toolRadius(tool, size), unit(), 0.9);
    }
    ctx.globalAlpha = 1;
  }

  /* the slingshot: fork at the press point, rubber to the pointer, dotted arc to the landing */
  function drawSling(ctx, s, R, m) {
    const u = unit(), x0 = s.downX, y0 = s.downY, x1 = s.tx, y1 = s.ty;
    flingShot(x0 - x1, y0 - y1, shot);
    if (shot.pull < 10) return;
    const px = -(y0 - y1) / shot.pull, py = (x0 - x1) / shot.pull, w = R * 1.35;
    for (let k = 0; k < sym.n; k++) {
      ctx.globalAlpha = k ? 0.35 : 1;
      const lift = shot.vz, T = shot.time;
      for (let i = 1; i <= 16; i++) {
        const t = (i / 16) * T, z = lift * t - 1300 * t * t;
        sym.map(k, x0 + shot.vx * t, y0 + shot.vy * t);
        const r = (2 + 2.4 * (z / 110)) * u, y = sym.y - z * 0.35; // higher = bigger and lifted, so it reads as an arc
        ctx.beginPath(); ctx.arc(sym.x, y, r + 1.2 * u, 0, TAU); ctx.fillStyle = 'rgba(40,20,12,0.6)'; ctx.fill();
        ctx.beginPath(); ctx.arc(sym.x, y, r, 0, TAU); ctx.fillStyle = '#fff6e4'; ctx.fill();
      }
      sym.map(k, x0 + shot.vx * T, y0 + shot.vy * T);
      ring(ctx, sym.x, sym.y, toolRadius('fling', app.store.state.brush.size) * 0.9, u, 1);
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = 'round';
    const thin = lerp(9, 3.5, shot.power) * u; // rubber gets thinner as it stretches
    for (let pass = 0; pass < 2; pass++) {
      ctx.lineWidth = pass ? thin : thin + 3 * u; ctx.strokeStyle = pass ? '#e8a24c' : '#4a2410';
      for (let e = -1; e <= 1; e += 2) {
        const hum = Math.sin(m.t * 70 + e) * shot.power * 1.6 * u;
        ctx.beginPath(); ctx.moveTo(x0 + px * w * e, y0 + py * w * e);
        ctx.quadraticCurveTo((x0 + x1) / 2 + px * (w * 0.7 * e + hum), (y0 + y1) / 2 + py * (w * 0.7 * e + hum), x1 + px * R * 0.55 * e, y1 + py * R * 0.55 * e);
        ctx.stroke();
      }
    }
    for (let e = -1; e <= 1; e += 2) {
      ctx.beginPath(); ctx.arc(x0 + px * w * e, y0 + py * w * e, 6 * u, 0, TAU);
      ctx.fillStyle = '#8a5a34'; ctx.fill(); ctx.lineWidth = 2 * u; ctx.strokeStyle = '#3a1c0c'; ctx.stroke();
    }
    // the load, in its sling
    ctx.beginPath(); ctx.arc(x1, y1, R * 0.82, 0, TAU);
    ctx.fillStyle = colour(); ctx.fill(); ctx.lineWidth = 2.4 * u; ctx.strokeStyle = 'rgba(40,18,10,0.85)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(x1 - R * 0.28, y1 - R * 0.3, R * 0.17, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
  }

  function drawStampGhost(ctx, p) {
    const u = unit();
    for (let k = 0; k < sym.n; k++) {
      sym.map(k, p.x, p.y);
      const q = shapePose;
      q.x = sym.x; q.y = sym.y; q.h = p.h;
      sym.vec(k, Math.sin(p.tilt), -Math.cos(p.tilt));
      q.tilt = Math.atan2(sym.vx, -sym.vy);
      ctx.globalAlpha = k ? 0.3 : 0.5;
      ctx.beginPath(); traceStamp(ctx, q);
      ctx.fillStyle = colour(); ctx.fill();
      ctx.globalAlpha = k ? 0.35 : 0.9;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(40,18,10,0.55)'; ctx.stroke();
      ctx.lineWidth = 1.2 * u; ctx.strokeStyle = 'rgba(255,246,228,0.9)'; ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  const shapePose = { x: 0, y: 0, h: 0, tilt: 0 };

  function one(ctx, tool, x, y, m, s) {
    const size = app.store.state.brush.size, u = unit();
    if (tool === 'poke') {
      if (s) ring(ctx, x, y, 26 * u * (1 + 0.1 * Math.sin(m.t * 8)), u, 0.8); else ring(ctx, x, y, 7 * u, u, 0.55);
      return;
    }
    const single = tool === 'eyes' || tool === 'flies' || tool === 'stink' || tool === 'well';
    sym.update(single ? 1 : undefined);
    const R = toolRadius(tool, size);
    if (PUCKER[tool]) {
      const Rr = ringSize(tool, size);
      if (tool === 'stamp') {
        if (s) stampPose(s, size, pose); else { pose.x = x; pose.y = y; pose.tilt = 0; pose.h = toolRadius('stamp', size) * 2; }
        drawStampGhost(ctx, pose);
      } else if (tool === 'fling') { if (s) drawSling(ctx, s, Rr, m); else ring(ctx, x, y, R, u, 0.55); }
      else ring(ctx, x, y, R, u, s ? 0.4 : 0.7);
      let cx = x, cy = y;
      if (tool === 'fling' && s) { cx = s.downX; cy = s.downY; } // it comes out where you pressed
      drawGhostRings(ctx, cx, cy, tool, size, m, s);
      const k = tool === 'stamp' ? 0.7 : 1;
      drawPucker(ctx, cx + (s ? s.nozX * 0.8 : 0), cy + (s ? s.nozY * 0.8 : 0), Rr * k, m, s ? colour() : '', false);
      return;
    }
    drawGhostRings(ctx, x, y, tool, size, m, s);
    drawToolCursor(ctx, tool, x, y, R, u, m, s, app.store.state.brush, colour());
  }

  return {
    attach(s) { s.mouth = s.type === 'touch' ? new Mouth() : main; },
    release(s) {
      const m = s.mouth;
      m.v += s.kick * 9 - 6; // springs shut, past closed, and wobbles back
      s.kick = 0;
      if (s.type === 'touch') { m.fade = 1; leaving.push({ m, tool: s.tool, x: s.tx, y: s.ty }); if (leaving.length > 10) leaving.shift(); }
    },
    update(dt) {
      let held = false;
      for (const s of strokes) {
        const m = s.mouth;
        if (m === main) held = true;
        m.update(dt, wants(m, s), s.tx, s.ty, s.kick);
        s.kick = 0;
      }
      if (!held) main.update(dt, wants(main, null), pointer.x, pointer.y, 0);
      for (let i = leaving.length - 1; i >= 0; i--) {
        const l = leaving[i];
        l.m.update(dt, 0, l.x, l.y, 0);
        l.m.fade -= dt / 0.24;
        if (l.m.fade <= 0) leaving.splice(i, 1);
      }
    },
    draw(ctx) {
      const st = app.store.state;
      ctx.save();
      let held = false;
      for (const s of strokes) { if (s.mouth === main) held = true; one(ctx, s.tool, s.tx, s.ty, s.mouth, s); }
      if (!held && pointer.inside && pointer.type !== 'touch') one(ctx, st.museum ? 'poke' : st.tool, pointer.x, pointer.y, main, null);
      for (const l of leaving) {
        if (!PUCKER[l.tool]) continue;
        ctx.globalAlpha = sat(l.m.fade * 1.6);
        drawPucker(ctx, l.x, l.y, ringSize(l.tool, st.brush.size), l.m, '', true);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    },
  };
}
