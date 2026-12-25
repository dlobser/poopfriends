// GLSL shared by the bake, compose and brush passes: how one texel of paint is stored, how new paint
// is added to it, and what it looks like. Bake and compose run the SAME functions on the same field
// buffers, which is why a particle does not pop when it dries into the painting.
//
// One texel of the painting ("S"), 20 bytes in 4 textures:
//   L0 RGBA8    base colour rgb, base coverage
//   L1 RGBA8    colour of the fresh top coat, kind + gloss (three bands: goo, solid on top, solid under)
//   L2 RGBA16F  base height, time of deposit (relative to the epoch), W, D
//   L3 RGBA8    lumpy|crack (4 bits each), glow|sparkle (4 bits each), water film, stamp (0.1 s, wraps)
// W and D are the raw sums of particle kernels of the paint that arrived in the last few seconds. As
// long as paint keeps arriving they just add up, so neighbours dried one at a time still fuse. When
// new paint arrives on something older, the top is first flattened into the base and the new coat
// starts from zero on top of it: that is what makes a tube lie ON another tube.

/** Textures are read with an explicit level: implicit derivatives inside a branch make D3D run both sides. */
export const NOISE = `
vec4 tx(sampler2D t,vec2 uv){ return textureLod(t,uv,0.); }
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f);
  return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.5+vn(p*2.03+17.1)*.25+vn(p*4.1+5.3)*.125+vn(p*8.3+9.7)*.0625+.03; }
`;

export const STATE = `
uniform float uNow;     // seconds since the epoch
uniform float uStamp;   // 0..1, wraps every 25.5 s
uniform float uPpu;     // layer pixels per world unit
uniform vec2 uDocPx;    // layer size, px
uniform sampler2D uL0,uL1,uL2,uL3;

const float THR=.5, DEL=.11;
struct S { vec3 bc; float bcov; vec3 tc; float gloss; int kind; float H; float t; float W; float D;
           float lumpy; float crack; float glow; float spark; float water; float stamp; };
struct F { vec3 c; float w; float D; float gloss; float lumpy; float crack; float glow; float spark; float water; };

#if HF
vec4 enc2(vec4 v){ return v; }
vec4 dec2(vec4 v){ return v; }
vec4 encC1(vec4 v){ return v; }
vec4 decC1(vec4 v){ return v; }
#else
vec4 enc2(vec4 v){ return clamp(vec4(v.x/64.,(v.y+90.)/360.,v.z/8.,v.w/200.),0.,1.); }
vec4 dec2(vec4 v){ return vec4(v.x*64.,v.y*360.-90.,v.z*8.,v.w*200.); }
vec4 encC1(vec4 v){ return vec4(v.x/64.,v.yzw); }
vec4 decC1(vec4 v){ return vec4(v.x*64.,v.yzw); }
#endif

vec2 unpack2(float v){ float n=floor(v*255.+.5); return vec2(floor(n/16.),mod(n,16.))/15.; }
float pack2(vec2 v,float d){ v=floor(clamp(v,0.,1.)*15.+d); return (min(v.x,15.)*16.+min(v.y,15.))/255.; }

S loadS(ivec2 c){
  vec4 a=texelFetch(uL0,c,0),b=texelFetch(uL1,c,0),g=dec2(texelFetch(uL2,c,0)),p=texelFetch(uL3,c,0);
  S s; s.bc=a.rgb; s.bcov=a.a; s.tc=b.rgb;
  float k=b.a*255.; s.kind=int(floor((k+.5)/85.)); if(s.kind>2)s.kind=2; s.gloss=(k-float(s.kind)*85.)/84.;
  s.H=g.x; s.t=g.y; s.W=g.z; s.D=g.w;
  vec2 u=unpack2(p.x); s.lumpy=u.x; s.crack=u.y; u=unpack2(p.y); s.glow=u.x; s.spark=u.y;
  s.water=p.z*4.; s.stamp=p.w; return s; }

/** d = rounding offset: .5 rounds, a random 0..1 dithers (for brushes that act many times) */
void storeS(S s,float d,out vec4 a,out vec4 b,out vec4 g,out vec4 p){
  float q=(d-.5)/255.;
  a=vec4(s.bc+q,s.bcov+q*step(.02,s.bcov)*step(s.bcov,.98));
  b=vec4(s.tc,(float(s.kind)*85.+clamp(s.gloss,0.,1.)*84.)/255.);
  g=enc2(vec4(clamp(s.H,0.,63.),max(s.t,-1000.),min(s.W,60.),min(s.D,900.)));
  p=vec4(pack2(vec2(s.lumpy,s.crack),d),pack2(vec2(s.glow,s.spark),d),s.water/4.,s.stamp); }

float topCov(float W){ return smoothstep(THR-DEL,THR+DEL,W); }
/** Height of the fresh coat: round shoulder from W, belly from the much wider D. Piles
 *  keep growing, but ever more slowly. */
float topH(float W,float D){
  float e=max(W-THR+DEL*.8,0.);
  D=220.*(1.-exp(-max(D,0.)/220.));
  return sqrt(1.-exp(-1.15*e))*pow(max(D,0.),.76); }
/** thin films let what is under them through */
float film(float h){ return 1.-exp(-h*1.15); }

/** settle the top coat into the base. Does not change what the texel looks like. */
S flatten_(S s){
  if(s.W<=0.){ s.D=0.; return s; }
  float cov=topCov(s.W),h=topH(s.W,s.D);
  if(s.kind==1){ // goo around a corn kernel lifts the kernel, it does not cover it
    float a=cov*film(h)*(1.-s.bcov); s.bc=mix(s.bc,s.tc,a/max(a+s.bcov,.001)); s.bcov+=a; s.H+=h*cov*.85;
  } else {
    float a=cov*film(h); float n=a+s.bcov*(1.-a);
    s.bc=mix(s.bc,s.tc,a/max(n,.001)); s.bcov=n; s.H+=h*cov;
  }
  s.W=0.; s.D=0.; return s; }

/** 0 = the texel's top coat is fresh, new paint fuses with it. 1 = settled, new paint lies on top. */
float settled(S s){
  float cov=topCov(s.W), age;
  if(s.kind==1||cov>.5) age=uNow-s.t;
  else if(s.W>.001||s.D>.01){ age=fract(uStamp-s.stamp+1.)*25.5; if(age>25.)age=0.; }
  else return 1.;
  return smoothstep(1.7,3.2,age); }

/** add field f to texel s (after flatten_ if it was settled) */
S accum(S s,F f,bool over){
  if(over){ s=flatten_(s); if(s.kind==1)s.kind=2; }
  // D reaches further than W: it has to be kept even where there is no paint yet, or the next bit of the
  // same stroke would find a dent there
  if(f.w>.002||f.D>.01){
    float W=s.W+f.w, c0=topCov(s.W), c1=topCov(W);
    float fr=f.w/max(W,1e-5); s.tc=mix(s.tc,f.c,fr);
    float pf=c1<.02?0.:clamp(max(fr,(c1-c0)/c1),0.,1.)*smoothstep(0.,.5,c1);
    s.W=W; s.D+=f.D; s.stamp=uStamp;
    if(s.kind!=1){
      s.gloss=mix(s.gloss,f.gloss,pf); s.lumpy=mix(s.lumpy,f.lumpy,pf); s.crack=mix(s.crack,f.crack,pf);
      s.glow=mix(s.glow,f.glow,pf); s.spark=mix(s.spark,f.spark,pf);
      // under the outline the old paint keeps its age; inside it the coat is as fresh as what arrived
      if(c1>.5){ s.t=c0>.5?mix(s.t,uNow,fr):uNow; s.kind=0; } else s.t=mix(max(s.t,uNow-120.),uNow,pf);
    }
  }
  return s; }

/** Thick goo bridges what it lies on: average height of the old paint around c, counting a
 *  neighbour's top coat only if that is old too. box = readable part of the textures */
float bridge(ivec2 c,ivec4 box){
  float a=0.; for(int i=0;i<12;i++){ float an=float(i)*2.3999,r=(1.6+float(i)*.62)*uPpu;
    vec4 g=dec2(texelFetch(uL2,clamp(c+ivec2(cos(an)*r,sin(an)*r),box.xy,box.zw),0));
    float v=topCov(g.z); a+=g.x+(v>.5&&uNow-g.y>2.4?topH(g.z,g.w)*v:0.); }
  return a/12.; }
float bridged(S s){ return topCov(s.W)*smoothstep(1.,6.,topH(s.W,s.D)); }

float dryness(float t,float H){ return smoothstep(.12,1.,(uNow-t)/(5.+6.5*min(H,13.))); }
float waterNow(S s){ return s.water*clamp(1.-(uNow-s.t)/9.,0.,1.); }
`;

