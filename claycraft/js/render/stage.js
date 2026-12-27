// A stage is one picture in the making: a rectangle of the document at some scale, with every buffer it needs.
// The viewport keeps one stage alive and redoes only what changed; an export makes its own and throws it away.
//
// See-through materials: what lies under a clear piece needs its own lit picture. So a stage with clear clay in it has stages UNDER it, each the
// same document with less in it: under[0] holds what lies on no clear piece, under[1] that and the clear pieces resting on it, and so on (plan.subs, made in index.js).
// The light pass of a clear piece looks into one of them, by its level. They are ordinary stages: each redoes only what changed in it, so dragging a
// piece of glass costs them nothing. Without clear clay there are none, and every pass is the one from before this existed.
//
// Pieces and layers with `follow` below 1 lie on a levelled bed (bed.js). Without them no bed is made and every pass is the one from before.
import * as SH from './shaders.js';
import { rgb } from './gl.js';
import { createPictures, describe } from './textures.js';
import { makeBed } from './bed.js';

const { MAXL, BATCH, TILE, LOOK } = SH;
const join = (a, b) => !a ? b && b.slice() : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
/** Do two rectangles overlap? */
export const meet = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const lin = c => c * (c * (c * .3053 + .6822) + .0125);
const linRGB = (hex, k) => rgb(hex).map(c => lin(c) * k);

/** Things all stages share: 1x1 textures and the detail tile. */
export function createShared(G) {
  const { gl } = G, one = (v) => { const t = G.texture(1, 1, 'rgba8'); G.clear([t], v); return t; };
  const black = one([0, 0, 0, 0]), white = one([1, 1, 1, 1]), tiles = new Map(), pics = new Map(), tiling = createPictures(G);
  return {
    black, white,
    /** the tiling pictures of the materials */
    tiling,
    /** the detail tile with q texels per document px */
    tile(q) { let t = tiles.get(q); if (!t) { t = G.texture(TILE * q, TILE * q, 'rgba16f', { mips: true, repeat: true }); G.pass(G.program('tile', SH.TILE_FS), [t], { uT: TILE * q }); G.mipmap(t); tiles.set(q, t); } return t; },
    /** a picture from store.assets as a texture */
    picture(asset) {
      if (!asset || !asset.bitmap) return null; let p = pics.get(asset.id); if (p && p.bitmap === asset.bitmap) return p.t; if (p) G.drop(p.t);
      let src = asset.bitmap, w = src.width, h = src.height; const lim = Math.min(4096, G.maxTex);
      if (Math.max(w, h) > lim) { const k = lim / Math.max(w, h); w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k)); const c = new OffscreenCanvas(w, h); c.getContext('2d').drawImage(src, 0, 0, w, h); src = c; }
      const t = G.texture(w, h, 'rgba8', { mips: true }); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); G.mipmap(t); pics.set(asset.id, { t, bitmap: asset.bitmap }); return t;
    },
  };
}

/** Picture sizes and origins are multiples of this, so that mip levels fall on the same grid in every piece of a picture. */
export const ALIGN = 64;
export const alignUp = v => Math.max(ALIGN, Math.ceil((v - 1e-6) / ALIGN) * ALIGN);

