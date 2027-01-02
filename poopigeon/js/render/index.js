// Look Out Below: the renderer. One texture with everything on it, and for each view (the pigeon's own; the rows of the whole-park map) two draws in one
// pass: the sky with its hills, peaks or roofs (worlds.js, `look`), and ONE batch of sprites. No post-processing, no targets, nothing uploaded but the list of sprites (HEAT, CONTRACT.md 2).
//   stage.list   Float32Array, 16 numbers a sprite, written by js/stage: x, y (world, its middle), kind, soft | ax, ay, bx, by (half axes) | u, v, w, h | r, g, b, a
//   stage.views  [{ on, x, y, w, h (its place on the sheet), cx, cy, z (world -> sheet), from, to (its sprites) }]
import { helpers } from './gl.js';
import { VIEW, WORLDS } from '../core/catalog.js';
import { createWords } from './words.js';

const MAX = 3600, F = 16;
const BG_VS = `uniform vec4 uCam; uniform vec2 uHalf; out vec2 p; void main(){ vec2 q=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.; p=q*uHalf; gl_Position=vec4(q,0.,1.); }`;
/* The sky, two lines of what is far off, and the soil under everything. uL0..2 the sky from the ground up, 3 4 the far line (its top, its foot), 5 6 the near one, 7 8 the soil,
   9 10 the soil beyond uL2.w. In their w: uL3, uL5 what a line is (0 hills, 1 peaks with snow, 2 roofs), uL0 how much higher it all stands, uL1 whether the windows are lit.
   The hills of the near line are the same sum in js/stage/index.js. Clay by one picture of thumb marks laid over all of it */
const BG_FS = `in vec2 p; uniform sampler2D uSkin; uniform vec4 uCam,uL0,uL1,uL2,uL3,uL4,uL5,uL6,uL7,uL8,uL9,uL10; out vec4 o;
float R(float i){ return fract(sin(i*127.1)*43758.5453); }
float tri(float x){ return abs(fract(x)-.5)*2.; }
void line(inout vec3 c,inout vec2 s,inout float amp,vec2 w,float x,float kind,float h,vec3 a,vec3 b,float deep,float sc,float am){
  if(kind>1.5){ float i=floor(x/118.),j=floor(x/47.); h+=70.*R(i)+ (R(i+7.)>.6?34.*step(.5,R(j)):0.)-30.; float d=h-w.y; if(d>0.){ c=mix(a,b,smoothstep(0.,deep*1.5,d))*(.93+.14*R(i+3.)); vec2 q=vec2(fract(x/23.6),fract(d/34.)),g=vec2(floor(x/23.6),floor(d/34.)); float win=step(.3,q.x)*step(q.x,.72)*step(.3,q.y)*step(q.y,.75)*step(14.,d)*step(.45,R(g.x*3.1+g.y*17.7)); c=mix(c,mix(c*.86,vec3(1.,.84,.52),uL1.w),win*(.35+.45*uL1.w)); s=w.xy/sc; s.x=x/sc; amp=am*.6; } return; }
  if(kind>.5){ h=h*.7+330.*tri(x/1500.)+150.*tri(x/610.+.3)+50.*tri(x/190.); }
  float d=h-w.y; if(d>0.){ c=mix(a,b,smoothstep(0.,deep,d))+.10*smoothstep(deep*.1,0.,d); if(kind>.5) c=mix(c,mix(vec3(.97,.98,1.),vec3(.78,.85,.95),step(.5,fract((x+46.*tri(w.y/130.)+18.*tri(w.y/37.))/1500.))*.5),smoothstep(-6.,6.,w.y-560.-70.*tri(x/97.)-40.*tri(x/41.))); s=vec2(x,w.y)/sc; amp=am; } }
void main(){ vec2 w=uCam.xy+p; vec3 c; float L=uL0.w;
  float t=clamp(w.y/1900.,0.,1.); c=mix(uL0.rgb,mix(uL1.rgb,uL2.rgb,smoothstep(.3,1.,t)),smoothstep(0.,.42,t)); vec2 s=vec2(uCam.x*.1+p.x,w.y)/620.; float amp=.17;
  float x=uCam.x*.22+p.x; line(c,s,amp,w,x,uL3.w,360.+L+96.*sin(x*.00093+1.)+44.*sin(x*.0027),uL3.rgb,uL4.rgb,260.,430.,.24);
  x=uCam.x*.42+p.x; line(c,s,amp,w,x,uL5.w,215.+L+62.*sin(x*.0014+2.)+30.*sin(x*.0041+.6),uL5.rgb,uL6.rgb,150.,340.,.3);
  if(w.y<40.){ bool far=uL2.w>0.&&w.x>uL2.w; c=mix(far?uL9.rgb:uL7.rgb,far?uL10.rgb:uL8.rgb,smoothstep(-225.,-520.,w.y)); s=w/300.; amp=.34; }
  float k=texture(uSkin,s).r-.5; o=vec4(c*(1.+k*amp*2.),1.); }`;
