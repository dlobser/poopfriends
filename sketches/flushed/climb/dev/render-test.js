// Checks of render.js, run in the page (index.html?manual&start, any level):
//   const t = await import('./dev/render-test.js'); t.run(app)
// Also: t.time(app) measures frames at four places and while scrolling; t.look(app, camY) shows any place of the level.
import { VW, VH } from '../consts.js';

const px = (gl, x, y, w, h) => { const d = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(x, VH - y - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
const mean = a => { const m = [0, 0, 0]; for (let i = 0; i < a.length; i += 4) for (let k = 0; k < 3; k++) m[k] += a[i + k] / (a.length / 4); return m.map(v => Math.round(v)); };

/** A frozen copy of the world that draws one place: nothing moves unless the test moves it. */
export function still(app, camY) {
  const w = app.world, L = app.level;
  return { grid: w.grid, parts: { n: 0 }, hero: w.hero, cam: { x: 0, y: camY }, lamps: L.lamps.map(l => ({ ...l })), sprites: { n: 0, frame: [], x: [], y: [], rot: [], flip: [], alpha: [], flash: [] }, cords: { n: 0 }, ripples: { n: 0 } };
}
export function look(app, camY, frames = 12, w = still(app, camY)) { for (let i = 0; i < frames; i++) app.renderer.draw(w, 1); return w; }
const shot = (app, w, n = 12, r = [0, 0, VW, VH]) => { look(app, 0, n, w); return px(app.renderer.gl, ...r); };

export function run(app) {
  const gl = app.renderer.gl, L = app.level, H = L.H, out = [], ok = (name, pass, note) => out.push((pass ? 'ok    ' : 'FAIL  ') + name + (note != null ? '   ' + note : ''));
  while (gl.getError());
  // the camera
  const a = shot(app, still(app, H - VH)), b = shot(app, still(app, H - VH - 100)), a2 = shot(app, still(app, H - VH));
  ok('the picture changes with the camera', diff(a, b) > 4, diff(a, b).toFixed(1));
  ok('and comes back the same', diff(a, a2) < 1.5, diff(a, a2).toFixed(2));
  // scrolling there and jumping there must give the same picture (rolling windows, light carried over)
  { const y1 = Math.round((H - VH) * .5), w = still(app, y1 - 700); look(app, 0, 4, w); for (let y = y1 - 700; y < y1; y += 9) { w.cam.y = y; app.renderer.draw(w, 1); } w.cam.y = y1; app.renderer.draw(w, 1); const s = px(gl, 0, 0, VW, VH); look(app, 0, 6, still(app, y1 > H / 2 ? 0 : H - VH)); const j = shot(app, still(app, y1), 20); ok('scrolled = jumped', diff(s, j) < 2, diff(s, j).toFixed(2)); }
  // lamps
  { const l = L.lamps.findIndex(l => l.anchor), cy = Math.max(0, Math.min(H - VH, L.lamps[l].y - 360)), w = still(app, cy), p = shot(app, w); w.lamps[l].x += 90; const q = shot(app, w); ok('a lamp moved by hand moves the light', diff(p, q) > 3, diff(p, q).toFixed(1)); w.lamps[l].power = 0; const r = shot(app, w, 24); ok('and off, the place is darker', mean(r)[0] < mean(p)[0] - 12, mean(p) + ' > ' + mean(r)); }
  // pools: the liquid must show, and the two kinds must differ
  { const c = L.pools.map(p => { const cy = Math.max(0, Math.min(H - VH, p.y0 - 400)); let x = p.x0 + 30; const G = 320, free = x => !L.cells[((p.y0 + 14) / 4 | 0) * G + (x / 4 | 0)] && !L.cells[((p.y0 + 14) / 4 | 0) * G + ((x + 20) / 4 | 0)]; while (x < p.x1 - 40 && !free(x)) x += 8; return { kind: p.kind, c: mean(shot(app, still(app, cy), 12, [Math.round(x), Math.round(p.y0 - cy + 13), 16, 8])) }; });
    for (const k of c) ok('pool ' + k.kind + ' is tinted', k.kind === 'water' ? k.c[1] > k.c[0] + 10 : k.c[1] > k.c[2] + 25, k.c.join()); }
  // sprites land where they should: the heart, at level (640, camY + 300) and turned upside down
  { const fr = L.sprites.frames.heart, cy = 900, w = still(app, cy); w.lamps.forEach(l => { l.power = 0; }); const base = shot(app, w, 20); // lamps off: the shadow it casts would count too
    Object.assign(w.sprites, { n: 1, frame: ['heart'], x: [640], y: [cy + 300], rot: [0], flip: [1], alpha: [1], flash: [0] }); const s = shot(app, w, 20); let n = 0, sx = 0, sy = 0; for (let y = 200; y < 400; y++) for (let x = 540; x < 740; x++) { const i = ((VH - 1 - y) * VW + x) * 4, d = Math.abs(s[i] - base[i]) + Math.abs(s[i + 1] - base[i + 1]) + Math.abs(s[i + 2] - base[i + 2]); if (d > 60) { n++; sx += x; sy += y; } }
    ok('a sprite lands at its place', n > 60 && Math.abs(sx / n - 640 - (fr.w / 2 - fr.ax)) < 6 && Math.abs(sy / n - 300 - (fr.h / 2 - fr.ay)) < 6, n + ' px round ' + (sx / n).toFixed(1) + ', ' + (sy / n).toFixed(1)); }
  // a frame the atlas lacks is skipped; wet chunks look different from firm ones, and a missing parts.wet counts as firm
  { const w = still(app, 900), base = shot(app, w, 20); Object.assign(w.sprites, { n: 1, frame: ['no.such.frame'], x: [640], y: [1200], rot: [0], flip: [1], alpha: [1], flash: [0] }); let s = null; try { s = shot(app, w, 20); } catch (e) { /* reported below */ } ok('an unknown frame is skipped', s && diff(base, s) < .1); }
  { const w = still(app, 900), n = 40, F = f => Float32Array.from({ length: n }, (_, i) => f(i)), part = (wet, fx = 0, m = 1) => { w.parts = { n, max: n, x: F(i => 600 + i % 8 * 9), y: F(i => 1200 + (i >> 3) * 9), vx: F(() => 0), vy: F(() => 0), r: F(() => 7), seed: F(i => i / n), mat: new Uint8Array(n).fill(m), fx: new Uint8Array(n).fill(fx) }; if (wet != null) w.parts.wet = F(() => wet); return shot(app, w, 20, [600, 300, 64, 36]); }, dry = part(0), wet = part(1), none = part(null);
    ok('wet chunks differ from firm ones', diff(dry, wet) > 6, diff(dry, wet).toFixed(1) + '   ' + mean(dry) + ' > ' + mean(wet)); { const poop = part(0, 0, 3), crumb = part(0, 64, 3); ok('crumbs (fx 64) are brighter than poop of the same stuff', mean(crumb)[1] > mean(poop)[1] + 8, mean(poop) + ' > ' + mean(crumb)); } ok('no parts.wet = firm', diff(dry, none) < .2, diff(dry, none).toFixed(2)); }
  // a pile that grows a row at a time must end up the same as one drawn whole
  { const G = 320, g = app.world.grid, fresh = () => ({ w: G, h: g.h, cell: 4, mat: g.mat.slice(), amt: g.amt.slice(), cut: g.cut.slice(), version: 1, dirty: null }), w = still(app, 900), row = (g, y) => { for (let x = 140; x < 180; x++) { const i = y * G + x; if (!L.cells[i]) { g.mat[i] = 1; g.amt[i] = 255; } } };
    w.grid = fresh(); look(app, 0, 3, w); for (let y = 330; y > 290; y--) { row(w.grid, y); w.grid.version++; w.grid.dirty = { x0: 140, y0: y, x1: 180, y1: y + 1 }; app.renderer.draw(w, 1); } const p = shot(app, w, 20); w.grid = fresh(); for (let y = 330; y > 290; y--) row(w.grid, y); const q = shot(app, w, 20); ok('a pile grown = a pile drawn whole', diff(p, q) < .1, diff(p, q).toFixed(3)); }
  // a new level on the same canvas; and when everything is eaten no art may be left in the air: the same picture as a level that never had any
  { const w = still(app, H >> 1), p = shot(app, w, 20); app.renderer.setLevel(L); const q = shot(app, w, 20); ok('setLevel gives the same picture', diff(p, q) < .1, diff(p, q).toFixed(3));
    const g = app.world.grid, n = g.mat.length, none = { w: 320, h: g.h, cell: 4, mat: new Uint8Array(n), amt: new Uint8Array(n), cut: new Uint8Array(n), version: 1, dirty: null }, blank = { width: 1280, height: H, data: new Uint8ClampedArray(1280 * H * 4) }; let bad = 0;
    for (const f of [.1, .5, .9]) { const v = still(app, Math.round((H - VH) * f)); v.grid = none; const eaten = shot(app, v, 20); app.renderer.setLevel({ ...L, set: { albedo: blank, relief: blank, mat: blank } }); bad = Math.max(bad, diff(eaten, shot(app, v, 20))); app.renderer.setLevel(L); } ok('everything eaten leaves no art', bad < .05, bad.toFixed(3)); }
  // a springy gum pad must not look like a pile of the same stuff; no grid.kind = all plain
  { const G = 320, g = app.world.grid, w = still(app, 900), heap = kind => { const mat = g.mat.slice(), amt = g.amt.slice(), kd = kind == null ? undefined : new Uint8Array(mat.length); for (let y = 294; y < 310; y++) for (let x = 150; x < 175; x++) { const i = y * G + x; mat[i] = 128 | 3; amt[i] = 255; if (kd) kd[i] = kind; } w.grid = { w: G, h: g.h, cell: 4, mat, amt, cut: new Uint8Array(mat.length), kind: kd, version: 1, dirty: null }; return shot(app, w, 20, [610, 285, 80, 40]); }, firm = heap(1), pad = heap(4), none = heap(null), a = mean(firm), b = mean(pad);
    ok('a gum pad is pink, a pile is not', b[0] > b[1] + 50 && b[0] > a[0] + 30, a + ' > ' + b); ok('no grid.kind = plain piles', diff(firm, none) < .1, diff(firm, none).toFixed(3)); }
  // a frame with s = 2 is twice as large round the same anchor, flipped too
  { const F = L.sprites.frames, box = (s, flip) => { F['test.big'] = { ...F.heart, s }; app.renderer.setLevel({ ...L, sprites: { ...L.sprites, atlas: { ...L.sprites.atlas } } }); const w = still(app, 900); w.lamps.forEach(l => { l.power = 0; }); const base = shot(app, w, 20); Object.assign(w.sprites, { n: 1, frame: ['test.big'], x: [640], y: [1200], rot: [0], flip: [flip], alpha: [1], flash: [0] }); const p = shot(app, w, 20); let n = 0, sx = 0, sy = 0; for (let y = 150; y < 450; y++) for (let x = 490; x < 790; x++) { const i = ((VH - 1 - y) * VW + x) * 4; if (Math.abs(p[i] - base[i]) + Math.abs(p[i + 1] - base[i + 1]) + Math.abs(p[i + 2] - base[i + 2]) > 60) { n++; sx += x; sy += y; } } return { n, x: sx / n, y: sy / n }; };
    const a = box(1, 1), b = box(2, 1), c = box(2, -1); delete F['test.big']; app.renderer.setLevel(L); ok('a sprite at twice its size', Math.abs(b.n / a.n - 4) < .9 && Math.abs(b.x - 640) < 9 && Math.abs(b.y - 300) < 9 && Math.abs(c.x - 640) < 9, [a, b, c].map(q => q.n + ' px round ' + q.x.toFixed(0) + ',' + q.y.toFixed(0)).join('; ')); }
  // water: a run on a ledge, over its lip, down to a foot: every column and row along the way is covered, and there is froth at the end
  { const w = still(app, 900), F = a => Float32Array.from(a), dry = shot(app, w, 20); w.water = { n: 3, max: 64, x0: F([500, 500, 640]), y0: F([1000, 1092, 1100]), x1: F([530, 640, 664]), y1: F([1100, 1100, 1300]), dir: Int8Array.from([0, 1, 0]) }; const p = shot(app, w, 4), at = (x, y) => { const i = ((VH - 1 - y) * VW + x) * 4; return Math.abs(p[i] - dry[i]) + Math.abs(p[i + 1] - dry[i + 1]) + Math.abs(p[i + 2] - dry[i + 2]) > 12; };
    let gaps = 0; for (let x = 505; x < 650; x += 3) { let hit = false; for (let y = 188; y < 206; y++) hit = hit || at(x, y); if (!hit) gaps++; } for (let y = 200; y < 398; y += 3) { let hit = false; for (let x = 642; x < 662; x += 2) hit = hit || at(x, y); if (!hit) gaps++; } let froth = 0; for (let y = 370; y < 402; y++) for (let x = 610; x < 638; x++) froth += at(x, y); let square = 0; for (let y = 188; y < 193; y++) for (let x = 660; x < 668; x++) square += at(x, y); ok('water runs over a lip without a gap', gaps === 0 && square < 25, gaps + ' gaps, ' + square + ' px in the outer corner'); ok('and froths where it lands', froth > 60, froth + ' px'); }
  // a broken fall stops at the cut, under a crown; the rest of it and its foot are gone; whole again = as before; drops are drawn
  { const F = a => Float32Array.from(a), w = still(app, 900), dry = shot(app, w, 20), wt = { n: 1, max: 64, x0: F([626]), y0: F([1000]), x1: F([654]), y1: F([1400]), dir: Int8Array.from([0]) }, seen = (p, x, y, a, b) => { let n = 0; for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) { const k = ((VH - 1 - j) * VW + i) * 4; if (Math.abs(p[k] - dry[k]) + Math.abs(p[k + 1] - dry[k + 1]) + Math.abs(p[k + 2] - dry[k + 2]) > 12) n++; } return n / (a * b); }, go = (w, n, dt = .02) => { for (let i = 0; i < n; i++) app.renderer.draw(w, clock += dt); return px(gl, 0, 0, VW, VH); }; let clock = 50;
    if (app.renderer.waterMap) { // a fall that stops 16 px above the next one is one stream; water still on its way ends where it has got; and no joint of this level's own water lets the back through
      const deep = (x, y) => { const m = app.renderer.waterMap(); return m.gel[(Math.round(y - w.cam.y) >> 1) * m.w + (x >> 1)]; }, one = (r, grow = 0) => ({ n: r.length, max: 9, x0: r.map(q => q[0]), y0: r.map(q => q[1]), x1: r.map(q => q[2]), y1: r.map(q => q[3]), dir: r.map(q => q[4]), cut: r.map(() => 0), grow: r.map(() => grow) }), Y = w.cam.y;
      go({ ...w, water: one([[600, Y + 60, 632, Y + 240, 0], [616, Y + 256, 636, Y + 420, 0]]) }, 3); const j = Math.min(...[236, 242, 248, 254, 260].map(y => deep(626, Y + y))); ok('two falls 16 px apart are one stream', j > 1, j.toFixed(1) + ' px deep');
      go({ ...w, water: one([[500, Y + 192, 700, Y + 200, 1]], 580) }, 3); const g0 = deep(560, Y + 197), g1 = deep(600, Y + 197); ok('a run is drawn as far as it has got', g0 > 1 && g1 < -.5, g0.toFixed(1) + ', ' + g1.toFixed(1)); }
    w.water = wt; const whole = go(w, 3); const b = broken(w, 640, 1200, 0, 0), p = go(b, 40), above = seen(p, 632, 200, 16, 90), crown = seen(p, 615, 294, 50, 10), under = seen(p, 632, 380, 16, 110), foot = seen(p, 600, 480, 80, 18); ok('a broken fall ends in a crown', above > .9 && crown > .8 && under < .1 && foot < .1, [above, crown, under, foot].map(v => v.toFixed(2)) + ' above, crown, below, foot');
    let mend = 0; for (let y = 1200; y < 1400; y += 24) { b.water.cut[0] = y; mend = seen(go(b, 1), 632, 200, 16, 90); } b.water.cut[0] = 0; const q = go(b, 30), again = seen(q, 632, 380, 16, 90), f2 = seen(q, 600, 480, 80, 18); ok('and is whole again afterwards', mend > .9 && again > .9 && f2 > .2, again.toFixed(2) + ', foot ' + f2.toFixed(2) + ' (at first ' + seen(whole, 600, 480, 80, 18).toFixed(2) + ')');
    const d = broken(w, 640, 1200, 0, 60); d.water = { ...wt, n: 0 }; const e = go(d, 2); ok('flying drops are drawn', seen(e, 480, 180, 320, 260) > .004, (seen(e, 480, 180, 320, 260) * 83200 | 0) + ' px'); }
  // live figures: a stand-in is drawn in place of the still, in its place in the order, and any trouble brings the stills back
  { const R = app.renderer; if (R.setLive) { const keep = R.makeLive, w = still(app, 900), warn = console.warn, info = console.info; let said = 0; console.warn = () => said++; console.info = () => {};
    Object.assign(w.sprites, { n: 3, frame: ['duck.0', 'kengo.stand', 'heart'], x: [600, 640, 640], y: [1200, 1200, 1150], rot: [0, .5, 0], flip: [1, -1, 1], alpha: [1, 1, 1], flash: [0, 0, 0] }); const go = c => { R.setLive(c); return shot(app, w, 20, [500, 150, 280, 240]); }, base = go(null);
    const same = go(standIn({})), red = go(standIn({ tint: [1, .1, .1] })), on = R.stats.live, big = go(standIn({ size: 2 }));
    ok('a live figure replaces the still, texel for texel', diff(base, same) < .25, diff(base, same).toFixed(3)); ok('and can be anything else', diff(base, red) > 1 && on === 'on', diff(base, red).toFixed(1)); ok('at any texture size (s)', diff(base, big) < 1.2, diff(base, big).toFixed(2));
    const i = ((240 - 1 - 98) * 280 + 140) * 4; ok('what comes after it lies over it', Math.abs(red[i] - base[i]) + Math.abs(red[i + 1] - base[i + 1]) + Math.abs(red[i + 2] - base[i + 2]) < 40, [...base.slice(i, i + 3)] + ' / ' + [...red.slice(i, i + 3)]);
    for (const [what, o] of [['update throws', { fail: 'update' }], ['frame throws', { fail: 'frame' }], ['a GL error', { fail: 'gl' }], ['it cannot start', { fail: 'start' }], ['a broken frame', { fail: 'shape' }]]) { said = 0; const p = go(standIn(o)); ok('stills again when ' + what, diff(base, p) < .01 && said === 1 && !R.live, said + ' warning, ' + R.stats.live); }
    ok('nothing for this name = the still', diff(base, go(standIn({ names: ['monkey.'] }))) < .01); console.warn = warn; console.info = info; while (gl.getError()); R.setLive(keep); } }
  // the way out is dark while it is locked (the light is found by its place at level.exit)
  { const ex = L.exit, was = ex && ex.locked; if (ex) { const w = still(app, Math.max(0, Math.min(H - VH, ex.y - 300))), r = [Math.max(0, ex.x - 60), ex.y - w.cam.y - 60, 100, 100]; w.lamps = w.lamps.filter(l => Math.abs(l.x - ex.x) > 40 || Math.abs(l.y - ex.y) > 90); w.lamps.push({ x: ex.x, y: ex.y - 36, anchor: null, sprite: null, color: [.8, .9, 1], power: 1.3, radius: 58 }); ex.locked = true; const a = mean(shot(app, w, 20, r)); ex.locked = false; const b = mean(shot(app, w, 2, r)), c = mean(shot(app, w, 160, r)); ex.locked = was; ok('the way out lights up when it opens', b[1] > a[1] + 12 && c[1] > a[1] + 8, a + ' > ' + b + ' > ' + c); } }
  // clouds of both kinds
  { const w = still(app, 900), F = a => Float32Array.from(a), r = [540, 240, 200, 120], a = shot(app, w, 20, r); w.puffs = { n: 1, max: 16, x: F([640]), y: F([1200]), r: F([60]), age: F([.2]) }; const b = shot(app, w, 2, r); w.puffs.kind = Uint8Array.from([1]); const c = shot(app, w, 2, r); ok('acid and gas clouds differ', diff(a, b) > 3 && diff(a, c) > 3 && diff(b, c) > 2, mean(b) + ' / ' + mean(c)); }
  // at the very top, shaken hard: no black edge, nothing wrapped in from elsewhere
  { const w = still(app, 0), edge = [40, 0, VW - 80, 6], q0 = shot(app, w, 20, edge); let worst = 0; for (let i = 0; i < 12; i++) { w.cam.shake = 24; app.renderer.draw(w, i * .13); worst = Math.max(worst, Math.max(...mean(px(gl, ...edge)).map((v, k) => Math.abs(v - mean(q0)[k])))); } ok('no gap at the top edge when it shakes', worst < 14, worst); }
  // no light runs away
  { const w = still(app, 1500), p = shot(app, w, 20), q = shot(app, w, 120); ok('the bounce settles', diff(p, q) < 1, diff(p, q).toFixed(2)); }
  { const q0 = app.renderer.stats.quality; for (const q of [0, 2, 1]) { app.renderer.setQuality(q); const m = mean(shot(app, still(app, H - VH), 16)); ok('quality ' + q, m[0] > 20, m + '   ' + app.renderer.stats.gpuMB + ' MB'); } app.renderer.setQuality(q0); }
  // a phone may allow as few as 13 textures in a shader: 8 leaves room
  { const T = [gl.SAMPLER_2D, gl.SAMPLER_2D_ARRAY], n = Object.entries(app.renderer.programs).map(([k, p]) => { let s = 0; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const u = gl.getActiveUniform(p, i); if (T.includes(u.type)) s += u.size; } return [k, s]; }).sort((a, b) => b[1] - a[1]); ok('no program reads more than 8 textures', n[0][1] <= 8, n.slice(0, 4).map(v => v.join(' ')).join(', ')); }
  const e = gl.getError(); ok('no GL errors', e === 0, e); if (app.step) app.step(1);
  return out.join('\n');
}
/** ms a frame, waiting for the card, at a still place and while scrolling. */
export function time(app, n = 90) {
  const r = app.renderer, H = app.level.H, go = f => { const ts = []; for (let i = 0; i < n + 10; i++) { const w = f(i), t = performance.now(); r.draw(w, i / 60); r.finish(); if (i >= 10) ts.push(performance.now() - t); } ts.sort((a, b) => a - b); return { median: +ts[n >> 1].toFixed(2), p10: +ts[n / 10 | 0].toFixed(2), p90: +ts[n * .9 | 0].toFixed(2) }; };
  const s = {}; for (const y of [H - VH, 1880, 1250, 0]) { const w = still(app, y); s['cam ' + y] = go(() => w); } { const w = still(app, 0); s['scrolling 8 px a frame'] = go(i => { w.cam.y = 300 + i * 8; return w; }); } return s;
}
/** A frozen place with fresh piles, scraps of food and chunks from dry to wet, small to big, for judging the look. */
export function poo(app, ledge, many = 0) { // ledge: { x0, x1, y } a solid ledge with air above it
  const L = app.level, G = 320, w = still(app, Math.max(0, Math.min(L.H - VH, ledge.y - 430))), g = app.world.grid, mat = g.mat.slice(), amt = g.amt.slice(), cut = g.cut.slice();
  const put = (x, y, rx, ry, m, f = () => true) => { for (let j = (y - ry) / 4 | 0; j <= (y + ry) / 4; j++) for (let i = (x - rx) / 4 | 0; i <= (x + rx) / 4; i++) { const k = j * G + i, u = (i * 4 + 2 - x) / rx, v = (j * 4 + 2 - y) / ry; if (u * u + v * v < 1 && f(u, v) && !L.cells[k]) { mat[k] = m; amt[k] = 255; } } };
  const c = (ledge.x0 + ledge.x1) / 2; put(c - 40, ledge.y, 66, 74, 1); put(c + 40, ledge.y, 46, 34, 1);
  for (let m = 2, x = ledge.x0 - 330; m < L.materials.length; m++, x += 78) { put(x, ledge.y - 60, 30, 26, m); put(x + 30, ledge.y - 130, 16, 14, m); }
  w.grid = { w: G, h: g.h, cell: 4, mat, amt, cut, version: 1, dirty: null };
  const n = 5 * 4 * 12 + many, F = () => new Float32Array(n), p = w.parts = { n, max: n, x: F(), y: F(), vx: F(), vy: F(), r: F(), seed: F(), wet: F(), mat: new Uint8Array(n).fill(1) }; let i = 0, s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) for (let k = 0; k < 12; k++, i++) { const r = p.r[i] = [2.5, 4, 6, 9][b]; p.x[i] = 120 + a * 230 + rnd() * r * 9; p.y[i] = ledge.y + 60 + b * 50 + rnd() * r * 4; p.wet[i] = a / 4; p.seed[i] = rnd(); }
  for (; i < n; i++) { p.x[i] = 60 + rnd() * 1160; p.y[i] = w.cam.y + rnd() * VH; p.r[i] = 2.5; p.wet[i] = rnd(); p.seed[i] = rnd(); p.vx[i] = 300; }
  return w;
}
/** Bitten platforms, a pile of many colours, all stages of a blast, a shield and a warning. at = [x, y] of a platform's top */
export function bites(app, at, camY = Math.max(0, Math.min(app.level.H - VH, at[1] - 360))) {
  const L = app.level, G = 320, w = still(app, camY), g = app.world.grid, mat = L.cells.slice(), amt = mat.map(v => v ? 255 : 0), cut = new Uint8Array(mat.length), [x, y] = at;
  const hole = (x, y, r) => { for (let j = (y - r) / 4 - 4 | 0; j < (y + r) / 4 + 4; j++) for (let i = (x - r) / 4 - 4 | 0; i < (x + r) / 4 + 4; i++) { if (i < 0 || j < 0 || i >= G || j >= g.h) continue; const k = j * G + i, d = Math.hypot(i * 4 + 2 - x, j * 4 + 2 - y); if (d < r) { mat[k] = 0; amt[k] = 0; } else if (d < r + 12 && mat[k]) cut[k] = 255; } };
  const heap = (x, y, n, m) => { for (let j = 0; j < n; j++) for (let i = -(n - j) * .7 | 0; i <= (n - j) * .7; i++) { const k = ((y / 4 | 0) - 1 - j) * G + (x / 4 | 0) + i; if (!mat[k]) { mat[k] = 128 | m(i, j); amt[k] = 255; } } };
  hole(x, y + 4, 22); hole(x + 60, y + 30, 16); hole(x + 100, y - 4, 14); hole(x + 100, y + 32, 14); hole(x + 104, y + 14, 14);
  const ids = L.materials.map((m, i) => m && i ? i : 0).filter(Boolean); heap(x - 60, y, 14, (i, j) => ids[(j / 2 | 0) % ids.length]); heap(x + 60, y - 3, 7, () => 1);
  w.grid = { w: G, h: g.h, cell: 4, mat, amt, cut, version: 1, dirty: null };
  const F = a => Float32Array.from(a); w.blasts = { n: 6, max: 16, x: F([0, 1, 2, 3, 4, 5].map(i => 120 + i * 170)), y: F(Array(6).fill(camY + 200)), r: F(Array(6).fill(44)), age: F([.02, .07, .14, .24, .38, .52]) };
  const s = w.sprites; for (const [f, sx, sy] of [['soap.0', x - 150, y - 90], ['shield', x - 150, y - 112], ['warn', x + 150, camY + 24]]) { s.frame.push(f); s.x.push(sx); s.y.push(sy); s.rot.push(0); s.flip.push(1); s.alpha.push(1); s.flash.push(0); s.n++; }
  return w;
}
/** The same level with an empty room of h px on top (and dung, rich food in it), to test another height before a generator makes one. */
export function taller(L, h = 720) {
  const pad = im => { const d = new Uint8ClampedArray(im.width * (im.height + h) * 4); for (let y = 0, n = im.width * 4; y < im.height + h; y++) { const q = Math.abs(y - h) % im.height; d.set(im.data.subarray(q * n, q * n + n), y * n); } return { width: im.width, height: im.height + h, data: d }; }, none = im => { const o = pad(im); o.data.fill(0, 0, im.width * h * 4); return o; }, dn = o => o && ({ ...o, y: o.y + h });
  const cells = new Uint8Array(L.cells.length + 320 * h / 4); cells.set(L.cells, 320 * h / 4); const id = L.materials.length, side = L.materials.findIndex((m, i) => i > 1 && m && !m.art); for (let y = 0; y < h / 4; y++) for (let x = 0; x < 320; x++) if (x < 10 || x > 309 || y > 159 || y < 4) cells[y * 320 + x] = side;
  return { ...L, H: L.H + h, cells, materials: [...L.materials, { name: 'Monkey dung', skin: [.16, .12, .05], flesh: [.22, .18, .07], flesh2: [.10, .07, .03], tough: 99, fixed: true, inedible: true, shine: 1 }], far: L.far.map(f => ({ ...f, image: pad(f.image) })), wall: { albedo: pad(L.wall.albedo), relief: pad(L.wall.relief), mat: L.wall.mat && pad(L.wall.mat) }, set: { albedo: none(L.set.albedo), relief: none(L.set.relief), mat: L.set.mat && none(L.set.mat) },
    front: L.front.map(dn), pools: L.pools.map(p => ({ ...p, y0: p.y0 + h, y1: p.y1 + h })), lamps: [...L.lamps.map(l => ({ ...l, y: l.y + h, anchor: dn(l.anchor) })), ...[260, 640, 1020].map(x => ({ ...L.lamps[0], x, y: 190, anchor: { x, y: 20 } }))], checkpoints: L.checkpoints.map(dn), pickups: L.pickups.map(dn), enemies: L.enemies.map(dn), streams: (L.streams || []).map(dn), spawn: dn(L.spawn), exit: { ...L.exit, y: L.exit.y + h }, dung: id };
}
/** The boss room of taller(L) with a stand-in monkey (any frame at any scale), dung beside poop, acid mist and flowing water on a hill. */
export function boss(app, T, frame = 'kengo.stand', s = 2) {
  const G = 320, h = T.H / 4, F = T.sprites.frames, w = still({ world: app.world, level: T }, 0), mat = T.cells.slice(), amt = mat.map(v => v ? 255 : 0), N = a => Float32Array.from(a); F['test.big'] = { ...F[frame], s }; app.renderer.setLevel({ ...T, sprites: { ...T.sprites, atlas: { ...T.sprites.atlas } } });
  const put = (x, y, rx, ry, m) => { for (let j = (y - ry) / 4 | 0; j <= (y + ry) / 4; j++) for (let i = (x - rx) / 4 | 0; i <= (x + rx) / 4; i++) { const k = j * G + i; if (((i * 4 + 2 - x) / rx) ** 2 + ((j * 4 + 2 - y) / ry) ** 2 < 1 && !mat[k]) { mat[k] = m; amt[k] = 255; } } };
  put(330, 640, 70, 34, T.dung); put(420, 636, 34, 20, T.dung); put(200, 640, 50, 34, 1); put(560, 400, 40, 16, T.dung); put(1010, 700, 210, 110, T.cells[0]);
  w.grid = { w: G, h, cell: 4, mat, amt, cut: new Uint8Array(mat.length), version: 1, dirty: null }; w.hero = { ...app.world.hero, x: 640, y: 560 };
  Object.assign(w.sprites, { n: 3, frame: ['test.big', 'test.big', frame], x: [700, 1100, 480], y: [636, 330, 636], rot: [0, .3, 0], flip: [1, -1, 1], alpha: [1, 1, 1], flash: [0, .6, 0] });
  w.puffs = { n: 6, max: 16, x: N([120, 220, 320, 420, 520, 260]), y: N([300, 300, 300, 300, 300, 420]), r: N([44, 44, 44, 44, 44, 70]), age: N([.03, .1, .2, .32, .45, .15]) };
  const R = []; const top = c => { for (let y = 60; y < h; y++) if (mat[y * G + c]) return y; }; for (const dir of [-1, 1]) { let c0 = 252, c = 252, t = top(252), b = t; for (let k = 0; k < 46; k++, c += dir) { const y = top(c); if (Math.max(b, y) - Math.min(t, y) > 1) { R.push([Math.min(c0, c - dir), t - 2, Math.max(c0, c - dir) + 1, b, dir]); c0 = c; t = b = y; } else { t = Math.min(t, y); b = Math.max(b, y); } } R.push([Math.min(c0, c - dir), t - 2, Math.max(c0, c - dir) + 1, b, dir]); }
  R.push([246, 10, 258, top(252), 0]); w.water = { n: R.length, max: 40, x0: N(R.map(q => q[0] * 4)), y0: N(R.map(q => q[1] * 4)), x1: N(R.map(q => q[2] * 4)), y1: N(R.map(q => q[3] * 4)), dir: Int8Array.from(R.map(q => q[4])) };
  return w;
}
/** Every joint of the water in view, looked at pixel by pixel: where the back shows between a run and its ground, along a run, at a lip, under a fall, in a pool. [kind, x, y (level px), px of gap] */
export function waterGaps(R, world, t = 5) {
  const w = { ...world, grid: { ...world.grid, dirty: null }, sprites: { ...world.sprites, n: 0 }, parts: { n: 0 }, spray: null, puffs: null, blasts: null, cords: { n: 0 }, cam: { x: 0, y: Math.round(world.cam.y), shake: 0 } }; for (let i = 0; i < 3; i++) R.draw(w, t + i * .016); const m = R.waterMap(), q = world.water, cy = w.cam.y, out = [];
  const at = (x, y) => { const i = (x >> 1), j = Math.round(y - cy) >> 1; return i < 0 || j < 0 || i >= m.w || j >= m.h ? 3 : (m.gel[j * m.w + i] > -.2 ? 1 : 0) | (m.solid[j * m.w + i] > 110 ? 2 : 0); };
  const note = (k, x, y, n) => { const o = out.find(o => o[0] === k && Math.abs(o[1] - x) < 14 && Math.abs(o[2] - y) < 14); if (!o) out.push([k, x, Math.round(y), n]); else if (n > o[3]) { o[3] = n; o[1] = x; o[2] = Math.round(y); } };
  for (let i = 0; i < q.n; i++) { const x0 = q.x0[i], x1 = q.x1[i], y0 = q.y0[i], y1 = q.y1[i], dir = q.dir[i]; if (q.cut && q.cut[i]) continue;
    let lipL = 1e9, lipR = -1e9; if (dir) for (let j = 0; j < q.n; j++) if (!q.dir[j] && q.y0[j] < y1 + 6 && q.y1[j] > y1) { lipL = Math.min(lipL, Math.abs(q.x0[j] - x1) < 9 ? q.x0[j] : 1e9); lipR = Math.max(lipR, Math.abs(q.x1[j] - x0) < 9 ? q.x1[j] : -1e9); } // over an edge the water leaves the clay, as it should
    if (dir) for (const [e, sd] of [[x0, -1], [x1, 1]]) { let m = false; for (let j = 0; j < q.n; j++) if (j !== i && q.x0[j] < e + 9 && q.x1[j] > e - 9 && q.y0[j] < y1 + 14 && q.y1[j] > y0 - 14) m = true; if (m) continue; let g = 0, k = 1; for (; k < 24; k += 2) { const a = at(e + sd * k, y1 - 6); if (a & 2) break; if (!a) g += 2; } if (g && k < 24) note('end', e, y1, g); }
    if (dir) for (let x = x0 + 1; x < x1; x += 2) { if (x > lipL - 20 || x < lipR + 20) continue; let hit = false, y = y0 - 2; for (; y < y1 + 16; y += 2) if (at(x, y) & 1) { hit = true; break; } if (!hit) { if (!(at(x, y1 - 4) & 2)) note('dry', x, y1, 12); continue; } while (y < y1 + 30 && at(x, y) & 1) y += 2; let n = 0; while (n < 18 && !at(x, y + n)) n += 2; if (n && n < 18) note('under run', x, y, n); }
    else { const cx = (x0 + x1) / 2; for (let y = Math.max(y0 + 6, cy); y < Math.min(y1 - 2, cy + 720); y += 2) if (!at(cx, y)) note('fall', cx, y, 2); for (let x = x0 + 1; x < x1; x += 2) { let n = 0; for (let y = y1 - 8; y < y1 + 22; y += 2) { const a = at(x, y); if (a & 2) break; if (!a) n += 2; } if (n && n < 22) note('under fall', x, y1, n); } }
  }
  for (const p of world.pools || []) if (p.y1 - p.y0 > 6) for (let y = p.y0 + 5; y < p.y1; y += 2) { if (y < cy || y > cy + 719) continue; for (let x = p.x0; x < p.x1; x += 2) if (!at(x, y)) { let l = 0, r = 0; while (l < 40 && at(x - l, y) === 0) l += 2; while (r < 40 && at(x + r, y) === 0) r += 2; if (l + r < 40 && at(x - l, y) + at(x + r, y) > 0) note('pool', x, y, l + r); } }
  return out;
}
/** A stand-in for live.js: it copies the still that is asked for into textures of its own (tinted, larger, wobbling, or failing), and leaves the GL state in a mess on purpose. */
export const standIn = ({ tint = [1, 1, 1], size = 1, wobble = 0, fail = '', names = ['kengo.', 'monkey.'] }) => (gl, sprites) => {
  if (fail === 'start') throw new Error('test'); const made = new Map(), { atlas, frames } = sprites, M = 3; let time = 0;
  const tex = (src, f, k, spread) => { const w = (f.w + 2 * M) * size, h = (f.h + 2 * M) * size, d = new Uint8Array(w * h * 4), T = gl.TEXTURE_2D, W = src.width; const px = (x, y) => (Math.min(Math.max(f.y + y, 0), src.height - 1) * W + Math.min(Math.max(f.x + x, 0), W - 1)) * 4, on = (x, y) => x >= 0 && y >= 0 && x < f.w && y < f.h && atlas.albedo.data[px(x, y) + 3] > 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let u = Math.floor(x / size) - M, v = Math.floor(y / size) - M, a = on(u, v); if (!a) for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1], [-2, 0], [2, 0], [0, -2], [0, 2]]) if (on(u + i, v + j)) { u += i; v += j; break; } const o = (y * w + x) * 4, i = px(u, v); for (let c = 0; c < 3; c++) d[o + c] = src.data[i + c] * k[c]; d[o + 3] = spread && !a ? 0 : src.data[i + 3]; }
    const t = gl.createTexture(); gl.bindTexture(T, t); gl.texImage2D(T, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(T, p, v); return t; };
  return { names, stats: {}, update(world, t) { if (fail === 'update') throw new Error('test'); time = t; for (let i = 0; i < world.sprites.n; i++) { const n = world.sprites.frame[i], f = frames[n]; if (f && !made.has(n) && names.some(p => n.startsWith(p))) made.set(n, { color: tex(atlas.albedo, f, tint, true), relief: tex(atlas.relief, f, [1, 1, 1], false) }); } if (fail === 'gl') gl.enable(12345); gl.enable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 3, 3); gl.colorMask(true, false, true, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.useProgram(null); },
    frame(n) { if (fail === 'frame') throw new Error('test'); const f = frames[n], t = made.get(n); return t ? fail === 'shape' ? { tex: {} } : { tex: t, x: M * size, y: M * size, w: f.w * size, h: f.h * size, ax: f.ax * size, ay: f.ay * size * (1 + wobble * Math.sin(time * 9)), s: (f.s || 1) / size } : null; },
    dispose() { for (const t of made.values()) { gl.deleteTexture(t.color); gl.deleteTexture(t.relief); } } };
};
/** The fall that goes through (x, y) broken there, as the world will publish it (R5.8), with drops flying off to both sides; down = px of it that have run down again */
export function broken(w, x, y, down = 0, drops = 60) {
  const q = w.water, F = () => new Float32Array(Math.max(drops, 1)), cut = new Float32Array(q.max), s = { n: drops, max: drops, x: F(), y: F(), vx: F(), vy: F(), age: F(), life: F().fill(.6), r: F() }; let k = 5; const rnd = () => (k = k * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < q.n; i++) if (!q.dir[i] && x > q.x0[i] - 8 && x < q.x1[i] + 8 && y > q.y0[i] && y < q.y1[i]) cut[i] = Math.min(y + down, q.y1[i]);
  for (let i = 0; i < drops; i++) { const e = i & 1 ? 1 : -1, t = rnd() * .55, vx = e * (90 + 190 * rnd()), vy = -60 - 190 * rnd(); s.x[i] = x + e * 14 + vx * t; s.y[i] = y + vy * t + 450 * t * t; s.vx[i] = vx; s.vy[i] = vy + 900 * t; s.age[i] = t; s.r[i] = 2.2 + 3.2 * rnd(); }
  return { ...w, water: { ...q, cut }, spray: s };
}
/** What a new level costs, and what big changes of the grid cost (ms, waiting for the card). */
export function costs(app) {
  const r = app.renderer, L = app.level, G = 320, cy = (L.H - VH) >> 1, ms = f => { const t = performance.now(); f(); r.finish(); return +(performance.now() - t).toFixed(1); }, med = a => a.sort((x, y) => x - y)[a.length >> 1], out = {};
  look(app, cy, 4); r.finish(); const lv = [], first = [], mb = []; for (let i = 0; i < 8; i++) { lv.push(ms(() => r.setLevel(L))); first.push(ms(() => r.draw(still(app, cy), 1))); mb.push(r.stats.gpuMB); }
  out.setLevel = med(lv); out.firstFrame = med(first); out.worst = Math.max(...lv); out.gpuMB = mb[0] + ' .. ' + mb[7];
  const w = still(app, cy), g = app.world.grid; w.grid = { w: G, h: g.h, cell: 4, mat: g.mat.slice(), amt: g.amt.slice(), cut: g.cut.slice(), version: 1, dirty: null }; look(app, 0, 10, w); r.finish();
  const flip = (x0, y0, x1, y1, real = true) => { const a = []; for (let n = 0; n < 15; n++) { if (real) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * G + x; w.grid.mat[i] = n & 1 ? 129 : 0; w.grid.amt[i] = n & 1 ? 255 : 0; } w.grid.version++; w.grid.dirty = { x0, y0, x1, y1 }; a.push(ms(() => r.draw(w, 1))); } return med(a); }, c = (cy + 360) >> 2;
  out.still = (() => { const a = []; for (let n = 0; n < 15; n++) a.push(ms(() => r.draw(w, 1))); return med(a); })();
  out['bite 12x12 cells'] = flip(150, c, 162, c + 12); out['blast 32x32'] = flip(150, c, 182, c + 32); out['whole width x 90 rows'] = flip(0, c - 45, G, c + 45); out['the whole view'] = flip(0, c - 90, G, c + 90); out['whole level dirty, nothing changed'] = flip(0, 0, G, g.h, false); out['the whole level changed'] = flip(0, 0, G, g.h);
  r.setLevel(L); app.step(1); return out;
}
