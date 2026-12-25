// Particles -> pixels. Goo is summed into coarse field buffers (kernels overlap and fuse) and leaves its
// single beads in a separate relief map (MAX blended), which is what keeps one log apart from the next in
// a heap. Solids (pellets, corn, cubes, seeds) are drawn one by one as little height-field impostors.
// Every vertex shader sees every particle and throws away the ones that are not its kind.
// All surface detail is computed in the particle's own frame: noise fixed to the screen would swim.
import { NOISE, SCALE, FIELD } from './glsl.js';

export const ATTR = `
layout(location=0) in vec4 a0; // x y z r
layout(location=1) in vec4 a1; // rgb mat
layout(location=2) in vec4 a2; // fx seed vx vy
layout(location=3) in vec4 a3; // a age vz owner (10 + original radius for a bit that is turning into a stain)
uniform vec4 uM0[11];          // gloss lumpy relief merge
uniform vec4 uM1[11];          // runny size - -
uniform vec2 uDoc;             // world size
uniform float uTpu;            // target pixels per world unit
vec2 corner(){ return vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; }
vec4 clip(vec2 w){ return vec4(w.x/uDoc.x*2.-1.,1.-w.y/uDoc.y*2.,0.,1.); }
bool bad(){ return !(abs(a0.x)+abs(a0.y)+abs(a0.w)<1e5&&abs(a2.z)+abs(a2.w)<1e6&&a1.r+a1.g+a1.b<1e3); }
const vec4 AWAY=vec4(3.,3.,3.,1.);
`;

/** shared by the goo passes: fast goo is drawn out along its path */
const GOO = (radius) => `
  int m=int(a1.w+.5); vec4 M=uM0[m];
  if(M.w<.001||bad()){ gl_Position=AWAY; return; }
  float r=a0.w, R=max(${radius},1.6/uTpu);
  float sp=length(a2.zw), st=1.+min(max(sp-120.,0.)*.0011,1.7)*(.3+.7*uM1[m].x);
  vec2 ax=sp>1.?a2.zw/sp:vec2(1.,0.), q=corner();
  gl_Position=clip(a0.xy+ax*q.x*R*st+vec2(-ax.y,ax.x)*q.y*R/sqrt(st)); vQ=q;
`;

export const GOO_VS = ATTR + `
out vec2 vQ; flat out vec3 vC; flat out vec4 vM; flat out vec2 vE;
void main(){ ${GOO('r*mix(1.5,2.5,pow(M.w,2.5))')}
  int fx=int(a2.x+.5);
  // no two bits of poo are quite the same brown
  float j=a2.y-.5, k=fract(a2.y*7.31)-.5;
  vC=clamp(a1.rgb*(1.+j*(.16+.24*M.y))*(1.+vec3(.05,0.,-.07)*k*2.),0.,1.);
  // whose it is shows most while it can still hit somebody
  float own=a3.w>2.5?0.:a3.w>1.5?1.:a3.w>.5?-1.:0.;
  own*=max(smoothstep(1.6,.5,a3.y),smoothstep(150.,500.,sp))*.8+.2;
  vM=vec4(M.x*mix(1.,.72,smoothstep(3.,14.,a3.y)),M.y,own*.5+.5,a2.y);
  vE=vec2(float(fx&1),float((fx>>1)&1));
}`;

export const GOO_FS = `
in vec2 vQ; flat in vec3 vC; flat in vec4 vM; flat in vec2 vE;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
#if FULL
layout(location=2) out vec4 o2;
#endif
${NOISE}${SCALE}
void main(){
  float d=1.-dot(vQ,vQ); if(d<=0.)discard;
  float w=d*d; vec3 c=vC; float wc=w*w;
  if(vM.y>.05){ // lumpy stuff has a ragged outline, uneven colour and the odd undigested bit
    float n=vn(vQ*2.4+vM.w*91.); w*=max(0.,1.+vM.y*(n-.5)*1.5); c*=1.+(n-.5)*.5*vM.y;
    float pick=fract(vM.w*53.7); vec2 b=vQ-(vec2(fract(vM.w*17.3),fract(vM.w*29.9))-.5)*.5;
    if(pick<.3*vM.y){ float k=smoothstep(.2,.1,length(b*vec2(1.,1.7))); wc+=k*5.; c=mix(c,pick<.12*vM.y?c*.35:c*1.5+.12,k); }
  }
  o0=vec4(c,1.)*wc*S0; o1=vec4(1.,vM.xyz)*w*S0;
#if FULL
  o2=vec4(vE*w,0.,0.)*S0;
#endif
}`;

export const DENS_VS = ATTR + `
out vec2 vQ; flat out float vD;
void main(){ ${GOO('r*4.6')}
  vD=r*(1.-.5*uM1[m].x*uM1[m].x)*clamp(a3.x,0.,1.);
}`;
export const DENS_FS = `
in vec2 vQ; flat in float vD; layout(location=0) out vec4 o0;
${SCALE}
void main(){ float d=1.-dot(vQ,vQ); if(d<=0.)discard; o0=vec4(vD*d*d*S1,0.,0.,1.); }`;

export const BUMP_VS = ATTR + `
out vec2 vQ; flat out vec3 vB;
void main(){ ${GOO('r*1.45')}
  if(M.z<.02){ gl_Position=AWAY; return; }
  vB=vec3(r*M.z,M.y,a2.y);
}`;
export const BUMP_FS = `
in vec2 vQ; flat in vec3 vB; layout(location=0) out vec4 o0;
${NOISE}${SCALE}
void main(){ float d=1.-dot(vQ,vQ); if(d<=0.)discard;
  float n=(vn(vQ*1.6+vB.z*77.)-.5)*vB.y; o0=vec4(max(0.,vB.x*(sqrt(d)+n*.7*d))*SB,sqrt(d),0.,1.); }`;

