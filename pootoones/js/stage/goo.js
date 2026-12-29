// The liquid: sprays that leave a bum with force, arc, splash, stick, run and pool, and stay for the whole song.
//
//   In the air   particles on the CPU (typed arrays, nothing allocated while it runs): gravity, no more. Every frame
//     they are drawn as soft blobs into a small field; where the field passes a level is the skin of one wet mass.
//   Landed       a particle that touches something is stamped ONCE into a height field that lies over the whole set
//     (`bed`, a texture), and is gone. On the floor the field slumps outwards and creeps to the front; on the wall, the
//     curtains and the front of the stage it runs down in drips. That is a pass over the part that is still moving,
//     a few times a second, and none at all once it has come to rest.
//   Pictures     both are shaded by one shader (skin height -> normal -> clay, wet) on a canvas of our own, at the
//     size it has on the stage's canvas (or a share of it, by quality), so an edge is sharp however close the camera is.
//     frame() makes the picture; put() lays pieces of it on the stage: the landed part is cut along the lines where the
//     two rows stand, so they stand IN it.
//
// Places are fractions of the set (x of its width; y, sizes and heights of its height), like poo.js: a turn of the phone or
// a recording's fixed picture moves nothing. A particle has a place on the floor (x, d) and a height h over it; it is seen at
// y = d - h. The wall is where d = the floor's back edge.
// ok is false without WebGL2 or after the context was lost: poo.js then drops its pictures of turds, as before.

import { clamp, rand, chance } from './set.js';

const G = 5.2, MAX = 1200, STAMPS = 1400, CORN = 90, COLS = 48;
const lin = (r, g, b) => [(r / 255) ** 2.2, (g / 255) ** 2.2, (b / 255) ** 2.2];
const BROWNS = [lin(112, 66, 34), lin(94, 52, 28), lin(138, 86, 42), lin(80, 44, 27)];

// Everyone has a hand of his own. secs: how long; rate: blobs a second; r: their size; v: speed; up: angle over the level,
// radians; wide: how far it strays; deep: how much of it goes to the wall or to us; beat: gushes a second (0: one even jet), duty: share of
// each gush that is on; spin: the jet itself swings; units: how much of a mess one visit is; corn: chance of a yellow bit.
const JET = { secs: 0.45, rate: 190, r: 0.0125, v: 1.3, up: 0.35, wide: 0.17, deep: 0.3, beat: 0, duty: 1, spin: 0, units: 1.2, corn: 0.03, col: BROWNS };
const HANDS = {
  trike: { ...JET, secs: 0.6, rate: 250, r: 0.0155, v: 1.35, up: 0.55, wide: 0.3, deep: 0.55, spin: 0.55, units: 2.4, col: [lin(92, 50, 34), lin(76, 40, 30), lin(116, 66, 38)] },        // the hippo: a heavy gush, and the tail deals it out
  fox: { ...JET, secs: 0.7, rate: 80, r: 0.0215, v: 1.12, up: 0.42, wide: 0.24, beat: 7, duty: 0.55, units: 1.6, corn: 0.05, col: [lin(104, 62, 34), lin(88, 50, 28)] },                      // the wombat: thick gobs
  raccoon: { ...JET, secs: 0.16, rate: 330, r: 0.0098, v: 1.75, up: 0.25, wide: 0.1, units: 0.7, corn: 0, col: [lin(126, 84, 40), lin(150, 108, 56), lin(112, 72, 36), lin(138, 94, 48), lin(196, 176, 134)] },                // the bird: one quick squirt, a bit of white in it
  hedgehog: { ...JET, secs: 0.75, rate: 105, r: 0.0092, v: 1.25, up: 0.7, wide: 0.34, deep: 0.5, beat: 13, duty: 0.35, units: 0.9, corn: 0, col: [lin(96, 58, 30), lin(120, 76, 38)] },   // the rabbit: a rattle of drops
  bear: { ...JET, secs: 0.85, rate: 260, r: 0.0185, v: 1.2, up: 0.3, wide: 0.12, units: 3, corn: 0.045, col: [lin(108, 66, 32), lin(128, 82, 38), lin(90, 54, 28)] },                       // the elephant: a fire hose
  frog: { ...JET, secs: 0.28, rate: 330, r: 0.0098, v: 2.1, up: 0.3, wide: 0.05, deep: 0.12, units: 1, col: [lin(120, 78, 38), lin(98, 60, 32)] },                                         // the penguin: famously far
  owl: { ...JET, secs: 0.8, rate: 250, r: 0.0082, v: 1.95, up: 0.42, wide: 0.035, deep: 0.1, units: 1.2, col: [lin(116, 88, 38), lin(98, 72, 34)] },                                       // the goose: a long thin jet
  trex: { ...JET, secs: 0.6, rate: 190, r: 0.011, v: 1.35, up: 0.5, wide: 0.07, spin: 0.35, col: [lin(110, 64, 40), lin(134, 80, 48)] },
  witch: { ...JET, secs: 0.6, rate: 230, r: 0.0092, v: 1.0, up: 0.8, wide: 0.42, deep: 0.5, corn: 0, col: [lin(150, 106, 64), lin(172, 130, 84), lin(120, 78, 44)] },                       // froth
  bat: { ...JET, secs: 0.45, rate: 200, r: 0.0125, v: 1.65, up: 1.05, wide: 0.2, deep: 0.4, beat: 6, duty: 0.6, units: 1.4, corn: 0.05 },                                                 // the monkey throws it up in the air
  snail: { ...JET, secs: 0.24, rate: 320, r: 0.0115, v: 1.35, up: 0.4, wide: 0.42, deep: 0.45, corn: 0.06, col: [lin(142, 98, 40), lin(118, 76, 34)] },                                   // the duck: spreads it well
  moose: { ...JET, secs: 0.95, rate: 210, r: 0.0175, v: 0.85, up: 0.2, wide: 0.3, units: 2.6, corn: 0.04, col: [lin(96, 68, 32), lin(82, 56, 28), lin(112, 82, 38)] },                    // the cow: a slow, wide pat
  cat: { ...JET, secs: 0.7, rate: 210, r: 0.0098, v: 1.05, up: 0.6, wide: 0.7, deep: 0.6, corn: 0.02 },                                                                                  // the sponge leaks at every hole
};
export const handOf = (character) => HANDS[character] ?? JET;