export class Stage {
  /** w, h texels; S texels per document px; ox, oy document position of the top left; use: 'view' | 'fine' (sharp piece of the viewport) | 'export' (lit picture in half float) */
  constructor(G, shared, w, h, S, ox = 0, oy = 0, use = 'view') {
    Object.assign(this, { G, shared, w, h, S, org: [ox, oy], use });
    const T = (f, o) => G.texture(w, h, f, o), lit = use === 'export' ? 'rgba16f' : 'rgba8';
    this.F = [T('map', { nearest: true }), T('rgba8', { nearest: true }), T('rgba8', { nearest: true })];
    this.M = T('r16f', { mips: true }); this.H = T('height'); this.A = T('rgba8'); this.Mt = T('rgba16f');   /* Mt was rgba8 until 2026-12-27: shine, coat and subsurface may now be typed past 1 (doc.js LIMITS), and 8 bits cut them off there */ this.N = T('rgba16f'); this.Ao = T('r8');
    this.top = G.texture(1, 1, 'r16f'); this.U = null; this.V = []; this.vkeys = new Array(MAXL).fill(''); this.bg = T('rgba8');
    this.bw = Math.max(1, Math.round(w / S / 4)); this.bh = Math.max(1, Math.round(h / S / 4)); this.B = G.texture(this.bw, this.bh, 'rgba16f', { mips: true });
    this.C = T(lit, { mips: use === 'view' }); this.Bk = T(lit, { mips: use === 'view' });
    if (use === 'under') { G.drop(this.C); G.drop(this.Bk); this.C = T('rgba16f'); this.Bk = T('rg16f'); }   // clay and background in one; how much light arrives there, and how much of it is clay
    this.under = []; this.clear = this.buried = false; this.E = this.T = this.R = this.K = this.Va = null; this.done = null; this.palA = this.palT = this.txp = this.Bp = null;   // Bp: how the materials' pictures tilt the surface, txp: what the shaders must know about them (only while there are any)
    this.pal = G.texture(256, 5, 'rgba32f', { nearest: true });
    this.all = [0, 0, w, h]; this.dirty = { build: this.all, detail: this.all, ao: this.all, shadow: this.all, light: this.all, dist: true, mode: '' };
    this.beds = new Map(); this.stale = new Set(); this.made = 0;   // levelled beds by item id, or 'layer:' + layer id: { tex, at }; and which of them must be made again
    this.prev = new Map(); this.order = []; this.sig = {}; this.mipsStale = true; this.jobs = []; this.base = null;   // a stage of the whole canvas: gives far shadows and bounced light
  }
  free(keep = []) { for (const t of [...this.F, this.M, this.H, this.A, this.Mt, this.N, this.Ao, ...this.V, this.bg, this.B, this.top, this.U, this.C, this.Bk, this.pal, this.D, this.T, this.R, this.K, this.Va, this.txp, this.Bp]) if (!keep.includes(t)) this.G.drop(t); for (const b of this.beds.values()) this.G.give(b.tex); this.beds.clear(); for (const u of this.under) u.free(); }
  defs() { return '#define CLEAR\n' + (this.buried ? '#define BURIED\n' : '') + (this.G.full ? '#define WHOLE\n' : ''); }
  /** Get ready for see-through clay, or go back. */
  setClear(on, buried = false) {
    buried = on && buried; if (on === this.clear && buried === this.buried) return; const { G, w, h } = this; this.clear = on; this.buried = buried; for (const t of [this.E, this.T, this.R, this.K, this.Va, ...this.V]) G.drop(t); this.E = this.T = this.R = this.K = this.Va = null; this.V = []; this.vkeys.fill(''); this.F.length = 3;
    if (on) { this.F.push(this.E = G.texture(w, h, buried ? 'state' : 'r16f', { nearest: true })); this.T = G.texture(w, h, 'rgba16f'); this.R = G.texture(w, h, 'rgba16f'); this.K = G.texture(w, h, 'rgba16f', { mips: true }); }
    for (const k of ['build', 'detail', 'ao', 'shadow', 'light']) this.dirty[k] = this.all; this.dirty.glass = on ? this.all : null;
  }
  mark(k, r) { this.dirty[k] = join(this.dirty[k], r); }
  grow(r, px) { const m = Math.ceil(px * this.S) + 1; return [Math.max(0, r[0] - m), Math.max(0, r[1] - m), Math.min(this.w, r[2] + m), Math.min(this.h, r[3] + m)]; }
  texels(r) { const S = this.S, [x, y] = this.org; const o = [Math.max(0, Math.floor((r[0] - x) * S) - 1), Math.max(0, Math.floor((r[1] - y) * S) - 1), Math.min(this.w, Math.ceil((r[2] - x) * S) + 1), Math.min(this.h, Math.ceil((r[3] - y) * S) + 1)]; return o[2] > o[0] && o[3] > o[1] ? o : null; }

  /** Compare a plan (see index.js) with what this stage shows and mark what must be redone. */
  diff(plan) {
    let d = null; const now = new Map(), order = [], ch = plan.beds ? [] : null;   // ch: what changed, where in the order, in which layer (null = any)
    for (const L of plan.layers) for (const e of L.items) { now.set(e.id, e); order.push(e.id); }
    for (const e of now.values()) {
      const o = this.prev.get(e.id);
      if (ch && (!o || o.sig !== e.sig || e.rev !== o.rev)) { const at = order.indexOf(e.id); if (o && o.layer !== e.layer) ch.push({ at: -1, rect: o.rect, layer: null }); else if (o) ch.push({ at, rect: o.rect, layer: e.layer }); ch.push({ at, rect: e.rect, layer: e.layer }); }
      if (!o) d = join(d, e.rect); else if (o.sig !== e.sig) d = join(join(d, o.rect), e.rect); else if (e.rev !== o.rev) d = join(d, e.dirty || e.rect);
    }
    for (const [id, o] of this.prev) if (!now.has(id)) { d = join(d, o.rect); if (ch) ch.push({ at: -1, rect: o.rect, layer: null }); }
    const a = order.filter(id => this.prev.has(id)), b = this.order.filter(id => now.has(id)); a.forEach((id, i) => { if (id !== b[i]) { d = join(d, now.get(id).rect); if (ch) ch.push({ at: -1, rect: now.get(id).rect, layer: null }); } });
    if (ch || this.beds.size) d = this.unmake(plan, ch || [], d);
    this.prev = now; this.order = order;
    const deep = Math.max(plan.depth, this.depth || 0); this.depth = plan.depth;
    if (d) { const r = this.texels(d); if (r) this.mark('build', deep ? this.grow(r, LOOK.DRAPE * 1.5) : r); } // the smoothing under a resting piece reaches past what changed
  }

