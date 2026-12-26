/* The one-time clay bake for the live test (see CONTRACT.md: BakeResult).

   Every object is a list of soft lumps (signed distances), ray-marched once when the room loads. Grown out of ../styles/clayset.js.
   Sculpting units: 1 unit = 100 "cm"; the plane z = 0 is the plane of play, where 1 cm = 0.8 world px. x right, y up, z to the viewer.

   far, fg      finished pictures: lit through a 3D volume with bounces, hazed, photographed through a wide lens.
   wall, set    not lit: albedo with contact shading, plus relief (normal and height) for the live renderer.
   sprites      the same as relief, seen straight on (no perspective), so they can be moved and stacked freely.
   solid, clay  the sculptures cut along the plane of play / their silhouette, sampled on the 320 x 180 grid. */
import { W as OW, H as OH, CELL, GW, GH, CUBE, MAT } from './consts.js';

const W = 1600, H = 900, Q = OW / W;                      // the set is laid out on a 1600 x 900 picture and printed at 1280 x 720
const MAXN = 64, EZ = 19, EX = 8, EY = 4.7;               // the eye
const NX = 300, NY = 184, NZ = 176, VX = .06, ZF = 2.6, ZB = -3.3, S0 = (ZF - ZB) / VX, LA = 26, ML = 7;   // the light volume

const C = {
  white: [244, 238, 224], bone: [233, 221, 198], oat: [213, 196, 168], putty: [184, 166, 144], grey: [146, 138, 130], char: [56, 49, 52], ink: [47, 33, 43],
  teal: [16, 152, 152], tealD: [10, 82, 92], tealL: [122, 192, 184], choc: [98, 54, 35], cocoa: [70, 38, 28], wal: [140, 86, 54], caramel: [186, 128, 86],
  aub: [70, 30, 68], plum: [106, 42, 100], mauve: [164, 122, 156], pink: [240, 34, 122], pinkL: [247, 142, 176], rose: [208, 124, 132],
  suit: [40, 154, 156], horn: [86, 200, 194], olive: [140, 140, 62], oliveD: [84, 94, 44], claw: [206, 204, 104], peach: [238, 156, 138], slate: [104, 114, 148], slateL: [104, 132, 186], amber: [226, 160, 100], mustard: [222, 172, 62], tomato: [198, 58, 46], pipe: [166, 102, 66], toad: [168, 134, 104]
};
C.face = [226, 146, 160]; C.faceL = [240, 178, 186];       // the original Kengo's bubble-gum pink

/* ------------------------------------------------------------------ shaders */
const VS = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const BASE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
const vec3 EYE=vec3(${EX}.,${EY},${EZ}.);
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 ray(vec2 px){ return normalize(vec3(px*.01,0.)-EYE); }
uniform float uScale, uOrtho;
/* the point seen at pixel i, at depth z; sprites are seen straight on, everything else through the lens */
vec3 pos(ivec2 i, float z){ vec2 q=(vec2(i)+.5)/uScale; if(uOrtho>.5) return vec3(q*.01,z); vec3 r=ray(q); return EYE+r*(EYE.z-z)/-r.z; }
float lum(vec3 c){ return dot(c,vec3(.25,.6,.15)); }
`;
  /* One program does two jobs. uMode 0: march a lump list into the G-buffer. uMode 1: write one slice of its distance and colour into the volume. */
const TRACE = BASE + `
uniform int uN, uMode, uRow; uniform sampler2D tP;
#define LP(i,j) texelFetch(tP,ivec2((i)*6+(j),uRow),0)
uniform vec3 uA; uniform mat3 uR;
uniform float uSc, uLump, uSeed, uSoft, uFront, uBack, uId, uZ;
layout(location=0) out vec4 oZ; layout(location=1) out vec4 oN; layout(location=2) out vec4 oC;
vec3 qrot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
float bez(vec3 p, vec3 B, vec3 K, out float t){
  vec3 a=B, b=K-2.*B, c=a*2., d=-p; float kk=1./dot(b,b), kx=kk*dot(a,b), ky=kk*(2.*dot(a,a)+dot(d,b))/3., kz=kk*dot(d,a);
  float P=ky-kx*kx, q=kx*(2.*kx*kx-3.*ky)+kz, h=q*q+4.*P*P*P;
  if(h>=0.){ h=sqrt(h); vec2 x=(vec2(h,-h)-q)*.5; vec2 u=sign(x)*pow(abs(x),vec2(1./3.)); t=clamp(u.x+u.y-kx,0.,1.); return length(d+(c+b*t)*t); }
  float z=sqrt(-P), v=acos(clamp(q/(P*z*2.),-1.,1.))/3., m=cos(v), n=sin(v)*1.7320508; vec2 s=clamp(vec2(m+m,-n-m)*z-kx,0.,1.);
  float d1=length(d+(c+b*s.x)*s.x), d2=length(d+(c+b*s.y)*s.y); t=d1<d2?s.x:s.y; return min(d1,d2); }
int gId; float gDep;
float map(vec3 p){
  float d=1e3, whole=1e3; gId=-1; gDep=0.;
  for(int i=0;i<uN;i++){
    vec4 M=LP(i,5), K=LP(i,4); float lb=length(p-M.xyz)-M.w; bool cut=K.y>.5;
    if(lb>.4+K.x+(cut?0.:uSoft)){ if(!cut) whole=d=min(d,lb); continue; }
    vec4 A=LP(i,0), Q=LP(i,1), S=LP(i,2); vec3 q=p-A.xyz; float e, t; int ty=int(A.w+.5);
    if(ty==2){ e=bez(q,S.xyz,Q.xyz,t); e-=mix(S.w,Q.w,t); }
    else if(ty==6){ t=clamp(dot(q,Q.xyz)/dot(Q.xyz,Q.xyz),0.,1.); e=length(q-Q.xyz*t)-mix(S.w,Q.w,t); }
    else { q=qrot(Q,q);
      if(ty==0){ float k0=length(q/S.xyz), k1=length(q/(S.xyz*S.xyz)); e=k0*(k0-1.)/max(k1,1e-4); }
      else if(ty==1){ vec3 w=abs(q)-S.xyz+S.w; e=length(max(w,0.))+min(max(w.x,max(w.y,w.z)),0.)-S.w; }
      else if(ty==3){ e=length(vec2(length(q.xy)-S.x,q.z*S.z))-S.y; }
      else if(ty==4){ vec2 w=vec2(length(q.xy)-S.x,abs(q.z)-S.y)+S.w; e=length(max(w,0.))+min(max(w.x,w.y),0.)-S.w; }
      else { float rr=length(q.xy), an=atan(q.y,q.x)/6.2832+.5, k=clamp(floor(rr/S.x-an+.5),0.,S.y); e=(length(vec2(rr-(k+an)*S.x,q.z))-S.w*(.55+.45*min(1.,(k+an)/S.y*1.5)))*.85; }
    }
    float k=max(K.x,.0005);
    if(cut){ float g=max(k-abs(d+e),0.)/k, n=max(d,-e)+g*g*k*.25; if(-e>d-k*.25){ gId=i; gDep=-whole; } d=n; }
    else { e=max(e,lb); if(e<d) gId=i; float g=max(k-abs(d-e),0.)/k; d=min(d,e)-g*g*k*.25; whole=d; }
  }
  if(d<.3) d-=uLump*(vn(p*1.7+uSeed)-.5+.5*(vn(p*4.3+uSeed*1.7)-.5)+.16*(vn(p*11.+uSeed)-.5));
  return d; }
void main(){
  vec3 rd=vec3(0.), ro; float t=0., tb=1., e=.0035/min(uScale,1.), hit=.0012/min(uScale,1.), dep=0.; int st=0, id=0; vec3 p=vec3(0.), k=vec3(0.), n=vec3(0.);
  if(uMode==1){ vec2 X=gl_FragCoord.xy*${VX}-1.; ro=uR*(vec3(EYE.xy+(X-EYE.xy)*(EYE.z-uZ)/EYE.z,uZ)-uA)/uSc; }
  else if(uMode==2) ro=uR*(vec3(gl_FragCoord.xy/uScale*.01,uZ)-uA)/uSc;   // is this point of the plane z = uZ inside the clay?
  else if(uOrtho>.5){ ro=uR*(vec3(gl_FragCoord.xy/uScale*.01,uFront)-uA)/uSc; rd=uR*vec3(0.,0.,-1.); tb=(uFront-uBack)/uSc; }
  else { vec3 r=ray(gl_FragCoord.xy/uScale); t=(EYE.z-uFront)/-r.z/uSc; tb=(EYE.z-uBack)/-r.z/uSc; ro=uR*(EYE-uA)/uSc; rd=uR*r; }
  for(int i=0;i<140;i++){
    float d=map(st==0?ro+rd*t:p+k*e);
    if(uMode==1){ if(gId<0) discard; vec4 c=LP(gId,3); oZ=vec4(d*uSc); oC=vec4(sqrt(c.rgb),1.); gl_FragDepth=clamp(d*uSc*.1+.5,0.,1.); return; }
    if(uMode==2){ if(d>0.) discard; oZ=vec4(0.,uId,0.,0.); gl_FragDepth=.5; return; }
    if(st==0){ if(d<hit){ p=ro+rd*t; id=gId; dep=gDep; } else { t+=max(d*.82,hit); if(t>tb||i>=134) discard; continue; } }
    else n+=k*d;
    if(st==4) break;
    k=.5773*(2.*vec3(float(((st+3)>>1)&1),float((st>>1)&1),float(st&1))-1.); st++;
  }
  vec4 c=LP(id,3); float z=(transpose(uR)*p*uSc+uA).z;
  oZ=vec4(z,uId,0.,0.); oN=vec4(normalize(transpose(uR)*n),dep*uSc); oC=vec4(sqrt(c.rgb),c.w/8.); gl_FragDepth=clamp((14.-z)/60.,0.,1.); }`;
  /* the volumes, and rays through them */
const VOL = `
uniform sampler3D vD, vR; uniform vec4 uLp[${ML}], uLc[${ML}], uLn[${ML}]; uniform int uNL; uniform vec3 uEnv; uniform float uAmb;
vec3 uvw(vec3 p){ float s=EYE.z/max(EYE.z-p.z,.5); vec2 q=EYE.xy+(p.xy-EYE.xy)*s; float w=p.z>${ZB}?(${ZF}-p.z)/${VX}:${S0.toFixed(4)}+${LA}.*log(1.+(${ZB}-p.z)/${(VX * LA).toFixed(4)});
  return vec3((q+1.)/vec2(${(NX * VX).toFixed(3)},${(NY * VX).toFixed(3)}),w/${NZ}.); }
float cel(float z){ return ${VX}*(1.+.5*max(${ZB}-z,0.)/${(VX * LA).toFixed(4)}); }
bool outv(vec3 u){ return any(lessThan(u,vec3(0.)))||any(greaterThan(u,vec3(1.))); }
/* 1 if nothing stands between a and b */
float vis(vec3 a, vec3 b, float j){
  vec3 d=b-a; float L=length(d), t=.3*${VX}*j; d/=L;
  for(int i=0;i<56;i++){ if(t>=L-.08) return 1.; vec3 p=a+d*t; if(p.z>${ZF}){ if(d.z>=0.) return 1.; t+=(p.z-${ZF})/-d.z+.03; continue; }
    vec3 u=uvw(p); if(outv(u)) return 1.; float s=textureLod(vD,u,0.).r, c=cel(p.z); if(s<.3*c) return 0.; t+=max(s*.95,.5*c); }
  return 1.; }
/* what comes in from the open side of the set: a dim room with a white ceiling */
vec3 env(vec3 r){ if(uAmb>0.) return vec3(mix(.78,1.06,smoothstep(-.6,.8,r.y))); float f=smoothstep(-.25,.5,r.z); return uEnv*mix(.10,1.,f)*mix(vec3(.55,.45,.42),vec3(1.12,1.12,1.16),smoothstep(-.6,.8,r.y)); }
vec3 gather(vec3 a, vec3 d, float j){
  float t=.3*${VX}*j;
  for(int i=0;i<44;i++){ vec3 p=a+d*t; if(p.z>${ZF}){ if(d.z>=0.) return env(d); t+=(p.z-${ZF})/-d.z+.03; continue; }
    vec3 u=uvw(p); if(outv(u)) return env(d)*(p.z<-4.?.4:1.); float s=textureLod(vD,u,0.).r, c=cel(p.z);
    if(s<.4*c){ if(uAmb>0.) return vec3(uAmb); vec4 r=textureLod(vR,u,0.); return r.rgb/max(r.a,.08); } t+=max(s*.95,.5*c); }
  return vec3(0.); }
vec3 cosdir(vec3 n, vec2 h){ float a=6.2832*h.x, z=2.*h.y-1., s=sqrt(max(1.-z*z,0.)); return normalize(n*1.001+vec3(s*cos(a),s*sin(a),z)); }
vec3 lpoint(int i, vec3 h){ vec4 P=uLp[i]; vec3 N=uLn[i].xyz;
  if(uLn[i].w>.5){ vec3 U=normalize(cross(vec3(0,1,0),N)), V=cross(N,U); float a=6.2832*h.x, r=P.w*sqrt(h.y); return P.xyz+(U*cos(a)+V*sin(a))*r; }
  float a=6.2832*h.x, z=2.*h.y-1., s=sqrt(max(1.-z*z,0.)); return P.xyz+P.w*vec3(s*cos(a),s*sin(a),z); }