export const SOLID_VS = ATTR + `
out vec2 vP; flat out vec3 vC; flat out vec4 vM; flat out vec4 vE; flat out int vMat;
void main(){
  int m=int(a1.w+.5); vec4 M=uM0[m];
  if(M.w>=.001||(m==0)!=(PELLETS==1)||bad()){ gl_Position=AWAY; return; }
  float r=max(a0.w,.4);
  vP=corner()*r*(m==9?1.75:m==8?1.62:m==10?1.2:1.18);
  vec2 off=vP; float sp=length(a2.zw);
  if(sp>250.){ vec2 ax=a2.zw/sp; off+=ax*dot(ax,vP)*min((sp-250.)*.0005,.6); }
  gl_Position=clip(a0.xy+off);
  gl_Position.z=1.-float(gl_InstanceID+1)/16384./2.; // later ones lie on top
  int fx=int(a2.x+.5);
  vC=a1.rgb; vMat=m; vM=vec4(M.xyz,a2.y);
  float own=a3.w>2.5?0.:a3.w>1.5?1.:a3.w>.5?-1.:0.; own*=max(smoothstep(1.6,.5,a3.y),smoothstep(150.,500.,sp))*.8+.2;
  // rolls as it travels
  vE=vec4(r,a2.y*6.2832+(a0.x-a0.y)*.035,float(fx&3),own*.5+.5);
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
    vec2 p=vP+(vec2(vn(vP*.35+sd*50.),vn(vP*.35+sd*70.))-.5)*r*.12;
    vec2 A=cubeTop(R,p,hs,r*.3),B=cubeTop(R,-p,hs,r*.3); float a=A.x;
    o.cov=clamp((A.x+B.x)*uPpu/max(A.y+B.y,.3)+.5,0.,1.);
    float g=fbm(vP*.5+sd*90.); o.h=max(0.,hs+a)+(g-.5)*r*.16;
    o.c*=.82+.36*g;
    return o;
  }
  if(vMat==8){ // corn: fat crown, dent, pale pointed tip
    q/=1.55; float w=.46+.36*smoothstep(-1.05,.35,q.y);
    float d=pow(pow(abs(q.x)/w,2.5)+pow(abs(q.y),2.5),.4);
    o.cov=clamp((1.-d)*r*uPpu*.9+.5,0.,1.);
    float dent=exp(-dot(q*vec2(2.6,2.2)-vec2(0.,1.1),q*vec2(2.6,2.2)-vec2(0.,1.1))*1.6);
    o.h=r*1.3*sqrt(max(0.,1.-d*d*d))-r*.34*dent;
    o.c=mix(o.c,vec3(.98,.93,.74),smoothstep(-.25,-.95,q.y)*.85); o.c*=1.-.16*dent;
    return o;
  }
  { float d=length(q*vec2(1.35,.95)); o.cov=clamp((1.-d)*r*uPpu*.8+.5,0.,1.);
    o.h=r*.8*sqrt(max(0.,1.-d*d)); o.c*=.85+.3*vn(q*vec2(7.,1.)+sd*30.); return o; }
#else
  // rabbit pellet: almost round, dented, packed with bits of hay
  float rr=1.05+.13*(vn(q*1.1+sd*40.)-.5);
  float d=length(q*vec2(1.+.14*(sd-.5),1.-.14*(sd-.5)))/rr; if(d>1.15){ o.cov=0.; o.h=0.; return o; }
  o.cov=clamp((1.-d)*r*uPpu+.5,0.,1.);
  float g=vn(q*1.9+sd*80.)*.65+vn(q*4.3+sd*30.)*.35; vec2 hq=mat2(.8,.6,-.6,.8)*q;
  float hay=smoothstep(.66,.86,vn(hq*vec2(1.6,8.)+sd*60.));
  o.h=r*1.35*sqrt(max(0.,1.-d*d))+(g-.5)*r*.4*smoothstep(1.,.6,d);
  o.c*=.72+.56*g; o.c=mix(o.c,o.c*1.7+.06,hay*.5);
#endif
  return o; }
`;

/** Drawn over the composed goo (alpha blended per target). */
export const SOLID_FS = `
${NOISE}${SCALE}${FIELD}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
uniform float uEdge;
${SOLID}
void main(){
  Solid b=solid(); float cov=b.cov;
  // drawn twice: bodies without blending (it is very slow on Intel), then only the soft outlines with it
  if(uEdge<.5?cov<.97:(cov<.02||cov>=.97))discard;
  o0=vec4(b.c,cov);
  o1=vec4((min(gooH(gl_FragCoord.xy/uDocPx),30.)*.8+b.h)/HS,b.gloss,vE.w,cov);
  o2=vec4(mod(vE.z,2.),floor(vE.z/2.),0.,cov); }`;

/** What is left when a bit's life is over: a flat patch, built up over a few frames. */
export const STAIN_VS = ATTR + `
out vec2 vQ; flat out vec4 vC;
void main(){
  if(bad()||a3.w<10.){ gl_Position=AWAY; return; }
  float R=max((a3.w-10.)*4.4,2.5/uTpu); vQ=corner(); vC=vec4(a1.rgb,a2.y);
  gl_Position=clip(a0.xy+vQ*R); }`;
export const STAIN_FS = `
in vec2 vQ; flat in vec4 vC; layout(location=0) out vec4 o0; uniform float uInc;
${NOISE}
void main(){ float d=1.-dot(vQ,vQ); if(d<=0.)discard;
  float w=d*(.55+.9*vn(vQ*2.2+vC.a*57.)); w=1.-pow(1.-clamp(w,0.,1.)*.8,uInc); o0=vec4(vC.rgb*w,w); }`;
