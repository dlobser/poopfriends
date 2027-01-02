// Down the Hatch: the renderer. One pass, no post-processing (HEAT, CONTRACT.md section 2). The tube is flat clay rings that are cut to fit each other: each is a
// band from its own hole to the hole of the ring in front of it, opaque, all in one draw, so every spot of the tube is painted once.
//   stage.rings (Float32Array, RING floats each), stage.ringN    in: middle x, y, radius, seed | the same of the ring in front | its shape: lobes, amp, frill, fine | that of the ring in front | r g b, how wet its walls shine (0..0.5) or 1: only a glow | one over the size of the tube at its front edge, where it is on the skin | the random numbers of the creases (coils: what these columns hold for them is at COIL_VS)
//   stage.lamp [x, y, how far down], in rim radii: the light in the tube. How the rings look is rings.js; RING_VS and RING_FS here are `?rings=old`
//   stage.items[i], stage.itemN, in drawing order:
//     { kind: 0, s (a sprite of art.frames | '.blob' '.ring' '.jet' '.fill' | '#word'), x, y, a b c d (its half axes), r g bl al, soft }
//     { kind: 1, x, y, r0, r1 (radii), a, w (its middle and half its width, radians), look (0 mark, 1 roll, 2 bone, 3 squeeze, 4 groove, 5 glow), seed, r g bl al }
//     { kind: 2, from, n: a strip of stage.pool (POOL floats a corner), al }
import { helpers } from './gl.js';
import { VIEW, LAY, TUNE } from '../core/catalog.js';
import { createWords } from './words.js';
import { look, RIDGE_VS, RIDGE_FS, CUT, cutVerts, COIL_VS, COIL_FS, COIL_CUT } from './rings.js';

export const RING = 25, POOL = 7, MAX_RINGS = 40, MAX_POOL = 160; const RNG = [4, 4, 4, 4, 4, 2, 3], MAX = 260, SEG = 132, ASEG = 44;
const TO = `uniform vec2 uView; vec4 to(vec2 p){ return vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.); }`, COUNT = `uniform float uCount;`, L = `const vec3 LI=vec3(-.40,-.56,.73);`;
const RING_VS = `layout(location=0) in vec4 aIn; layout(location=1) in vec4 aOut; layout(location=2) in vec4 aShIn; layout(location=3) in vec4 aShOut; layout(location=4) in vec4 aCol; ${TO}
out float vT,vQ; out vec2 vE; flat out vec4 vC; flat out float vS; out vec2 vP;
float hole(float a, float s, vec4 h){ return 1.+h.y*(.5+.5*sin(h.x*a+s))+h.w*abs(sin(h.z*.5*a+s*3.))+.012*(1.+sin(2.*a+s*1.7)); }
void main(){ int i=gl_VertexID>>1; float o=float(gl_VertexID&1), a=float(i)/${SEG}.*6.2831853; vec2 e=vec2(-sin(a),cos(a)); float ri=aIn.z*hole(a,aIn.w,aShIn), ro=aOut.z*hole(a,aOut.w,aShOut);
  vec2 p=o<.5?aIn.xy+e*ri:aOut.xy+e*(ro+1.5); vT=o; vQ=o*max(0.,(ro-ri)/max(aIn.z,1.)); vE=e; vC=aCol; vS=aIn.w; vP=(p-aIn.xy)/max(aIn.z,1.); gl_Position=to(p); }`;
