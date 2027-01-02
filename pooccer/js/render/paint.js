// Pooccer: what is on the floor: splats of poo and the marks of tyres. Poop Hockey's (which took it from Poopainter), with three changes: tyre rubber is a second layer
// in the same field, the picture is lit in small cells, only those where something changed, and drying is spread over several frames, so that no single one is late.
//   1. every dab is a soft kernel ADDED into a field of thickness (red: poo, green: rubber); kernels that overlap run together;
//   2. the poo is cut at a threshold into goo with a rounded edge, and lit (a key light from the upper left of the SCREEN, a window reflected in it, shadows, corn);
//   3. below the threshold it is a stain. Everything thins evenly, so a splat shrinks from its edges, becomes a stain and is gone. The more there is, the sooner it dries: the floor cannot fill up.
import { PITCH as P, LAY } from '../core/catalog.js';
import { SOLID, setSolids } from './solid.js';
export const HALF = { x: P.L / 2 + 24, y: P.W / 2 + 24 };      // what the field covers, from the middle of the pitch
export const FADE = { poo: 60, rubber: 26, full: 0.07 };      // seconds until a dab of thickness 1 is gone; full: share of the floor covered at which it dries twice as fast
const FW = 1024, FH = Math.round(FW * HALF.y / HALF.x / 4) * 4, STRIDE = 40, TICK = 0.8, CX = 16, CY = 9, CELLS = CX * CY, MOSTDABS = 2048;
const NOISE = `float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }`;
const DAB_VS = `layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec2 a2; uniform vec2 uHalf; out vec2 q; flat out vec4 k;
void main(){ q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.; float l=max(length(a1.xy),1e-3); vec2 u=a1.xy/l; vec2 p=a0.xy+a1.xy*q.x+vec2(-u.y,u.x)*a1.z*q.y; k=vec4(a0.z,a0.w,a1.w,a2.x); gl_Position=vec4(p/uHalf-1.,0.,1.); }`;
/* k: weight, 1 for rubber, seed, teardrop (fat at the front, a thin tail behind) */
const DAB_FS = `${NOISE} in vec2 q; flat in vec4 k; out vec4 o;
void main(){ vec2 p=q; if(k.y>.5){ float d=max(0.,1.-p.y*p.y)*(1.-abs(p.x));      // each reaches to the middle of the next, so that a mark is even and does not fade into a row of dots
  o=vec4(0.,d*k.x*(.75+.5*vn(q*vec2(3.,7.)+k.z*91.)),0.,0.); return; }
  if(k.w>.5){ float t=p.x*.5+.5; p.y/=mix(.28,1.,t*t*(3.-2.*t)); p.x=p.x<0.?p.x:p.x*1.25; } float d=1.-dot(p,p); if(d<=0.)discard; float w=d*d*max(0.,1.+(vn(q*2.4+k.z*91.)-.5)*1.5)*k.x; o=vec4(w,0.,0.,0.); }`;