/** Reading the live / bake field buffers at a layer pixel. */
export const FIELD = `
uniform sampler2D uF0,uF1,uF2,uFD;
uniform vec4 uFSize; // field w h, density w h
#if HF
const float FW=1.,FD=1.;
#else
const float FW=10.,FD=300.;
#endif
/** cubic B-spline lookup in 4 bilinear taps: the field is coarse and must not show its grid at the edge */
vec4 cubic(sampler2D t,vec2 uv,vec2 sz){
  vec2 p=uv*sz-.5,f=fract(p); p-=f;
  vec2 f2=f*f,f3=f2*f, w0=(1.-f)*(1.-f)*(1.-f)/6., w1=(4.-6.*f2+3.*f3)/6., w3=f3/6., w2=1.-w0-w1-w3;
  vec2 g0=w0+w1,g1=w2+w3; vec2 a=(p-.5+w1/g0)/sz,b=(p+1.5+w3/g1)/sz;
  return (tx(t,a)*g0.x+tx(t,vec2(b.x,a.y))*g1.x)*g0.y+(tx(t,vec2(a.x,b.y))*g0.x+tx(t,b)*g1.x)*g1.y; }
F loadF(vec2 uv){
  F f; vec4 a=tx(uF0,uv),b=cubic(uF1,uv,uFSize.xy)*FW,c=tx(uF2,uv)*FW;
  f.w=b.x; float q=1./max(b.x,1e-4);
  f.c=a.a>1e-4?clamp(a.rgb/a.a,0.,1.):vec3(.3);
  f.gloss=clamp(b.y*q,0.,1.); f.lumpy=clamp(b.z*q,0.,1.); f.crack=clamp(b.w*q,0.,1.);
  f.glow=clamp(c.x*q,0.,1.); f.spark=clamp(c.y*q,0.,1.); f.water=c.z;
  f.D=cubic(uFD,uv,uFSize.zw).x*FD; return f; }
`;
