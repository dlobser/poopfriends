// Particles -> pixels. Goo is summed into coarse field buffers (kernels overlap and fuse); solids
// (pellets, corn, cubes, seeds) are drawn one by one as little height-field impostors.
// Every vertex shader sees every particle and throws away the ones that are not its kind.
import { NOISE, STATE, FIELD } from './glsl.js';

const ATTR = `
layout(location=0) in vec4 a0; // x y z r
layout(location=1) in vec4 a1; // rgb mat
layout(location=2) in vec4 a2; // fx seed vx vy
layout(location=3) in vec4 a3; // a age vz share (drying drips only, see bake() ; 0 = whole)
float share(){ return a3.w>0.?a3.w:1.; }
uniform vec4 uM0[11];          // gloss lumpy crack merge
uniform vec4 uM1[11];          // runny size - -
uniform vec2 uDoc;             // world size
uniform float uTpu;            // target pixels per world unit
vec2 corner(){ return vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; }
vec4 clip(vec2 w){ return vec4(w.x/uDoc.x*2.-1.,1.-w.y/uDoc.y*2.,0.,1.); }
const vec4 AWAY=vec4(3.,3.,3.,1.);
`;

/** shared by both goo passes. K = kernel radius / particle radius */
const GOO = (radius) => `
  int m=int(a1.w+.5); vec4 M=uM0[m];
  if(M.w<.001){ gl_Position=AWAY; return; }
  float air=max(a0.z,0.), r=a0.w*(1.+min(air,500.)*.0018);
  float R=max(${radius},1.75/uTpu);
  float sp=length(a2.zw), st=1.+min(sp*.0012,1.5)*(air>.5?1.:uM1[m].x*.55);
  vec2 ax=sp>1.?a2.zw/sp:vec2(1.,0.), q=corner();
  vec2 off=ax*q.x*R*st+vec2(-ax.y,ax.x)*q.y*R/sqrt(st);
  gl_Position=clip(a0.xy+off); vQ=q;
`;

export const GOO_VS = ATTR + `
out vec2 vQ; flat out vec3 vC; flat out vec4 vM; flat out vec4 vE;
void main(){ ${GOO('r*mix(1.6,2.65,M.w)')}
  int fx=int(a2.x+.5);
  // no two bits of poo are quite the same brown
  float j=a2.y-.5, k=fract(a2.y*7.31)-.5;
  vC=clamp(a1.rgb*(1.+j*.16)*(1.+vec3(.05,0.,-.07)*k*2.),0.,1.);
  vM=vec4(M.xyz,a2.y);
  vE=vec4(float(fx&1),float((fx>>1)&1),m==7?1.:0.,(1.+min(air,60.)*.03)*share());
}`;

export const GOO_FS = `
in vec2 vQ; flat in vec3 vC; flat in vec4 vM; flat in vec4 vE;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
#if FULL
layout(location=2) out vec4 o2;
#endif
${NOISE}
void main(){
  float d=1.-dot(vQ,vQ); if(d<=0.)discard;
  float w=d*d;
  // lumpy stuff has a ragged outline that travels with the lump
  if(vM.y>.05) w*=max(0.,1.+vM.y*(vn(vQ*2.4+vM.w*91.)-.5)*1.7);
#if FULL
  if(vE.z>.5){ o0=vec4(0); o1=vec4(0); o2=vec4(0,0,w,0)*S0; return; }
#endif
  w*=vE.w; float wc=w*w;
  o0=vec4(vC,1.)*wc*S0; o1=vec4(1.,vM.xyz)*w*S0;
#if FULL
  o2=vec4(vE.xy*w,0.,0.)*S0;
#endif
}`;

export const DENS_VS = ATTR + `
out vec2 vQ; flat out float vD;
void main(){ ${GOO('r*5.4')}
  if(m==7){ gl_Position=AWAY; return; }
  vD=.72*r*(1.-.5*uM1[m].x*uM1[m].x)*a3.x*a3.x*share()*(1.+M.y*(a2.y-.5)*1.5);
}`;
export const DENS_FS = `
in vec2 vQ; flat in float vD; layout(location=0) out vec4 o0;
void main(){ float d=1.-dot(vQ,vQ); if(d<=0.)discard; o0=vec4(vD*d*d*S1,0.,0.,1.); }`;

