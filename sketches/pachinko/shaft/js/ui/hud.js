// In play: the score, who is next, five small pictures of the tables, and the numbers on the ways out (on the 2D canvas, in sheet units).
import { VIEW, ANIMALS } from '../core/catalog.js';
import { el, fmt, setText, setHidden, coarse, ICON } from './dom.js';
import { setPic } from './art.js';
import { POOS, XL, XR, DECK, BAND, topOf, pinsOf } from '../shaft/layout.js';
import { mapBox, toMap } from '../shaft/map.js';
import { createRun } from './overlay.js';

const FONT = '"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif', css = (c, k = 1) => `rgb(${c.map((v) => Math.round(Math.min(255, v * k))).join(',')})`, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function createHud(app, act) {
  const node = el(`<div class="ap-hud ps-hud"><div class="ps-top"><div class="ps-score pf-toast"><small>Score</small><b>0</b></div><div class="ps-who pf-toast"><i class="ap-pic"></i><span><b></b><small></small></span></div><div class="ps-next"></div></div>
    <button type="button" class="pf-btn icon ps-pause" data-act="pause" aria-label="Pause">${ICON.pause}</button><p class="ps-hint pf-toast"></p><p class="ps-floor"><b class="pf-plate"></b></p></div>`);
  const run = createRun(app, FONT), score = node.querySelector('.ps-score b'), who = node.querySelector('.ps-who'), next = node.querySelector('.ps-next'), hint = node.querySelector('.ps-hint'), floor = node.querySelector('.ps-floor b');
  node.querySelector('button').addEventListener('click', () => act('pause')); let shown = 0, key = '', fl = -1, chart = null, chartKey = '';
  function update(w, dt) {
    const st = w.state, id = st.shooter; shown += (st.score[0] - shown) * Math.min(1, dt * 9); if (Math.abs(st.score[0] - shown) < 1) shown = st.score[0]; setText(score, fmt(shown));
    const k = id + st.queue.join(); if (k !== key) { key = k; setHidden(who, !id); if (id) { setPic(who.querySelector('i'), 'poo.' + id); setText(who.querySelector('b'), ANIMALS[id].name); setText(who.querySelector('small'), POOS[id].tag); } next.textContent = ''; for (const a of st.queue) { const i = el('<i class="ap-pic"></i>'); setPic(i, 'poo.' + a); next.append(i); } }
    const T = app.save.seen || {}, aim = st.phase === 'aim'; setHidden(hint, !aim); if (aim) setText(hint, st.shot === 1 && !T.shot ? 'Drag back and let go. Soft lands left, hard lands right, and it comes out on the side it lands.' : 'Every way out has a number. It comes out where the same number stands.');
    if (st.phase === 'fall' && !T.hands) { setHidden(hint, !w.slide); setText(hint, coarse() ? 'Touch left or right: that side flips. Hold to catch.' : 'Left and right arrows, or A and D. Hold to catch.'); if (st.table > 1) { T.hands = 1; app.saveNow(); } }
    if (st.phase === 'fall' && !T.shot) { T.shot = 1; app.saveNow(); }
    const s = st.phase === 'fall' ? w.slide : null; if (s && s.to !== fl) { fl = s.to; setText(floor, `${fl + 1}  ${w.L.tables[fl].name}`); } if (!s) fl = -1; node.classList.toggle('is-named', !!s && s.at > 0.1 && s.at < 0.9 && !!T.hands);      // only on the way there
  }
  /* a word as a lump of clay: a soft dark shadow down to the right, a light edge up to the left */
  function text(c, s, x, y, size, col, a = 1) { c.globalAlpha = a; c.font = `900 ${size}px ${FONT}`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = size * 0.2; c.strokeStyle = c.fillStyle = 'rgba(48,14,40,.78)'; c.strokeText(s, x + size * 0.03, y + size * 0.07); c.fillText(s, x + size * 0.05, y + size * 0.1); c.fillStyle = '#fffdf2'; c.fillText(s, x - size * 0.022, y - size * 0.03); c.fillStyle = col; c.fillText(s, x, y); c.globalAlpha = 1; }
  function overlay(c, w) {
    const z = w.cam.zoom, S = w.sim, st = w.state, P = (x, y) => app.toScreen(x, y), vis = (y, m = 80) => y > -m && y < VIEW.h + m, q0 = S.poo, row = q0 && q0.alive ? q0.row : 0, all = app.params.has('exits');
    if (all) { c.lineCap = c.lineJoin = 'round'; for (const e of S.exits) if (e.path) { const [, y0] = P(0, Math.min(e.path[0][1], e.lands[1])), [, y1] = P(0, e.lands[1]); if (y1 < 0 || y0 > VIEW.h) continue; for (const [col, lw] of [['rgba(30,10,26,.8)', 13], [e.kind === 'chute' ? '#fabc34' : '#fffaf0', 7]]) { c.strokeStyle = col; c.lineWidth = lw * z; c.beginPath(); e.path.forEach((p, i) => { const [x, y] = P(...p); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); } } }
    for (const e of S.exits) if (e.path) {      // the number of a way out: on its mouth and where it comes out
      const n = String(e.no), num = (x, y, k = 1) => { const [sx, sy] = P(x, y); if (!vis(sy)) return; c.font = `900 ${31 * k * z}px ${FONT}`; c.textAlign = 'center'; c.fillStyle = '#3a1430'; c.fillText(n, sx, sy + 11 * k * z); };
      if (e.kind === 'chute') { if (e.plate) num(...e.plate); const [x, y] = P(e.from[0], e.from[1] + e.from[2] + 34); if (vis(y) && !e.used) text(c, fmt(e.pay * (row + 1)), clamp(x, P(XL + 44, 0)[0], P(XR - 44, 0)[0]), y, 27 * z, '#fabc34'); }
      else num((e.zone[0] + e.zone[1]) / 2, topOf(e.table) + 1290 + 58);
      if (e.table < 4) num(e.lands[0], e.lands[1] - 16, 0.92); if (all) { const [x, y] = P(e.kind === 'chute' ? e.from[0] : (e.zone[0] + e.zone[1]) / 2, e.kind === 'chute' ? e.from[1] - 66 : e.zone[2] - 18); if (vis(y)) text(c, e.name, clamp(x, P(XL + 100, 0)[0], P(XR - 100, 0)[0]), y, 22 * z, '#9fe6f2'); }
    }
    for (const s of w.L.slots) { const [x, y] = P((s.x0 + s.x1) / 2, w.L.slotY + 34); if (vis(y)) text(c, fmt(s.points), x, y, (s.points >= 5000 ? 38 : 26) * z, s.points >= 5000 ? '#fabc34' : '#fffaf0'); }
    for (const q of w.fx.texts) { const [x, y] = P(q.x, q.y - 60 * q.t), k = Math.min(1, q.t * 9), big = q.kind === 'big'; const sz = (big ? 74 : q.kind === 'toilet' ? 50 : q.kind === 'small' ? 32 : 42) * (0.6 + 0.4 * k) * Math.max(z, 0.7), hw = 4 * sz * Math.min(1, q.text.length / 15); text(c, q.text, clamp(x, P(XL, 0)[0] + hw, P(XR, 0)[0] - hw), Math.max(y, 90), sz, big ? '#fabc34' : q.kind === 'trick' ? '#9fe6f2' : '#fffaf0', q.t > 0.7 ? (1 - q.t) / 0.3 : 1); }
    run.draw(c, w); if (st.phase === 'aim' || st.phase === 'pull' || st.phase === 'fall') map(c, w);
  }
  /* ---- five small tables, one above the other: the one the poo is in lights up, and those behind it say which way it went. Their walls are drawn once */
  function chartOf(L, n, b, k) {
    const cv = document.createElement('canvas'), v = topOf(n), f = L.floors.find((f) => f.y === pinsOf(n)); cv.width = Math.ceil(b.w * k); cv.height = Math.ceil(b.h * k); const g = cv.getContext('2d'); g.scale(k, k); g.translate(-b.x0, -b.y0); g.beginPath(); g.roundRect(b.x0, b.y0, b.w, b.h, 11); g.clip(); g.fillStyle = css(f.color, 0.72); g.fillRect(b.x0, b.y0, b.w, b.h); g.fillStyle = '#33233a'; if (n < 4) g.fillRect(b.x0, b.y0 + (BAND + 1290) * b.k, b.w, 150 * b.k); g.fillStyle = 'rgba(42,16,38,.34)'; g.fillRect(b.x0, b.y0, b.w, BAND * b.k); g.lineCap = 'round';
    const line = (p, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); p.forEach((q, i) => { const [x, y] = toMap(b, n, ...q); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); }, dot = (x, y, r, col) => { const m = toMap(b, n, x, y); g.fillStyle = col; g.beginPath(); g.arc(m[0], m[1], r, 0, 7); g.fill(); };
    for (const [x, y, , o] of L.pins) if (o && o.band === n) dot(x, y, o.gold ? 2.2 : 1.5, o.gold ? '#fabc34' : '#fffaf0'); for (const q of L.walls) if (q.table === n) line(q.p, '#efe3cc', 2.2); for (const s of L.spots) if (s.table === n) dot(s.x, s.y, s.kind === 'cup' ? 2.4 : 3.4, s.kind === 'cup' ? '#2a1826' : '#5fd6d0'); for (const p of L.parts) if (p.table === n && p.kind === 'flipper') line([[p.x, p.y], [p.x + p.dir * p.len, p.y + p.len * 0.3]], '#f0227a', 4); for (const e of L.exits) if (e.table === n) e.kind === 'chute' ? dot(e.from[0], e.from[1], 4, '#fabc34') : e.kind === 'bottom' ? dot((e.zone[0] + e.zone[1]) / 2, v + 1345, 3, '#f3ead6') : dot((e.zone[0] + e.zone[1]) / 2, v + 1330, e.slot === 2 ? 5 : 3, e.slot === 2 ? '#fabc34' : '#f3ead6'); return cv;
  }
  function map(c, w) {
    const v = app.view, k = v.scale * v.dpr, q = w.sim.poo, live = q && q.alive, at = w.state.table; const ck = `${w.L.id}|${k}|${VIEW.w}|${VIEW.h}`; if (chartKey !== ck) { chartKey = ck; chart = w.L.tables.map((t, n) => chartOf(w.L, n, mapBox(n), k)); }
    for (let n = 0; n < 5; n++) { const b = mapBox(n), on = n === at; c.globalAlpha = on ? 1 : 0.62; c.drawImage(chart[n], b.x0, b.y0, b.w, b.h); c.globalAlpha = 1; c.lineWidth = on ? 5 : 2; c.strokeStyle = on ? '#fffdf2' : 'rgba(42,16,38,.8)'; c.beginPath(); c.roundRect(b.x0, b.y0, b.w, b.h, 11); c.stroke();
      const l = live && q.log.find((l) => l.table === n), e = l && w.sim.exit[l.exit]; if (e && n < at) { const x = b.x0 + b.w / 2, y = b.y0 + b.h / 2; c.fillStyle = e.kind === 'chute' ? '#fabc34' : '#f3ead6'; c.beginPath(); c.arc(x, y, 17, 0, 7); c.fill(); c.fillStyle = '#3a1430'; c.font = `900 22px ${FONT}`; c.textAlign = 'center'; c.fillText(e.no, x, y + 8); } }
    if (live && at >= 0) { const b = mapBox(at), [x, y] = toMap(b, at, clamp(q.b.x, XL, XR), q.b.y); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, clamp(y, b.y0, b.y0 + b.h), 7.5, 0, 7); c.fill(); c.fillStyle = '#7a4524'; c.beginPath(); c.arc(x, clamp(y, b.y0, b.y0 + b.h), 5, 0, 7); c.fill(); }
  }
  return { node, update, overlay, run, reset() { run.reset(); shown = 0; key = ''; fl = -1; } };
}
