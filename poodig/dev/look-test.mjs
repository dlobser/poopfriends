// node dev/look-test.mjs [lying|upright] [moment,moment..]     the look: every moment it promises is set up in the real page, drawn, checked and saved to dev/shots/look/; then the cost of a frame. Dev server on 8377.
// A moment is made by writing into the world, which only a test may do. `tile` also writes dev/tile.jpg.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open, sleep } from './browser.mjs';
const here = fileURLToPath(new URL('.', import.meta.url)), out = here + 'shots/look/', only = process.argv.slice(2), want = (n) => !only.length || only.every((o) => /^(lying|upright)$/.test(o)) || only.some((o) => o.split(',').includes(n)); mkdirSync(out, { recursive: true });
let bad = 0; const ok = (good, what) => { console.log((good ? '  ok    ' : '  WRONG ') + what); if (!good) bad++; };

/* helpers inside the page */
const KIT = `const w = app.world, g = w.grid, h = w.heroes[0], h2 = w.heroes[1], C = window.C_ = window.C_ || {};
  const go = (n) => { for (let i = 0; i < n; i++) app.step(1); };
  const dig = (x0, y0, x1, y1, r = 25) => { const l = Math.hypot(x1 - x0, y1 - y0); for (let q = 0; q <= l; q += 4) g.disc(x0 + (x1 - x0) * q / (l || 1), y0 + (y1 - y0) * q / (l || 1), r, (k, x, y, m) => { if (m !== 7) g.set(k, 0); }); };
  const put = (o, x, y, a) => { o.x = o.px = x; o.y = o.py = y; if (a !== undefined) o.a = a; }; const proto = { ...w.creatures[0] }, T = w.cake.flavour * 8;
  const bare = () => { w.sweets.length = 0; for (let i = 0; i < g.N; i++) if (g.mat[i] === 7) g.set(i, 2, T + 2); }; const none = () => { w.creatures.length = 0; }; const beast = (kind, x, y, a, more = {}) => { const c = { ...proto, tints: [], washed: [], id: ++w.ids, kind, state: 'go', t: 9, coat: 0, hold: 0, grace: 0, ...more }; put(c, x, y, a); w.creatures.push(c); return c; };
  const hands = (...l) => { app.bots = l.map((f, k) => ({ step() { Object.assign(w.hands[k], { x: 0, y: 0, poop: false }, f()); } })); }; const fill = (o, ...t) => { o.gut.length = 0; for (let i = 0; i < 26; i++) o.gut.push(T + t[Math.floor(i / 3) % t.length]); };
  const until = (type, most = 240) => { for (let i = 0; i < most; i++) { app.step(1); if (w.events.some((e) => e.type === type)) return true; } return false; }; const calm = () => { none(); beast('mite', 1150, 860, 0, { state: 'wait', t: 999 }); w.sweets.forEach((s) => { }); };`;
