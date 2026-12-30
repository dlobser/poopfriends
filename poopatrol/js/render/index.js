// Bowl Patrol: the renderer. The room is put together once a run (or a resize) into one picture the size of the canvas; a frame is that picture and ONE
// batch of sprites. One pass, no post-processing (HEAT).
//   stage.items[i] = { s: a sprite of art.frames | '.blob' '.ring' '.line' '.arc' '.front' (a toilet again, only what hides the inside of its bowl) '.water' | '#word' (words.js) | '@0' '@1' (that friend's picture, f: [x, y, w, h, ax, ay]),
//                      x, y (sheet), a b c d (its half axes: x axis a, b; y axis c, d), r, g, bl (tint), al, soft }
import { helpers } from './gl.js';
import { VIEW, LAY } from '../core/catalog.js';
import { createWords } from './words.js';
import { MOUTH } from '../art/things.js';

const MAX = 900;
const QUAD_VS = `uniform vec4 uAt, uAx; uniform vec2 uView; out vec2 v; void main(){ vec2 q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1)); v=q; q=q*2.-1.; vec2 p=uAt.xy+uAx.xy*q.x+uAx.zw*q.y; gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.); }`;
/* round the room: dark clay with thumb marks, and the room's soft shadow on it */
const GROUND_FS = `in vec2 v; uniform vec2 uView; uniform vec4 uBox; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float dents(vec2 p){ vec2 i=floor(p),f=p-i; float s=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),c=i+g; vec2 q=g+.15+.7*vec2(h(c),h(c+7.))-f; float d=1.-dot(q,q); if(d>0.) s-=d*d*d*(.4+.6*h(c+3.)); } return s; }
float up(vec2 p){ return dents(p/58.)*5.+dents(p/23.+9.)*1.6+n(p/7.)*.8; }
void main(){ vec2 p=v*uView; float e=1.5,a=up(p+vec2(e,0.))-up(p-vec2(e,0.)),b=up(p+vec2(0.,e))-up(p-vec2(0.,e)); vec3 nn=normalize(vec3(-a/e*.5,-b/e*.5,1.)); float l=clamp(dot(nn,normalize(vec3(-.5,-.6,.75))),0.,1.);
  vec2 q=abs(p-uBox.xy-vec2(8.,14.))-uBox.zw+30.; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-30.; float sh=smoothstep(34.,-10.,d); vec3 c=vec3(.225,.155,.30)*(.35+1.0*l)*(.94+.12*n(p/120.)); o=vec4(c*(1.-.6*sh),1.); }`;
const PIC_FS = `in vec2 v; uniform sampler2D uTex; out vec4 o; void main(){ o=texture(uTex,v); }`;
const FLASH_FS = `in vec2 v; uniform sampler2D uTex; uniform vec4 uFlash; out vec4 o; void main(){ vec3 c=textureLod(uTex,vec2(v.x,1.-v.y),0.).rgb; o=vec4(mix(c,uFlash.rgb,uFlash.a),1.); }`;
const BATCH_VS = `layout(location=0) in vec4 aAt; layout(location=1) in vec4 aAx; layout(location=2) in vec4 aUv; layout(location=3) in vec2 aK; layout(location=4) in vec4 aTint; uniform vec2 uView; out vec2 v,q; flat out vec4 t; flat out vec2 k;
void main(){ q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1)); v=aUv.xy+q*aUv.zw; q=q*2.-1.; t=aTint; k=aK; vec2 p=aAt.xy+aAx.xy*q.x+aAx.zw*q.y; gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.); }`;
/* k.x: 0 a clay sprite, 1 a word, 2 a soft blob, 3 a ring (k.y how thick), 4 a line with round soft ends (k.y its length over its width), 5 the near side of a toilet, 6 and 7 the friends, 8 an arc of a ring
   that fills from the top (k.y: how far, 0..1), 9 mop water (k.y: the clock) */
