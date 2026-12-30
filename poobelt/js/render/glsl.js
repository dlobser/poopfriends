// GLSL shared by the passes: noise, and how the summed particle kernels turn into thickness.
//   W  sum of narrow kernels: the outline (covered where W passes THR) and the round shoulder
//   D  sum of much wider ones: how much matter is around here, the belly of a pile

/** Textures are read with an explicit level: implicit derivatives inside a branch make D3D run both sides. */
export const NOISE = `
vec4 tx(sampler2D t,vec2 uv){ return textureLod(t,uv,0.); }
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f);
  return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.5+vn(p*2.03+17.1)*.25+vn(p*4.1+5.3)*.125+vn(p*8.3+9.7)*.0625+.03; }
`;

/** Without float targets everything is squeezed into 8 bits: coarse, but the game still runs. */
export const SCALE = `
#if HF
const float S0=1.,S1=1.,SB=1.,HS=1.;
#else
const float S0=.1,S1=1./300.,SB=1./24.,HS=64.;
#endif
`;

export const FIELD = `
uniform sampler2D uF0,uF1,uF2,uFD,uBump;
uniform vec4 uFSize; // field w h, density w h
uniform vec2 uDocPx; uniform float uPpu;
const float THR=.5, DEL=.13;
/** cubic B-spline lookup in 4 bilinear taps: the field is coarse and must not show its grid at the edge */
vec4 cubic(sampler2D t,vec2 uv,vec2 sz){
  vec2 p=uv*sz-.5,f=fract(p); p-=f;
  vec2 f2=f*f,f3=f2*f, w0=(1.-f)*(1.-f)*(1.-f)/6., w1=(4.-6.*f2+3.*f3)/6., w3=f3/6., w2=1.-w0-w1-w3;
  vec2 g0=w0+w1,g1=w2+w3; vec2 a=(p-.5+w1/g0)/sz,b=(p+1.5+w3/g1)/sz;
  return (tx(t,a)*g0.x+tx(t,vec2(b.x,a.y))*g1.x)*g0.y+(tx(t,vec2(a.x,b.y))*g0.x+tx(t,b)*g1.x)*g1.y; }
float topCov(float W){ return smoothstep(THR-DEL,THR+DEL,W); }
/** Round shoulder from W, belly from D. Piles keep growing, but ever more slowly. */
float topH(float W,float D){
  float e=max(W-THR+DEL*.8,0.); D=max(D,0.);
  return sqrt(1.-exp(-1.15*e))*pow(110.*(1.-exp(-D/110.)),.72); }
/** height of the loose goo here, without its fine relief */
float gooH(vec2 uv){ float w=tx(uF1,uv).x/S0; return topH(w,tx(uFD,uv).x/S1)*topCov(w); }
`;
