// Round the Bend: everything on screen in a race. See CONTRACT.md sections 4 and 5, and catalog.js for the views' sums. The sprite stream comes from The Runs' renderer.
//
// One frame, one pass, straight to the canvas. For each view, cut to its rectangle:
//   the ground (one quad); the walls, then the insides, of the plain pipes that are in view (mesh.js: built once a race, never sent again);
//   items and parts that are not `over`, layer by layer; the bridges in view, see-through for those in stage.ghost[v]; items and parts that are `over`.
// Sent to the card in a frame: a few dozen uniforms and one small buffer of sprites (60 bytes each). `dim` darkens the shaders' own colour: no extra layer.
import * as CAT from '../core/catalog.js';
import { helpers } from './gl.js';
import { GROUND_VS, GROUND_FS, WALL_VS, WALL_FS, INSIDE_VS, INSIDE_FS, SPR_VS, SPR_FS } from './shaders.js';
import { buildMesh, layGround, WALL, SHADE, ROW } from './mesh.js';

const VIEW = CAT.VIEW;                                       // LIVE: never keep a copy
const WORDS = 15, NONE = [];                                 // a sprite: 12 floats, then tint and opacity, what it is made of, glow and mode (4 bytes each)
const KEY = [1.36, 1.24, 1.08], SKY = [0.36, 0.39, 0.50];
const num = (v, d) => (v === undefined || v !== v || v === null ? d : +v);

/* how each thing takes light: rough, shine, sheen, light creeping round inside. By the longest matching start of its name */
const MATS = Object.entries({
  '': [0.5, 0.4, 0.2, 0.3], poop: [0.3, 0.7, 0.5, 0.45], face: [0.2, 0.8, 0.3, 0.2], 'thing.hair': [0.7, 0.3, 0.1, 0.3], 'thing.root': [0.8, 0.15, 0, 0.3], 'thing.berg': [0.45, 0.5, 0.3, 0.5], 'thing.slime': [0.15, 0.9, 0.7, 0.6], pick: [0.3, 0.6, 0.3, 0.4], shield: [0.12, 0.9, 0.8, 0.8], ring: [0.5, 0.3, 0.2, 0.6], arrow: [0.4, 0.4, 0.2, 0.6],
  bowl: [0.2, 0.7, 0.4, 0.3], outfall: [0.8, 0.15, 0, 0.3], splat: [0.25, 0.7, 0.4, 0.4], skid: [0.25, 0.6, 0.3, 0.4], drop: [0.18, 0.9, 0.7, 0.5], bub: [0.15, 0.9, 0.8, 0.7], puff: [1, 0, 0, 1], spark: [0.3, 0.6, 0.3, 0.6], star: [0.85, 0.12, 0, 0.45],
}).sort((a, b) => b[0].length - a[0].length);
const matOf = (name) => (MATS.find((m) => name.startsWith(m[0])) || MATS[MATS.length - 1])[1].map((v) => Math.round(v * 255));