  /** A bed depends on everything under its piece. Finds the beds that what changed (ch) reaches, and returns the dirty rectangle d with all of those pieces in it: a bed can only be made where the whole of what is under it is drawn anew.
   *  What lies above a piece never costs its bed. */
  unmake(plan, ch, d) {
    const keep = new Set(), m = LOOK.DRAPE * 1.5 * Math.min(4, Math.max(1, plan.depth)), near = (c, r) => meet([c.rect[0] - m, c.rect[1] - m, c.rect[2] + m, c.rect[3] + m], r); let at = -1;
    const look = (key, rect, layer) => { keep.add(key); if (!ch.some(c => c.at <= at && (!layer || !c.layer || c.layer === layer) && near(c, rect))) return; this.stale.add(key); d = join(d, rect); ch.push({ at, rect, layer: layer || null }); };
    for (const L of plan.layers) { for (const e of L.items) { at++; if (e.follow < 1) look(e.id, e.rect, L.id); } if (L.follow < 1 || L.items.some(e => e.follow < 1)) look('layer:' + L.id, L.items.reduce((a, e) => L.follow < 1 || e.follow < 1 ? join(a, e.rect) : a, null), null); }
    for (const [key, b] of this.beds) if (!keep.has(key)) { this.G.give(b.tex); this.beds.delete(key); }
    return d;
  }
  /** The bed under `key`, made now if need be (o: see makeBed). A stage that is only a piece of the canvas asks the one that has all of it. */
  bed(key, plan, o) {
    if (this.base) return this.base.beds.get(key) || null; const old = this.beds.get(key); if (old && !this.stale.has(key)) return old;
    if (old) this.G.give(old.tex); this.beds.delete(key); this.stale.delete(key); if (!o) return null;
    const r = o.over, b = makeBed(this.G, { ...o, box: [Math.max(0, r[0]), Math.max(0, r[1]), Math.min(plan.size[0], r[2]), Math.min(plan.size[1], r[3])], org: this.org, S: this.S }); if (b) this.beds.set(key, b); this.made++; return b;
  }