const BATCH_FS = `in vec2 v,q; flat in vec4 t; flat in vec2 k; uniform sampler2D uArt,uWord,uF0,uF1; out vec4 o;
void main(){ vec4 a=texture(uArt,v),w=texture(uWord,v),f0=texture(uF0,v),f1=texture(uF1,v); float al;
  if(k.x<.5){ a.rgb/=max(a.a,.004); vec3 c=a.rgb*t.rgb; float g=dot(a.rgb,vec3(.333)); c+=(1.-c)*.55*smoothstep(.86,1.,g)*step(t.r+t.g+t.b,2.98); o=vec4(c,1.)*(a.a*t.a); return; }
  if(k.x<1.5){ o=vec4(w.rgb*t.rgb,w.a)*t.a; return; }
  if(k.x>4.5&&k.x<5.5){ vec2 e=vec2(q.x/${(MOUTH.a / MOUTH.half).toFixed(4)},(q.y-${(-MOUTH.rim / MOUTH.half).toFixed(4)})/${(MOUTH.b / MOUTH.half).toFixed(4)}); float lip=abs(e.x)<1.?sqrt(1.-e.x*e.x):0.; o=vec4(a.rgb*t.rgb,a.a)*t.a*smoothstep(lip-.06,lip+.06,e.y); return; }
  if(k.x>5.5&&k.x<7.5){ vec4 c=k.x<6.5?f0:f1; o=vec4(mix(c.rgb,t.rgb*c.a*(.35+.9*dot(c.rgb,vec3(.333))/max(c.a,.01)),k.y),c.a)*t.a; return; }
  float d=length(q);
  if(k.x>8.5){ vec2 p=v*.011; float s=sin(p.x*7.+k.y*3.)+sin(p.y*9.-k.y*2.3+p.x*3.)+sin((p.x+p.y)*13.+k.y*4.); float c=smoothstep(.9,2.6,abs(s)); float e=smoothstep(-1.,-.25,q.x); o=vec4(mix(t.rgb,vec3(.93,.99,1.),c*.6),1.)*(t.a*e*(.75+.25*c)); return; }
  if(k.x>7.5){ float an=atan(q.x,-q.y)/6.2832; if(an<0.)an+=1.; al=smoothstep(.16,.10,abs(d-.84))*mix(.28,1.,step(an,k.y)); o=vec4(t.rgb,1.)*(al*t.a); return; }
  if(k.x<2.5) al=smoothstep(1.,k.y,d); else if(k.x<3.5) al=smoothstep(k.y,k.y*.4,abs(d-1.+k.y)); else { vec2 p=vec2(max(abs(q.x)*k.y-k.y+1.,0.),q.y); al=smoothstep(1.,.25,length(p)); }
  o=vec4(t.rgb,1.)*(al*t.a); }`;
const SOFT = { '.blob': 2, '.ring': 3, '.line': 4, '.front': 5, '.arc': 8, '.water': 9 };

