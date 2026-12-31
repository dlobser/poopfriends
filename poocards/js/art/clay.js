// Poop Friends Studio (from Poo Golf and Backed Up): the clay itself. Modelling tools, the shaders, and the darkroom that turns lumps into pictures.
// Copied and adapted from sketches/flushed/climb/sprites.js (the unlit atlas) and poofighter/js/look/clay.js (the lit pictures);
// here both run on one WebGL2 context and share one ray-marcher.
//
// Units are the game's. Inside a sculpture x is right, y is UP, z is toward us; z = 0 is the plane of play.
/* mat: 0 clay with thumb marks. 1 glossy eyes. 3 smooth glaze. 4 lit glass. 5 soap film. 6 clear, with a bright rim. 7 teal glass, see-through.
   8 wood. 9 cardboard. 10 iron. 11 neon. 12 the view through a hole in the wall. 14 wax: marks, but satin. */
export const C = {
  white: [244, 238, 224], bone: [233, 221, 198], oat: [213, 196, 168], ink: [47, 33, 43], teal: [40, 154, 156], tealD: [10, 82, 92], mint: [86, 200, 194],
  pink: [240, 34, 122], rose: [208, 124, 132], blush: [240, 178, 186], plum: [106, 42, 100], aub: [70, 30, 68], choc: [98, 54, 35], cocoa: [66, 34, 24], wal: [140, 86, 54],
  caramel: [186, 128, 86], gold: [250, 188, 52], orange: [236, 112, 44], red: [222, 42, 40], leaf: [70, 140, 74], lime: [168, 206, 70], lilac: [168, 128, 176], chrome: [150, 163, 172],
  iron: [104, 112, 122], paper: [246, 242, 232], void: [34, 17, 34], snow: [255, 255, 255], glass: [96, 200, 196], soap: [246, 160, 184], soapL: [252, 200, 212], card: [196, 148, 100], cardD: [134, 92, 58],
  bean: [112, 62, 38], lemon: [250, 220, 60], gum: [252, 122, 178], mallow: [252, 240, 236], prune: [116, 58, 126], shell: [196, 236, 246], foam: [238, 246, 246], film: [84, 206, 204],
};
export const EN = { mat: 3 }, en = (o) => ({ mat: 3, ...o });

const MAXN = 64, IDS = 128;
const VS = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const BASE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
uniform float uScale;      // samples per unit
vec3 pos(ivec2 i, float z){ return vec3((vec2(i)+.5)/uScale*.01,z); }
`;
/* Card Shop: a tapering roll starts and ends its taper gently (no crease where it meets its round end: the heart and the drops had one), and grazing rays get twice the steps. */
/* march one object's lumps into the G-buffer. g0: z, id. g1: normal. g2: sqrt colour, mat / 32 */
const TRACE = BASE + `
uniform int uN, uRow; uniform sampler2D tP;
#define LP(i,j) texelFetch(tP,ivec2((i)*6+(j),uRow),0)
uniform vec3 uA; uniform mat3 uR; uniform float uSc, uLump, uSeed, uSoft, uFront, uBack, uId, uNear; uniform vec3 uMask;      // uMask: 1 = only the near wall, where z and y (from the anchor) may be
layout(location=0) out vec4 oZ; layout(location=1) out vec4 oN; layout(location=2) out vec4 oC;
vec3 qrot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
float bez(vec3 p, vec3 B, vec3 K, out float t){
  vec3 a=B, b=K-2.*B, c=a*2., d=-p; float kk=1./dot(b,b), kx=kk*dot(a,b), ky=kk*(2.*dot(a,a)+dot(d,b))/3., kz=kk*dot(d,a);
  float P=ky-kx*kx, q=kx*(2.*kx*kx-3.*ky)+kz, h=q*q+4.*P*P*P;
  if(h>=0.){ h=sqrt(h); vec2 x=(vec2(h,-h)-q)*.5; vec2 u=sign(x)*pow(abs(x),vec2(1./3.)); t=clamp(u.x+u.y-kx,0.,1.); return length(d+(c+b*t)*t); }
  float z=sqrt(-P), v=acos(clamp(q/(P*z*2.),-1.,1.))/3., m=cos(v), n=sin(v)*1.7320508; vec2 s=clamp(vec2(m+m,-n-m)*z-kx,0.,1.);
  float d1=length(d+(c+b*s.x)*s.x), d2=length(d+(c+b*s.y)*s.y); t=d1<d2?s.x:s.y; return min(d1,d2); }
float smax(float a, float b, float k){ float g=max(k-abs(a-b),0.)/k; return max(a,b)+g*g*k*.25; }
int gId;
float map(vec3 p){
  float d=1e3; gId=-1;
  for(int i=0;i<uN;i++){
    vec4 M=LP(i,5), K=LP(i,4); float lb=length(p-M.xyz)-M.w; bool cut=K.y>.5;
    if(lb>uNear+K.x+(cut?0.:uSoft)){ if(!cut) d=min(d,lb); continue; }
    vec4 A=LP(i,0), Q=LP(i,1), S=LP(i,2); vec3 q=p-A.xyz; float e, t; int ty=int(A.w+.5);
    if(ty==2){ e=bez(q,S.xyz,Q.xyz,t); e-=mix(S.w,Q.w,t*t*(3.-2.*t)); }
    else if(ty==6){ t=clamp(dot(q,Q.xyz)/dot(Q.xyz,Q.xyz),0.,1.); e=length(q-Q.xyz*t)-mix(S.w,Q.w,t*t*(3.-2.*t)); }
    else { q=qrot(Q,q);
      if(ty==0){ float k0=length(q/S.xyz), k1=length(q/(S.xyz*S.xyz)); e=k0*(k0-1.)/max(k1,1e-4); }
      else if(ty==1){ vec3 w=abs(q)-S.xyz+S.w; e=length(max(w,0.))+min(max(w.x,max(w.y,w.z)),0.)-S.w; }
      else if(ty==3){ e=length(vec2(length(q.xy)-S.x,q.z*S.z))-S.y; }
      else if(ty==4){ vec2 w=vec2(length(q.xy)-S.x,abs(q.z)-S.y)+S.w; e=length(max(w,0.))+min(max(w.x,w.y),0.)-S.w; }
      else if(ty==7){ float x=q.x*K.w, dr=(.5-.5*cos(x))*(.55+.45*sin(x*.37+K.z*7.)); q.y+=K.z*dr*smoothstep(S.y,-S.y,q.y);      // icing: a box whose lower edge hangs down in tongues
        vec3 w=abs(q)-S.xyz+S.w; e=(length(max(w,0.))+min(max(w.x,max(w.y,w.z)),0.)-S.w)*.72; }
      else { float o; if(ty==8){ vec2 w=abs(q.xy)-S.xy+S.w; o=length(max(w,0.))+min(max(w.x,w.y),0.)-S.w; }      // 8: a flat plate with its own corner and its own bevel (K.z)
        else { float w=abs(S.x), x=q.x*sign(S.x); vec2 n=normalize(vec2(S.y,w)); o=smax(smax(-x-w,-q.y-S.y,S.w),dot(vec2(x,q.y),n),S.w); }      // 9: a right triangle, the square corner low on the left (S.x < 0: on the right)
        vec2 u=vec2(o,abs(q.z)-S.z)+K.z; e=length(max(u,0.))+min(max(u.x,u.y),0.)-K.z; }
    }
    float k=max(K.x,.0005);
    if(cut){ float g=max(k-abs(d+e),0.)/k, n=max(d,-e)+g*g*k*.25; if(-e>d-k*.25) gId=i; d=n; }
    else { e=max(e,lb); if(e<d) gId=i; float g=max(k-abs(d-e),0.)/k; d=min(d,e)-g*g*k*.25; }
  }
  if(d<min(.3,uNear)) d-=uLump*(vn(p*1.7+uSeed)-.5+.5*(vn(p*4.3+uSeed*1.7)-.5)+.16*(vn(p*11.+uSeed)-.5)); else d-=uLump;
  return d; }
void main(){
  vec3 rd, ro, p=vec3(0.), k=vec3(0.), n=vec3(0.); float t=0., tb=(uFront-uBack)/uSc, e=.005/min(uScale,3.), hit=.0016/min(uScale,3.); int st=0, id=0;
  ro=uR*(vec3(gl_FragCoord.xy/uScale*.01,uFront)-uA)/uSc; rd=uR*vec3(0.,0.,-1.);
  { float t0=1e3, t1=-1.; for(int i=0;i<uN;i++){ if(LP(i,4).y>.5) continue; vec4 M=LP(i,5); vec3 q=M.xyz-ro; float b=dot(q,rd), r=M.w+LP(i,4).x, h=r*r-dot(q,q)+b*b; if(h<=0.) continue; h=sqrt(h); t0=min(t0,b-h); t1=max(t1,b+h); }
    if(t1<0.) discard; t=max(0.,t0); tb=min(tb,t1); }
  for(int i=0;i<260;i++){
    float d=map(st==0?ro+rd*t:p+k*e);
    if(st==0){ if(d<hit){ p=ro+rd*t; id=gId; } else { t+=max(d*.78,hit); if(t>tb||i>=254) discard; continue; } }
    else n+=k*d;
    if(st==4) break;
    k=.5773*(2.*vec3(float(((st+3)>>1)&1),float((st>>1)&1),float(st&1))-1.); st++;
  }
  if(id<0) discard;
  vec4 c=LP(id,3); vec3 w=transpose(uR)*p*uSc+uA; float z=w.z;
  if(uMask.x>.5&&(abs(LP(id,4).y-.5)<1.2||z<uMask.y||w.y-uA.y>uMask.z)) discard;
  oZ=vec4(z,uId,0.,1.); oN=vec4(normalize(transpose(uR)*n),0.); oC=vec4(sqrt(c.rgb),c.w/32.); gl_FragDepth=clamp((8.-z)/16.,0.,1.); }`;

/* The back wall of a room: bands of tiles or bricks, with holes in it. One sheet, so it is a height, not lumps. */
const WALL = BASE + `
uniform int uZn, uHn; uniform vec4 uZ[24]; uniform vec3 uCol[16]; uniform vec4 uHole[8]; uniform vec2 uSize; uniform sampler2D tFar;
layout(location=0) out vec4 oZ; layout(location=1) out vec4 oN; layout(location=2) out vec4 oC;
/* Z[k*4]: y0 y1 (up) tile w h.  +1: stagger gap radius z.  +2: bulge tilt seed first colour. colours: three for tiles, one for the grout.  +3.x: tiles to a turn (it repeats sideways) */
float H(vec2 q, out vec3 col){
  col=vec3(.5); float h=0.;
  for(int k=0;k<uZn;k++){ vec4 a=uZ[k*4], b=uZ[k*4+1], c=uZ[k*4+2]; if(q.y<a.x||q.y>=a.y) continue;
    int ci=int(c.w+.5); vec2 g=(q-vec2(0.,a.x))/a.zw; float row=floor(g.y); g.x+=b.x*mod(row,2.); vec2 id=floor(g), f=(fract(g)-.5)*a.zw; id.x=mod(id.x,uZ[k*4+3].x); vec3 r=h33(vec3(id+c.z,c.z+3.));
    f+=(vec2(vn(vec3(q*.05,c.z)),vn(vec3(q*.05,c.z+9.)))-.5)*b.y*.9;
    vec2 w=abs(f)-a.zw*.5+b.y*.5+b.z; float d=length(max(w,0.))+min(max(w.x,w.y),0.)-b.z;
    float s=clamp(-d/max(c.x,.01),0.,1.); h=b.w+c.x*(sqrt(1.-(1.-s)*(1.-s))-1.)+dot(f/a.zw,(r.xy-.5))*c.y*s;
    vec3 cc=r.z<.62?uCol[ci]:r.z<.88?uCol[ci+1]:uCol[ci+2]; cc*=.93+.14*r.x; col=mix(uCol[ci+3],cc,smoothstep(.6,-.6,d-.3)); }
  h+=(vn(vec3(q*.006,2.))-.5)*7.+(vn(vec3(q*.019,5.))-.5)*2.5;
  return h; }
