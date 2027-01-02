// The card in the air, in raw WebGL2: the night, a pool of light with the card's shadow in it, motes, two stiff leaves joined at the fold,
// confetti. createScene(canvas) -> { size(card), face(id, picture), draw(m, view), lose(), ok }. `m` is motion.js's.
//
// WHICH PICTURE IS WHERE. A leaf lies in x, y and has a +z and a -z side. Shut, seen from +z:
//   rear leaf   z -T..0    +z inR     -z back
//   front leaf  z 0..T     +z front   -z inL      and swings about the fold (side: the left edge, x = 0; top: the top edge, y = 0)
// Seen from behind, left and right change places, so a -z picture is laid on mirrored across (then it reads right from there). The inside of
// a top-fold front leaf is not seen by walking round the card but by lifting it over the top, so that one is turned over up and down instead.
import { rngFrom } from './dsp.js';

const LEAF_V = `#version 300 es
layout(location=0) in vec4 a; // s from the fold, t across it, z side, surface (0 the +z side, 1 the -z side, 2.. edges)
uniform mat4 uP, uM; uniform vec2 uO, uS, uT, uZ; uniform float uBend, uLen; out vec3 vN, vW; out vec2 vST, vF; flat out int vK;
void main(){ float s=a.x; vec3 p=vec3(uO+uS*s+uT*a.y, mix(uZ.x,uZ.y,a.z)); p.z+=uBend*s*s*uLen; vec3 S=normalize(vec3(uS,0.)), T=normalize(vec3(uT,0.)); float d=2.*uBend*s; vec3 up=normalize(vec3(-S.xy*d,1.)), n;
  int k=int(a.w+.5); vK=k; n = k==0?up : k==1?-up : k==2?-S : k==3?S : k==4?-T : T; vN=mat3(uM)*n; vec4 w=uM*vec4(p,1.); vW=w.xyz; vST=vec2(s,a.y); vF=p.xy; gl_Position=uP*w; }`;
const LEAF_F = `#version 300 es
precision highp float; in vec3 vN, vW; in vec2 vST, vF; flat in int vK; out vec4 o;
uniform sampler2D uA, uB; uniform vec4 uBox; uniform vec4 uFlip; uniform vec3 uEye; uniform float uShade, uCrease, uFront, uLen; uniform vec2 uHave;
void main(){
  vec3 N=normalize(vN), V=normalize(uEye-vW), L=normalize(vec3(-.5,.62,.85)-vW*.12);
  vec2 uv=vec2((vF.x-uBox.x)/uBox.z,(uBox.y-vF.y)/uBox.w); vec2 a=mix(uv,1.-uv,uFlip.xy), b=mix(uv,1.-uv,uFlip.zw); vec3 A=texture(uA,a,-.45).rgb, B=texture(uB,b,-.45).rgb; const vec3 stock=vec3(.965,.94,.895);
  vec3 c = vK==0?mix(stock,A,uHave.x) : vK==1?mix(stock,B,uHave.y) : stock*.86;
  float d=dot(N,L), lit=.7+.39*max(d,0.)+.05*N.y; if(vK>1) lit=.5+.5*max(d,0.);
  bool inside = uFront>.5 ? vK==1 : (uFront>-.5 && vK==0);
  if(inside){ lit*=1.-uShade*(1.-.45*vST.x); lit*=1.-.2*exp(-vST.x*uLen/.02); }                              // the other leaf keeps the light off; a groove at the fold
  else if(vK<2&&uCrease>.5) lit*=1.-.14*exp(-vST.x*uLen/.012)+.1*exp(-pow((vST.x*uLen-.022)/.008,2.));         // the outside of the fold, pressed
  vec3 H=normalize(L+V); float sp=pow(max(dot(N,H),0.),26.)*.13+pow(max(dot(N,H),0.),140.)*.06; if(vK>1) sp*=.3;
  o=vec4(c*lit+vec3(1.,.95,.86)*sp,1.); }`;
