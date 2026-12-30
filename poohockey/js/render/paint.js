// Poop Hockey: the muck on the floor (2026-12-29, the owner: "poop hockey's trail painting should use things from poopainter - it should splatter and be
// real gross - right now it's just leaving a brown airbrush trail, boring").
// The way Poopainter does it (poopainter/js/render/splat.js and shade.js), cut down to what a game can afford:
//   1. every dab is a soft kernel ADDED into a small field of thickness; kernels that overlap run together, a ragged outline travels with each lump;
//   2. the field is cut at a threshold into goo with a rounded edge, and lit: one key light from the upper left, light leaking into thin parts, a window
//      reflected in everything wet (Poopainter's room()), shadows of the thick parts, corn;
//   3. below the threshold it is a stain. The whole field loses thickness evenly, so a smear thins from its edges, becomes a stain and is gone.
// HEAT: the field (1024 wide, 8 bits) and the lit picture are in TABLE space and are only worked on where something changed: new dabs light their own
// rectangle, and the drying is a whole pass a few times a second. A frame of play still draws the lit picture as ONE sprite of the batch.
import { TABLE as T, TUNE, LAY } from '../core/catalog.js';

export const HALF = { x: T.L + T.end, y: T.W + T.wall };      // what the pictures cover, from the middle of the table (table units)
const FW = 1024, FH = Math.round(FW * HALF.y / HALF.x / 4) * 4, STRIDE = 40, STEP = 3 / 255, TICK = STEP * TUNE.streak.last;      // thickness 1 is gone in `last` seconds
const NOISE = `float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }`;
const DAB_VS = `layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec2 a2; uniform vec2 uHalf; out vec2 q; flat out vec4 k;
void main(){ q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.; float l=max(length(a1.xy),1e-3); vec2 u=a1.xy/l; vec2 p=a0.xy+a1.xy*q.x+vec2(-u.y,u.x)*a1.z*q.y; k=vec4(a0.z,a0.w,a1.w,a2.x); gl_Position=vec4(p/uHalf,0.,1.); }`;
/* k: weight, how green, seed, teardrop (fat at the front, a thin tail behind) */
const DAB_FS = `${NOISE} in vec2 q; flat in vec4 k; out vec4 o;
void main(){ vec2 p=q; if(k.w>.5){ float t=p.x*.5+.5; p.y/=mix(.28,1.,t*t*(3.-2.*t)); p.x=p.x<0.?p.x:p.x*1.25-.0; } float d=1.-dot(p,p); if(d<=0.)discard; float w=d*d*max(0.,1.+(vn(q*2.4+k.z*91.)-.5)*1.5)*k.x; o=vec4(w,w*k.y,0.,0.); }`;
const FILL_FS = `uniform vec4 uC; out vec4 o; void main(){ o=uC; }`;
const BAKE_FS = `${NOISE}
uniform sampler2D uF; uniform vec2 uSize,uHalf,uL; uniform vec4 uTab; uniform float uEnd; out vec4 o;
vec3 lin(vec3 c){ return c*c*(c*.3+.7); }
float F(vec2 uv){ return texture(uF,uv).r; }
float hgt(float r,float th){ float t=clamp((r-th)/(1.-th),0.,1.); return sqrt(t)*.7+t*.55; }
/* what a wet surface sees when it looks up: a two-pane window and a dim ceiling (from Poopainter) */
vec3 room(vec3 r,vec3 L,float ro){
  vec3 Tn=normalize(vec3(L.y,-L.x,0.)), B=cross(L,Tn); float f=dot(r,L); vec2 q=vec2(dot(r,Tn),dot(r,B))/max(f,.05); float e=.05+ro*.75;
  vec2 a=smoothstep(vec2(.36,.27)+e,vec2(.36,.27)-e*.7,abs(q)); float win=a.x*a.y*step(0.,f)*mix(1.-.75*smoothstep(.055,.02,abs(q.x)),1.,smoothstep(.05,.3,ro)); win*=mix(1.,.2,smoothstep(0.,.75,ro));
  float sky=.045+.1*smoothstep(-.3,1.,-r.y*.6+r.z*.5); return vec3(1.,.975,.93)*win*2.6+vec3(.95,.97,1.)*sky; }
void main(){
  vec2 uv=gl_FragCoord.xy/uSize, w=(uv*2.-1.)*uHalf; vec4 f=texture(uF,uv); float r=f.r;
  vec2 a=abs(w), qd=a-uTab.xy+uTab.z; float sd=length(max(qd,0.))+min(max(qd.x,qd.y),0.)-uTab.z, inside=max(smoothstep(1.5,-1.5,sd),step(a.y,uTab.w-3.)*step(a.x,uTab.x+uEnd));
  if(r<.006||inside<.01){ o=vec4(0.); return; }
  float n1=vn(w/11.), n2=vn(w/4.+17.), n3=vn(w/27.+5.), th=.13+.08*(n1-.5)+.04*(n2-.5), cov=smoothstep(th-.02,th+.035,r)*inside;
  vec2 px=1./vec2(textureSize(uF,0)), ld=normalize(uL); vec3 L=normalize(vec3(uL,.68)); float e=1.3, h0=hgt(r,th);
  float drop_=smoothstep(th,th+.16,F(uv+ld*px*3.2))*.42*inside, stain=smoothstep(.01,th,r)*.5*inside, ua=stain+(1.-stain)*drop_; vec3 uc=vec3(.2,.1,.04)*stain;
  if(cov<.004){ o=vec4(uc,ua); return; }
  float hx=hgt(F(uv+vec2(px.x*e,0.)),th)-hgt(F(uv-vec2(px.x*e,0.)),th), hy=hgt(F(uv+vec2(0.,px.y*e)),th)-hgt(F(uv-vec2(0.,px.y*e)),th);
  hx+=(vn((w+vec2(1.6,0.))/4.+17.)-n2)*.34+(vn((w+vec2(2.5,0.))/11.)-n1)*.3; hy+=(vn((w+vec2(0.,1.6))/4.+17.)-n2)*.34+(vn((w+vec2(0.,2.5))/11.)-n1)*.3;
  // corn, and the dark bits nobody wants to know about
  vec2 cg=w/31., ci=floor(cg), rr=h22(ci), co=(cg-ci-.5-(rr-.5)*.55)*31.; float ca=rr.x*6.283, cs=cos(ca), sn=sin(ca); co=vec2(co.x*cs-co.y*sn,co.x*sn+co.y*cs); float cd=length(co/vec2(5.4,3.6)), kind=h12(ci+3.);
  float bit=smoothstep(1.,.7,cd)*smoothstep(th+.3,th+.5,r), corn=step(.7,kind)*bit, seed=step(kind,.16)*bit; if(corn+seed>0.){ vec2 g=vec2(co.x*cs+co.y*sn,-co.x*sn+co.y*cs)/4.5; hx+=g.x*.5*bit; hy+=g.y*.5*bit; }
  vec3 N=normalize(vec3(-hx*1.9,-hy*1.9,1.)); float gr=clamp(f.g/max(r,.02),0.,1.);
  vec3 base=mix(vec3(.5,.29,.115),vec3(.44,.5,.15),gr)*(.76+.48*n3); base=mix(base,base*vec3(.6,.52,.47),smoothstep(.35,1.1,h0)*.55);
  base=mix(base,vec3(.95,.76,.2)*(1.-.3*cd*cd),corn); base=mix(base,vec3(.17,.09,.05),seed);
  float sh=max(smoothstep(.06,.5,hgt(F(uv+ld*px*2.6),th)-h0),smoothstep(.12,.75,hgt(F(uv+ld*px*6.5),th)-h0)*.8);
  float nl=dot(N,L), wr=.32; vec3 wrap=clamp((vec3(nl)+vec3(wr*1.5,wr*.8,wr*.5))/(vec3(L.z)+vec3(wr*1.5,wr*.8,wr*.5)),0.,1.7), al=lin(base);
  vec3 col=al*(vec3(1.04,1.,.94)*wrap*mix(vec3(1.),vec3(.22,.16,.14),sh)*.8+vec3(.31,.3,.3)*.8); col+=al*al*vec3(.55,.3,.16)*exp(-h0*2.6)*.55;
  vec3 R=reflect(vec3(0.,0.,-1.),N); float fr=.045+.955*pow(1.-clamp(N.z,0.,1.),5.), rough=mix(.06,.3,n3)+.25*seed;
  vec3 spec=room(R,L,rough)*(fr*2.4+.05)*1.25*(1.-sh*.75); float hl=max(dot(N,normalize(L+vec3(0.,0.,1.))),0.); spec+=vec3(1.,.96,.9)*pow(hl,70.)*.45*(1.-sh);
  vec3 lit=col+spec; lit=mix(lit,1.-exp(-lit*1.15),smoothstep(.55,1.4,max(lit.r,max(lit.g,lit.b)))); vec3 P=pow(max(lit,0.),vec3(.4545));
  o=vec4(P*cov+uc*(1.-cov),cov+ua*(1.-cov)); }`;

