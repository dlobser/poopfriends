// Skid Marks: the picture. See CONTRACT.md section 6. The atlas, the light and the stream of records come from the story studio's renderer (poostudio/js/render).
//
// One frame:
//   paint    the stamps that came since the last frame go into the painted floor (mess.js); only what they touched is worked out again
//   stream   every sprite, friend, particle and band becomes one 64-byte record, in drawing order
//   room     surround, far wall, floor and mess in one pass over the whole screen (shaders.js, ROOM_FS)
//   sprites  the stream, in one draw call
//
// The canvas is drawn at whatever size it has. How textures must come: see `page` (the atlas) and `friend` below.
import * as CAT from '../core/catalog.js';
import { helpers } from './gl.js';
import { ROOM_FS, SPR_VS, SPR_FS } from './shaders.js';
import { createMess } from './mess.js';

const VIEW = CAT.VIEW, WALL = CAT.ARENA.wall;                // VIEW is LIVE: { w, h } of the frame. Never keep a copy
const WORDS = 16;                                            // floats a record
// relief: how far sprites shade themselves; mess: floor units to a texel of the painted floor; full: rim light, window reflections, the fine skin of the wet paint
const QUALITY = [{ full: 0, relief: 0, mess: 2 }, { full: 1, relief: 1, mess: 1.5 }, { full: 1, relief: 3, mess: 1.25 }];
const lin = (v) => { const c = v / 255; return c * (c * (c * 0.3053 + 0.6822) + 0.0125); };
const num = (v, d) => (v === undefined || v !== v || v === null ? d : +v);
const NONE = [];

/* how each thing takes light: rough, shine, clear coat, light creeping round inside. By the longest matching start of its name */
const MATS = Object.entries({
  '': [0.5, 0.4, 0.06, 0.3], e: [0.42, 0.5, 0.14, 0.35], 'e.soap': [0.25, 0.75, 0.4, 0.6], 'e.roll': [0.9, 0.1, 0, 0.45], 'e.sponge': [0.95, 0.06, 0, 0.5], 'e.mop': [0.8, 0.2, 0, 0.4], 'e.duck': [0.22, 0.8, 0.5, 0.45], b: [0.38, 0.55, 0.2, 0.35], 'b.sponge': [0.95, 0.06, 0, 0.5],
  prop: [0.45, 0.45, 0.1, 0.3], shot: [0.3, 0.7, 0.35, 0.45], 'shot.bubble': [0.08, 1, 1, 0.3], 'shot.dust': [1, 0, 0, 0.6], 'shot.sock': [0.85, 0.15, 0, 0.4], jet: [1, 0, 0, 0.8], 'zone.suds': [0.5, 0.4, 0.2, 0.7], 'zone.bleach': [0.2, 0.8, 0.5, 0.4], 'zone.mark': [1, 0, 0, 1], ring: [1, 0, 0, 1], mark: [1, 0, 0, 1],
  drop: [0.18, 0.9, 0.6, 0.4], 'drop.corn': [0.28, 0.75, 0.4, 0.5], splat: [0.25, 0.8, 0.5, 0.35], puff: [1, 0, 0, 1], bubble: [0.08, 1, 1, 0.3], spark: [0.3, 0.6, 0.3, 0.6], star: [0.3, 0.6, 0.3, 0.45], tear: [0.1, 0.9, 0.8, 0.4], sweat: [0.1, 0.9, 0.8, 0.4], stink: [1, 0, 0, 1],
}).sort((a, b) => b[0].length - a[0].length);
const matOf = (name) => (MATS.find((m) => name.startsWith(m[0])) || MATS[MATS.length - 1])[1].map((v) => Math.round(v * 255));
const POO = 0x7a4a28, BROWN = /^(shot\.(drop|log|cube|pat|curly|blob)|jet)$/;                             // their own stuff, if nobody gave it a colour

/** size of a thing the art does not know, and whether it stands */
function boxOf(name) { const p = name.split('.'), s = (CAT.SIZES || {})[name]; return s ? [s[0], s[1], 1] : p[0] === 'ring' ? [200, 200, 0] : p[0] === 'zone' ? [160, 160, 0] : name === 'shadow' ? [160, 60, 0] : [26, 26, 0]; }
const pixels = (im) => (im && im.data ? im : im && im.width && im.getContext ? im.getContext('2d').getImageData(0, 0, im.width, im.height) : null);

