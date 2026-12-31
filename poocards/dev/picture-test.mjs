// node poocards/dev/picture-test.mjs [pure] : the pure parts of PICTURE, then every backdrop, cut-out and font in a headless browser.
import { rng, path, wobble, HEART, PILE, piecesBox } from '../js/picture/kit.js';
import { DRAW } from '../js/picture/backdrops.js';
import { cutPieces, CUT } from '../js/picture/cutouts.js';
import { wrapLine, wrapEven, layoutText, boxPieces } from '../js/picture/text.js';
import { fontHref, fontWeight, fontStack, loadFont } from '../js/picture/fonts.js';
import { BACKDROPS, STICKERS, FONTS, TEXT_BOXES } from '../js/core/catalog.js';
import { makeText } from '../js/core/model.js';
let n = 0, bad = 0; const ok = (c, what) => { n++; if (!c) { bad++; console.log('FAIL', what); } }, near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
const W = (s) => [...s].length * 0.5, M = (s) => ({ w: W(s), l: 0, r: W(s), a: /[a-zA-Z0-9]/.test(s) ? 0.7 : 0.2, d: /[gjpqy]/.test(s) ? 0.2 : 0 });

// wrapping
ok(wrapLine('one two three', 0, W).length === 1, 'no wrap'); ok(wrapLine('one two three', 3.5, W).join('|') === 'one two|three', 'greedy wrap'); ok(wrapLine('incontinence', 2, W).join('|') === 'incontinence', 'a long word stays whole');
for (const m of [3, 5, 8, 13]) { const t = 'the quick brown fox had beans for tea and regretted it', a = wrapLine(t, m, W), b = wrapEven(t, m, W); ok(a.every((l) => W(l) <= m || !l.includes(' ')), 'fits ' + m); ok(a.join(' ') === t && b.join(' ') === t, 'nothing lost ' + m); ok(b.length === a.length && Math.max(...b.map(W)) <= Math.max(...a.map(W)), 'evened ' + m); }
ok(wrapLine('便便生日快乐', 1, W).length > 1, 'wraps where there are no spaces');
// layout: centred on (x, y), widths, alignment
{ const L = layoutText(makeText({ text: 'AAAA\nAA', size: 100, lh: 1 }), M); ok(near(L.words.x0, -100) && near(L.words.x1, 100) && near(L.words.y0, -85) && near(L.words.y1, 85), 'block in the middle'); ok(near(L.lines[1].x, -50), 'centred'); }
{ const L = layoutText(makeText({ text: 'AAAA\nAA', size: 100, align: 'right' }), M); ok(near(L.lines[1].x, 0), 'right'); } { const L = layoutText(makeText({ text: 'AAAA', size: 100, ls: 0.1 }), M); ok(near(L.words.x1 - L.words.x0, 230), 'letter spacing'); } { const a = layoutText(makeText({ text: 'gag', size: 100, outline: { c: '#ffffff', w: 0.1 } }), M).ink; ok(near(a.x0, -85) && near(a.y1, 35 + 20 + 10), 'ink holds outline and tails'); }
// bending: same spacing along the curve, both ways, and never folded over itself
for (const arc of [20, 90, -90, 300, -300]) { const L = layoutText(makeText({ text: 'ABCDEFGHIJ', size: 100, arc }), M), g = L.lines[0].glyphs, r = Math.abs(L.lines[0].rm); ok(g.every((q, i) => !i || near(Math.abs(q.t - g[i - 1].t) * r, 50, 0.01)), 'arc spacing ' + arc); ok(near((L.words.y0 + L.words.y1) / 2, 0, 0.5), 'arc centred ' + arc); ok(arc > 0 ? g[0].cy > g[5].cy : g[0].cy < g[5].cy, 'arc way up ' + arc); const T = layoutText(makeText({ text: 'ABCDEFGHIJ\nABC\nABCDEFG', size: 100, arc }), M); ok(T.lines.every((l) => Math.abs(l.w / l.rm) < 5.9 && Math.sign(l.rm) === Math.sign(arc)), 'arc of three lines ' + arc); }
// every box holds its words
for (const box of TEXT_BOXES.slice(1)) for (const text of ['P', 'Was that you?', 'a very long line that goes on for a good while\nshort\nmiddling line']) for (const o of [{}, { arc: 60 }, { outline: { c: '#ffffff', w: 0.3 } }]) { const it = makeText({ text, box, size: 90, ...o }), L = layoutText(it, M), B = boxPieces(it, L, { x: 700, y: 900 }), b = B.box, s = 4; ok(b.x0 < L.ink.x0 + s && b.y0 < L.ink.y0 + s && b.x1 > L.ink.x1 - s && b.y1 > L.ink.y1 - s, `box ${box} holds "${text.slice(0, 8)}" ${JSON.stringify(o)}`); if (['say', 'think', 'shout'].includes(box)) { const p = piecesBox(B.ps); ok(near(B.tip[0], 700) && p.x1 > 670 && near(p.y1, 900, 30), box + ' reaches its tail'); } }
// seeds, coverage of the catalog
const flat = (c) => JSON.stringify(c); ok(flat(wobble(HEART, 2, 5)) === flat(wobble(HEART, 2, 5)) && flat(wobble(HEART, 2, 5)) !== flat(wobble(HEART, 2, 6)), 'a wobble repeats'); ok(path('M0 0 L10 0 L10 10 Z', 100)[0].length === 3 && PILE.length === 1, 'paths');
globalThis.Path2D = class { constructor() { this.d = []; } moveTo(...a) { this.d.push(a); } lineTo(...a) { this.d.push(a); } closePath() {} };
const record = (id, seed, w = 1000, h = 1545) => { const log = [], ctx = new Proxy({ globalAlpha: 1 }, { get: (t, k) => (k in t ? t[k] : (...a) => { log.push(k, a.map((v) => (v?.d ? v.d.length + ':' + v.d.slice(0, 40).join() : v))); return { addColorStop() {} }; }), set: (t, k, v) => { t[k] = v; if (typeof v !== 'object') log.push(k, v); return true; } }); DRAW[id]({ ctx, px: 1 }, w, h, BACKDROPS.find((b) => b.id === id).colors, rng(seed)); return JSON.stringify(log); };
for (const b of BACKDROPS) if (b.id !== 'none' && !b.id.startsWith('scene.')) { ok(!!DRAW[b.id], 'drawn: ' + b.id); const a = record(b.id, 3); ok(a === record(b.id, 3), 'repeats: ' + b.id); ok(!/null|NaN/.test(a), 'sound numbers: ' + b.id); for (const [w, h] of [[1000, 1000], [2121, 1000], [1000, 2121]]) ok(!/null|NaN/.test(record(b.id, 9, w, h)), 'any shape: ' + b.id); }
for (const s of Object.keys(STICKERS)) if (s.startsWith('cut.')) { ok(!!CUT[s.slice(4)], 'cut: ' + s); for (const t of [null, '#ffffff', '#000000']) { const p = cutPieces(s, t); ok([p.x0, p.y0, p.x1, p.y1].every(Number.isFinite) && p.ps.every((q) => /^#[0-9a-f]{6}$/i.test(q.f)), 'cut pieces: ' + s); } }
ok(fontHref('Baloo 2').includes('family=Baloo+2:wght@400;600;800&display=block') && !fontHref('Chewy').includes('wght'), 'font address'); ok(fontWeight('Fredoka', 900) === 700 && fontWeight('Chewy', 700) === 400, 'nearest weight'); ok(Object.keys(FONTS).every((f) => fontStack(f).startsWith('"' + f + '"')), 'stacks'); ok(await loadFont('Fredoka', 400) === false, 'no document: quiet');
console.log(`pure: ${n - bad} of ${n}`);

if (!process.argv.includes('pure')) {
  const { open } = await import('./browser.mjs'), b = await open({ tag: 'picture' });
  try {
    await b.size(1280, 900); ok(await b.go('dev/picture.html?s=feel', 'window.up'), 'page up'); await b.until('pic.draw(X, K, "front", { w: 518, h: 800 }).pending === false', 15000);
    const r = await b.run(`
      const { BACKDROPS, STICKERS, FONTS } = await import('/poocards/js/core/catalog.js'), M = await import('/poocards/js/core/model.js'), { loadFont } = await import('/poocards/js/picture/index.js'), out = { bad: [], bounds: [], blank: [] };
      const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, px = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data, D = { w: 600, h: 840 };
      const F = (items, bg = 'none') => M.normalize({ ...M.newCard('a7'), faces: { front: { bg: { id: bg, colors: [], seed: 3 }, items } } });
      for (const g of BACKDROPS) if (!g.id.startsWith('scene.') && g.id !== 'none') for (const [w, h] of [[200, 280], [300, 140], [200, 200]]) { const d = px(pic.swatch({ id: g.id, colors: [], seed: 2 }, w, h)); let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i] < 255; if (s) out.bad.push('holes in ' + g.id); }
      const fonts = await Promise.all(Object.values(FONTS).flatMap((f) => f.w.map(async (w) => [f.name + ' ' + w, await loadFont(f.name, w)]))); out.fonts = fonts.length; out.noFont = fonts.filter((f) => !f[1]).map((f) => f[0]);
      // bounds against the pixels really drawn (shadows left out), in the item's own turned frame
      const check = async (name, it, slack = 5) => { const K = F([it]), i = K.faces.front.items[0]; await pic.ready(K, 'front', D); const c = mk(D.w, D.h); pic.draw(c.getContext('2d'), K, 'front', D); const b = pic.bounds(K, 'front', i, D), d = px(c), a = -b.rot * Math.PI / 180; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let y = 0; y < D.h; y++) for (let x = 0; x < D.w; x++) if (d[(y * D.w + x) * 4 + 3] > 215) { const p = x + 0.5 - b.cx, q = y + 0.5 - b.cy, u = p * Math.cos(a) - q * Math.sin(a), v = p * Math.sin(a) + q * Math.cos(a); x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
        if (x0 > 1e8) return out.blank.push(name); const over = Math.max(-b.w / 2 - x0, x1 - b.w / 2, -b.h / 2 - y0, y1 - b.h / 2), loose = Math.max(x0 + b.w / 2, b.w / 2 - x1); if (over > slack || loose > slack * 3 + 4) out.bounds.push(name + ' over ' + over.toFixed(1) + ' loose ' + loose.toFixed(1)); if (!pic.hit(K, 'front', i.x * D.w, (i.t === 'fig' ? i.y - 0.06 : i.y) * D.h, D) && !/frame|confetti|flies|balloons|stink|arc|moon|bunting|streamer|arrow/.test(name)) out.bad.push('not hit: ' + name); if (pic.hit(K, 'front', 3, 3, D)) out.bad.push('hit from afar: ' + name); };
      for (const s of Object.keys(STICKERS).filter((s) => s.startsWith('cut.'))) for (const rot of [0, 33]) await check(s + ' ' + rot, M.makeSticker({ s, k: 230 / STICKERS[s].size * (/bunting|streamer|banner/.test(s) ? 0.4 : 1), rot, flip: rot > 0 }));
      for (const f of Object.keys(FONTS)) await check(f, M.makeText({ text: 'fjord Quay', font: f, weight: FONTS[f].w[0], size: 120, y: 0.5, rot: f.length % 2 ? 0 : 20, outline: { c: '#ffffff', w: 0.06 } }));
      for (const z of [{ arc: 120 }, { arc: -60, rot: 40 }, { ls: 0.2, caps: true }, { box: 'plate', rot: -20 }, { box: 'say' }, { box: 'think' }, { box: 'shout' }, { box: 'ribbon', arc: 40 }, { box: 'burst' }, { box: 'strip' }]) await check('words ' + JSON.stringify(z), M.makeText({ text: 'Oh gosh,\\nsorry', size: 110, y: 0.5, ...z }));
      for (const pose of ['idle', 'down']) for (const flip of [false, true]) await check('friend ' + pose + flip, M.makeFigure({ pose, flip, rot: flip ? 25 : 0, y: 0.6, k: 2.4, shadow: false }), 8);
      // speed: a busy face at 518 x 800, a new picture every time something moves
      const B = CARDS[0], A = B.faces.front.items, S = { w: 518, h: 800 }, x = mk(518, 800).getContext('2d'), time = (f, n = 80) => { f(0); x.getImageData(0, 0, 1, 1); const t = performance.now(); for (let i = 0; i < n; i++) { f(i); pic.draw(x, B, 'front', S); } x.getImageData(0, 0, 1, 1); return +((performance.now() - t) / n).toFixed(2); };
      const say = M.makeText({ text: 'Was it you?', box: 'say', tail: { x: 0.5, y: 0.5 }, x: 0.4, y: 0.7, size: 60 }); A.push(say); await pic.ready(B, 'front', S);
      out.ms = { still: time(() => {}), dragBalloon: time((i) => { A[2].x = 0.1 + i * 0.002; }), dragWords: time((i) => { A[1].y = 0.2 + i * 0.001; }), dragBubble: time((i) => { say.x = 0.3 + i * 0.003; }), sizeWords: time((i) => { A[1].size = 90 + i * 0.4; }), sizeBalloon: time((i) => { A[2].k = 1 + i * 0.02; }) }; A.pop();
      pic.forget(); const g = {}; for (const id of BACKDROPS.map((q) => q.id).filter((i) => !i.startsWith('scene.') && i !== 'none')) { const K = F([], id), t = performance.now(); pic.draw(x, K, 'front', S); x.getImageData(0, 0, 1, 1); g[id] = Math.round(performance.now() - t); } out.ground = g;
      const t = performance.now(), big = await pic.render(CARDS[0], 'front', 1650, 2550); px(big); out.print = Math.round(performance.now() - t); out.kept = pic.kept;
      const bare = await pic.render(CARDS[0], 'front', 330, 510, { bare: true }); out.bare = px(bare)[(505 * 330 + 325) * 4 + 3];
      return out;`);
    ok(!r.bad.length, r.bad.join('; ')); ok(!r.blank.length, 'nothing drawn: ' + r.blank); ok(!r.bounds.length, 'bounds: ' + r.bounds.join('; ')); ok(r.bare === 0, 'bare is see-through'); ok(!r.noFont.length, 'fonts that did not come: ' + r.noFont); ok(!b.errors.length, 'console: ' + b.errors.slice(0, 5).join(' | '));
    console.log(JSON.stringify({ fonts: r.fonts, ms: r.ms, ground: r.ground, print: r.print, kept: r.kept }));
  } finally { await b.close(); }
}
console.log(`${n - bad} of ${n}` + (bad ? ', ' + bad + ' FAILED' : ', all good')); process.exitCode = bad ? 1 : 0;