// ---------- the shaders ----------
const HEAD = '#version 300 es\nprecision highp float; precision highp sampler2D;\n';
const NOISE = `float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f*=f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+1.),f.x),f.y); }`;
const TRI = `void main(){ gl_Position=vec4(vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.),0.,1.); }`;
// a: x y (0..1, down), half sizes; b: direction of the long axis; c: colour, weight
const BLOB_VS = `layout(location=0) in vec4 a; layout(location=1) in vec2 b; layout(location=2) in vec4 c; uniform vec2 uAsp; out vec2 q; flat out vec4 v;
void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; v=c; vec2 l=q*a.zw,p=a.xy+vec2(b.x*l.x-b.y*l.y,b.y*l.x+b.x*l.y)*uAsp; gl_Position=vec4(p*2.-1.,0.,1.); }`;
const BLOB_FS = `in vec2 q; flat in vec4 v; out vec4 o; void main(){ float d=1.-dot(q,q); if(d<=0.)discard; float w=d*d*v.a; o=vec4(v.rgb*w,w); }`;
// the mop: what it goes over is gone, but for a few streaks
const WIPE_FS = `in vec2 q; flat in vec4 v; out vec4 o; ${NOISE}
void main(){ float s=vn(vec2(gl_FragCoord.x*.02,gl_FragCoord.y*.45)); o=vec4(0.,0.,0.,mix(1.,.955,smoothstep(.72,.95,s))*v.a); }`;
// One step of slumping and running. uE: back edge of the floor, front edge, width of a curtain; uK: evaporation.
const RUN_FS = `uniform sampler2D T; uniform vec4 uE; uniform vec2 uN; out vec4 o; ${NOISE}
bool wall(ivec2 p){ vec2 u=(vec2(p)+.5)/uN; return u.y<uE.x||u.y>uE.y||u.x<uE.z||u.x>1.-uE.z; }
vec4 at(ivec2 p){ return texelFetch(T,clamp(p,ivec2(0),ivec2(uN)-1),0); }
// what runs down out of a place on the wall: more the thicker it is, in some lanes sooner than in others, and it leaves a film
float down(ivec2 p,float w){ if(p.y<0)return 0.; if(!wall(p))return max(w-1.5,0.)*.035; float n=vn(vec2(float(p.x)*.21,float(p.y)*.012)); return max(w-(.60-.62*n),0.)*clamp(.07+.5*w*n*n,0.,.62); }
// (a thin edge does not flow: that is what keeps a rounded lip on a puddle)
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 c=at(p),s=c; float w=c.a; bool wl=wall(p); vec4 cn=c/max(w,1e-4);
  int hop=wl?2:1; s-=cn*down(p,w);
  for(int i=1;i<=2;i++){ ivec2 q=p-ivec2(0,i); bool from=wall(q); if((from?2:1)!=i||q.y<0)continue; vec4 u=at(q); s+=u/max(u.a,1e-4)*down(q,u.a); }
  if(!wl){ for(int i=0;i<4;i++){ ivec2 e=i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1),q=p+e; if(wall(q))continue; vec4 u=at(q); float d=u.a-w,y=i<2?.07:.2,k=i<2?.21:.09,f=sign(d)*max(abs(d)-y,0.)*k*smoothstep(.62,1.25,d>0.?u.a:w); s+=(f>0.?u/max(u.a,1e-4):cn)*f; } }
  o=max(s*uE.w,vec4(0.)); if(o.a<.004)o=vec4(0.); }`;
// The skin, lit. A pixel of the picture -> a place in the field (uX, uY, uO), which is uN texels big.
// uP: how far a heap stands up from the floor; how high the skin is, texels; what a pixel is in texels; flight (1) or landed (0). uW: wobble.
const SKIN_FS = `uniform sampler2D T; uniform vec4 uM,uP,uE; uniform vec2 uO,uN,uH; uniform vec3 uW; out vec4 o; ${NOISE}
const float LV=.30;
vec4 tl(vec2 u){ return textureLod(T,u,0.); }
#if CUBIC
vec4 tc(vec2 u){ vec2 p=u*uN,c=floor(p-.5)+.5,f=p-c,h=1.-f,v0=h*h*h/6.,v1=2./3.-f*f*(1.-.5*f),v3=f*f*f/6.,g1=1.-v0-v1,g0=v0+v1; vec2 a=(c-1.+v1/g0)/uN,b=(c+1.+v3/g1)/uN; return mix(mix(tl(a),tl(vec2(b.x,a.y)),g1.x),mix(tl(vec2(a.x,b.y)),tl(b),g1.x),g1.y); }
#else
#define tc tl
#endif
float skin(float w){ float x=max(w-LV,0.),t=x/(x+.36); return .80*sqrt(t*(2.-t))+.30*sqrt(x); }
float rise(float w){ float x=max(w-LV,0.); x*=x; return 1.45*x/(x+3.5); }                    // how far it stands up: a drop lies flat, a pool rises
void main(){ vec2 px=vec2(gl_FragCoord.x,gl_FragCoord.y)-uH; vec2 u=uO+uM.xy*px.x+uM.zw*px.y,q=u; o=vec4(0.); bool fly=uP.w>.5,ground=!fly&&u.y>uE.x-uP.x*1.5&&u.y<uE.y&&u.x>uE.z&&u.x<1.-uE.z;
  // a heap stands up from the floor: what is seen here is the first thing in front (further down) that is high enough to reach up to it
  if(ground){ float l=uP.x*uW.y,t=l*1.5,dt=t/float(STEPS),lo=t,hi=-1.,sx=uW.x*sin(u.x*23.+uW.z);
#define RISE(t) ((u.y+(t)>uE.y?0.:u.y+(t)<uE.x?-1.:rise(tl(vec2(u.x-sx*(t),u.y+(t))).a)*l)-(t))
    for(int i=0;i<=STEPS;i++){ if(RISE(t)>=0.){ hi=t; break; } lo=t; t=max(t-dt,0.); }
    if(hi>=0.){ for(int i=0;i<4;i++){ float m=(lo+hi)*.5; if(RISE(m)>=0.)hi=m; else lo=m; } q=vec2(u.x-sx*hi,u.y+hi); } }
  vec4 near=tl(q),sh=tl(u-vec2(3.2,fly?6.:3.6)/uN); if(max(near.a,sh.a)<.02)return;
  vec4 c=tc(q); vec2 e=1.1/uN; float w=c.a,r=tc(q+vec2(e.x,0.)).a,l=tc(q-vec2(e.x,0.)).a,d=tc(q+vec2(0.,e.y)).a,t=tc(q-vec2(0.,e.y)).a;
  vec2 gw=vec2(r-l,d-t)/2.2; float edge=max(length(gw)*uP.z,.012),k=smoothstep(LV-edge,LV+edge,w);
  float shade=fly?0.:smoothstep(.10,1.0,sh.a)*.42+smoothstep(.03,.3,near.a)*.16;                                    // its shadow: soft, down to the right
  if(k<=0.){ o=vec4(vec3(.05,.015,.02)*shade,shade); return; }
  vec2 g=vec2(skin(r)-skin(l),skin(d)-skin(t))/2.2*uP.y; if(ground)g.y*=1.35; g+=(vec2(vn(q*uN*.11),vn(q*uN*.11+37.))-.5)*(fly?.42:.16)*smoothstep(.3,1.6,w); g/=1.+length(g)*.28;
  vec3 N=normalize(vec3(-g,1.)),al=c.rgb/max(w,1e-3),L=normalize(vec3(-.46,-.66,.70)),H=normalize(L+vec3(0.,0.,1.));
  float nl=dot(N,L),dif=max((nl+.38)/1.38,0.),nh=max(dot(N,H),0.),thin=1.-smoothstep(LV,1.1,w),fr=pow(1.-N.z,3.);
  al*=mix(1.05,.70,smoothstep(.5,2.6,w));
  vec3 col=al*(vec3(.30,.24,.30)*(.8-.35*N.y)+vec3(1.32,1.22,1.08)*dif)+al*al*vec3(1.6,.9,.5)*thin*.7;
  col+=vec3(1.,.95,.86)*(pow(nh,110.)*.95+pow(nh,18.)*.17)*smoothstep(-.02,.15,nl)+mix(vec3(.55,.26,.42),vec3(.62,.72,.80),clamp(.5-N.y*.8,0.,1.))*fr*.42;
  col*=1.-.38*smoothstep(.25,1.,N.y);
  col=pow(clamp(col,0.,1.),vec3(1./2.2)); float A=k+shade*(1.-k); o=vec4(col*k+vec3(.05,.015,.02)*shade*(1.-k),A); }`;
