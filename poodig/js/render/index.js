// Poop Dig: the renderer (CONTRACT.md, "The look"). WebGL2, one pass, no post-processing. A frame is four copies and one batch: the wall (drawn once a size), the plate and its posts (once a size), the cake
// (render/cake.js: only what changed is shaded again) and up to 1400 sprites that the stage has written (stage/list.js), lit here so that the light stays in the upper left however somebody is turned.
//   createRenderer(canvas, { art }) -> { draw(stage, world, alpha), setWorld(world), resize(), stats }
import { helpers } from './gl.js';
import { VIEW, LAY, FIELD as F, LOOK } from '../core/catalog.js';
import { WALL_FS, STAND_FS } from './room.js';
import { WORDS } from './words.js';
import { createCake, BOX } from './cake.js';

export const MAX = 1400, FLOATS = 20;
const EDGE = 44, STAND = [-58, 40, F.W + 116, F.H + 40];      // sheet units of wall kept beyond every edge, so that a shake never shows the end of it; the picture of the plate and the posts in field units
const FULL_QUAD = `out vec2 v; void main(){ v=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1)); gl_Position=vec4(v.x*2.-1.,1.-v.y*2.,0.,1.); }`;
/* a kept picture on the screen. uAt: its corner and size in sheet units */
const COPY_VS = `uniform vec4 uAt; uniform vec2 uView; out vec2 v; void main(){ v=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1)); vec2 p=uAt.xy+v*uAt.zw; v.y=1.-v.y; gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.); }`;
const COPY_FS = `in vec2 v; uniform sampler2D uTex; uniform vec3 uMul; out vec4 o; void main(){ vec4 c=textureLod(uTex,v,0.); o=vec4(c.rgb*uMul,c.a); }`;
/* aAt: x, y, kind, e.   aAx: the two half axes.   aUv.   aTint.   aMore: four numbers for the kind. uDrop: how far the whole cake is off its plate, how far it is squashed */
const BATCH_VS = `layout(location=0) in vec4 aAt; layout(location=1) in vec4 aAx; layout(location=2) in vec4 aUv; layout(location=3) in vec4 aTint; layout(location=4) in vec4 aMore; uniform vec2 uView,uDrop; uniform vec3 uCam; out vec2 v,q,f; flat out vec4 t,m; flat out vec2 k; flat out vec3 L; flat out vec2 U;
const vec3 SUN=vec3(${LOOK.sun.join(',')});
void main(){ q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1)); v=aUv.xy+q*aUv.zw; q=q*2.-1.; t=aTint; m=aMore; k=aAt.zw; vec2 ex=aAx.xy/max(length(aAx.xy),1e-4), ey=aAx.zw/max(length(aAx.zw),1e-4); L=normalize(vec3(dot(SUN.xy,ex),dot(SUN.xy,ey),SUN.z)); U=vec2(-ex.y,-ey.y);
  f=aAt.xy+aAx.xy*q.x+aAx.zw*q.y; vec2 p=vec2(f.x,${F.H}.-(${F.H}.-f.y)*uDrop.y+uDrop.x)*uCam.z+uCam.xy; gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.); }`;
/* kinds. 0 a clay sprite, lit here (e: how much it glows by itself). 5 the same, cut by the cake's cells: only where a sweet or a nugget still is. 11 only its silhouette, soft: a shadow. 12 its silhouette, sharp: an outline.
   1 a word. 2 a soft blob (e: where it starts to fade). 3 a ring (e: how thick). 4 a line with soft ends (e: its length over its width). 9 a glint: four points. 10 a soap bubble round somebody */