/** soft shadow under anything in the air: slides away from the light and blurs with height */
export const AIR_VS = ATTR + `
out vec2 vQ; flat out float vD;
void main(){
  float z=a0.z; if(z<=.5||int(a1.w+.5)==7){ gl_Position=AWAY; return; }
  float R=a0.w*(1.5+z*.012); vQ=corner();
  vD=min(1.,2.6*a0.w*a0.w/(R*R))*a3.x;
  gl_Position=clip(a0.xy+vec2(.42,.55)*min(z,260.)*.55+vQ*R);
}`;
export const AIR_FS = `
in vec2 vQ; flat in float vD; layout(location=0) out vec4 o0;
void main(){ float d=1.-dot(vQ,vQ); if(d<=0.)discard; o0=vec4(vD*d); }`;

export const SOLID_VS = ATTR + `
out vec2 vP; flat out vec3 vC; flat out vec4 vM; flat out vec4 vE; flat out int vMat;
void main(){
  int m=int(a1.w+.5); vec4 M=uM0[m];
  if(M.w>=.001||(m==0)!=(PELLETS==1)){ gl_Position=AWAY; return; }
  float r=a0.w*(1.+min(max(a0.z,0.),500.)*.0022);
  vP=corner()*r*(m==9?1.75:m==8?1.62:m==10?1.2:1.18);
  gl_Position=clip(a0.xy+vP);
  gl_Position.z=1.-float(gl_InstanceID+1)/16384./2.; // later ones lie on top
  int fx=int(a2.x+.5);
  vC=a1.rgb; vMat=m; vM=vec4(M.xyz,a2.y);
  // rolls as it travels; depends only on where it is, so it does not jump when it dries
  vE=vec4(r,a2.y*6.2832+(a0.x-a0.y)*.035,float(fx&3),a3.x);
}`;

/** the little sculptures. Compiled twice: pellets, which come in thousands, must not pay for the cube and
 *  corn code (GPUs often run every branch of a shader this small).
 *  p in world units, y down, light from the upper left */
const SOLID = `
in vec2 vP; flat in vec3 vC; flat in vec4 vM; flat in vec4 vE; flat in int vMat;
struct Solid { float cov; float h; vec3 c; float gloss; };
mat3 tilt(float yaw,float a){ float c=cos(yaw),s=sin(yaw),ca=cos(a),sa=sin(a);
  return mat3(c,s*ca,s*sa, -s,c*ca,c*sa, 0.,-sa,ca); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
/** height of the top of a box over p, and how steep it is there */
vec2 cubeTop(mat3 R,vec2 p,float s,float k){
  float t=1e3,sl=1.;
  for(int i=0;i<3;i++){ vec3 n=R[i]; if(n.z<0.)n=-n; float z=max(n.z,.12),v=(s-dot(n.xy,p))/z; if(v<t)sl=length(n.xy)/z; t=smin(t,v,k); }
  return vec2(t,sl); }
Solid solid(){
  float r=vE.x,sd=vM.w; float c=cos(vE.y),s=sin(vE.y);
  vec2 q=mat2(c,-s,s,c)*vP/r; Solid o; o.gloss=vM.x; o.c=vC*(1.+(sd-.5)*.22);
#if PELLETS==0
  if(vMat==9){ // wombat cube: a tilted rounded box, three faces showing
    float hs=r*.86; mat3 R=tilt(vE.y*.35+sd*3.,.5+.25*fract(sd*5.));
    vec2 p=vP+(vec2(fbm(vP*.35+sd*50.),fbm(vP*.35+sd*70.))-.5)*r*.12;
    vec2 A=cubeTop(R,p,hs,r*.3),B=cubeTop(R,-p,hs,r*.3); float a=A.x;
    o.cov=clamp((A.x+B.x)*uPpu/max(A.y+B.y,.3)+.5,0.,1.);
    float g=fbm(vP*.5+sd*90.); o.h=max(0.,hs+a)+(g-.5)*r*.16;
    o.c*=.82+.36*g; o.c=mix(o.c,o.c*1.5+.05,smoothstep(.62,.8,vn(vP*vec2(.5,1.6)+sd*30.))*.45);
    return o;
  }
  if(vMat==8){ // corn: fat crown, dent, pale pointed tip
    q/=1.55; float w=.46+.36*smoothstep(-1.05,.35,q.y);
    float d=pow(pow(abs(q.x)/w,2.5)+pow(abs(q.y),2.5),.4);
    o.cov=clamp((1.-d)*r*uPpu*.9+.5,0.,1.);
    float dent=exp(-dot(q*vec2(2.6,2.2)-vec2(0.,1.1),q*vec2(2.6,2.2)-vec2(0.,1.1))*1.6);
    o.h=r*1.15*sqrt(max(0.,1.-d*d*d))-r*.34*dent;
    o.c=mix(o.c,vec3(.98,.93,.74),smoothstep(-.25,-.95,q.y)*.85); o.c*=1.-.16*dent; o.c*=.94+.12*vn(q*3.+sd*9.);
    return o;
  }
  if(vMat==10){ float d=length(q*vec2(1.35,.95)); o.cov=clamp((1.-d)*r*uPpu*.8+.5,0.,1.);
    o.h=r*.8*sqrt(max(0.,1.-d*d)); o.c*=.85+.3*vn(q*vec2(7.,1.)+sd*30.); return o; }
#else
  // rabbit pellet: almost round, dented, packed with bits of hay
  float rr=1.05+.13*(vn(q*1.1+sd*40.)-.5);
  float d=length(q*vec2(1.+.14*(sd-.5),1.-.14*(sd-.5)))/rr; if(d>1.15){ o.cov=0.; o.h=0.; return o; }
  o.cov=clamp((1.-d)*r*uPpu+.5,0.,1.);
  float g=vn(q*1.9+sd*80.)*.65+vn(q*4.3+sd*30.)*.35; vec2 hq=mat2(.8,.6,-.6,.8)*q;
  float hay=smoothstep(.66,.86,vn(hq*vec2(1.6,8.)+sd*60.));
  o.h=r*1.35*sqrt(max(0.,1.-d*d))+(g-.5)*r*.5*smoothstep(1.,.6,d)+hay*r*.05;
  o.c*=.72+.56*g; o.c=mix(o.c,o.c*1.7+.06,hay*.5);
#endif
  return o; }
`;

