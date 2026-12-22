// Stage lighting for the music video: follow-spot, colour washes, sweeping beams, a mirror ball with
// drifting dots, a glow that breathes with the sound level, a vignette and a soft firework flash.
//
// Every soft light is a tiny <canvas> painted once and stretched by CSS, so each one is a small
// texture the compositor moves with transform and opacity; nothing is repainted while it animates.
// Safety: nothing strobes. The flash is rate-limited (well under 3 a second) and low contrast, the
// level glow is smoothed, and prefers-reduced-motion switches the moving lights off.

import { PALETTE, clamp, rand, pick, weighted } from './set.js';

const TAU = Math.PI * 2;
const SHADE = 384, HOLE = 16;         // follow-spot texture size and the radius of its bright hole
const WARM = ['#FF4FA3', '#FFD23F', '#FF8A3D', '#C4B5FD'];
const COOL = ['#38BDF8', '#3DDC97', '#C4B5FD', '#7C3AED', '#FF4FA3'];

function tex(cls, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.className = cls;
  c.setAttribute('aria-hidden', 'true');
  return c;
}
const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};

export function createLights({ stage: stageEl, back, front, screen, pros, geo, audio, reduced = () => false }) {
  // ---------- elements ----------
  const beams = document.createElement('div');
  beams.className = 'lt-beams';
  const beamEls = [0, 1, 2, 3].map(() => {
    const b = document.createElement('div');
    b.className = 'lt-beam';
    b.append(tex('', 32, 128));
    beams.append(b);
    return b;
  });
  back.append(beams);

  const shade = tex('lt-shade', SHADE, SHADE);
  const cone = tex('lt-cone', 64, 128);
  front.append(cone, shade);

  const washA = tex('lt-wash a', 48, 48), washB = tex('lt-wash b', 48, 48);
  const disco = document.createElement('div');
  disco.className = 'lt-disco';
  const dots1 = tex('d1', 256, 256), dots2 = tex('d2', 256, 256);
  disco.append(dots1, dots2);
  const glow = tex('lt-glow', 64, 32);
  const vig = tex('lt-vig', 64, 64);
  const flashEl = document.createElement('div');
  flashEl.className = 'lt-flash';
  screen.append(washA, washB, disco, glow, vig, flashEl);

  const ball = document.createElement('div');
  ball.className = 'lt-ball';
  ball.innerHTML = '<i></i>';
  pros.prepend(ball);

  // ---------- one-off paintings ----------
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
  function paintBeam(el, color) {
    const c = el.firstChild.getContext('2d');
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
  paintGlow('#FFD23F');
  paintDots(dots1, ['#FFF8E7', '#FFD23F', '#C4B5FD'], 46);
  paintDots(dots2, ['#FF4FA3', '#38BDF8', '#3DDC97', '#FFF8E7'], 34);

  // ---------- state ----------
  let on = false, look = 'plain', washTop = washA, env = 0, pulse = 0, buf = null, lastFlash = 0, targets = [], glowCol = '';
  let coneSide = 1;

  const palette = () => (geo.night ? COOL : WARM.concat(COOL));

  function setWash(level) {
    const next = washTop === washA ? washB : washA;
    if (level > 0) {
      const cols = [pick(palette()), pick(palette()), pick(PALETTE.slice(0, 6))];
      paintWash(next, cols);
      const g = cols[0];
      if (g !== glowCol) { glowCol = g; paintGlow(geo.night ? g : '#FFD23F'); }
    }
    next.style.opacity = level;
    washTop.style.opacity = 0;
    washTop = next;
  }

  function placeSpot() {
    const list = targets.map((id) => geo.actors.get(id)).filter(Boolean);
    if (!list.length) { shade.style.opacity = 0; cone.style.opacity = 0; return false; }
    // spot centre and radius in set coordinates
    let x = 0, y = 0, hmax = 0;
    for (const a of list) { x += a.x; y += a.feet - a.h * 0.52; hmax = Math.max(hmax, a.h); }
    x = x / list.length - geo.set.x; y = y / list.length - geo.set.y;
    const spread = list.length > 1 ? Math.abs(list[0].x - list[list.length - 1].x) / 2 : 0;
    const r = hmax * 0.66 + spread;
    shade.style.transform = `translate(${(x - SHADE / 2).toFixed(1)}px,${(y - SHADE / 2).toFixed(1)}px) scale(${(r / HOLE).toFixed(3)})`;
    const ax = x + coneSide * geo.set.h * 0.22, ay = -geo.set.h * 0.04;
    const dx = x - ax, dy = y + r * 0.35 - ay, len = Math.hypot(dx, dy);
    cone.style.transform = `translate(${(ax - 32).toFixed(1)}px,${ay.toFixed(1)}px) rotate(${(Math.atan2(-dx, dy) * 180 / Math.PI).toFixed(2)}deg) scale(${(r * 2.1 / 64).toFixed(3)},${(len / 128).toFixed(3)})`;
    return true;
  }

  function aimBeams() {
    const { set } = geo;
    const cols = [pick(palette()), pick(palette()), pick(palette()), pick(palette())];
    beamEls.forEach((b, i) => {
      paintBeam(b, cols[i]);
      b.style.left = `${(set.w * (0.16 + i * 0.227)).toFixed(1)}px`;
      b.style.top = `${(-set.h * 0.05).toFixed(1)}px`;
      const a0 = rand(-46, -8), a1 = rand(8, 46), flip = Math.random() < 0.5;
      b.style.setProperty('--a0', `${flip ? a1 : a0}deg`);
      b.style.setProperty('--a1', `${flip ? a0 : a1}deg`);
      b.style.setProperty('--bd', `${rand(2.4, 5.6).toFixed(2)}s`);
      b.firstChild.style.transform = `scale(${(set.h * 0.2 / 32).toFixed(3)},${(set.h * 1.2 / 128).toFixed(3)})`;
    });
  }

  // look: 'plain' | 'wash' | 'beams' | 'spot' | 'disco'; ids = who the follow-spot should find
  function setLook(name, ids = []) {
    look = name;
    targets = ids.slice(0, 2);
    const calm = reduced();
    if (name === 'disco' && (calm || !geo.night)) name = look = 'wash';
    if (name === 'beams' && calm) name = look = 'wash';
    const washLevel = { plain: geo.night ? 0.1 : 0, wash: geo.night ? 0.26 : 0.2, beams: 0.12, spot: 0.08, disco: 0.2 }[name] ?? 0;
    setWash(washLevel);
    if (name === 'beams' || name === 'disco') aimBeams();
    beams.style.opacity = name === 'beams' ? 1 : name === 'disco' ? 0.55 : 0;
    disco.style.opacity = name === 'disco' ? 0.5 : 0;
    ball.classList.toggle('on', name === 'disco');
    vig.style.opacity = name === 'spot' ? 0.75 : geo.night ? 0.6 : 0.3;
    // footlights: chase one way, the other way, or all breathing together
    const run = calm ? '' : pick(['', '', 'fl-rev', 'fl-all']);
    for (const c of ['fl-rev', 'fl-all']) stageEl.classList.toggle(c, c === run);
    follow(ids);
  }

  // Move the follow-spot to these characters (only lit in the 'spot' look).
  function follow(ids = []) {
    targets = ids.slice(0, 2);
    coneSide = Math.random() < 0.5 ? -1 : 1;
    const lit = look === 'spot' && placeSpot();
    shade.style.opacity = lit ? (geo.night ? 0.56 : 0.4) : 0;
    cone.style.opacity = lit ? 1 : 0;
  }

  function randomLook(hasSubject) {
    return weighted(geo.night
      ? [['plain', 0.6], ['wash', 1.2], ['beams', 1.3], ['disco', 1.3], ['spot', hasSubject ? 1.8 : 0]]
      : [['plain', 2], ['wash', 1.5], ['beams', 1.1], ['spot', hasSubject ? 1 : 0]]) ?? 'plain';
  }

  // A soft, slow "whoomp" of light for a firework. Never more often than every 900 ms.
  function flash(now = performance.now()) {
    if (reduced() || now - lastFlash < 900) return;
    lastFlash = now;
    flashEl.classList.remove('go');
    void flashEl.offsetWidth;
    flashEl.classList.add('go');
  }

  function level() {
    const an = audio.analyser?.();
    if (!an) return -1;
    if (!buf || buf.length !== an.fftSize) buf = new Uint8Array(an.fftSize);
    an.getByteTimeDomainData(buf);
    let peak = 0;
    for (let i = 0; i < buf.length; i += 2) {
      const v = Math.abs(buf[i] - 128);
      if (v > peak) peak = v;
    }
    return peak / 128;
  }

  function onStep(ids) {
    if (ids.length) pulse = Math.min(1, 0.35 + ids.length * 0.2);     // stands in for the meter before audio unlocks
  }

  function tick(dt) {
    if (!on) return;
    let target = level();
    if (target < 0) target = pulse;
    else target = clamp(target * 1.5, 0, 1);
    pulse *= Math.exp(-dt / 0.22);
    // quick-ish rise, slow fall: the glow breathes with the music instead of flickering on each note
    env += (target - env) * (1 - Math.exp(-dt / (target > env ? 0.09 : 0.45)));
    glow.style.opacity = reduced() ? 0.16 : (0.08 + env * (geo.night ? 0.3 : 0.2)).toFixed(3);
  }

  function enable(yes) {
    on = !!yes;
    if (!on) {
      for (const el of [washA, washB, disco, glow, vig, shade, cone, beams]) el.style.opacity = 0;
      ball.classList.remove('on');
      flashEl.classList.remove('go');
      stageEl.classList.remove('fl-rev', 'fl-all');
      env = 0;
    }
  }

  // Sizes that follow the stage: the mirror ball and the beams' reach.
  function layout() {
    const { set, vd } = geo;
    const d = clamp(set.h * 0.11, 22, 84);
    ball.style.width = ball.style.height = `${d.toFixed(1)}px`;
    ball.style.left = `${(set.x + set.w / 2 - d / 2).toFixed(1)}px`;
    ball.style.top = `${(set.y + vd * 0.9).toFixed(1)}px`;
    const s = Math.hypot(geo.W, geo.H) * 1.25;
    for (const c of [dots1, dots2]) {
      c.style.width = c.style.height = `${s.toFixed(0)}px`;
      c.style.left = `${((geo.W - s) / 2).toFixed(0)}px`;
      c.style.top = `${((geo.H - s) / 2).toFixed(0)}px`;
    }
    if (on) { if (look === 'beams' || look === 'disco') aimBeams(); placeSpot(); }
  }

  return { enable, layout, setLook, follow, randomLook, flash, onStep, tick, look: () => look };
}