const RING_FS = `in float vT,vQ; in vec2 vE; flat in vec4 vC; flat in float vS; in vec2 vP; uniform sampler2D uTile; ${COUNT} ${L} out vec4 o;
void main(){ if(uCount>.5){ o=vec4(1./32.); return; } if(vC.a>.5){ o=vec4(vC.rgb,1.); return; } vec3 t=texture(uTile,vP*.62+vec2(vS*.37,vS*.71)).rgb; vec2 e=normalize(vE), s=(t.rg-.5)*1.5;
  float lip=1.-smoothstep(0.,.10,vQ); vec3 n=normalize(vec3(-s-e*(lip*1.25)+e*.22*smoothstep(.15,.9,vQ),1.)); float l=clamp(dot(n,LI),0.,1.);
  float left=vQ/max(vT,.001)-vQ, sh=mix(.42,1.,smoothstep(0.,.30,left)); vec3 c=vC.rgb*(.30+1.02*l)*sh*(.86+.22*t.b)+vec3(.10)*lip*pow(l,6.);
  if(vC.a>.01){ float w=vC.a, fold=sin(atan(vE.x,vE.y)*13.+sin(vS*3.)*1.5+vQ*2.+t.b*.7); c*=.94+.13*fold; c=mix(c,c*vec3(1.12,.80,.86),smoothstep(.1,-.9,fold)); c+=vC.rgb*vec3(.16,.06,.07)*(1.-smoothstep(0.,.35,vQ)); vec3 g=normalize(vec3(-s*1.5-e*lip,1.)); c+=vec3(1.,.86,.74)*w*sh*(pow(clamp(dot(g,normalize(vec3(-.25,-.38,.89))),0.,1.),26.)*.55+lip*.20); } // wet: soft folds along it and a shine
  o=vec4(c,1.); }`;
const ARC_VS = `layout(location=0) in vec4 aAt; layout(location=1) in vec4 aW; layout(location=2) in vec4 aCol; ${TO} out vec2 v; out float vA; flat out vec4 vC; flat out vec3 vK;
void main(){ float u=float(gl_VertexID>>1)/${ASEG}.*2.-1., o=float(gl_VertexID&1); float a=aW.x+u*aW.y, th=max(.5,(aAt.w-aAt.z)*.5), rm=(aAt.w+aAt.z)*.5, r=mix(aAt.w,aAt.z,o), wv=aW.z>.5&&aW.z<1.5?sin(a*9.+aW.w)*th*.07:0.; vec2 e=vec2(-sin(a),cos(a));
  float n=aW.y*rm/th; v=vec2(u*n,o*2.-1.); vA=a; vC=aCol; vK=vec3(aW.z,aW.w,n); gl_Position=to(aAt.xy+e*(r+wv)); }`;
/* v.x along it in half thicknesses, v.y +1 at the side of the middle of the tube */
const ARC_FS = `in vec2 v; in float vA; flat in vec4 vC; flat in vec3 vK; uniform sampler2D uTile; ${COUNT} ${L} out vec4 o;
void main(){ if(uCount>.5){ o=vec4(1./32.); return; } float k=vK.x, over=max(abs(v.x)-vK.z+1.,0.)*sign(v.x), al; vec2 e=vec2(-sin(vA),cos(vA)), tg=vec2(-cos(vA),-sin(vA)); vec3 c=vC.rgb;
  if(k<.5){ float d=length(vec2(over,v.y)), w=fwidth(d); al=1.-smoothstep(1.-w*1.5,1.,d); c*=.92+.2*(1.-d*d); o=vec4(c,1.)*(al*vC.a); return; }
  if(k>4.5){ float q=.5-.5*v.y; al=q*q*(1.-smoothstep(vK.z-.5,vK.z,abs(v.x))); o=vec4(c,1.)*(al*vC.a); return; }
  if(k>3.5){ float d=abs(v.y), w=fwidth(v.y); al=1.-smoothstep(1.-w*1.5,1.,d); c*=.8+.35*smoothstep(-1.,1.,v.y*dot(e,LI.xy)*1.6); o=vec4(c,1.)*(al*vC.a); return; }
  vec3 t=texture(uTile,vec2(vA*1.2+vK.y,v.y*.16)).rgb; vec2 g=(t.rg-.5); float y=v.y;
  if(k>2.5){ float f=sin(vA*24.+vK.y)*.5, ed=smoothstep(vK.z-.55,vK.z,abs(v.x)), lip=smoothstep(.55,1.,y), aa=fwidth(y); vec3 n=normalize(vec3(-e*(lip*1.3-.25*smoothstep(0.,-1.,y))+tg*(cos(vA*24.+vK.y)*.45*(.4+.6*lip)+sign(v.x)*ed*1.3)-e*g.y,1.)); float l=clamp(dot(n,LI),0.,1.);
    float r=length(vec2(max(abs(v.x)-vK.z+.45,0.),max(y-.55,0.))/.45); al=1.-smoothstep(1.-aa*3.,1.,r); c*=(.32+1.0*l)*mix(.55,1.,smoothstep(-1.,-.35,y))*(.92+.1*f)*(.88+.2*t.b); o=vec4(c+.16*lip*pow(l,8.),1.)*(al*vC.a); return; }
  if(k>1.5) y/=mix(.60,1.,smoothstep(vK.z-3.0,vK.z-1.5,abs(v.x))+.0);
  float d2=over*over+y*y, d=sqrt(d2), w=fwidth(d); al=1.-smoothstep(1.-w*1.5,1.,d); float z=sqrt(max(0.,1.-d2)); vec3 n=normalize(vec3(tg*over-e*y+(tg*g.x-e*g.y)*.8,z+.12)); float l=clamp(dot(n,LI),0.,1.);
  c*=(.34+.95*l)*(.9+.16*t.b); o=vec4(c+vec3(.30)*pow(l,18.),1.)*(al*vC.a); }`;
