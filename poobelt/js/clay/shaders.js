// The two passes that turn lumps into a photographed-looking clay figure.
//   MARCH  tiles of the figure's box, each with the few lumps that can be seen in it -> depth + grain, normal, colour
//   LIGHT  one soft key light from the upper left (the poo's own), contact shading, cast shadows, thumb marks, gloss
export const MARCH_VS = `
layout(location=0) in vec4 a0;   // tile x y (atlas px), row in the list texture, number of lumps
layout(location=1) in vec2 a1;   // nearest and furthest z in this tile
uniform vec4 uMap;               // atlas px = local * uMap.x + uMap.yz; uMap.w = facing
uniform vec4 uRect;              // the figure's box in the atlas
uniform vec2 uAtlas; uniform float uTile;
out vec2 vP; flat out ivec2 vT; flat out vec2 vZ;
void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)), q=min(a0.xy+c*uTile,uRect.zw);
  vP=(q-uMap.yz)/uMap.x*vec2(uMap.w,1.); vT=ivec2(a0.zw+.5); vZ=a1; gl_Position=vec4(q/uAtlas*2.-1.,0.,1.); }`;

export const MARCH_FS = `
precision highp usampler2D;
uniform sampler2D tL; uniform usampler2D tI; uniform vec4 uMap; uniform float uSoft; uniform vec4 uFr[12]; uniform vec3 uPoo; // the widest blend in this figure
in vec2 vP; flat in ivec2 vT; flat in vec2 vZ;
layout(location=0) out vec4 oZ; layout(location=1) out vec4 oN; layout(location=2) out vec4 oC;
#define LP(i,j) texelFetch(tL,ivec2(j,i),0)
vec3 qrot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
float bez(vec3 p,vec3 B,vec3 K,out float t){
  vec3 a=B,b=K-2.*B,c=a*2.,d=-p; float kk=1./dot(b,b),kx=kk*dot(a,b),ky=kk*(2.*dot(a,a)+dot(d,b))/3.,kz=kk*dot(d,a);
  float P=ky-kx*kx,q=kx*(2.*kx*kx-3.*ky)+kz,h=q*q+4.*P*P*P;
  if(h>=0.){ h=sqrt(h); vec2 x=(vec2(h,-h)-q)*.5; vec2 u=sign(x)*pow(abs(x),vec2(1./3.)); t=clamp(u.x+u.y-kx,0.,1.); return length(d+(c+b*t)*t); }
  float z=sqrt(-P),v=acos(clamp(q/(P*z*2.),-1.,1.))/3.,m=cos(v),n=sin(v)*1.7320508; vec2 s=clamp(vec2(m+m,-n-m)*z-kx,0.,1.);
  float d1=length(d+(c+b*s.x)*s.x),d2=length(d+(c+b*s.y)*s.y); t=d1<d2?s.x:s.y; return min(d1,d2); }
int gId; vec3 gQ;   // the lump whose clay this is, and where on that lump
float map(vec3 p){
  float d=1e3,far=1e3; gId=0;
  for(int j=0;j<vT.y;j++){
    int i=int(texelFetch(tI,ivec2(j,vT.x),0).r); vec4 M=LP(i,5); float lb=length(p-M.xyz)-M.w;
    if(lb>abs(d)+uSoft) continue;               // cannot matter: something else is nearer
    vec4 K=LP(i,4); bool cut=K.y>.5; if(lb>(cut?K.x-d:d+K.x)) continue;      // (a hole matters inside the clay: how deep, not how far)
    if(lb>2.+uSoft){ if(!cut) far=min(far,lb); continue; }
    vec4 A=LP(i,0),Q=LP(i,1),S=LP(i,2); vec3 q=p-A.xyz; float e,t; int ty=int(A.w+.5);
    if(ty==2){ e=bez(q,S.xyz,Q.xyz,t); e-=mix(S.w,Q.w,t); q=vec3(q.xy,t*20.); }
    else { q=qrot(Q,q);
      if(ty==0){ float k0=length(q/S.xyz),k1=length(q/(S.xyz*S.xyz)); e=k0*(k0-1.)/max(k1,1e-4); if(k0<.05) e=-min(S.x,min(S.y,S.z)); }
      else if(ty==1){ vec3 w=abs(q)-S.xyz+S.w; e=length(max(w,0.))+min(max(w.x,max(w.y,w.z)),0.)-S.w; }
      else e=length(vec2(length(q.xy)-S.x,q.z))-S.y; }
    float k=K.x;
    if(cut){ float g=max(k-abs(d+e),0.)/k; if(-e>d-k*.25){ gId=i; gQ=q; } d=max(d,-e)+g*g*k*.25; }
    else { if(e<d){ gId=i; gQ=q; } float g=max(k-abs(d-e),0.)/k; d=min(d,e)-g*g*k*.25; }
  }
  return min(d,far); }
void main(){
  float px=1./uMap.x,hit=px*.5,z=vZ.x; int st=0,id=0; vec3 p=vec3(vP,z),n=vec3(0.),lq=vec3(0.); float e=max(px*.8,.28),d0=0.;
  for(int i=0;i<52;i++){                      // one loop for the ray and then the three normal taps: map() is compiled once
    float d=map(st==0?p:st==1?p+vec3(e,0.,0.):st==2?p+vec3(0.,e,0.):p+vec3(0.,0.,e));
    if(st==0){ if(d<hit||(i>=46&&d<px*1.5)){ id=gId; lq=gQ; d0=d; } else { p.z-=max(d*.97,hit); if(p.z<vZ.y||i>=46) discard; continue; } }
    else n[st-1]=d-d0;
    if(st==3) break;
    st++;
  }
  vec4 c=LP(id,3); n=normalize(n);
  // thumb marks, dents, grain: they belong to the lump, so they move with it
  float g=0.; if(c.w>3.5){ vec3 q=lq+LP(id,4).z*7.; float w=vn3(q*.19+3.); g=1.5*w+.8*vn3(q*.5+7.); c.rgb*=.62+.75*w; }   // lumps of poop stuck on
  if(c.w<.5){ vec3 q=lq+LP(id,4).z*7.; float w=vn3(q*.135+3.);
    g=1.15*w-.62*smoothstep(.52,.86,vn3(q*.19+11.))+.30*vn3(q*.55)+.13*vn3(q*1.35); c.rgb*=.90+.20*w; }
  // poop painted on: a pattern that lies in the frame of this part of the body, so it stays where it landed. fill: how much of the skin it takes
  vec4 mk=LP(id,6); int fi=int(mk.x+.5);
  if(mk.x>-.5&&max(mk.y,mk.z)>.004){ vec3 q=qrot(uFr[fi+6],p-uFr[fi].xyz); q.x*=uMap.w; float fill=mix(mk.z,mk.y,smoothstep(-6.,10.,q.z)); vec3 o=q+mk.w*23.;
    float w=vn3(o*.052)*.52+vn3(o*.115+9.)*.31+vn3(o*.27+4.)*.17, f=clamp(fill,.002,.998), th=.5-.0745*log(f/(1.-f))-(fill>.97?.3:0.)-(fill<.01?-.3:0.), e2=w-th;
    if(e2>0.){ float fine=vn3(o*.33+2.),k=smoothstep(0.,.018,e2); c.rgb=mix(c.rgb,uPoo*(.60+.85*fine)*(.72+.5*smoothstep(0.,.08,e2)),k); c.w=4.; g=g*.4+2.3*smoothstep(0.,.05,e2)+1.6*fine+.5*vn3(o*.9); } }
  oZ=vec4(p.z,g,0.,1.); oN=vec4(n*vec3(uMap.w,1.,1.)*.5+.5,1.); oC=vec4(sqrt(clamp(c.rgb,0.,1.)),(c.w+1.)/8.); }`;