export function createRenderer(canvas, opts = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve });
  if (!gl) throw new Error('Poop Quest needs WebGL2');
  const T2 = gl.TEXTURE_2D, art = opts.art || null;
  const stats = { ms: 0, gpu: 0, cpu: 0, draws: 0, sprites: 0, records: 0, stamps: 0, figureMs: 0, lost: false };
  let quality = opts.quality === undefined ? 1 : Math.max(0, Math.min(2, opts.quality | 0));

  // everything on the card; made again if the browser takes the context away and gives it back
  let H, P, mess, timer, vao, vbo, atlasA, atlasR, blank, grain, floor = null, figures = null;
  let atlasW = 1, atlasH = 1, cap = 0, F32, U8, figFails = 0, running = null; const queries = [];
  let world = null, room = null, wiped = null, wipedRoom = null;      // the stage last seen; art.floor's answer; for which stage and room the painted floor was last wiped
  const frames = new Map(), missing = new Set();             // name -> how to draw it; names nobody painted

  function init() {
    H = helpers(gl); H.tidy(); timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'); queries.length = 0; running = null;
    P = { room: [], spr: [] }; blank = H.tex(1, 1, gl.RGBA8); vao = gl.createVertexArray(); vbo = null; floor = null; grow(1600); grain = makeGrain();
    mess = createMess(H, QUALITY[quality].mess); atlasA = atlasR = blank; atlasW = atlasH = 1;
    try { const a = art && art.atlas && pixels(art.atlas.albedo), r = art && art.atlas && pixels(art.atlas.relief); if (a && r) page(a, r); } catch (e) { console.warn('[render] the atlas did not load:', e); }
    figures = null; figFails = 0; H.tidy();
    if (opts.figures) { try { figures = opts.figures(gl) || null; } catch (e) { console.warn('[render] figures:', e); } H.tidy(); }
    programs(); tellFigures();
  }
  const tellFigures = () => { const f = figures; if (!f) return; try { if (f.setQuality) f.setQuality(quality); if (f.setLight) f.setLight([1, 0.96, 0.88]); } catch (e) { console.warn('[render] figures:', e); } H.tidy(); };   // both are optional
  function programs() { const q = QUALITY[quality]; if (!P.room[quality]) { P.room[quality] = H.program('room', ROOM_FS(q.full)); P.spr[quality] = H.program('sprite', SPR_FS(q.full, q.relief), SPR_VS); } }

  /** a small seamless picture of unevenness: rg which way it leans, b and a how high. Everything that must not look like plastic reads it */
  function makeGrain() {
    const S = 256, h = new Float32Array(S * S), g = new Float32Array(S * S), px = new Uint8Array(S * S * 4); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (const [out, first] of [[h, 8], [g, 4]]) for (let n = first, a = 0.5; n <= (out === h ? 64 : 16); n *= 2, a *= 0.55) { const v = Float32Array.from({ length: n * n }, rnd), c = S / n;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = Math.floor(x / c), j = Math.floor(y / c); let u = x / c - i, w = y / c - j; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); const i1 = (i + 1) % n, j1 = (j + 1) % n; out[y * S + x] += a * ((v[j * n + i] * (1 - u) + v[j * n + i1] * u) * (1 - w) + (v[j1 * n + i] * (1 - u) + v[j1 * n + i1] * u) * w); } }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, at = (X, Y) => h[((Y + S) % S) * S + ((X + S) % S)]; px[i * 4] = 128 + (at(x - 1, y) - at(x + 1, y)) * 1500; px[i * 4 + 1] = 128 + (at(x, y - 1) - at(x, y + 1)) * 1500; px[i * 4 + 2] = Math.min(255, g[i] * 270); px[i * 4 + 3] = Math.min(255, h[i] * 255); }
    const t = H.tex(S, S, gl.RGBA8, { levels: 9, wrapS: gl.REPEAT, wrapT: gl.REPEAT }); gl.texSubImage2D(T2, 0, 0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(T2); return t;
  }

  /** The atlas. albedo: straight alpha, sRGB, row 0 at the top. relief: the normal as n*.5+.5 in rgb, x right, y DOWN the picture (a face that looks up has g < .5), its length saying
      how glazed the spot is (1 matt .. .7 glazed); height in a. Both are multiplied by the cover here, so that the small copies used when the camera is far away do not pull in the colour of empty places. */
  function page(alb, rel) {
    const w = atlasW = alb.width, h = atlasH = alb.height, lv = 4, A = alb.data, R = rel.data, rows = 128;
    if (atlasA !== blank) { gl.deleteTexture(atlasA); gl.deleteTexture(atlasR); }
    atlasA = H.tex(w, h, gl.RGBA8, { levels: lv }); atlasR = H.tex(w, h, gl.RGBA8, { levels: lv });
    const a = new Uint8Array(w * rows * 4), r = new Uint8Array(w * rows * 4);
    const A32 = new Uint32Array(A.buffer, A.byteOffset, w * h), R32 = new Uint32Array(R.buffer, R.byteOffset, w * h), a32 = new Uint32Array(a.buffer), r32 = new Uint32Array(r.buffer);
    for (let y = 0; y < h; y += rows) {
      const n = Math.min(rows, h - y), o = y * w;
      for (let i = 0, e = w * n; i < e; i++) {
        const c = A32[o + i], q = c >>> 24; if (q === 0) { a32[i] = r32[i] = 0; continue; }
        const s = R32[o + i]; if (q === 255) { a32[i] = c; r32[i] = s; continue; }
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
    cap = n; const buf = new ArrayBuffer(n * WORDS * 4), old = F32; F32 = new Float32Array(buf); U8 = new Uint8Array(buf); if (old) F32.set(old.subarray(0, Math.min(old.length, F32.length)));
    if (vbo) gl.deleteBuffer(vbo); vbo = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW); const s = WORDS * 4;
    for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
    for (let i = 0; i < 3; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, s, i * 16);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, s, 48); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, s, 56); gl.vertexAttribPointer(5, 4, gl.UNSIGNED_BYTE, true, s, 60);
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  /* ---------------------------------------------------------------- the stream of records */
  let n = 0, vx0 = 0, vx1 = 0, vy0 = 0, vy1 = 0;
  function frameOf(name) {
    let f = frames.get(name); if (f) return f;
    const s = String(name), src = art && art.frames && art.frames[s];
    if (src && src.w > 0 && src.h > 0 && atlasA !== blank) {
      const k = src.s || 1; f = { mode: s === 'shadow' ? 7 : 0, u: src.x / atlasW, v: src.y / atlasH, du: src.w / atlasW, dv: src.h / atlasH, w: src.w * k, h: src.h * k, ax: num(src.ax, src.w / 2) * k, ay: num(src.ay, src.h / 2) * k, mat: matOf(s), brown: BROWN.test(s) };
    } else { const b = boxOf(s); f = { mode: 6, u: 0, v: 0, du: 1, dv: 1, w: b[0], h: b[1], ax: b[0] / 2, ay: b[2] ? b[1] : b[1] / 2, mat: matOf(''), brown: false }; missing.add(s); }
    f.r = Math.hypot(Math.max(f.ax, f.w - f.ax), Math.max(f.ay, f.h - f.ay)); frames.set(name, f); return f;
  }
  function put(x, y, a, flip, u, v, du, dv, w, h, ax, ay, glow, mode, tint, al, mat) {
    if (n >= cap) grow(cap * 2);
    const o = n * WORDS, f = F32, b = o * 4 + 56;
    f[o] = x; f[o + 1] = y; f[o + 2] = a; f[o + 3] = flip; f[o + 4] = u; f[o + 5] = v; f[o + 6] = du; f[o + 7] = dv; f[o + 8] = w; f[o + 9] = h; f[o + 10] = ax; f[o + 11] = ay; f[o + 12] = glow; f[o + 13] = mode;
    U8[b] = (tint >> 16) & 255; U8[b + 1] = (tint >> 8) & 255; U8[b + 2] = tint & 255; U8[b + 3] = al >= 1 ? 255 : al <= 0 ? 0 : al * 255;
    U8[b + 4] = mat[0]; U8[b + 5] = mat[1]; U8[b + 6] = mat[2]; U8[b + 7] = mat[3]; n++;
  }
  const PIP = [90, 90, 0, 128], ROPE = [90, 130, 40, 90];
  function item(it) {
    const x = +it.x, y = +it.y; if (!(x - x === 0 && y - y === 0)) return;
    const k = num(it.k, 1), al = num(it.al, 1); if (al <= 0.004 || !(k > 0)) return;
    const qx = k * num(it.kx, 1), qy = k * num(it.ky, 1), f = frameOf(it.s), r = f.r * Math.max(qx, qy); if (x + r < vx0 || x - r > vx1 || y + r < vy0 || y - r > vy1) return;
    put(x, y, num(it.a, 0), it.fx < 0 ? -1 : 1, f.u, f.v, f.du, f.dv, f.w * qx, f.h * qy, f.ax * qx, f.ay * qy, num(it.glow, 0), f.mode, it.tint ? it.tint : f.brown ? POO : 0xffffff, al, f.mat); stats.sprites++;
  }
  function band(b) {
    const dx = b.x1 - b.x0, dy = b.y1 - b.y0, w = num(b.w, 8), len = Math.hypot(dx, dy); if (!(len >= 0) || w <= 0) return;
    const W = len + w + 2, h = w + 2; put((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, Math.atan2(dy, dx), 1, 0, 0, 1, 1, W, h, W / 2, h / 2, 0, 3, num(b.color, 0xf4eee0), num(b.al, 1), ROPE);
  }
  /** A live friend: figures.tex is premultiplied, finished colour; quads give a box in floor units and its corner u0 v0 (upper left) and u1 v1 (lower right), one per figure in the order of
      stage.figures. Somebody without a quad (no figure module, or it gave up) is a plain lump in the player's colour, so that the game can still be played. */
  function friend(it, w) {
    const f = w.figures && w.figures[it.fig]; if (!f) return; const al = num(f.al, 1) * num(it.al, 1); if (al <= 0.004) return; stats.sprites++;
    const Q = figures && figures.ok !== false && figures.tex ? figures.quads : null, g = Q && Q[it.fig], tint = it.tint || 0xffffff;
    if (g && g.w > 0 && g.h > 0) { put(g.x, g.y, 0, 1, g.u0, g.v0, g.u1 - g.u0, g.v1 - g.v0, g.w, g.h, 0, 0, num(it.glow, 0), 2, tint, al, PIP); return; }
    if (Q || !Number.isFinite(+f.x + +f.y)) return; const h = 150 * num(f.scale, 0.6), c = CAT.PLAYER_COLORS[f.player || 0] || CAT.PLAYER_COLORS[0]; band({ x0: f.x, y0: f.y - h * 0.24, x1: f.x, y1: f.y - h * 0.76, w: h * 0.48, color: (c[0] << 16) | (c[1] << 8) | c[2], al });
    for (const s of [-0.05, 0.13]) put(f.x + (f.face < 0 ? -1 : 1) * s * h, f.y - h * 0.76, 0, 1, 0, 0, 1, 1, h * 0.1, h * 0.1, h * 0.05, h * 0.05, 0, 4, 0x20101c, al, PIP);
  }
  const layerOf = (l, d) => (l >= 0 ? (l > 3 ? 3 : l | 0) : d), listN = (a, m) => (a ? Math.min(a.length, m === undefined ? a.length : m) : 0);
  function stream(w) {      // layers 0 to 3, each: its items, then its particles (a particle that does not say goes over what flies); the bands last
    n = 0; const items = w.items, N = listN(items, w.itemN), fx = w.fx || {}, parts = fx.parts, M = listN(parts, fx.partN), bands = fx.bands, B = listN(bands, fx.bandN);
    for (let l = 0; l < 4; l++) {
      for (let i = 0; i < N; i++) { const it = items[i]; if (it && layerOf(it.layer, 1) === l) { if (it.s === 'fig') friend(it, w); else item(it); } }
      for (let i = 0; i < M; i++) { const p = parts[i]; if (p && layerOf(p.layer, 2) === l) item(p); }
    }
    for (let i = 0; i < B; i++) if (bands[i]) band(bands[i]);
  }

  /* ---------------------------------------------------------------- the room */
  const picture = (im, o, pre) => { const w = im.width, h = im.height, t = H.tex(w, h, gl.RGBA8, { levels: 1 + Math.floor(Math.log2(Math.max(w, h))), ...o }); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); if (pre) gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(T2, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(T2); return t; };
  function lay(f) { // the floor's pictures onto the card
    if (floor) for (const t of [floor.a, floor.r, floor.w]) if (t) gl.deleteTexture(t);
    const rep = { wrapS: gl.REPEAT, wrapT: gl.REPEAT }, F = floor = { a: null, r: null, w: null, aw: 1, units: num(f && f.units, 512), wallH: WALL, wallW: 512, wh: 1, dark: [0.14, 0.11, 0.13], clean: [0.9, 0.84, 0.82] }; if (!f) return;
    const rgb = (c, d) => (c && c.length > 2 ? [c[0] / 255, c[1] / 255, c[2] / 255] : d); F.dark = rgb(f.surround, F.dark); F.clean = rgb(f.clean, F.clean);
    try { if (f.albedo && f.albedo.width) { F.a = picture(f.albedo, rep); F.aw = f.albedo.width; F.r = f.relief && f.relief.width ? picture(f.relief, rep) : flat(); }
      const w = f.wall && f.wall.canvas; if (w && w.width) { F.w = picture(w, { wrapS: gl.REPEAT }, true); F.wallH = num(f.wall.h, WALL); F.wallW = num(f.wall.units, w.width / w.height * F.wallH); F.wh = w.height; } } catch (e) { console.warn('[render] the floor did not load:', e); }
    gl.bindTexture(T2, null);
  }
  const flat = () => { const t = H.tex(1, 1, gl.RGBA8, { wrapS: gl.REPEAT, wrapT: gl.REPEAT }); gl.texSubImage2D(T2, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 255, 128])); return t; };
  const arenaOf = (w) => { const a = w && w.arena; return a && a.w > 0 && a.h > 0 ? a : CAT.ARENA.wide; };
  /** The ground's patches of this area (catalog AREAS[].patches, coloured by PATCHES) for the room's shader; returns how many (16 at most). */
  const PAT = new Float32Array(64), PATC = new Float32Array(64); let patRoom, patN = 0;
  function patches(id) {
    if (id === patRoom) return patN; patRoom = id; patN = 0; PAT.fill(0); PATC.fill(0);
    for (const [kind, x, y, rx, ry] of ((CAT.AREAS || {})[id] || {}).patches || []) { const K = (CAT.PATCHES || {})[kind]; if (!K || patN >= 16) continue; PAT.set([x, y, Math.max(1, rx), Math.max(1, ry)], patN * 4); PATC.set([K.tint[0], K.tint[1], K.tint[2], K.strength], patN * 4); patN++; }
    return patN;
  }
  const fit = (w) => { const a = arenaOf(w); mess.size(a.w, a.h, QUALITY[quality].mess); };
  const wipe = (w) => { mess.wipe(); wiped = w; wipedRoom = w && w.room; };

  /** A new room. The stage says `paint.reset` in the frame the room changes, and the floor's pictures may come a little later: what was painted in between stays. */
  function setRoom(w, f) {
    world = w || null; room = f || null; if (gl.isContextLost()) return; H.tidy(); lay(room); fit(w);
    if (!w || wiped !== w || wipedRoom !== w.room || (w.paint && w.paint.reset)) wipe(w || null); if (w && w.paint) w.paint.reset = false; H.tidy();
  }
  function repaint(m) {
    if (gl.isContextLost()) return; H.tidy(); fit(world); m = m || (world && world.run && world.run.mess); const C = ((world && world.run && world.run.players) || NONE).map((p) => p.color).filter((c) => c);
    stats.stamps = mess.rebuild(m, C); wiped = world; wipedRoom = world && world.room; if (world && world.paint) world.paint.reset = false; H.tidy();
  }

  /* ---------------------------------------------------------------- a frame */
  const KEY = [1.22, 1.13, 0.98], SKY = [0.56, 0.58, 0.62], GND = [0, 0, 0], NOBODY = { items: [], itemN: 0, figures: [], fx: {}, empty: true };
  function draw(w, time = 0, dt = 0) {
    if (gl.isContextLost()) return; if (!w) w = NOBODY; else world = w;
    const t0 = performance.now(), W = canvas.width, Hc = canvas.height; stats.sprites = 0; stats.stamps = 0; stats.draws = 2; H.tidy(); poll();
    if (!floor) lay(room); if (!w.empty) fit(w);
    const cam = w.cam || {}, sk = w.shake || {}, A = arenaOf(w), z = Math.max(0.05, num(cam.zoom, 1)), vw = VIEW.w / z, vh = VIEW.h / z, cx = num(cam.x, A.w / 2) + num(sk.x, 0), cy = num(cam.y, A.h / 2) + num(sk.y, 0), px = W / vw;
    if (figures && figFails < 3 && figures.ok !== false && figures.update && w.figures) {
      const a = performance.now(); try { figures.update(w.figures, time, dt, px, [cx - vw / 2, cy - vh / 2, cx + vw / 2, cy + vh / 2]); figFails = 0; } catch (e) { if (++figFails === 3) console.warn('[render] figures stopped:', e); } stats.figureMs = performance.now() - a; H.tidy();
    }
    if (timer && !running && queries.length < 4) { running = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, running); }

    const p = w.paint; if (p) { if (p.reset) { wipe(w); p.reset = false; } const N = listN(p.stamps, p.stampN); if (N) { stats.stamps = mess.paint(p.stamps, N); p.stampN = 0; } }

    vx0 = cx - vw / 2; vx1 = cx + vw / 2; vy0 = cy - vh / 2; vy1 = cy + vh / 2; stream(w); stats.records = n;
    const lod = (texels) => Math.max(0, Math.log2(Math.max(texels / px, 1e-3))), F = floor; for (let i = 0; i < 3; i++) GND[i] = lin(F.clean[i] * 255) * 0.22 + 0.10;
    const light = (q) => q.v3('uKey', KEY).v3('uSky', SKY).v3('uGnd', GND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, Hc);
    if (w.empty) { const c = F.dark; gl.clearColor(c[0], c[1], c[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); } else {
      light(P.room[quality].use()).tex('uFa', F.a || blank).tex('uFr', F.r || blank).tex('uWall', F.w || blank).tex('uSkin', mess.skin).tex('uForm', mess.form).tex('uGrain', grain).f4('uCam', cx, cy, vw, vh).f2('uRes', W, Hc).f2('uArena', A.w, A.h).v3('uDark', F.dark).v3('uClean', F.clean)
        .f4('uLod', lod(F.aw / F.units), Math.min(1, lod(1 / mess.unit)), lod(F.wh / F.wallH), lod(256 / 190)).f3('uTile', F.units, F.wallH, F.wallW).f3('uHas', F.a ? 1 : 0, F.w ? 1 : 0, 1 / px).v4('uPatch', PAT).v4('uPatchC', PATC).i1('uPatchN', patches(w.room));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (n) {
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, cap * WORDS * 4, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, F32, 0, n * WORDS); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(vao);
        light(P.spr[quality].use()).tex('uA', atlasA).tex('uR', atlasR).tex('uFig', (figures && figures.tex) || blank).f4('uV', cx, cy, 2 / vw, -2 / vh).f2('uAs', atlasW, atlasH).f1('uPx', px).f2('uRes', W, Hc);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null); gl.disable(gl.BLEND);
      }
    }
    if (running) { gl.endQuery(timer.TIME_ELAPSED_EXT); queries.push(running); running = null; }
    stats.cpu = performance.now() - t0; stats.ms = Math.max(stats.cpu, stats.gpu);
  }
  function poll() {
    if (!timer || !queries.length) return; const bad = gl.getParameter(timer.GPU_DISJOINT_EXT);
    while (queries.length && gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE)) { const q = queries.shift(); if (!bad) { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; stats.gpu = stats.gpu ? stats.gpu * 0.8 + v * 0.2 : v; } gl.deleteQuery(q); }
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stats.lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { frames.clear(); init(); stats.lost = false; if (world) setRoom(world, room); });      // main then calls repaint
  init();
  return {
    draw, setRoom, repaint, stats, gl, missing,
    resize() {},                                             // nothing to do: every frame looks at the canvas and at VIEW
    setQuality(q) { quality = Math.max(0, Math.min(2, q | 0)); if (gl.isContextLost()) return; programs(); tellFigures(); if (world) { H.tidy(); fit(world); H.tidy(); } },
    get quality() { return quality; }, get figures() { return figures; }, get mess() { return mess; },
  };
}
