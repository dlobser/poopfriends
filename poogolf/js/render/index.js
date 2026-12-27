// Poo Golf: everything on screen in play. See CONTRACT.md section 8.
//
// One frame:
//   earth    what was dug since the last frame is modelled again (terrain.js)
//   stream   every sprite, rope, pip, halo and particle becomes one 72-byte record, in drawing order
//   mask     the silhouettes of what is in play, a quarter size, blurred: all soft shadows come from it
//   back     sky, backdrop layers and the wall's shadow in one full-screen pass
//   layer 0, the dirt, the ponds, then layers 1, figures, 2, 3, effects, ropes and pips in ONE draw call
//
// How textures must come: see `page` (the atlas) and `figureQuads` below.
import * as CAT from '../core/catalog.js';
import { helpers } from './gl.js';
import { BACK_FS, SPR_VS, SPR_FS, MASK_FS, BLUR_FS, LAND_VS, LAND_FS, WATER_VS, WATER_FS } from './shaders.js';
import { createEarth } from './terrain.js';

const VIEW = CAT.VIEW;                                       // LIVE: { w, h } of the sheet, 1600 x 900 lying down, 900 x 1035..2000 upright. Never keep a copy
const WORDS = 18, EXT = 1.14;                                // EXT: how much more than the screen the shadow mask covers
const QUALITY = [
  { px: 0.6, mask: 0.16, relief: 0 },                        // px: at most so many pixels to a unit of the sheet, mask: and in the shadow mask
  { px: 0.8, mask: 0.24, relief: 2 },
  { px: 1.2, mask: 0.3, relief: 3 },
];
/* How each place's wall goes on above its picture. from, rows: units from the picture's top: these rows come again and again (whole courses of tiles,
   nothing hanging in them); shift: units along, each time. fade: the picture was baked with a top that fades. A layer may bring its own `up`. */
const UP = {
  bathroom: { from: 70, rows: 160, shift: 0, fade: 262 }, kitchen: { from: 110, rows: 120, shift: 0, fade: 262 }, sewer: { from: 156, rows: 112, shift: 0, fade: 262 }, garden: { from: 0, rows: 660, shift: 930, fade: -1e6 },
};
/* What stands in the ponds of each place: its colour under the surface and deep down, how much of it is covered with suds, how many lily pads. */
const WATER = {
  garden: { top: [96, 204, 186], deep: [8, 84, 104], suds: 0, pads: 0.55 }, bathroom: { top: [140, 230, 230], deep: [16, 130, 156], suds: 0.5, pads: 0 },
  kitchen: { top: [178, 216, 216], deep: [54, 116, 142], suds: 0.62, pads: 0 }, sewer: { top: [160, 206, 70], deep: [30, 74, 34], suds: 0, pads: 0 },
}, PONDS = 8;
const lin = (v) => { const c = v / 255; return c * (c * (c * 0.3053 + 0.6822) + 0.0125); };
const num = (v, d) => (v === undefined || v !== v || v === null ? d : +v);

/* how each thing takes light: rough, shine, clear coat, light creeping round inside. By the longest matching start of its name */
const MATS = Object.entries({
  '': [0.6, 0.35, 0.05, 0.3], 'b.soap': [0.34, 0.5, 0.28, 0.6], 'b.card': [0.92, 0.1, 0, 0.3], 'b.wood': [0.6, 0.35, 0.05, 0.25], 'b.glass': [0.08, 1, 1, 0], 'b.tile': [0.15, 0.8, 0.75, 0.1],
  'b.iron': [0.38, 1, 0.12, 0], 'b.rubber': [0.42, 0.5, 0.18, 0.15], 'chunk.soap': [0.34, 0.5, 0.28, 0.6], 'chunk.card': [0.92, 0.1, 0, 0.3], 'chunk.wood': [0.6, 0.35, 0.05, 0.25], 'chunk.glass': [0.08, 1, 1, 0],
  'chunk.tile': [0.15, 0.8, 0.75, 0.1], 'chunk.iron': [0.38, 1, 0.12, 0], 'chunk.rubber': [0.42, 0.5, 0.18, 0.15], static: [0.6, 0.35, 0.08, 0.25], toilet: [0.15, 0.8, 0.7, 0.12], 'toilet.throne': [0.24, 1, 0.55, 0.05],
  'toilet.portaloo': [0.4, 0.5, 0.25, 0.15], critter: [0.5, 0.45, 0.15, 0.35], 'critter.duck': [0.28, 0.7, 0.5, 0.3], 'critter.roach': [0.25, 0.8, 0.6, 0.1], 'critter.bubble': [0.06, 1, 1, 0], 'critter.plane': [0.9, 0.1, 0, 0.5],
  gadget: [0.45, 0.45, 0.2, 0.2], 'gadget.bouncer': [0.35, 0.6, 0.35, 0.25], 'gadget.balloon': [0.15, 0.9, 0.75, 0.6], 'gadget.pipe': [0.3, 0.7, 0.35, 0.1], 'gadget.beans': [0.3, 0.9, 0.25, 0.05], food: [0.38, 0.55, 0.4, 0.4],
  poo: [0.24, 0.85, 0.6, 0.4], splat: [0.25, 0.8, 0.5, 0.35], drop: [0.18, 0.9, 0.8, 0.4], puff: [1, 0, 0, 1], water: [0.1, 1, 0.9, 0.5], 'golf.flag': [0.75, 0.2, 0, 0.5], 'golf.tee': [0.5, 0.5, 0.2, 0.3], 'golf.pipe': [0.3, 0.7, 0.35, 0.1], star: [0.85, 0.12, 0, 0.45],
}).sort((a, b) => b[0].length - a[0].length);
const matOf = (name) => (MATS.find((m) => name.startsWith(m[0])) || MATS[MATS.length - 1])[1].map((v) => Math.round(v * 255));

