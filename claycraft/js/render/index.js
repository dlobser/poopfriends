// The clayCraft renderer. Document -> item maps (maps.js) -> stacked heights and materials -> light (stage.js, shaders.js) -> viewport.
// The picture is made in document space at a fixed scale and cached; pan and zoom only redraw it. The look is tuned in LOOK (shaders.js).
//
//   render(frame)     brings the cached picture up to date and draws the viewport. Does nothing when nothing changed.
//   readMaps(opts)    makes its own stage at any scale, reads it back, and throws it away.
import { createGL } from './gl.js';
import { createMaps } from './maps.js';
import { createShared, Stage, ALIGN, alignUp, meet } from './stage.js';
import * as SH from './shaders.js';
import { paintEmpty } from '../core/field.js';
import { drawnItems, ownerId } from '../core/doc.js';

const VIEW_AREA = 2.1e6;     // the most texels the viewport's picture may have; that means less than one texel per document px
const FINE_AREA = 1.1e6;     // small documents get 1.5 or 2 texels per document px while that stays under this
const TILE_AREA = 4.2e6;     // the most texels of one export tile; larger exports are made in pieces
const TILE_SIDE = 4096;
// When nothing has changed for a moment and the view is closer than the cached picture, the visible part is made again at screen resolution.
const FINE = { WAIT: 400, AREA: 1.7e6, SCALE: 4, GAIN: 1.15, PARTICLES: 30000, SLICE: 6 };   // ms of stillness | texels | most texels per document px | worth it from this ratio | not with more blobs | ms per frame for the maps
const MODE = { albedo: 1, normal: 2, height: 3, material: 4, sdf: 5 };