const VS = `layout(location=0) in vec4 aAt; layout(location=1) in vec4 aAx; layout(location=2) in vec4 aUv; layout(location=3) in vec4 aTint; uniform vec4 uCam; uniform vec2 uHalf; out vec2 v,q; flat out vec4 t; flat out vec2 k;
void main(){ q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1)); v=aUv.xy+q*aUv.zw; q=q*2.-1.; t=aTint; k=aAt.zw; vec2 p=aAt.xy+aAx.xy*q.x-aAx.zw*q.y; gl_Position=vec4((p-uCam.xy)/uHalf,0.,1.); }`;
/* k.x: 0 a clay sprite (its brightest spots stay white whatever the tint), 1 a word, 2 a soft blob, 3 a ring (k.y how thick), 4 a flat round dot with a dark edge, 5 a sprite's outline filled with one colour */
const FS = `in vec2 v,q; flat in vec4 t; flat in vec2 k; uniform sampler2D uArt; out vec4 o;
void main(){ vec4 a=texture(uArt,v); if(k.x<.5){ a.rgb/=max(a.a,.004); vec3 c=a.rgb*t.rgb; float g=dot(a.rgb,vec3(.333)); c+=(1.-c)*.5*smoothstep(.88,1.,g)*step(t.r+t.g+t.b,2.98); o=vec4(mix(c,vec3(.80,.86,.84),k.y),1.)*(a.a*t.a); return; }
  if(k.x<1.5){ o=vec4(a.rgb*t.rgb,a.a)*t.a; return; } if(k.x>4.5){ o=vec4(t.rgb,1.)*(smoothstep(.3,.6,a.a)*t.a); return; } float d=length(q),al; if(k.x<2.5) al=smoothstep(1.,k.y,d); else if(k.x<3.5) al=smoothstep(k.y,k.y*.4,abs(d-1.+k.y)); else { al=smoothstep(1.,.86,d); o=vec4(t.rgb*mix(.22,1.,smoothstep(.76,.62,d)),1.)*(al*t.a); return; } o=vec4(t.rgb,1.)*(al*t.a); }`;

/** thumb marks that repeat: 256 x 256, how high the clay is lit */
function skin() {
  const N = 256, C = 9, h = new Float32Array(N * N), o = new Uint8Array(N * N), rnd = (i, j) => { const s = Math.sin((((i % C) + C) % C) * 127.1 + (((j % C) + C) % C) * 311.7) * 43758.5453; return s - Math.floor(s); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * C, v = y / N * C, i = Math.floor(u), j = Math.floor(v); let s = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const dx = i + a + 0.15 + 0.7 * rnd(i + a, j + b) - u, dy = j + b + 0.15 + 0.7 * rnd(i + a + 4, j + b + 7) - v, d = 1 - (dx * dx + dy * dy); if (d > 0) s -= d * d * d * (0.4 + 0.6 * rnd(i + a + 2, j + b + 5)); } h[y * N + x] = s; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = (a) => (a + N) % N, dx = h[y * N + X(x + 2)] - h[y * N + X(x - 2)], dy = h[X(y + 2) * N + x] - h[X(y - 2) * N + x]; o[y * N + x] = Math.max(0, Math.min(255, 127 + (dx * 0.5 - dy * 0.62) * 420)); } return o;
}