/* The acid: v.x across it (-1..1), v.y how far down the tube, v.z how lit; vH half its width, in rim radii. A liquid: ripples that run against each other, glints, bubbles that swell and go, froth along the wall */
const POOL_VS = `layout(location=0) in vec2 aP; layout(location=1) in vec4 aV; layout(location=2) in float aH; ${TO} out vec3 v; out float vH; void main(){ v=aV.xyz; vH=aH; vec4 p=to(aP); gl_Position=vec4(p.xyz*aV.w,aV.w); }`;
const POOL_FS = `in vec3 v; in float vH; uniform sampler2D uTile; uniform float uAl, uTime; ${COUNT} out vec4 o; float h1(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*4375.5); }
void main(){ if(uCount>.5){ o=vec4(1./32.); return; } vec2 p=vec2(v.x*vH,v.y); vec3 t=texture(uTile,p*vec2(.42,.30)+vec2(uTime*.045,uTime*.03)).rgb, u=texture(uTile,p*vec2(.31,.47)+vec2(-uTime*.05,uTime*.021)+.4).rgb; vec2 g=(t.rg-.5)+(u.rg-.5); g.y+=.10*sin(p.y*5.+uTime*2.6+2.*p.x);
  float up=.5+g.x*.9-g.y*1.3, d=(1.-abs(v.x))*vH; vec3 c=mix(vec3(.60,.70,.03),vec3(.97,.95,.22),clamp(up,0.,1.)); c=mix(c,vec3(1.,.74,.42),.30*smoothstep(.62,1.05,up)); c+=vec3(1.,1.,.75)*smoothstep(.98,1.16,up)*.75;
  vec2 q=p*3.4, id=floor(q), f=fract(q)-.5; float r=h1(id), life=fract(uTime*(.35+.3*r)+r*7.), R=(.10+.26*life)*step(.56,r); f-=(vec2(h1(id+3.),h1(id+8.))-.5)*.3; float k=length(f); if(R>.0){ float in_=1.-smoothstep(R-.05,R,k); c=mix(c,vec3(.98,.97,.50),in_*(.30+.6*smoothstep(R*.55,R,k))*(1.-life*life*life)); c+=in_*.6*smoothstep(R*.36,R*.2,length(f+R*vec2(.36,.36)))*(1.-life); }
  float froth=smoothstep(.085,.035,d+.022*sin(p.y*8.+uTime*1.5)+.03*(t.b-.5)+.015*sin(p.y*19.-uTime)); c=mix(c,vec3(1.,.97,.70)*(.80+.3*u.b),froth*.9*smoothstep(.04,.22,vH)); o=vec4(c*v.z,1.)*uAl; }`;
