// The Runs: everything on screen in the race. See CONTRACT.md sections 4 and 5. From Backed Up's renderer.
//
// One frame:
//   fluids   what changed of the wet poop is uploaded and blurred (fluid.js)
//   stream   every sprite, halo, figure and particle becomes one 72-byte record: floor by floor (strip 0, strip 1, then -1), in each layer by layer
//   floors   for each strip, cut to its rectangle: its corridor in one pass, its records, its fluids, and what goes by in front
//   over     what has strip -1, cut to nothing
//
// In a layer: items, particles, figures, fluids. A figure or a thing without a layer is in 1, a particle in 4. A strip nobody has is -1.
// How textures must come: see `page` (the atlas), `hang` (the corridor) and `figureQuads` below.
import * as CAT from '../core/catalog.js';
import { helpers } from './gl.js';
import { WAY_VS, WAY_FS, NEAR_FS, SPR_VS, SPR_FS } from './shaders.js';
import { createFluids } from './fluid.js';

const VIEW = CAT.VIEW;                                       // LIVE: { w, h } of the sheet, 1600 x 900 lying down, 900 x 1035..2000 upright. Never keep a copy
const WORDS = 18;
const QUALITY = [
  { px: 0.6, relief: 0 },                                   // px: at most so many pixels to a unit of the sheet; relief: steps of the small shadows
  { px: 0.8, relief: 2 },
  { px: 1.2, relief: 3 },
];
const PACE = { wall: 0.34, mid: 0.78, front: 1.5 };          // how fast each passes, the lanes being 1
const lin = (v) => { const c = v / 255; return c * (c * (c * 0.3053 + 0.6822) + 0.0125); };
const num = (v, d) => (v === undefined || v !== v || v === null ? d : +v);

/* how each thing takes light: rough, shine, clear coat, light creeping round inside. By the longest matching start of its name */
const MATS = Object.entries({
  '': [0.6, 0.35, 0.05, 0.3], 'thing.block': [0.85, 0.12, 0, 0.45], 'thing.low': [0.24, 0.7, 0.42, 0.3], 'thing.wall': [0.22, 0.75, 0.5, 0.2], 'thing.poo': [0.24, 0.7, 0.42, 0.4], snack: [0.24, 0.7, 0.42, 0.45], finish: [0.3, 0.6, 0.3, 0.2], divider: [0.5, 0.4, 0.1, 0.25], gap: [0.4, 0.5, 0.2, 0.3],
  'thing.flyer': [0.6, 0.35, 0.05, 0.4], 'thing.roller': [0.7, 0.25, 0.05, 0.4], 'thing.jet': [0.26, 0.7, 0.45, 0.2], 'thing.lob': [0.24, 0.7, 0.42, 0.4], warn: [0.3, 0.6, 0.3, 0.35], target: [0.4, 0.5, 0.2, 0.4], smear: [0.22, 0.85, 0.55, 0.35],
  beat: [0.5, 0.3, 0, 0.6], shadow: [1, 0, 0, 0], splat: [0.25, 0.8, 0.5, 0.35], drop: [0.18, 0.9, 0.8, 0.4], puff: [1, 0, 0, 1], spark: [0.3, 0.6, 0.3, 0.6], star: [0.85, 0.12, 0, 0.45], stink: [1, 0, 0, 1],
}).sort((a, b) => b[0].length - a[0].length);
const matOf = (name) => (MATS.find((m) => name.startsWith(m[0])) || MATS[MATS.length - 1])[1].map((v) => Math.round(v * 255));