  build(plan, rect) {
    const { G, S, w, h, shared } = this, k = shared.black, t = () => ['state', 'rgba8', 'rgba8', ...(this.clear ? [this.buried ? 'state' : 'r16f'] : [])].map(f => G.take(w, h, f)), two = t, CL = this.clear, P = (n, f) => CL ? G.program(n + (this.buried ? 'CB' : 'C'), this.defs() + f) : G.program(n, f), pal = this.pal, s3 = (n, x) => CL ? { ['u' + n + '3']: x ? x[3] : k, uPal: pal } : null;
    const final = rect; { const n = plan.depth; if (n > 0) rect = this.grow(rect, Math.min(4, n) * LOOK.DRAPE * 2.9); } // scratch pictures are only valid inside `rect`; what a layer rests on is blurred, so it needs a margin
    const doc = [rect[0] / S + this.org[0], rect[1] / S + this.org[1], rect[2] / S + this.org[0], rect[3] / S + this.org[1]];
    const hit = r => r[0] < doc[2] && r[2] > doc[0] && r[1] < doc[3] && r[3] > doc[1];
    const list = plan.layers.map(L => ({ L, items: L.items.filter(e => hit(e.rect)) })).filter(x => x.items.length);
    const comp = P('compose', SH.COMPOSE), stack = P('stack', SH.STACK), temps = []; let La = null, Lb = null, Sa = null, Sb = null, below = null;
    if (!list.length) G.clear(this.F, undefined, final);
    list.forEach(({ L, items }, li) => {
      let cur = null;
      let part = []; const flush = (empty = false) => {   // empty: an empty layer to start from
        if (!part.length && !empty) return; if (!La) temps.push(La = t()); if (cur && !Lb) temps.push(Lb = t());
        const out = cur === La ? Lb : La, R = new Float32Array(BATCH * 4), P = new Float32Array(BATCH * 4), Q = new Float32Array(BATCH * 4), v = { uFirst: cur ? 0 : 1, uN: part.length, uOrg: this.org, uS: S, uS0: cur ? cur[0] : k, uS1: cur ? cur[1] : k, uS2: cur ? cur[2] : k, ...s3('S', cur) };
        for (let j = 0; j < BATCH; j++) { const e = part[j]; v['uI' + j] = e ? e.map.tex : k; v['uC' + j] = e && e.map.col || k; if (e) { R.set([e.rect[0], e.rect[1], 1 / e.map.w, 1 / e.map.h], j * 4); P.set([e.height, e.fuse, e.kind, e.slot / 255], j * 4); Q.set([e.round, e.paint ? 1 : 0, 0, 0], j * 4); } }
        G.pass(comp, out, { ...v, uR: R, uP: P, uQ: Q }, { rect }); cur = out; part = [];
      };
      // an 'over' item with clay under it: only its own rectangle is touched (drawn into the other set of pictures, then copied back)
      const rest = (e, bed) => {
        const q = this.texels(e.rect), r = q && [Math.max(q[0], rect[0]), Math.max(q[1], rect[1]), Math.min(q[2], rect[2]), Math.min(q[3], rect[3])]; if (!r || r[2] <= r[0] || r[3] <= r[1]) return;
        if (!Lb) temps.push(Lb = t()); const out = cur === La ? Lb : La, g = this.grow(r, LOOK.DRAPE * 2.9), x = Math.floor(g[0] / ALIGN) * ALIGN, y = Math.floor(g[1] / ALIGN) * ALIGN, at = [x, y];
        const m = G.take(alignUp(g[2] - x), alignUp(g[3] - y), 'soft2', { mips: true }); G.pass(G.program('patch', SH.PATCH), [m], { uT: cur[0], uAt: at, uS: S }); G.mipmap(m);
        const over = bed ? { uBed: bed.tex, uBedAt: bed.at, uFollow: e.follow } : null;
        G.pass(bed ? P('restBed', '#define BED\n' + SH.REST) : P('rest', SH.REST), out, { ...over, ...s3('S', cur), uS0: cur[0], uS1: cur[1], uS2: cur[2], uI: e.map.tex, uSm: m, uAt: at, uR: [e.rect[0], e.rect[1], 1 / e.map.w, 1 / e.map.h], uP: [e.height, e.fuse, 0, e.slot / 255], uOrg: this.org, uS: S }, { rect: r });
        G.pass(P('copy3', SH.COPY3), cur, { ...s3('S', out), uS0: out[0], uS1: out[1], uS2: out[2] }, { rect: r }); G.give(m);
      };
      items.forEach((e, i) => { const on = e.rest && items.some((o, j) => j < i && meet(o.rect, e.rect)); let bed = null;
        if (e.follow < 1) { if (on) flush(); bed = this.bed(e.id, plan, on ? { state: cur[0], map: e.map.tex, rect: [e.rect[0], e.rect[1], 1 / e.map.w, 1 / e.map.h], over: e.rect } : null); }   // there may be a bed and nothing under this part of it
        if (on || bed) { flush(!cur && !part.length); rest(e, bed); } else { part.push(e); if (part.length === BATCH) flush(); } }); flush();
      const last = li === list.length - 1; let out = this.F; if (!last) { if (below === Sa || !Sa) { if (!Sa) { temps.push(Sa = two()); out = Sa; } else { if (!Sb) temps.push(Sb = two()); out = Sb; } } else out = Sa; }
      if (below) { if (!this.U) this.U = G.texture(w, h, 'soft2', { mips: true }); G.pass(G.program('copy', SH.COPY), [this.U], { uT: below[0] }, { rect }); G.mipmap(this.U); }
      // A piece with follow below 1 does not follow the layers below either: the layer gets a bed where those pieces are (mask), and STACK takes the least follow
      let bed = null, mask = null; const stiff = below ? items.filter(e => e.follow < 1) : [], some = below && L.items.some(e => e.follow < 1);
      if (stiff.length) { mask = G.take(w, h, 'soft2'); G.clear([mask], [-1e3, 1, 0, 1], rect); for (const e of stiff) { const q = this.texels(e.rect), r = q && [Math.max(q[0], rect[0]), Math.max(q[1], rect[1]), Math.min(q[2], rect[2]), Math.min(q[3], rect[3])]; if (r && r[2] > r[0] && r[3] > r[1]) G.pass(G.program('stiffMask', SH.STIFFMASK), [mask], { uI: e.map.tex, uR: [e.rect[0], e.rect[1], 1 / e.map.w, 1 / e.map.h], uOrg: this.org, uS: S, uF: e.follow }, { rect: r }); } }
      if (L.follow < 1 || some) bed = this.bed('layer:' + L.id, plan, below && (L.follow < 1 || mask) ? { state: below[0], map: L.follow < 1 ? cur[0] : mask, layer: true, over: L.items.reduce((a, e) => L.follow < 1 || e.follow < 1 ? join(a, e.rect) : a, null) } : null);
      const lies = bed ? { uBed: bed.tex, uBedAt: bed.at, uFollow: L.follow, uStiff: mask || k, uMask: mask ? 1 : 0, uOrg: this.org } : null;
      G.pass(bed ? P('stackBed', '#define BED\n' + SH.STACK) : stack, out, { ...lies, ...s3('B', below), ...s3('L', cur), uFirst: below ? 0 : 1, uB0: below ? below[0] : k, uB1: below ? below[1] : k, uB2: below ? below[2] : k, uL0: cur[0], uL1: cur[1], uL2: cur[2], uS: S, uSm: this.U || k, uZ: L.z, uFuse: L.fuse }, { rect: last ? final : rect }); below = out; if (mask) G.give(mask);
    });
    for (const x of temps) x.forEach(G.give); this.stale.clear();
    G.pass(G.program('copy', SH.COPY), [this.M], { uT: this.F[0] }, { rect: final }); G.mipmap(this.M);
    let m = this.M; const tmp = []; while (m.w > 1 || m.h > 1) { const x = G.take(Math.ceil(m.w / 4), Math.ceil(m.h / 4), 'r16f'); tmp.push(x); G.pass(G.program('top', SH.TOP), [x], { uT: m }); m = x; } G.pass(G.program('copy', SH.COPY), [this.top], { uT: m }); tmp.forEach(G.give);
  }