/* radiant intensity toward d (from the lamp) over distance squared */
vec3 lpow(int i, vec3 p){ vec3 d=p-uLp[i].xyz; float q=dot(d,d); vec3 c=uLc[i].rgb/(q+.25+uLp[i].w*uLp[i].w); if(uLn[i].w>.5) c*=pow(max(dot(d,uLn[i].xyz)/sqrt(q),0.),1.5); return c; }
`;
  /* light leaving every surface cell: lamps first, then bounces off the previous solution */
const RAD = BASE + VOL + `
uniform sampler3D vA; uniform float uSl; uniform int uB; out vec4 o;
void main(){
  vec2 X=gl_FragCoord.xy*${VX * 2}-1.; float w=(uSl+.5)*2., z=w<${S0.toFixed(4)}?${ZF}-w*${VX}:${ZB}-${(VX * LA).toFixed(4)}*(exp((w-${S0.toFixed(4)})/${LA}.)-1.);
  vec3 p=vec3(EYE.xy+(X-EYE.xy)*(EYE.z-z)/EYE.z,z); float c=cel(z), d=textureLod(vD,uvw(p),0.).r; o=vec4(0.); if(abs(d)>2.6*c) return;
  float e=c; vec3 n=vec3(textureLod(vD,uvw(p+vec3(e,0,0)),0.).r-textureLod(vD,uvw(p-vec3(e,0,0)),0.).r,textureLod(vD,uvw(p+vec3(0,e,0)),0.).r-textureLod(vD,uvw(p-vec3(0,e,0)),0.).r,textureLod(vD,uvw(p+vec3(0,0,e)),0.).r-textureLod(vD,uvw(p-vec3(0,0,e)),0.).r);
  if(dot(n,n)<1e-8) return; n=normalize(n); vec3 s=p-n*d; vec4 a=textureLod(vA,uvw(s),0.); if(a.a<.02) return; vec3 al=a.rgb/a.a; al*=al;
  vec3 q=s+n*1.5*c, E=vec3(0.);
  for(int i=0;i<uNL;i++){ vec3 pw=lpow(i,s); if(lum(pw)<.004) continue; for(int j=0;j<3;j++){ vec3 h=h33(gl_FragCoord.xyx+vec3(uSl,float(i*7+j),3.)), b=lpoint(i,h); float nl=dot(normalize(b-s),n); if(nl>0.) E+=pw*nl*vis(q,b,h.z)/3.; } }
  if(uB>0){ vec3 g=vec3(0.); for(int j=0;j<28;j++){ vec3 h=h33(vec3(gl_FragCoord.xy,uSl*3.+float(j)+float(uB)*57.)); g+=gather(q,cosdir(n,fract(h.xy+vec2(.7549,.5698)*float(j))),h.z); } E+=g/28.; }
  else E+=uEnv*.35;
  o=vec4(al*E,1.); }`;
  /* the light arriving at each visible point: soft visibility of the two key lights, a gathered bounce with its mean direction, and light scattered by the haze on the way */
const LIGHT = BASE + VOL + `
uniform sampler2D g0,g1; uniform int uStep,uS,uI0,uTot; uniform vec2 uFog;
layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; layout(location=2) out vec4 oF;
void main(){
  ivec2 ip=ivec2(gl_FragCoord.xy)*uStep+uStep/2; vec4 a=texelFetch(g0,ip,0); if(a.g<0.) discard; vec3 n=texelFetch(g1,ip,0).xyz;
  vec3 r=ray((vec2(ip)+.5)/uScale); float tS=(EYE.z-a.r)/-r.z, tA=max((EYE.z-${ZF})/-r.z,.5); vec3 p=EYE+r*tS; float c=cel(p.z); vec3 q=p+n*1.55*c;
  vec4 A=vec4(0.), B=vec4(0.), F=vec4(0.); vec3 h0=h33(vec3(gl_FragCoord.xy,7.));
  for(int s=0;s<uS;s++){ float k=float(uI0+s); vec3 h=fract(h0+k*vec3(.8191725,.6710436,.5497005)), h2=fract(h0.yzx+k*vec3(.7548777,.5698403,.3819660));
    vec3 d=cosdir(n,h.xy), L=gather(q,d,h.z); L*=min(1.,5./max(lum(L),.001)); A.rgb+=L; B.xyz+=d*lum(L);
    vec3 b=lpoint(0,h2); if(uAmb>0.) continue; if(dot(b-p,n)>-.4) B.w+=vis(q,b,h.z);
    b=lpoint(1,h2.zxy); if(dot(b-p,n)>-.4&&dot(p-b,uLn[1].xyz)>0.) A.w+=vis(q,b,h.x);
    for(int i=2;i<uNL;i++){ vec3 pw=lpow(i,p); if(lum(pw)<.006) continue; b=lpoint(i,h2.yzx); vec3 l=normalize(b-p); float nl=dot(l,n); if(nl>0.){ pw*=nl*vis(q,b,h.y); A.rgb+=pw; B.xyz+=l*lum(pw); } }
    if(tS>tA){ float t=mix(tA,tS,h2.y); vec3 x=EYE+r*t; int i=int(k)%3; if(i==2) i=2+(int(k)/3)%max(uNL-2,1); if(i<uNL){ vec3 pw=lpow(i,x); F.rgb+=pw*vis(x,lpoint(i,h),h2.z)*(i<2?3.:3.*float(max(uNL-2,1)))*(i==1?uFog.y:uFog.x)*(tS-tA); } } }
  float w=1./float(uTot); oA=A*w; oB=B*w; oF=vec4(F.rgb*w,w*float(uS)); }`;
const SMOOTH = BASE + `
uniform sampler2D g0,g1,tA,tB,tF; uniform int uStep,uJ; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; layout(location=2) out vec4 oF;
void main(){ ivec2 c=ivec2(gl_FragCoord.xy), sz=textureSize(g0,0)-1; vec4 a=texelFetch(g0,c*uStep+uStep/2,0); if(a.g<0.) discard; vec3 n=texelFetch(g1,c*uStep+uStep/2,0).xyz, r=ray((vec2(c*uStep)+.5)/uScale), p=r*(EYE.z-a.r)/-r.z;
  vec4 A=vec4(0.), B=A, F=A; float w=0., wf=0., px=.01*(EYE.z-a.r)/EYE.z*float(uStep)/uScale;
  for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ ivec2 q=c+ivec2(x,y)*uJ, g=q*uStep+uStep/2; if(any(lessThan(g,ivec2(0)))||any(greaterThan(g,sz))) continue; vec4 b=texelFetch(g0,g,0); if(b.g<0.) continue;
    vec3 m=texelFetch(g1,g,0).xyz, s=ray((vec2(g)+.5)/uScale); vec3 e=s*(EYE.z-b.r)/-s.z-p; float k=exp(-float(x*x+y*y)*.35), f=k*exp(-abs(b.r-a.r)*1.5); k*=pow(max(dot(n,m),0.),12.)*exp(-abs(dot(e,n))/(px*float(uJ)*.8+.01))+1e-5;
    A+=texelFetch(tA,q,0)*k; B+=texelFetch(tB,q,0)*k; w+=k; F+=texelFetch(tF,q,0)*f; wf+=f; }
  oA=A/w; oB=B/w; oF=F/max(wf,1e-4); }`;
  /* what hands leave behind: pressed facets, thumb dents, ridges of a print inside some of them, drag marks, pits */
const HEIGHT = BASE + `
uniform sampler2D g0,g2; uniform vec4 uO[128]; out vec4 o;
void main(){ ivec2 ip=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(g0,ip,0); o=vec4(0.); if(a.g<0.) return; float m=texelFetch(g2,ip,0).a*8.; if(m>.5&&m<1.5||m>2.5) return;
  vec4 O=uO[int(a.g+.5)]; float uSeed=O.x, uCell=O.y, uDent=O.z; vec3 p=pos(ip,a.r);
  vec3 g=p/uCell+uSeed, i0=floor(g), f=fract(g); float h=0., b1=9.; vec3 bq=vec3(0.), br=vec3(0.);
  for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec3 c=vec3(x,y,z), r=h33(i0+c), q=c+r*.8+.1-f; float d2=dot(q,q); vec3 s=fract(r*7.31);
    h-=(s.x>.45?.085:.025)*s.y*pow(max(1.-d2*.826,0.),6.);
    if(d2<b1){ b1=d2; bq=q; br=s; } }
  { vec3 u=p/uCell*2.1+uSeed*3.; h-=.045*vn(u)+.02*vn(u*2.3); }
  h*=uCell*uDent;
  float ridge=0.; if(br.z>.42){ vec3 q=bq*uCell; q+=.03*sin(q.yzx*17.+br*9.); q*=mix(vec3(1.,1.55,1.),vec3(1.5,1.,1.),br.x); q.x+=.09; ridge=sin(length(q)*190.)*smoothstep(.20,.05,b1); }
  h+=ridge*.0016*smoothstep(.35,.6,vn(p*3.1+uSeed*3.));
  float dr=vn(vec3(p.x*5.,p.y*46.+p.x*9.,p.z*5.)+uSeed); h+=.0040*dr*smoothstep(.50,.75,vn(p*2.1+9.+uSeed));
  h+=.0050*vn(p*21.)+.0030*vn(p*47.);
  h-=.007*smoothstep(.84,.95,vn(p*15.+4.*uSeed));
  o=vec4(h); }`;
const SURF = `float cav=0.; ivec2 sz=textureSize(g0,0)-1;
if(wax){
  al*=.88+.24*vn(p*2.3+seed*2.); al=mix(al,al*al*1.15+al*.12,.45*smoothstep(.55,.8,vn(vec3(p.x*3.,p.y*8.,p.z*3.)+seed*5.)));
  vec3 cg=floor(p*8.5+seed), cr=h33(cg); if(cr.x>.965){ float s=length((fract(p*8.5+seed)-.25-.5*cr.zxy)*vec3(1.,.7+.6*cr.y,1.)); al=mix(al,cr.y>.55?vec3(.74,.66,.54):cr.y>.3?vec3(.10,.03,.05):vec3(.02,.26,.28),.7*smoothstep(.17,.11,s)); }
  /* bump from the height image */
  float h=texelFetch(gH,ip,0).r; vec3 S[2]; float dh[2]; for(int i=0;i<2;i++){ ivec2 o=i==0?ivec2(1,0):ivec2(0,1), i1=min(ip+o,sz), i2=max(ip-o,ivec2(0)); vec4 q1=texelFetch(g0,i1,0), q2=texelFetch(g0,i2,0); bool ok1=q1.g==a.g&&abs(q1.r-z)<.12, ok2=q2.g==a.g&&abs(q2.r-z)<.12;
    vec3 e1=ok1?pos(i1,q1.r):p, e2=ok2?pos(i2,q2.r):p; float h1=ok1?texelFetch(gH,i1,0).r:h, h2=ok2?texelFetch(gH,i2,0).r:h; S[i]=e1-e2; dh[i]=h1-h2; }
  vec3 R1=cross(S[1],n0), R2=cross(n0,S[0]); float de=dot(S[0],R1); vec3 g=sign(de)*(dh[0]*R1+dh[1]*R2); g*=min(1.,abs(de)*1.3/max(length(g),1e-9)); if(abs(de)>1e-9) n=normalize(abs(de)*n0-g);
  if(dot(n,v)<.02) n=normalize(n+v*(.02-dot(n,v)));
  for(int i=0;i<6;i++){ float an=float(i)*1.0472; cav+=texelFetch(gH,clamp(ip+ivec2(vec2(cos(an),sin(an))*4.*uScale),ivec2(0),sz),0).r-h; } cav=clamp(1.-cav*9.,.72,1.10);
}`;
const SHADE = BASE + VOL + `
uniform sampler2D g0,g1,g2,gH,tA,tB,tF; uniform float uFocus,uCoc,uC0; uniform int uSub,uStep; uniform vec4 uO[128]; uniform vec3 uEm[4], uAir;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oR;
float D(float a2,float nh){ float d=nh*nh*(a2-1.)+1.; return a2/(3.1416*d*d); }
float spec(vec3 n,vec3 v,vec3 l,float ru,float f0){ vec3 h=normalize(l+v); float a=ru*ru, nh=max(dot(n,h),0.), vh=max(dot(v,h),0.), nl=max(dot(n,l),0.), nv=max(dot(n,v),.05); return D(a*a,nh)*(f0+(1.-f0)*pow(1.-vh,5.))*.25/max(mix(nl*nv,1.,.35),.08)*nl; }
/* the bulb and the pipe mouth as a mirror would see them */
vec3 lamps(vec3 p, vec3 r, float sharp, float vb, float vd){ vec3 c=vec3(0.); for(int i=0;i<2;i++){ vec3 d=uLp[i].xyz-p; float L=length(d); d/=L; float a=atan(uLp[i].w/L), x=acos(clamp(dot(r,d),-1.,1.)); float k=smoothstep(a+sharp,max(a-sharp*.3,0.),x); if(i==1) k*=smoothstep(0.,.3,-dot(d,uLn[1].xyz)); c+=k*(i==0?vb:vd)*uLc[i].rgb*(i==0?.8:.35); } return c; }
vec4 one(ivec2 ip, out float coc){
  coc=uC0; vec4 a=texelFetch(g0,ip,0); if(a.g<0.) return vec4(0.);
  float z=a.r; vec3 p=pos(ip,z), v=normalize(EYE-p); vec4 b=texelFetch(g1,ip,0), t2=texelFetch(g2,ip,0); vec3 n0=b.xyz, n=n0, al=t2.rgb*t2.rgb; float mat=floor(t2.a*8.+.5), dep=b.w; int id=int(a.g+.5);
  float dc=(uFocus-z)/(EYE.z-z); coc=uCoc*sign(dc)*max(abs(dc)-.022,0.);
  vec4 O=uO[id]; float seed=O.x;
  if(mat>3.5){ vec3 e=uEm[int(mat)-4]; float nv=max(dot(n,v),0.); if(mat<4.5){ e*=.35+.9*nv*nv; } if(mat>4.5&&mat<5.5) e*=mix(.5,1.25,n.y*.5+.5); return vec4(al*e,1.); }
  bool wax=mat<.5||(mat>1.5&&mat<2.5);
${SURF}
  /* nearby occlusion the volume is too coarse to see, plus short contact shadows toward the two keys */
  float ao=0.; float ph=h13(vec3(ip,3.))*6.28, pxl=100.*uScale*EYE.z/(EYE.z-z); for(int i=0;i<12;i++){ float f=(float(i)+.5)/12., an=ph+float(i)*2.4; ivec2 q=ip+ivec2(vec2(cos(an),sin(an))*f*.20*pxl); vec4 s=texelFetch(g0,clamp(q,ivec2(0),sz),0); if(s.g<0.) continue; vec3 d=pos(q,s.r)-p; float l2=dot(d,d); ao+=max(dot(d,n0)-.006,0.)*max(1.-l2/.09,0.)/(l2+.004); }
  ao=clamp(1.-ao*.022,.25,1.);
  float con[2]; for(int i=0;i<2;i++){ con[i]=1.; vec3 d=normalize(uLp[i].xyz-p); if(dot(d,n0)<.02) continue; float jt=h13(vec3(ip,float(i)+5.)); for(int j=0;j<9;j++){ float t=.012+(float(j)+jt)*.021; vec3 x=p+n0*.012+d*t; float k=EYE.z/(EYE.z-x.z); vec2 s=(EYE.xy+(x.xy-EYE.xy)*k)*100.*uScale; ivec2 q=ivec2(s); if(any(lessThan(q,ivec2(0)))||any(greaterThan(q,sz))) break; vec4 g=texelFetch(g0,q,0); if(g.g>=0.&&g.r>x.z+.012&&g.r<x.z+.35){ con[i]=smoothstep(.12,.21,t); break; } } }
  /* fetch the gathered light, staying on this surface */
  vec4 A=vec4(0.),B=A,F=A; float w=0.; 
  { vec2 lc=(vec2(ip)+.5)/float(uStep)-.5; ivec2 l0=ivec2(floor(lc+.5)); float wf=0.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 q=l0+ivec2(x,y), g=q*uStep+uStep/2; if(any(lessThan(g,ivec2(0)))||any(greaterThan(g,sz))) continue; vec4 s=texelFetch(g0,g,0); if(s.g<0.) continue; vec3 m=texelFetch(g1,g,0).xyz; vec2 d2=vec2(q)-lc; float k=exp(-dot(d2,d2)*1.4), f=k*exp(-abs(s.r-z)*1.5)+1e-6; k=k*(pow(max(dot(m,n0),0.),6.)*exp(-abs(dot(pos(g,s.r)-p,n0))*30.)+1e-4)+1e-7;
      A+=texelFetch(tA,q,0)*k; B+=texelFetch(tB,q,0)*k; F+=texelFetch(tF,q,0)*f; w+=k; wf+=f; }
    if(w>0.){ A/=w; B/=w; F/=wf; } }
  vec3 E=A.rgb; float lE=max(lum(E),1e-4); vec3 dm=B.xyz/lE; float an=min(length(dm),.95); vec3 dv=dm/max(length(dm),1e-4); E*=clamp((1.-an+2.*an*max(dot(n,dv)*.5+.5,0.))/(1.-an+2.*an*max(dot(n0,dv)*.5+.5,0.)),.4,1.8);
  vec3 bleed=wax?pow(max(al,vec3(1e-4)),vec3(.74)):al; float mx=max(al.r,max(al.g,al.b)); vec3 aoC=mix(vec3(ao),pow(vec3(ao),1.-.5*al/(mx+.02)),.8);
  vec3 c=al*E*aoC*mix(1.,cav,.7); float nv=max(dot(n,v),0.), oil=smoothstep(.3,.75,vn(p*3.7+seed*4.));
  float thin=0.; if(wax) { float d=textureLod(vD,uvw(p-n0*.17),0.).r; thin=smoothstep(-.10,.02,d)*step(p.z,${ZF}); }
  float vv[2]; vv[0]=B.w; vv[1]=A.w;
  for(int i=0;i<2;i++){
    vec3 l, I; float vs; l=normalize(uLp[i].xyz-p); I=lpow(i,p); vs=vv[i]*con[i];
    float nl=dot(n,l), df=max(nl,0.), wr=max((nl+.35)/1.35,0.); wr*=wr;
    vec3 f=al*df*vs; if(wax) f=mix(f,bleed*wr*mix(vs,vv[i],.5),.30)+bleed*bleed*thin*vs*(.10+.35*max(-nl,0.))+bleed*bleed*vs*.35*smoothstep(-.35,0.,nl)*smoothstep(.35,0.,nl)*.5;
    c+=I*f*mix(1.,cav,.5);
    if(wax) c+=I*vs*(spec(n,v,l,.60,.045)*.9+spec(n,v,l,mix(.42,.27,oil),.045)*(.25+.8*oil))*mix(vec3(1.),bleed,.15);
    else c+=I*vs*spec(n,v,l,.16,.05)*.6; }
  float Fr=.04+.96*pow(1.-nv,5.);
  if(wax) c+=E*ao*(.035+.25*pow(1.-nv,4.))*(.6+.6*oil);
  else { vec3 r=reflect(-v,n); { vec3 m=gather(p+n*.12,r,.5); c=mix(c,m,Fr)+lamps(p,r,.045,vv[0],vv[1]);
      c+=vec3(.75,.8,.85)*smoothstep(.955,.975,dot(r,normalize(vec3(-.42,.55,.72))))*ao; } }
  vec3 fog=F.rgb;
  float far=max(-2.6-z,0.), T=exp(-far*.030); c=c*T+uAir*(1.-T)+fog;
  return vec4(c,1.); }
