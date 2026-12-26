// A small WebGL2 layer: programs with typed uniforms, textures from a pool, framebuffers for any set of textures, full-screen passes.
// Inside the renderer every texture has row 0 = the top row; only the pass that writes to the screen flips.

const FULL_VS = `#version 300 es
void main(){ gl_Position=vec4(float((gl_VertexID<<1)&2)*2.-1.,float(gl_VertexID&2)*2.-1.,0.,1.); }`;
export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp isampler2D;
#define tx(s,u) textureLod(s,u,0.)
`;

export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL2 is not available');
  const full = !!gl.getExtension('EXT_color_buffer_float'), half = full || !!gl.getExtension('EXT_color_buffer_half_float');
  if (!half) throw new Error('This graphics driver cannot draw into float textures');
  const lin32 = full && !!gl.getExtension('OES_texture_float_linear');
  const maxTex = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 8192);

  const F = { // name: internal format, format, type, bytes, can be filtered
    rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, 4, true],
    r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE, 1, true],
    r16f: [gl.R16F, gl.RED, gl.HALF_FLOAT, 2, true],
    rg16f: [gl.RG16F, gl.RG, gl.HALF_FLOAT, 4, true],
    rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, 8, true],
    rgba16i: [gl.RGBA16I, gl.RGBA_INTEGER, gl.SHORT, 8, false],
    rgba32i: [gl.RGBA32I, gl.RGBA_INTEGER, gl.INT, 16, false],
    rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT, 16, lin32],
  };
  // names used by the renderer; precise where the driver allows it, half float otherwise
  F.map = lin32 ? [gl.RG32F, gl.RG, gl.FLOAT, 8, true] : [gl.RG16F, gl.RG, gl.HALF_FLOAT, 4, true];
  F.state = full ? F.rgba32f : F.rgba16f;
  F.soft32 = [gl.R32F, gl.RED, gl.FLOAT, 4, lin32];
  F.height = full ? [gl.R32F, gl.RED, gl.FLOAT, 4, false] : F.r16f;
  F.soft2 = full && lin32 ? [gl.RG32F, gl.RG, gl.FLOAT, 8, true] : [gl.RG16F, gl.RG, gl.HALF_FLOAT, 4, true];   // height and cover, filtered

  let bytes = 0; const free = new Map(); let freeBytes = 0;
  /** opts: mips, repeat, nearest */
  function texture(w, h, fmt, opts = {}) {
    const f = F[fmt], t = { tex: gl.createTexture(), w, h, fmt, mips: !!opts.mips, bytes: w * h * f[3] * (opts.mips ? 1.34 : 1) };
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texStorage2D(gl.TEXTURE_2D, opts.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, f[0], w, h);
    const linear = f[4] && !opts.nearest;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, opts.mips ? gl.LINEAR_MIPMAP_LINEAR : linear ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST);
    const wrap = opts.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    bytes += t.bytes; return t;
  }
  /** n pictures behind one sampler (a texture array). Each of .layers can be drawn into like a texture. opts: mips, repeat */
  function layers(w, h, n, fmt, opts = {}) {
    const f = F[fmt], tex = gl.createTexture(), t = { tex, w, h, fmt, array: true, bytes: w * h * n * f[3] * (opts.mips ? 1.34 : 1) }; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, opts.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, f[0], w, h, n);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, opts.mips && k === gl.TEXTURE_MIN_FILTER ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, opts.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    t.layers = [...Array(n)].map((_, layer) => ({ tex, w, h, fmt, layer })); bytes += t.bytes; return t;
  }
  function drop(t) { if (!t || !t.tex) return; if (t.layers) for (const l of t.layers) for (const [k, f] of fbos) if (f.list.includes(l)) { gl.deleteFramebuffer(f.fbo); fbos.delete(k); } for (const [k, f] of fbos) if (f.list.includes(t)) { gl.deleteFramebuffer(f.fbo); fbos.delete(k); } gl.deleteTexture(t.tex); t.tex = null; bytes -= t.bytes; }
  // pool of plain textures, for everything whose size keeps changing
  function take(w, h, fmt, opts) { const k = fmt + (opts && opts.mips ? 'm' : '') + w + 'x' + h, l = free.get(k); if (l && l.length) { const t = l.pop(); freeBytes -= t.bytes; return t; } return texture(w, h, fmt, opts); }
  function give(t) { if (!t || !t.tex) return; const k = t.fmt + (t.mips ? 'm' : '') + t.w + 'x' + t.h; let l = free.get(k); if (!l) free.set(k, l = []); l.push(t); freeBytes += t.bytes; }
  function trim(limit = 96e6) { if (freeBytes < limit) return; for (const [k, l] of free) { while (l.length && freeBytes > limit * 0.5) { const t = l.shift(); freeBytes -= t.bytes; drop(t); } if (!l.length) free.delete(k); } }

  const ids = new WeakMap(); let nid = 0; const idOf = t => { let i = ids.get(t); if (!i) ids.set(t, i = ++nid); return i; };
  const fbos = new Map(), depths = new Map();
  function fbo(list, depth) {
    const key = list.map(idOf).join('_') + (depth ? 'd' : ''); let f = fbos.get(key);
    if (!f) {
      f = { fbo: gl.createFramebuffer(), list }; gl.bindFramebuffer(gl.FRAMEBUFFER, f.fbo);
      list.forEach((t, i) => t.layer != null ? gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, t.tex, 0, t.layer) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.tex, 0));
      gl.drawBuffers(list.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
      if (depth) {
        const dk = list[0].w + 'x' + list[0].h; let r = depths.get(dk);
        if (!r) { if (depths.size > 12) { for (const x of depths.values()) gl.deleteRenderbuffer(x); depths.clear(); for (const [k, x] of fbos) if (k.endsWith('d') && x !== f) { gl.deleteFramebuffer(x.fbo); fbos.delete(k); } }
          r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, list[0].w, list[0].h); depths.set(dk, r); }
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r);
      }
      const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) console.error('[render] framebuffer', st, list.map(t => t.fmt));
      fbos.set(key, f);
    }
    return f.fbo;
  }

  const programs = new Map();
  function program(name, fs, vs) {
    let p = programs.get(name); if (p) return p;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const v = sh(gl.VERTEX_SHADER, vs ? HEAD + vs : FULL_VS), f = sh(gl.FRAGMENT_SHADER, HEAD + fs), o = gl.createProgram();
    gl.attachShader(o, v); gl.attachShader(o, f); gl.linkProgram(o);
    if (!gl.getProgramParameter(o, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`shader "${name}": ${gl.getShaderInfoLog(v) || ''}${gl.getShaderInfoLog(f) || ''}${gl.getProgramInfoLog(o) || ''}`);
    p = { o, u: new Map(), name }; let unit = 0; gl.useProgram(o);
    const n = gl.isContextLost() ? 0 : gl.getProgramParameter(o, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(o, i), key = a.name.replace('[0]', ''), loc = gl.getUniformLocation(o, a.name), e = { type: a.type, loc, unit: -1 };
      if (a.type === gl.SAMPLER_2D || a.type === gl.INT_SAMPLER_2D || a.type === gl.SAMPLER_2D_ARRAY) { e.unit = unit++; gl.uniform1i(loc, e.unit); }
      p.u.set(key, e);
    }
    programs.set(name, p); return p;
  }
  function uniforms(p, vals) {
    for (const k in vals) {
      const e = p.u.get(k), v = vals[k]; if (!e || v == null) continue;
      if (e.unit >= 0) { gl.activeTexture(gl.TEXTURE0 + e.unit); gl.bindTexture(v.array ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, v.tex); continue; }
      switch (e.type) {
        case gl.FLOAT: typeof v === 'number' ? gl.uniform1f(e.loc, v) : gl.uniform1fv(e.loc, v); break;
        case gl.INT: case gl.BOOL: gl.uniform1i(e.loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(e.loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(e.loc, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(e.loc, v); break;
        default: throw new Error('uniform type of ' + k);
      }
    }
  }
  const empty = gl.createVertexArray();

  function target(out, opts = {}) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? fbo(out, opts.depth) : null);
    const w = out ? out[0].w : opts.w, h = out ? out[0].h : opts.h; gl.viewport(0, 0, w, h);
    const r = opts.rect; if (r) { gl.enable(gl.SCISSOR_TEST); gl.scissor(r[0], r[1], Math.max(0, r[2] - r[0]), Math.max(0, r[3] - r[1])); } else gl.disable(gl.SCISSOR_TEST);
    if (opts.depth) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); } else gl.disable(gl.DEPTH_TEST);
    if (opts.blend) { gl.enable(gl.BLEND); gl.blendFuncSeparate(...opts.blend); } else gl.disable(gl.BLEND);
    if (opts.mask) gl.colorMask(...opts.mask); else gl.colorMask(true, true, true, true);
  }
  /** One full-screen pass into the textures `out` (null = the canvas). rect = [x0, y0, x1, y1] in texels limits it. */
  function pass(p, out, vals, opts) { target(out, opts); gl.useProgram(p.o); uniforms(p, vals); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function clear(out, rgba = [0, 0, 0, 0], rect) { target(out, { rect }); out.forEach((t, i) => /i$/.test(t.fmt) ? gl.clearBufferiv(gl.COLOR, i, rgba) : gl.clearBufferfv(gl.COLOR, i, rgba)); }
  function mipmap(t) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.generateMipmap(gl.TEXTURE_2D); }

  /** A growable vertex buffer with its own layout. attrs: [[size, type, normalized, offset]], stride in bytes. */
  function vertices(attrs, stride, divisor = 0) {
    const vao = gl.createVertexArray(), buf = gl.createBuffer(); let cap = 0;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    attrs.forEach((a, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, a[0], a[1], a[2], stride, a[3]); gl.vertexAttribDivisor(i, divisor); });
    gl.bindVertexArray(null);
    return { vao, set(data) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); if (data.byteLength > cap) { cap = Math.max(4096, data.byteLength * 1.5 | 0); } gl.bufferData(gl.ARRAY_BUFFER, cap, gl.STREAM_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); } };
  }
  return { gl, F, full, lin32, maxTex, texture, layers, drop, take, give, trim, program, uniforms, target, pass, clear, mipmap, vertices, fbo, get bytes() { return bytes; } };
}

/** '#rrggbb' -> [r, g, b] 0..1 (still sRGB) */
export const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