  /** Returns what changed for the slots in `used`: 1 anything DETAIL reads, 2 how clear, 4 refraction, 8 the colour of clear clay. */
  palette(doc, slots, used) {
    const { gl } = this.G, a = new Float32Array(256 * 20), old = this.palA; let ch = 0;
    for (const { index: i, material, color, level } of slots.values()) {
      const m = doc.materials.find(x => x.id === material) || doc.materials[0];
      a.set([...rgb(color || m.color), m.color2 ? 1 : 0], i * 4); a.set([...(m.color2 ? rgb(m.color2) : [0, 0, 0]), m.detailScale], (256 + i) * 4); a.set([m.rough, m.spec, m.coat, m.sss], (512 + i) * 4); a.set([m.lumps, m.prints, m.grain, m.mottle], (768 + i) * 4);
      if (m.clear > 0 && level) a.set([m.clear, Math.pow(m.density, LOOK.CLOSE_POW) / LOOK.CLOSE, m.ior, level], (1024 + i) * 4);
      if (!old) ch = 15; else if (!used || used.has(i)) { const d = (r, n, o = 0) => { for (let c = o; c < n; c++) if (a[(r * 256 + i) * 4 + c] !== old[(r * 256 + i) * 4 + c]) return true; return false; };
        if (d(0, 4) || d(1, 4) || d(2, 4) || d(3, 4)) ch |= 1; if (d(4, 2) || d(4, 4, 3)) ch |= 2; if (d(4, 3, 2)) ch |= 4; if (a[(1024 + i) * 4] > 0 && (d(0, 4) || d(1, 3) || d(3, 4))) ch |= 8; }
    }
    this.palA = a;
    gl.bindTexture(gl.TEXTURE_2D, this.pal.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 5, gl.RGBA, gl.FLOAT, a); return ch;
  }