void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*uSub; vec4 s=vec4(0.); float w=0., r=0., wr=0.;
  for(int i=0;i<uSub*uSub;i++){ float k; vec4 c=one(b+ivec2(i%uSub,i/uSub),k); float q=1./(1.+lum(c.rgb)); s+=c*q; w+=q; r+=k*(c.a+.001); wr+=c.a+.001; }
  oC=s/w; oC.a=clamp(oC.a,0.,1.); oR=vec4(r/wr); }`;
/* not lit: surface colour with contact shading, and the relief the live renderer lights */
const BAKE = BASE + `
uniform sampler2D g0,g1,g2,gH,tA; uniform int uSub,uStep,uKind; uniform float uAoR; uniform vec4 uO[128]; uniform vec4 uPool; uniform vec2 uPoolZ;   // uKind 0 set, 1 wall, 2 sprites
layout(location=0) out vec4 oC; layout(location=1) out vec4 oR;
/* how much the neighbourhood within R closes in on this point */
float close(ivec2 ip, vec4 a, vec3 p, vec3 n, float R, float ph, ivec2 sz){ float ao=0., px=100.*uScale*(uOrtho>.5?1.:EYE.z/(EYE.z-p.z)), k=.2/R;
  for(int i=0;i<12;i++){ float f=(float(i)+.5)/12., an=ph+float(i)*2.4; ivec2 q=ip+ivec2(vec2(cos(an),sin(an))*f*R*px); vec4 s=texelFetch(g0,clamp(q,ivec2(0),sz),0); if(s.g<0.||(uKind==2&&s.g!=a.g)) continue;
    vec3 d=(pos(q,s.r)-p)*k; float l2=dot(d,d); ao+=max(dot(d,n)-.006,0.)*max(1.-l2/.09,0.)/(l2+.004); }
  return ao*.022; }
float high(float z){ float u=z/.25; if(uKind==1) return clamp((z+2.4)*2.+.12,0.,1.); if(uKind==2) return .5+.5*u/pow(1.+u*u*u*u,.25); return .5+.5*u/(1.+abs(u)); }
vec4 one(ivec2 ip, out vec4 rel){
  rel=vec4(0.); vec4 a=texelFetch(g0,ip,0); if(a.g<0.) return vec4(0.);
  float z=a.r; vec3 p=pos(ip,z), v=uOrtho>.5?vec3(0,0,1):normalize(EYE-p); vec4 t2=texelFetch(g2,ip,0); vec3 n0=texelFetch(g1,ip,0).xyz, n=n0, al=t2.rgb*t2.rgb; float mat=floor(t2.a*8.+.5);
  float seed=uO[int(a.g+.5)].x; bool wax=mat<.5||(mat>1.5&&mat<2.5);
  if(mat>3.5){ rel=vec4(n*vec3(1,-1,1)*.5+.5,high(z)); float nv=max(n.z,0.); return vec4(mat<4.5?mix(vec3(1.,.62,.30),vec3(1.,.95,.82),smoothstep(.1,.85,nv)):vec3(.86,.94,1.)*mix(.75,1.,n.y*.5+.5),1.); }
  ${SURF}
  float ph=h13(vec3(ip,3.))*6.28, ao=close(ip,a,p,n0,uAoR,ph,sz)+.55*close(ip,a,p,n0,uAoR*3.2,ph+1.,sz); ao=clamp(1.-ao,.22,1.);
  bool pool=uPool.y>uPool.x; float dw=uPool.z-p.y;
  if(pool&&p.x>uPool.x&&p.x<uPool.y&&dw>0.&&p.z<uPoolZ.y){ vec3 q=vec3(p.xz*2.6+p.y*vec2(.5,.9),p.y*.6); float c1=1.-abs(2.*vn(q+vec3(vn(q*2.1)*.9))-1.), c2=1.-abs(2.*vn(q*1.7+7.+vec3(vn(q*1.3)))-1.); al*=.85+2.2*pow(c1*c2,5.)*exp(-dw*.8); }
  float mx=max(al.r,max(al.g,al.b)); vec3 aoC=mix(vec3(ao),pow(vec3(ao),1.-.5*al/(mx+.02)),.8), c=al*aoC*mix(1.,cav,.8);
  if(uKind==1){ vec3 A=vec3(0.); float w=0.; vec2 lc=(vec2(ip)+.5)/float(uStep)-.5; ivec2 l0=ivec2(floor(lc+.5));
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 q=l0+ivec2(x,y), g=q*uStep+uStep/2; if(any(lessThan(g,ivec2(0)))||any(greaterThan(g,sz))) continue; vec4 s=texelFetch(g0,g,0); if(s.g<0.) continue; vec2 d2=vec2(q)-lc; float k=exp(-dot(d2,d2)*1.4)*(pow(max(dot(texelFetch(g1,g,0).xyz,n0),0.),6.)*exp(-abs(dot(pos(g,s.r)-p,n0))*30.)+1e-4)+1e-7; A+=texelFetch(tA,q,0).rgb*k; w+=k; }
    if(w>0.) c*=mix(vec3(1.),min(A/w,vec3(1.35)),.8); }
  if(!wax){ float nv=max(dot(n,v),0.); c=mix(c,vec3(.55,.58,.62),.5*pow(1.-nv,4.))+vec3(.9)*smoothstep(.93,.975,dot(reflect(-v,n),normalize(vec3(-.42,.55,.72)))); }
  /* the pool: resin poured into the trough, so its look is painted in */
  if(pool){ vec3 d=-v, t0=(vec3(uPool.x,-2.,uPoolZ.x)-EYE)/d, t1=(vec3(uPool.y,uPool.z,uPoolZ.y)-EYE)/d, lo=min(t0,t1), hi=max(t0,t1); float te=max(lo.x,max(lo.y,lo.z)), tx=min(hi.x,min(hi.y,hi.z)), ts=length(p-EYE);
    if(te<tx&&te<ts){ vec3 q=EYE+d*te; bool top=lo.y>lo.z; float path=min(ts,tx)-te, dep=max(uPool.z-q.y,0.); vec3 T=exp(-vec3(1.9,.62,.50)*path);
      vec3 body=vec3(.012,.26,.29)*exp(-dep*1.0)+vec3(.004,.035,.05);
      c=c*T+body*(1.-T.r);
      if(top){ float w=vn(vec3(q.x*2.4,q.z*11.,3.))*.65+vn(vec3(q.x*6.,q.z*23.,8.))*.35; c=mix(c,vec3(.03,.34,.37),.45); c=mix(c,vec3(.52,.84,.80),smoothstep(.52,.72,w)*.75); n=normalize(vec3(.5*(w-.5),.75,.65)); }
      else { n=normalize(vec3(.10*(vn(q*2.6)-.5),.10*(vn(q*2.6+5.)-.5),1.)); float g=q.x+q.y*.35-uPool.x, f=smoothstep(-1.2,-.1,-dep); c+=vec3(.16,.26,.26)*f*(smoothstep(.12,.0,abs(g-1.15)-.10)+.8*smoothstep(.05,.0,abs(g-1.46)-.03)); c=mix(c,vec3(.45,.86,.84),.8*smoothstep(.028,.006,abs(dep-.018))); }
      z=q.z; } }
  rel=vec4(n*vec3(1,-1,1)*.5+.5,max(high(z),.004)); return vec4(c,1.); }
void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*uSub; vec4 s=vec4(0.), r=vec4(0.); for(int i=0;i<uSub*uSub;i++){ vec4 q, c=one(b+ivec2(i%uSub,i/uSub),q); s+=c; r+=q; } float w=1./float(uSub*uSub); oC=s*w; oR=r*w; }`;
/* to straight alpha, sRGB, first row at the top; uBlur softens, and colour is carried a little past the edges so filtering cannot pull in black */
const PRINT = BASE + `
uniform sampler2D tC,tR; uniform float uBlur; layout(location=0) out vec4 oC; layout(location=1) out vec4 oR;
void main(){ ivec2 sz=textureSize(tC,0), i=ivec2(gl_FragCoord.x,float(sz.y)-gl_FragCoord.y); vec4 c=vec4(0.), r=c;
  if(uBlur<=0.){ c=texelFetch(tC,i,0); r=texelFetch(tR,i,0); }
  else { for(int k=0;k<20;k++){ float a=float(k)*2.39996, q=uBlur*sqrt((float(k)+.5)/20.); vec2 u=(vec2(i)+.5+vec2(cos(a),sin(a))*q)/vec2(sz); c+=textureLod(tC,u,0.)*.05; r+=textureLod(tR,u,0.)*.05; } }
  float al=c.a, h=r.a; if(al<.004){ al=0.; h=0.; c=r=vec4(0.); for(int k=0;k<12;k++){ float a=float(k)*2.39996, q=.6+float(k)*.28; ivec2 u=clamp(i+ivec2(round(vec2(cos(a),sin(a))*q)),ivec2(0),sz-1); c+=texelFetch(tC,u,0); r+=texelFetch(tR,u,0); } }
  vec3 n=c.a>0.?r.rgb/c.a*2.-1.:vec3(0,0,1); n=dot(n,n)>1e-4?normalize(n):vec3(0,0,1);
  oC=vec4(c.a>0.?pow(clamp(c.rgb/c.a,0.,1.),vec3(1./2.2)):vec3(0.),al); oR=vec4(n*.5+.5,al>0.?h/al:0.); }`;
const DOF = BASE + `
uniform sampler2D tC,tR; uniform float uMax,uLs; uniform int uTaps; out vec4 o;
void main(){ vec2 px=1./vec2(${OW}.,${OH}.), uv=gl_FragCoord.xy*px; vec4 s=vec4(0.); float w=0.; float n=float(uTaps), lod=max(log2(uMax*1.77/sqrt(n)*uLs),0.);
  for(int i=0;i<uTaps;i++){ float r=uMax*sqrt(float(i)/n), a=float(i)*2.39996; vec2 q=uv+vec2(cos(a),sin(a))*r*px; vec4 c=textureLod(tC,q,lod); float k=max(abs(textureLod(tR,q,lod).r),.55); float e=max(.6,uMax*.886/sqrt(n)*2.), g=smoothstep(k+e*.5,k-e*.5,r)/(k*k); if(i==0) g=max(g,1./(k*k)); s+=c*g; w+=g; }
  o=s/max(w,1e-6); }`;
/* develop a finished layer: straight alpha, first row at the top. No vignette and no grain: those belong to the whole picture */
const FINAL = BASE + `
uniform sampler2D tC; uniform float uExpo; uniform int uOpaque; out vec4 o;
vec3 tone(vec3 c){ c=max(c,0.); return mix(c,1.-.5*exp(-(c-.5)/.5),step(.5,c)); }
vec3 tent(vec2 uv,float l){ vec2 e=exp2(l)/vec2(${OW}.,${OH}.); vec3 s=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=textureLod(tC,uv+vec2(x,y)*e,l).rgb*float((2-abs(x))*(2-abs(y))); return s/16.; }
void main(){ vec2 uv=gl_FragCoord.xy/vec2(${OW}.,${OH}.); uv.y=1.-uv.y; vec4 t=textureLod(tC,uv,0.); vec3 c=t.rgb;
  if(uOpaque==1) c=mix(c,tent(uv,2.)*.30+tent(uv,3.5)*.28+tent(uv,5.)*.24+tent(uv,6.)*.18,.06); else c/=max(t.a,.004);
  c*=uExpo; c=tone(c); c=pow(c,vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.34); c=mix(vec3(lum(c)),c,1.07);
  c+=(h13(vec3(gl_FragCoord.xy,1.))-.5)/255.; o=vec4(clamp(c,0.,1.),uOpaque==1?1.:t.a); }`;
const COPY = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D a,b; layout(location=0) out vec4 o; layout(location=1) out vec4 p; void main(){ ivec2 i=ivec2(gl_FragCoord.xy); o=texelFetch(a,i,0); p=texelFetch(b,i,0); }`;

/* ------------------------------------------------------------------ modelling tools */
/* ------------------------------------------------------------------ modelling tools */
const lin = c => c.map(v => Math.pow(v / 255, 2.2));
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
function turn(r) {                     // Rz*Ry*Rx, degrees, row by row
  const [x, y, z] = (r || [0, 0, 0]).map(v => v * Math.PI / 180), s = Math.sin, k = Math.cos;
  return [k(z) * k(y), k(z) * s(y) * s(x) - s(z) * k(x), k(z) * s(y) * k(x) + s(z) * s(x), s(z) * k(y), s(z) * s(y) * s(x) + k(z) * k(x), s(z) * s(y) * k(x) - k(z) * s(x), -s(y), k(y) * s(x), k(y) * k(x)];
}
function quat(r) {                     // the inverse of that, as a quaternion
  if (!r) return [0, 0, 0, 1];
  const [x, y, z] = r.map(v => v * Math.PI / 360), m = qmul;
  const q = m(m([0, 0, Math.sin(z), Math.cos(z)], [0, Math.sin(y), 0, Math.cos(y)]), [Math.sin(x), 0, 0, Math.cos(x)]);
  return [-q[0], -q[1], -q[2], q[3]];
}
function Clay() {
  const L = []; let F = null;            // F: the frame a limb or a head is being modelled in
  const mv = v => [0, 1, 2].map(i => F.s * (F.R[i * 3] * v[0] + F.R[i * 3 + 1] * v[1] + F.R[i * 3 + 2] * v[2]));
  const add = (ty, c, q, s, col, o, bc, br) => {
    o = o || {};
    if (L.length >= 240 * 24) throw new Error('too many lumps in one sculpture');
    const cl = lin(col);
    if (F) {
      const pl = v => mv(v).map((q, i) => q + F.p[i]), f = F.s; c = pl(c); bc = pl(bc); br *= f; o = Object.assign({}, o, { k: (o.k || 0) * f });
      if (ty === 2 || ty === 6) { q = [...mv(q), q[3] * f]; s = [...mv(s), s[3] * f]; } else { q = qmul(q, F.q); s = ty === 5 ? [s[0] * f, s[1], 0, s[3] * f] : ty === 3 ? [s[0] * f, s[1] * f, s[2], 0] : s.map(v => v * f); }
    }
    L.push(c[0] / 100, c[1] / 100, c[2] / 100, ty, ...q, ...s, cl[0], cl[1], cl[2], o.mat || 0, (o.k || 0) / 100, o.cut ? 1 : 0, 0, 0, bc[0] / 100, bc[1] / 100, bc[2] / 100, br / 100 + .06);
  };
  const S = (a, r) => [a[0] / 100, a[1] / 100, a[2] / 100, (r || 0) / 100];
  const k = {
    L,
    on: (p, rot, s) => { F = p ? { p, R: turn(rot), q: quat(rot), s: s || 1 } : null; return k; },
    ball: (c, r, col, o) => { const s = Array.isArray(r) ? r : [r, r, r]; add(0, c, quat(o && o.rot), S(s), col, o, c, Math.max(...s)); return k; },
    box: (c, s, r, col, o) => { add(1, c, quat(o && o.rot), S(s, r), col, o, c, Math.hypot(...s)); return k; },
    ring: (c, R, r, col, o) => { add(3, c, quat(o && o.rot), [R / 100, r / 100, (o && o.sq) || 1, 0], col, o, c, R + r); return k; },
    disc: (c, R, h, r, col, o) => { add(4, c, quat(o && o.rot), [R / 100, h / 100, 0, r / 100], col, o, c, Math.hypot(R, h)); return k; },
    swirl: (c, pitch, turns, r, col, o) => { add(5, c, quat(o && o.rot), [pitch / 100, turns, 0, r / 100], col, o, c, pitch * (turns + 1) + r); return k; },
    coil: (a, b, c, r0, r1, col, o) => {
      const d = i => [i[0] - a[0], i[1] - a[1], i[2] - a[2]], B = d(b), K = d(c), bend = Math.hypot(K[0] - 2 * B[0], K[1] - 2 * B[1], K[2] - 2 * B[2]);
      const m = [0, 1, 2].map(i => (Math.min(a[i], b[i], c[i]) + Math.max(a[i], b[i], c[i])) / 2), R = Math.max(...[a, b, c].map(p => Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]))) + Math.max(r0, r1);
      const q = [...K.map(v => v / 100), r1 / 100];
      add(bend < Math.hypot(...K) * .04 ? 6 : 2, a, q, S(B, r0), col, o, m, R); return k;
    },
    rod: (a, c, r0, r1, col, o) => k.coil(a, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], c, r0, r1, col, o),
    // a rolled coil through several points
    rope: (pts, r, col, o) => {
      for (let i = 0; i < pts.length - 2; i++) { const p = i ? pts[i].map((v, j) => (v + pts[i + 1][j]) / 2) : pts[0], q = i === pts.length - 3 ? pts[i + 2] : pts[i + 1].map((v, j) => (v + pts[i + 2][j]) / 2); const s = Math.sin(i * 2.7 + pts[0][0]); k.coil(p, pts[i + 1], q, r * (1 + .10 * s), r * (1 - .10 * s), col, o); }
      return k;
    }
  };
  return k;
}