// a yellow bit: an egg of its own, wet
const CORN_VS = `layout(location=0) in vec4 a; layout(location=1) in vec2 b; layout(location=2) in vec4 c; out vec2 q; flat out vec2 r; uniform vec2 uAsp;
void main(){ q=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*1.15; r=b; vec2 l=q*a.zw,p=a.xy+vec2(b.x*l.x-b.y*l.y,b.y*l.x+b.x*l.y); gl_Position=vec4(p/uAsp*2.-1.,0.,1.); }`;
const CORN_FS = `in vec2 q; flat in vec2 r; out vec4 o;
void main(){ float d=dot(q,q),a=1.-smoothstep(.86,1.12,d); if(a<=0.)discard; vec3 N=vec3(q,sqrt(max(1.-d,0.))); N.xy=vec2(r.x*N.x-r.y*N.y,r.y*N.x+r.x*N.y); vec3 L=normalize(vec3(-.46,-.66,.70)); float n=max((dot(N,L)+.35)/1.35,0.),s=pow(max(dot(N,normalize(L+vec3(0,0,1))),0.),50.);
  vec3 c=vec3(.93,.52,.05)*(.25+.95*n)+vec3(.3,.12,.0)*(1.-N.z)*.4+s*.7; o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2))*a,a); }`;