  /** The same for the pictures of the materials (set: see textures.js; null = there are none). */
  textures(doc, slots, used, set) {
    const { G } = this, { gl } = G, old = this.palT; if (!set && !old) return 0; const a = new Float32Array(256 * 12); let ch = 0;
    for (const { index: i, material, level } of slots.values()) {
      const m = doc.materials.find(x => x.id === material) || doc.materials[0]; describe(m.texture, set, a, i, 256); if (used && !used.has(i)) continue;
      const was = (r, c) => old ? old[(r * 256 + i) * 4 + c] : r || c > 1 ? 0 : -1; let d = 0; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) if (a[(r * 256 + i) * 4 + c] !== was(r, c)) d = 1; if (d) ch |= m.clear > 0 && level && (a[i * 4] >= 0 || was(0, 0) >= 0) ? 9 : 1;
    }
    if (!set) { G.drop(this.txp); G.drop(this.Bp); this.txp = this.Bp = this.palT = null; return ch; }
    if (!this.txp) { this.txp = G.texture(256, 3, 'rgba32f', { nearest: true }); this.Bp = G.texture(this.w, this.h, 'rg16f', { nearest: true }); }
    this.palT = a; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.txp.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 3, gl.RGBA, gl.FLOAT, a); return ch;
  }

  /** Bring the stage up to date. opts: lit, dist, detail, ground, background (default true), assets, step (do one job only and return true; call again until this.jobs stays empty; for a new stage). Returns true if any visible buffer changed. us: for a stage under another one, the stages under this one. */
  update(doc, plan, slots, opts, us = null) {
    const { G, S, w, h, shared, dirty: D, sig } = this, dim = [w, h], P = (n, f) => G.program(n, f); this.jobs.length = 0; let changed = false;
    const job = n => { this.jobs.push(n); changed = true; }, was = (k, v) => { const c = sig[k] !== v; sig[k] = v; return c; };
    const isUnder = !!us, CL = plan.clear > 0; this.done = this.moved = null; this.setClear(CL, plan.buried);
    this.diff(plan);
    if (!isUnder) {
      while (this.under.length > plan.clear) this.under.pop().free(); while (this.under.length < plan.clear) this.under.push(new Stage(G, shared, w, h, S, this.org[0], this.org[1], 'under'));
      us = this.under; us.forEach((u, i) => { u.base = this.base && this.base.under[i] || null; u.setClear(i > 0, plan.buried); u.diff(plan.subs[i]); });   // also when no light is wanted: what changed is told only once
    }
    const V = (n, f, more) => { let t = '', d = ''; if (more) { t += 'More'; d += '#define MORE\n'; } if (CL) { t += 'C'; d += '#define CLEAR\n'; } if (isUnder) { t += 'U'; d += '#define UNDER\n'; } return P(n + t, d + f); };
    const r = doc.render, W = doc.canvas.w, HH = doc.canvas.h, depth = r.depth;
    const pics = shared.tiling.get(doc.materials, opts.assets);
    if (was('mats', doc.materials) | was('slots', slots.rev) | was('pics', pics && pics.rev)) {
      if (!CL && !isUnder) { this.palette(doc, slots.map); this.textures(doc, slots.map, null, pics); this.mark('detail', this.all); }
      else { // with several stages it pays to look at what the edit means for each
        const used = new Set(plan.layers.flatMap(L => L.items.map(e => e.slot))), c = this.palette(doc, slots.map, used) | this.textures(doc, slots.map, used, pics); if (c & 1) this.mark('detail', this.all);
        if (CL && c & 14) { this.mark('glass', this.all); if (c & 10) { this.mark('ao', this.all); this.mark('shadow', this.all); if (plan.buried) this.mark('build', this.all); } }
      }
    }
    if (was('depth', depth)) { this.mark('ao', this.all); this.mark('shadow', this.all); this.mark('detail', this.all); }
    if (CL && was('bend', plan.bend)) this.mark('glass', this.all);
    // the lights before the clay come first: they light surfaces and cast shadows. Those behind it only shine through (z below 0)
    const some = doc.lights.filter(l => l.on && l.power > 0).slice(0, MAXL), front = some.filter(l => l.z > 0), lights = [...front, ...some.filter(l => !(l.z > 0))], top = plan.top;
    // how far a shadow can reach
    let reach = 40; for (const l of front) if (l.shadows) { const sun = l.type === 'sun', D2 = sun ? Math.hypot(l.x - W / 2, l.y - HH / 2) : Math.hypot(Math.max(l.x, W - l.x), Math.max(l.y, HH - l.y)); const sl = Math.max(.02, (l.z - (sun ? 0 : top * depth)) / Math.max(1, D2)); reach = Math.max(reach, Math.min(1600, top * depth / sl * 1.15 + 12 + l.size * .2)); }
    if (D.build) { const q = D.build; this.build(plan, q); D.build = null; this.mark('detail', q); this.mark('ao', this.grow(q, LOOK.AO_REACH * 1.5)); this.mark('shadow', this.grow(q, reach)); D.dist = true; if (CL) this.mark('glass', q); this.moved = join(this.moved, q); job('build'); if (opts.step) return true; }
    if (D.detail) {
      const q = this.grow(D.detail, 0), tq = S > 1.2 ? 2 : 1, X = !!pics, TX = (n, f) => X ? P(n + 'X', '#define TEX\n' + f) : P(n, f);
      G.pass(TX('detail', SH.DETAIL), [this.H, this.A, this.Mt, ...(X ? [this.Bp] : [])], { ...(X ? pics.samplers : null), uTxp: this.txp, uS0: this.F[0], uS1: this.F[1], uS2: this.F[2], uPal: this.pal, uTile: shared.tile(tq), uS: S, uTq: tq, uOn: opts.detail === false ? 0 : 1, uOrg: this.org }, { rect: q });
      G.pass(TX('normal', SH.NORMAL), [this.N], { uBp: this.Bp, uH: this.H, uS: S, uDepth: depth }, { rect: this.grow(q, 1 / S) }); this.mark('light', this.grow(q, 2)); if (CL) this.mark('glass', this.grow(q, 2)); D.dist = true; D.detail = null; job('detail'); if (opts.step) return true;
    }
    if (opts.dist && D.dist) { this.distances(); D.dist = false; job('distance'); }
    if (opts.lit === false) return changed;

    // the pictures seen through this one, lowest first; then what gets through
    if (!isUnder) for (let i = 0; i < us.length; i++) {
      const u = us[i], c = u.update(doc, plan.subs[i], slots, { ...opts, dist: false }, us.slice(0, i)), up = [this, ...us.slice(i + 1)]; changed = changed || c;
      for (const t of up) { if (u.moved) t.mark('glass', u.moved); if (u.done) t.mark('light', t.grow(u.done, plan.bend + 2)); } if (c && opts.step) return true;
    }
    if (CL && D.glass) {
      G.pass(P(this.buried ? 'glassB' : 'glass', this.defs() + SH.GLASS), [this.T, this.R, this.K], { uS0: this.F[0], uS1: this.F[1], uA: this.A, uNm: this.N, uE: this.E, uPal: this.pal, uG0: us[0].F[0], uK1: us[1] ? us[1].K : shared.black, uK2: us[2] ? us[2].K : shared.black, uDepth: depth, uBend: plan.bend }, { rect: D.glass });
      G.mipmap(this.K); this.moved = join(this.moved, D.glass); this.mark('light', D.glass); D.glass = null; job('glass'); if (opts.step) return true;
    }
    if (D.ao) { G.pass(CL ? P('aoC', '#define CLEAR\n' + SH.AO) : P('ao', SH.AO), [this.Ao], { uK: this.K, uM: this.M, uS: S, uDepth: depth }, { rect: D.ao }); this.mark('light', this.grow(D.ao, 40)); D.ao = null; job('ao'); if (opts.step) return true; }
    const Lp = new Float32Array(MAXL * 4), Lc = new Float32Array(MAXL * 4), Ls = new Float32Array(MAXL * 4), Lq = new Float32Array(MAXL * 3); let lk = front.length + ':', more = false;
    if (CL && (!this.Va || this.Va.layers.length < front.length)) { G.drop(this.Va); this.Va = G.layers(w, h, Math.max(1, front.length), 'rgba8'); for (const t of this.Va.layers) G.clear([t], [1, 1, 1, 1]); this.vkeys.fill(''); }
    while (!CL && this.V.length < 3 && this.V.length * 4 < Math.max(1, front.length)) { const t = G.texture(w, h, 'rgba8'); G.clear([t], [1, 1, 1, 1]); this.V.push(t); }
    const stale = D.shadow; D.shadow = null; let late = false;
    lights.forEach((l, j) => {
      const sun = l.type === 'sun', v = sun ? [l.x - W / 2, l.y - HH / 2, l.z] : [l.x, l.y, l.z], n = Math.hypot(...v), p = sun ? v.map(x => x / n) : v, ang = sun ? l.size / n : l.size;
      Lp.set([...p, sun ? 1 : 0], j * 4); Lc.set([...linRGB(l.color, l.power), ang], j * 4); lk += [p, l.color, l.power, ang, l.type, l.highlight, l.range, l.tx, l.ty, l.cone, l.blend].join() + ';';
      const range = !sun && l.range > 0 ? 1 / l.range : 0, spot = l.type === 'spot'; Lq.set([range, l.highlight == null ? -1 : l.highlight, l.blend || 0], j * 3); if (range || spot || l.highlight != null || j >= front.length) more = true;
      if (spot) { const a = [l.tx - l.x, l.ty - l.y, -l.z], q = Math.hypot(...a) || 1; Ls.set([...a.map(x => x / q), l.cone * Math.PI / 360], j * 4); }
      if (j >= front.length) return;
      const key = l.shadows ? [p, ang, sun].join() : 'none', rect = this.vkeys[j] !== key ? this.all : stale; if (!rect || (key === 'none' && this.vkeys[j] === key)) return; if (late) return; late = !!opts.step && l.shadows;
      const mask = CL ? null : [0, 1, 2, 3].map(c => c === j % 4), out = [CL ? this.Va.layers[j] : this.V[j >> 2]];
      if (!l.shadows) { G.target(out, { mask }); G.gl.clearBufferfv(G.gl.COLOR, 0, [1, 1, 1, 1]); }
      else G.pass(CL ? P('shadowC', '#define CLEAR\n' + SH.SHADOW) : P('shadow', SH.SHADOW), out, { uK: this.K, uFarK: this.base ? this.base.K : shared.black, uM: this.M, uS: S, uDepth: depth, uMax: this.base ? this.base.top : this.top, uFar: this.base ? this.base.M : shared.black, uFarS: this.base ? this.base.S : 0, uOrg: this.org, uDoc: [W, HH], uL: [...p, 0], uW: ang, uSun: sun ? 1 : 0 }, { rect, mask });
      this.vkeys[j] = key; this.mark('light', rect); job('shadow');
    });
    for (let j = front.length; j < MAXL; j++) this.vkeys[j] = '';   // a channel no light uses is not kept up to date
    if (late) return true;
    // background sheet
    const b = doc.canvas.bg, asset = b.mode === 'image' ? opts.assets.get(b.image) : null, noBg = opts.background === false || b.mode === 'transparent';
    if (was('bg', [b.mode, b.color, asset && asset.id, asset && asset.w].join())) {
      const t = shared.picture(asset); let fit = [0, 0, W, HH]; if (t) { const k = Math.max(W / t.w, HH / t.h); fit = [(W - t.w * k) / 2, (HH - t.h * k) / 2, t.w * k, t.h * k]; }
      G.pass(P('bg', SH.BG), [this.bg], { uT: t || shared.black, uFit: fit, uOrg: this.org, uS: S, uCol: rgb(b.color), uImg: t ? 1 : 0 }); this.mark('light', this.all);
    }
    const ground = opts.ground === false ? 0 : r.groundShadow;
    if (was('light', lk + [r.exposure, r.ambient.color, r.ambient.power, r.ao, r.shadow, r.bounce, ground, isUnder ? 0 : r.grain, noBg, b.lit].join())) this.mark('light', this.all);
    if (D.light) {
      const LP = (n, f) => V(n, f, more), see = CL ? { uVa: this.Va, uT: this.T, uR: this.R, uDoc: [W, HH] } : null; if (CL) for (let i = 0; i < 3; i++) { const u = us[i]; see['uU' + i] = u ? u.C : shared.black; see['uZ' + i] = u ? u.Bk : shared.black; }
      const L = { ...see, uLp: Lp, uLc: Lc, uLs: Ls, uLq: Lq, uLn: front.length, uLm: lights.length, uV0: this.V[0] || shared.white, uV1: this.V[1] || shared.white, uV2: this.V[2] || shared.white, uAmb: [...linRGB(r.ambient.color, r.ambient.power), 0], uShadow: r.shadow, uGround: ground, uAo: r.ao, uDepth: depth, uOrg: this.org, uS: S, uA: this.A, uNm: this.N, uH: this.H, uBg: this.bg, uAoT: this.Ao, uBgLit: b.lit ? 1 : 0 };
      if (r.bounce > 0 && !this.base) { G.pass(LP('bounce', SH.BOUNCE_FS), [this.B], { ...L, uBu: CL ? us[us.length - 1].B : null, uSz: [this.bw, this.bh] }); G.mipmap(this.B); }
      G.pass(LP('light', SH.LIGHT), [this.C, this.Bk], { ...L, uMt: this.Mt, uB: (this.base || this).B, uBm: (t => [t.org[0], t.org[1], t.S / t.w, t.S / t.h])(this.base || this), uExp: r.exposure, uBounce: r.bounce, uGrain: isUnder ? 0 : r.grain, uBgMode: noBg ? 0 : 1 }, { rect: D.light });
      this.done = D.light; D.light = null; this.mipsStale = true; job('light');
    }
    return changed;
  }

  /** this.D = height, signed distance to the nearest edge, cover */
  distances() {
    const { G, w, h, S } = this; if (!this.D) this.D = G.texture(w, h, 'state', { nearest: true });
    let a = G.take(w, h, 'rgba16i'), b = G.take(w, h, 'rgba16i'); G.pass(G.program('edgeSeed', SH.EDGE_SEED), [a], { uT: this.F[0] });
    const f = G.program('edgeFlood', SH.EDGE_FLOOD); let j = 1; while (j * 2 <= 64 * S) j *= 2; for (; j >= 1; j >>= 1) { G.pass(f, [b], { uT: a, uJ: j }); [a, b] = [b, a]; }
    G.pass(G.program('edgeDist', SH.EDGE_DIST), [this.D], { uT: a, uC: this.F[0], uH: this.H, uS: S }); G.give(a); G.give(b);
  }
  mips() { if (this.mipsStale) { this.G.mipmap(this.C); this.G.mipmap(this.Bk); this.mipsStale = false; } }
}
