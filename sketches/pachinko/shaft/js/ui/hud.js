// In play: the score, who is next, the map of the shaft, and what is written on and beside the parts (on the 2D canvas, in sheet units).
import { VIEW, ANIMALS } from '../core/catalog.js';
import { el, fmt, setText, setHidden, ICON } from './dom.js';
import { setPic } from './art.js';
import { SCORE, NUDGE } from '../shaft/sim.js';
import { LAYOUT, FLOORS, SLOTS, SLOT_Y, POOS, CX, H, XL, XR, BOWL } from '../shaft/layout.js';
import { mapBox, toMap } from '../shaft/map.js';

const FONT = '"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif', css = (c, k = 1) => `rgb(${c.map((v) => Math.round(Math.min(255, v * k))).join(',')})`, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function createHud(app, act) {
  const node = el(`<div class="ap-hud ps-hud"><div class="ps-top"><div class="ps-score pf-toast"><small>Score</small><b>0</b></div><div class="ps-who pf-toast"><i class="ap-pic"></i><span><b></b><small></small></span></div><div class="ps-next"></div></div>
    <button type="button" class="pf-btn icon ps-pause" data-act="pause" aria-label="Pause">${ICON.pause}</button><p class="ps-hint pf-toast"></p><p class="ps-floor"><b class="pf-plate"></b></p></div>`);
  const score = node.querySelector('.ps-score b'), who = node.querySelector('.ps-who'), next = node.querySelector('.ps-next'), hint = node.querySelector('.ps-hint'), floor = node.querySelector('.ps-floor b');
  node.querySelector('button').addEventListener('click', () => act('pause')); let shown = 0, key = '', fl = -1, flT = 0, chart = null, chartKey = '';
  function update(w, dt) {
    const st = w.state, id = st.shooter; shown += (st.score[0] - shown) * Math.min(1, dt * 9); if (Math.abs(st.score[0] - shown) < 1) shown = st.score[0]; setText(score, fmt(shown));
    const k = id + st.queue.join(); if (k !== key) { key = k; setHidden(who, !id); if (id) { setPic(who.querySelector('i'), 'poo.' + id); setText(who.querySelector('b'), ANIMALS[id].name); setText(who.querySelector('small'), POOS[id].tag); } next.textContent = ''; for (const a of st.queue) { const i = el('<i class="ap-pic"></i>'); setPic(i, 'poo.' + a); next.append(i); } }
    const T = app.save.seen || {}, aim = st.phase === 'aim'; setHidden(hint, !aim); if (aim) setText(hint, w.look > 200 ? 'Tap the pink parts to set them. Drag back up to shoot.' : st.shot === 1 && !T.shot ? 'Drag back and let go: up or down picks the rim, harder goes round longer.' : 'Same throw, same way out. Drag lower down to look at the shaft.');
    if (st.phase === 'fall' && !T.shot) { T.shot = 1; app.saveNow(); }
    const f = st.phase === 'fall' ? st.floor : -1; if (f !== fl) { fl = f; if (f > 0) { flT = 1.6; setText(floor, FLOORS[f].name); } } flT -= dt; node.classList.toggle('is-named', flT > 0 && st.phase === 'fall');
  }
  /* ---- glyphs */
  const arrow = (c, x, y, a, r, col = '#fff') => { c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = col; c.lineWidth = r * 0.32; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-r * 0.55, 0); c.lineTo(r * 0.55, 0); c.moveTo(r * 0.1, -r * 0.45); c.lineTo(r * 0.55, 0); c.lineTo(r * 0.1, r * 0.45); c.stroke(); c.restore(); };
  const R = 0, D = Math.PI / 2, L = Math.PI, U = -Math.PI / 2;
  const dirOf = (p) => (p.kind === 'flap' ? (p.id === 'fork' ? (p.on ? R : L) : p.on ? U : D) : p.kind === 'tip' ? (p.side > 0 ? R : L) : p.kind === 'hatch' ? D : p.kind === 'jet' ? U : p.kind === 'kick' || p.kind === 'puff' ? (p.side > 0 ? R : L) : null);
  /* a word as a lump of clay: a soft dark shadow down to the right, a light edge up to the left */
  function text(c, s, x, y, size, col, a = 1) { c.globalAlpha = a; c.font = `900 ${size}px ${FONT}`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = size * 0.2; c.strokeStyle = c.fillStyle = 'rgba(48,14,40,.78)'; c.strokeText(s, x + size * 0.03, y + size * 0.07); c.fillText(s, x + size * 0.05, y + size * 0.1); c.fillStyle = '#fffdf2'; c.fillText(s, x - size * 0.022, y - size * 0.03); c.fillStyle = col; c.fillText(s, x, y); c.globalAlpha = 1; }
  function overlay(c, w) {
    const z = w.cam.zoom, S = w.sim, st = w.state, P = (x, y) => app.toScreen(x, y), np = w.nextPart, t = w.time, vis = (y, m = 80) => y > -m && y < VIEW.h + m;
    for (const p of S.parts) { if (p.auto) continue;
      const [x, y] = P(...p.knob); if (!vis(y)) continue; const r = 26 * z;
      if (p.kind === 'wheel' || p.kind === 'slide') { arrow(c, x - r * 0.62, y, L, r * 0.75); arrow(c, x + r * 0.62, y, R, r * 0.75); } else if (p.kind === 'arms') { arrow(c, x - r * 0.42, y, L, r * 0.62); arrow(c, x + r * 0.42, y, R, r * 0.62); } else { const a = dirOf(p); if (a != null) arrow(c, x, y, a, r); }
      if (p.ready < 1) { c.strokeStyle = '#fabc34'; c.lineWidth = 7 * z; c.beginPath(); c.arc(x, y, 42 * z, U, U + Math.max(0, p.ready) * Math.PI * 2); c.stroke(); }
      if (p === np) { const k = 1 + 0.12 * Math.sin(t * 9); const hot = w.hot(p); c.strokeStyle = hot ? '#fabc34' : '#fffaf0'; c.lineWidth = (hot ? 11 : 6) * z; c.beginPath(); c.arc(x, y, 50 * z * k, 0, 7); c.stroke(); }
    }
    const q0 = S.poo; if (q0 && q0.alive && q0.mode === 'cup' && q0.cup.alt) for (const k of [-1, 1]) { const [x, y] = P(q0.cup.x + k * 92, q0.cup.y - 8); arrow(c, x, y, k < 0 ? L : R, 24 * z); }
    if (w.nudge && q0 && q0.alive && q0.mode === 'air') { const [x, y] = P(q0.b.x, q0.b.y), r = (q0.r + 24) * z, u = clamp(1 - S.cool / NUDGE.rest, 0, 1); c.lineCap = 'round'; c.lineWidth = 7 * z; if (u < 1) { c.strokeStyle = 'rgba(42,16,38,.55)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); } c.strokeStyle = u < 1 ? '#9fe6f2' : 'rgba(159,230,242,.5)'; if (u >= 1) c.lineWidth = 4 * z; c.beginPath(); c.arc(x, y, r, U, U + u * Math.PI * 2); c.stroke(); }
    for (const s of SLOTS) { const [x, y] = P((s.x0 + s.x1) / 2, SLOT_Y + (s.bowl ? 34 : 200)); if (vis(y)) text(c, s.points ? fmt(s.points) : '0', x, y, (s.points >= 5000 ? 38 : 26) * z, s.points >= 5000 ? '#fabc34' : s.points ? '#fffaf0' : '#b9a9b4'); }
    const n = S.poo && S.poo.alive ? S.poo.gates : 0; for (const g of S.spots) if (g.kind === 'gate' && !g.gone) { const [x, y] = P(g.x, g.y); if (vis(y)) { text(c, `+${SCORE.gate * (n + 1)}`, x, y + (g.up ? -22 : 40) * z, 26 * z, '#fabc34'); if (g.up) arrow(c, x, y + 36 * z, U, 20 * z, '#fabc34'); } }
    for (const q of w.fx.texts) { const [x, y] = P(q.x, q.y - 60 * q.t), k = Math.min(1, q.t * 9), big = q.kind === 'big'; const sz = (big ? 74 : q.kind === 'toilet' ? 50 : q.kind === 'small' ? 32 : 42) * (0.6 + 0.4 * k) * Math.max(z, 0.8), hw = 4 * sz; text(c, q.text, clamp(x, P(XL, 0)[0] + hw * Math.min(1, q.text.length / 15), P(XR, 0)[0] - hw * Math.min(1, q.text.length / 15)), Math.max(y, 210), sz, big ? '#fabc34' : q.kind === 'trick' ? '#9fe6f2' : '#fffaf0', q.t > 0.7 ? (1 - q.t) / 0.3 : 1); }
    map(c, w, np);
  }
  /* ---- the map: the shaft squeezed into a strip. The walls are drawn once; the parts, the view and the poo every frame */
  function map(c, w, np) {
    const b = mapBox(), v = app.view, k = v.scale * v.dpr, K = `${b.w}|${b.h}|${k}`;
    if (chartKey !== K) {
      chartKey = K; chart = document.createElement('canvas'); chart.width = Math.ceil((b.w + 12) * k); chart.height = Math.ceil((b.h + 12) * k); const g = chart.getContext('2d'); g.scale(k, k); g.translate(6 - b.x0, 6 - b.y0);
      g.save(); g.beginPath(); g.roundRect(b.x0 - 3, b.y0 - 5, b.w + 6, b.h + 10, 16); g.fillStyle = 'rgba(42,16,38,.92)'; g.fill(); g.clip(); FLOORS.forEach((f, i) => { const y0 = toMap(b, 0, f.y)[1], y1 = i < FLOORS.length - 1 ? toMap(b, 0, FLOORS[i + 1].y)[1] : b.y1 + 9; g.fillStyle = css(f.color, 0.62); g.fillRect(b.x0, Math.max(y0, b.y0 - 5), b.w, y1 - y0); }); g.lineCap = 'round';
      const line = (p, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); p.forEach((q, i) => { const [x, y] = toMap(b, ...q); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); };
      for (const r of LAYOUT.rides) if (r.kind !== 'pipe' && r.kind !== 'hop') line(r.path, r.kind === 'snake' ? '#8fce66' : r.kind === 'chute' ? 'rgba(20,10,20,.42)' : '#5fd6d0', b.w > 100 ? 7 : 5); for (const q of LAYOUT.walls) if (q.kind !== 'side') line(q.p, q.kind === 'soft' ? '#d9b6ec' : q.kind === 'spring' ? '#c6ea58' : '#efe3cc', b.w > 100 ? 2.6 : 2); g.fillStyle = 'rgba(255,250,240,.8)'; for (const [x, y] of LAYOUT.pins) { const m = toMap(b, x, y); g.fillRect(m[0] - 1, m[1] - 1, 2, 2); } for (const s of LAYOUT.spots) if (s.kind === 'bumper') { const m = toMap(b, s.x, s.y); g.fillStyle = '#5fd6d0'; g.beginPath(); g.arc(m[0], m[1], Math.max(2, s.r * b.sx), 0, 7); g.fill(); } else if (s.kind === 'cup') { const m = toMap(b, s.x, s.y); g.fillStyle = '#e8dcc0'; g.beginPath(); g.arc(m[0], m[1], 3.6, 0, 7); g.fill(); g.fillStyle = '#2a1826'; g.beginPath(); g.arc(m[0], m[1], 2, 0, 7); g.fill(); } else if (s.kind === 'gate') line([[s.x0, s.y], [s.x1, s.y]], '#fabc34', 3); { const m = toMap(b, BOWL.x, BOWL.y); g.fillStyle = '#f3e9da'; g.beginPath(); g.ellipse(m[0], m[1], BOWL.rx * b.sx, Math.max(5, BOWL.ry * b.sy), 0, 0, 7); g.fill(); } for (const r of LAYOUT.rides) if (r.kind === 'chute') { const m = toMap(b, r.from[0], r.from[1]); g.fillStyle = '#fabc34'; g.beginPath(); g.arc(m[0], m[1], 4.5, 0, 7); g.fill(); g.fillStyle = '#2a1826'; g.beginPath(); g.arc(m[0], m[1], 2.4, 0, 7); g.fill(); } g.fillStyle = '#fabc34';
      { const m = toMap(b, CX, SLOT_Y + 190); g.beginPath(); g.arc(m[0], m[1], 6, 0, 7); g.fill(); } g.restore();
    }
    c.drawImage(chart, b.x0 - 6, b.y0 - 6, b.w + 12, b.h + 12);
    for (const p of w.sim.parts) { if (p.auto) continue; const m = toMap(b, ...p.knob), a = p.kind === 'flap' || p.kind === 'tip' ? dirOf(p) : null, r = a != null ? (b.w > 100 ? 9 : 8) : b.w > 100 ? 6 : 4.5; c.fillStyle = p.worn ? '#8d7f8c' : '#f0227a'; c.beginPath(); c.arc(m[0], m[1], r + (p === np ? 2 + Math.sin(w.time * 9) : 0), 0, 7); c.fill(); if (p === np) { c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke(); } if (a != null) arrow(c, m[0], m[1], a, 7); }
    const h = VIEW.h / w.cam.zoom / 2, y0 = Math.max(b.y0 - 3, toMap(b, 0, w.cam.y - h)[1]), y1 = Math.min(b.y1 + 3, toMap(b, 0, w.cam.y + h)[1]); c.strokeStyle = '#fffaf0'; c.lineWidth = 3.5; c.beginPath(); c.roundRect(b.x0 - 3, y0, b.w + 6, Math.max(20, y1 - y0), 12); c.stroke();
    const q = w.sim.poo; if (q && q.alive) { const m = toMap(b, clamp(q.b.x, XL, XR), Math.max(q.b.y, b.top)); c.fillStyle = '#fff'; c.beginPath(); c.arc(m[0], m[1], 9, 0, 7); c.fill(); c.fillStyle = '#7a4524'; c.beginPath(); c.arc(m[0], m[1], 6.5, 0, 7); c.fill(); }
  }
  return { node, update, overlay, reset() { shown = 0; key = ''; fl = -1; } };
}
