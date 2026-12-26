/* "Dry sea": a styleframe for Flushed.
   The room is modelled as solids and lit by one low sun (ray-marched on an offscreen WebGL2 canvas),
   then glazed, inhabited by the smallest creatures, lettered with its HUD and varnished in 2D.
   World units: 1 unit = 100 px on the play plane z = 0; ground is y = 0; +z runs to the horizon. */
(function () {
  'use strict';
  const W = 1600, H = 900, HORIZON = 540, F = 1800, CAMY = 2.3, CAMZ = -18, SAMPLES = 4;

  /* ------------------------------------------------------------------ shared GLSL */
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const vec3 L = vec3(0.7713, 0.3336, -0.5420);
const vec3 RO = vec3(0., ${CAMY}, ${CAMZ}.);
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.3)*.15+vn(p*8.3+1.7)*.08; }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float box(vec3 p, vec3 b, float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float ell(vec3 p, vec3 r){ float k0=length(p/r), k1=length(p/(r*r)); return k0*(k0-1.)/max(k1,1e-4); }
float cap(vec3 p, vec3 a, vec3 b, float ra, float rb){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(ra,rb,h); }

/* the sheet of sea: outline on the plane, and how far the lifted corner has been peeled up */
float sheet2(vec2 p){ vec2 q=abs(p-vec2(-.25,-.4))-vec2(2.75,3.7)+.75;
  float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.75;
  vec2 c=abs(p-vec2(-1.6,-2.6))-vec2(1.4,1.6)+.12; float dc=length(max(c,0.))+min(max(c.x,c.y),0.)-.12;
  return min(d,dc)+.07*sin(p.x*2.1+.6)*sin(p.y*1.7+1.); }
float lift(vec2 p){ float s=dot(p-vec2(-2.05,-3.05),normalize(vec2(-1.,-.62))); return s<=0.?0.:.62*s*s; }
`;

  /* ------------------------------------------------------------------ the solids */
  const MAP = `
vec2 R; float X;                       /* nearest (distance, material) and one spare value for the painter */
void U(float d, float m){ if(d<R.x) R=vec2(d,m); }
void UX(float d, float m, float x){ if(d<R.x){ R=vec2(d,m); X=x; } }

float poo(vec3 p, float s, float id){
  p.xz*=rot((fract(id*.618)-.5)*.16);
  float d=box(p,vec3(s),.075*s/.37);
  float a=atan(p.z,p.x);
  return d+.011*cos((p.y/s)*9.42+a*.0)-.004; }
float crutch(vec3 p, float h, float w){
  p.x+=.03*sin(p.y*1.7);
  float d=cap(p,vec3(0),vec3(0,h-.42,0),.035,.05);
  vec3 q=vec3(abs(p.x),p.y-h,p.z);
  d=smin(d,cap(q,vec3(0,-.46,0),vec3(w*.8,-.2,0),.05,.04),.07);
  d=smin(d,cap(q,vec3(w*.8,-.2,0),vec3(w,.05,0),.04,.05),.06);
  return d; }

vec2 map(vec3 p){
  R=vec2(1e3,0.); X=0.; float b,d;

  /* ---- ledge: a shelf of rock on forked crutches */
  b=box(p-vec3(8.2,2.6,1.1),vec3(4.1,2.7,2.2),0.);
  if(b<.5){
    vec3 q=p-vec3(8.1,4.15,1.05);
    float th=.36+.10*(p.x-4.6)*.6;
    float n=.05*sin(p.x*2.3+p.z*1.1)+.035*sin(p.z*3.7+p.x*4.1)+.03*sin(p.y*9.+p.x*1.3);
    d=box(q-vec3(.0,.55-th*.5,0.),vec3(3.45,th*.5,1.4)+n*vec3(1.4,0.,1.2),.13);
    d=smin(d,ell(p-vec3(7.6,4.0,1.),vec3(2.0,.55,1.05))+n*.6,.35);
    d=smax(d,p.y-4.7,.05);
    UX(d*.85,5.,0.);
    U(crutch(p-vec3(5.25,0.,.35),4.1,.24),6.);
    U(crutch(p-vec3(7.0,0.,.15),3.72,.26),6.);
    U(crutch(p-vec3(6.35,0.,1.9),3.95,.22),6.);
  } else R.x=min(R.x,b);

  /* ---- the way up: a porcelain pipe */
  b=box(p-vec3(7.1,6.8,.6),vec3(2.3,3.0,1.9),0.);
  if(b<.5){
    vec3 q=p-vec3(5.72,5.43,-.02); q.xz*=rot(-.62);
    float RR=1.0, LL=.75, dc; vec2 v=q.xy-vec2(LL,RR);
    if(v.y<0.&&v.x>0.) dc=length(vec2(length(v)-RR,q.z));
    else if(v.y>=0.&&q.x>LL*.5) dc=length(vec2(q.x-LL-RR,q.z));
    else dc=length(q.yz);
    float r=.62+.05*exp(-q.x*q.x*6.);
    d=abs(dc-r)-.055; d=smax(d,-q.x,.05);
    d=smin(d,length(vec2(length(q.yz)-r-.03,q.x-.03))-.105,.08);
    float y2=q.y-1.55; d=smin(d,length(vec2(length(vec2(q.x-LL-RR,q.z))-.66,y2))-.09,.08);
    /* the lip has begun to run */
    d=smin(d,cap(q,vec3(.0,-.66,-.16),vec3(-.16,-.86,-.2),.13,.10),.16);
    d=smin(d,cap(q,vec3(-.16,-.86,-.2),vec3(-.2,-1.36,-.2),.085,.11),.08);
    UX(d*.9,7.,dc<r?1.+q.x:0.);
  } else R.x=min(R.x,b);

  /* ---- the tower */
  b=box(p-vec3(3.35,2.4,-.7),vec3(1.3,2.6,.75),0.);
  if(b<.5){
    vec3 q=p-vec3(3.4,0.,-.7);
    UX(poo(q-vec3(-.76,.37,0.),.37,1.),3.,1.); UX(poo(q-vec3(0.,.37,0.),.37,2.),3.,2.); UX(poo(q-vec3(.76,.37,.02),.37,3.),3.,3.);
    UX(poo(q-vec3(-.39,1.115,0.),.37,4.),3.,4.); UX(poo(q-vec3(.37,1.115,0.),.37,5.),3.,5.);
    UX(poo(q-vec3(0.,1.86,0.),.37,6.),3.,6.); UX(poo(q-vec3(.01,2.605,0.),.37,7.),3.,7.);
    UX(poo(q-vec3(0.,3.52,0.),.37,8.),3.,8.);
    /* the hero, squatting */
    vec3 h=q-vec3(0.,3.875,0.); h.xz*=rot(-.62);
    d=ell(h-vec3(0.,.33,.06),vec3(.37,.335,.36));
    d=smin(d,ell(h-vec3(0.,.67,-.14),vec3(.285,.24,.26)),.09);
    vec3 e=vec3(abs(h.x),h.yz);
    d=smin(d,ell(e-vec3(.2,.875,-.06),vec3(.085,.095,.05)),.04);
    d=smin(d,cap(e,vec3(.31,.44,-.08),vec3(.19,.22,-.36),.075,.07),.05);
    d=smin(d,ell(e-vec3(.215,.07,-.28),vec3(.105,.075,.15)),.04);
    d=smin(d,ell(h-vec3(0.,.61,-.37),vec3(.165,.115,.11)),.05);
    UX(d,13.,h.z+h.y*10.+20.);
    U(ell(h-vec3(0.,.675,-.475),vec3(.085,.052,.04)),15.);
    U(length(e-vec3(.135,.735,-.355))-.042,15.);
    vec3 s=h-vec3(0.,.485,-.07); s.yz*=rot(.22);
    d=length(vec2(length(s.xz)-.265,s.y))-.052;
    d=smin(d,cap(h,vec3(-.24,.47,.05),vec3(-.58,.52,.2),.05,.075),.05);
    d=smin(d,cap(h,vec3(-.24,.45,.05),vec3(-.5,.32,.24),.045,.065),.05);
    U(d,16.);
  } else R.x=min(R.x,b);

  /* ---- stepping stones, and a frog */
  b=box(p-vec3(-.05,1.05,-.7),vec3(1.75,1.15,.75),0.);
  if(b<.5){
    UX(poo(p-vec3(-.95,.3,-.7),.42,11.),3.,11.);
    UX(poo(p-vec3(1.1,.3,-.75),.42,12.),3.,12.); UX(poo(p-vec3(1.12,1.26,-.75),.42,13.),3.,13.);
    vec3 q=(p-vec3(-.95,.72,-.72))/1.3; q.xz*=rot(-.9); vec3 e=vec3(abs(q.x),q.yz);
    d=q.y; vec3 g=q; g.yz*=rot(-.42);
    d=ell(g-vec3(0.,.19,.05),vec3(.2,.15,.28));
    d=smin(d,ell(q-vec3(0.,.31,-.17),vec3(.19,.115,.16)),.07);
    d=smin(d,length(e-vec3(.115,.41,-.14))-.068,.03);
    d=smin(d,ell(e-vec3(.21,.13,.14),vec3(.09,.11,.2)),.04);
    d=smin(d,cap(e,vec3(.24,.05,.25),vec3(.3,.03,-.06),.045,.035),.03);
    d=smin(d,cap(e,vec3(.14,.2,-.17),vec3(.2,.03,-.27),.045,.04),.04);
    UX(d*1.3,19.,q.y);
    U((length(e-vec3(.145,.425,-.175))-.046)*1.3,15.);
  } else R.x=min(R.x,b);

  /* ---- the wall fragment and its culvert */
  b=box(p-vec3(.4,2.7,12.),vec3(2.4,2.9,1.8),0.);
  if(b<.6){
    vec3 q=p-vec3(.4,0.,11.3);
    float cx=floor(q.x/.45+.5), st=floor(4.7+1.0*sin(cx*1.7+.5)+.7*sin(cx*3.9)+(q.x>0.?.35:-.55)*cx*.35);
    float top=3.6+st*.28*.8;
    d=box(vec3(q.x,q.y-top*.5,q.z),vec3(2.0+.12*sin(floor(q.y/.28)*2.4),top*.5,.42),.03);
    float rr=length(q.xy-vec2(0.,2.95));
    d=smax(d,1.42-rr,.04); UX(d*.7,9.,0.);
    d=max(abs(rr-1.36)-.085,abs(q.z-.35)-.98); d=smin(d,length(vec2(rr-1.4,q.z+.58))-.12,.05);
    U(d,7.);
    U(max(rr-1.3,abs(q.z-1.25)-.04),28.);
    /* whoever lives there */
    vec3 k=q-vec3(-.08,1.95,.55);
    d=ell(k,vec3(.95,.72,.42)); d=smin(d,ell(vec3(abs(k.x),k.yz)-vec3(.42,.62,-.02),vec3(.4,.4,.36)),.18);
    vec3 e=vec3(abs(k.x)-.42,k.y-.7,k.z+.2);
    float ball=length(e)-.3;
    float lid=max(length(e)-.35,-(e.y*.93-e.z*.35-.17+.0)); lid=smax(lid,-(.07-length(e)+.27),.01);
    d=smin(d,lid,.03); d=smax(d,rr-1.29,.02); U(d,17.); UX(ball,18.,0.);
    /* a soft pipe asleep over the broken top */
    vec3 a=q-vec3(1.45,4.45,-.05);
    d=cap(a,vec3(-.75,.28,.0),vec3(.05,.2,-.1),.17,.17);
    d=smin(d,cap(a,vec3(.05,.2,-.1),vec3(.3,-.35,-.58),.17,.16),.14);
    d=smin(d,cap(a,vec3(.3,-.35,-.58),vec3(.33,-1.25,-.62),.16,.2),.12);
    d=smin(d,length(vec2(length(a.xz-vec2(.33,-.62))-.2,a.y+1.36))-.06,.06);
    U(d,7.);
  } else R.x=min(R.x,b);

  /* ---- dead tree with a toilet hung over it to dry */
  b=box(p-vec3(-2.4,2.2,3.),vec3(1.5,2.5,.9),0.);
  if(b<.5){
    vec3 q=p-vec3(-3.15,0.,3.1);
    float w=.05*sin(q.y*2.1)+.02*sin(q.y*6.);
    d=cap(q-vec3(w,0.,0.),vec3(0),vec3(.12,3.4,0.),.17,.085);
    d=smin(d,cap(q,vec3(.1,3.3,0.),vec3(.95,3.48,-.02),.09,.06),.1);
    d=smin(d,cap(q,vec3(.95,3.48,-.02),vec3(1.65,3.36,0.),.06,.035),.05);
    d=smin(d,cap(q,vec3(.12,3.3,0.),vec3(-.22,4.05,.1),.08,.03),.08);
    d=smin(d,cap(q,vec3(-.1,3.8,.07),vec3(-.45,4.02,-.05),.035,.018),.03);
    d=smin(d,cap(q,vec3(1.45,3.4,0.),vec3(1.6,3.75,.1),.03,.015),.03);
    d=smin(d,cap(q,vec3(0.,.12,0.),vec3(-.4,-.03,-.2),.12,.05),.12);
    d=smin(d,cap(q,vec3(0.,.12,0.),vec3(.42,-.03,-.12),.12,.05),.12);
    U(d*.9,6.5);
    /* unrolled coordinates: s runs down the front, n is height off the cloth */
    vec3 t=(q-vec3(1.0,3.46,-.02))/1.38; float r=.1,s,n; t.y-=.05*cos(t.x*3.);
    if(t.y>0.){ s=r*atan(-t.z,t.y); n=length(t.zy)-r; } else { s=(r*1.5708-t.y)*(t.z<0.?1.:-1.); n=abs(t.z)-r; }
    float sx=t.x+.05*sin(s*2.2);
    vec2 o=vec2(sx,s-1.12); float wid=.5-.1*smoothstep(.1,.9,o.y);
    float e2=(length(o/vec2(wid,.78))-1.)*wid;
    d=smax(e2,abs(n-.07)-.09,.05);
    d=smin(d,length(vec2(e2+.075,n-.18))-.075,.05);
    float ta=box(vec3(sx,s+.22,n-.14),vec3(.44,.5,.14),.09); d=smin(d,ta,.07);
    d=smin(d,cap(vec3(sx,s,n),vec3(.04,1.8,.08),vec3(.07,2.28,.04),.12,.05),.18);
    d=smin(d,length(vec3(sx,s,n)-vec3(.07,2.36,.05))-.085,.06);
    d=smin(d,cap(vec3(sx,s,n),vec3(-.24,1.6,.08),vec3(-.27,1.98,.05),.09,.045),.12);
    d=smax(d,-(length(vec3(o/vec2(.68,1.12),(n-.24)*2.1))-.40),.05);
    UX(d*1.0,7.,e2<-.17&&n<.14&&n>-.05?10.+length(o/vec2(.68,1.)):0.);
    d=min(length(vec3(sx+.3,s-.13,n-.32))-.05,cap(vec3(sx,s,n),vec3(-.3,.13,.34),vec3(-.13,.17,.35),.025,.03)); U(d*1.3,26.);
  } else R.x=min(R.x,b);

  /* ---- the great edible */
  b=box(p-vec3(-6.4,2.3,.1),vec3(3.3,2.45,2.2),0.);
  if(b<.5){
    float n=.03*sin(p.x*3.1+p.y*2.)*sin(p.z*2.7+1.)+.008*sin(p.x*17.)*sin(p.y*19.)*sin(p.z*18.);
    float m=ell(p-vec3(-6.9,2.6,.2),vec3(2.7,1.65,1.4));
    m=smin(m,ell(p-vec3(-4.55,2.85,.1),vec3(1.15,.92,.98)),.8);
    m=smin(m,ell(p-vec3(-4.5,1.45,.2),vec3(.95,.8,.95)),.45);
    m=smin(m,ell(p-vec3(-7.6,1.2,.3),vec3(2.1,1.15,1.35)),.7);
    m=smin(m,cap(p,vec3(-3.75,2.6,0.),vec3(-3.42,1.95,-.1),.36,.17),.35);
    m+=n;
    float c=1e3; vec3 q;
#define BITE(x,y,z,r) q=p-vec3(x,y,z); c=min(c,length(q)-(r)+.010*sin(dot(q,vec3(21.,9.,14.))));
    BITE(-8.3,1.35,-.85,.72) BITE(-7.55,1.25,-.8,.66) BITE(-6.95,1.45,-.7,.7) BITE(-6.3,1.4,-.75,.68) BITE(-5.65,1.6,-.7,.72)
    BITE(-5.05,1.65,-.65,.64) BITE(-4.45,1.8,-.6,.68) BITE(-3.8,1.72,-.6,.62)
    BITE(-7.0,2.02,-1.05,.42) BITE(-6.15,2.06,-1.0,.4) BITE(-5.3,2.2,-.9,.42) BITE(-7.75,1.85,-1.1,.4)
    BITE(-6.6,1.6,.35,.62) BITE(-6.55,1.65,1.25,.6) BITE(-5.75,1.75,.4,.55) BITE(-5.7,1.75,1.25,.52)
    BITE(-4.75,4.02,-.1,.5) BITE(-4.05,3.78,-.1,.44) BITE(-3.5,3.3,-.2,.33)
    d=smax(m,-c,.035);
    UX(d*.8,10.,-m);
    /* drawers */
    vec3 w=p-vec3(-6.75,3.18,-.8); w.xz*=rot(.55);
    for(int i=0;i<3;i++){ float fi=float(i); vec3 k=w-vec3(0.,.42-fi*.36,i==0?-.42:i==1?.02:-.2);
      d=box(k,vec3(.5,.155,.5),.02); d=max(d,-box(k-vec3(0.,.1,.02),vec3(.44,.2,.43),.02));
      UX(d,11.,k.z); U(length(k-vec3(0.,0.,-.54))-.045,26.); }
    U(ell(w-vec3(-.14,.62,-.5),vec3(.16,.2,.16)),12.);
    U(crutch(p-vec3(-3.45,0.,-.12),1.75,.17),6.);
    U(crutch(p-vec3(-5.0,0.,-.95),.95,.2),6.);
    U(crutch(p-vec3(-6.75,0.,-1.15),.95,.2),6.);
  } else R.x=min(R.x,b);

  /* ---- crumbs, egg, and the lifted corner of the sea */
  b=box(p-vec3(-3.6,.6,-3.6),vec3(2.4,.9,2.3),0.);
  if(b<.4){
    d=ell(p-vec3(-4.75,.42,-4.3),vec3(.34,.43,.34)); U(d,12.);
    vec3 q=p-vec3(-4.75,.06,-1.9); d=length(q)-.1; d=min(d,length(q-vec3(.42,-.01,-.3))-.07); d=min(d,length(q-vec3(-.6,.0,-.35))-.085); d=min(d,length(q-vec3(.55,-.02,.4))-.05);
    UX(d+.012*sin(p.x*40.)*sin(p.z*37.),10.,.5);
    float y=lift(p.xz); d=max(abs(p.y-.03-y)*.55-.014,sheet2(p.xz)); d=max(d,.02-y); U(d*.8,2.);
    U(crutch(p-vec3(-2.78,0.,-3.75),.56,.13),6.);
  } else R.x=min(R.x,b);

  /* ---- goldfish, at ease in the air */
  b=box(p-vec3(2.2,2.7,-1.),vec3(.75,.55,.4),0.);
  if(b<.4){
    vec3 q=(p-vec3(2.36,2.72,-1.))/1.2; q.xy*=rot(-.12); q.z+=.05*sin(q.x*5.);
    d=ell(q,vec3(.29,.18,.12));
    vec3 t=q-vec3(-.27,0.,0.); float fan=max(abs(t.y)-(.05-t.x*.62-.02*cos(t.y*40.)),abs(t.x+.13)-.17+.10*exp(-t.y*t.y*90.)*step(t.x,-.13)); d=smin(d,smax(fan,abs(t.z)-.014,.02)*.7,.09);
    vec3 f=q-vec3(-.02,.2,0.); d=smin(d,ell(f,vec3(.16,.1,.018)),.03);
    d=smin(d,ell(q-vec3(.02,-.19,0.),vec3(.09,.08,.016)),.03);
    UX(d*.95,23.,q.x);
    U(length(vec3(q.x-.2,q.y-.04,abs(q.z)-.075))-.032,15.);
  } else R.x=min(R.x,b);

  /* ---- snail, in the foreground */
  b=box(p-vec3(1.55,.35,-5.3),vec3(.75,.45,.4),0.);
  if(b<.4){
    vec3 q=p-vec3(1.55,0.,-5.3);
    d=cap(q,vec3(-.5,.03,0.),vec3(.3,.06,0.),.03,.085); d=smin(d,cap(q,vec3(.25,.08,0.),vec3(.47,.27,0.),.09,.075),.09);
    d=smin(d,cap(vec3(q.xy,abs(q.z)),vec3(.48,.3,.03),vec3(.6,.47,.08),.018,.014),.03);
    d=min(d,length(vec3(q.xy,abs(q.z))-vec3(.605,.48,.083))-.026); d=max(d,-q.y); U(d,21.);
    vec3 s=q-vec3(-.08,.36,0.); float rr=length(s.xy), a=atan(s.y,s.x), sp=rr/.075-a/6.2832;
    d=ell(s,vec3(.32,.31,.19-.0))-.014*cos((fract(sp)-.5)*6.2832)*smoothstep(.0,.08,rr); UX(d*.75,20.,sp);
  } else R.x=min(R.x,b);

  /* ---- the beetle and its planet */
  b=box(p-vec3(4.95,.4,-3.2),vec3(.95,.55,.45),0.);
  if(b<.4){
    vec3 q=p-vec3(4.55,.37,-3.2); UX(length(q)-.37+.008*sin(q.x*21.+q.y*9.)*sin(q.y*17.+q.z*12.),4.,1.);
    q=p-vec3(5.18,.34,-3.2); q.xy*=rot(.62);
    d=ell(q,vec3(.25,.16,.17)); d=smax(d,-(length(vec2(q.z,q.y-.17))-.012),.02);
    d=smin(d,ell(q-vec3(.26,-.01,0.),vec3(.1,.1,.13)),.02);
    vec3 z=vec3(p.x-5.18,p.y,abs(p.z+3.2));
    d=min(d,cap(z,vec3(-.08,.4,.12),vec3(-.27,.55,.12),.028,.02)); d=min(d,cap(z,vec3(-.27,.55,.12),vec3(-.36,.4,.1),.02,.015));
    d=min(d,cap(z,vec3(.03,.28,.14),vec3(.03,.25,.33),.025,.02)); d=min(d,cap(z,vec3(.03,.25,.33),vec3(-.05,0.,.36),.02,.014));
    d=min(d,cap(z,vec3(.17,.2,.12),vec3(.27,.17,.28),.025,.02)); d=min(d,cap(z,vec3(.27,.17,.28),vec3(.26,0.,.3),.02,.014));
    UX(d,22.,q.y);
  } else R.x=min(R.x,b);

  /* ---- an old dropping, and what came of it */
  b=box(p-vec3(6.3,1.9,-1.6),vec3(.75,2.0,.7),0.);
  if(b<.5){
    vec3 q=p-vec3(6.3,0.,-1.6);
    UX(poo(q-vec3(0.,.27,0.),.3,21.)+.012*(vn(q*13.)-.5)*3.,4.,0.);
    float y=q.y, am=.05+.13*smoothstep(.5,2.6,y); vec3 v=q; v.xz-=am*vec2(sin(y*2.6),cos(y*2.6))-vec2(0.,.05);
    d=max(length(v.xz)-mix(.045,.016,y/3.6),abs(y-1.95)-1.5)*.75;
    float k=clamp(floor((y-.75)/.36+.5),0.,7.), yc=.75+k*.36, sg=mod(k,2.)<.5?1.:-1.;
    vec3 l=q-vec3((.05+.13*smoothstep(.5,2.6,yc))*sin(yc*2.6)+sg*.16,yc+.04,am*cos(yc*2.6)-.08); l.xy*=rot(-sg*.5); l.y+=l.x*l.x*1.2;
    d=smin(d,ell(l,vec3(.16,.022,.085)*(1.15-.07*k))*.6,.02);
    UX(d,24.,abs(l.z));
    vec3 f=q-vec3(.18*sin(9.0),3.5,.0); float a=atan(f.z,f.x);
    d=ell(f-vec3(0.,.06,0.),vec3(.13,.17,.13)*(1.+.12*cos(a*5.))); U(d*.8,25.);
  } else R.x=min(R.x,b);

  /* ---- far away: a pipe on stilts, a free-standing arch, a second small toilet */
  b=box(p-vec3(-.9,9.,22.),vec3(6.2,9.4,.9),0.);
  if(b<.8){
    vec3 q=p-vec3(-.9,0.,22.);
    float py=6.6+.09*(q.x+6.)*(q.x+6.); vec3 t=vec3(q.x,(q.y-py)/sqrt(1.+pow(.18*(q.x+6.),2.)),q.z);
    d=length(t.yz)-.4; float j=mod(q.x+.6,2.4)-1.2; d=smin(d,max(length(t.yz)-.49,abs(j)-.07),.06);
    d=smax(d,-(q.x+4.6),.1); d=max(d,-(max(length(t.yz)-.31,q.x+2.))); 
    d=smin(d,cap(q,vec3(-4.55,6.42,-.2),vec3(-4.62,5.6,-.25),.13,.07),.2);
    U(d*.7,7.);
    for(int i=0;i<4;i++){ float x=-3.6+float(i)*2.35, top=6.3+.09*(x+6.)*(x+6.), s=i==1||i==2?1.:-1.;
      vec3 l=q-vec3(x,0.,0.); float h=top*.36, g=top*.7;
      d=cap(l,vec3(.25*s,0.,0.),vec3(-.28*s,h,-.1),.035,.05); d=min(d,cap(l,vec3(-.28*s,h,-.1),vec3(.24*s,g,.1),.05,.05));
      d=min(d,cap(l,vec3(.24*s,g,.1),vec3(0.,top,0.),.05,.06)); d=min(d,min(length(l-vec3(-.28*s,h,-.1)),length(l-vec3(.24*s,g,.1)))-.13); U(d,6.5); }
  } else R.x=min(R.x,b);
  b=box(p-vec3(9.6,2.9,18.),vec3(2.5,3.1,.8),0.);
  if(b<.8){
    vec3 q=p-vec3(9.6,0.,18.); float r=length(q.xy-vec2(0.,2.9)); float o=q.y<2.9?abs(q.x):r;
    d=max(max(o-2.05,1.25-o),abs(q.z)-.5); d=max(d,-(q.x-1.3+.5*sin(floor(q.y/.3)*1.9))+(q.y>2.4&&q.y<4.4?-9.:-9.));
    d=max(d,q.y-5.0+.25*floor(q.x*1.6)*.35); d=max(d,-q.y);
    UX(d*.8,9.,1.);
  } else R.x=min(R.x,b);
  return R; }
`;

  const VS = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

  /* where does this ray land? */
  const TRACE = HEAD + MAP + `
uniform vec2 jit; uniform int mirror; uniform sampler2D gP,gN;
layout(location=0) out vec4 oP; layout(location=1) out vec4 oN;
void main(){
  ivec2 ip=ivec2(gl_FragCoord.xy); vec3 ro=RO, rd; float t=9.6, tmax=70.;
  if(mirror==0){ vec2 px=vec2(gl_FragCoord.x,${H}.-gl_FragCoord.y)+jit; rd=normalize(vec3((px.x-800.)/${F}.,(${HORIZON}.-px.y)/${F}.,1.)); }
  else { vec4 a=texelFetch(gP,ip,0); if(abs(a.w-2.)>.1){ oP=vec4(0); oN=vec4(0); return; } vec3 n=texelFetch(gN,ip,0).xyz;
    vec3 v=normalize(a.xyz-RO); rd=reflect(v,n); ro=a.xyz+n*.03; t=.02; tmax=45.; }
  float tg=1e5, gm=1.;
  if(rd.y<0.){ tg=-ro.y/rd.y; float tw=(.03-ro.y)/rd.y; vec2 w=(ro+rd*tw).xz; if(mirror==0&&sheet2(w)<0.&&lift(w)<=.02){ tg=tw; gm=2.; } }
  float lim=min(tmax,tg); vec2 h=vec2(1e3,0.); bool hit=false;
  vec3 n=vec3(0.), k=vec3(0.), p=vec3(0.); float e=0., x=0.; int st=0;      /* walk the ray, then feel the slope: one loop, one call */
  for(int i=0;i<200;i++){
    float d; { vec2 q=map(st==0?ro+rd*t:p+k*e); d=q.x; if(st==0) h=q; }
    if(st==0){
      if(d<.00025*t+.0002){ hit=true; p=ro+rd*t; x=X; e=.0006*max(t,4.)*.5; }
      else { t+=d*.92; if(t>lim||i>=194) break; continue; }
    } else n+=k*d;
    if(st==4) break; 
    k=.5773*(2.*vec3(float(((st+3)>>1)&1),float((st>>1)&1),float(st&1))-1.); st++;
  }
  if(!hit||t>lim){ if(tg<1e4){ oP=vec4(ro+rd*tg,gm); oN=vec4(0.,1.,0.,0.); } else { oP=vec4(rd,0.); oN=vec4(-rd,0.); } return; }
  oP=vec4(p,h.y); oN=vec4(normalize(n),x); }`;

  /* can it see the sun, and how much of the sky? */
  const LIGHT = HEAD + MAP + `
uniform sampler2D gP,gN; out vec4 o;
void main(){
  ivec2 ip=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(gP,ip,0); vec3 n=texelFetch(gN,ip,0).xyz;
  if(a.w<.5||a.w==28.){ o=vec4(1); return; }
  float s=1., t=.02; vec3 p=a.xyz+n*(.006+.0004*(a.z+18.));
  float oc=0., w=1.; int j=dot(n,L)<=0.?0:-1; if(j==0) s=0.;
  for(int i=0;i<106;i++){                              /* first toward the sun, then five taps along the normal */
    float r=.04+.088*float(j*j); vec3 q=j<0?p+L*t:p+n*r; float d=map(q).x;
    if(j<0){ s=min(s,110.*d/(t+.25)); t+=clamp(d*.9,.006,2.5); if(s<.004||q.y>18.||t>34.||i>=100) j=0; }
    else { d=min(d,q.y); oc+=max(r-d,0.)*w/(r+.05); w*=.72; j++; if(j>4) break; } }
  s=clamp(s,0.,1.); s=s*s*(3.-2.*s);
  o=vec4(s,clamp(1.-oc*.42,0.,1.),0.,1.); }`;

  /* the palette, and the patient glazing */
  const SHADE = HEAD + `
uniform sampler2D gP,gN,gL,gR; uniform int mirror; uniform vec2 jit; out vec4 o;
vec3 C(float r,float g,float b){ return pow(vec3(r,g,b)/255.,vec3(2.2)); }
float sd(vec2 p, vec2 a, float r){ return length(p-a)-r; }
vec3 sky(vec3 rd){
  float v=rd.y/max(rd.z,.001)*${F}./${HORIZON}., u=rd.x/max(rd.z,.001)*${F}./100.; v=abs(v);
  vec3 c=mix(C(255.,206.,104.),C(240.,196.,122.),smoothstep(0.,.10,v));
  c=mix(c,C(186.,196.,150.),smoothstep(.07,.26,v)); c=mix(c,C(84.,156.,164.),smoothstep(.2,.48,v));
  c=mix(c,C(28.,92.,146.),smoothstep(.42,.72,v)); c=mix(c,C(14.,36.,104.),smoothstep(.66,1.08,v));
  c+=C(255.,190.,90.)*.22*exp(-pow((u-9.)/7.,2.)-v*3.5);
  /* the moon is the way home */
  { vec2 q=vec2(u-3.55,v*5.4-4.62); q=rot(-.35)*q; float e=length(q/vec2(.36,.44)); float d=abs(e-.8)-.2; float a=smoothstep(.03,-.03,d);
    float sh=.5+.5*dot(normalize(vec3(q*sign(e-.8)*(abs(e-.8)/.2),.5)),normalize(vec3(.7,.1,.5))); c=mix(c,mix(c*1.25,C(236.,232.,214.),.35+.55*sh),a*.8); }
  /* small hard clouds */
  for(int k=0;k<4;k++){ vec3 K=k==0?vec3(-2.3,3.75,.8):k==1?vec3(.75,4.35,.5):k==2?vec3(2.05,2.55,.42):vec3(4.35,3.55,.36);
    vec2 q=(vec2(u,v*5.4)-K.xy)/K.z; float d=1e3, hh=0.; for(int i=0;i<6;i++){ float f=float(i); vec2 a=vec2((f-2.5)*.25,.10*sin(f*2.3+float(k)*1.9)); float r=.22-.045*abs(f-2.5)+.05*sin(f*5.+float(k)*3.); float z=length((q-a)*vec2(1.,1.35))-r; if(z<d){ d=z; vec2 g=(q-a)/r; hh=dot(g,vec2(.65,.55)); } }
    float a=smoothstep(.012,-.012,d); a*=smoothstep(-.17,-.10,q.y+.02*sin(q.x*9.)); c=mix(c,mix(C(150.,150.,160.),C(255.,238.,204.),smoothstep(-.6,.6,hh)),a); }
  /* cliffs at the edge of the world */
  { float base=(.17+.13*sin(u*.9+1.)+.10*sin(u*2.3)+.05*sin(u*5.1+2.)+.03*floor(3.*sin(u*3.3)));
    float env=smoothstep(-1.2,-3.6,u)*1.6+smoothstep(4.3,6.,u)*1.0; float hgt=max(0.,base*env)*1.15, y=v*5.4;
    if(y<hgt&&rd.y>=0.){ float f=vn(vec3(u*7.,y*3.,1.)), g=vn(vec3(u*19.,y*9.,4.)); float lit=smoothstep(.38,.62,f*.7+g*.3+.12*sin(u*5.1+2.));
      vec3 k=mix(C(92.,98.,120.),C(232.,168.,96.),lit); k*=.85+.3*vn(vec3(u*3.,y*26.,2.)); c=mix(k,C(248.,200.,116.),.22+.3*smoothstep(.25,0.,y)); } }
  return c; }
vec3 bricks(vec2 u, out float mort){ float row=floor(u.y/.28); u.x+=mod(row,2.)*.35; vec2 id=vec2(floor(u.x/.7),row); vec2 f=vec2(fract(u.x/.7)*.7,fract(u.y/.28)*.28);
  vec2 e=min(f,vec2(.7,.28)-f); mort=smoothstep(.012,.035,min(e.x,e.y)); float r=h13(vec3(id,3.));
  return mix(mix(C(176.,96.,60.),C(206.,136.,86.),r),C(150.,74.,56.),step(.82,h13(vec3(id,9.)))); }
void main(){
  ivec2 ip=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(gP,ip,0), b=texelFetch(gN,ip,0); vec2 li=texelFetch(gL,ip,0).xy;
  vec3 p=a.xyz,n=b.xyz; float m=a.w,x=b.w;
  if(m<.4){ o=vec4(length(p)<.1?vec3(0.):sky(p),1.); return; }
  vec3 v=normalize((mirror==1?RO*vec3(1.,-1.,1.):RO)-p); float sh=li.x, ao=li.y;
  vec3 al=vec3(.5), sss=vec3(0.), em=vec3(0.); float gl=40., sp=.12, fr=.0, wrap=.0, bump=0., bs=10.;
  vec3 far=C(238.,186.,104.);
  if(m<1.5){                                           /* the plain */
    float z=p.z+18., f=fbm(vec3(p.xz*vec2(.35,.5),2.)), g=fbm(vec3(p.xz*vec2(2.,3.2),5.));
    al=mix(C(196.,132.,74.),C(230.,174.,100.),smoothstep(11.,40.,z)); al*=.86+.28*f; al*=.93+.14*g;
    al=mix(al,C(236.,186.,108.),smoothstep(30.,170.,z)*.85);
    float w=sheet2(p.xz); if(w<0.){ al=mix(al,C(70.,66.,60.),.75); sp=.5; fr=.15; } else al*=mix(.62,1.,smoothstep(0.,.35,w));
    float st=vn(vec3(p.x*.7,p.z*5.,1.)); al*=.95+.09*st; 
  } else if(m<2.5){                                     /* the sea, a thin lid */
    float w=sheet2(p.xz); vec3 r=texelFetch(gR,ip,0).rgb; float F0=.34+.6*pow(1.-max(dot(n,v),0.),3.); if(dot(n,v)<0.) F0=.35;
    vec3 body=mix(C(12.,62.,128.),C(38.,150.,160.),smoothstep(-1.7,0.,w)*.75+smoothstep(.0,.9,lift(p.xz))*.4);
    vec3 c=body*(.22+1.05*sh); if(mirror==1) r=sky(reflect(-v,n)); 
    c=mix(c,r*C(232.,244.,244.)*(.55+.45*sh),F0); float e=smoothstep(-.06,-.015,w)*(1.-smoothstep(-.012,0.,w)*.6); c=mix(c,C(250.,238.,206.)*(.35+.75*sh),e*.7);
    c+=smoothstep(-.12,-.06,w)*smoothstep(-.03,-.08,w)*-.05*c;
    o=vec4(max(c,0.),1.); return;
  } else if(m<3.5){ float s=fract(x*.618); al=mix(C(112.,58.,30.),C(136.,74.,38.),s); if(x==8.) al=C(150.,80.,36.); al*=.9+.2*fbm(p*3.); sss=C(150.,60.,20.)*.12; gl=90.; sp=.55; fr=.16; wrap=.08; }
  else if(m<4.5){ al=x>.5?C(104.,62.,36.):C(158.,132.,104.); al*=.65+.6*fbm(p*9.); sp=x>.5?.25:.04; gl=30.; bump=x>.5?.15:.5; bs=14.; }
  else if(m<5.5){ float s=vn(vec3(p.x*.5,p.y*7.+.8*sin(p.x*.9),p.z*.5)); al=mix(C(158.,104.,66.),C(222.,172.,112.),s); al*=.8+.4*fbm(p*2.2); if(n.y>.8) al=mix(al,C(226.,180.,116.),.6); bump=.55; bs=3.2; sp=.05; }
  else if(m<6.2){ float s=vn(vec3(p.x*30.,p.y*2.,p.z*30.)); al=mix(C(150.,98.,54.),C(214.,164.,100.),s); sp=.2; gl=50.; }
  else if(m<6.8){ float s=vn(vec3(p.x*18.,p.y*3.,p.z*18.)); al=mix(C(120.,96.,78.),C(196.,170.,136.),s); bump=.2; bs=16.; }
  else if(m<7.5){ al=C(238.,234.,222.); gl=160.; sp=1.1; fr=.22; wrap=.22; sss=C(255.,190.,130.)*.05;
    if(x>.9&&x<8.){ float d=x-1.; al=C(214.,206.,190.); em=mix(vec3(0.),C(255.,176.,70.)*.95,smoothstep(.1,1.5,d)); }
    if(x>8.){ float d=x-10.; al=mix(C(226.,226.,216.),C(74.,132.,148.),smoothstep(.30,.27,d)); al*=mix(.86,1.,smoothstep(.1,.35,d)); } 
    float hc=vn(p*1.7); al*=.95+.08*hc; }
  else if(m<9.5){ vec2 u=abs(n.x)>.7?p.zy:p.xy; if(n.y>.7) u=p.xz; float mo; al=bricks(u,mo); al=mix(C(196.,170.,130.),al,mo); al*=.78+.44*fbm(p*2.6); if(x>.5) al=mix(al,far,.18); sp=.04; bump=.3; bs=9.; }
  else if(m<10.5){ float d=x;                            /* moss rind, cream pith, rose flesh */
    vec3 rind=mix(C(92.,116.,46.),C(158.,160.,70.),fbm(p*1.6)); rind=mix(rind,C(206.,170.,104.),smoothstep(.55,.8,fbm(p*.9+4.))*.6);
    vec3 fl=mix(C(250.,226.,176.),C(236.,160.,128.),smoothstep(.10,.42,d)); fl=mix(fl,C(206.,104.,88.),smoothstep(.45,1.2,d)); fl*=.93+.14*vn(p*11.);
    al=mix(rind,C(92.,104.,40.),smoothstep(.02,.05,d)); al=mix(al,fl,smoothstep(.07,.10,d)); bump=d<.05?.7:.12; bs=d<.05?20.:16.; wrap=.25; sss=C(255.,120.,70.)*(d>.07?.13:.03); sp=d>.07?.3:.06; gl=26.; }
  else if(m<11.5){ float s=vn(vec3(p.x*4.,p.y*34.,p.z*4.)); al=mix(C(112.,58.,30.),C(168.,98.,50.),s); sp=.4; gl=70.; fr=.06; }
  else if(m<12.5){ al=C(244.,232.,210.); wrap=.25; gl=60.; sp=.55; fr=.08; sss=C(255.,170.,110.)*.06; }
  else if(m<13.5){ float yy=floor(x-20.+.5); float hz=0.; al=mix(C(150.,122.,98.),C(196.,168.,138.),smoothstep(.2,.9,n.x*.4+.5)); al*=.86+.3*vn(p*vec3(60.,26.,60.)); bump=.35; bs=46.; wrap=.25; sp=.1; gl=14.; sss=C(255.,190.,130.)*.05; }
  else if(m<15.5){ al=C(20.,14.,14.); gl=260.; sp=3.; fr=.3; }
  else if(m<16.5){ al=C(206.,30.,22.); wrap=.12; sp=.25; gl=30.; bump=.1; bs=40.; }
  else if(m<17.5){ al=C(66.,72.,112.); al*=.8+.4*fbm(p*4.); em=C(34.,40.,80.)*.5; sp=.5; gl=30.; fr=.2; wrap=.3; sh=max(sh,.25); }
  else if(m<18.5){ vec3 e=p-vec3(.32+sign(p.x-.32)*.42,2.65,11.65); vec3 g=normalize(vec3(.34,.16,-1.)); float c=dot(normalize(e),g); al=C(246.,240.,214.); al=mix(al,C(226.,150.,30.),smoothstep(.80,.82,c)); al=mix(al,C(120.,60.,10.),smoothstep(.835,.80,c)*step(.80,c)); al=mix(al,C(8.,8.,10.),smoothstep(.925,.94,c)); em=al*.62; gl=300.; sp=3.; fr=.1; }
  else if(m<19.5){ al=mix(C(222.,214.,140.),C(76.,122.,44.),smoothstep(.08,.2,x+n.y*.12)); al*=.75+.5*vn(p*17.); gl=80.; sp=1.; fr=.14; wrap=.12; }
  else if(m<20.5){ float s=fract(x); al=mix(C(236.,196.,140.),C(142.,74.,42.),smoothstep(.55,.7,s)*smoothstep(1.,.9,s)); al*=.9+.2*vn(p*30.); gl=120.; sp=.9; fr=.12; }
  else if(m<21.5){ al=C(206.,178.,142.); al*=.8+.35*vn(p*34.); gl=60.; sp=.8; fr=.12; wrap=.25; }
  else if(m<22.5){ float f=dot(n,v); al=mix(C(20.,70.,90.),C(24.,30.,70.),f); em=vec3(0.); gl=130.; sp=2.6; fr=.35; }
  else if(m<23.5){ al=mix(C(236.,74.,18.),C(250.,150.,50.),smoothstep(-.1,.2,-n.y)); al=mix(al,C(250.,190.,120.),smoothstep(-.3,-.52,x)*.6); float s=sin(x*70.+cos((p.y)*70.)*1.6); al*=.9+.12*s*step(-.2,x); gl=90.; sp=1.1; fr=.12; sss=C(255.,90.,10.)*.15; }
  else if(m<24.5){ al=mix(C(120.,150.,54.),C(60.,104.,40.),smoothstep(.0,.05,x)); wrap=.3; sp=.4; gl=50.; sss=C(140.,190.,40.)*.07; }
  else if(m<25.5){ al=C(214.,34.,26.); wrap=.25; sp=.5; sss=C(255.,40.,20.)*.1; }
  else if(m<26.5){ al=C(206.,156.,66.); gl=120.; sp=2.4; fr=.3; }
  else { vec2 q=p.xy-vec2(.4,2.95);                       /* through the culvert: another evening */
    float y=q.y+.18; vec3 c=mix(C(246.,150.,128.),C(120.,74.,140.),smoothstep(.0,.55,y)); c=mix(c,C(30.,30.,86.),smoothstep(.45,1.25,y));
    if(y<0.){ c=mix(C(224.,130.,130.),C(40.,48.,104.),smoothstep(0.,-.5,y)); c+=.10*smoothstep(.6,.9,vn(vec3(q.x*3.,y*60.,1.))); }
    float d=max(length(q-vec2(.55,.62))-.2,-(length(q-vec2(.64,.68))-.19)); c=mix(c,C(255.,244.,214.),smoothstep(.015,-.015,d));
    vec2 g=floor(q*14.); vec2 f=fract(q*14.)-.5; if(h13(vec3(g,1.))>.86&&y>.45) c+=smoothstep(.1,.02,length(f))*.6;
    o=vec4(c*(.55+.45*smoothstep(1.35,.9,length(q))),1.); return; }
  if(bump>0.){ float e=.35/bs; vec3 q=p*bs; float c=0.; vec3 g=vec3(0.); for(int i=0;i<4;i++){ vec3 k=vec3(i==1,i==2,i==3); float f=fbm(q+k*.35); if(i==0) c=f; else g+=k*(f-c); } n=normalize(n-bump*(g-n*dot(g,n))*2.2); }
  float nl=dot(n,L), df=max((nl+wrap)/(1.+wrap),0.); float s2=mix(sh,sh,1.); if(nl<0.) df*=smoothstep(-wrap-.001,0.,nl)*.5;
  vec3 sun=vec3(1.,.81,.55)*2.75, up=mix(vec3(.30,.44,.62),vec3(.16,.27,.50),n.y*.5+.5)*1.0, bounce=vec3(.62,.36,.15)*.62;
  vec3 amb=mix(bounce,up,smoothstep(-.7,.8,n.y))*(.35+.65*ao);
  amb+=vec3(.55,.42,.24)*.28*max(-n.x,0.)*ao;                            /* reflected light in the shadow side */
  vec3 c=al*(sun*df*max(s2,0.)+amb*(m<1.5?.40:.76));
  c+=sss*(.35+.65*sh)*(1.-abs(nl)*.5)*2.;
  vec3 hv=normalize(L+v); float spc=pow(max(dot(n,hv),0.),gl)*sp*sh; c+=vec3(1.,.93,.78)*spc*1.6;
  if(fr>0.){ vec3 r=reflect(-v,n); vec3 e=r.y>0.?sky(vec3(r.xy,abs(r.z)+.35)):C(168.,108.,56.)*.8; float k=fr*(.25+1.6*pow(1.-max(dot(n,v),0.),3.)); c=mix(c,e,clamp(k,0.,.8)*(.4+.6*ao)); }
  c+=em;
  float z=length(p-RO); c=mix(c,far,m<1.5?smoothstep(40.,900.,z)*.75:smoothstep(20.,90.,z)*.28);
  o=vec4(max(c,0.),1.); }`;

  const FINAL = `#version 300 es
precision highp float; uniform sampler2D t; out vec4 o;
void main(){ vec4 a=texelFetch(t,ivec2(gl_FragCoord.xy),0); vec3 c=a.rgb/a.a; c=mix(c,1.-(1.-.72)*exp(-(c-.72)/(1.-.72)),step(.72,c)); o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.); }`;

  function renderSolids() {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const gl = cv.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('drysea needs WebGL2 with float render targets');
    gl.getExtension('EXT_float_blend');
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const vs = sh(gl.VERTEX_SHADER, VS);
    const progs = [TRACE, LIGHT, SHADE, FINAL].map(src => { const p = gl.createProgram(), f = sh(gl.FRAGMENT_SHADER, src); gl.attachShader(p, vs); gl.attachShader(p, f); gl.linkProgram(p); p.f = f; return p; });
    for (const p of progs) if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(p.f) || gl.getProgramInfoLog(p));
    const [trace, light, shade, final] = progs;
    const tex = (fmt) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, W, H); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
    const fbo = (...ts) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; };
    const mk = () => { const P = tex(gl.RGBA32F), N = tex(gl.RGBA32F), L = tex(gl.RGBA8); return { P, N, L, g: fbo(P, N), l: fbo(L) }; };
    const A = mk(), B = mk(), RC = tex(gl.RGBA16F), rf = fbo(RC), ACC = tex(gl.RGBA16F), af = fbo(ACC);
    gl.bindVertexArray(gl.createVertexArray()); gl.viewport(0, 0, W, H);
    const pass = (p, f, u, tx) => {
      gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      for (const k in u) { const l = gl.getUniformLocation(p, k); Array.isArray(u[k]) ? gl.uniform2f(l, u[k][0], u[k][1]) : gl.uniform1i(l, u[k]); }
      let i = 0; for (const k in tx) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx[k]); gl.uniform1i(gl.getUniformLocation(p, k), i++); }
      gl.enable(gl.SCISSOR_TEST);
      for (let y = 0; y < H; y += 225) { gl.scissor(0, y, W, 225); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); }
      gl.disable(gl.SCISSOR_TEST);
      for (let j = 0; j < i; j++) { gl.activeTexture(gl.TEXTURE0 + j); gl.bindTexture(gl.TEXTURE_2D, null); }
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, af); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const J = [[-.125, -.375], [.375, -.125], [.125, .375], [-.375, .125]];
    for (let s = 0; s < SAMPLES; s++) {
      const jit = J[s];
      pass(trace, A.g, { jit, mirror: 0 }, {});
      pass(light, A.l, {}, { gP: A.P, gN: A.N });
      pass(trace, B.g, { jit, mirror: 1 }, { gP: A.P, gN: A.N });
      pass(light, B.l, {}, { gP: B.P, gN: B.N });
      pass(shade, rf, { mirror: 1, jit }, { gP: B.P, gN: B.N, gL: B.L });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      pass(shade, af, { mirror: 0, jit }, { gP: A.P, gN: A.N, gL: A.L, gR: RC });
      gl.disable(gl.BLEND);
    }
    pass(final, null, {}, { t: ACC });
    return { cv, gl };
  }

  /* ------------------------------------------------------------------ the 2D glazes */
  function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const proj = (x, y, z) => { const k = F / (z - CAMZ); return [800 + x * k, HORIZON - (y - CAMY) * k, k]; };

  function softEllipse(g, x, y, rx, ry, a, stops) {
    g.save(); g.translate(x, y); g.rotate(a); g.scale(rx, ry);
    const gr = g.createRadialGradient(.35, -.4, .02, 0, 0, 1); stops.forEach(([o, c]) => gr.addColorStop(o, c));
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
  }
  function fly(g, x, y, s, a, hue) {
    g.save(); g.translate(x, y); g.rotate(a);
    for (const k of [-1, 1]) { g.save(); g.rotate(k * .75); const w = g.createLinearGradient(0, 0, -s * 2.3, 0); w.addColorStop(0, 'rgba(255,250,230,.9)'); w.addColorStop(1, 'rgba(200,225,235,.35)'); g.fillStyle = w; g.beginPath(); g.ellipse(-s * 1.15, 0, s * 1.2, s * .42, 0, 0, 7); g.fill(); g.restore(); }
    softEllipse(g, -s * .25, 0, s * .95, s * .58, 0, [[0, '#fff'], [.2, `hsl(${hue},85%,55%)`], [.7, `hsl(${hue + 25},80%,20%)`], [1, '#0b0a18']]);
    softEllipse(g, s * .7, 0, s * .42, s * .42, 0, [[0, '#ffd9b0'], [.3, '#c1220f'], [1, '#2a0505']]);
    g.restore();
  }
  function bat(g, x, y, s, a) {
    g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.fillStyle = 'rgba(28,24,44,.92)'; g.beginPath(); g.moveTo(0, -.2);
    g.quadraticCurveTo(.5, -.9, 2, -.5); g.quadraticCurveTo(1.5, -.2, 1.45, .25); g.quadraticCurveTo(1.05, -.1, .85, .35); g.quadraticCurveTo(.5, 0, 0, .7);
    g.quadraticCurveTo(-.5, 0, -.85, .35); g.quadraticCurveTo(-1.05, -.1, -1.45, .25); g.quadraticCurveTo(-1.5, -.2, -2, -.5); g.quadraticCurveTo(-.5, -.9, 0, -.2); g.fill();
    g.beginPath(); g.arc(0, -.15, .3, 0, 7); g.fill(); g.restore();
  }
  function tinyCrutch(g, x, y, h, w) {
    const gr = g.createLinearGradient(x - 3, 0, x + 3, 0); gr.addColorStop(0, '#6d4322'); gr.addColorStop(1, '#eec07c');
    g.strokeStyle = gr; g.lineCap = 'round'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + 9); g.stroke();
    g.lineWidth = 2.4; g.strokeStyle = '#c99455'; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w, y + 8, x, y + 11); g.quadraticCurveTo(x + w, y + 8, x + w, y); g.stroke();
  }
  function heart(g, x, y, s) {
    const path = () => { g.beginPath(); g.moveTo(0, .95); g.bezierCurveTo(-.35, .55, -1.05, .2, -1, -.35); g.bezierCurveTo(-.95, -.95, -.2, -1, 0, -.4); g.bezierCurveTo(.2, -1, .95, -.95, 1, -.35); g.bezierCurveTo(1.05, .2, .35, .55, 0, .95); g.closePath(); };
    g.save(); g.translate(x, y); g.scale(s, s); path(); g.save(); g.clip();
    let r = g.createRadialGradient(.45, -.55, .05, 0, 0, 1.25); r.addColorStop(0, '#ff8a62'); r.addColorStop(.3, '#dc2a1c'); r.addColorStop(.72, '#7c0d12'); r.addColorStop(.92, '#5d0c16'); r.addColorStop(1, '#a8472f');
    g.fillStyle = r; g.fillRect(-1.2, -1.2, 2.4, 2.4);
    r = g.createRadialGradient(-.45, -.45, 0, -.45, -.45, .5); r.addColorStop(0, 'rgba(255,120,80,.55)'); r.addColorStop(1, 'rgba(255,120,80,0)'); g.fillStyle = r; g.fillRect(-1.2, -1.2, 2.4, 2.4);
    g.restore(); g.fillStyle = 'rgba(255,248,230,.95)'; g.beginPath(); g.ellipse(.52, -.56, .13, .08, .7, 0, 7); g.fill(); g.restore();
  }
  function cubelet(g, x, y, s) {
    const f = (pts, a, b) => { const q = g.createLinearGradient(x + s, y - s, x - s, y + s); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.beginPath(); pts.forEach(([u, v], i) => i ? g.lineTo(x + u * s, y + v * s) : g.moveTo(x + u * s, y + v * s)); g.closePath(); g.fill(); };
    f([[-1, -.45], [0, 0], [0, 1.1], [-1, .6]], '#7a4422', '#3c1c0e'); f([[0, 0], [1, -.45], [1, .6], [0, 1.1]], '#d68a48', '#8a4a22'); f([[-1, -.45], [0, -.95], [1, -.45], [0, 0]], '#f0b070', '#a8622f');
  }
  function hud(g) {
    /* three hearts, each excused from standing by a crutch */
    for (let i = 0; i < 3; i++) { const x = 58 + i * 50, y = 48 + [0, 4, -2][i]; tinyCrutch(g, x, y + 13, 30, 8); heart(g, x, y, 17); }
    /* the gut: a soft tube of eight chambers slung between crutches */
    const pt = t => { const x = 222 + t * 352, k = (t * 3) % 1; return [x, 40 + 15 * Math.sin(Math.PI * k) + 2 * t]; };
    for (const t of [0.003, 1 / 3, 2 / 3, .997]) { const [x, y] = pt(t); tinyCrutch(g, x, y + 7, 38, 9); }
    const stroke = (w, c, ox, oy) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= 90; i++) { const [x, y] = pt(i / 90); i ? g.lineTo(x + ox, y + oy) : g.moveTo(x + ox, y + oy); } g.stroke(); };
    const N = 14; for (let i = 0; i < N; i++) { const k = i / (N - 1), m = (a, b) => Math.round(a + (b - a) * Math.pow(k, .8)); stroke(19 * (1 - k * .8), `rgb(${m(126, 250)},${m(58, 196)},${m(50, 160)})`, k * 2, -k * 4.2); }
    for (let i = 0; i < 8; i++) {
      const [x, y] = pt((i + .5) / 8), full = i < 5;
      softEllipse(g, x, y, 18, 17, 0, [[0, '#ffe9d2'], [.18, '#f4b598'], [.62, '#c56f5a'], [.9, '#8a3f38'], [1, '#b5674e']]);
      if (full) { g.save(); g.beginPath(); g.ellipse(x, y, 13.5, 12.5, 0, 0, 7); g.clip(); g.fillStyle = 'rgba(70,24,20,.75)'; g.fillRect(x - 20, y - 20, 40, 40); cubelet(g, x, y + .5, 8.6); g.restore(); }
      else { softEllipse(g, x, y + 1, 12.5, 11.5, 0, [[0, 'rgba(96,30,30,.9)'], [.8, 'rgba(120,46,42,.85)'], [1, 'rgba(230,150,120,.7)']]); }
      g.fillStyle = 'rgba(255,250,236,.85)'; g.beginPath(); g.ellipse(x + 8, y - 10, 3.6, 1.7, .6, 0, 7); g.fill();
    }
  }

  function varnish(g) {
    const R = rng(77);
    /* craquelure: a jittered net of very fine cracks, dark with a lit lip */
    const c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d');
    const S = 15, nx = Math.ceil(W / S) + 2, ny = Math.ceil(H / S) + 2, P = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) P.push([(i - .5 + (R() - .5) * .95) * S, (j - .5 + (R() - .5) * .95) * S]);
    const seg = []; for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = P[j * nx + i]; if (R() < .5) seg.push([a, P[j * nx + i + 1]]); if (R() < .6) seg.push([a, P[(j + 1) * nx + i]]); }
    for (const [col, o, w] of [['rgba(255,240,205,.10)', .8, .7], ['rgba(40,22,12,.20)', 0, .6]]) { q.strokeStyle = col; q.lineWidth = w; q.beginPath(); const T = rng(5); for (const [a, b] of seg) { const mx = (a[0] + b[0]) / 2 + (T() - .5) * 6, my = (a[1] + b[1]) / 2 + (T() - .5) * 6; q.moveTo(a[0] + o, a[1] + o); q.quadraticCurveTo(mx + o, my + o, b[0] + o, b[1] + o); } q.stroke(); }
    g.save(); g.globalAlpha = .34; g.drawImage(c, 0, 0); g.restore();
    /* amber varnish, heavier toward the edges */
    g.save(); g.globalCompositeOperation = 'multiply'; const v = g.createRadialGradient(980, 420, 260, 860, 450, 1080); v.addColorStop(0, '#fffdf6'); v.addColorStop(.6, '#f6e9cf'); v.addColorStop(1, '#c4aa8c'); g.fillStyle = v; g.fillRect(0, 0, W, H); g.restore();
    const im = g.getImageData(0, 0, W, H), d = im.data; let s = 12345;
    for (let i = 0; i < d.length; i += 4) { s = (Math.imul(s, 1664525) + 1013904223) | 0; const n = ((s >>> 24) - 127.5) / 127.5 * 2.6; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(im, 0, 0);
  }

  function smallLife(g) {
    const R = rng(9);
    const [tx, ty] = proj(3.4, 3.88, -.7);
    /* flies, cut like jewels */
    [[-66, 34, 5.2, .3, 160], [-84, -18, 4.4, -.5, 195], [-50, -72, 4.0, -.2, 275], [62, 30, 4.8, 2.8, 150], [-104, 58, 3.8, .1, 205], [4, -118, 4.0, .9, 165], [-22, 72, 4.4, -1.2, 185], [58, -66, 3.6, 2.4, 270]].forEach(([x, y, s, a, h]) => fly(g, tx + x, ty + y, s, a, h));
    /* bats, a long way off */
    [[552, 206, 6.5, .15], [668, 236, 4.6, -.2], [486, 216, 3.8, .1], [446, 236, 3.4, .3], [1052, 178, 5.2, -.15], [1092, 142, 3.8, .2], [1020, 134, 3, 0]].forEach(b => bat(g, ...b));
    /* specks on the far plain: a man-sized plunger, cypresses, a toilet nobody has reached */
    const speck = (x, dy, w, h, c, len) => { const y = HORIZON + dy; g.fillStyle = 'rgba(92,48,30,.6)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - len, y - 1.6); g.lineTo(x - len, y - .6); g.lineTo(x + w, y + .7); g.fill(); const q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, c[0]); q.addColorStop(1, c[1]); g.fillStyle = q; g.beginPath(); g.ellipse(x + w / 2, y - h / 2, w / 2, h / 2, 0, 0, 7); g.fill(); };
    speck(1072, 12, 4, 17, ['#22302a', '#58683a'], 46); speck(1081, 8, 3, 11, ['#22302a', '#58683a'], 30);
    speck(972, 9, 8, 7, ['#8b8c96', '#fff8e6'], 40); speck(977, 4, 4, 9, ['#8b8c96', '#fff8e6'], 0);
    /* pebbles, each with more shadow than it has earned */
    for (let i = 0; i < 46; i++) { const z = -7 + 12 * Math.pow(R(), 1.6), x = (R() - .5) * 19, [px, py, k] = proj(x, 0, z), r = (.024 + .035 * R() * R()) * k; if ((x > -9 && x < 7.4 && z > -4.6) || (Math.abs(x + 4.75) < .7) || (x > .7 && x < 2.6 && z < -4.7)) continue;
      const [sx, sy] = proj(x - r / k * 4.4, 0, z + r / k * 3.1); g.strokeStyle = 'rgba(52,26,20,.62)'; g.lineCap = 'round'; g.lineWidth = r * 1.1; g.beginPath(); g.moveTo(px, py); g.lineTo(sx, sy); g.stroke();
      softEllipse(g, px, py - r * .5, r * 1.2, r * .8, 0, [[0, '#fbdca4'], [.45, '#c98a50'], [1, '#5d3420']]); }
    /* ants on the egg: they have opinions */
    const [ex, ey, ek] = proj(-4.75, .42, -4.3); for (let i = 0; i < 13; i++) { const t = i / 12, a = 2.5 - t * 2.3, r = .27 + .05 * Math.sin(t * 9), x = ex + Math.cos(a) * r * ek * .8 + (R() - .5) * 3, y = ey + (.2 - t * .5) * ek + (R() - .5) * 3; g.save(); g.translate(x, y); g.rotate(-1.1 + R() * .5); g.fillStyle = '#1d0f0a'; for (const [u, s] of [[-2.4, 1.6], [0, 1], [2, 1.2]]) { g.beginPath(); g.ellipse(u, 0, s * 1.1, s * .8, 0, 0, 7); g.fill(); } g.strokeStyle = 'rgba(29,15,10,.8)'; g.lineWidth = .5; g.beginPath(); for (const u of [-1.2, 0, 1.2]) { g.moveTo(u, -2.6); g.lineTo(u, 2.6); } g.stroke(); g.restore(); }
  }

  (window.Frames = window.Frames || {}).drysea = {
    draw(canvas) {
      canvas.width = W; canvas.height = H; const g = canvas.getContext('2d', { willReadFrequently: true });
      const { cv, gl } = renderSolids(); g.drawImage(cv, 0, 0);
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = .13; g.filter = 'blur(14px) contrast(1.3)'; g.drawImage(cv, 0, 0); g.restore();   /* light caught in the glaze */
      smallLife(g); hud(g); varnish(g);
    }
  };
})();