void main(){
  vec2 q=gl_FragCoord.xy/uScale; vec3 c, _; float z=0.;
  for(int i=0;i<uHn;i++){ vec4 o=uHole[i*2]; float r=uHole[i*2+1].x; vec2 w=abs(q-o.xy)-o.zw+r; float d=length(max(w,0.))+min(max(w.x,w.y),0.)-r; if(d<0.){ vec3 t=texture(tFar,(q-o.xy)/(2.*o.zw)*vec2(1,-1)+.5).rgb; z=-.9; oZ=vec4(z,0.,0.,1.); oN=vec4(0,0,1,0); oC=vec4(sqrt(pow(t,vec3(2.2))*mix(.55,1.,smoothstep(0.,34.,-d))),12./32.); gl_FragDepth=clamp((8.-z)/16.,0.,1.); return; } }
  float e=.6, h=H(q,c), hx=H(q+vec2(e,0),_)-H(q-vec2(e,0),_), hy=H(q+vec2(0,e),_)-H(q-vec2(0,e),_); z=h*.01;
  oZ=vec4(z,0.,0.,1.); oN=vec4(normalize(vec3(-hx,-hy,2.*e)),0.); oC=vec4(sqrt(c),0.); gl_FragDepth=clamp((8.-z)/16.,0.,1.); }`;

/* uO: seed, size of a thumb, depth of the marks, way of the grain (0 along x, 1 along y, 2 round and round). uP: where the anchor is, so a thing looks the same wherever on the sheet it lies */
const KIND = `uniform vec4 uO[${IDS}], uP[${IDS}];
bool waxy(float m){ return m<.5||(m>7.5&&m<10.5)||m>13.5; }
vec2 grain(vec3 p, float ax){ return ax<.5?p.xy:ax<1.5?p.yx:vec2(atan(p.y,p.x)*.12,length(p.xy)); }
float rings(vec2 g, float sd){ float w=g.y*17.+2.6*vn(vec3(g.x*1.3,g.y*3.,sd))+1.1*vn(vec3(g.x*4.,g.y*9.,sd+4.)); return abs(fract(w)-.5)*2.; }
`;
const HEIGHT = BASE + KIND + `
uniform sampler2D g0,g2; out vec4 o;
void main(){ ivec2 ip=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(g0,ip,0); o=vec4(0.); if(a.g<0.) return; float m=floor(texelFetch(g2,ip,0).a*32.+.5); if(!waxy(m)) return;
  int id=int(a.g+.5); vec4 O=uO[id]; float sd=O.x, cell=O.y; vec3 p=pos(ip,a.r)-uP[id].xyz, g=p/cell+sd, i0=floor(g), f=fract(g); float h=0., b1=9.; vec3 bq=vec3(0.), br=vec3(0.);
  for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec3 c=vec3(x,y,z), r=h33(i0+c), q=c+r*.8+.1-f; float d2=dot(q,q); vec3 s=fract(r*7.31);
    h-=(s.x>.45?.085:.025)*s.y*pow(max(1.-d2*.826,0.),6.); if(d2<b1){ b1=d2; bq=q; br=s; } }
  { vec3 u=p/cell*2.1+sd*3.; h-=.045*vn(u)+.02*vn(u*2.3); }
  float kd=m>13.5?.55:m>7.5?.45:1.; h*=cell*O.z*kd;
  float ridge=0.; if(br.z>.42){ vec3 q=bq*cell; q+=.03*sin(q.yzx*17.+br*9.); q*=mix(vec3(1.,1.55,1.),vec3(1.5,1.,1.),br.x); q.x+=.09; ridge=sin(length(q)*180.)*smoothstep(.21,.05,b1); }
  h+=ridge*.0015*smoothstep(.35,.6,vn(p*3.1+sd*3.));
  h+=.0036*kd*vn(vec3(p.x*5.,p.y*46.+p.x*9.,p.z*5.)+sd)*smoothstep(.50,.75,vn(p*2.1+9.+sd));
  h+=(.0044*vn(p*21.)+.0026*vn(p*47.)-.006*smoothstep(.84,.95,vn(p*15.+4.*sd)))*kd;
  if(m>7.5&&m<8.5){ float r=rings(grain(p,O.w),sd); h-=.011*smoothstep(.55,1.,r); }
  else if(m>8.5&&m<9.5){ vec2 q=grain(p,O.w); h+=.0045*sin(q.x*6.2832/.085); }
  else if(m>9.5&&m<10.5) h-=.012*smoothstep(.66,.9,vn(p*19.+sd))+.004*vn(p*60.);
  o=vec4(h); }`;
/* colour and marks, the same for the unlit and the lit pictures. in: ip a z id mat al n0 v seed. out: al n cav */
const SURF = `float cav=1.; ivec2 sz=textureSize(g0,0)-1; vec3 lp=p-uP[id].xyz;
if(waxy(mat)){
  al*=.88+.24*vn(lp*2.3+seed*2.); al=mix(al,al*al*1.15+al*.12,.4*smoothstep(.55,.8,vn(vec3(lp.x*3.,lp.y*8.,lp.z*3.)+seed*5.)));
  if(mat>7.5&&mat<8.5){ vec2 g=grain(lp,uO[id].w); float r=rings(g,seed); al*=mix(1.12,.62,smoothstep(.45,1.,r)); al*=.9+.2*vn(vec3(g.x*3.,g.y*60.,seed)); }
  else if(mat>8.5&&mat<9.5){ vec2 g=grain(lp,uO[id].w); al*=.95+.06*sin(g.x*6.2832/.085)+.10*(vn(lp*34.)-.5); }
  else if(mat>9.5&&mat<10.5) al=mix(al,vec3(.17,.07,.035),.55*smoothstep(.56,.80,vn(lp*5.+seed*3.)*.6+vn(lp*17.+seed)*.4));
  else if(mat<.5){ vec3 cg=floor(lp*8.5+seed), cr=h33(cg); if(cr.x>.972){ float s=length((fract(lp*8.5+seed)-.25-.5*cr.zxy)*vec3(1.,.7+.6*cr.y,1.)); al=mix(al,cr.y>.55?vec3(.74,.66,.54):cr.y>.3?vec3(.10,.03,.05):vec3(.02,.26,.28),.6*smoothstep(.17,.11,s)); } }
  float h=texelFetch(gH,ip,0).r; vec3 S[2]; float dh[2];
  for(int i=0;i<2;i++){ ivec2 e=i==0?ivec2(1,0):ivec2(0,1), i1=min(ip+e,sz), i2=max(ip-e,ivec2(0)); vec4 q1=texelFetch(g0,i1,0), q2=texelFetch(g0,i2,0); bool k1=q1.g==a.g&&abs(q1.r-z)<.12, k2=q2.g==a.g&&abs(q2.r-z)<.12;
    S[i]=(k1?pos(i1,q1.r):p)-(k2?pos(i2,q2.r):p); dh[i]=(k1?texelFetch(gH,i1,0).r:h)-(k2?texelFetch(gH,i2,0).r:h); }
  vec3 R1=cross(S[1],n0), R2=cross(n0,S[0]); float de=dot(S[0],R1); vec3 g=sign(de)*(dh[0]*R1+dh[1]*R2); g*=min(1.,abs(de)*1.3/max(length(g),1e-9)); if(abs(de)>1e-9) n=normalize(abs(de)*n0-g);
  if(dot(n,v)<.02) n=normalize(n+v*(.02-dot(n,v)));
  cav=0.; for(int i=0;i<6;i++){ float an=float(i)*1.0472; ivec2 q=clamp(ip+ivec2(vec2(cos(an),sin(an))*4.*uScale),ivec2(0),sz); cav+=(texelFetch(g0,q,0).g==a.g?texelFetch(gH,q,0).r:h)-h; } cav=clamp(1.-cav*9.,.72,1.10);
}
`;
/* the unlit sheet: surface colour with contact shading, and the relief the renderer lights */
const BAKE = BASE + KIND + `
uniform sampler2D g0,g1,g2,gH; uniform float uAo; uniform int uSS; layout(location=0) out vec4 oC; layout(location=1) out vec4 oR;
float close(ivec2 ip, vec4 a, vec3 p, vec3 n, float R, float ph, ivec2 sz){ float ao=0., px=100.*uScale, k=.2/R;
  for(int i=0;i<12;i++){ float f=(float(i)+.5)/12., an=ph+float(i)*2.4; ivec2 q=ip+ivec2(vec2(cos(an),sin(an))*f*R*px); vec4 s=texelFetch(g0,clamp(q,ivec2(0),sz),0); if(s.g<0.||s.g!=a.g) continue;
    vec3 d=(pos(q,s.r)-p)*k; float l2=dot(d,d); ao+=max(dot(d,n)-.006,0.)*max(1.-l2/.09,0.)/(l2+.004); }
  return ao*.022; }