/* name: [query, how to get there, how many players]. What it returns must be true. */
const M = {
  serve: ['', `go(80); w.creatures.length = 0; w.debug.clear(); until('serve', 400); go(19); return app.stage.drop.y < -50`],
  landed: ['', `go(80); w.creatures.length = 0; w.debug.clear(); until('serve', 400); go(34); return app.stage.drop.y === 0`],
  dig: ['', `go(70); calm(); put(h, 420, 200, 0); fill(h, 1); hands(() => ({ x: 1, y: h.x > 560 ? 0.75 : 0 })); go(100); return h.eating > 0`],
  chase: ['', `go(70); none(); beast('mite', 1150, 860, 0, { state: 'wait', t: 999 }); dig(200, 420, 560, 420); put(h, 540, 420, 0); fill(h, 1, 2); hands(() => ({ x: 1, poop: true })); beast('mite', 400, 420, 0); go(27); return w.creatures.some((c) => c.coat > 0)`],
  coats: ['&cake=5', `go(70); none(); dig(300, 420, 900, 420); dig(300, 520, 900, 520); dig(300, 620, 900, 620); ['mite', 'fizzer', 'borer'].forEach((k, r) => { for (let i = 0; i < 6; i++) beast(k, 320 + i * 110, 422 + r * 100, i % 2 ? Math.PI : 0, { state: i ? 'go' : 'wait', t: 99, coat: Math.max(0, i - 1) % 4, tints: [T + 2, T + 1, T + 4].slice(0, Math.max(0, i - 1) % 4), hold: i === 5 ? 0.3 : 0 }); }); put(h, 600, 88, 0); app.stage.step(1 / 60, [], w); for (let i = 0; i < 20; i++) app.stage.step(1 / 60, [], w); app.draw(); return true`],
  warn: ['&cake=3', `go(70); none(); bare(); dig(420, 420, 820, 420); put(h, 700, 420, 0); fill(h, 2); h.safe = 0; beast('fizzer', 470, 420, 0, { cool: 0 }); until('fizzWarn'); go(22); return w.creatures[0].state === 'warn'`],
  fizz: ['&cake=3', `go(70); none(); bare(); dig(420, 420, 820, 420); put(h, 700, 420, 0); fill(h, 2); beast('fizzer', 470, 420, 0, { cool: 0 }); until('fizzWarn'); dig(700, 420, 700, 340); hands(() => ({ y: -1 })); until('fizz'); go(18); return w.creatures[0].state === 'fizz'`],
  set: ['', `go(70); calm(); dig(300, 560, 700, 560); put(h, 640, 560, 0); fill(h, 1, 2, 3); beast('mite', 500, 560, 0); hands(() => ({ x: 0.35, poop: true })); const r = until('set'); go(7); return r`],
  nuggets: ['&cake=5', `go(70); none(); beast('mite', 1150, 860, 0, { state: 'wait', t: 999 }); dig(300, 420, 800, 420); put(h, 330, 420, 0); fill(h, 1); let n = 0; for (const k of ['mite', 'fizzer', 'borer']) { const id = 900 + n, x = 430 + n * 120, q = { id, kind: k, x, y: 420, a: 0, r: 17, tints: [T + 1 + n % 3, T + 2, T + 3, T + 1], cells: 0, left: 0, k: 0 }; g.disc(x, 420, 17, (i) => { g.set(i, 6, T + 1, id); q.cells++; }); q.left = q.cells; w.nuggets.push(q); n++; } hands(() => ({ x: 1 })); go(46); hands(() => ({})); go(2); return w.nuggets.length > 0`],
  plugs: ['', `go(70); calm(); dig(300, 380, 800, 380); dig(520, 380, 520, 620); put(h, 380, 380, Math.PI); fill(h, 1, 2, 4); hands(() => ({ poop: true })); let t = 0; const was = h.x; for (; t < 200; t++) { h.x = h.px = was + (t / 200) * 60; if (h.gut.length < 5) fill(h, 1, 2, 4, 3); app.step(1); } return g.mat.some((m) => m === 5)`],
  wobble: ['', `go(70); calm(); const s = w.sweets[0]; dig(s.x - 60, s.y + 56, s.x + 90, s.y + 56); put(h, s.x + 100, s.y + 56, 0); beast('mite', s.x - 70, s.y + 56, 0); fill(h, 1); hands(() => ({ x: 1 })); until('wobble'); go(26); return s.state === 'wobble'`],
  fall: ['', `go(70); calm(); const s = w.sweets[0]; C.s = s; dig(s.x, s.y + 56, s.x, s.y + 330, 30); put(h, s.x + 90, s.y + 300, 0); dig(s.x, s.y + 330, s.x + 110, s.y + 330); fill(h, 1); C.b = beast('mite', s.x, s.y + 325, 0, { hold: 9 }); hands(() => ({})); until('fall'); go(17); return s.state === 'fall'`],
  land: ['', `go(70); calm(); const s = w.sweets[0]; dig(s.x, s.y + 56, s.x, s.y + 330, 30); dig(s.x, s.y + 330, s.x + 160, s.y + 330); put(h, s.x + 130, s.y + 330, 0); fill(h, 1); beast('mite', s.x, s.y + 325, 0, { hold: 9 }); beast('mite', s.x + 12, s.y + 290, 0, { hold: 9 }); hands(() => ({})); const r = until('land'); go(11); return r`],
  hurt: ['', `go(70); calm(); dig(400, 420, 700, 420); put(h, 560, 420, 0); h.safe = 0; beast('mite', 480, 420, 0); hands(() => ({})); const r = until('hurt'); go(16); return r`],
  squashed: ['', `go(70); calm(); const s = w.sweets[0]; dig(s.x, s.y + 56, s.x, s.y + 200, 30); put(h, s.x, s.y + 196, 0); h.safe = 0; hands(() => ({})); const r = until('land'); go(16); return r && h.state === 'down'`],
  back: ['', `go(70); calm(); dig(400, 420, 700, 420); put(h, 560, 420, 0); h.safe = 0; const m = beast('mite', 480, 420, 0); hands(() => ({})); until('hurt'); w.creatures.pop(); const r = until('back'); go(40); return r && h.safe > 0`],
  strain: ['', `go(70); calm(); dig(400, 300, 700, 300); put(h, 560, 300, Math.PI); h.gut.length = 0; hands(() => ({ poop: true })); go(12); return true`],
  full: ['', `go(70); calm(); put(h, 500, 300, 0); fill(h, 2); h.gut.push(T + 2, T + 2, T + 2); hands(() => ({ x: 1 })); const r = until('full'); hands(() => ({})); go(28); return r`],
  treats: ['', `go(70); calm(); w.treats.forEach((q, i) => { put(q, 440 + i * 100, 330); q.seen = i < 2; if (i < 2) dig(q.x, q.y, q.x, q.y, 26); }); put(h, 560, 250, 0); w.treats[1].seen = true; app.stage.time = 0.35; app.stage.step(1 / 60, [], w); app.draw(); return true`],
  up: ['', `go(70); calm(); put(h, 500, 420, -Math.PI / 2); fill(h, 1, 2); hands(() => ({ y: -1, poop: h.y < 330 })); go(50); return h.eating > 0`],
  cleared: ['', `go(70); put(h, 500, 88, 0); w.creatures.length = 0; w.debug.clear(); go(50); return w.phase === 'cleared'`],
  two: ['&players=2&f=cow,elephant', `go(70); calm(); dig(300, 420, 560, 420); dig(700, 420, 940, 420); put(h, 540, 420, 0); put(h2, 720, 420, Math.PI); fill(h, 1); fill(h2, 2); beast('mite', 380, 420, 0); beast('mite', 880, 420, Math.PI); hands(() => ({ x: 1, y: 0.4, poop: true }), () => ({ x: -1, y: -0.5, poop: true })); go(26); return true`, 2],
};
const LYING = [1280, 720], UPRIGHT = [412, 915];
const b = await open();
const load = b.go; b.go = async (q) => { if (await load(q)) return true; if (!b.errors.some((e) => /Failed to fetch/.test(e))) return false; console.log('  (the server dropped a file; the page is loaded once more)'); return load(q); };
try {
  for (const [mode, [W, H]] of [['lying', LYING], ['upright', UPRIGHT]]) {
    if (only.some((o) => /^(lying|upright)$/.test(o)) && !only.includes(mode)) continue; await b.size(W, H, mode === 'upright'); console.log(mode, W, 'x', H);
    for (const [name, [q, code, players]] of Object.entries(M)) {
      if (!want(name) || (players === 2 && mode === 'upright')) continue; if (!await b.go(`&manual&start&nohold&seed=3${players ? '' : '&f=rabbit'}${q}`)) { ok(false, name + ': the page did not come up ' + b.errors[0]); continue; }
      let r; try { r = await b.run(KIT + code); } catch (e) { r = String(e).slice(0, 300); } const st = await b.run('const e = app.renderer.gl.getError(); return { ...app.renderer.stats, e }');
      ok(r === true && !b.errors.length && !st.e && st.items > 4, `${name}: ${st.items} sprites${r === true ? '' : ', got ' + r}${b.errors.length ? ', ' + b.errors[0].slice(0, 400) : ''}`); await b.run("document.getElementById('veil').hidden = true; document.getElementById('ui').style.visibility = 'hidden'"); await b.shot(`${out}${mode}-${name}.png`);
    }
  }
  if (want('fresh')) {      // the next cake is shaded while it comes down: it must end up the same as one shaded at once, never be seen half done, and never cost a picture too much
    for (const [W, H, phone] of [[1280, 720], [1920, 1080], [412, 915, true]]) for (const q of [0, 1, 2]) {
      await b.size(W, H, !!phone); await b.go(`&manual&start&nohold&seed=3&q=${q}`); const r = await b.run(`const w = app.world, gl = app.renderer.gl, px = new Uint8Array(4), all = [], tiles = []; app.step(80); const was = w.cake; w.creatures.length = 0; w.debug.clear(); let late = 0; for (let i = 0; i < 400 && !(w.cake !== was && w.t > 0.8); i++) { const t = performance.now(); app.step(1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (w.cake !== was) { all.push(performance.now() - t); tiles.push(app.renderer.stats.tiles); if (app.renderer.stats.tiles && app.stage.drop.y === 0) late++; } }
        app.stage.settle(); const grab = () => { app.draw(); const c = gl.canvas, o = new Uint8Array(c.width * c.height * 4); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, o); return o; }, a = grab(); app.renderer.setWorld(w); const z = grab(); let off = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - z[i]) > 2) off++; return { off, late, most: +Math.max(...all).toFixed(1), n: tiles.filter((t) => t).length, sum: tiles.reduce((p, t) => p + t, 0) }`);
      ok(!r.off && !r.late && r.sum > 0, `${W}x${H} quality ${q}: the next cake is shaded over ${r.n} pictures (${r.sum} squares), the dearest ${r.most} ms; ${r.off} values differ from one shaded at once; ${r.late} pictures of it after it had landed`);
    }
  }
  if (want('tile')) {      // for the main page: closer than the game ever shows it
    await b.size(900, 1500); await b.go('&manual&start&nohold&seed=3&f=rabbit&q=2'); await b.run(KIT + `go(70); none(); bare(); dig(300, 590, 560, 590); dig(300, 590, 300, 690); put(h, 520, 590, 0); fill(h, 1, 1, 4); h.safe = 9; beast('mite', 424, 590, 0); const z = { i: 9, type: 'boil', D: {}, x: 500, y: 506, px: 500, py: 506, r: 30, state: 'rest', t: 0, vy: 0, tint: T + 5, cells: 0, left: 0, k: 0, y0: 0, flat: [] }; g.disc(z.x, z.y, 30, (k) => { g.set(k, 7, z.tint, 9); z.cells++; }); z.left = z.cells; w.sweets.push(z); hands(() => ({ x: 1, poop: true })); until('coat'); go(4); h.safe = 0; go(1)`);
    await b.run("document.getElementById('veil').hidden = true; document.getElementById('ui').style.visibility = 'hidden'"); const at = await b.run('const L = app.catalog.LAY, h = app.world.heroes[0], s = app.view.scale; return [(L.x + (h.x - 72) * L.z) * s + app.view.left, (L.y + (h.y - 34) * L.z) * s + app.view.top]'), W = 533, H = 333; await sleep(1500); await b.run('app.draw()'); await sleep(500); await b.shot(here + 'tile.jpg', { x: Math.max(0, at[0] - W / 2), y: at[1] - H / 2, width: W, height: H, scale: 640 / W }); console.log('  dev/tile.jpg');
  }
  if (want('friends')) {
    await b.size(...LYING); await b.go('&manual&start&nohold&seed=3'); const n = await b.run(`const ids = Object.keys(app.catalog.ANIMALS); for (const id of ids) { await app.start({ players: 1, friends: [id, id === 'cow' ? 'goose' : 'cow'], seed: 3, auto: false }); app.step(75); if (app.world.heroes[0].friend !== id) return id; app.world.heroes[0].x = 640; app.world.heroes[0].y = 300; app.draw(); if (app.renderer.stats.items < 10) return id; } return ids.length`); ok(n === 8, 'every friend can be drawn: ' + n);
  }
  if (want('cost')) {
    for (const [W, H, phone] of [[1280, 720], [1920, 1080], [412, 915, true]]) for (const q of [0, 1, 2]) {
      await b.size(W, H, !!phone); await b.go(`&manual&start&auto&nohold&seed=5&cake=8&q=${q}`); const r = await b.run(`app.step(200); const gl = app.renderer.gl, px = new Uint8Array(4), all = [], draw = []; for (let i = 0; i < 360; i++) { const t0 = performance.now(); app.step(1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); all.push(performance.now() - t0); } for (let i = 0; i < 120; i++) { const t0 = performance.now(); app.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); draw.push(performance.now() - t0); }
        app.renderer.setWorld(app.world); const t0 = performance.now(); app.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const whole = performance.now() - t0, s = (l, k) => +l.sort((a, b) => a - b)[Math.floor(l.length * k)].toFixed(1), d = gl.getExtension('WEBGL_debug_renderer_info'); return { mid: s(all, 0.5), nine: s(all, 0.9), still: s(draw, 0.5), whole: +whole.toFixed(1), px: app.renderer.gl.canvas.width + 'x' + app.renderer.gl.canvas.height, card: d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '' }`);
      if (!q && W === 1280) console.log('  ' + r.card); ok(r.nine < 14, `${W}x${H} quality ${q} (${r.px}): game and picture ${r.mid} ms in the middle, ${r.nine} at nine in ten; a still moment ${r.still}; the whole cake afresh ${r.whole}`);
    }
    const s = await b.run(`const gl = app.renderer.gl; return gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)`); void s;
  }
} finally { await b.close(); }
console.log(bad ? `${bad} WRONG` : 'all well'); process.exitCode = bad ? 1 : 0;
