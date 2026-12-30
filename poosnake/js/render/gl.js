// Thin WebGL2 helpers: textures, targets, programs whose samplers keep a fixed unit.
// From The Runs, cut down from poofighter/js/render/gl.js. `texA` binds a texture array.
export const FULL_VS = `void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); gl_Position=vec4(p*2.-1.,0.,1.); }`;

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision mediump sampler2DArray;
#define tx(s,u) textureLod(s,u,0.)
`;

export function helpers(gl) {
  const T2 = gl.TEXTURE_2D;
  /** opts: filter, mag, wrapS, wrapT, levels */
  function tex(w, h, fmt, o = {}) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T2, t);
    gl.texStorage2D(T2, o.levels || 1, fmt, Math.max(1, w), Math.max(1, h));
    const f = o.filter || gl.LINEAR;
    gl.texParameteri(T2, gl.TEXTURE_MIN_FILTER, (o.levels || 1) > 1 ? gl.LINEAR_MIPMAP_LINEAR : f);
    gl.texParameteri(T2, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(T2, gl.TEXTURE_WRAP_S, o.wrapS || gl.CLAMP_TO_EDGE);
    gl.texParameteri(T2, gl.TEXTURE_WRAP_T, o.wrapT || gl.CLAMP_TO_EDGE);
    return t;
  }

  function program(name, fs, vs = FULL_VS) {
    const p = gl.createProgram(), sh = [];
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, HEAD + src); gl.compileShader(s); gl.attachShader(p, s); sh.push(s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`[render] ${name}: ${gl.getShaderInfoLog(sh[0]) || ''}${gl.getShaderInfoLog(sh[1]) || ''}${gl.getProgramInfoLog(p) || ''}`);
    sh.forEach((s) => gl.deleteShader(s));
    const u = Object.create(null), units = Object.create(null); let unit = 0;
    gl.useProgram(p);
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i), key = info.name.replace(/\[0\]$/, ''), loc = gl.getUniformLocation(p, info.name);
      if (info.type === gl.SAMPLER_2D || info.type === gl.SAMPLER_2D_ARRAY) {
        const arr = []; for (let k = 0; k < info.size; k++) arr.push(unit + k);
        gl.uniform1iv(loc, arr); units[key] = unit; unit += info.size;
      } else u[key] = loc;
    }
    return {
      name, u, p,
      use() { gl.useProgram(p); return this; },
      tex(key, t, k = 0) { if (units[key] !== undefined) { gl.activeTexture(gl.TEXTURE0 + units[key] + k); gl.bindTexture(T2, t); } return this; },
      texA(key, t) { if (units[key] !== undefined) { gl.activeTexture(gl.TEXTURE0 + units[key]); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); } return this; },
      f1(k, x) { gl.uniform1f(u[k] || null, x); return this; },
      f2(k, x, y) { gl.uniform2f(u[k] || null, x, y); return this; },
      f3(k, x, y, z) { gl.uniform3f(u[k] || null, x, y, z); return this; },
      v3(k, a) { gl.uniform3fv(u[k] || null, a); return this; },
      f4(k, x, y, z, w) { gl.uniform4f(u[k] || null, x, y, z, w); return this; },
      v4(k, a) { gl.uniform4fv(u[k] || null, a); return this; },
      i1(k, x) { gl.uniform1i(u[k] || null, x); return this; },
    };
  }

  /** Put back everything another module may have left behind. */
  function tidy() {
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.RASTERIZER_DISCARD); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.colorMask(true, true, true, true); gl.depthMask(true); gl.blendEquation(gl.FUNC_ADD);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    for (let i = 0; i < 8; i++) gl.bindSampler(i, null);
  }
  return { gl, tex, program, tidy };
}
