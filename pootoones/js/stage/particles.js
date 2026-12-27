// Every loose bit of sparkle on the stage: fireworks, confetti, floating music notes (drawn as
// shapes, never font glyphs), cauldron bubbles and fireflies. Drawn into the stage's one canvas.
//
// Particles live either in screen space ('s': fireworks, confetti) or in world space ('w': notes,
// bubbles, fireflies, which belong to a character or the scenery and so move with the camera).
// The stage draws the world ones under its camera transform and the screen ones on top of everything.
// How many there may be, and how lavish a burst is, comes from the quality level (cfg()).

import { PALETTE, clamp, rand, pick, chance } from './set.js';

const TAU = Math.PI * 2;
const BRIGHT = PALETTE.slice(0, 6);

export function createParticles({ reduced = () => false, cfg = () => ({ cap: 420, amount: 1, trails: true }) } = {}) {
  const P = [];
  let W = 0, H = 0, night = false, ctx = null;
  const cap = () => cfg().cap;

  // a soft dot of light, painted once and stamped for every firefly whatever the zoom
  const glowDot = document.createElement('canvas');
  glowDot.width = glowDot.height = 64;
  {
    const c = glowDot.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,252,225,1)');
    g.addColorStop(0.16, 'rgba(255,236,140,.85)');
    g.addColorStop(0.45, 'rgba(255,210,63,.26)');
    g.addColorStop(1, 'rgba(255,210,63,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  }

  function resize(w, h) { W = w; H = h; }

  function add(p) {
    if (P.length >= cap()) {
      const i = P.findIndex((q) => q.k === 'spark' || q.k === 'conf');
      P.splice(i < 0 ? 0 : i, 1);
    }
    p.age = 0;
    P.push(p);
    return p;
  }
  const amount = (n) => Math.max(1, Math.round(n * cfg().amount * (reduced() ? 0.5 : 1)));

  // ---------- makers ----------
  // A rocket climbs from the bottom of the screen and bursts at (x, y). `unit` sets the burst's size.
  function firework(x, y, unit = Math.min(W, H)) {
    const life = rand(0.5, 0.8);
    add({ k: 'rocket', sp: 's', x0: x + rand(-0.12, 0.12) * unit, y0: H + 10, x, y, life, unit, color: pick(BRIGHT), wob: rand(TAU), trail: 0 });
  }
  function burst(x, y, unit) {
    const style = pick(['round', 'round', 'double', 'willow', 'star', 'heart']);
    const c1 = pick(BRIGHT);
    let c2 = pick(BRIGHT);
    if (c2 === c1) c2 = '#FFF8E7';
    const n = amount(style === 'double' ? 44 : 34);
    const R = unit * rand(0.2, 0.3), drag = 2.3, turn = rand(TAU);
    add({ k: 'pop', sp: 's', x, y, life: 0.3, size: R * 0.55, color: c2, rot: turn });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + turn;
      let ux = Math.cos(a), uy = Math.sin(a), sp = 1, color = c1, life = rand(0.9, 1.35), g = 0.22;
      if (style === 'round') sp = rand(0.86, 1.06);
      else if (style === 'double') { sp = i % 2 ? 1 : 0.55; color = i % 2 ? c1 : c2; }
      else if (style === 'willow') { sp = rand(0.5, 1); g = 0.5; life = rand(1.3, 1.8); }
      else if (style === 'star') sp = 0.62 + 0.38 * Math.abs(Math.cos(2.5 * (a - turn)));
      else if (style === 'heart') {
        const t = (i / n) * TAU;
        ux = 16 * Math.pow(Math.sin(t), 3) / 17;
        uy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17;
        color = i % 5 ? c1 : c2;
      }
      add({ k: 'spark', sp: 's', x, y, vx: ux * sp * R * drag, vy: uy * sp * R * drag, g: g * unit, drag, life, size: unit * rand(0.009, 0.016) + 1.6, color });
    }
  }
  // A cannon of paper bits from (x, y) heading up and towards `dir` (-1 left, +1 right).
  function confetti(x, y, dir = 1, unit = Math.min(W, H)) {
    const n = amount(46);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + dir * rand(0.15, 0.95), v = unit * rand(0.7, 1.75);
      add({ k: 'conf', sp: 's', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: unit * 1.15, drag: 1.5, life: rand(1.7, 2.9),
        size: unit * rand(0.014, 0.026) + 2, color: pick(BRIGHT), rot: rand(TAU), vr: rand(-9, 9), flip: rand(TAU), vf: rand(6, 14) });
    }
  }
  // A little eighth note (or a pair) floating up from a player, in world space.
  function note(x, y, unit, color = pick(BRIGHT)) {
    if (P.length > cap() * 0.8) return;
    add({ k: 'note', sp: 'w', x, y, vx: rand(-0.12, 0.12) * unit, vy: -rand(0.3, 0.5) * unit, life: rand(1.0, 1.5), size: unit * rand(0.045, 0.062),
      color, sway: rand(TAU), swayAmp: unit * rand(0.03, 0.07), rot: rand(-0.3, 0.3), two: chance(0.3) });
  }
  // A puff of air from somebody's bum, in world space: a soft lump or three, drifting off to `dir` (-1 left, 1 right).
  const puffs = ['#d9d6a0', '#cfd9a2', '#e2cfa6'].map((col) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const c = cv.getContext('2d');
    for (const [px, py, r] of [[24, 36, 17], [40, 34, 18], [32, 24, 16]]) {
      const g = c.createRadialGradient(px - r * 0.35, py - r * 0.4, 1, px, py, r);
      g.addColorStop(0, '#fffdf0'); g.addColorStop(0.5, col); g.addColorStop(0.86, col); g.addColorStop(1, 'rgba(190,190,130,0)');
      c.fillStyle = g; c.beginPath(); c.arc(px, py, r, 0, TAU); c.fill();
    }
    return cv;
  });
  function puff(x, y, unit, dir = 1, big = 1) {
    const n = big > 1.2 ? 4 : P.length > cap() * 0.6 ? 1 : 2;
    for (let i = 0; i < n; i++) {
      add({ k: 'puff', sp: 'w', x, y, vx: dir * rand(0.22, 0.55) * unit * (0.7 + 0.3 * big), vy: -rand(0.02, 0.16) * unit, life: rand(0.42, 0.72) * (0.8 + 0.2 * big), size: unit * rand(0.05, 0.085) * big, rot: rand(TAU), vr: rand(-1.5, 1.5), pic: pick(puffs) });
    }
  }
  function bubbles(x, y, unit, n = 4) {
    for (let i = amount(n); i > 0; i--) {
      add({ k: 'bub', sp: 'w', x: x + rand(-0.12, 0.12) * unit, y: y + rand(-0.03, 0.03) * unit, vx: rand(-0.05, 0.05) * unit, vy: -rand(0.16, 0.36) * unit,
        life: rand(1.1, 2), size: unit * rand(0.022, 0.05), color: pick(['#3DDC97', '#3DDC97', '#C4B5FD', '#FF4FA3']), sway: rand(TAU), swayAmp: unit * rand(0.02, 0.05) });
    }
  }
  // Fireflies drift about inside `rect` (world space) until clear('fly').
  function fireflies(rect, n = 14) {
    clear('fly');
    for (let i = amount(n); i > 0; i--) {
      add({ k: 'fly', sp: 'w', life: Infinity, bx: rect.x + rand(rect.w), by: rect.y + rand(rect.h), x: 0, y: 0,
        ax: rand(0.03, 0.09) * rect.w, ay: rand(0.03, 0.08) * rect.h, fx: rand(0.15, 0.4), fy: rand(0.2, 0.5), ph: rand(TAU), blink: rand(0.7, 1.6), size: rect.h * rand(0.016, 0.028) + 4 });
    }
  }
  function clear(kind) {
    for (let i = P.length - 1; i >= 0; i--) if (!kind || P[i].k === kind) P.splice(i, 1);
  }

  // ---------- step ----------
  function update(dt) {
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.age += dt;
      if (p.age >= p.life) {
        P.splice(i, 1);
        if (p.k === 'rocket') burst(p.x, p.y, p.unit);
        continue;
      }
      switch (p.k) {
        case 'rocket': {
          const u = p.age / p.life, e = 1 - (1 - u) * (1 - u);
          p.cx = p.x0 + (p.x - p.x0) * e + Math.sin(p.wob + u * 14) * p.unit * 0.008 * (1 - u);
          p.cy = p.y0 + (p.y - p.y0) * e;
          p.trail -= dt;
          if (p.trail <= 0 && cfg().trails) {
            p.trail = 0.04;
            add({ k: 'spark', sp: 's', x: p.cx, y: p.cy, vx: rand(-20, 20), vy: rand(20, 70), g: 0, drag: 2, life: rand(0.25, 0.45), size: p.unit * 0.005 + 1, color: '#FFD23F' });
          }
          break;
        }
        case 'spark': case 'conf': {
          const d = Math.exp(-p.drag * dt);
          p.vx *= d; p.vy = p.vy * d + p.g * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.k === 'conf') { p.rot += p.vr * dt; p.flip += p.vf * dt; p.x += Math.sin(p.flip * 0.5) * 22 * dt; }
          break;
        }
        case 'note': case 'bub':
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vy *= Math.exp(-0.6 * dt);
          p.sway += dt * 3.2;
          break;
        case 'puff': {
          const d = Math.exp(-3.2 * dt);
          p.vx *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
          break;
        }
        case 'fly':
          p.ph += dt;
          p.x = p.bx + Math.sin(p.ph * p.fx) * p.ax + Math.sin(p.ph * p.fx * 2.7) * p.ax * 0.3;
          p.y = p.by + Math.cos(p.ph * p.fy) * p.ay;
          break;
        default:
      }
    }
  }

  // ---------- draw ----------
  function drawNoteShape(s, color, two) {
    const lw = Math.max(1.2, s * 0.18);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const stem = (x) => {
      ctx.beginPath();
      ctx.moveTo(x + s * 0.5, -s * 0.1);
      ctx.lineTo(x + s * 0.5, -s * 2.2);
      if (!two) ctx.quadraticCurveTo(x + s * 1.5, -s * 1.9, x + s * 1.25, -s * 1.0);
    };
    const head = (x) => {
      ctx.beginPath();
      ctx.ellipse(x, 0, s * 0.64, s * 0.46, -0.38, 0, TAU);
    };
    const xs = two ? [0, s * 1.7] : [0];
    // a roll of clay: its shade a little lower, then the note, then the light along it
    const roll = (col, w, dx, dy) => {
      ctx.save(); ctx.translate(dx, dy);
      ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = lw * w;
      for (const x of xs) { stem(x); ctx.stroke(); }
      if (two) { ctx.beginPath(); ctx.moveTo(s * 0.5, -s * 2.2); ctx.lineTo(s * 2.2, -s * 2.2); ctx.stroke(); }
      for (const x of xs) { head(x); ctx.fill(); }
      ctx.restore();
    };
    roll('rgba(40,12,40,.55)', 1.7, s * 0.09, s * 0.13);
    roll(color, 1.7, 0, 0);
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    for (const x of xs) { ctx.beginPath(); ctx.ellipse(x - s * 0.18, -s * 0.14, s * 0.26, s * 0.13, -0.5, 0, TAU); ctx.fill(); }
  }

  // A note is a dozen strokes; one that is floating is drawn from a little picture of itself instead,
  // made once for its colour and (rounded up) size on the canvas. `px` is canvas pixels per unit.
  const STAMP_SIZES = [6, 9, 13, 18, 26, 36, 52, 72, 100];
  const stamps = new Map();
  let px = 1;
  function noteStamp(s, color, two) {
    if (typeof document === 'undefined') return null;
    const want = s * px, S = STAMP_SIZES.find((v) => v >= want) ?? STAMP_SIZES[STAMP_SIZES.length - 1];
    const key = `${color}|${two ? 2 : 1}|${S}`;
    let st = stamps.get(key);
    if (!st) {
      if (stamps.size > 90) { for (const old of stamps.values()) old.cv.width = old.cv.height = 0; stamps.clear(); }
      const lw = Math.max(1.2, S * 0.18), pad = Math.ceil(lw * 1.6) + 2;
      const cv = document.createElement('canvas');
      cv.width = Math.ceil((two ? 3.3 : 2.2) * S) + pad * 2;
      cv.height = Math.ceil(2.75 * S) + pad * 2;
      const ox = Math.ceil(0.7 * S) + pad, oy = Math.ceil(2.25 * S) + pad, keep = ctx;
      ctx = cv.getContext('2d');
      ctx.translate(ox, oy);
      drawNoteShape(S, color, two);
      ctx = keep;
      st = { cv, ox, oy, q: 1, S };
      stamps.set(key, st);
    }
    st.q = st.S / s;                      // stamp pixels per unit, for this note's size
    return st;
  }

  function drawOne(p) {
    const u = p.age / p.life;
    switch (p.k) {
      case 'rocket':
        ctx.globalAlpha = 1;
        ctx.lineCap = 'round';
        ctx.strokeStyle = p.color; ctx.lineWidth = p.unit * 0.012;
        ctx.beginPath(); ctx.moveTo(p.cx, p.cy); ctx.lineTo(p.cx, p.cy + p.unit * 0.035); ctx.stroke();
        break;
      case 'spark': {
        const r = p.size * (1 - u * u * 0.7);
        ctx.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1;
        ctx.strokeStyle = p.color; ctx.lineWidth = r * 0.9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); ctx.stroke();
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
        if (r > 2.4) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(p.x - r * 0.3, p.y - r * 0.35, r * 0.34, 0, TAU); ctx.fill(); }
        break;
      }
      case 'pop': {
        // a comic "pop": a spiky star outline that opens and fades
        const R = p.size * (0.35 + 0.65 * Math.sqrt(u));
        ctx.globalAlpha = 1 - u;
        ctx.beginPath();
        for (let i = 0; i < 20; i++) {
          const a = p.rot + (i / 20) * TAU, r = i % 2 ? R : R * 0.62;
          ctx[i ? 'lineTo' : 'moveTo'](p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fillStyle = ctx.strokeStyle = '#FFF8E7'; ctx.lineWidth = p.size * 0.12; ctx.lineJoin = 'round'; ctx.fill(); ctx.stroke();
        break;
      }
      case 'conf': {
        ctx.globalAlpha = u > 0.8 ? (1 - u) / 0.2 : 1;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.flip));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1);
        if (p.size > 5) { ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 0.4); }
        ctx.restore();
        break;
      }
      case 'note': {
        ctx.globalAlpha = u < 0.12 ? u / 0.12 : u > 0.7 ? (1 - u) / 0.3 : 1;
        ctx.save();
        ctx.translate(p.x + Math.sin(p.sway) * p.swayAmp, p.y);
        ctx.rotate(p.rot + Math.sin(p.sway * 0.7) * 0.25);
        const k = 0.6 + 0.4 * Math.min(1, u * 5);
        ctx.scale(k, k);
        const st = noteStamp(p.size, p.color, p.two);
        if (st) ctx.drawImage(st.cv, -st.ox / st.q, -st.oy / st.q, st.cv.width / st.q, st.cv.height / st.q);
        else drawNoteShape(p.size, p.color, p.two);
        ctx.restore();
        break;
      }
      case 'bub': {
        const x = p.x + Math.sin(p.sway) * p.swayAmp, r = p.size * (0.5 + 0.5 * Math.min(1, u * 4));
        if (u > 0.9) {                         // pop: a ring of little ticks
          ctx.globalAlpha = (1 - u) / 0.1;
          ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1, r * 0.14); ctx.lineCap = 'round';
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU + 0.3;
            ctx.moveTo(x + Math.cos(a) * r * 1.1, p.y + Math.sin(a) * r * 1.1);
            ctx.lineTo(x + Math.cos(a) * r * 1.6, p.y + Math.sin(a) * r * 1.6);
          }
          ctx.stroke();
          break;
        }
        // a soap bubble: clear, a coloured rim, a window of light
        ctx.globalAlpha = 0.24; ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(x, p.y, r, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.85; ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1, r * 0.13); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(0.8, r * 0.18); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(x, p.y, r * 0.64, -2.6, -1.6); ctx.stroke();
        break;
      }
      case 'puff': {
        const r = p.size * (0.45 + 0.85 * Math.sqrt(u));
        ctx.globalAlpha = 0.9 * (u > 0.45 ? (1 - u) / 0.55 : 1);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.drawImage(p.pic, -r, -r, r * 2, r * 2);
        ctx.restore();
        break;
      }
      case 'fly': {
        ctx.globalAlpha = 0.3 + 0.7 * Math.max(0, Math.sin(p.ph * p.blink));
        ctx.drawImage(glowDot, p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
        break;
      }
      default:
    }
  }

  // Draw one space's particles into `c`, whose transform the stage has already set: the camera for
  // 'w' (world), the plain screen for 's'.
  // `scale` is how many canvas pixels one unit of this space covers (the camera's zoom included).
  function draw(c, space, scale = 1) {
    if (!P.length) return;
    ctx = c;
    px = scale;
    if (space === 's' && night) {              // soft glow under the sparks on night backdrops
      ctx.globalCompositeOperation = 'lighter';
      for (const p of P) {
        if (p.k !== 'spark' || p.size < 2) continue;
        ctx.globalAlpha = 0.2 * (1 - p.age / p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 2.6, 0, TAU); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    for (const p of P) if (p.sp === space) drawOne(p);
    ctx.globalAlpha = 1;
  }

  // dt in seconds (already clamped by the caller)
  function tick(dt) { if (P.length) update(dt); }

  return {
    resize, tick, draw, clear, firework, confetti, note, puff, bubbles, fireflies,
    count: () => P.length,
    has: (space) => P.some((p) => p.sp === space),
    quality: () => cfg().amount,
    setNight(on) { night = !!on; },
    debug: () => ({ n: P.length, cap: cap(), quality: cfg().amount, kinds: P.reduce((m, p) => { m[p.k] = (m[p.k] || 0) + 1; return m; }, {}) }),
  };
}