/* ------------------------------------------------------------------ the sculptures */
const S = {};
/* Kengo, about 195 units tall to the top of the hood, antlers above. A pose says where the seat, head, feet and hands go;
   the body frame faces the way he is going, the head frame turns a little back toward us so the face reads.
   Points are in the body frame: x across him, y up, z ahead. Index 0 is the arm and leg on the far side. */
const POSES = {
  stand: { hip: [0, 0, 0], body: [0, 4, 0], feet: [[-22, 0, 2], [22, 0, 4]], hands: [[-54, 50, 16], [56, 52, 16]], head: [2, 139, 8], turn: [4, 2, -4], smile: 1 },
  run0: { hip: [0, 4, 0], body: [10, 38, 0], feet: [[-14, 14, -46, 50], [15, 1, 42, -14]], hands: [[-32, 74, 44], [38, 62, -34]], head: [14, 142, 8], turn: [6, -2, -9], smile: 1 },
  run1: { hip: [0, 9, 0], body: [7, 38, 0], feet: [[-14, 0, 6, 0], [16, 34, 6, 30]], hands: [[-38, 58, -14], [38, 66, 26]], head: [10, 148, 8], turn: [3, -2, -3], smile: 1 },
  jump: { hip: [0, 12, 0], body: [-4, 4, 0], feet: [[-22, 8, -20, 34], [22, 22, 26, 6]], hands: [[-100, 126, 22], [104, 122, 14]], head: [0, 152, 8], turn: [-8, 4, 3], smile: 2 },
  squat: { hip: [0, -26, -8], body: [4, 2, 0], feet: [[-36, 0, 10], [36, 0, 10]], knees: 30, hands: [[-36, 40, 40], [36, 40, 40]], head: [2, 112, 14], turn: [10, 0, -5], smile: 0 },
  eat: { hip: [0, -4, -6], body: [18, 34, 0], feet: [[-17, 0, -12], [17, 0, 16]], hands: [[-38, 66, 44], [40, 66, 46]], head: [26, 126, 22], turn: [-4, 10, -10], smile: 3 }
};
const kengo = p => k => {
  const T = C.suit, A = C.horn, P = C.face, PL = C.faceL, [hx, hy, hz] = p.hip;
  k.on([0, 0, 0], [0, p.body[1], 0]);
  const lean = (x, y, z) => { const a = p.body[0] * Math.PI / 180, r = y - 40; return [x + hx, 40 + hy + r * Math.cos(a) - z * Math.sin(a) * .6, z + hz + r * Math.sin(a)]; };
  k.ball(lean(0, 74, 0), [31, 32, 27], T).ball(lean(0, 52, -3), [34, 26, 30], T, { k: 14 }).ball(lean(0, 62, 19), [18, 20, 13], P, { k: 2 }).coil(lean(0, 84, 0), lean(0, 100, 2), lean(0, 112, 4), 20, 18, T, { k: 10 });
  p.feet.forEach((f, i) => { const s = i ? 1 : -1, h = lean(s * 15, 46, 0), a = (f[3] || 0) * Math.PI / 180, kn = [(h[0] + f[0]) / 2 + s * (p.knees || 0), (h[1] + f[1] + 12) / 2 + (p.knees ? 12 : 0), (h[2] + f[2]) / 2 + 10 + Math.abs(f[2] - h[2]) * .12];
    k.coil(h, kn, [f[0], f[1] + 14, f[2] - 2], 18, 16, T, { k: 8 }).ball([f[0], f[1] + 9, f[2] + 6 * Math.cos(a)], [17, 10, 21], T, { k: 7, rot: [f[3] || 0, 0, 0] });
    for (const x of [-11.5, 0, 11.5]) { const u = 25 - Math.abs(x) * .25; k.ball([f[0] + x, f[1] + 8 - Math.sin(a) * u, f[2] + 6 * Math.cos(a) + Math.cos(a) * u], [4.6, 5, 6], PL, { k: .5 }); } });
  p.hands.forEach((h, i) => { const s = i ? 1 : -1, a = lean(s * 24, 92, 0); k.coil(a, [(a[0] + h[0]) / 2 + s * 14, (a[1] + h[1]) / 2 - (p.smile === 2 ? 4 : 2), (a[2] + h[2]) / 2 - 4], h, 9.5, 8, T, { k: 6 }).ball(h, [10, 10, 9], T, { k: 4 }); for (let j = -1; j < 2; j++) k.ball([h[0] + j * 6, h[1] + (p.smile === 2 ? 9 : -8), h[2] + 3], [3.6, 5.5, 3.8], T, { k: 2 }); });
  k.on(p.head, p.turn, .97);
  k.ball([0, 0, -4], [66, 58, 56], T).ball([0, -3, 12], [58, 50, 55], P);
  k.ring([0, -3, 24], 55, 5, T, { k: 4, rot: [0, 0, 0] });
  const eye = (x, y, z) => k.ball([x, y, z], [8.4, 9.4, 7], C.ink, { mat: 1, rot: [8, x * .85, 0] }).ball([x - 3.4, y + 4, z + 6.4], 2.7, C.white, { mat: 1 });
  if (p.smile === 3) { eye(-34, 14, 52); eye(36, 14, 51); k.ball([1, -17, 52], [33, 27, 20], P, { k: 6 }).ball([1, -17, 66], [27, 21.5, 16], [20, 8, 14], { cut: 1, k: 3 }).ball([1, -17, 54], [27, 21, 7], [26, 10, 18]).ball([2, -30, 59], [15, 8, 6], C.rose); }
  else { eye(-31, -13, 55); eye(33, -13, 54);
    if (p.smile === 2) k.ball([2, -29, 55], [10, 10, 7], C.ink, { rot: [24, 0, 0] }); else if (p.smile) k.coil([-8, -25, 58], [2, -36, 58], [12, -25, 57], 3.4, 3.4, C.ink).ball([2, -28, 57], [8, 4, 5], C.ink, { rot: [24, 0, 0] }); else k.ball([2, -28, 57], [5.5, 6.5, 5], C.ink, { rot: [24, 0, 0] }); }
  k.coil([3, 27, 57], [4, 18, 61], [2, 6, 65], 3, 3.8, PL, { k: 2.5 }).coil([3, 26, 57], [-7, 31, 55], [-19, 39, 47], 3, 2.2, PL, { k: 2.5 }).coil([3, 26, 57], [12, 32, 54], [22, 40, 45], 3, 2.2, PL, { k: 2.5 });
  for (const s of [-1, 1]) {
    k.ball([s * 68, -6, 2], [17, 13, 8], T, { k: 3, rot: [0, s * 24, s * -28] }).ball([s * 70, -7, 8], [10, 7, 5], P, { k: 2, rot: [0, s * 24, s * -28] });
    for (const [x, y, r] of [[82, 26, 5.4], [90, 40, 5.6], [84, 54, 5.4]]) k.coil([s * 48, 34, 0], [s * (x - 16), y - 8, 6], [s * x, y, 6], 8, r - 1, A, { k: 6 });
    k.coil([s * 38, 40, -4], [s * 50, 70, -6], [s * 58, 94, 0], 13, 13, A, { k: 9 }).ball([s * 62, 110, 0], [24, 26, 11], A, { k: 14, rot: [0, 0, s * -16] });
    for (const [x, y, z, r] of [[44, 158, 6, 8], [66, 174, 2, 8.6], [90, 166, 0, 8.6], [106, 145, 3, 8.2], [110, 121, 8, 7.4]]) k.coil([s * 62, 114, 0], [s * (62 + (x - 62) * .55), 114 + (y - 114) * .75, z - 6], [s * x, y, z], 9.5, r - 2.4, A, { k: 7 });
  }
  k.on();
};
S.junji = k => {
  const G = C.olive, P = C.peach;
  k.ball([0, 60, 0], [74, 66, 62], G).ball([0, 104, 0], [54, 34, 44], G, { k: 24 });
  k.ball([-6, 58, 22], [57, 52, 48], P, { k: 1 }).ring([-6, 58, 38], 54, 6, G, { k: 7 });
  for (const x of [-34, 30]) k.ball([x, 108, 40], [9, 8, 6], P, { k: 2 }).ball([x, 108, 46], [3, 3, 3], C.rose);
  for (let i = 0; i < 26; i++) { const x = -6 + 32 * Math.sin(i * 2.4) * (1 - i * .028), y = 92 - i * 1.7 + 4 * Math.cos(i * 5), q = 1 - ((x + 6) / 57) ** 2 - ((y - 58) / 52) ** 2; k.coil([x - 3, y + 3, 22 + 48 * Math.sqrt(q)], [x, y, 24.5 + 48 * Math.sqrt(q)], [x + 3 * Math.cos(i * 3), y - 5, 22 + 48 * Math.sqrt(q)], 1.25, .8, C.ink); }
  for (const s of [-1, 1]) {
    k.ball([s * 56, 24, 38], [32, 25, 46], G, { k: 8, rot: [0, s * 22, 0] }).ball([s * 70, 24, 76], [25, 27, 14], G, { k: 6, rot: [0, s * 22, 0] });
    for (const x of [-15, 0, 15]) k.coil([s * 70 + x, 44, 80], [s * 70 + x, 52, 84], [s * 70 + x * 1.1, 57, 88], 6, 2.6, C.claw, { k: 1 });
  }
  k.coil([-58, 106, 10], [-92, 76, 30], [-66, 56, 52], 17, 11, G, { k: 9 }).ball([-62, 54, 54], [13, 11, 11], G, { k: 4 });
  k.coil([58, 108, 10], [100, 100, 34], [66, 122, 62], 17, 11, G, { k: 9 }).ball([62, 124, 62], [13, 12, 11], G, { k: 4 });
  k.on([0, 152, 8], [6, 10, -6]);
  k.ball([0, 0, 0], [47, 40, 42], G).ball([0, -3, 13], [40, 32, 37], P).ring([0, -3, 26], 37, 4.5, G, { k: 5 });
  k.ball([-19, -5, 43], [4.6, 5.4, 4], C.ink, { mat: 1 }).ball([19, -5, 43], [4.6, 5.4, 4], C.ink, { mat: 1 }).ball([3, -17, 43], [8, 5, 4], C.ink);
  for (const s of [-1, 1]) k.coil([s * 26, 28, -4], [s * 46, 62, -6], [s * 66, 34, 2], 15, 16, G, { k: 8 }).coil([s * 66, 34, 2], [s * 74, 2, 8], [s * 52, 2, 14], 16, 11, G, { k: 4 }).ball([s * 48, 4, 18], [6, 6, 6], C.wal);
  k.on();
};
S.slice = k => { k.coil([-44, 0, 0], [-10, 0, 0], [24, 0, 0], 5, 24, [240, 212, 150], { k: 0 }).box([0, 0, 16], [60, 40, 11], 2, [240, 212, 150], { cut: 1, k: 2 }).box([0, 0, -16], [60, 40, 11], 2, C.caramel, { cut: 1, k: 2 }).coil([32, -26, 0], [38, 0, 0], [32, 26, 0], 8, 8, C.caramel, { k: 2 }).disc([14, 9, 5], 8, 3, 2, C.tomato).disc([-8, -3, 5], 7.5, 3, 2, C.tomato).disc([18, -13, 5], 7, 3, 2, C.tomato); };
S.momo = k => {
  const G = C.slate, P = C.amber;
  k.ball([0, 74, 0], [36, 44, 32], G).coil([0, 84, 0], [0, 110, 0], [0, 132, 0], 30, 20, G, { k: 14 }).ball([0, 70, 24], [20, 24, 15], P, { k: 2 });
  for (const s of [-1, 1]) { k.coil([s * 20, 56, 0], [s * 26, 30, 4], [s * 26, 10, 6], 24, 25, G, { k: 9 }); for (const x of [-14, 0, 14]) k.ball([s * 28 + x, 6, 30], [5.5, 6, 6], P); }
  k.coil([-24, 118, 6], [-54, 92, 12], [-44, 56, 20], 11, 11, G, { k: 7 }).coil([24, 118, 6], [54, 96, 12], [46, 60, 20], 11, 11, G, { k: 7 });
  k.on([0, 184, 6], [0, 6, 5]);
  k.ball([0, 0, 0], [50, 54, 48], G).ball([0, -2, 14], [36, 44, 38], P).ring([0, 26, 26], 34, 7, G, { k: 8, rot: [-18, 0, 0] });
  k.ball([-19, -6, 48], [5.4, 6, 4], C.ink, { mat: 1 }).ball([19, -6, 48], [5.4, 6, 4], C.ink, { mat: 1 }).rod([-8, -25, 48], [8, -25, 48], 2, 2, C.ink);
  for (const s of [-1, 1]) { k.ball([s * 30, 68, -4], [25, 26, 24], C.slateL).ball([s * 50, -10, 4], [9, 30, 18], G, { k: 4 }); for (let i = 0; i < 3; i++) k.coil([s * 42, 30 - i * 8, 10], [s * 56, 34 - i * 10, 14], [s * 66, 38 - i * 11, 14], 4.4, 2, C.slateL, { k: 2 }); }
  k.on(); k.ball([-10, 128, 26], [9, 7, 5], C.mustard, { rot: [0, 0, 20] }).ball([10, 128, 26], [9, 7, 5], C.mustard, { rot: [0, 0, -20] }).ball([0, 128, 29], [4.5, 5, 4.5], C.mustard);
};
S.toilet = k => {
  const P = [240, 238, 230];
  k.ball([-16, 60, 0], [46, 38, 42], P).box([-6, 20, 0], [30, 24, 28], 12, P, { k: 16 }).ball([-20, 100, 0], [36, 28, 30], P, { cut: 1, k: 5 });
  k.ring([-18, 88, 0], 38, 9, P, { rot: [90, 0, 0], k: 2 }).box([40, 60, 0], [20, 34, 30], 12, P, { k: 10 }).box([44, 132, 0], [24, 44, 44], 12, P, { k: 5 }).box([44, 182, 0], [31, 10, 51], 8, P).coil([20, 160, 34], [12, 160, 38], [10, 152, 42], 4, 4, C.tealL);
};
S.swirl = k => {
  const c = [122, 70, 42];
  k.ring([0, 14, 0], 34, 16, c, { rot: [90, 0, 0] }).ball([0, 14, 0], [36, 14, 36], c, { k: 8 }).ring([2, 36, 0], 22, 14, c, { rot: [86, 0, 6], k: 5 }).ball([2, 38, 0], [22, 14, 22], c, { k: 6 }).ring([0, 56, 0], 11, 11, c, { rot: [94, 0, 0], k: 5 }).coil([0, 60, 0], [-4, 78, 0], [12, 88, 0], 11, 2.6, c, { k: 6 });
};
S.daisy = k => {
  k.on([0, 0, 0], [0, 40, 0], .62); S.swirl(k); k.on();
  k.rope([[0, 44, 0], [9, 78, 4], [-7, 112, 2], [2, 146, 8]], 5.4, C.oliveD);
  k.ball([-25, 84, 8], [25, 11, 5], C.olive, { rot: [-18, 10, -32] }).ball([28, 92, 8], [25, 11, 5], C.olive, { rot: [-18, -10, 34] }).rod([-6, 74, 13], [-40, 94, 13], 1.4, 1, C.oliveD, { cut: 1, k: 1.5 }).rod([8, 80, 13], [44, 104, 13], 1.4, 1, C.oliveD, { cut: 1, k: 1.5 });
  for (let i = 0; i < 5; i++) { const a = i * 1.2566 + .4; k.ball([2 + Math.cos(a) * 27, 160 + Math.sin(a) * 26, 10], [21, 17, 9], C.white, { rot: [0, 0, a * 57.3] }); } k.ball([2, 160, 18], [15, 15, 10], C.mustard);
};
S.clock = k => {
  k.disc([0, 0, 0], 56, 12, 9, C.bone).ring([0, 0, 8], 56, 8.5, C.ink);
  k.rod([0, 0, 17], [-27, 27, 17], 5, 4, C.ink).rod([0, 0, 19], [34, -9, 18], 5.4, 4.4, C.ink).ball([0, 0, 22], [8, 8, 6], C.plum);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; k.ball([Math.cos(a) * 43, Math.sin(a) * 43, 13], [2.6, 2.6, 3], C.ink, { cut: 1, k: 2 }); }
};
S.rail = k => { k.rod([-120, 4, 0], [96, 0, 0], 23, 22, C.putty).ring([88, 0, 0], 20, 9, C.plum, { rot: [0, 90, 0] }).ring([-40, 2, 0], 21, 6, C.grey, { rot: [0, 86, 0] }).ball([100, 0, 0], [8, 15, 15], C.ink); };
S.pipe = k => {
  k.coil([-118, 88, 46], [40, 76, -10], [18, 236, 0], 76, 74, C.pipe).rod([18, 230, 0], [16, 460, 0], 74, 74, C.pipe, { k: 10 });
  // slice the end square, then bore it out
  k.disc([-169, 88, 86], 112, 60, 4, C.pipe, { cut: 1, k: 3, rot: [0, -52, 0] }).disc([-80, 88, 16], 55, 64, 6, [34, 20, 32], { cut: 1, k: 4, rot: [0, -52, 0] });
  k.ring([-122, 88, 49], 70, 19, C.oat, { rot: [0, -52, 0] }).ring([-132, 88, 57], 60, 6, C.ink, { rot: [0, -52, 0] });
  // the ladder waits just inside
  k.rod([-143, 34, 38], [-143, 140, 38], 6, 6, C.bone).rod([-113, 34, 76], [-113, 140, 76], 6, 6, C.bone); for (let i = 0; i < 4; i++) k.rod([-146, 46 + i * 27, 38], [-111, 45 + i * 27, 80], 5.4, 5.4, C.bone);
  k.box([17, 236, 0], [90, 17, 86], 12, C.oat).box([17, 216, 0], [84, 5, 82], 5, C.ink); for (const x of [-52, -6, 40, 84]) k.ball([x, 236, 80 - Math.abs(x - 17) * .18], [7, 7, 6], C.ink, { mat: 1 });
  // UP
  k.coil([22, 62, 72], [26, 104, 84], [20, 172, 80], 10, 9, C.bone).coil([20, 180, 82], [4, 158, 82], [-14, 140, 78], 9.5, 8.5, C.bone).coil([20, 180, 82], [38, 160, 82], [56, 142, 74], 9.5, 8.5, C.bone);
  
};
S.pillar = k => {
  k.box([10, 0, -20], [96, 146, 30], 8, C.grey);
  const cols = [C.bone, C.oat, C.bone, C.putty, C.tealD, C.bone, C.oat, C.bone, C.bone, C.plum, C.oat, C.bone, C.putty, C.bone, C.caramel, C.oat, C.bone, C.bone];
  let n = 0; for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) { const x0 = Math.max(-88, -88 + c * 80 - (r % 2) * 40), x1 = -88 + (c + 1) * 80 - (r % 2) * 40 - 7; if (x0 > 104) continue; k.box([(x0 + x1) / 2, 118 - r * 47.5, 10 + 3 * Math.sin(n * 2.2)], [(x1 - x0) / 2, 19.5, 18], 8, cols[n], { rot: [3 * Math.sin(n * 3), 3 * Math.cos(n * 5), 1.6 * Math.sin(n * 1.7)] }); n++; }
  k.coil([-96, 140, 12], [-90, 0, 16], [-97, -140, 12], 6.5, 6, C.ink);
};
S.beetle = k => {
  for (const [a, b, c, d] of [[-20, 16, -30, 0], [0, 14, -4, -1], [20, 14, 26, -1]]) k.coil([a, b, 24], [a - 4, b + 8, 40], [c, d, 38], 4, 3.2, C.ink);
  k.coil([24, 34, 14], [40, 58, 16], [58, 50, 14], 4.2, 3.2, C.ink).coil([28, 26, 22], [46, 40, 26], [60, 30, 20], 4.2, 3.2, C.ink);
  k.ball([-2, 28, 0], [38, 25, 28], C.tealD, { mat: 1 }).coil([-36, 32, 14], [0, 60, 14], [32, 34, 14], 1.8, 1.8, C.ink, { cut: 1, k: 1 }).ball([-38, 20, 4], [16, 15, 17], C.ink).ball([-45, 26, 18], 5.5, C.white, { mat: 1 }).ball([-48, 26, 23], 2.6, C.ink, { mat: 1 });
  k.coil([-48, 30, 8], [-60, 42, 8], [-68, 36, 8], 2.4, 2, C.ink);
};
S.fish = k => {
  k.coil([-34, 0, 0], [-56, 6, 0], [-70, 26, 0], 8, 9, C.caramel).coil([-34, 0, 0], [-56, -6, 0], [-68, -26, 0], 8, 9, C.caramel);
  k.ball([2, 0, 0], [44, 26, 20], C.rose).ball([4, 26, 0], [17, 11, 5], C.caramel, { k: 5, rot: [0, 0, -14] }).ball([2, -8, 18], [12, 6, 4], C.caramel, { rot: [0, 0, -20] });
  for (const x of [-20, -8]) k.coil([x, 18, 12], [x + 8, 0, 23], [x, -18, 12], 1.6, 1.6, C.plum, { cut: 1, k: 2 });
  k.ball([28, 6, 15], 9, C.white, { mat: 1 }).ball([31, 6, 22], 4.4, C.ink, { mat: 1 }).coil([42, -8, 8], [36, -10, 14], [32, -7, 17], 1.6, 1.4, C.aub, { cut: 1, k: 1 });
};
S.hotdog = k => { k.coil([-52, 14, 14], [0, 10, 18], [52, 14, 14], 14, 14, C.caramel).coil([-52, 14, -14], [0, 10, -18], [52, 14, -14], 14, 14, C.caramel, { k: 4 }).coil([-62, 26, 0], [0, 20, 0], [62, 26, 0], 11, 11, C.tomato); k.rope([[-48, 36, 6], [-34, 34, -5], [-20, 32, 6], [-6, 31, -5], [8, 31, 6], [22, 32, -5], [36, 34, 6], [48, 36, -2]], 3, C.mustard); };
const cube = (n, col, col2) => k => {
  col = col || C.choc;
  const a = Math.sin(n * 2.3), b = Math.cos(n * 3.1);
  k.box([0, 46, 0], [49 + a * 2, 46 + b * 2, 47], 13, col, { rot: [0, 0, a * 1.8] });
  k.box([a * 5, 88, b * 4], [40, 9, 38], 8, col, { k: 14, rot: [2 * a, 0, 3 * b] });
  k.swirl([a * 4, 46 + b * 3, 44], 10.5, 2, 6.6, col2 || C.wal, { k: 1.5, rot: [0, 0, n * 77] });
  k.ball([-30 * a, 98, 18 * b], [18, 8, 16], col, { cut: 1, k: 8 });
  k.ball([54, 40 + 20 * b, 10], [8, 20, 18], col, { cut: 1, k: 8 });
  k.ball([-54, 60 * Math.abs(a), 20], [9, 16, 20], col, { cut: 1, k: 8 });
};
const bat = (sx) => k => {
  k.coil([-7, 14, 0], [-9, 0, 0], [-6, -14, 0], 4, 5, C.ink).coil([8, 14, 0], [9, 0, 0], [6, -14, 0], 4, 5, C.ink);
  k.ball([0, -46, -4], [18, 34, 14], C.plum);
  k.ball([-15 * sx, -44, 6], [14, 38, 12], C.aub, { rot: [0, -20, -7] }).ball([15 * sx, -42, 8], [15, 39, 12], C.aub, { rot: [0, 20, 8] });
  for (const x of [-20, -11, 12, 21]) k.coil([x, -16, 17], [x * 1.15, -44, 25], [x * .8, -74, 16], 1.7, 1.4, C.ink, { cut: 1, k: 2 });
  k.ball([0, -88, 6], [17, 16, 15], C.mauve).ball([-13, -106, 4], [6, 12, 4], C.aub, { rot: [0, 0, -14] }).ball([13, -106, 4], [6, 12, 4], C.aub, { rot: [0, 0, 14] });
  k.ball([-7, -88, 19], 5.6, C.white, { mat: 1 }).ball([7, -88, 19], 5.6, C.white, { mat: 1 }).ball([-6, -89, 24], 2.6, C.ink, { mat: 1 }).ball([8, -89, 24], 2.6, C.ink, { mat: 1 });
  k.ball([0, -80, 21], [4, 3, 3], C.plum).coil([-6, -98, 17], [0, -94, 20], [6, -98, 17], 1.4, 1.4, C.ink);
};
const brick = (n, col) => k => { k.box([0, 0, 0], [58 + 5 * Math.sin(n * 3), 19, 20], 9, col, { rot: [2, 3 * Math.sin(n), 1.5 * Math.cos(n * 2)] }).ball([30 * Math.sin(n * 7), 4, 24], [20, 11, 8], col, { cut: 1, k: 5 }).coil([-44, -9, 21], [-10, -12, 24], [30, -8, 21], 1.7, 1.4, col, { cut: 1, k: 2 }); };
const fly = n => k => {
  k.ball([-22, 20, -4], [27, 11, 4], C.mustard, { rot: [20, 0, -30 - 6 * n] }).ball([24, 20, -4], [27, 11, 4], C.mustard, { rot: [20, 0, 28 + 5 * n] });
  k.ball([0, 0, 0], [21, 17, 17], C.choc).ball([17, 4, 4], [11, 11, 11], C.cocoa).ball([24, 9, 11], 8, C.tomato, { mat: 1 }).ball([24, 9, -5], 8, C.tomato, { mat: 1 });
  for (const x of [-9, 0, 9]) k.coil([x, -8, 8], [x - 4, -20, 12], [x - 2, -26, 8], 2.4, 1.8, C.ink);
};
// the poo cube you stack: 100 units a side once the lumps are on, centred, square enough to tile
const block = n => k => {
  const a = Math.sin(n * 2.3 + 1), b = Math.cos(n * 3.1), c = [C.choc, [104, 58, 37], [92, 50, 34]][n];
  k.box([0, 0, 0], [48.8, 48.8, 46], 12, c).ball([a * 5, b * 4, 30], [43, 43, 19], c, { k: 12 }).swirl([a * 4, b * 3, 47], 11.5, 2, 7.4, C.wal, { k: 1.5, rot: [0, 0, 40 + n * 115] });
  k.ball([-34, 38 * b, 48], [15, 12, 8], c, { cut: 1, k: 8 }).ball([36, -30 * a, 48], [12, 16, 8], c, { cut: 1, k: 8 }).ball([30 * a, 53, 26], [16, 5, 18], c, { cut: 1, k: 7 });
};
// what is left of the dinner: only its outline is used, the clay itself is live
S.mound = k => {
  const MO = [116, 52, 104];
  k.ball([-90, 130, -20], [220, 226, 130], MO).ball([86, 150, -10], [112, 210, 112], MO, { k: 60 }).ball([10, 318, -10], [112, 100, 86], MO, { k: 60 });
  k.ball([-150, 60, 0], [160, 150, 128], MO, { k: 40 }).ball([110, 34, 0], [100, 80, 104], MO, { k: 30 });
  for (const [x, y, q] of [[104, 402, 40], [158, 352, 42], [196, 284, 37]]) k.disc([x, y, 0], q, 190, 6, MO, { cut: 1, k: 3 });
};

