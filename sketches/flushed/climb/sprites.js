/* The one-time bake of everything that moves (see CONTRACT.md: sprites.js).

   Every sprite is a list of soft lumps of clay (signed distances), ray-marched once, straight on, four samples a pixel each way.
   Grown out of the sprite half of ../live/bake.js. What comes out is not lit: surface colour with contact shading in the creases,
   plus relief (normal and height) for the live renderer.

   Sculpting units: 1 unit = 100 "cm", 1 cm = 0.8 px; x right, y up, z to the viewer; z = 0 is the plane of play (height 0.5).
   The new pieces are put on the sheet at scale PX, so their numbers simply read as pixels. */
import * as consts from './consts.js';

const Q = .8, PX = 1 / Q, SS = 4, MAXN = 64;

const C = {
  white: [244, 238, 224], bone: [233, 221, 198], oat: [213, 196, 168], ink: [47, 33, 43], tealD: [10, 82, 92],
  choc: [98, 54, 35], cocoa: [66, 34, 24], wal: [140, 86, 54], caramel: [186, 128, 86], aub: [70, 30, 68], plum: [106, 42, 100], pink: [240, 34, 122], rose: [208, 124, 132],
  suit: [40, 154, 156], horn: [86, 200, 194], face: [226, 146, 160], faceL: [240, 178, 186],                 // Kengo's own
  soap: [246, 178, 194], soapL: [250, 200, 210], foam: [238, 246, 246], paper: [246, 242, 232], card: [178, 132, 92], film: [84, 206, 204], void: [34, 17, 34], cheek: [240, 112, 150],
  flush: [240, 96, 132], sweat: [184, 232, 244], sponge: [248, 204, 74], spongeD: [206, 146, 40], scour: [44, 128, 96], chrome: [150, 163, 172], bleach: [204, 232, 84],
  duck: [252, 208, 48], beak: [240, 124, 40], red: [222, 42, 40], bean: [112, 62, 38], gold: [250, 188, 52], lemon: [250, 220, 60], pulp: [252, 236, 130], gum: [252, 122, 178], mallow: [252, 240, 236], iron: [104, 112, 122], prune: [116, 58, 126], leaf: [70, 140, 74], shell: [196, 236, 246]
};
/* mat: 0 clay with thumb marks. 1 Kengo's glossy eyes, exactly as in the engine test. 3 smooth glaze, no marks. 4 lit glass. 5 soap film, see-through. 6 the shield: clear, with a bright rim.
   7 lit glass of its own colour. 8 an oily bubble: nearly clear, its edge every colour. */

/* ------------------------------------------------------------------ shaders */
const VS = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const BASE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
uniform float uScale;
vec3 pos(ivec2 i, float z){ return vec3((vec2(i)+.5)/uScale*.01,z); }
`;
/* march one object's lumps into the G-buffer */
const TRACE = BASE + `
uniform int uN, uRow; uniform sampler2D tP;
#define LP(i,j) texelFetch(tP,ivec2((i)*6+(j),uRow),0)
uniform vec3 uA; uniform mat3 uR;
uniform float uSc, uLump, uSeed, uSoft, uFront, uBack, uId, uNear;      // uNear: a lump further off than this is taken for its bounding ball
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
    if(lb>uNear+K.x+(cut?0.:uSoft)){ if(!cut) whole=d=min(d,lb); continue; }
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
  if(d<min(.3,uNear)) d-=uLump*(vn(p*1.7+uSeed)-.5+.5*(vn(p*4.3+uSeed*1.7)-.5)+.16*(vn(p*11.+uSeed)-.5)); else if(uNear<.3) d-=uLump;
  return d; }
void main(){
  vec3 rd=vec3(0.), ro; float t=0., tb=1., e=.0035/min(uScale,1.), hit=.0012/min(uScale,1.), dep=0.; int st=0, id=0; vec3 p=vec3(0.), k=vec3(0.), n=vec3(0.);
  ro=uR*(vec3(gl_FragCoord.xy/uScale*.01,uFront)-uA)/uSc; rd=uR*vec3(0.,0.,-1.); tb=(uFront-uBack)/uSc;
  for(int i=0;i<140;i++){
    float d=map(st==0?ro+rd*t:p+k*e);
    if(st==0){ if(d<hit){ p=ro+rd*t; id=gId; dep=gDep; } else { t+=max(d*(uNear<.3?.92:.82),hit); if(t>tb||i>=134) discard; continue; } }
    else n+=k*d;
    if(st==4) break;
    k=.5773*(2.*vec3(float(((st+3)>>1)&1),float((st>>1)&1),float(st&1))-1.); st++;
  }
  vec4 c=LP(id,3); float z=(transpose(uR)*p*uSc+uA).z;
  oZ=vec4(z,uId,0.,0.); oN=vec4(normalize(transpose(uR)*n),dep*uSc); oC=vec4(sqrt(c.rgb),c.w/8.); gl_FragDepth=clamp((14.-z)/60.,0.,1.); }`;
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
/* surface colour with contact shading, and the relief the live renderer lights */
const SKIN = BASE + `
uniform sampler2D g0,g1,g2,gH; uniform float uAoR; uniform vec4 uO[128];
/* how much the neighbourhood within R closes in on this point */
float close(ivec2 ip, vec4 a, vec3 p, vec3 n, float R, float ph, ivec2 sz){ float ao=0., px=100.*uScale, k=.2/R;
  for(int i=0;i<12;i++){ float f=(float(i)+.5)/12., an=ph+float(i)*2.4; ivec2 q=ip+ivec2(vec2(cos(an),sin(an))*f*R*px); vec4 s=texelFetch(g0,clamp(q,ivec2(0),sz),0); if(s.g<0.||s.g!=a.g) continue;
    vec3 d=(pos(q,s.r)-p)*k; float l2=dot(d,d); ao+=max(dot(d,n)-.006,0.)*max(1.-l2/.09,0.)/(l2+.004); }
  return ao*.022; }
float high(float z){ float u=z/.25; return .5+.5*u/pow(1.+u*u*u*u,.25); }      // 0.5 = the plane of play, 20 px to either side, eased at the ends
vec4 one(ivec2 ip, out vec4 rel){
  rel=vec4(0.); vec4 a=texelFetch(g0,ip,0); if(a.g<0.) return vec4(0.);
  float z=a.r; vec3 p=pos(ip,z), v=vec3(0,0,1); vec4 t2=texelFetch(g2,ip,0); vec3 n0=texelFetch(g1,ip,0).xyz, n=n0, al=t2.rgb*t2.rgb; float mat=floor(t2.a*8.+.5);
  float seed=uO[int(a.g+.5)].x; bool wax=mat<.5||(mat>1.5&&mat<2.5);
  if(mat>3.5){ float nv=max(n.z,0.); vec4 c=vec4(mix(vec3(1.,.72,.44),vec3(1.,.96,.88),smoothstep(.1,.85,nv)),1.);
    if(mat>4.5){ float rim=pow(1.-nv,1.6); vec3 sheen=mix(vec3(.90,.30,.56),vec3(.20,.72,.80),.5+.5*sin(p.y*24.+p.x*13.+5.*rim));   // soap film: thin in the middle, thick and rainbowed at the rim
      if(mat>5.5){ float e=smoothstep(.10,.58,1.-nv); c=vec4(mix(al,vec3(.93,.99,1.),e*.7)+.10*(sheen-.5)*e,mix(.09,.95,e*e)); } else
      c=vec4(mix(al,sheen,.55*smoothstep(.15,.7,rim)),mix(.56,1.,smoothstep(.05,.75,rim))); }
    if(mat>6.5&&mat<7.5) c=vec4(mix(al,vec3(.72,1.,.66),.55*smoothstep(.45,.98,nv)),1.);
    if(mat>7.5){ float e=1.-nv, w=e*9.+p.y*5.+p.x*3.; vec3 bow=.5+.5*cos(w+vec3(0.,2.1,4.2)); bow=mix(bow*bow,al*.7,smoothstep(.72,1.,e)); c=vec4(mix(vec3(.86,.94,1.),bow,smoothstep(.12,.4,e)),mix(.10,.97,smoothstep(.12,.62,e))); }
    rel=vec4(n*vec3(1,-1,1)*.5+.5,high(z))*c.a; return vec4(c.rgb*c.a,c.a); }
  ${SURF}
  float ph=h13(vec3(ip,3.))*6.28, ao=close(ip,a,p,n0,uAoR,ph,sz)+.55*close(ip,a,p,n0,uAoR*3.2,ph+1.,sz); ao=clamp(1.-ao,.22,1.);
  if(mat>2.5) cav=1.;
  float mx=max(al.r,max(al.g,al.b)); vec3 aoC=mix(vec3(ao),pow(vec3(ao),1.-.5*al/(mx+.02)),.8), c=al*aoC*mix(1.,cav,.8);
  if(mat>.5&&mat<1.5){ float nv=max(dot(n,v),0.); c=mix(c,vec3(.55,.58,.62),.5*pow(1.-nv,4.))+vec3(.9)*smoothstep(.93,.975,dot(reflect(-v,n),normalize(vec3(-.42,.55,.72)))); }
  rel=vec4(n*vec3(1,-1,1)*.5+.5,max(high(z),.004)); return vec4(c,1.); }