export function init(app) {
  const canvas = app.els.gl;
  let G, maps, shared, stage, cache, slots, lost = false, drawn = '', stamp = 0, still = 0, viewSig = '', fine = null, job = null, fineCache = new Map(), fineS = 0; const stats = { ms: 0, fine: 0, frames: 0, skipped: 0, jobs: '', scale: 1, bytes: 0 };

  function setup() {
    G = createGL(canvas); maps = createMaps(G, app.geom); shared = createShared(G); stage = null; cache = new Map(); slots = { map: new Map(), rev: 1 }; drawn = ''; fine = null; job = null; fineCache = new Map(); fineS = 0;
  }
  setup();
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { try { setup(); lost = false; app.requestRender(); } catch (e) { app.status('The graphics driver did not come back: ' + e.message, 'error'); } });

  /** The palette entry of an item's material and colour; for see-through ones also of the picture it looks into. */
  function slotOf(item, table, level = 0) {
    const key = item.material + '|' + (item.color || '') + (level ? '|' + level : ''); let s = table.map.get(key);
    if (!s) { if (table.map.size >= 255) return ([...table.map.values()].find(x => x.material === item.material && (x.level || 0) === level) || [...table.map.values()].find(x => x.material === item.material))?.index || 0; s = { index: table.map.size, material: item.material, color: item.color, level }; table.map.set(key, s); table.rev++; }
    return s.index;
  }

  // How many pictures may lie under each other: 2 when only clear things on clear things ask for more, 3 when solid ones lie between
  const LEVELS = { GLASS: 2, MAX: 3 };
  /** Give every entry its level: 0 lies on nothing clear; a clear piece is one above everything it covers, so that all of it is in the picture under[level - 1] it looks into. Where that would take too many
   *  pictures, clear pieces share a level: of those only the top one is drawn as a surface, the ones under it only colour and dim what is seen (VEIL in shaders.js). Returns true if any do. */
  function setLevels(all) {
    const run = mode => { let top = 0; all.forEach((e, i) => { let l = 0; for (let j = 0; j < i; j++) { const o = all[j]; if (!meet(o.box, e.box)) continue; const one = o.layer === e.layer && e.add;   // one lump with it
        l = Math.max(l, e.clear ? (o.clear && (one || mode === 2 || (mode === 1 && o.level >= LEVELS.GLASS)) ? o.level : o.level + 1) : o.clear && one ? o.level - 1 : o.level); } e.level = e.clear ? Math.max(1, l) : l; top = Math.max(top, e.level); }); return top; };
    if (run(0) > LEVELS.GLASS && run(1) > LEVELS.MAX && run(2) > LEVELS.MAX) for (const e of all) e.level = Math.min(e.level, LEVELS.MAX);
    return all.some((e, i) => e.clear && all.some((o, j) => j < i && o.clear && o.level === e.level && meet(o.box, e.box)));
  }
  /** The part of making a plan that only documents with see-through clay need. */
  function planClear(plan, table, known, depth) {
    const all = plan.layers.flatMap(L => L.items); if (known) { for (const e of all) e.level = known.level.get(e.id) || (e.clear ? 1 : 0); plan.buried = known.buried; plan.clear = known.clear; plan.bend = known.bend; }
    else { plan.buried = setLevels(all); plan.clear = all.reduce((m, e) => Math.max(m, e.clear ? e.level : 0), 0); plan.bend = all.reduce((m, e) => Math.max(m, e.clear ? SH.bendOf((e.height + e.fuse * .25) * depth, e.clear.ior) : 0), 0); }
    for (const e of all) if (e.clear) { e.slot = slotOf(e.item, table, e.level); e.sig += ',' + e.slot; }
    plan.subs = [...Array(plan.clear)].map((_, i) => ({ ...plan, clear: i, subs: null, layers: plan.layers.map(L => ({ ...L, items: L.items.filter(e => e.level <= i) })).filter(L => L.items.length) }));
    plan.level = new Map(all.map(e => [e.id, e.level]));
  }

  /** What has to be drawn: visible layers with their items' maps. Rebuilds the maps of items whose geometry changed. */
  function makePlan(doc, paint, S, store, table, filter = {}) {
    const layers = [], seen = new Set(), glass = new Map(doc.materials.filter(m => m.clear > 0).map(m => [m.id, m])); let top = 0, built = 0, depth = -1, some = false, beds = false;
    doc.layers.forEach(L => {
      if (!L.visible || (filter.layers && !filter.layers.includes(L.id))) return;
      let most = 0, deep = 0; const items = [], melt = Math.max(L.fuse, ...L.items.map(i => i.surface.fuse), 0), need = melt * 1.1 + 2;
      for (const it of drawnItems(L)) {   // the layer's items, and the strokes of its shapes as tubes of their own (id + '~stroke')
        if (!it.visible || (filter.items && !filter.items.includes(ownerId(it.id)))) continue;
        let r = store.get(it.id), rev = 0, dirty = null; if (r && r.type !== it.type) { if (r.map) r.map.free(); store.delete(it.id); r = null; } if (!r) store.set(it.id, r = { type: it.type, map: null, item: null, key: '', pad: -1, S });
        seen.add(it.id);
        if (it.type === 'paint') {
          const set = paint.get(it.id); if (!set) { if (r.map) { r.map.free(); r.map = null; } continue; }
          const s = it.surface, key = [it.rot, it.scale, s.height, s.round, s.soft].join();
          if (!r.map || r.key !== key || r.map.set !== set || r.map.version !== set.version) { if (paintEmpty(set) && !r.map && r.key === key) continue; r.map = maps.paint(it, set, S, r.map); r.key = key; built++; }
          if (r.map) { rev = r.map.rev; if (r.map.dirty) { const d = r.map.dirty; dirty = [d[0] + it.x, d[1] + it.y, d[2] + it.x, d[3] + it.y]; r.map.dirty = null; } }
        } else if (r.item !== it || r.pad < need || r.pad > need + 80) {
          const s = it.surface, key = [it.rot, it.scale, s.bevel, s.round, s.soft, it.width, it.caps].join() + app.geom.edgeKey(it) + JSON.stringify(it.paths);
          if (key !== r.key || r.pad < need || r.pad > need + 80) { r.pad = Math.ceil(need / 24) * 24; const old = r.map; if (old) old.free(); r.map = maps.shape(it, S, r.pad); r.key = key; built++; }
          r.item = it;
        }
        const m = r.map; if (!m) continue; const s = it.surface, clear = it.op !== 'subtract' && glass.get(it.material) || null, slot = clear ? 0 : slotOf(it, table), sub = it.op === 'subtract', isPaint = it.type === 'paint', kind = sub ? 1 : isPaint ? 2 : 0, rest = it.op === 'over' && !isPaint;
        const level = rest && s.follow < 1 ? s.follow : 1; if (level < 1) beds = true;
        const e = { id: it.id, rest, follow: level, map: m, height: s.height, fuse: s.fuse, kind, slot, round: s.round, paint: isPaint, rev, dirty, clear, item: it, layer: L.id, add: it.op === 'add' && !isPaint, box: m.box ? [it.x + m.box[0], it.y + m.box[1], it.x + m.box[2], it.y + m.box[3]] : null, rect: [it.x + m.x0, it.y + m.y0, it.x + m.x0 + m.w, it.y + m.y0 + m.h],
          sig: [isPaint ? m.key + m.x0 + ',' + m.y0 + ',' + m.w + ',' + m.h : m.serial, it.x, it.y, s.height, s.fuse, s.round, kind, rest, slot, L.id, L.z, L.fuse, ...(level < 1 || L.follow < 1 ? [level, L.follow] : [])].join() };
        if (clear) some = true; if (!e.box) e.box = e.rect;
        // how high it may reach, and how many pieces rest on each other here
        let under = 0, lvl = 0; for (const o of items) if (meet(o.rect, e.rect)) { under = Math.max(under, o.high); lvl = Math.max(lvl, o.lvl + (rest ? 1 : 0)); }
        e.lvl = lvl; e.high = sub ? 0 : rest || isPaint ? under + s.height : Math.max(under, s.height + s.fuse * .25); most = Math.max(most, e.high); deep = Math.max(deep, lvl); items.push(e);
      }
      if (items.length) { layers.push({ id: L.id, z: L.z, fuse: L.fuse, follow: L.follow < 1 ? L.follow : 1, items }); if (L.follow < 1) beds = true; top += L.z + most; depth += 1 + deep; }
    });
    if (!filter.keep) for (const [id, r] of store) if (!seen.has(id) && !doc.layers.some(l => l.items.some(i => i.id === ownerId(id) && (i.id === id || i.stroke)))) { if (r.map) r.map.free(); store.delete(id); }
    const plan = { layers, top: top + 4, built, depth, clear: 0, bend: 0, subs: null, level: null, buried: false, beds, size: [doc.canvas.w, doc.canvas.h] }; if (some && !filter.mapsOnly) planClear(plan, table, filter.known, doc.render.depth); return plan;
  }

  let forced = 0; const viewScale = (w, h) => forced || (w * h * 4 <= FINE_AREA ? 2 : w * h * 2.25 <= FINE_AREA ? 1.5 : Math.min(1, Math.sqrt(VIEW_AREA / (w * h))));

  function dropFine() { if (fine) { G.drop(fine.c); G.drop(fine.b); fine = null; } dropJob(); }
  /** The part of the canvas the viewport shows, and the scale worth making it at; null when the cached picture is good enough. */
  function finePlan(f, k, S, mode) {
    if (mode || k / S < FINE.GAIN) return null; const c = f.doc.canvas, v = f.view, x0 = Math.max(0, Math.floor(v.x)), y0 = Math.max(0, Math.floor(v.y)), x1 = Math.min(c.w, Math.ceil(v.x + f.width / k)), y1 = Math.min(c.h, Math.ceil(v.y + f.height / k)); if (x1 <= x0 || y1 <= y0) return null;
    let n = 0; for (const s of f.paint.values()) n += s.n; if (n > FINE.PARTICLES) return null;
    const s2 = Math.round(Math.min(k, FINE.SCALE, Math.sqrt(FINE.AREA / ((x1 - x0) * (y1 - y0)))) * 64) / 64; if (s2 / S < 1.1) return null;
    if (fine && fine.S >= s2 * .98 && x0 >= fine.rect[0] && y0 >= fine.rect[1] && x1 <= fine.rect[0] + fine.rect[2] && y1 <= fine.rect[1] + fine.rect[3]) return null;
    return { x0, y0, x1, y1, s2 };
  }
  /** One step toward the sharp picture; called on frames in which nothing changed. */
  function refine(f, plan, k, S, mode) {
    const now = performance.now(), p = finePlan(f, k, S, mode); if (!p) { dropJob(); return; } if (now - still < FINE.WAIT) return;
    if (!job) { job = { n: 0, ids: [...new Set(plan.layers.flatMap(l => l.items.filter(e => e.rect[0] < p.x1 && e.rect[2] > p.x0 && e.rect[1] < p.y1 && e.rect[3] > p.y0).map(e => ownerId(e.id))))] };   /* a stroke goes by its shape's id: that is what makePlan filters by */ if (fineS !== p.s2) { dropMaps(); fineS = p.s2; } }
    // the maps first, a few per frame
    while (job.n < job.ids.length) { job.n++; makePlan(f.doc, f.paint, p.s2, fineCache, slots, { items: [job.ids[job.n - 1]], keep: job.n > 1, mapsOnly: true }); if (performance.now() - now > FINE.SLICE || job.n % 4 === 0) return; }
    const full = makePlan(f.doc, f.paint, p.s2, fineCache, slots, { items: job.ids, keep: true, known: plan.clear ? plan : null }), c = f.doc.canvas;
    if (!job.st) { const m = 64 + Math.ceil(plan.bend), down = v => Math.floor(Math.max(0, v - m) * p.s2 / ALIGN) * ALIGN, X0 = down(p.x0), Y0 = down(p.y0), X1 = alignUp(Math.min(c.w, p.x1 + m) * p.s2), Y1 = alignUp(Math.min(c.h, p.y1 + m) * p.s2); job.st = new Stage(G, shared, X1 - X0, Y1 - Y0, p.s2, X0 / p.s2, Y0 / p.s2, 'fine'); job.st.base = stage; return; }
    // then the picture, one pass per frame
    const st = job.st; st.update(f.doc, full, slots, { assets: app.store.assets, step: true }); if (!st.jobs.includes('light')) return;
    job.st = null; dropFine(); fine = { c: st.C, b: st.Bk, rect: [st.org[0], st.org[1], st.w / st.S, st.h / st.S], S: st.S }; st.free([st.C, st.Bk]); drawn = ''; stats.fine++; if (p.s2 > 2) dropMaps();
  }
  function dropMaps() { for (const r of fineCache.values()) if (r.map) r.map.free(); fineCache.clear(); fineS = 0; }
  function dropJob() { if (job && job.st) job.st.free(); job = null; }
  let last = null;
  const pending = () => { if (!last || lost || !stage || !last.doc || last.doc !== app.store.doc) return false; return !!finePlan(last, last.view.zoom * last.dpr, stage.S, MODE[last.mode] || 0); };

  function render(f) {
    last = f;
    if (lost || G.gl.isContextLost()) return; const t0 = performance.now(), { doc, view } = f, c = doc.canvas, S = viewScale(c.w, c.h);
    if (!stage || stage.S !== S || stage.dw !== c.w || stage.dh !== c.h) {
      if (stage) stage.free(); for (const r of cache.values()) if (r.S !== S) { if (r.map) r.map.free(); r.map = null; r.key = ''; r.item = null; r.pad = -1; r.S = S; }
      stage = new Stage(G, shared, alignUp(c.w * S), alignUp(c.h * S), S); stage.dw = c.w; stage.dh = c.h; drawn = '';
    }
    const mode = MODE[f.mode] || 0, plan = makePlan(doc, f.paint, S, cache, slots);
    const changed = stage.update(doc, plan, slots, { lit: mode === 0, dist: mode === 3 || mode === 5, assets: app.store.assets });
    if (changed) { stamp++; dropFine(); }
    // the viewport itself
    const ref = doc.reference, asset = ref.show && ref.image && ref.opacity > 0 ? app.store.assets.get(ref.image) : null, k = view.zoom * f.dpr;
    const sig = [stamp, mode, view.x, view.y, view.zoom, f.width, f.height, f.dpr, asset ? [ref.image, ref.opacity, ref.x, ref.y, ref.scale, ref.above].join() : ''].join();
    if (sig !== viewSig) { viewSig = sig; still = t0; dropJob(); }
    if (sig === drawn) { refine(f, plan, k, S, mode); if (sig === drawn) { stats.skipped++; stats.ms = performance.now() - t0; return; } }
    drawn = sig; let clay = stage.C, back = stage.Bk, lod = 0; const temps = [], small = k / S < 0.92;
    if (mode) {
      clay = G.take(stage.w, stage.h, 'rgba8'); back = G.take(stage.w, stage.h, 'rgba8'); temps.push(clay, back); const top = Math.max(1, plan.top - 4);
      G.pass(G.program('modes', SH.MODES), [clay, back], { uA: stage.A, uMt: stage.Mt, uNm: stage.N, uD: stage.D || shared.black, uMode: mode, uTop: top });
    } else if (small) { stage.mips(); lod = Math.max(0, Math.log2(S / k) - 0.3); }
    G.pass(G.program('view', SH.VIEW), null, { uC: clay, uG: back, uR: shared.picture(asset) || shared.black, uOut: [f.width, f.height], uAt: [view.x, view.y], uDoc: [c.w, c.h], uCs: [stage.w / S, stage.h / S], uZ: k, uDpr: f.dpr, uLod: lod, uCubic: k / S > 1.15 ? 1 : 0,
      uRefA: asset ? ref.opacity : 0, uRef: asset ? [ref.x, ref.y, asset.w * ref.scale, asset.h * ref.scale] : [0, 0, 1, 1], uUnder: ref.above ? 0 : 1, uFine: fine && !mode ? 1 : 0, uFc: fine ? fine.c : shared.black, uFg: fine ? fine.b : shared.black, uFr: fine ? fine.rect : [0, 0, 1, 1] }, { w: f.width, h: f.height });
    temps.forEach(G.give); G.trim();
    stats.frames++; stats.ms = performance.now() - t0; stats.jobs = stage.jobs.join(' '); stats.scale = S; stats.bytes = G.bytes; stats.built = plan.built;
  }

  /** The maps of the document (or part of it) as arrays. See CONTRACT.md. */
  async function readMaps(opts = {}) {
    if (lost || G.gl.isContextLost()) throw new Error('The graphics driver is not available right now');
    const doc = app.store.doc, S = opts.scale || 1, c = doc.canvas, rect = opts.rect || { x: 0, y: 0, w: c.w, h: c.h }, want = opts.maps || ['lit', 'albedo', 'normal', 'height', 'material', 'sdf'];
    const w = Math.max(1, Math.round(rect.w * S)), h = Math.max(1, Math.round(rect.h * S)), out = { w, h, scale: S, rect: { ...rect } }, { gl } = G;
    const own = new Map(), table = { map: new Map(), rev: 1 }, has = k => want.includes(k), data = {};
    for (const k of ['lit', 'albedo', 'normal', 'material']) if (has(k)) data[k] = new Uint8ClampedArray(w * h * 4);
    if (has('height')) out.height = new Float32Array(w * h); if (has('sdf')) out.sdf = new Float32Array(w * h);
    const place = (from, to, fw, n, m, x, y) => { for (let j = 0; j < m; j++) to.set(from.subarray(j * fw * 4, (j * fw + n) * 4), ((y + j) * w + x) * 4); };
    let whole = null;
    try {
      const plan = makePlan(doc, app.store.paint, S, own, table, { layers: opts.layers || null, items: opts.items || null, keep: true });
      // gx, gy: texel position on the canvas. Everything that reaches far (shadows beyond a few dozen px, bounced light) comes from
      // one coarse picture of the whole canvas, and so do the levelled beds (bed.js); a piece only needs a margin for occlusion and the distance field.
      const gx = rect.x * S, gy = rect.y * S, fx = gx - Math.floor(gx), fy = gy - Math.floor(gy), margin = Math.min(640, Math.ceil((76 + plan.bend) * S / ALIGN) * ALIGN), cw = alignUp(c.w * S), ch = alignUp(c.h * S);
      const room = TILE_AREA / (1 + plan.clear * .5), side = plan.clear ? Math.max(Math.ceil(Math.sqrt(room) / ALIGN) * ALIGN, 2 * margin + 512) : 2048;   // with see-through clay a piece is several stages at once: smaller pieces, or the graphics memory runs out
      const all = cw * ch <= room && Math.max(cw, ch) <= Math.min(TILE_SIDE, G.maxTex) && rect.x >= 0 && rect.y >= 0 && rect.x + rect.w <= c.w && rect.y + rect.h <= c.h, m0 = all ? 1e6 : margin, step = all ? Math.max(w, h) : side - 2 * margin;
      const range = (a, n, end) => [Math.floor(Math.max(a - m0, Math.min(a, 0)) / ALIGN) * ALIGN, Math.ceil(Math.min(a + n + m0, Math.max(a + n, end)) / ALIGN) * ALIGN];
      if (has('lit') || plan.beds) { const s1 = Math.min(S, viewScale(c.w, c.h)); whole = new Stage(G, shared, alignUp(c.w * s1), alignUp(c.h * s1), s1, 0, 0, 'export'); whole.update(doc, plan, table, { lit: has('lit'), detail: opts.detail, assets: app.store.assets }); }
      for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
        const n = Math.min(step, w - x), m = Math.min(step, h - y), ax = Math.floor(gx) + x, ay = Math.floor(gy) + y, [X0, X1] = range(ax, n, cw), [Y0, Y1] = range(ay, m, ch);
        const st = new Stage(G, shared, X1 - X0, Y1 - Y0, S, (X0 + fx) / S, (Y0 + fy) / S, 'export'), px = ax - X0, py = ay - Y0, buf = new Uint8Array(n * m * 4); st.base = whole;
        try {
          st.update(doc, plan, table, { lit: has('lit'), dist: has('height') || has('sdf'), detail: opts.detail, background: !!opts.background, ground: opts.shadow === false ? false : undefined, assets: app.store.assets });
          const bytes = (key, tex, kind, extra) => { const t = G.take(st.w, st.h, 'rgba8'); G.pass(G.program('out', SH.OUT), [t], { uA: tex, uB: shared.black, uC: shared.black, uKind: kind, ...extra }); gl.bindFramebuffer(gl.FRAMEBUFFER, G.fbo([t])); gl.readPixels(px, py, n, m, gl.RGBA, gl.UNSIGNED_BYTE, buf); G.give(t); place(buf, data[key], n, n, m, x, y); };
          if (has('lit')) bytes('lit', st.C, 0, { uB: st.Bk });
          if (has('albedo')) bytes('albedo', st.A, 1);
          if (has('normal')) bytes('normal', st.N, 2, { uC: st.A });
          if (has('material')) bytes('material', st.Mt, 3);
          if (has('height') || has('sdf')) { const q = new Float32Array(n * m * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, G.fbo([st.D])); gl.readPixels(px, py, n, m, gl.RGBA, gl.FLOAT, q);
            for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = (j * n + i) * 4, b = (y + j) * w + x + i; if (out.height) out.height[b] = q[a]; if (out.sdf) out.sdf[b] = q[a + 1]; } }
        } finally { st.free(); }
      }
    } finally { if (whole) whole.free(); for (const r of own.values()) if (r.map) r.map.free(); G.trim(48e6); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    for (const k in data) out[k] = new ImageData(data[k], w, h);
    return out;
  }

  return {
    render, readMaps, stats,
    /** true while the sharp picture is still to come */
    get animating() { return pending(); },
    /** for tests: draw now and wait until the graphics processor is done; returns ms */
    async timed(frame, times = 1) { const p = new Uint8Array(4), sync = () => { G.gl.bindFramebuffer(G.gl.FRAMEBUFFER, null); G.gl.readPixels(0, 0, 1, 1, G.gl.RGBA, G.gl.UNSIGNED_BYTE, p); }; sync(); const t = performance.now(); for (let i = 0; i < times; i++) { frame(i); sync(); } return (performance.now() - t) / times; },
    get gl() { return G; }, get maps() { return maps; }, get stage() { return stage; }, look: SH.LOOK, /** for tests: force the picture's scale (0 = automatic) */ force(s) { forced = s; },
  };
}