/* ------------------------------------------------------------------ the set itself, built in picture positions */
// the point that appears at picture position (sx, sy) of 1600 x 900 when it stands at depth z
const V = (sx, sy, z) => { const k = (EZ * 100 - z) / (EZ * 100); return [EX * 100 + (sx - EX * 100) * k, EY * 100 + (H - EY * 100 - sy) * k, z]; };
const cm = px => px / Q, up = py => H - py / Q;            // world px to set position on the plane of play
const FLOOR = up(588), LEDGE = up(308), WL = up(600), BED = up(700), PX0 = cm(388), PX1 = cm(768);
const WALL = -240, ARCH_A = V(402, 335, WALL), ARCH_B = V(1296, 566, WALL), HOLE = V(735, 440, WALL), RA = 138, RB = 100;
const FRONT = 60, BACK = -90;                              // the play layer is a shallow tray: this is how deep its floor is
const Z1 = -640, Z2 = -1300, Z3 = -2000;                  // the chambers behind
S.wall = k => {
  k.box([800, 712, WALL - 60], [1300, 330, 60], 6, C.bone).box([800, 236, WALL - 56], [1300, 150, 62], 8, C.putty, { rot: [0, 0, .15] });
  for (let i = 0; i < 9; i++) k.coil([-120 + i * 200, 388 + 3 * Math.sin(i * 4), WALL + 8], [-20 + i * 200, 384 + 4 * Math.sin(i * 2), WALL + 11], [84 + i * 200, 388 + 3 * Math.sin(i * 4 + 4), WALL + 8], 10, 9.4, C.wal);
  // openings
  k.disc([ARCH_A[0], ARCH_A[1], WALL - 50], RA, 130, 6, C.caramel, { cut: 1, k: 5 }).box([ARCH_A[0], ARCH_A[1] - 260, WALL - 50], [RA, 260, 130], 4, C.caramel, { cut: 1, k: 5 });
  k.disc([ARCH_B[0], ARCH_B[1], WALL - 50], RB, 130, 6, C.caramel, { cut: 1, k: 5 }).box([ARCH_B[0], ARCH_B[1] - 260, WALL - 50], [RB, 260, 130], 4, C.caramel, { cut: 1, k: 5 });
  k.disc([HOLE[0], HOLE[1], WALL - 24], 118, 74, 8, C.aub, { cut: 1, k: 5 });
  for (const [x, y, r] of [[600, 20, 62], [668, 40, 82], [752, 50, 86], [838, 34, 80], [905, 6, 60], [712, 110, 34], [800, 104, 38]]) { const p = V(x, y, WALL); k.ball([p[0], p[1], WALL - 40], [r, r, 420], C.wal, { cut: 1, k: 4 }); }
  // a ring of hand-cut blocks round each arch
  const ring = (A, R, n, cols, h) => { for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI, q = R + h * .72; k.box([A[0] + Math.cos(a) * q, A[1] + Math.sin(a) * q, WALL + 4 + 3 * Math.sin(i * 5)], [h * .8, (q * Math.PI / n) * .47, 20], 8, cols[i % cols.length], { rot: [2 * Math.sin(i * 3), 3 * Math.cos(i * 2), a * 57.3 + 1.5 * Math.sin(i * 7)] }); }
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.box([A[0] + s * (R + h * .68), A[1] - 30 - i * 56, WALL + 4], [h * .74, 25, 20], 8, cols[(i + (s > 0 ? 1 : 0)) % cols.length], { rot: [0, 3 * Math.sin(i * 3 + s), 1.6 * Math.sin(i * 5 + s)] }); };
  ring(ARCH_A, RA, 11, [C.wal, C.oat, C.putty, C.oat, C.mauve, C.oat], 34); ring(ARCH_B, RB, 9, [C.wal, C.oat, C.plum, C.oat], 27);
  // bricks showing where the plaster came away
  [[566, 92, C.oat], [634, 136, C.caramel], [700, 162, C.oat], [774, 166, C.plum], [852, 134, C.oat], [925, 88, C.caramel], [980, 42, C.oat], [1010, 440, C.oat], [560, 612, C.caramel], [1108, 650, C.oat], [972, 640, C.wal], [900, 616, C.oat]].forEach(([x, y, c], i) => { const p = V(x, y, WALL); k.box([p[0], p[1], WALL - 6], [40 + 5 * Math.sin(i * 3), 17, 16], 7, c, { rot: [3 * Math.sin(i), 4 * Math.cos(i), 5 * Math.sin(i * 2.3)] }); });
};
S.eyes = k => {
  k.ball([-42, -4, 4], [40, 38, 34], C.mauve).ball([32, 4, 4], [44, 42, 36], C.mauve).box([0, -52, 40], [120, 50, 80], 4, C.mauve, { cut: 1, k: 3, rot: [0, 0, 5] });
  k.ball([-41, -8, 4], [34, 32, 29], C.white, { mat: 1 }).ball([33, 0, 4], [37, 35, 31], C.white, { mat: 1 });
  k.ball([-26, -14, 30], [13, 14, 8], C.ink, { mat: 1 }).ball([52, -7, 30], [14, 15, 8], C.ink, { mat: 1 });
  k.coil([-72, -34, 26], [-44, -52, 32], [-14, -36, 28], 4.5, 3.6, C.mauve).coil([2, -30, 28], [34, -50, 34], [66, -28, 26], 4.5, 3.6, C.mauve);
};
S.collar = k => {
  const cols = [C.oat, C.putty, C.mauve, C.oat, C.plum, C.putty, C.oat, C.wal, C.oat, C.mauve, C.putty, C.oat, C.plum, C.putty, C.wal];
  for (let i = 0; i < 15; i++) { const a = i * 24 + 4 + 2.2 * Math.sin(i * 5), r = a * Math.PI / 180, q = 142 + 3 * Math.sin(i * 2.4); k.box([Math.cos(r) * q, Math.sin(r) * q, 4 + 4 * Math.sin(i * 3.3)], [23, 26.5, 24], 9, cols[i], { rot: [4 * Math.sin(i), 5 * Math.cos(i * 2), a] }); }
  k.ring([0, 0, 18], 114, 9, C.ink).ring([1, -1, 8], 171, 8, C.ink);
  k.coil([-52, -150, 26], [-56, -190, 34], [-52, -226, 24], 10, 8, C.tealD, { mat: 1 }).ball([-52, -230, 24], [11, 14, 11], C.tealD, { mat: 1, k: 6 });
  k.coil([48, -146, 26], [54, -200, 34], [48, -262, 24], 12, 8, C.tealD, { mat: 1 }).ball([48, -266, 24], [13, 17, 12], C.tealD, { mat: 1, k: 6 });
};
S.mid1 = k => {
  const col = (sx, r, c, c2, sy0) => { const p = V(sx, 0, Z1); k.rod([p[0], 60, Z1], [p[0] + 8, 1100, Z1], r, r * .94, c); for (const y of [230, 420, 640, 860]) k.ring([p[0] + 3, y, Z1], r + 2, 13, c2, { rot: [90, 0, 0] }); };
  col(338, 52, C.tealD, C.mauve); col(1362, 46, C.plum, C.oat);
  let a = V(200, 168, Z1), b = V(620, 158, Z1); k.rod([a[0], a[1], Z1 + 90], [b[0], b[1], Z1 + 90], 27, 27, C.oat).ring([a[0] + 330, a[1] + 8, Z1 + 90], 28, 11, C.plum, { rot: [0, 90, 0] });
  a = V(640, 122, -430); k.box([a[0] + 60, a[1] - 16, -440], [190, 16, 70], 10, C.oat).box([a[0] + 60, a[1] - 50, -450], [150, 22, 50], 10, C.wal);
  a = V(468, 150, Z1 + 60); for (let i = 0; i < 6; i++) k.ring([a[0] + 3 * Math.sin(i), a[1] - i * 25, Z1 + 60], 15, 5, C.char, { rot: [0, i % 2 ? 80 : 14, 0] });
  
  k.box([800, 70, Z1 + 20], [1500, 90, 270], 10, C.putty);
};
S.mid2 = k => {
  k.box([800, 800, Z2], [2200, 900, 60], 10, C.mauve);
  const cut = (sx, sy, r) => { const p = V(sx, sy, Z2); k.disc([p[0], p[1], Z2], r, 200, 6, C.aub, { cut: 1, k: 8 }).box([p[0], p[1] - 700, Z2], [r, 700, 200], 4, C.aub, { cut: 1, k: 8 }); };
  cut(438, 330, 150); cut(756, 60, 230); cut(1284, 588, 105);
  for (const [sx, sy, r] of [[438, 330, 150], [1284, 588, 105]]) { const p = V(sx, sy, Z2); k.ring([p[0], p[1], Z2 + 60], r + 24, 24, C.oat); }
  k.box([800, 60, Z2 + 60], [2200, 90, 420], 10, C.grey);
};
S.far = k => { // a colonnade across a great dark hall
  k.box([800, 900, Z3 - 160], [3400, 1800, 80], 10, C.aub).box([800, 60, Z3 + 300], [3400, 90, 500], 10, C.grey);
  for (let i = 0; i < 17; i++) { const x = -560 + i * 172; k.box([x, 700, Z3], [44, 800, 44], 20, i % 3 ? C.oat : C.tealL); }
  for (const y of [330, 660, 1010, 1380]) k.box([800, y, Z3 + 8], [3400, 26, 50], 10, C.oat);
};
S.valve = k => {
  k.rod([-210, -56, -30], [260, -40, -30], 44, 46, C.pipe).ring([-120, -57, -30], 46, 15, C.mauve, { rot: [0, 90, 0] }).rod([0, -40, -20], [0, -6, 50], 20, 16, C.char);
  k.ring([0, 0, 60], 92, 15, C.wal); for (let i = 0; i < 5; i++) { const a = i * 1.2566 + .35; k.rod([0, 0, 60], [Math.cos(a) * 90, Math.sin(a) * 90, 60], 10, 9, C.wal); } k.ball([0, 0, 66], [22, 22, 18], C.rose);
};
S.leaves = k => {
  k.rope([[-60, -160, 0], [-30, -60, 10], [10, 30, 0], [70, 100, 10]], 9, C.oliveD);
  for (const [x, y, a, w, c] of [[-20, -10, 150, 62, C.olive], [34, 30, 20, 66, C.oliveD], [78, 112, 60, 58, C.olive], [-46, -90, 200, 48, C.olive], [10, -40, -20, 58, C.olive]]) { const r = a * Math.PI / 180; k.ball([x + Math.cos(r) * w, y + Math.sin(r) * w, 12], [w, w * .42, 9], c, { rot: [-20, 14, a] }); }
};
S.glow = k => { k.ball([-78, 88, 20], [56, 53, 56], [228, 240, 250], { mat: 5 }); };
S.glass = k => { k.ball([0, 14, 0], [22, 28, 22], [255, 226, 186], { mat: 4 }).ball([0, -14, 0], [37, 34, 34], [255, 226, 186], { mat: 4, k: 18 }); };
// ground: a slab with a rolled lip, dark earth under it (bricks are pressed into its face)
const ground = (x0, x1) => k => {
  const w = (x1 - x0) / 2, c = (x0 + x1) / 2, m = (FRONT + BACK) / 2, d = (FRONT - BACK) / 2;
  k.box([c, FLOOR - 104, m - 4], [w - 5, 90, d - 6], 6, C.char).box([c, FLOOR - 15, m], [w, 15, d], 9, C.bone);
  const n = Math.round(w / 80); for (let i = 0; i < n; i++) { const a = x0 + i * 2 * w / n, b = a + 2 * w / n + 6; k.coil([a, FLOOR - 32 + 2 * Math.sin(i * 3), FRONT - 6], [(a + b) / 2, FLOOR - 35 + 3 * Math.sin(i * 5), FRONT - 2], [b, FLOOR - 32 + 2 * Math.cos(i * 4), FRONT - 6], 6.6, 5.6, C.ink); }
  for (let i = 0; i < n * 2; i++) k.ball([x0 + (i + .5) * w / n + 14 * Math.sin(i * 5), FLOOR + 5, 46 - 110 * Math.abs(Math.sin(i * 3))], [30, 7, 22], C.bone, { cut: 1, k: 6 });
};
// the trough the pool sits in: far side, bottom and a rolled edge
S.basin = k => {
  const a = PX0 - 1, b = PX1 + 1, m = (a + b) / 2;
  k.box([m, 60, BACK - 8], [(b - a) / 2 + 20, FLOOR - 62, 10], 4, C.tealD).box([m, BED - 60, -15], [(b - a) / 2 + 20, 60, 75], 4, C.tealD);
  k.rope([[a, FLOOR - 1, FRONT - 2], [a + 4, FLOOR - 50, FRONT], [a, BED + 40, FRONT - 2], [a + 6, BED + 2, FRONT - 2], [a + 50, BED - 8, FRONT - 2], [m, BED - 9, FRONT], [b - 50, BED - 8, FRONT - 2], [b - 6, BED + 2, FRONT - 2], [b, BED + 40, FRONT - 2], [b - 4, FLOOR - 50, FRONT], [b, FLOOR - 1, FRONT - 2]], 11, C.putty);
};
// the ledge; x is measured from its free end
S.shelf = k => {
  k.box([244, -51, -20], [238, 22, 72], 8, C.putty).box([244, -15, -15], [244, 15, 76], 9, C.bone);
  k.coil([8, -32, 57], [240, -35, 60], [480, -31, 57], 5.5, 6, C.ink).coil([10, -76, 48], [240, -78, 52], [480, -75, 48], 6.5, 6, C.ink);
  for (let i = 0; i < 9; i++) k.ball([38 + i * 52 + 5 * Math.sin(i * 4), -54 + 4 * Math.sin(i * 7), 52], [6.5, 6.5, 6], C.ink, { mat: 1 });
  for (let i = 0; i < 6; i++) k.ball([44 + i * 70, 4, 20 - 50 * Math.sin(i * 3)], [30, 6, 22], C.bone, { cut: 1, k: 6 });
};
S.socket = k => {
  k.rod([0, 62, 0], [0, 84, 0], 5.5, 4.6, C.ink).disc([0, 50, 0], 17, 15, 5, C.plum, { rot: [90, 0, 0] }).ring([0, 38, 0], 17, 4.5, C.char, { rot: [90, 0, 0] });
  k.coil([15, 48, 12], [44, 52, 14], [46, 30, 14], 2.6, 2.4, C.ink); for (let i = 0; i < 6; i++) k.ball([46 + Math.sin(i * 2) * 1.5, 22 - i * 11, 14], 4, C.char, { mat: 1 }); k.ball([46, -48, 14], [8, 10, 8], C.plum);
};
const lamp = (r, c) => k => k.ball([0, 0, 0], r, c, { mat: 6 });