export function createPaint(gl, H, canvas) {
  const P = { dab: H.program('dab', DAB_FS, DAB_VS), fill: H.program('fill', FILL_FS), bake: H.program('bake', BAKE_FS) };
  const target = (w, h) => { const tex = H.tex(w, h, gl.RGBA8), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { tex, fb, w, h }; };
  const field = target(FW, FH); let lit = null, owed = 0, left = 0, all = true;
  const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, 4096 * STRIDE, gl.DYNAMIC_DRAW);
  [[0, 4, 0], [1, 4, 16], [2, 2, 32]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE, o); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);
  const one = new Float32Array(10), api = { tex: null, empty: true, draws: 0, dabs: 0, bakes: 0 };
  /** the lit picture: twice the field on a big screen */
  function size() { const k = Math.max(canvas.width, canvas.height) >= 1300 ? 2 : 1; if (lit && lit.w === FW * k) return; if (lit) { gl.deleteTexture(lit.tex); gl.deleteFramebuffer(lit.fb); } lit = target(FW * k, FH * k); api.tex = lit.tex; all = true; }
  const wipe = (t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); };
  size();
  Object.assign(api, {
    clear() { wipe(field); wipe(lit); owed = left = 0; api.empty = true; all = true; },
    resize() { size(); },
    /** take what the stage has laid since the last picture, let it all dry a little, and light whatever changed. Leaves its own targets bound: the caller puts the screen back */
    flush(stage) {
      api.draws = 0; const n = stage.dabN | 0, D = stage.dabs, up = LAY.upright; owed += stage.dry || 0; stage.dry = 0; stage.dabN = 0; if (api.empty && !n) { owed = 0; return; }
      let ticks = Math.floor(owed / TICK); owed -= ticks * TICK; if (api.empty) ticks = 0;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; gl.bindFramebuffer(gl.FRAMEBUFFER, field.fb); gl.viewport(0, 0, FW, FH); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      if (ticks) {      // drying: the same off everywhere, and much more where the puddle is
        const k = Math.min(ticks, 85) * STEP, u = stage.wash; gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); P.fill.use().f4('uC', k, k, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); api.draws++; left -= ticks * TICK; all = true;
        if (u && u.on) { one[0] = u.x; one[1] = u.y; one[2] = Math.min(1, k * TUNE.streak.wash * 1.6); one[3] = 1; one[4] = u.r * 1.12; one[5] = 0; one[6] = u.r * 1.12; one[7] = 0.5; one[8] = 0; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, one); P.dab.use().f2('uHalf', HALF.x, HALF.y); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1); gl.bindVertexArray(null); api.draws++; }
      }
      if (n) {
        const now = stage.clock || 0; for (let i = 0; i < n; i++) { const o = i * 10, age = now - D[o + 9], r = Math.hypot(D[o + 4], D[o + 5]) + D[o + 6] + 12; if (age > 0.05) D[o + 2] = Math.max(0, D[o + 2] - age / TUNE.streak.last); if (D[o] - r < x0) x0 = D[o] - r; if (D[o] + r > x1) x1 = D[o] + r; if (D[o + 1] - r < y0) y0 = D[o + 1] - r; if (D[o + 1] + r > y1) y1 = D[o + 1] + r; }
        gl.blendEquation(gl.FUNC_ADD); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D, 0, n * 10); P.dab.use().f2('uHalf', HALF.x, HALF.y); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null); api.draws++; api.dabs += n; left = TUNE.streak.last + 1.5; api.empty = false;
      }
      gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
      if (left <= 0) { api.clear(); return; }
      if (!all && !n) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, lit.fb); gl.viewport(0, 0, lit.w, lit.h);
      if (!all) { const sx = lit.w / (2 * HALF.x), sy = lit.h / (2 * HALF.y), X = Math.max(0, Math.floor((x0 + HALF.x) * sx)), Y = Math.max(0, Math.floor((y0 + HALF.y) * sy)), W = Math.min(lit.w, Math.ceil((x1 + HALF.x) * sx)) - X, Hh = Math.min(lit.h, Math.ceil((y1 + HALF.y) * sy)) - Y; if (W <= 0 || Hh <= 0) return; gl.enable(gl.SCISSOR_TEST); gl.scissor(X, Y, W, Hh); }
      // the light comes from the upper left of the SCREEN; standing up, the table's +x is the top of it
      P.bake.use().tex('uF', field.tex).f2('uSize', lit.w, lit.h).f2('uHalf', HALF.x, HALF.y).f2('uL', up ? 0.62 : -0.52, up ? -0.52 : -0.62).f4('uTab', T.L, T.W, T.corner, T.mouth).f1('uEnd', T.end); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); api.draws++; api.bakes++; all = false;
    },
    /** the way the table lies has changed: the light falls from another side */
    turn() { all = true; },
  });
  return api;
}