`;
const BAKE = SKIN + `
layout(location=0) out vec4 oC; layout(location=1) out vec4 oR;
void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*${SS}; vec4 s=vec4(0.), r=vec4(0.); for(int i=0;i<${SS * SS};i++){ vec4 q, c=one(b+ivec2(i%${SS},i/${SS}),q); s+=c; r+=q; } float w=1./${SS * SS}.; oC=s*w; oR=r*w; }`;
/* the same surface, lit from the upper left, as a finished 64 x 64 picture for the panels: 48 px of the sheet, 3 x 3 samples a pixel, first row at the top */
const ICON = SKIN + `
uniform ivec2 uAt; uniform int uRowY; out vec4 o;
void main(){ ivec2 q=ivec2(gl_FragCoord.xy)-ivec2(0,uRowY); vec4 s=vec4(0.); vec3 L=normalize(vec3(-.55,.6,.6)), H=normalize(L+vec3(0,0,1));
  for(int i=0;i<9;i++){ ivec2 p=uAt+ivec2(q.x*3+i%3,191-(q.y*3+i/3)); vec4 r, c=one(p,r); if(c.a<=0.) continue; vec3 n=normalize((r.rgb/c.a*2.-1.)*vec3(1,-1,1)); float m=floor(texelFetch(g2,p,0).a*8.+.5), nh=max(dot(n,H),0.);
    vec3 e=c.rgb*(max(dot(n,L),0.)*vec3(2.,1.8,1.55)+vec3(.24,.24,.30))+c.a*(m>2.5?.75*pow(nh,70.)+.12*pow(nh,12.):.08*pow(nh,14.)); s+=vec4(c.a*pow(1.-exp(-1.35*e/c.a),vec3(1./2.2)),c.a); }
  o=s.a>0.?vec4(s.rgb/s.a,s.a/9.):vec4(0.); }`;
/* to straight alpha, sRGB, first row at the top; colour is carried a little past the edges so filtering cannot pull in black */
const PRINT = BASE + `
uniform sampler2D tC,tR; layout(location=0) out vec4 oC; layout(location=1) out vec4 oR;
void main(){ ivec2 sz=textureSize(tC,0), i=ivec2(gl_FragCoord.x,float(sz.y)-gl_FragCoord.y); vec4 c=texelFetch(tC,i,0), r=texelFetch(tR,i,0);
  float al=c.a, h=r.a; if(al<.004){ al=0.; h=0.; c=r=vec4(0.); for(int k=0;k<12;k++){ float a=float(k)*2.39996, q=.6+float(k)*.28; ivec2 u=clamp(i+ivec2(round(vec2(cos(a),sin(a))*q)),ivec2(0),sz-1); c+=texelFetch(tC,u,0); r+=texelFetch(tR,u,0); }
    if(c.a<=0.) for(int k=0;k<49;k++){ ivec2 u=clamp(i+ivec2(k%7-3,k/7-3),ivec2(0),sz-1); c+=texelFetch(tC,u,0); r+=texelFetch(tR,u,0); } }
  vec3 n=c.a>0.?r.rgb/c.a*2.-1.:vec3(0,0,1); n=dot(n,n)>1e-4?normalize(n):vec3(0,0,1);
  oC=vec4(c.a>0.?pow(clamp(c.rgb/c.a,0.,1.),vec3(1./2.2)):vec3(0.),al); oR=vec4(n*.5+.5,al>0.?h/al:0.); }`;

/* ------------------------------------------------------------------ modelling tools */
const lin = c => c.map(v => Math.pow(v / 255, 2.2));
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

/* ------------------------------------------------------------------ the cast */
/* Kengo, about 195 units tall to the top of the hood, antlers above. A pose says where the seat, head, feet and hands go;
   the body frame faces the way he is going, the head frame turns a little back toward us so the face reads.
   Points are in the body frame: x across him, y up, z ahead. Index 0 is the arm and leg on the far side. */
const POSES = {
  stand: { hip: [0, 0, 0], body: [0, 4, 0], feet: [[-22, 0, 2], [22, 0, 4]], hands: [[-54, 50, 16], [56, 52, 16]], head: [2, 139, 8], turn: [4, 2, -4], smile: 1 },
  run0: { hip: [0, 4, 0], body: [10, 38, 0], feet: [[-14, 14, -46, 50], [15, 1, 42, -14]], hands: [[-32, 74, 44], [38, 62, -34]], head: [14, 142, 8], turn: [6, -2, -9], smile: 1 },
  run1: { hip: [0, 9, 0], body: [7, 38, 0], feet: [[-14, 0, 6, 0], [16, 34, 6, 30]], hands: [[-38, 58, -14], [38, 66, 26]], head: [10, 148, 8], turn: [3, -2, -3], smile: 1 },
  jump: { hip: [0, 12, 0], body: [-4, 4, 0], feet: [[-22, 8, -20, 34], [22, 22, 26, 6]], hands: [[-100, 126, 22], [104, 122, 14]], head: [0, 152, 8], turn: [-8, 4, 3], smile: 2 },
  squat: { hip: [0, -26, -8], body: [4, 2, 0], feet: [[-36, 0, 10], [36, 0, 10]], knees: 30, hands: [[-36, 40, 40], [36, 40, 40]], head: [2, 112, 14], turn: [10, 0, -5], smile: 0 },
  eat: { hip: [0, -4, -6], body: [18, 34, 0], feet: [[-17, 0, -12], [17, 0, 16]], hands: [[-38, 66, 44], [40, 66, 46]], head: [26, 126, 22], turn: [-4, 10, -10], smile: 3 },
  // new for the climb: a dog paddle with the body level, and knocked backward
  swim: { hip: [0, 16, -42], body: [68, 42, 0], feet: [[-16, 62, -112, 70], [18, 34, -104, 60]], hands: [[-40, 66, 66], [42, 26, 34]], head: [30, 108, 10], turn: [-4, 8, -7], smile: 1 },
  hurt: { hip: [0, 14, 0], body: [-30, 30, 0], feet: [[-20, 26, 46, -38], [20, 42, 56, -44]], hands: [[-92, 116, -34], [84, 124, 44]], head: [-20, 146, 4], turn: [-8, 6, 15], smile: 4 },
  // busy: his back to the target, bent over; bent double, rear end up; a deep squat. butt: the middle of the cheeks, vent: where it comes out
  poop: { hip: [0, 18, -34], body: [70, -160, 0], feet: [[-22, 0, -14], [24, 0, -34]], hands: [[-34, 44, 22], [36, 42, 16]], head: [-66, 106, 10], turn: [2, -26, -7], smile: 5, butt: [0, 74, -52], vent: [0, 74, -76] },
  poopup: { hip: [0, 50, -36], body: [128, -158, 0], feet: [[-22, 0, -26], [24, 0, -46]], hands: [[-40, 10, 40], [42, 10, 34]], head: [-72, 70, 20], turn: [2, -20, 48], smile: 5, butt: [0, 116, -40], vent: [0, 140, -40] },
  poopdown: { hip: [0, -8, -4], body: [8, -8, 0], feet: [[-50, 0, 8], [50, 0, 8]], knees: 24, hands: [[-50, 48, 40], [50, 48, 40]], head: [2, 128, 14], turn: [8, -12, -4], smile: 5, butt: [0, 24, 6], vent: [0, 3, 6] },
  poopdiagup: { hip: [0, 34, -36], body: [100, -158, 0], feet: [[-22, 0, -18], [24, 0, -40]], hands: [[-38, 26, 32], [40, 24, 26]], head: [-72, 88, 14], turn: [2, -24, 20], smile: 5, butt: [0, 98, -50], vent: [0, 115, -67] },
  poopdiagdown: { hip: [0, -4, -26], body: [40, -152, 0], feet: [[-34, 0, 14], [34, 0, -2]], knees: 16, hands: [[-42, 46, 34], [42, 44, 26]], head: [-52, 112, 14], turn: [4, -24, -10], smile: 5, butt: [0, 42, -46], vent: [0, 25, -63] }
};
const kengo = p => k => {
  const T = C.suit, A = C.horn, P = C.face, PL = C.faceL, [hx, hy, hz] = p.hip;
  k.on([0, 0, 0], [0, p.body[1], 0]);
  const lean = (x, y, z) => { const a = p.body[0] * Math.PI / 180, r = y - 40; return [x + hx, 40 + hy + r * Math.cos(a) - z * Math.sin(a) * .6, z + hz + r * Math.sin(a)]; };
  k.ball(lean(0, 74, 0), [31, 32, 27], T).ball(lean(0, 52, -3), [34, 26, 30], T, { k: 14 }).ball(lean(0, 62, 19), [18, 20, 13], P, { k: 2 }).coil(lean(0, 84, 0), lean(0, 100, 2), lean(0, 112, 4), 20, 18, T, { k: 10 });
  p.feet.forEach((f, i) => { const s = i ? 1 : -1, h = lean(s * 15, 46, 0), a = (f[3] || 0) * Math.PI / 180, kn = [(h[0] + f[0]) / 2 + s * (p.knees || 0), (h[1] + f[1] + 12) / 2 + (p.knees ? 12 : 0), (h[2] + f[2]) / 2 + 10 + Math.abs(f[2] - h[2]) * .12];
    k.coil(h, kn, [f[0], f[1] + 14, f[2] - 2], 18, 16, T, { k: 8 }).ball([f[0], f[1] + 9, f[2] + 6 * Math.cos(a)], [17, 10, 21], T, { k: 7, rot: [f[3] || 0, 0, 0] });
    for (const x of [-11.5, 0, 11.5]) { const u = 25 - Math.abs(x) * .25; k.ball([f[0] + x, f[1] + 8 - Math.sin(a) * u, f[2] + 6 * Math.cos(a) + Math.cos(a) * u], [4.6, 5, 6], PL, { k: .5 }); } });
  if (p.butt) { for (const s of [-1, 1]) k.ball([s * 16, p.butt[1], p.butt[2]], [21, 22, 22], T, { k: 2.5 }); k.ball(p.vent, [1.6, 19, 19], C.tealD, { cut: 1, k: 4 }); }
  p.hands.forEach((h, i) => { const s = i ? 1 : -1, a = lean(s * 24, 92, 0); k.coil(a, [(a[0] + h[0]) / 2 + s * 14, (a[1] + h[1]) / 2 - (p.smile === 2 ? 4 : 2), (a[2] + h[2]) / 2 - 4], h, 9.5, 8, T, { k: 6 }).ball(h, [10, 10, 9], T, { k: 4 }); for (let j = -1; j < 2; j++) k.ball([h[0] + j * 6, h[1] + (p.smile === 2 ? 9 : -8), h[2] + 3], [3.6, 5.5, 3.8], T, { k: 2 }); });
  k.on(p.head, p.turn, .97);
  k.ball([0, 0, -4], [66, 58, 56], T).ball([0, -3, 12], [58, 50, 55], P);
  k.ring([0, -3, 24], 55, 5, T, { k: 4, rot: [0, 0, 0] });
  const eye = (x, y, z) => k.ball([x, y, z], [8.4, 9.4, 7], C.ink, { mat: 1, rot: [8, x * .85, 0] }).ball([x - 3.4, y + 4, z + 6.4], 2.7, C.white, { mat: 1 });
  if (p.smile === 3) { eye(-34, 14, 52); eye(36, 14, 51); k.ball([1, -17, 52], [33, 27, 20], P, { k: 6 }).ball([1, -17, 66], [27, 21.5, 16], [20, 8, 14], { cut: 1, k: 3 }).ball([1, -17, 54], [27, 21, 7], [26, 10, 18]).ball([2, -30, 59], [15, 8, 6], C.rose); }
  else if (p.smile === 5) {                       // straining: eyes screwed shut, brows down, cheeks blown up and flushed, teeth clenched, sweat
    for (const s of [-1, 1]) { k.ball([s * 37 + 1, -23, 42], [18, 16, 17], C.flush, { k: 5 });
      k.coil([s * 45 + 1, 11, 50], [s * 30 + 1, 3, 58], [s * 15 + 1, -3, 62], 4.6, 4.6, C.ink).coil([s * 43 + 1, -11, 52], [s * 30 + 1, -7, 58], [s * 15 + 1, -3, 62], 4.6, 4.6, C.ink); }
    k.box([1, -30, 55], [18, 10, 8], 7, C.ink).box([1, -30, 59], [14.5, 6.6, 6], 4, C.white, { mat: 3 }); for (const x of [-6.2, 1, 8.2]) k.rod([x, -24, 65.6], [x, -36, 65.6], 1.5, 1.5, C.ink); k.rod([-12, -30, 65.4], [14, -30, 65.4], 1.5, 1.5, C.ink);
    for (const [x, y, a, q] of [[-80, 62, -34, 1], [-98, 28, -62, .8], [4, 84, 6, .9]]) { const c = Math.sin(a * Math.PI / 180), d = Math.cos(a * Math.PI / 180); k.coil([x, y, 20], [x + c * 7, y + d * 7, 20], [x + c * 17 * q, y + d * 17 * q, 20], 7.5 * q, 1.5, C.sweat, { mat: 3 }); } }
  else if (p.smile === 4) { for (const s of [-1, 1]) k.coil([s * 42 + 1, 0, 51], [s * 30 + 1, -7, 56], [s * 19 + 1, -11, 58.5], 3.6, 3.6, C.ink).coil([s * 42 + 1, -21, 51], [s * 30 + 1, -15, 56], [s * 19 + 1, -11, 58.5], 3.6, 3.6, C.ink);   // eyes screwed shut: > <
    k.ball([1, -33, 54], [14, 11, 12], [20, 8, 14], { cut: 1, k: 3 }).ball([1, -34, 45], [13, 10, 6], [26, 10, 18]).ball([2, -39, 49], [8, 4.5, 4], C.rose); }
  else { eye(-31, -13, 55); eye(33, -13, 54);
    if (p.smile === 2) k.ball([2, -29, 55], [10, 10, 7], C.ink, { rot: [24, 0, 0] }); else if (p.smile) k.coil([-8, -25, 58], [2, -36, 58], [12, -25, 57], 3.4, 3.4, C.ink).ball([2, -28, 57], [8, 4, 5], C.ink, { rot: [24, 0, 0] }); else k.ball([2, -28, 57], [5.5, 6.5, 5], C.ink, { rot: [24, 0, 0] }); }
  for (const s of [-1, 1]) {
    k.ball([s * 68, -6, 2], [17, 13, 8], T, { k: 3, rot: [0, s * 24, s * -28] }).ball([s * 70, -7, 8], [10, 7, 5], P, { k: 2, rot: [0, s * 24, s * -28] });
    for (const [x, y, r] of [[82, 26, 5.4], [90, 40, 5.6], [84, 54, 5.4]]) k.coil([s * 48, 34, 0], [s * (x - 16), y - 8, 6], [s * x, y, 6], 8, r - 1, A, { k: 6 });
    k.coil([s * 38, 40, -4], [s * 50, 70, -6], [s * 58, 94, 0], 13, 13, A, { k: 9 }).ball([s * 62, 110, 0], [24, 26, 11], A, { k: 14, rot: [0, 0, s * -16] });
    for (const [x, y, z, r] of [[44, 158, 6, 8], [66, 174, 2, 8.6], [90, 166, 0, 8.6], [106, 145, 3, 8.2], [110, 121, 8, 7.4]]) k.coil([s * 62, 114, 0], [s * (62 + (x - 62) * .55), 114 + (y - 114) * .75, z - 6], [s * x, y, z], 9.5, r - 2.4, A, { k: 7 });
  }
  k.on();
};

// where his curl grows: the top of the hood
const crown = p => { const v = along(p.turn, [0, 60, 0], p.head), w = along([0, 23, 0], v, [0, 0, 0]); return [Math.round(w[0] * .41 * Q), Math.round(-w[1] * .41 * Q)]; };

/* From here on 1 unit = 1 px. */
const EN = { mat: 3 }, en = o => Object.assign({ mat: 3 }, o);
// a googly eye: white, a pupil looking (dx, dy), a dot of white clay for the glint
const eye = (k, x, y, z, r, dx, dy) => k.ball([x, y, z], [r, r, r * .7], C.white, EN).ball([x + dx, y + dy, z + r * .5], [r * .56, r * .6, r * .4], C.ink, EN).ball([x + dx - r * .2, y + dy + r * .25, z + r * .82], r * .2, C.white, EN);

// the origin is the middle of the glass; the whole lamp is tipped toward us so the white inside shows
const shade = k => {
  k.ball([0, 0, 0], [35, 35, 35], C.pink, EN).coil([0, 28, 0], [0, 34, 0], [0, 41, 0], 13, 7, C.pink, en({ k: 9 }));
  k.box([0, -40, 0], [60, 42, 60], 1, C.white, { cut: 1, k: 2, mat: 3 }).ball([0, 1, 0], [31, 30, 31], C.white, { cut: 1, k: 1.5, mat: 3 });
  k.ring([0, 2.5, 0], 33.6, 2.5, C.pink, en({ rot: [90, 0, 0], k: 1.5 }));
  k.disc([0, 45, 0], 7.5, 3.6, 2, C.ink, { rot: [90, 0, 0] }).ring([0, 41, 0], 8, 2, C.caramel, { rot: [90, 0, 0] }).rod([0, 47, 0], [0, 53, 0], 2.8, 1.8, C.ink);
  k.disc([0, 21, 0], 8, 6, 2, C.caramel, { rot: [90, 0, 0] });
};
const glass = k => k.ball([0, 0, 0], 17, C.white, { mat: 4 });

// a bar of soap in a bad mood. p: bob (body up), lean, feet [x, y, tip]
const soap = p => k => {
  p.feet.forEach(([x, y, a], i) => k.coil([x * .9, 12, -4], [x, 8, -3], [x, y + 4, i ? 1 : -4], 3, 3, C.plum).ball([x + 2, y + 3.4, i ? 4 : -3], [6.4, 3.6, 5.2], C.plum, { rot: [0, 0, a], k: 2 }));
  k.on([0, 7 + p.bob, 0], [0, 22, p.lean]);
  k.box([0, 13, 0], [25.5, 12.8, 11], 8.5, C.soap).ball([0, 13, 0], [24, 11, 13.5], C.soap, { k: 6 });
  k.ring([0, 13, 12.4], 8.6, .1, C.soap, { cut: 1, k: .1 });
  k.coil([-23, 6, 7], [-26, 13, 9], [-20, 20.5, 10], .8, .8, C.soap, { cut: 1, k: 2 });
  for (const [x, y, z, r] of [[-17, 25, 3, 5.4], [-9.5, 27.5, 1, 6.2], [-2, 25.6, 3, 4.6], [-12, 25, 7, 4.4], [-21, 21.5, 5, 3.4], [-6, 32, 2, 3.2]]) k.ball([x, y, z], r, C.foam, { k: 1 });
  eye(k, 2.5, 15.5, 13, 4.9, 1.5, -.9); eye(k, 14.5, 15.5, 11.8, 4.6, 1.4, -.9);
  k.coil([-3, 22.5, 14.5], [3, 21, 17], [7, 17.4, 17.4], 2, 1.9, C.plum).coil([20, 22, 11.5], [15, 20.6, 15.6], [10.8, 17.4, 16.6], 2, 1.9, C.plum);
  k.coil([3.6, 5.2, 13.5], [9, 10, 14.6], [14.6, 5.4, 12.6], 1.35, 1.35, C.ink); k.ball([-3.4, 8.6, 13], [3, 2.2, 1.2], C.cheek).ball([19.6, 8.6, 11], [2.6, 2.2, 1.2], C.cheek);
  k.on();
};
const soapFlat = k => {
  k.ball([-18, 3, 6], [6.5, 3, 5], C.plum).ball([21, 3, 7], [6.5, 3, 5], C.plum);
  k.box([0, 8, 0], [31, 6.6, 12], 6, C.soap, { rot: [-16, 6, 0] }).ball([-14, 7, 4], [16, 7.5, 11], C.soap, { k: 6 }).ball([15, 6.5, 4], [18, 7, 11], C.soap, { k: 6 });
  for (const [x, y, z, r] of [[-26, 13, 0, 4.6], [-18, 15.5, 0, 4], [-32, 8, 2, 3.2], [27, 14, 0, 3.6], [33, 9, 2, 2.6], [-22, 18.5, 0, 2.4]]) k.ball([x, y, z], r, C.foam, { k: 1 });
  for (const x of [1, 15]) k.rod([x - 3.4, 12.6, 15], [x + 3.4, 6.6, 15.4], 1.5, 1.5, C.ink).rod([x + 3.4, 12.6, 15], [x - 3.4, 6.6, 15.4], 1.5, 1.5, C.ink);
  k.ball([8.4, 4.6, 15.4], [3, 2, 1.6], C.ink).ball([9.4, 2.8, 16.4], [2.2, 2.6, 1.6], C.cheek);
};

// a soap bubble with its nose in the air; (a, b) stretch it
const bubble = (a, b, t) => k => {
  k.ball([0, 0, 0], [22.6 * a, 22.6 * b, 22], C.film, { mat: 5 });
  k.on([0, 0, 0], [0, 14, t]);
  k.coil([-16.6 * a, 1, 12.6], [-15.4 * a, 10.6 * b, 14], [-8.5, 15.4 * b, 13.4], 1.5, 2.3, C.foam, EN).ball([-15.4 * a, -5.2, 14], [1.8, 2, 1.4], C.foam, EN);
  eye(k, -3.6, 2.6, 21.4, 4.6, 1.3, .2); eye(k, 7.6, 2.8, 20.4, 4.4, 1.2, .2);
  k.coil([-8.6, 9.4, 20.4], [-4, 9.4, 23.4], [-.4, 6.6, 24.2], 1.4, 1.3, C.tealD).coil([12.6, 9.4, 18.4], [8.4, 9.6, 22], [4.6, 6.6, 23.4], 1.4, 1.3, C.tealD);
  k.ball([2.4, -6.6, 21.6], [3, 2.2, 1.8], C.ink).ball([2.8, -7.8, 22.4], [1.9, 1, 1.2], C.cheek).ball([-9, -4.2, 20], [2.6, 1.8, 1.1], C.cheek).ball([13, -4, 17.6], [2.3, 1.8, 1.1], C.cheek);
  k.on();
};
const pop = k => {
  for (let i = 0; i < 11; i++) { const a = i * .5712 + .25, r0 = 13 + 2 * Math.sin(i * 3), r1 = 24 + 4 * Math.sin(i * 5 + 1), c = Math.cos(a), s = Math.sin(a), z = 5 * Math.sin(i * 2.3);
    k.coil([c * r0, s * r0, z], [c * (r0 + r1) / 2, s * (r0 + r1) / 2, z], [c * r1, s * r1, z], .8, 3.1 + .8 * Math.sin(i * 7), i % 3 ? C.film : C.foam, EN); if (i % 2) k.ball([c * (r1 - 15), s * (r1 - 15), z], 1.7, C.film, EN); }
  eye(k, -4.6, 1, 4, 4.4, 0, 1.2); eye(k, 5.4, 2.6, 4, 4.4, .2, 1.2);        // the face is the last to know
};

// a kitchen sponge, always up to something. w, h: half its width and height; y: where its middle is; feet as for the soap
const sponge = p => k => {
  const { w, h, y } = p;
  p.feet.forEach(([x, fy, a], i) => { const z = i ? 2 : -4; k.coil([x * .8, y - h + 4, z], [x + p.bend * (i ? 1 : -1), (y - h + fy) / 2 + 2, z + 2], [x, fy + 4, z], 2.6, 2.6, C.scour).ball([x + 2.5, fy + 3.4, z + 3], [6, 3.5, 5], C.scour, { rot: [0, 0, a], k: 1.5 }); });
  k.on([0, y, 0], [0, 22, p.lean]);
  k.box([0, 0, 0], [w, h, 11], 5, C.sponge).box([0, h + 1, 0], [w + .6, 4.2, 11.8], 3, C.scour, { k: .6 });
  for (const [x, v, q] of [[-.82, .45, 2.4], [-.62, -.5, 3], [-.42, .55, 1.7], [-.86, -.25, 1.5], [-.38, -.72, 1.6], [.86, -.7, 1.8], [-.6, .08, 1.5], [.42, -.86, 1.4], [.93, .1, 1.3]]) k.ball([x * w, v * h, 11.4], [q, q * .9, 2.6], C.spongeD, { cut: 1, k: .7 });
  for (let i = 0; i < 7; i++) k.ball([(-.86 + i * .29) * w, h + 4.6, 9 * Math.sin(i * 2.6)], [2.2, 1.8, 2.2], C.scour, { k: 1 });    // scratchy
  const ex = w * .06, e2 = w * .58, ey = h * .2;
  eye(k, ex, ey, 11, 4.8, 1.4, p.look); eye(k, e2, ey, 11, 4.5, 1.3, p.look);
  k.coil([ex - 6, ey + 6, 13], [(ex + e2) / 2, ey - .5, 18.5], [e2 + 6, ey + 6.4, 12.6], 2.1, 2.1, C.ink);                          // one eyebrow does for both
  const mx = (ex + e2) / 2 + .6, my = -h * .52; k.ball([mx, my, 11], [7.4, p.gape, 3], C.void).box([mx - 3, my + p.gape * .55, 13.4], [1.6, 1.9, .9], .6, C.white, EN).box([mx + 3.4, my + p.gape * .55, 13.4], [1.6, 1.9, .9], .6, C.white, EN);
  k.on();
};
const spongeFlat = k => {
  k.ball([-20, 3, 5], [6, 3, 5], C.scour).ball([21, 3, 5], [6, 3, 5], C.scour);
  k.on([0, 8, 0], [-14, 8, 0]); k.box([0, 0, 0], [31, 5.6, 12], 4, C.sponge).box([-1, 6, -1], [30, 2.8, 12], 2.4, C.scour, { k: .6, rot: [0, 0, 1.5] });
  for (const [x, y, q] of [[-26, 1, 2], [-19, -2, 1.7], [-12, 1.6, 1.5], [26, -1, 1.7], [-6, -2.4, 1.3]]) k.ball([x, y, 12.4], [q, q * .7, 2.4], C.spongeD, { cut: 1, k: .6 });
  for (const x of [2, 15]) k.rod([x - 3.2, 3, 13], [x + 3.2, -2.6, 13], 1.4, 1.4, C.ink).rod([x + 3.2, 3, 13], [x - 3.2, -2.6, 13], 1.4, 1.4, C.ink);
  k.coil([5.6, -4, 13], [8.6, -2.4, 13.6], [11.6, -4, 13], 1.1, 1.1, C.ink); k.on();
};
// the tap hangs from its plate; the origin is its mouth
const tap = k => {
  k.disc([0, 33, 0], 13, 3, 2, C.white, en({ rot: [90, 0, 0] })).ring([0, 29.6, 0], 9, 1.6, C.pink, en({ rot: [90, 0, 0] }));
  k.rod([0, 31, 0], [0, 9, 0], 6, 6, C.chrome, EN).ball([0, 20, 0], [9.6, 8.4, 9], C.chrome, en({ k: 2 })).ring([0, 10.4, 0], 6, 1.7, C.chrome, en({ rot: [90, 0, 0], k: .6 })).rod([0, 9, 0], [0, 4, 0], 5.2, 4.4, C.chrome, en({ k: 1 }));
  k.disc([0, 1.6, 0], 3.4, 3, 1, C.void, { cut: 1, k: .4, rot: [90, 0, 0] }).ball([0, 2.2, 0], [3, 3.2, 3], C.bleach, EN);
  k.on([0, 20, 0], [0, 52, 0]);                                                                         // the wheel, out to the side
  k.rod([0, 0, 6], [0, 0, 16], 3, 3, C.chrome, EN).ring([0, 0, 17], 8.6, 2.3, C.suit, EN); for (const a of [90, 210, 330]) k.rod([0, 0, 17], [Math.cos(a * Math.PI / 180) * 8, Math.sin(a * Math.PI / 180) * 8, 17], 1.7, 1.7, C.suit, EN);
  k.ball([0, 0, 18.4], [3.6, 3.6, 2.6], C.pink, EN); k.on();
};
const drip = k => { k.ball([0, -3.4, 0], [6.4, 6.2, 6.2], C.bleach, EN).coil([0, -2, 0], [0, 3, 0], [.6, 9.2, 0], 5.6, .8, C.bleach, en({ k: 2 })).coil([-3.4, -4.6, 4.6], [-3.6, -1.6, 4.8], [-2.2, 1, 4], .9, .7, C.white, EN); };
const splat = k => {
  k.ball([0, -5, 0], [15, 2.4, 9], C.bleach, EN);
  for (const [x, y, x1, y1, q] of [[-9, -4, -15, 2, 2], [-4, -4, -6.4, 4.4, 1.9], [3, -4, 3.6, 5, 2.1], [9, -4, 14.6, 1.6, 1.9]]) k.coil([x, y, 3], [x + (x1 - x) * .3, y + (y1 - y) * .6, 4], [x1, y1, 4], 2.4, q, C.bleach, en({ k: 2 }));
  k.ball([-10.6, 5.2, 3], 1.4, C.bleach, EN).ball([9.6, 5, 3], 1.5, C.bleach, EN).ball([-3, -3.4, 8], [3, .8, 1], C.white, EN);
};

/* things that fall from above */
// a rubber duck with a grudge
const duck = p => k => {
  p.feet.forEach(([x, y, a], i) => k.coil([x * .8, 12, i ? 4 : -4], [x, 8, i ? 4 : -4], [x, y + 3, i ? 4 : -4], 2.6, 2.4, C.beak, EN).ball([x + 3, y + 2.6, i ? 6 : -3], [7, 2.8, 5.6], C.beak, en({ rot: [0, 0, a], k: 1 })));
  k.on([0, 7 + p.bob, 0], [0, 20, p.lean]);
  k.ball([-2, 12, 0], [20, 13, 14], C.duck, EN).ball([5, 14, 0], [13, 13, 13], C.duck, en({ k: 6 })).coil([-16, 14, 0], [-22, 18, 0], [-25, 26, 0], 8, 2.6, C.duck, en({ k: 5 }));
  k.ball([-5, 13, 12.4], [10, 7, 4.4], C.duck, en({ k: .8, rot: [0, 0, 14] })).coil([-13, 11, 16.6], [-9, 8, 17.6], [-3, 9, 17.6], .7, .7, C.beak, { cut: 1, k: 1.4, mat: 3 });
  k.ball([7, 34, 0], [13, 12.4, 12.4], C.duck, en({ k: 3 })).coil([4, 45, 0], [2, 50, 0], [-3, 50, 0], 2.8, 1.4, C.duck, en({ k: 2 }));
  k.ball([18.6, 32.4, 5], [8.4, 2.7, 6.4], C.beak, en({ rot: [0, -20, 9] })).ball([17.6, 28.6, 5], [6.6, 2.1, 5.4], C.beak, en({ rot: [0, -20, -12] }));
  eye(k, 4.4, 36.4, 11, 4.4, 1.4, -.5); eye(k, 14.4, 37, 8.4, 4, 1.3, -.5);
  k.coil([-1.6, 43, 11], [4, 42.6, 15], [9, 38.6, 15.4], 1.9, 1.7, C.ink).coil([19.4, 43, 6], [15.4, 42.4, 11.6], [11.4, 38.8, 14.6], 1.9, 1.7, C.ink);
  k.on();
};
const duckFlat = k => {
  k.ball([-12, 2.6, 7], [7, 2.6, 5], C.beak, EN).ball([13, 2.6, 8], [7, 2.6, 5], C.beak, EN);
  k.ball([-3, 8, 0], [29, 6.6, 14], C.duck, EN).coil([-26, 9, 0], [-31, 12, 0], [-34, 18, 0], 5, 2, C.duck, en({ k: 4 })).ball([13, 13, 1], [18, 7, 12.4], C.duck, en({ k: 3 }));
  k.ball([30, 11, 6], [7.6, 2.2, 6], C.beak, en({ rot: [0, -20, 14] })).ball([29.4, 7.8, 6], [6.4, 1.9, 5], C.beak, en({ rot: [0, -20, -14] }));
  for (const x of [9, 21]) k.rod([x - 3, 16.4, 12.4], [x + 3, 10.6, 12.8], 1.4, 1.4, C.ink).rod([x + 3, 16.4, 12.4], [x - 3, 10.6, 12.8], 1.4, 1.4, C.ink);
};
// the dirty duck: hunched, tail in the air, its back half long past washing. M: grubby rubber, muck, dull feet, eyelids
const M = { rub: [226, 178, 48], muck: [92, 48, 28], foot: [214, 96, 40], lid: [122, 52, 104] };
const fly = (k, x, y, a) => { k.on([x, y, 12], [0, 0, a]); k.ball([0, 0, 0], [3.2, 2.3, 2.3], C.ink, EN).ball([-1, 3, .6], [1.6, 3, .8], C.shell, en({ rot: [0, 0, 28] })).ball([2, 3, .6], [1.6, 3, .8], C.shell, en({ rot: [0, 0, -24] })); k.on(); };
// its head, about its own middle. m: 1 looks right, -1 looks back over its shoulder. mood: 0 mean, 1 sly, 2 pushing
const dirtyHead = (k, m, mood) => {
  const e = (k0, z, r) => Object.assign({ mat: 3 }, k0 ? { k: k0 } : {}, r ? { rot: [0, r[0] * m, r[1] * m] } : {}), ln = (a, b, c, r0, r1, col, o) => k.coil([a[0] * m, a[1], a[2]], [b[0] * m, b[1], b[2]], [c[0] * m, c[1], c[2]], r0, r1, col, o || EN);
  k.ball([0, 0, 0], [13.4, 12, 12.4], M.rub, e(3));
  ln([-3, 10, 0], [-7, 16, 0], [-13, 15, 1], 2.8, 1, M.rub, e(2)); ln([0, 10.6, 0], [-1, 17, 0], [-6, 20.4, 0], 2.8, 1, M.rub, e(2)); ln([3.6, 10, 0], [5, 15, 0], [3, 19, 0], 2.4, .9, M.rub, e(1.6));      // hair it has slept on
  if (mood === 2) {
    for (const [x, z] of [[-3.4, 9.6], [8.6, 8.4]]) k.ball([x * m, -5, z], [6.6, 5.6, 5.4], C.flush, e(1.6));                                           // cheeks full of breath
    ln([-6, 6, 11.4], [-1, 3.4, 13.4], [1.6, 1.2, 13.4], 1.7, 1.5, C.ink); ln([-6.4, -.6, 12.2], [-2, .4, 13.4], [1.6, 1.2, 13.4], 1.6, 1.5, C.ink);     // eyes screwed shut
    ln([13, 6, 7.4], [10, 3.6, 10], [7, 1.2, 12], 1.6, 1.5, C.ink); ln([13.4, -.4, 7.4], [10, .4, 10], [7, 1.2, 12], 1.5, 1.5, C.ink);
    k.ball([16 * m, -4.6, 6], [5.6, 2.6, 5.8], M.foot, e(0, 0, [-20, 0])).ball([15.6 * m, -8, 6], [5, 2.3, 5.2], M.foot, e(0, 0, [-20, 0]));
  } else {
    const dx = m * (mood ? 1.7 : 1.3), dy = mood ? -.2 : -1.4;
    eye(k, -2.6 * m, 1.6, 11, 5, dx, dy); eye(k, 8 * m, 2, 8.6, 4.5, dx, dy);
    k.ball([-2.8 * m, 4.6, 11.4], [5.6, 2.7, 4.3], M.lid, e(0, 0, [0, -12])).ball([8.2 * m, 5, 9], [5, 2.5, 3.9], M.lid, e(0, 0, [0, 16]));                // heavy lids
    ln([-9, 10.6, 9.6], [-1, 8.6, 14.6], [3.4, 4.6, 15], 2.5, 2.3, C.ink); ln([14.6, mood ? 12.6 : 10, 6], [9.6, 8.4, 11.4], [3.4, 4.6, 15], 2.3, 2.3, C.ink);      // one brow for both eyes
    k.ball([12.6 * m, -2.4, 5], [9, 2.9, 6.6], M.foot, e(0, 0, [-20, 5])).ball([19.4 * m, .6, 9], [2.6, 2.4, 3], M.foot, { cut: 1, k: .3, mat: 3 });    // a chip out of its beak
    k.ball([11.4 * m, -6.6, 5], [7, 2.3, 5.6], M.foot, e(0, 0, [-20, -14])).ball([13 * m, -4.6, 10.4], [1.5, 2.2, 1.2], C.white, EN);
  }
};
const dirty = p => k => {
  p.feet.forEach(([x, y, a], i) => k.coil([x * .8, 12, i ? 4 : -4], [x, 8, i ? 4 : -4], [x, y + 3, i ? 4 : -4], 2.6, 2.4, M.foot, EN).ball([x + 3, y + 2.6, i ? 6 : -3], [7, 2.8, 5.6], M.foot, en({ rot: [0, 0, a], k: 1 })));
  k.on([0, 7 + p.bob, 0], [0, 20, p.lean]);
  k.ball([-1, 12, 0], [19, 12.6, 14], M.rub, EN).ball([7, 13, 0], [12, 12.4, 12.6], M.rub, en({ k: 6 }));
  k.ball([-13.6, 14, 0], [12.4, 12.4, 14.4], M.muck, en({ k: 1.4 }));                                                                                  // the back half
  k.ball([-8, 8.4, 0], [9.6, 7.6, 15], M.muck, en({ k: 2 }));
  k.ball([5.4, 13, 13.4], [3.4, 2.8, 1.6], M.muck, EN).ball([10.6, 7.4, 12], [2, 1.7, 1.3], M.muck, EN);
  k.coil([-15, 20, 1], [-25, 24, 2], [-29, 36, 2], 6.6, 1.8, M.muck, en({ k: 3 })).coil([-13, 22, 3], [-20, 30, 4], [-20, 44, 4], 6.4, 2, M.muck, en({ k: 3 })).coil([-10, 22, 0], [-13, 31, 1], [-10.6, 40, 1], 5.4, 1.7, M.rub, en({ k: 3 }));      // the tail, up
  k.on(); fly(k, p.fly[0], p.fly[1], p.fly[2]);
  k.on([14, 29 + p.bob + p.nod, 1], [0, 20, p.lean * .4]); dirtyHead(k, 1, 0); k.on();
};
const dirtyFlat = k => {
  k.ball([-12, 2.6, 7], [7, 2.6, 5], M.foot, EN).ball([13, 2.6, 8], [7, 2.6, 5], M.foot, EN);
  k.ball([-3, 8, 0], [28, 6.6, 14], M.rub, EN).ball([13, 12, 1], [17, 7, 12.4], M.rub, en({ k: 3 })).ball([-20, 7.6, 1], [14, 7.4, 14.4], M.muck, en({ k: 1 })).coil([-10, 9, 13], [-5, 9, 15], [0, 6, 14.4], 3, 2.2, M.muck, en({ k: 1 }));
  k.coil([-24, 10, 0], [-31, 14, 0], [-33, 22, 0], 4.6, 1.6, M.muck, en({ k: 3 })).coil([-20, 11, 2], [-24, 18, 2], [-23, 25, 2], 4.4, 1.5, M.muck, en({ k: 3 }));
  k.ball([30, 10.6, 6], [7.6, 2.2, 6], M.foot, en({ rot: [0, -20, 14] })).ball([29.4, 7.4, 6], [6.4, 1.9, 5], M.foot, en({ rot: [0, -20, -14] }));
  for (const x of [9, 21]) k.rod([x - 3, 15.4, 12.6], [x + 3, 9.6, 13], 1.5, 1.5, C.ink).rod([x + 3, 15.4, 12.6], [x - 3, 9.6, 13], 1.5, 1.5, C.ink);
  k.coil([2, 19, 11], [14, 21, 13.4], [26, 18.6, 10], 2, 1.8, C.ink);
};
// about to: its back to you, rump up, tail out of the way. push: and here it comes
const dirtyRear = push => k => {
  const u = push ? 1 : 0;
  for (const [x, z, a] of [[-8, 8, 0], [13, -4, 0]]) k.coil([x * .8, 14, z * .6], [x, 9, z], [x, 3, z], 2.9, 2.6, M.foot, EN).ball([x + 3.4, 2.6, z + 2], [7.4, 2.7, 5.8], M.foot, en({ rot: [0, 0, a], k: 1 }));
  k.on([0, 9 - 2 * u, 0], [0, 62, -14]);
  k.ball([4, 13, 0], [19, 12.6, 13.6], M.rub, EN);
  for (const s of [-1, 1]) k.ball([-11, 15, s * 8], [11.6, 12.4 + u, 10 + u], M.rub, en({ k: 2 }));                                                      // two cheeks
  k.ball([-18.6, 15.4, 0], [5.4, 10.4, 9.4], M.muck, en({ k: 1.6 })).coil([-20, 10, 3], [-20, 4, 6], [-15, -.6, 6], 3.2, 2, M.muck, en({ k: 1.2 })).coil([-19, 10, -3], [-19, 6, -6], [-15, 2, -7], 2.8, 1.8, M.muck, en({ k: 1.2 }));
  k.ring([-23.6, 15.4, 0], 4.6 + u * 1.2, 2.2, C.pink, en({ rot: [0, 90, 0], k: .6 })).ball([-23.6, 15.4, 0], [1.6, 3.4 + u, 3.4 + u], C.void, EN);
  if (push) k.coil([-22, 15.4, 0], [-28, 16, 0], [-32, 14, 0], 4.6, 3, C.choc, EN);
  k.coil([-8, 24, 0], [-14, 33, -6], [-16, 40 + 2 * u, -13], 5.6, 1.8, M.muck, en({ k: 3 })).coil([-6, 25, 0], [-13, 35, 0], [-18, 45 + 2 * u, 0], 6, 2, M.muck, en({ k: 3 })).coil([-4, 25, 0], [-13, 31, 7], [-18, 37 + 2 * u, 13], 5.4, 1.7, M.rub, en({ k: 3 }));
  k.on([19, 37 - 3 * u, 15], [0, -6, push ? 6 : -4]); dirtyHead(k, -1, push ? 2 : 1); k.on();
  if (push) for (const [x, y, a] of [[32, 46, -40], [35.4, 36, -72]]) { k.on([x, y, 8], [0, 0, a]); k.ball([0, 0, 0], [2, 2.2, 2], C.sweat, EN).coil([0, 0, 0], [0, 2, 0], [0, 5, 0], 1.9, .5, C.sweat, en({ k: 1 })); k.on(); }
  else fly(k, -30, 48, 10);
};
// what comes out: a soft-serve lump, still turning
const dollop = a => k => { k.on([0, 0, 0], [8, 0, a]);
  k.ring([0, -7, 0], 7, 5.4, C.choc, en({ rot: [84, 0, 6], k: 1 })).ball([0, -7, 0], [8, 5, 8], C.choc, en({ k: 1 })).ring([.4, -.4, 0], 4.4, 4.6, C.choc, en({ rot: [82, 0, -8], k: .9 })).ball([0, 0, 0], [5, 4.6, 5], C.choc, en({ k: 1 })).coil([-2.6, 5, 0], [4.6, 7, 1], [.4, 14, 0], 4.2, 1, C.choc, en({ k: 1 }));
  k.coil([-8, -5.4, 9.4], [-5.4, -4.4, 11.4], [-2, -4.6, 12], 1, .7, C.caramel, EN).ball([-3.4, 1.6, 8], [1.7, .8, .8], C.caramel, EN); k.on(); };
// a toilet brush; y0: where the tips of the bristles are, flare: how far the lowest ones are pushed out
const brush = (y0, flare) => k => {
  k.rod([0, y0 + 18, 0], [0, y0 + 80, 0], 3.4, 3.8, C.suit, EN).ball([0, y0 + 82, 0], [5.6, 6.4, 5.4], C.suit, en({ k: 3 })).ball([0, y0 + 38, 0], [8, 3.6, 8], C.suit, en({ k: 2 })).ring([0, y0 + 74, 0], 4.2, 1.5, C.pink, en({ rot: [90, 0, 0] }));
  k.ball([0, y0 + 19, 0], [10, 15, 10], C.oat);
  for (let r = 0; r < 8; r++) for (let i = 0; i < 6; i++) { const a = (i + .25 + (r % 2) * .5) / 6 * Math.PI, c = Math.cos(a), q = Math.sin(a), low = r > 5 ? r - 5 : 0, y = y0 + 32 - r * 3.7, w = r === 0 ? 12.6 : 16.4 - low * 1.6 + flare * low * .5, dy = r === 0 ? 2.6 : -.8 - low * 1.5 + flare * low * .15;
    k.rod([c * 7, y, q * 7], [c * w, y + dy, q * w], 2.4, 2.3, (i + r) % 3 ? C.white : C.bone, { k: .5 }); }
};
const warn = k => { k.ball([0, -2.4, 0], [10, 9.6, 6.6], C.red, EN).coil([0, 0, 0], [0, 6, 0], [0, 12.2, 0], 7.4, .9, C.red, en({ k: 3 })).rod([0, 4.6, 6], [0, -2.4, 7.4], 2, 1.6, C.white, EN).ball([0, -7.4, 5.6], [2, 2, 1.8], C.white, EN); };

/* gear. the helmet is a thimble; the shield a clear dome, flattened so its rim stays inside the relief */
const helmet = k => {
  k.ball([0, 0, 0], [17.6, 24, 17], C.chrome, EN).box([0, -30, 0], [40, 30, 40], .5, C.void, { cut: 1, k: .5, mat: 3 }).ring([0, 2.4, 0], 17.6, 2.7, C.chrome, en({ rot: [90, 0, 0], k: 1 })).ring([0, 7.4, 0], 17, 1.1, C.pink, en({ rot: [90, 0, 0], k: .4 }));
  for (const [y, n, o] of [[11.6, 5, 0], [15.6, 4, .5], [19.4, 3, 0]]) for (let i = 0; i < n; i++) { const a = ((i + .5) / n * .84 + .08) * Math.PI, q = Math.sqrt(1 - (y / 24) ** 2) * 17.4; k.ball([Math.cos(a) * q, y, Math.sin(a) * q], 1.7, C.iron, { cut: 1, k: .8, mat: 3 }); }
};
const shield = k => {
  k.ball([0, 0, 0], [46.5, 46.5, 27], C.shell, { mat: 6 });
  k.coil([-36, 6, 15], [-34, 24, 16], [-18, 33, 17], 1.6, 3, C.white, EN).ball([-37, -4, 15], [1.8, 2.6, 1.4], C.white, EN).coil([27, -29, 15], [34, -22, 15], [37.5, -11, 14], .9, 1.5, C.white, EN);
};
// a pipe that comes out of the wall and turns down; the origin is the middle of its mouth
const spout = k => {
  k.disc([0, 33, -16], 27, 5, 3, C.choc, EN); for (let i = 0; i < 6; i++) { const a = i * 1.0472 + .52; k.ball([Math.cos(a) * 22.6, 33 + Math.sin(a) * 22.6, -10.6], [2.6, 2.6, 2], C.caramel, EN); }
  k.coil([0, 33, -18], [0, 35, 4], [0, 2, 4], 18.4, 18.4, [118, 66, 42], EN).box([0, -30, 0], [60, 30, 60], 1, C.void, { cut: 1, k: .6, mat: 3 });
  k.on([0, 4.4, 4], [-14, 0, 0]); k.disc([0, -9, 0], 15.4, 14, 2, C.void, { cut: 1, k: 1.5, rot: [90, 0, 0] }).ring([0, 0, 0], 21, 5, C.suit, en({ rot: [90, 0, 0], k: 1 })); k.on();
};

/* power-ups: glossy little things, about 40 px */
const PU = {
  coffee: k => { k.on([0, 0, 0], [0, 0, -34]); k.ball([0, 0, 0], [14, 19.4, 11], C.bean, EN).coil([1, 19, 7], [-5, 8, 13], [0, 0, 12.4], 1.7, 2.3, C.cocoa, { cut: 1, k: 2.4, mat: 3 }).coil([0, 0, 12.4], [5, -8, 13], [-1, -19, 7], 2.3, 1.7, C.cocoa, { cut: 1, k: 2.4, mat: 3 }); k.on(); },
  nugget: k => {
    for (const [x, y, z, w, h, a, b] of [[-6, -3, 0, 10, 9, 20, 24], [7, -4, 1, 9.6, 8, -28, 14], [0, 6, 0, 9.4, 8.4, 40, -20], [-9, 5, -2, 6.4, 6, 10, 50], [10, 5, -2, 6, 5.4, 60, 20], [1, -8, 4, 8, 5.4, 8, 30]]) k.box([x, y, z], [w, h, 8.4], 3, C.gold, en({ rot: [b, b * .7, a], k: 2.4 }));
    k.ball([13, 13, 9], [1.2, 6.4, 1.2], C.white, EN).ball([13, 13, 9], [6.4, 1.2, 1.2], C.white, en({ k: 1.6 })); },
  chili: k => { k.coil([-9, 10, 0], [-6, -3, 2], [5, -8, 2], 7.4, 6.2, C.red, EN).coil([5, -8, 2], [13, -11, 2], [18, -4, 1], 6.2, 1.2, C.red, en({ k: 2 })); k.ball([-10, 13.4, 0], [8, 4.4, 7.6], C.leaf, en({ rot: [0, 0, 16], k: 1 })).coil([-10.6, 15, 0], [-11, 20, 0], [-5, 20.4, 1], 2.4, 2, C.leaf, en({ k: 2 })); },
  lemon: k => { k.on([0, 0, 0], [-14, 16, 14]);
    k.ball([0, 0, -4], [18.6, 18.6, 13], C.lemon, EN).ball([18.6, 0, -5], [5, 4, 4], C.lemon, en({ k: 5 })).box([0, 0, 24], [40, 40, 20], 1, C.white, { cut: 1, k: 1, mat: 3 }).disc([0, 0, 3.4], 16.6, 1.4, 1, C.white, EN);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .2; k.coil([Math.cos(a) * 4, Math.sin(a) * 4, 4.4], [Math.cos(a) * 7, Math.sin(a) * 7, 4.6], [Math.cos(a) * 11.4, Math.sin(a) * 11.4, 4.2], 1.1, 3.9, C.lemon, EN); } k.on(); },
  gum: k => { k.on([0, 0, 0], [0, 0, 24], .86);
    k.ball([0, 0, 0], [12, 11.4, 11], C.gum, EN); for (const x of [-5.4, .4, 6.2]) k.coil([x - 3, 11, 5], [x + 3.6, 1, 15.4], [x - 1.4, -11, 5], 1, 1, C.pink, { cut: 1, k: 1.4, mat: 3 });
    for (const s of [-1, 1]) { k.ring([s * 11.6, 0, 0], 3.4, 1.8, C.suit, en({ rot: [0, 90, 0], k: 1 })); for (const [y, z] of [[9, 0], [4.4, 5], [0, -3], [-4.4, 5], [-9, 0]]) k.coil([s * 11, 0, 0], [s * 15, y * .4, z * .6], [s * 20, y, z], 1.6, 2.5, C.gum, en({ k: 1.4 })); } k.on(); },
  marshmallow: k => { k.on([0, 0, 0], [32, 0, -14]); k.disc([0, 0, 0], 16.4, 13, 6.4, C.mallow, { rot: [90, 0, 0] }).ball([0, 13.6, 0], [13.4, 2.4, 13.4], [226, 176, 122], { k: 2 }).ball([0, 17.4, 1], [6.4, 2.6, 6.4], [206, 148, 92], { cut: 1, k: 3 }); k.on(); },
  nut: k => { k.on([0, 0, 0], [-24, 26, 12]); k.disc([0, 0, 0], 20.6, 7, 2, C.iron, EN); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; k.box([Math.cos(a) * 37, Math.sin(a) * 37, 0], [20, 30, 20], .5, C.iron, { cut: 1, k: 1, mat: 3, rot: [0, 0, i * 60] }); }
    k.disc([0, 0, 0], 9.4, 20, 1, C.ink, { cut: 1, k: 1.4, mat: 3 }).ring([0, 0, 1], 9.8, 1, C.chrome, EN).ring([0, 0, -4], 9.8, 1, C.iron, EN); k.on(); },
  sprinkles: k => { const cs = [C.pink, C.horn, C.duck, C.white, C.suit, C.beak, C.prune], P = [[-13, -11, 0, 20], [-4, -12, 4, -30], [6, -11.6, 3, 40], [14, -10.6, 0, -12], [-10, -6, 6, 70], [0, -6, 8, 8], [9, -5, 6, -52], [-14, -3, 0, -48], [-5, 0, 5, -20], [4, 1, 7, 62], [12, 0, 1, 22], [-7, 6, 1, 38], [2, 7, 4, -66], [8, 8, 0, -14], [-1, 13, 1, 24]];
    P.forEach(([x, y, z, a], i) => { const c = Math.cos(a * Math.PI / 180) * 4.4, d = Math.sin(a * Math.PI / 180) * 4.4; k.rod([x - c, y - d, z], [x + c, y + d, z], 2.8, 2.8, cs[i * 3 % 7], EN); }); },
  prune: k => { k.on([0, 0, 0], [0, 0, 12]); k.ball([0, 0, 0], [18.6, 14, 12.4], C.prune, EN).ball([12, 3, 0], [8, 9, 10], C.prune, en({ k: 6 }));
    for (const [a, b, c, d, e, f, z] of [[-15, 5, -4, 9, 5, 5, 12], [-17, -1, -6, 3, 3, -2, 14.4], [-12, -8, -2, -3, 8, -8, 12.6], [6, 9, 12, 3, 9, -4, 13], [15, 8, 18, 1, 15, -5, 10]]) k.coil([a, b, z - 3], [c, d, z + 1.6], [e, f, z - 1.6], .9, 1.2, C.plum, { cut: 1, k: 2.4, mat: 3 });
    k.ball([-17.6, 2, 5], [3, 2.6, 3], C.aub, { cut: 1, k: 2, mat: 3 }).coil([-16, 2, 4], [-19, 4, 6], [-20.4, 7.4, 6], 1.5, 1.2, C.wal, EN); k.on(); },
  magnet: k => { k.on([-1, .6, 0], [0, 0, -30], .9); const R = 6; for (const s of [-1, 1]) k.coil([0, -13, 0], [s * 11.6, -13, 0], [s * 11, 0, 0], R, R, C.red, en({ k: 1 })).rod([s * 11, 0, 0], [s * 11, 6, 0], R, R, C.red, en({ k: 1 })).disc([s * 11, 12, 0], R + .5, 5, 1.4, C.white, en({ rot: [90, 0, 0] })); k.on(); }
};

// the way out: the origin is the middle of the mouth, which is tipped toward us
const exit = k => {
  k.on([0, 0, 0], [-32, 0, 0]);
  k.rod([0, -6, 0], [0, 210, 0], 77, 77, C.bone).disc([0, -78, 0], 120, 80, 1, C.bone, { cut: 1, k: 2, rot: [90, 0, 0] });
  k.disc([0, 40, 0], 66, 90, 4, C.void, { cut: 1, k: 3, rot: [90, 0, 0] });
  for (const [y, c] of [[20, C.aub], [48, [48, 22, 47]], [76, C.void]]) k.ring([0, y, 0], 67, 4, c, { rot: [90, 0, 0], k: 3 });
  k.ring([0, 3, 0], 77, 13.5, C.suit, { rot: [90, 0, 0], k: 3 });
  k.on(); k.box([0, 260, 0], [140, 160, 300], 1, C.bone, { cut: 1, k: 1 });
  k.box([0, 100, 40], [92, 7.5, 46], 6.5, C.oat, { rot: [7, 0, 0] });   // tipped a hair: rays that skim a flat top get lost
  for (const x of [-76, -46, 46, 76]) k.ball([x, 95, 86 - Math.abs(x) * .02], [5, 5, 4], C.ink);
  k.coil([0, 55, 89], [0, 62, 87], [0, 74, 82], 4.4, 4.4, C.pink).coil([0, 78, 81], [-6.5, 72, 83], [-13, 66, 83], 4.4, 4, C.pink).coil([0, 78, 81], [6.5, 72, 83], [13, 66, 83], 4.4, 4, C.pink);
};

// a plunger planted as a flag pole, with a toilet roll for a flag
const pole = k => { k.ball([0, 5, 0], [12, 11, 12], C.plum).ring([0, 2.6, 0], 11, 2.6, C.plum, { rot: [90, 0, 0], k: 2 }).coil([0, 12, 0], [0, 15, 0], [0, 18, 0], 5.4, 3.6, C.plum, { k: 4 }).box([0, -20, 0], [30, 20, 30], 1, C.plum, { cut: 1, k: 1 }).rod([0, 16, 0], [0, 66, 0], 2.7, 2.7, C.wal); };
const roll = (k, R) => {
  k.on([0, 52, 0], [30, 0, 0]);
  k.disc([0, 0, 0], R, 12.5, 2.5, C.paper, { rot: [90, 0, 0] }).disc([0, 14, 0], 5.6, 9, 1, C.card, { cut: 1, k: 1, rot: [90, 0, 0] }).ring([0, 12, 0], 5.6, 1.1, C.card, { rot: [90, 0, 0] });
  if (R > 11) k.ring([0, 13, 0], 9.6, .7, C.paper, { cut: 1, k: 1.2, rot: [90, 0, 0] });
  k.rod([0, 0, 0], [0, 17, 0], 2.7, 2.7, C.wal).ball([0, 18.5, 0], 3.8, C.pink); k.on();
};
const flagOff = k => { pole(k); roll(k, 14.5); k.box([6, 45, 13.6], [7, 8.5, 1.1], 1, C.paper, { rot: [0, 16, 0], k: 1 }).ball([7, 35, 14], [9, 3, 6], C.paper, { cut: 1, k: 1 }); };
const flagOn = k => {
  pole(k); roll(k, 10);
  // the sheet: upright strips, each a little higher or lower and turned so the wave catches the light, melted together
  const N = 13, X = i => 4 + i * 4.4, Y = i => 50 + 3.4 * Math.sin(i * .75 + .3) - i * .15, Z = i => 6 + 4.5 * Math.sin(i * .75 + 1.4);
  for (let i = 0; i < N; i += .5) k.box([X(i), Y(i), Z(i)], [2.2, 12, 1.4], 1.1, C.paper, { k: 3, rot: [0, -Math.atan2(Z(i + .5) - Z(i - .5), 4.4) * 57.3, 0] });
  for (const i of [4, 11]) for (let j = -4; j < 5; j++) k.ball([X(i), Y(i) + j * 2.8, Z(i) + 1.6], [.6, .9, 1.2], C.oat, { cut: 1, k: .3 });   // perforations
  const x = X(7.5), y = Y(7.5), z = Z(7.5) + 1.5;                               // the emblem
  k.ball([x, y - 5, z], [7.6, 3.2, 2.6], C.choc).ball([x + .4, y - .6, z + .2], [5.6, 3, 2.6], C.choc, { k: .6 }).ball([x, y + 3.2, z + .3], [3.6, 2.6, 2.4], C.choc, { k: .6 }).coil([x, y + 4, z], [x - .6, y + 7, z], [x + 2, y + 8.4, z], 2, .8, C.choc, { k: 1 });
};
const heart = k => { for (const s of [-1, 1]) k.ball([s * 7.4, 5, 0], [9.2, 9.6, 8.6], C.pink, { k: 1.5, rot: [0, 0, s * -28] }).coil([s * 8.4, 3, 0], [s * 6.4, -5, 0], [0, -13, 0], 7.6, 2.6, C.pink, { k: 5 }); k.ball([0, -1, 0], [9, 8, 8.4], C.pink, { k: 6 }); };

/* ------------------------------------------------------------------ the boss */
/* The monkey, modelled in world px (put at scale PX / 2, so his frames have s = 2); the origin is the middle of his bottom on the floor.
   hip: where the seat is. body: how the trunk is turned (pitch forward, yaw to the right, roll in the picture). Everything else is where it is in the
   picture, x right, y up, z to us; index 0 is the near side (left), the arm that throws. arms: [elbow, hand, which way the fingers point, how];
   legs: [knee, foot, turn of the foot]. */
const FUR = [104, 60, 42], FURD = [58, 31, 26], PUT = [222, 190, 156], PUTL = [238, 214, 184], HOLE = [40, 14, 26];
const MONKEY = {
  sit0: { hip: [-6, 0, 0], body: [2, 28, 0], head: [22, 278, 44], turn: [2, 16, -2], eyes: 'bored', mouth: 'smirk', legs: [[[-150, 118, 70], [-78, 16, 118], [0, -8, 0]], [[165, 100, 40], [118, 16, 74], [0, 34, 0]]], arms: [[[-190, 168, 40], [-122, 118, 104], -84, 'drape', 1], [[178, 170, 0], [130, 108, 76], -92, 'drape', -1]], tail: [[-60, 26, -70], [-170, 0, -60], [-186, 84, -50], [-150, 140, -50], [-116, 104, -50]] },
  sit1: { hip: [-6, 0, 0], body: [7, 28, -1], head: [30, 258, 54], turn: [12, 16, -7], fat: 1.06, eyes: 'shut', mouth: 'pant', legs: [[[-152, 116, 70], [-80, 16, 118], [0, -8, 0]], [[167, 98, 40], [120, 16, 74], [0, 34, 0]]], arms: [[[-200, 150, 40], [-124, 114, 106], -82, 'drape', 1], [[182, 152, 0], [132, 104, 78], -94, 'drape', -1]], tail: [[-60, 26, -70], [-170, -4, -60], [-190, 74, -50], [-156, 126, -50], [-122, 94, -50]] },
  squat: { hip: [-46, 92, 0], body: [38, 62, 0], head: [58, 262, 84], turn: [12, 16, -7], eyes: 'strain', mouth: 'clench', sweat: 1, legs: [[[-150, 142, 90], [-96, 16, 84], [0, -24, 0]], [[166, 140, 40], [104, 16, 40], [0, 46, 0]]], arms: [[[-120, 176, 110], [-84, 120, 140], -76, 'fist'], [[196, 180, 20], [140, 120, 84], -96, 'fist']], tail: [[-70, 116, -60], [-150, 130, -70], [-196, 200, -60], [-150, 270, -60], [-186, 318, -60]] },
  pick: { hip: [-66, 104, 0], body: [72, 58, 0], head: [128, 158, 84], turn: [34, 26, -14], eyes: 'down', mouth: 'smirk', legs: [[[-120, 130, 80], [-92, 16, 50], [0, 4, 0]], [[70, 120, -30], [44, 16, -30], [0, 46, 0]]], arms: [[[-10, 90, 130], [24, 76, 124], -96, 'open'], [[190, 120, -10], [170, 44, 10], -100, 'fist']], tail: [[-110, 180, -40], [-170, 220, -50], [-150, 300, -50], [-84, 318, -50], [-80, 262, -50]] },
  wind: { hip: [-34, 62, 0], body: [-6, 40, 14], head: [-8, 304, 50], turn: [-2, 24, 8], eyes: 'aim', mouth: 'grin', legs: [[[-140, 100, 70], [-104, 16, 60], [0, -14, 0]], [[120, 150, 50], [136, 66, 50], [-14, 46, 14]]], arms: [[[-206, 150, 20], [-222, 280, 30], 122, 'cup'], [[110, 200, 0], [184, 236, 40], 10, 'point']], tail: [[-70, 80, -60], [-150, 30, -70], [-230, 20, -60], [-262, 80, -60], [-222, 110, -60]] },
  throw: { hip: [-26, 66, 0], body: [18, 52, -18], head: [84, 266, 78], turn: [6, 26, -14], eyes: 'mad', mouth: 'yell', legs: [[[-90, 60, 80], [-150, 36, 30], [30, 10, 24]], [[150, 130, 20], [126, 16, 30], [0, 50, 0]]], arms: [[[70, 150, 190], [246, 188, 120], 8, 'splay'], [[-40, 150, -70], [-150, 178, -70], 160, 'splay']], tail: [[-96, 90, -60], [-170, 70, -70], [-224, 110, -60], [-256, 70, -60], [-284, 104, -60]] },
  reach: { hip: [-2, 0, 0], body: [2, 14, -5], head: [44, 276, 50], turn: [4, 4, -13], eyes: 'sly', mouth: 'smirk', legs: [[[-140, 118, 80], [-70, 16, 118], [0, -8, 0]], [[172, 100, 40], [124, 16, 74], [0, 34, 0]]], arms: [[[-262, 190, 0], [-118, 66, -80], -20, 'fist'], [[194, 134, 60], [116, 166, 128], 100, 'point']], tail: [[-60, 26, -90], [-130, -6, -90], [-196, 30, -90], [-232, 90, -90], [-196, 124, -90]] },
  hurt: { hip: [-10, 38, 0], body: [-10, 24, 13], head: [-52, 290, 40], turn: [6, 10, 20], eyes: 'strain', mouth: 'ouch', legs: [[[-120, 130, 80], [-66, 60, 120], [-30, -20, 0]], [[120, 130, 50], [150, 84, 80], [-30, 30, 0]]], arms: [[[-220, 170, 60], [-152, 262, 116], 62, 'splay'], [[150, 200, 60], [40, 262, 128], 122, 'splay']], tail: [[-60, 26, -70], [-170, 0, -60], [-216, 60, -50], [-190, 110, -50], [-230, 150, -50]] },
  roar: { hip: [0, 40, 0], body: [-12, 14, 2], head: [10, 304, 40], turn: [-14, 10, 4], eyes: 'mad', mouth: 'roar', puff: 1, legs: [[[-160, 110, 70], [-112, 16, 80], [0, -24, 0]], [[172, 110, 40], [124, 16, 60], [0, 34, 0]]], arms: [[[-280, 200, 30], [-92, 196, 112], 20, 'fist'], [[284, 200, 10], [106, 200, 100], 160, 'fist']], tail: [[-60, 50, -80], [-150, 30, -80], [-200, 60, -80], [-216, 20, -80], [-170, 14, -80]] },
  jump: { hip: [0, 62, 0], body: [8, 16, -3], head: [18, 272, 76], turn: [10, 12, -4], eyes: 'mad', mouth: 'grin', legs: [[[-150, 150, 80], [-146, 44, 90], [-30, -20, -30]], [[160, 150, 60], [160, 54, 70], [-30, 30, 30]]], arms: [[[-150, 220, 20], [-176, 344, 40], 104, 'splay'], [[160, 220, 10], [194, 344, 30], 74, 'splay']], tail: [[-60, 70, -80], [-110, 20, -80], [-70, -10, -80], [-20, 10, -80], [0, 40, -80]] },
  out: { hip: [96, 122, 0], body: [0, 58, 90], head: [-138, 116, 62], turn: [0, 26, 74], eyes: 'gone', mouth: 'tongue', bare: 1, legs: [[[120, 150, 90], [176, 76, 116], [-30, 40, -20]], [[150, 190, 0], [206, 156, 20], [-40, 60, -10]]], arms: [[[-80, 56, 130], [-20, 46, 150], -6, 'splay'], [[-90, 190, -10], [-160, 196, 10], 200, 'rest']], tail: [[60, 70, -60], [200, 20, -60], [250, 20, -50], [262, 60, -50], [230, 60, -50]] },
  walk0: { hip: [-84, 116, 0], body: [58, 62, 0], head: [128, 226, 92], turn: [6, 36, -5], eyes: 'aim', mouth: 'smirk', legs: [[[-110, 120, 70], [-150, 26, 60], [26, 10, 10]], [[40, 130, -20], [4, 16, -20], [0, 56, 0]]], arms: [[[60, 130, 170], [122, 42, 132], -84, 'fist'], [[120, 130, -20], [46, 42, -10], -104, 'fist']], tail: [[-126, 190, -40], [-186, 220, -50], [-180, 300, -50], [-120, 330, -50], [-100, 280, -50]] },
  walk1: { hip: [-84, 122, 0], body: [54, 62, 0], head: [122, 236, 92], turn: [2, 36, 3], eyes: 'aim', mouth: 'smirk', legs: [[[0, 130, 90], [-34, 16, 80], [0, 34, 0]], [[-60, 120, -30], [-116, 28, -30], [26, 40, 10]]], arms: [[[-30, 130, 150], [6, 42, 130], -100, 'fist'], [[170, 150, 10], [186, 48, 20], -80, 'fist']], tail: [[-126, 196, -40], [-190, 210, -50], [-214, 280, -50], [-170, 336, -50], [-130, 300, -50]] },
  eat0: { hip: [-6, 0, 0], body: [4, 20, 0], head: [16, 262, 52], turn: [-4, 12, 4], eyes: 'yum', mouth: 'stuff', fat: 1.04, legs: [[[-150, 118, 70], [-86, 16, 118], [0, -14, 0]], [[165, 100, 40], [118, 16, 74], [0, 34, 0]]], arms: [[[-196, 150, 60], [-46, 194, 152], 32, 'hold', 1], [[208, 150, 40], [84, 194, 146], 148, 'hold', -1]], tail: [[-60, 26, -70], [-170, 0, -60], [-186, 84, -50], [-150, 140, -50], [-116, 104, -50]] },
  eat1: { hip: [-6, 0, 0], body: [7, 20, -1], head: [20, 254, 56], turn: [8, 14, -5], eyes: 'yum', mouth: 'chew', fat: 1.08, legs: [[[-150, 118, 70], [-86, 16, 118], [0, -14, 0]], [[165, 100, 40], [118, 16, 74], [0, 34, 0]]], arms: [[[-206, 120, 60], [-44, 136, 156], 16, 'hold', 1], [[216, 120, 40], [88, 136, 150], 164, 'hold', -1]], tail: [[-60, 26, -70], [-170, 0, -60], [-190, 74, -50], [-156, 126, -50], [-122, 94, -50]] },
  pound0: { hip: [-6, 74, 0], body: [-8, 20, 2], head: [6, 274, 56], turn: [6, 14, -3], eyes: 'mad', mouth: 'yell', puff: 1, legs: [[[-150, 130, 70], [-104, 16, 70], [0, -24, 0]], [[164, 126, 40], [116, 16, 50], [0, 40, 0]]], arms: [[[-224, 330, 20], [-62, 430, 50], 78, 'fist'], [[232, 330, 0], [76, 430, 40], 102, 'fist']], tail: [[-60, 90, -80], [-150, 60, -80], [-210, 90, -80], [-226, 150, -80], [-190, 170, -80]] },
  pound1: { hip: [-70, 112, 0], body: [54, 44, -4], head: [66, 206, 100], turn: [12, 20, -10], eyes: 'mad', mouth: 'yell', bang: 1, legs: [[[-150, 130, 70], [-150, 16, 50], [0, -10, 0]], [[60, 130, -50], [26, 16, -60], [0, 46, 0]]], arms: [[[-60, 120, 190], [58, 42, 170], -80, 'fist'], [[262, 160, 50], [150, 42, 130], -104, 'fist']], tail: [[-120, 190, -40], [-190, 230, -50], [-200, 310, -50], [-150, 350, -50], [-120, 310, -50]] },
  moon: { hip: [54, 118, 0], body: [66, -128, 0], head: [-108, 176, 70], turn: [4, 30, 14], eyes: 'aim', mouth: 'grin', legs: [[[130, 110, -40], [122, 16, -30], [0, 150, 0]], [[-20, 120, 70], [18, 16, 60], [0, -150, 0]]], arms: [[[-60, 100, -60], [-40, 60, -50], -80, 'fist'], [[-120, 120, 90], [-66, 60, 90], -80, 'fist']], tail: [[60, 206, -20], [40, 290, -30], [96, 340, -30], [150, 310, -30], [130, 262, -30]] }
};
const along = (r, v, p) => { const R = turn(r); return [0, 1, 2].map(i => p[i] + R[i * 3] * v[0] + R[i * 3 + 1] * v[1] + R[i * 3 + 2] * v[2]); };
// something lying on a slope: rolled in its own plane first, then tipped and turned
const tilt = (y, x, z) => { const D = 180 / Math.PI, A = turn([x, y, 0]), B = turn([0, 0, z]), m = (r, c) => A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]; return [Math.atan2(m(2, 1), m(2, 2)) * D, -Math.asin(m(2, 0)) * D, Math.atan2(m(1, 0), m(0, 0)) * D]; };
const monkey = p => k => {
  const at = v => along(p.body, v, p.hip), F = p.fat || 1, tuft = (a, b, c, r, col) => k.coil(a, b, c, r, 1.5, col || FUR, { k: 5 });
  // tail, behind everything
  k.rope(p.tail, 12, FUR); { const [a, b] = p.tail.slice(-2); k.ball(b, [17, 17, 14], FURD, { k: 5 }); const d = [b[0] - a[0], b[1] - a[1]], n = Math.hypot(...d); for (const t of [-.5, 0, .5]) { const c = Math.cos(t), s = Math.sin(t), x = (d[0] * c - d[1] * s) / n, y = (d[0] * s + d[1] * c) / n; k.coil(b, [b[0] + x * 14, b[1] + y * 14, b[2]], [b[0] + x * 29, b[1] + y * 29, b[2]], 9, 2, FURD, { k: 4 }); } }
  // trunk
  k.on(p.hip, p.body);
  k.ball([0, 84, -4], [98 * F, 84, 82], FUR, { k: 6 }).ball([0, 168, -2], [80, p.puff ? 74 : 66, p.puff ? 72 : 62], FUR, { k: 34 });
  k.ball([0, 86, 42 * F], [70 * F, 66, 50], PUT, { k: 5 }).ball([0, 158, 34], [48, 48, p.puff ? 50 : 38], PUT, { k: 24 }).ball([0, 62, 92 * F], [5, 6, 6], PUT, { cut: 1, k: 5 });
  for (const s of [-1, 1]) k.ball([s * 36, 42, -68], [46, 44, 44], C.pink, en({ k: 3 }));                                   // of course
  k.ball([0, 40, -112], [3, 36, 24], C.plum, { cut: 1, k: 6 });
  for (const s of [-1, 1]) { tuft([s * 62, 206, 6], [s * 84, 216, 6], [s * 104, 204, 6], 17); tuft([s * 74, 184, 10], [s * 92, 188, 12], [s * 108, 174, 10], 14); tuft([s * 84, 120, 18], [s * 98, 116, 20], [s * 106, 100, 20], 13); }
  for (const [x, y] of [[-16, 196], [2, 200], [19, 195], [-8, 180], [11, 181]]) tuft([x, y, 58], [x * 1.1, y - 6, 78], [x * 1.3, y - 24, 82], 9, FURD);   // a hairy chest
  for (const [x, y, z, r] of [[-77, 111, 41, 17], [-64, 128, 43, 11]]) k.ball([x * F, y, z], [r, r, 7], C.rose, { k: 2, rot: [0, -49, 0] });       // the mange, and what he did about it
  for (const q of [-45, 45]) k.box([-80 * F, 112, 46], [23, 7, 3.4], 3, C.bone, { rot: tilt(-49, -14, q) }); k.box([-80 * F, 112, 46.6], [7, 7, 4], 2, C.oat, { rot: tilt(-49, -14, 45) });
  k.on();
  // legs
  p.legs.forEach(([kn, f, r], i) => { const s = i ? 1 : -1; k.coil(at([s * 52, 48, 14]), kn, [f[0], f[1] + 16, f[2] - 16], 44, 21, FUR, { k: 12 });
    k.on(f, r); k.ball([0, 4, 4], [26, 17, 34], PUT, { k: 7 }).ball([0, 2, 20], [30, 15, 20], PUT, { k: 8 }); for (let j = -1.5; j < 2; j++) k.coil([j * 14, 2, 30], [j * 16, 6, 44], [j * 17, 0, 52 - Math.abs(j) * 4], 10, 8.6, PUTL, { k: 3 }); k.coil([s * 20, 2, 6], [s * 40, 6, 12], [s * 46, 0, 26], 11, 9, PUTL, { k: 4 }); k.on(); });
  // arms: long ones
  p.arms.forEach(([el, h, a, how, th], i) => { const sh = at([(i ? 66 : -66), 190, 0]), s = th || (i ? 1 : -1); /* the side the thumb is on */ k.coil(sh, el, h, 33, 19, FUR, { k: 12 }); const m = [0, 1, 2].map(j => sh[j] * .25 + el[j] * .5 + h[j] * .25), o = [m[0] - (sh[0] + h[0]) / 2, m[1] - (sh[1] + h[1]) / 2], n = Math.hypot(...o) || 1;
    for (const q of [-1, 1]) k.coil([m[0] + q * o[1] / n * 12, m[1] - q * o[0] / n * 12, m[2]], [m[0] + o[0] / n * 28, m[1] + o[1] / n * 28 - 4, m[2]], [m[0] + o[0] / n * 40 + q * o[1] / n * 12, m[1] + o[1] / n * 40 - q * o[0] / n * 12 - 8, m[2]], 14, 1.5, FUR, { k: 6 });
    k.on(h, [0, 0, a]); k.ball([-12, 0, 0], [20, 22, 19], FUR, { k: 5 });
    if (how === 'fist') { k.ball([12, 0, 2], [25, 25, 23], PUT, { k: 5 }); for (let j = -1.5; j < 2; j++) k.coil([26, j * 12, 6], [40, j * 12, 16], [22, j * 11, 25], 8.4, 8, PUTL, { k: 1.5 }); k.coil([8, s * -14, 18], [18, s * -6, 32], [30, s * 4, 28], 8.4, 7.4, PUTL, { k: 1 }); }
    else if (how === 'cup') { k.ball([10, 0, -10], [22, 27, 17], PUT, { k: 6 }); for (let j = -1.5; j < 2; j++) k.coil([20, j * 13, -14], [44, j * 25, -18], [60, j * 18, 2], 9, 7.4, PUTL, { k: 3 }); k.coil([6, -18, 0], [20, -40, 6], [44, -38, 14], 9.4, 7.6, PUTL, { k: 3 }); }
    else if (how === 'drape' || how === 'hold') {           // laid over a knee, or closed around something: the fingers follow the round of it
      k.ball([10, 0, 4], [24, 24, 15], PUT, { k: 6 }); for (let j = -1.5; j < 2; j++) { const L = 1 - Math.abs(j) * .08, y = j * 11.5; k.coil([22, y, 8], [40 * L, y * 1.14, 20], how === 'drape' ? [58 * L, y * 1.1, 2] : [52 * L, y * 1.05, 26], 9.2, 8, PUTL, { k: 2 }); }
      k.coil([2, s * 16, 6], [12, s * 34, 12], [32, s * 37, 14], 9.6, 8, PUTL, { k: 3 }); }
    else { const sp = { rest: .16, open: .2, splay: .36, point: .2 }[how], len = how === 'splay' ? 46 : 36; k.ball([12, 0, 0], [24, 24, 15], PUT, { k: 6 });
      for (let j = -1.5; j < 2; j++) { const u = j * sp, c = Math.cos(u), d = Math.sin(u), L = len - Math.abs(j) * 4, y = j * 11; if (how === 'point' && j !== .5) k.coil([26, y, 4], [44, y, 14], [24, y, 20], 8.6, 8, PUTL, { k: 1.5 }); else { const e = how === 'point' ? 52 : L; k.coil([22, y, 0], [22 + c * e * .5, y + d * e * .5, how === 'splay' ? -4 : 6], [22 + c * e, y + d * e, how === 'splay' ? 4 : 0], 9.4, 8.2, PUTL, { k: 2.5 }); } }
      k.coil([4, s * 18, 4], [14, s * 36, 8], [30, s * 42, 8], 9.6, 8, PUTL, { k: 3 }); }
    k.on(); });
  skull(k, p);
  if (p.eyes === 'yum') { const y = p.slice != null ? p.slice : p.mouth === 'stuff' ? 190 : 140;                                 // a good thick slice of melon, and what misses his mouth
    k.on([20, y, 158], [-14, 8, p.mouth === 'stuff' ? 4 : -6]); k.disc([0, 0, 0], 48, 9, 5, C.leaf, EN).disc([0, 0, 2], 42, 10, 3, C.white, EN).disc([0, 0, 4], 38, 10, 3, C.red, EN); for (const [a, b] of [[-20, -8], [-6, -20], [10, -10], [22, -14], [0, -2], [-24, 8], [24, 6]]) k.ball([a, b, 14], [2.6, 4, 2], C.ink, EN);
    for (const [a, b, r] of p.mouth === 'stuff' ? [[-14, 44, 22], [18, 46, 20]] : [[-30, 40, 24], [4, 38, 27], [34, 38, 22]]) k.ball([a, b, 6], [r, r, 40], C.red, en({ cut: 1, k: 2 }));
    k.on(); for (const [a, b, r, c] of p.mouth === 'stuff' ? [[-86, 236, 6, C.red], [-108, 204, 4, C.leaf], [118, 246, 5, C.red], [140, 214, 4, C.ink], [-70, 170, 4, C.ink]] : [[-90, 214, 5, C.red], [124, 206, 6, C.red], [-112, 180, 4, C.ink], [146, 176, 4, C.leaf]]) k.ball([a, b, 120], r, c, EN); }
  if (p.bang) for (const [x, y, a, q] of [[6, 40, 62, 1], [-14, 14, 84, .8], [210, 40, -58, 1], [228, 14, -82, .8]]) { const c = -Math.sin(a * .01745), d = Math.cos(a * .01745); k.coil([x, y, 170], [x + c * 14, y + d * 14, 170], [x + c * 34 * q, y + d * 34 * q, 170], 3, 8 * q, C.oat, { k: 1 }); }      // the floor gives
  if (p.sweat) for (const [x, y, a, q] of [[-92, 366, 40, 1.2], [-128, 322, 66, 1], [160, 344, -46, 1.2], [178, 300, -72, .9]]) { const c = -Math.sin(a * .01745), d = Math.cos(a * .01745); k.coil([x, y, 40], [x + c * 12, y + d * 12, 40], [x + c * 30 * q, y + d * 30 * q, 40], 12 * q, 2, C.sweat, EN); }
};
const skull = (k, p, size) => {
  const tuft = (a, b, c, r, col) => k.coil(a, b, c, r, 1.5, col || FUR, { k: 5 });
  k.on(p.head, p.turn, size);
  const open = p.mouth === 'roar' || p.mouth === 'yell', shut = p.eyes === 'shut';
  k.ball([0, 10, -10], [82, 72, 70], FUR);
  for (const s of [-1, 1]) { k.ball([s * 90, 4, -14], [34, 37, 13], FUR, { k: 5, rot: [0, s * 18, 0] }).ball([s * 91, 2, -4], [22, 25, 9], C.rose, { k: 2, rot: [0, s * 18, 0] });
    tuft([s * 66, -28, 4], [s * 88, -40, 8], [s * 98, -58, 8], 18); tuft([s * 58, -46, 6], [s * 72, -62, 8], [s * 76, -80, 8], 15); }
  k.box([-118, 24, -10], [12, 9, 30], 1, FUR, { cut: 1, k: 3, rot: [0, 0, -30] });                                           // someone bit it
  for (const [x, y, a, b] of [[-30, 74, -46, 100], [-12, 78, -18, 112], [6, 80, 8, 104], [-44, 64, -66, 82]]) tuft([x, y, 0], [(x + a) / 2, b - 6, 4], [a, b, 4], 14);
  for (const s of [-1, 1]) k.ball([s * 28, 18, 30], [38, 40, 36], PUT, { k: 5 });
  k.ball([0, -30, 40], [58, 38, 40], PUTL, { k: 7 }); if (open) k.ball([0, -58, 34], [48, 38, 38], PUTL, { k: 8 });
  k.ball([0, -8, 80], [15, 9, 8], C.choc, en({ k: 1 })); for (const s of [-1, 1]) k.ball([s * 6, -10, 88], [3.4, 2.6, 4], C.ink, { cut: 1, k: 1, mat: 3 });
  // eyes, one bigger than the other
  const EY = [[-27, 24, 60, 22], [27, 23, 60, 19]], cross = (x, y, z, q) => k.rod([x - q, y + q, z], [x + q, y - q, z], 4.4, 4.4, C.ink).rod([x + q, y + q, z], [x - q, y - q, z], 4.4, 4.4, C.ink);
  if (p.eyes === 'strain') for (const s of [-1, 1]) k.coil([s * 48, 40, 54], [s * 28, 32, 68], [s * 12, 22, 70], 5.6, 5.6, C.ink).coil([s * 48, 8, 58], [s * 28, 14, 68], [s * 12, 22, 70], 5.6, 5.6, C.ink);
  else if (p.eyes === 'gone') for (const s of [-1, 1]) cross(s * 28, 22, 68, 13);
  else if (p.eyes === 'yum') for (const s of [-1, 1]) k.coil([s * 45, 16, 56], [s * 28, 38, 74], [s * 11, 16, 68], 5.4, 5.4, C.ink);
  else if (shut) for (const s of [-1, 1]) k.coil([s * 46, 22, 56], [s * 28, 6, 74], [s * 11, 20, 68], 5, 5, C.ink);
  else { const [dx, dy] = { bored: [6, -7], down: [5, -11], aim: [10, 0], mad: [5, -2], sly: [12, -5] }[p.eyes], q = p.eyes === 'mad' ? .34 : .46;
    EY.forEach(([x, y, z, r], i) => { const lid = { bored: .62, sly: .78, down: .7, aim: i ? .8 : 0, mad: 0 }[p.eyes], X = x + dx * r / 20, Y = y + dy * r / 20;
      k.ball([x, y, z], [r, r, r * .7], C.white, EN).ball([X, Y, z + r * .42], [r * q, r * q * 1.06, r * .36], C.ink, EN).ball([X - r * .16, Y + r * .2 - (lid ? r * .3 : 0), z + r * .76], r * .13, C.white, EN);
      if (lid) k.ball([x, y + r * lid, z], [r + 3.5, r * .82, r * 1.02 + 3], PUT, { k: .5 }); }); }
  { const [o, m] = { strain: [44, 34], gone: [50, 56], shut: [44, 46], yum: [58, 64], bored: [50, 54], down: [50, 50], aim: [58, 40], mad: [64, 36], sly: [54, 48] }[p.eyes], one = p.eyes === 'sly' || p.eyes === 'aim' ? 14 : 0;     // the eyebrow
    k.coil([-52, o - 2, 52], [-28, o + 6 - one * .5, 78], [0, m, 72], 7.6, 8.4, FURD).coil([0, m, 72], [28, o + 6 + one, 78], [52, o - 2 + one, 52], 8.4, 7.6, FURD, { k: 2 }); }
  const teeth = (y, h, w, z, n) => { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * w * 2; k.box([x, y - Math.abs(x) * .02, z - x * x * .008], [w - .9, h, 5], 2.4, C.white, en({ rot: [0, x * .9, 0] })); } };
  if (p.mouth === 'smirk') k.coil([-26, -42, 72], [8, -58, 88], [42, -26, 66], 4, 4, C.ink).coil([38, -34, 68], [44, -26, 66], [48, -18, 58], 3.4, 3, C.ink, { k: 2 });
  else if (p.mouth === 'clench') { for (const s of [-1, 1]) k.ball([s * 50, -26, 42], [32, 30, 30], C.flush, { k: 7 }); k.box([0, -44, 66], [34, 16, 14], 11, C.ink); teeth(-37, 6, 7, 80, 4); teeth(-51, 6, 7, 80, 4); }
  else if (p.mouth === 'grin') { k.coil([-44, -26, 62], [0, -66, 84], [46, -22, 60], 12, 12, C.ink, { k: 1 }); for (let i = 0; i < 7; i++) { const t = (i + .6) / 7.2, x = -44 * (1 - t) ** 2 + 46 * t * t, y = -26 * (1 - t) ** 2 - 132 * t * (1 - t) - 22 * t * t, z = 62 * (1 - t) ** 2 + 168 * t * (1 - t) + 60 * t * t; k.box([x, y, z + 8], [5.2, 8, 5], 2.2, C.white, en({ rot: [0, x * .8, (t - .5) * 60] })); } }
  else if (open) { const w = p.mouth === 'roar' ? 42 : 36; k.ball([0, -54, 80], [w, 36, 36], HOLE, { cut: 1, k: 4 }).ball([0, -56, 40], [w - 3, 33, 16], HOLE).ball([0, -76, 56], [w * .6, 13, 18], C.rose, { k: 2 }); teeth(-27, 7, 7.4, 74, 4); teeth(-82, 5.6, 7, 66, 4); for (const s of [-1, 1]) k.coil([s * w * .82, -28, 60], [s * w * .82, -40, 66], [s * w * .74, -52, 66], 7.4, 1.6, C.white, EN).coil([s * w * .72, -80, 56], [s * w * .74, -70, 60], [s * w * .7, -60, 62], 6.4, 1.6, C.white, EN); }
  else if (p.mouth === 'stuff' || p.mouth === 'chew') { const q = p.mouth === 'chew' ? 1 : .86; for (const s of [-1, 1]) k.ball([s * 52 * q, -36, 42], [42 * q, 38 * q, 36], PUTL, { k: 9 }).ball([s * 66 * q, -30, 66 * q], [15, 12, 8], C.flush, { k: 5 });
    if (q < 1) k.ball([2, -50, 74], [26, 16, 12], C.ink).ball([2, -58, 80], [20, 11, 10], C.red, EN); else k.coil([-14, -46, 78], [2, -36, 88], [18, -46, 78], 4.6, 4.6, C.ink).ball([26, -56, 74], [5, 4, 3], C.red, EN); }
  else if (p.mouth === 'ouch') { k.ball([0, -44, 70], [32, 20, 16], C.ink); teeth(-34, 6, 7, 84, 4); k.ball([2, -54, 78], [16, 7, 8], C.rose); }
  else { const L = p.mouth === 'tongue'; k.ball([4, -44, 70], [24, L ? 15 : 13, 15], C.ink).coil([8, -46, 80], [14, -58, 96], [L ? 30 : 14, L ? -88 : -76, 84], 11, L ? 14 : 12, C.gum, en({ k: 1 })).coil([10, -54, 94], [15, -62, 104], [L ? 26 : 14, L ? -80 : -72, 98], 1.2, 1.2, C.pink, { cut: 1, k: 3, mat: 3 }); }
  // the fez
  const fez = (x, y, z, a) => { const c = Math.cos(a * .01745), d = -Math.sin(a * .01745), q = d < 0 ? -1 : 1, u = x + d * 28, v = y + c * 28; k.disc([x, y, z], 34, 13, 4, C.plum, { rot: [90, 0, a], k: 1 }).disc([x + d * 15, y + c * 15, z], 29, 13, 4, C.plum, { rot: [90, 0, a], k: 8 });
    k.ball([u, v + 2, z], [6, 5, 6], C.gold, EN).coil([u, v + 3, z], [u + q * 26, v + 6, z + 14], [u + q * 36, v - 18, z + 18], 2.6, 2.6, C.gold, EN).ball([u + q * 36, v - 21, z + 18], [6, 6, 6], C.gold, EN).coil([u + q * 36, v - 22, z + 18], [u + q * 37, v - 30, z + 18], [u + q * 37, v - 40, z + 18], 5.4, 8, C.gold, { k: 2 }); };
  if (!p.bare) fez(24, 84, -4, -17);
  k.on();
  if (p.bare) fez(-232, 42, 60, 24);
};
// rolled up: the origin is the middle of the ball
const curled = k => {
  k.ball([0, 0, -10], [142, 140, 92], FUR, { k: 6 });
  for (let i = 0; i < 9; i++) { const a = (62 + i * 17) * .01745, c = Math.cos(a), s = Math.sin(a); k.coil([c * 126, s * 126, -6], [c * 146, s * 146, -4], [c * 150 - s * 22, s * 150 + c * 22, -4], 19, 2, i % 2 ? FUR : FURD, { k: 7 }); }      // hackles, swept back
  for (const [x, y, z] of [[-94, -74, 24], [-34, -112, 26]]) k.ball([x, y, z], [50, 48, 46], C.pink, en({ k: 3 })); k.coil([-96, -132, 60], [-66, -92, 84], [-34, -58, 70], 3, 3, C.plum, { cut: 1, k: 6 });
  k.rope([[-120, -20, 40], [-128, 40, 70], [-80, 84, 84], [-30, 88, 90], [-10, 60, 96]], 12, FUR).ball([-6, 56, 96], [17, 17, 14], FURD, { k: 5 });
  skull(k, { head: [44, 14, 72], turn: [4, -8, -24], eyes: 'strain', mouth: 'grin' }, .84);
  k.coil([-70, -24, 50], [-10, -78, 110], [66, -92, 96], 27, 19, FUR, { k: 8 }).coil([118, 40, 40], [150, -40, 80], [96, -96, 96], 27, 19, FUR, { k: 8 });      // knees and arms, all in one parcel
  for (const [x, y, a] of [[72, -92, 10], [104, -84, 196]]) { k.on([x, y, 108], [0, 0, a]); k.ball([4, 0, 0], [22, 22, 17], PUT, { k: 4 }); for (let j = -1.5; j < 2; j++) k.coil([14, j * 11, 6], [32, j * 11, 12], [36, j * 10, 6], 8.6, 7.6, PUTL, { k: 1.5 }); k.on(); }
};
// where the hand that throws and the behind are, from the anchor, in world px, y down
const grip = p => { const [, h, a, how] = p.arms[0], d = how === 'cup' ? 40 : how === 'fist' ? 14 : 34; return [Math.round(h[0] + Math.cos(a * .01745) * d), Math.round(-h[1] - Math.sin(a * .01745) * d)]; };
const rear = p => { const v = along(p.body, [0, 34, -100], p.hip); return [Math.round(v[0]), Math.round(-v[1])]; };

/* what he throws, and what you may throw back: about 52 px, turning around their middles */
const DUNG = [60, 31, 22];
const TOSS = {
  dung: k => { k.ball([0, -3, 0], [21, 19, 19], DUNG, EN); for (const [x, y, z, r] of [[-13, 9, 6, 11.5], [6, 13, 5, 12.5], [15, 1, 8, 11], [-15, -8, 8, 11], [3, -13, 10, 12], [-2, 2, 15, 9.5], [16, -12, 0, 8.6]]) k.ball([x, y, z], [r, r * .9, r], DUNG, en({ k: 2.2 }));
    k.coil([-19, 4, 9], [-12, 12, 18], [-2, 16, 13], 3.4, 2.4, [86, 47, 30], en({ k: 1.5 })).coil([6, 3, 21], [15, -3, 20], [13, -14, 14], 3, 2.2, [86, 47, 30], en({ k: 1.5 })); k.ball([12, 17, 14], [3.4, 2.4, 2], C.lemon, en({ k: .6 })).ball([-4, -13, 20.6], [2.6, 3.4, 2], C.lemon, en({ k: .6 })); },   // he has been at the sweetcorn
  suds: k => { k.ball([0, 0, -4], 18, C.foam, EN); for (let i = 0; i < 26; i++) { const a = i * 2.39996, u = 1 - (i + .5) / 26, q = Math.sqrt(1 - u * u), r = 4.6 + 3.2 * Math.abs(Math.sin(i * 4.1)); k.ball([Math.cos(a) * q * 18, Math.sin(a) * q * 18, u * 17], r, i % 7 === 3 ? C.soapL : i % 5 === 2 ? C.shell : C.foam, en({ k: .7 })); }
    k.ball([12, 13, 12], [7.6, 7.6, 7], C.film, { mat: 5 }).ball([-14, -10, 14], [6, 6, 6], C.film, { mat: 5 }); },
  'toss.banana': k => { k.on([0, -5, 0], [0, 0, 14]); k.coil([-21, 9, 0], [-14, -17, 3], [6, -8, 3], 5, 9, C.duck, EN).coil([6, -8, 3], [18, -2, 3], [21, 15, 0], 9, 4.4, C.duck, en({ k: 2 })); k.coil([-18, 6, 6], [-10, -10, 12], [6, -4, 12], .8, 1, C.beak, { cut: 1, k: 1.6, mat: 3 }).coil([6, -4, 12], [15, 1, 11], [18, 13, 5], 1, .8, C.beak, { cut: 1, k: 1.6, mat: 3 });
    k.rod([21, 14, 0], [22, 22, 0], 3.6, 3, C.leaf, en({ k: 2 })).ball([22, 23.6, 0], [3.8, 2.4, 3.6], C.cocoa).ball([-21.6, 11.6, 0], [4.2, 3.6, 4], C.cocoa); for (const [x, y, z] of [[-12, -5, 10.5], [-3, -12, 10], [9, -9, 11]]) k.ball([x, y, z], [2.2, 1.3, 1.6], C.wal); k.on(); },
  'toss.coconut': k => { k.on([0, 0, 0], [-30, 24, 0]);                                                                         // half of one: the whole thing looks like a bowling ball
    k.ball([0, 0, -6], [24.4, 24, 25], C.wal, { k: 1 }); for (const [x, y, c, d] of [[-14, 18, -20, 25], [-5, 22, -8, 29], [6, 22, 8, 28], [22, 6, 29, 9], [-22, -8, -28, -12], [-6, -22, -9, -28], [10, -21, 14, -26]]) k.coil([x, y, -6], [(x + c) / 2, (y + d) / 2, -4], [c, d, -10], 4, .8, C.wal, { k: 3 });
    k.box([0, 0, 25], [40, 40, 20], 1, C.wal, { cut: 1, k: 1.4 }).disc([0, 0, 4.4], 19.6, 2, 1.4, C.mallow, EN).ball([0, 0, 7], [14, 14, 13], C.white, { cut: 1, k: 2.4, mat: 3 }).ball([0, -1, -4], [11, 10, 2.6], C.shell, EN); k.on(); },
  'toss.boot': k => { k.on([1, 0, 0], [0, 14, 0]); k.coil([-10, 20, 0], [-9, 0, 0], [-8, -10, 0], 11, 12, C.prune).coil([-8, -10, 0], [4, -10, 0], [14, -13, 0], 12, 9.6, C.prune, { k: 4 }); k.box([-10, 30, 0], [22, 7.4, 22], 1, HOLE, { cut: 1, k: .6 }).ring([-10, 22, 0], 11.4, 2.6, C.gum, { rot: [90, 0, 0], k: .6 });
    k.box([0, -40, 0], [40, 20, 40], 1, C.prune, { cut: 1, k: .6 }).box([2, -20, 0], [22.4, 3.2, 11], 2.6, C.oat).box([-14, -24.4, 0], [6.6, 3, 10], 1.6, C.oat, { k: .6 }); for (let i = 0; i < 4; i++) { const y = 13 - i * 6.4, x = i > 2 ? 2 : -3 + i * 1.4; k.rod([x - 6, y + 1.6, 12 - i * .2], [x + 5, y - 1.6, 9.4], 1.4, 1.4, C.lemon, EN); }
    k.ball([18, -10, 7], [4.6, 4, 4], HOLE, { cut: 1, k: 1 }).ball([18.4, -10.6, 3.6], [4, 3.4, 4], C.faceL, EN); k.on(); },                                                                          // a toe
  'toss.fish': k => { k.on([0, -1, 0], [0, 0, 0], .92); k.ball([3, 0, 0], [22, 13.6, 10], C.suit, EN).coil([-10, 0, 0], [-17, 0, 0], [-19, 0, 0], 8, 4, C.suit, en({ k: 5 })).ball([5, -5, 3], [16, 7, 8.4], C.shell, en({ k: 3 })); for (const s of [-1, 1]) k.coil([-18, 0, 0], [-22, s * 5, 0], [-26, s * 13, 0], 3.6, 5, C.horn, en({ k: 2 }));
    k.coil([-4, 12, 0], [4, 19, 0], [11, 12, 0], 4, 3, C.horn, en({ k: 2 })).coil([-1, -3, 10], [-6, -6, 14], [-10, -4, 12], 4, 2.2, C.horn, en({ k: .8 })); for (const [x, y] of [[-6, 5], [0, 7], [-1, 1.6], [-10, 1]]) k.ring([x, y, 9 - Math.abs(x) * .16], 3.2, .7, C.tealD, { cut: 1, k: .8, mat: 3 });
    eye(k, 14, 4, 7.6, 5.2, .6, .4); k.ball([24.4, -3, 1], [4, 5, 5], C.gum, en({ k: 1 })).ball([27.4, -3, 1], [2.4, 2.4, 2.6], C.ink); k.on(); },
  'toss.pie': k => { k.on([0, 0, 0], [34, 0, 0]); k.disc([0, -7, 0], 22, 6, 3, C.chrome, en({ rot: [90, 0, 0] })).disc([0, -1.4, 0], 25.4, 2.6, 2, C.caramel, { rot: [90, 0, 0], k: 1 }); for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7; k.ball([Math.cos(a) * 24, .6, Math.sin(a) * 24], [4.4, 3.8, 4.4], C.caramel, { k: 1.4 }); }
    k.ball([0, 1, 0], [20.6, 7, 20.6], C.mallow, EN); for (let i = 0; i < 7; i++) { const a = i * Math.PI / 3.5; k.ball([Math.cos(a) * 14, 6, Math.sin(a) * 14], [6.6, 5.4, 6.6], C.mallow, en({ k: 1.6 })); } k.ball([0, 9, 0], [9.4, 7, 9.4], C.mallow, en({ k: 2 })).ball([0, 17, 0], [5.8, 5.8, 5.8], C.red, EN).coil([0, 21, 0], [1, 26, 0], [6, 29, 0], 1.1, .9, C.leaf, EN); k.on(); }
};
// a thrown thing bursting: a ring of foam and drops, then the drops alone
const burst = late => k => {
  const N = late ? 11 : 9; for (let i = 0; i < N; i++) { const a = i / N * 6.283 + .3, c = Math.cos(a), s = Math.sin(a), w = Math.sin(i * 4.7), r0 = late ? 23 + 3 * w : 20, r1 = late ? 30 + 3 * w : 32 + 2 * w;
    k.coil([c * r0, s * r0, 0], [c * (r0 + r1) / 2, s * (r0 + r1) / 2, 0], [c * r1, s * r1, 0], late ? .8 : 1.4, late ? 2.3 + .7 * Math.sin(i * 3) : 3.1, i % 3 ? C.sweat : C.soapL, EN); }
  if (!late) for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283, r = 16.5 + 1.6 * Math.sin(i * 5); k.ball([Math.cos(a) * r, Math.sin(a) * r, 3 * Math.sin(i * 2)], 5 + 1.5 * Math.sin(i * 3.3), i % 4 === 1 ? C.soapL : i % 5 === 2 ? C.shell : C.foam, en({ k: .8 })); }
  else for (const [x, y, r] of [[-12, 9, 2], [10, 13, 1.6], [14, -8, 2.2], [-7, -14, 1.5]]) k.ball([x, y, 0], r, C.foam, EN);
};
/* feasts: about 110 px, turning around their middles */
const MELON = [38, 112, 62], FEAST = {
  melon: k => { k.on([3, 1, 0], [-24, 30, 8]);
    k.ball([0, 0, 0], [53, 53, 50], MELON, EN); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + .2, c = Math.cos(a), s = Math.sin(a), q = (b, j) => { const w = a + j * .09, r = Math.sin(b) * 52.4; return [Math.cos(w) * r, Math.sin(w) * r, -Math.cos(b) * 49.4]; }; k.coil(q(1.62, 0), q(1.3, 1), q(1, -1), 4.4, 3.4, [140, 196, 88], en({ k: 1 })).coil(q(1, -1), q(.7, 0), q(.4, 1), 3.4, 1.6, [140, 196, 88], en({ k: 1 })); }
    k.box([0, 0, 52], [80, 80, 50], 1, C.white, { cut: 1, k: 2, mat: 3 }).disc([0, 0, 1], 50, 3.4, 2.6, C.white, EN).disc([0, 0, 2.4], 44.6, 3.6, 2.4, C.red, en({ k: 1.6 }));
    for (const [n, r, o] of [[10, 33, .1], [6, 18, .4], [1, 0, 0]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283 + o; k.ball([Math.cos(a) * r, Math.sin(a) * r, 6.2], [4.6, 2.5, 1.8], C.ink, en({ rot: [0, 0, a * 57.3] })); }
    for (const [x, y, r] of [[-22, 50, 13], [-3, 52, 14], [14, 51, 12]]) k.ball([x, y, 4], [r, r, 40], C.red, { cut: 1, k: 2, mat: 3 }); k.on(); },                 // someone has had a bite
  cake: k => { k.on([0, -4, 0], [24, 0, 0]);
    k.disc([0, -34, 0], 54, 3, 2, C.white, en({ rot: [90, 0, 0] })).disc([0, -14, 0], 46, 18, 4, C.gum, en({ rot: [90, 0, 0] })).disc([0, 16, 0], 31, 14, 4, C.mallow, en({ rot: [90, 0, 0] }));
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; k.ball([Math.cos(a) * 45, 3, Math.sin(a) * 45], [7, 5.6, 7], C.mallow, en({ k: 1.2 })).ball([Math.cos(a) * 46, -30, Math.sin(a) * 46], [6.4, 5, 6.4], C.pink, en({ k: 1 })); if (i % 2) k.coil([Math.cos(a) * 45, 2, Math.sin(a) * 45], [Math.cos(a) * 49, -6, Math.sin(a) * 49], [Math.cos(a) * 48, -13 - 4 * Math.sin(i), Math.sin(a) * 48], 5, 3.6, C.mallow, en({ k: 2 })); }
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; k.ball([Math.cos(a) * 28, 30, Math.sin(a) * 28], [6.6, 5.6, 6.6], C.pink, en({ k: 1 })).ball([Math.cos(a) * 32, 14 + (i % 2) * 6, Math.sin(a) * 32], 2.6, i % 3 ? C.suit : C.duck, EN); }
    k.ball([0, 38, 0], [10, 10, 10], C.red, EN).coil([0, 46, 0], [2, 54, 0], [10, 57, 0], 1.6, 1.4, C.leaf, EN); for (const s of [-1, 1]) k.rod([s * 14, 30, 6], [s * 14, 47, 6], 2.8, 2.8, s > 0 ? C.suit : C.duck, EN).coil([s * 14, 48, 6], [s * 14 - 1, 53, 6], [s * 14, 58, 6], 3.2, .6, C.beak, EN); k.on(); },
  ham: k => { k.on([-4, 2, 0], [0, 0, 32]);
    k.ball([-10, 0, 0], [40, 35, 32], [206, 96, 84], EN).coil([-6, 0, 0], [22, 0, 0], [36, 0, 0], 26, 9, [206, 96, 84], en({ k: 12 })).disc([-38, 0, 6], 25, 6, 4, C.mallow, en({ rot: [0, -62, 0], k: 2 })).disc([-42, 0, 8], 19.5, 6, 3, [238, 128, 136], en({ rot: [0, -62, 0] })).disc([-47, 0, 11], 6.4, 4, 2, C.bone, en({ rot: [0, -62, 0] })).disc([-50, 0, 12.4], 3, 3, 1, C.rose, en({ rot: [0, -62, 0] }));
    k.rod([34, 0, 0], [54, 0, 0], 6.4, 6, C.white, EN).ball([58, 7, 0], [8.6, 8.6, 8], C.white, en({ k: 2 })).ball([58, -7, 0], [8.6, 8.6, 8], C.white, en({ k: 2 })).ring([33, 0, 0], 10, 3.4, C.mallow, en({ rot: [0, 90, 0], k: 1 }));
    for (const [a, b] of [[-6, 18], [8, 14], [-2, 2], [12, -2], [-8, -14], [6, -16]]) k.ball([a, b, Math.sqrt(Math.max(0, 1 - ((a + 10) / 40) ** 2 - (b / 35) ** 2)) * 32], [2.6, 2.6, 3], C.cocoa, EN); k.coil([-16, 26, 20], [2, 27, 22], [16, 19, 20], 1.6, 2.6, [236, 150, 130], EN); k.on(); }
};
// Kengo's curl: it points at what he is aiming at, so it is a yellow flame with a dark rim. The origin is its root
const curl = k => { k.ball([0, 7.4, -6], [10.4, 10, 4], C.ink, EN).coil([0, 8, -6], [-.6, 17, -6], [0, 28.4, -6], 9.6, 2.2, C.ink, en({ k: 3 })).ball([0, 7.6, 1], [7.8, 7.6, 7], C.lemon, EN).coil([0, 8, 1], [-.6, 16.6, 1], [0, 26, 0], 7.2, 1.1, C.lemon, en({ k: 3 })).coil([-3.6, 7, 6.6], [-3.4, 11, 7], [-2, 15.4, 5.4], 1.3, .8, C.white, EN); };
// the way out, before you have earned it: a grate and a padlock over the mouth
const exitShut = k => {
  exit(k); k.on([0, 0, 0], [-32, 0, 0]);
  for (const x of [-46, -23, 0, 23, 46]) { const z = Math.sqrt(74 * 74 - x * x); k.rod([x, -4, -z], [x, -4, z], 6, 6, C.chrome, EN); } k.rod([-72, -7, 0], [72, -7, 0], 6.4, 6.4, C.chrome, en({ k: 1 }));
  for (const x of [-1, 1]) k.ball([x * 77, -8, 0], [11, 7, 11], C.ink, EN);
  k.on([0, -30, 66], [0, 0, 5]); k.ring([0, 21, 0], 13, 4.4, C.chrome, EN).box([0, 0, 2], [23, 19, 9], 7, C.pink, EN).ball([0, 3, 12], [5.6, 5.6, 5], C.ink, EN).rod([0, 2, 13], [0, -7, 13], 3, 3.8, C.ink, EN); k.on();
};

/* ------------------------------------------------------------------ the Sump's cast (round 7) */
/* Everything here stands on a pale, mossy green wall, so it is coral, hot pink, violet and blue, with a dark line where a shape would melt into it.
   Faces: big black eyes and a mouth, no nose. U: the Sump's own colours. */
const U = {
  coral: [255, 132, 112], coralD: [226, 92, 92], peach: [254, 170, 124], gill: [255, 204, 164], gillD: [186, 84, 78], cream: [246, 226, 194], creamD: [222, 190, 158], spot: [255, 232, 200],
  lav: [176, 142, 218], lavL: [222, 200, 240], lavD: [118, 84, 172], mould: [150, 166, 146], pink: [246, 84, 158], pinkL: [255, 164, 206], pinkD: [184, 36, 112], mint: [124, 226, 184], yellow: [252, 222, 78],
  blue: [40, 78, 200], blueD: [24, 44, 128], glass: [58, 214, 116], ox: [116, 34, 44], jun: [112, 142, 50], junD: [70, 96, 30], junP: [240, 154, 136], horn: [156, 182, 86], jar: [204, 246, 228], hair: [92, 58, 44]
};
// a big black eye with a glint, looking a little to (dx, dy)
const orb = (k, x, y, z, r, dx, dy) => k.ball([x, y, z], [r, r * 1.12, r * .74], C.ink, { mat: 1 }).ball([x - r * .28 + (dx || 0), y + r * .42 + (dy || 0), z + r * .56], r * .3, C.white, EN);
const crossed = (k, x, y, z, q, r) => k.rod([x - q, y + q, z], [x + q, y - q, z], r, r, C.ink).rod([x + q, y + q, z], [x - q, y - q, z], r, r, C.ink);
/* a cap, about the middle of its rim, in whatever frame is on: a dome, hollow below, with gills and spots. R: half its width, H: how high.
   spots: [round it, up it (degrees), size]. n: how many gills */
const capOf = (k, R, H, spots, n, col) => {
  const d = Math.PI / 180, q = R / 186;
  k.ball([0, 0, 0], [R, H, R], col || U.coral, EN).box([0, -R, 0], [R * 1.3, R, R * 1.3], .5, U.gillD, { cut: 1, k: 3 * q, mat: 3 }).ball([0, 0, 0], [R - 15 * q, 30 * q, R - 15 * q], U.gillD, { cut: 1, k: 3 * q, mat: 3 });
  for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2832, c = Math.cos(a), s = Math.sin(a), r0 = R * .3, r1 = R - 13 * q; k.coil([c * r0, 25 * q, s * r0], [c * (r0 + r1) / 2, 17 * q, s * (r0 + r1) / 2], [c * r1, -1 * q, s * r1], 6.4 * q * 34 / n, 7.4 * q * 34 / n, U.gill, en({ k: 1.5 * q })); }
  k.ring([0, 1 * q, 0], R - 7 * q, 13 * q, col || U.coral, en({ rot: [90, 0, 0], k: 7 * q }));
  for (const [az, el, r] of spots) { const e = el * d, a = az * d, v = [R * Math.cos(e) * Math.sin(a), H * Math.sin(e), R * Math.cos(e) * Math.cos(a)], m = 1 - (r - 6 * q) / Math.hypot(...v); k.ball(v.map(t => t * m), r, U.spot, en({ k: 1.6 * q })); }
};

// a small mushroom out for a walk, in a cap that will not stand up. p as for the soap
const shroomling = p => k => {
  k.on([.5, 25 + p.bob, 0], [-13, 0, p.lean * 1.6 - 5]);
  capOf(k, 25, 15, [[-38, 36, 7], [22, 26, 6.4], [66, 38, 5.4], [-78, 18, 5.4]], 16);
  k.coil([-1, 8, 0], [-4, 20, 0], [-15, 16.5, 1], 10.4, 3.2, U.coral, en({ k: 6 })).ball([-17, 15, 1], [3.8, 3.8, 3.8], U.spot, EN);          // the tip has flopped over
  k.on();
  p.feet.forEach(([x, y, a], i) => k.ball([x + 1.5, y + 3.6, i ? 4 : -4], [7, 3.9, 6], U.lavD, en({ rot: [0, 0, a] })));
  k.on([0, 5 + p.bob, 0], [0, 16, p.lean]);
  k.coil([0, 8, 0], [0, 13, 0], [1, 21, 0], 14.6, 12.4, U.cream, { k: 2 });
  orb(k, -1.8, 13.4, 12.6, 4.4, .6); orb(k, 9.6, 13.4, 10.4, 4.2, .6);
  k.coil([.6, 5.4, 14.2], [4.4, 3.6, 15.2], [8.4, 6.2, 13.4], 1.3, 1.3, C.ink).ball([-7, 8, 11.6], [2.8, 2, 1.2], C.cheek, EN).ball([12.8, 8, 7.8], [2, 2, 1.2], C.cheek, EN);
};
const shroomlingFlat = k => {
  k.ball([-21, 3, 6], [6.6, 3, 5], U.lavD, EN).ball([21, 3, 6], [6.6, 3, 5], U.lavD, EN);
  k.ball([2, 6.4, 4], [22, 5.6, 12], U.cream, { k: 1 });
  k.on([0, 12, 0], [-10, 0, 3]); k.ball([0, 0, 0], [32, 7.4, 15], U.coral, EN).coil([-20, 4, 0], [-28, 10, 0], [-34, 5, 0], 5, 2.6, U.coral, en({ k: 4 })); for (const [x, y, r] of [[-15, 4, 4.4], [2, 5.4, 4.6], [18, 3.6, 4]]) k.ball([x, y, 9], [r, r * .6, 4], U.spot, EN); k.on();
  for (const x of [-4, 10]) crossed(k, x, 5.6, 15.4, 2.6, 1.3); k.ball([3, 2.4, 16], [2.6, 1.5, 1.6], C.cheek, EN);
};

// slime with ideas. w, h: half its width and height, y: where its middle is, tip: where the top of it is going, hang: it is in the air and trails drips
const slimer = p => k => {
  const { w, h, y } = p; k.on([0, 0, 0], [0, 14, p.lean]);
  k.ball([0, y, 0], [w, h, 15], U.pink, EN);
  if (p.hang) for (const [x, l, r] of [[-12, 13, 4], [-3, 19, 4.6], [6, 11, 3.6], [14, 8, 3]]) k.coil([x, y - h * .5, 0], [x - 1, y - h - l * .3, 0], [x - 5, y - h - l * .62, 0], r + 3, r * .72, U.pink, en({ k: 5 }));
  else for (const [x, r] of [[-w + 1, 7], [-w * .45, 8.4], [w * .2, 7.6], [w * .8, 8]]) k.ball([x, 4.4, 5], [r * 1.25, 4.6, r], U.pink, en({ k: 5 }));
  k.coil([-2, y + h * .5, 0], [p.tip[0] * .3, y + h + 7, 0], [p.tip[0], p.tip[1], 0], 10, 2.4, U.pink, en({ k: 8 }));
  k.coil([-w * .74, y + 1, 9], [-w * .66, y + h * .55, 11.4], [-w * .3, y + h * .78, 10.6], 1.6, 2.5, U.pinkL, EN).ball([-w * .72, y - 5, 10], [1.8, 2.2, 1.4], U.pinkL, EN);
  k.ball([w * .7, y - h * .42, 10], [2.6, 2.4, 2], U.mint, EN).ball([-w * .5, y - h * .5, 12.4], [3.2, 3, 2.2], U.yellow, EN).ball([w * .3, y + h * .8, 7], [2.3, 2.2, 2], U.mint, EN);          // things it has slid over
  orb(k, 0, y + h * .16, 13.4, 5.1, .8, p.look); orb(k, 12.2, y + h * .16, 11, 4.9, .8, p.look);
  k.ball([6.4, y - h * .42, 13.4], [6.4, p.gape, 3], C.void, EN).ball([7, y - h * .42 - p.gape * .5, 15], [4, p.gape * .4, 1.8], U.peach, EN).box([3.6, y - h * .42 + p.gape * .62, 15.8], [1.5, 1.7, .9], .6, C.white, EN);
  k.on();
};
const slimerFlat = k => {
  k.ball([0, 5, 0], [33, 5.6, 15], U.pink, EN); for (const [x, y, r] of [[-30, 3, 6], [30, 3, 6.4], [-14, 8, 8], [12, 8.4, 9]]) k.ball([x, y, 2], [r * 1.4, r * .72, 10], U.pink, en({ k: 4 }));
  k.ball([-36, 11, 2], 2.2, U.pink, EN).ball([35, 13, 2], 2.4, U.pink, EN).ball([-20, 9, 11], [6, 1.4, 1.4], U.pinkL, EN).ball([-29, 5, 11], [2.4, 2, 1.8], U.mint, EN).ball([26, 6, 12], [2.6, 2.2, 1.8], U.yellow, EN);
  for (const x of [-3, 11]) crossed(k, x, 8.4, 14.4, 2.8, 1.4); k.coil([.6, 2.6, 15], [4, 4.4, 15.6], [7.6, 2.6, 15], 1.2, 1.2, C.ink);
};

// fuzz: small lumps all round a ball, left out over the face. r: the ball; n lumps of size s; face: how far forward (0..1) they stop
const fuzz = (k, r, n, s, face, cols, a, b) => { for (let i = 0; i < n; i++) { const t = i * 2.39996, u = 1 - (i + .5) / n * 1.5, q = Math.sqrt(1 - u * u); if (u > face) continue; const c = Math.cos(t) * q, d = Math.sin(t) * q, l = 1 + .1 * Math.sin(i * 5.3); k.coil([c * r * a * .8, d * r * b * .8, u * r * .8], [c * r * a, d * r * b, u * r], [c * r * a * 1.17 * l, d * r * b * 1.17 * l, u * r * 1.05], s, s * .62, cols[i % cols.length], { k: .9 }); } };
// a spore puff: a fuzzy ball with a smooth face let into it, so the face reads
const puff = (a, b, t) => k => {
  k.on([0, 0, 0], [0, 12, t]);
  k.ball([0, 0, -2], [18.4 * a, 18.4 * b, 17], U.lav, { k: 1 }); fuzz(k, 19.4, 84, 2.9, .66, [U.lav, U.lav, U.lavD, U.lav, U.lavL], a, b);
  k.ball([1.6, -.6, 7.4], [14 * a, 12.4 * b, 13], U.lavL, EN);
  orb(k, -3.6, 1.6, 19, 4.3, .5); orb(k, 7.4, 1.6, 18.4, 4.1, .5);
  k.ball([2, -6.2, 19.4], [2.6, 2.4, 1.6], C.void, EN).ball([-7.4, -4.6, 17.2], [2.6, 1.8, 1.2], C.cheek, EN).ball([10.6, -4.6, 16.2], [2.4, 1.8, 1.2], C.cheek, EN);
  k.on();
};
const puffPop = k => {
  for (let i = 0; i < 13; i++) { const a = i * .4833 + .2, r = 23 + 5 * Math.sin(i * 5.1), c = Math.cos(a), s = Math.sin(a); k.ball([c * r, s * r, 3 * Math.sin(i * 2)], 4.4 + 1.3 * Math.sin(i * 3), i % 3 ? U.lav : U.lavL, { k: .6 }).coil([c * (r + 3), s * (r + 3), 0], [c * (r + 5), s * (r + 5), 0], [c * (r + 8), s * (r + 8), 0], 2.4, 1.4, i % 2 ? U.lavD : U.lav, { k: 1 }); if (i % 2) k.ball([c * 12, s * 12, 2], 1.8, U.peach, EN); }
  orb(k, -5, 1.4, 4, 4.3, 0, .6); orb(k, 5.4, 2.8, 4, 4.3, 0, .6);
};
// what they throw: a pompom in the caps' colour, without a face, so it is not one of them
const sporeBall = k => { k.ball([0, 0, 0], [12.6, 12.6, 12], U.coralD, { k: 1 }); fuzz(k, 14.6, 72, 2.7, 1, [U.coral, U.peach, U.coral, U.coralD, U.peach], 1, 1); };
// a seed pod, point down. y0: where the point is, open: it has split on landing
const pod = (y0, open) => k => {
  k.on([0, y0, 0], [0, 0, 0]);
  k.ball([0, 47, 0], [17.4, 21, 15.4], C.plum, EN).coil([0, 40, 0], [0, 22, 0], [0, 1.4, 0], 15, 1.4, C.plum, en({ k: 7 })).coil([0, 16, .6], [0, 9, .6], [0, 1, .6], 6.6, 1.9, U.coral, en({ k: .8 }));
  for (const x of [-10, 0, 10]) k.coil([x * .5, 65, 9], [x * 1.5, 44, 17], [x * .36, 18, 7], 1, 1, C.aub, { cut: 1, k: 2.6, mat: 3 });
  for (const [x, y, z] of [[-9.4, 50, 12], [5, 57, 13], [5.4, 40, 14.4], [-5, 35, 12.4]]) k.ball([x, y, z], [2.7, 2.7, 1.8], U.peach, EN);
  for (const [x, z, l] of [[-1, 6, 1], [1, 6, 1], [-.42, 12, .6], [.42, 12, .6]]) k.coil([x * 5, 65, z * .4], [x * 16, 72, z], [x * 23, 62 + (open ? 16 : 0), z], 5, 1.6, U.mint, en({ k: 2 }));
  k.coil([0, 66, 0], [0, 76, 0], [6, 84, 0], 4.2, 2.6, U.mint, en({ k: 3 }));
  if (open) for (const [x, a] of [[-15, 34], [14, -30], [-8, 12], [9, -10]]) { const s = Math.sin(-a * .01745), c = Math.cos(a * .01745); k.coil([x * .6, 6, 8], [x + s * 5, 6 + c * 6, 10], [x + s * 10, 6 + c * 9, 10], 3.4, 1.4, U.mould, { k: .8 }); }
  k.on();
};

// a bubble to ride: thin, oily, its edge every colour. (a, b) stretch it
const liftBubble = (a, b, t) => k => { k.on([0, 0, 0], [0, 0, t]); k.ball([0, 0, 0], [42 * a, 42 * b, 30], U.lavD, { mat: 8 });
  k.coil([-31 * a, 8, 17], [-29 * a, 23 * b, 18], [-15, 31 * b, 18], 1.7, 3.2, C.white, EN).ball([-32.4 * a, -2, 16], [1.9, 2.8, 1.5], C.white, EN).coil([20, -28 * b, 16], [28 * a, -22 * b, 16], [32 * a, -11, 15], 1, 1.8, C.white, EN); k.on(); };
const liftPop = k => { for (let i = 0; i < 16; i++) { const a = i * .3927 + .1, r0 = 32 + 2 * Math.sin(i * 3), r1 = 43 + 4 * Math.sin(i * 5 + 1), c = Math.cos(a), s = Math.sin(a), col = [U.pink, C.film, U.lavD, U.yellow, U.mint][i % 5]; k.coil([c * r0, s * r0, 0], [c * (r0 + r1) / 2, s * (r0 + r1) / 2, 0], [c * r1, s * r1, 0], 1, 3.3 + Math.sin(i * 7), col, EN); if (i % 3 === 0) k.ball([c * 20, s * 20, 0], 2.2, col, EN); } };

// a lamp of green glass in a cage of blue iron. The origin is the middle of the glass, and it hangs from the same place as the other lamp
const cageGlass = k => k.ball([0, 0, 0], [17.4, 18.4, 17], U.glass, { mat: 7 });
const cage = k => {
  for (let i = 0; i < 8; i++) { const a = i * .7854 + .3927, c = Math.cos(a), s = Math.sin(a); k.coil([c * 11, 20, s * 11], [c * 34, 3, s * 34], [c * 8, -23, s * 8], 2, 2, U.blue, EN); }
  k.ring([0, 1, 0], 22, 2.2, U.blue, en({ rot: [90, 0, 0], k: 1 })).ball([0, -24, 0], [9.6, 4.4, 9.6], U.blue, en({ k: 2 })).ball([0, -29, 0], [3, 3.6, 3], U.blue, en({ k: 1.6 }));
  k.disc([0, 22, 0], 17.6, 4.6, 3, U.blue, en({ rot: [90, 0, 0], k: 1 })).ring([0, 19, 0], 17.4, 2.4, U.blueD, en({ rot: [90, 0, 0] })).coil([0, 25, 0], [0, 33, 0], [0, 40, 0], 12, 6, U.blue, en({ k: 4 })).ring([0, 40, 0], 6, 2, C.caramel, en({ rot: [90, 0, 0] })).ring([0, 47, 0], 4.4, 1.9, U.blueD, EN);
};
// a round grate in the wall. The origin is the middle of the bottom of its mouth
const grate = k => {
  k.disc([0, 31, -14], 34, 6, 3, U.blueD, EN).disc([0, 31, -4], 25, 12, 1, C.void, { cut: 1, k: 1, mat: 3 }).disc([0, 31, -17], 26, 3, 1, C.void, EN).ring([0, 31, -6], 28.4, 5.6, U.blue, en({ k: 1 }));
  for (const x of [-14, 0, 14]) { const y = Math.sqrt(27 * 27 - x * x); k.rod([x, 31 - (x ? y : 12), -4], [x, 31 + y, -4], 3, 3, U.blue, en({ k: 1 })); } k.rod([-27, 33, -5], [27, 33, -5], 2.7, 2.7, U.blue, en({ k: 1 })); k.coil([0, 20, -4], [2, 15, 1], [6, 13, 6], 3, 2.6, U.blue, en({ k: 1 }));      // the middle bar is broken off: that is where it runs out
  for (let i = 0; i < 6; i++) { const a = i * 1.0472 + .52; k.ball([Math.cos(a) * 29, 31 + Math.sin(a) * 29, .4], [3, 3, 2], C.caramel, EN); }
  k.coil([-22, 12, 0], [-23, 3, 2], [-22, -3, 2], 5, 2.6, U.mint, en({ k: 2 })).ball([-18, 11, 0], [6, 4.6, 4], U.mint, en({ k: 3 })).ball([23, 50, 0], [6, 5, 4], U.mould, { k: 1 }).ball([27, 44, 0], [4, 4.6, 3.6], U.lav, { k: 1 });
};

/* ---- the Big Mushroom: in world px, put at scale PX / 2 like the monkey; the origin is the middle of its foot on the floor, y up.
   top: where the cap sits, ctl: what the stalk bends round on its way there, r: how thick it is at the foot and at the top, cap: [half width, height, tipped back, rolled],
   face: where the head is and how it is turned, stalk: the part to eat (middle, width, height). arms: [shoulder, elbow, hand]. */
const SHROOM = {
  sleep: { top: [0, 66, 0], ctl: [0, 34, 0], r: [82, 78], cap: [112, 100, -9, 3], face: [2, 40, 60], turn: [0, 0, 3], size: .74, eyes: 'shut', mouth: 'snore', arms: [], stalk: [0, 34, 150, 60], calm: 1 },
  idle0: { top: [8, 256, 0], ctl: [-4, 130, 0], r: [86, 76], cap: [186, 134, -15, -3], face: [8, 206, 30], turn: [0, 8, -2], eyes: 'smug', mouth: 'smirk', arms: [[[-70, 150, 20], [-124, 126, 30], [-88, 84, 66]], [[72, 150, 20], [130, 126, 30], [92, 84, 66]]], stalk: [0, 74, 164, 148] },
  idle1: { top: [-8, 248, 0], ctl: [6, 130, 0], r: [90, 80], cap: [191, 128, -17, 4], face: [-6, 200, 32], turn: [2, 8, 3], eyes: 'smug', mouth: 'smirk', arms: [[[-74, 146, 20], [-132, 118, 30], [-92, 78, 66]], [[72, 146, 20], [126, 116, 30], [90, 78, 66]]], stalk: [0, 70, 168, 140] },
  puff0: { top: [0, 262, 0], ctl: [0, 130, 0], r: [92, 88], cap: [200, 164, -11, 0], face: [0, 208, 34], turn: [-4, 6, 0], eyes: 'strain', mouth: 'full', arms: [[[-80, 150, 20], [-146, 170, 30], [-116, 214, 78]], [[80, 150, 20], [146, 170, 30], [116, 214, 78]]], stalk: [0, 74, 176, 148] },
  puff1: { top: [0, 246, 0], ctl: [0, 130, 0], r: [80, 70], cap: [206, 92, -20, 0], face: [0, 196, 32], turn: [-2, 6, 0], eyes: 'wide', mouth: 'blow', arms: [[[-68, 140, 20], [-126, 110, 30], [-150, 62, 50]], [[68, 140, 20], [126, 110, 30], [150, 62, 50]]], stalk: [0, 70, 156, 140], spores: 1 },
  spawn: { top: [4, 258, 0], ctl: [-22, 130, 0], r: [86, 76], cap: [188, 128, -30, 9], face: [0, 196, 34], turn: [4, 6, -6], eyes: 'strain', mouth: 'grit', arms: [[[-70, 150, 20], [-140, 160, 40], [-176, 206, 60]], [[72, 150, 20], [142, 146, 40], [180, 186, 60]]], stalk: [-4, 70, 164, 140], young: 1 },
  lean: { top: [92, 266, 0], ctl: [-26, 160, 0], r: [90, 76], cap: [186, 136, -16, -21], face: [70, 212, 36], turn: [6, 22, -14], eyes: 'mad', mouth: 'grin', arms: [[[-36, 160, 20], [-110, 200, 20], [-134, 262, 30]], [[104, 146, 30], [170, 120, 60], [206, 160, 80]]], stalk: [-2, 72, 168, 144] },
  slam: { top: [196, 176, 0], ctl: [22, 176, 0], r: [90, 74], cap: [186, 136, -18, -60], face: [112, 158, 40], turn: [4, 10, -34], eyes: 'strain', mouth: 'yell', arms: [[[-10, 150, 10], [-84, 194, 10], [-128, 160, 20]], [[70, 110, 50], [110, 70, 80], [96, 30, 90]]], stalk: [0, 64, 164, 128], bang: 1 },
  dazed: { top: [182, 200, 0], ctl: [-66, 288, 0], r: [82, 66], cap: [186, 136, -24, -79], face: [96, 206, 48], turn: [6, 8, -24], eyes: 'spiral', mouth: 'loll', arms: [[[60, 150, 30], [104, 116, 60], [84, 62, 70]]], stalk: [-6, 84, 156, 168], stars: 1 },
  hurt: { top: [-42, 246, 0], ctl: [22, 146, 0], r: [88, 74], cap: [186, 130, -22, 17], face: [-32, 194, 36], turn: [-8, 0, 13], eyes: 'cross', mouth: 'ouch', arms: [[[-90, 146, 30], [-164, 150, 50], [-190, 214, 60]], [[52, 146, 30], [124, 172, 50], [136, 238, 60]]], stalk: [0, 70, 166, 140] },
  out: { fell: 1, foot: [-272, 66, 0], top: [-30, 60, 0], ctl: [-150, 74, 0], r: [72, 66], cap: [178, 126, -9, -5], put: [152, 14, 0], face: [-66, 78, 40], turn: [4, 10, 40], eyes: 'gone', mouth: 'loll', arms: [[[-120, 60, 60], [-130, 30, 90], [-172, 20, 100]]], stalk: [-190, 66, 170, 130] }
};
const SPOTS = [[-6, 24, 40], [-52, 30, 34], [44, 32, 38], [84, 18, 32], [-90, 14, 34], [18, 58, 36], [-34, 62, 28], [128, 40, 30], [-134, 44, 32], [68, 60, 24], [-20, 6, 18], [28, 8, 20], [180, 60, 30]];
const shroom = p => k => {
  const [tx, ty, tz] = p.top, foot = p.foot || [0, 34, 0], G = en({ k: 5 }), B = t => [0, 1, 2].map(i => (1 - t) ** 2 * foot[i] + 2 * t * (1 - t) * p.ctl[i] + t * t * p.top[i]);
  // the cap: first, because hollowing it takes away whatever is already below it
  const [R, H, back, roll] = p.cap; k.on(p.put || p.top, [back, 0, roll]); capOf(k, R, H, SPOTS.map(([a, e, r]) => [a, e, r * R / 186]), 27);
  for (const [a, l, c] of p.calm ? [] : [[-74, 40, U.mint], [-62, 22, U.mint], [70, 30, U.yellow]]) { const x = Math.sin(a * .01745) * (R - 4), z = Math.cos(a * .01745) * (R - 4), g = roll * .01745, dn = [-Math.sin(g), -Math.cos(g)]; k.coil([x * .94, 22, z * .94], [x * 1.02, 6, z * 1.02], [x + dn[0] * l, dn[1] * l, z], 11, 6.5, c, en({ k: 5 })); }      // slime runs off its rim
  if (p.young) for (const [x, z, a] of [[-104, 96, 14], [96, 112, -16]]) { k.ball([x, -20, z], [21, 24, 20], U.cream, { k: 2 }).ball([x, -36, z], [32, 22, 28], U.coral, EN); for (const [u, v] of [[-13, -42], [8, -50], [16, -34]]) k.ball([x + u, v, z + 22], [6.4, 5.6, 5], U.spot, EN); }          // upside down, on their way out
  k.on();
  // it is rooted: roots over the floor, mould and a little slime where it stands
  if (!p.fell) {
    k.ball([0, 26, 0], [p.r[0] + 14, 34, p.r[0]], U.cream, { k: 9 });
    for (const [a, b, z, y] of [[-60, -104, 30, 20], [60, 106, 26, 20], [-34, -58, 84, 12], [30, 62, 88, 12]]) k.coil([a, 26, z * .6], [(a + b) / 2, 26, z], [b, y * .4, z + 6], 22, 9, U.cream, { k: 9 });
    for (const [x, r, c] of [[-116, 15, U.lav], [-98, 19, U.mould], [-76, 13, U.lavL], [110, 17, U.mould], [92, 14, U.lav], [126, 11, U.lavL]]) k.ball([x, r * .5, 60], [r, r * .72, r], c, { k: 3 });
    k.ball([-46, 6, 104], [34, 7, 14], U.mint, EN).ball([-22, 7, 106], [16, 9, 13], U.mint, en({ k: 6 })).ball([-70, 8, 100], [13, 10, 12], U.mint, en({ k: 6 })).ball([48, 6, 106], [22, 7, 12], U.pink, EN).ball([62, 8, 104], [11, 9, 11], U.pink, en({ k: 5 }));
  } else for (const [y, z] of [[34, 40], [64, 60], [98, 40], [80, 10]]) k.coil([-262, 66 + (y - 66) * .5, z * .5], [-296, y, z], [-316, y + (y - 66) * .5, z], 20, 6, U.creamD, { k: 8 });      // torn out by the roots
  k.coil(foot, p.ctl, p.top, p.r[0], p.r[1], U.cream, { k: 9 });
  for (const t of p.calm ? [] : p.fell ? [.24, .5] : p.stars ? [.16, .3] : [.14, .3]) { const c = B(t), e = B(t + .02), a = Math.atan2(e[1] - c[1], e[0] - c[0]), r = p.r[0] + (p.r[1] - p.r[0]) * t, n = [-Math.sin(a), Math.cos(a)]; k.coil([c[0] + n[0] * r * .8, c[1] + n[1] * r * .8, r * .62], [c[0] - Math.cos(a) * 12, c[1] - Math.sin(a) * 12, r * 1.36], [c[0] - n[0] * r * .8, c[1] - n[1] * r * .8, r * .62], 2.4, 2.4, U.creamD, { cut: 1, k: 8 }); }      // the stalk creases
  k.box([0, -110, 0], [420, 108, 260], .5, U.creamD, { cut: 1, k: 1 });          // the floor: nothing hangs below it
  // arms, and the head
  for (const [s, e, h] of p.arms) { k.coil(s, e, h, 21, 15, U.cream, { k: 9 }).ball(h, [22, 21, 19], U.cream, { k: 6 }); const d = [h[0] - e[0], h[1] - e[1]], n = Math.hypot(...d) || 1, u = Math.atan2(d[1], d[0]); for (const q of [-.7, 0, .7]) k.ball([h[0] + Math.cos(u + q) * 19, h[1] + Math.sin(u + q) * 19, h[2] + 6], [10, 10, 9.4], U.cream, { k: 3 }); }
  k.on(p.face, p.turn, p.size);
  const F = p.mouth === 'full' ? 1.12 : 1; k.ball([0, 0, 0], [92 * F, 66, 62], U.cream, { k: 9 });
  if (!p.calm && !p.fell) k.coil([-86, -34, 20], [0, -92, 96], [86, -34, 20], 9, 9, U.creamD, { k: 4 });          // a collar, where the stalk stops being a face
  for (const s of [-1, 1]) k.ball([s * 62 * F, -14, 34], p.mouth === 'full' ? [38, 34, 36] : [22, 17, 20], p.mouth === 'full' ? U.peach : U.gill, { k: 8 }).ball([s * 64 * F, -14, p.mouth === 'full' ? 66 : 48], [15, 11, 7], C.flush, { k: 5 });
  const X = 34, line = (a, b, c, r) => k.coil(a, b, c, r || 5.4, r || 5.4, C.ink), brow = (o, m) => { for (const s of [-1, 1]) k.coil([s * 58, o, 50], [s * 36, (o + m) / 2 + 6, 68], [s * 12, m, 68], 7, 8.6, U.lavD, { k: 1 }); };
  if (p.eyes === 'shut') for (const s of [-1, 1]) line([s * 52, 12, 50], [s * 34, -6, 66], [s * 14, 10, 62]);
  else if (p.eyes === 'strain') { for (const s of [-1, 1]) { line([s * 54, 26, 50], [s * 32, 18, 62], [s * 15, 8, 63]); line([s * 54, -6, 52], [s * 32, 0, 62], [s * 15, 8, 63]); } brow(40, 26); }
  else if (p.eyes === 'cross') { for (const s of [-1, 1]) { line([s * 52, 26, 50], [s * 32, 18, 62], [s * 16, 10, 63]); line([s * 52, -4, 52], [s * 32, 2, 62], [s * 16, 10, 63]); } brow(34, 48); }
  else if (p.eyes === 'gone') for (const s of [-1, 1]) crossed(k, s * X, 12, 62, 14, 5);
  else if (p.eyes === 'spiral') for (const s of [-1, 1]) { k.ball([s * 41, 14, 44], [36, 36, 26], C.white, EN).swirl([s * 41, 14, 70], 10.4, 3, 3.6, C.ink, en({ rot: [0, 0, s * 70] })); }
  else { const wide = p.eyes === 'wide', r = wide ? 25 : 22; for (const s of [-1, 1]) { orb(k, s * X, 10, 51, r, p.eyes === 'mad' ? 6 : 3, p.eyes === 'mad' ? -4 : p.eyes === 'smug' ? -10 : 0);
      if (p.eyes === 'smug') k.ball([s * X, 27, 50], [r + 4.4, r * .92, r * .74 + 5], U.gill, { k: .5, rot: [0, 0, s * -7] }).coil([s * (X + 24), 12, 58], [s * X, 9, 78], [s * (X - 23), 14, 62], 2.6, 2.6, U.gillD, EN);
    } if (p.eyes === 'mad') brow(46, 20); else if (wide) brow(44, 52); }
  if (p.mouth === 'smirk') line([-26, -26, 60], [6, -46, 72], [36, -20, 58], 4.6).coil([32, -26, 60], [38, -19, 60], [42, -12, 54], 4, 3.4, C.ink, { k: 2 });
  else if (p.mouth === 'snore') k.ball([4, -24, 58], [9, 8, 8], C.void, EN).ball([22, -26, 72], [17, 17, 12], C.sweat, EN).ball([16, -20, 82], [3.4, 4.4, 2], C.white, EN);
  else if (p.mouth === 'full') { for (const [a, b] of [[-9, -20], [9, -20]]) line([a, b - 4, 66], [0, -28, 70], [-a, b - 14, 66], 4); }
  else if (p.mouth === 'blow') k.ring([0, -30, 66], 14, 7, U.peach, EN).ball([0, -30, 62], [12, 12, 8], C.void, EN);
  else if (p.mouth === 'grit') { k.box([0, -30, 56], [30, 13, 12], 9, C.ink, EN); for (const x of [-18, -6, 6, 18]) k.box([x, -30, 68 - Math.abs(x) * .1], [5.2, 9.4, 4], 2.2, C.white, EN); }
  else if (p.mouth === 'grin') { k.coil([-34, -16, 58], [4, -56, 74], [42, -12, 52], 11, 11, C.ink, { k: 1 }); for (let i = 0; i < 5; i++) { const t = (i + 1) / 6, x = -34 * (1 - t) ** 2 + 8 * t * (1 - t) + 42 * t * t, y = -16 * (1 - t) ** 2 - 112 * t * (1 - t) - 12 * t * t, z = 58 * (1 - t) ** 2 + 148 * t * (1 - t) + 52 * t * t; k.box([x, y, z + 8], [5.4, 7, 5], 2.2, C.white, en({ rot: [0, x * .7, (t - .5) * 60] })); } }
  else if (p.mouth === 'yell' || p.mouth === 'ouch') { const w = p.mouth === 'yell' ? 32 : 24; k.ball([2, -34, 58], [w, w * .8, 14], C.void, EN).ball([2, -44, 68], [w * .6, w * .36, 7], C.rose, EN); for (const x of [-9, 9]) k.box([2 + x, -34 + w * .56, 70], [7, 6, 4], 2.4, C.white, EN); }
  else if (p.mouth === 'loll') k.coil([-32, -34, 58], [-14, -20, 72], [2, -36, 70], 5, 5, C.ink).coil([2, -36, 70], [18, -50, 72], [32, -32, 58], 5, 5, C.ink).coil([8, -40, 68], [12, -52, 86], [14, -80, 76], 13, 16, C.gum, en({ k: 1 })).coil([9, -46, 82], [12, -58, 98], [14, -78, 92], 1.4, 1.4, C.pink, { cut: 1, k: 4, mat: 3 });
  k.on();
  if (p.stars) for (const [x, y, r, a] of [[-14, 330, 15, 10], [44, 352, 18, -14], [104, 334, 14, 24]]) { for (let i = 0; i < 5; i++) { const t = (a + 90 + i * 72) * .01745; k.coil([x, y, 120], [x + Math.cos(t) * r * .7, y + Math.sin(t) * r * .7, 120], [x + Math.cos(t) * r * 1.4, y + Math.sin(t) * r * 1.4, 120], r * .55, r * .2, U.yellow, en({ k: 3 })); } }
  if (p.bang) for (const [x, y, r] of [[214, 9, 12], [238, 7, 9], [300, 10, 14], [322, 20, 11], [334, 8, 15], [358, 13, 9], [366, 32, 5], [344, 42, 6]]) k.ball([x, y, 150], [r, r * .84, r], x % 4 ? U.lavL : U.mould, { k: 2 });          // what was on the floor gets up
  if (p.spores) for (const [x, y, r] of [[-150, 176, 14], [-196, 150, 11], [-212, 196, 9], [-172, 118, 8], [152, 172, 14], [200, 146, 12], [214, 194, 9], [176, 112, 8], [-120, 142, 9], [122, 138, 10]]) { k.ball([x, y, 80], r, U.lav, { k: 1 }); for (let i = 0; i < 6; i++) k.ball([x + Math.cos(i * 1.05) * r * .9, y + Math.sin(i * 1.05) * r * .9, 80 + (i % 2) * 5], r * .5, i % 2 ? U.lavL : U.lav, { k: 1 }); }
};
/* what the world wants to know, from the anchor, in world px, y down: the top of the cap (cx, cy) and how wide the part he can stand on is (cw), the face, the stalk he eats.
   The cap is measured, not told: the upper six tenths of the dome as it lies. */
const shroomAt = p => {
  const [R, H, back, roll] = p.cap, o = p.put || p.top, P = []; for (let e = 0; e <= 90; e += 3) for (let a = 0; a < 360; a += 6) { const E = e * .01745, A = a * .01745; P.push(along([back, 0, roll], [R * Math.cos(E) * Math.cos(A), H * Math.sin(E), R * Math.cos(E) * Math.sin(A)], o)); }
  const hi = Math.max(...P.map(v => v[1])), lo = Math.min(...P.map(v => v[1])), up = P.filter(v => v[1] > hi - (hi - Math.max(lo, o[1])) * .6).map(v => v[0]), l = Math.min(...up), r = Math.max(...up), n = Math.round;
  return { cx: n((l + r) / 2), cy: n(-hi), cw: n(r - l), fx: p.face[0], fy: -p.face[1], sx: p.stalk[0], sy: -p.stalk[1], sw: p.stalk[2], sh: p.stalk[3] };
};
// a cloud of its spores: wool, with loose ones round it
const cloud = t => k => {
  const N = 9; k.ball([0, 0, 0], [28, 21, 15], U.lav, { k: 4 }); for (let i = 0; i < N; i++) { const a = i / N * 6.283 + t, c = Math.cos(a), s = Math.sin(a), r = 12.4 + 2.6 * Math.sin(i * 4 + t * 3); k.ball([c * 24, s * 17, 4 * Math.sin(i * 3)], [r, r * .94, r * .8], [U.lav, U.lavL, U.lav][i % 3], { k: 3 }); }
  for (const [x, y, r] of [[-12, 7, 13], [9, 9, 14], [-2, -6, 13], [19, -3, 10], [-20, -5, 10]]) k.ball([x + 2 * Math.sin(t * 6 + x), y, 8], [r, r * .9, 9], U.lavL, { k: 7 });
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + t * 1.7, r = 1 + .16 * Math.sin(i * 5.7 + t); k.ball([Math.cos(a) * 41 * r, Math.sin(a) * 33 * r, 3], 1.9 + .8 * Math.sin(i * 3.1), i % 3 ? U.lav : U.peach, EN); }
  for (const [x, y] of [[-16, 8], [4, -10], [17, 6], [-3, 12], [-24, -6]]) k.ball([x, y, 18], 2.1, U.peach, EN);
};

/* ---- the friend. A WIP: swap the body of junji() and nothing else has to know */
// y: feet off the ground, bend: how low he sinks, hands: near and far, mood: sad, cheer, hop
const junji = p => k => {
  const J = U.jun, b = p.bend || 0;
  p.feet.forEach(([x, y, a], i) => { k.coil([x * .8, 17 + p.y - b * .5, 0], [x, 11 + y, 1], [x, 7 + y, 1], 9.6, 8, J, { k: 3 }).ball([x + (i ? 1 : -1), 5 + y, 6], [10.4, 5.8, 11.6], J, { k: 3, rot: [0, 0, a] }); for (const q of [-6, 0, 6]) k.ball([x + (i ? 1 : -1) + q, 3.4 + y + q * Math.sin(a * .01745), 16.4 - Math.abs(q) * .3], [2.4, 2.6, 3], U.spot, EN); });
  k.on([0, p.y - b, 0], [0, p.yaw, p.lean]);
  k.ball([0, 25, 0], [23, 20, 18], J, { k: 3 }).ball([0, 41, 0], [16.4, 14, 14], J, { k: 9 }).ball([0, 25, 8.6], [17, 16, 12], U.junP, { k: 1 });
  for (const [x, y] of [[-7, 33], [-2.4, 35], [2.4, 35], [7, 33], [-4.6, 30.4], [0, 31.4], [4.6, 30.4], [-2, 27.4], [2, 27.4], [0, 24]]) k.coil([x, y, 19.6], [x + x * .06, y - 1.2, 20.9], [x + x * .16, y - 2.4, 20.4], .85, .6, U.hair, EN);          // the famous belly
  p.hands.forEach((h, i) => { const s = i ? 1 : -1; k.coil([s * 14, 44, 2], [(s * 17 + h[0]) / 2 + s * 5, (44 + h[1]) / 2 - 2, h[2] * .6], h, 6.4, 5.6, J, { k: 3 }).ball(h, [6.6, 6.4, 6], J, { k: 2 }); for (const q of [-3.6, 0, 3.6]) k.ball([h[0] + q, h[1] + (h[1] > 44 ? 5 : -5), h[2] + 2], [2.1, 2.8, 2.2], U.spot, EN); });
  k.on([p.head[0], 58 + p.y - b + p.head[1], 3], [p.nod, p.yaw, p.lean + p.tip]);
  k.ball([0, 0, 0], [21, 16.4, 16], J, { k: 2 }).ball([0, -1.6, 7.6], [15.6, 11, 11], U.junP, { k: 1 });
  for (const s of [-1, 1]) { k.coil([s * 11, 11, -2], [s * 20, 27, -3], [s * 30, 15, -1], 6.2, 5.4, U.horn, { k: 2 }).coil([s * 30, 15, -1], [s * 35, 3, 2], [s * 25, 3, 4], 5.4, 2.6, U.horn, { k: 1.6 }); for (const [x, y] of [[17.4, 21.6], [24, 21.8], [30, 17]]) k.ring([s * x, y - 1.6, -1.6], 6, .9, U.jun, { cut: 1, k: 1.2, rot: [0, 74, s * (x - 23) * -7] }); }
  const o = p.mood === 'sad' ? 1 : 0;
  if (p.mood === 'cheer') for (const s of [-1, 1]) k.coil([s * 11.4, .4, 15], [s * 7.4, 6, 19], [s * 3.4, .4, 18.6], 1.6, 1.6, C.ink); else for (const s of [-1, 1]) orb(k, s * 7.2, .8, 16.4, 4.2, p.mood === 'hop' ? .8 : 0, o * 1.4);
  if (o) { for (const s of [-1, 1]) k.coil([s * 12, 5.6, 14.4], [s * 7.4, 8, 18], [s * 3, 9.4, 17], 1.4, 1.3, U.junD, EN); k.coil([-4, -8.4, 17.4], [0, -4.6, 19.4], [4, -8.4, 17.4], 1.4, 1.4, C.ink).ball([10.6, -5.4, 17], [2, 2.6, 1.6], C.sweat, EN).coil([10.6, -4.4, 17], [10.4, -2, 17.6], [10, -.4, 17.4], 1.6, .5, C.sweat, en({ k: 1 })); }
  else k.ball([0, -6.4, 17], [5.6, p.mood === 'cheer' ? 4.6 : 3.4, 2.6], C.void, EN).ball([0, -8.2, 18.6], [3.4, 1.6, 1.4], C.rose, EN);
  for (const s of [-1, 1]) k.ball([s * 11.4, -4.6, 14.6], [2.6, 1.9, 1.4], C.flush, EN);
  k.on();
};
const JUNJI = {
  sad: { y: 0, bend: 3, yaw: 0, lean: 0, feet: [[-12, 0, 0], [12, 0, 0]], hands: [[-12, 24, 20], [12, 24, 20]], head: [0, -2], nod: 12, tip: 5, mood: 'sad' },
  cheer: { y: 3, yaw: 0, lean: -2, feet: [[-14, 1, 8], [14, 1, -8]], hands: [[-33, 68, 8], [33, 70, 8]], head: [0, 0], nod: -8, tip: 3, mood: 'cheer' },
  hop: { y: 9, yaw: 26, lean: -9, feet: [[-14, 5, 28], [13, 12, -8]], hands: [[-30, 50, -4], [28, 54, 12]], head: [3, 0], nod: -4, tip: 2, mood: 'hop' }
};
// what he is kept in: see-through, so he can be drawn behind it. The origin is the middle of its foot
const jarGlass = k => { k.disc([0, 58, 0], 52, 57, 24, U.jar, { mat: 6, rot: [90, 0, 0] }).disc([0, 116, 0], 33, 10, 4, U.jar, { mat: 6, k: 10, rot: [90, 0, 0] });
  k.coil([-40, 40, 34], [-42, 74, 34], [-33, 92, 34], 2, 3.4, C.white, EN).ball([-40, 28, 34], [2, 3.6, 1.6], C.white, EN).coil([38, 24, 34], [41, 40, 34], [40, 58, 34], 1.2, 2, C.white, EN); };
const jarTrim = k => { k.ring([0, 121, 0], 33, 3.8, U.mint, en({ rot: [90, 0, 0] })).disc([0, 134, 0], 28.4, 13, 5, C.card, { rot: [90, 0, 0] }); for (const [x, y, z] of [[-14, 136, 25], [4, 130, 28], [15, 139, 24], [-3, 141, 27]]) k.ball([x, y, z], [2.4, 1.8, 2], C.wal, { cut: 1, k: .8 }); k.ring([0, 3.6, 0], 40, 3.6, U.mint, en({ rot: [90, 0, 0] })); };
const jarBroken = k => {
  k.disc([0, 34, 0], 52, 33, 22, U.jar, { mat: 6, rot: [90, 0, 0] }).box([0, 70, 0], [80, 34, 80], .5, U.jar, { cut: 1, k: .6, mat: 6 });
  for (const [x, l, h, z] of [[-45, -4, 34, 10], [-28, 5, 20, 34], [-9, -3, 28, 42], [10, 4, 14, 42], [27, -2, 26, 34], [45, 5, 40, 10]]) k.coil([x, 32, z], [x, 36 + h * .4, z], [x + l, 37 + h, z], 9.6, .7, U.jar, { mat: 6, k: 1.4 }).coil([x - 3, 37, z + 9], [x - 1.4, 38 + h * .4, z + 7], [x + l - .4, 34 + h, z + 3], .9, .6, C.white, EN);
  k.coil([-42, 12, 34], [-44, 20, 34], [-42, 30, 34], 2, 3, C.white, EN);
};
const jarBits = k => { k.ring([0, 3.6, 0], 40, 3.6, U.mint, en({ rot: [90, 0, 0] }));
  k.on([44, 13, 34], [0, 20, 64]); k.disc([0, 0, 0], 12.6, 19, 4, C.card, { rot: [90, 0, 0] }); k.on();
  for (const [x, y, a, r] of [[-52, 6, 24, 9], [-34, 4, -50, 7], [22, 4, 12, 7]]) { k.on([x, y, 48], [0, 0, a]); k.coil([0, -r * .7, 0], [0, 0, 0], [0, r, 0], r * .62, .8, U.jar, EN).coil([-1, -r * .4, 4], [-1, 0, 4], [-.6, r * .5, 3], .9, .5, C.white, EN); k.on(); } };

/* Its sheets are laid out by shelf, tallest first: [name, w, h, ax, ay, more fields of the frame, ...parts]. l, r, u, d: how far a figure reaches from its anchor, in world px.
   glow: how much of a sprite shines by itself, 0..1 (the renderer reads it). */
function sumpCast(px) {
  const o = (seed, lump, m) => px({ seed, lump, ...m }), L = [], add = (...a) => L.push(a);
  const w0 = { bob: 0, lean: 3, feet: [[-11, 0, 0], [11, 0, 0]] }, w1 = { bob: 2.4, lean: -4, feet: [[-6, 0, 0], [8, 4, 18]] };
  add('shroomling.0', 72, 56, 36, 52, { glow: .22 }, [shroomling(w0), o(6.1, .7)]); add('shroomling.1', 72, 56, 36, 52, { glow: .22 }, [shroomling(w1), o(6.1, .7)]); add('shroomling.flat', 80, 40, 40, 36, { glow: .1 }, [shroomlingFlat, o(6.1, .8)]);
  add('slimer.0', 76, 56, 38, 52, {}, [slimer({ w: 25, h: 14, y: 15, lean: 0, tip: [-13, 40], look: .6, gape: 3 }), o(8.4, .8)]); add('slimer.1', 76, 72, 38, 66, {}, [slimer({ w: 19, h: 18, y: 35, lean: -5, tip: [-12, 60], look: -.6, gape: 5.4, hang: 1 }), o(8.4, .8)]); add('slimer.flat', 80, 36, 40, 32, {}, [slimerFlat, o(8.4, .8)]);
  add('puff.0', 56, 56, 28, 28, { glow: .12 }, [puff(1, 1, 0), o(3.1, .6)]); add('puff.1', 56, 56, 28, 28, { glow: .12 }, [puff(1.05, .93, -8), o(3.1, .6)]); add('puff.pop', 80, 80, 40, 40, { glow: .12 }, [puffPop, o(3.1, .6)]);
  add('spore', 48, 48, 24, 24, { glow: .3 }, [sporeBall, o(4.4, .3)]);
  add('pod.0', 60, 100, 30, 50, {}, [pod(-44, 0), o(7.7, .8)]); add('pod.stuck', 76, 100, 34, 93, {}, [pod(-3, 1), o(7.7, .8, { rot: [0, 0, -7] })]);
  add('lift.0', 100, 100, 50, 50, { glow: .3 }, [liftBubble(1, 1, 0), o(2.2, .6)]); add('lift.1', 100, 100, 50, 50, { glow: .3 }, [liftBubble(1.06, .94, -12), o(2.2, .6)]); add('lift.pop', 116, 116, 58, 58, { glow: .3 }, [liftPop, o(2.2, .4)]);
  add('lamp.cage', 84, 92, 42, 58, { glow: .9 }, [cageGlass, o(1.9, 0)], [cage, o(3.4, .6, { rot: [-10, 0, 0] })]); add('grate', 80, 80, 40, 70, {}, [grate, o(5.2, .8)]);
  const boss = (n, l, r, u, d, glow) => add('shroom.' + n, (l + r) / 2, (u + d) / 2, l / 2, u / 2, { s: 2, glow, ...shroomAt(SHROOM[n]) }, [shroom(SHROOM[n]), { s: PX / 2, cell: 26, dent: .8, lump: 3, seed: 12.6 }]);
  boss('sleep', 144, 148, 188, 12, .14); boss('idle0', 200, 216, 412, 12, .28); boss('idle1', 220, 204, 404, 12, .28); boss('puff0', 224, 224, 448, 12, .4); boss('puff1', 236, 236, 392, 12, .34); boss('spawn', 216, 220, 424, 12, .28);
  boss('lean', 176, 300, 432, 12, .28); boss('slam', 172, 392, 376, 16, .28); boss('dazed', 160, 344, 412, 12, .2); boss('hurt', 244, 196, 416, 12, .28); boss('out', 360, 348, 176, 12, .1);
  add('cloud.0', 104, 88, 52, 44, { glow: .2 }, [cloud(0), o(4.9, .8)]); add('cloud.1', 104, 88, 52, 44, { glow: .2 }, [cloud(.35), o(4.9, .8)]);
  add('jar', 124, 164, 62, 156, {}, [jarGlass, o(2.6, .4)], [jarTrim, o(3.6, .6, { rot: [6, 0, 0] })]); add('jar.broken', 148, 88, 70, 80, {}, [jarBroken, o(2.6, .3)], [jarBits, o(3.6, .5)]);
  for (const n in JUNJI) add('friend.junji.' + n, 104, 112, 52, 104, {}, [junji(JUNJI[n]), o(9.3, .7)]);
  return L;
}

/* ------------------------------------------------------------------ call sheet */
/* Kengo's row sits along the bottom of the sheet, where the engine test had it: the thumb marks depend on the place, so he comes out the same.
   New rows go on top. The boss and what he throws have a sheet of their own, and so has round 5: they are developed one after the other,
   to spare graphics memory, and pasted together, each below the last.
   Round 7: which sheets there are depends on the stage. The first (the hero, pickups, gear, and the small fry anybody may put in a playground) is in every
   stage, and kept once for all of them; the second and third belong to the boss (by boss.kind: wallSheets, sheets). A stage without a record is the wall. */
const SHEET = [1152, 492], SHEET2 = [1152, 660], SHEET3 = [1152, 472];
const words = l => l.flatMap(n => consts[n] || []), wallNames = () => [...new Set(words(['FRAMES', 'FRAMES_R4', 'FRAMES_R5', 'FRAMES_R6']))];
const warned = new Set(), warn1 = (n, why) => { if (!warned.has(n)) { warned.add(n); console.warn('sprites: ' + n + ' ' + why + '; a plain lump stands in for it'); } };
function callSheet(stage) {
  const kind = stage && stage.boss && stage.boss.kind || 'monkey', wall = kind === 'monkey';
  const frames = {}, GAP = 8, pages = [{ name: 'all', size: SHEET, O: [], y: 0 }]; let { O, size: [SW, SH] } = pages[0], ox = GAP, oy = 0;
  const lump = k => k.ball([0, 14, 0], [15, 14, 12], C.oat);
  const put = (build, at, o) => { let c = Clay(); try { build(c); } catch (e) { warn1('a figure', 'could not be modelled (' + e.message + ')'); c = Clay(); lump(c); } O.push({ id: O.length, L: c.L, n: c.L.length / 24, at: at.map(v => v / 100), R: turn(o.rot), s: o.s || 1, seed: o.seed || 1.3 + O.length * 1.77, cell: (o.cell || 34) / 100, dent: o.dent == null ? 1 : o.dent, roof: (o.roof || SH) / Q, lump: (o.lump == null ? 5 : o.lump) / 100 }); };
  const spr = (name, w, h, ax, ay, ...parts) => { const f = frames[name] = { x: ox, y: oy, w, h, ax, ay, s: 1 }; ox += w + GAP; if (ox > SW + GAP || oy + h > SH) throw new Error('sprite sheet is too small for ' + name); for (const [b, o] of parts) put(b, [(f.x + ax) / Q, (SH - f.y - ay) / Q, 0], o); return f; };
  const px = o => Object.assign({ s: PX, cell: 22, dent: .9, lump: 1.6 }, o);

  oy = SH - 128 + 4;
  const K = { s: .41, cell: 34, dent: .9, lump: 4, seed: 27.5, rot: [0, 23, 0] }, busy = n => n.startsWith('poop');
  for (const n in POSES) { if (busy(n)) continue; const w = n === 'swim' ? 132 : 104, h = n === 'swim' ? 122 : 116; spr('kengo.' + n, w, h, w / 2, h - 4, [kengo(POSES[n]), K]); [frames['kengo.' + n].tx, frames['kengo.' + n].ty] = crown(POSES[n]); }
  const right = ox, low = SH - 240 + 4; ox = GAP; oy = low;
  spr('tap', 48, 48, 20, 42, [tap, px({ lump: .5 })]); spr('drip.0', 24, 28, 12, 14, [drip, px({ lump: .4 })]); spr('drip.splat', 44, 24, 22, 12, [splat, px({ lump: .6 })]);
  ox = 176;
  spr('lamp', 84, 88, 42, 58, [glass, px({ lump: 0 })], [shade, px({ rot: [-22, 0, 0], lump: .8 })]);
  const s0 = { bob: 0, lean: -2, feet: [[-15, 0, 0], [13, 0, 0]] }, s1 = { bob: 2.5, lean: 3, feet: [[-7, 0, 0], [8, 4, 16]] };
  spr('soap.0', 72, 56, 36, 52, [soap(s0), px({ seed: 6.1 })]); spr('soap.1', 72, 56, 36, 52, [soap(s1), px({ seed: 6.1 })]); spr('soap.flat', 80, 40, 40, 36, [soapFlat, px({ seed: 6.1 })]);
  spr('bubble.0', 56, 56, 28, 28, [bubble(1, 1, 0), px({ lump: 1 })]); spr('bubble.1', 56, 56, 28, 28, [bubble(1.07, .93, -7), px({ lump: 1 })]); spr('bubble.pop', 72, 72, 36, 36, [pop, px({ lump: 1 })]);
  spr('heart', 44, 44, 22, 22, [heart, px({ seed: 3.3 })]);
  spr('flag.off', 48, 84, 24, 80, [flagOff, px({ seed: 9.2 })]); spr('flag.on', 96, 84, 24, 80, [flagOn, px({ seed: 9.2 })]);
  // roof: do not march above this line of the sheet (its pipe runs on, unseen); it also keeps the pieces it is marched in, and so the picture, the same
  ox = Math.max(ox, right); oy = low; spr('exit', 208, 180, 104, 116, [exit, px({ cell: 40, lump: 3, dent: 1.2, roof: 376 })]);
  ox = GAP; oy = SH - 376 + 8;
  // bx, by: the vent, relative to the anchor, in px (y down). ba: where it points, in degrees
  const busyKengo = (n, w, ax, d, ba) => { const p = POSES[n], f = spr('kengo.' + n, w, 120, ax, 116, [kengo(p), K]), go = (r, v) => { const R = turn(r); return [0, 1, 2].map(i => R[i * 3] * v[0] + R[i * 3 + 1] * v[1] + R[i * 3 + 2] * v[2]); }, v = go(K.rot, go([0, p.body[1], 0], p.vent));
    f.ax += d; [f.tx, f.ty] = crown(p); f.tx -= d; f.bx = Math.round(v[0] * K.s * Q) - d; f.by = Math.round(-v[1] * K.s * Q); f.ba = ba; };            // d: his feet are not quite under him, the anchor is
  busyKengo('poop', 128, 74, 6, 0); busyKengo('poopup', 128, 82, 8, -90); busyKengo('poopdown', 104, 52, 0, 90);
  spr('sponge.0', 76, 56, 38, 52, [sponge({ w: 26, h: 12, y: 17, lean: -3, look: 1, gape: 3, bend: 5, feet: [[-15, 0, 0], [14, 0, 0]] }), px({ seed: 8.4 })]);
  spr('sponge.1', 76, 72, 38, 66, [sponge({ w: 22.5, h: 16, y: 30, lean: 7, look: -1, gape: 5, bend: 0, feet: [[-14, 1, -34], [9, 4, -24]] }), px({ seed: 8.4 })]);
  spr('sponge.flat', 80, 36, 40, 32, [spongeFlat, px({ seed: 8.4 })]);
  busyKengo('poopdiagup', 128, 80, 7, -45); busyKengo('poopdiagdown', 120, 72, 3, 45);
  spr('shield', 104, 104, 52, 52, [shield, px({ lump: .6 })]); spr('helmet', 48, 36, 24, 31, [helmet, px({ rot: [8, 0, 0], lump: .7 })]); spr('warn', 32, 32, 16, 16, [warn, px({ lump: .4 })]);
  ox = GAP; oy = 8;
  const d0 = { bob: 0, lean: -5, feet: [[-9, 0, 0], [9, 0, 0]] }, d1 = { bob: 1.5, lean: 6, feet: [[-6, 3.6, -14], [6, 0, 0]] };
  spr('duck.0', 76, 68, 36, 63, [duck(d0), px({ lump: 1 })]); spr('duck.1', 76, 68, 36, 63, [duck(d1), px({ lump: 1 })]); spr('duck.flat', 84, 34, 40, 29, [duckFlat, px({ lump: 1 })]);
  spr('brush.0', 52, 100, 26, 50, [brush(-44, 0), px({ lump: .6 })]); spr('brush.stuck', 60, 100, 30, 93, [brush(-1, 6), px({ lump: .6, rot: [0, 0, -7] })]);
  spr('spout', 72, 72, 36, 64, [spout, px({ lump: 1 })]);
  for (const id in PU) { spr('pu.' + id, 48, 48, 24, 24, [PU[id], px({ lump: id === 'sprinkles' ? .2 : .8, seed: 5.5 })]); }
  // round 6 fills the gaps of the sheet, after everything else on it, so nothing that was there moves or changes
  const at = (x, y, ...a) => { ox = x; oy = y; return spr(...a); }, dp = o => px({ lump: 1, seed: 7.7, ...o });
  at(568, 172, 'dduck.0', 76, 68, 36, 63, [dirty({ bob: 0, nod: 0, lean: -12, feet: d0.feet, fly: [-9, 52, 12] }), dp()]);
  at(72, 296, 'dduck.1', 76, 68, 36, 63, [dirty({ bob: 1.5, nod: -1, lean: -4, feet: d1.feet, fly: [-4, 53, -20] }), dp()]);
  at(484, 68, 'dduck.flat', 84, 34, 40, 29, [dirtyFlat, dp()]);
  at(1044, 8, 'dduck.aim', 88, 68, 42, 63, [dirtyRear(false), dp()]);
  Object.assign(at(1032, 172, 'dduck.push', 88, 68, 42, 63, [dirtyRear(true), dp()]), { bx: -16, by: -25, ba: 180 });
  at(580, 68, 'dpoop.0', 40, 40, 20, 20, [dollop(14), dp({ lump: .6 })]); at(632, 68, 'dpoop.1', 40, 40, 20, 20, [dollop(-128), dp({ lump: .6 })]);
  if (wall) wallSheets(); else sheets();
  // whatever is asked for and is not here: a plain lump on the first sheet, where there is room. It stops nothing
  const asked = wall ? wallNames() : [...wallNames().filter(n => !/^(monkey\.|dung$)/.test(n)), ...(kind === 'mushroom' ? words(['FRAMES_SUMP']) : []), ...[stage.props && stage.props.lamp, stage.props && stage.props.spout, stage.foes && stage.foes.toss, ...Object.keys(stage.foes && stage.foes.mix || {}).map(n => n + '.0')].filter(n => n && !frames[n])];
  let blank = null; for (const n of new Set(asked)) if (!frames[n]) { warn1(n, 'is not in the call sheet'); if (!blank) { ({ O, size: [SW, SH] } = pages[0]); [ox, oy] = room(40, 40); blank = spr(n, 40, 40, 20, 36, [lump, px({ lump: .8, seed: 2.2 })]); } frames[n] = { ...blank }; }
  return { pages, frames };

  function room(w, h) { const on = Object.values(frames).filter(f => f.y < SHEET[1]); for (let y = 4; y + h <= SHEET[1] - 4; y += 4) for (let x = 4; x + w <= SHEET[0] - 4; x += 4) if (!on.some(f => x < f.x + f.w + 6 && f.x < x + w + 6 && y < f.y + f.h + 6 && f.y < y + h + 6)) return [x, y]; throw new Error('sprite sheet is too small'); }
  // any other stage: the things every boss room has, and the cast of its own, by shelf, tallest first, a new sheet when one is full
  function sheets() {
    const list = [['exit.shut', 208, 180, 104, 116, {}, [exitShut, k => px({ cell: 40, lump: 3, dent: 1.2, roof: k })]], ...Object.keys(TOSS).filter(n => n !== 'dung').map(n => [n, 64, 64, 32, 32, {}, [TOSS[n], px({ lump: n === 'suds' ? .3 : .8, seed: 4.4 })]]), ...Object.keys(FEAST).map(n => ['feast.' + n, 124, 124, 62, 62, {}, [FEAST[n], px({ lump: 1, seed: 4.4 })]]),
      ['pop.0', 80, 80, 40, 40, {}, [burst(false), px({ lump: .5 })]], ['pop.1', 80, 80, 40, 40, {}, [burst(true), px({ lump: .5 })]], ['kengo.tuft', 28, 40, 14, 34, {}, [curl, px({ s: PX * .9, lump: .3 })]], ...(kind === 'mushroom' ? sumpCast(px) : [])].sort((a, b) => b[2] - a[2]);
    const shelves = []; for (const e of list) { let q = shelves.find(q => q.x + e[1] + GAP <= SHEET[0]); if (!q) shelves.push(q = { x: GAP, h: e[2], in: [] }); q.in.push([q.x, e]); q.x += e[1] + GAP; }
    let y0 = SHEET[1]; while (shelves.length) {
      const mine = []; let h = GAP; while (shelves.length && (!mine.length || h + shelves[0].h + GAP <= 480)) { const q = shelves.shift(); q.y = h; h += q.h + GAP; mine.push(q); } h = h + 3 & ~3;
      const pg = { name: kind + pages.length, size: [SHEET[0], h], O: [], y: y0 }; pages.push(pg); ({ O, size: [SW, SH] } = pg);
      for (const q of mine) for (const [x, [n, w, hh, ax, ay, more, ...parts]] of q.in) { ox = x; oy = q.y; Object.assign(spr(n, w, hh, ax, ay, ...parts.map(([b, o]) => [b, typeof o === 'function' ? o(SH - q.y) : o])), more).y += y0; }
      y0 += h;
    }
  }
  function wallSheets() {
  pages.push({ name: 'monkey1', size: SHEET2, O: [], y: SHEET[1] }, { name: 'monkey2', size: SHEET3, O: [], y: SHEET[1] + SHEET2[1] });
  // the second sheet. A monkey frame is given by how far he reaches from the anchor: left, right, up, down, in world px
  ({ O, size: [SW, SH] } = pages[1]); let first = Object.keys(frames).length;
  const boss = (n, l, r, u, d) => { const p = MONKEY[n], f = spr('monkey.' + n, (l + r) / 2, (u + d) / 2, l / 2, u / 2, [monkey(p), { s: PX / 2, cell: 26, dent: .8, lump: 3.4, seed: 12.6 }]); f.s = 2; [f.hx, f.hy] = grip(p); [f.bx, f.by] = rear(p); };
  ox = oy = GAP; boss('sit0', 202, 188, 406, 8); boss('sit1', 206, 188, 406, 8); boss('squat', 222, 212, 406, 8); boss('reach', 242, 198, 406, 12); boss('roar', 234, 230, 430, 12);
  ox = GAP; oy = 238; boss('wind', 292, 270, 434, 8); boss('hurt', 268, 216, 424, 8); boss('jump', 242, 258, 428, 24); boss('throw', 322, 326, 388, 14);
  ox = GAP; oy = 472; boss('pick', 184, 242, 332, 8); boss('out', 298, 278, 240, 14); spr('exit.shut', 208, 180, 104, 116, [exitShut, px({ cell: 40, lump: 3, dent: 1.2, roof: SH - oy })]);
  { const x = ox; for (const n in TOSS) { if (n === 'toss.boot') { ox = x; oy += 72; } spr(n, 64, 64, 32, 32, [TOSS[n], px({ lump: n === 'suds' ? .3 : .8, seed: 4.4 })]); } }
  const drop = pg => Object.keys(frames).slice(first).forEach(n => { frames[n].y += pg.y; }); drop(pages[1]);
  // the third
  ({ O, size: [SW, SH] } = pages[2]); first = Object.keys(frames).length;
  ox = oy = GAP; boss('walk0', 206, 224, 352, 12); boss('walk1', 228, 226, 364, 8); boss('eat0', 202, 192, 390, 8); boss('eat1', 206, 198, 382, 8);
  { const f = spr('monkey.roll', 168, 168, 84, 84, [curled, { s: PX / 2, cell: 26, dent: .8, lump: 3.4, seed: 12.6 }]); f.s = 2; f.hx = 88; f.hy = 90; f.bx = -64; f.by = 94; }
  ox = GAP; oy = 216; boss('pound0', 242, 194, 482, 8); boss('pound1', 218, 290, 356, 8); boss('moon', 234, 192, 352, 8);
  { const x = ox; for (const n in FEAST) spr('feast.' + n, 124, 124, 62, 62, [FEAST[n], px({ lump: 1, seed: 4.4 })]); ox = x; oy += 132; }
  spr('pop.0', 80, 80, 40, 40, [burst(false), px({ lump: .5 })]); spr('pop.1', 80, 80, 40, 40, [burst(true), px({ lump: .5 })]); spr('kengo.tuft', 28, 40, 14, 34, [curl, px({ s: PX * .9, lump: .3 })]);
  drop(pages[2]);
  }
}

/* ------------------------------------------------------------------ the darkroom */
const yieldNow = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

/* The finished pictures are kept between visits (IndexedDB), so only the first visit after a change has to bake. The key is a sum over everything the bake is
   made from: every lump, the shaders and the darkroom itself. No storage (private windows, a full disk, a slow disk): it simply bakes. */
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('storage is slow')), ms))]);
const cupboard = () => new Promise((ok, no) => { const q = indexedDB.open('flushed-sprites', 1); q.onupgradeneeded = () => q.result.createObjectStore('atlas'); q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
function version(p) {
  let a = 0x811c9dc5, b = 0x1b873593; const eat = v => { a = Math.imul(a ^ v, 0x01000193); b = Math.imul(b ^ v, 0x85ebca6b); b ^= b >>> 13; };
  const num = l => new Uint32Array(Float32Array.from(l, Number).buffer).forEach(eat), text = s => { for (let i = 0; i < s.length; i++) eat(s.charCodeAt(i)); };
  num([...p.size, p.y ? 1 : 0, p.O.length]); for (const o of p.O) { num(o.L); num([...o.at, ...o.R, o.s, o.seed, o.cell, o.dent, o.roof, o.lump]); }
  for (const s of [VS, TRACE, HEIGHT, BAKE, PRINT, ICON, String(bakeSprites), Q, SS, MAXN].map(String)) text(s);
  return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36);
}
let stuck = false;                       // it did not open the first time: do not wait for it again
/** fills shot (and icons, on the first sheet) of every sheet that is kept as it would come out now */
async function fetchKept(pages) {
  try {
    stuck = true; const db = await soon(cupboard(), 800); stuck = false;
    try {
      const st = db.transaction('atlas').objectStore('atlas'), pic = (d, w, h) => new ImageData(new Uint8ClampedArray(d), w, h);
      await soon(Promise.all(pages.map(p => new Promise((ok, no) => { const q = st.get(p.name); q.onerror = () => no(q.error); q.onsuccess = () => { const r = q.result; if (r && r.key === p.key) { p.shot = [pic(r.albedo, ...p.size), pic(r.relief, ...p.size)]; p.icons = {}; for (const n in r.icons) p.icons[n] = pic(r.icons[n], 64, 64); } ok(); }; }))), 3000);
    } finally { db.close(); }
  } catch {}
}
// put() takes its own copy at once, so this waits for the cupboard to open but not for the disk. 'last' is where everything was before round 7
async function keep(pages) {
  if (!stuck) try { const db = await soon(cupboard(), 800), t = db.transaction('atlas', 'readwrite'), st = t.objectStore('atlas'); t.oncomplete = t.onerror = t.onabort = () => db.close(); st.delete('last');
    for (const p of pages) { const I = {}; for (const n in p.icons) I[n] = p.icons[n].data.buffer; st.put({ key: p.key, albedo: p.shot[0].data.buffer, relief: p.shot[1].data.buffer, icons: I }, p.name); } } catch {}
}

/** -> { atlas: { albedo, relief }, frames, icons }. The five firing frames of Kengo also carry bx, by (where it comes out, relative to the anchor) and
    ba (which way, degrees, 0 = right, 90 = down). s: world px to one px of the atlas, 2 for the monkey and 1 for all else (x, y, w, h, ax, ay are px of the atlas).
    The monkey's frames carry hx, hy (the middle of what his throwing hand holds) and bx, by (his behind), from the anchor, in world px, y down. Every kengo.* frame carries tx, ty: where the root of kengo.tuft goes, from the anchor.
    opts.stage: a record of stages.js (none: the wall). Only that stage's cast is baked; its frames may carry glow (0..1: how much of it shines by itself), and shroom.* carry cx, cy, cw (the top
    of the cap, and how wide it is), fx, fy (the face) and sx, sy, sw, sh (the stalk: middle, width, height), from the anchor, in world px, y down. Every sheet is kept by itself.
    opts.cache = false: bake afresh and keep nothing. icons: finished 64 x 64 pictures of the heart and the power-ups. opts.log: an array that collects timings, for the test page. */
export async function bakeSprites(opts = {}) {
  const { pages, frames } = callSheet(opts.stage), keeping = opts.cache !== false; for (const p of pages) p.key = version(p);
  if (keeping) await fetchKept(pages);
  const todo = pages.filter(p => !p.shot), had = pages.length - todo.length; opts.log && had && opts.log.push(had + ' of ' + pages.length + ' sheets from the cupboard');
  if (!todo.length) { opts.progress && opts.progress(1, 'done'); return together(); }
  const T0 = performance.now(), mark = n => opts.log && opts.log.push(n + ' ' + Math.round(performance.now() - T0)), tell = (f, l) => opts.progress && opts.progress(f, l);
  const cv = document.createElement('canvas'); cv.width = cv.height = 4;
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('The sprite bake needs WebGL2, which this browser does not offer.');
  try {
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('The sprite bake needs float render targets, which this graphics card does not offer.');
    await develop(); if (keeping) await keep(todo); return together();
  } finally { const e = gl.getExtension('WEBGL_lose_context'); if (e && !gl.isContextLost()) e.loseContext(); }

  function together() {
    const aw = SHEET[0], ah = pages.reduce((n, p) => n + p.size[1], 0), paste = i => { const im = new ImageData(aw, ah); for (const p of pages) { im.data.set(p.shot[i].data, p.y * aw * 4); p.shot[i] = null; } return im; };
    return { atlas: { albedo: paste(0), relief: paste(1) }, frames, icons: pages[0].icons };
  }
  async function develop() {
    tell(.02, 'rolling out the clay');
    const par = gl.getExtension('KHR_parallel_shader_compile'), Pr = {};
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, vs = mk(gl.VERTEX_SHADER, VS);
    for (const [n, src] of Object.entries({ TRACE, HEIGHT, BAKE, PRINT, ICON })) { const p = gl.createProgram(), f = mk(gl.FRAGMENT_SHADER, src); gl.attachShader(p, vs); gl.attachShader(p, f); gl.linkProgram(p); Pr[n] = { p, f, u: {} }; }
    gl.bindVertexArray(gl.createVertexArray());
    const lost = () => { if (gl.isContextLost()) throw new Error('The graphics context was lost during the sprite bake.'); };
    // wait for the card without holding up the page
    const sync = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (;;) { await yieldNow(); lost(); const s = gl.clientWaitSync(f, 0, 0); if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED || s === gl.WAIT_FAILED) break; } gl.deleteSync(f); };
    const S = Q * SS, made = [];      // S: samples per sculpting cm
    const texture = (f, w, h) => { const t = gl.createTexture(); made.push(() => gl.deleteTexture(t)); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
    const fbo = (...ts) => { const f = gl.createFramebuffer(); made.push(() => gl.deleteFramebuffer(f)); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((t, i) => gl.COLOR_ATTACHMENT0 + i)); return f; };
    const loc = (P, k) => k in P.u ? P.u[k] : (P.u[k] = gl.getUniformLocation(P.p, k));
    const use = (n, tex) => { const P = Pr[n]; gl.useProgram(P.p); for (let i = 0; i < 4; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); } let i = 0; for (const k in tex) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[k]); gl.uniform1i(loc(P, k), i++); } gl.uniform1f(loc(P, 'uScale'), S); return P; };
    const target = (f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); }, tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
    // the driver finishes a shader on its first draw: spend that on one pixel. Then the picture in pieces
    const tiles = async (w, h, nx, ny) => { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); tri(); await sync(); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = Math.floor(w * i / nx), y = Math.floor(h * j / ny); gl.scissor(x, y, Math.floor(w * (i + 1) / nx) - x, Math.floor(h * (j + 1) / ny) - y); tri(); if (i % 4 === 3) await sync(); } gl.disable(gl.SCISSOR_TEST); };
    if (par) for (const n in Pr) while (!gl.isContextLost() && !gl.getProgramParameter(Pr[n].p, par.COMPLETION_STATUS_KHR)) await yieldNow();
    for (const n in Pr) { if (!gl.getProgramParameter(Pr[n].p, gl.LINK_STATUS)) { lost(); throw new Error('Sprite bake shader ' + n + ': ' + (gl.getShaderInfoLog(Pr[n].f) || gl.getProgramInfoLog(Pr[n].p))); } await yieldNow(); }
    mark('shaders'); tell(.4, 'modelling the cast');

    for (const p of todo) await page(p);
    mark('end'); tell(1, 'done');

    async function page(sheet) {
    const { O, size: [ow, oh], y: second } = sheet, icons = sheet.icons = {}, waking = sheet.name.startsWith('monkey') ? 'waking the monkey' : 'waking the big one';
    const w = ow * SS, h = oh * SS, say = (f, l) => tell(.4 + .6 / todo.length * (todo.indexOf(sheet) + f), l);
    for (const t of made.splice(0)) t();                 // the first sheet's pictures make room for the second's
    const g0 = texture(gl.RG32F, w, h), g1 = texture(gl.RGBA16F, w, h), g2 = texture(gl.RGBA8, w, h), gH = texture(gl.R16F, w, h), shot = fbo(g0, g1, g2);
    { const r = gl.createRenderbuffer(); made.push(() => gl.deleteRenderbuffer(r)); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); }

    mark('room'); /* 1. cut every object into tiles that only see the lumps near them; each list is a row of one texture */
    const work = [];
    for (const o of O) {
      const W = []; for (let i = 0; i < o.n; i++) { const b = i * 24, q = [0, 1, 2].map(j => o.L[b + 20 + j] * o.s), r = o.L[b + 23] * o.s, c = [0, 1, 2].map(j => o.at[j] + o.R[j * 3] * q[0] + o.R[j * 3 + 1] * q[1] + o.R[j * 3 + 2] * q[2]), m = (r + o.L[b + 16] * o.s * .4) * 104 + 2; W.push({ c, r, cut: o.L[b + 17] > .5, x0: c[0] * 100 - m, y0: c[1] * 100 - m, x1: c[0] * 100 + m, y1: c[1] * 100 + m }); }
      const body = W.filter(l => !l.cut), lo = k => Math.max(0, Math.min(...body.map(l => l[k]))), hi = (k, m) => Math.min(m, Math.max(...body.map(l => l[k])));
      const go = (x0, y0, x1, y1) => { if (x1 <= x0 || y1 <= y0) return; const idx = []; W.forEach((l, i) => { if (l.x1 > x0 && l.x0 < x1 && l.y1 > y0 && l.y0 < y1) idx.push(i); }); const dx = x1 - x0, dy = y1 - y0, big = Math.max(dx, dy);
        if ((big > 60 && idx.length > 3) || (idx.length > MAXN && big > 24)) { if (dx > dy) { const c = Math.round((x0 + x1) / 2); go(x0, y0, c, y1); go(c, y0, x1, y1); } else { const c = Math.round((y0 + y1) / 2); go(x0, y0, x1, c); go(x0, c, x1, y1); } return; }
        const near = idx.slice(0, MAXN), firm = near.filter(i => !W[i].cut); if (!firm.length) return; const X = Math.floor(x0 * S), Y = Math.floor(y0 * S);
        work.push({ o, idx: near, soft: Math.max(...firm.map(i => o.L[i * 24 + 16])), f: Math.max(...firm.map(i => W[i].c[2] + W[i].r)), b: Math.min(...firm.map(i => W[i].c[2] - W[i].r)), sc: [X, Y, Math.ceil(x1 * S) - X, Math.ceil(y1 * S) - Y] }); };
      go(lo('x0'), lo('y0'), hi('x1', ow / Q), hi('y1', o.roof));
    }
    const rows = new Float32Array(MAXN * 24 * work.length); work.forEach((p, r) => p.idx.forEach((i, j) => { for (let q = 0; q < 24; q++) rows[(r * MAXN + j) * 24 + q] = p.o.L[i * 24 + q]; }));
    const tP = texture(gl.RGBA32F, MAXN * 6, work.length); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAXN * 6, work.length, gl.RGBA, gl.FLOAT, rows);
    target(shot, w, h); gl.clearBufferfv(gl.COLOR, 0, [0, -1, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
    let P = use('TRACE', { tP }), last = null; gl.enable(gl.DEPTH_TEST); gl.enable(gl.SCISSOR_TEST);
    for (let i = 0; i < work.length; i++) { const p = work[i], o = p.o, u = k => loc(P, k);
      if (last !== o) { last = o; gl.uniform3fv(u('uA'), o.at); gl.uniformMatrix3fv(u('uR'), false, o.R); gl.uniform1f(u('uSc'), o.s); gl.uniform1f(u('uSeed'), o.seed); gl.uniform1f(u('uLump'), o.lump); gl.uniform1f(u('uId'), o.id); gl.uniform1f(u('uNear'), second ? .12 : .4); }   // row-major R read as column-major = its inverse
      gl.scissor(...p.sc); gl.uniform1i(u('uRow'), i); gl.uniform1i(u('uN'), p.idx.length); gl.uniform1f(u('uSoft'), p.soft); gl.uniform1f(u('uFront'), p.f + .1); gl.uniform1f(u('uBack'), p.b - .1); tri();
      if (i === 0 || i % (second ? 72 : 24) === 23) { await sync(); say(.6 * i / work.length, second ? waking : 'modelling the cast'); } }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); await sync(); mark('trace(' + work.length + ')'); say(.6, 'leaving thumb prints');

    /* 2. what hands leave behind, then colour and relief, then straight alpha */
    const uO = new Float32Array(512); O.forEach((o, i) => uO.set([o.seed, o.cell, o.dent, 0], i * 4));
    P = use('HEIGHT', { g0, g2 }); gl.uniform4fv(loc(P, 'uO[0]'), uO); target(fbo(gH), w, h); await tiles(w, h, 8, 2); mark('marks'); say(.75, 'painting the faces');
    const c = texture(gl.RGBA16F, ow, oh), r = texture(gl.RGBA16F, ow, oh);
    P = use('BAKE', { g0, g1, g2, gH }); gl.uniform1f(loc(P, 'uAoR'), .12); gl.uniform4fv(loc(P, 'uO[0]'), uO); target(fbo(c, r), ow, oh); await tiles(ow, oh, 8, 3); mark('colour'); say(.9, 'dressing the actors');
    const f = fbo(texture(gl.RGBA8, ow, oh), texture(gl.RGBA8, ow, oh)); use('PRINT', { tC: c, tR: r }); target(f, ow, oh); tri(); await sync();
    if (!second) {                                       // the panels' pictures: a column of 64 x 64 tiles
    const names = Object.keys(frames).filter(n => n === 'heart' || n.startsWith('pu.')), fi = fbo(texture(gl.RGBA8, 64, 64 * names.length));
    P = use('ICON', { g0, g1, g2, gH }); gl.uniform1f(loc(P, 'uAoR'), .12); gl.uniform4fv(loc(P, 'uO[0]'), uO); gl.bindFramebuffer(gl.FRAMEBUFFER, fi);
    for (let i = 0; i < names.length; i++) { const q = frames[names[i]]; gl.viewport(0, i * 64, 64, 64); gl.uniform2i(loc(P, 'uAt'), (q.x + q.ax - 24) * SS, (oh - q.y - q.ay - 24) * SS); gl.uniform1i(loc(P, 'uRowY'), i * 64); tri(); if (i % 4 === 0) await sync(); }
    await sync(); names.forEach((n, i) => { const im = icons[n] = new ImageData(64, 64); gl.readPixels(0, i * 64, 64, 64, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(im.data.buffer)); }); mark('icons'); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    const read = i => { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); const im = new ImageData(ow, oh); gl.readPixels(0, 0, ow, oh, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(im.data.buffer)); return im; };
    sheet.shot = [read(0), read(1)]; const err = gl.getError(); if (err) { lost(); throw new Error('The sprite bake failed (gl error ' + err + ').'); }
    }
  }
}

// for live.js, which moves the same figures by the same numbers
export { C, Q, turn, along, Clay, POSES, MONKEY, monkey, curled };