/* ------------------------------------------------------------------ call sheet: who stands where, on which layer */
const BULB = [745, 170];                                   // world px
function callSheet() {
  const O = [], put = (layer, build, at, o) => { o = o || {}; const c = Clay(); build(c); const R = turn(o.rot);
    const ob = { L: c.L, n: c.L.length / 24, layer, solid: !!o.solid, at: at.map(v => v / 100), R, s: o.s || 1, seed: o.seed || 1.3 + (O.length % 40) * 1.77, cell: (o.cell || 34) / 100, dent: o.dent == null ? 1 : o.dent, lump: (o.lump == null ? 5 : o.lump) / 100, vox: o.vox !== false && ['far', 'mid2', 'mid1', 'wall'].includes(layer) }; O.push(ob); return ob; };
  const world = (o, p) => { const q = p.map(v => v / 100 * o.s), R = o.R; return [0, 1, 2].map(i => o.at[i] + R[i * 3] * q[0] + R[i * 3 + 1] * q[1] + R[i * 3 + 2] * q[2]); };
  const Zr = [0, 0, 0], lamps = [];
  const bulb = (layer, sx, sy, z, r, c) => { const p = V(sx, sy, z); put(layer, lamp(r, c), p, { vox: false, lump: 0 }); return p.map(v => v / 100); };

  /* the finished distance */
  put('far', S.far, Zr, { cell: 160, lump: 24, dent: .6 }); put('mid2', S.mid2, Zr, { cell: 90, lump: 16 }); put('mid1', S.mid1, Zr, { cell: 60, lump: 10 });
  const warm = [255, 214, 160], cool = [190, 226, 236], rosy = [255, 190, 196];
  for (const [sx, sy, z, r, c] of [[415, 300, -1800, 26, cool], [470, 262, -1780, 20, warm], [604, 22, -2000, 22, warm], [842, 60, -1800, 24, cool], [1258, 600, -1780, 22, warm], [1318, 560, -1800, 18, cool]]) bulb('far', sx, sy, z, r, c);
  for (const [sx, sy, z, r, c] of [[505, 226, -1200, 12, warm], [612, 60, -1180, 13, rosy], [900, 30, -1180, 13, warm], [1336, 540, -1200, 10, rosy]]) bulb('mid2', sx, sy, z, r, c);
  lamps.push([...bulb('mid1', 398, 262, -330, 12, warm), .12, 6.5, 5.6, 4.4]);
  lamps.push([...bulb('mid1', 1262, 520, -700, 12, warm), .15, 4, 3.1, 2.1]);
  lamps.push([...V(640, 8, -360).map(v => v / 100), .2, 2.6, 2.7, 2.6]);
  lamps.push([...V(740, 60, -1900).map(v => v / 100), 1.2, 5, 6, 6.2]);
  put('mid1', S.momo, V(492, 676, -390), { s: 1.16, cell: 34, seed: 35.5, rot: [0, -4, 10] });
  put('mid1', S.toilet, V(706, 122, -420), { s: .60, cell: 40, seed: 37.5, rot: [6, -28, 0] });

  /* the back wall */
  put('wall', S.wall, Zr, { cell: 50, lump: 8, dent: 1.5 });
  put('wall', S.collar, [HOLE[0], HOLE[1], WALL], { s: .96, cell: 38 }); put('wall', S.eyes, [HOLE[0], HOLE[1], WALL - 30], { s: .98, cell: 34, rot: [0, 6, 0] });
  put('wall', S.clock, V(598, 236, WALL + 10), { s: .72, cell: 30, rot: [0, 0, -5] });

  /* the fixed pieces of the play layer */
  const set = (b, at, o) => put('set', b, at, o), hard = o => Object.assign({ solid: true }, o);
  set(ground(-190, PX0 - 1), Zr, hard({ cell: 38, seed: 8.2, lump: 3 })); set(ground(PX1 + 1, 1760), Zr, hard({ cell: 38, seed: 9.4, lump: 3 })); set(S.basin, Zr, hard({ cell: 32, lump: 3 }));
  [[108, 820, C.bone, -1], [262, 815, C.oat, 1.5], [188, 873, C.plum, -.6], [372, 873, C.bone, 1], [30, 874, C.oat, 1], [404, 816, C.mauve, -1], [1040, 820, C.oat, 1], [1190, 816, C.bone, -1], [1120, 874, C.bone, 1], [1270, 873, C.wal, -1.4], [1392, 816, C.mauve, 1.2], [1540, 820, C.bone, 1], [1480, 874, C.oat, -.8]].forEach(([x, y, c, a], i) => set(brick(i + 1, c), V(x, y, 45), { cell: 26, seed: 10.3 + i * 1.7, rot: [0, 0, a] }));
  const CB = (x, y, n, s, a, z) => set(cube(n), [x, y, z || 0], hard({ s: s / 98, rot: [0, 12 * Math.sin(n * 1.9 + .6), -a], seed: 13 + n * 2.37, cell: 36, dent: 1.7, lump: 6 }));
  CB(545, BED, 1, 59, 1); CB(605, BED, 2, 58, -2, -5); CB(546, BED + 56, 5, 58, -2); CB(604, BED + 56, 6, 59, 1.5, -5); CB(575, BED + 112, 9, 66, 1.5);
  CB(796, BED, 3, 61, -1); CB(858, BED, 4, 61, 2, -5); CB(797, BED + 59, 7, 60, 2); CB(857, BED + 59, 8, 61, -2, -5); CB(826, BED + 118, 10, 71, -1.5);
  set(S.fish, [708, 82, 22], { s: .72, cell: 24, rot: [0, 14, 5] });
  set(S.shelf, [cm(927), LEDGE, 0], hard({ cell: 34, lump: 3 })); set(S.pillar, [1514, 304, -14], hard({ s: 1.02, cell: 28 }));
  const po = { cell: 42, dent: 1.1, lump: 8, rot: [0, -12, 0], seed: 19.9 }, pipe = [1494, LEDGE + 8, -78], P = set(S.pipe, pipe, po); set(S.glow, pipe, Object.assign({}, po, { lump: 0 }));
  set(S.rail, [1196, 892, -80], { cell: 30, s: 1.05 }); set(bat(1), [1150, 872, -76], { cell: 22, s: .95 }); set(bat(.95), [1236, 872, -76], { cell: 22, s: .85, rot: [0, 14, 4] });
  set(S.daisy, [452, FLOOR, -40], { cell: 22, s: .82 });
  set(S.beetle, [1392, FLOOR + 1, 40], { s: .66, cell: 22, rot: [0, -8, 0] }); set(S.hotdog, [1262, LEDGE - 1, -45], { s: .56, cell: 24, rot: [0, 18, 0] });

  put('mound', S.mound, [198, FLOOR, -40], { lump: 9, rot: [0, -3, 0] });

  put('fg', S.valve, V(1478, 904, 560), { cell: 40, s: 1.0, rot: [-6, -14, 0] }); put('fg', S.leaves, V(-12, 850, 760), { cell: 40, s: .8 }); put('fg', S.leaves, V(500, -34, 700), { cell: 40, s: .52, rot: [0, 0, 196], seed: 44 });

  /* sprites: each has a frame on the sheet and stands on its anchor */
  const frames = {}, GAP = 8; let ox = GAP;
  const SH = 128, spr = (name, w, h, ax, ay, parts) => { const f = frames[name] = { x: ox, y: 4, w, h, ax, ay }; ox += w + GAP; for (const [b, at, o] of parts) put('sprite', b, [(f.x + ax) / Q + at[0], (SH - f.y - ay) / Q + at[1], at[2] || 0], o); };
  for (const n in POSES) spr('kengo.' + n, 104, 116, 52, 112, [[kengo(POSES[n]), [0, 0, 0], { s: .41, cell: 34, dent: .9, lump: 4, seed: 27.5, rot: [0, 23, 0] }]]);
  for (let i = 0; i < 3; i++) spr('cube.' + i, CUBE + 8, CUBE + 8, CUBE / 2 + 4, CUBE / 2 + 4, [[block(i), [0, 0, 0], { s: cm(CUBE) / 100, cell: 34, dent: 1.6, lump: 4, seed: 14 + i * 3.1 }]]);
  spr('bulb', 76, 92, 32, 56, [[S.glass, [0, 0, 0], { lump: 0, s: .72 }], [S.socket, [0, 0, 0], { cell: 24, lump: 2, s: .72 }]]);
  spr('junji.sit', 100, 116, 50, 110, [[S.junji, [0, 0, 0], { s: .52, cell: 36, dent: .9, lump: 5, seed: 31.5, rot: [0, -8, 0] }], [S.slice, [21, 71, 40], { s: .47, cell: 24, lump: 2, dent: .7, rot: [8, -18, 38] }]]);
  [0, 1].forEach(i => spr(i ? 'fly.1' : 'fly', 36, 32, 18, 18, [[fly(i), [0, 0, 0], { s: .42, cell: 24, rot: [10, 12, 0] }]]));

  const dir = p => { const a = world(P, [0, 0, 0]), b = world(P, p); return [0, 1, 2].map(i => b[i] - a[i]); }, un = v => { const l = Math.hypot(...v); return v.map(q => q / l); };
  const day = world(P, [-112, 92, 41]), bp = V(BULB[0] / Q, BULB[1] / Q, 250);
  return { O, frames, sheet: [Math.ceil(ox / 8) * 8, SH], day, lights: [[...bp.map(v => v / 100), .13, ...K.bulb], [...day, .44, ...K.day], ...lamps], dayN: un(dir([-78.8, -16, 61.6])) };
}
// exposure sheet
const K = { bulb: [40, 35.5, 29.5], day: [26, 31, 35], env: [.52, .52, .55], air: [.13, .115, .13], fog: [.0013, .015], expo: 2.8, coc: 29 * Q, spp: 88, amb: 64 };