float high(float z){ float u=z/.25; return .5+.5*u/pow(1.+u*u*u*u,.25); }      // 0.5 = the plane of play, 25 units to either side, eased at the ends
vec4 one(ivec2 ip, out vec4 rel){
  rel=vec4(0.); vec4 a=texelFetch(g0,ip,0); if(a.g<0.) return vec4(0.); int id=int(a.g+.5);
  float z=a.r, seed=uO[id].x; vec3 p=pos(ip,z), v=vec3(0,0,1); vec4 t2=texelFetch(g2,ip,0); vec3 n0=texelFetch(g1,ip,0).xyz, n=n0, al=t2.rgb*t2.rgb; float mat=floor(t2.a*32.+.5);
  float hi=max(high(z),.004);
  if(mat>3.5&&mat<4.5){ float nv=max(n.z,0.); rel=vec4(n*vec3(1,-1,1)*.5+.5,hi); return vec4(mix(vec3(1.,.72,.44),vec3(1.,.96,.88),smoothstep(.1,.85,nv)),1.); }
  if(mat>4.5&&mat<7.5){ float nv=max(n.z,0.), rim=pow(1.-nv,1.6); vec4 c; vec3 sheen=mix(vec3(.90,.30,.56),vec3(.20,.72,.80),.5+.5*sin(p.y*24.+p.x*13.+5.*rim));
    if(mat>6.5){ float ph=h13(vec3(ip,3.))*6.28, ao=clamp(close(ip,a,p,n0,uAo,ph,sz_()),0.,.6), e=smoothstep(.04,.75,1.-nv); c=vec4(mix(al*1.15,mix(al*.42,vec3(.80,.98,.96),smoothstep(-.2,.9,n.y-n.x*.5)),e*.85),clamp(mix(.46,.95,e)+ao*.8,0.,.97)); }
    else if(mat>5.5){ float e=smoothstep(.10,.58,1.-nv); c=vec4(mix(al,vec3(.93,.99,1.),e*.7)+.10*(sheen-.5)*e,mix(.09,.95,e*e)); }
    else c=vec4(mix(al,sheen,.55*smoothstep(.15,.7,rim)),mix(.20,1.,smoothstep(.10,.80,rim)));
    rel=vec4(n*.7*vec3(1,-1,1)*.5+.5,hi)*c.a; return vec4(c.rgb*c.a,c.a); }
  ${SURF}
  float ph=h13(vec3(ip,3.))*6.28, ao=close(ip,a,p,n0,uAo,ph,sz)+.55*close(ip,a,p,n0,uAo*3.2,ph+1.,sz); ao=clamp(1.-ao,.22,1.);
  float mx=max(al.r,max(al.g,al.b)); vec3 aoC=mix(vec3(ao),pow(vec3(ao),1.-.5*al/(mx+.02)),.8), c=al*aoC*mix(1.,cav,.8);
  if(mat>.5&&mat<1.5){ float nv=max(dot(n,v),0.); c=mix(c,vec3(.55,.58,.62),.45*pow(1.-nv,4.))+vec3(.9)*smoothstep(.93,.975,dot(reflect(-v,n),normalize(vec3(-.42,.55,.72)))); }
  float gloss=mat>.5&&mat<3.5?1.:mat>9.5?.5:0.;                                  // how much it shines is hidden in the length of the normal
  rel=vec4(n*(1.-.3*gloss)*vec3(1,-1,1)*.5+.5,hi); return vec4(c,1.); }
void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*uSS; vec4 s=vec4(0.), r=vec4(0.); int N=uSS*uSS; for(int i=0;i<N;i++){ vec4 q, c=one(b+ivec2(i%uSS,i/uSS),q); s+=c; r+=q; } oC=s/float(N); oR=r/float(N); }`.replace('float high(', 'ivec2 sz_(){ return textureSize(g0,0)-1; }\nfloat high(');
/* to straight alpha, sRGB, first row at the top; colour is carried a little past the edges so filtering cannot pull in black */
const PRINT = BASE + `
uniform sampler2D tC,tR; layout(location=0) out vec4 oC; layout(location=1) out vec4 oR;
void main(){ ivec2 sz=textureSize(tC,0), i=ivec2(gl_FragCoord.x,float(sz.y)-gl_FragCoord.y); vec4 c=texelFetch(tC,i,0), r=texelFetch(tR,i,0);
  float al=c.a, h=r.a; if(al<.004){ al=0.; h=0.; c=r=vec4(0.); for(int k=0;k<12;k++){ float a=float(k)*2.39996, q=.6+float(k)*.28; ivec2 u=clamp(i+ivec2(round(vec2(cos(a),sin(a))*q)),ivec2(0),sz-1); c+=texelFetch(tC,u,0); r+=texelFetch(tR,u,0); }
    if(c.a<=0.) for(int k=0;k<49;k++){ ivec2 u=clamp(i+ivec2(k%7-3,k/7-3),ivec2(0),sz-1); c+=texelFetch(tC,u,0); r+=texelFetch(tR,u,0); } }
  vec3 n=c.a>0.?r.rgb/c.a*2.-1.:vec3(0,0,1); if(dot(n,n)<1e-3) n=vec3(0,0,1);
  oC=vec4(c.a>0.?pow(clamp(c.rgb/c.a,0.,1.),vec3(1./2.2)):vec3(0.),al); oR=vec4(n*.5+.5,al>0.?h/al:0.); }`;

const LIT = BASE + KIND + `
uniform sampler2D g0,g1,g2,gH; uniform float uAo, uSprite; uniform int uLn; uniform vec4 uLp[8]; uniform vec3 uLc[8]; uniform vec3 uKey, uSky, uGround, uDir; out vec4 o;
float near(ivec2 ip, vec4 a, vec3 p, vec3 n, float R, float ph, ivec2 sz){ float s=0., px=100.*uScale, k=.2/R;
  for(int i=0;i<12;i++){ float f=(float(i)+.5)/12., an=ph+float(i)*2.4; ivec2 q=clamp(ip+ivec2(vec2(cos(an),sin(an))*f*R*px),ivec2(0),sz); vec4 t=texelFetch(g0,q,0); if(t.g<0.) continue;
    vec3 d=(pos(q,t.r)-p)*k; float l2=dot(d,d); s+=max(dot(d,n)-.006,0.)*max(1.-l2/.09,0.)/(l2+.004); }
  return s*.022; }
float dark(vec3 p, vec3 L, float far, float ph, float soft, ivec2 sz){ float s=0.;
  for(int i=0;i<22;i++){ float u=(float(i)+ph)/22., t=far*u*u+.012; vec3 r=p+L*t; ivec2 q=ivec2(r.xy*100.*uScale); if(q.x<0||q.y<0||q.x>sz.x||q.y>sz.y) break; vec4 b=texelFetch(g0,q,0); if(b.g<0.) continue;
    float m=floor(texelFetch(g2,q,0).a*32.+.5); if(m>3.5&&m<7.5||m>10.5&&m<12.5) continue; float over=b.r-r.z; if(over<1.5) s=max(s,smoothstep(.004,.02+t*soft,over)*(1.-.35*u)); }
  return s; }
