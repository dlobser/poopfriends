// The passes that turn lumps into a photographed-looking clay figure. From angrypoop/js/figure/shaders.js; new here: the list texture is folded
// (many figures at once), a photograph can be the face, soap film, and a cheaper light for low quality.
//   FEEL   the same tiles at a quarter of the size: how far a bundle of 4 x 4 rays can go before any of them could touch clay (halves the work)
//   MARCH  tiles of the figure's box, each with the few lumps that can be seen in it -> depth + grain, normal, colour
//   EDGE   smooths every edge of the figures just taken
//   LIGHT  one soft key light from the upper left, contact shading, cast shadows, thumb marks, gloss -> premultiplied sRGB
export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;
`;
export const TILE_VS = `
layout(location=0) in vec4 a0;   // tile x y (atlas px), row in the list texture, number of lumps
layout(location=1) in vec2 a1;   // nearest and furthest z in this tile
uniform vec4 uMap;               // atlas px = local * uMap.x + uMap.yz
uniform vec4 uRect;              // the figure's box in the atlas
uniform vec2 uAtlas; uniform float uTile;
out vec2 vP; flat out ivec2 vT; flat out vec2 vZ;
void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)), q=min(a0.xy+c*uTile,uRect.zw);
  vP=(q-uMap.yz)/uMap.x; vT=ivec2(a0.zw+.5); vZ=a1; gl_Position=vec4(q/uAtlas*2.-1.,0.,1.); }`;

const NOISE3 = `
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn3(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;

const MAP = `
uniform sampler2D tL; uniform usampler2D tI; uniform vec4 uMap; uniform float uSoft; // the widest blend in this figure
in vec2 vP; flat in ivec2 vT; flat in vec2 vZ;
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
    int i=int(texelFetch(tI,ivec2((vT.x&3)*48+j,vT.x>>2),0).r); vec4 M=LP(i,5); float lb=length(p-M.xyz)-M.w;
    if(lb>d+uSoft) continue;                    // cannot matter: something else is nearer
    vec4 K=LP(i,4); bool cut=K.y>.5; if(lb>d+K.x) continue;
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
`;

export const FEEL_FS = MAP + `
layout(location=0) out float o0;
void main(){
  float r=2.9/uMap.x,z=vZ.x+r; o0=-1000.;
  for(int i=0;i<22;i++){ float d=map(vec3(vP,z))*.96-r; if(d<.12){ o0=z; return; } z-=d; if(z<vZ.y-r) return; }
  o0=z; }`;

export const MARCH_FS = NOISE3 + MAP + `
uniform sampler2D tZ;            // where to start: from FEEL
layout(location=0) out vec4 oZ; layout(location=1) out vec4 oN; layout(location=2) out vec4 oC;
void main(){
  float z=texelFetch(tZ,ivec2(gl_FragCoord.xy)/4,0).r; if(z<-900.) discard;
  float px=1./uMap.x,hit=px*.5,e=max(px*.8,.28),d0=0.; int st=0,id=0; vec3 p=vec3(vP,z),n=vec3(0.),lq=vec3(0.);
  for(int i=0;i<44;i++){                      // one loop for the ray and then the three normal taps: map() is compiled once
    float d=map(st==0?p:st==1?p+vec3(e,0.,0.):st==2?p+vec3(0.,e,0.):p+vec3(0.,0.,e));
    if(st==0){ if(d<hit||(i>=38&&d<px*1.5)){ id=gId; lq=gQ; d0=d; } else { p.z-=max(d*.97,hit); if(p.z<vZ.y||i>=38) discard; continue; } }
    else n[st-1]=d-d0;
    if(st==3) break;
    st++;
  }
  vec4 c=LP(id,3); n=normalize(n);
  // thumb marks, dents, grain: they belong to the lump, so they move with it
  float g=0.; if(c.w<.5){ vec3 q=lq+LP(id,4).z*7.; float w=vn3(q*.135+3.);
    g=1.15*w-.62*smoothstep(.52,.86,vn3(q*.19+11.))+.30*vn3(q*.55)+.13*vn3(q*1.35); c.rgb*=.90+.20*w; }
  oZ=vec4(p.z,g,0.,1.); oN=vec4(n*.5+.5,1.); oC=vec4(sqrt(clamp(c.rgb,0.,1.)),(c.w+1.)/8.); }`;

export const LIGHT_FS = `
uniform sampler2D g0,g1,g2,tP; uniform vec4 uMap; uniform vec4 uRect; uniform vec3 uKey; uniform int uAO,uSH,uFace; uniform vec3 uHead; uniform vec4 uHq; uniform float uHr; uniform vec2 uAtlas;   // uFace: 0 no photo, 1 photo, 2 leave a hole
layout(location=0) out vec4 o0;
const vec3 LD=vec3(-.492,.587,.643);
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
float hz(ivec2 q){ q=clamp(q,ivec2(uRect.xy),ivec2(uRect.zw)-1); return texelFetch(g0,q,0).r; }
void main(){
  ivec2 ip=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(g0,ip,0);
  // the outline: how much of this texel's neighbourhood is figure; just outside, borrow the clay next door
  float cv=0.; ivec2 nb=ivec2(9);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 q=ivec2(x,y); if(texelFetch(g0,ip+q,0).a>.5){ int d=abs(x)+abs(y); cv+=d==0?4.:d==1?2.:1.; if(d<abs(nb.x)+abs(nb.y)) nb=q; } }
  cv/=16.; if(cv<.01) discard;
  if(a.a<.5){ ip+=nb; a=texelFetch(g0,ip,0); }
  float s=uMap.x,z=a.r; vec4 c2=texelFetch(g2,ip,0); vec3 n=normalize(texelFetch(g1,ip,0).xyz*2.-1.), n0=n, al=c2.rgb*c2.rgb; float mat=floor(c2.a*8.+.5)-1.;
  if(mat<.5){ // the marks tilt the surface
    vec4 x1=texelFetch(g0,ip+ivec2(1,0),0),x0=texelFetch(g0,ip-ivec2(1,0),0),y1=texelFetch(g0,ip+ivec2(0,1),0),y0=texelFetch(g0,ip-ivec2(0,1),0);
    vec2 g=vec2(x1.g-x0.g,y1.g-y0.g)*s*.5; g*=vec2(step(abs(x1.r-z)+abs(x0.r-z),5.),step(abs(y1.r-z)+abs(y0.r-z),5.)); g=clamp(g,-.9,.9);
    n=normalize(n-vec3(g,0.)*.62*max(n.z,.25)); }
  if(mat>3.5&&mat<4.5){ if(uFace==2) discard;
    if(uFace==1){ vec3 w=vec3((vec2(ip)+.5-uMap.yz)/s,z)-uHead; vec3 h=qr(vec4(-uHq.xyz,uHq.w),w)/uHr; vec4 t=texture(tP,vec2(.5+h.x/1.66,.5-(h.y+.05)/1.66)); al=mix(al,pow(t.rgb/max(t.a,.01),vec3(2.2)),t.a); } }
  float gloss=mat<.5?.10:mat<1.5?1.:mat<2.5?.75:mat<3.5?.05:mat<4.5?.04:1.;
  // what closes in on this point: creases, armpits, under the chin
  float ph=h12(vec2(ip&7))*6.283,ao=0.;
  for(int i=0;i<uAO;i++){ float f=(float(i)+.6)/float(uAO),R=mix(1.5,17.,f*f),an=ph+float(i)*2.4; ivec2 q=ip+ivec2(round(vec2(cos(an),sin(an))*R*s)); float zq=hz(q); if(zq<-900.) continue;
    vec3 d=vec3(vec2(q-ip)/s,zq-z); float l2=dot(d,d); ao+=max(dot(d,n0)-.25-.05*R,0.)/(sqrt(l2)+.4)*max(1.-l2/900.,0.); }
  ao=clamp(1.-ao*2.31/float(uAO),.22,1.);
  // the key light's own shadow: chin on chest, arm on belly
  float sh=0.; vec2 l=normalize(LD.xy); float up=LD.z/length(LD.xy);
  for(int i=0;i<uSH;i++){ float t=1.6+float(i)*(2.2+.55*float(i)); float zq=hz(ip+ivec2(round(l*(t+.6*ph)*s))); float o=zq-(z+n0.z*.8+t*up); sh=max(sh,smoothstep(.0,3.+t*.12,o)*smoothstep(46.,24.,o)*(1.-t*.012)); }
  float nl=dot(n,LD),w=.16; vec3 wrap=max((vec3(nl)+vec3(w*1.5,w,w*.8))/(1.+vec3(w*1.5,w,w*.8)),0.);
  vec3 key=uKey*wrap*mix(vec3(1.),vec3(.30,.24,.27),sh);
  vec3 fill=mix(vec3(.40,.33,.34),vec3(.46,.49,.56),.5+.5*n.y)*(.75+.25*n.z);
  float top=max(al.r,max(al.g,al.b)); vec3 aoC=pow(vec3(ao),1.-.5*al/(top+.02)); // clay glows a little in its own folds
  vec3 col=al*(key*mix(vec3(1.),aoC,.6)+fill*aoC);
  float nh=max(dot(n,normalize(LD+vec3(0.,0.,1.))),0.),fr=pow(1.-max(n.z,0.),4.),op=1.-sh*.85;
  if(mat>.5&&mat<1.5){ col=mix(col,vec3(.55,.58,.62),.35*fr)+vec3(.9)*smoothstep(.93,.975,dot(reflect(vec3(0,0,-1),n),normalize(vec3(-.42,.55,.72)))); }
  else col+=(gloss*.9*pow(nh,70.)+(.05+gloss*.12)*pow(nh,13.))*op+vec3(.20,.22,.26)*fr*ao*.35;
  if(mat>4.5){ // soap film: rainbow toward the edge, clear in the middle, a window's glint
    float e=1.-max(n0.z,0.); vec3 rb=.5+.5*cos(6.283*(e*1.5+vec3(.0,.33,.67))+n0.x*2.5+n0.y*3.); col=mix(col,rb*.9+.12,.42*smoothstep(.15,.9,e))+vec3(.5)*pow(e,3.)+vec3(.9)*smoothstep(.955,.985,dot(reflect(vec3(0,0,-1),n0),normalize(vec3(-.42,.6,.66)))); cv*=mix(.80,1.,smoothstep(.2,.7,e)); }
  o0=vec4(pow(1.-exp(-1.32*col),vec3(.4545))*cv,cv); }`;

export const COPY_VS = `out vec2 v; void main(){ v=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); gl_Position=vec4(v*2.-1.,0.,1.); }`;
export const COPY_FS = `uniform sampler2D t; in vec2 v; layout(location=0) out vec4 o; void main(){ o=texelFetch(t,ivec2(gl_FragCoord.xy),0); }`;
/* Last, every edge is smoothed: outlines, the borders between two colours of clay, one lump in front of another. (FXAA, on premultiplied
   colour; the coverage counts as brightness, so that a dark suit has an outline too.) A coarse picture blown up then looks soft, not stepped. */
export const EDGE_FS = `uniform sampler2D t; uniform vec2 uPx; uniform float uSpan; layout(location=0) out vec4 o;
float Y(vec4 c){ return dot(c.rgb,vec3(.42,.46,.12))+c.a*.45; }
void main(){
  vec2 v=gl_FragCoord.xy*uPx; vec4 M=texture(t,v); float a=Y(texture(t,v+vec2(-.5,-.5)*uPx)),b=Y(texture(t,v+vec2(.5,-.5)*uPx)),c=Y(texture(t,v+vec2(-.5,.5)*uPx)),d=Y(texture(t,v+vec2(.5,.5)*uPx)),m=Y(M);
  float lo=min(m,min(min(a,b),min(c,d))),hi=max(m,max(max(a,b),max(c,d))); if(hi-lo<max(.018,hi*.05)){ o=M; return; }
  vec2 g=vec2((c+d)-(a+b),(a+c)-(b+d)); g.x=-g.x; float k=max((a+b+c+d)*.012,.004); g=clamp(g/(min(abs(g.x),abs(g.y))+k),-uSpan,uSpan)*uPx;
  vec4 A=.5*(texture(t,v-g*.1667)+texture(t,v+g*.1667)),B=.5*A+.25*(texture(t,v-g*.5)+texture(t,v+g*.5)); float y=Y(B); o=y<lo||y>hi?A:B; }`;