/* ------------------------------------------------------------------ the darkroom */
const yieldNow = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
let busy = null;
export async function bake(opts = {}) { while (busy) await busy.catch(() => {}); busy = run(opts); try { return await busy; } finally { busy = null; } }

async function run({ progress }) {
  const T0 = performance.now(), log = [], mark = n => log.push(n + ' ' + Math.round(performance.now() - T0));
  let step = 0; const tell = (f, l) => { step = Math.max(step, f); if (progress) progress(step, l); };
  const cv = document.createElement('canvas'); cv.width = cv.height = 4;
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('The clay bake needs WebGL2, which this browser does not offer.');
  const kill = () => { const e = gl.getExtension('WEBGL_lose_context'); if (e && !gl.isContextLost()) e.loseContext(); };
  try {
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('The clay bake needs float render targets, which this graphics card does not offer.');
    if (gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) < 400) throw new Error('The clay bake needs more shader uniforms than this graphics card offers.');
    return await develop();
  } finally { kill(); }

  async function develop() {
    tell(.01, 'rolling out the clay');
    const par = gl.getExtension('KHR_parallel_shader_compile'), Pr = {}, ok = {};
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, vs = mk(gl.VERTEX_SHADER, VS);
    for (const [n, src] of Object.entries({ COPY, TRACE, RAD, LIGHT, SMOOTH, HEIGHT, SHADE, BAKE, PRINT, DOF, FINAL })) { const p = gl.createProgram(), f = mk(gl.FRAGMENT_SHADER, src); gl.attachShader(p, vs); gl.attachShader(p, f); gl.linkProgram(p); Pr[n] = { p, f, u: {}, n }; }
    gl.bindVertexArray(gl.createVertexArray());
    const lost = () => { if (gl.isContextLost()) throw new Error('The graphics context was lost during the clay bake.'); };
    // wait for the card without holding up the page
    const sync = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (;;) { await yieldNow(); lost(); const s = gl.clientWaitSync(f, 0, 0); if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED || s === gl.WAIT_FAILED) break; } gl.deleteSync(f); };
    const tex2 = (f, w, h, lin, mips) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, f, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : lin ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const tex3 = (f, w, h, d) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, 1, f, w, h, d); for (const [a, b] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['WRAP_R', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_' + a], gl[b]); return t; };
    const fbo = (...ts) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((t, i) => gl.COLOR_ATTACHMENT0 + i)); return f; };
    const use = n => { const P = Pr[n]; if (!ok[n]) { if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) { lost(); throw new Error('Clay bake shader ' + n + ': ' + (gl.getShaderInfoLog(P.f) || gl.getProgramInfoLog(P.p))); } ok[n] = 1; } gl.useProgram(P.p); return P; };
    const loc = (P, k) => k in P.u ? P.u[k] : (P.u[k] = gl.getUniformLocation(P.p, k));
    const U = (P, o) => { for (const k in o) { const l = loc(P, k), v = o[k]; if (!l) continue; if (typeof v === 'number') gl.uniform1f(l, v); else if (v.i != null) gl.uniform1i(l, v.i); else if (v.m) gl.uniformMatrix3fv(l, false, v.m); else if (v.v4) gl.uniform4fv(l, v.v4); else if (v.v3) gl.uniform3fv(l, v.v3); else if (v.length === 2) gl.uniform2fv(l, v); else if (v.length === 3) gl.uniform3fv(l, v); else gl.uniform4fv(l, v); } };
    const unbind = () => { for (let i = 0; i < 9; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindTexture(gl.TEXTURE_3D, null); } };
    const bind = (P, o) => { unbind(); let i = 0; for (const k in o) { const l = loc(P, k); if (!l) continue; gl.activeTexture(gl.TEXTURE0 + i); const v = o[k]; gl.bindTexture(v.d3 ? gl.TEXTURE_3D : gl.TEXTURE_2D, v.d3 || v); gl.uniform1i(l, i); i++; } };
    const I = i => ({ i }), tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3), target = (f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); };
    const primed = {}, prime = async n => { if (primed[n]) return; primed[n] = 1; gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); const f = gl.getParameter(gl.FRAMEBUFFER_BINDING); tri(); await sync(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.disable(gl.SCISSOR_TEST); mark('primed ' + n); };
    const tiles = async (w, h, nx, ny) => { gl.enable(gl.SCISSOR_TEST); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = Math.floor(w * i / nx), y = Math.floor(h * j / ny); gl.scissor(x, y, Math.floor(w * (i + 1) / nx) - x, Math.floor(h * (j + 1) / ny) - y); tri(); if (i % 4 === 3) { gl.flush(); await yieldNow(); } } gl.disable(gl.SCISSOR_TEST); };
    if (par) for (const n in Pr) while (!gl.isContextLost() && !gl.getProgramParameter(Pr[n].p, par.COMPLETION_STATUS_KHR)) await yieldNow();
    for (const n in Pr) { use(n); await yieldNow(); } mark('shaders'); tell(.12, 'rolling out the clay');

    const { O, frames, sheet, day, lights, dayN } = callSheet(), NL = lights.length;
    const objU = (o, i) => ({ uA: o.at, uR: { m: o.R }, uSc: o.s, uSeed: o.seed, uLump: o.lump, uId: i });   // row-major R read as column-major = its inverse
    O.forEach((o, i) => { o.u = objU(o, i); });
    { const by = {}; for (const o of O) { const l = by[o.layer] = by[o.layer] || []; o.id = l.length; l.push(o); o.u.uId = o.id; } }   // numbered within the layer: the surface table has 128 rows
    // lumps in world space, for culling
    for (const o of O) { o.w = []; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < o.n; i++) { const b = i * 24, q = [o.L[b + 20] * o.s, o.L[b + 21] * o.s, o.L[b + 22] * o.s], r = o.L[b + 23] * o.s, c = [0, 1, 2].map(j => o.at[j] + o.R[j * 3] * q[0] + o.R[j * 3 + 1] * q[1] + o.R[j * 3 + 2] * q[2]), cut = o.L[b + 17] > .5; o.w.push({ c, r, cut, k: o.L[b + 16] * o.s }); if (!cut) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], c[j] - r); hi[j] = Math.max(hi[j], c[j] + r); } } o.lo = lo; o.hi = hi; }
    const pack = (o, idx) => { const a = new Float32Array(idx.length * 24); let k = 0, f = -1e9, b = 1e9; idx.forEach((i, j) => { for (let q = 0; q < 24; q++) a[j * 24 + q] = o.L[i * 24 + q]; const w = o.w[i]; if (!w.cut) { f = Math.max(f, w.c[2] + w.r); b = Math.min(b, w.c[2] - w.r); k = Math.max(k, o.L[i * 24 + 16]); } }); return { o, a, n: idx.length, soft: k, f, b, solid: f > -1e8 }; };
    // every culled list becomes a row of one texture, so a draw only has to name its row
    const shelf = rows => { const h = Math.max(rows.length, 1), d = new Float32Array(MAXN * 24 * h); rows.forEach((p, i) => { p.row = i; d.set(p.a, i * MAXN * 24); }); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, MAXN * 6, h, 0, gl.RGBA, gl.FLOAT, d); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };

    /* 1. the volume: only what the finished distance and the wall's soft shading need */
    const vD = tex3(gl.R16F, NX, NY, NZ), vA = tex3(gl.RGBA8, NX, NY, NZ), dz = z => z > ZB ? VX : VX * (1 + (ZB - z) / (VX * LA)), zs = i => i + .5 < S0 ? ZF - (i + .5) * VX : ZB - VX * LA * (Math.exp((i + .5 - S0) / LA) - 1), band = z => Math.max(.6, 3 * dz(z));
    const depth = (w, h) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); };
    const s0 = tex2(gl.R16F, NX, NY), s2 = tex2(gl.RGBA8, NX, NY), slice = fbo(s0, tex2(gl.RGBA8, NX, NY), s2); depth(NX, NY);   // drawn flat, then passed into the volume: a depth buffer cannot sit beside a 3D target here
    let P = use('TRACE'); gl.depthFunc(gl.LESS); gl.viewport(0, 0, NX, NY); const into = gl.createFramebuffer(), packs = [], jobs = Array.from({ length: NZ }, () => []); let draws = 0;
    for (const o of O) { if (!o.vox) continue;
      const B = band(o.lo[2]); const go = (x0, y0, x1, y1, d) => { const m = Math.max(.9, B * .75), idx = []; o.w.forEach((w, i) => { if (w.c[0] + w.r + m > x0 && w.c[0] - w.r - m < x1 && w.c[1] + w.r + m > y0 && w.c[1] - w.r - m < y1) idx.push(i); });
        if ((idx.length > MAXN && d < 8) || (idx.length > 12 && d < 5 && Math.max(x1 - x0, y1 - y0) > 4)) { if (x1 - x0 > y1 - y0) { const c = (x0 + x1) / 2; go(x0, y0, c, y1, d + 1); go(c, y0, x1, y1, d + 1); } else { const c = (y0 + y1) / 2; go(x0, y0, x1, c, d + 1); go(x0, c, x1, y1, d + 1); } return; }
        const p = pack(o, idx.slice(0, MAXN)); if (!p.solid) return; packs.push(p);
        for (let i = 0; i < NZ; i++) { const z = zs(i), b = band(z); if (z > p.f + b || z < p.b - b) continue; const k = EZ / (EZ - z), ex = v => (EX + (v - EX) * k + 1) / VX, ey = v => (EY + (v - EY) * k + 1) / VX;
          const X0 = Math.max(0, Math.floor(ex(x0))), X1 = Math.min(NX, Math.ceil(ex(x1))), Y0 = Math.max(0, Math.floor(ey(y0))), Y1 = Math.min(NY, Math.ceil(ey(y1))); if (X1 > X0 && Y1 > Y0) jobs[i].push([p, X0, Y0, X1 - X0, Y1 - Y0]); } };
      go(Math.max(o.lo[0] - B, -12), Math.max(o.lo[1] - B, -8), Math.min(o.hi[0] + B, 28), Math.min(o.hi[1] + B, 18), 0); }
    { const t = shelf(packs), c = use('COPY'); unbind(); for (const [i, x] of [[0, s0], [1, s2], [2, t]]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); } gl.uniform1i(loc(c, 'a'), 0); gl.uniform1i(loc(c, 'b'), 1); P = use('TRACE'); gl.uniform1i(loc(P, 'tP'), 2); }
    U(P, { uMode: I(1), uScale: 1, uOrtho: 0, uN: I(0) }); gl.bindFramebuffer(gl.FRAMEBUFFER, slice); await prime('TRACE'); gl.enable(gl.DEPTH_TEST);
    for (let i = 0, last = null; i < NZ; i++) { gl.disable(gl.SCISSOR_TEST); gl.clearBufferfv(gl.COLOR, 0, [band(zs(i)), 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]); gl.enable(gl.SCISSOR_TEST); U(P, { uZ: zs(i) });
      for (const [p, x, y, w, h] of jobs[i]) { if (last !== p) { if (!last || last.o !== p.o) U(P, p.o.u); U(P, { uRow: I(p.row), uN: I(p.n), uSoft: p.soft }); last = p; } gl.scissor(x, y, w, h); tri(); draws++; }
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, into); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, vD, 0, i); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, vA, 0, i); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); use('COPY'); tri();
      P = use('TRACE'); gl.bindFramebuffer(gl.FRAMEBUFFER, slice); gl.enable(gl.DEPTH_TEST); if (i % 24 === 23) { gl.flush(); await yieldNow(); } }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); await sync(); mark('volume(' + draws + ')'); tell(.24, 'letting the light bounce');

    /* 2. light leaving every surface, bounced */
    const lightU = { uNL: I(NL), 'uLp[0]': { v4: lights.flatMap(l => l.slice(0, 4)) }, 'uLc[0]': { v4: lights.flatMap(l => [...l.slice(4, 7), 0]) }, 'uLn[0]': { v4: lights.flatMap((l, i) => i === 1 ? [...dayN, 1] : [0, 0, 0, 0]) }, uEnv: K.env, uAmb: 0 };
    // the bulb moves and the pipe opens in front of the wall, so the distance gets only a little of the one and none of the other
    const dim = Object.assign({}, lightU, { 'uLc[0]': { v4: lights.flatMap((l, i) => [...l.slice(4, 7).map(v => v * (i === 0 ? .3 : i === 1 ? 0 : 1)), 0]) } });
    const vR = [0, 1].map(() => tex3(gl.RGBA16F, NX / 2, NY / 2, NZ / 2)), rf = vR.map(t => Array.from({ length: NZ / 2 }, (_, i) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, i); return f; }));
    for (let b = 0; b < 3; b++) { P = use('RAD'); bind(P, { vD: { d3: vD }, vA: { d3: vA }, vR: { d3: vR[(b + 1) & 1] } }); U(P, Object.assign({ uB: I(b) }, dim)); for (let i = 0; i < NZ / 2; i++) { target(rf[b & 1][i], NX / 2, NY / 2); U(P, { uSl: i }); tri(); if (i % 22 === 21) await sync(); } }
    const rad = vR[0]; mark('bounce'); tell(.36, 'letting the light bounce');

    /* 3. photographs. s: pixels per picture pixel of the 1600 x 900 layout */
    const sets = {}, gset = (key, w, h, sub, lit) => sets[key] || (sets[key] = (() => {
      const g0 = tex2(gl.RG32F, w, h), g1 = tex2(gl.RGBA16F, w, h), g2 = tex2(gl.RGBA8, w, h), gH = tex2(gl.R16F, w, h), f = fbo(g0, g1, g2); depth(w, h);
      const st = 2, lw = w / st, lh = h / st, L = lit ? [0, 1].map(() => { const t = [0, 1, 2].map(() => tex2(gl.RGBA16F, lw, lh)); return { t, f: fbo(...t) }; }) : null, ow = w / sub, oh = h / sub, c = tex2(gl.RGBA16F, ow, oh, 1, lit), r = tex2(gl.RGBA16F, ow, oh, 1, lit);
      return { w, h, sub, g0, g1, g2, gH, f, fH: fbo(gH), step: st, lw, lh, L, ow, oh, c, r, fc: fbo(c, r) }; })());
    const drop = key => { const G = sets[key]; if (!G) return; for (const t of [G.g0, G.g1, G.g2, G.gH, G.c, G.r]) gl.deleteTexture(t); delete sets[key]; };
    const setO = objs => { const u = new Float32Array(512); objs.forEach((o, i) => u.set([o.seed, o.cell, o.dent, 0], i * 4)); return { v4: u }; };
    // ray-march a list of objects into the G-buffer. cut: instead of their picture, the slice through z = cut
    const shoot = async (f, w, h, s, objs, ortho, cut) => {
      target(f, w, h); gl.disable(gl.SCISSOR_TEST); P = use('TRACE'); unbind(); gl.clearBufferfv(gl.COLOR, 0, [0, -1, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
      const flat = ortho || cut != null, BW = w / s, BH = h / s, work = [];
      for (const o of objs) {
        const rects = o.w.map(w => { const k = flat ? 1 : EZ / Math.max(EZ - w.c[2] - w.r * .5, 1), k2 = flat ? 1 : EZ / (EZ - w.c[2]), X = flat ? w.c[0] * 100 : (EX + (w.c[0] - EX) * k2) * 100, Y = flat ? w.c[1] * 100 : (EY + (w.c[1] - EY) * k2) * 100, r = (w.r + w.k * .4) * k * 104 + 2; return [X - r, Y - r, X + r, Y + r]; });
        let bx = [1e9, 1e9, -1e9, -1e9]; rects.forEach((r, i) => { if (!o.w[i].cut) bx = [Math.min(bx[0], r[0]), Math.min(bx[1], r[1]), Math.max(bx[2], r[2]), Math.max(bx[3], r[3])]; });
        bx = [Math.max(0, bx[0]), Math.max(0, bx[1]), Math.min(BW, bx[2]), Math.min(BH, bx[3])];
        const lim = s > 3 ? 60 : s > 1 ? 130 : s > .6 ? 200 : 420, go = (x0, y0, x1, y1) => { if (x1 <= x0 || y1 <= y0) return; const idx = []; rects.forEach((r, i) => { if (r[2] > x0 && r[0] < x1 && r[3] > y0 && r[1] < y1) idx.push(i); });
          const big = Math.max(x1 - x0, y1 - y0); if ((big > lim && idx.length > 3) || (idx.length > MAXN && big > 24)) { if (x1 - x0 > y1 - y0) { const c = Math.round((x0 + x1) / 2); go(x0, y0, c, y1); go(c, y0, x1, y1); } else { const c = Math.round((y0 + y1) / 2); go(x0, y0, x1, c); go(x0, c, x1, y1); } return; }
          const p = pack(o, idx.slice(0, MAXN)); if (!p.solid) return; const X = Math.floor(x0 * s), Y = Math.floor(y0 * s); p.sc = [X, Y, Math.ceil(x1 * s) - X, Math.ceil(y1 * s) - Y]; work.push(p); };
        go(...bx); }
      const t = shelf(work); bind(P, { tP: t }); U(P, { uMode: I(cut != null ? 2 : 0), uScale: s, uOrtho: ortho ? 1 : 0, uZ: cut || 0 }); gl.enable(gl.DEPTH_TEST); gl.enable(gl.SCISSOR_TEST); let last = null, n = 0;
      for (const p of work) { if (last !== p.o) U(P, p.o.u); last = p.o; gl.scissor(...p.sc); U(P, { uRow: I(p.row), uN: I(p.n), uSoft: p.soft, uFront: p.f + .1, uBack: p.b - .1 }); tri(); if (++n % 60 === 0) { gl.flush(); await yieldNow(); } }
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); await sync(); gl.deleteTexture(t); };
    const texture = async (G, s, uO, ortho) => { P = use('HEIGHT'); bind(P, { g0: G.g0, g2: G.g2 }); U(P, { uScale: s, uOrtho: ortho ? 1 : 0, 'uO[0]': uO }); target(G.fH, G.w, G.h); await prime('HEIGHT'); await tiles(G.w, G.h, 4, 2); };
    // rays through the volume from every visible point, then smoothed along surfaces; returns the index of the result
    const lit = async (G, s, N, amb, lamps = lightU) => {
      P = use('LIGHT'); bind(P, { g0: G.g0, g1: G.g1, vD: { d3: vD }, vR: { d3: rad } }); const per = 4; U(P, Object.assign({}, lamps, { uStep: I(G.step), uS: I(per), uTot: I(N), uScale: s, uOrtho: 0, uFog: K.fog, uAmb: amb }));
      target(G.L[0].f, G.lw, G.lh); for (let i = 0; i < 3; i++) gl.clearBufferfv(gl.COLOR, i, [0, 0, 0, 0]); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = 0; i < N; i += per) { U(P, { uI0: I(i) }); tri(); gl.flush(); if (i % 16 === 12) await sync(); } gl.disable(gl.BLEND);
      let cur = 0; P = use('SMOOTH'); for (const j of [1, 2]) { bind(P, { g0: G.g0, g1: G.g1, tA: G.L[cur].t[0], tB: G.L[cur].t[1], tF: G.L[cur].t[2] }); U(P, { uStep: I(G.step), uJ: I(j), uScale: s, uOrtho: 0 }); cur ^= 1; target(G.L[cur].f, G.lw, G.lh); tri(); }
      return cur; };
    const read = async (f, w, h, n) => { await sync(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); const out = []; for (let i = 0; i < n; i++) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); const im = new ImageData(w, h); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(im.data.buffer)); out.push(im); await yieldNow(); } gl.readBuffer(gl.COLOR_ATTACHMENT0); return out; };
    const print = async (G, blur, w, h) => { const f = fbo(tex2(gl.RGBA8, w, h), tex2(gl.RGBA8, w, h)); P = use('PRINT'); bind(P, { tC: G.c, tR: G.r }); U(P, { uBlur: blur }); target(f, w, h); tri(); const [albedo, relief] = await read(f, w, h, 2); return { albedo, relief }; };
    const layer = n => O.filter(o => o.layer === n), focus = .35, coc = z => K.coc * ((focus - z) / (EZ - z));

    // the finished pictures: far (three layers) and the foreground
    const acc = tex2(gl.RGBA16F, OW, OH, 1, 1), fa = fbo(acc), shot = {};
    for (const [name, z0, rmax, taps, end] of [['far', -23, 26, 150], ['mid2', -13, 20, 180], ['mid1', -6.4, 14, 150, 'far'], ['fg', 7.6, 34, 170, 'fg']]) {
      const back = name !== 'fg', s = .4, G = gset('half', W * s, H * s, 1, true), objs = layer(name);
      if (name === 'far' || name === 'fg') { target(fa, OW, OH); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, name === 'far' ? 1 : 0]); }
      await shoot(G.f, G.w, G.h, s, objs); target(G.fH, G.w, G.h); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
      const cur = await lit(G, s, K.spp, 0, back ? dim : lightU);
      P = use('SHADE'); bind(P, { g0: G.g0, g1: G.g1, g2: G.g2, gH: G.gH, tA: G.L[cur].t[0], tB: G.L[cur].t[1], tF: G.L[cur].t[2], vD: { d3: vD }, vR: { d3: rad } });
      U(P, Object.assign({}, back ? dim : lightU, { uScale: s, uOrtho: 0, uFocus: focus, uCoc: K.coc, uC0: coc(z0), uSub: I(1), uStep: I(G.step), 'uO[0]': setO(objs), 'uEm[0]': { v3: [4.2, 4.0, 3.7, 2.6, 2.9, 3.1, 13, 13, 13, 0, 0, 0] }, uAir: K.air }));
      target(G.fc, G.ow, G.oh); await prime('SHADE'); await tiles(G.ow, G.oh, 4, 2);
      gl.activeTexture(gl.TEXTURE0); for (const t of [G.c, G.r]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }
      P = use('DOF'); bind(P, { tC: G.c, tR: G.r }); U(P, { uMax: rmax * Q, uLs: s / Q, uTaps: I(taps) }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); target(fa, OW, OH); await tiles(OW, OH, 4, 2); gl.disable(gl.BLEND);
      if (end) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, acc); gl.generateMipmap(gl.TEXTURE_2D); const f = fbo(tex2(gl.RGBA8, OW, OH)); P = use('FINAL'); bind(P, { tC: acc }); U(P, { uExpo: K.expo, uOpaque: I(end === 'far' ? 1 : 0) }); target(f, OW, OH); tri(); [shot[end]] = await read(f, OW, OH, 1); }
      await sync(); mark(name); tell(step + .08, 'photographing the distance');
    }

    // relief: the wall (soft), the fixed set (sharp)
    const relief = async (G, s, objs, o) => {
      const ortho = o.kind === 2; await shoot(G.f, G.w, G.h, s, objs, ortho); mark(o.name + ':trace'); const uO = setO(objs); await texture(G, s, uO, ortho); const cur = o.amb ? await lit(G, s, K.amb, o.amb) : 0;
      P = use('BAKE'); bind(P, Object.assign({ g0: G.g0, g1: G.g1, g2: G.g2, gH: G.gH }, { tA: o.amb ? G.L[cur].t[0] : G.g2 })); U(P, { uScale: s, uOrtho: ortho ? 1 : 0, uSub: I(G.sub), uStep: I(G.step), uKind: I(o.kind), uAoR: o.ao, 'uO[0]': uO, uPool: o.pool || [0, 0, 0, 0], uPoolZ: [(BACK + 1) / 100, FRONT / 100 - .02] });
      target(G.fc, G.ow, G.oh); await prime('BAKE'); await tiles(G.ow, G.oh, 4, 3); const r = await print(G, o.blur || 0, G.ow, G.oh); mark(o.name); return r; };
    const wall = await relief(gset('wall', OW, OH, 1, true), Q, layer('wall'), { name: 'wall', kind: 1, ao: .2, amb: .34, blur: 1.7 }); drop('wall'); tell(.80, 'pressing in the bricks');
    const setObjs = layer('set'), set = await relief(gset('set', OW * 2, OH * 2, 2), Q * 2, setObjs, { name: 'set', kind: 0, ao: .2, pool: [PX0 / 100, PX1 / 100, WL / 100, 0] }); drop('set'); tell(.90, 'setting the stage');

    // sprites
    const GS = gset('sprites', sheet[0] * 4, sheet[1] * 4, 4), atlas = await relief(GS, Q * 4, layer('sprite'), { name: 'sprites', kind: 2, ao: .12 }); drop('sprites'); tell(.96, 'dressing the actors');

    /* 4. masks, on the grid */
    const GM = (() => { const g0 = tex2(gl.RG32F, GW, GH), f = fbo(g0, tex2(gl.RGBA16F, GW, GH), tex2(gl.RGBA8, GW, GH)); depth(GW, GH); return f; })(), px = new Float32Array(GW * GH * 4);
    const mask = async (objs, cut) => { await shoot(GM, GW, GH, GW / W, objs, false, cut); gl.bindFramebuffer(gl.FRAMEBUFFER, GM); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, GW, GH, gl.RGBA, gl.FLOAT, px); const m = new Uint8Array(GW * GH); for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) m[y * GW + x] = px[((GH - 1 - y) * GW + x) * 4 + 1] >= 0 ? 1 : 0; return m; };
    const solid = tidy(await mask(setObjs.filter(o => o.solid), -.08)), clay = await mask(layer('mound')), foot = Math.round(588 / CELL);
    for (let x = 0; x < GW; x++) { const col = y => y * GW + x; if (clay[col(foot - 5)]) for (let y = foot - 5; y < foot; y++) clay[col(y)] = 1; for (let y = 0; y < GH; y++) clay[col(y)] = clay[col(y)] && y < foot && !solid[col(y)] ? MAT.CLAY : 0; }
    mark('masks');

    const err = gl.getError(); if (err) log.push('gl error ' + err); { const e = gl.getExtension('WEBGL_debug_renderer_info'); if (e) log.push(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)); }
    const seen = p => { const k = EZ / (EZ - p[2]); return { x: Math.round((EX + (p[0] - EX) * k) * 100 * Q), y: Math.round(OH - (EY + (p[1] - EY) * k) * 100 * Q) }; }, eyes = seen([HOLE[0] / 100, HOLE[1] / 100, WALL / 100]), arch = seen([ARCH_B[0] / 100, ARCH_B[1] / 100, WALL / 100]);
    tell(1, 'done'); mark('end');
    return {
      W: OW, H: OH, far: shot.far, wall, set, fg: shot.fg, solid, clay,
      water: { x0: 388, x1: 768, y0: 600, y1: 700 },
      sprites: { atlas, frames },
      actors: [{ frame: 'junji.sit', x: 1040, y: 590, face: 1 }, { frame: 'fly', x: 1012, y: 172, face: -1 }, { frame: 'fly.1', x: 430, y: 214, face: 1 }],
      lights: [
        { id: 'bulb', x: BULB[0], y: BULB[1], radius: 22, color: [1.0, 0.82, 0.60], power: 1.0, movable: true, anchor: { x: BULB[0], y: -10 } },
        { id: 'pipe', ...seen(day), radius: 32, color: [0.70, 0.85, 1.0], power: 0.5, movable: false },
        { id: 'arch', x: arch.x, y: arch.y, radius: 30, color: [1.0, 0.74, 0.52], power: 0.12, movable: false },
        { id: 'culvert', x: eyes.x, y: eyes.y, radius: 40, color: [0.80, 0.45, 0.95], power: 0.06, movable: false }
      ],
      ambient: [0.10, 0.10, 0.12], spawn: { x: 860, y: 588 }, log
    };
  }
}