/** The tiles the pipes and the ground are made of (art/stuff.js), written once by the card itself -> { ground, pipe }: texture arrays */
export function makeStuff(gl, H, S) {
  const TA = gl.TEXTURE_2D_ARRAY, P = H.program('stuff', S.STUFF_FS), fb = gl.createFramebuffer(), out = {};
  const make = (w, h, n, isPipe) => {
    const t = gl.createTexture(), lv = 1 + Math.floor(Math.log2(Math.min(w, h, 64))); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(TA, t); gl.texStorage3D(TA, lv, gl.RGBA8, w, h, n);
    gl.texParameteri(TA, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); gl.texParameteri(TA, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(TA, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(TA, gl.TEXTURE_WRAP_T, isPipe ? gl.CLAMP_TO_EDGE : gl.REPEAT);
    P.use().f2('uSz', w, h).i1('uPipe', isPipe ? 1 : 0); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h);
    for (let i = 0; i < n; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, i); P.i1('uL', i); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.generateMipmap(TA); return t;
  };
  H.tidy(); const g = S.GROUND, p = S.PIPE; out.ground = make(g.size, g.size, g.layers, false); out.pipe = make(p.w, p.h, p.layers, true); gl.deleteFramebuffer(fb); gl.deleteProgram(P.p); return out;
}
const flat = (list) => new Float32Array(list.flat(2).map((v) => (v / 255) ** 2));      // the shaders square and root where others use 2.2

export function createRenderer(canvas, opts = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'default', preserveDrawingBuffer: !!opts.preserve });
  if (!gl) throw new Error('This game needs WebGL2');
  const T2 = gl.TEXTURE_2D, art = opts.art || null, S = art && art.stuff; if (!S) throw new Error('[render] the art did not bring what the pipes are made of');
  const stats = { ms: 0, gpu: 0, cpu: 0, draws: 0, sprites: 0, parts: 0, tris: 0, meshMs: 0, lost: false, timing: false };
  let quality = opts.quality === undefined ? 1 : Math.max(0, Math.min(2, opts.quality | 0));

  // everything on the card; made again if the browser takes the context away and gives it back
  let H, P, stuff, timer, vao, vbo, atlasA, atlasR, blank, atlasW = 1, atlasH = 1, cap = 0, F32, U8, level = null, menu = null, drain = null;
  const frames = new Map(), missing = new Set(), queries = []; let running = null;
  const COL = S.COLOURS, RUN = new Float32Array(5);

  function init() {
    H = helpers(gl); H.tidy(); timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'); queries.length = 0; running = null;
    P = { ground: H.program('ground', GROUND_FS, GROUND_VS), wall: H.program('wall', WALL_FS(WALL, SHADE), WALL_VS), inside: H.program('inside', INSIDE_FS, INSIDE_VS), spr: H.program('sprite', SPR_FS, SPR_VS) };
    for (const k in P) P[k].use().v3('uKey', KEY).v3('uSky', SKY);
    P.ground.use(); gl.uniform3fv(P.ground.u.uPal, flat(COL.ground)); P.wall.use(); gl.uniform3fv(P.wall.u.uPal, flat(COL.wall)); gl.uniform1fv(P.wall.u.uGloss, new Float32Array(S.GLOSS)); P.inside.use(); gl.uniform3fv(P.inside.u.uPal, flat(COL.inside)); gl.uniform3fv(P.inside.u.uWat, flat(COL.water));
    stuff = makeStuff(gl, H, S); blank = H.tex(1, 1, gl.RGBA8); vao = gl.createVertexArray(); vbo = null; cap = 0; level = menu = null; grow(900);
    atlasA = atlasR = blank; atlasW = atlasH = 1; if (art.atlas && art.atlas.albedo && art.atlas.relief) page(art.atlas.albedo, art.atlas.relief);
  }

  /** The atlas. albedo: straight alpha, sRGB, row 0 at the top. relief: the normal as n*.5+.5 in rgb, y DOWN the picture, its length saying how glazed the spot is (1 matt .. .7 glazed).
      Both are multiplied by the cover here, so that the small copies do not pull in the colour of empty places. */
  function page(alb, rel) {
    const w = atlasW = alb.width, h = atlasH = alb.height, lv = 4, A = alb.data, R = rel.data, rows = 128;
    atlasA = H.tex(w, h, gl.RGBA8, { levels: lv }); atlasR = H.tex(w, h, gl.RGBA8, { levels: lv });
    const a = new Uint8Array(w * rows * 4), r = new Uint8Array(w * rows * 4), A32 = new Uint32Array(A.buffer, A.byteOffset, w * h), R32 = new Uint32Array(R.buffer, R.byteOffset, w * h), a32 = new Uint32Array(a.buffer), r32 = new Uint32Array(r.buffer);
    for (let y = 0; y < h; y += rows) {
      const n = Math.min(rows, h - y), o = y * w;
      for (let i = 0, e = w * n; i < e; i++) {
        const c = A32[o + i], q = c >>> 24, s = R32[o + i]; if (q === 0) { a32[i] = r32[i] = 0; continue; } if (q === 255) { a32[i] = c; r32[i] = s; continue; } const k = q / 255;
        a32[i] = (q << 24) | (((c >> 16) & 255) * k + 0.5) << 16 | (((c >> 8) & 255) * k + 0.5) << 8 | ((c & 255) * k + 0.5);
        r32[i] = ((s >>> 24) * k + 0.5) << 24 | (((s >> 16) & 255) * k + 0.5) << 16 | (((s >> 8) & 255) * k + 0.5) << 8 | ((s & 255) * k + 0.5);
      }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T2, atlasA); gl.texSubImage2D(T2, 0, 0, y, w, n, gl.RGBA, gl.UNSIGNED_BYTE, a, 0); gl.bindTexture(T2, atlasR); gl.texSubImage2D(T2, 0, 0, y, w, n, gl.RGBA, gl.UNSIGNED_BYTE, r, 0);
    }
    for (const t of [atlasA, atlasR]) { gl.bindTexture(T2, t); gl.generateMipmap(T2); gl.texParameteri(T2, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); }
  }

  /* ---------------------------------------------------------------- the drain on the card */
  function lay(d) {
    const t0 = performance.now(), m = buildMesh(d), g = layGround(d), o = { ...m, ground: g, B: new Float32Array(g.b), vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer(), type: m.idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, size: m.idx.BYTES_PER_ELEMENT };
    gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.vb); gl.bufferData(gl.ARRAY_BUFFER, m.verts, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, ROW, 0); gl.vertexAttribPointer(1, 2, gl.SHORT, true, ROW, 16); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, ROW, 20); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_SHORT, false, ROW, 24);
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null); o.verts = o.idx = null; stats.meshMs = performance.now() - t0; return o;
  }
  const lift = (o) => { if (o) { gl.deleteVertexArray(o.vao); gl.deleteBuffer(o.vb); gl.deleteBuffer(o.ib); } };
  function setLevel(d) { drain = d || null; if (gl.isContextLost()) return; H.tidy(); lift(level); level = drain ? lay(drain) : null; }

  /* ---------------------------------------------------------------- the stream of sprites */
  function grow(n) {
    cap = n; const buf = new ArrayBuffer(n * WORDS * 4); F32 = new Float32Array(buf); U8 = new Uint8Array(buf);
    if (vbo) gl.deleteBuffer(vbo); vbo = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }
  let n = 0, V = null, co = 1, si = 0;
  function frameOf(name) {
    let f = frames.get(name); if (f) return f; const src = art.frames && art.frames[name];
    if (src && src.w > 0 && atlasA !== blank) { const k = src.s || 1; f = { mode: 0, u: src.x / atlasW, v: src.y / atlasH, du: src.w / atlasW, dv: src.h / atlasH, w: src.w * k, h: src.h * k, ax: num(src.ax, src.w / 2) * k, ay: num(src.ay, src.h / 2) * k, mat: matOf(String(name)) }; }
    else { missing.add(String(name)); f = { mode: atlasA === blank ? 6 : -1, u: 0, v: 0, du: 1, dv: 1, w: 40, h: 40, ax: 20, ay: 20, mat: matOf('') }; }      // nobody painted it: left out and noted; only with no art at all are there blobs
    f.r = Math.hypot(Math.max(f.ax, f.w - f.ax), Math.max(f.ay, f.h - f.ay)); frames.set(name, f); return f;
  }
  function put(x, y, a, flip, f, w, h, ax, ay, glow, mode, tint, al, mat) {
    if (n >= cap) { const old = F32; grow(cap * 2); F32.set(old); }
    const o = n * WORDS, q = F32, b = o * 4 + 48;
    q[o] = x; q[o + 1] = y; q[o + 2] = a; q[o + 3] = flip; q[o + 4] = f.u; q[o + 5] = f.v; q[o + 6] = f.du; q[o + 7] = f.dv; q[o + 8] = w; q[o + 9] = h; q[o + 10] = ax; q[o + 11] = ay;
    U8[b] = (tint >> 16) & 255; U8[b + 1] = (tint >> 8) & 255; U8[b + 2] = tint & 255; U8[b + 3] = al >= 1 ? 255 : al <= 0 ? 0 : al * 255; U8[b + 4] = mat[0]; U8[b + 5] = mat[1]; U8[b + 6] = mat[2]; U8[b + 7] = mat[3]; U8[b + 8] = glow >= 1 ? 255 : glow > 0 ? glow * 255 : 0; U8[b + 9] = mode; n++;
  }
  function item(it) {
    const al = num(it.al, 1), k0 = num(it.k, 1), wx = +it.x, wy = +it.y; if (al <= 0.004 || !(k0 > 0) || !(wx === wx && wy === wy)) return;
    const c = V.cam, dx = wx - c.x, dy = wy - c.y, x = V.ax + c.zoom * (co * dx - si * dy), y = V.ay + c.zoom * (si * dx + co * dy), k = k0 * c.zoom, own = it.s === 'outfall', qx = k * (own ? 1 : num(it.kx, 1)), qy = k * (own ? 1 : num(it.ky, 1)), f = frameOf(it.s), r = f.r * Math.max(Math.abs(qx), Math.abs(qy));
    if (f.mode < 0 || x + r < V.x || x - r > V.x + V.w || y + r < V.y || y - r > V.y + V.h) return;
    const glow = num(it.glow, 0); if (glow > 0.01) { const R = (Math.min(f.w, f.h) * 0.62 + 26) * k; put(x, y, 0, 1, f, 2 * R, 2 * R, R, R, glow, 5, it.tint || 0xffc46a, al, f.mat); }
    put(x, y, num(it.a, 0) + c.rot, qx < 0 ? -1 : 1, f, f.w * Math.abs(qx), f.h * qy, f.ax * Math.abs(qx), f.ay * qy, glow, f.mode, it.tint || 0xffffff, al, f.mat); stats.sprites++;
  }
  const UNDER = 8;                                           // layer -1: under the pipes, on the ground (a prop beside the drain, or the bowl with the drain cut away in front of it)
  const layerOf = (it, d) => { const l = it.layer; if (l < 0) return UNDER; return l >= 0 && l <= 3 ? l | 0 : l > 3 ? 3 : d; };
  const has = new Uint8Array(16);                            // which layers anybody is in: most of the eight walks through the lists are then skipped
  function census(list, m, d) { for (let i = 0; i < m; i++) { const o = list[i]; if (o) { const l = layerOf(o, d); has[l === UNDER ? UNDER : (o.over ? 4 : 0) + l] = 1; } } }
  function walk(list, m, d, v, over, l) { for (let i = 0; i < m; i++) { const o = list[i]; if (o && !!o.over === over && layerOf(o, d) === l && !(o.view >= 0 && o.view !== v)) item(o); } }
  const ends = new Int32Array(12);                           // where each view's sprites end: under the pipes, under the bridges, over them
  function stream(st, views) {
    n = 0; const I = st.items || NONE, N = Math.min(I.length, num(st.itemN, I.length)), Q = st.parts || NONE, M = Math.min(Q.length, num(st.partN, Q.length)); has.fill(0); census(I, N, 1); census(Q, M, 3);
    for (let v = 0; v < views.length && v < 4; v++) { V = views[v]; co = Math.cos(V.cam.rot); si = Math.sin(V.cam.rot);
      if (has[UNDER]) walk(I, N, 1, v, false, UNDER); ends[v * 3] = n;
      for (let o = 0; o < 2; o++) { for (let l = 0; l < 4; l++) if (has[o * 4 + l]) { walk(I, N, 1, v, o === 1, l); walk(Q, M, 3, v, o === 1, l); } ends[v * 3 + 1 + o] = n; } }
  }
  function sprites(first, last, dim, px) {
    if (last <= first) return; const o = first * WORDS * 4, s = WORDS * 4; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);      // WebGL has no base instance: the attributes are pointed at the first of the run
    for (let i = 0; i < 3; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, s, o + i * 16); for (let i = 0; i < 3; i++) gl.vertexAttribPointer(3 + i, 4, gl.UNSIGNED_BYTE, true, s, o + 48 + i * 4);
    P.spr.use().tex('uA', atlasA).tex('uR', atlasR).f4('uSh', 2 / VIEW.w, -2 / VIEW.h, -1, 1).f2('uAs', atlasW, atlasH).f1('uPx', px).f1('uDim', dim); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, last - first); stats.draws++;
  }

  /* ---------------------------------------------------------------- a frame */
  const camera = (p, v, dim) => p.use().f4('uSh', 2 / VIEW.w, -2 / VIEW.h, -1, 1).f2('uRo', co, si).f2('uCam', v.cam.x, v.cam.y).f1('uDim', dim);
  /** the runs of `range` that this view can see, neighbours sent as one */
  function pipes(m, v, a, b) {
    const c = v.cam, z = c.zoom; let from = -1, to = -1;
    for (let i = a; i <= b; i++) {
      let see = false; if (i < b) { const q = m.parts[i], dx = q.x - c.x, dy = q.y - c.y, x = v.ax + z * (co * dx - si * dy), y = v.ay + z * (si * dx + co * dy), r = q.r * z; see = x + r > v.x && x - r < v.x + v.w && y + r > v.y && y - r < v.y + v.h; if (see) { if (from < 0) from = q.from; to = q.from + q.n; stats.parts++; } }
      if (!see && from >= 0) { gl.drawElements(gl.TRIANGLES, to - from, m.type, from * m.size); stats.draws++; stats.tris += (to - from) / 3; from = -1; }
    }
  }
  function pair(m, v, walls, insides, dim, px, solid, dark) {
    gl.bindVertexArray(m.vao);
    camera(P.wall, v, dim).f3('uAt', v.ax, v.ay, v.cam.zoom).texA('uP', stuff.pipe).f1('uPx', px * v.cam.zoom).f2('uFade', solid ? 1 : 0.6, dark); pipes(m, v, walls[0], walls[1]);
    camera(P.inside, v, dim).f3('uAt', v.ax, v.ay, v.cam.zoom).texA('uP', stuff.pipe).f1('uPx', px * v.cam.zoom).f2('uFade', solid ? 1 : 0.32, 0); gl.uniform1fv(P.inside.u.uRun, RUN); pipes(m, v, insides[0], insides[1]);
  }
  const seen = (m, v, r) => { const c = v.cam; for (let i = r[0]; i < r[1]; i++) { const q = m.parts[i], dx = q.x - c.x, dy = q.y - c.y, x = v.ax + c.zoom * (co * dx - si * dy), y = v.ay + c.zoom * (si * dx + co * dy), R = q.r * c.zoom; if (x + R > v.x && x - R < v.x + v.w && y + R > v.y && y - R < v.y + v.h) return true; } return false; };

  function draw(st, time = 0) {
    if (gl.isContextLost()) return; const t0 = performance.now(); let m = level;
    if (!st || !st.views) { const q = still(); st = q.stage; m = q.mesh; time = 3; }
    stats.draws = stats.sprites = stats.parts = stats.tris = 0; if (stats.timing) poll();
    H.tidy(); if (stats.timing && timer && !running && queries.length < 4) { running = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, running); }
    const views = st.views, cw = canvas.width, ch = canvas.height, px = cw / VIEW.w, py = ch / VIEW.h;
    for (let i = 0; i < 5; i++) RUN[i] = (time * CAT.TUNE.speed * CAT.ZONES[i].speed * 0.62 / S.PIPE.units) % 1;
    stream(st, views); if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, cap * WORDS * 4, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, F32, 0, n * WORDS); }
    gl.viewport(0, 0, cw, ch); gl.clearColor(0.10, 0.07, 0.10, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST); let from = 0;
    for (let i = 0; i < views.length && i < 4; i++) {
      const v = views[i], x0 = Math.round(v.x * px), x1 = Math.round((v.x + v.w) * px), y0 = Math.round(v.y * py), y1 = Math.round((v.y + v.h) * py), dim = 1 - 0.62 * Math.max(0, Math.min(1, num(v.dim, 0))), ghosts = (st.ghost && st.ghost[i]) || NONE; co = Math.cos(v.cam.rot); si = Math.sin(v.cam.rot);
      gl.scissor(x0, ch - y1, Math.max(0, x1 - x0), Math.max(0, y1 - y0)); gl.disable(gl.BLEND); gl.bindVertexArray(null);
      if (m) { const g = m.ground; camera(P.ground, v, dim).f4('uBox', v.x, v.y, v.w, v.h).f3('uAt', v.ax, v.ay, 1 / v.cam.zoom).f2('uAx', g.ax, g.ay).v4('uB', m.B).f4('uSea', g.sea[0], g.sea[1], g.sea[2], g.sea[3]).f2('uDrift', time * 14 % 512, time * -9 % 512).texA('uG', stuff.ground); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); stats.draws++; }
      gl.enable(gl.BLEND); sprites(from, ends[i * 3], dim, px); if (m) pair(m, v, m.walls, m.insides, dim, px, true, 0.62);
      sprites(ends[i * 3], ends[i * 3 + 1], dim, px);
      if (m) for (const b of m.bridges) if (seen(m, v, b.walls)) pair(m, v, b.walls, b.insides, dim, px, !ghosts.includes(b.id), 0.8);
      sprites(ends[i * 3 + 1], ends[i * 3 + 2], dim, px); from = ends[i * 3 + 2];
    }
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null);
    if (running) { gl.endQuery(timer.TIME_ELAPSED_EXT); queries.push(running); running = null; }
    stats.cpu = stats.ms = performance.now() - t0;
  }
  function poll() {
    if (!timer) return; const bad = gl.getParameter(timer.GPU_DISJOINT_EXT);
    while (queries.length && gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE)) { const q = queries.shift(); if (!bad) { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; stats.gpu = stats.gpu ? stats.gpu * 0.8 + v * 0.2 : v; } gl.deleteQuery(q); }
  }

  /** The picture behind the menus: one pipe round the edge of the sheet, a U-bend, with somebody waiting in it. Built when first asked for, and again if the sheet changes its shape. */
  function still() {
    const W = VIEW.w, Hh = VIEW.h; if (menu && menu.w === W && menu.h === Hh) return menu; if (menu) lift(menu.mesh);
    const hx = W / 2 - 118, yb = Hh / 2 - 118, R = 240, P0 = []; for (let y = -Hh / 2 - 200; y < yb - R; y += 10) P0.push([-hx, y]); for (let a = 0; a < 1; a += 10 / (R * Math.PI / 2)) P0.push([-hx + R - R * Math.cos(a * Math.PI / 2), yb - R + R * Math.sin(a * Math.PI / 2)]);
    for (let x = -hx + R; x < hx - R; x += 10) P0.push([x, yb]); for (let a = 0; a < 1; a += 10 / (R * Math.PI / 2)) P0.push([hx - R + R * Math.sin(a * Math.PI / 2), yb - R + R * Math.cos(a * Math.PI / 2)]); for (let y = yb - R; y > -Hh / 2 - 200; y -= 10) P0.push([hx, y]);
    const cut = P0.findIndex((p) => p[0] > 0), seg = (id, pts, zone, prev, next) => { const m = pts.length, s = { id, n: m, x: new Float32Array(m), y: new Float32Array(m), w: new Float32Array(m).fill(72), zone, prev, next, bridge: false }; pts.forEach((p, i) => { s.x[i] = p[0]; s.y[i] = p[1]; }); return s; };
    const d = { segs: [seg(0, P0.slice(0, cut + 1), 0, [], [1]), seg(1, P0.slice(cut), 1, [0], [])] }, it = (s, x, y, a, layer, o) => ({ s, x, y, a, k: 1, al: 1, layer, view: -1, ...o }), px = -hx, py = yb - R - 60;
    const items = [it('ring', px, py, 0, 0, { tint: 0xf0227a }), it('poop', px, py, 1.45, 2, { tint: 0x8a5230, k: 1.25 }), it('face.left', px, py, 1.45, 2, { k: 1.25 }), it('thing.duck', hx - 4, yb - R - 90, -1.7, 1, { k: 1.25 }), it('pick.bubble', -60, yb + 8, 0, 1, { k: 1.15 }), it('bub.0', px + 22, py - 90, 0, 3), it('bub.1', px - 14, py - 130, 0, 3)];
    menu = { w: W, h: Hh, mesh: lay(d), stage: { views: [{ x: 0, y: 0, w: W, h: Hh, ax: W / 2, ay: Hh / 2, cam: { x: 0, y: 0, rot: 0, zoom: 1 }, dim: 0 }], items, itemN: items.length, parts: NONE, partN: 0, ghost: [NONE] } }; menu.mesh.B.fill(1e9); menu.mesh.ground.sea[3] = 0; return menu;
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stats.lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { frames.clear(); init(); stats.lost = false; if (drain) setLevel(drain); });
  init();
  return {
    draw, setLevel, stats, gl, missing,
    resize() {},                                             // nothing to do: every frame looks at the canvas and at VIEW
    setQuality(q) { quality = Math.max(0, Math.min(2, q | 0)); },      // quality is only how many pixels the canvas has, and that is main's
    get quality() { return quality; },
  };
}