void main(){
  ivec2 ip=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(g0,ip,0); o=vec4(0.); if(a.g<0.) return; int id=int(a.g+.5);
  float z=a.r, seed=uO[id].x; vec3 p=pos(ip,z), v=vec3(0,0,1); vec4 t2=texelFetch(g2,ip,0); vec3 n0=texelFetch(g1,ip,0).xyz, n=n0, al=t2.rgb*t2.rgb; float mat=floor(t2.a*32.+.5);
  if(mat>11.5&&mat<12.5){ o=vec4(pow(al,vec3(.4545)),1.); return; }
  if(mat>3.5&&mat<4.5){ float nv=max(n.z,0.); o=vec4(mix(vec3(1.,.80,.55),vec3(1.,.985,.94),smoothstep(.1,.85,nv)),1.); return; }
  if(mat>10.5&&mat<11.5){ float nv=max(n.z,0.); o=vec4(mix(pow(al,vec3(.4545))*.86,vec3(1.,.97,.95),.62*smoothstep(.72,1.,nv)),1.); return; }
  ${SURF}
  float ph=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))), ao=near(ip,a,p,n0,uAo,ph*6.28,sz)+.6*near(ip,a,p,n0,uAo*3.2,ph*6.28+1.,sz); ao=clamp(1.-ao,.2,1.);
  float mx=max(al.r,max(al.g,al.b)); vec3 aoC=mix(vec3(ao),pow(vec3(ao),1.-.5*al/(mx+.02)),.8);
  bool glaze=mat>.5&&mat<7.5; vec3 L=normalize(uDir), e, sp=vec3(0.);
  float nl=dot(n,L), sh=1.-dark(p,L,1.9,ph,.34,sz)*mix(1.,.55,uSprite); vec3 wrap=clamp((vec3(nl)+vec3(.20,.12,.10))/vec3(1.16),0.,1.);
  e=uKey*wrap*mix(vec3(.10,.085,.10),vec3(1.),sh)+mix(uGround,uSky,.5+.5*n.y)*(.55+.45*n.z)*aoC;
  vec3 hv=normalize(L+v); float nh=max(dot(n,hv),0.); sp+=uKey*sh*(glaze?.42*pow(nh,90.)+.07*pow(nh,14.):.035*pow(nh,12.));
  for(int i=0;i<uLn;i++){ vec3 d=uLp[i].xyz-p; float r=length(d); d/=r; float fall=1./(1.+r*r/(uLp[i].w*uLp[i].w)); fall*=smoothstep(-.25,.42,d.y+.12)*.93+.07;
    float s=1.-dark(p,d,min(r*.9,1.9),ph,.5,sz)*.85; vec3 li=uLc[i]*fall*s; e+=li*max(dot(n,d)*.8+.2,0.)*mix(vec3(1.),aoC,.6); float q=max(dot(n,normalize(d+v)),0.); sp+=li*(glaze?.30*pow(q,60.):.03*pow(q,12.)); }
  if(glaze){ vec3 R=reflect(-v,n); sp+=vec3(.9,.94,1.)*(.10*smoothstep(.1,.9,R.y)*(1.-n.z)+.05*pow(1.-n.z,3.))*ao; }
  if(mat>14.5&&mat<15.5){ float nv=max(n.z,0.), u=vn(lp*.55+seed*3.), w=vn(vec3(lp.x*1.9+lp.y*.5,lp.y*.6,seed)); e=e*.62+vec3(.21,.27,.32)*(.55+1.1*u*u+.5*w)*mix(vec3(1.),aoC,.5)+vec3(.12,.19,.24)*pow(1.-nv,1.6); sp+=vec3(.5,.62,.7)*.16*pow(max(dot(n,normalize(L+v)),0.),24.); }      // crystal: milky, a cold light inside it
  if(mat>15.5&&mat<16.5){ float nv=max(n.z,0.); e=e*.22+vec3(1.05)*(.50+.75*nv*nv); aoC=mix(vec3(1.),aoC,.3); }      // clay that is its own lamp
  vec3 c=al*e*mix(1.,cav,.8)*mix(vec3(1.),aoC,.45)+sp; c=1.-exp(-1.35*c); o=vec4(pow(clamp(c,0.,1.),vec3(.4545)),1.); }`;
const DOWN = BASE + `uniform sampler2D tC; uniform int uSS; out vec4 o; void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*uSS; vec4 s=vec4(0.); for(int y=0;y<uSS;y++) for(int x=0;x<uSS;x++) s+=texelFetch(tC,b+ivec2(x,y),0); o=s/float(uSS*uSS); }`;
/* the last print of a lit picture: joined end to end, out of focus, a little haze, straight alpha, first row at the top */
const FINISH = BASE + `
uniform sampler2D tC; uniform float uBlur, uPad, uFade; uniform vec2 uCalm; uniform vec2 uOut; uniform vec4 uHaze; out vec4 o;
vec4 at(vec2 p){ vec2 s=vec2(textureSize(tC,0)); if(uPad<.5) return texture(tC,p/s); p.x=mod(p.x,uOut.x); vec4 c=texture(tC,p/s); if(p.x<uPad) c=mix(texture(tC,(p+vec2(uOut.x,0.))/s),c,smoothstep(0.,1.,p.x/uPad)); return c; }
void main(){ vec2 p=vec2(gl_FragCoord.x,uOut.y-gl_FragCoord.y); vec4 c=vec4(0.);
  if(uBlur<.3) c=at(p); else { for(int i=0;i<72;i++){ float a=float(i)*2.39996, r=sqrt((float(i)+.5)/72.)*uBlur; vec4 q=at(p+vec2(cos(a),sin(a))*r); c+=q*q; } c=sqrt(c/72.); c.a=min(1.,c.a); }      // squares: bright spots open into discs, as in a lens
  if(c.a<.002){ o=vec4(0.); return; } vec3 q=min(c.rgb/c.a,vec3(1.)); float l=dot(q,vec3(.3,.59,.11)); float up=1.-gl_FragCoord.y/uOut.y, hz=uCalm.x>0.?mix(max(uHaze.a,uCalm.y),uHaze.a,smoothstep(.7,1.25,up*uOut.y/uCalm.x)):uHaze.a; q=mix(q,uHaze.rgb*(.72+.42*l),hz);   // calmer near the ground, where the towers stand
 
  o=vec4(q,c.a*(uFade>0.?smoothstep(0.,1.,gl_FragCoord.y/uFade):1.)); }`;

/* The floor of a set, as the set's camera sees it (lens.js): every pixel of the frame below the wall's foot is followed down to the floor, which is a height with
   a colour, lit by the same key light and the room's lamps, and shiny enough to show the wall. Then the lens: the further from where the friends stand, the softer.
   world here: x right from the middle of the frame, y up from the floor, z AWAY from us, all in units; the friends stand at z = 0 */
const FLOOR = BASE + `
uniform vec4 uL; uniform vec4 uY; uniform int uKind, uFn, uLn; uniform vec4 uT, uU, uV; uniform vec3 uCol[4]; uniform vec4 uFeet[12], uLp[8], uWr; uniform vec3 uLc[8], uKey, uSky, uGround; uniform sampler2D tWall,tNear; uniform vec4 uNr; uniform float uNz; out vec4 o;
/* uL: W H D zw. uY: first row (y in the frame), eye y, floor y, eye over floor. uT: tile w, d, gap, corner. uU: bulge, tilt, stagger, checked. uV: gloss, mirror, seed, where it darkens toward us */
float gGloss;
float HF(vec2 q, out vec3 col){
  float h=0.; gGloss=1.;
  if(uKind==4){ // a wet road: grit, water standing in the low places, a line down either side. uT: how far out the lines are, how wide
    float a=vn(vec3(q*.011,uV.z)), p=vn(vec3(q*vec2(.0085,.0052),uV.z+7.))*.7+vn(vec3(q*vec2(.026,.015),4.))*.3, k=smoothstep(.50,.58,p); col=mix(uCol[0],uCol[1],a*.8)*(.82+.36*vn(vec3(q*.22,3.))); h=(vn(vec3(q*.16,1.))-.5)*3.2+(vn(vec3(q*.37,6.))-.5)*2.2+(a-.5)*9.;
    float l=smoothstep(uT.y+1.5,uT.y-1.5,abs(abs(q.x)-uT.x)+3.*(vn(vec3(q*.09,8.))-.5))*smoothstep(.22,.42,vn(vec3(q*.05,12.))); col=mix(col,uCol[2],l*.8); h+=l*1.5; h=mix(h,-1.,k); col=mix(col,uCol[3],k*.75); gGloss=mix(.75,1.5,k); return h; }
  if(uKind==5){ // the floor of a wood: moss, earth, what has fallen
    vec2 c=q/uT.xy, i0=floor(c); float b=9.; vec2 bi=vec2(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=i0+vec2(x,y); vec3 r=h33(vec3(g,uV.z)); float d=length((g+.15+.7*r.xy-c)*vec2(1.,.8)); if(d<b){ b=d; bi=g; } }
    vec3 r=h33(vec3(bi,uV.z+3.)); float w=vn(vec3(q*.0065,uV.z+2.))*.65+vn(vec3(q*.021,5.))*.35, e=smoothstep(.44,.56,w); col=mix(mix(uCol[0],uCol[3],.5*r.y),uCol[1],e)*(.80+.34*r.x)*mix(.62+.38*smoothstep(.95,.3,b),1.,e*.5);
    h=mix(10.*sqrt(max(0.,1.-b*b*1.1)),3.*(1.-b),e)+16.*(vn(vec3(q*.012,9.))-.5)+3.*vn(vec3(q*.07,1.)); gGloss=.25;
    vec2 lc=q/vec2(64.,52.), li=floor(lc); vec3 lr=h33(vec3(li,uV.z+31.)); if(lr.z>.62){ vec2 v=(fract(lc)-.3-.4*lr.xy)*vec2(64.,52.); float t=lr.x*6.3; v=vec2(v.x*cos(t)-v.y*sin(t),v.x*sin(t)+v.y*cos(t)); float d=length(v*vec2(1.,2.1))-13.; if(d<0.){ col=mix(uCol[2],uCol[3]*1.1,step(.86,lr.z))*(.8+.4*lr.y)*(.86+.14*smoothstep(0.,2.,abs(v.y))); h+=4.*smoothstep(0.,-5.,d); } } return h; }
  if(uKind==6){ // bare rock, water in its hollows
    vec2 c=q/uT.xy+(vec2(vn(vec3(q*.011,1.)),vn(vec3(q*.011,7.)))-.5)*.9, i0=floor(c); float b=9.,b2=9.; vec2 bi=vec2(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=i0+vec2(x,y); vec3 r=h33(vec3(g,uV.z)); float d=length(g+.1+.8*r.xy-c); if(d<b){ b2=b; b=d; bi=g; } else b2=min(b2,d); }
    vec3 r=h33(vec3(bi,uV.z+3.)); float s=smoothstep(0.,.32,b2-b), a=vn(vec3(q*.03,3.)); col=(r.z<.5?uCol[0]:r.z<.8?uCol[1]:uCol[2])*(.72+.34*a+.14*vn(vec3(q*.11,5.)))*(.5+.5*s); h=16.*s+(r.x-.5)*8.+dot(c-bi-.5,r.xy-.5)*14.*s+(a-.5)*12.+(vn(vec3(q*.09,2.))-.5)*4.;
    float p=vn(vec3(q*vec2(.0056,.0062),uV.z+20.))*.74+vn(vec3(q*vec2(.017,.02),4.))*.26, k=smoothstep(.55,.585,p), e=smoothstep(.55,.60,p)*smoothstep(.66,.60,p); h=mix(h,-4.+2.*e,k); col=mix(col,uCol[3]*(.8+.6*e),k*.85); gGloss=mix(.35,1.6,k); return h; }
  if(uKind==7){ // the dust of a moon, and what has hit it
    float a=vn(vec3(q*.009,uV.z)), f=vn(vec3(q*.045,3.)); col=mix(uCol[0],uCol[1],a)*(.88+.22*f); h=(a-.5)*22.+(f-.5)*7.+(vn(vec3(q*.16,2.))-.5)*2.6; gGloss=.2;
    for(int j=0;j<2;j++){ vec2 S=uT.xy*(j==0?1.:.36), c=q/S+float(j)*7.3, i0=floor(c); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=i0+vec2(x,y); vec3 r=h33(vec3(g,uV.z+float(j)*9.)); if(r.z<.42) continue; float R=S.x*(.12+.22*r.z*r.x+.04), d=length((g+.2+.6*r.xy-c)*S)/R; if(d>1.7) continue;
      h+=R*(.30*exp(-(d-1.)*(d-1.)*16.)-.34*(1.-smoothstep(.0,.98,d))); col=mix(col,uCol[3],.45*smoothstep(1.,.3,d)); col=mix(col,uCol[2],.55*exp(-(d-1.05)*(d-1.05)*22.)); } } return h; }
  if(uKind==2){ // a lawn: mown in stripes that run away from us, tufts of clay, a daisy here and there
    vec2 c=q/uT.xy, i0=floor(c); float b=9.; vec2 bi=vec2(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=i0+vec2(x,y); vec3 r=h33(vec3(g,uV.z)); float d=length((g+.2+.6*r.xy-c)*vec2(1.,.8)); if(d<b){ b=d; bi=g; } }
    vec3 r=h33(vec3(bi,uV.z+3.)); float s=q.x/uT.z; float m=smoothstep(.35,.65,abs(fract(s*.5)-.5)*2.); col=mix(uCol[0],uCol[1],m); col*=.86+.28*r.x; col=mix(col,uCol[2],.35*smoothstep(.6,1.,r.y));
    h=9.*sqrt(max(0.,1.-b*b*1.1))+3.*vn(vec3(q*.05,1.)); col*=.62+.38*smoothstep(.95,.35,b); gGloss=.25;
    if(r.z>.965){ float d=b*uT.x; if(d<9.){ col=d<3.4?vec3(.95,.55,.06):uCol[3]; h+=5.; } } return h; }
  vec4 T=uT; if(uKind==1){ q=q.yx; }      // boards: tiles that lie the other way
  vec2 g=q/T.xy; float row=floor(g.y); g.x+=uU.z*(uKind==1?h13(vec3(row,uV.z,2.)):mod(row,2.)); vec2 id=floor(g), f=(fract(g)-.5)*T.xy; vec3 r=h33(vec3(id+uV.z+40.,uV.z+3.));
  f+=(vec2(vn(vec3(q*.03,uV.z)),vn(vec3(q*.03,uV.z+9.)))-.5)*T.z*.8;
  vec2 w=abs(f)-T.xy*.5+T.z*.5+T.w; float d=length(max(w,0.))+min(max(w.x,w.y),0.)-T.w, s=clamp(-d/max(uU.x,.01),0.,1.);
  h=uU.x*(sqrt(1.-(1.-s)*(1.-s))-1.)+dot(f/T.xy,r.xy-.5)*uU.y*s;
  vec3 cc=uU.w>.5?(mod(id.x+id.y,2.)<.5?uCol[0]:uCol[1]):r.z<.6?uCol[0]:r.z<.85?uCol[1]:uCol[2]; cc*=.90+.20*r.x;
  if(uKind==1){ float gr=vn(vec3(q.x*.012+r.x*50.,q.y*.16+r.y*9.,3.)); cc*=.80+.36*gr; h-=1.1*smoothstep(.55,.9,vn(vec3(q.x*.02+r.x*20.,q.y*.5,7.))); }
  float in_=smoothstep(1.,-1.5,d); col=mix(uCol[3],cc,in_); gGloss=mix(.15,1.,in_);
  h+=(vn(vec3(q*.021,5.))-.5)*4.+(vn(vec3(q*.07,8.))-.5)*1.2;
  if(uKind==3){ float p=vn(vec3(q*vec2(.0052,.0068),uV.z+20.))*.72+vn(vec3(q*vec2(.015,.02),4.))*.28, k=smoothstep(.565,.60,p); float e=smoothstep(.56,.61,p)*smoothstep(.68,.60,p); h=mix(h,2.+3.5*e,k); col=mix(col,vec3(.16,.36,.05)*(1.+.5*e),k); gGloss=mix(gGloss,1.7,k); }      // puddles of something green
  return h; }