export function createGoo({ geo, cfg = () => ({}), reduced = () => false }) {
  // ---------- particles ----------
  const X = new Float32Array(MAX), D = new Float32Array(MAX), H = new Float32Array(MAX), VX = new Float32Array(MAX), VD = new Float32Array(MAX), VH = new Float32Array(MAX), R = new Float32Array(MAX), U = new Float32Array(MAX), AGE = new Float32Array(MAX), RGB = new Float32Array(MAX * 3);
  const KIND = new Uint8Array(MAX), ROW = new Uint8Array(MAX);                 // KIND: 0 spray, 1 a drop thrown up by another, 2 a yellow bit, 3 pushed along by the mop
  let n = 0;
  const jets = [];                                                              // what is coming out just now
  const ledger = new Float32Array(COLS), deep = new Float32Array(COLS);         // how much lies in each column of the stage (units), and about where in depth
  const corn = new Float32Array(CORN * 4); let corns = 0, cornAt = 0;           // yellow bits that lie: x y turn size
  const stamps = new Float32Array(STAMPS * 10); let nStamp = 0;
  const wipes = new Float32Array(10); let wiping = false;
  const count = { sprays: 0, blobs: 0, landed: 0, live: 0, most: 0, units: 0, mopped: 0, runs: 0, simMs: 0, gpuJs: 0 };
  let dirty = null, unrest = 0, held = null, wob = 0, wobV = 0, sq = 0, sqV = 0, wobT = 0, carried = 0, fading = 1;
  const q = () => cfg().goo ?? { live: 520, bed: 288, res: 0.7, px: 0.7e6, div: 3, run: 20 };
  const wideOf = () => geo.set.w / Math.max(1, geo.set.h);
  const back = () => (geo.floorY - geo.set.y) / geo.set.h, front = () => 1 - geo.ah / geo.set.h, side = () => (geo.cw * 0.86) / geo.set.w, top = () => (geo.vd * 1.1) / geo.set.h;

  function add(x, d, h, vx, vd, vh, r, kind, row, col, u) {
    if (n >= Math.min(MAX, q().live)) return false;
    const i = n++;
    X[i] = x; D[i] = d; H[i] = h; VX[i] = vx; VD[i] = vd; VH[i] = vh; R[i] = r; KIND[i] = kind; ROW[i] = row; U[i] = u; AGE[i] = 0;
    const s = 0.86 + Math.random() * 0.3; RGB[i * 3] = col[0] * s; RGB[i * 3 + 1] = col[1] * s; RGB[i * 3 + 2] = col[2] * s;
    count.blobs++;
    return true;
  }
  function drop(i) {                                                            // the last one takes its place
    const j = --n; if (i === j) return;
    for (const a of [X, D, H, VX, VD, VH, R, U, AGE, KIND, ROW]) a[i] = a[j];
    RGB[i * 3] = RGB[j * 3]; RGB[i * 3 + 1] = RGB[j * 3 + 1]; RGB[i * 3 + 2] = RGB[j * 3 + 2];
  }
  function stamp(x, y, rx, ry, cx, sx, i, w) {
    if (nStamp >= STAMPS) return;
    const k = nStamp++ * 10;
    stamps[k] = x; stamps[k + 1] = y; stamps[k + 2] = rx; stamps[k + 3] = ry; stamps[k + 4] = cx; stamps[k + 5] = sx; stamps[k + 6] = RGB[i * 3]; stamps[k + 7] = RGB[i * 3 + 1]; stamps[k + 8] = RGB[i * 3 + 2]; stamps[k + 9] = w;
    touch(x, y, rx);
  }
  function touch(x, y, r) {
    const a = r / wideOf() + 0.03;
    if (!dirty) dirty = { x0: x - a, y0: y - r - 0.03, x1: x + a, y1: y + r + 0.03 };
    else { dirty.x0 = Math.min(dirty.x0, x - a); dirty.x1 = Math.max(dirty.x1, x + a); dirty.y0 = Math.min(dirty.y0, y - r - 0.03); dirty.y1 = Math.max(dirty.y1, y + r + 0.03); }
    unrest = 7;
    if (!held) held = { ...dirty }; else { held.x0 = Math.min(held.x0, dirty.x0); held.x1 = Math.max(held.x1, dirty.x1); held.y0 = Math.min(held.y0, dirty.y0); held.y1 = Math.max(held.y1, dirty.y1); }
  }
  function lay(i, x, y, u) { const c = clamp(Math.floor(x * COLS), 0, COLS - 1); ledger[c] += u; deep[c] += (y - deep[c]) * 0.2; count.units += u; count.landed++; void i; }

  /** It comes out: from(): { x, y, d, dir, toUs } in fractions of the set, asked again on every frame while it lasts. */
  function spray({ from, row, character = '', tall = 0.38, force = 1, late = 0 }) {
    const hand = handOf(character), k = reduced() ? 0.6 : 1, size = Math.pow(tall / 0.38, 0.6);
    // a full stage takes less: it is a mess, not a wall
    const full = clamp(1.25 - total() / 90, 0.45, 1);
    jets.push({ hand, from, row, t: -late, secs: hand.secs * (0.7 + 0.3 * force) * k, force, size, owed: 0, seed: rand(6.28), unit: 0, full, last: null, drips: 2 + Math.floor(rand(3)), dripAt: hand.secs + rand(0.12, 0.3) });
    const j = jets[jets.length - 1];
    j.more = clamp(force, 1, 1.7);                                              // the finale: not only harder, there is more of it
    j.unit = (hand.units * force) / Math.max(4, hand.rate * j.more * hand.duty * j.secs);
    count.sprays++;
    return j;
  }
  // The pressure along a visit: a cough, the full force, a tail.
  const press = (u) => (u < 0.08 ? 0.45 + u * 6 : u < 0.62 ? 1 : Math.max(0.12, 1 - (u - 0.62) * 2.3));
  function emit(j, dt) {
    const o = j.from(), h = j.hand, W = wideOf();
    if (!o) return false;
    j.last ??= { x: o.x, y: o.y };
    const t0 = j.t; j.t += dt;
    if (j.t > j.secs) {                                                         // and the last drops
      if (j.t > j.dripAt && j.drips > 0) { j.drips--; j.dripAt = j.t + rand(0.1, 0.32); add(o.x, o.d, o.d - o.y, (o.dir * rand(0.02, 0.12)) / W, rand(-0.02, 0.04), 0, h.r * j.size * rand(0.7, 1), 0, j.row, h.col[0], j.unit); }
      return j.drips > 0;
    }
    if (j.t <= 0) return true;
    const crowd = clamp((q().live - n) / (q().live * 0.5), 0.3, 1);             // nearly full: fewer and fatter
    const u = clamp(j.t / j.secs, 0, 1), gush = h.beat ? ((j.t * h.beat) % 1 < h.duty ? 1 : 0) : 1, p = press(u) * (h.beat ? 1 : 0.86 + 0.14 * Math.sin(j.t * 47 + j.seed));
    const share = crowd * (q().live < 300 ? 0.62 : q().live < 600 ? 0.8 : 1);
    j.owed += gush * h.rate * j.more * j.full * share * dt * (0.55 + 0.45 * p);
    const grow = Math.pow(1 / share, 0.42), swing = h.spin ? Math.sin(j.t * 26 + j.seed) * h.spin : 0, m = Math.floor(j.owed);
    j.owed -= m;
    for (let i = 0; i < m; i++) {
      const f = (i + Math.random()) / m, ago = (1 - f) * dt, a = h.up + swing + (rand() + rand() - 1) * h.wide, v = h.v * j.size * (0.72 + 0.28 * j.force) * p * (h.v < 1.1 ? rand(0.55, 1.35) : rand(0.8, 1.12)) * (reduced() ? 0.75 : 1), c = Math.cos(a) * v, yaw = (rand() + rand() - 1) * h.deep;
      const vx = (o.dir * c * (o.toUs ? 0.55 : Math.cos(yaw))) / W, vd = o.toUs ? c * 0.34 : c * Math.sin(yaw) * 0.42 - (j.row ? 0.03 : 0.07), vh = Math.sin(a) * v - G * ago;
      const x = j.last.x + (o.x - j.last.x) * f, y = j.last.y + (o.y - j.last.y) * f, yellow = Math.random() < h.corn * 0.5;
      add(x + vx * ago, o.d + vd * ago, Math.max(0.004, o.d - y + (Math.sin(a) * v) * ago), vx, vd, vh, h.r * j.size * grow * (0.62 + Math.random() * 0.7) * (yellow ? 0.5 : 1), yellow ? 2 : 0, j.row, h.col[Math.floor(Math.random() * h.col.length)], j.unit / share);
    }
    void t0;
    j.last.x = o.x; j.last.y = o.y;
    return true;
  }

  function tick(dt) {
    const t0 = performance.now(), W = wideOf(), b = back(), f = front(), s = side(), roof = top();
    let l0 = 0, l1 = 0; for (const a of geo.actors.values()) { const y = (a.feet - geo.set.y) / geo.set.h; if (a.row) l1 = Math.max(l1, y); else l0 = Math.max(l0, y); }
    l0 ||= l1; l1 ||= l0;
    for (let i = jets.length - 1; i >= 0; i--) if (!emit(jets[i], dt)) jets.splice(i, 1);
    for (let i = n - 1; i >= 0; i--) {
      if (KIND[i] === 3) continue;
      AGE[i] += dt; VH[i] -= G * dt; X[i] += VX[i] * dt; D[i] += VD[i] * dt; H[i] += VH[i] * dt;
      if (X[i] < -0.05 || X[i] > 1.05) { drop(i); continue; }
      if (AGE[i] > 0.06) ROW[i] = D[i] < l1 - 0.004 ? 2 : D[i] < l0 - 0.004 ? 1 : 0;      // who stands in front of it is a matter of how deep it flies, not of whose it is
      const x = X[i], r = R[i], y = D[i] - H[i], reach = s * (0.12 + 0.95 * ((r * 7919) % 1)), curtain = (x < reach || x > 1 - reach) && y > roof, hitWall = D[i] <= b && H[i] > 0;
      if (KIND[i] === 2) {
        if (H[i] <= 0 || curtain || hitWall) { const k = (cornAt++ % CORN) * 4; corn[k] = clamp(x, s, 1 - s); corn[k + 1] = clamp(hitWall || curtain ? Math.max(y, b + 0.02) : D[i], b + 0.02, f); corn[k + 2] = rand(6.28); corn[k + 3] = r; corns = Math.min(CORN, corns + 1); lay(i, x, D[i], U[i]); drop(i); }
        continue;
      }
      if (curtain || hitWall) {                                                 // it sticks, and runs
        if (y > roof) { stamp(x, Math.min(y, 0.99), r * rand(1.6, 2.6), r * rand(1.6, 2.6), 1, 0, i, rand(0.5, 0.85)); lay(i, x, b + 0.03, U[i] * 0.5); }
        drop(i); continue;
      }
      if (H[i] > 0) { if (D[i] > f) { D[i] = f; VD[i] = 0; } continue; }
      // the floor: a flat splash along the way it came, and a few drops up again
      const hard = -VH[i], run = Math.abs(VX[i] * W), rx = r * (1.9 + Math.min(1.5, run * 0.7 + hard * 0.25)) * rand(0.85, 1.2), over = D[i] > f - 0.006;
      stamp(x, over ? f + rand(0.004, 0.012) : D[i], rx, over ? r * 2 : rx * rand(0.36, 0.5), 1, 0, i, KIND[i] ? 0.7 : 1.15);
      lay(i, x, D[i], U[i]);
      if (!KIND[i] && hard > 0.8 && r > 0.006 && Math.random() < 0.5 * (q().live - n) / q().live) {
        const m = Math.random() < 0.35 ? 2 : 1, vx = VX[i], vd = VD[i], d = D[i], row = ROW[i], c0 = [RGB[i * 3], RGB[i * 3 + 1], RGB[i * 3 + 2]];
        for (let k = 0; k < m; k++) add(x, d, 0.004, vx * 0.45 + rand(-0.32, 0.32) / W, vd * 0.4 + rand(-0.13, 0.13), rand(0.22, 0.5) * hard, r * rand(0.34, 0.6), 1, row, c0, 0);
      }
      drop(i);
    }
    // the kick goes through it like through a jelly
    wobT += dt * 9; wobV += (-210 * wob - 5.5 * wobV) * dt; wob += wobV * dt; sqV += (-300 * sq - 9 * sqV) * dt; sq += sqV * dt;
    if (unrest > 0) unrest -= dt;
    count.live = n; count.most = Math.max(count.most, n);
    count.simMs += performance.now() - t0;
  }
  function thump(strength = 1) { if (!held) return; sqV += -7 * strength; wobV += (chance(0.5) ? 1 : -1) * 5 * strength; }

  // ---------- the mop ----------
  // It went from a to b (fractions of the width). What lay there goes along in front of it.
  function wipe(a, bx, dir) {
    if (!held) return;
    const lo = Math.min(a, bx), hi = Math.max(a, bx), b = back(), f = front();
    if (wiping) { const l = Math.min(lo, wipes[0] - wipes[2]), h = Math.max(hi, wipes[0] + wipes[2]); wipes[0] = (l + h) / 2; wipes[2] = (h - l) / 2; }
    else { wipes[0] = (lo + hi) / 2; wipes[2] = (hi - lo) / 2 + 0.002; }
    wipes[1] = (b + f) / 2 + 0.004; wipes[3] = (f - b) / 2 - 0.004; wipes[4] = 1; wipes[5] = 0; wipes[9] = 1; wiping = true;
    for (let c = Math.max(0, Math.ceil(lo * COLS - 0.5)); c < COLS && (c + 0.5) / COLS <= hi; c++) if (ledger[c] > 0.02) { const g = ledger[c] * 0.95; ledger[c] -= g; carried += g; count.mopped += g; }
    for (let i = corns - 1; i >= 0; i--) if (corn[i * 4] > lo && corn[i * 4] < hi) { corns--; for (let k = 0; k < 4; k++) corn[i * 4 + k] = corn[corns * 4 + k]; cornAt = corns; }
    // the wave in front of it
    let have = 0; for (let i = 0; i < n; i++) if (KIND[i] === 3) have++;
    const want = Math.min(46, Math.round(carried * 2.6)), c0 = BROWNS[have % BROWNS.length];
    if (have < want && have < 46) { const u = rand(); if (add(bx, b + (f - b) * (0.12 + 0.84 * u), 0.006, 0, 0, 0, rand(0.016, 0.026), 3, u > 0.55 ? 0 : 1, c0, 0)) { VX[n - 1] = rand(0.006, 0.02 + Math.min(0.05, carried * 0.0016)); VH[n - 1] = rand(6.28); } }
    for (let i = n - 1; i >= 0; i--) if (KIND[i] === 3) { AGE[i] += 0.017; X[i] = bx + dir * VX[i]; H[i] = 0.007 + 0.006 * Math.sin(AGE[i] * 9 + VH[i]); if (X[i] < -0.05 || X[i] > 1.05) drop(i); }
  }
  function mopGone() { carried = 0; for (let i = n - 1; i >= 0; i--) if (KIND[i] === 3) drop(i); }

  // ---------- WebGL ----------
  let canvas = null, gl = null, G2 = null, ok = false, bed = null, air = null, shot = null, bmp = null, tex = null, moan = 0;
  const bands = [];                                                             // { row (-1 landed; 2, 1, 0: see put), sx, sy, sw, sh, dx, dy, dw, dh }
  const MAXI = STAMPS, inst = new Float32Array(MAXI * 10);
  function program(vs, fs) {
    const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, HEAD + src); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p); return { p, sh, u: null };
  }
  function use(P) {
    if (!P.u) {
      if (!gl.getProgramParameter(P.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('[goo] ' + P.sh.map((s) => gl.getShaderInfoLog(s)).join('') + gl.getProgramInfoLog(P.p));
      P.u = {}; for (let i = 0, m = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS) || 0; i < m; i++) { const k = gl.getActiveUniform(P.p, i).name; P.u[k] = gl.getUniformLocation(P.p, k); }
    }
    gl.useProgram(P.p); return P.u;
  }
  function target(w, h) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error('[goo] cannot draw into this texture');
    gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { t, f, w, h };
  }
  const free = (r) => { if (r) { gl.deleteTexture(r.t); gl.deleteFramebuffer(r.f); } };
  const floats = () => gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');      // (to be asked for again after the context was lost)
  function build() {
    if (!floats()) throw new Error('[goo] no float textures');
    G2 = { blob: program(BLOB_VS, BLOB_FS), wipe: program(BLOB_VS, WIPE_FS), run: program(TRI, RUN_FS), skin: program(TRI, '#define CUBIC 1\n#define STEPS 7\n' + SKIN_FS), fast: program(TRI, '#define CUBIC 0\n#define STEPS 4\n' + SKIN_FS), corn: program(CORN_VS, CORN_FS), vao: gl.createVertexArray(), none: gl.createVertexArray(), buf: gl.createBuffer() };
    gl.bindVertexArray(G2.vao); gl.bindBuffer(gl.ARRAY_BUFFER, G2.buf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
    [[4, 0], [2, 16], [4, 24]].forEach(([m, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, m, gl.FLOAT, false, 40, at); gl.vertexAttribDivisor(i, 1); });
    for (const e of [gl.DEPTH_TEST, gl.CULL_FACE, gl.DITHER]) gl.disable(e);
    bed = air = null;
  }
  function open() {
    if (typeof document === 'undefined') return;
    const attrs = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false };
    try {
      if (typeof OffscreenCanvas !== 'undefined' && OffscreenCanvas.prototype.transferToImageBitmap) { canvas = new OffscreenCanvas(64, 64); gl = canvas.getContext('webgl2', attrs); }
      if (!gl) { canvas = document.createElement('canvas'); gl = canvas.getContext('webgl2', attrs); }
      if (!gl || !floats()) { gl = null; return; }
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ok = false; clear(); G2 = bed = air = null; });
      canvas.addEventListener('webglcontextrestored', () => { try { build(); moan = 0; ok = true; } catch (err) { console.error(err); } });
      build(); ok = true;
    } catch (err) { console.error('[goo]', err); ok = false; }
  }
  open();

  function draw(P, data, m, asp) {
    const u = use(P); if (u.uAsp) gl.uniform2f(u.uAsp, asp[0], asp[1]);
    gl.bindVertexArray(G2.vao); gl.bindBuffer(gl.ARRAY_BUFFER, G2.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, m * 10); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m);
  }
  const ASP = [1, 1];
  let runAt = 0;
  // Stamps, the mop, slumping: everything that changes what lies there.
  function settle(dt) {
    const W = wideOf(), bh = q().bed, bw = Math.min(1024, Math.round((bh * W) / 8) * 8);
    if (!bed || bed.h !== bh || Math.abs(bed.w / bed.h - bw / bh) > 0.05) {                     // another shape of stage, or another quality: what lies there comes along
      const old = bed; bed = { a: target(bw, bh), b: target(bw, bh), w: bw, h: bh };
      if (old) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, old.a.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, bed.a.f); gl.blitFramebuffer(0, 0, old.w, old.h, 0, 0, bw, bh, gl.COLOR_BUFFER_BIT, gl.LINEAR); free(old.a); free(old.b); unrest = Math.max(unrest, 1); }
    }
    const view = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, bed.a.f); gl.viewport(0, 0, bed.w, bed.h); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); };
    if (wiping) { view(); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); ASP[0] = 1; ASP[1] = 1; draw(G2.wipe, wipes, 1, ASP); wiping = false; unrest = Math.max(unrest, 1.5); }
    if (nStamp) { view(); gl.blendFunc(gl.ONE, gl.ONE); ASP[0] = 1 / W; ASP[1] = 1; draw(G2.blob, stamps, nStamp, ASP); nStamp = 0; }
    runAt = Math.min(runAt + dt * q().run, 2);
    if ((unrest <= 0 && fading === 1) || !dirty) { if (unrest <= 0) dirty = null; return; }
    if (runAt < 1) return;
    gl.disable(gl.BLEND); gl.bindVertexArray(G2.none); gl.activeTexture(gl.TEXTURE0);
    const u = use(G2.run); gl.uniform4f(u.uE, back(), front(), side(), fading); gl.uniform2f(u.uN, bed.w, bed.h); gl.uniform1i(u.T, 0);
    // it moves on by a texel or two a step: the part that is alive grows with it
    dirty.x0 -= 1 / bed.w; dirty.x1 += 1 / bed.w; dirty.y1 += 2.5 / bed.h; dirty.y0 -= 1 / bed.h;
    if (held) { held.x0 = Math.min(held.x0, dirty.x0); held.x1 = Math.max(held.x1, dirty.x1); held.y1 = Math.min(1, Math.max(held.y1, dirty.y1)); }
    const x0 = clamp(Math.floor(dirty.x0 * bed.w), 0, bed.w), y0 = clamp(Math.floor(dirty.y0 * bed.h), 0, bed.h), x1 = clamp(Math.ceil(dirty.x1 * bed.w), 0, bed.w), y1 = clamp(Math.ceil(dirty.y1 * bed.h), 0, bed.h);
    while (runAt >= 1) {
      runAt--;
      if (x1 <= x0 || y1 <= y0) continue;
      gl.bindFramebuffer(gl.FRAMEBUFFER, bed.b.f); gl.viewport(0, 0, bed.w, bed.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, x1 - x0, y1 - y0); gl.bindTexture(gl.TEXTURE_2D, bed.a.t); gl.drawArrays(gl.TRIANGLES, 0, 3);
      // back into the first one (only the part that moved), so both stay whole
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, bed.b.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, bed.a.f); gl.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      count.runs++;
    }
    gl.disable(gl.SCISSOR_TEST);
  }

  // world CSS px -> canvas px, as the stage's camera has it: x' = m.a x + m.c y + m.e ...
  let M = null;
  const box = { x0: 0, y0: 0, x1: 0, y1: 0 };
  const grow = (x, y, r) => { if (x - r < box.x0) box.x0 = x - r; if (y - r < box.y0) box.y0 = y - r; if (x + r > box.x1) box.x1 = x + r; if (y + r > box.y1) box.y1 = y + r; };
  const empty = () => { box.x0 = box.y0 = 1e9; box.x1 = box.y1 = -1e9; };
  const cut = (cw, ch) => { box.x0 = Math.max(0, Math.floor(box.x0)); box.y0 = Math.max(0, Math.floor(box.y0)); box.x1 = Math.min(cw, Math.ceil(box.x1)); box.y1 = Math.min(ch, Math.ceil(box.y1)); return box.x1 - box.x0 > 1 && box.y1 - box.y0 > 1; };

  let was = [], last = [];                                                       // the last picture's lanes, and where the camera was
  /** Make this frame's picture. m: the stage canvas's transform for world coordinates; cw, ch: its size. */
  function frame(m, cw, ch, dt) {
    bands.length = 0;
    if (!ok || (!n && !held && !nStamp)) return;
    // nothing has moved, neither the liquid nor the camera: the last picture will do (the board's stage, where a puddle lies for a while)
    const same = shot && !nStamp && !wiping && !dirty && !api.moving() && was.length && [m.a, m.b, m.c, m.d, m.e, m.f, cw, ch].every((v, i) => v === last[i]);
    if (same) { bands.push(...was); return; }
    const t0 = performance.now();
    try { picture(m, cw, ch, dt); } catch (err) { const lost = gl.isContextLost(); if (!lost && moan++ < 3) console.error('[goo]', err); if (lost || moan > 2) { ok = false; clear(); } bands.length = 0; }
    was = bands.slice(); [m.a, m.b, m.c, m.d, m.e, m.f, cw, ch].forEach((v, i) => { last[i] = v; });
    count.gpuJs += performance.now() - t0;
  }
  function picture(m, cw, ch, dt) {
    M = m;
    const { set } = geo, zoom = Math.hypot(m.a, m.b), S = set.h * zoom;
    settle(dt);
    // which parts of the canvas there is anything on
    if (held) {
      empty();
      for (let i = 0; i < 4; i++) { const x = set.x + clamp(i & 1 ? held.x1 : held.x0, 0, 1) * set.w, y = set.y + clamp(i > 1 ? held.y1 : held.y0 - 0.06, 0, 1) * set.h; grow(m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f, 2); }
      if (cut(cw, ch)) bands.push({ row: -1, dx: box.x0, dy: box.y0, dw: box.x1 - box.x0, dh: box.y1 - box.y0 });
    }
    for (let row = 2; row >= 0; row--) {
      empty(); let any = 0;
      for (let i = 0; i < n; i++) { if (ROW[i] !== row) continue; any++; const x = set.x + X[i] * set.w, y = set.y + (D[i] - H[i]) * set.h; grow(m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f, R[i] * S * 4 + 3); }
      if (any && cut(cw, ch)) bands.push({ row, dx: box.x0, dy: box.y0, dw: box.x1 - box.x0, dh: box.y1 - box.y0 });
    }
    if (!bands.length) return;
    // one under the other on our canvas
    const res = Math.min(q().res, Math.sqrt(q().px / (cw * ch))), OW = Math.max(8, Math.ceil(cw * res)), OH = Math.max(8, Math.ceil(ch * res * 1.5));
    if (canvas.width !== OW || canvas.height !== OH) { canvas.width = OW; canvas.height = OH; }
    let sum = 0; for (const b of bands) sum += b.dh;
    const k = Math.min(res, (OH - bands.length * 2) / sum);
    let at = 0; for (const b of bands) { b.sx = 0; b.sy = at; b.sw = Math.max(1, Math.floor(b.dw * k)); b.sh = Math.max(1, Math.floor(b.dh * k)); at += b.sh + 1; }
    const div = q().div, fw = Math.ceil(cw / div / 8) * 8, fh = Math.ceil(ch / div / 8) * 8;
    if (!air || air.w !== fw || air.h !== fh) { free(air); air = target(fw, fh); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const inv = 1 / (m.a * m.d - m.b * m.c);
    for (const b of bands) {
      if (b.row < 0) skin(b, bed.a.t, bed.w, bed.h, k, inv, S);
      else { field(b.row, fw, fh, div, S); skin(b, air.t, fw, fh, k, 0, S / div); }
      kernels(b, k, S);
    }
    bmp?.close?.();
    bmp = canvas.transferToImageBitmap ? canvas.transferToImageBitmap() : null;
    shot = bmp ?? canvas;
  }
  // The flying ones of a row, as soft blobs, pulled long by their speed.
  function field(row, fw, fh, div, S) {
    const { set } = geo, W = wideOf(), m = M; let c = 0;
    for (let i = 0; i < n && c < MAXI; i++) {
      if (ROW[i] !== row || KIND[i] === 2) continue;
      const wx = set.x + X[i] * set.w, wy = set.y + (D[i] - H[i]) * set.h, px = (m.a * wx + m.c * wy + m.e) / div, py = (m.b * wx + m.d * wy + m.f) / div;
      const sx = VX[i] * W, sy = KIND[i] === 3 ? 0 : VD[i] - VH[i], v = KIND[i] === 3 ? 0 : Math.hypot(sx, sy), l = 1 + Math.min(1.5, v * 0.55), r = Math.max(1.6, (R[i] * S * 2.05) / div), k = c++ * 10, zoom = Math.hypot(m.a, m.b);
      inst[k] = px / fw; inst[k + 1] = py / fh; inst[k + 2] = r * l; inst[k + 3] = r / Math.sqrt(l);
      if (v > 0.01) { inst[k + 4] = (m.a * sx + m.c * sy) / v / zoom; inst[k + 5] = (m.b * sx + m.d * sy) / v / zoom; } else { inst[k + 4] = 1; inst[k + 5] = 0; }
      inst[k + 6] = RGB[i * 3]; inst[k + 7] = RGB[i * 3 + 1]; inst[k + 8] = RGB[i * 3 + 2]; inst[k + 9] = 0.95 * Math.min(1, 0.45 + AGE[i] * 14);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, air.f); gl.viewport(0, 0, fw, fh); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (!c) return;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); ASP[0] = 1 / fw; ASP[1] = 1 / fh;
    draw(G2.blob, inst, c, ASP);
  }
  const lane = (b) => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(b.sx, canvas.height - b.sy - b.sh, b.sw, b.sh); gl.scissor(b.sx, canvas.height - b.sy - b.sh, b.sw, b.sh); gl.enable(gl.SCISSOR_TEST); };
  // y of our canvas goes up, everything else down: a pixel's row is counted from the top of its lane.
  function skin(b, t, w, h, k, inv, S) {
    const { set } = geo, m = M, u = use(q().cubic === false ? G2.fast : G2.skin), fly = b.row >= 0, step = b.dw / b.sw, stepY = b.dh / b.sh;
    lane(b); gl.disable(gl.BLEND); gl.bindVertexArray(G2.none); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u.T, 0);
    gl.uniform2f(u.uN, w, h); gl.uniform2f(u.uH, b.sx, canvas.height - b.sy);                                          // (from its top, so rows come out negative downwards)
    let per;
    if (fly) { const d = q().div; gl.uniform4f(u.uM, step / d / w, 0, 0, -stepY / d / h); gl.uniform2f(u.uO, b.dx / d / w, b.dy / d / h); per = step / d; }
    else {
      const ux = (m.d * inv) / set.w, vx = (-m.b * inv) / set.h, uy = (-m.c * inv) / set.w, vy = (m.a * inv) / set.h, X0 = b.dx - m.e, Y0 = b.dy - m.f;
      gl.uniform4f(u.uM, ux * step, vx * step, -uy * stepY, -vy * stepY);
      gl.uniform2f(u.uO, ux * X0 + uy * Y0 - set.x / set.w, vx * X0 + vy * Y0 - set.y / set.h); per = (step * h) / S;
    }
    gl.uniform4f(u.uP, 0.036, fly ? Math.max(1.2, 0.0155 * S) : 0.021 * h, per, fly ? 1 : 0);
    gl.uniform4f(u.uE, back(), front(), side(), 1); gl.uniform3f(u.uW, clamp(wob, -0.5, 0.5), 1 + clamp(sq, -0.4, 0.4), wobT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function kernels(b, k, S) {                                                   // the yellow bits: in the air, or lying
    const { set } = geo, m = M; let c = 0;
    const put = (x, y, r, a) => { const wx = set.x + x * set.w, wy = set.y + y * set.h, px = m.a * wx + m.c * wy + m.e, py = m.b * wx + m.d * wy + m.f, i = c++ * 10, kk = b.sw / b.dw; inst[i] = (px - b.dx) * kk; inst[i + 1] = b.sh - (py - b.dy) * (b.sh / b.dh); inst[i + 2] = Math.max(1.2, r * S * kk * 1.1); inst[i + 3] = Math.max(0.9, r * S * kk * 0.78); inst[i + 4] = Math.cos(a); inst[i + 5] = Math.sin(a); };
    if (b.row < 0) for (let i = 0; i < corns; i++) put(corn[i * 4], corn[i * 4 + 1] - 0.014, corn[i * 4 + 3], corn[i * 4 + 2]);
    else for (let i = 0; i < n; i++) if (KIND[i] === 2 && ROW[i] === b.row) put(X[i], D[i] - H[i], R[i], AGE[i] * 9);
    if (!c) return;
    lane(b); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); ASP[0] = b.sw; ASP[1] = b.sh; draw(G2.corn, inst, c, ASP);
  }
  /** Lay it on the stage. part: 2, 1 or 0, what flies behind the back row, between the rows, in front of all; -1, what lies there. The context has the identity transform (and a clip, for the parts that lie). */
  function put(c, part) {
    for (const b of bands) if (b.row === part) c.drawImage(shot, b.sx, b.sy, b.sw, b.sh, b.dx, b.dy, b.dw, b.dh);
  }

  // ---------- what the show asks ----------
  function total() { let s = 0; for (let i = 0; i < COLS; i++) s += ledger[i]; return s; }
  // The richest place: { x, y, n }, for the flies.
  function fullest() { let best = -1, m = 0; for (let i = 2; i < COLS - 2; i++) { const v = ledger[i - 2] + ledger[i - 1] + ledger[i] + ledger[i + 1] + ledger[i + 2]; if (v > m) { m = v; best = i; } } return best < 0 ? null : { x: (best + 0.5) / COLS, y: deep[best] || front() - 0.05, n: m }; }
  function clear() {
    n = 0; was = []; jets.length = 0; ledger.fill(0); corns = cornAt = 0; nStamp = 0; wiping = false; dirty = held = null; unrest = 0; wob = wobV = sq = sqV = 0; carried = 0; fading = 1; bands.length = 0;
    if (ok && bed && !gl.isContextLost()) for (const r of [bed.a, bed.b]) { gl.bindFramebuffer(gl.FRAMEBUFFER, r.f); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  }
  /** Outside the film it dries up after a while: k is what is left of it after each step. */
  function fade(k) { fading = k; if (k < 1 && held) { dirty = { ...held }; for (let i = 0; i < COLS; i++) ledger[i] *= k; if (total() < 0.03) { clear(); } } }
  const api = {
    get ok() { return ok; }, spray, tick, thump, wipe, mopGone, frame, put, clear, fade, total, fullest, count,
    live: () => n, spraying: () => jets.length > 0, any: () => !!held || n > 0,
    moving: () => n > 0 || jets.length > 0 || unrest > 0 || fading < 1 || Math.abs(wob) + Math.abs(sq) + (Math.abs(wobV) + Math.abs(sqV)) * 0.05 > 0.004,
    reset() { clear(); for (const k of Object.keys(count)) count[k] = 0; },
    // for tests: lose the context, look at the last picture, wait for the graphics chip
    lose() { const x = gl?.getExtension('WEBGL_lose_context'); x?.loseContext(); return x; }, last: () => ({ shot, bands, m: M }), finish() { if (gl && bed) { const p = new Uint8Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); } },
    size: () => ({ bed: bed ? [bed.w, bed.h] : null, air: air ? [air.w, air.h] : null, picture: canvas ? [canvas.width, canvas.height] : null }),
  };
  return api;
}
