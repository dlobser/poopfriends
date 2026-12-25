// Full-resolution passes between particles and light:
//   BAKE     layer + field -> layer        (what dried becomes painting)
//   COMPOSE  layer + field -> C0 C1 C2     (what the picture is made of right now, unlit)
//   QUARTER  C* -> small height / glow map, then blurred, for shadows, occlusion and bloom
import { NOISE, STATE, FIELD } from './glsl.js';

export const BAKE_FS = `
${NOISE}${STATE}${FIELD}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
uniform ivec2 uOff; uniform ivec4 uBox;
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy)-uOff; S s=loadS(c); F f=loadF(gl_FragCoord.xy/uDocPx);
  if(f.w>.002||f.D>.01){
    bool over=settled(s)>.5; s=accum(s,f,over);
    // under a thick new coat the old relief is out of sight, so it can be smoothed for good
    float k=bridged(s); if(k>.01&&s.H>.2&&s.kind==0) s.H=mix(s.H,bridge(c,uBox),k*.85);
  }
  if(f.water>.02){ // water leaves a film, thins what it lands on and makes it wet again
    float k=1.-exp(-f.water*.16);
    s.W*=1.-k*.3; s.D*=1.-k*.5; s.bcov*=1.-k*.35; s.H*=1.-k*.5; s.t=mix(s.t,uNow,min(1.,k*3.));
    s.water=min(3.9,waterNow(s)+f.water*.8);
  }
  storeS(s,.5,o0,o1,o2,o3); }`;

/** Tiles: only the parts of the picture that changed are composed again. */
export const TILE_VS = `
layout(location=0) in vec3 aT; // tile x, tile y (px of the layer), 1 = loose particles here
uniform vec2 uDocPx; uniform float uTile; flat out float vLive;
void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));
  gl_Position=vec4(min(aT.xy+c*uTile,uDocPx)/uDocPx*2.-1.,0.,1.); vLive=aT.z; }`;