void main(){
  vec2 p=vec2(gl_FragCoord.x,gl_FragCoord.y)/uScale; float H=uL.y, hx=p.x-uL.x*.5, hy=H-p.y, A=1.; if(uKind==7){ hy-=uT.w*hx*hx+4.*vn(vec3(hx*.021,1.,2.)); A=smoothstep(-.8,.8,hy-uY.y-(uY.z-uY.y)/(1.+uL.w/uL.z)-2.); } float k=max((hy-uY.y)/(uY.z-uY.y),.02), dz=uL.z*(1./k-1.); if(dz>uL.w+60.){ dz=uL.w+60.; } k=1./(1.+dz/uL.z);
  vec2 q=vec2(hx/k,dz); vec3 c=vec3(0.); float e=1.6, gl=1., gx=0., gz=0.; for(int i=0;i<5+min(uFn,0);i++){ vec3 k_; vec2 o_=i==1?vec2(e,0.):i==2?vec2(-e,0.):i==3?vec2(0.,e):i==4?vec2(0.,-e):vec2(0.); float h_=HF(q+o_,k_); if(i==0){ c=k_; gl=gGloss; } else if(i==1) gx+=h_; else if(i==2) gx-=h_; else if(i==3) gz+=h_; else gz-=h_; }
  float fine=1./(1.+max(dz,0.)/uL.z*2.); vec3 n=normalize(vec3(-gx*fine,2.*e,-gz*fine)), P=vec3(q.x,0.,dz), V=normalize(vec3(0.,uY.w,-uL.z)-P), L=normalize(vec3(-.52,.62,-.68));
  c*=.93+.14*vn(vec3(q*.03,2.)); float ao=1.-.62*exp(-max(uL.w-dz,0.)/34.)-.18*exp(-max(uL.w-dz,0.)/150.); if(uKind==7) ao=1.; if(uKind==6||uKind==5) ao=mix(1.,ao,.5);
  for(int i=0;i<uFn;i++){ vec4 f=uFeet[i]; float d=length((q-f.xy)/f.zw); ao*=1.-.68*smoothstep(1.45,.80,d); d=length((q-f.xy-vec2(f.z*.5,f.w*.2))/f.zw/1.25); ao*=1.-.22*smoothstep(1.3,.6,d); }
  float nl=max((dot(n,L)+.1)/1.1,0.); vec3 E=uKey*nl*mix(1.,ao,.75)+mix(uGround,uSky,.5+.5*n.y)*ao, sp=vec3(0.);
  sp+=uKey*gl*uV.x*(.35*pow(max(dot(n,normalize(L+V)),0.),60.)+.05*pow(max(dot(n,normalize(L+V)),0.),9.));
  for(int i=0;i<uLn;i++){ vec3 d=uLp[i].xyz-P; float r=length(d); d/=r; float R=uLp[i].w*1.6, fall=1./(1.+r*r/(R*R)); E+=uLc[i]*fall*max(dot(n,d),0.)*1.2*ao; sp+=uLc[i]*fall*gl*uV.x*.5*pow(max(dot(n,normalize(d+V)),0.),90.); }
  vec3 col=c*E+sp; col=1.-exp(-1.35*col);
  if(uV.y>0.){ vec3 m=normalize(mix(vec3(0,1,0),n,.55)), R=reflect(-V,m); if(R.z>.02){ float s=(uL.w-dz)/R.z; vec3 w=P+R*s; vec2 u=(vec2(w.x,w.y)-uWr.xy)/uWr.zw; float fr=uV.y*gl*(.05+.95*pow(1.-clamp(dot(m,V),0.,1.),4.)); u.x=clamp(u.x,0.,1.); vec3 t=textureLod(tWall,vec2(u.x,clamp(1.-u.y,0.,1.)),clamp(1.2+s*.0035,1.,4.5)).rgb; t=pow(t,vec3(2.2)); if(uNz>0.&&dz<uNz-1.){ vec3 w2=P+R*(uNz-dz)/R.z; vec2 v=(vec2(w2.x,w2.y)-uNr.xy)/uNr.zw; if(v.x>0.&&v.x<1.&&v.y>0.&&v.y<1.){ vec4 b=textureLod(tNear,vec2(v.x,1.-v.y),clamp(1.2+(uNz-dz)/R.z*.0035,1.,4.5)); t=mix(t,pow(b.rgb,vec3(2.2)),b.a); } }
    col=mix(col,t*1.05,clamp(fr,0.,.8)*mix(.5,1.,ao)); } }
  if(uKind==7) col*=mix(1.12,.50,smoothstep(-.15*uL.x,.62*uL.x,hx));
  col*=mix(1.,uV.w,smoothstep(-.05*uL.z,-.42*uL.z,dz)); o=vec4(pow(clamp(col,0.,1.),vec3(.4545))*A,A); }`;
/* the lens: soft away from the stage plane. First row at the top */
const LENS = BASE + `uniform sampler2D tC; uniform vec4 uL,uY; uniform vec3 uB; uniform vec2 uOut; uniform vec4 uHaze; out vec4 o;
void main(){ vec2 p=vec2(gl_FragCoord.x,uOut.y-gl_FragCoord.y), s=vec2(textureSize(tC,0)); float hy=uY.x+gl_FragCoord.y/uScale, k=max((hy-uY.y)/(uY.z-uY.y),.02), z=uL.z*(1./k-1.); z=min(z,uL.w);
  float r=min(max(abs(z)-uB.y,0.)/(uL.z+z)*uB.x,uB.z)*uScale; vec4 c=vec4(0.);
  if(r<.3) c=texture(tC,p/s); else { for(int i=0;i<64;i++){ float a=float(i)*2.39996, q=sqrt((float(i)+.5)/64.)*r; vec4 t=texture(tC,(p+vec2(cos(a),sin(a))*q)/s); c+=t*t; } c=sqrt(c/64.); }
  float l=dot(c.rgb,vec3(.3,.59,.11)); c.rgb=mix(c.rgb,uHaze.rgb*(.72+.42*l),uHaze.a*clamp(z/uL.w,0.,1.)); o=vec4(c.rgb/max(c.a,.003),c.a); }`;

/* ------------------------------------------------------------------ modelling */
const lin = (c) => c.map((v) => Math.pow(v / 255, 2.2));
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export function turn(r) {                 // Rz*Ry*Rx in degrees, row by row
  const [x, y, z] = (r || [0, 0, 0]).map((v) => v * Math.PI / 180), s = Math.sin, k = Math.cos;
  return [k(z) * k(y), k(z) * s(y) * s(x) - s(z) * k(x), k(z) * s(y) * k(x) + s(z) * s(x), s(z) * k(y), s(z) * s(y) * s(x) + k(z) * k(x), s(z) * s(y) * k(x) - k(z) * s(x), -s(y), k(y) * s(x), k(y) * k(x)];
}
const mmul = (a, b) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
function quat(r) {                        // the inverse of that
  if (!r) return [0, 0, 0, 1];
  const [x, y, z] = r.map((v) => v * Math.PI / 360);
  const q = qmul(qmul([0, 0, Math.sin(z), Math.cos(z)], [0, Math.sin(y), 0, Math.cos(y)]), [Math.sin(x), 0, 0, Math.cos(x)]);
  return [-q[0], -q[1], -q[2], q[3]];
}
/** A lump of clay to build with. Every call adds one lump and returns the sculpture.
    o: { k: how far it melts into the rest, cut: carve it out instead, mat, rot: [x, y, z] degrees, near: part of the near wall of a bowl (goes into the .front picture) } */
export function Clay() {
  const L = [], B = []; let F = null;     // B: a tight box round every lump: middle, half size
  const mv = (v) => [0, 1, 2].map((i) => F.s * (F.R[i * 3] * v[0] + F.R[i * 3 + 1] * v[1] + F.R[i * 3 + 2] * v[2]));
  const add = (ty, c, q, s, col, o = {}, bc, br, ext, ez = 0, ew = 0) => {
    const cl = lin(col), rod = ty === 2 || ty === 6; let kk = o.k || 0, M = rod ? null : turn(o.rot), pts = rod ? ext : null, f = 1;
    if (F) {
      const pl = (v) => mv(v).map((u, i) => u + F.p[i]); f = F.s; c = pl(c); bc = pl(bc); br *= f; kk *= f; ez *= f; ew /= f;
      if (rod) { pts = pts.map(([p, r]) => [pl(p), r * f]); q = [...mv(q), q[3] * f]; s = [...mv(s), s[3] * f]; } else { M = mmul(F.R, M); q = qmul(q, F.q); s = ty === 3 ? [s[0] * f, s[1] * f, s[2], 0] : s.map((v) => v * f); }
    }
    if (rod) { const lo = [0, 1, 2].map((i) => Math.min(...pts.map(([p, r]) => p[i] - r))), hi = [0, 1, 2].map((i) => Math.max(...pts.map(([p, r]) => p[i] + r))); B.push(...lo.map((v, i) => (v + hi[i]) / 2), ...lo.map((v, i) => (hi[i] - v) / 2)); }
    else B.push(...c, ...[0, 1, 2].map((i) => f * (Math.abs(M[i * 3]) * ext[0] + Math.abs(M[i * 3 + 1]) * ext[1] + Math.abs(M[i * 3 + 2]) * ext[2])));
    L.push(c[0] / 100, c[1] / 100, c[2] / 100, ty, ...q, ...s, cl[0], cl[1], cl[2], o.mat || 0, kk / 100, o.cut ? (o.near ? 2 : 1) : o.near ? -1 : 0, ez / 100, ew * 100, bc[0] / 100, bc[1] / 100, bc[2] / 100, br / 100 + 0.02);
  };
  const S = (a, r) => [a[0] / 100, a[1] / 100, a[2] / 100, (r || 0) / 100];
  const k = {
    L, B,
    /** model the next lumps in a frame of their own: at p, turned, scaled. on() with nothing goes back. */
    on: (p, rot, s) => { F = p ? { p, R: turn(rot), q: quat(rot), s: s || 1 } : null; return k; },
    ball: (c, r, col, o) => { const s = Array.isArray(r) ? r : [r, r, r]; add(0, c, quat(o && o.rot), S(s), col, o, c, Math.max(...s), s); return k; },
    box: (c, s, r, col, o) => { add(1, c, quat(o && o.rot), S(s, r), col, o, c, Math.hypot(...s), s); return k; },
    ring: (c, R, r, col, o) => { const q = (o && o.sq) || 1; add(3, c, quat(o && o.rot), [R / 100, r / 100, q, 0], col, o, c, Math.max(R + r, r / q), [R + r, R + r, r / q]); return k; },
    disc: (c, R, h, r, col, o) => { add(4, c, quat(o && o.rot), [R / 100, h / 100, 0, r / 100], col, o, c, Math.hypot(R, h), [R, R, h]); return k; },
    /** a flat plate, half sizes s, `corner` round in the outline, `bevel` round toward us */
    plate: (c, s, corner, bevel, col, o) => { add(8, c, quat(o && o.rot), S(s, corner), col, o, c, Math.hypot(...s), s, bevel); return k; },
    /** a right triangle, half sizes s: the square corner low on the left; s[0] < 0 turns it round */
    wedge: (c, s, corner, bevel, col, o) => { const e = [Math.abs(s[0]), s[1], s[2]]; add(9, c, quat(o && o.rot), S(s, corner), col, o, c, Math.hypot(...s), e, bevel); return k; },
    ice: (c, s, r, col, drip, every, o) => { add(7, c, [0, 0, 0, 1], S(s, r), col, o, c, Math.hypot(s[0], s[1] + drip, s[2]), [s[0], s[1] + drip, s[2]], drip, 2 * Math.PI / every); return k; },
    coil: (a, b, c, r0, r1, col, o) => {
      const d = (i) => [i[0] - a[0], i[1] - a[1], i[2] - a[2]], P = d(b), K = d(c), bend = Math.hypot(K[0] - 2 * P[0], K[1] - 2 * P[1], K[2] - 2 * P[2]), straight = bend < Math.hypot(...K) * 0.04, r = Math.max(r0, r1);
      const m = [0, 1, 2].map((i) => (Math.min(a[i], b[i], c[i]) + Math.max(a[i], b[i], c[i])) / 2), R = Math.max(...[a, b, c].map((p) => Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]))) + r;
      const mid = b.map((v, i) => a[i] * 0.25 + v * 0.5 + c[i] * 0.25), h = b.map((v, i) => Math.abs(v - (a[i] + c[i]) / 2) * 0.25);      // the curve stays this near its ends and its middle
      add(straight ? 6 : 2, a, [...K.map((v) => v / 100), r1 / 100], S(P, r0), col, o, m, R, straight ? [[a, r0], [c, r1]] : [[a, r], [c, r], [mid, r + Math.max(...h)]]); return k;
    },
    rod: (a, c, r0, r1, col, o) => k.coil(a, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], c, r0, r1, col, o),
    /** a rolled coil through several points */
    rope: (pts, r, col, o) => {
      for (let i = 0; i < pts.length - 2; i++) {
        const mid = (a, b) => a.map((v, j) => (v + b[j]) / 2), p = i ? mid(pts[i], pts[i + 1]) : pts[0], q = i === pts.length - 3 ? pts[i + 2] : mid(pts[i + 1], pts[i + 2]), s = Math.sin(i * 2.7 + pts[0][0]);
        k.coil(p, pts[i + 1], q, r * (1 + 0.10 * s), r * (1 - 0.10 * s), col, o);
      }
      return k;
    },
  };
  return k;
}
const DEF = { cell: 26, dent: 0.9, lump: 0.6, seed: 1.3, axis: 0, s: 1 };
/** a sculpture, put somewhere. at: [x, y, z] in the picture, units, y down. */
export function solid(build, at, o = {}) {
  const k = Clay(), q = { ...DEF, ...o }; build(k);
  return { L: k.L, B: k.B, n: k.L.length / 24, at, R: turn(q.rot), s: q.s, seed: q.seed, cell: q.cell / 100, dent: q.dent, lump: q.lump / 100, axis: q.axis, front: q.front || null, clip: q.clip || null };
}
/** a sum over everything a picture is made from, so a change bakes afresh */
export function sum(objs, ...more) {
  let a = 0x811c9dc5, b = 0x1b873593; const eat = (v) => { a = Math.imul(a ^ v, 0x01000193); b = Math.imul(b ^ v, 0x85ebca6b); b ^= b >>> 13; };
  const num = (l) => new Uint32Array(Float32Array.from(l, Number).buffer).forEach(eat), text = (s) => { for (let i = 0; i < s.length; i++) eat(s.charCodeAt(i)); };
  for (const o of objs) { num(o.L); num([...o.at, ...o.R, o.s, o.seed, o.cell, o.dent, o.lump, o.axis, ...(o.front || []), ...(o.clip || [])]); }
  for (const m of [VS, TRACE, WALL, HEIGHT, BAKE, PRINT, LIT, FINISH, FLOOR, LENS, String(createDarkroom), ...more]) text(typeof m === 'string' ? m : JSON.stringify(m));
  return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36);
}

/* ------------------------------------------------------------------ the darkroom */
const yieldNow = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

/** -> { sheet(page), picture(scene), log, close() }. Throws if this browser cannot do it. */
export async function createDarkroom(tell = () => {}) {
  const T0 = performance.now(), log = [], mark = (n) => log.push(n + ' ' + Math.round(performance.now() - T0));
  const cv = document.createElement('canvas'); cv.width = cv.height = 4;
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('The clay bake needs WebGL2, which this browser does not offer.');
  const close = () => { const e = gl.getExtension('WEBGL_lose_context'); if (e && !gl.isContextLost()) e.loseContext(); };
  if (!gl.getExtension('EXT_color_buffer_float')) { close(); throw new Error('The clay bake needs float render targets, which this graphics card does not offer.'); }
  const par = gl.getExtension('KHR_parallel_shader_compile'), Pr = {};
  const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, vs = mk(gl.VERTEX_SHADER, VS);
  // Card Shop: only what is needed is compiled: a sticker does not wait for the floors of the sets
  const SRC = { TRACE, WALL, HEIGHT, BAKE, PRINT, LIT, DOWN, FINISH, FLOOR, LENS }, start = (...names) => { for (const n of names) { if (Pr[n]) continue; const src = SRC[n], p = gl.createProgram(), f = mk(gl.FRAGMENT_SHADER, src); gl.attachShader(p, vs); gl.attachShader(p, f); gl.linkProgram(p); Pr[n] = { p, f, u: {}, ok: false }; } gl.flush(); };
  start('TRACE', 'HEIGHT', 'LIT', 'DOWN', 'FINISH');
  gl.bindVertexArray(gl.createVertexArray());
  const lost = () => { if (gl.isContextLost()) throw new Error('The graphics context was lost during the clay bake.'); };
  // each shader is waited for only when it is first needed
  const ready = async (...names) => { start(...names); for (const n of names) { const P = Pr[n]; if (P.ok) continue; if (par) while (!gl.isContextLost() && !gl.getProgramParameter(P.p, par.COMPLETION_STATUS_KHR)) await yieldNow();
    if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) { lost(); throw new Error('Clay shader ' + n + ': ' + (gl.getShaderInfoLog(P.f) || gl.getProgramInfoLog(P.p))); } P.ok = true; } };
  const sync = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (;;) { await yieldNow(); lost(); const s = gl.clientWaitSync(f, 0, 0); if (s !== gl.TIMEOUT_EXPIRED) break; } gl.deleteSync(f); };
  let made = [];
  const texture = (f, w, h, lin_) => { const t = gl.createTexture(); made.push(() => gl.deleteTexture(t)); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, lin_ ? gl.LINEAR : gl.NEAREST); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); return t; };
  const fbo = (...ts) => { const f = gl.createFramebuffer(); made.push(() => gl.deleteFramebuffer(f)); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((t, i) => gl.COLOR_ATTACHMENT0 + i)); return f; };
  const sweep = () => { for (const f of made) f(); made = []; };
  const loc = (P, k) => (k in P.u ? P.u[k] : (P.u[k] = gl.getUniformLocation(P.p, k)));
  const use = (n, tex, S) => { const P = Pr[n]; gl.useProgram(P.p); for (let i = 0; i < 4; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); } let i = 0; for (const k in tex) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[k]); gl.uniform1i(loc(P, k), i++); } gl.uniform1f(loc(P, 'uScale'), S); return P; };
  const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3), target = (f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); };
  // a big picture in pieces, so no single draw holds up the screen
  const tiles = async (w, h, nx, ny) => { gl.enable(gl.SCISSOR_TEST); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = Math.floor(w * i / nx), y = Math.floor(h * j / ny); gl.scissor(x, y, Math.floor(w * (i + 1) / nx) - x, Math.floor(h * (j + 1) / ny) - y); tri(); if (i % 3 === 2) await sync(); } gl.disable(gl.SCISSOR_TEST); };
  const read = (w, h, i = 0) => { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); const im = new ImageData(w, h); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(im.data.buffer)); return im; };
  const check = (what) => { const err = gl.getError(); if (err) { lost(); throw new Error(`The clay bake failed at ${what} (gl error ${err}).`); } };

  /* march objs into a fresh G-buffer: H units high, S samples a unit, w x h samples */
  async function march(objs, H, W, S, w, h, wall, say) {
    if (objs.length + 1 > IDS) throw new Error('too many sculptures in one picture: ' + objs.length);
    const g0 = texture(gl.RG32F, w, h), g1 = texture(gl.RGBA16F, w, h), g2 = texture(gl.RGBA8, w, h), gH = texture(gl.R16F, w, h), shot = fbo(g0, g1, g2);
    { const r = gl.createRenderbuffer(); made.push(() => gl.deleteRenderbuffer(r)); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); }
    const work = [], most = gl.getParameter(gl.MAX_TEXTURE_SIZE); let least = 10;      // a tile is a row of a texture, so there may only be so many: none smaller than `least` samples
    do { work.length = 0; objs.forEach((o, id) => { // cut every object into tiles that only know the lumps near them
      const at = [o.at[0], H - o.at[1], o.at[2] || 0], R = o.R, W_ = [];
      for (let i = 0; i < o.n; i++) { const b = i * 6, c = [0, 1, 2].map((j) => at[j] + o.s * (R[j * 3] * o.B[b] + R[j * 3 + 1] * o.B[b + 1] + R[j * 3 + 2] * o.B[b + 2])), m = o.L[i * 24 + 16] * 40 * o.s + o.lump * 100 + 1.2;
        const e = [0, 1, 2].map((j) => o.s * (Math.abs(R[j * 3]) * o.B[b + 3] + Math.abs(R[j * 3 + 1]) * o.B[b + 4] + Math.abs(R[j * 3 + 2]) * o.B[b + 5]) + m); W_.push({ cut: o.L[i * 24 + 17] > 0.5, x0: c[0] - e[0], x1: c[0] + e[0], y0: c[1] - e[1], y1: c[1] + e[1], z0: c[2] - e[2], z1: c[2] + e[2] }); }
      const body = W_.filter((l) => !l.cut), cl = o.clip || [0, 0, W, H], lo = (q, m) => Math.max(m, Math.min(...body.map((l) => l[q]))), hi = (q, m) => Math.min(m, Math.max(...body.map((l) => l[q])));
      const go = (x0, y0, x1, y1) => {
        if (x1 <= x0 || y1 <= y0) return; const idx = []; W_.forEach((l, i) => { if (l.x1 > x0 && l.x0 < x1 && l.y1 > y0 && l.y0 < y1) idx.push(i); });
        const dx = x1 - x0, dy = y1 - y0, big = Math.max(dx, dy);
        if ((big > 40 && big * S > least && idx.length > 3) || (idx.length > MAXN && big > 6 && big * S > least / 5)) { if (dx > dy) { const c = (x0 + x1) / 2; go(x0, y0, c, y1); go(c, y0, x1, y1); } else { const c = (y0 + y1) / 2; go(x0, y0, x1, c); go(x0, c, x1, y1); } return; }
        const list = idx.slice(0, MAXN), firm = list.filter((i) => !W_[i].cut); if (!firm.length) return; const X = Math.floor(x0 * S), Y = Math.floor(y0 * S);
        work.push({ o, id, at, idx: list, soft: Math.max(...firm.map((i) => o.L[i * 24 + 16])), f: Math.max(...firm.map((i) => W_[i].z1)) / 100, b: Math.min(...firm.map((i) => W_[i].z0)) / 100, sc: [X, Y, Math.ceil(x1 * S) - X, Math.ceil(y1 * S) - Y] });
      };
      go(lo('x0', cl[0]), lo('y0', H - cl[3]), hi('x1', cl[2]), hi('y1', H - cl[1]));
    }); least *= 1.7; } while (work.length > most);
    const nr = Math.max(1, work.length), rows = new Float32Array(MAXN * 24 * nr); work.forEach((p, r) => p.idx.forEach((i, j) => { const L = p.o.L, a = i * 24, b = (r * MAXN + j) * 24; for (let q = 0; q < 24; q++) rows[b + q] = L[a + q]; }));
    const tP = texture(gl.RGBA32F, MAXN * 6, nr); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAXN * 6, nr, gl.RGBA, gl.FLOAT, rows);
    target(shot, w, h); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    gl.clearBufferfv(gl.COLOR, 0, [0, -1, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]); gl.depthMask(true); gl.clearBufferfv(gl.DEPTH, 0, [1]);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
    if (wall) {
      const { zones, colors, holes = [], far } = wall, tF = gl.createTexture(); made.push(() => gl.deleteTexture(tF)); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tF);
      if (far) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, far); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([40, 60, 70, 255]));
      for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
      const P = use('WALL', { tFar: tF }, S), Z = new Float32Array(96), HO = new Float32Array(32), K = new Float32Array(48);
      zones.slice(0, 6).forEach((q, i) => Z.set([H - q.y1, H - q.y0, q.tw, q.th, q.stagger || 0, q.gap ?? 5, q.r ?? 8, q.z || 0, q.bulge ?? 7, q.tilt ?? 5, i * 3.1 + 1, q.col || 0, Math.round((wall.turn || W) / q.tw), 0, 0, 0], i * 16));
      holes.slice(0, 4).forEach((q, i) => HO.set([q.x, H - q.y, q.w / 2, q.h / 2, q.r, 0, 0, 0], i * 8)); colors.slice(0, 16).forEach((q, i) => K.set(lin(q), i * 3));
      gl.uniform1i(loc(P, 'uZn'), Math.min(6, zones.length)); gl.uniform1i(loc(P, 'uHn'), Math.min(4, holes.length)); gl.uniform4fv(loc(P, 'uZ[0]'), Z); gl.uniform4fv(loc(P, 'uHole[0]'), HO); gl.uniform3fv(loc(P, 'uCol[0]'), K); gl.uniform2f(loc(P, 'uSize'), W, H); tri();
    }
    let P = use('TRACE', { tP }, S), last = null, spent = 0; gl.enable(gl.SCISSOR_TEST);
    for (let i = 0; i < work.length; i++) {
      const p = work[i], o = p.o, u = (q) => loc(P, q);
      if (last !== o) { last = o; gl.uniform3f(u('uA'), p.at[0] / 100, p.at[1] / 100, p.at[2] / 100); gl.uniformMatrix3fv(u('uR'), false, o.R); gl.uniform1f(u('uSc'), o.s); gl.uniform1f(u('uSeed'), o.seed); gl.uniform1f(u('uLump'), o.lump); gl.uniform1f(u('uId'), p.id + 1); gl.uniform1f(u('uNear'), 0.16); gl.uniform3f(u('uMask'), o.front ? 1 : 0, o.front ? o.front[0] / 100 : 0, o.front ? o.front[1] / 100 : 0); }
      gl.scissor(...p.sc); gl.uniform1i(u('uRow'), i); gl.uniform1i(u('uN'), p.idx.length); gl.uniform1f(u('uSoft'), p.soft); gl.uniform1f(u('uFront'), p.f + 0.02); gl.uniform1f(u('uBack'), p.b - 0.02); tri();
      if ((spent += p.sc[2] * p.sc[3] * (6 + p.idx.length)) > 6e6) { spent = 0; await sync(); say(i / work.length); }
    }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); await sync(); mark(`march(${work.length} tiles)`); check('the march');
    const uO = new Float32Array(IDS * 4), uP = new Float32Array(IDS * 4); uO.set([3.7, 0.34, 0.9, 0]); objs.forEach((o, i) => { uO.set([o.seed, o.cell, o.dent, o.axis], i * 4 + 4); uP.set([o.at[0] / 100, (H - o.at[1]) / 100, (o.at[2] || 0) / 100, 0], i * 4 + 4); });
    const kinds = (P) => { gl.uniform4fv(loc(P, 'uO[0]'), uO); gl.uniform4fv(loc(P, 'uP[0]'), uP); };
    await ready('HEIGHT'); P = use('HEIGHT', { g0, g2 }, S); kinds(P); target(fbo(gH), w, h); await tiles(w, h, 6, 3); await sync(); mark('marks');
    return { g0, g1, g2, gH, kinds };
  }

  await ready('TRACE'); mark('shaders');
  return {
    log, close, start, get lost() { return gl.isContextLost(); },
    /** page: { w, h (px), px (px per unit), ss, objs } -> { albedo, relief }: ImageData, unlit */
    async sheet({ w, h, px, ss, objs }, say = () => {}) {
      try {
        const S = px * ss, G = await march(objs, h / px, w / px, S, w * ss, h * ss, null, (f) => say(f * 0.6)); say(0.65);
        await ready('BAKE', 'PRINT'); const c = texture(gl.RGBA16F, w, h), r = texture(gl.RGBA16F, w, h), P = use('BAKE', { g0: G.g0, g1: G.g1, g2: G.g2, gH: G.gH }, S); G.kinds(P); gl.uniform1f(loc(P, 'uAo'), 0.10); gl.uniform1i(loc(P, 'uSS'), ss);
        target(fbo(c, r), w, h); await tiles(w, h, 6, 4); await sync(); mark('colour'); say(0.95);
        const f = fbo(texture(gl.RGBA8, w, h), texture(gl.RGBA8, w, h)); use('PRINT', { tC: c, tR: r }, S); target(f, w, h); tri(); await sync();
        const out = { albedo: read(w, h, 0), relief: read(w, h, 1) }; check('the print'); mark('sheet'); say(1); return out;
      } finally { sweep(); }
    },
    /** scene: { w, h: units; px; ss; objs; wall; key, sky, ground, dir; lamps: [{ at, color, reach }]; ao; pad: units at the right end that repeat the left end (cut off again); blur: units; haze: [r, g, b, amount]; fade: units at the top; calm: [units from the bottom, haze there] }
        -> ImageData, lit and finished */
    async picture(sc, say = () => {}) {
      try {
        const px = sc.px, pad = sc.pad || 0, ss = Math.max(sc.w + pad, sc.h) * px * (sc.ss || 2) > gl.getParameter(gl.MAX_TEXTURE_SIZE) ? 1 : sc.ss || 2, W = Math.round((sc.w + pad) * px), Hh = Math.round(sc.h * px), S = px * ss;
        await ready('LIT', 'DOWN', 'FINISH', ...(sc.wall ? ['WALL'] : [])); const G = await march(sc.objs, sc.h, sc.w + pad, S, W * ss, Hh * ss, sc.wall, (f) => say(f * 0.6)); say(0.65);
        const lit = texture(gl.RGBA8, W * ss, Hh * ss), small = texture(gl.RGBA8, W, Hh, true), ow = Math.round(sc.w * px);
        let P = use('LIT', { g0: G.g0, g1: G.g1, g2: G.g2, gH: G.gH }, S); G.kinds(P); const lamps = (sc.lamps || []).slice(0, 8), Lp = new Float32Array(32), Lc = new Float32Array(24);
        lamps.forEach((q, i) => { Lp.set([q.at[0] / 100, (sc.h - q.at[1]) / 100, q.at[2] / 100, (q.reach || 200) / 100], i * 4); Lc.set(q.color, i * 3); });
        gl.uniform1i(loc(P, 'uLn'), lamps.length); gl.uniform4fv(loc(P, 'uLp[0]'), Lp); gl.uniform3fv(loc(P, 'uLc[0]'), Lc); gl.uniform1f(loc(P, 'uAo'), (sc.ao || 14) / 100); gl.uniform1f(loc(P, 'uSprite'), sc.wall ? 0 : 1);
        gl.uniform3fv(loc(P, 'uKey'), sc.key || [2.0, 1.8, 1.55]); gl.uniform3fv(loc(P, 'uSky'), sc.sky || [0.42, 0.42, 0.50]); gl.uniform3fv(loc(P, 'uGround'), sc.ground || [0.34, 0.27, 0.26]); gl.uniform3fv(loc(P, 'uDir'), sc.dir || [-0.52, 0.62, 0.68]);
        target(fbo(lit), W * ss, Hh * ss); await tiles(W * ss, Hh * ss, 6, 4); await sync(); mark('light'); say(0.95);
        P = use('DOWN', { tC: lit }, S); gl.uniform1i(loc(P, 'uSS'), ss); target(fbo(small), W, Hh); tri();
        P = use('FINISH', { tC: small }, S); gl.uniform1f(loc(P, 'uBlur'), (sc.blur || 0) * px); gl.uniform1f(loc(P, 'uPad'), pad * px); gl.uniform1f(loc(P, 'uFade'), (sc.fade || 0) * px); gl.uniform2f(loc(P, 'uOut'), ow, Hh); const cm = sc.calm || [0, 0]; gl.uniform2f(loc(P, 'uCalm'), cm[0] * px, cm[1]); const hz = sc.haze || [0, 0, 0, 0]; gl.uniform4f(loc(P, 'uHaze'), hz[0] / 255, hz[1] / 255, hz[2] / 255, hz[3]);
        target(fbo(texture(gl.RGBA8, ow, Hh)), ow, Hh); tri(); await sync(); const im = read(ow, Hh); check('the light'); mark('picture'); say(1); return im;
      } finally { sweep(); }
    },
    /** The floor of a set. f: { lens (lens.js), px, ss, kind: 0 tiles | 1 boards | 2 lawn | 3 flags with puddles, tile: [w, d, gap, corner], bulge, tilt, stagger, checked, colors: four, gloss, mirror,
        dusk (how dark it gets toward us, 1 not at all), feet: [[x, z, rx, rz]] what stands on it, lamps: [{ at: [x, up, z], color, reach }], key, sky, ground, blur: [strength, sharp to, most], haze }.
        kinds 4 wet road, 5 forest floor, 6 rock with pools, 7 moon (round: tile[3], how fast it falls away to the sides; the picture is empty over its edge)
        wall: { im: ImageData, rect: [left, top (up), w, h] }, seen in it; near: the same and z, what stands before it. -> { im, y (the frame's row it starts at), h } */
    async floor(f, wall, near) {
      try {
        const { W, H, D, zw, floor, eye, line } = f.lens, y0 = Math.floor(line(zw)) - 6, h = H - y0, S = f.px * f.ss, w_ = Math.round(W * f.px), h_ = Math.round(h * f.px);
        await ready('FLOOR', 'DOWN', 'LENS'); const tW = gl.createTexture(); made.push(() => gl.deleteTexture(tW)); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tW); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, wall.im); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
        const lit = texture(gl.RGBA8, w_ * f.ss, h_ * f.ss), small = texture(gl.RGBA8, w_, h_, true), out = texture(gl.RGBA8, w_, h_); const tN = gl.createTexture(); made.push(() => gl.deleteTexture(tN)); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tN); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, near ? near.im : new ImageData(1, 1)); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
        let P = use('FLOOR', { tWall: tW, tNear: tN }, S); const u4 = (n, a) => gl.uniform4f(loc(P, n), ...a), both = () => { u4('uL', [W, H, D, zw]); u4('uY', [y0, eye, floor, floor - eye]); };
        both(); gl.uniform1i(loc(P, 'uKind'), f.kind); u4('uT', f.tile); u4('uU', [f.bulge ?? 5, f.tilt ?? 3, f.stagger || 0, f.checked ? 1 : 0]); u4('uV', [f.gloss ?? 1, f.mirror ?? 0.6, f.seed || 1, f.dusk ?? 0.7]); gl.uniform1f(loc(P, 'uNz'), near ? near.z : 0); if (near) u4('uNr', [near.rect[0], near.rect[1] - near.rect[3], near.rect[2], near.rect[3]]); u4('uWr', [wall.rect[0], wall.rect[1] - wall.rect[3], wall.rect[2], wall.rect[3]]);
        gl.uniform3fv(loc(P, 'uCol[0]'), new Float32Array(f.colors.flatMap(lin))); const feet = (f.feet || []).slice(0, 12), lamps = (f.lamps || []).slice(0, 8); gl.uniform1i(loc(P, 'uFn'), feet.length); gl.uniform1i(loc(P, 'uLn'), lamps.length); if (feet.length) gl.uniform4fv(loc(P, 'uFeet[0]'), new Float32Array(feet.flat()));
        if (lamps.length) { gl.uniform4fv(loc(P, 'uLp[0]'), new Float32Array(lamps.flatMap((l) => [...l.at, l.reach || 200]))); gl.uniform3fv(loc(P, 'uLc[0]'), new Float32Array(lamps.flatMap((l) => l.color))); }
        gl.uniform3fv(loc(P, 'uKey'), f.key); gl.uniform3fv(loc(P, 'uSky'), f.sky); gl.uniform3fv(loc(P, 'uGround'), f.ground); gl.disable(gl.BLEND);
        target(fbo(lit), w_ * f.ss, h_ * f.ss); await tiles(w_ * f.ss, h_ * f.ss, 4, 3); P = use('DOWN', { tC: lit }, S); gl.uniform1i(loc(P, 'uSS'), f.ss); target(fbo(small), w_, h_); tri();
        P = use('LENS', { tC: small }, f.px); both(); gl.uniform3f(loc(P, 'uB'), ...f.blur); gl.uniform2f(loc(P, 'uOut'), w_, h_); const z = f.haze || [0, 0, 0, 0]; gl.uniform4f(loc(P, 'uHaze'), z[0] / 255, z[1] / 255, z[2] / 255, z[3]); target(fbo(out), w_, h_); tri(); await sync();
        const im = read(w_, h_); check('the floor'); mark('floor'); return { im, y: y0, h };
      } finally { sweep(); }
    },
  };
}
