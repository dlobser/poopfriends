/* The hero and the monkey, modelled and marched afresh every frame (CONTRACT.md R5.10). The world goes on asking for stills, `kengo.run0`,
   `monkey.wind`; here such a name is only where the figure should be heading. Every number of the pose is on a spring, cycles (steps, paddling,
   breath) come on top, and the clay is marched on the renderer's own context into two small textures that look to it like a piece of the atlas.

   Space: as in sprites.js, x right, y up, z to the viewer, 100 units to the metre of the lump lists. Everything here is in the picture's own axes
   (the 23 degrees Kengo is turned by are worked into his numbers), so when he turns round his pose is mirrored and he swings through, facing us.

     MARCH   tiles of the figure's box, each with the few lumps that can be seen in it -> depth and marks, normal and cover, colour
     SKIN    contact shading, thumb marks, then the texels of the atlas: straight alpha sRGB, normal and height
   Learned from poofighter/js/clay. */
import { C, Q, turn, along, Clay, POSES, MONKEY, monkey, curled } from './sprites.js';
import { VIEW } from './consts.js';

const S = Math.sin, K = Math.cos, PI = Math.PI, RAD = PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, hypot = Math.hypot;
const STRIDE = 24, MAXL = 240, TILE = 10, LIST = 72, ROWS = 2400;

/* ------------------------------------------------------------------ shaders */
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;
`;
const MARCH_VS = HEAD + `
layout(location=0) in vec4 a0;   // tile x y (texels), row in the list texture, number of lumps
layout(location=1) in vec2 a1;   // nearest and furthest z in this tile
uniform vec2 uAt; uniform vec4 uM; uniform vec2 uSize, uEnd;   // the anchor; texels -> figure; the target; where the box ends
out vec2 vP; flat out ivec2 vT; flat out vec2 vZ;
void main(){ vec2 q=min(a0.xy+vec2(gl_VertexID&1,gl_VertexID>>1)*${TILE}.,uEnd), d=q-uAt; vP=vec2(uM.x*d.x+uM.y*d.y,uM.z*d.x+uM.w*d.y); vT=ivec2(a0.zw+.5); vZ=a1; gl_Position=vec4(q/uSize*2.-1.,0.,1.); }`;
const MARCH_FS = HEAD + `
uniform sampler2D tL; uniform usampler2D tI; uniform vec4 uM; uniform float uSoft, uPx, uCell;   // uPx: a texel in figure metres; uCell: how big the marks are
in vec2 vP; flat in ivec2 vT; flat in vec2 vZ;
layout(location=0) out vec4 oZ; layout(location=1) out vec4 oN; layout(location=2) out vec4 oC;
#define LP(i,j) texelFetch(tL,ivec2(j,i),0)
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 qrot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
float bez(vec3 p,vec3 B,vec3 K,out float t){
  vec3 a=B,b=K-2.*B,c=a*2.,d=-p; float kk=1./dot(b,b),kx=kk*dot(a,b),ky=kk*(2.*dot(a,a)+dot(d,b))/3.,kz=kk*dot(d,a);
  float P=ky-kx*kx,q=kx*(2.*kx*kx-3.*ky)+kz,h=q*q+4.*P*P*P;
  if(h>=0.){ h=sqrt(h); vec2 x=(vec2(h,-h)-q)*.5; vec2 u=sign(x)*pow(abs(x),vec2(1./3.)); t=clamp(u.x+u.y-kx,0.,1.); return length(d+(c+b*t)*t); }
  float z=sqrt(-P),v=acos(clamp(q/(P*z*2.),-1.,1.))/3.,m=cos(v),n=sin(v)*1.7320508; vec2 s=clamp(vec2(m+m,-n-m)*z-kx,0.,1.);
  float d1=length(d+(c+b*s.x)*s.x),d2=length(d+(c+b*s.y)*s.y); t=d1<d2?s.x:s.y; return min(d1,d2); }
int gId; vec3 gQ;                               // the lump whose clay this is, and where on that lump: marks move with it
float map(vec3 p){
  float d=1e3,far=1e3; gId=0;
  for(int j=0;j<vT.y;j++){
    int i=int(texelFetch(tI,ivec2(j,vT.x),0).r); vec4 M=LP(i,5); float lb=length(p-M.xyz)-M.w;
    if(lb>d+uSoft) continue;
    vec4 K=LP(i,4); bool cut=K.y>.5; if(lb>d+K.x) continue;
    if(lb>.02+uSoft){ if(!cut) far=min(far,lb); continue; }
    vec4 A=LP(i,0),Q=LP(i,1),S=LP(i,2); vec3 q=p-A.xyz; float e,t; int ty=int(A.w+.5);
    if(ty==2){ e=bez(q,S.xyz,Q.xyz,t); e-=mix(S.w,Q.w,t); q=vec3(q.xy,t*.4); }
    else if(ty==6){ t=clamp(dot(q,Q.xyz)/dot(Q.xyz,Q.xyz),0.,1.); e=length(q-Q.xyz*t)-mix(S.w,Q.w,t); }
    else { q=qrot(Q,q);
      if(ty==0){ float k0=length(q/S.xyz),k1=length(q/(S.xyz*S.xyz)); e=k0*(k0-1.)/max(k1,1e-4); if(k0<.05) e=-min(S.x,min(S.y,S.z)); }
      else if(ty==1){ vec3 w=abs(q)-S.xyz+S.w; e=length(max(w,0.))+min(max(w.x,max(w.y,w.z)),0.)-S.w; }
      else if(ty==4){ vec2 w=vec2(length(q.xy)-S.x,abs(q.z)-S.y)+S.w; e=length(max(w,0.))+min(max(w.x,w.y),0.)-S.w; }
      else e=length(vec2(length(q.xy)-S.x,q.z*S.z))-S.y; }
    float k=max(K.x,.0005);
    if(cut){ float g=max(k-abs(d+e),0.)/k; if(-e>d-k*.25){ gId=i; gQ=q; } d=max(d,-e)+g*g*k*.25; }
    else { if(e<d){ gId=i; gQ=q; } float g=max(k-abs(d-e),0.)/k; d=min(d,e)-g*g*k*.25; }
  }
  return min(d,far); }
