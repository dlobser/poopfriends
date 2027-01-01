// Pictures into WebGL. Walls and flats: one texture array, a layer of 128 x 128 a picture (smaller ones laid side by side), so a whole level is one draw call
// and a texture repeats by itself. A table beside it says which layer a name starts at, how many frames it has, and where its glow is.
import { isPlate } from './mesh.js';
const SIZE = 128;

export function pixelsOf(img) { const c = document.createElement('canvas'); c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height); }

/** -> { array, info, id(name), layers, names } ; id 0 is the loud checker every unknown name gets, id 1 the sky */
export function buildTextures(gl, art, unit) {
  const tex = (art && art.tex) || {}, names = ['?', 'sky', ...Object.keys(tex).filter((n) => n !== 'sky')], ids = new Map(names.map((n, i) => [n, i])), rows = [], jobs = [null];
  for (const n of names) {
    const t = tex[n], row = { layer: 0, frames: 1, fps: 0, glow: -1, h: 64, flags: (n === 'sky' ? 1 : 0) | (isPlate(n) ? 2 : 0) | (t && t.masked ? 4 : 0) }; rows.push(row); if (!t || n === 'sky') continue;
    const fr = t.frames && t.frames.length ? t.frames : [{ x: t.x, y: t.y }]; row.layer = jobs.length; row.frames = fr.length; row.fps = t.fps || 0; row.h = t.h; for (const f of fr) jobs.push({ t, x: f.x, y: f.y });
    const gs = t.glows || (t.glow ? [t.glow] : null); if (gs) { row.glow = jobs.length; for (let i = 0; i < fr.length; i++) { const g = gs[i] || gs[0]; jobs.push({ t, x: g.x, y: g.y }); } }
  }
  const array = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY, array); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 8, gl.RGBA8, SIZE, SIZE, jobs.length);
  const src = new Map(), out = new Uint8Array(SIZE * SIZE * 4), o32 = new Uint32Array(out.buffer);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  jobs.forEach((j, l) => {
    if (!j) for (let i = 0; i < o32.length; i++) o32[i] = ((i & 15) < 8) !== ((i >> 7 & 15) < 8) ? 0xffff00ff : 0xff101010;
    else { const img = j.t.img || art.atlas; if (!src.has(img)) { const d = pixelsOf(img); src.set(img, { w: d.width, p: new Uint32Array(d.data.buffer) }); } const s = src.get(img), w = j.t.w, h = j.t.h; for (let y = 0, i = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const v = s.p[(j.y + y % h) * s.w + j.x + x % w]; o32[i++] = v >>> 24 ? v : 0; } }
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, l, SIZE, SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
  });
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY); const P = (k, v) => gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); P(gl.TEXTURE_WRAP_S, gl.REPEAT); P(gl.TEXTURE_WRAP_T, gl.REPEAT); P(gl.TEXTURE_MAG_FILTER, gl.LINEAR); P(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const info = new Float32Array(names.length * 8); rows.forEach((r, i) => info.set([r.layer, r.frames, r.fps, r.glow, r.h, r.flags, 0, 0], i * 8));
  return { array, info, names, layers: jobs.length, id: (n) => ids.get(n) || 0 };
}

/** a plain table of floats the shaders read by number */
export function table(gl, unit, w, h, data) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data); edge(gl, gl.NEAREST, gl.NEAREST); return t; }
export function edge(gl, min, mag, wrap = gl.CLAMP_TO_EDGE) { const P = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v); P(gl.TEXTURE_MIN_FILTER, min); P(gl.TEXTURE_MAG_FILTER, mag); P(gl.TEXTURE_WRAP_S, wrap); P(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
/** a sheet of sprites: colours multiplied by alpha, so the smaller copies have no dark fringe */
export function sheetTexture(gl, unit, img, mips) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  if (mips) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3); gl.generateMipmap(gl.TEXTURE_2D); } edge(gl, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, mips ? gl.NEAREST : gl.LINEAR); return t;
}
