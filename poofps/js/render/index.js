// RENDER: all of the drawing. CONTRACT.md section 8. Our own engine, WebGL2.
// A picture: the level (one draw call, heights read by the vertex shader from a table of the sectors as they are now), the splats, the see-through
// walls, shadows, boards, drops, what Kengo holds; then tint and dither; then scaled up. Nothing is rebuilt or thrown away from picture to picture.
import { TINTS } from '../core/catalog.js';
import { sectorAt } from '../map/query.js';
import { buildMesh, buildParts, buildShade, buildEdges, STRIDE } from './mesh.js';
import { buildTextures, table, edge, sheetTexture } from './textures.js';
import { createLights } from './lights.js';
import * as G from './glsl.js';

const U = { sec: 0, arr: 1, info: 2, shade: 3, sky: 4, pic: 5, sheets: 6 }, NEAR = 4, FAR = 12000, WIDEST = 21 / 9, INST = 20;
/** what far away fades to, when scene.haze says nothing */
export const HAZES = { day: [0.78, 0.9, 1], dusk: [1, 0.82, 0.76], night: [0.52, 0.58, 0.86] };

export function createRenderer(canvas, { art = null, cast = null, lines = 240, debug = false } = {}) {
  const keep = !!(globalThis.app && globalThis.app.manual);                                            // tests take the canvas's picture after the fact
  const gl = canvas.getContext('webgl2', { alpha: false, depth: false, stencil: false, antialias: false, preserveDrawingBuffer: keep, powerPreference: 'high-performance' }); if (!gl) throw new Error('this browser has no WebGL2');
  const sheetNames = ['things', ...Object.keys(cast || {})].slice(0, 12), sheetIndex = new Map(sheetNames.map((n, i) => [n, i])), sheetOf = (n) => (n === 'things' ? art && art.things : cast && cast[n]);
  const stats = { calls: 0, tris: 0, sprites: 0, drops: 0, splats: 0, lights: 0, ms: 0, width: 0, height: 0, layers: 0, missing: [] }, lights = createLights();
  let P, tx, R = null, map = null, splat = null, glsl = null, edges = null, W = 0, H = 0, lost = false, sheets = [], weaponTex = null, skyTex = null, fbos = [], instBuf, dropBuf, instVao, dropVao, emptyVao;
  let inst = new Float32Array(128 * INST), drops = new Float32Array(512 * 6); const tints = new Float32Array(24), lit = [0, 0, 0], missing = new Set(); for (let i = 0; i < 8; i++) tints.set(TINTS[i] || TINTS[0], i * 3);

  function program(vs, fs, name) {
    const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); p['s' + t] = s; }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) { const log = [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map((t) => gl.getShaderInfoLog(p['s' + t])).join('') || gl.getProgramInfoLog(p); gl.deleteProgram(p); throw new Error(`render: the ${name} shader: ${log}`); }
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); }
    gl.useProgram(p); for (const [k, v] of [['uSec', U.sec], ['uArr', U.arr], ['uInfo', U.info], ['uShade', U.shade], ['uSky', U.sky], ['uS0', U.pic]]) if (u[k]) gl.uniform1i(u[k], v); if (u.uS) gl.uniform1iv(u.uS, sheetNames.map((_, i) => U.sheets + i)); if (u.uTint) gl.uniform3fv(u.uTint, tints);
    return { p, u };
  }
  function splatProgram() { let p = null; if (glsl) { try { p = program(G.SPLAT_VS, G.splatFS(glsl), 'splat'); } catch (e) { console.warn('[render] SPLAT_GLSL does not compile, using a plain blot:', e.message); } } P.splat = p || program(G.SPLAT_VS, G.splatFS(G.PLAIN_SPLAT), 'plain splat'); }
  function attribs(vao, buf, stride, list, divisor = 0) { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const [loc, n, type, off, kind] of list) { gl.enableVertexAttribArray(loc); if (kind === 'int') gl.vertexAttribIPointer(loc, n, type, stride, off); else gl.vertexAttribPointer(loc, n, type, kind === 'norm', stride, off); gl.vertexAttribDivisor(loc, divisor); } }

  function init() {
    P = { world: program(G.WORLD_VS, G.worldFS(false), 'world'), depth: program(G.WORLD_VS, G.EMPTY_FS, 'depth'), holes: program(G.WORLD_VS, G.worldFS(true), 'see-through'), sprite: program(G.SPRITE_VS, G.spriteFS(sheetNames.length), 'sprite'), shadow: program(G.SHADOW_VS, G.SHADOW_FS, 'shadow'), drop: program(G.DROP_VS, G.DROP_FS, 'drop'), weapon: program(G.WEAPON_VS, G.WEAPON_FS, 'weapon'), post: program(G.FULL_VS, G.POST_FS, 'last'), scale: program(G.FULL_VS, G.SCALE_FS, 'scale') };
    splatProgram(); if (debug) P.edge = program(G.EDGE_VS, G.EDGE_FS, 'edge');
    tx = buildTextures(gl, art, U.arr); tx.infoTex = table(gl, U.info, tx.names.length * 2, 1, tx.info); stats.layers = tx.layers;
    const none = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + U.pic); gl.bindTexture(gl.TEXTURE_2D, none); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 0, 255, 255])); edge(gl, gl.NEAREST, gl.NEAREST);
    sheets = sheetNames.map((_, i) => { gl.activeTexture(gl.TEXTURE0 + U.sheets + i); gl.bindTexture(gl.TEXTURE_2D, none); return null; });
    weaponTex = art && art.weapons ? sheetTexture(gl, U.pic, art.weapons.img, false) : null; skyTex = {}; fbos = []; W = H = 0; emptyVao = gl.createVertexArray();
    instBuf = gl.createBuffer(); instVao = gl.createVertexArray(); gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW); attribs(instVao, instBuf, INST * 4, [0, 1, 2, 3, 4].map((i) => [i, 4, gl.FLOAT, i * 16]), 1);
    dropBuf = gl.createBuffer(); dropVao = gl.createVertexArray(); gl.bindBuffer(gl.ARRAY_BUFFER, dropBuf); gl.bufferData(gl.ARRAY_BUFFER, drops.byteLength, gl.DYNAMIC_DRAW); attribs(dropVao, dropBuf, 24, [[0, 4, gl.FLOAT, 0], [1, 2, gl.FLOAT, 16]]); gl.bindVertexArray(null);
    gl.enable(gl.CULL_FACE); gl.depthFunc(gl.LEQUAL);
  }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; const m = map, s = splat; R = null; init(); self.resize(); if (m) self.setMap(m, s); });

  function target(w, h, depth) {
    const tex = gl.createTexture(), fb = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0 + U.pic); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); edge(gl, gl.LINEAR, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); let rb = null; if (depth) { rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); }
    return { tex, fb, rb };
  }
  function drop() { if (!R) return; for (const t of [R.sec, R.shade]) gl.deleteTexture(t); for (const b of R.bufs) gl.deleteBuffer(b); for (const v of R.vaos) gl.deleteVertexArray(v); R = null; }
  function sheet(i) {                                                                                  // a friend's pictures go to the graphics card when it first matters
    if (!sheets[i]) { const s = sheetOf(sheetNames[i]); if (!s || !s.img) return false; sheets[i] = sheetTexture(gl, U.sheets + i, s.img, true); } return true;
  }
  function splatBuffer() {
    const v = splat.verts; R.splat = { verts: v, vao: gl.createVertexArray(), buf: gl.createBuffer() }; R.bufs.push(R.splat.buf); R.vaos.push(R.splat.vao); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, R.splat.buf); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); attribs(R.splat.vao, R.splat.buf, 64, [0, 1, 2, 3].map((i) => [i, 4, gl.FLOAT, i * 16])); clean();
  }
  const clean = () => { if (typeof splat.clean === 'function') splat.clean(); else splat.dirty = null; };

  const self = {
    gl, stats, get lines() { return lines; }, set lines(n) { lines = Math.max(100, Math.min(1080, Math.round(+n) || 240)); }, debug,
    /** the depth-only pass first; on: fewer hidden pixels are lit. Kept switchable for measuring */
    prepass: true,
    setMap(m, s = null) {
      map = m; splat = s; if (lost || !m) return; drop(); gl.bindVertexArray(null);
      const parts = buildParts(m), size = m.sectors.length + parts.n, mesh = buildMesh(m, (n) => { const id = tx.id(n); if (!id && !missing.has(n)) { missing.add(n); stats.missing.push(n); console.warn('[render] no texture called', n); } return id; }, parts), shade = buildShade(m), rows = Math.ceil(size / 256);
      R = { mesh, parts, size, bufs: [gl.createBuffer(), gl.createBuffer()], vaos: [gl.createVertexArray()], rows, data: new Float32Array(rows * 1024), was: new Float32Array(rows * 1024).fill(NaN), splat: null, shadeAt: [shade.x, shade.y, 1 / (shade.w * shade.cell), 1 / (shade.h * shade.cell)] };
      gl.bindBuffer(gl.ARRAY_BUFFER, R.bufs[0]); gl.bufferData(gl.ARRAY_BUFFER, mesh.verts, gl.STATIC_DRAW); attribs(R.vaos[0], R.bufs[0], STRIDE, [[0, 2, gl.FLOAT, 0], [1, 2, gl.FLOAT, 8], [2, 2, gl.FLOAT, 16], [3, 3, gl.UNSIGNED_SHORT, 24, 'int'], [4, 2, gl.UNSIGNED_BYTE, 30, 'int'], [5, 2, gl.SHORT, 32, 'norm'], [6, 1, gl.UNSIGNED_SHORT, 36, 'int']]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.bufs[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW); gl.bindVertexArray(null);
      R.sec = table(gl, U.sec, 256, rows, R.data); R.shade = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + U.shade); gl.bindTexture(gl.TEXTURE_2D, R.shade); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, shade.w, shade.h, 0, gl.RG, gl.UNSIGNED_BYTE, shade.data); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); edge(gl, gl.LINEAR, gl.LINEAR);
      const name = art && art.sky && (art.sky[m.sky] ? m.sky : 'day'), img = name && art.sky[name]; if (img && !skyTex[name]) { skyTex[name] = sheetTexture(gl, U.sky, img, false); } R.sky = img ? skyTex[name] : null;
      if (debug) { edges = buildEdges(m); const b = gl.createBuffer(), v = gl.createVertexArray(); R.bufs.push(b); R.vaos.push(v); R.edges = v; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, edges, gl.STATIC_DRAW); attribs(v, b, 20, [[0, 2, gl.FLOAT, 0], [1, 3, gl.FLOAT, 8]]); gl.bindVertexArray(null); }
      lights.reset(m, parts); const here = new Set(['things', ...m.things.map((t) => t.type), ...(m.who || [])]);                // the friends of this level now, not in the middle of a fight; the others' pictures go
      sheetNames.forEach((n, i) => { if (here.has(n)) sheet(i); else if (sheets[i]) { gl.deleteTexture(sheets[i]); sheets[i] = null; } });
    },
    /** the canvas to the screen's real pixels (halved above 1440 high: the browser doubles it exactly), the picture `lines` high */
    resize() {
      const two = self.split, dpr = globalThis.devicePixelRatio || 1; let w = Math.round((canvas.clientWidth || innerWidth) * dpr), h = Math.round((canvas.clientHeight || innerHeight) * dpr); while (h > 1440) { w = Math.round(w / 2); h = Math.round(h / 2); } w = Math.max(16, w); h = Math.max(16, h); if (canvas.width !== w) canvas.width = w; if (canvas.height !== h) canvas.height = h;
      // two players: side by side on a wide screen, one over the other on a tall one. Each picture is as fine as one alone, and half as wide or as high, so both cost about what one does
      const beside = w >= h, cw = two && beside ? Math.floor(w / 2) : w, ch = two && !beside ? Math.floor(h / 2) : h; self.beside = beside;
      const aspect = Math.min(WIDEST, cw / ch), pw = Math.round(ch * aspect); self.box = [Math.round((cw - pw) / 2), two && !beside ? h - ch : 0, pw, ch]; self.box2 = [self.box[0] + (beside ? w - cw : 0), 0, pw, ch]; const hh = two ? (beside ? lines : Math.round(lines * 0.75)) : aspect < 1 ? lines * 2 : lines, ww = Math.max(16, Math.round(hh * aspect)); if (ww === W && hh === H) return;      // held upright: twice as fine, or it is a hundred pixels across
      for (const f of fbos) { gl.deleteTexture(f.tex); gl.deleteFramebuffer(f.fb); if (f.rb) gl.deleteRenderbuffer(f.rb); } W = stats.width = ww; H = stats.height = hh; fbos = [target(W, H, true), target(W, H, false)];
    },
    /** both halves, one after the other */
    drawTwo(a, b, time = 0) { const n = {}; self.draw(a, time, self.box, true); for (const k of ['calls', 'tris', 'sprites', 'drops', 'ms']) n[k] = stats[k]; self.draw(b, time, self.box2, false); for (const k in n) stats[k] += n[k]; },
    draw(scene, time = 0, box = self.box, first = true) {
      if (lost || !R || !scene || !scene.view) return; const t0 = performance.now(), v = scene.view, S = R.data, N = map.sectors.length; if (!W) self.resize(); let calls = 0, tris = 0;
      const use = (q) => { gl.useProgram(q.p); return q.u; }, bind = (unit, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); };
      // ---- what has changed
      for (let i = 0; i < N; i++) { const s = map.sectors[i]; S[i * 4] = s.floor; S[i * 4 + 1] = s.ceil; S[i * 4 + 2] = s.light; }
      lights.fill(map, R.parts, scene.lights, v, S); bind(U.sec, R.sec); let same = true; for (let i = 0; i < R.size * 4; i++) if (S[i] !== R.was[i]) { same = false; break; } if (!same) { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, R.rows, gl.RGBA, gl.FLOAT, S); R.was.set(S); }
      for (let i = 0, w = R.mesh.watch; i < w.length; i++) { const q = w[i], now = q.own[q.key]; if (now !== q.was && now) { q.was = now; repaint(q, tx.id(now)); } }
      // ---- the camera
      let fov = v.fov || 90; if (fov > 7) fov *= Math.PI / 180; const tanX = Math.tan(fov / 2) * Math.max(1, W / H * 0.75), tanY = tanX * H / W, c = Math.cos(v.angle), s = Math.sin(v.angle), za = (FAR + NEAR) / (FAR - NEAR), zb = -2 * FAR * NEAR / (FAR - NEAR), haze = scene.haze || HAZES[map.sky] || HAZES.day;
      const common = (u) => { gl.uniform3f(u.uEye, v.x, v.y, v.z); gl.uniform4f(u.uCam, c, s, 1 / tanX, 1 / tanY); gl.uniform2f(u.uZ, za, zb); if (u.uTime) gl.uniform1f(u.uTime, time); if (u.uEyeF) { gl.uniform3f(u.uEyeF, v.x, v.y, v.z); gl.uniform1i(u.uLights, lights.n); if (lights.n) { gl.uniform4fv(u.uLightP, lights.pos); gl.uniform3fv(u.uLightC, lights.col); } gl.uniform3f(u.uHaze, haze[0], haze[1], haze[2]); } if (u.uDir) gl.uniform2f(u.uDir, c, s); if (u.uView) gl.uniform4f(u.uView, W, H, tanX, tanY); if (u.uShadeAt) gl.uniform4fv(u.uShadeAt, R.shadeAt); if (u.uPix) gl.uniform1f(u.uPix, 2 * tanX / W); };
      bind(U.info, tx.infoTex); bind(U.shade, R.shade); bind(U.sky, R.sky); gl.bindFramebuffer(gl.FRAMEBUFFER, fbos[0].fb); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.clearColor(haze[0], haze[1], haze[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      // ---- the level
      const M = R.mesh; gl.bindVertexArray(R.vaos[0]);
      if (self.prepass) { common(use(P.depth)); gl.colorMask(false, false, false, false); gl.drawElements(gl.TRIANGLES, M.solid, gl.UNSIGNED_INT, 0); gl.colorMask(true, true, true, true); calls++; tris += M.solid / 3; }
      common(use(P.world)); gl.drawElements(gl.TRIANGLES, M.solid, gl.UNSIGNED_INT, 0); calls++; tris += M.solid / 3;
      // ---- splats, in the order they fell
      stats.splats = 0;
      if (splat && splat.verts) {
        if (!R.splat || R.splat.verts !== splat.verts) splatBuffer(); else if (splat.dirty) { const [a, b] = splat.dirty, all = splat.verts.length / 16; gl.bindBuffer(gl.ARRAY_BUFFER, R.splat.buf); if (b > a) put(a, Math.min(b, all)); else { put(a, all); put(0, b); } clean(); }
        const n = Math.min(splat.count | 0, splat.verts.length / 16), head = splat.head > 0 && splat.head < n ? splat.head : 0; if (n > 2) { common(use(P.splat)); gl.bindVertexArray(R.splat.vao); gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -4); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, head, n - head); if (head) { gl.drawArrays(gl.TRIANGLES, 0, head); calls++; } gl.depthMask(true); gl.disable(gl.POLYGON_OFFSET_FILL); gl.enable(gl.CULL_FACE); calls++; tris += n / 3; stats.splats = n / 3; }
      }
      if (M.holes) { common(use(P.holes)); gl.bindVertexArray(R.vaos[0]); gl.drawElements(gl.TRIANGLES, M.holes, gl.UNSIGNED_INT, M.solid * 4); calls++; tris += M.holes / 3; }
      // ---- boards
      const n = boards(scene.sprites);
      if (n) {
        gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, n * INST); gl.bindVertexArray(instVao); for (let i = 0; i < sheets.length; i++) if (sheets[i]) bind(U.sheets + i, sheets[i]);
        common(use(P.shadow)); gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -6); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true);
        const u = use(P.sprite); common(u); gl.uniform1f(u.uBoxes, debug ? 1 : 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); calls += 2; tris += n * 4;
      }
      stats.sprites = n; const d = dots(scene.drops); stats.drops = d;
      if (d) { gl.bindBuffer(gl.ARRAY_BUFFER, dropBuf); gl.bufferData(gl.ARRAY_BUFFER, drops.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, drops, 0, d * 6); gl.bindVertexArray(dropVao); common(use(P.drop)); gl.drawArrays(gl.POINTS, 0, d); calls++; }
      if (debug && R.edges) { common(use(P.edge)); gl.bindVertexArray(R.edges); gl.drawArrays(gl.LINES, 0, edges.length / 5); calls++; }
      // ---- on top
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(emptyVao); if (scene.weapon) calls += weapon(scene.weapon, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbos[1].fb); let u = use(P.post); bind(U.pic, fbos[0].tex); const t = scene.tint; if (t) gl.uniform4f(u.uTintA, t[0], t[1], t[2], t[3]); else gl.uniform4f(u.uTintA, 0, 0, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); const b = box; if (first && (b[0] || self.split)) { gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0.06, 0.13, 0.17, 1); gl.clear(gl.COLOR_BUFFER_BIT); } gl.viewport(b[0], b[1], b[2], b[3]); u = use(P.scale); bind(U.pic, fbos[1].tex); gl.uniform2f(u.uGrow2, b[2] / W, b[3] / H); gl.drawArrays(gl.TRIANGLES, 0, 3); calls += 2;
      gl.enable(gl.CULL_FACE); gl.bindVertexArray(null); stats.calls = calls; stats.tris = tris + 2; stats.lights = lights.n; stats.ms = performance.now() - t0;
    },
    box: [0, 0, 0, 0], box2: [0, 0, 0, 0], split: false, beside: true,
    /** the small picture's pixels, row 0 at the top: for tests. raw: before tint and dither */
    pixels(raw = false) { const d = new Uint8Array(W * H * 4), o = new Uint8Array(W * H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, fbos[raw ? 0 : 1].fb); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.bindFramebuffer(gl.FRAMEBUFFER, null); for (let y = 0; y < H; y++) o.set(d.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); return { w: W, h: H, data: o }; },
  };
  const put = (a, b) => { if (b > a) gl.bufferSubData(gl.ARRAY_BUFFER, a * 64, splat.verts, a * 16, (b - a) * 16); };
  const one = new Uint16Array(1);
  function repaint(q, id) { one[0] = id; gl.bindBuffer(gl.ARRAY_BUFFER, R.bufs[0]); for (let i = 0; i < q.n; i++) gl.bufferSubData(gl.ARRAY_BUFFER, (q.from + i) * STRIDE + 28, one); }      // a switch was pressed: it has another picture
  /** the table's row for whatever stands at x, y: its sector's piece there */
  const where = (s, x, y) => { let i = typeof s === 'number' ? s : s ? s.i : -1; if (i < 0) { const q = sectorAt(map, x, y); i = q ? q.i : 0; } return map.sectors.length + R.parts.at(i, x, y); };

  function boards(list) {
    const n = list ? list.length : 0; if (n * INST > inst.length) inst = new Float32Array(Math.ceil(n * 1.5) * INST); let o = 0;
    for (let i = 0; i < n; i++) {
      const s = list[i], k = sheetIndex.get(s.sheet), sh = k === undefined ? null : sheetOf(s.sheet), f = sh && sh.frames[s.frame], ok = f && sheet(k); if (!ok && !missing.has(s.sheet + s.frame)) { missing.add(s.sheet + s.frame); stats.missing.push(s.sheet + '/' + s.frame); console.warn('[render] no picture', s.sheet, s.frame); }
      const tint = TINTS[s.tint] || TINTS[0], id = typeof s.id === 'number' ? s.id : 0, bright = +s.bright || 0, seed = id * 0.6180339887; inst[o] = s.x; inst[o + 1] = s.y; inst[o + 2] = s.z; inst[o + 3] = where(s.sector, s.x, s.y);
      if (ok) { inst[o + 4] = f.x; inst[o + 5] = f.y; inst[o + 6] = f.w; inst[o + 7] = f.h; inst[o + 8] = f.ax; inst[o + 9] = f.ay; } else { inst[o + 4] = inst[o + 5] = 0; inst[o + 6] = inst[o + 7] = 32; inst[o + 8] = 16; inst[o + 9] = 32; }
      inst[o + 10] = s.scale || (sh && sh.scale) || 1; inst[o + 11] = ok ? k : -1; inst[o + 12] = s.flip ? 1 : 0; inst[o + 13] = s.cover || 0; inst[o + 14] = bright; inst[o + 15] = seed - Math.floor(seed); inst[o + 16] = tint[0]; inst[o + 17] = tint[1]; inst[o + 18] = tint[2]; inst[o + 19] = bright > 0.5 || s.cover < 0 ? 0 : 1; o += INST;
    }
    return n;
  }
  function dots(list) {
    const n = list ? list.length : 0; if (n * 6 > drops.length) drops = new Float32Array(Math.ceil(n * 1.5) * 6);
    for (let i = 0, o = 0; i < n; i++, o += 6) { const d = list[i]; drops[o] = d.x; drops[o + 1] = d.y; drops[o + 2] = d.z; drops[o + 3] = d.size; drops[o + 4] = d.tint || 0; drops[o + 5] = where(d.sector, d.x, d.y); } return n;
  }
  /** the picture's anchor goes to (x, y) on a screen 320 x 200 with y downwards, as GAME fills it: at rest (160, 200), the bottom middle */
  function weapon(w, v) {
    const f = art && art.weapons && art.weapons.frames[w.frame]; if (!f || !weaponTex) { if (!missing.has(w.frame)) { missing.add(w.frame); stats.missing.push('weapons/' + w.frame); console.warn('[render] no weapon picture', w.frame); } return 0; }
    const k = Math.min(H / 200, W / 200), a = globalThis.app, hh = H / lines, bar = (a && a.ui && a.ui.barLines || 0) * hh * 0.5,      /* half the bar: the arms tuck in behind it, so whoever is straight ahead shows (the orchestrator) */ x = W / 2 + (w.x - 160 - f.ax) * k, y = bar + (200 - w.y + f.ay - f.h) * k, q = where(v.sector, v.x, v.y), L = R.data[q * 4 + 2] / 255, amb = Math.min(1, 0.15 + L * 0.95), b = +w.bright || 0;
    lit[0] = lit[1] = lit[2] = 0; lights.spot(R.data[q * 4 + 3], v.x, v.y, v.z - 12, lit); for (let j = 0; j < 3; j++) { const t = amb + lit[j] * 0.5; lit[j] = Math.min(1.22, t + (1.2 - t) * Math.min(1, b)); }
    const u = P.weapon.u; gl.useProgram(P.weapon.p); gl.activeTexture(gl.TEXTURE0 + U.pic); gl.bindTexture(gl.TEXTURE_2D, weaponTex); gl.uniform4f(u.uBox, x / W * 2 - 1, y / H * 2 - 1, (x + f.w * k) / W * 2 - 1, (y + f.h * k) / H * 2 - 1); gl.uniform4f(u.uFrame, f.x, f.y, f.w, f.h); gl.uniform3f(u.uLit, lit[0], lit[1], lit[2]); gl.uniform1f(u.uGrow, Math.max(1, k)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return 1;
  }

  init(); self.resize();
  import('../splat/glsl.js').then((m) => { glsl = m.SPLAT_GLSL || null; if (glsl && !lost) { gl.deleteProgram(P.splat.p); splatProgram(); } }, () => { /* not there yet: the plain blot stays */ });
  return self;
}