/** size of a thing the art does not know */
const SIZES = { 'thing.block': [90, 190], 'thing.low': [110, 60], 'thing.wall': [80, 70], 'thing.poo': [80, 50], 'thing.flyer': [96, 76], 'thing.roller': [96, 84], 'thing.jet': [150, 90], 'thing.jet.drain': [150, 50], 'thing.lob': [80, 80], warn: [70, 90], target: [130, 50], smear: [200, 50], snack: [60, 60], 'finish.arch': [260, 520], 'finish.stall': [300, 420], 'finish.door': [140, 300], 'finish.sign': [90, 40], beat: [26, 26], 'beat.bar': [110, 14], divider: [1700, 56], gap: [150, 60], shadow: [160, 40], splat: [80, 80], drop: [12, 14], puff: [50, 50], spark: [36, 36], fig: [80, 150] };
const STANDS = /^(thing\.(block|low|wall|poo|roller)|finish\.arch|finish\.stall)/;           // these are held by the middle of their bottom edge
const boxOf = (name) => { for (let n = name; n; n = n.slice(0, Math.max(0, n.lastIndexOf('.')))) if (SIZES[n]) return SIZES[n]; return [40, 40]; };
const NOBODY = { items: [], itemN: 0, figures: [], fluids: [], fx: {}, theme: 'bathroom', strips: [{ x: 0, y: 0, w: 1600, h: 900, scroll: 0, beatPx: 180, laneY: [0, 0, 0], beat: 0.9 }] };      // drawn while there is no stage: an empty corridor going slowly by
function nobody(theme, time) { const n = NOBODY, s = n.strips[0], h = s.h = VIEW.h; s.w = VIEW.w; s.scroll = time * 60 % 1e5; for (let i = 0; i < 3; i++) s.laneY[i] = h - 255 + i * 90; n.theme = theme || n.theme; return n; }