export const COMPOSE_FS = `
${NOISE}${STATE}${FIELD}
flat in float vLive;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
struct R { vec3 c; float a; float H; float gloss; float dry; float lumpy; float crack; float glow; float spark; float water; float hard; };
R resolve(S s,float live){
  R r; r.water=waterNow(s)*(1.-live); s=flatten_(s);
  r.c=s.bc; r.a=s.bcov; r.H=s.H; r.gloss=s.gloss; r.dry=dryness(s.t,s.H);
  r.lumpy=s.lumpy; r.crack=s.crack; r.glow=s.glow; r.spark=s.spark; r.hard=s.kind==0?0.:1.; return r; }
R mixR(R a,R b,float k){ float A=mix(a.a,b.a,k); a.c=mix(a.c*a.a,b.c*b.a,k)/max(A,.001); a.a=A; a.H=mix(a.H,b.H,k); a.gloss=mix(a.gloss,b.gloss,k);
  a.dry=mix(a.dry,b.dry,k); a.lumpy=mix(a.lumpy,b.lumpy,k); a.crack=mix(a.crack,b.crack,k); a.glow=mix(a.glow,b.glow,k); a.spark=mix(a.spark,b.spark,k); a.hard=mix(a.hard,b.hard,k); return a; }

/** distance to the nearest crack: borders of a warped Voronoi pattern */
float voro(vec2 p){
  vec2 n=floor(p),f=p-n; vec2 mg,mr; float md=8.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),r=g+h22(n+g)-f; float d=dot(r,r); if(d<md){md=d;mr=r;mg=g;} }
  md=8.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=mg+vec2(i,j),r=g+h22(n+g)-f; if(dot(mr-r,mr-r)>1e-5) md=min(md,dot(.5*(mr+r),normalize(r-mr))); }
  return md; }

void main(){
  ivec2 px=ivec2(gl_FragCoord.xy); S s=loadS(px); F f; f.w=0.; f.D=0.; f.water=0.;
  if(vLive>.5) f=loadF(gl_FragCoord.xy/uDocPx);
  R r;
  if(f.w>.002||f.D>.01){
    float k=settled(s);
    if(k<=0.) r=resolve(accum(s,f,false),0.);
    else { S n=accum(s,f,true); float b=bridged(n); if(b>.01&&n.H>.2&&n.kind==0) n.H=mix(n.H,bridge(px,ivec4(0,0,ivec2(uDocPx)-1)),b*.85);
      r=resolve(n,0.); if(k<1.) r=mixR(resolve(accum(s,f,false),0.),r,k); }
  } else r=resolve(s,0.);
  float wat=r.water+f.water;
  if(r.a<.004&&wat<.02){ o0=vec4(0); o1=vec4(0); o2=vec4(0); return; }
  vec2 p=gl_FragCoord.xy/uPpu;

  if(r.a>=.004&&r.hard<.5){
    float thick=smoothstep(.3,3.5,r.H);
    // grain: the finest bumps show best once the shine has gone
    float g=fbm(p*.16),gf=vn(p*.85)*.6+vn(p*1.9+31.)*.4;
    r.H+=((g-.5)*r.lumpy*3.2+(gf-.5)*(.1+.75*r.lumpy)*mix(.6,1.25,r.dry))*thick*r.a;
    // wet goo is never quite level: slow swells for the light to slide over
    r.H+=((vn(p*.052)-.5)*2.4+(vn(p*.12+50.)-.5)*.8)*thick*smoothstep(2.,7.,r.H)*r.a;
    // colour is never quite even
    float big=fbm(p*.035+9.);
    r.c*=1.+(big-.5)*.24+(gf-.5)*.1+(g-.5)*.25*r.lumpy;
    r.c=mix(r.c,r.c*vec3(1.08,.98,.86),smoothstep(.45,.7,g)*.45);
    if(r.lumpy>.15){ // undigested bits
      vec2 q=p*.34,i=floor(q); float pick=h12(i+3.7); vec2 o=q-i-.3-.4*h22(i);
      float bit=smoothstep(.2,.1,length(o*vec2(1.,1.+2.*h12(i+9.))))*step(pick,.16*r.lumpy);
      r.c=mix(r.c,pick<.08*r.lumpy?r.c*.45:r.c*1.45+.07,bit*.8); r.H+=bit*.5*thick; }
    float ck=r.crack*(.3+.7*r.dry)*smoothstep(1.2,4.5,r.H);
    if(ck>.05){
      vec2 w=p+(vec2(vn(p*.11),vn(p*.11+40.))-.5)*9.+(vec2(vn(p*.45),vn(p*.45+40.))-.5)*2.6;
      float a=voro(w*.062),b=ck>.42?voro(w*.17+7.):1.;
      float gap=mix(.02,.12,ck), l=1.-smoothstep(gap*.35,gap,a), l2=(1.-smoothstep(gap*.3,gap*.95,b))*smoothstep(.45,.95,ck);
      float line=max(l,l2*.7); float lip=smoothstep(gap*3.4,gap,a)*(1.-l);
      r.H+=lip*.7*ck-line*min(r.H*.55,3.4)*ck; r.c*=1.-line*.62*ck; r.c*=1.+lip*.14*ck; }
    // thin runny paint dries with a dark tide line where the edge was
    r.c*=1.-.3*r.dry*smoothstep(.9,.25,r.a)*step(.05,r.a);
    r.c=mix(r.c,r.c*1.16+vec3(.05,.045,.035),r.dry*.62);
  } else if(r.a>=.004) r.c=mix(r.c,r.c*1.08+.02,r.dry*.5);

  float film=smoothstep(.3,.62,wat);
  r.H+=film*2.7*sqrt(1.-exp(-max(wat-.25,0.)*.8)); r.gloss=mix(r.gloss,1.,film); r.dry*=1.-film; r.c*=1.-film*.1;
  o0=vec4(clamp(r.c,0.,1.),clamp(r.a,0.,1.));
  o1=encC1(vec4(max(r.H,0.),r.gloss,r.dry,1.));
  o2=vec4(r.glow,r.spark,film,1.); }`;

export const QUARTER_FS = `
uniform sampler2D uC0,uC1,uC2; uniform vec2 uQSize; uniform vec2 uDocPx; flat in float vLive;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ vec2 uv=gl_FragCoord.xy/uQSize; vec4 h=vec4(0),g=vec4(0);
  for(int i=0;i<4;i++){ vec2 q=uv+(vec2(float(i&1),float(i>>1))*2.-1.)/uDocPx;
    vec4 c=texture(uC0,q),e=texture(uC2,q); h+=vec4(texture(uC1,q).x*smoothstep(0.,.35,max(c.a,e.z)),c.a,0.,0.); g+=vec4(c.rgb,1.)*e.x*c.a; }
  o0=h*.25; o1=g*.25; }`;

export const BLUR_FS = `
uniform sampler2D uT,uT2; uniform vec2 uDir; uniform vec2 uQSize;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ vec2 uv=gl_FragCoord.xy/uQSize; 
  vec4 a=texture(uT,uv)*.2,b=texture(uT2,uv)*.14;
  float wa[4]=float[4](.18,.12,.07,.03), wb[4]=float[4](.14,.12,.1,.07);
  for(int i=0;i<4;i++){ vec2 o=uDir*(float(i)*1.6+1.3),o2=uDir*(float(i)*2.9+1.5);
    a+=(texture(uT,uv+o)+texture(uT,uv-o))*wa[i]; b+=(texture(uT2,uv+o2)+texture(uT2,uv-o2))*wb[i]; }
  o0=a; o1=b; }`;
