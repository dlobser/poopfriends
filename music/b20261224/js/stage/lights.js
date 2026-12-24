// Stage lighting for the music video: follow-spot, colour washes, sweeping beams, a mirror ball with
// drifting dots, a glow that breathes with the sound level, a vignette and a soft firework flash.
//
// Every soft light is a tiny canvas painted once (a texture); the stage draws them into its one
// canvas each frame with drawImage, stretched, turned and faded. No gradients are built per frame.
// The stage calls drawBack / drawFront inside the set (set coordinates, under the camera),
// drawBall with the proscenium (world coordinates) and drawScreen last (screen coordinates).
// Safety: nothing strobes. The flash is rate-limited (well under 3 a second) and low contrast, the
// level glow is smoothed, and prefers-reduced-motion switches the moving lights off.

import { PALETTE, INK, clamp, rand, pick, weighted, tween, bezier, EASE_IO } from './set.js';

const TAU = Math.PI * 2, RAD = Math.PI / 180;
const SHADE = 384, HOLE = 16;         // follow-spot texture size and the radius of its bright hole
const WARM = ['#FF4FA3', '#FFD23F', '#FF8A3D', '#C4B5FD'];
const COOL = ['#38BDF8', '#3DDC97', '#C4B5FD', '#7C3AED', '#FF4FA3'];
const SPOT_EASE = bezier(0.3, 0.8, 0.3, 1), DROP_EASE = bezier(0.3, 1.3, 0.5, 1);

function tex(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};

