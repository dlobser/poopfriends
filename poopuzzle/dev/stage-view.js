// The stage alone, on the real rules, drawn as outlines. ?manual (then step(n)), ?tall, ?f=cow,rabbit, ?cpu=0..3, ?seed=
import * as CAT from '../js/core/catalog.js';
import { createMatch } from '../js/game/index.js';
import { createStage } from '../js/stage/index.js';
const { VIEW, ANIMALS, ANIMAL_IDS, FOOD, SPRITES } = CAT, Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), cv = $('c'), g = cv.getContext('2d'), known = new Set(SPRITES);
let friends = (Q.get('f') || 'penguin,rabbit').split(','), cpu = +(Q.get('cpu') || 0), match, stage, log = [], ms = 0, worst = 0, going = !Q.has('manual'); window.unknown = new Set();
const shape = (w, h) => { VIEW.w = w; VIEW.h = h; const top = 74, s = Math.min(innerWidth / w, (innerHeight - top) / h), d = devicePixelRatio || 1; cv.width = w * s * d; cv.height = h * s * d; cv.style.width = w * s + 'px'; cv.style.height = h * s + 'px'; if (stage) stage.resize(); };
function start(f = friends) { friends = f; const players = f.map((id) => ({ friend: id, name: ANIMALS[id].name, cpu })); match = createMatch({ players, seed: +(Q.get('seed') || 7) }); stage = createStage({ match, players, theme: 'bathroom' }); window.match = match; window.stage = stage; }
function tick() { match.step(1 / 60); const t = performance.now(); stage.step(1 / 60); const d = performance.now() - t; ms += (d - ms) * 0.02; worst = Math.max(worst * 0.999, d); for (const e of [...match.events, ...stage.events]) if (!'move,turn,soft,level,spawn,lock,fall'.includes(e.type)) { log.push(e.type); if (log.length > 12) log.shift(); } if (match.state.phase === 'roundover' && !stage.state.busy) match.next(); }
window.step = (n = 1) => { for (let i = 0; i < n; i++) tick(); draw(); return `${match.state.phase} ${stage.state.scene} cer ${stage.ceremony.on ? stage.ceremony.t.toFixed(2) : '-'}`; };