/** size of a thing the art does not know, from the catalog */
function boxOf(name) {
  const p = name.split('.'); let d = null;
  if (p[0] === 'b') d = CAT.SHAPES[p[2]]; else if (p[0] === 'static') d = CAT.STATICS[p[1]]; else if (p[0] === 'toilet') d = CAT.TOILETS[p[1]]; else if (p[0] === 'critter') d = CAT.CRITTERS[p[1]];
  else if (p[0] === 'gadget') d = CAT.GADGETS[p[1]]; else if (p[0] === 'poo') d = CAT.ANIMALS[p[1]] && CAT.ANIMALS[p[1]].poo; else if (p[0] === 'chunk') return [22, 22]; else if (p[0] === 'drop') return [10, 10]; else if (p[0] === 'fig') return [80, 150];
  return d ? [d.w || 2 * d.r || 40, d.h || 2 * d.r || 40] : [40, 40];
}

export function createRenderer(canvas, opts = {}) {
  const attrs = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve };
  const gl = canvas.getContext('webgl2', attrs);
  if (!gl) throw new Error('This game needs WebGL2');
  const T2 = gl.TEXTURE_2D, art = opts.art || null;
  const stats = { ms: 0, gpu: 0, cpu: 0, draws: 0, sprites: 0, records: 0, figureMs: 0, bakes: 0, lost: false };
  let quality = opts.quality === undefined ? 1 : Math.max(0, Math.min(2, opts.quality | 0));

  // everything on the card; made again if the browser takes the context away and gives it back
  let H, P, earth, timer, vao, vbo, atlasA, atlasR, still, blank, mask, mask2, screen, figures = null;
  let atlasW = 1, atlasH = 1, cap = 0, F32, U8, layers = [], stills = null, world = null, back = null, theme = null, cols = null, hung = '';      // hung: the place whose backdrop is on the card
  const frames = new Map(), missing = new Set();             // name -> how to draw it; names nobody painted
  const queries = []; let running = null, figFails = 0;

  function init() {
    H = helpers(gl); H.tidy(); timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'); queries.length = 0; running = null;
    P = { back: H.program('back', BACK_FS), mask: H.program('mask', MASK_FS, SPR_VS), blur: H.program('blur', BLUR_FS), land: H.program('land', LAND_FS, LAND_VS), water: H.program('water', WATER_FS, WATER_VS), spr: QUALITY.map(() => null) };
    blank = H.tex(1, 1, gl.RGBA8); vao = gl.createVertexArray(); vbo = null; cap = 0; mask = mask2 = screen = null; still = null; layers = []; hung = '';
    earth = createEarth(H); grow(1400);
    atlasA = atlasR = blank; atlasW = atlasH = 1;
    if (art && art.atlas && art.atlas.albedo && art.atlas.relief) page(art.atlas.albedo, art.atlas.relief);
    figures = null; figFails = 0;
    if (opts.figures) { try { figures = opts.figures(gl) || null; } catch (e) { console.warn('[render] figures:', e); } H.tidy(); }
    if (stills) putStills();
  }
  const tellFigures = () => { const f = figures; if (!f) return; try { if (f.setQuality) f.setQuality(quality); if (f.setLight && theme) f.setLight(theme.key); } catch (e) { console.warn('[render] figures:', e); } H.tidy(); };   // both are optional
  const sprite = () => P.spr[quality] || (P.spr[quality] = H.program('sprite', SPR_FS(QUALITY[quality].relief), SPR_VS));

  /** The atlas. albedo: straight alpha, sRGB, row 0 at the top. relief: the normal as n*.5+.5 in rgb, x right, y DOWN the picture (a face that
      looks up has g < .5), its length saying how glazed the spot is (1 matt .. .7 glazed); height in a (0..1 = 50 units, .5 = the plane of play). Both are multiplied by the cover here, so
      that the small copies used when the camera is far away do not pull in the colour of empty places. `art.normalUp`: g the other way up. */
  function page(alb, rel) {
    const w = atlasW = alb.width, h = atlasH = alb.height, lv = 4, A = alb.data, R = rel.data, rows = 128;
    if (atlasA !== blank) { gl.deleteTexture(atlasA); gl.deleteTexture(atlasR); }
    atlasA = H.tex(w, h, gl.RGBA8, { levels: lv }); atlasR = H.tex(w, h, gl.RGBA8, { levels: lv });
    const a = new Uint8Array(w * rows * 4), r = new Uint8Array(w * rows * 4), up = art && art.normalUp;
    const A32 = new Uint32Array(A.buffer, A.byteOffset, w * h), R32 = new Uint32Array(R.buffer, R.byteOffset, w * h), a32 = new Uint32Array(a.buffer), r32 = new Uint32Array(r.buffer);
    for (let y = 0; y < h; y += rows) {
      const n = Math.min(rows, h - y), o = y * w;
      for (let i = 0, e = w * n; i < e; i++) {
        const c = A32[o + i], q = c >>> 24; if (q === 0) { a32[i] = r32[i] = 0; continue; }
        let s = R32[o + i]; if (up) s = (s & 0xffff00ff) | ((255 - ((s >> 8) & 255)) << 8);
        if (q === 255) { a32[i] = c; r32[i] = s; continue; }
        const k = q / 255;
        a32[i] = (q << 24) | (((c >> 16) & 255) * k + 0.5) << 16 | (((c >> 8) & 255) * k + 0.5) << 8 | ((c & 255) * k + 0.5);
        r32[i] = ((s >>> 24) * k + 0.5) << 24 | (((s >> 16) & 255) * k + 0.5) << 16 | (((s >> 8) & 255) * k + 0.5) << 8 | ((s & 255) * k + 0.5);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(T2, atlasA); gl.texSubImage2D(T2, 0, 0, y, w, n, gl.RGBA, gl.UNSIGNED_BYTE, a, 0);
      gl.bindTexture(T2, atlasR); gl.texSubImage2D(T2, 0, 0, y, w, n, gl.RGBA, gl.UNSIGNED_BYTE, r, 0);
    }
    for (const t of [atlasA, atlasR]) { gl.bindTexture(T2, t); gl.generateMipmap(T2); }
  }

  function putStills() {
    if (still) gl.deleteTexture(still.t); still = null;
    for (const k of [...frames.keys()]) if (String(k).startsWith('fig.')) frames.delete(k);
    const c = stills && stills.canvas; if (!c || !c.width || !stills.frames) return;
    const t = H.tex(c.width, c.height, gl.RGBA8, { levels: Math.min(4, 1 + Math.floor(Math.log2(Math.min(c.width, c.height)))) });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(T2, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(T2);
    still = { t, w: c.width, h: c.height };
  }

  function grow(n) {
    cap = n; const buf = new ArrayBuffer(n * WORDS * 4); F32 = new Float32Array(buf); U8 = new Uint8Array(buf);
    if (vbo) gl.deleteBuffer(vbo); vbo = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }
  function point(first) { // WebGL has no base instance: the attributes are pointed at the first record of the run
    const o = first * WORDS * 4, s = WORDS * 4; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, s, o + i * 16);
    gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, s, o + 64); gl.vertexAttribPointer(5, 4, gl.UNSIGNED_BYTE, true, s, o + 68);
  }

  /* ---------------------------------------------------------------- the stream of records */
  let n = 0, vx0 = 0, vx1 = 0, vy0 = 0, vy1 = 0;
  function frameOf(name) {
    let f = frames.get(name); if (f) return f;
    const s = String(name), fig = s.startsWith('fig.'), src = fig ? still && stills.frames[s] : art && art.frames && art.frames[s];
    if (src && src.w > 0 && src.h > 0 && (fig || atlasA !== blank)) {
      const W = fig ? still.w : atlasW, Hh = fig ? still.h : atlasH, k = src.s || 1;
      f = { mode: fig ? 1 : 0, u: src.x / W, v: src.y / Hh, du: src.w / W, dv: src.h / Hh, w: src.w * k, h: src.h * k, ax: num(src.ax, src.w / 2) * k, ay: num(src.ay, src.h / 2) * k, mat: matOf(s) };
    } else {
      const b = boxOf(s); f = { mode: fig ? -1 : 6, u: 0, v: 0, du: 1, dv: 1, w: b[0], h: b[1], ax: b[0] / 2, ay: b[1] / 2, mat: matOf('') }; missing.add(s); // a still nobody painted is left out
    }
    f.r = Math.hypot(Math.max(f.ax, f.w - f.ax), Math.max(f.ay, f.h - f.ay)); frames.set(name, f); return f;
  }
  function put(x, y, a, flip, u, v, du, dv, w, h, ax, ay, glow, dmg, seed, code, tint, al, mat) {
    if (n >= cap) { const old = F32; const p = n; grow(cap * 2); F32.set(old); n = p; }
    const o = n * WORDS, f = F32, b = o * 4 + 64;
    f[o] = x; f[o + 1] = y; f[o + 2] = a; f[o + 3] = flip; f[o + 4] = u; f[o + 5] = v; f[o + 6] = du; f[o + 7] = dv; f[o + 8] = w; f[o + 9] = h; f[o + 10] = ax; f[o + 11] = ay;
    f[o + 12] = glow; f[o + 13] = dmg; f[o + 14] = seed; f[o + 15] = code;
    U8[b] = (tint >> 16) & 255; U8[b + 1] = (tint >> 8) & 255; U8[b + 2] = tint & 255; U8[b + 3] = al >= 1 ? 255 : al <= 0 ? 0 : al * 255;
    U8[b + 4] = mat[0]; U8[b + 5] = mat[1]; U8[b + 6] = mat[2]; U8[b + 7] = mat[3]; n++;
  }
  const PIP = [90, 90, 0, 128], ROPE = [90, 130, 40, 90];
  function item(it, ly) {
    const x = +it.x, y = +it.y; if (!(x === x && y === y)) return;
    const k = num(it.k, 1), al = num(it.al, 1); if (al <= 0.004 || !(k > 0)) return;
    const f = frameOf(it.s), r = f.r * k; if (f.mode < 0 || x + r < vx0 || x - r > vx1 || y + r < vy0 || y - r > vy1) return;
    const glow = num(it.glow, 0), dmg = num(it.dmg, 0), tint = it.tint ? it.tint : 0xffffff;
    if (glow > 0.01) { const R = (Math.min(f.w, f.h) * 0.62 + 34) * k; put(x, y, 0, 1, 0, 0, 1, 1, 2 * R, 2 * R, R, R, Math.min(glow, 1), 0, 0, 40 + ly, it.tint || 0xffc46a, al, PIP); }
    put(x, y, num(it.a, 0), it.fx < 0 ? -1 : 1, f.u, f.v, f.du, f.dv, f.w * k, f.h * k, f.ax * k, f.ay * k, glow < 0 ? 0 : glow, dmg <= 0 ? 0 : dmg > 1 ? 1 : dmg, (f.u * 97 + f.v * 57) % 1 * 13, f.mode * 8 + ly, tint, al, f.mat);
    stats.sprites++;
  }
  const layerOf = (it) => { const l = it.layer; return l >= 0 && l <= 4 ? l | 0 : l < 0 ? 0 : l > 4 ? 4 : 1; };
  const listN = (a, m) => (a ? Math.min(a.length, m === undefined ? a.length : m) : 0);

  function rope(b, ly) {
    const dx = b.x1 - b.x0, dy = b.y1 - b.y0, w = num(b.w, 8), len = Math.hypot(dx, dy); if (!(len >= 0) || w <= 0) return;
    const W = len + w + 2, h = w + 2; put((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, Math.atan2(dy, dx), 1, 0, 0, 1, 1, W, h, W / 2, h / 2, 0, 0, 0, 24 + ly, num(b.color, 0x8a3a4a), num(b.al, 1), ROPE);
  }

  /** The live characters: figures.tex is premultiplied, finished colour; quads give a box in world units and its corner u0 v0 (upper left) and u1 v1 (lower right). */
  function figureQuads(w) {
    const list = w.figures; if (!list || !list.length) return;
    const q = figures && figures.ok !== false && figures.tex ? figures.quads : null;
    for (let i = 0; i < list.length; i++) {
      const g = q && q[i], p = popOf(list[i]); if (p && !p[0]) continue;
      if (p && g && g.w > 0 && g.h > 0) { const fx = num(list[i].x, g.x + g.w / 2), fy = num(list[i].y, g.y + g.h); put(fx, fy, 0, 1, g.u0, g.v0, g.u1 - g.u0, g.v1 - g.v0, g.w * p[0], g.h * p[1], (fx - g.x) * p[0], (fy - g.y) * p[1], 0, 0, 0, 17, 0xffffff, 1, PIP); stats.sprites++; continue; }
      if (g && g.w > 0 && g.h > 0) { put(g.x, g.y, 0, 1, g.u0, g.v0, g.u1 - g.u0, g.v1 - g.v0, g.w, g.h, 0, 0, 0, 0, 0, 17, 0xffffff, 1, PIP); stats.sprites++; continue; }
      const f = list[i], name = figName(f.id, f.pose === 'bend' || f.pose === 'poop'); if (!name) continue;
      const r = frameOf(name); if (r.mode !== 1) continue; const k = num(f.scale, 1), kx = p ? k * p[0] : k, ky = p ? k * p[1] : k;
      put(f.x, f.y, 0, f.face < 0 ? -1 : 1, r.u, r.v, r.du, r.dv, r.w * kx, r.h * ky, r.ax * kx, r.ay * ky, 0, 0, 0, 9, 0xffffff, 1, r.mat); stats.sprites++;
    }
  }
  /** How a figure that pops in (or out) is stretched: 0 not there, 1 himself; tall and thin on the way, then low and wide. */
  function popOf(f) {
    const p = num(f && f.pop, 1); if (p >= 1) return null; if (p <= 0.01) return [0, 0];
    const e = 1 - (1 - p) * (1 - p), w = 0.30 * Math.sin(p * Math.PI * 2); return [e * (1 - w), e * (1 + w)];
  }
  const figNames = Object.create(null);
  const figName = (id, bent) => { const t = figNames[id] || (figNames[id] = [`fig.${id}.cheer`, `fig.${id}.bend`]); return bent ? t[1] : t[0]; };

  const runs = { back: 0, all: 0 };
  function stream(w) {
    n = 0; const items = w.items, N = listN(items, w.itemN), fx = w.fx || {}, parts = fx.parts, M = listN(parts, fx.partN), bands = fx.bands, B = listN(bands), dots = fx.dots;
    for (let l = 0; l < 5; l++) {
      for (let i = 0; i < B; i++) if (bands[i] && bands[i].under && bands[i].layer === l) rope(bands[i], l); // below everything of its layer: the mark of the last shot
      for (let i = 0; i < N; i++) if (items[i] && layerOf(items[i]) === l) item(items[i], l);
      for (let i = 0; i < M; i++) { const p = parts[i]; if (p && (p.layer === undefined ? 4 : layerOf(p)) === l) item(p, l); }
      for (let i = 0; i < B; i++) if (bands[i] && bands[i].layer === l && !bands[i].under) rope(bands[i], l); // a band may say where it belongs; if not it lies on top
      if (l === 0) runs.back = n; if (l === 1) figureQuads(w);
    }
    for (let i = 0; i < B; i++) if (bands[i] && !(bands[i].layer >= 0)) rope(bands[i], 4);
    if (dots && dots.xy) { const m = Math.min(dots.n | 0, dots.xy.length >> 1), z = Math.max(1, 0.8 / Math.max(0.2, num(w.cam && w.cam.zoom, 1)));
      for (let i = 0; i < m; i++) { const t = i / Math.max(1, m), r = (6.2 - 3 * t) * z + 3; put(dots.xy[2 * i], dots.xy[2 * i + 1], 0, 1, 0, 0, 1, 1, 2 * r, 2 * r, r, r, 0, 0, 0, 36, 0xffffff, 1 - 0.55 * t, PIP); } }
    runs.all = n;
  }

  /* ---------------------------------------------------------------- levels */
  function setLevel(w, backdrop) {
    if (gl.isContextLost()) { world = w; back = backdrop; return; }
    H.tidy(); world = w; back = backdrop; theme = CAT.THEMES[w && w.theme] || CAT.THEMES.bathroom;
    const sky = (backdrop && backdrop.sky) || theme.sky, d = theme.dirt, c = theme.crust, k = theme.key, s0 = theme.sky[0], s1 = theme.sky[1];
    const pale = (s, i) => lin(s[i]) * 0.45 + 0.30;           // the light of the sky: its colour, washed out
    cols = {
      dirt: d.map((v) => v / 255), crust: c.map((v) => v / 255), key: k.map((v) => v * v * 1.22),
      sky: [0, 1, 2].map((i) => (pale(s0, i) * 0.6 + pale(s1, i) * 0.4) * 0.72), gnd: [0, 1, 2].map((i) => (lin(d[i]) * 0.55 + lin(s1[i]) * 0.25 + 0.03) * 0.62), s0: (sky[0] || s0).map((v) => v / 255), s1: (sky[1] || s1).map((v) => v / 255), wall: theme.wall ? 1 : 0,
      mow: theme === CAT.THEMES.garden ? 0.34 : 0, water: WATER[w && w.theme] || WATER.bathroom,
    };
    if (!(layers.length && backdrop && hung === backdrop)) hang(backdrop, w);       // the next hole of the same place: the same picture is still up
    tellFigures(); earth.set(w && w.terrain, cols); stats.bakes = earth.bakes;
  }
  function hang(backdrop, w) {
    hung = backdrop;
    for (const l of layers) gl.deleteTexture(l.t); layers = [];
    const list = ((backdrop && backdrop.layers) || []).filter((l) => l && l.canvas && l.canvas.width > 0).sort((a, b) => num(a.depth, 0) - num(b.depth, 0)).slice(0, 4);
    for (const l of list) {
      const up = l.up || (l === list[0] && UP[w && w.theme]) || null, cv = l.canvas, solid = !clearTop(cv);
      const t = H.tex(cv.width, cv.height, gl.RGBA8, { levels: 1 + Math.floor(Math.log2(Math.min(cv.width, cv.height, 16))), wrapS: l.tile === false ? gl.CLAMP_TO_EDGE : gl.REPEAT, wrapT: solid ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE });
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(T2, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(T2);
      layers.push({ t, w: cv.width * num(l.s, 1), h: cv.height * num(l.s, 1), pw: cv.width, d: Math.max(0, Math.min(1, num(l.depth, 0))), y: num(l.y, 0), up });
    }
  }
  function clearTop(cv) { try { const x = cv.getContext('2d'); if (!x) return true; const d = x.getImageData(0, 0, cv.width, 1).data; for (let i = 3; i < d.length; i += 64) if (d[i] < 250) return true; return false; } catch { return true; } }

  /* ---------------------------------------------------------------- a frame */
  const at = new Float32Array(16), lk = new Float32Array(16), upw = new Float32Array(16);
  function sizes() {
    const q = QUALITY[quality], cw = Math.max(1, canvas.width), ch = Math.max(1, canvas.height), k = Math.min(1, q.px * VIEW.w / cw, q.px * VIEW.h / ch), w = Math.round(cw * k), h = Math.round(ch * k);
    if (!screen || screen.w !== w || screen.h !== h || screen.direct !== (k === 1)) { if (screen && screen.free) screen.free(); screen = k === 1 ? { w, h, fbo: null } : H.target(w, h, [gl.RGBA8]); screen.direct = k === 1; }
    const mw = Math.round(q.mask * VIEW.w), mh = Math.round(q.mask * VIEW.h); if (!mask || mask.w !== mw || mask.h !== mh) { if (mask) { mask.free(); mask2.free(); } mask = H.target(mw, mh, [gl.RGBA8]); mask2 = H.target(mw, mh, [gl.RGBA8]); }
  }
  const light = (p) => p.v3('uKey', cols.key).v3('uSky', cols.sky).v3('uGnd', cols.gnd);

  function draw(w, time = 0, dt = 0) {
    if (gl.isContextLost() || !w) return;
    const t0 = performance.now(); if (w !== world) setLevel(w, back);
    stats.draws = 0; stats.sprites = 0; poll();
    if (figures && figFails < 3 && figures.ok !== false && figures.update) {
      const a = performance.now(); try { figures.update(w.figures || [], time, dt, num(w.cam && w.cam.zoom, 1) * Math.min(canvas.width / VIEW.w, QUALITY[quality].px)); } catch (e) { if (++figFails === 3) console.warn('[render] figures stopped:', e); } stats.figureMs = performance.now() - a;
    }
    H.tidy();
    if (timer && !running && queries.length < 4) { running = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, running); }
    earth.sync(w.terrain, cols); stats.bakes = earth.bakes; sizes();

    const cam = w.cam || {}, z = Math.max(0.05, num(cam.zoom, 1)), cx = num(cam.x, VIEW.w / 2), cy = num(cam.y, VIEW.h / 2), vw = VIEW.w / z, vh = VIEW.h / z, px = screen.w / vw;
    vx0 = cx - vw * 0.57; vx1 = cx + vw * 0.57; vy0 = cy - vh * 0.6; vy1 = cy + vh * 0.6;
    stream(w); stats.records = n;
    if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, cap * WORDS * 4, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, F32, 0, n * WORDS); }
    const figTex = (figures && figures.tex) || blank, stillTex = still ? still.t : blank, mx = 1 / (vw * EXT), my = -1 / (vh * EXT);

    // silhouettes
    gl.bindFramebuffer(gl.FRAMEBUFFER, mask.fbo); gl.viewport(0, 0, mask.w, mask.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (n > runs.back) {
      gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); point(runs.back);
      P.mask.use().tex('uA', atlasA).tex('uStill', stillTex).tex('uFig', figTex).f4('uV', cx, cy, 2 * mx, 2 * my).f2('uAs', atlasW, atlasH).f1('uPx', mask.w * mx);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n - runs.back); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); gl.bindVertexArray(null); stats.draws++;
      const u = mask.w * mx, a = Math.max(0.7, 5 * u), b = Math.max(0.9, 13 * u); // px of the two blurs
      P.blur.use().tex('uT', mask.t).f4('uD', a, 0, b, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, mask2.fbo); gl.drawArrays(gl.TRIANGLES, 0, 3);
      P.blur.tex('uT', mask2.t).f4('uD', 0, a, 0, b); gl.bindFramebuffer(gl.FRAMEBUFFER, mask.fbo); gl.drawArrays(gl.TRIANGLES, 0, 3); stats.draws += 2;
    }

    // sky and backdrop. A layer moves by f of what the camera moves, and grows by as much of its zoom. Where the camera looks below the level (`low`
    // units) the layers stay where the level's bottom is on the screen: a room does not sink into its own floor
    gl.bindFramebuffer(gl.FRAMEBUFFER, screen.fbo); gl.viewport(0, 0, screen.w, screen.h);
    const Hh = num(w.H, VIEW.h), Ww = num(w.W, VIEW.w), low = Math.max(0, cy + vh / 2 - Hh), hy = cy - low; lk.fill(0); upw.fill(0); P.back.use();
    for (let i = 0; i < 4; i++) {
      const l = layers[i]; P.back.tex('uLy', l ? l.t : blank, i); if (!l) continue;
      const f = 0.18 + 0.72 * l.d, zl = Math.pow(z, f), lw = VIEW.w / zl, lh = VIEW.h / zl, X = Ww / 2 + (cx - Ww / 2) * f - lw / 2, Y = Hh - lh + (hy - (Hh - vh / 2)) * f + low * z / zl; // where the screen's corner is on the layer
      at[i * 4] = X / l.w; at[i * 4 + 1] = (Y - (Hh - l.y - l.h)) / l.h; at[i * 4 + 2] = lw / l.w; at[i * 4 + 3] = lh / l.h;
      lk[i * 4] = Math.max(0, Math.log2((l.pw * lw) / l.w / screen.w)) + 1.1 - 0.5 * l.d; // out of focus, the far ones more
      lk[i * 4 + 1] = 1; lk[i * 4 + 2] = 1; const k = l.up; upw[i * 4 + 3] = -1e6;
      if (k) { upw[i * 4] = k.from / l.h; upw[i * 4 + 1] = k.rows / l.h; upw[i * 4 + 2] = k.shift / l.w; upw[i * 4 + 3] = k.fade / l.h; }
    }
    P.back.v4('uAt', at).v4('uLk', lk).v4('uUp', upw).tex('uMask', mask.t).tex('uField', earth.field).f2('uRes', screen.w, screen.h).v3('uSky0', cols.s0).v3('uSky1', cols.s1).f4('uCam', cx, cy, vw, vh).f4('uMk', cx, cy, mx, my).f4('uFs', earth.fw, earth.fh, earth.W, earth.H).f1('uWall', cols.wall);
    gl.drawArrays(gl.TRIANGLES, 0, 3); stats.draws++;

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const run = (first, count) => {
      if (!count) return; point(first);
      light(sprite().use()).tex('uA', atlasA).tex('uR', atlasR).tex('uStill', stillTex).tex('uFig', figTex).tex('uMask', mask.t).tex('uField', earth.field).f4('uV', cx, cy, 2 / vw, -2 / vh).f2('uAs', atlasW, atlasH).f1('uPx', px)
        .f4('uMk', cx, cy, mx, my).f4('uFs', earth.fw, earth.fh, earth.W, earth.H).f2('uRes', screen.w, screen.h).v3('uDirt', cols.dirt);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); gl.bindVertexArray(null); stats.draws++;
    };
    run(0, runs.back);
    if (earth.ok) {
      const top = Math.max(cy - vh / 2, earth.top);
      if (top < cy + vh / 2) {
        light(P.land.use()).tex('u0', earth.t0).tex('u1', earth.t1).tex('uGr', earth.grain).tex('uMask', mask.t).f4('uV', cx, cy, 2 / vw, -2 / vh).f4('uBox', cx - vw / 2, top, cx + vw / 2, cy + vh / 2)
          .f4('uMk', cx, cy, mx, my).f4('uFs', earth.fw, earth.fh, earth.W, earth.H).f2('uRes', screen.w, screen.h).f1('uLod', Math.max(0, Math.min(3, Math.log2(earth.scale / px))));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); stats.draws++;
      }
    }
    ponds(w, time, cx, cy, vw, vh, mx, my, px);
    run(runs.back, n - runs.back);
    gl.disable(gl.BLEND);
    if (!screen.direct) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, screen.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, screen.w, screen.h, 0, 0, canvas.width, canvas.height, gl.COLOR_BUFFER_BIT, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    if (running) { gl.endQuery(timer.TIME_ELAPSED_EXT); queries.push(running); running = null; }
    stats.cpu = performance.now() - t0; stats.ms = Math.max(stats.cpu, stats.gpu);
  }
  const pv = new Float32Array(PONDS * 4);
  function ponds(w, time, cx, cy, vw, vh, mx, my, px) { // blending is on, premultiplied
    const list = w.fx && w.fx.ponds, m = listN(list); if (!m || !earth.ok) return; let k = 0;
    for (let i = 0; i < m && k < PONDS; i++) {
      const p = list[i]; if (!p) continue; const x0 = +p.x0, x1 = +p.x1, y = +p.y, d = Math.max(20, num(p.depth, 120)); if (!(x1 > x0) || y !== y) continue;
      if (x1 + 30 < cx - vw / 2 || x0 - 30 > cx + vw / 2 || y + d + 30 < cy - vh / 2 || y - 34 > cy + vh / 2) continue;
      pv[k * 4] = x0; pv[k * 4 + 1] = x1; pv[k * 4 + 2] = y; pv[k * 4 + 3] = d; k++;
    }
    if (!k) return; const c = cols.water;
    light(P.water.use()).tex('uField', earth.field).tex('uMask', mask.t).f2('uGrid', earth.fw / 6, earth.fh / 6).f4('uV', cx, cy, 2 / vw, -2 / vh).f4('uMk', cx, cy, mx, my).v4('uP', pv).f4('uK', time % 3600, px, c.suds, c.pads)
      .f3('uTop', c.top[0] / 255, c.top[1] / 255, c.top[2] / 255).f3('uDeep', c.deep[0] / 255, c.deep[1] / 255, c.deep[2] / 255).v3('uDirt', cols.dirt).f2('uRes', screen.w, screen.h);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, k); stats.draws++;
  }
  function poll() {
    if (!timer) return; const bad = gl.getParameter(timer.GPU_DISJOINT_EXT);
    while (queries.length && gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE)) { const q = queries.shift(); if (!bad) { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; stats.gpu = stats.gpu ? stats.gpu * 0.8 + v * 0.2 : v; } gl.deleteQuery(q); }
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stats.lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { frames.clear(); init(); stats.lost = false; if (world) setLevel(world, back); });
  init();
  return {
    draw, setLevel, stats, gl, missing,
    resize() {},                                             // nothing to do: every frame looks at the canvas and at VIEW
    setStills(s) { stills = s || null; if (!gl.isContextLost()) { H.tidy(); putStills(); } },
    setQuality(q) { quality = Math.max(0, Math.min(2, q | 0)); if (!gl.isContextLost()) { sprite(); tellFigures(); } },
    get quality() { return quality; }, get figures() { return figures; },
  };
}