export function createRenderer(canvas, { art }) {
  let gl, H, P, tArt, tSkin, buf, vao, lost = false, pages = [], at = [], TW = 2048, TH = 0, look = null, split = 0; const stats = { items: 0, draws: 0, texture: '' }, words = createWords(), frames = {};
  /** where the pages lie on the one texture: in two columns, the next always in the shorter one. `frames` stays the same object; the stage holds on to it */
  function lay(a) {
    pages = [...a.pages, words.canvas]; const last = pages.length - 1, col = [0, 0]; at = pages.map((im) => { const c = col[0] <= col[1] ? 0 : 1, y = col[c]; col[c] += im.height + 8; return [c * 1024, y]; }); TH = Math.max(...col); for (const k in frames) delete frames[k];
    for (const [l, p] of [[a.frames, -1], [words.at, last]]) for (const n in l) { const f = l[n], g = p < 0 ? f.page : p; frames[n] = { u: (at[g][0] + f.x) / TW, v: (at[g][1] + f.y) / TH, w: f.w / TW, h: f.h / TH, cx: f.cx, cy: f.cy, hw: f.hw, hh: f.hh, k: p < 0 ? 0 : 1 }; }
    const W = WORLDS[a.world], L = W.look; split = L.split || 0; look = [...L.sky, L.far[1], L.far[2], L.near[1], L.near[2], ...L.soil, ...(L.soil2 || L.soil)].map((c) => [...c, 0]); look[3][3] = L.far[0]; look[5][3] = L.near[0]; look[0][3] = L.lift; look[1][3] = L.lit; look[2][3] = split; stats.texture = TW + 'x' + TH;
  }
  function upload() { if (tArt) gl.deleteTexture(tArt); tArt = H.tex(TW, TH, gl.RGBA8, { levels: 6 }); pages.forEach((im, i) => gl.texSubImage2D(gl.TEXTURE_2D, 0, at[i][0], at[i][1], im.width, im.height, gl.RGBA, gl.UNSIGNED_BYTE, pre(im))); gl.generateMipmap(gl.TEXTURE_2D); }
  lay(art);
  /** colour times alpha, so that nothing dark creeps in at the edges when it is scaled */
  function pre(im) { const o = new Uint8Array(im.data.length), a = im.data; for (let i = 0; i < a.length; i += 4) { const k = a[i + 3] / 255; o[i] = a[i] * k; o[i + 1] = a[i + 1] * k; o[i + 2] = a[i + 2] * k; o[i + 3] = a[i + 3]; } return o; }
  function init() {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) throw new Error('no WebGL2'); H = helpers(gl); H.tidy(); P = { bg: H.program('sky', BG_FS, BG_VS), batch: H.program('batch', FS, VS) };
    tArt = null; upload();
    tSkin = H.tex(256, 256, gl.R8, { levels: 7, wrapS: gl.REPEAT, wrapT: gl.REPEAT }); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 256, gl.RED, gl.UNSIGNED_BYTE, skin()); gl.generateMipmap(gl.TEXTURE_2D);
    vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, MAX * F * 4, gl.DYNAMIC_DRAW); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
  }
  init(); const api = { stats, frames, MAX, onReady: null, get gl() { return gl; }, get lost() { return lost; }, setQuality() {}, resize() {}, setLevel() {}, /** another world's pictures */ setArt(a) { lay(a); if (!lost) upload(); } };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; try { init(); } catch (e) { console.error('[poopigeon] the picture did not come back', e); } if (api.onReady) api.onReady(); });
  api.draw = (stage) => {
    if (lost) return; const n = Math.min(MAX, stage.count), kx = canvas.width / VIEW.w, ky = canvas.height / VIEW.h; stats.items = n; stats.draws = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, stage.list, 0, n * F); }
    if (stage.views[1] && stage.views[1].on) { gl.clearColor(0.19, 0.09, 0.17, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    for (const V of stage.views) {
      if (!V.on) continue; const x = Math.round(V.x * kx), y = Math.round(canvas.height - (V.y + V.h) * ky), w = Math.round(V.w * kx), h = Math.round(V.h * ky); gl.viewport(x, y, w, h); gl.disable(gl.BLEND); const hw = V.w / V.z / 2, hh = V.h / V.z / 2;
      P.bg.use().tex('uSkin', tSkin).f4('uCam', V.cx, V.cy, V.z, 0).f2('uHalf', hw, hh); for (let i = 0; i < look.length; i++) P.bg.f4('uL' + i, ...look[i]); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); stats.draws++; const m = Math.min(n, V.to) - V.from; if (m <= 0) continue;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); P.batch.use().tex('uArt', tArt).f4('uCam', V.cx, V.cy, V.z, 0).f2('uHalf', hw, hh); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, F * 4, V.from * F * 4 + i * 16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m); gl.bindVertexArray(null); stats.draws++;
    }
  };
  return api;
}