/** Solids into the painting: reads the block's scratch copy, writes the layer. */
export const SOLID_BAKE_FS = `
${NOISE}${STATE}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
uniform ivec2 uOff;
${SOLID}
void main(){
  Solid b=solid(); float cov=b.cov*vE.w; if(cov<.02)discard;
  S s=flatten_(loadS(ivec2(gl_FragCoord.xy)-uOff));
  float n=cov+s.bcov*(1.-cov); s.bc=mix(s.bc,b.c,cov/max(n,.001)); s.bcov=n;
  s.H=mix(s.H,min(s.H,40.)*.92+b.h,cov);
  if(cov>.5){ s.kind=1; s.gloss=b.gloss; s.lumpy=vM.y; s.crack=0.; s.t=uNow; s.water=0.; s.stamp=uStamp;
    s.glow=mod(vE.z,2.); s.spark=floor(vE.z/2.); }
  storeS(s,.5,o0,o1,o2,o3); }`;

/** Solids still loose: drawn over the composed picture (alpha blended per target). */
export const SOLID_LIVE_FS = `
${NOISE}${STATE}${FIELD}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
uniform float uEdge;
${SOLID}
void main(){
  Solid b=solid(); float cov=b.cov*vE.w;
  // drawn twice: bodies without blending (it is very slow on Intel), then only the soft outlines with it
  if(uEdge<.5?cov<.97:(cov<.02||cov>=.97))discard;
  // what it rests on: the painting plus the loose goo there, height only
  vec4 g=dec2(texelFetch(uL2,ivec2(gl_FragCoord.xy),0)); vec2 uv=gl_FragCoord.xy/uDocPx;
  float w=tx(uF1,uv).x*FW,dn=tx(uFD,uv).x*FD, c0=topCov(g.z);
  float H=g.x; if(c0>.5&&uNow-g.y>2.4){ H+=topH(g.z,g.w); g.zw=vec2(0.); }
  H+=topH(g.z+w,g.w+dn)*topCov(g.z+w);
  o0=vec4(b.c,cov);
  o1=encC1(vec4(min(H,40.)*.92+b.h,b.gloss,0.,cov));
  o2=vec4(mod(vE.z,2.),floor(vE.z/2.),0.,cov); }`;