export function createRenderer(canvas, opts = {}) {
  const attrs = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve };
  const gl = canvas.getContext('webgl2', attrs);
  if (!gl) throw new Error('This game needs WebGL2');
  const T2 = gl.TEXTURE_2D, art = opts.art || null;
  const stats = { ms: 0, gpu: 0, cpu: 0, draws: 0, sprites: 0, records: 0, figureMs: 0, uploads: 0, lost: false };
  let quality = opts.quality === undefined ? 1 : Math.max(0, Math.min(2, opts.quality | 0));

  // everything on the card; made again if the browser takes the context away and gives it back
  let H, P, wet, timer, vao, vbo, atlasA, atlasR, still, blank, screen, figures = null;
  let atlasW = 1, atlasH = 1, cap = 0, F32, U8, way = null, aniso = null, stills = null, world = null, back = null, theme = null, cols = null, hung = null;      // way: the corridor on the card, hung: whose it is
  const frames = new Map(), missing = new Set();             // name -> how to draw it; names nobody painted (they are skipped)
  const queries = []; let running = null, figFails = 0;

  function init() {
    H = helpers(gl); H.tidy(); timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'); queries.length = 0; running = null;
    aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    P = { way: H.program('corridor', WAY_FS, WAY_VS), near: H.program('near', NEAR_FS, WAY_VS), spr: QUALITY.map(() => null) };
    blank = H.tex(1, 1, gl.RGBA8); vao = gl.createVertexArray(); vbo = null; cap = 0; screen = null; still = null; way = null; hung = null;
    wet = createFluids(H); grow(1400);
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
      const b = boxOf(s); f = { mode: fig || atlasA !== blank ? -1 : 6, u: 0, v: 0, du: 1, dv: 1, w: b[0], h: b[1], ax: b[0] / 2, ay: STANDS.test(s) ? b[1] : b[1] / 2, mat: matOf('') }; missing.add(s); // a name (or a still) nobody painted is left out and noted in `missing`; only with no art at all are there boxes
    }
    f.r = Math.hypot(Math.max(f.ax, f.w - f.ax), Math.max(f.ay, f.h - f.ay)); frames.set(name, f); return f;
  }
  function put(x, y, a, flip, u, v, du, dv, w, h, ax, ay, glow, mode, tint, al, mat) {
    if (n >= cap) { const old = F32; const p = n; grow(cap * 2); F32.set(old); n = p; }
    const o = n * WORDS, f = F32, b = o * 4 + 64;
    f[o] = x; f[o + 1] = y; f[o + 2] = a; f[o + 3] = flip; f[o + 4] = u; f[o + 5] = v; f[o + 6] = du; f[o + 7] = dv; f[o + 8] = w; f[o + 9] = h; f[o + 10] = ax; f[o + 11] = ay;
    f[o + 12] = glow; f[o + 13] = mode; f[o + 14] = f[o + 15] = 0;
    U8[b] = (tint >> 16) & 255; U8[b + 1] = (tint >> 8) & 255; U8[b + 2] = tint & 255; U8[b + 3] = al >= 1 ? 255 : al <= 0 ? 0 : al * 255;
    U8[b + 4] = mat[0]; U8[b + 5] = mat[1]; U8[b + 6] = mat[2]; U8[b + 7] = mat[3]; n++;
  }
  const PIP = [90, 90, 0, 128];
  function item(it) {
    const x = +it.x, y = +it.y; if (!(x === x && y === y)) return;
    const k = num(it.k, 1), al = num(it.al, 1); if (al <= 0.004 || !(k > 0)) return;
    const qx = k * num(it.kx, 1), qy = k * num(it.ky, 1), f = frameOf(it.s), r = f.r * Math.max(qx, qy); if (f.mode < 0 || x + r < vx0 || x - r > vx1 || y + r < vy0 || y - r > vy1) return;
    const glow = num(it.glow, 0), tint = it.tint ? it.tint : 0xffffff;
    if (glow > 0.01) { const R = (Math.min(f.w, f.h) * 0.62 + 34) * k; put(x, y, 0, 1, 0, 0, 1, 1, 2 * R, 2 * R, R, R, Math.min(glow, 1), 5, it.tint || 0xffc46a, al, PIP); }
    put(x, y, num(it.a, 0), it.fx < 0 ? -1 : 1, f.u, f.v, f.du, f.dv, f.w * qx, f.h * qy, f.ax * qx, f.ay * qy, glow < 0 ? 0 : glow, f.mode, tint, al, f.mat);
    stats.sprites++;
  }
  const layerOf = (it) => { const l = it.layer; return l >= 0 && l <= 4 ? l | 0 : l < 0 ? 0 : l > 4 ? 4 : 1; };
  const listN = (a, m) => (a ? Math.min(a.length, m === undefined ? a.length : m) : 0);

  const lay4 = (l) => (l === undefined ? 4 : l >= 0 && l <= 4 ? l | 0 : 4), stripOf = (o) => ((o.strip === 0 || o.strip === 1) && floors[o.strip] ? o.strip : -1);

  /** The live characters: figures.tex is premultiplied, finished colour; quads give a box in world units and its corner u0 v0 (upper left) and u1 v1 (lower right).
      `squash` -1..1: low and wide .. tall and thin, about the feet; `glow`: a halo behind; `al`. */
  function figureQuads(list, strip, ly) {
    const q = figures && figures.ok !== false && figures.tex ? figures.quads : null;
    for (let i = 0; i < list.length; i++) {
      const f = list[i]; if (!f || stripOf(f) !== strip || layerOf(f) !== ly) continue; const g = q && q[i], x = +f.x, y = +f.y, sq = Math.max(-1, Math.min(1, num(f.squash, 0))), kx = 1 - 0.20 * sq, ky = 1 + 0.20 * sq, k = num(f.scale, 1), al = num(f.al, 1), glow = Math.max(0, num(f.glow, 0)), tint = f.tint || 0xffffff; if (!(x === x && y === y) || al <= 0) continue;
      if (glow > 0.01) { const R = 120 * k; put(x, y - 70 * k, 0, 1, 0, 0, 1, 1, 2 * R, 2 * R, R, R, Math.min(1, glow), 5, 0xffc46a, al, PIP); }
      if (g && g.w > 0 && g.h > 0) { put(x, y, 0, 1, g.u0, g.v0, g.u1 - g.u0, g.v1 - g.v0, g.w * kx, g.h * ky, (x - g.x) * kx, (y - g.y) * ky, glow * 0.5, 2, tint, al, PIP); stats.sprites++; continue; }
      if (figures && figures.ok !== false && !figFails) continue; const r = frameOf(`fig.${f.id}.${stillOf(f.pose)}`); if (r.mode !== 1) continue;
      put(x, y, 0, f.face < 0 ? -1 : 1, r.u, r.v, r.du, r.dv, r.w * k * kx, r.h * k * ky, r.ax * k * kx, r.ay * k * ky, 0, 1, tint, al, r.mat); stats.sprites++;
    }
  }
  const stillOf = (p) => (p === 'jump' || p === 'boost' ? 'jump' : p === 'trip' || p === 'down' || p === 'slip' ? 'down' : p === 'run' || p === 'getup' ? 'run' : 'wait');      // the only pictures there are when nobody can be alive

  const ends = new Int32Array(15); let floors = [];           // where in the stream each layer ends: floor 0, floor 1, over all
  function stream(w, box) {
    n = 0; const items = w.items, N = listN(items, w.itemN), fx = w.fx || {}, parts = fx.parts, M = listN(parts, fx.partN), figs = w.figures || [];
    for (let j = 0; j < 3; j++) { const s = j < 2 ? j : -1, b = s < 0 ? box : floors[s]; if (b) { vx0 = b.x; vy0 = b.y; vx1 = b.x + b.w; vy1 = b.y + b.h; }
      for (let l = 0; l < 5; l++) { if (b) {
        for (let i = 0; i < N; i++) { const o = items[i]; if (o && stripOf(o) === s && layerOf(o) === l) item(o); }
        for (let i = 0; i < M; i++) { const o = parts[i]; if (o && stripOf(o) === s && lay4(o.layer) === l) item(o); }
        figureQuads(figs, s, l); } ends[j * 5 + l] = n; } }
  }

  /* ---------------------------------------------------------------- levels */
  function setLevel(w, backdrop) {
    if (gl.isContextLost()) { world = w; back = backdrop; return; }
    H.tidy(); world = w; back = backdrop; theme = CAT.THEMES[w && w.theme] || CAT.THEMES.bathroom;
    const sky = (backdrop && backdrop.sky) || theme.sky, d = theme.dirt, k = theme.key, s0 = theme.sky[0], s1 = theme.sky[1];
    const pale = (s, i) => lin(s[i]) * 0.45 + 0.30;           // the light of the sky: its colour, washed out
    cols = {
      key: k.map((v) => v * v * 1.22),
      sky: [0, 1, 2].map((i) => (pale(s0, i) * 0.6 + pale(s1, i) * 0.4) * 0.72), gnd: [0, 1, 2].map((i) => (lin(d[i]) * 0.55 + lin(s1[i]) * 0.25 + 0.03) * 0.62), s0: (sky[0] || s0).map((v) => v / 255), s1: (sky[1] || s1).map((v) => v / 255), c0: d.map((v) => v / 255), c1: theme.crust.map((v) => v / 255),
    };
    if (!backdrop || hung !== backdrop) hang(backdrop);         // the next race in the same place: the same pictures are still up
    tellFigures(); wet.drop();
  }
  /** The corridor: art.backdrop(theme) = { wall, mid, floor, front }, each { canvas, w, h: units } joining end to end sideways; floor.rows: units from its top: that top, the four edges of the lanes, its end. */
  function hang(b) {
    hung = b; if (way) for (const k in way) gl.deleteTexture(way[k].t); way = null; if (!b || !b.floor || !b.floor.canvas) return; way = {};
    for (const k of ['wall', 'mid', 'floor', 'front']) { const l = b[k], cv = l && l.canvas; if (!cv || !(cv.width > 0)) { way[k] = { t: H.tex(1, 1, gl.RGBA8), w: 1e4, h: 1, px: 1 }; continue; }
      const t = H.tex(cv.width, cv.height, gl.RGBA8, { levels: 1 + Math.floor(Math.log2(Math.min(cv.width, cv.height, 32))), wrapS: gl.REPEAT }); if (k === 'floor' && aniso) gl.texParameterf(T2, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(T2, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(T2);
      way[k] = { t, w: num(l.w, cv.width), h: num(l.h, cv.height), px: cv.width / num(l.w, cv.width), rows: l.rows }; }
  }
  const ROWS = [0, 36, 99.1, 162.2, 225.3, 289], eS = new Float32Array(6), eR = new Float32Array(6), one = (v) => v - Math.floor(v);
  /** One floor's scenery. s: a strip. Its lanes may be anywhere and as deep as they like: the picture is stretched to them, and two tiles are always a beat long. */
  function corridor(s, V, px) {
    const Y = s.laneY, g0 = Y[1] - Y[0], g1 = Y[2] - Y[1], f = way && way.floor, rows = (f && f.rows) || ROWS, Rh = rows[5], z = (g0 + g1) / 2 / 63.1, up = 0.56 * z, x0 = num(s.x, 0), sc = num(s.scroll, 0);
    eS[1] = Y[0] - g0 / 2; eS[2] = Y[0] + g0 / 2; eS[3] = Y[1] + g1 / 2; eS[4] = Y[2] + g1 / 2; eS[0] = eS[1] - (rows[1] - rows[0]) * up; eS[5] = eS[4] + (rows[5] - rows[4]) * up; for (let i = 0; i < 6; i++) eR[i] = rows[i] / Rh;
    const X = s.laneX, skew = X ? (X[0] - X[2]) / (g0 + g1) : 0, fw = 8 * num(s.beatPx, 180), see = Math.max(1, eS[0] - s.y);       // the picture is 16 tiles
    P.way.use().f4('uV', ...V).f4('uBox', s.x, s.y, s.w, s.h).f2('uRes', screen.w, screen.h).v3('uSky0', cols.s0).v3('uSky1', cols.s1).v3('uC0', cols.c0).v3('uC1', cols.c1);
    gl.uniform1fv(P.way.u.uE, eS); gl.uniform1fv(P.way.u.uR, eR); P.way.f4('uF', one((sc - x0) / fw), 1 / fw, skew, Y[1]).f4('uP', one(num(s.beat, 0.9)), px, way ? 1 : 0, s.y > 1 ? 1 : 0);
    s.lk = 0; if (way) {
      const w = way.wall, m = way.mid, kw = Math.max((see + 12 * up) / w.h * 1.02, Math.min(1, Math.max(0.42, see / 340))), km = Math.max(0.48, Math.min(1.1, kw * 1.05)), wb = eS[0] + 14 * up, mb = eS[0] + 27 * up;
      P.way.tex('uWall', w.t).tex('uMid', m.t).tex('uFloor', f.t).f4('uWl', one(((sc * PACE.wall - x0) / kw) / w.w), 1 / kw / w.w, wb - w.h * kw, 1 / kw / w.h).f4('uMd', one(((sc * PACE.mid - x0) / km) / m.w), 1 / km / m.w, mb - m.h * km, 1 / km / m.h)
        .f2('uLod', Math.max(0, Math.log2(w.px / kw / px)) + 0.4, Math.max(0, Math.log2(m.px / km / px)) + 0.15); }
    else P.way.tex('uWall', blank).tex('uMid', blank).tex('uFloor', blank);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); stats.draws++;
  }
  /** What goes by in front. Never higher than a little below the near lane's ground line. */
  function near(s, V, px) {
    if (!way) return; const l = way.front, Y = s.laneY, g = Y[2] - Y[1], k = Math.max(0.6, Math.min(1.5, g / 84)), end = s.y + s.h, top = Math.max(Y[2] + g * 0.22, end + 14 * k - l.h * k); if (top > end) return;
    P.near.use().tex('uT', l.t).f4('uV', ...V).f4('uBox', s.x, top, s.w, end - top).f4('uAt', one(((num(s.scroll, 0) * PACE.front - s.x) / k) / l.w), 1 / k / l.w, top, 1 / k / l.h).f1('uLod', Math.max(0, Math.log2(l.px / k / px))); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); stats.draws++;
  }

  /* ---------------------------------------------------------------- a frame */
  function sizes() {
    const q = QUALITY[quality], cw = Math.max(1, canvas.width), ch = Math.max(1, canvas.height), k = Math.min(1, q.px * VIEW.w / cw, q.px * VIEW.h / ch), w = Math.round(cw * k), h = Math.round(ch * k);
    if (!screen || screen.w !== w || screen.h !== h || screen.direct !== (k === 1)) { if (screen && screen.free) screen.free(); screen = k === 1 ? { w, h, fbo: null } : H.target(w, h, [gl.RGBA8]); screen.direct = k === 1; }
  }
  const light = (p) => p.v3('uKey', cols.key).v3('uSky', cols.sky).v3('uGnd', cols.gnd);

  function draw(w, time = 0, dt = 0) {
    if (gl.isContextLost()) return; if (!w) w = nobody(world && world.theme, time);
    const t0 = performance.now(); if (w !== world) setLevel(w, back);
    stats.draws = 0; stats.sprites = 0; poll();
    if (figures && figFails < 3 && figures.ok !== false && figures.update) {
      const a = performance.now(); try { figures.update(w.figures || [], time, dt, num(w.cam && w.cam.zoom, 1) * Math.min(canvas.width / VIEW.w, QUALITY[quality].px)); } catch (e) { if (++figFails === 3) console.warn('[render] figures stopped:', e); } stats.figureMs = performance.now() - a;
    }
    H.tidy();
    if (timer && !running && queries.length < 4) { running = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, running); }
    wet.sync(w.fluids); stats.uploads = wet.uploads; sizes();

    const cam = w.cam || {}, z = Math.max(0.05, num(cam.zoom, 1)), cx = num(cam.x, VIEW.w / 2), cy = num(cam.y, VIEW.h / 2), vw = VIEW.w / z, vh = VIEW.h / z, px = screen.w / vw;
    floors = (w.strips || []).slice(0, 2).map((s) => (s && s.w > 0 && s.h > 0 && s.laneY && s.laneY[2] > s.laneY[0] ? s : null));
    stream(w, { x: cx - vw / 2, y: cy - vh / 2, w: vw, h: vh }); stats.records = n;
    if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, cap * WORDS * 4, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, F32, 0, n * WORDS); }
    const figTex = (figures && figures.tex) || blank, stillTex = still ? still.t : blank, V = [cx, cy, 2 / vw, -2 / vh];
    gl.bindFramebuffer(gl.FRAMEBUFFER, screen.fbo); gl.viewport(0, 0, screen.w, screen.h); gl.clearColor(...cols.s1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const run = (first, count) => {
      if (count <= 0) return; point(first);
      light(sprite().use()).tex('uA', atlasA).tex('uR', atlasR).tex('uStill', stillTex).tex('uFig', figTex).f4('uV', ...V).f2('uAs', atlasW, atlasH).f1('uPx', px).f2('uRes', screen.w, screen.h);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); gl.bindVertexArray(null); stats.draws++;
    };
    const o = { V, stripOf, px, time, light, w: screen.w, h: screen.h }, F = w.fluids; let from = 0;
    for (let j = 0; j < 3; j++) {
      const s = j < 2 ? floors[j] : null, id = j < 2 ? j : -1; if (j < 2 && !s) continue;
      if (s) { const x0 = Math.round((s.x - cx + vw / 2) * px), x1 = Math.round((s.x + s.w - cx + vw / 2) * px), py = screen.h / vh, y0 = Math.round((s.y - cy + vh / 2) * py), y1 = Math.round((s.y + s.h - cy + vh / 2) * py); gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, screen.h - y1, Math.max(0, x1 - x0), Math.max(0, y1 - y0)); gl.disable(gl.BLEND); corridor(s, V, px); }
      gl.enable(gl.BLEND);
      for (let l = 0; l < 5; l++) { const e = ends[j * 5 + l]; let any = false; if (F) for (let i = 0; i < F.length && i < 4; i++) if (F[i] && stripOf(F[i]) === id && (F[i].layer >= 0 ? Math.min(4, F[i].layer | 0) : 2) === l) any = true;
        if (!any && l < 4) continue; run(from, e - from); from = e; if (any) stats.draws += wet.draw(F, id, l, o); }
      if (s) { near(s, V, px); gl.disable(gl.SCISSOR_TEST); }
    }
    gl.disable(gl.BLEND);
    if (!screen.direct) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, screen.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, screen.w, screen.h, 0, 0, canvas.width, canvas.height, gl.COLOR_BUFFER_BIT, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    if (running) { gl.endQuery(timer.TIME_ELAPSED_EXT); queries.push(running); running = null; }
    stats.cpu = performance.now() - t0; stats.ms = Math.max(stats.cpu, stats.gpu);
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
