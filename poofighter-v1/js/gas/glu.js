// Small WebGL2 helpers for the gas solver. The context is shared with the renderer, so everything here
// binds what it needs, and end() leaves the state the contract asks for.

/** What this device can render to. Half-float textures are always linearly filterable in WebGL2, so only
 *  the pressure targets (32-bit, read with texelFetch) could miss filtering, and they never need it. */
export function detect(gl) {
  const full = !!gl.getExtension('EXT_color_buffer_float');
  const half = full || !!gl.getExtension('EXT_color_buffer_half_float');
  const works = (internal, format, type) => {
    const t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, internal, 4, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.deleteFramebuffer(f); gl.deleteTexture(t);
    return ok ? { internal, format, type } : null;
  };
  const rgba16 = half ? works(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT) : null;
  const rg16 = rgba16 && (works(gl.RG16F, gl.RG, gl.HALF_FLOAT) || rgba16);
  const r32 = rgba16 && ((full && works(gl.R32F, gl.RED, gl.FLOAT)) || works(gl.R16F, gl.RED, gl.HALF_FLOAT) || rgba16);
  const rgba8 = { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE };
  while (gl.getError() !== gl.NO_ERROR) { /* a failed probe must not leak an error to the renderer */ }
  return { gpu: !!rgba16, dye: rgba16 || rgba8, vel: rg16, scalar: r32, wind: rgba16, rgba8 };
}

const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

export function createGL(gl) {
  const vao = gl.createVertexArray();
  const programs = [], textures = new Set(), fbos = new Set();
  let units = 0;

  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    return s;
  }

  /** @returns {{p: WebGLProgram, u: Object<string, WebGLUniformLocation>}} */
  function program(name, frag, vert = VERT) {
    const p = gl.createProgram(), v = shader(gl.VERTEX_SHADER, vert), f = shader(gl.FRAGMENT_SHADER, frag);
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
      const log = [gl.getShaderInfoLog(v), gl.getShaderInfoLog(f), gl.getProgramInfoLog(p)].filter(Boolean).join('\n');
      throw new Error(`[gas] shader "${name}": ${log}`);
    }
    gl.deleteShader(v); gl.deleteShader(f);
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) {
      const k = gl.getActiveUniform(p, i).name.replace('[0]', '');
      u[k] = gl.getUniformLocation(p, k);
    }
    programs.push(p);
    return { p, u };
  }

  function target(w, h, fmt, filter = gl.LINEAR, renderable = true) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, fmt.internal, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    textures.add(tex);
    let fbo = null;
    if (renderable) {
      fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.disable(gl.SCISSOR_TEST);
      gl.colorMask(true, true, true, true);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      fbos.add(fbo);
    }
    return { tex, fbo, w, h, fmt };
  }

  function free(t) {
    if (!t) return;
    gl.deleteTexture(t.tex); textures.delete(t.tex);
    if (t.fbo) { gl.deleteFramebuffer(t.fbo); fbos.delete(t.fbo); }
  }

  function begin() {
    gl.bindVertexArray(vao);
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST);
    gl.colorMask(true, true, true, true);
    // a sampler object left on a unit would override our filtering
    for (let i = 0; i < 4; i++) gl.bindSampler(i, null);
  }

  function end() {
    gl.disable(gl.BLEND);
    for (let i = units - 1; i >= 0; i--) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
    gl.activeTexture(gl.TEXTURE0);
    units = 0;
    gl.bindVertexArray(null);
    gl.useProgram(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  let cur = null;
  function use(prog) { cur = prog; gl.useProgram(prog.p); }
  function tex(name, unit, t) {
    if (unit >= units) units = unit + 1;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.uniform1i(cur.u[name], unit);
  }
  function into(t) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, t.w, t.h); }
  function draw(t) { into(t); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function wipe(t) { into(t); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }

  return {
    program, target, free, begin, end, use, tex, into, draw, wipe,
    get u() { return cur.u; },
    dispose() {
      for (const p of programs) gl.deleteProgram(p);
      for (const t of textures) gl.deleteTexture(t);
      for (const f of fbos) gl.deleteFramebuffer(f);
      gl.deleteVertexArray(vao);
    },
  };
}
