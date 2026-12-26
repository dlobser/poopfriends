// Rooms, food and effects are drawn with Canvas 2D; the fighters are clay (js/clay), queued here every frame and
// photographed by the renderer. Without WebGL support for that, or with ?flat, the old flat drawings take over.
// Reads game.state only.
import { CAST_BY_ID, CAST } from '../core/catalog.js';
import { PCOL, TAU, num, css, mix, ell } from './util.js';
import { drawBackdrop as backdrop } from './backdrop.js';
import { drawFighter, usesClay } from './fighter.js';
import { createSprites } from './sprites.js';
import { drawFood, drawPoo } from './food.js';
import { drawOverlay as overlay } from './overlay.js';
import { createClay } from '../clay/index.js';
import { LOOK } from '../clay/cast.js';

const FOOD_LIFE = 14;
let complained = 0;
/** A drawing mistake costs one picture, never the frame. */
const safe = (c, fn, ...a) => {
  c.save();
  try { fn(c, ...a); } catch (err) { if (complained++ < 5) console.error('[art]', err); }
  c.restore();
};

export function init(app) {
  const clay = app && app.gl && app.doc ? createClay(app.gl, app.doc) : null;
  if (clay) app.clay = clay;
  /** Is this fighter clay right now? A picture in assets/characters still wins. */
  const isClay = (p) => !!clay && clay.ok && !sprites.has(p);
  usesClay(isClay);
  const stills = new Map();   // portraits already taken: reading pixels back in the middle of a fight costs a frame
  const sprites = createSprites();
  sprites.load();   // not awaited: a missing manifest must not hold up the start

  function food(c, f, T) {
    if (!f || !Number.isFinite(f.x + f.y)) return;
    const age = num(f.age), left = FOOD_LIFE - age;
    if (left < 3.5 && Math.sin(age * (left < 1.4 ? 34 : 19)) > 0.25) return;
    const bob = f.landed ? Math.sin(T * 3.4 + num(f.id)) * 3 : 0, pop = Math.min(1, 0.3 + age * 5), y = f.y + bob, gold = f.food === 'gold';
    const r = 28 + Math.sin(T * 5 + num(f.id)) * 1.6;
    ell(c, f.x, y, r + 5); c.fillStyle = gold ? 'rgba(255,214,70,.35)' : 'rgba(255,250,220,.4)'; c.fill();
    ell(c, f.x, y, r); c.fillStyle = 'rgba(255,253,240,.5)'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = gold ? '#ffc21f' : '#fff'; c.stroke();
    drawFood(c, f.food, f.x, y, pop * 1.12, T, f.landed ? Math.sin(T * 2 + num(f.id)) * 0.08 : age * 3);
  }
  function ring(c, p) {   // whose is whose, at the feet
    if (p.onGround === false) return;
    const i = p.i === 1 ? 1 : 0, w = p.char.size[0];
    ell(c, p.x, p.y + 1, w * 0.62, 6.5); c.fillStyle = 'rgba(50,30,20,.22)'; c.fill(); c.lineWidth = 3.4; c.strokeStyle = PCOL[i]; c.stroke();
  }
  function fighter(c, p, T) {
    if (isClay(p)) clay.add(p, T); else if (!sprites.draw(c, p, T)) drawFighter(c, p, T);
  }

  /** The clay figure on a sheet of coloured card. A small picture (the bar at the top) is a close-up of the head. */
  function clayPortrait(c, p, t, w, h, bg) {
    const id = p.char.id, L = LOOK[id] || LOOK.rabbit, key = [id, p.pose, p.facing, w, h, t, bg].join();
    let pic = stills.get(key);
    if (!pic) {
      const b = clay.extent(p, t), close = bg && h <= 170, f = p.facing;
      let k, x, y;
      if (close) { k = Math.min(w, h) * 0.40 / b.head.r; x = w / 2 - b.head.x * f * k; y = h * 0.47 - b.head.y * k; }
      else { const tag = bg && w === h && w <= 260, m = bg ? 0.86 : 0.98; /* the picking grid prints a name over the foot of the picture */ k = Math.min(w * m / (b.x1 - b.x0), h * (tag ? 0.76 : m) / (b.y1 - Math.min(0, b.y0))); x = w / 2 - (b.x0 + b.x1) / 2 * f * k; y = h * (tag ? 0.205 : bg ? 0.07 : 0.01) - Math.min(0, b.y0) * k; }
      const im = clay.still(p, t, w, h, x, y, k); if (!im) return false;
      const fig = document.createElement('canvas'); fig.width = w; fig.height = h; fig.getContext('2d').putImageData(im, 0, 0);
      if (!bg) pic = fig;
      else {
        pic = document.createElement('canvas'); pic.width = w; pic.height = h; const g = pic.getContext('2d'), col = L.bg.map((v) => v / 255), u = Math.min(w, h);
        const r = g.createRadialGradient(w * 0.36, h * 0.28, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.62);
        r.addColorStop(0, css(mix(col, [1, 0.98, 0.9], 0.30))); r.addColorStop(0.6, css(col)); r.addColorStop(1, css(mix(col, [0.25, 0.12, 0.25], 0.26)));
        g.fillStyle = r; g.fillRect(0, 0, w, h);
        if (!close) { const s = g.createRadialGradient(0, 0, 0, 0, 0, 1); s.addColorStop(0, 'rgba(50,25,45,.42)'); s.addColorStop(1, 'rgba(50,25,45,0)'); g.save(); g.translate(x + u * 0.02, h - y - u * 0.005); g.scale(w * 0.40, h * 0.055); g.fillStyle = s; g.fillRect(-1, -1, 2, 2); g.restore(); }
        g.save(); g.shadowColor = 'rgba(50,25,45,.42)'; g.shadowBlur = u * 0.05; g.shadowOffsetX = u * 0.03; g.shadowOffsetY = u * 0.035; g.drawImage(fig, 0, 0); g.restore();
      }
      if (stills.size > 90) stills.delete(stills.keys().next().value);
      stills.set(key, pic);
    }
    c.drawImage(pic, 0, 0); return true;
  }

  const art = {
    drawBackdrop(ctx, level) { safe(ctx, backdrop, level); },
    drawActors(ctx, state, time) {
      if (clay) clay.begin();
      if (!state || state.phase === 'idle') return;
      const T = num(time), foods = state.foods, ps = state.players;
      if (foods) for (let i = 0; i < foods.length; i++) safe(ctx, food, foods[i], T);
      if (!ps) return;
      for (let i = 0; i < ps.length; i++) if (ps[i] && ps[i].char && Number.isFinite(ps[i].x + ps[i].y)) safe(ctx, ring, ps[i]);
      // whoever is doing something to somebody is in front
      const first = ps.length > 1 && ps[0] && (ps[0].move || ps[0].ability) ? 1 : 0;
      for (let k = 0; k < ps.length; k++) { const p = ps[k ^ first]; if (p && p.char && Number.isFinite(p.x + p.y)) safe(ctx, fighter, p, T); }
    },
    drawOverlay(ctx, state, time) { if (state && state.phase !== 'idle') safe(ctx, overlay, state, num(time)); },
    /** `t` (seconds, optional) animates it: pass a running clock to make the portrait move. */
    portrait(canvas, charId, { pose = 'idle', facing = 1, bg = true, t = 0.4 } = {}) {
      const c = canvas && canvas.getContext && canvas.getContext('2d'); if (!c) return;
      const char = Object.hasOwn(CAST_BY_ID, charId) ? CAST_BY_ID[charId] : CAST[0], w = canvas.width, h = canvas.height;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
      const pf = { i: 0, char, x: 0, y: 0, w: char.size[0], h: char.size[1], facing: facing < 0 ? -1 : 1, onGround: true, pose, poseT: num(t), gut: null };
      if (isClay(pf) && clayPortrait(c, pf, num(t), w, h, bg)) return;
      if (bg) safe(c, () => {
        const a = char.accent, dull = a[0] + a[1] + a[2] < 1.2 ? (char.id === 'cow' ? [0.52, 0.78, 0.42] : [0.96, 0.70, 0.36]) : a, m = mix(dull, [1, 0.95, 0.82], 0.55); c.fillStyle = css(m); c.fillRect(0, 0, w, h);
        c.translate(w / 2, h * 0.62); c.fillStyle = css(mix(m, [1, 1, 1], 0.4));
        for (let i = 0; i < 10; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, w + h, i * TAU / 10 + 0.1, i * TAU / 10 + 0.1 + TAU / 20); c.fill(); }
        c.setTransform(1, 0, 0, 1, 0, 0); ell(c, w / 2, h * 0.9, w * 0.36, h * 0.05); c.fillStyle = 'rgba(60,35,20,.25)'; c.fill();
      });
      const [cw, ch] = char.size, up = { rabbit: 1.42, cow: 1.2, elephant: 1.12, hippo: 1.1 }[char.id] || 1.12;
      const wide = pose === 'win' || pose === 'bomb' ? 1.75 : char.id === 'elephant' ? 1.6 : 1.5;
      const k = Math.min(h * 0.84 / (ch * up), w * 0.94 / (cw * wide));
      const p = { i: 0, char, x: 0, y: 0, w: cw, h: ch, facing: facing < 0 ? -1 : 1, onGround: true, pose, poseT: num(t), gut: null };
      safe(c, () => { c.translate(w / 2 - p.facing * cw * 0.06 * k, h * 0.92); c.scale(k, k); fighter(c, p, num(t)); });
    },
    foodIcon(canvas, foodId) {
      const c = canvas && canvas.getContext && canvas.getContext('2d'); if (!c) return;
      const w = canvas.width, h = canvas.height; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
      safe(c, drawFood, foodId, w / 2, h / 2, Math.min(w, h) / 57, 0.5);
    },
    pooIcon(canvas, pooId, color) {
      const c = canvas && canvas.getContext && canvas.getContext('2d'); if (!c) return;
      const w = canvas.width, h = canvas.height; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
      const col = Array.isArray(color) && color.length > 2 ? color : pooId === 'gas' ? [0.62, 0.68, 0.22] : null;
      safe(c, drawPoo, pooId, col, w / 2, h / 2, Math.min(w, h) / 54);
    },
  };
  return art;
}