void main(){
  float hit=uPx*.3,e=uPx*.8,near=1e3,cov=1.; int st=0,id=0; vec3 p=vec3(vP,vZ.x),k=vec3(0.),n=vec3(0.),lq=vec3(0.),c;
  for(int i=0;i<56;i++){                      // one loop for the ray and then the four normal taps: map() is compiled once
    float d=map(st==0?p:p+k*e);
    if(st==0){
      if(d<near){ near=d; c=p; id=gId; lq=gQ; }
      if(d>=hit){ p.z-=max(d*.96,hit); if(p.z>=vZ.y&&i<50) continue; if(near>uPx*2.6) discard; p=c; cov=clamp(1.1-near/uPx,0.,1.); }   // it passed close by: a soft edge, and colour a little way beyond it
    } else n+=k*d;
    if(st==4) break;
    k=.5773*(2.*vec3(float(((st+3)>>1)&1),float((st>>1)&1),float(st&1))-1.); st++;
  }
  vec4 a=LP(id,3); n=normalize(n); float g=0.;
  if(a.w<.5){ vec3 q=lq/uCell+float(id)*1.7; float w=vn(q*1.9),v=vn(q*4.3+7.); g=uCell*(.026*w-.034*smoothstep(.55,.85,vn(q*2.6+11.))+.012*v+.007*vn(q*11.)); a.rgb*=.86+.14*w+.10*v; a.rgb=mix(a.rgb,a.rgb*a.rgb*1.15+a.rgb*.12,.30*smoothstep(.3,.8,v)); float s=vn(q*15.); a.rgb=mix(a.rgb,a.rgb*.55,.5*smoothstep(.84,.92,s)); }
  n.xy=vec2(uM.x*n.x+uM.z*n.y,uM.y*n.x+uM.w*n.y)/uPx; n=normalize(n);      // out of the figure's axes into the picture's, y down
  oZ=vec4(p.z,g,0.,1.); oN=vec4(n*.5+.5,cov); oC=vec4(sqrt(clamp(a.rgb,0.,1.)),(a.w+1.)/8.); }`;
const RECT_VS = HEAD + `uniform vec4 uRect; uniform vec2 uSize; void main(){ gl_Position=vec4(mix(uRect.xy,uRect.zw,vec2(gl_VertexID&1,gl_VertexID>>1))/uSize*2.-1.,0.,1.); }`;
const SKIN_FS = HEAD + `
uniform sampler2D g0,g1,g2; uniform float uPx,uAoR,uHi;    // uHi: figure metres -> twentieths of the relief's reach
layout(location=0) out vec4 oC; layout(location=1) out vec4 oR;
float h12(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  ivec2 ip=ivec2(gl_FragCoord.xy),sz=textureSize(g0,0)-1; vec4 t2=texelFetch(g2,ip,0); if(t2.a<=0.) discard;
  vec4 t1=texelFetch(g1,ip,0); vec2 a=texelFetch(g0,ip,0).rg; float z=a.r,mat=floor(t2.a*8.+.5)-1.; vec3 n0=normalize(t1.xyz*2.-1.),n=n0,al=t2.rgb; float w=1.;
  for(int i=0;i<4;i++){ ivec2 q=clamp(ip+ivec2((i&1)*(2-i),(1-(i&1))*(1-i)),ivec2(0),sz); vec4 u=texelFetch(g2,q,0); if(u.a>0.){ al+=u.rgb*.18; w+=.18; } }   // one ray a texel: this takes the stairs off the seams
  al/=w; al*=al;
  if(mat<.5){ vec2 x1=texelFetch(g0,ip+ivec2(1,0),0).rg,x0=texelFetch(g0,ip-ivec2(1,0),0).rg,y1=texelFetch(g0,ip+ivec2(0,1),0).rg,y0=texelFetch(g0,ip-ivec2(0,1),0).rg; float lim=uPx*6.;
    vec2 g=vec2(x1.g-x0.g,y1.g-y0.g)/(2.*uPx); g*=vec2(step(abs(x1.r-z)+abs(x0.r-z),lim),step(abs(y1.r-z)+abs(y0.r-z),lim)); g=clamp(g,-.8,.8); n=normalize(n-vec3(g,0.)*max(n.z,.25)); }
  // what closes in on this point: creases, armpits, under the chin
  float ph=h12(gl_FragCoord.xy)*6.283,ao=0.,k=.2/uAoR;
  for(int i=0;i<12;i++){ float f=(float(i)+.5)/12.,R=uAoR*mix(.12,2.6,f*f)/uPx,an=ph+float(i)*2.4; ivec2 q=clamp(ip+ivec2(round(vec2(cos(an),sin(an))*R)),ivec2(0),sz); if(texelFetch(g2,q,0).a<=0.) continue;
    vec3 d=vec3(vec2(q-ip)*uPx,texelFetch(g0,q,0).r-z)*k; float l2=dot(d,d); ao+=max(dot(d,n0)-.006,0.)*max(1.-l2/.6,0.)/(l2+.006); }
  ao=clamp(1.-ao*.030,.25,1.);
  float mx=max(al.r,max(al.g,al.b)); vec3 c=al*mix(vec3(ao),pow(vec3(ao),1.-.5*al/(mx+.02)),.8);
  if(mat>.5&&mat<1.5){ vec3 v=vec3(n.x,-n.y,n.z); c=mix(c,vec3(.55,.58,.62),.5*pow(1.-max(n.z,0.),4.))+vec3(.9)*smoothstep(.93,.975,dot(reflect(vec3(0,0,-1),v),normalize(vec3(-.42,.55,.72)))); }
  float u=z*uHi; oC=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),t1.a); oR=vec4(n*.5+.5,max(.5+.5*u/pow(1.+u*u*u*u,.25),.004)); }`;

/* ------------------------------------------------------------------ the camera: one for each figure, sharing programs */
const ZERO = new Float32Array(4), FAR = new Float32Array([-1000, 0, 0, 0]);
function Camera(gl, prog, o) {
  // o: w, h: the biggest picture, in texels; unit: world px to a metre; sizes: world px a texel, finest first; ms: what it may cost; cell, aoR in metres; hi: relief
  const tex = (f, w, h, lin) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, lin ? gl.LINEAR : gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  const fbo = ts => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((t, i) => gl.COLOR_ATTACHMENT0 + i)); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('no float targets'); return f; };
  const { w: W, h: H } = o, g = [tex(gl.RG16F, W, H), tex(gl.RGBA8, W, H), tex(gl.RGBA8, W, H)], color = tex(gl.RGBA8, W, H, true), relief = tex(gl.RGBA8, W, H, true), shot = fbo(g), print = fbo([color, relief]);
  const tL = tex(gl.RGBA32F, 6, MAXL), tI = tex(gl.R16UI, LIST, ROWS), buf = gl.createBuffer(), vao = gl.createVertexArray();
  const data = new Float32Array(MAXL * STRIDE), discs = new Float32Array(MAXL * 12), discN = new Uint8Array(MAXL), lists = new Uint16Array(ROWS * LIST), counts = new Uint8Array(ROWS), near = new Float32Array(ROWS), far = new Float32Array(ROWS), inst = new Float32Array(ROWS * 6);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
  [4, 2].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, i * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);
  const pic = { tex: { color, relief }, x: 0, y: 0, w: 1, h: 1, ax: 0, ay: 0, s: 1 }, stats = { ms: 0, level: 0, s: o.sizes[0], w: 0, h: 0, tiles: 0, lumps: 0, cut: 0, js: 0 };
  let n = 0, seen = 0, calm = 0, floor = 0, lock = false, old = null;

  /** the lumps of a Clay, with the circles each can be seen in (x y r) and a tighter ball */
  function load(L) {
    n = Math.min(MAXL, L.length / STRIDE | 0);
    for (let i = 0, b = 0, d = 0; i < n; i++, b += STRIDE, d += 12) {
      for (let j = 0; j < STRIDE; j++) data[b + j] = L[b + j];
      if (L[b + 3] !== 2) { const r = data[b + 23] = L[b + 23] - .055; if (L[b + 3] === 6) { const R = Math.max(L[b + 7], L[b + 11]), x0 = L[b], y0 = L[b + 1], x1 = L[b + 4], y1 = L[b + 5], q = hypot(x1, y1) / 4; for (let j = 0; j < 2; j++) { discs[d + j * 3] = x0 + x1 * (.25 + j * .5); discs[d + j * 3 + 1] = y0 + y1 * (.25 + j * .5); discs[d + j * 3 + 2] = q + R; } discN[i] = 2; } else { discs[d] = L[b + 20]; discs[d + 1] = L[b + 21]; discs[d + 2] = r; discN[i] = 1; } continue; }
      const ax = L[b], ay = L[b + 1], az = L[b + 2], bx = L[b + 8], by = L[b + 9], bz = L[b + 10], ex = L[b + 4], ey = L[b + 5], ez = L[b + 6], R = Math.max(L[b + 7], L[b + 11]);
      const mx = bx / 2 + ex / 4, my = by / 2 + ey / 4, mz = bz / 2 + ez / 4, cx = ex / 4 + mx / 2, cy = ey / 4 + my / 2, cz = ez / 4 + mz / 2;
      data[b + 20] = ax + cx; data[b + 21] = ay + cy; data[b + 22] = az + cz; data[b + 23] = Math.max(hypot(cx, cy, cz), hypot(ex - cx, ey - cy, ez - cz), hypot(mx - cx, my - cy, mz - cz)) * 1.04 + R;
      let px = 0, py = 0; for (let j = 0; j < 4; j++) { const t = (j + 1) / 4, x = 2 * t * (1 - t) * bx + t * t * ex, y = 2 * t * (1 - t) * by + t * t * ey; discs[d + j * 3] = ax + (x + px) / 2; discs[d + j * 3 + 1] = ay + (y + py) / 2; discs[d + j * 3 + 2] = hypot(x - px, y - py) * .56 + R; px = x; py = y; } discN[i] = 4;
    }
  }
  /** Photograph it. m: figure -> picture, y up, [a b c d]: X = a x + b y, Y = c x + d y (turns, squash, stretch) */
  function shoot(L, m, timer) {
    const t0 = performance.now(); load(L);
    const px = stats.s, u = o.unit / px, [a, b, c, d] = m, grow = Math.max(hypot(a, c), hypot(b, d)), det = a * d - b * c;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < n; i++) if (data[i * STRIDE + 17] < .5) for (let j = 0, e = i * 12; j < discN[i]; j++, e += 3) { const X = (a * discs[e] + b * discs[e + 1]) * u, Y = -(c * discs[e] + d * discs[e + 1]) * u, r = discs[e + 2] * grow * u; if (X - r < x0) x0 = X - r; if (X + r > x1) x1 = X + r; if (Y - r < y0) y0 = Y - r; if (Y + r > y1) y1 = Y + r; }
    x0 = Math.floor(x0) - 4; y0 = Math.floor(y0) - 4; const w = Math.min(W, Math.ceil(x1) + 4 - x0), h = Math.min(H, Math.ceil(y1) + 4 - y0), ox = -x0, oy = -y0;
    /* deal the lumps out to the tiles: seen straight on, a ray stays in its tile */
    const nx = Math.ceil(w / TILE), ny = Math.ceil(h / TILE), N = Math.min(nx * ny, ROWS); counts.fill(0, 0, N); near.fill(-1e9, 0, N); far.fill(1e9, 0, N); let soft = 0, tiles = 0; stats.cut = 0;
    for (let i = 0; i < n; i++) {
      const q = i * STRIDE, cut = data[q + 17] > .5, bl = data[q + 16], z1 = data[q + 22] + data[q + 23] + bl * .25, z0 = data[q + 22] - data[q + 23]; if (bl > soft) soft = bl;
      for (let j = 0, e = i * 12; j < discN[i]; j++, e += 3) {
        const X = (a * discs[e] + b * discs[e + 1]) * u + ox, Y = -(c * discs[e] + d * discs[e + 1]) * u + oy, r = (discs[e + 2] + bl * .6) * grow * u + 2.8, ax = Math.max(0, Math.floor((X - r) / TILE)), bx = Math.min(nx - 1, Math.floor((X + r) / TILE)), ay = Math.max(0, Math.floor((Y - r) / TILE)), by = Math.min(ny - 1, Math.floor((Y + r) / TILE));
        for (let v = ay; v <= by; v++) for (let k = ax; k <= bx; k++) {
          const t = v * nx + k; if (t >= N) continue; const gx = Math.max(k * TILE - X, 0, X - (k + 1) * TILE), gy = Math.max(v * TILE - Y, 0, Y - (v + 1) * TILE); if (gx * gx + gy * gy > r * r) continue;
          const f = counts[t]; if (f && lists[t * LIST + f - 1] === i) continue; if (f >= LIST) { stats.cut++; continue; } lists[t * LIST + f] = i; counts[t] = f + 1; if (!cut) { if (z1 > near[t]) near[t] = z1; if (z0 < far[t]) far[t] = z0; }
        }
      }
    }
    for (let t = 0; t < N; t++) if (near[t] > -1e8) { const e = tiles++ * 6; inst[e] = (t % nx) * TILE; inst[e + 1] = Math.floor(t / nx) * TILE; inst[e + 2] = t; inst[e + 3] = counts[t]; inst[e + 4] = near[t] + .02; inst[e + 5] = far[t] - .02; }

    const unit = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }, { march: A, skin: B } = prog;
    unit(0, tL); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 6, n, gl.RGBA, gl.FLOAT, data);
    unit(1, tI); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LIST, N, gl.RED_INTEGER, gl.UNSIGNED_SHORT, lists);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, tiles * 6);
    const ask = timer && judge(timer);
    const wipe = old || [W, H], both = [Math.max(wipe[0], w), Math.max(wipe[1], h)]; old = [w, h];     // what was used last time and what is now
    gl.viewport(0, 0, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, ...both);
    gl.bindFramebuffer(gl.FRAMEBUFFER, print); gl.clearBufferfv(gl.COLOR, 0, ZERO); gl.clearBufferfv(gl.COLOR, 1, ZERO);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shot); gl.clearBufferfv(gl.COLOR, 0, FAR); gl.clearBufferfv(gl.COLOR, 1, ZERO); gl.clearBufferfv(gl.COLOR, 2, ZERO); gl.disable(gl.SCISSOR_TEST);
    const one = 1 / (u * det), tx = 1 / (u * Math.sqrt(Math.abs(det)));      // back from texels: the inverse of m, y turned over
    gl.useProgram(A.p); gl.uniform1i(A.u.tL, 0); gl.uniform1i(A.u.tI, 1); gl.uniform2f(A.u.uAt, ox, oy); gl.uniform4f(A.u.uM, d * one, b * one, -c * one, -a * one); gl.uniform2f(A.u.uSize, W, H); gl.uniform2f(A.u.uEnd, w, h); gl.uniform1f(A.u.uSoft, soft + .004); gl.uniform1f(A.u.uPx, tx); gl.uniform1f(A.u.uCell, o.cell);
    gl.bindVertexArray(vao); if (tiles) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, tiles);
    gl.bindFramebuffer(gl.FRAMEBUFFER, print); g.forEach((t, i) => unit(i, t));
    gl.useProgram(B.p); gl.uniform1i(B.u.g0, 0); gl.uniform1i(B.u.g1, 1); gl.uniform1i(B.u.g2, 2); gl.uniform1f(B.u.uPx, tx); gl.uniform1f(B.u.uAoR, o.aoR); gl.uniform1f(B.u.uHi, o.hi); gl.uniform4f(B.u.uRect, 0, 0, w, h); gl.uniform2f(B.u.uSize, W, H);
    gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (ask) gl.endQuery(timer.TIME_ELAPSED_EXT);
    pic.w = w; pic.h = h; pic.ax = ox; pic.ay = oy; pic.s = px; stats.w = w; stats.h = h; stats.tiles = tiles; stats.lumps = n; stats.js += (performance.now() - t0 - stats.js) * .1;
  }
  /** Over its budget: bigger texels. Well under it for a while: smaller ones again */
  let query = null;
  function judge(timer) {
    if (query) {
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return false;
      const bad = gl.getParameter(timer.GPU_DISJOINT_EXT), ms = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(query); query = null;
      if (!bad && ms < 100) { stats.last = ms; stats.ms = seen++ ? stats.ms + (ms - stats.ms) * .12 : ms; const l = stats.level, z = o.sizes;
        if (!lock && seen > 12) { if (stats.ms > o.ms * 1.15 && l < z.length - 1) step(l + 1); else if (l > floor && stats.ms * (z[l] / z[l - 1]) ** 1.4 < o.ms) { if (++calm > 90) step(l - 1); } else calm = 0; } }
    }
    if (gl.getQuery(timer.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) return false;
    query = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, query); return true;
  }
  const step = l => { stats.level = l; stats.s = o.sizes[l]; seen = calm = 0; };
  return { pic, stats, size: [W, H], shoot, step, lockAt(l) { lock = l != null; if (lock) step(l); }, floor(l) { floor = Math.min(l, o.sizes.length - 1); if (stats.level < floor) step(floor); },
    free() { for (const t of [...g, color, relief, tL, tI]) gl.deleteTexture(t); gl.deleteFramebuffer(shot); gl.deleteFramebuffer(print); gl.deleteBuffer(buf); gl.deleteVertexArray(vao); if (query) gl.deleteQuery(query); } };
}

/* ------------------------------------------------------------------ springs */
/** A row of numbers, each on a spring of its own. w: how fast (radians a second), z: how soon it settles (1 = no overshoot) */
function Springs(w, z) {
  const n = w.length, x = new Float64Array(n), v = new Float64Array(n), t = new Float64Array(n);
  return { n, x, v, t, set() { x.set(t); v.fill(0); }, run(dt, stiff = 1) { const m = Math.max(1, Math.ceil(dt * 240)), h = dt / m; for (let i = 0; i < n; i++) { const k = w[i] * stiff, kk = k * k, c = 2 * z[i] * k; for (let j = 0; j < m; j++) { v[i] = (v[i] + kk * (t[i] - x[i]) * h) / (1 + c * h); x[i] += v[i] * h; } } } };
}
/** A loose end: how far it hangs behind whatever carries it. push(dvx, dvy): the carrier's change of speed */
const Loose = (w, z, max) => { const o = { x: 0, y: 0, vx: 0, vy: 0, still() { o.x = o.y = o.vx = o.vy = 0; }, push(ax, ay) { o.vx -= ax; o.vy -= ay; }, run(dt, rx, ry) { const m = Math.max(1, Math.ceil(dt * 240)), h = dt / m; for (let j = 0; j < m; j++) { o.vx = (o.vx + w * w * (rx - o.x) * h) / (1 + 2 * z * w * h); o.vy = (o.vy + w * w * (ry - o.y) * h) / (1 + 2 * z * w * h); o.x += o.vx * h; o.y += o.vy * h; } const l = hypot(o.x, o.y); if (l > max) { o.x *= max / l; o.y *= max / l; o.vx *= .8; o.vy *= .8; } } }; return o; };
const spin = (y, v) => { const a = y * RAD, c = K(a), s = S(a); return [v[0] * c + v[2] * s, v[1], v[2] * c - v[0] * s]; };       // about the upright
/** Rz Ry Rx angles of Ry(y) after r */
const facing = (y, r) => { const A = turn([0, y, 0]), B = turn(r), m = (i, j) => A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return [Math.atan2(m(2, 1), m(2, 2)) / RAD, -Math.asin(clamp(m(2, 0), -1, 1)) / RAD, Math.atan2(m(1, 0), m(0, 0)) / RAD]; };
/** blinks, at odd moments: 1 = open */
const Lids = () => { let next = 1.5, at = -1; return (t, dt) => { if ((next -= dt) < 0) { at = t; next = Math.random() < .2 ? .22 : 1.6 + Math.random() * 3.4; } const u = (t - at) / .15; return u >= 0 && u < 1 ? Math.abs(1 - 2 * u) : 1; }; };
/** squash and stretch, one number on a wobbly spring */
const Rubber = (w, z, lo = -.34, hi = .3) => { const s = Springs([w], [z]); return { get x() { return s.x[0]; }, kick(v) { s.v[0] += v; }, run(dt, to) { s.t[0] = to; s.run(dt); s.x[0] = clamp(s.x[0], lo, hi); }, still() { s.t[0] = 0; s.set(); } }; };
/** squashed upright, turned as it should seem, and then turned back by what the renderer is about to turn it (radians, clockwise, facing right) */
const matrix = (q, seem, rot) => { const sx = 1 - q * .62, sy = 1 + q, c = K(seem), g = -S(seem), cb = K(rot), gb = S(rot), a = sx * c, b = -sx * g, e = sy * g, d = sy * c; return [cb * a - gb * e, cb * b - gb * d, gb * a + cb * e, gb * b + cb * d]; };

/* ------------------------------------------------------------------ Kengo */
/* His pose in the picture's axes. HIP x y z, PIT ch and YAW and ROLL of the trunk, FEET (x y z, tip, yaw) twice, KNEES apart, HANDS twice, HEAD x y z and its three
   angles, BUTT how much it shows, where the cheeks and the vent are from the hip in the trunk's own direction (y, z), UP: fingers up. Index 0 is his far side. */
const HIP = 0, PIT = 3, YAW = 4, ROLL = 5, FEET = 6, KNEES = 16, HANDS = 17, HD = 23, ANG = 26, BUTT = 29, CHK = 30, VENT = 32, UP = 34, NP = 35, PXU = .41 * Q, TOP = 23;
const leaning = (pitch, [x, y, z], h) => { const a = pitch * RAD, r = y - 40; return [x + h[0], 40 + h[1] + r * K(a) - z * S(a) * .6, z + h[2] + r * S(a)]; };
const pack = (n, d = 0) => {
  const p = POSES[n], y = p.body[1], a = new Float64Array(NP), set = (i, v) => v.forEach((q, j) => { a[i + j] = q; }), shift = d / PXU, at = v => { const q = spin(y + TOP, v); q[0] -= shift; return q; };
  set(HIP, at(p.hip)); set(PIT, [p.body[0], y + TOP, p.body[2]]); p.feet.forEach((f, i) => { set(FEET + i * 5, at(f)); a[FEET + i * 5 + 3] = f[3] || 0; a[FEET + i * 5 + 4] = y + TOP; }); a[KNEES] = p.knees || 0; p.hands.forEach((h, i) => set(HANDS + i * 3, at(h)));
  { const q = spin(TOP, p.head); q[0] -= shift; set(HD, q); } set(ANG, facing(TOP, p.turn)); a[BUTT] = p.butt ? 1 : 0;
  const c = p.butt || leaning(p.body[0], [0, 47, -9], p.hip), v = p.vent || leaning(p.body[0], [0, 44, -34], p.hip); set(CHK, [c[1] - p.hip[1], c[2] - p.hip[2]]); set(VENT, [v[1] - p.hip[1], v[2] - p.hip[2]]); a[UP] = p.smile === 2 ? 1 : 0; return a;
};

/** the sculpture. p: the pose, x: the rest: face, lids, jaw, breath, look [x, y], lag and flop (loose ends), sweat (0..1 or -1), puff */
function kengo(k, p, x) {
  const T = C.suit, A = C.horn, P = C.face, PL = C.faceL, yaw = p[YAW], hip = [p[HIP], p[HIP + 1], p[HIP + 2]], cy = K(yaw * RAD), sy = S(yaw * RAD), F = [sy, 0, cy], lat = [cy, 0, -sy], br = x.breath, roll = p[ROLL] * RAD, cr = K(roll), sr = S(roll);
  const out = v => { const q = spin(yaw, v), rx = q[0], ry = q[1] - 40; return [hip[0] + rx * cr - ry * sr, hip[1] + 40 + rx * sr + ry * cr, hip[2] + q[2]]; }, NIL = [0, 0, 0], lean = (a, b, c) => out(leaning(p[PIT], [a, b, c], NIL)), rot = [0, yaw, p[ROLL]], r = o => Object.assign({ rot }, o);
  k.on(); k.ball(lean(0, 74, 0), [31 * br, 32, 27 * br], T, r()).ball(lean(0, 52, -3), [34, 26, 30], T, r({ k: 14 })).ball(lean(0, 62, 19 * br), [18 * br, 20, 13], P, r({ k: 2 })).coil(lean(0, 84, 0), lean(0, 100, 2), lean(0, 112, 4), 20, 18, T, { k: 10 });
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, h = lean(s * 15, 46, 0), b = FEET + i * 5, f = [p[b], p[b + 1], p[b + 2]], a = p[b + 3], ar = a * RAD, ahead = Math.abs((f[0] - h[0]) * F[0] + (f[2] - h[2]) * F[2]) * .12 + 10, kn = p[KNEES];
    const lift = Math.max(0, 34 - hypot(f[0] - h[0], f[1] + 14 - h[1], f[2] - h[2])) * .8;      // a short way to go: the hose bows out
    k.on(); k.coil(h, [(h[0] + f[0]) / 2 + lat[0] * s * kn + F[0] * (ahead + lift), (h[1] + f[1] + 12) / 2 + (kn > 0 ? kn * .45 : 0), (h[2] + f[2]) / 2 + lat[2] * s * kn + F[2] * (ahead + lift)], [f[0] - F[0] * 2, f[1] + 14, f[2] - F[2] * 2], 18, 16, T, { k: 8 });
    k.on(f, [0, p[b + 4], 0]); k.ball([0, 9, 6 * K(ar)], [17, 10, 21], T, { k: 7, rot: [a, 0, 0] });
    for (const q of [-11.5, 0, 11.5]) { const u = 25 - Math.abs(q) * .25; k.ball([q, 8 - S(ar) * u, 6 * K(ar) + K(ar) * u], [4.6, 5, 6], PL, { k: .5 }); }
  }
  k.on(); const b = p[BUTT], puff = 1 + .05 * x.puff;
  if (b > .05) { const q = .72 + .28 * b; for (const s of [-1, 1]) k.ball(out([s * 16 * q, p[CHK], p[CHK + 1]]), [21 * q * puff, 22 * q * puff, 22 * q], T, r({ k: 2.5 })); if (b > .35) k.ball(out([0, p[VENT], p[VENT + 1]]), [1.6 * (1 + x.puff * .8), 19 * b, 19 * b], C.tealD, r({ cut: 1, k: 4 })); }
  for (let i = 0; i < 2; i++) {                    // arms: hoses that bow when the hand is near and thin when it is far
    const s = i ? 1 : -1, a = lean(s * 24, 92, 0), h = [p[HANDS + i * 3], p[HANDS + i * 3 + 1], p[HANDS + i * 3 + 2]], d = hypot(h[0] - a[0], h[1] - a[1], h[2] - a[2]), L = 66, bow = Math.max(8, .5 * Math.sqrt(Math.max(0, L * L - d * d))), thin = clamp(Math.sqrt(L / d), .78, 1.06), up = p[UP];
    k.coil(a, [(a[0] + h[0]) / 2 + lat[0] * s * bow - F[0] * 4, (a[1] + h[1]) / 2 - bow * .35, (a[2] + h[2]) / 2 + lat[2] * s * bow - F[2] * 4], h, 9.5 * thin, 8 * thin, T, { k: 6 }).ball(h, [10, 10, 9], T, { k: 4 });
    for (let j = -1; j < 2; j++) { const q = spin(yaw, [j * (6 + up * 1.5), mix(-8, 9 - Math.abs(j) * 1.5, up), 3]); k.ball([h[0] + q[0], h[1] + q[1], h[2] + q[2]], [3.7, 5.5, 3.8], T, { k: 2 }); }
  }
  /* the head: a big round hood */
  const kind = x.face, e = x.lids, [lx, ly] = x.look;
  k.on([p[HD], p[HD + 1], p[HD + 2]], [p[ANG], p[ANG + 1], p[ANG + 2]], .97);
  k.ball([0, 0, -4], [66, 58, 56], T).ball([0, -3, 12], [58, 50, 55], P).ring([0, -3, 24], 55, 5, T, { k: 4 });
  const eye = (X, Y, Z) => { X += lx; Y += ly; Z -= (Math.abs(X) - 32) * .5; if (e > .3) k.ball([X, Y, Z], [8.4 + (1 - e), Math.max(3, 9.4 * e), 7], C.ink, { mat: 1, rot: [8, X * .85, 0] }).ball([X - 3.4, Y + 4 * e, Z + 6.4], 2.7 * e, C.white, { mat: 1 }); else k.coil([X - 9, Y + 1, Z + 3], [X, Y - 5, Z + 6], [X + 9, Y + 1, Z + 3], 3, 3, C.ink); };
  if (kind === 3) { const j = x.jaw, w = 27 - 5 * (1 - j), h = 3 + 18 * j, y = -17 - (1 - j) * 9;                    // chewing: the jaw goes up and down, and what is in it fills his cheeks
    eye(-34, 5 + 9 * j, 53); eye(36, 5 + 9 * j, 52); k.ball([1, y, 52], [w + 6, h + 6, 20], P, { k: 6 }).ball([1, y, 66], [w, h, 16], [20, 8, 14], { cut: 1, k: 3 }).ball([1, y, 54], [w, h, 7], [26, 10, 18]); if (j > .35) k.ball([2, y - h * .62, 59], [15, 8 * j, 6], C.rose);
    const g = (1 - j) * x.full; if (g > .1) for (const s of [-1, 1]) k.ball([s * 37 + 1, -25, 41], [17 * g + 4, 15 * g + 3, 14 * g + 4], P, { k: 7 }); }
  else if (kind === 5) { const q = 1 + .10 * x.puff;                                                          // straining
    for (const s of [-1, 1]) { k.ball([s * 37 + 1, -23, 42], [18 * q, 16 * q, 17 * q], C.flush, { k: 5 }); k.coil([s * 45 + 1, 11, 50], [s * 30 + 1, 3, 58], [s * 15 + 1, -3, 62], 4.6, 4.6, C.ink).coil([s * 43 + 1, -11, 52], [s * 30 + 1, -7, 58], [s * 15 + 1, -3, 62], 4.6, 4.6, C.ink); }
    const m = 1 + .12 * x.puff; k.box([1, -30, 55], [18 * m, 10 / m, 8], 7, C.ink).box([1, -30, 59], [14.5 * m, 6.6 / m, 6], 4, C.white, { mat: 3 }); for (const q of [-6.2, 1, 8.2]) k.rod([q, -24, 65.6], [q, -36, 65.6], 1.5, 1.5, C.ink); k.rod([-12, -30, 65.4], [14, -30, 65.4], 1.5, 1.5, C.ink); }
  else if (kind === 4) { for (const s of [-1, 1]) k.coil([s * 42 + 1, 0, 51], [s * 30 + 1, -7, 56], [s * 19 + 1, -11, 58.5], 3.6, 3.6, C.ink).coil([s * 42 + 1, -21, 51], [s * 30 + 1, -15, 56], [s * 19 + 1, -11, 58.5], 3.6, 3.6, C.ink);
    k.ball([1, -33, 54], [14, 11, 12], [20, 8, 14], { cut: 1, k: 3 }).ball([1, -34, 45], [13, 10, 6], [26, 10, 18]).ball([2, -39, 49], [8, 4.5, 4], C.rose); }
  else { eye(-31, -13, 55); eye(33, -13, 54); const X = lx * .6, Y = ly * .6;
    if (kind === 2) k.ball([2 + X, -29 + Y, 55], [10, 10, 7], C.ink, { rot: [24, 0, 0] }); else if (kind) k.coil([-8 + X, -25 + Y, 58], [2 + X, -36 + Y, 58], [12 + X, -25 + Y, 57], 3.4, 3.4, C.ink).ball([2 + X, -28 + Y, 57], [8, 4, 5], C.ink, { rot: [24, 0, 0] }); else k.ball([2 + X, -28 + Y, 57], [5.5, 6.5, 5], C.ink, { rot: [24, 0, 0] }); }
  if (x.sweat >= 0) for (const [X, Y, a, q, u0] of [[-80, 62, -34, 1, 0], [-98, 28, -62, .8, .37], [4, 84, 6, .9, .7], [86, 58, 40, .8, .52]]) {   // sweat flies off him
    const u = (x.sweat + u0) % 1, c = S(a * RAD), d = K(a * RAD), f = u * 34, g = q * Math.min(1, u * 6) * (1 - u * u); if (g > .15) k.coil([X + c * f, Y + d * f, 20], [X + c * (f + 7), Y + d * (f + 7), 20], [X + c * (f + 17 * g), Y + d * (f + 17 * g), 20], 7.5 * g, 1.5 * g, C.sweat, { mat: 3 }); }
  /* antlers and ears are rubber: the further out, the more they hang behind */
  const [gx, gy] = x.lag, [ex, ey2] = x.flop, B = (X, Y, Z) => { const u = clamp((Y - 30) / 130, 0, 1.2), q = u * Math.sqrt(u), o = clamp((Math.abs(X) - 40) / 70, 0, 1) * u; return [X + gx * q, Y + gy * (o * .7 + q * .25) - Math.abs(gx) * q * .15, Z]; };
  for (const s of [-1, 1]) {
    const er = s * -28 + s * ey2 * 1.1 - ex * .5, ec = [s * 68, -6 + ey2 * .22, 2]; k.ball(ec, [17, 13, 8], T, { k: 3, rot: [0, s * 24, er] }).ball([ec[0] + s * 2, ec[1] - 1, 8], [10, 7, 5], P, { k: 2, rot: [0, s * 24, er] });
    for (const [X, Y, q] of [[82, 26, 5.4], [90, 40, 5.6], [84, 54, 5.4]]) k.coil([s * 48, 34, 0], B(s * (X - 16), Y - 8, 6), B(s * X, Y, 6), 8, q - 1, A, { k: 6 });
    const root = B(s * 62, 110, 0); k.coil([s * 38, 40, -4], B(s * 50, 70, -6), B(s * 58, 94, 0), 13, 13, A, { k: 9 }).ball(root, [24, 26, 11], A, { k: 14, rot: [0, 0, s * -16 - gx * .45] });
    for (const [X, Y, Z, q] of [[44, 158, 6, 8], [66, 174, 2, 8.6], [90, 166, 0, 8.6], [106, 145, 3, 8.2], [110, 121, 8, 7.4]]) k.coil(B(s * 62, 114, 0), B(s * (62 + (X - 62) * .55), 114 + (Y - 114) * .75, Z - 6), B(s * X, Y, Z), 9.5, q - 2.4, A, { k: 7 });
  }
  k.on();
}

/** what moves him */
function Hero(frames) {
  const V = {}, AIMS = [['poopup', 8], ['poopdiagup', 7], ['poop', 6], ['poopdiagdown', 3], ['poopdown', 0]].map(([n, d]) => { V[n] = pack(n, d); return { n, ba: frames['kengo.' + n].ba }; });
  for (const n in POSES) if (!V[n]) V[n] = pack(n);
  // the poses between the stills: running with the feet under him, on the way up, on the way down
  const edit = (n, f) => { const a = Float64Array.from(V[n]); f(a); return a; }, put = (a, i, v) => v.forEach((q, j) => { a[i + j] = q; }), RY = 58;
  V.run = edit('run0', a => { put(a, HIP, [0, 5, 0]); put(a, PIT, [12, RY, 0]); for (const i of [0, 1]) { const s = i ? 1 : -1; put(a, FEET + i * 5, spin(RY, [s * 15, 2, 0])); a[FEET + i * 5 + 3] = 0; a[FEET + i * 5 + 4] = RY; put(a, HANDS + i * 3, spin(RY, [s * 38, 66, 8])); } put(a, HD, [19, 142, 5]); });
  V.rise = edit('jump', a => { put(a, HIP, [0, 16, 0]); a[PIT] = -2; put(a, FEET, [-20, -14, -14, 48]); put(a, FEET + 5, [16, -4, -6, 40]); put(a, HANDS, [-66, 62, 0]); put(a, HANDS + 3, [66, 140, 26]); put(a, HD, [2, 160, 8]); a[ANG] -= 8; a[UP] = .6; });
  V.fall = edit('jump', a => { put(a, HIP, [0, 8, 0]); a[PIT] = 6; put(a, FEET, [-24, 20, 6, -8]); put(a, FEET + 5, [28, 26, 22, -14]); put(a, HANDS, [-92, 152, 10]); put(a, HANDS + 3, [96, 150, 8]); put(a, HD, [2, 146, 12]); a[ANG] += 14; a[KNEES] = 12; });
  const W = new Float64Array(NP), Z = new Float64Array(NP), rate = (i, n, w, z) => { W.fill(w, i, i + n); Z.fill(z, i, i + n); };
  rate(HIP, 3, 30, .75); rate(PIT, 3, 24, .72); rate(FEET, 10, 38, .85); rate(KNEES, 1, 30, .8); rate(HANDS, 3, 24, .5); rate(HANDS + 3, 3, 27, .52); rate(HD, 3, 25, .58); rate(ANG, 3, 21, .6); rate(BUTT, 5, 30, .8); rate(UP, 1, 30, 1);
  const s = Springs(W, Z), P = new Float64Array(NP), sq = Rubber(30, .34), jaw = Rubber(75, .7, -.1, 1.15), lag = Loose(23, .26, 40), flop = Loose(34, .3, 26), lids = Lids(), T = s.t;
  const x = { face: 1, lids: 1, jaw: 0, full: 1, breath: 1, look: [0, 0], lag: [0, 0], flop: [0, 0], sweat: -1, puff: 0 };
  let on = false, flip = 1, px = 0, py = 0, was = true, vyWas = 0, vxWas = 0, phase = 0, stride = 0, wade = 0, flail = 0, eatT = 9, faceT = 0, shown = 0, hx = null, hy = 0, hvx = 0, hvy = 0, acc = 0, sweat = 0, busyWas = false, eyeX = 0, eyeY = 0;
  const blend = (a, b, t) => { for (let i = 0; i < NP; i++) T[i] = mix(a[i], b[i], t); };
  /** seen in a mirror: left is right, and he looks the other way */
  function mirror() {
    for (const a of [s.x, s.v]) { for (const i of [HIP, YAW, ROLL, HD, ANG + 1, ANG + 2]) a[i] = -a[i]; const swap = (i, j, n) => { for (let q = 0; q < n; q++) { const u = a[i + q]; a[i + q] = a[j + q]; a[j + q] = u; } }; swap(FEET, FEET + 5, 5); swap(HANDS, HANDS + 3, 3); for (const i of [FEET, FEET + 4, FEET + 5, FEET + 9, HANDS, HANDS + 3]) a[i] = -a[i]; }
    phase += .5; shown = -shown; eyeX = -eyeX; if (hx !== null) hx = -hx; hvx = -hvx; vxWas = -vxWas; acc = -acc; for (const l of [lag, flop]) { l.x = -l.x; l.vx = -l.vx; }
  }
  /** one frame. name: what the world shows, at (X, Y), turned by rot, facing f -> [lumps, matrix] */
  return function move(world, name, X, Y, rot, f, t, dt) {
    const h = world.hero, vx = (h.vx || 0) * f, vy = h.vy || 0, ground = !!h.onGround, pose = name.slice(6), busy = pose.startsWith('poop'), swim = pose === 'swim', hurt = pose === 'hurt', air = pose === 'jump', eats = h.pose === 'eat' || pose === 'eat', rf = rot * f, ease = (v, to, r) => mix(v, to, 1 - Math.exp(-dt * r));
    if (!on || (dt > 0 && hypot(X - px, Y - py) > 140)) on = 'new'; if (f !== flip) { flip = f; if (on === true) mirror(); }
    const speed = Math.abs(vx), going = ground && speed > 20 && !busy && !swim && !hurt; eatT = eats ? 0 : eatT + dt; const eating = eatT < .16;

    /* 1. where he is heading */
    if (busy) {
      const a = frames[name].ba + rf / RAD; let i = 0; while (i < AIMS.length - 2 && a > AIMS[i + 1].ba) i++; const p = AIMS[i], q = AIMS[i + 1]; blend(V[p.n], V[q.n], clamp((a - p.ba) / (q.ba - p.ba), 0, 1));
      // the stream leaves him where the world lets it out: shift him, but not his feet, until his behind is there
      const fr = frames[name], c = K(rf), g = S(rf), wx = (fr.bx * c - fr.by * g) / PXU, wy = -(fr.bx * g + fr.by * c) / PXU, v = spin(T[YAW], [0, T[VENT], T[VENT + 1]]), ox = clamp(wx - T[HIP] - v[0], -45, 45), oy = clamp(wy - T[HIP + 1] - v[1], -45, 45);
      T[HIP] += ox; T[HIP + 1] += oy; T[HD] += ox; T[HD + 1] += oy; for (const i of [0, 3]) { T[HANDS + i] += ox * .5; T[HANDS + i + 1] += oy * .5; }
      if (!ground) for (const i of [0, 5]) { T[FEET + i + 1] += 8 + 6 * S(t * 19 + i); T[FEET + i + 3] += 24; }        // nothing under his feet: they dangle
    } else if (air) {
      const u = clamp(-vy / 420, -1, 1); blend(V.jump, u > 0 ? V.rise : V.fall, Math.abs(u)); const g = Math.min(1, speed / 220); T[YAW] += 24 * g; T[PIT] += 8 * g; T[FEET] -= 22 * g; T[FEET + 5] += 20 * g; T[FEET + 4] = T[FEET + 9] = T[YAW];
      if (u < 0) { const w = S(t * 30) * 12 * -u; T[HANDS + 1] += w; T[HANDS + 4] += w; }       // he flaps on the way down
    } else blend(V[eating ? 'eat' : going || pose === 'run0' || pose === 'run1' ? 'run' : V[pose] ? pose : 'stand'], V.run, eating && going ? .45 : 0);
    if (going && !eating) { const g = clamp(speed / 230, 0, 1.2); T[PIT] += 6 * (g - 1); T[HD] += 5 * (g - 1); }
    acc = ease(acc, clamp((vx - vxWas) / Math.max(dt, .004), -3000, 3000), 14); vxWas = vx; if (ground && !busy) { const a = clamp(acc / 1600, -1, 1); T[PIT] += a * 11; T[HD] += a * 9; T[HIP] -= a * 5; }      // into a start, back from a stop
    const breath = S(t * 2.3), sway = S(t * .95);
    if (!going && !busy && !swim && !air && !hurt) { T[HIP] += sway * 3; T[HD] += sway * 5; T[HD + 1] += 2.5 * S(t * 2.3 - .7); T[ANG + 2] -= sway * 3.5; T[HANDS + 1] += breath * 2.5; T[HANDS + 4] += S(t * 2.3 - .4) * 2.5; }
    /* he looks where he aims */
    const A = world.aim, dx = A ? (A.x - X) * f : 200, dy = A ? A.y - (Y - 44) : 0, far = Math.max(90, hypot(dx, dy)), ax = clamp(dx / far, -1, 1), ay = dy / far, see = busy || hurt ? 0 : 1; T[ANG] += see * ay * (eating ? 26 : 17); T[ANG + 1] += see * (ax - .8) * 9; eyeX = ease(eyeX, see * (ax - .3) * 3, 16); eyeY = ease(eyeY, see * -ay * 5, 16);
    if (eating) { const j = jaw.x; T[HD] += 6 * j + ax * 4; T[HD + 1] += 4 * j - ay * 10; T[HANDS + 1] += 8 * j; T[HANDS + 4] += 8 * j; }

    /* 2. the springs */
    if (on !== true) { s.set(); sq.still(); px = X; py = Y; shown = busy ? 0 : rf; lag.still(); flop.still(); was = ground; hx = null; on = true; }
    if (ground && !was) { const hit = clamp(vyWas / 1000, 0, 1); sq.kick(-13 * hit - .8); s.v[HIP + 1] -= 420 * hit; s.v[HD + 1] -= 520 * hit; s.v[HANDS] -= 300 * hit; s.v[HANDS + 3] += 300 * hit; s.v[HANDS + 1] += 420 * hit; s.v[HANDS + 4] += 420 * hit; }
    if (!ground && was && vy < -100) sq.kick(5);
    if (busy !== busyWas) { sq.kick(busy ? -4.5 : 3); busyWas = busy; } was = ground; vyWas = ground ? 0 : vy;
    s.run(dt); sq.run(dt, busy ? .012 * S(t * 44) : swim || hurt ? 0 : ground ? going ? 0 : .008 * breath : vy < 0 ? clamp(-vy / 568, 0, 1) * .12 : clamp(vy / 900, 0, 1) * .07); shown = ease(shown, busy ? 0 : rf, 18);

    /* 3. cycles, on top of them */
    P.set(s.x); stride = ease(stride, going ? 1 : 0, 16); wade = ease(wade, swim ? 1 : 0, 12); flail = ease(flail, hurt ? 1 : 0, 18);
    if (stride > .01) { phase += Math.min(40, Math.abs(X - px)) * Math.sign(vx || 1) / Math.max(44, speed / 4.9); const g = stride * clamp(.35 + speed / 260, 0, 1.15), y = P[YAW] * RAD, F = [S(y), K(y)], bob = -K(4 * PI * (phase - .2));
      for (let i = 0; i < 2; i++) { const u = (((phase + i * .5) % 1) + 1) % 1, b = FEET + i * 5; let q, up, tip;
        if (u < .42) { const v = u / .42; q = 38 - 84 * v; up = 0; tip = v < .25 ? -20 * (1 - v * 4) : v > .6 ? 38 * (v - .6) / .4 : 0; if (tip > 0) up = tip * .2; } else { const v = (u - .42) / .58, e = v * v * (3 - 2 * v); q = -46 + 84 * e; up = 40 * Math.pow(S(PI * v), .8) * (1 - .35 * v) + 7 * (1 - v); tip = 38 * (1 - v) + 40 * S(PI * v) * (1 - v) - 20 * v; }
        P[b] += F[0] * q * g; P[b + 2] += F[1] * q * g; P[b + 1] += up * g; P[b + 3] += tip * g;
        const c = K(2 * PI * (u + .02)), w = eating ? .3 : 1, a = HANDS + i * 3; P[a] -= F[0] * 40 * c * g * w; P[a + 2] -= F[1] * 40 * c * g * w; P[a + 1] += (10 * Math.max(0, -c) - 6 * Math.max(0, c) + 4 * bob) * g * w; }
      P[HIP + 1] += (4 + 6 * bob) * g; P[HD + 1] += (3 - 5 * K(4 * PI * (phase - .26))) * g; P[YAW] += 9 * S(2 * PI * (phase + .12)) * g; P[ROLL] += 3 * S(2 * PI * phase) * g; P[ANG + 2] += 4 * S(2 * PI * (phase - .1)) * g; P[ANG] += 3 * S(4 * PI * (phase - .1)) * g; }
    if (wade > .01) { const g = wade, v = t * 9; for (let i = 0; i < 2; i++) { const u = v + i * PI, a = HANDS + i * 3, b = FEET + i * 5; P[a] += 20 * K(u) * g; P[a + 1] += 26 * S(u) * g; P[b + 1] += 13 * S(u * 1.9) * g; P[b + 3] += 16 * S(u * 1.9 - .8) * g; } P[HIP + 1] += 4 * S(v * 2) * g; P[HD + 1] += 3 * S(v * 2 - .6) * g; P[ROLL] += 4 * S(v) * g; }
    if (flail > .01) for (let i = 0; i < 2; i++) { const u = t * 24 + i * 2.6; P[HANDS + i * 3] += 13 * K(u) * flail; P[HANDS + i * 3 + 1] += 16 * S(u) * flail; P[FEET + i * 5 + 1] += 11 * S(u * .8) * flail; P[FEET + i * 5] += 8 * K(u * .8) * flail; }
    if (busy) { const w = S(t * 71), v = S(t * 53 + 1); P[HD] += w * 1.6; P[HD + 1] += v * 1.4; P[ANG + 2] += v * 1.5; P[HANDS] += w; P[HANDS + 3] -= w; }

    /* 4. loose ends: they feel every change of speed of the head */
    const ux = X * f / PXU + P[HD], uy = -Y / PXU + P[HD + 1]; if (hx === null) { hx = ux; hy = uy; hvx = hvy = 0; }
    if (dt > 0) { const qx = clamp((ux - hx) / dt, -4000, 4000), qy = clamp((uy - hy) / dt, -4000, 4000), jx = clamp(qx - hvx, -900, 900), jy = clamp(qy - hvy, -900, 900); lag.push(jx * .55, jy * .42); flop.push(jx * .5, jy * .5); hvx = qx; hvy = qy; hx = ux; hy = uy; }
    lag.run(dt, clamp(-hvx * .010, -12, 12), clamp(-hvy * .006, -9, 9)); flop.run(dt, 0, clamp(-hvy * .012, -20, 20)); px = X; py = Y;
    { const a = P[ANG + 2] * RAD, c = K(a), g = S(a); x.lag[0] = lag.x * c + lag.y * g; x.lag[1] = lag.y * c - lag.x * g; x.flop[0] = flop.x; x.flop[1] = flop.y; }

    /* 5. the face */
    const face = busy ? 5 : hurt ? 4 : eating ? 3 : air ? vy > 120 ? 0 : 2 : POSES[pose] ? POSES[pose].smile : 1; if (face !== x.face) { if ((faceT += dt) > .03) { x.face = face; faceT = 0; } } else faceT = 0;
    jaw.run(dt, pose === 'eat' ? 1 : eating ? .1 : .3); x.jaw = clamp(jaw.x, 0, 1.1); x.lids = lids(t, dt); x.look[0] = eyeX; x.look[1] = eyeY; x.breath = 1 + .025 * breath * (going ? 2 : 1); x.puff = busy ? S(t * 40) * .6 + S(t * 13) * .4 : 0; x.sweat = busy ? (sweat = (sweat + dt * 1.6) % 1) : -1;
    const k = Clay(); kengo(k, P, x); return [k.L, matrix(sq.x, shown, rf)];
  };
}

/* ------------------------------------------------------------------ the monkey */
/* His pose, all in world px as MONKEY has it: HIP x y z and BODY's angles, HEAD and TURN, two LEGS (knee, foot, the foot's angles), two ARMS (elbow, hand, where the
   fingers point), five points of TAIL, how FAT. What cannot be blended (eyes, mouth, how a hand is held) changes over a moment after the pose does. */
const mHIP = 0, mBODY = 3, mHEAD = 6, mTURN = 9, mLEGS = 12, mARMS = 30, mTAIL = 44, mFAT = 59, MP = 60;
const flat = p => { const a = new Float64Array(MP), set = (i, v) => v.forEach((q, j) => { a[i + j] = q; }); set(mHIP, p.hip); set(mBODY, p.body); set(mHEAD, p.head); set(mTURN, p.turn); p.legs.forEach((l, i) => l.forEach((v, j) => set(mLEGS + i * 9 + j * 3, v))); p.arms.forEach(([e, h, q], i) => { set(mARMS + i * 7, e); set(mARMS + i * 7 + 3, h); a[mARMS + i * 7 + 6] = q; }); p.tail.forEach((v, i) => set(mTAIL + i * 3, v)); a[mFAT] = p.fat || 1; return a; };
function Monkey() {
  const V = {}, W = new Float64Array(MP), Z = new Float64Array(MP), rate = (i, n, w, z) => { W.fill(w, i, i + n); Z.fill(z, i, i + n); }; for (const n in MONKEY) V[n] = flat(MONKEY[n]);
  rate(mHIP, 6, 15, .62); rate(mHEAD, 6, 13, .5); rate(mLEGS, 18, 18, .8); rate(mARMS, 14, 16, .6); rate(mFAT, 1, 12, .6); for (let i = 0; i < 5; i++) rate(mTAIL + i * 3, 3, 14 - i * 1.7, .5 - i * .06);
  const s = Springs(W, Z), P = new Float64Array(MP), T = s.t, sq = Rubber(19, .3, -.26, .2), lids = Lids(), ball = Clay(), POINT = [mHIP, mHEAD, ...[0, 3, 9, 12].map(v => mLEGS + v), ...[0, 3, 7, 10].map(v => mARMS + v), ...[0, 1, 2, 3, 4].map(v => mTAIL + v * 3)]; curled(ball);
  let on = false, flip = 1, px = 0, py = 0, pose = '', from = '', since = 0, hold = null, step = 0, pace = 0, pvx = 0, pvy = 0, hit = 0, was = '';
  function mirror() {
    for (const a of [s.x, s.v]) { const turnOver = a === s.x ? 180 : 0, swap = (i, j, n) => { for (let q = 0; q < n; q++) { const u = a[i + q]; a[i + q] = a[j + q]; a[j + q] = u; } }; swap(mLEGS, mLEGS + 9, 9); swap(mARMS, mARMS + 7, 7); for (const i of POINT) a[i] = -a[i]; for (const i of [mBODY, mTURN, mLEGS + 6, mLEGS + 15]) { a[i + 1] = -a[i + 1]; a[i + 2] = -a[i + 2]; } for (const i of [mARMS + 6, mARMS + 13]) a[i] = turnOver - a[i]; }
    if (hold) hold = { ...hold, arms: [hold.arms[1], hold.arms[0]].map(([h, t]) => [h, t && -t]) }; pvx = -pvx; step += .5;
  }
  const add = (i, x, y = 0, z = 0) => { P[i] += x; P[i + 1] += y; P[i + 2] += z; }, v3 = (a, i) => [a[i], a[i + 1], a[i + 2]];
  /** one frame, as for the hero */
  return function move(world, name, X, Y, rot, f, t, dt, flash) {
    const n = name.slice(7), st = world.boss && world.boss.state || '', ease = (v, to, r) => mix(v, to, 1 - Math.exp(-dt * r)), rf = rot * f;
    if (flash > .12 && hit <= 0) { hit = .25; sq.kick(-1.6); if (on) { s.v[mTURN + 2] += 260; s.v[mTURN] -= 160; s.v[mHEAD] -= 260; } } hit -= dt;
    if (n === 'roll') { if (pose !== 'roll') { sq.kick(4); pose = 'roll'; } sq.run(dt, .03 * S(t * 15)); px = X; py = Y; return [ball.L, matrix(sq.x, rf, rf)]; }
    if (!on || pose === 'roll' || (dt > 0 && hypot(X - px, Y - py) > 260)) { on = 'new'; if (pose === 'roll') sq.kick(-6); } if (f !== flip) { flip = f; if (on === true) mirror(); }
    const M = MONKEY[n] || MONKEY.sit0, idle = n === 'sit0' || n === 'sit1', tired = idle && (st === 'rest' || st === 'sleep' || st === 'out'), walks = n === 'walk0' || n === 'walk1', eats = n === 'eat0' || n === 'eat1', key = idle ? tired ? 'rest' : 'sit' : walks ? 'walk' : n;
    if (key !== pose) { from = pose; pose = key; since = 0; const q = { throw: 2, roar: 2.5, pound0: 1.6, pound1: -5.5, hurt: -3, jump: 4, squat: -2.5, moon: -2.5, out: -2 }[key]; if (q) sq.kick(q); if (from === 'jump') { sq.kick(-6.5); s.v[mHEAD + 1] -= 700; s.v[mHIP + 1] -= 260; } } since += dt;

    /* where he is heading */
    if (idle) { const u = tired ? .8 + .2 * S(t * 5.2) : .22 + .22 * S(t * 1.9); for (let i = 0; i < MP; i++) T[i] = mix(V.sit0[i], V.sit1[i], u); } else if (walks) for (let i = 0; i < MP; i++) T[i] = (V.walk0[i] + V.walk1[i]) / 2; else T.set(V[n] || V.sit0);
    let stiff = { throw: 2.1, pound1: 2.6, pound0: 1.25, pick: 1.5, wind: 1.15, hurt: 1.9, jump: 1.5, eat0: 1.7, eat1: 1.7, roar: 1.3, out: .8 }[n] || 1;
    if (n === 'throw') {                          // one sweep, over the top of his head, elbow first; and again if he goes on
      const B = V.wind, e = mARMS, g = since > .37 ? (since % .13) / .13 : since / .12, u = clamp(since > .37 ? (g < .4 ? .55 - g : .2 + g * 1.4) : g, 0, 1), arc = (i, lift, late) => { const w = clamp(u * 1.25 - late, 0, 1), q = 4 * w * (1 - w); for (let j = 0; j < 3; j++) T[i + j] = mix(B[i + j], V.throw[i + j], w) + (j === 1 ? lift : j === 2 ? 60 : 0) * q; }; arc(e, 150, 0); arc(e + 3, 190, .22); T[e + 6] = mix(122, 8, clamp(u * 1.3 - .3, 0, 1));
      for (let j = 0; j < 7; j++) if (dt > 0) { s.v[e + j] = 0; s.x[e + j] = ease(s.x[e + j], T[e + j], 70); }
    }
    if (n === 'pound1' && since < .1) { const u = since / .1; for (const i of [mARMS + 3, mARMS + 10]) T[i + 2] += 120 * 4 * u * (1 - u); }
    for (const i of [mARMS + 6, mARMS + 13]) T[i] += 360 * Math.round((s.x[i] - T[i]) / 360);
    const h = world.hero, dx = h ? (h.x - X) * f : 300, dy = h ? h.y - (Y - 270) : 0; if (idle && !tired) { T[mTURN + 1] += clamp(dx / 400, -1, 1) * 11 - 6; T[mTURN] += clamp(dy / 400, -1, 1) * 5; T[mHEAD] += clamp(dx / 400, -1, 1) * 10; } else if (n === 'wind' || walks) T[mTURN] += clamp(dy / 500, -.6, 1) * 12;

    if (on !== true) { s.set(); if (from !== 'roll') sq.still(); px = X; py = Y; pvx = pvy = 0; on = true; hold = null; }
    const vx = dt > 0 ? clamp((X - px) * f / dt, -900, 900) : pvx, vy = dt > 0 ? clamp((py - Y) / dt, -1200, 1200) : pvy, jx = clamp(vx - pvx, -300, 300), jy = clamp(vy - pvy, -300, 300); pvx = vx; pvy = vy; for (let i = 1; i < 5; i++) { s.v[mTAIL + i * 3] -= jx * .3 * i; s.v[mTAIL + i * 3 + 1] -= jy * .22 * i; } s.v[mHEAD] -= jx * .35; s.v[mHEAD + 1] -= jy * .2;
    s.run(dt, stiff); sq.run(dt, n === 'jump' ? clamp(vy / 700, -.6, 1) * .10 : idle ? (tired ? .018 * S(t * 5.2 + .6) : .010 * S(t * 1.9 + .6)) : n === 'roar' ? .02 + .012 * S(t * 46) : 0);

    /* cycles, on top */
    P.set(s.x); const sway = n === 'out' ? .15 : tired ? .5 : 1; for (let i = 1; i < 5; i++) add(mTAIL + i * 3, S(t * 1.7 - i * .75) * 7 * i * sway, K(t * 2.3 - i * .8) * 4 * i * sway);
    pace = ease(pace, walks ? 1 : 0, 12);
    if (pace > .01) {                            // a knuckle walk by the ground he covers: a foot on the floor stays where it is
      step += Math.abs(X - px) / 232; const u = ((step % 1) + 1) % 1, g = pace; let bob = 0;
      const limb = (i, j, x0, x1, phase, high) => { const w = (u + phase) % 1, m = (x0 + x1) / 2, d = (x1 - x0) / 2; let x, y = 0; if (w < .5) x = m + d * (1 - 4 * w); else { const e = (w - .5) * 2; x = m - d * K(PI * e); y = high * S(PI * e); } const cx = P[i + j]; add(i + j, (x - cx) * g, y * g); add(i, (x - cx) * g * .5, y * g * .6); return y; };
      bob += limb(mLEGS, 3, -150, -34, 0, 42); limb(mLEGS + 9, 3, -116, 4, .5, 42); limb(mARMS, 3, 6, 122, .5, 46); limb(mARMS + 7, 3, 46, 186, 0, 46); P[mLEGS + 6] += 26 * g * S(2 * PI * u); P[mLEGS + 15] -= 26 * g * S(2 * PI * u);
      const b = K(4 * PI * u); add(mHIP, 0, 6 * b * g); P[mBODY + 2] += 4 * S(2 * PI * u) * g; P[mBODY + 1] += 6 * S(2 * PI * u) * g; add(mHEAD, 0, 9 * K(4 * PI * (u - .06)) * g); P[mTURN + 2] += 6 * S(2 * PI * (u - .1)) * g;
    }
    if (idle && !tired) { const w = S(t * .8); add(mHIP, w * 7); add(mHEAD, w * 12, 4 * S(t * 1.9 - .8)); P[mBODY + 2] -= w * 2; P[mTURN + 2] -= w * 4; add(mARMS + 3, w * 2, S(t * 1.9) * 3); add(mARMS + 10, w * 2, S(t * 1.9 + .5) * 3); }
    if (tired) add(mHEAD, 0, 7 * S(t * 5.2 - .5));
    if (n === 'roar') { P[mTURN + 2] += 5 * S(t * 38); P[mTURN + 1] += 7 * S(t * 27); const b = S(t * 21); add(mARMS + 3, 12 * b, 8 * b, 10 * b); add(mARMS + 10, 12 * b, -8 * b, -10 * b); }       // and beats his chest
    if (n === 'squat') { const b = S(t * 17); add(mHIP, 0, 4 * b); add(mHEAD, 0, -3 * b); P[mFAT] += .015 * b; } if (n === 'moon') { const b = S(t * 11); add(mHIP, 9 * b); P[mBODY + 2] += 5 * b; add(mHEAD, -4 * b); } if (n === 'pound0') for (const i of [mARMS + 3, mARMS + 10]) add(i, 3 * S(t * 57 + i), 10 * clamp(since, 0, 1) + 3 * S(t * 49 + i));
    if (n === 'jump') { const u = clamp(vy / 500, -1, 1); for (const i of [mLEGS + 3, mLEGS + 12]) add(i, 0, -14 * u, 0); for (const i of [mARMS + 3, mARMS + 10]) add(i, 0, -46 * u + 10 * S(t * 26 + i)); } if (n === 'hurt') for (const i of [mARMS + 3, mARMS + 10]) add(i, 10 * S(t * 31 + i), 8 * S(t * 27 + i)); if (n === 'out') P[mFAT] += .02 * S(t * 2.2);
    P[mFAT] += idle ? (tired ? .035 * S(t * 5.2) : .016 * S(t * 1.9)) : 0; px = X; py = Y;

    /* rubber, but the head stays on, and nothing goes through the floor */
    { const top = (a) => along(v3(a, mBODY), [0, 212, 0], v3(a, mHIP)), a = top(P), b = top(T), d = [0, 1, 2].map(i => P[mHEAD + i] - a[i]), far = hypot(...d), most = hypot(T[mHEAD] - b[0], T[mHEAD + 1] - b[1], T[mHEAD + 2] - b[2]) + 24; if (far > most) for (let i = 0; i < 3; i++) P[mHEAD + i] = a[i] + d[i] * most / far; }
    if (n !== 'jump') { for (let i = 0; i < 5; i++) P[mTAIL + i * 3 + 1] = Math.max(P[mTAIL + i * 3 + 1], 15); for (const i of [mARMS + 4, mARMS + 11, mLEGS + 4, mLEGS + 13, mHEAD + 1]) P[i] = Math.max(P[i], Math.min(T[i], i === mHEAD + 1 ? 200 : 46) - 2); }

    /* the face and the hands follow a moment later */
    if (!hold || since > .06 || eats) hold = { eyes: M.eyes, mouth: M.mouth, puff: M.puff, bare: M.bare, sweat: M.sweat, arms: M.arms.map(a => [a[3], a[4]]) }; let { eyes, mouth } = hold; if (idle && since > .06) { eyes = tired ? 'shut' : 'bored'; mouth = tired ? 'pant' : 'smirk'; if (!tired && dx > 0 && Math.abs(dx) < 340) eyes = 'aim'; }
    if (lids(t, dt) < .55 && ['bored', 'down', 'aim', 'sly', 'mad'].includes(eyes)) eyes = 'shut';
    const g = i => v3(P, i), k = Clay(); monkey({ hip: g(mHIP), body: g(mBODY), head: g(mHEAD), turn: g(mTURN), fat: P[mFAT], eyes, mouth, puff: hold.puff, bare: hold.bare, sweat: hold.sweat, bang: n === 'pound1' && since > .06 && since < .3, slice: (P[mARMS + 4] + P[mARMS + 11]) / 2 - 1,
      legs: [0, 1].map(i => [0, 3, 6].map(j => g(mLEGS + i * 9 + j))), arms: [0, 1].map(i => [g(mARMS + i * 7), g(mARMS + i * 7 + 3), P[mARMS + i * 7 + 6], ...hold.arms[i]]), tail: [0, 1, 2, 3, 4].map(i => g(mTAIL + i * 3)) })(k);
    return [k.L, matrix(sq.x, 0, rf)];
  };
}

/* ------------------------------------------------------------------ on the renderer's context */
const program = (gl, vs, fs, names) => { const mk = (ty, s) => { const h = gl.createShader(ty); gl.shaderSource(h, s); gl.compileShader(h); return h; }, p = gl.createProgram(), v = mk(gl.VERTEX_SHADER, vs), f = mk(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); return { p, v, f, names, u: {} }; };
export function createLive(gl, sprites) {
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  const par = gl.getExtension('KHR_parallel_shader_compile'), timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'), prog = { march: program(gl, MARCH_VS, MARCH_FS, ['uAt', 'uM', 'uSize', 'uEnd', 'tL', 'tI', 'uSoft', 'uPx', 'uCell']), skin: program(gl, RECT_VS, SKIN_FS, ['uRect', 'uSize', 'g0', 'g1', 'g2', 'uPx', 'uAoR', 'uHi']) };
  let ready = false, hero = null, monk = null, dead = false, quality = 2; const cams = {}, shown = {}, stats = {}, TB = [0, 1, 2];
  function build() {
    for (const n in prog) { const P = prog[n]; if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) throw new Error('live.js ' + n + ': ' + (gl.getShaderInfoLog(P.f) || gl.getShaderInfoLog(P.v) || gl.getProgramInfoLog(P.p))); for (const u of P.names) P.u[u] = gl.getUniformLocation(P.p, u); }
    cams.hero = Camera(gl, prog, { w: 384, h: 384, unit: 100 * PXU, sizes: [.5, .62, .8, 1], ms: 1, cell: .8, aoR: .30, hi: 100 * PXU / 20 }); stats.hero = cams.hero.stats; hero = Hero(sprites.frames); cams.hero.step(1);
    ready = true; api.setQuality(quality);
  }
  /** everything it touches, put back */
  function kept(f) {
    const G = k => gl.getParameter(k), fb = G(gl.DRAW_FRAMEBUFFER_BINDING), rb = G(gl.READ_FRAMEBUFFER_BINDING), pr = G(gl.CURRENT_PROGRAM), va = G(gl.VERTEX_ARRAY_BINDING), ab = G(gl.ARRAY_BUFFER_BINDING), vp = G(gl.VIEWPORT), sb = G(gl.SCISSOR_BOX), at = G(gl.ACTIVE_TEXTURE), al = G(gl.UNPACK_ALIGNMENT), on = [gl.BLEND, gl.DEPTH_TEST, gl.SCISSOR_TEST, gl.CULL_FACE].filter(k => gl.isEnabled(k)), tx = TB.map(i => { gl.activeTexture(gl.TEXTURE0 + i); return G(gl.TEXTURE_BINDING_2D); });
    for (const k of on) gl.disable(k);
    try { f(); } finally {
      TB.forEach(i => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx[i]); }); gl.activeTexture(at); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rb); gl.useProgram(pr); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, ab); gl.viewport(...vp); gl.scissor(...sb); gl.pixelStorei(gl.UNPACK_ALIGNMENT, al); gl.disable(gl.SCISSOR_TEST); for (const k of on) gl.enable(k);
    }
  }
  const api = {
    names: ['kengo.', 'monkey.'], stats, cams,
    get ready() { return ready; },
    update(world, t, dt) {
      if (dead) return; shown.hero = shown.monkey = null;
      if (!ready) { if (par && !Object.values(prog).every(P => gl.getProgramParameter(P.p, par.COMPLETION_STATUS_KHR))) return; kept(build); }     // until the shaders are there: the stills
      const s = world.sprites; let i = -1, b = -1; for (let j = 0; j < s.n; j++) if (s.alpha[j] > 0) { const n = s.frame[j]; if (n.startsWith('kengo.')) { if (n !== 'kengo.tuft') i = j; } else if (n.startsWith('monkey.')) b = j; }
      const cam = world.cam && world.cam.y, far = b >= 0 && cam != null && (s.y[b] < cam - 60 || s.y[b] - 520 > cam + VIEW.h + 60);
      if (b >= 0 && !far && !cams.monkey) kept(() => { cams.monkey = Camera(gl, prog, { w: 512, h: 416, unit: 100, sizes: [1.4, 1.7, 2, 2.5], ms: 2.5, cell: .42, aoR: .19, hi: 2.5 }); stats.monkey = cams.monkey.stats; monk = Monkey(); cams.monkey.step(2); api.setQuality(quality); });      // only once he is met
      const todo = []; for (const [n, j, f] of [['hero', i, hero], ['monkey', far ? -1 : b, monk]]) if (j >= 0) { todo.push([cams[n], f(world, s.frame[j], s.x[j], s.y[j], s.rot[j], s.flip[j] < 0 ? -1 : 1, t, dt, s.flash[j])]); shown[n] = s.frame[j]; }
      if (todo.length) kept(() => { for (const [c, [L, m]] of todo) c.shoot(L, m, timer); });
    },
    frame(name) { return name === shown.hero ? cams.hero.pic : name === shown.monkey ? cams.monkey.pic : null; },
    setQuality(q) { quality = q; if (ready) for (const n in cams) cams[n].floor(q > 0 ? 0 : 2); },
    dispose() { dead = true; for (const n in cams) cams[n].free(); for (const n in prog) { gl.deleteProgram(prog[n].p); gl.deleteShader(prog[n].v); gl.deleteShader(prog[n].f); } }
  };
  return api;
}