const BATCH_VS = `layout(location=0) in vec4 aAt; layout(location=1) in vec4 aAx; layout(location=2) in vec4 aUv; layout(location=3) in vec2 aK; layout(location=4) in vec4 aTint; ${TO} out vec2 v,q; flat out vec4 t; flat out vec2 k;
void main(){ q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1)); v=aUv.xy+q*aUv.zw; q=q*2.-1.; t=aTint; k=aK; gl_Position=to(aAt.xy+aAx.xy*q.x+aAx.zw*q.y); }`;
/* k.x: 0 a clay sprite (its brightest spots stay white whatever the tint), 1 a word, 2 a soft blob, 3 a ring (k.y how thick), 6 a jet (k.y the time), 5 a plain field (k.y how much darker at its foot) */
const BATCH_FS = `in vec2 v,q; flat in vec4 t; flat in vec2 k; uniform sampler2D uArt,uWord; ${COUNT} out vec4 o;
void main(){ if(uCount>.5){ o=vec4(1./32.); return; } vec4 a=texture(uArt,v),w=texture(uWord,v); float al;
  if(k.x<.5){ a.rgb/=max(a.a,.004); vec3 c=a.rgb*t.rgb; float g=dot(a.rgb,vec3(.333)); c+=(1.-c)*.55*smoothstep(.9,1.,g)*step(t.r+t.g+t.b,2.98)*k.y; o=vec4(c,1.)*(a.a*t.a); return; }
  if(k.x<1.5){ o=vec4(w.rgb*t.rgb,w.a)*t.a; return; } if(k.x>5.5){ float e=abs(q.x)+.07*sin(q.y*13.-k.y*31.+q.x*2.)+.05*sin(q.y*37.-k.y*47.), z=1.-e*e; al=1.-smoothstep(.72,.90,e); vec3 c=mix(t.rgb*.62,t.rgb,clamp(z,0.,1.)); c+=vec3(.42,.42,.34)*smoothstep(.35,1.,sin(q.x*9.+sin(q.y*6.-k.y*20.)*1.4))*smoothstep(.75,.2,e)*(.6+.4*sin(q.y*29.-k.y*60.)); o=vec4(min(c,1.),1.)*(al*t.a); return; }
  if(k.x>4.5){ o=vec4(t.rgb*(1.-k.y*(q.y*.5+.5)),1.)*t.a; return; }
  float d=length(q); if(k.x<2.5) al=smoothstep(1.,k.y,d); else al=smoothstep(k.y,k.y*.4,abs(d-1.+k.y)); o=vec4(t.rgb,1.)*(al*t.a); }`;