export function createRenderer(canvas, { art }) {
  let gl, H, P, tArt, tWord, tRoom = null, tBack = null, fBack = null, bw = 0, bh = 0, roomUp = null, buf, vao, run = null, dirty = true, words , lost = false; const missing = new Set(), stats = { items: 0, draws: 0 }, F = {}, friends = [null, null], sheets = [null, null];
  function picTex(src, mips) {
    const w = src.width, h = src.height, L = mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, t = H.tex(w, h, gl.RGBA8, { levels: L }); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mips) gl.generateMipmap(gl.TEXTURE_2D); return t;
  }
  /** colour times alpha, so that nothing dark creeps in at the edges when it is scaled */
  function pre(im) { const o = new ImageData(im.width, im.height), a = im.data, b = o.data; for (let i = 0; i < a.length; i += 4) { const k = a[i + 3] / 255; b[i] = a[i] * k; b[i + 1] = a[i + 1] * k; b[i + 2] = a[i + 2] * k; b[i + 3] = a[i + 3]; } return o; }
  function init() {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) throw new Error('no WebGL2'); H = helpers(gl); H.tidy();
    P = { ground: H.program('ground', GROUND_FS, QUAD_VS), pic: H.program('pic', PIC_FS, QUAD_VS), flash: H.program('flash', FLASH_FS, QUAD_VS), batch: H.program('batch', BATCH_FS, BATCH_VS) };
    tArt = picTex(pre(art.sprites), true); words = createWords(); tWord = picTex(words.canvas, true); const S = art.sprites; for (const n in art.frames) { const f = art.frames[n]; F[n] = { u: f.x / S.width, v: f.y / S.height, w: f.w / S.width, h: f.h / S.height, half: f.half }; }
    vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, MAX * 72, gl.DYNAMIC_DRAW);
    [[0, 4, 0], [1, 4, 16], [2, 4, 32], [3, 2, 48], [4, 4, 56]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 72, o); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);
    tRoom = tBack = fBack = null; roomUp = null; dirty = true; friends[0] = friends[1] = null; for (const p of [0, 1]) if (sheets[p]) friends[p] = picTex(pre(sheets[p].im), true);
  }
  const batch = new Float32Array(MAX * 18); init();
  const api = { gl, stats, missing, words, frames: art.frames, onReady: null, get lost() { return lost; } };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; try { init(); api.gl = gl; want(); } catch (e) { console.error('[poopatrol] the picture did not come back', e); } if (api.onReady) api.onReady(); });
  function want() {
    const up = LAY.upright; if (roomUp === up) return;
    art.room(up).then((im) => { if (lost || LAY.upright !== up || roomUp === up) return; if (tRoom) gl.deleteTexture(tRoom); tRoom = picTex(im, true); roomUp = up; dirty = true; if (api.onReady) api.onReady(); }, (e) => console.error('[poopatrol] the room was not made', e));
  }
  function compose() {
    const w = canvas.width, h = canvas.height; if (!tBack || bw !== w || bh !== h) { if (tBack) { gl.deleteTexture(tBack); gl.deleteFramebuffer(fBack); } tBack = H.tex(w, h, gl.RGBA8); fBack = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fBack); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tBack, 0); bw = w; bh = h; }
    dirty = false; gl.bindFramebuffer(gl.FRAMEBUFFER, fBack); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); const z = LAY.z, R = LAY.room, hw = R.W * z / 2, hh = R.H * z / 2, x = LAY.x + hw, y = LAY.y + hh;
    P.ground.use().f2('uView', VIEW.w, VIEW.h).f4('uAt', VIEW.w / 2, VIEW.h / 2, 0, 0).f4('uAx', VIEW.w / 2, 0, 0, VIEW.h / 2).f4('uBox', x, y, hw, hh); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (tRoom) { P.pic.use().tex('uTex', tRoom).f2('uView', VIEW.w, VIEW.h).f4('uAt', x, y, 0, 0).f4('uAx', hw, 0, 0, hh); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  }
  Object.assign(api, {
    setLevel(r) { run = r; dirty = true; want(); }, resize() { dirty = true; want(); },
    /** friend p's pictures (art/sheet.js) */
    setFriend(p, sheet) { if (sheets[p] === sheet && friends[p]) return; sheets[p] = sheet; if (friends[p]) gl.deleteTexture(friends[p]); friends[p] = sheet ? picTex(pre(sheet.im), true) : null; },
    draw(stage) {
      if (lost || !stage) return; if (dirty) compose(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND); const fl = stage.flash;
      P.flash.use().tex('uTex', tBack).f2('uView', VIEW.w, VIEW.h).f4('uAt', VIEW.w / 2, VIEW.h / 2, 0, 0).f4('uAx', VIEW.w / 2, 0, 0, VIEW.h / 2).f4('uFlash', fl.r, fl.g, fl.b, fl.a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      let n = 0; const B = batch;
      for (let i = 0; i < stage.itemN && n < MAX; i++) {
        const it = stage.items[i], s = it.s, c = s.charCodeAt(0); let u = 0, v = 0, w = 1, h = 1, k = 0, e = it.soft;
        if (c === 46) { k = SOFT[s]; if (k === 9) { w = it.u; h = it.v; } else if (k === 5) { const f = F.toilet; u = f.u; v = f.v; w = f.w; h = f.h; } } else if (c === 64) { const p = s === '@1' ? 1 : 0, sh = sheets[p], f = it.f; if (!sh || !f) continue; u = f[0] / sh.im.width; v = f[1] / sh.im.height; w = f[2] / sh.im.width; h = f[3] / sh.im.height; k = 6 + p; } else { const f = c === 35 ? words.at[s] : F[s]; if (!f) { missing.add(s); continue; } u = f.u; v = f.v; w = f.w; h = f.h; if (c === 35) k = 1; }
        const o = n++ * 18; B[o] = it.x; B[o + 1] = it.y; B[o + 2] = 0; B[o + 3] = 0; B[o + 4] = it.a; B[o + 5] = it.b; B[o + 6] = it.c; B[o + 7] = it.d; B[o + 8] = u; B[o + 9] = v; B[o + 10] = w; B[o + 11] = h; B[o + 12] = k; B[o + 13] = e; B[o + 14] = it.r; B[o + 15] = it.g; B[o + 16] = it.bl; B[o + 17] = it.al;
      }
      stats.items = n; stats.draws = 1 + (n ? 1 : 0); if (!n) return; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, B, 0, n * 18);
      P.batch.use().tex('uArt', tArt).tex('uWord', tWord).tex('uF0', friends[0] || tArt).tex('uF1', friends[1] || tArt).f2('uView', VIEW.w, VIEW.h); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null);
    },
  });
  return api;
}
