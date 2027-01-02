// Pooraoke: the picture. See CONTRACT.md, sections 4 and 6. From the Studio's renderer, and Backed Up's and Poo Golf's before it. The words of a song are not here: they are on a canvas of their own.
//
// One frame:
//   fluids   what changed of the wet poop is uploaded and blurred (fluid.js)
//   stream   every sprite, rope, pip, halo, figure, particle and beam of light becomes one 72-byte record, in drawing order
//   mask     the silhouettes of what is on the stage, a quarter size, blurred: all soft shadows come from it. mirror: the same in colour, for a shining floor
//   set      sky, wall, floor, shadows and reflections in one full-screen pass, and how dark the room is (shaders.js, BACK_FS; the camera's geometry is art/lens.js)
//   layers 0 to 4, each: under-bands, items, particles, bands, figures (the furthest first), its fluids, and then its light (`add: 1`). As few draw calls as the fluids allow
//   front    what stands close to the lens, far out of focus
//
// stage.light = { dim: 0..1, wash: [r, g, b] 0..1, spot: { x, y, r } | null }, all of it optional. An entry of stage.figures (and a thing that stands on the floor) may carry
// `z`, how far behind the stage plane it stands (units of a frame whose short side is 900, as the show counts): it decides who is in front and where the shadow and the mirror image lie.
// The canvas is drawn at whatever size it has. How textures must come: see `page` (the atlas) and `figureQuads` below.
import * as CAT from '../core/catalog.js';
import { lensOf } from '../art/lens.js';
import { helpers } from './gl.js';
import { BACK_FS, SPR_VS, SPR_FS, MASK_FS, FLAT_FS, BLUR_FS, QUAD_FS, WORD_VS } from './shaders.js';
import { createFluids } from './fluid.js';
import { MUD } from './muck.js';
import { OLD_POO } from '../core/look.js';

const VIEW = CAT.VIEW;                                       // LIVE: { w, h } of the frame. Never keep a copy
const WORDS = 18, EXT = 1.14;                                // EXT: how much more than the screen the shadow mask covers
const QUALITY = [                                            // mask: px to a unit in the shadow mask; relief: how far sprites shade themselves; mirror: does the floor shine
  { mask: 0.16, relief: 0, mirror: 0 }, { mask: 0.24, relief: 2, mirror: 0.2 }, { mask: 0.3, relief: 3, mirror: 0.28 },
];
const lin = (v) => { const c = v / 255; return c * (c * (c * 0.3053 + 0.6822) + 0.0125); };
const num = (v, d) => (v === undefined || v !== v || v === null ? d : +v);

/* how each thing takes light: rough, shine, clear coat, light creeping round inside. By the longest matching start of its name */
const MATS = Object.entries({
  '': [0.6, 0.35, 0.05, 0.3], prop: [0.5, 0.4, 0.06, 0.3], 'prop.box': [0.9, 0.1, 0, 0.3], 'prop.roll': [0.9, 0.1, 0, 0.45], pile: [0.34, 0.62, 0.16, 0.5], pellet: [0.4, 0.5, 0.1, 0.4], cube: [0.62, 0.35, 0.04, 0.25], shadow: [1, 0, 0, 0],
  ball: [0.16, 0.95, 0.75, 0.1], 'prop.mic': [0.3, 0.7, 0.35, 0.3], 'prop.speaker': [0.6, 0.35, 0.05, 0.3], note: [0.3, 0.6, 0.3, 0.6], confetti: [0.5, 0.4, 0.1, 0.7],
  splat: [0.25, 0.8, 0.5, 0.35], drop: [0.18, 0.9, 0.8, 0.4], puff: [1, 0, 0, 1], steam: [1, 0, 0, 1], spark: [0.3, 0.6, 0.3, 0.6], star: [0.3, 0.6, 0.3, 0.45],
}).sort((a, b) => b[0].length - a[0].length);
if (!OLD_POO) for (const m of MATS) { const v = { pile: [0.82, 0.22, 0, 0.3], pellet: [0.85, 0.2, 0, 0.3], cube: [0.85, 0.2, 0, 0.25], splat: [0.7, 0.3, 0.04, 0.3], drop: [0.62, 0.35, 0.05, 0.3] }[m[0]]; if (v) m[1] = v; }      // nothing that comes out of anybody is glazed
const matOf = (name) => (MATS.find((m) => name.startsWith(m[0])) || MATS[MATS.length - 1])[1].map((v) => Math.round(v * 255));