export function createRenderer(canvas, { art, quality = 1 }) {
  let gl, H, P, tArt, tWord, tTile, words, lost = false, count = 0; const missing = new Set(), stats = { items: 0, draws: 0, rings: 0 }, F = {}, V = {};
  function picTex(src, wrap) { const w = src.width, h = src.height, t = H.tex(w, h, gl.RGBA8, { levels: Math.floor(Math.log2(Math.max(w, h))) + 1, ...(wrap ? { wrapS: gl.REPEAT, wrapT: gl.REPEAT } : {}) }); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); return t; }
  function pre(im) { const o = new ImageData(im.width, im.height), a = im.data, b = o.data; for (let i = 0; i < a.length; i += 4) { const k = a[i + 3] / 255; b[i] = a[i] * k; b[i + 1] = a[i + 1] * k; b[i + 2] = a[i + 2] * k; b[i + 3] = a[i + 3]; } return o; }
  /** a buffer of `most` lots of `size` floats, and what is where in it */
  function lots(name, size, most, parts, div) { const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, size * most * 4, gl.DYNAMIC_DRAW); let at = 0; parts.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, size * 4, at * 4); if (div) gl.vertexAttribDivisor(i, 1); at += n; }); gl.bindVertexArray(null); V[name] = { vao, buf, size }; }
  /** an instanced lot that begins at `from`: WebGL2 has no first instance, so the pointers move */
  function aim(name, from, parts) { const q = V[name]; gl.bindVertexArray(q.vao); gl.bindBuffer(gl.ARRAY_BUFFER, q.buf); let at = from * q.size; for (let i = 0; i < parts.length; i++) { gl.vertexAttribPointer(i, parts[i], gl.FLOAT, false, q.size * 4, at * 4); at += parts[i]; } }
  const SPR = [4, 4, 4, 2, 4], ARC = [4, 4, 4], B = new Float32Array(MAX * 18), A = new Float32Array(MAX * 12);
  function init() {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) throw new Error('no WebGL2'); H = helpers(gl); H.tidy();
    P = { coil: H.program('coil', COIL_FS, COIL_VS), ridge: H.program('ridge', RIDGE_FS, RIDGE_VS), ring: H.program('ring', RING_FS, RING_VS), arc: H.program('arc', ARC_FS, ARC_VS), pool: H.program('pool', POOL_FS, POOL_VS), batch: H.program('batch', BATCH_FS, BATCH_VS) };
    tArt = picTex(pre(art.sprites)); tTile = picTex(art.tile, true); words = createWords(); tWord = picTex(words.canvas); const S = art.sprites; for (const n in art.frames) { const f = art.frames[n]; F[n] = { u: f.x / S.width, v: f.y / S.height, w: f.w / S.width, h: f.h / S.height }; }
    lots('ring', RING, MAX_RINGS, RNG, true); lots('batch', 18, MAX, SPR, true); lots('arc', 12, MAX, ARC, true); lots('pool', POOL, MAX_POOL, [2, 4, 1], false);
  }
  init(); const api = { gl, stats, missing, words, frames: art.frames, onReady: null, get lost() { return lost; } };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; try { init(); api.gl = gl; } catch (e) { console.error('[pootube] the picture did not come back', e); } if (api.onReady) api.onReady(); });

  const load = (name, data, n) => { if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, V[name].buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * V[name].size); };
  function draw(stage) {
    if (lost) return; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND); if (count || !stage || !stage.ringN) { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); } if (!stage) return; let draws = 0;
    // sort into two lots, then draw them in runs
    let nb = 0, na = 0; const I = stage.items, n = stage.itemN;
    for (let i = 0; i < n; i++) {
      const it = I[i]; it.slot = -1;
      if (it.kind === 1) { if (na >= MAX) continue; it.slot = na; const o = na++ * 12; A[o] = it.x; A[o + 1] = it.y; A[o + 2] = it.r0; A[o + 3] = it.r1; A[o + 4] = it.a; A[o + 5] = it.w; A[o + 6] = it.look; A[o + 7] = it.seed; A[o + 8] = it.r; A[o + 9] = it.g; A[o + 10] = it.bl; A[o + 11] = it.al; }
      else if (it.kind === 0) {
        if (nb >= MAX) continue; const s = it.s, c = s.charCodeAt(0); let u = 0, v = 0, w = 0, h = 0, k = 0; if (c === 46) k = s === '.blob' ? 2 : s === '.ring' ? 3 : s === '.jet' ? 6 : 5; else { const f = c === 35 ? words.at[s] : F[s]; if (!f) { missing.add(s); continue; } u = f.u; v = f.v; w = f.w; h = f.h; if (c === 35) k = 1; }
        it.slot = nb; const o = nb++ * 18; B[o] = it.x; B[o + 1] = it.y; B[o + 2] = 0; B[o + 3] = 0; B[o + 4] = it.a; B[o + 5] = it.b; B[o + 6] = it.c; B[o + 7] = it.d; B[o + 8] = u; B[o + 9] = v; B[o + 10] = w; B[o + 11] = h; B[o + 12] = k; B[o + 13] = it.soft; B[o + 14] = it.r; B[o + 15] = it.g; B[o + 16] = it.bl; B[o + 17] = it.al;
      } else it.slot = 0;
    }
    load('batch', B, nb); load('arc', A, na); load('pool', stage.pool, stage.poolN); if (count) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); }
    if (stage.ringN) { load('ring', stage.rings, stage.ringN); gl.bindVertexArray(V.ring.vao); const k = look.k, L = stage.lamp;
      if (k && k.coil && L) {
        P.coil.use().tex('uTile', tTile).f2('uView', VIEW.w, VIEW.h).f1('uCount', count).f3('uMid', L[3], L[4], LAY.R).f4('uForm', k.pitch, k.high, k.turn, TUNE.eye).f4('uWild', k.wander, k.pinch, k.uneven, 0).f1('uLobe', k.lobe).f1('uSheen', k.sheen).f4('uLight', k.amb, k.sun, k.fall, k.ao).f4('uSkin', k.streak, k.dent, k.blot, k.round).f3('uLamp', L[0], L[1], L[2]).v3('uBend', stage.bends);
        const N = stage.ringFar; if (N) { aim('ring', 0, RNG); P.coil.f2('uCut', COIL_CUT[1][0], COIL_CUT[1][1]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, cutVerts(COIL_CUT[1]), N); draws++; } aim('ring', N, RNG); P.coil.f2('uCut', COIL_CUT[0][0], COIL_CUT[0][1]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, cutVerts(COIL_CUT[0]), stage.ringN - N);
      } else if (k && L) { P.ridge.use().tex('uTile', tTile).f2('uView', VIEW.w, VIEW.h).f1('uCount', count).f3('uMid', L[3], L[4], LAY.R).f4('uForm', k.pitch, k.high, k.flat, TUNE.eye).f1('uLobe', k.lobe).f4('uLight', k.amb, k.sun, k.fall, k.ao).f4('uShine', k.gloss, k.tight, k.rim, k.high / k.pitch * k.relief * 2.2).f3('uLamp', L[0], L[1], L[2]).v3('uWarm', k.warm).v3('uCool', k.cool).f2('uSkin', k.relief, k.grain); const N = stage.ringFar; if (N) { aim('ring', 0, RNG); P.ridge.f2('uCut', CUT[1][0], CUT[1][1]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, cutVerts(CUT[1]), N); draws++; } aim('ring', N, RNG); P.ridge.f2('uCut', CUT[0][0], CUT[0][1]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, cutVerts(CUT[0]), stage.ringN - N); }
      else { aim('ring', 0, RNG); P.ring.use().tex('uTile', tTile).f2('uView', VIEW.w, VIEW.h).f1('uCount', count); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, SEG * 2 + 2, stage.ringN); } draws++; }
    if (!count) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    for (let i = 0; i < n;) {
      const it = I[i], k = it.kind; if (it.slot < 0) { i++; continue; } let j = i + 1; if (k !== 2) while (j < n && I[j].kind === k && I[j].slot >= 0) j++;
      if (k === 0) { aim('batch', it.slot, SPR); P.batch.use().tex('uArt', tArt).tex('uWord', tWord).f2('uView', VIEW.w, VIEW.h).f1('uCount', count); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, j - i); }
      else if (k === 1) { aim('arc', it.slot, ARC); P.arc.use().tex('uTile', tTile).f2('uView', VIEW.w, VIEW.h).f1('uCount', count); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, ASEG * 2 + 2, j - i); }
      else { P.pool.use().tex('uTile', tTile).f2('uView', VIEW.w, VIEW.h).f1('uCount', count).f1('uAl', it.al).f1('uTime', stage.clock || 0); gl.bindVertexArray(V.pool.vao); gl.drawArrays(gl.TRIANGLE_STRIP, it.from, it.n); }
      draws++; i = j;
    }
    gl.bindVertexArray(null); stats.items = n; stats.draws = draws; stats.rings = stage.ringN;
  }
  Object.assign(api, { draw, setLevel() {}, resize() {}, setQuality() {},
    /** how many times the average spot of the picture is painted: every fragment adds one */
    overdraw(stage) { const w = canvas.width, h = canvas.height, px = new Uint8Array(w * h * 4), of = (f) => { count = 1; f(); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); count = 0; let s = 0; for (let i = 0; i < px.length; i += 4) s += px[i]; return +(s / 255 * 32 / (w * h)).toFixed(2); }; const all = of(() => draw(stage)), n = stage.itemN; stage.itemN = 0; const tube = of(() => draw(stage)); stage.itemN = n; draw(stage); return { all, tube }; } });
  return api;
}