const BATCH_FS = `in vec2 v,q,f; flat in vec4 t,m; flat in vec2 k; flat in vec3 L; flat in vec2 U; uniform sampler2D uArt,uRel,uWord,uMask; out vec4 o;
void main(){ float bias=k.x>10.5&&k.x<11.5?2.2:-.35; vec4 a=texture(uArt,v,bias), r=texture(uRel,v,-.35), w=texture(uWord,v); float al, d=length(q), fw=fwidth(d)*1.2;
  if(k.x>10.5){ o=vec4(t.rgb,1.)*(a.a*t.a); return; }
  if(k.x<.5||k.x>4.5&&k.x<5.5){ float cut=1.; if(k.x>1.){ float s=textureLod(uMask,f/vec2(${F.W}.,${F.H}.),0.).b; cut=smoothstep(.20,.30,s+.05*sin(f.x*.5+f.y*.2)*sin(f.y*.45)); } a.a*=cut; if(a.a<.004) discard; vec3 n=r.xyz*2.-1.; float ln=length(n), gl=clamp((1.-ln)/.3,0.,1.); n/=max(ln,.01); if(cut<.98) n=normalize(n+vec3(.0,.0,-.35*(1.-cut)));
    vec3 al3=pow(a.rgb,vec3(2.2))*t.rgb; float nl=dot(n,L); vec3 wr=clamp((vec3(nl)+vec3(.20,.12,.10))/vec3(1.16),0.,1.);
    vec3 e=vec3(2.,1.84,1.62)*wr+mix(vec3(.37,.31,.30),vec3(.48,.48,.55),.5+.5*dot(n.xy,U))*(.55+.45*n.z); float nh=max(dot(n,normalize(L+vec3(0,0,1))),0.);
    vec3 c=al3*e+vec3(2.,1.84,1.62)*mix(.035*pow(nh,12.),.40*pow(nh,80.)+.07*pow(nh,14.),gl); c=pow(1.-exp(-1.35*c),vec3(.4545)); c=mix(c,vec3(1.,.97,.92),k.y); o=vec4(c,1.)*(a.a*t.a); return; }
  if(k.x<1.5){ o=vec4(w.rgb*t.rgb,w.a)*t.a; return; }
  if(k.x>9.5){ float e=smoothstep(.62,1.,d)*smoothstep(1.,1.-fw,d), g=smoothstep(.20,.0,length(q-vec2(-.45,-.52)))+.5*smoothstep(.10,.0,length(q-vec2(.5,.45))); vec3 c=mix(t.rgb,mix(vec3(1.,.55,.85),vec3(.55,1.,.95),.5+.5*sin(q.x*4.+q.y*3.+m.x)),.45); al=clamp(e*.75+g*.8+.07*step(d,1.),0.,1.); o=vec4(mix(c,vec3(1.),g),1.)*(al*t.a); return; }
  if(k.x>8.5){ vec2 z=abs(q); al=smoothstep(.11,.0,z.x*z.y*3.)*smoothstep(1.,.2,d); al=max(al,smoothstep(.42,.0,d)); o=vec4(t.rgb,1.)*(al*t.a); return; }
  if(k.x<2.5) al=smoothstep(1.,k.y,d); else if(k.x<3.5) al=smoothstep(k.y,k.y*.4,abs(d-1.+k.y)); else { vec2 p=vec2(max(abs(q.x)*k.y-k.y+1.,0.),q.y); al=smoothstep(1.,.45,length(p)); }
  o=vec4(t.rgb,1.)*(al*t.a); }`;