/** size of a thing the art does not know */
const boxOf = (name) => { const p = CAT.PROPS[String(name).slice(5)]; return p ? [p.w, p.h] : [44, 44]; };
const POO = 0x8a5630, BROWN = /^(pile|pellet|cube|splat)/, MUCKY = OLD_POO ? /^$/ : /^(pile|pellet|cube|splat|drop)/;                                              // poop nobody gave a colour
const NOBODY = { items: [], itemN: 0, figures: [], fluids: [], fx: {}, theme: 'club' };                     // drawn while there is no stage

export function createRenderer(canvas, opts = {}) {
  const attrs = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve };
  const gl = canvas.getContext('webgl2', attrs);
  if (!gl) throw new Error('The stage needs WebGL2');
  const T2 = gl.TEXTURE_2D, art = opts.art || null;
  const stats = { ms: 0, gpu: 0, cpu: 0, draws: 0, sprites: 0, records: 0, figureMs: 0, uploads: 0, lost: false };
  let quality = opts.quality === undefined ? 1 : Math.max(0, Math.min(2, opts.quality | 0));

  // everything on the card; made again if the browser takes the context away and gives it back
  let H, P, wet, timer, vao, vbo, atlasA, atlasR, blank, mask, mask2, mirror, figures = null;
  let atlasW = 1, atlasH = 1, cap = 0, F32, U8, layers = [], fronts = [], floor = null, world = null, back = null, theme = null, cols = null, hung = '';      // hung: the place whose backdrop is on the card
  const frames = new Map(), missing = new Set();             // name -> how to draw it; names nobody painted
  const queries = []; let running = null, figFails = 0;

  function init() {
    H = helpers(gl); H.tidy(); timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'); queries.length = 0; running = null;
    P = { back: H.program('back', BACK_FS), mask: H.program('mask', MASK_FS, SPR_VS), blur: H.program('blur', BLUR_FS), flat: H.program('flat', FLAT_FS(), SPR_VS), quad: H.program('quad', QUAD_FS, WORD_VS), spr: QUALITY.map(() => null) };
    blank = H.tex(1, 1, gl.RGBA8); vao = gl.createVertexArray(); vbo = null; cap = 0; mask = mask2 = mirror = null; layers = []; fronts = []; floor = null; hung = '';
    wet = createFluids(H); grow(1400);
    atlasA = atlasR = blank; atlasW = atlasH = 1;
    if (art && art.atlas && art.atlas.albedo && art.atlas.relief) page(art.atlas.albedo, art.atlas.relief);
    figures = null; figFails = 0;
    if (opts.figures) { try { figures = opts.figures(gl) || null; } catch (e) { console.warn('[render] figures:', e); } H.tidy(); }
  }
  const tellFigures = () => { const f = figures; if (!f) return; try { if (f.setQuality) f.setQuality(quality); if (f.setLight && theme) f.setLight(theme.key); } catch (e) { console.warn('[render] figures:', e); } H.tidy(); };   // both are optional
  const sprite = () => P.spr[quality] || (P.spr[quality] = H.program('sprite', SPR_FS(QUALITY[quality].relief, OLD_POO ? '' : MUD), SPR_VS));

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
    const s = String(name), src = art && art.frames && art.frames[s];
    if (src && src.w > 0 && src.h > 0 && atlasA !== blank) {
      const k = src.s || 1; f = { mode: 0, u: src.x / atlasW, v: src.y / atlasH, du: src.w / atlasW, dv: src.h / atlasH, w: src.w * k, h: src.h * k, ax: num(src.ax, src.w / 2) * k, ay: num(src.ay, src.h / 2) * k, mat: matOf(s), brown: BROWN.test(s), mud: MUCKY.test(s) };
    } else {
      const b = boxOf(s); f = { mode: 6, u: 0, v: 0, du: 1, dv: 1, w: b[0], h: b[1], ax: b[0] / 2, ay: /^(prop|pile)/.test(s) ? b[1] : b[1] / 2, mat: matOf('') }; missing.add(s);
    }
    f.own = s === 'ball' ? 0.75 : /^(confetti|note|spark|star|heart)/.test(s) ? 0.5 : 0; f.r = Math.hypot(Math.max(f.ax, f.w - f.ax), Math.max(f.ay, f.h - f.ay)); frames.set(name, f); return f;
  }
  function put(x, y, a, flip, u, v, du, dv, w, h, ax, ay, glow, none, seed, code, tint, al, mat) {
    if (n >= cap) { const old = F32; const p = n; grow(cap * 2); F32.set(old); n = p; }
    const o = n * WORDS, f = F32, b = o * 4 + 64;
    f[o] = x; f[o + 1] = y; f[o + 2] = a; f[o + 3] = flip; f[o + 4] = u; f[o + 5] = v; f[o + 6] = du; f[o + 7] = dv; f[o + 8] = w; f[o + 9] = h; f[o + 10] = ax; f[o + 11] = ay;
    f[o + 12] = glow; f[o + 13] = none; f[o + 14] = seed; f[o + 15] = code;
    U8[b] = (tint >> 16) & 255; U8[b + 1] = (tint >> 8) & 255; U8[b + 2] = tint & 255; U8[b + 3] = al >= 1 ? 255 : al <= 0 ? 0 : al * 255;
    U8[b + 4] = mat[0]; U8[b + 5] = mat[1]; U8[b + 6] = mat[2]; U8[b + 7] = mat[3]; n++;
  }
  /** light: added to what is there, nothing of it is lit or in anybody's shadow */
  function glare(it, ly) {
    const x = +it.x, y = +it.y, f = frameOf(it.s), k = num(it.k, 1), al = num(it.al, 1); if (f.mode) return item(it, ly); if (!(x === x && y === y && k > 0) || al <= 0.004) return;
    const qx = k * num(it.kx, 1), qy = k * num(it.ky, 1), r = f.r * Math.max(qx, qy); if (x + r < vx0 || x - r > vx1 || y + r < vy0 || y - r > vy1) return;
    put(x, y, num(it.a, 0), it.fx < 0 ? -1 : 1, f.u, f.v, f.du, f.dv, f.w * qx, f.h * qy, f.ax * qx, f.ay * qy, 0, 0, 0, 56 + Math.max(1, ly), it.tint || 0xffffff, al, f.mat); stats.sprites++;
  }
  const bell = (r) => (r >= 1 ? 0 : (1 - r * r) ** 2), CATCH = [0, 0, 0, 128];
  /** how much of the lamps somebody catches who stands with the feet at x, y and is h tall: what a beam or a pool of light has at that place (the shapes are the art's: art/index.js, LIGHTS) */
  function caught(x, y, h) {
    let r = 0, g = 0, b = 0; for (let i = 0; i < lamps.length; i++) { const l = lamps[i], k = num(l.k, 1), qx = k * num(l.kx, 1), qy = k * num(l.ky, 1); let m = 0;
      if (l.s === 'pool') m = 0.7 * bell(Math.hypot((x - l.x) / (170 * qx), (y - l.y) / (60 * qy)));
      else { const a = num(l.a, 0), dx = x - l.x, dy = y - h * 0.55 - l.y, t = (dy * Math.cos(a) - dx * Math.sin(a)) / (600 * qy), u = Math.abs(dx * Math.cos(a) + dy * Math.sin(a)); if (t > 0 && t < 1.15) m = bell(u / ((7 + 56 * t) * qx + h * 0.2)) * Math.min(1, 1.9 * (1.15 - t)); }
      if (m > 0) { const c = l.tint || 0xffffff; m *= Math.min(1, num(l.al, 1)); r += m * (c >> 16 & 255); g += m * (c >> 8 & 255); b += m * (c & 255); } }
    CATCH[0] = Math.min(255, r); CATCH[1] = Math.min(255, g); CATCH[2] = Math.min(255, b); return CATCH;
  }
  /** what stands off the stage plane: its shadow and mirror image are found one by one (BACK_FS) */
  function behind(x0, x1, top, z, al) { const i = deepN * 4, y = Ln.line(z * Math.min(VIEW.w, VIEW.h) / 900); if (deepN >= 8 || y < eye[1] + 8) return 0; const zf = eye[2] * ((CAT.STAGE.floor * VIEW.h - eye[1]) / (y - eye[1]) - 1); deep.set([x0, x1, top, y], i); deepZ.set([zf, 1 + zf / eye[2], al, 0], i); deepN++; return 1; }
  const PIP = [90, 90, 0, 128], ROPE = [90, 130, 40, 90];
  function item(it, ly) {
    const x = +it.x, y = +it.y; if (!(x === x && y === y)) return;
    const k = num(it.k, 1), al = num(it.al, 1); if (al <= 0.004 || !(k > 0)) return;
    const qx = k * num(it.kx, 1), qy = k * num(it.ky, 1), f = frameOf(it.s), r = f.r * Math.max(qx, qy); if (x + r < vx0 || x - r > vx1 || y + r < vy0 || y - r > vy1) return;
    const glow = num(it.glow, 0), tint = it.tint ? it.tint : f.brown ? POO : 0xffffff, a = num(it.a, 0), flip = it.fx < 0 ? -1 : 1;
    if (glow > 0.01) { const R = (Math.min(f.w, f.h) * 0.62 + 34) * k; put(x, y, 0, 1, 0, 0, 1, 1, 2 * R, 2 * R, R, R, Math.min(glow, 1), 0, 0, 40 + ly, it.tint || 0xffc46a, al, PIP); }
    const off = Math.abs(it.z) > 8 && ly > 0 ? behind(x - f.ax * qx, x + (f.w - f.ax) * qx, y - f.ay * qy, +it.z, al) : 0;
    put(x, y, a, flip, f.u, f.v, f.du, f.dv, f.w * qx, f.h * qy, f.ax * qx, f.ay * qy, f.mud ? -1 : glow < 0 ? 0 : glow, off, f.own, f.mode * 8 + ly, tint, al, f.mat);
    stats.sprites++;
  }
  const layerOf = (it) => { const l = it.layer; return l >= 0 && l <= 4 ? l | 0 : l < 0 ? 0 : l > 4 ? 4 : 1; };
  const listN = (a, m) => (a ? Math.min(a.length, m === undefined ? a.length : m) : 0);

  function rope(b, ly) {
    const dx = b.x1 - b.x0, dy = b.y1 - b.y0, w = num(b.w, 8), len = Math.hypot(dx, dy); if (!(len >= 0) || w <= 0) return;
    const W = len + w + 2, h = w + 2; put((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, Math.atan2(dy, dx), 1, 0, 0, 1, 1, W, h, W / 2, h / 2, 0, 0, 0, 24 + ly, num(b.color, 0x8a3a4a), num(b.al, 1), ROPE);
  }

  /** The live characters: figures.tex is premultiplied, finished colour; quads give a box in world units and its corner u0 v0 (upper left) and u1 v1 (lower right), one per
      figure in the same order. Somebody without a quad (no figure module, or it gave up) is a plain lump, so that the film still says who is where. */
  // f.clip: nothing of them is drawn below that y (they go through the floor). The box is cut there, so their shadow and their mirror image are cut with them
  function figureQuads(w, ly) {
    const list = w.figures; if (!list || !list.length) return;
    const q = figures && figures.ok !== false && figures.tex ? figures.quads : null;
    for (let j = 0; j < order.length; j++) {
      const i = order[j], f = list[i]; if (!f || figLayer(f) !== ly) continue; const g = q && q[i], al = num(f.al, 1); if (al <= 0.004) continue;
      if (g && g.w > 0 && g.h > 0) { const e = f.clip > 0 ? Math.min(1, (f.clip - g.y) / g.h) : 1; if (!(e > 0)) continue; const tall = CAT.STAGE.figure * 900 * num(f.scale, 1), off = Math.abs(f.z) > 8 && ly > 0 ? behind(g.x, g.x + g.w, g.y, +f.z, al) : 0; put(g.x, g.y, 0, 1, g.u0, g.v0, g.u1 - g.u0, (g.v1 - g.v0) * e, g.w, g.h * e, 0, 0, 0, off, 0, 16 + ly, 0xffffff, al, lamps.length ? caught(+f.x, +f.y, tall) : DARK); stats.sprites++; continue; }
      if (q || !Number.isFinite(+f.x + +f.y)) continue; const h = CAT.STAGE.figure * Math.min(VIEW.w, VIEW.h) * num(f.scale, 1); rope({ x0: f.x, y0: f.y - h * 0.24, x1: f.x, y1: f.y - h * 0.76, w: h * 0.48, color: 0xd07c84, al }, ly); for (const s of [-0.05, 0.13]) put(f.x + (f.face < 0 ? -1 : 1) * s * h, f.y - h * 0.76, 0, 1, 0, 0, 1, 1, h * 0.1, h * 0.1, h * 0.05, h * 0.05, 0, 0, 0, 32 + ly, 0x20101c, al, PIP);
    }
  }
  const DARK = [0, 0, 0, 128], order = [], adds = [[], [], [], [], []], lamps = [], deep = new Float32Array(32), deepZ = new Float32Array(32), eye = [0, 0, 1]; let deepN = 0, Ln = null;
  /** whoever stands further back is drawn first; in the same place, as they come */
  function line_(list) { order.length = 0; if (!list) return; for (let i = 0; i < list.length; i++) { const z = list[i] ? num(list[i].z, 0) : 0; let j = order.length; while (j > 0 && num(list[order[j - 1]] && list[order[j - 1]].z, 0) < z) j--; order.splice(j, 0, i); } }
  const figLayer = (f) => (f.layer >= 0 ? Math.min(4, f.layer | 0) : 1);

  const ends = [0, 0, 0, 0, 0];                               // where in the stream each layer ends
  function stream(w) {
    n = 0; deepN = 0; lamps.length = 0; for (const a of adds) a.length = 0; line_(w.figures); const items = w.items, N = listN(items, w.itemN), fx = w.fx || {}, parts = fx.parts, M = listN(parts, fx.partN), bands = fx.bands, B = listN(bands), dots = fx.dots;
    const lit = (it, l) => { adds[l].push(it); if (it.s === 'beam' || it.s === 'pool') lamps.push(it); }; for (let i = 0; i < N; i++) if (items[i] && items[i].add) lit(items[i], layerOf(items[i])); for (let i = 0; i < M; i++) if (parts[i] && parts[i].add) lit(parts[i], parts[i].layer === undefined ? 4 : layerOf(parts[i]));
    for (let l = 0; l < 5; l++) {
      if (l) for (const it of adds[l - 1]) glare(it, l - 1); // the light of a layer goes over its fluids, so it begins the next run
      for (let i = 0; i < B; i++) if (bands[i] && bands[i].under && bands[i].layer === l) rope(bands[i], l); // below everything of its layer: the mark of the last shot
      for (let i = 0; i < N; i++) if (items[i] && !items[i].add && layerOf(items[i]) === l) item(items[i], l);
      for (let i = 0; i < M; i++) { const p = parts[i]; if (p && !p.add && (p.layer === undefined ? 4 : layerOf(p)) === l) item(p, l); }
      for (let i = 0; i < B; i++) if (bands[i] && bands[i].layer === l && !bands[i].under) rope(bands[i], l); // a band may say where it belongs; if not it lies on top
      figureQuads(w, l); if (l < 4) ends[l] = n;
    }
    for (let i = 0; i < B; i++) if (bands[i] && !(bands[i].layer >= 0)) rope(bands[i], 4);
    if (dots && dots.xy) { const m = Math.min(dots.n | 0, dots.xy.length >> 1), z = Math.max(1, 0.8 / Math.max(0.2, num(w.cam && w.cam.zoom, 1)));
      for (let i = 0; i < m; i++) { const t = i / Math.max(1, m), r = (6.2 - 3 * t) * z + 3; put(dots.xy[2 * i], dots.xy[2 * i + 1], 0, 1, 0, 0, 1, 1, 2 * r, 2 * r, r, r, 0, 0, 0, 36, 0xffffff, 1 - 0.55 * t, PIP); } }
    ends[4] = n; for (const it of adds[4]) glare(it, 4);
  }

  /* ---------------------------------------------------------------- sets */
  /** Another set, or the same one for another format. backdrop: what art.backdrop(theme, format) gives, or null (plain colours) */
  function setLevel(w, backdrop) {
    if (gl.isContextLost()) { world = w; back = backdrop; return; }
    H.tidy(); world = w; back = backdrop; theme = CAT.THEMES[w && w.theme] || CAT.THEMES.club;
    const sky = (backdrop && backdrop.sky) || theme.sky, d = theme.dirt, k = theme.key, s0 = theme.sky[0], s1 = theme.sky[1];
    const pale = (s, i) => lin(s[i]) * 0.45 + 0.30;           // the light of the sky: its colour, washed out
    cols = {
      key: k.map((v) => v * v * 1.22),
      sky: [0, 1, 2].map((i) => (pale(s0, i) * 0.6 + pale(s1, i) * 0.4) * 0.72), gnd: [0, 1, 2].map((i) => (lin(d[i]) * 0.55 + lin(s1[i]) * 0.25 + 0.03) * 0.62), s0: (sky[0] || s0).map((v) => v / 255), s1: (sky[1] || s1).map((v) => v / 255), dirt: d.map((v) => v / 255), wall: backdrop && backdrop.open !== undefined ? !backdrop.open : theme.wall,
    };
    if (!(backdrop && hung === backdrop)) hang(backdrop);
    tellFigures(); wet.drop(); const fg = w && w.fluidGrid; if (fg) wet.warm(fg.cols, fg.rows, fg.max);      // the puddles' textures are made now, not when the first one lands mid-song
  }
  function picture_(cv) {
    const t = H.tex(cv.width, cv.height, gl.RGBA8, { levels: 1 + Math.floor(Math.log2(Math.min(cv.width, cv.height, 16))) });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(T2, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(T2); return t;
  }
  function hang(b) {
    hung = b; for (const l of [...layers, ...fronts, floor]) if (l) gl.deleteTexture(l.t); layers = []; fronts = []; floor = null; if (!b) return;
    for (const l of (b.layers || []).filter((l) => l && l.canvas && l.canvas.width > 0 && l.rect).sort((p, q) => q.z - p.z)) { const o = { t: picture_(l.canvas), z: l.z, r: l.rect }; if (l.front) fronts.push(o); else if (layers.length < 3) layers.push(o); else gl.deleteTexture(o.t); }
    if (b.floor && b.floor.canvas) floor = { t: picture_(b.floor.canvas), y: b.floor.y, h: b.floor.h, H: (b.lens && b.lens.H) || VIEW.h };
  }

  /* ---------------------------------------------------------------- a frame */
  /** stage.light, made fit for the shaders: how dark, which colour the dark has, the round light on somebody */
  const night = { dim: 0, tone: [1, 1, 1], spot: [0, 0, 0, 0], glow: 0.2 }, at01 = (v) => Math.max(0, Math.min(1, num(v, 0)));
  function dusk(l) {
    night.dim = at01(l && l.dim); night.glow = back && back.glow !== undefined ? back.glow : 0.2; const w = l && l.wash, s = w ? Math.max(at01(w[0]), at01(w[1]), at01(w[2])) : 0, p = l && l.spot;
    for (let i = 0; i < 3; i++) night.tone[i] = s > 0.01 ? 1 + (at01(w[i]) / s * 1.3 - 1) * 0.8 * s : i < 2 ? 0.86 : 1.06; night.spot[0] = p ? num(p.x, 0) : 0; night.spot[1] = p ? num(p.y, 0) : 0; night.spot[2] = p && p.r > 0 ? +p.r : 0; night.spot[3] = night.dim;
    night.wash = s > 0.01 ? 0.2 : 0;
  }
  const dark = (p) => p.v4('uSp', night.spot).f4('uTn', night.tone[0], night.tone[1], night.tone[2], night.wash);
  const NONE = [], rc = new Float32Array(12), zs = new Float32Array(3), cv4 = new Float32Array(8);
  function sizes() {
    const q = QUALITY[quality], fit = (t, k, o) => { const w = Math.max(8, Math.round(k * VIEW.w)), h = Math.max(8, Math.round(k * VIEW.h)); if (t && t.w === w && t.h === h) return t; if (t) t.free(); return H.target(w, h, [gl.RGBA8], o); };
    mask = fit(mask, q.mask); mask2 = fit(mask2, q.mask); if (q.mirror) mirror = fit(mirror, q.mirror, { levels: 5 });
  }
  const light = (p) => p.v3('uKey', cols.key).v3('uSky', cols.sky).v3('uGnd', cols.gnd);

  let last = null;
  function draw(w, time = 0, dt = 0) {
    if (gl.isContextLost()) return; if (!w) { w = NOBODY; if (world && world.theme) w.theme = world.theme; }
    const t0 = performance.now(), W = canvas.width, Hc = canvas.height; if (w !== world || !cols) setLevel(w, back); last = [w, time];
    stats.draws = 0; stats.sprites = 0; poll();
    const cam = w.cam || {}, z = Math.max(0.05, num(cam.zoom, 1)), cx = num(cam.x, VIEW.w / 2), cy = num(cam.y, VIEW.h / 2), vw = VIEW.w / z, vh = VIEW.h / z, px = W / vw;
    if (figures && figFails < 3 && figures.ok !== false && figures.update) {
      const a = performance.now(); try { figures.update(w.figures || NONE, time, dt, px, [cx - vw / 2, cy - vh / 2, cx + vw / 2, cy + vh / 2]); } catch (e) { if (++figFails === 3) console.warn('[render] figures stopped:', e); } stats.figureMs = performance.now() - a;
    }
    H.tidy();
    if (timer && !running && queries.length < 4) { running = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, running); }
    wet.sync(w.fluids); stats.uploads = wet.uploads; sizes(); dusk(w.light);
    const L = Ln = (back && back.lens) || lensOf(VIEW.w, VIEW.h), fy = CAT.STAGE.floor * VIEW.h, ex = cx, ey = VIEW.h / 2 + (cy - VIEW.h / 2) * 0.62, ed = L.D / Math.sqrt(Math.max(1, z)); eye[0] = ex; eye[1] = ey; eye[2] = ed; // the camera's eye: see the set, below

    vx0 = cx - vw * 0.57; vx1 = cx + vw * 0.57; vy0 = cy - vh * 0.6; vy1 = cy + vh * 0.6;
    stream(w); stats.records = n;
    if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, cap * WORDS * 4, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, F32, 0, n * WORDS); }
    const figTex = (figures && figures.tex) || blank, mx = 1 / (vw * EXT), my = -1 / (vh * EXT), cast = ends[3];

    // silhouettes, and what the floor mirrors. Effects (layer 4) throw no shadow
    gl.bindFramebuffer(gl.FRAMEBUFFER, mask.fbo); gl.viewport(0, 0, mask.w, mask.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const shine = QUALITY[quality].mirror && mirror && ((back && back.gloss > 0) || (w.fluids && w.fluids.length > 0));
    if (cast) {
      gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); point(0);
      P.mask.use().tex('uA', atlasA).tex('uFig', figTex).f4('uV', cx, cy, 2 * mx, 2 * my).f2('uAs', atlasW, atlasH).f1('uPx', mask.w * mx);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cast); gl.blendEquation(gl.FUNC_ADD); stats.draws++;
      if (shine) { gl.bindFramebuffer(gl.FRAMEBUFFER, mirror.fbo); gl.viewport(0, 0, mirror.w, mirror.h); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); P.flat.use().tex('uA', atlasA).tex('uFig', figTex).f4('uV', cx, cy, 2 * mx, 2 * my).f2('uAs', atlasW, atlasH).f1('uPx', mirror.w * mx); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cast); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T2, mirror.t); gl.generateMipmap(T2); gl.viewport(0, 0, mask.w, mask.h); stats.draws++; }
      gl.disable(gl.BLEND); gl.bindVertexArray(null);
      const u = mask.w * mx, a = Math.max(0.7, 5 * u), b = Math.max(0.9, 13 * u); // px of the two blurs
      P.blur.use().tex('uT', mask.t).f4('uD', a, 0, b, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, mask2.fbo); gl.drawArrays(gl.TRIANGLES, 0, 3);
      P.blur.tex('uT', mask2.t).f4('uD', 0, a, 0, b); gl.bindFramebuffer(gl.FRAMEBUFFER, mask.fbo); gl.drawArrays(gl.TRIANGLES, 0, 3); stats.draws += 2;
    }

    // the set. The camera's eye follows the frame across and part of the way up and down (a view camera: the picture is taken off its middle), and comes nearer as it zooms
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, Hc); dark(P.back.use()); rc.fill(1); zs.fill(1);
    for (let i = 0; i < 3; i++) { const l = layers[i]; P.back.tex('uLy', l ? l.t : blank, i); if (l) { rc[i * 4] = VIEW.w / 2 + l.r[0]; rc[i * 4 + 1] = fy - l.r[1]; rc[i * 4 + 2] = l.r[2]; rc[i * 4 + 3] = l.r[3]; zs[i] = l.z; } }
    const fk = floor ? VIEW.h / floor.H : 1;
    P.back.v4('uRc', rc).v3('uZs', zs).tex('uFl', floor ? floor.t : blank).tex('uMask', mask.t).tex('uMir', shine ? mirror.t : blank).f4('uFr', floor ? floor.y * fk : 0, floor ? floor.h * fk : 1, fy, L.zw).f2('uRes', W, Hc).v3('uSky0', cols.s0).v3('uSky1', cols.s1).v3('uDirt', cols.dirt).f3('uE', ex, ey, ed)
      .f4('uCam', cx, cy, vw, vh).f4('uMk', cx, cy, mx, my).f4('uLn', VIEW.w, VIEW.h, L.D, VIEW.h / 2).f4('uOn', layers.length, floor ? 1 : 0, cols.wall ? 1 : 0, shine && back && back.gloss > 0 ? 1 : 0).f1('uGloss', (back && back.gloss) || 0).f1('uGlow', night.glow).i1('uDn', deepN); if (deepN) P.back.v4('uDp', deep).v4('uDq', deepZ);
    gl.drawArrays(gl.TRIANGLES, 0, 3); stats.draws++;

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const run = (first, count) => {
      if (!count) return; point(first);
      dark(light(sprite().use())).tex('uA', atlasA).tex('uR', atlasR).tex('uFig', figTex).tex('uMask', mask.t).f4('uV', cx, cy, 2 / vw, -2 / vh).f2('uAs', atlasW, atlasH).f1('uPx', px)
        .f4('uMk', cx, cy, mx, my).f2('uRes', W, Hc);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); gl.bindVertexArray(null); stats.draws++;
    };
    const o = { V: [cx, cy, 2 / vw, -2 / vh], mk: [cx, cy, mx, my], mask: mask.t, mir: mirror && QUALITY[quality].mirror ? mirror.t : null, floor: CAT.STAGE.floor * VIEW.h, px, time, light: (p) => dark(light(p)), w: W, h: Hc }; let from = 0;
    for (let l = 0; l < 5; l++) { const F = w.fluids; let any = false; if (F) for (let i = 0; i < F.length && i < 8; i++) if (F[i] && (F[i].layer >= 0 ? Math.min(4, F[i].layer | 0) : 2) === l) any = true; const lumps = !OLD_POO && w.clods && w.clods.n > 0 && l === (w.clods.layer === undefined ? 2 : w.clods.layer);
      if (!any && !lumps) continue; run(from, ends[l] - from); from = ends[l]; if (any) stats.draws += wet.draw(F, l, o); if (lumps) stats.draws += wet.clods(w.clods, l, o); }
    run(from, n - from);

    for (const l of fronts) { // seen through the same camera; one that comes close has gone past them
      const q = ed / (ed + l.z), near = Math.max(0, Math.min(1, (2.5 - z) / 0.9)); if (!(q > 0) || near <= 0) continue; const x0 = (ex + (VIEW.w / 2 + l.r[0] - ex) * q - cx) * 2 / vw, x1 = (ex + (VIEW.w / 2 + l.r[0] + l.r[2] - ex) * q - cx) * 2 / vw, y0 = (ey + (fy - l.r[1] - ey) * q - cy) * -2 / vh, y1 = (ey + (fy - l.r[1] + l.r[3] - ey) * q - cy) * -2 / vh; if (y0 < -1) continue;
      cv4.set([x0, y0, x1, y0, x0, y1, x1, y1]); dark(P.quad.use()).f1('uGlow', night.glow).tex('uP', l.t).f4('uC', near, -1, 0, 0).f2('uL', 0, 1); gl.uniform2fv(P.quad.u.uV, cv4); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); stats.draws++; }
    gl.disable(gl.BLEND);
    if (running) { gl.endQuery(timer.TIME_ELAPSED_EXT); queries.push(running); running = null; }
    stats.cpu = performance.now() - t0; stats.ms = Math.max(stats.cpu, stats.gpu);
  }
  /** The frame as it is now, on a canvas of its own. Drawn again and copied in one go, so the GL canvas need not keep its picture */
  function picture() { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; if (gl.isContextLost()) return c; if (last) draw(last[0], last[1], 0); c.getContext('2d').drawImage(canvas, 0, 0); return c; }
  function poll() {
    if (!timer) return; const bad = gl.getParameter(timer.GPU_DISJOINT_EXT);
    while (queries.length && gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE)) { const q = queries.shift(); if (!bad) { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; stats.gpu = stats.gpu ? stats.gpu * 0.8 + v * 0.2 : v; } gl.deleteQuery(q); }
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stats.lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { frames.clear(); init(); stats.lost = false; if (world) setLevel(world, back); });
  init();
  return {
    draw, setLevel, picture, stats, gl, missing,
    resize() {},                                             // nothing to do: every frame looks at the canvas and at VIEW
    setQuality(q) { quality = Math.max(0, Math.min(2, q | 0)); if (!gl.isContextLost()) { sprite(); tellFigures(); } },
    get quality() { return quality; }, get figures() { return figures; },
  };
}