const FILL_FS = `uniform vec4 uC; out vec4 o; void main(){ o=uC; }`;
const CELL_VS = `layout(location=0) in float aCell; uniform vec2 uCells; void main(){ vec2 q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1)), c=vec2(mod(aCell,uCells.x),floor(aCell/uCells.x+.001)); gl_Position=vec4((c+q)/uCells*2.-1.,0.,1.); }`;
const BAKE_FS = `${NOISE} ${SOLID}
uniform sampler2D uF; uniform vec2 uSize,uHalf,uL; uniform vec4 uTab; out vec4 o;
vec3 lin(vec3 c){ return c*c*(c*.3+.7); }
float F(vec2 uv){ return texture(uF,uv).r; }
float hgt(float r,float th){ float t=clamp((r-th)/(1.-th),0.,1.); return sqrt(t)*.7+t*.55; }
vec3 room(vec3 r,vec3 L,float ro){      // what a wet surface sees when it looks up: a two-pane window and a dim ceiling (from Poopainter)
  vec3 Tn=normalize(vec3(L.y,-L.x,0.)), B=cross(L,Tn); float f=dot(r,L); vec2 q=vec2(dot(r,Tn),dot(r,B))/max(f,.05); float e=.05+ro*.75;
  vec2 a=smoothstep(vec2(.36,.27)+e,vec2(.36,.27)-e*.7,abs(q)); float win=a.x*a.y*step(0.,f)*mix(1.-.75*smoothstep(.055,.02,abs(q.x)),1.,smoothstep(.05,.3,ro)); win*=mix(1.,.2,smoothstep(0.,.75,ro));
  float sky=.045+.1*smoothstep(-.3,1.,-r.y*.6+r.z*.5); return vec3(1.,.975,.93)*win*2.6+vec3(.95,.97,1.)*sky; }
void main(){
  vec2 uv=gl_FragCoord.xy/uSize, w=(uv*2.-1.)*uHalf; vec4 f=texture(uF,uv); float r=f.r;
  vec2 a=abs(w), qd=a-uTab.xy+uTab.z; float sd=length(max(qd,0.))+min(max(qd.x,qd.y),0.)-uTab.z, inside=smoothstep(1.,-1.,sd-19.)*(1.-smoothstep(-1.,1.,a.x-uTab.x)*step(a.y,uTab.w+14.)); if(uSn>0) inside*=smoothstep(-1.5,.5,field(w));
  if((r<.006&&f.g<.006)||inside<.01){ o=vec4(0.); return; }
  float grit=vn(w/2.3+40.), rub=smoothstep(.02,.55,f.g)*(.55+.45*grit)*.40*step(sd,0.)*inside; vec4 mark=vec4(vec3(.17,.14,.19)*rub,rub);
  float n1=vn(w/11.), n2=vn(w/4.+17.), n3=vn(w/27.+5.), th=.13+.08*(n1-.5)+.04*(n2-.5), cov=smoothstep(th-.02,th+.035,r)*inside;
  vec2 px=1./vec2(textureSize(uF,0)), ld=normalize(uL); vec3 L=normalize(vec3(uL,.68)); float e=1.3, h0=hgt(r,th);
  float drop_=smoothstep(th,th+.16,F(uv+ld*px*3.2))*.38*inside, stain=smoothstep(.01,th,r)*.46*inside, ua=stain+(1.-stain)*drop_; vec3 uc=vec3(.32,.19,.09)*stain;
  uc=uc+mark.rgb*(1.-ua); ua=ua+mark.a*(1.-ua);
  if(cov<.004){ o=vec4(uc,ua); return; }
  float hx=hgt(F(uv+vec2(px.x*e,0.)),th)-hgt(F(uv-vec2(px.x*e,0.)),th), hy=hgt(F(uv+vec2(0.,px.y*e)),th)-hgt(F(uv-vec2(0.,px.y*e)),th);
  hx+=(vn((w+vec2(1.6,0.))/4.+17.)-n2)*.34+(vn((w+vec2(2.5,0.))/11.)-n1)*.3; hy+=(vn((w+vec2(0.,1.6))/4.+17.)-n2)*.34+(vn((w+vec2(0.,2.5))/11.)-n1)*.3;
  vec2 cg=w/34., ci=floor(cg), rr=h22(ci), co=(cg-ci-.5-(rr-.5)*.55)*34.; float ca=rr.x*6.283, cs=cos(ca), sn=sin(ca); co=vec2(co.x*cs-co.y*sn,co.x*sn+co.y*cs); float cd=length(co/vec2(4.8,3.2)), kind=h12(ci+3.);
  float bit=smoothstep(1.,.7,cd)*smoothstep(th+.3,th+.5,r), corn=step(.8,kind)*bit, seed=step(kind,.16)*bit; if(corn+seed>0.){ vec2 g=vec2(co.x*cs+co.y*sn,-co.x*sn+co.y*cs)/4.5; hx+=g.x*.5*bit; hy+=g.y*.5*bit; }
  vec3 N=normalize(vec3(-hx*1.9,-hy*1.9,1.));
  vec3 base=vec3(.60,.39,.20)*(.80+.40*n3); base=mix(base,base*vec3(.72,.64,.58),smoothstep(.35,1.1,h0)*.5); base=mix(base,vec3(dot(base,vec3(.34,.5,.16)))*vec3(1.,.90,.82),.34)*.86;      // duller and darker than the piles and the ball, which are what matters
  base=mix(base,vec3(.95,.76,.2)*(1.-.3*cd*cd),corn); base=mix(base,vec3(.2,.11,.06),seed);
  float sh=max(smoothstep(.06,.5,hgt(F(uv+ld*px*2.6),th)-h0),smoothstep(.12,.75,hgt(F(uv+ld*px*6.5),th)-h0)*.8);
  float nl=dot(N,L), wr=.32; vec3 wrap=clamp((vec3(nl)+vec3(wr*1.5,wr*.8,wr*.5))/(vec3(L.z)+vec3(wr*1.5,wr*.8,wr*.5)),0.,1.7), al=lin(base);
  vec3 col=al*(vec3(1.04,1.,.94)*wrap*mix(vec3(1.),vec3(.22,.16,.14),sh)*.8+vec3(.31,.3,.3)*.8); col+=al*al*vec3(.55,.3,.16)*exp(-h0*2.6)*.55;
  vec3 R=reflect(vec3(0.,0.,-1.),N); float fr=.045+.955*pow(1.-clamp(N.z,0.,1.),5.), rough=mix(.06,.3,n3)+.25*seed;
  vec3 spec=room(R,L,rough)*(fr*2.4+.05)*1.1*(1.-sh*.75); float hl=max(dot(N,normalize(L+vec3(0.,0.,1.))),0.); spec+=vec3(1.,.96,.9)*pow(hl,70.)*.4*(1.-sh);
  vec3 lit=col+spec; lit=mix(lit,1.-exp(-lit*1.15),smoothstep(.55,1.4,max(lit.r,max(lit.g,lit.b)))); vec3 C=pow(max(lit,0.),vec3(.4545));
  o=vec4(C*cov+uc*(1.-cov),cov+ua*(1.-cov)); }`;