export function createRenderer(canvas, { art }) {
  let gl, H, P, tArt, tRel, tWord, back, stand, buf, vao, cake, dirty = true, fresh = true, lost = false, coming = false, world = null, plate = null; const stats = { items: 0, draws: 0, tiles: 0, cells: 0 };
  function picTex(im) { const w = im.width, h = im.height, t = H.tex(w, h, gl.RGBA8, { levels: Math.floor(Math.log2(Math.max(w, h))) + 1 }); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); return t; }
  /** a picture to keep: made again when its size changes */
  function kept() { const k = { t: null, f: null, w: 0, h: 0, size(w, h) { w = Math.round(w); h = Math.round(h); if (k.w !== w || k.h !== h) { if (k.t) { gl.deleteTexture(k.t); gl.deleteFramebuffer(k.f); } k.t = H.tex(w, h, gl.RGBA8); k.f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, k.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, k.t, 0); k.w = w; k.h = h; } gl.bindFramebuffer(gl.FRAMEBUFFER, k.f); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); } }; return k; }
  function init() {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) throw new Error('no WebGL2'); H = helpers(gl); H.tidy();
    P = { wall: H.program('wall', WALL_FS, FULL_QUAD), stand: H.program('stand', STAND_FS, FULL_QUAD), copy: H.program('copy', COPY_FS, COPY_VS), batch: H.program('batch', BATCH_FS, BATCH_VS) }; tArt = picTex(art.sheet.albedo); tRel = picTex(art.sheet.relief); tWord = picTex(WORDS.im);
    vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, MAX * FLOATS * 4, gl.DYNAMIC_DRAW); for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
    back = kept(); stand = kept(); cake = createCake(gl, H); dirty = fresh = true;
  }
  init(); const api = { stats, onReady: null, get gl() { return gl; }, get lost() { return lost; }, get cake() { return cake; } };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; try { init(); } catch (e) { console.error('[poodig] the picture did not come back', e); } if (api.onReady) api.onReady(); });
  /** what stands still */
  function room() {
    dirty = false; const s = canvas.width / VIEW.w, GW = VIEW.w + 2 * EDGE, GH = VIEW.h + 2 * EDGE, V = LAY.win, z = LAY.z * s; back.size(GW * s, GH * s);
    P.wall.use().f2('uView', GW, GH).f4('uWin', V.x + EDGE, V.y + EDGE + (LAY.whole ? F.air * LAY.z : 0), V.x + V.w + EDGE, V.y + V.h + EDGE).f1('uTable', EDGE + (LAY.whole && !LAY.upright ? V.y + V.h - 118 : V.y + V.h - 3)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    stand.size(STAND[2] * Math.min(1.9, z), STAND[3] * Math.min(1.9, z)); P.stand.use().f4('uBox', ...STAND); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); cake.size(z);
  }
  const copy = (t, x, y, w, h, m = 1) => { P.copy.use().tex('uTex', t).f2('uView', VIEW.w, VIEW.h).f4('uAt', x, y, w, h).f3('uMul', m, m, m); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  return Object.assign(api, {
    setWorld(w) { world = w; fresh = true; }, resize() { dirty = true; },
    draw(stage, w, al = 1) {
      if (lost || !stage) return; if (w !== world) { world = w; fresh = true; } if (dirty) room(); if (fresh || w.cake !== plate) { cake.begin(w); if (!fresh) coming = true; fresh = false; plate = w.cake; } if (coming && w.phase !== 'serve') coming = false; cake.sync(w, coming);
      const b = stage.lay(w, al), n = Math.min(MAX, b.n), C = stage.cam, D = stage.drop, V = LAY.win, z = LAY.z * C.z, X = LAY.x * C.z + C.x, Y = LAY.y * C.z + C.y, s = canvas.width / VIEW.w;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND); copy(back.t, C.x * 0.6 - EDGE, C.y * 0.6 - EDGE, back.w / s, back.h / s);
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (!LAY.whole) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.round((VIEW.h - V.y - V.h) * s), canvas.width, Math.round(V.h * s)); }
      copy(stand.t, X + STAND[0] * z, Y + STAND[1] * z, STAND[2] * z, STAND[3] * z); const top = F.H - (F.H - BOX[1]) * D.s + D.y; if (top * z + Y < VIEW.h && (top + BOX[3] * D.s) * z + Y > 0) copy(cake.tex, X + BOX[0] * z, Y + top * z, BOX[2] * z, BOX[3] * z * D.s);
      if (n) { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.B, 0, n * FLOATS); P.batch.use().tex('uArt', tArt).tex('uRel', tRel).tex('uWord', tWord).tex('uMask', cake.mask).f2('uView', VIEW.w, VIEW.h).f3('uCam', X, Y, z).f2('uDrop', D.y, D.s); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null); }
      gl.disable(gl.SCISSOR_TEST); stats.items = n; stats.draws = n ? 4 : 3; stats.tiles = cake.tiles; stats.cells = cake.cells;
    },
  });
}