/** value noise in 3D, for the march pass */
export const NOISE3 = `
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn3(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;

/** A plain rectangle: uRect in the target's px. */
export const RECT_VS = `
uniform vec4 uRect; uniform vec2 uAtlas;
void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); gl_Position=vec4(mix(uRect.xy,uRect.zw,c)/uAtlas*2.-1.,0.,1.); }`;

export const LIGHT_FS = `
uniform sampler2D g0,g1,g2; uniform vec4 uMap; uniform vec4 uRect;
uniform vec4 uTint;   // colour, how much
uniform vec2 uWet;    // slime 0..1, flash 0..1
layout(location=0) out vec4 o0;
const vec3 LD=vec3(-.492,.587,.643);
float hz(ivec2 q){ q=clamp(q,ivec2(uRect.xy),ivec2(uRect.zw)-1); return texelFetch(g0,q,0).r; }
void main(){
  ivec2 ip=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(g0,ip,0); if(a.a<.5) discard;
  float s=uMap.x,z=a.r; vec4 c2=texelFetch(g2,ip,0); vec3 n=normalize(texelFetch(g1,ip,0).xyz*2.-1.), n0=n, al=c2.rgb*c2.rgb; float mat=floor(c2.a*8.+.5)-1.;
  vec2 P=(gl_FragCoord.xy-uMap.yz)/s;
  if(mat<.5||mat>3.5){ // the marks tilt the surface
    vec4 x1=texelFetch(g0,ip+ivec2(1,0),0),x0=texelFetch(g0,ip-ivec2(1,0),0),y1=texelFetch(g0,ip+ivec2(0,1),0),y0=texelFetch(g0,ip-ivec2(0,1),0);
    vec2 g=vec2(x1.g-x0.g,y1.g-y0.g)*s*.5; g*=vec2(step(abs(x1.r-z)+abs(x0.r-z),5.),step(abs(y1.r-z)+abs(y0.r-z),5.)); g=clamp(g,-.9,.9);
    n=normalize(n-vec3(g,0.)*.42*max(n.z,.25)); }
  float gloss=mat<.5?.10:mat<1.5?1.:mat<2.5?.75:mat<3.5?.05:.85;
  // slime: brown and wet, from the top down
  if(uWet.x>.02){ float w=vn(P*.11+7.)*.62+vn(P*.31)*.3+n0.y*.16, th=1.02-uWet.x*.72, m=smoothstep(th,th+.05,w)*.94; al=mix(al,vec3(.115,.058,.018)*(.8+.5*vn(P*.4)),m); gloss=mix(gloss,.7,m); }
  al=mix(al,uTint.rgb*(.35+.75*dot(al,vec3(.3,.5,.2))),uTint.a);
  // what closes in on this point: creases, armpits, under the chin
  float ph=h12(gl_FragCoord.xy)*6.283,ao=0.;
  for(int i=0;i<11;i++){ float f=(float(i)+.6)/11.,R=mix(1.5,17.,f*f),an=ph+float(i)*2.4; ivec2 q=ip+ivec2(round(vec2(cos(an),sin(an))*R*s)); float zq=hz(q); if(zq<-900.) continue;
    vec3 d=vec3(vec2(q-ip)/s,zq-z); float l2=dot(d,d); ao+=max(dot(d,n0)-.25-.05*R,0.)/(sqrt(l2)+.4)*max(1.-l2/900.,0.); }
  ao=clamp(1.-ao*.21,.22,1.);
  // the key light's own shadow: chin on chest, arm on belly
  float sh=0.; vec2 l=normalize(LD.xy); float up=LD.z/length(LD.xy);
  for(int i=0;i<7;i++){ float t=1.6+float(i)*(2.2+.55*float(i)); float zq=hz(ip+ivec2(round(l*(t+.6*ph)*s))); float o=zq-(z+n0.z*.8+t*up); sh=max(sh,smoothstep(.0,3.+t*.12,o)*smoothstep(46.,24.,o)*(1.-t*.012)); }
  float nl=dot(n,LD),w=.16; vec3 wrap=max((vec3(nl)+vec3(w*1.5,w,w*.8))/(1.+vec3(w*1.5,w,w*.8)),0.);
  vec3 key=vec3(2.02,1.84,1.60)*wrap*mix(vec3(1.),vec3(.30,.24,.27),sh);
  vec3 fill=mix(vec3(.40,.33,.34),vec3(.46,.49,.56),.5+.5*n.y)*(.75+.25*n.z);
  float top=max(al.r,max(al.g,al.b)); vec3 aoC=pow(vec3(ao),1.-.5*al/(top+.02)); // clay glows a little in its own folds
  vec3 col=al*(key*mix(vec3(1.),aoC,.6)+fill*aoC);
  float nh=max(dot(n,normalize(LD+vec3(0.,0.,1.))),0.),fr=pow(1.-max(n.z,0.),4.),op=1.-sh*.85;
  if(mat>.5&&mat<1.5){ col=mix(col,vec3(.55,.58,.62),.35*fr)+vec3(.9)*smoothstep(.93,.975,dot(reflect(vec3(0,0,-1),n),normalize(vec3(-.42,.55,.72)))); }
  else if(mat>3.5) col+=vec3(.95,.92,.85)*(.55*pow(nh,60.)+.16*pow(nh,11.))*op+vec3(.18,.17,.18)*fr*ao;
  else col+=(gloss*.9*pow(nh,70.)+(.05+gloss*.12)*pow(nh,13.))*op+vec3(.20,.22,.26)*fr*ao*.35;
  col=pow(1.-exp(-1.32*col),vec3(.4545));
  col=mix(col,vec3(1.,.985,.96),uWet.y); o0=vec4(col,1.); }`;

/** Lit figure -> its place in the layer (or in a portrait): one filtered copy. */
export const COPY_FS = `
uniform sampler2D uT; uniform vec4 uFrom; uniform vec2 uSize; // px in the target -> px in the atlas: xy + p*z
layout(location=0) out vec4 o0;
void main(){ vec2 q=(uFrom.xy+gl_FragCoord.xy*uFrom.z);
  if(uFrom.w>2.1){ vec4 s=vec4(0.); float h=uFrom.z*.25; for(int i=0;i<4;i++) s+=textureLod(uT,(q+vec2(i&1,i>>1)*2.*h-h)/uSize,0.); o0=s*.25; } else o0=textureLod(uT,q/uSize,0.); }`;