const css = (n) => '#' + n.toString(16).padStart(6, '0'), mul = (a, n) => (n ? `rgb(${a[0] * (n >> 16) / 255},${a[1] * (n >> 8 & 255) / 255},${a[2] * (n & 255) / 255})` : `rgb(${a})`);
const BOX = { crust: [60, 60, [225, 205, 180]], cube: [60, 60, [215, 195, 175]], 'well.back': [384, 768, [52, 42, 58]], 'well.wall': [40, 800, [150, 140, 150]], 'well.floor': [464, 70, [150, 140, 150], 1], 'well.rim': [464, 44, [180, 170, 175]], tank: [300, 90, [86, 160, 158]], nozzle: [60, 50, [96, 190, 184], -1], 'frame.back': [250, 290, [96, 150, 150]], nextbox: [110, 250, [90, 70, 90]] };
function item(o) {
  if (!known.has(o.s)) unknown.add(o.s); const p = o.s.split('.'), k = o.k; g.save(); g.globalAlpha = Math.max(0, Math.min(1, o.al)); g.translate(o.x, o.y); g.rotate(o.a); g.scale(k * o.fx * o.kx, k * o.ky); g.lineWidth = 2; g.strokeStyle = '#1b1218';
  const circ = (r, c) => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = c; g.fill(); }, B = BOX[o.s] || BOX[p[0]];
  if (p[0] === 'food') { const c = `rgb(${FOOD[p[1]].color})`; if (p[1] === 'corn') { g.fillStyle = c; g.beginPath(); g.roundRect(-26, -26, 52, 52, 12); g.fill(); } else circ(p[2] ? 30 : 28, c); g.stroke(); g.fillStyle = g.strokeStyle = '#111'; if (p[2]) { g.lineWidth = 4; g.beginPath(); g.moveTo(-14, -6); g.lineTo(-5, -3); g.moveTo(14, -6); g.lineTo(5, -3); g.stroke(); } else { g.beginPath(); g.arc(-9, -4, 5, 0, 7); g.arc(9, -4, 5, 0, 7); g.fill(); } }
  else if (p[0] === 'link') { g.fillStyle = `rgb(${FOOD[p[1]].color})`; g.fillRect(-15, -17, 30, 34); }
  else if (p[0] === 'eyes') { for (const s of [-1, 1]) { g.fillStyle = '#111'; g.beginPath(); g.ellipse(s * 18, 0, 15, p[1] === 'open' ? 17 : 3, 0, 0, 7); g.fill(); if (p[1] === 'open') { g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 18 - 4, -6, 4, 0, 7); g.fill(); } } }
  else if (p[0] === 'ghost') { g.strokeStyle = o.tint ? css(o.tint) : '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 23, 0, 7); g.stroke(); }
  else if (o.s === 'frame') { g.strokeStyle = mul([235, 220, 190], o.tint); g.lineWidth = 25; g.strokeRect(-137.5, -157.5, 275, 315); }
  else if (p[0] === 'pip') circ(20, p[1] ? '#fff6d0' : '#776'); else if (B) { const [w, h, c, at] = B, y = at === 1 ? 0 : at === -1 ? -h : -h / 2; g.fillStyle = mul(c, o.tint); g.fillRect(-w / 2, y, w, h); g.strokeRect(-w / 2, y, w, h); if (o.s === 'tank') { g.fillStyle = '#123'; g.fillRect(-120, -25, 240, 50); } if (p[1] === 'cracked') { g.beginPath(); g.moveTo(-20, -30); g.lineTo(5, 0); g.lineTo(-5, 30); g.stroke(); } }
  else { const r = p[0] === 'drop' ? 8 : p[0] === 'puff' ? 22 : p[0] === 'spark' ? 14 : 16; if (o.s === 'spark.1') { g.strokeStyle = css(o.tint || 0xffffff); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } else circ(r, css(o.tint || 0xffffff)); }
  g.restore();
}
const tmp = document.createElement('canvas');
function fluid(f) { tmp.width = f.cols; tmp.height = f.rows; const c = tmp.getContext('2d'), im = c.createImageData(f.cols, f.rows), S = 1 - 0.35 * f.skin; for (let i = 0; i < f.data.length; i++) { const d = f.data[i], e = d > 200 ? 1 : 1.35; im.data[i * 4] = f.color[0] * S * e; im.data[i * 4 + 1] = f.color[1] * S * e; im.data[i * 4 + 2] = f.color[2] * S * e; im.data[i * 4 + 3] = d >= 128 ? 225 : 0; } c.putImageData(im, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(tmp, f.x, f.y, f.w, f.h); }
function figure(f) {      // a stick marker with a head of the right size, where the stage thinks it is
  const fr = stage.debug.friends[f.player], s = f.scale, low = f.pose === 'perch' || f.pose === 'push', head = { ...fr.point('head', {}) }, butt = { ...fr.point('butt', {}) }; g.save(); g.strokeStyle = CAT.PLAYER_COLORS[f.player] ? `rgb(${CAT.PLAYER_COLORS[f.player]})` : '#fff'; g.fillStyle = g.strokeStyle; g.lineWidth = 26 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(head.x, head.y); g.lineTo(butt.x, butt.y - 12 * s); g.stroke(); g.lineWidth = 9 * s; g.beginPath(); g.moveTo(butt.x, butt.y - 12 * s); g.lineTo(f.x - 18 * s, f.y); g.moveTo(butt.x, butt.y - 12 * s); g.lineTo(f.x + 18 * s, f.y); g.stroke();
  g.beginPath(); g.arc(head.x, head.y, fr.headR(), 0, 7); g.fill(); if (!low) { g.fillStyle = '#111'; const lx = (f.look || 0) * 10 * s, ly = (f.lookY || 0) * 8 * s; for (const q of [-1, 1]) { g.beginPath(); g.arc(head.x + q * 13 * s + lx, head.y + ly, 6 * s, 0, 7); g.fill(); } } else { g.fillStyle = '#fcc'; g.beginPath(); g.arc(butt.x - 11 * s, butt.y - 12 * s, 14 * s, 0, 7); g.arc(butt.x + 11 * s, butt.y - 12 * s, 14 * s, 0, 7); g.fill(); }
  g.fillStyle = '#fff'; g.font = '20px system-ui'; g.textAlign = 'center'; g.fillText(`${f.id}: ${f.pose} (${f.mood})`, f.x, f.layer === 3 ? head.y - 60 * s : stage.layout.portraits[f.player].y - 6); g.restore();
}
const fit = () => { if (Math.abs(Math.min(innerWidth / VIEW.w, (innerHeight - 74) / VIEW.h) * VIEW.w * (devicePixelRatio || 1) - cv.width) > 2) shape(VIEW.w, VIEW.h); };
function draw() {
  fit();
  const s = stage, w = VIEW.w; g.setTransform(cv.width / w, 0, 0, cv.width / w, 0, 0); g.fillStyle = '#4d3f4c'; g.fillRect(0, 0, w, VIEW.h); let i = 0;
  for (let L = 0; L < 5; L++) {
    while (i < s.itemN && s.items[i].layer === L) item(s.items[i++]); for (let j = 0; j < s.fx.partN; j++) { const p = s.fx.parts[j]; if (p.layer === L) { p.fx = 1; p.kx = p.ky = 1; item(p); } }
    for (const b of s.fx.bands) if (b.layer === L) { g.strokeStyle = css(b.color); g.lineWidth = b.w; g.lineCap = 'round'; g.beginPath(); g.moveTo(b.x0, b.y0); g.lineTo(b.x1, b.y1); g.stroke(); } for (const f of s.figures) if ((f.layer || 1) === L) figure(f); for (const f of s.fluids) if (f.layer === L) fluid(f);
  }
  g.textAlign = 'center'; for (const t of s.fx.texts) { g.globalAlpha = Math.min(1, (1 - t.t) * 4); g.font = `800 ${t.size}px system-ui`; g.lineWidth = 8; g.strokeStyle = '#231'; g.strokeText(t.text, t.x, t.y - 30 * t.t); g.fillStyle = '#fff3c0'; g.fillText(t.text, t.x, t.y - 30 * t.t); } g.globalAlpha = 1; g.font = '24px system-ui'; g.fillStyle = '#9fd'; s.layout.names.forEach((n, p) => { g.textAlign = n.align; g.fillText(ANIMALS[friends[p]].name, n.x, n.y); }); s.layout.score.forEach((n) => { g.textAlign = n.align; g.fillText('score', n.x, n.y); });
  $('say').textContent = `${match.state.phase} | ${s.state.scene}${s.state.busy ? ' busy' : ''} | step ${ms.toFixed(3)} ms, worst ${worst.toFixed(2)} | items ${s.itemN} parts ${s.fx.partN} | ${log.join(' ')}`;
}

/* ---- the buttons */
const run = (n) => { for (let i = 0; i < n; i++) tick(); }, play = () => { let n = 0; while ((match.state.phase !== 'play' || match.boards[0].phase !== 'drop') && n++ < 900) { if (stage.state.busy) stage.skip(); tick(); } }, D = () => match.debug;
const pourOf = (id, n) => () => { if (friends[1] !== id) start([friends[0] === id ? 'cow' : friends[0], id]); play(); D().set(0, ['R.....', 'RY..G.', 'YGR.GB', 'GYRBBY']); D().give(0, n, id, 3); D().queue(0, [['R', 'B'], ['Y', 'G']]); D().place(0, 0, 0); };
const lose = (p) => () => { play(); D().set(p, Array.from({ length: 13 }, (_, i) => (i % 2 ? '.RYRY.' : '.YRYR.'))); D().place(p, 0, 0); };
window.act = {
  chain: () => { play(); D().set(0, ['Y.B.Y.', 'BRRBR.', 'GYYBB.', 'BYYGYY']); const q = match.boards[0].pair; q.a = q.b = 1; D().place(0, 2, 0); },
  wet: pourOf('penguin', 18), pellets: pourOf('rabbit', 24), cubes: pourOf('wombat', 28), even: pourOf('hippo', 16),
  danger: () => { play(); D().set(0, Array.from({ length: 10 }, (_, i) => (i % 2 ? 'BRYRYG' : 'GYRYRB'))); },
  flush: () => { play(); D().set(0, ['.44444', '.44444', '.RRR.B', 'BGYBGB']); match.boards[0].pair.a = 1; D().place(0, 0, 0); },
  drying: () => { play(); D().set(0, ['.4664.', 'BRYRGB']); match.boards[0].dry.fill(0.5); },
  'win round': lose(1), 'lose round': lose(0), skip: () => stage.skip(), next: () => { let n = 0; while (match.state.phase !== 'ready' && match.state.phase !== 'over' && n++ < 900) tick(); },
  lying: () => shape(1600, 900), phone: () => shape(900, 1950), square: () => shape(900, 1200), computers: () => { D().auto(0, 3); D().auto(1, 2); }, restart: () => start(), 'pause / go': () => { going = !going; },
};
for (const k in act) { const b = document.createElement('button'); b.textContent = k; b.onclick = () => { act[k](); draw(); }; $('bar').append(b); }
start(); if (Q.has('tall')) act.phone(); else act.lying(); addEventListener('resize', () => { shape(VIEW.w, VIEW.h); draw(); }); draw();
const frame = () => { if (going) { tick(); draw(); } requestAnimationFrame(frame); }; requestAnimationFrame(frame);