export function createLights({ geo, audio, reduced = () => false, cfg = () => ({ lights: 2 }) }) {
  // ---------- textures ----------
  const beamTex = [0, 1, 2, 3].map(() => tex(32, 128));
  const shade = tex(SHADE, SHADE), cone = tex(64, 128);
  const washTex = [tex(48, 48), tex(48, 48)];
  const dots1 = tex(256, 256), dots2 = tex(256, 256);
  const glow = tex(64, 32), vig = tex(64, 64);
  let ballTex = null, ballSize = 0;

  {
    const c = shade.getContext('2d'), m = SHADE / 2;
    const g = c.createRadialGradient(m, m, HOLE * 0.72, m, m, HOLE * 1.5);
    g.addColorStop(0, 'rgba(26,16,35,0)');
    g.addColorStop(1, 'rgba(26,16,35,1)');
    c.fillStyle = g;
    c.fillRect(0, 0, SHADE, SHADE);
    const w = c.createRadialGradient(m, m, 0, m, m, HOLE * 1.1);
    w.addColorStop(0, 'rgba(255,244,190,.16)');
    w.addColorStop(1, 'rgba(255,244,190,0)');
    c.fillStyle = w;
    c.fillRect(0, 0, SHADE, SHADE);
  }
  {
    const c = cone.getContext('2d');
    for (let i = 0; i < 4; i++) {            // nested trapezoids give the cone soft sides
      const k = 1 - i * 0.2, g = c.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, 'rgba(255,248,231,.02)');
      g.addColorStop(1, 'rgba(255,244,190,.075)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(32 - 4 * k, 0); c.lineTo(32 + 4 * k, 0); c.lineTo(32 + 31 * k, 128); c.lineTo(32 - 31 * k, 128);
      c.closePath(); c.fill();
    }
  }
  {
    const c = vig.getContext('2d'), g = c.createRadialGradient(32, 32, 20, 32, 32, 46);
    g.addColorStop(0, 'rgba(26,16,35,0)');
    g.addColorStop(1, 'rgba(26,16,35,.62)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  }
  function paintGlow(color) {
    const c = glow.getContext('2d');
    c.clearRect(0, 0, 64, 32);
    c.save();
    c.translate(32, 32); c.scale(1.5, 1);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 30);
    g.addColorStop(0, rgba(color, 0.95));
    g.addColorStop(0.5, rgba(color, 0.4));
    g.addColorStop(1, rgba(color, 0));
    c.fillStyle = g;
    c.fillRect(-32, -32, 64, 32);
    c.restore();
  }
  function paintWash(canvas, colors) {
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, 48, 48);
    colors.forEach((col, i) => {
      const x = rand(8, 40), y = i === 0 ? rand(4, 18) : rand(10, 44), r = rand(20, 34);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgba(col, 0.95));
      g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g;
      c.fillRect(0, 0, 48, 48);
    });
  }
  function paintBeam(canvas, color) {
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, 32, 128);
    for (let i = 0; i < 4; i++) {
      const k = 1 - i * 0.22, g = c.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, rgba(color, 0.34));
      g.addColorStop(0.75, rgba(color, 0.1));
      g.addColorStop(1, rgba(color, 0));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(16 - 2.5 * k, 0); c.lineTo(16 + 2.5 * k, 0); c.lineTo(16 + 15.5 * k, 128); c.lineTo(16 - 15.5 * k, 128);
      c.closePath(); c.fill();
    }
  }
  function paintDots(canvas, colors, n) {
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, 256, 256);
    for (let i = 0; i < n; i++) {
      const a = rand(TAU), d = Math.sqrt(Math.random()) * 124, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, r = rand(2.2, 4.6);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      const col = pick(colors);
      g.addColorStop(0, rgba(col, 0.8));
      g.addColorStop(0.4, rgba(col, 0.42));
      g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  // the mirror ball: an inked ball with tile lines, painted at the size it is shown
  function paintBall(d, bw, px) {
    ballSize = d;
    const s = Math.max(16, Math.round(d * px));
    if (ballTex) ballTex.width = ballTex.height = 0;       // the old one is emptied, not left for the collector
    ballTex = tex(s, s);
    const c = ballTex.getContext('2d'), r = s / 2, lw = bw * (s / d);
    c.save();
    c.beginPath(); c.arc(r, r, r - lw / 2, 0, TAU); c.clip();
    const g = c.createRadialGradient(s * 0.34, s * 0.3, 0, s * 0.34, s * 0.3, s * 0.82);
    g.addColorStop(0, '#fff'); g.addColorStop(0.12, '#fff'); g.addColorStop(0.13, '#C4B5FD'); g.addColorStop(0.55, '#C4B5FD'); g.addColorStop(1, '#7C3AED');
    c.fillStyle = g; c.fillRect(0, 0, s, s);
    c.fillStyle = 'rgba(26,16,35,.5)';
    const inner = s - 2 * lw;
    for (let k = 0; k < 5; k++) {
      const at = lw + inner * (0.17 + k * 0.2);
      c.fillRect(at, 0, inner * 0.03, s);
      c.fillRect(0, at, s, inner * 0.03);
    }
    c.restore();
    c.strokeStyle = INK; c.lineWidth = lw;
    c.beginPath(); c.arc(r, r, r - lw / 2, 0, TAU); c.stroke();
  }
  paintGlow('#FFD23F');
  paintDots(dots1, ['#FFF8E7', '#FFD23F', '#C4B5FD'], 46);
  paintDots(dots2, ['#FF4FA3', '#38BDF8', '#3DDC97', '#FFF8E7'], 34);

  // ---------- state ----------
  let on = false, look = 'plain', top = 0, env = 0, pulse = 0, buf = null, lastFlash = 0, flashAt = -1e9, targets = [], glowCol = '', lit = false;
  let coneSide = 1, footMode = '', t0 = performance.now();
  const wash = [tween(0), tween(0)], discoA = tween(0), vigA = tween(0), beamsA = tween(0), shadeA = tween(0), coneA = tween(0);
  const drop = tween(0, DROP_EASE);
  const spot = { x: tween(0, SPOT_EASE), y: tween(0, SPOT_EASE), r: tween(40, SPOT_EASE), ax: tween(0, SPOT_EASE), ay: tween(0, SPOT_EASE) };
  const beams = [0, 1, 2, 3].map(() => ({ x: 0, a0: -30, a1: 30, dur: 4 }));

  const palette = () => (geo.night ? COOL : WARM.concat(COOL));

  function setWash(level) {
    const next = 1 - top;
    if (level > 0) {
      const cols = [pick(palette()), pick(palette()), pick(PALETTE.slice(0, 6))];
      paintWash(washTex[next], cols);
      const g = cols[0];
      if (g !== glowCol) { glowCol = g; paintGlow(geo.night ? g : '#FFD23F'); }
    }
    wash[next].go(level, 1.6);
    wash[top].go(0, 1.6);
    top = next;
  }

  // Where the follow-spot should be, in set coordinates. `snap` puts it there at once.
  function placeSpot(snap = false) {
    const list = targets.map((id) => geo.actors.get(id)).filter(Boolean);
    if (!list.length) return false;
    let x = 0, y = 0, hmax = 0;
    for (const a of list) { x += a.x; y += a.feet - a.h * 0.52; hmax = Math.max(hmax, a.h); }
    x = x / list.length - geo.set.x; y = y / list.length - geo.set.y;
    const spread = list.length > 1 ? Math.abs(list[0].x - list[list.length - 1].x) / 2 : 0;
    const r = hmax * 0.66 + spread;
    const vals = { x, y, r, ax: x + coneSide * geo.set.h * 0.22, ay: -geo.set.h * 0.04 };
    for (const k of Object.keys(vals)) { if (snap || !lit) spot[k].set(vals[k]); else spot[k].go(vals[k], 0.5); }
    return true;
  }

  function aimBeams() {
    const { set } = geo;
    const cols = [pick(palette()), pick(palette()), pick(palette()), pick(palette())];
    beams.forEach((b, i) => {
      paintBeam(beamTex[i], cols[i]);
      b.x = set.w * (0.16 + i * 0.227);
      const a0 = rand(-46, -8), a1 = rand(8, 46), flip = Math.random() < 0.5;
      b.a0 = flip ? a1 : a0; b.a1 = flip ? a0 : a1;
      b.dur = rand(2.4, 5.6);
    });
  }

  // look: 'plain' | 'wash' | 'beams' | 'spot' | 'disco'; ids = who the follow-spot should find
  function setLook(name, ids = []) {
    look = name;
    targets = ids.slice(0, 2);
    const calm = reduced() || cfg().lights < 1;
    if (name === 'disco' && (calm || !geo.night)) name = look = 'wash';
    if (name === 'beams' && calm) name = look = 'wash';
    const washLevel = { plain: geo.night ? 0.1 : 0, wash: geo.night ? 0.26 : 0.2, beams: 0.12, spot: 0.08, disco: 0.2 }[name] ?? 0;
    setWash(washLevel);
    if (name === 'beams' || name === 'disco') aimBeams();
    beamsA.go(name === 'beams' ? 1 : name === 'disco' ? 0.55 : 0, 1);
    discoA.go(name === 'disco' ? 0.5 : 0, 1.4);
    drop.go(name === 'disco' ? 1 : 0, 0.7);
    vigA.go(name === 'spot' ? 0.75 : geo.night ? 0.6 : 0.3, 1.2);
    // footlights: chase one way, the other way, or all breathing together
    footMode = reduced() ? '' : pick(['', '', 'fl-rev', 'fl-all']);
    follow(ids);
  }

  // Move the follow-spot to these characters (only lit in the 'spot' look).
  function follow(ids = []) {
    targets = ids.slice(0, 2);
    coneSide = Math.random() < 0.5 ? -1 : 1;
    const now = look === 'spot' && placeSpot();
    lit = now;
    shadeA.go(now ? (geo.night ? 0.56 : 0.4) : 0, 0.7);
    coneA.go(now ? 1 : 0, 0.7);
  }

  function randomLook(hasSubject) {
    return weighted(geo.night
      ? [['plain', 0.6], ['wash', 1.2], ['beams', 1.3], ['disco', 1.3], ['spot', hasSubject ? 1.8 : 0]]
      : [['plain', 2], ['wash', 1.5], ['beams', 1.1], ['spot', hasSubject ? 1 : 0]]) ?? 'plain';
  }

  // A soft, slow "whoomp" of light for a firework. Never more often than every 900 ms.
  function flash(now = performance.now()) {
    if (reduced() || now - lastFlash < 900) return;
    lastFlash = flashAt = now;
  }

  function level() {
    const an = audio.analyser?.();
    if (!an) return -1;
    if (!buf || buf.length !== an.fftSize) buf = new Uint8Array(an.fftSize);
    an.getByteTimeDomainData(buf);
    let peak = 0;
    for (let i = 0; i < buf.length; i += 4) {
      const v = Math.abs(buf[i] - 128);
      if (v > peak) peak = v;
    }
    return peak / 128;
  }

  function onStep(ids) {
    if (ids.length) pulse = Math.min(1, 0.35 + ids.length * 0.2);     // stands in for the meter before audio unlocks
  }

  let meter = 0, target = 0;
  function tick(dt) {
    if (!on) return;
    meter -= dt;
    if (meter <= 0) {                    // the sound level is read 20 times a second; the glow is smoothed anyway
      meter = 0.05;
      const lv = level();
      target = lv < 0 ? pulse : clamp(lv * 1.5, 0, 1);
    }
    pulse *= Math.exp(-dt / 0.22);
    // quick-ish rise, slow fall: the glow breathes with the music instead of flickering on each note
    env += (target - env) * (1 - Math.exp(-dt / (target > env ? 0.09 : 0.45)));
  }

  function enable(yes) {
    on = !!yes;
    t0 = performance.now();
    if (!on) {
      for (const t of [wash[0], wash[1], discoA, vigA, beamsA, shadeA, coneA, drop]) t.set(0);
      footMode = '';
      env = 0; lit = false; flashAt = -1e9;
    }
  }

  // Sizes that follow the stage.
  function layout() {
    if (on) { if (look === 'beams' || look === 'disco') aimBeams(); placeSpot(true); }
  }

  // ---------- drawing ----------
  const img = (c, t, x, y, w, h, a) => { if (a > 0.004) { c.globalAlpha = a; c.drawImage(t, x, y, w, h); } };

  // behind the cast, in set coordinates
  function drawBack(c, now) {
    const a = beamsA.at(now);
    if (!on || a <= 0.004) return;
    const { set } = geo, sx = set.h * 0.2 / 32, sy = set.h * 1.2 / 128, t = (now - t0) / 1000;
    c.globalAlpha = a;
    beams.forEach((b, i) => {
      const p = (t / b.dur) % 2, u = EASE_IO(p < 1 ? p : 2 - p);
      c.save();
      c.translate(b.x, -set.h * 0.05);
      c.rotate((b.a0 + (b.a1 - b.a0) * u) * RAD);
      c.drawImage(beamTex[i], -16 * sx, 0, 32 * sx, 128 * sy);
      c.restore();
    });
    c.globalAlpha = 1;
  }

  // in front of the cast, in set coordinates: the follow-spot's cone and the dark around its pool
  function drawFront(c, now) {
    if (!on) return;
    const ca = coneA.at(now), sa = shadeA.at(now);
    if (ca <= 0.004 && sa <= 0.004) return;
    const x = spot.x.at(now), y = spot.y.at(now), r = spot.r.at(now);
    if (ca > 0.004) {
      const ax = spot.ax.at(now), ay = spot.ay.at(now), dx = x - ax, dy = y + r * 0.35 - ay, len = Math.hypot(dx, dy), sx = r * 2.1 / 64;
      c.save();
      c.globalAlpha = ca;
      c.translate(ax, ay);
      c.rotate(Math.atan2(-dx, dy));
      c.drawImage(cone, -32 * sx, 0, 64 * sx, len);
      c.restore();
    }
    const k = r / HOLE;
    img(c, shade, x - SHADE / 2 * k, y - SHADE / 2 * k, SHADE * k, SHADE * k, sa);
    c.globalAlpha = 1;
  }

  // the mirror ball, in world coordinates (drawn with the proscenium, before the curtains)
  function drawBall(c, now, px) {
    const k = drop.at(now);
    if (!on || k <= 0.004) return;
    const { set, vd } = geo, d = clamp(set.h * 0.11, 22, 84), bw = clamp(Math.round(set.h / 90), 3, 6);
    if (!ballTex || Math.abs(ballSize - d) > 0.5) paintBall(d, bw, Math.max(2, px));
    const x = set.x + set.w / 2, y = set.y + vd * 0.9 + (k - 1) * d * 2.6, sway = Math.sin((now - t0) / 3100 * TAU) * 1.2 * RAD;
    c.save();
    c.fillStyle = INK;
    c.fillRect(x - bw / 2, y - d * 2.96, bw, d * 3);            // the string it hangs from
    c.translate(x, y + d / 2);
    if (!reduced()) c.rotate(sway);
    c.drawImage(ballTex, -d / 2, -d / 2, d, d);
    c.restore();
  }

  // over everything, in screen coordinates
  function drawScreen(c, now) {
    if (!on) return;
    const { W, H } = geo, t = (now - t0) / 1000, still = reduced();
    // washes drift slowly about
    const drift = [
      { secs: 23, from: [-0.09, -0.06, -10, 1], to: [0.09, 0.07, 12, 1] },
      { secs: 31, from: [0.08, 0.06, 14, 1.1], to: [-0.09, -0.06, -10, 1] },
    ];
    for (let i = 0; i < 2; i++) {
      const a = wash[i].at(now);
      if (a <= 0.004) continue;
      const d = drift[i], p = still ? 0 : (t / d.secs) % 2, u = EASE_IO(p < 1 ? p : 2 - p), m = (k) => d.from[k] + (d.to[k] - d.from[k]) * u;
      c.save();
      c.globalAlpha = a;
      c.translate(W / 2 + m(0) * W * 1.7, H / 2 + m(1) * H * 1.7);
      c.rotate(m(2) * RAD);
      c.scale(m(3), m(3));
      c.drawImage(washTex[i], -W * 0.85, -H * 0.85, W * 1.7, H * 1.7);
      c.restore();
    }
    const da = discoA.at(now);
    if (da > 0.004) {
      const s = Math.hypot(W, H) * 1.25;
      c.globalAlpha = da;
      [[dots1, 30, 1], [dots2, 41, -1]].forEach(([tx, secs, dir], i) => {
        if (i && cfg().lights < 2) return;                    // one field of dots is enough on a small device
        c.save();
        c.translate(W / 2, H / 2);
        c.rotate(dir * (t / secs) * TAU);
        c.drawImage(tx, -s / 2, -s / 2, s, s);
        c.restore();
      });
    }
    img(c, glow, 0, H * 0.36, W, H * 0.64, still ? 0.16 : 0.08 + env * (geo.night ? 0.3 : 0.2));
    img(c, vig, 0, 0, W, H, vigA.at(now));
    const f = (now - flashAt) / 800;
    if (f >= 0 && f < 1) {                                    // 0 -> .15 -> 0, ease-out
      c.globalAlpha = 0.15 * (f < 0.2 ? f / 0.2 : 1 - (f - 0.2) / 0.8);
      c.fillStyle = '#FFF8E7';
      c.fillRect(0, 0, W, H);
    }
    c.globalAlpha = 1;
  }

  return { enable, layout, setLook, follow, randomLook, flash, onStep, tick, drawBack, drawFront, drawBall, drawScreen, look: () => look, footMode: () => footMode, isOn: () => on };
}