export function createPaint(gl, H, canvas) {
  const R = { dab: H.program('dab', DAB_FS, DAB_VS), fill: H.program('fill', FILL_FS), bake: H.program('bake', BAKE_FS, CELL_VS) };
  const target = (w, h) => { const tex = H.tex(w, h, gl.RGBA8), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { tex, fb, w, h }; };
  const field = target(FW, FH); let lit = null, owed = 0, quiet = 0, all = false, turnI = 0, turnN = 0, place = 'washroom';
  const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, MOSTDABS * STRIDE, gl.DYNAMIC_DRAW);
  [[0, 4, 0], [1, 4, 16], [2, 2, 32]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE, o); gl.vertexAttribDivisor(i, 1); });
  const cvao = gl.createVertexArray(), cbuf = gl.createBuffer(); gl.bindVertexArray(cvao); gl.bindBuffer(gl.ARRAY_BUFFER, cbuf); gl.bufferData(gl.ARRAY_BUFFER, CELLS * 4, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 4, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
  const dirty = new Uint8Array(CELLS), list = new Float32Array(CELLS), used = new Float32Array(CELLS), api = { tex: null, empty: true, cells: 0, load: 0 };
  /** the lit picture: about as fine as the canvas shows it */
  function size() { const w = Math.min(2048, Math.max(768, Math.round(Math.max(canvas.width, canvas.height) * 0.95 / 128) * 128)); if (lit && lit.w === w) return; if (lit) { gl.deleteTexture(lit.tex); gl.deleteFramebuffer(lit.fb); } lit = target(w, Math.round(w * FH / FW)); api.tex = lit.tex; all = true; }
  size();
  Object.assign(api, {
    /** which place it is: nothing shows on what stands there */
    at(id) { place = id; },
    clear() { for (const t of [field, lit]) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } owed = quiet = api.load = 0; used.fill(0); api.empty = true; dirty.fill(0); turnN = 0; }, resize: size,
    /** Takes what the stage has laid since the last picture, lets it all dry a little, and lights whatever changed. Leaves its own targets bound: the caller puts the screen back. */
    flush(stage) {
      const n = Math.min(MOSTDABS, stage.dabN | 0), D = stage.dabs; stage.dabN = 0; api.cells = 0; owed += stage.dry * (1 + api.load / FADE.full); quiet += stage.dry; stage.dry = 0; if (api.empty && !n) { owed = 0; return; }
      gl.bindVertexArray(null); gl.viewport(0, 0, FW, FH); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      if (owed >= TICK && turnN <= 0) {      // drying: the same off everywhere; the cells are lit again a few at a time
        const t = Math.min(owed, 20); owed = 0; const a = t / FADE.poo, b = t / FADE.rubber; gl.bindFramebuffer(gl.FRAMEBUFFER, field.fb); gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); R.fill.use().f4('uC', a, b, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.blendEquation(gl.FUNC_ADD); turnN = CELLS; let s = 0; for (let i = 0; i < CELLS; i++) { used[i] = Math.max(0, used[i] - a); s += used[i]; } api.load = s / CELLS;
        if (quiet > FADE.poo + 2) { api.clear(); return; }
      }
      if (n) {
        quiet = 0; api.empty = false; for (let i = 0; i < n; i++) { const o = i * 10, r = Math.hypot(D[o + 4], D[o + 5]) + D[o + 6] + 14, x0 = Math.max(0, Math.floor((D[o] - r + 24) / (2 * HALF.x) * CX)), x1 = Math.min(CX - 1, Math.floor((D[o] + r + 24) / (2 * HALF.x) * CX)), y0 = Math.max(0, Math.floor((D[o + 1] - r + 24) / (2 * HALF.y) * CY)), y1 = Math.min(CY - 1, Math.floor((D[o + 1] + r + 24) / (2 * HALF.y) * CY)); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) dirty[y * CX + x] = 1; const cx = Math.floor((D[o] + 24) / (2 * HALF.x) * CX), cy = Math.floor((D[o + 1] + 24) / (2 * HALF.y) * CY); if (!D[o + 3] && cx >= 0 && cx < CX && cy >= 0 && cy < CY) used[cy * CX + cx] = Math.min(1, used[cy * CX + cx] + D[o + 2] * D[o + 6] * Math.max(D[o + 6], Math.hypot(D[o + 4], D[o + 5])) * 1.6 / (4 * HALF.x * HALF.y / CELLS)); D[o] -= P.L / 2; D[o + 1] -= P.W / 2; D[o] += HALF.x; D[o + 1] += HALF.y; }
        gl.bindFramebuffer(gl.FRAMEBUFFER, field.fb); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D, 0, n * 10); R.dab.use().f2('uHalf', HALF.x, HALF.y); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null);
      }
      gl.disable(gl.BLEND); if (all) { dirty.fill(1); all = false; } for (let i = 0; i < 5 && turnN > 0; i++, turnN--) { dirty[turnI] = 1; turnI = (turnI + 1) % CELLS; }
      let c = 0; for (let i = 0; i < CELLS; i++) if (dirty[i]) { list[c++] = i; dirty[i] = 0; } if (!c) return; api.cells = c;
      const up = LAY.upright; gl.bindFramebuffer(gl.FRAMEBUFFER, lit.fb); gl.viewport(0, 0, lit.w, lit.h); gl.bindBuffer(gl.ARRAY_BUFFER, cbuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, list, 0, c);
      // the light comes from the upper left of the SCREEN; standing up, the pitch's +x is the top of it
      setSolids(R.bake.use(), place).tex('uF', field.tex).f2('uCells', CX, CY).f2('uSize', lit.w, lit.h).f2('uHalf', HALF.x, HALF.y).f2('uL', up ? 0.62 : -0.52, up ? -0.52 : -0.62).f4('uTab', P.L / 2, P.W / 2, P.corner, P.mouth); gl.bindVertexArray(cvao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, c); gl.bindVertexArray(null);
    },
    turn() { all = true; },
  });
  return api;
}