const QUAD_V = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec2 u; layout(location=2) in vec4 c; uniform mat4 uP; out vec2 vU; out vec4 vC; void main(){ vU=u; vC=c; gl_Position=uP*vec4(p,1.); }`;
const QUAD_F = `#version 300 es
precision mediump float; in vec2 vU; in vec4 vC; uniform sampler2D uA; out vec4 o; void main(){ vec4 t=texture(uA,vU); o=vec4(t.rgb*vC.rgb,t.a)*vC.a; }`;
const SKY_V = `#version 300 es
out vec2 v; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); v=p; gl_Position=vec4(p,1.,1.); }`;
const SKY_F = `#version 300 es
precision highp float; in vec2 v; uniform vec2 uR; uniform float uC; out vec4 o; float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){ vec2 q=(v-vec2(0.,uC))*uR; float d=length(q-vec2(-.12,.14)); vec3 c=mix(vec3(.405,.205,.415),vec3(.135,.062,.165),smoothstep(0.,1.25,d)); c+=vec3(.05,.015,.03)*exp(-2.5*length(q-vec2(-.6,.75))); c*=1.-.22*smoothstep(.6,1.7,length(v)); o=vec4(c+(h(gl_FragCoord.xy)-.5)/160.,1.); }`;
const FLOOR_F = `#version 300 es
precision highp float; in vec2 vU; in vec4 vC; out vec4 o; void main(){ vec2 q=vU*2.-1.; float r=length(q), pool=smoothstep(1.,0.,r); pool*=pool; vec2 k=vec2(q.x/vC.x,q.y/vC.y); float sh=vC.z*smoothstep(1.,.12,length(k)); vec3 c=vec3(.62,.34,.6)*pool*.62; float a=pool*.35; o=vec4(c*(1.-sh)*vC.w,(a*(1.-sh)+sh*pool*.9)*vC.w); }`;

/* ---------- 4 x 4, columns first ---------- */
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const move = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const rotX = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
const rotY = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
const rotZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
const FOV = Math.tan(14.5 * Math.PI / 180), lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** small pictures for the flying things: a soft dot, a scrap of paper, a poop */
function sprites() {
  const c = document.createElement('canvas'); c.width = 384; c.height = 128; const g = c.getContext('2d');
  let q = g.createRadialGradient(64, 64, 0, 64, 64, 60); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.25, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(152, 34); g.lineTo(233, 30); g.lineTo(236, 96); g.lineTo(149, 99); g.fill();
  g.translate(320, 64); const lump = (x, y, rx, ry, a) => { g.save(); g.translate(x, y); g.rotate(a); const l = g.createRadialGradient(-rx * 0.35, -ry * 0.55, 2, 0, 0, rx * 1.05); l.addColorStop(0, '#C48A5A'); l.addColorStop(0.45, '#8A5630'); l.addColorStop(1, '#4F2C15'); g.fillStyle = l; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill(); g.restore(); };
  lump(0, 32, 50, 21, 0); lump(1, 7, 37, 19, -0.1); lump(-1, -17, 24, 15, -0.14); lump(5, -36, 11, 13, 0.55);
g.fillStyle = 'rgba(255,236,205,.4)'; for (const [x, y, a] of [[-24, 24, -0.2], [-15, 0, -0.3], [-9, -22, -0.35]]) { g.beginPath(); g.ellipse(x, y, 10, 3.4, a, 0, 7); g.fill(); } return c;
}
const MOTES = (() => { const r = rngFrom(11), out = [], C = [[1, 0.8, 0.42], [1, 0.55, 0.75], [0.8, 0.66, 0.95], [1, 0.93, 0.8]]; for (let i = 0; i < 64; i++) { const big = i % 9 === 0; out.push({ x: r() * 5 - 2.5, y: r() * 4 - 2, z: big ? -2.4 + r() * 1.2 : r() * 3 - 2.2, s: big ? 0.09 + r() * 0.11 : 0.008 + r() * 0.012, a: big ? 0.07 : 0.3 + r() * 0.4, vx: (r() - 0.5) * 0.05, vy: 0.012 + r() * 0.03, p: r() * 6.3, w: 0.3 + r() * 0.8, c: C[i % 4] }); } return out; })();

export function createScene(canvas, { keep = false } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, premultipliedAlpha: true, preserveDrawingBuffer: keep, powerPreference: 'default' });
  if (!gl) return { ok: false, lose() {} };
  let P, tex, vaoLeaf, count, vaoQ, vbQ, vaoNone, D = { w: 0.65, h: 1, T: 0.008, fold: 'side' }, aniso = null, room = new Float32Array(9 * 6 * 160); const faces = {}, pics = {};

  function program(v, f) { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); gl.deleteShader(h); } gl.linkProgram(p); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); } return { p, u }; }
  function upload(src) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t;
  }
  function build() {
    aniso = gl.getExtension('EXT_texture_filter_anisotropic'); P = { leaf: program(LEAF_V, LEAF_F), quad: program(QUAD_V, QUAD_F), sky: program(SKY_V, SKY_F), floor: program(QUAD_V, FLOOR_F) };
    const v = [], quad = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d), N = 18; for (let i = 0; i < N; i++) { const s = i / N, e = (i + 1) / N; quad([s, 0, 1, 0], [e, 0, 1, 0], [e, 1, 1, 0], [s, 1, 1, 0]); quad([s, 0, 0, 1], [e, 0, 0, 1], [e, 1, 0, 1], [s, 1, 0, 1]); quad([s, 0, 0, 4], [e, 0, 0, 4], [e, 0, 1, 4], [s, 0, 1, 4]); quad([s, 1, 0, 5], [e, 1, 0, 5], [e, 1, 1, 5], [s, 1, 1, 5]); }
    quad([0, 0, 0, 2], [0, 1, 0, 2], [0, 1, 1, 2], [0, 0, 1, 2]); quad([1, 0, 0, 3], [1, 1, 0, 3], [1, 1, 1, 3], [1, 0, 1, 3]); count = v.length / 4;
    vaoLeaf = gl.createVertexArray(); gl.bindVertexArray(vaoLeaf); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    vaoQ = gl.createVertexArray(); gl.bindVertexArray(vaoQ); vbQ = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbQ); gl.bufferData(gl.ARRAY_BUFFER, room.byteLength, gl.DYNAMIC_DRAW); [[3, 0], [2, 12], [4, 20]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, o); }); vaoNone = gl.createVertexArray(); gl.bindVertexArray(null);
    const white = document.createElement('canvas'); white.width = white.height = 2; tex = { bits: upload(sprites()), white: upload(white) }; for (const id in pics) faces[id] = upload(pics[id]);
  }
  build();
  const lost = (e) => e.preventDefault(), back = () => { for (const k in faces) delete faces[k]; build(); }; canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back);

  /** paint quads: list of { p: [x, y, z] middle, x: [..] half across, y: [..] half up, cell, c, a } */
  function quads(prog, list, Pm, t) {
    if (!list.length) return; if (list.length * 54 > room.length) room = new Float32Array(list.length * 54); let n = 0; for (const q of list) for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { for (let i = 0; i < 3; i++) room[n++] = q.p[i] + q.x[i] * sx + q.y[i] * sy; const u = (sx + 1) / 2, w = (1 - sy) / 2; room[n++] = q.cell < 0 ? u : (q.cell + 0.01 + u * 0.98) / 3; room[n++] = w; room[n++] = q.c[0]; room[n++] = q.c[1]; room[n++] = q.c[2]; room[n++] = q.a; }
    gl.useProgram(prog.p); gl.uniformMatrix4fv(prog.u.uP, false, Pm); if (t) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(prog.u.uA, 0); } gl.bindVertexArray(vaoQ); gl.bindBuffer(gl.ARRAY_BUFFER, vbQ); gl.bufferData(gl.ARRAY_BUFFER, room.subarray(0, n), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, n / 9);
  }
  function leaf(M, Pm, eye, o) {
    const { u } = P.leaf, f = D.fold, { w, h } = D; gl.uniformMatrix4fv(u.uM, false, M);
    const [O, S, T, box, len] = f === 'top' ? [[-w / 2, 0], [0, -h], [w, 0], [-w / 2, 0], h] : f === 'side' ? [[0, h / 2], [w, 0], [0, -h], [0, h / 2], w] : [[-w / 2, h / 2], [w, 0], [0, -h], [-w / 2, h / 2], w];
    gl.uniform2fv(u.uO, O); gl.uniform2fv(u.uS, S); gl.uniform2fv(u.uT, T); gl.uniform4f(u.uBox, box[0], box[1], w, h); gl.uniform1f(u.uLen, len); gl.uniform2fv(u.uZ, o.z); gl.uniform1f(u.uBend, o.bend); gl.uniform4fv(u.uFlip, o.flip); gl.uniform1f(u.uShade, o.shade); gl.uniform1f(u.uFront, o.front); gl.uniform1f(u.uCrease, f === 'none' ? 0 : 1);
    [o.a, o.b].forEach((id, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, faces[id] || tex.white); }); gl.uniform2f(u.uHave, faces[o.a] ? 1 : 0, faces[o.b] ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, count);
  }
  /** view.zoom = { z, x, y } (zoom.js, in pixels); answers where the card is before that: { cx, cy, hw, hh } in pixels from the middle.
   *  view = { W, H (pixels), top, bottom (pixels kept clear), side: [shut, open] share of the width it may fill, tall: [shut, open] of what is left of the height } */
  function draw(m, view) {
    if (gl.isContextLost()) return null; const { W, H } = view, { w, h, fold, T } = D, k = clamp(m.wide, 0, 1), bw = lerp(w, fold === 'side' ? 2 * w * 0.995 : w, k), bh = lerp(h, fold === 'top' ? 2 * h * 0.995 : h, k), asp = W / H;
    const top = lerp(view.top[0], view.top[1], k), bottom = lerp(view.bottom[0], view.bottom[1], k), free = Math.max(60, H - top - bottom), availH = free * lerp(view.tall[0], view.tall[1], k), availW = W * lerp(view.side[0], view.side[1], k), near = lerp(0.12, fold === 'none' ? 0.02 : 0.1, k) * (fold === 'top' ? h : w) + Math.abs(Math.sin(m.leaf)) * (fold === 'none' ? 0.42 * w : 0.55 * (fold === 'top' ? h : w));
    const dist = Math.max(bh / 2 / (FOV * availH / H), bw / 2 / (FOV * asp * availW / W)) + near, sy = (bottom - top) / H, n = 0.1, f = 30;
    const Pm = new Float32Array([1 / (FOV * asp), 0, 0, 0, 0, 1 / FOV, 0, 0, 0, -sy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]), Z = view.zoom;
    if (Z) { Pm[0] *= Z.z; Pm[5] *= Z.z; Pm[8] = -2 * Z.x / W; Pm[9] = -sy * Z.z + 2 * Z.y / H; }
    const cam = mul(Pm, move(0, 0, -dist)), eye = [0, 0, dist];
    if (canvas.width !== W) canvas.width = W; if (canvas.height !== H) canvas.height = H; gl.viewport(0, 0, W, H); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.useProgram(P.sky.p); const q = Math.min(W, H); gl.uniform2f(P.sky.u.uR, W / q * 0.75, H / q * 0.75); gl.uniform1f(P.sky.u.uC, sy); gl.bindVertexArray(vaoNone); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const floor = -bh / 2 - 0.13 * Math.max(w, h), turn = Math.abs(Math.cos(m.spin)), wide = bw * 1.05, high = Math.max(0, m.y + 0.02);
    quads(P.floor, [{ p: [0, floor, -0.05], x: [wide, 0, 0], y: [0, 0, -0.62], cell: -1, c: [lerp(0.2, 0.52, turn), 0.34 + 0.1 * (1 - turn), clamp(0.8 - high * 3, 0, 1)], a: clamp(m.intro * 1.4 - 0.4, 0, 1) }], cam, null);
    const mote = (z0, z1) => MOTES.flatMap((d) => { if (d.z < z0 || d.z >= z1) return []; const wrap = (v, r) => ((v + r) % (2 * r) + 2 * r) % (2 * r) - r, x = wrap(d.x + d.vx * m.t + 0.05 * Math.sin(m.t * d.w * 0.6 + d.p), 2.5), y = wrap(d.y + d.vy * m.t, 2), a = d.a * (0.65 + 0.35 * Math.sin(m.t * d.w + d.p)) * Math.min(1, (2 - Math.abs(y)) * 3); return a > 0.004 ? [{ p: [x, y, d.z], x: [d.s, 0, 0], y: [0, d.s, 0], cell: 0, c: d.c, a }] : []; });
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false); quads(P.quad, mote(-9, 0), cam, tex.bits);

    gl.disable(gl.BLEND); gl.depthMask(true); gl.useProgram(P.leaf.p); const { u } = P.leaf; gl.uniformMatrix4fv(u.uP, false, cam); gl.uniform3fv(u.uEye, eye); gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.bindVertexArray(vaoLeaf);
    let M = mul(move(m.x, m.y, m.z), mul(rotZ(m.roll), mul(rotX(m.tip), rotY(m.spin + (fold === 'none' ? m.leaf : 0)))));
    if (fold === 'none') leaf(M, cam, eye, { a: 'front', b: 'back', z: [-T / 2, T / 2], bend: m.bend * 0.6, flip: [0, 0, 1, 0], shade: 0, front: -1 });
    else {
      const side = fold === 'side', half = (Math.PI - m.leaf) / 2 * k, ang = (a) => (side ? rotY(-a) : rotX(-a)), shade = 0.62 * Math.pow(1 - clamp(m.leaf / Math.PI, 0, 1), 1.15);   // open, both leaves lean in by the same amount
      M = mul(M, mul(side ? move(-w / 2 * (1 - k), 0, 0) : move(0, h / 2 * (1 - k), 0), ang(half)));
      leaf(M, cam, eye, { a: 'inR', b: 'back', z: [-T, 0], bend: 0.012 - m.bend * 0.25, flip: [0, 0, 1, 0], shade, front: 0 });
      leaf(mul(M, ang(m.leaf)), cam, eye, { a: 'front', b: 'inL', z: [0, T], bend: m.bend - 0.012 * clamp(m.leaf, 0, 1), flip: side ? [0, 0, 1, 0] : [0, 0, 0, 1], shade, front: 1 });
    }
    gl.enable(gl.BLEND); gl.depthMask(false); quads(P.quad, mote(0, 9), cam, tex.bits);
    quads(P.quad, m.bits.filter((b) => b.age >= 0 && b.z < dist - 0.3).map((b) => { const c = Math.cos(b.a), s = Math.sin(b.a), f = b.kind === 1 ? Math.cos(b.f) : 1, l = b.kind === 1 ? 0.72 + 0.28 * Math.abs(f) : 1; return { p: [b.x, b.y, b.z], x: [c * b.s, s * b.s, 0], y: [-s * b.s * f, c * b.s * f, 0], cell: b.kind, c: b.c.map((v) => v * l), a: clamp((b.life - b.age) * 3, 0, 1) }; }), cam, tex.bits); gl.bindVertexArray(null);
    return { cx: 0, cy: -sy * H / 2, hw: bw / 2 / (FOV * asp * dist) * W / 2, hh: bh / 2 / (FOV * dist) * H / 2 };
  }
  return {
    ok: true, gl, draw,
    size({ w, h, fold }) { const s = Math.max(w, h); D = { w: w / s, h: h / s, T: 0.0075, fold }; for (const id in faces) { gl.deleteTexture(faces[id]); delete faces[id]; delete pics[id]; } },
    /** a face's picture; it is laid on white paper, so a card with no backdrop is a white card */
    face(id, pic) { const c = document.createElement('canvas'); c.width = pic.width; c.height = pic.height; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(pic, 0, 0); if (faces[id]) gl.deleteTexture(faces[id]); pics[id] = c; faces[id] = upload(c); },
    has: (id) => !!faces[id],
    lose() { canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', back); for (const id in pics) delete pics[id]; gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
