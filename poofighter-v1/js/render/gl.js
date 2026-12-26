// Thin WebGL2 helpers: programs with cached uniforms, textures, framebuffers. Nothing here knows about paint.

export function createGL(gl) {
  // Half floats are renderable (and blendable) almost everywhere, through one of two extensions.
  const cbf = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  const forced8 = typeof location !== 'undefined' && /[?&]render8\b/.test(location.search);
  let float = !!cbf && !forced8;

  const FMT = {
    rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, 4],
    rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, 8],
    r16f: [gl.R16F, gl.RED, gl.HALF_FLOAT, 2],
    rg16f: [gl.RG16F, gl.RG, gl.HALF_FLOAT, 4],
  };

  function tex(w, h, fmt, filter = gl.LINEAR) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, FMT[fmt][0], w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /** A set of same-sized colour textures behind one framebuffer. */
  function target(w, h, fmts, filter, depth) {
    const texs = fmts.map((f) => tex(w, h, f, filter));
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    let rb = null;
    if (depth) {
      rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
      gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    }
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return {
      w, h, texs, fbo, ok,
      free() { gl.deleteFramebuffer(fbo); if (rb) gl.deleteRenderbuffer(rb); texs.forEach((t) => gl.deleteTexture(t)); },
    };
  }

  if (float) { // the extension can be there and the format still be refused
    const t = target(4, 4, ['rgba16f', 'rgba8']), r = target(4, 4, ['r16f']);
    if (!t.ok || !r.ok) float = false;
    t.free(); r.free();
  }

  function shader(type, src, name) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      const log = gl.getShaderInfoLog(s) || '';
      const n = +(/0:(\d+)/.exec(log) || [0, 0])[1];
      const ctx = src.split('\n').slice(Math.max(0, n - 3), n + 2).join('\n');
      throw new Error(`[render] shader ${name}: ${log}\n${ctx}`);
    }
    return s;
  }

  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
#define HF ${float ? 1 : 0}
`;

  function program(name, vs, fs) {
    const p = gl.createProgram();
    const a = shader(gl.VERTEX_SHADER, HEAD + vs, name + '.vs'), b = shader(gl.FRAGMENT_SHADER, HEAD + fs, name + '.fs');
    gl.attachShader(p, a); gl.attachShader(p, b);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`[render] link ${name}: ${gl.getProgramInfoLog(p)}`);
    gl.deleteShader(a); gl.deleteShader(b);
    const u = Object.create(null);
    const samplers = [];
    p.__n = name; // shows up in GPU captures and the dev harness
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    gl.useProgram(p);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      const key = info.name.replace(/\[0\]$/, '');
      u[key] = gl.getUniformLocation(p, info.name);
      if (info.type === gl.SAMPLER_2D) { gl.uniform1i(u[key], samplers.length); samplers.push(key); }
    }
    return {
      p, u, name,
      use() { gl.useProgram(p); return this; },
      /** bind textures by sampler name; each sampler keeps the unit it was given at link time */
      tex(map) {
        for (let i = 0; i < samplers.length; i++) {
          const t = map[samplers[i]];
          if (t === undefined) continue;
          gl.activeTexture(gl.TEXTURE0 + i);
          gl.bindTexture(gl.TEXTURE_2D, t);
        }
        return this;
      },
      f1(k, x) { gl.uniform1f(u[k] || null, x); return this; },
      f2(k, x, y) { gl.uniform2f(u[k] || null, x, y); return this; },
      f4(k, x, y, z, w) { gl.uniform4f(u[k] || null, x, y, z, w); return this; },
      i1(k, x) { gl.uniform1i(u[k] || null, x); return this; },
      i2(k, x, y) { gl.uniform2i(u[k] || null, x, y); return this; },
      v4(k, arr) { gl.uniform4fv(u[k] || null, arr); return this; },
    };
  }

  /** Unbind everything the gas module could trip over (a texture left bound while it renders into it). */
  function rest() {
    for (let i = 0; i < 12; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.DEPTH_TEST);
  }

  return { gl, float, FMT, tex, target, program, rest };
}

/** One triangle that covers the viewport. */
export const FULL_VS = `
void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); gl_Position=vec4(p*2.-1.,0.,1.); }`;