/* The slice is a little ragged and has cracks between stacked pieces: close the cracks, then make every walkable top one level row */
function tidy(m) {
  const at = (a, x, y) => a[Math.min(GH - 1, Math.max(0, y)) * GW + Math.min(GW - 1, Math.max(0, x))], pass = (a, want) => { const o = new Uint8Array(a.length); for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { let hit = false; for (let j = -1; j < 2 && !hit; j++) for (let i = -1; i < 2; i++) if (at(a, x + i, y + j) === want) { hit = true; break; } o[y * GW + x] = hit ? want : 1 - want; } return o; };
  const o = pass(pass(m, 1), 0), g = v => Math.round(v / CELL);
  // the walkable pieces: where to look for them, and how far down they reach
  for (const [x0, x1, y0, y1, down] of [[0, 388, 560, 620, GH], [768, 1280, 560, 620, GH], [388, 768, 680, 720, GH], [930, 1280, 290, 330, 0], [420, 500, 530, 580, 0], [620, 704, 530, 580, 0], [396, 520, 596, 640, 175], [600, 720, 596, 640, 175]]) {
    const tops = []; for (let x = g(x0); x < g(x1); x++) if (!o[(g(y0) - 3) * GW + x]) for (let y = g(y0); y < g(y1); y++) if (o[y * GW + x]) { tops.push([x, y]); break; }
    if (!tops.length) continue; const row = tops.map(t => t[1]).sort((a, b) => a - b)[tops.length >> 1];
    const a = down === GH || y0 === 290 ? g(x0) : tops[0][0], b = down === GH ? g(x1) - 1 : tops[tops.length - 1][0];
    for (let x = a; x <= b; x++) { if (o[(g(y0) - 3) * GW + x]) continue; for (let y = g(y0) - 2; y < row; y++) o[y * GW + x] = 0; for (let y = row; y < (down || row + 4); y++) o[y * GW + x] = 1; }
  }
  return o;
}
