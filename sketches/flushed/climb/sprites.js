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

/* ------------------------------------------------------------------ the Boiler Room's cast (round 8) */
/* Everything here stands on warm brick, so the dark things carry a bright one (orange, cream, brass) and the fire is yellow in the middle.
   B: the Boiler Room's own colours. */
const B = {
  coal: [62, 53, 60], coalL: [98, 86, 94], coalD: [38, 30, 38], hot: [255, 122, 26], hotL: [255, 206, 74], red: [232, 62, 30], ash: [150, 136, 134], ashL: [196, 184, 178],
  steam: [240, 245, 246], steamD: [208, 222, 228], scald: [140, 220, 230], brass: [226, 168, 66], brassD: [152, 98, 40], copper: [204, 108, 66], iron: [64, 74, 104], ironL: [104, 118, 150], ironD: [34, 38, 58],
  verd: [92, 176, 152], valve: [214, 40, 40], tag: [84, 196, 92], wood: [196, 134, 82], steel: [150, 162, 174], cap: [62, 146, 160], capD: [38, 100, 116], scarf: [214, 48, 44],
  momo: [118, 134, 178], momoD: [86, 100, 146], momoB: [84, 108, 196], momoP: [246, 178, 104], momoW: [222, 226, 236]
};
// a lump with corners: boxes laid through each other. col by turns
const rock = (k, x, y, z, r, n, seed, cols, o) => { for (let i = 0; i < n; i++) { const a = Math.sin(seed + i * 2.1), b = Math.sin(seed * 1.7 + i * 3.7), c = Math.sin(seed * 2.3 + i * 1.3); k.box([x + a * r * .34, y + b * r * .32, z + c * r * .14], [r * (.6 + .16 * b), r * (.48 + .14 * c), r * (.56 + .1 * a)], r * .15, cols[i % cols.length], en({ k: r * .05, rot: [a * 50, b * 50, i * 41 + seed * 57], ...o })); } };
const flame = (k, x, y, z, w, h, lean, col, o) => k.coil([x, y, z], [x - lean * .6, y + h * .5, z], [x + lean, y + h, z], w, w * .12, col, en({ k: w * .3, ...o }));

// a lump of coal in a bad mood. p as for the soap
const cinder = p => k => {
  p.feet.forEach(([x, y, a], i) => k.coil([x * .9, 13, -4], [x, 9, -3], [x, y + 4, i ? 1 : -4], 3.4, 3.2, B.ironD, EN).ball([x + 2, y + 3.6, i ? 4 : -3], [7, 3.9, 5.6], B.iron, en({ rot: [0, 0, a], k: 2 })));
  k.on([0, 7 + p.bob, 0], [0, 18, p.lean]);
  k.box([-2, 13, 0], [22, 12, 11], 4, B.coal, en({ rot: [0, 0, 5] })).box([4, 14, 1], [19, 13.4, 11], 4, B.coal, en({ k: 1, rot: [10, 14, -14] })).box([-10, 19, 0], [11, 9, 10], 3, B.coalL, en({ k: 1, rot: [0, 20, 28] })).box([12, 22, -2], [8, 7, 8], 2.6, B.coalL, en({ k: 1, rot: [0, 0, 36] }));
  for (const q of [[[-23, 17, 9], [-16, 13, 15], [-14, 4, 13]], [[-16, 13, 13], [-11, 20, 13], [-12, 28, 8]], [[4, 30, 8], [6, 25, 12], [1, 22, 14]], [[21, 9, 8], [17, 6, 13], [13, 1, 11]]]) k.coil(...q, 1.9, 1.3, B.hot, { cut: 1, k: 1, mat: 3 }).coil(...q, 1.3, .8, B.hotL, EN);
  eye(k, 1.5, 15, 13.6, 5.2, 1.5, -.9); eye(k, 14, 15, 11.6, 4.9, 1.4, -.9);
  k.coil([-5, 22.6, 14], [2, 21, 18], [6.6, 16.8, 18.4], 2.1, 2, B.coalD, EN).coil([20.4, 22, 10.6], [15, 20.6, 15.8], [10, 16.8, 17], 2.1, 2, B.coalD, EN);
  k.coil([2, 5, 13.6], [8, 9.4, 15.6], [14.4, 5, 12.4], 1.7, 1.7, B.hotL, EN);
  k.on();
};
const cinderFlat = k => {
  k.ball([-20, 3, 6], [7, 3, 5], B.iron, EN).ball([22, 3, 6], [7, 3, 5], B.iron, EN);
  k.box([-9, 7, 0], [21, 5.6, 12], 3, B.coal, en({ rot: [-10, 0, 5] })).box([13, 7, 0], [18, 6, 12], 3, B.coalL, en({ rot: [-10, 0, -7], k: 1 }));
  for (const [x, y, r, s] of [[-31, 5, 5, 1], [32, 4.6, 5, 2], [-24, 14, 3.6, 3], [27, 13.6, 3, 4]]) rock(k, x, y, 2, r, 2, s, [B.coal]);
  k.coil([-24, 9, 11.4], [-17, 5, 14], [-12, 10, 13], 1.5, 1.1, B.hot, EN).coil([2, 14, 8], [4, 9, 13], [1, 4, 14], 1.6, 1.1, B.hot, EN);
  for (const x of [-4.6, 12]) crossed2(k, x, 7.6, 15.6, 2.8, 1.4, C.white); k.ball([4.6, 3.6, 15.4], [2.8, 1.6, 1.6], B.hotL, EN);
};
const crossed2 = (k, x, y, z, q, r, c) => k.rod([x - q, y + q, z], [x + q, y - q, z], r, r, c, EN).rod([x + q, y + q, z], [x - q, y - q, z], r, r, c, EN);

// a flame with ideas. w, h: half its width and height, y: where its middle is, tip: where the top of it is going; tongues: the small ones round it
const ember = p => k => {
  const { w, h, y } = p; k.on([0, 0, 0], [0, 14, p.lean]);
  k.ball([0, y, 0], [w, h, 15], B.red, EN).coil([-1, y + h * .35, 0], [p.tip[0] * .1 + 5, y + h + 9, 0], [p.tip[0], p.tip[1], 0], w * .66, 1.6, B.red, en({ k: 8 }));
  for (const [x, v, dx, dy, r] of p.tongues) k.coil([x, y + v, 0], [x + dx * .7, y + v + dy * .3, 1], [x + dx, y + v + dy, 0], r, 1, B.red, en({ k: 5 }));
  k.ball([1, y - 1, 5], [w * .82, h * .84, 13], B.hot, en({ k: 2 })).coil([0, y + h * .3, 5], [3, y + h * .9, 5], [p.tip[0] * .5, y + (p.tip[1] - y) * .72, 3], w * .46, 1.4, B.hot, en({ k: 5 }));
  k.ball([3, y - h * .2, 9], [w * .64, h * .66, 11], B.hotL, en({ k: 2 }));
  orb(k, -2, y + h * .16, 17.6, 4.7, .8, p.look); orb(k, 9.8, y + h * .16, 15.8, 4.5, .8, p.look);
  k.ball([4.4, y - h * .4, 18.6], [5, p.gape, 2.6], C.void, EN).ball([4.8, y - h * .4 - p.gape * .5, 20], [3, p.gape * .4, 1.6], C.rose, EN);
  k.on();
};
// put out: a puff of smoke, with the last of it still red
const emberFlat = k => {
  k.ball([0, 3.4, 4], [27, 3.6, 12], B.coal, EN).ball([-7, 5, 10], [6, 2, 4], B.hot, EN).ball([13, 5, 9], [5, 1.8, 4], B.hot, EN);
  for (const [x, y, r] of [[-23, 8, 8], [-10, 13, 10], [6, 14, 10.6], [21, 9, 8.4], [-32, 5, 4.6], [31, 5, 4.6]]) k.ball([x, y, 0], [r, r * .8, r], x % 2 ? B.ashL : B.ash, { k: 3 });
  k.coil([-8, 18, 0], [-14, 24, 1], [-6, 26, 2], 4.4, 1.8, B.ashL, { k: 3 });
  for (const x of [-4, 10]) crossed(k, x, 13, 10, 2.8, 1.4); k.ball([3, 7.4, 11.4], [2.6, 1.6, 1.4], C.void, EN);
};
// a puff of steam with a face. It is made softer than clay afterwards (SOFT)
const wisp = (a, b, t) => k => {
  k.on([0, 0, 0], [0, 10, t]);
  k.ball([0, -1, 0], [19 * a, 17 * b, 15], B.steam, EN); for (const [x, y, r] of [[-15, -7, 9], [-14, 7, 10], [-2, 15, 10.4], [11, 11, 9.6], [16, -2, 8.6], [8, -13, 8.6], [-5, -14, 8.6]]) k.ball([x * a, y * b, 0], [r, r, 9], B.steam, en({ k: 3 }));
  k.coil([-18 * a, -9, 0], [-25 * a, -12, 0], [-24 * a, -3, 0], 5, 2, B.steamD, en({ k: 3 }));
  orb(k, -4, 2, 14.4, 4.5, .5); orb(k, 7.6, 2, 13.6, 4.3, .5);
  k.ball([2, -5.4, 15], [2.9, 2.7, 1.6], C.void, EN).ball([-9, -4, 13], [2.8, 1.9, 1.3], C.cheek, EN).ball([12, -4, 11.6], [2.6, 1.9, 1.3], C.cheek, EN);
  k.on();
};
const wispPop = k => { for (let i = 0; i < 9; i++) { const a = i * .698 + .2, r = 22 + 4 * Math.sin(i * 5.1), c = Math.cos(a), s = Math.sin(a), q = 6.4 + 1.6 * Math.sin(i * 3); k.ball([c * r, s * r, 0], q, B.steam, EN).coil([c * r, s * r, 0], [c * (r + 5) - s * 4, s * (r + 5) + c * 4, 0], [c * (r + 6) - s * 9, s * (r + 6) + c * 9, 0], q * .7, 1.6, B.steamD, en({ k: 2 })); }
  orb(k, -5, 1.4, 4, 4.3, 0, .6); orb(k, 5.4, 2.8, 4, 4.3, 0, .6); };
const sparkBall = k => {
  for (const [y, l, r, c] of [[6, 20, 6, B.red], [-5, 19, 5.4, B.red], [1, 25, 6.4, B.hot], [9, 14, 3.4, B.hotL], [-8, 13, 3, B.hotL]]) k.coil([0, y * .7, -2], [-l * .6, y, -2], [-l, y * 1.5, -2], r, .8, c, en({ k: 2 }));
  rock(k, 5, 0, 2, 11.5, 3, 2.2, [B.hot]); for (const [x, y, z, r] of [[1, 6, 9, 4.6], [11, -2, 9, 4.4], [2, -7, 8, 3.6]]) k.ball([x, y, z], [r, r * .8, 2.6], B.coal, en({ k: .6 }));
  k.ball([7, 5, 11], [2.4, 2, 1.8], B.hotL, EN).ball([4, -1, 12.4], [3, 2, 1.6], B.hotL, EN).ball([-17, 14, 0], 1.7, B.hotL, EN).ball([-20, -12, 0], 1.5, B.hot, EN);
};
const scald = k => { k.ball([0, -3.4, 0], [6.6, 6.4, 6.2], B.scald, EN).coil([0, -2, 0], [0, 3, 0], [.6, 9.4, 0], 5.8, .8, B.scald, en({ k: 2 })).coil([-3.4, -4.6, 4.8], [-3.6, -1.6, 5], [-2.2, 1, 4.2], 1.1, .8, C.white, EN); };
const scaldSplat = k => {
  k.ball([0, -5, 0], [15.4, 2.6, 9], B.scald, EN);
  for (const [x, y, x1, y1, q] of [[-9, -4, -16, 2, 2], [-4, -4, -7, 4, 1.9], [8, -4, 14.6, 1.6, 2]]) k.coil([x, y, 3], [x + (x1 - x) * .3, y + (y1 - y) * .6, 4], [x1, y1, 4], 2.4, q, B.scald, en({ k: 2 }));
  k.coil([2, -2, 0], [8, 5, 0], [2, 9, 0], 3.2, 2.8, B.steam, EN).coil([2, 9, 0], [-3, 13, 0], [3, 17, 0], 2.8, 1.2, B.steam, en({ k: 1 })).ball([-3, -3.2, 8], [3, .9, 1], C.white, EN);
};
// a jagged lump of slag, point down. y0: where the point is; hit: it has landed
const clinker = (y0, hit) => k => {
  k.on([0, y0, 0]); const c = [B.coal, B.coalL, B.coal, [112, 84, 84]];
  for (const [x, y, w, h, d, a, b, i] of [[0, 70, 19, 12, 13, 12, 10, 0], [-7, 60, 13, 15, 12, -22, 30, 1], [8, 56, 12, 16, 12, 24, -24, 2], [-1, 42, 13, 15, 11, 38, 12, 3], [4, 32, 9, 14, 9, -12, 30, 0], [-1, 20, 6.6, 14, 7, 8, -20, 1], [0, 8, 3.4, 9, 4, 0, 40, 2]]) k.box([x, y, 0], [w, h, d], 2, c[i], en({ rot: [8, b, a], k: 1 }));
  for (const [x, y, a] of [[-15, 78, 24], [2, 84, -8], [15, 76, -34]]) k.coil([x * .7, y - 10, 0], [x, y - 4, 0], [x - Math.sin(a * .01745) * 9, y + 5, 2], 6.4, 1.6, c[2], en({ k: 1 }));
  for (const [x, y, z, r] of [[-8, 66, 12, 3], [7, 60, 13, 3.6], [0, 47, 12, 2.6], [11, 73, 11, 2.2]]) k.ball([x, y, z], [r, r, 3], B.coalD, { cut: 1, k: 1, mat: 3 });
  k.coil([-10, 54, 12], [-3, 53, 14], [1, 60, 14], 1.4, 1, B.red, EN).coil([4, 38, 11], [1, 32, 11], [4, 26, 9], 1.3, .9, B.red, EN);
  if (hit) for (const [x, y, r, s] of [[-17, 5, 6, 1], [16, 4.6, 6.4, 2], [-8, 4, 4.6, 3], [9, 3.6, 4.4, 5]]) rock(k, x, y, 10, r, 2, s, [B.ash, B.ashL]);
  k.on();
};

// a bare bulb in a wire guard. The origin is the middle of the glass, and it hangs from the same place as the other lamps
const bulb = k => k.ball([0, -2, 0], [15.6, 16, 15.6], C.white, { mat: 4 }).coil([0, 4, 0], [0, 12, 0], [0, 20, 0], 12.6, 8.4, C.white, { mat: 4, k: 6 });
const guard = k => {
  for (let i = 0; i < 6; i++) { const a = i * 1.0472 + .5236, c = Math.cos(a), s = Math.sin(a); k.coil([c * 11, 20, s * 11], [c * 31, 4, s * 31], [c * 13, -17, s * 13], 1.5, 1.5, B.brass, EN).coil([c * 13, -17, s * 13], [c * 6, -23, s * 6], [0, -24, 0], 1.5, 1.5, B.brass, EN); }
  k.ring([0, 2, 0], 21.4, 1.6, B.brass, en({ rot: [90, 0, 0] })).ring([0, -15, 0], 14.4, 1.5, B.brass, en({ rot: [90, 0, 0] })).ball([0, -25, 0], [3, 2.6, 3], B.brass, EN);
  k.disc([0, 24, 0], 12.4, 5.4, 2, B.iron, en({ rot: [90, 0, 0] })).ring([0, 20, 0], 12, 2.2, B.brass, en({ rot: [90, 0, 0] })).coil([0, 28, 0], [0, 33, 0], [0, 38, 0], 8, 4, B.iron, en({ k: 3 })).coil([0, 36, 0], [1.6, 43, 0], [0, 53, 0], 2.4, 2.2, C.ink, EN);
};
// a brass pipe mouth; the origin is the middle of its mouth
const spoutBrass = k => {
  k.disc([0, 33, -16], 27, 5, 3, B.iron, EN); for (let i = 0; i < 6; i++) { const a = i * 1.0472 + .52; k.ball([Math.cos(a) * 22.6, 33 + Math.sin(a) * 22.6, -10.6], [2.8, 2.8, 2], B.brass, EN); }
  k.coil([0, 33, -18], [0, 35, 4], [0, 2, 4], 18, 17, B.brass, EN).ball([-7, 46, 2], [7, 3.4, 5], B.verd, en({ k: 2 })).ring([0, 17, 4], 17.4, 2.4, B.copper, en({ rot: [90, 0, 0] })).box([0, -30, 0], [60, 30, 60], 1, C.void, { cut: 1, k: .6, mat: 3 });
  k.on([0, 4.4, 4], [-14, 0, 0]); k.disc([0, -9, 0], 15.4, 14, 2, C.void, { cut: 1, k: 1.5, rot: [90, 0, 0] }).ring([0, 0, 0], 20.6, 5, B.brass, en({ rot: [90, 0, 0], k: 1 })); k.on();
};
// a round grate let into a ledge, seen a little from above. The origin is the middle of its top
const vent = k => {
  k.on([0, 0, 0], [26, 0, 0]); k.disc([0, -4, 0], 36, 4.6, 2, B.iron, en({ rot: [90, 0, 0] })).disc([0, 0, 0], 28, 5, 1, C.void, { cut: 1, k: .8, mat: 3, rot: [90, 0, 0] }).disc([0, -7, 0], 28, 1.4, 1, C.void, en({ rot: [90, 0, 0] }));
  k.ring([0, 0, 0], 31.4, 3.4, B.ironL, en({ rot: [90, 0, 0], k: 1 })); for (const x of [-18, -6, 6, 18]) { const z = Math.sqrt(29 * 29 - x * x); k.rod([x, -.6, -z], [x, -.6, z], 2.7, 2.7, B.ironL, EN); }
  for (let i = 0; i < 8; i++) { const a = i * .7854 + .39; k.ball([Math.cos(a) * 32, 2.6, Math.sin(a) * 32], [2.2, 1.6, 2.2], B.brass, EN); } k.on();
};
// steam: lumps of it; how soft and how thick it is comes afterwards (SOFT)
const steam = g => k => {
  if (g === 0) { k.ball([0, -2, 0], [15, 14, 12], B.steam, EN); for (const [x, y, r] of [[-11, 4, 9], [2, 10, 10.6], [12, 1, 9], [4, -10, 8.6], [-9, -9, 8]]) k.ball([x, y, 0], r, B.steam, en({ k: 2 })); }
  else if (g === 1) { k.ball([0, -2, 0], [21, 19, 13], B.steam, EN); for (const [x, y, r] of [[-19, 2, 12.6], [-10, 17, 13], [8, 19, 13.4], [20, 6, 12.6], [16, -13, 12], [-1, -19, 12], [-16, -13, 11]]) k.ball([x, y, 0], r, B.steam, en({ k: 2.4 })); k.coil([22, 14, 3], [31, 20, 3], [25, 28, 3], 6, 2.6, B.steam, en({ k: 3 })); }
  else { k.ball([-2, 0, 0], [22, 21, 8], B.steam, EN); for (const [x, y, r] of [[-23, 8, 10], [-13, 23, 9.6], [9, 25, 11], [26, 12, 10], [22, -12, 10.4], [3, -25, 9.4], [-20, -14, 9.4]]) k.ball([x, y, 0], r, B.steam, en({ k: 5 })).coil([x, y, 0], [x * 1.25 - y * .15, y * 1.25 + x * .15, 0], [x * 1.3 - y * .5, y * 1.3 + x * .5, 0], r * .66, 1.6, B.steam, en({ k: 3 })); }
};
/* a blast of it going right, 220 long and the same at both ends: every lump comes again 220 further on, and what is past the ends is cut off */
const jet = t => k => {
  const all = f => { for (const d of [-220, 0, 220]) f(d); };
  k.rod([-40, 0, -2], [260, 0, -2], 20, 20, B.steam, EN);
  for (let i = 0; i < 10; i++) { const x = (i * 22 + t * 11) % 220, up = i % 2 ? 1 : -1, r = 11 + 2.4 * Math.sin(i * 2.7 + t * 2); all(d => { if (x + d > -40 && x + d < 260) k.ball([x + d, up * (17 + 3 * Math.sin(i * 1.9 + t)), 0], [r * 1.3, r, 10], B.steam, en({ k: 3 })).coil([x + d, up * 23, 2], [x + d + 15, up * 32, 2], [x + d + 27, up * 25, 2], 5.4, 2, B.steam, en({ k: 3 })); }); }
  for (let i = 0; i < 5; i++) { const x = (i * 44 + 14 + t * 24) % 220, y = 13 * Math.sin(i * 2.6 + t); all(d => { if (x + d > -60 && x + d < 270) k.coil([x + d - 20, y, 16], [x + d, y + 3, 19], [x + d + 22, y - 1, 16], 2.4, 4, C.white, en({ k: 4 })); }); }
  k.box([-60, 0, 0], [60, 80, 80], .1, B.steam, { cut: 1, k: .1, mat: 3 }).box([280, 0, 0], [60, 80, 80], .1, B.steam, { cut: 1, k: .1, mat: 3 });
};
// a valve wheel. a: how far it is turned; done: a green tag on it
const wheel = (k, R, r, a, col) => { k.ring([0, 0, 8], R, r, col, EN); for (let i = 0; i < 5; i++) { const t = (a + i * 72) * .01745, c = Math.cos(t), s = Math.sin(t); k.coil([0, 0, 9], [c * R * .5, s * R * .5, 11], [c * R, s * R, 8], r * .8, r * .72, col, EN).ball([c * (R + r * .4), s * (R + r * .4), 9], [r * 1.35, r * 1.35, r * 1.2], col, en({ k: 1 })); } k.ball([0, 0, 10], [r * 2, r * 2, r * 1.6], B.brass, EN).ball([0, 0, 10 + r * 1.5], [r * .9, r * .9, r * .5], B.brassD, EN); };
const valve = (a, done) => k => {
  k.disc([0, 0, -13], 19, 4, 2, B.iron, EN).rod([0, 0, -14], [0, 0, 8], 7, 5, B.copper, EN); for (const t of [45, 135, 225, 315]) k.ball([Math.cos(t * .01745) * 14, Math.sin(t * .01745) * 14, -9], [2, 2, 1.6], B.brass, EN);
  k.on([0, 0, 0], [8, -14, 0]); wheel(k, 25, 4.4, a, B.valve); k.on();
  if (done) { k.coil([6, -4, 18], [12, -12, 21], [13, -18, 20], 1, 1, C.white, EN).box([15, -24, 19], [8.4, 9.4, 1.8], 1.6, B.tag, en({ rot: [0, 0, 12] })).coil([10.6, -24, 21], [13, -29, 22], [20, -19, 21], 1.3, 1.3, C.white, EN); }
};
const coal = hot => k => {
  rock(k, 0, 0, 0, 20.5, 7, 1.4, hot ? [B.hot] : [B.coal, B.coalL]);
  if (hot) { for (const [x, y, z, r, s] of [[-9, 8, 14, 7, 1], [9, 5, 14, 6, .8], [-3, -10, 14, 6.6, .9], [12, -9, 10, 4.6, 1], [-16, -4, 8, 4, 1]]) k.ball([x, y, z], [r, r * .72 * s, 3], B.coal, en({ k: .8, rot: [0, 0, x * 9] })); k.coil([-14, 1, 14], [0, 0, 18], [6, 14, 13], 2.2, 1.4, B.hotL, EN).coil([2, -2, 17], [8, -4, 17], [4, -16, 12], 2, 1.2, B.hotL, EN); }
  else for (const q of [[[-14, 9, 11], [-7, 13, 13], [0, 11, 14]], [[6, -6, 15], [11, -3, 14], [15, 3, 10]]]) k.coil(...q, 1, 1.8, [168, 158, 172], EN);
};

/* the furnace door: iron round a hole with the fire in it. f: 2 roaring, 1 sulking, 0 out; t: which of the two */
const fireDoor = (f, t) => k => {
  k.box([0, 0, -6], [62, 51, 9], 15, B.iron, EN).box([0, -3, 0], [47, 35, 22], 14, C.void, { cut: 1, k: 1, mat: 3 }).box([0, -3, -15], [49, 37, 3], 8, f === 2 ? [150, 34, 20] : f ? [74, 22, 24] : [24, 16, 26], EN);
  if (f === 2) { k.ball([0, -30, -8], [44, 14, 7], B.hot, EN); const F = t ? [[-36, 34, -8, 12], [-20, 60, 7, 14], [0, 48, -9, 15], [19, 64, 8, 14], [36, 40, -5, 11]] : [[-36, 46, 7, 12], [-18, 50, -9, 14], [2, 66, 8, 15], [21, 46, -8, 14], [36, 50, 6, 11]];
    F.forEach(([x, h, l, w]) => flame(k, x, -30, -7, w, h, l, B.hot)); F.forEach(([x, h, l, w]) => flame(k, x * .92, -32, 0, w * .6, h * .64, l * .7, B.hotL)); }
  else if (f) { for (const [x, h, l, w] of t ? [] : [[-20, 24, 5, 9], [0, 32, -6, 10], [19, 20, 4, 8]]) { flame(k, x, -31, -6, w, h, l, B.red); flame(k, x, -32, -1, w * .55, h * .55, l * .6, B.hot); } }
  for (const [x, y, r, s] of [[-32, -32, 11, 1], [-13, -34, 12, 2], [7, -33, 12, 3], [27, -33, 12, 4]]) { rock(k, x, y, 0, r, 2, s, f === 2 ? [B.hot, B.red] : f ? [B.red, B.coal] : [B.coal, B.coalL]); }
  if (!f) k.coil([4, -24, 6], [18, -8, 8], [3, 4, 8], 5, 6, B.ash, EN).coil([3, 4, 8], [-12, 16, 9], [5, 27, 8], 6, 4.6, B.ashL, en({ k: 2 })).coil([5, 27, 8], [18, 36, 8], [8, 45, 7], 4.6, 1.8, B.ashL, en({ k: 2 }));
  for (let i = 0; i < 5; i++) k.rod([-32 + i * 16, -48, 6], [-32 + i * 16, -30, 7], 3, 2.6, B.ironL, EN); k.rod([-44, -30, 6], [44, -30, 6], 3, 3, B.ironL, en({ k: 1 }));
  k.box([0, 43, 4], [40, 5.6, 5], 3.6, B.brass, EN); for (const [x, y] of [[-53, 40], [53, 40], [-55, 0], [55, 0], [-53, -40], [53, -40]]) k.ball([x, y, 4], [4, 4, 3], B.brass, EN);
  for (const y of [22, -22]) k.box([-60, y, 0], [6, 9, 8], 3, B.ironL, EN); k.ball([60, 4, 6], [5, 10, 5], B.brass, EN);
};
// the mouth of a wide flue, opening to the right and a little toward us. fill: 0 clear, 1 half stuffed, 2 plugged. The origin is the middle of the mouth
const flue = fill => k => {
  k.on([0, 0, 0], [0, 52, 0]);
  k.disc([0, 0, -39], 38, 36, 2, B.copper, EN).disc([0, 0, -72], 47, 5, 2, B.iron, EN).ring([0, 0, -38], 38, 5, B.brass, EN).coil([-14, 40, -60], [-6, 42, -52], [4, 38, -56], 6, 5, B.verd, en({ k: 2 })).disc([0, 0, 0], 48, 7, 4, B.iron, EN).disc([0, 0, 6], 34, 34, 2, C.void, { cut: 1, k: 1, mat: 3 }).disc([0, 0, -30], 36, 3, 1, C.void, EN).ring([0, 0, 6], 38, 5, B.brass, EN);
  for (let i = 0; i < 8; i++) { const a = i * .7854 + .39; k.ball([Math.cos(a) * 45, Math.sin(a) * 45, 7], [3, 3, 2.2], B.ironL, EN); }
  if (fill === 1) { for (const [x, y, z, r] of [[-16, -20, -4, 15], [14, -20, -3, 16], [0, -14, 0, 15], [-20, -8, -8, 11], [22, -8, -8, 11], [3, -4, -6, 11]]) k.ball([x, y, z], [r, r * .8, 12], C.choc, en({ k: 2 })); k.ball([-4, -10, 11], [4, 1.6, 1.4], C.caramel, EN); }
  if (fill === 2) { k.ball([0, 0, -2], [34, 34, 14], C.choc, EN).ring([0, -2, 10], 22, 9.4, C.choc, en({ k: 2 })).ring([1, 0, 17], 11, 8.6, C.choc, en({ k: 1.4 })).coil([-3, 0, 19], [6, 3, 30], [3, 11, 34], 8, 1.6, C.choc, en({ k: 2 })).coil([-17, 11, 20], [-10, 18, 21], [0, 19, 20], 1.4, 1.8, C.caramel, EN); for (const [x, y] of [[-24, -25], [27, -22], [6, -34]]) k.ball([x, y, 8], [7, 9, 6], C.choc, en({ k: 2 })); }
  k.on();
};

/* ---- the Stoker: a fat fire salamander who keeps the furnace. A WIP: swap stoker() and its poses, and nothing else has to know.
   In world px, put at scale PX / 2 like the monkey; the origin is the floor under the middle of his body, y up, in the picture's own axes.
   hip, chest: the two lumps his body is made of ([middle], [radii]); front: which way his belly looks; head, turn; legs: [knee, foot, toes: 1 right, -1 left, 0 to us]; arms: [elbow, hand, how, angle];
   tail: points from the root out, fat: how thick at the root; shovel: [end of the handle, blade, how heaped, blade's tilt]; cold: his colours have gone. */
const FIRE = { skin: [50, 43, 52], spot: [255, 190, 40], belly: [248, 218, 164], cheek: [244, 96, 76], lid: [214, 112, 28] };
// (bluer than it need be on paper: the room's amber bulbs take most of it back)
const COLD = { skin: [66, 100, 164], spot: [150, 172, 204], belly: [176, 208, 246], cheek: [136, 150, 214], lid: [104, 130, 176] };
const UP = { hip: [[0, 92, 0], [88, 84, 74]], chest: [[4, 178, 0], [68, 62, 56]], front: [.5, -.05, .86], legs: [[[-66, 56, 40], [-56, 0, 46], 0], [[78, 56, 30], [70, 0, 40], 1]], fat: 46 };
const FOUR = { down: 1, hip: [[-72, 84, 0], [78, 62, 66]], chest: [[48, 90, 0], [72, 58, 62]], front: [0, -1, .08], fat: 44 };
const STOKER = {
  sleep: { hip: [[-34, 76, -6], [112, 74, 70]], chest: [[56, 66, 0], [72, 60, 60]], front: [.3, -.9, .3], head: [82, 60, 66], turn: [8, 20, -9], eyes: 'shut', mouth: 'smile', capAt: [8, 0, -8], legs: [[[-110, 40, 40], [-92, 0, 74], 1]], arms: [], fat: 44, tail: [[-116, 60, 0], [-190, 40, 40], [-150, 20, 104], [-40, 22, 128], [66, 20, 136]], shovel: [[-160, 20, -70], [128, 134, -60], 0, 10], scarf: 0 },
  walk0: { ...FOUR, head: [140, 106, 34], turn: [4, 34, 4], eyes: 'smug', mouth: 'smile', legs: [[[-110, 50, 34], [-128, 0, 48], 1], [[96, 44, 40], [122, 0, 56], 1], [[-36, 40, -40], [-22, 6, -44], 1], [[56, 40, -40], [36, 0, -44], 1]], arms: [], tail: [[-128, 84, 0], [-182, 74, 4], [-202, 38, 12], [-230, 44, 14]], shovel: [[112, 158, -30], [-108, 158, -10], 0, 6] },
  walk1: { ...FOUR, hip: [[-68, 88, 0], [80, 62, 66]], chest: [[50, 86, 0], [70, 58, 62]], head: [142, 100, 34], turn: [6, 34, -3], eyes: 'smug', mouth: 'smile', legs: [[[-72, 44, 40], [-44, 0, 52], 1], [[56, 40, 44], [34, 0, 58], 1], [[-108, 44, -40], [-124, 0, -44], 1], [[100, 40, -40], [118, 6, -44], 1]], arms: [], tail: [[-126, 88, 0], [-176, 90, 0], [-208, 56, 8], [-228, 26, 14]], shovel: [[114, 154, -30], [-104, 162, -10], 0, 6] },
  stoke0: { ...UP, chest: [[-14, 178, 0], [68, 62, 56]], head: [4, 256, 44], turn: [2, 34, 7], eyes: 'smug', mouth: 'grin', arms: [[[-82, 150, 66], [-46, 142, 104], 'grip'], [[74, 158, 70], [40, 171, 104], 'grip']], tail: [[-64, 64, -20], [-140, 36, -16], [-206, 24, 0], [-262, 44, 6]], shovel: [[84, 186, 100], [-138, 112, 100], 3, 0] },
  stoke1: { ...UP, hip: [[-12, 90, 0], [88, 82, 74]], chest: [[24, 172, 0], [68, 62, 56]], head: [58, 246, 40], turn: [8, 40, -6], eyes: 'mad', mouth: 'grin', arms: [[[-34, 128, 76], [30, 136, 104], 'grip'], [[112, 142, 60], [102, 125, 96], 'grip']], legs: [[[-72, 54, 34], [-78, 0, 40], 1], [[78, 58, 34], [82, 0, 44], 1]], tail: [[-76, 60, -20], [-140, 44, -16], [-196, 60, 0], [-246, 88, 6]], shovel: [[-22, 150, 100], [214, 104, 80], 0, 0] },
  fling0: { ...UP, hip: [[-10, 84, 0], [92, 78, 76]], chest: [[16, 156, 0], [70, 60, 58]], head: [44, 226, 44], turn: [10, 34, -8], eyes: 'smug', mouth: 'grin', arms: [[[-62, 120, 80], [-6, 140, 108], 'grip'], [[96, 124, 70], [66, 96, 106], 'grip']], tail: [[-76, 56, -20], [-146, 36, -16], [-204, 40, 0], [-252, 72, 6]], shovel: [[-36, 164, 100], [146, 50, 100], 5, 0] },
  fling1: { ...UP, hip: [[0, 98, 0], [84, 86, 72]], chest: [[8, 190, 0], [66, 64, 56]], head: [14, 268, 44], turn: [-10, 32, 8], eyes: 'wide', mouth: 'laugh', arms: [[[-68, 190, 70], [28, 210, 106], 'grip'], [[112, 208, 50], [82, 268, 90], 'grip']], tail: [[-60, 62, -20], [-130, 30, -16], [-196, 18, 0], [-252, 22, 6]], shovel: [[2, 182, 100], [138, 344, 64], 0, 0] },
  valve: { ...UP, chest: [[-16, 176, 0], [68, 62, 56]], front: [-.8, -.05, -.5], head: [4, 252, 34], turn: [2, 30, -10], eyes: 'smug', mouth: 'grin', legs: [[[-60, 54, 30], [-66, 0, 40], -1], [[66, 54, 36], [58, 0, 50], -1]], arms: [[[-96, 212, 50], [-116, 226, 34], 'grip', 20], [[-70, 126, 70], [-138, 134, 40], 'grip', -30]], tail: [[62, 64, 0], [132, 34, 20], [196, 22, 30], [252, 40, 30]], wheel: [-140, 180, 0], shovel: [[-20, 60, -70], [40, 230, -70], 0, 0], noShovel: 1, scarf: 0 },
  lash: { ...UP, hip: [[6, 72, 0], [84, 66, 70]], chest: [[-54, 112, 0], [68, 58, 56]], front: [-.7, -.6, 0], head: [-62, 180, 44], turn: [4, 32, -14], eyes: 'mad', mouth: 'grin', legs: [[[-30, 44, 50], [-44, 0, 64], -1], [[60, 44, 40], [44, 0, 56], -1]], arms: [[[-110, 70, 40], [-126, 14, 50], 'flat'], [[-70, 60, 60], [-84, 12, 80], 'flat']], fat: 48, tail: [[66, 58, 10], [146, 36, 30], [240, 34, 44], [318, 26, 40], [384, 40, 30]], shovel: [[-150, 100, -40], [-30, 238, -50], 0, 0], noShovel: 1, scarf: 0, swish: 1 },
  cold0: { ...UP, cold: 1, hip: [[0, 82, 0], [88, 78, 74]], chest: [[2, 152, 0], [68, 58, 56]], head: [8, 214, 48], turn: [14, 20, -5], eyes: 'half', mouth: 'chatter', arms: [[[-76, 116, 70], [30, 136, 86], 'hug'], [[84, 112, 66], [-22, 118, 100], 'hug2']], tail: [[-70, 52, -20], [-138, 30, 10], [-120, 16, 80], [-40, 18, 108], [26, 16, 112]], shovel: [[-170, 12, 20], [-150, 40, -50], 0, 0], noShovel: 1, frost: 0 },
  cold1: { ...UP, cold: 1, hip: [[-3, 80, 0], [89, 76, 74]], chest: [[-2, 148, 0], [69, 57, 56]], head: [3, 208, 48], turn: [16, 18, 5], eyes: 'half', mouth: 'chatter', arms: [[[-80, 112, 70], [26, 132, 86], 'hug'], [[80, 108, 66], [-26, 113, 100], 'hug2']], tail: [[-72, 50, -20], [-140, 30, 10], [-122, 16, 80], [-42, 18, 108], [24, 16, 112]], shovel: [[-170, 12, 20], [-150, 40, -50], 0, 0], noShovel: 1, frost: 1 },
  doze: { ...UP, cold: 1, hip: [[-36, 76, 0], [90, 72, 74]], chest: [[20, 126, 0], [70, 58, 58]], head: [58, 176, 58], turn: [18, 26, -16], eyes: 'shut', mouth: 'snore', capAt: [10, -6, -12], legs: [[[-66, 40, 50], [-40, 0, 74], 1], [[36, 40, 44], [58, 0, 60], 1]], arms: [[[-10, 84, 86], [84, 122, 104], 'grip', 80], [[112, 94, 66], [96, 104, 96], 'grip', 80]], tail: [[-104, 50, 0], [-176, 26, 20], [-252, 22, 30], [-330, 18, 24]], shovel: [[82, 148, 86], [103, 42, 92], 0, 0] },
  relight: { ...UP, chest: [[14, 174, 0], [70, 64, 58]], head: [42, 246, 44], turn: [2, 44, -3], eyes: 'strain', mouth: 'blow', arms: [[[-92, 140, 40], [-96, 96, 66], 'grip', 80], [[96, 130, 50], [84, 84, 80], 'fist']], tail: [[-64, 60, -20], [-140, 34, -16], [-206, 30, 0], [-256, 56, 6]], shovel: [[-88, 150, 56], [-103, 42, 60], 0, 0], spark: 1 },
  hurt: { ...UP, chest: [[-18, 176, 0], [68, 62, 56]], head: [-28, 252, 44], turn: [-12, 26, 16], eyes: 'cross', mouth: 'ouch', capAt: [14, 14, -18], arms: [[[-110, 190, 40], [-132, 232, 50], 'fist'], [[80, 178, 60], [122, 208, 74], 'grip']], legs: [[[-70, 50, 40], [-64, 0, 46], 0], [[82, 66, 40], [92, 18, 56], 1]], tail: [[-62, 60, -20], [-130, 54, -16], [-190, 88, 0], [-222, 140, 6]], shovel: [[98, 160, 80], [166, 290, 60], 0, 0] },
  out: { hip: [[-34, 78, 0], [90, 70, 72]], chest: [[56, 70, 0], [72, 58, 60]], front: [.02, .8, .6], head: [132, 74, 40], turn: [-14, 16, 158], eyes: 'gone', mouth: 'loll', capOff: 1, legs: [[[-104, 130, 50], [-112, 166, 56], 2], [[-20, 142, 40], [6, 176, 46], 2]], arms: [[[14, 118, 70], [-6, 92, 96], 'rest'], [[96, 124, 40], [98, 156, 60], 'limp']], fat: 44, tail: [[-104, 54, 0], [-170, 26, 20], [-234, 20, 24], [-296, 18, 20]], shovel: [[-150, 10, 100], [60, 12, 116], 0, 60], scarf: 0 }
};
STOKER.stub = { ...STOKER.doze, fat: 40, tail: [[-104, 50, 0], [-132, 42, 10], [-152, 40, 14]] };          // the same, after his tail has come off (not in FRAMES_BOILER: the world shows it if it is there)
for (const n in STOKER) STOKER[n].name = n;
/* a patch let into the skin of a ball: the same ball made smaller and pushed out through it. az: round it (0 = to us, 90 = right), el: up it, a: how big (both in degrees) */
const blot = (k, c, R, az, el, a, col, o) => { const d = Math.PI / 180, h = .04, w = a * d, q = 1 / (1 + 2 * h / (w * w)), v = [Math.cos(el * d) * Math.sin(az * d), Math.sin(el * d), Math.cos(el * d) * Math.cos(az * d)]; k.ball([0, 1, 2].map(i => c[i] + R[i] * v[i] * (1 - q + h)), R.map(r => r * q), col, en({ k: 1, ...o })); };
const PATCH = [[-62, 34, 21], [-18, 52, 17], [30, 40, 19], [66, 14, 16], [-34, 4, 15], [-74, -12, 17], [8, 12, 13], [44, -24, 15], [-12, -34, 14], [78, 48, 15]];
// four fat fingers round the shaft that runs along the frame's x
const grasp = (k, P) => { k.ball([0, 0, -8], [22, 19, 15], P.skin, en({ k: 4 })); for (let j = -1.5; j < 2; j++) k.coil([j * 11, 13, 0], [j * 11, 8, 18], [j * 11, -9, 13], 7.4, 6.6, P.spot, en({ k: 1 })); };
const stoker = p => k => {
  const P = p.cold ? COLD : FIRE, V = p.front, Vn = Math.hypot(...V), at = (c, l) => [0, 1, 2].map(i => c[i] + V[i] / Vn * l), G = en({ k: 9 });
  const [H, RH] = p.hip, [T, RT] = p.chest;
  // the tail: long and thick, blotched along its near side
  { const t = p.tail, n = t.length - 1, R = i => p.fat * (1 - .8 * Math.pow(i / n, 1.25)), mid = i => [0, 1, 2].map(j => (t[i][j] + t[i + 1][j]) / 2);
    for (let i = 1; i < n; i++) k.coil(i > 1 ? mid(i - 1) : t[0], t[i], i < n - 1 ? mid(i) : t[n], R(i > 1 ? i - .5 : 0), R(i < n - 1 ? i + .5 : n), P.skin, G);
    for (let i = 0; i < n; i++) for (const [f, u] of [[.35, .5], [.85, -.2]]) { const c = [0, 1, 2].map(j => t[i][j] + (t[i + 1][j] - t[i][j]) * f), q = i > 0 && i < n - 1 ? [0, 1, 2].map(j => c[j] * .8 + t[f < .5 ? i : i + 1][j] * .2 + (mid(f < .5 ? i - 1 : i)[j] - t[f < .5 ? i : i + 1][j]) * .1) : c, r = R(i + f), s = r * .66, z = (r - s) * .94 + 3; if (r > 11) k.ball([q[0], q[1] + u * (r - s), q[2] + z], [s * 1.12, s * .9, s], P.spot, en({ k: 1 })); } }
  // his body, and the pale front of it
  k.ball(H, RH, P.skin, G).ball(T, RT, P.skin, en({ k: 26 })).coil(H, H.map((v, i) => (v + T[i]) / 2), T, Math.min(RH[0], RH[1]) * .8, Math.min(RT[0], RT[1]) * .86, P.skin, en({ k: 20 }));
  if (V[2] > -.2) { const f = .86, b = (c, R) => k.ball(at(c, 1).map((v, i) => c[i] + V[i] / Vn * R[i] * (1 - f + .11)), R.map(r => r * f), P.belly, en({ k: 5 })); b(H, RH); b(T, RT.map(r => r * .97)); const m = H.map((v, i) => (v + T[i]) / 2); k.ball(at(m, 12), [RT[0] * .72, 46, RT[2] * .8], P.belly, en({ k: 12 })); }
  const seen = (az, el, w) => { const d = .01745, v = [Math.cos(el * d) * Math.sin(az * d), Math.sin(el * d), Math.cos(el * d) * Math.cos(az * d)]; return (v[0] * V[0] + v[1] * V[1] + v[2] * V[2]) / Vn < w; };
  for (const [az, el, a] of PATCH) if (seen(az, el, .42)) blot(k, H, RH, az, el, a, P.spot);
  for (const [az, el, a] of PATCH) if (el < 45 && seen(az + 12, el, .4)) blot(k, T, RT, az + 12, el - 6, a * .94, P.spot);
  k.box([0, -110, 0], [460, 109, 260], .5, P.skin, { cut: 1, k: 1, mat: 3 });          // the floor: nothing hangs below it
  // legs: short and fat, four toes
  p.legs.forEach(([kn, f, toe], i) => { const hip = p.down ? [kn[0] < 0 ? H[0] + (kn[0] - H[0]) * .4 : T[0] + (kn[0] - T[0]) * .4, 74, kn[2] * .7] : [H[0] + (kn[0] - H[0]) * .66, H[1] + (toe === 2 ? 20 : -26), kn[2] * .6];
    const up = toe === 2; k.coil(hip, kn, [f[0], f[1] + (up ? 0 : 16), f[2] - 6], 34, 20, P.skin, en({ k: 10 })); const d = toe === 1 ? 22 : toe === -1 ? -22 : 4;
    if (up) { k.ball(f, [22, 24, 20], P.skin, en({ k: 6 })); for (let j = -1.5; j < 2; j++) k.ball([f[0] + j * 13, f[1] + 19 - Math.abs(j) * 3, f[2] + 8], [7.6, 10, 8], P.spot, en({ k: 1 })); }
    else { k.ball([f[0] + d * .4, f[1] + 11, f[2] + 4], [28, 13, 24], P.skin, en({ k: 6 })); for (let j = -1.5; j < 2; j++) { const x = toe ? d + Math.sign(d) * (14 - Math.abs(j) * 4) : j * 14, z = toe ? j * 12 + 10 : 28 - Math.abs(j) * 4; k.ball([f[0] + x, f[1] + 7.5, f[2] + z], [9.6, 8, 9], P.spot, en({ k: 1 })); } }
    if (f[2] > 0 && !up) k.ball([kn[0], kn[1] + 2, kn[2] + 15], [16, 14, 13], P.spot, en({ k: 1 })); });
  // the shovel
  const [g, b, heap, dip] = p.shovel, dx = b[0] - g[0], dy = b[1] - g[1], ang = Math.atan2(dy, dx) * 57.2958, L = Math.hypot(dx, dy);
  if (p.wheel) { k.on(p.wheel, [0, 24, 0]); k.rod([0, 0, -50], [0, 0, 8], 13, 11, B.copper, EN); wheel(k, 62, 9, 24, B.valve); k.on(); }
  if (!p.noShovel) { const u = [dx / L, dy / L], e = [b[0] - u[0] * 32, b[1] - u[1] * 32, b[2]];
    k.rod(g, e, 6.6, 7, B.wood, EN); k.on(g, [0, 0, ang]); k.rod([-4, -14, 0], [-4, 14, 0], 6, 6, B.wood, EN); k.on();
    k.on(b, [dip ? -dip : -26, 0, ang]); k.box([4, 0, 0], [36, 31, 5], 5, B.steel, EN).ball([10, 0, 13], [34, 25, 12], B.steel, { cut: 1, k: 3, mat: 3 }).coil([-46, 0, 0], [-34, 0, 2], [-16, 0, 0], 9, 7, B.steel, en({ k: 4 })); k.on();
    for (let i = 0; i < heap; i++) { const [x, y, z, r] = [[-2, 16, 6, 18], [22, 14, 8, 15], [-22, 14, 8, 14], [10, 33, 4, 15], [-12, 31, 6, 13]][i]; rock(k, b[0] + x, b[1] + y, b[2] + z, r, 2, i + 1.3, [B.hot]); k.ball([b[0] + x - r * .2, b[1] + y + r * .2, b[2] + z + r * .7], [r * .46, r * .34, r * .3], i % 2 ? B.coal : B.hotL, en({ k: 1 })); } }
  // arms: short ones
  p.arms.forEach(([el, h, how, a], i) => { const lift = p.name === 'out', s = [T[0] + (el[0] - T[0]) * .56, T[1] + (lift ? 26 : 22), T[2] + el[2] * .5]; k.coil(s, el, h, 26, 16, P.skin, en({ k: 9 })); const m = [0, 1, 2].map(j => s[j] * .3 + el[j] * .5 + h[j] * .2); k.ball([m[0], m[1] + 4, m[2] + 11], [14, 13, 12], P.spot, en({ k: 1 }));
    if (how === 'grip') { k.on(h, [0, 0, a != null ? a : ang]); grasp(k, P); k.on(); }
    else if (how === 'fist') { k.on(h); grasp(k, P); k.on(); }
    else { const t = { flat: [-90, 1], hug: [10, 1], hug2: [170, 1], rest: [200, 1], limp: [40, 1] }[how][0] * .01745; k.ball(h, [20, 19, 15], P.skin, en({ k: 4 })); for (let j = -1.5; j < 2; j++) { const u = t + j * (how === 'flat' ? .5 : .34), c = Math.cos(u), d = Math.sin(u); k.coil([h[0] + c * 12, h[1] + d * (how === 'flat' ? 3 : 12), h[2] + 6], [h[0] + c * 24, h[1] + d * (how === 'flat' ? 4 : 24), h[2] + 9], [h[0] + c * 34, h[1] + d * (how === 'flat' ? 5 : 34), h[2] + 4], 8, 7, P.spot, en({ k: 1 })); } } });
  // a red scarf, where the head stops
  if (p.scarf !== 0) { const h = p.head, m = [T[0] * .45 + h[0] * .55, T[1] * .45 + h[1] * .55, 0]; if (p.down) k.coil([m[0] - 6, m[1] + 44, 30], [m[0] - 22, m[1] - 14, 92], [m[0] - 6, m[1] - 50, 40], 12, 12, B.scarf, en({ k: 1 })); else k.coil([m[0] - 56, m[1] + 2, 6], [m[0] - 2, m[1] - 34, 98], [m[0] + 60, m[1] + 2, 6], 12, 12, B.scarf, en({ k: 1 })).coil([m[0] + 8, m[1] - 20, 58], [m[0] + 14, m[1] - 34, 68], [m[0] + 8, m[1] - 50, 66], 9, 13, B.scarf, en({ k: 2 })); }
  stokerHead(k, p, P);
  if (p.capOff) { k.on([-6, 0, 128]); flatCap(k); k.on(); }
  if (p.frost != null) for (const [x, y, a] of [[-126, 206, 1], [-136, 168, 1], [136, 214, -1], [144, 172, -1]]) { const d = p.frost ? 8 * a : 0; k.coil([x + d, y + 12, 60], [x + d - 8, y, 60], [x + d, y - 12, 60], 3, 3, B.momoW, EN).coil([x + d, y - 12, 60], [x + d + 8, y - 22, 60], [x + d, y - 32, 60], 3, 2.4, B.momoW, EN); }
  if (p.swish) for (const [x, y, l] of [[190, 82, 84], [250, 100, 60]]) k.coil([x, y, 0], [x + l * .6, y - 2, 0], [x + l, y - 16, 0], 1.4, 5, B.ashL, EN);
};
const flatCap = k => { k.ball([0, 16, -4], [54, 20, 46], B.cap, EN).ball([0, 8, 0], [50, 12, 46], B.capD, en({ k: 2 })).ball([0, 5, 38], [42, 5.4, 26], B.capD, en({ rot: [10, 0, 0], k: 1 })).ball([0, 36, -4], [6.4, 4, 6.4], B.capD, EN);
  for (const [az, el, a] of [[-34, 40, 17], [18, 26, 13], [52, 48, 14]]) blot(k, [0, 16, -4], [54, 20, 46], az, el, a, [52, 66, 72], { k: 3 }); for (const x of [-22, 22]) k.coil([x * .3, 35, 0], [x * .9, 34, 24], [x * 1.2, 20, 36], 1.2, 1.2, B.capD, { cut: 1, k: 3, mat: 3 }); };
const stokerHead = (k, p, P) => {
  const f = p.turn, on = () => k.on(p.head, f);
  on(); const E = [[[0, 0, 0], [92, 44, 60]], [[0, -7, 30], [80, 32, 50]], [[0, -21, 27], [75, 25, 50]]], z = (x, y) => Math.max(...E.map(([c, r]) => { const t = 1 - ((x - c[0]) / r[0]) ** 2 - ((y - c[1]) / r[1]) ** 2; return t > 0 ? c[2] + r[2] * Math.sqrt(t) : -99; }));
  k.ball(...E[0], P.skin, en({ k: 9 })).ball(...E[1], P.skin, en({ k: 12 })).ball(...E[2], P.belly, en({ k: 3 }));
  const F = p.mouth === 'blow'; for (const s of [-1, 1]) { if (F) k.ball([s * 48, -14, 42], [38, 32, 36], P.belly, en({ k: 6 })); k.ball([s * 58, -16, F ? 66 : z(58, -16) - 4], [13, 9, 7], P.cheek, en({ k: 3 })); }
  blot(k, ...E[0], 0, 40, 13, P.spot); for (const s of [-1, 1]) blot(k, ...E[0], s * 78, 4, 16, P.spot);
  // eyes, set wide, each in a patch of its own
  const seam = (q, r, c) => { const n = 7, v = i => { const t = i / n, x = q[0] * (1 - t) ** 2 + 2 * q[2] * t * (1 - t) + q[4] * t * t, y = q[1] * (1 - t) ** 2 + 2 * q[3] * t * (1 - t) + q[5] * t * t; return [x, y, z(x, y) + .6]; }; for (let i = 0; i < n; i++) k.rod(v(i), v(i + 1), r, r, c || C.ink, EN); };
  for (const s of [-1, 1]) { const x = s * 57, e = p.eyes, line = (a, b, c) => k.coil([x + a[0], 32 + a[1], 47], [x + b[0], 32 + b[1], 55], [x + c[0], 32 + c[1], 47], 4.4, 4.4, C.ink);
    k.ball([x, 28, 22], [32, 30, 28], P.spot, en({ k: 5 }));
    if (e === 'shut') line([-19, 2], [0, -16], [19, 2]);
    else if (e === 'strain' || e === 'cross') { line([s * 20, 14], [s * 4, 8], [s * -18, 0]); line([s * 20, -14], [s * 4, -8], [s * -18, 0]); }
    else if (e === 'gone') crossed(k, x, 32, 51, 12, 4.6);
    else { const r = e === 'wide' ? 23 : 21; orb(k, x, 32, 36, r, 2, e === 'half' ? -9 : e === 'smug' ? -5 : 0);
      if (e === 'smug' || e === 'half') k.ball([x, e === 'half' ? 46 : 55, 31], [r + 5, e === 'half' ? 17 : 14, r * .74 + 7], P.lid, en({ k: .5, rot: [0, 0, s * -9] }));
      if (e === 'mad') k.coil([x + s * 24, 60, 40], [x, 58, 56], [x - s * 20, 42, 54], 6.4, 7.4, P.skin, en({ k: 1 })); } }
  const m = p.mouth;
  if (m === 'smile') seam([-66, -2, 0, -36, 68, 2], 3.4);
  else if (m === 'grin' || m === 'laugh') { const h = m === 'laugh' ? 15 : 9, y = m === 'laugh' ? -20 : -17; seam([-66, 0, 0, -36, 68, 4], 4); for (let i = -4; i < 5; i++) { const x = i * 10, d = h * Math.sqrt(1 - (i / 4.9) ** 2), v = y + Math.abs(i) * 1.3; k.ball([x, v, z(x, v) - 1], [9, d, 5], C.ink, en({ k: 2 })); } for (let i = -3; i < 4; i++) { const x = i * 11, v = y + h * .5 + Math.abs(i) * .9; k.box([x, v, z(x, v) + 3], [4.8, 4.4, 2.6], 1.8, C.white, en({ rot: [0, x * .7, 0] })); } if (m === 'laugh') k.ball([0, y - 8, z(0, y - 8) + 2], [20, 5, 3.4], C.rose, EN); }
  else if (m === 'snore') { seam([-60, -14, 0, -6, 50, -14], 3.4); k.ball([42, -20, z(42, -20)], [9, 7, 5], C.void, EN); k.ball([60, -26, z(42, -20) + 16], [22, 22, 14], C.sweat, EN).ball([53, -18, z(42, -20) + 28], [4, 6, 2], C.white, EN); }
  else if (m === 'chatter') { for (let i = -4; i < 5; i++) { const x = i * 10; k.box([x, -17, z(x, -17) - 1], [6, 11, 5], 3, C.ink, en({ k: 2 })).box([x, -17 + (i % 2 ? 1.6 : -1.6), z(x, -17) + 3], [4.4, 7.4, 3], 1.8, C.white, EN); } seam([-46, -17, 0, -17, 46, -17], 1.8); }
  else if (m === 'blow') k.ring([0, -12, 84], 11, 7, P.belly, EN).ball([0, -12, 82], [10, 10, 6], C.void, EN);
  else if (m === 'ouch') { k.ball([0, -20, z(0, -20) - 4], [34, 15, 8], C.void, EN).ball([0, -27, z(0, -20)], [20, 6, 6], C.rose, EN); for (const x of [-10, 10]) k.box([x, -9, z(x, -9) + 1], [7, 4.4, 4], 2, C.white, EN); }
  else if (m === 'loll') { seam([-60, -8, 0, -26, 62, -8], 3.6); k.coil([26, -17, z(26, -17) - 2], [32, -10, z(26, -17) + 14], [42, 18, z(26, -17) + 6], 10, 14, C.gum, EN); }
  if (!p.capOff) { const [cx, cy, a] = p.capAt || [0, 0, -5]; k.on(along(f, [cx, 34 + cy, -8], p.head), [f[0], f[1], f[2] + a]); flatCap(k); }
  k.on();
  if (p.spark) { const m = along(f, [0, -12, 84], p.head); for (let i = 0; i < 9; i++) { const a = i * .698, r = i % 2 ? 13 : 24; k.coil([m[0] + 74, m[1] + 2, 120], [m[0] + 74 + Math.cos(a) * r * .6, m[1] + 2 + Math.sin(a) * r * .6, 120], [m[0] + 74 + Math.cos(a) * r, m[1] + 2 + Math.sin(a) * r, 120], 9, 1.4, i % 2 ? B.hot : B.hotL, en({ k: 2 })); } k.ball([m[0] + 74, m[1] + 2, 128], 9, C.white, EN); for (const [x, y, r] of [[34, 5, 4], [44, -6, 3], [108, 16, 4.6], [114, -10, 3.4]]) k.ball([m[0] + x, m[1] + y, 120], r, B.hot, EN); }
};
// what the world wants to know, from the anchor, in world px, y down: the face, the blade of the shovel (or his hands when he has put it down), the outer part of the tail (middle, width, height), and his body's box
const stokerAt = p => {
  const n = Math.round, [H, RH] = p.hip, [T, RT] = p.chest, t = p.tail, N = t.length - 1, P = []; for (let i = 0; i <= 20; i++) { const s = N * (.3 + .7 * i / 20), j = Math.min(N - 1, Math.floor(s)), f = s - j, r = p.fat * (1 - .8 * Math.pow(s / N, 1.25)); P.push([t[j][0] + (t[j + 1][0] - t[j][0]) * f, t[j][1] + (t[j + 1][1] - t[j][1]) * f, r]); }
  const x0 = Math.min(...P.map(v => v[0] - v[2])), x1 = Math.max(...P.map(v => v[0] + v[2])), y0 = Math.max(0, Math.min(...P.map(v => v[1] - v[2]))), y1 = Math.max(...P.map(v => v[1] + v[2])), low = p.down || p.name === 'sleep' || p.name === 'out';
  const b = p.noShovel ? p.arms[0][1] : p.shovel[1], l = Math.min(H[0] - RH[0], T[0] - RT[0]), r = Math.max(H[0] + RH[0], T[0] + RT[0], low ? p.head[0] + 60 : 0);
  return { fx: n(p.head[0]), fy: -n(p.head[1]), hx: n(b[0]), hy: -n(b[1]), tx: n((x0 + x1) / 2), ty: -n((y0 + y1) / 2), tw: n(x1 - x0), th: n(y1 - y0), bw: n(2 * Math.min(-l, r) * .94), bh: n(Math.max(p.head[1] + 50, H[1] + RH[1], T[1] + RT[1])) };
};

/* ---- the friend. A WIP: swap the body of momo() and nothing else has to know. The same numbers as junji */
const momo = p => k => {
  const J = B.momo, b = p.bend || 0;
  p.feet.forEach(([x, y, a], i) => { const s = i ? 1 : -1; k.coil([x * .62, 28 + p.y - b, 0], [x * .9, 18 + y, 1], [x, 8 + y, 2], 9.4, 14, J, { k: 4 }).ball([x + s, 6 + y, 4], [14.4, 6.6, 14], J, { k: 3, rot: [0, 0, a] }); for (const q of [-7.4, 0, 7.4]) k.ball([x + s + q, 3.6 + y + q * Math.sin(a * .01745), 17.4 - Math.abs(q) * .4], [3, 3.2, 3.6], B.momoP, EN); });
  k.on([0, p.y - b, 0], [0, p.yaw, p.lean]);
  k.ball([0, 32, 0], [16.4, 17, 14], J, { k: 4 }).ball([0, 45, 0], [12, 11, 11], J, { k: 7 }).ball([0, 29, 8], [10, 12.6, 9], B.momoP, { k: 1 });
  for (const s of [-1, 1]) k.coil([0, 47, 13], [s * 5, 51, 14], [s * 6, 46, 13], 2, 3, C.lemon, EN); k.ball([0, 47, 14.6], 2, C.gold, EN);
  p.hands.forEach((h, i) => { const s = i ? 1 : -1; k.coil([s * 9, 48, 2], [(s * 13 + h[0]) / 2 + s * 4, (46 + h[1]) / 2 - 2, h[2] * .6], h, 5.4, 4.6, J, { k: 3 }).ball(h, [5.8, 5.4, 5], J, { k: 2 }); for (const q of [-3.4, 0, 3.4]) k.ball([h[0] + q, h[1] + (h[1] > 44 ? 5 : -5), h[2] + 1], [2.1, 3, 2.2], J, { k: 1 }); });
  k.on([p.head[0], 65 + p.y - b + p.head[1], 3], [p.nod, p.yaw, p.lean + p.tip]);
  k.ball([0, 0, 0], [18.6, 17.4, 16], J, { k: 2 }).ball([0, -1.4, 6.6], [14.6, 13.6, 11.6], B.momoP, { k: 1 });
  for (const [x, y, u, v] of [[-9, 11, -3, 12], [-3, 12.4, 3, 11.6], [3, 12, 9, 9.6]]) k.coil([x, y, 11], [(x + u) / 2, y + 1, 15.6], [u, v - 3, 15.6], 4.4, 2, B.momoD, { k: 1 });          // his fringe
  for (const s of [-1, 1]) { k.coil([s * 9, 14, -2], [s * 11, 20, -2], [s * 14, 24, -2], 5.4, 5, J, { k: 3 }).ball([s * 15, 30, -1], [11, 9.6, 9.6], B.momoB, { k: 1.6 });          // the two blue pompoms
    k.coil([s * 16, 6, -1], [s * 24, 2, 0], [s * 24, -13, 0], 5.4, 5.6, J, { k: 2 }); for (const q of [0, 5]) k.coil([s * 16, 9 + q * .6, 3], [s * 21, 11 + q, 4], [s * 26, 9 + q * 1.5, 4], 2.6, .8, B.momoW, EN); }
  const o = p.mood === 'sad' ? 1 : 0;
  if (p.mood === 'cheer') for (const s of [-1, 1]) k.coil([s * 10, 0, 15.4], [s * 6.4, 5.6, 19], [s * 2.8, 0, 18.4], 1.5, 1.5, C.ink); else for (const s of [-1, 1]) orb(k, s * 6.6, .6, 16.2, 3.4, p.mood === 'hop' ? .7 : 0, o * 1.2);
  if (o) { for (const s of [-1, 1]) k.coil([s * 10.6, 5, 14.6], [s * 6.6, 7.2, 17.6], [s * 2.8, 8.2, 17], 1.1, 1, B.momoD, EN); k.coil([-3.4, -8.6, 16.6], [0, -5.4, 19], [3.4, -8.6, 16.6], 1.3, 1.3, C.ink).ball([9.4, -5.4, 15.8], [2, 2.6, 1.6], C.sweat, EN); }
  else k.ball([0, -6.4, 17.4], [p.mood === 'cheer' ? 4.6 : 3, p.mood === 'cheer' ? 3.8 : 3, 2], C.void, EN).ball([0, -8, 18.6], [2.4, 1.3, 1.2], C.rose, EN);
  for (const s of [-1, 1]) k.ball([s * 10.4, -4.6, 13.6], [2.4, 1.7, 1.3], C.flush, EN);
  k.on();
};
const MOMO = {
  sad: { y: 0, bend: 3, yaw: 0, lean: 0, feet: [[-14, 0, 0], [14, 0, 0]], hands: [[-10, 32, 18], [10, 32, 18]], head: [0, -2], nod: 10, tip: 5, mood: 'sad' },
  cheer: { y: 3, yaw: 0, lean: -2, feet: [[-16, 1, 8], [16, 1, -8]], hands: [[-31, 68, 8], [31, 70, 8]], head: [0, 0], nod: -8, tip: 3, mood: 'cheer' },
  hop: { y: 9, yaw: 26, lean: -9, feet: [[-16, 4, 24], [14, 12, -8]], hands: [[-28, 50, -4], [26, 56, 12]], head: [3, 0], nod: -4, tip: 2, mood: 'hop' }
};

/* What is steam is modelled as clay like everything else and then made soft: its edges fade over r px, the whole is no thicker than a, and it lies flat for the light; ink and blush stay as they are.
   The baked sheet that is kept is the hard one: this is done each time it is handed out (a few ms), outside the bake, so no other stage's sheets are touched. wrap: the two ends of a jet meet (2: its top and bottom too).
   own: { tone, amt: what colour it is lightened toward, and how much; all: every colour goes soft, dark and bright ones too }. */
const SOFT = { 'steam.0': [5, .82], 'steam.1': [8, .66], 'steam.2': [8, .36], 'wisp.0': [3, .8], 'wisp.1': [3, .8], 'wisp.pop': [3, .66], 'jet.0': [7, .84, 1], 'jet.1': [7, .84, 1],
  'moth.pop': [3, .8, 0, { amt: 0 }], 'soapjet.0': [5, .84, 1, { tone: [226, 242, 250], amt: .35, all: 1 }], 'soapjet.1': [5, .84, 1, { tone: [226, 242, 250], amt: .35, all: 1 }], sudspatch: [2, .9, 0, { amt: 0 }],
  'grime.1': [2, .8, 0, { all: 1, amt: 0 }], 'grime.2': [2, .8, 0, { all: 1, amt: 0 }], 'grime.3': [2, .8, 0, { all: 1, amt: 0 }],
  'fly.pop': [1, .96, 0, { amt: 0 }], 'whirl.0': [3, .9, 0, { all: 1, amt: 0 }], 'whirl.1': [3, .9, 0, { all: 1, amt: 0 }], wave: [2, .92, 0, { all: 1, amt: 0 }], 'splash.0': [3, .9, 0, { all: 1, amt: 0 }], 'splash.1': [3, .84, 0, { all: 1, amt: 0 }],
  'spray.0': [2, .92, 0, { amt: 0 }], 'spray.1': [2, .92, 0, { amt: 0 }], 'spray.pop': [3, .8, 0, { amt: 0 }], 'torrent.0': [2, .8, 2, { all: 1, amt: .08, tone: [220, 242, 252] }], 'torrent.1': [2, .8, 2, { all: 1, amt: .08, tone: [220, 242, 252] }], smear: [3, .92, 0, { all: 1, amt: 0 }], shadow: [4, .52, 0, { all: 1, amt: 0 }] };
function soften({ albedo: { data: A, width: W }, relief: { data: R } }, frames) {
  const ease = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  for (const n in SOFT) { const f = frames[n]; if (!f) continue; const [r, thick, wrap, own] = SOFT[n], tone = own && own.tone || B.steam, amt = own ? own.amt : .8, { w, h } = f, at = (x, y) => ((f.y + y) * W + f.x + x) * 4;
    let m = new Float32Array(w * h), t = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = A[at(x, y) + 3] / 255;
    for (let pass = 0; pass < 2; pass++) for (const [dx, dy] of [[1, 0], [0, 1]]) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let q = -r; q <= r; q++) { let u = x + dx * q; let v = y + dy * q; if (wrap) u = (u + w) % w; if (wrap > 1) v = (v + h) % h; if (u >= 0 && u < w && v >= 0 && v < h) s += m[v * w + u]; } t[y * w + x] = s / (2 * r + 1); } [m, t] = [t, m]; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = at(x, y); if (!A[i + 3]) continue; const lo = Math.min(A[i], A[i + 1], A[i + 2]), hi = Math.max(A[i], A[i + 1], A[i + 2]), keep = own && own.all ? 0 : Math.max(ease(130, 70, hi), ease(50, 90, hi - lo));
      A[i + 3] = Math.round(A[i + 3] * (keep + (1 - keep) * ease(.42, .98, m[y * w + x]) * thick * (.72 + .28 * ease(150, 250, R[i + 2]))));
      for (let c = 0; c < 3; c++) A[i + c] = Math.round(A[i + c] + (tone[c] - A[i + c]) * (1 - keep) * amt);          // no dark creases in it
      for (let c = 0; c < 2; c++) R[i + c] = Math.round(127.5 + (R[i + c] - 127.5) * (keep + (1 - keep) * .4)); }
    if (wrap) for (let y = 0; y < h; y++) for (const [to, from] of [[-1, w - 1], [w, 0]]) for (const D of [A, R]) for (let c = 0; c < 4; c++) D[at(to, y) + c] = D[at(from, y) + c];
    if (wrap > 1) for (let x = 0; x < w; x++) for (const [to, from] of [[-1, h - 1], [h, 0]]) for (const D of [A, R]) for (let c = 0; c < 4; c++) D[at(x, to) + c] = D[at(x, from) + c]; }          // what the filter takes in past the ends
}

function boilerCast(px) {
  const o = (seed, lump, m) => px({ seed, lump, ...m }), L = [], add = (...a) => L.push(a);
  const w0 = { bob: 0, lean: -2, feet: [[-15, 0, 0], [13, 0, 0]] }, w1 = { bob: 2.5, lean: 3, feet: [[-7, 0, 0], [8, 4, 16]] };
  add('cinder.0', 72, 56, 36, 52, { glow: .5 }, [cinder(w0), o(6.1, .7)]); add('cinder.1', 72, 56, 36, 52, { glow: .5 }, [cinder(w1), o(6.1, .7)]); add('cinder.flat', 80, 40, 40, 36, { glow: .3 }, [cinderFlat, o(6.1, .7)]);
  add('ember.0', 76, 56, 38, 52, { glow: .8 }, [ember({ w: 22, h: 14, y: 15, lean: 0, tip: [-9, 48], look: .6, gape: 2.8, tongues: [[-16, 4, -6, 15, 6], [15, 4, 6, 13, 5.6]] }), o(8.4, .5)]);
  add('ember.1', 76, 72, 38, 66, { glow: .8 }, [ember({ w: 19, h: 17, y: 25, lean: -5, tip: [-11, 61], look: -.6, gape: 5, tongues: [[-14, 2, -8, 18, 6], [14, 4, 6, 17, 5.4], [-7, -12, -4, -8, 5], [6, -13, -2, -7, 5]] }), o(8.4, .5)]);
  add('ember.flat', 80, 36, 40, 32, { glow: .3 }, [emberFlat, o(8.4, .8)]);
  add('wisp.0', 60, 56, 30, 28, { glow: .12 }, [wisp(1, 1, 0), o(3.1, .5)]); add('wisp.1', 60, 56, 30, 28, { glow: .12 }, [wisp(1.05, .93, -8), o(3.1, .5)]); add('wisp.pop', 72, 72, 36, 36, { glow: .1 }, [wispPop, o(3.1, .5)]);
  add('spark', 60, 48, 30, 24, { glow: 1 }, [sparkBall, o(4.4, .4)]);
  add('scald.0', 24, 28, 12, 14, {}, [scald, o(1.9, .4)]); add('scald.splat', 44, 36, 22, 24, {}, [scaldSplat, o(1.9, .5)]);
  add('clinker.0', 60, 104, 30, 52, { glow: .15 }, [clinker(-44, 0), o(7.7, 1)]); add('clinker.stuck', 72, 108, 34, 99, { glow: .15 }, [clinker(-3, 1), o(7.7, 1, { rot: [0, 0, -7] })]);
  add('lamp.bulb', 84, 92, 42, 58, { glow: 1 }, [bulb, o(1.9, 0)], [guard, o(3.4, .3, { rot: [-10, 0, 0] })]); add('spout.brass', 72, 72, 36, 64, {}, [spoutBrass, o(5.2, .8)]); add('vent', 84, 52, 42, 22, {}, [vent, o(5.2, .5)]);
  for (let i = 0; i < 3; i++) add('steam.' + i, 76, 76, 38, 38, {}, [steam(i), o(2.2 + i, .8)]);
  add('valve.0', 80, 80, 40, 40, {}, [valve(0), o(6.6, .6)]); add('valve.1', 80, 80, 40, 40, {}, [valve(36), o(6.6, .6)]); add('valve.done', 80, 80, 40, 40, {}, [valve(54, 1), o(6.6, .6)]);
  add('coal.hot', 60, 60, 30, 30, { glow: 1 }, [coal(1), o(3.8, .7)]); add('coal.cool', 60, 60, 30, 30, {}, [coal(0), o(3.8, .7)]);
  for (const i of [0, 1]) add('jet.' + i, 220, 84, 0, 42, {}, [jet(i), o(2.6, .2)]);
  for (const [n, f, t, g] of [['0', 2, 0, 1], ['1', 2, 1, 1], ['low', 1, 0, .5], ['out', 0, 0, 0]]) add('fire.' + n, 140, 108, 70, 54, g ? { glow: g } : {}, [fireDoor(f, t), o(5.8, .9)]);
  for (const [n, i] of [['flue', 0], ['flue.half', 1], ['flue.shut', 2]]) add(n, 132, 104, 92, 52, {}, [flue(i), o(7.1, .9)]);
  for (const n in STOKER) { const [l, r, u, d] = REACH[n]; add('stoker.' + n, (l + r) / 2, (u + d) / 2, l / 2, u / 2, { s: 2, ...stokerAt(STOKER[n]) }, [stoker(STOKER[n]), { s: PX / 2, cell: 26, dent: .8, lump: 2.6, seed: 12.6 }]); }
  add('jar', 124, 164, 62, 156, {}, [jarGlass, o(2.6, .4)], [jarTrim, o(3.6, .6, { rot: [6, 0, 0] })]); add('jar.broken', 148, 88, 70, 80, {}, [jarBroken, o(2.6, .3)], [jarBits, o(3.6, .5)]);
  for (const n in MOMO) add('friend.momo.' + n, 96, 128, 48, 120, {}, [momo(MOMO[n]), o(9.3, .7)]);
  return L;
}
// how far each of his frames reaches from the anchor: left, right, up, down, in world px
const REACH = { sleep: [220, 188, 184, 12], walk0: [248, 240, 200, 12], walk1: [244, 244, 204, 12], stoke0: [280, 124, 340, 12], stoke1: [264, 268, 332, 12], fling0: [268, 204, 312, 12], fling1: [268, 192, 400, 12], valve: [216, 268, 336, 12], lash: [168, 400, 268, 12], cold0: [176, 160, 300, 12], cold1: [176, 160, 292, 12], doze: [348, 168, 260, 16], stub: [184, 168, 260, 16], relight: [272, 228, 328, 16], hurt: [240, 220, 348, 12], out: [312, 228, 212, 16] };

/* ------------------------------------------------------------------ the Laundry's cast (round 9) */
/* The walls are white and pale blue here, so whatever moves is loud: red and white stripes, cobalt, mustard; the machines are cream and chrome.
   W: the Laundry's own colours. */
const W = {
  cream: [242, 226, 180], creamL: [250, 240, 208], creamD: [206, 182, 132], powder: [128, 184, 214], powderD: [74, 128, 170], mint: [128, 212, 182], chrome: [176, 190, 202], chromeD: [104, 118, 136], glass: [38, 78, 122], glassL: [150, 206, 228],
  red: [226, 46, 52], navy: [40, 60, 128], cobalt: [66, 92, 214], yellow: [252, 204, 56], pink: [250, 116, 164], green: [70, 172, 112], teal: [30, 154, 162], lilac: [178, 150, 226], orange: [246, 132, 48], lips: [226, 120, 132], drum: [22, 14, 32],
  suds: [246, 250, 252], sudsB: [206, 232, 246], moth: [150, 116, 104], mothL: [226, 200, 166], mothD: [96, 68, 72], grime: [164, 106, 52], grimeD: [104, 60, 30], powderW: [170, 212, 244], wood: [220, 172, 112], woodD: [160, 110, 66], rope: [236, 214, 164],
  rabbit: [246, 72, 150], rabbitB: [255, 236, 214]
};
const bez2 = (a, b, c, t) => [0, 1, 2].map(i => a[i] * (1 - t) ** 2 + 2 * b[i] * t * (1 - t) + c[i] * t * t);
// a knitted tube in stripes, along a curve
const stripes = (k, a, b, c, r0, r1, n, cols, o) => { for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n; k.coil(bez2(a, b, c, t), bez2(a, b, c, (t + u) / 2), bez2(a, b, c, u), r0 + (r1 - r0) * t, r0 + (r1 - r0) * u, cols[i % cols.length], { k: .6, ...o }); } };
const RW = [W.red, C.white];

// an odd sock out for a walk: it arches its back and stretches, like a caterpillar. up: how high the hump, l: how long it is
const sock = (up, l, t) => k => {
  const tail = [-l, 10, 0], hump = [-l * .3, up, 0], neck = [l * .28, 13, 0];
  stripes(k, tail, [-l * .72, up * .7, 0], hump, 9.4, 10.6, 5, RW, { k: 1.4 }); stripes(k, hump, [l * .02, up * .84, 0], neck, 10.6, 10.6, 4, [C.white, W.red], { k: 1.4 });
  k.coil([-l - 1, 11, 0], [-l - 7, 9, 0], [-l - 9, 9, 0], 9.6, 9, W.navy, { k: 1.6 }).ball([-l - 14.4, 9, 3], [3, 6, 7], C.void, EN);          // the cuff
  k.on([l * .52, 14, 2], [0, 16, t]); k.ball([0, 0, 0], [15.4, 13.6, 13.4], W.navy, { k: 2 }).ball([-11, -9, 2], [8, 5, 9], W.navy, { k: 3 });
  eye(k, -1, 5, 11.4, 5.2, 1.5, -.4); eye(k, 9.6, 4.6, 8.8, 4.8, 1.4, -.4);
  k.coil([-1.4, -4.6, 12.6], [5, -7.6, 14], [10.6, -3.6, 9.4], 1.4, 1.4, C.white, EN).ball([5.4, -7, 12], [2.6, 2.2, 1.6], W.pink, EN); k.on();
  k.ball([-l * .86, 2.6, 7], [6, 2.6, 5], W.navy, { k: 1 }).ball([l * .3, 2.6, 8], [6, 2.6, 5], W.navy, { k: 1 });
};
const sockFlat = k => {
  stripes(k, [-31, 5, 0], [-12, 7, 0], [8, 6, 0], 6, 6.6, 7, RW, { k: 1 }); k.coil([-31, 5, 0], [-34, 5, 0], [-35, 5, 0], 7, 7, W.navy, {}).ball([19, 6, 2], [16, 6, 12], W.navy, { k: 2 });
  for (const x of [13, 24]) crossed2(k, x, 7.6, 13.6, 2.8, 1.3, C.white); k.ball([18.6, 3.4, 14], [2.6, 1.6, 1.4], W.pink, EN); k.coil([-20, 9, 4], [-14, 17, 4], [-8, 9, 4], 1, 1, W.red, {}); };

// a steam iron that hops on its plate. y: how high it is off the ground, puff: the steam it leaves
const iron = (y, lean, gape, puff) => k => {
  if (puff) for (const [x, v, r] of [[-20, 6, 7], [-9, 4, 6], [6, 5, 7], [17, 4, 5.4], [-28, 4, 4.4]]) k.ball([x, v, -2], [r * 1.1, r * .8, r], W.suds, en({ k: 2 }));
  k.on([0, y, 0], [0, 14, lean]);
  k.coil([-20, 5.6, 0], [0, 5.6, 0], [27, 4.6, 0], 13, 4, W.cobalt, en({ k: 2 })).ball([-7, 13, 0], [21, 15, 13], W.cobalt, en({ k: 5 })).ball([11, 10, 0], [16, 10, 11], W.cobalt, en({ k: 6 })).box([0, -21, 0], [60, 20.6, 40], .4, W.cobalt, { cut: 1, k: .8, mat: 3 });
  k.box([-10, 2, 0], [20, 2.4, 14.6], 2, W.chrome, EN).coil([6, 2, 0], [20, 2, 0], [32, 2, 0], 9, 2.4, W.chrome, en({ k: 2 })).box([4, -6, 0], [60, 6, 30], .4, W.chrome, { cut: 1, k: .4, mat: 3 });
  k.coil([-22, 22, 0], [-20, 39, 0], [-2, 36, 0], 4.4, 4.6, C.white, EN).coil([-2, 36, 0], [8, 34, 0], [11, 19, 0], 4.6, 4, C.white, EN);          // the handle
  k.coil([-24, 22, -3], [-36, 26, -4], [-33, 40, -4], 2, 1.7, W.navy, EN).ball([-12, 24, 9.6], [4.4, 3.4, 2.6], W.orange, EN);
  eye(k, -3, 14.6, 12.4, 5.4, 1.5, -.5); eye(k, 8.8, 13.8, 10.2, 5, 1.5, -.5);
  k.coil([-10, 21, 11.4], [-4, 21.6, 15.6], [2, 17.6, 15.6], 1.9, 1.8, W.navy, EN).coil([15.8, 19.6, 7.4], [11, 20.6, 12.4], [6.4, 17, 14.6], 1.9, 1.8, W.navy, EN);
  k.ball([4, 6.6, 12.6], [5, gape, 2.4], C.void, EN).box([4, 6.4 + gape * .7, 14.6], [3, 1.1, .8], .5, C.white, EN); k.on();
};
const ironFlat = k => {
  k.box([-6, 3, 0], [24, 2.4, 13], 2, W.chrome, en({ rot: [0, 0, 3] })).coil([10, 3, 0], [22, 3, 0], [33, 3, 0], 8, 2.4, W.chrome, en({ k: 2 })).ball([-5, 8, 0], [25, 6.4, 13], W.cobalt, en({ k: 2 }));
  k.coil([-20, 12, -2], [-12, 22, -2], [2, 15, -2], 3.4, 3.4, C.white, EN).coil([-28, 8, 0], [-36, 12, 2], [-34, 3, 6], 1.8, 1.6, W.navy, EN); for (const [x, v, r] of [[-34, 4, 4], [30, 9, 4.4], [24, 14, 3]]) k.ball([x, v, -4], r, W.suds, EN);
  for (const x of [-3, 10]) crossed2(k, x, 9, 14, 2.8, 1.3, C.white); k.ball([3.4, 4, 14], [2.8, 1.6, 1.4], C.void, EN); };

// a laundry moth, all fluff. w: the wings, up or down; t: its tilt
const moth = (w, t) => k => {
  k.on([0, 0, 0], [0, 12, t]);
  for (const s of [-1, 1]) { k.on([s * 6, 3, -3], [0, 12 - s * 22, t + s * (w ? 34 : -20)]); k.ball([s * 14, 5, 0], [14, 12, 2.6], W.mothL, { k: 1 }).ball([s * 10, -8, 0], [10, 8, 2.6], W.mothL, { k: 2 }).coil([s * 4, 14, 1.6], [s * 18, 21, 1.6], [s * 27, 6, 1.6], 1.8, 2.4, W.moth, { k: 1 }).ball([s * 15, 6, 2.2], [5.4, 5.4, 1.6], W.orange, EN).ball([s * 15, 6, 3.6], [2.6, 2.6, 1.2], W.mothD, EN).ball([s * 11, -9, 2], [3, 3, 1.4], W.orange, EN); }
  k.on([0, 0, 0], [0, 12, t]);
  k.ball([0, -4, 0], [9.4, 12.4, 9.4], W.moth, { k: 2 }).ball([0, 4.4, 2], [11, 9.4, 9.6], W.moth, { k: 3 }); for (const [x, y] of [[-9, -2], [-6, -11], [0, -15], [6, -11], [9, -2], [-5, -5], [5, -6], [0, -10]]) k.coil([x * .8, y + 3, 6 - Math.abs(x) * .4], [x, y, 8 - Math.abs(x) * .4], [x * 1.16, y - 3, 6 - Math.abs(x) * .4], 3.4, 1.2, (x * 3 + y) % 2 ? W.moth : W.mothL, { k: 1 });
  for (const s of [-1, 1]) { k.coil([s * 4, 12, 3], [s * 5, 21, 3], [s * 11, 23, 3], 1.4, 1.8, W.mothD, EN).ball([s * 11.6, 23, 3], 2.4, W.mothD, EN); }
  orb(k, -4.4, 4.6, 10, 4.6, .6); orb(k, 5.6, 4.6, 9.8, 4.5, .6); k.ball([.6, -1.6, 11.4], [2.4, 1.8, 1.4], C.void, EN); k.on();
};
const mothPop = k => { for (let i = 0; i < 9; i++) { const a = i * .698, r = 20 + 5 * Math.sin(i * 4.3), c = Math.cos(a), s = Math.sin(a); k.ball([c * r, s * r, 0], 7 + 1.6 * Math.sin(i * 3), i % 3 ? W.mothL : W.moth, en({ k: 2 })).ball([c * (r + 12), s * (r + 12), 0], 3, W.mothL, EN); } k.ball([0, 0, -3], [17, 15, 5], W.mothL, en({ k: 6 })); orb(k, -5, 1.4, 5, 4.3, 0, .6); orb(k, 5.4, 2.8, 5, 4.3, 0, .6); };

const button = k => { k.on([0, 0, 0], [10, -24, 12]); k.disc([0, 0, 0], 19, 4, 3, W.teal, EN).ball([0, 0, 12], [14, 14, 10.4], W.teal, { cut: 1, k: 2, mat: 3 }).ring([0, 0, 3.6], 16.6, 2.6, [70, 204, 204], en({ k: 1 })); for (const [x, y] of [[-4.6, -4.6], [4.6, -4.6], [-4.6, 4.6], [4.6, 4.6]]) k.disc([x, y, 0], 2.4, 12, .6, C.void, { cut: 1, k: .8, mat: 3 }); k.rod([-4.6, -4.6, 2.6], [4.6, 4.6, 2.6], 1.5, 1.5, W.red, EN).rod([4.6, -4.6, 3], [-4.6, 4.6, 3], 1.5, 1.5, W.red, EN); k.on(); };
// a clothes peg, points down. y0: where the points are; hit: it is stuck in something
const peg = (y0, hit) => k => {
  k.on([0, y0, 0], [0, 24, 0]);
  for (const s of [-1, 1]) k.coil([s * 7.4, 84, 0], [s * 11, 60, 0], [s * 5.4, 42, 0], 6, 7, W.wood, {}).coil([s * 5.4, 44, 0], [s * 6.6, 20, 0], [s * 2.6, 3, 0], 7, 3.4, W.wood, { k: 2 }).coil([s * 9, 80, 6], [s * 12, 60, 6.6], [s * 7, 44, 7], 1, 1, W.woodD, EN);
  k.box([0, 28, 0], [1.2, 22, 14], .6, W.woodD, { cut: 1, k: .8 }); for (const y of [47, 51.6, 56.2]) k.coil([-13.6, y, 3], [0, y + 1, 17], [13.6, y, 3], 2.3, 2.3, W.chrome, EN);
  k.coil([-13, 47, 3], [-15, 36, 4], [-7, 34, 9], 2, 1.8, W.chrome, EN).coil([13, 56, 3], [16, 66, 4], [9, 69, 8], 2, 1.8, W.chrome, EN); k.on();
  if (hit) for (const [x, y, r] of [[-13, 3, 5], [13, 3, 5.4], [-6, 3, 4], [7, 2.6, 4], [20, 2, 3]]) k.ball([x, y, 6], [r, r * .7, r], C.white, { k: 1 });
};
const SPECK = [W.cobalt, W.pink, C.white, W.green, W.orange];
const powder = k => { for (const [x, y, z, r] of [[-6, -5, 0, 9], [6, -4, 1, 9.4], [0, 5, 0, 9], [-1, -10, 2, 7], [8, 6, -2, 5.6], [-9, 5, -1, 5]]) k.ball([x, y, z], [r, r * .86, r], W.powderW, { k: 1.4 }); for (const [x, y, z, i] of [[-8, -3, 8.6, 0], [-2, 2, 9, 1], [5, -2, 10, 3], [1, 9, 7.6, 4], [-3, -10, 9, 3], [10, -7, 7, 1], [7, 6, 4, 0], [-10, 6, 3.4, 4], [3, -9, 8.6, 0]]) k.ball([x, y, z], [2.2, 1.9, 1.6], SPECK[i], EN); for (const [x, y, r, i] of [[-13, 14, 2.4, 0], [2, 18, 2.8, 1], [12, 15, 2.2, 2], [-5, 23, 1.7, 0], [7, 23, 1.5, 3]]) k.ball([x, y, 0], r, i ? SPECK[i] : W.powderW, i ? EN : {}); };
const powderSplat = k => { k.ball([0, 2, 0], [27, 5, 14], W.powderW).ball([-1, 6, 0], [18, 8, 12], W.powderW, { k: 5 }).ball([1, 11, 0], [9, 7, 9], W.powderW, { k: 5 }); for (let i = 0; i < 16; i++) { const x = -22 + (i * 17.3) % 44, h = 12 * (1 - Math.abs(x) / 27), y = 2 + (i * 5.7) % 10 * h / 11; k.ball([x, y, 13 - Math.abs(x) * .16 - y * .3], [1.9, 1.6, 1.8], SPECK[i % 5], EN); } };

// a short tube light. The origin is the middle of the glass
const tube = k => k.rod([-32, 0, 0], [32, 0, 0], 8.6, 8.6, C.white, { mat: 4 });
const tubeShade = k => {
  k.on([0, 0, 0], [16, 0, 0]); k.box([0, 15, 0], [48, 8, 19], 7, W.mint, EN).box([0, 4, 0], [43, 11, 15], 5, C.white, { cut: 1, k: 1, mat: 3 }).box([0, 22, 0], [30, 5, 10], 4, W.powder, en({ k: 1 }));
  for (const s of [-1, 1]) k.disc([s * 39, 0, 0], 9.6, 4.4, 2, W.chrome, en({ rot: [0, 90, 0] })).rod([s * 40, 4, 0], [s * 40, 12, 0], 3, 3, W.chrome, EN); k.on();
  for (const s of [-1, 1]) k.coil([s * 22, 26, 0], [s * 22, 38, 0], [s * 20, 53, 0], 1.7, 1.7, W.chromeD, EN);
};
// a chrome tap with a cross for a handle; the origin is the middle of its mouth
const spoutTap = k => {
  k.disc([0, 33, -18], 22, 5, 3, W.powder, EN).ring([0, 33, -13], 18, 2.4, W.chrome, EN);
  k.coil([0, 33, -18], [0, 37, 6], [0, 4, 6], 14, 12.4, W.chrome, EN).box([0, -30, 0], [60, 30, 60], 1, C.void, { cut: 1, k: .6, mat: 3 });
  k.on([0, 3, 6], [-14, 0, 0]); k.disc([0, -9, 0], 10.4, 14, 2, C.void, { cut: 1, k: 1.5, rot: [90, 0, 0] }).ring([0, 0, 0], 13.8, 3.4, W.chrome, en({ rot: [90, 0, 0], k: 1 })); k.on();
  k.rod([0, 40, 0], [0, 51, 2], 6, 5, W.chrome, EN); k.on([0, 54, 3], [22, 24, 0]); for (const a of [0, 90]) { const c = Math.cos(a * .01745) * 19, s = Math.sin(a * .01745) * 19; k.rod([-c, 0, -s], [c, 0, s], 4, 4, W.chrome, EN).ball([c, 0, s], 5.6, W.red, EN).ball([-c, 0, -s], 5.6, W.red, EN); } k.ball([0, 3, 0], [6.4, 4.4, 6.4], W.red, EN); k.on();
};
const washRope = k => { k.rod([-20, 0, 0], [52, 0, 0], 2.2, 2.2, W.rope); for (let i = -1; i < 6; i++) k.coil([i * 8 - 3.4, -1.5, 1], [i * 8, 0, 3.6], [i * 8 + 3.4, 1.5, 1], 1.7, 1.7, i % 2 ? W.rope : C.white, { k: .4 }); k.box([-30, 0, 0], [30, 30, 30], .1, W.rope, { cut: 1, k: .1 }).box([62, 0, 0], [30, 30, 30], .1, W.rope, { cut: 1, k: .1 }); };
const pegpost = k => { k.disc([0, 3, -8], 13, 3, 2, W.powder, EN).ring([0, 3, -5], 10.4, 1.6, W.chrome, EN).coil([0, 8, -6], [0, 9, 10], [0, 0, 11], 3.8, 3.8, W.red, EN).coil([0, 0, 11], [0, -10, 11], [3, -5, 19], 3.8, 3, W.red, EN).ring([0, -1, 9], 4.4, 1.9, W.rope, { rot: [0, 60, 0] }).ring([0, 1.6, 10], 4.4, 1.8, C.white, { rot: [0, 50, 10] }); };

// the washing. The origin is the line it hangs on; every piece wears its pegs
const pegOn = (k, x, y) => k.box([x - 1.8, y - 1, 6], [1.9, 7, 2.6], 1, W.wood, {}).box([x + 1.8, y - 1, 6], [1.9, 7, 2.6], 1, W.wood, {}).rod([x - 3, y - .6, 8], [x + 3, y - .6, 8], 1.1, 1.1, W.chrome, EN);
const WASH = {
  shirt: k => { k.box([0, -36, 0], [20, 32, 3.4], 3, W.teal, { k: 2 }).ball([-10, -66, 1], [11, 5, 4], W.teal, { k: 3 }).ball([11, -65, 1], [10, 6, 4], W.teal, { k: 3 }); for (const s of [-1, 1]) k.coil([s * 17, -9, 0], [s * 29, -14, 0], [s * 33, -32, 1], 8, 7.4, W.teal, { k: 3 }).ring([s * 33, -36, 1], 5.6, 2, C.white, en({ rot: [90, 0, 0] }));
    k.ball([0, -3, 3], [9, 7, 5], C.void, { cut: 1, k: 1.6 }).coil([-9, -3, 3], [0, -13, 6], [9, -3, 3], 1.9, 1.9, C.white, EN); k.ball([0, -34, 3.4], [8, 8, 2], W.yellow, { k: .6 }).ball([-2.6, -32, 5], 1.3, C.ink, EN).ball([2.8, -32, 5], 1.3, C.ink, EN).coil([-3.4, -36, 5], [0, -39, 5.6], [3.4, -36, 5], .8, .8, C.ink, EN); k.coil([-12, -14, 3], [-14, -34, 5], [-11, -54, 3], 1, 2, W.teal, { k: 3 }); pegOn(k, -15, -2); pegOn(k, 15, -2); },
  sock: k => { stripes(k, [0, 0, 0], [1, -18, 0], [0, -36, 0], 8, 8.4, 6, [W.yellow, W.green], {}); k.coil([0, -36, 0], [0, -50, 1], [15, -50, 2], 8.6, 8.4, W.green, { k: 2 }).ball([17, -50, 2], [8, 8.6, 8], W.yellow, { k: 1 }).ring([0, 0, 0], 7, 2.8, W.yellow, { rot: [90, 0, 0] }); pegOn(k, 0, 1); },
  towel: k => { for (let i = 0; i < 6; i++) k.box([0, -8 - i * 13.4, Math.sin(i * 1.3) * 1.6], [25 + Math.sin(i * 2) * .6, 7.4, 3.6], 2.4, i % 2 ? C.white : W.red, { k: 1 }); for (let i = 0; i < 9; i++) k.coil([-23 + i * 5.8, -81, 0], [-23.4 + i * 5.8, -84, 0], [-22 + i * 5.8, -88, 0], 2, 1.5, C.white, {}); pegOn(k, -19, -1); pegOn(k, 19, -1); },
  pants: k => { k.box([0, -14, 0], [23, 13, 4], 3, W.pink, { k: 2 }).coil([-12, -22, 0], [-14, -34, 0], [-14, -44, 0], 12, 11.4, W.pink, { k: 4 }).coil([12, -22, 0], [14, -34, 0], [14, -44, 0], 12, 11.4, W.pink, { k: 4 }).box([0, 0, 18], [60, 80, 13.4], 1, W.pink, { cut: 1, k: 1 }).box([0, -56, 0], [60, 6, 30], .4, W.pink, { cut: 1, k: .6 }); k.box([0, -4, 0], [23.6, 3, 5.4], 2, C.white, EN); for (const s of [-1, 1]) k.box([s * 14, -49, 0], [13, 2.4, 6], 2, C.white, EN); for (const [x, y] of [[-14, -20], [2, -15], [14, -24], [-8, -34], [16, -38], [-18, -42]]) k.ball([x, y, 4.6], [3.2, 3.2, 1.2], C.white, EN); pegOn(k, -17, -1); pegOn(k, 17, -1); }
};
// the top of a conveyor belt, 64 long and the same at both ends
const belt = t => k => {
  k.box([32, 2.6, 0], [90, 4, 13], 1, W.navy, EN).box([32, -5, -3], [90, 3, 9], .6, W.powderD, EN); for (let i = -1; i < 5; i++) { k.box([i * 16 + 4 + t * 8, 6, 0], [2.6, 1.8, 13], 1, W.yellow, EN).box([i * 16 + 4 + t * 8, 2.6, 13], [2.6, 3.6, 1.4], 1, W.yellow, EN); }
  for (let i = -1; i < 3; i++) { const x = i * 32 + 16; k.disc([x, -3.4, 8], 4.2, 5, 1.4, W.chrome, EN); const a = t * .9; k.rod([x - Math.cos(a) * 2.6, -3.4 - Math.sin(a) * 2.6, 13], [x + Math.cos(a) * 2.6, -3.4 + Math.sin(a) * 2.6, 13], .9, .9, W.navy, EN); }
  k.box([-60, 0, 0], [60, 60, 60], .1, W.navy, { cut: 1, k: .1, mat: 3 }).box([124, 0, 0], [60, 60, 60], .1, W.navy, { cut: 1, k: .1, mat: 3 });
};
/* a round glass door, R: the middle of its chrome rim, about the frame's origin. in: what shows through it */
const shine = (k, R, z) => k.coil([-R * .66, R * .1, z], [-R * .62, R * .56, z + 2], [-R * .1, R * .68, z], R * .045, R * .075, C.white, EN).ball([-R * .62, -R * .14, z], [R * .06, R * .08, 2], C.white, EN);
const WHIRL = [W.red, C.white, W.yellow, W.cobalt, W.pink];
const blur = (k, R, z, t) => { for (let i = 0; i < 5; i++) { const a = t + i * 1.2566, p = (d, r) => [Math.cos(a + d) * r, Math.sin(a + d) * r, z]; k.coil(p(0, R * .1), p(.5, R * .6), p(1.5, R * .74), R * .06, R * .15, WHIRL[i], EN); } };
const door = (open, spin) => k => {
  if (open) { k.disc([0, 0, -8], 52, 7, 4, W.chromeD, EN).disc([0, 0, 0], 40, 40, 2, W.drum, { cut: 1, k: 1, mat: 3 }).disc([0, 0, -14], 42, 2, 1, W.drum, EN).ring([0, 0, 0], 42, 5, W.lips, EN); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 6 + i * 3.4; k.ball([Math.cos(a) * r, Math.sin(a) * r, -11.6], [2, 2, 1], W.chromeD, EN); }
    k.on([-53, 0, 4], [0, -138, 0]); k.ring([53, 0, 0], 44, 8, W.chrome, EN).disc([53, 0, 0], 41, 3, 2, W.glassL, EN).ball([98, 0, 0], [6, 13, 9], W.chromeD, EN); k.on([-53, 0, 4], [0, 42, 0]); k.on([-53 - 39.4, 0, 39.5], [0, 42, 0]); shine(k, 42, 4); k.on(); for (const y of [15, -15]) k.box([-53, y, 4], [5, 5, 7], 2, W.chromeD, EN); return; }
  k.disc([0, 0, -8], 52, 7, 4, W.chromeD, EN).ball([0, 0, -2], [42, 42, 14], W.glass, EN);
  if (spin) { blur(k, 40, 11, spin); k.ball([0, 0, 13], [7, 7, 3], W.suds, EN); for (const [x, y, r] of [[-22, -20, 5], [-10, -28, 6], [6, -29, 5.4], [20, -22, 5]]) k.ball([x, y, 11], [r, r, 3], W.suds, EN); }
  else { k.ball([-14, -20, 5], [17, 12, 8], W.red, en({ k: 1 })).ball([13, -22, 5], [17, 11, 8], C.white, en({ k: 1 })).ball([1, -12, 6], [13, 9, 7], W.yellow, en({ k: 1 })).coil([-20, -8, 8], [-4, -2, 12], [18, -11, 9], 3, 4, W.cobalt, en({ k: 1 })); }
  k.ring([0, 0, 0], 45, 8.4, W.chrome, EN); shine(k, 40, 13); k.ball([49, 0, 6], [6, 12, 6], W.chromeD, EN);
};
const WAD = [[-9, 7, 6, 13, W.red], [10, 8, 4, 13, C.white], [2, -10, 7, 14, W.cobalt], [-13, -8, 0, 12, W.yellow], [15, -6, 0, 11, W.pink], [1, 17, -2, 10, W.green]];
// washing screwed into a ball, R across the middle
const wad = (k, x, y, z, R, a) => { k.on([x, y, z], [a * .2, a * .3, a], R / 26); for (const [u, v, w, r, c] of WAD) k.ball([u, v, w], [r, r * .9, r], c, { k: 1.6 }); stripes(k, [-20, 4, 10], [-4, 0, 24], [17, 9, 11], 4, 4.4, 6, RW, { k: 1 }); k.coil([-12, -16, 9], [2, -9, 22], [12, -19, 8], 3.4, 4, C.white, { k: 1 }).coil([4, 22, 6], [9, 14, 17], [19, 12, 8], 3, 3.6, W.yellow, { k: 1 }); k.on(); };
const ball = t => k => { wad(k, 0, 0, 0, 25, t ? 96 : 0); for (const [x, y, r] of t ? [[-29, 12, 3], [-27, -14, 2.4], [22, 24, 2]] : [[-28, -6, 3], [-24, 19, 2.4], [26, -18, 2]]) k.ball([x, y, 0], [r, r * 1.2, r], W.sudsB, EN); };
/* soapy water going right, 220 long and the same at both ends (as the Boiler Room's jet) */
const soapjet = t => k => {
  const all = f => { for (const d of [-220, 0, 220]) f(d); };
  k.rod([-40, 0, -4], [260, 0, -4], 19, 19, W.sudsB, EN);
  for (let i = 0; i < 6; i++) { const x = (i * 36.67 + 10 + t * 18) % 220, y = 11 * Math.sin(i * 2.1 + t); all(d => { if (x + d > -60 && x + d < 280) k.coil([x + d - 24, y, 12], [x + d, y + 3, 15], [x + d + 26, y - 1, 12], 3, 4.6, [118, 186, 226], en({ k: 3 })); }); }
  for (let i = 0; i < 14; i++) { const x = (i * 15.71 + t * 8) % 220, up = i % 2 ? 1 : -1, r = 6.4 + 3 * Math.sin(i * 2.7 + t * 2); all(d => { if (x + d > -30 && x + d < 250) k.ball([x + d, up * (17 + 3 * Math.sin(i * 1.9 + t)), 4], r, W.suds, en({ k: 1 })); }); }
  k.box([-60, 0, 0], [60, 80, 80], .1, W.suds, { cut: 1, k: .1, mat: 3 }).box([280, 0, 0], [60, 80, 80], .1, W.suds, { cut: 1, k: .1, mat: 3 });
};
// the wave along the floor that has to be jumped: a deep colour with a dark rim behind it and white caps, so that it shows on a pale floor. a: water, b: foam, c: rim
const shockRing = (a, b, c) => k => {
  for (const s of [-1, 1]) k.coil([s * 4, 4, -5], [s * 24, 3.4, -5], [s * 35, 12, -5], 6.4, 8, c, en({ k: 2 })).coil([s * 35, 12, -5], [s * 42, 23, -5], [s * 30, 26, -5], 8, 3.6, c, en({ k: 2 }));
  for (const s of [-1, 1]) { k.coil([s * 4, 5, 4], [s * 24, 5, 6], [s * 35, 13, 4], 4.6, 5.4, a, en({ k: 2 })).coil([s * 35, 13, 4], [s * 40.6, 22, 4], [s * 31, 25, 4], 5.4, 1.8, a, en({ k: 2 })); k.coil([s * 27, 26.6, 7], [s * 37, 29, 8], [s * 41, 19, 7], 2.2, 2.6, b, en({ k: 1 })); for (const [x, y, r, w] of [[12, 11, 4, 1], [21, 14, 4.4, 1], [28, 18, 3, 0], [18, 22, 2.6, 0]]) k.ball([s * x, y, 6], r, w ? b : a, en({ k: .6 })); }
  k.ball([0, 7, 6], [7, 4.6, 6], b, en({ k: 1 }));
};
// foam on the floor: blue under and round it, and a few big bubbles with blue rims, or it is lost on a pale floor
const sudspatch = k => {
  k.ball([0, 3.6, -4], [58, 7, 14], W.cobalt, EN); for (const [x, r] of [[-40, 7], [-22, 10], [0, 10.6], [21, 10], [40, 7.4]]) k.ball([x, 7, -8], [r + 3, r, 6], W.cobalt, en({ k: 4 }));
  k.ball([0, 5.4, 4], [50, 4, 12], W.suds, EN); for (let i = 0; i < 13; i++) { const x = -46 + i * 7.6, r = 4 + 2.4 * Math.sin(i * 2.3 + 1) + 1.4 * (1 - Math.abs(x) / 52); k.ball([x, 6.4 + r * .5, 4 + (i * 5) % 7], r, i % 4 ? W.suds : W.sudsB, en({ k: .8 })); }
  for (const [x, y, r] of [[-31, 13, 6], [-6, 15, 7.4], [22, 14, 6.6], [42, 9, 4.6]]) k.ball([x, y, 11], r, [170, 220, 250], EN).ring([x, y, 15], r, 1.3, W.cobalt, EN).ball([x - r * .3, y + r * .36, 11 + r * .9], [r * .26, r * .2, 1], C.white, EN);
  for (const [x, y, r] of [[-18, 24.6, 2.6], [9, 25.4, 2.4], [33, 22, 2.4]]) k.ball([x, y, 6], r, W.cobalt, EN);
};
// muck on a round glass 150 across: g 1 a little, 2 half, 3 all over
const grime = g => k => { k.on([0, 0, 110], [0, 0, 0]);
  const P = g === 1 ? [[-26, -44, 18, 11, 10], [22, -38, 22, 12, -14], [40, 6, 10, 13, 0], [-46, 0, 8, 12, 14]] : g === 2 ? [[-34, -34, 25, 18, 20], [6, -48, 28, 15, 0], [38, -26, 22, 19, -24], [48, 14, 13, 18, 0], [-50, 6, 13, 21, 12], [-10, -14, 24, 14, 12], [-20, 42, 17, 10, 24]] : [[-34, -34, 31, 24, 20], [8, -46, 34, 20, 0], [40, -22, 26, 27, -24], [46, 20, 20, 24, 0], [-48, 10, 20, 28, 12], [-8, -8, 34, 24, 12], [-22, 44, 26, 18, 24], [22, 46, 25, 17, -26], [4, 22, 26, 18, 0]];
  for (const [x, y, a, b, r] of P) k.ball([x, y, 0], [a, b, 4], W.grime, en({ k: 6, rot: [0, 0, r] })).coil([x - a * .7, y - b * .3, 3.4], [x, y + b * .7, 4], [x + a * .7, y + b * .1, 3.4], 2.6, 4, W.grimeD, en({ k: 3 })); for (const [x, y, h] of g === 1 ? [[22, -38, 20]] : [[-34, -30, 30], [40, -20, 32], [10, -36, 28]]) k.coil([x, y, 0], [x + 2, y - h * .6, 0], [x, y - h, 0], 5, 4, W.grime, en({ k: 3 })); k.on();
};
/* the friend's bag: a net on a hook, the size of the jar; whoever is in it is drawn behind it. The cords go round a pear */
const NET = [58, 96, 214];
const netAt = (a, y) => { const t = y / 118, r = 50 * Math.sin(Math.PI * Math.min(1, .16 + t * .84)) ** .62 * (1 - .16 * t); return [Math.cos(a) * r, y, Math.sin(a) * r * .8]; };
const netBag = k => {
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) for (let j = 0; j < 5; j++) { const a = (i * .349 + .175) * 1 + s * j * .1745 * 1.2, b = a + s * .1745 * 1.2, y = 6 + j * 21.6; if (a > -.1 && b > -.1 && a < 3.24 && b < 3.24) k.rod(netAt(a, y), netAt(b, y + 21.6), 1.5, 1.5, NET, EN); }
  k.coil([-30, 5, 8], [0, -3, 36], [30, 5, 8], 4.4, 4.4, NET, {}).coil([-28, 112, 4], [0, 104, 26], [28, 112, 4], 4, 4, C.white, {}); for (const x of [-16, -6, 5, 15]) k.coil([x * 1.5, 112, 10], [x * .8, 122, 10], [x * .7, 136, 6], 6, 4, NET, { k: 2 });
  k.ring([0, 128, 4], 11, 3.4, C.white, { rot: [84, 0, 0] }).coil([9, 128, 10], [22, 120, 14], [19, 104, 18], 2, 1.7, C.white, {}).ball([19, 102, 18], [3.6, 4.4, 3.6], W.yellow, EN);
  k.coil([0, 134, 0], [-1, 142, 0], [0, 146, 0], 3, 3, W.chrome, EN).ring([0, 145, 0], 5, 1.8, W.chrome, EN);
};
const netOpen = k => {
  k.coil([-60, 8, 10], [-20, 3, 30], [22, 6, 20], 6, 7, NET, {}).coil([22, 6, 20], [52, 6, 10], [66, 9, 0], 7, 3, NET, { k: 2 });
  for (let i = 0; i < 7; i++) { const x = -52 + i * 16; k.coil([x, 8, 8], [x + 9, 34 - Math.abs(i - 3) * 4, 4], [x + 20, 9, 12], 1.6, 1.6, NET, EN).coil([x + 22, 6, 14], [x + 4, 26 - Math.abs(i - 3) * 3, 10], [x - 6, 6, 16], 1.6, 1.6, NET, EN); }
  for (const [x, y, u, v] of [[-46, 30, -58, 40], [-30, 36, -36, 52], [30, 30, 42, 44], [44, 24, 60, 30]]) k.coil([x * .9, 14, 6], [x, y, 6], [u, v, 6], 1.7, 1, NET, EN);
  k.coil([-62, 9, 12], [-70, 26, 10], [-52, 24, 14], 2.6, 2.2, C.white, {}).coil([40, 8, 26], [56, 0, 30], [62, 12, 26], 2.2, 2, C.white, {}).ball([62, 14, 26], [3.6, 4.4, 3.6], W.yellow, EN);
};

/* ---- the Washer. A WIP: swap washer() and its poses, and nothing else has to know. In world px, at scale PX / 2; the origin is the floor under its middle; it is built standing, about its own floor point, and put down at `at`,
   turned by [0, yaw, lean] (lean > 0: its top goes left). lift: where the lower feet touch is worked out from the lean.
   eyes: dial (looking dx, dy), dark, wide, cross, spiral, gone; brow: the soap drawer, [how much higher, tilt]; mouth: smile, flat, ouch, blur, dirty, or 'open' (tongue, spill); hose: points, the last is the nozzle; panel: its side is coming off; tuck: feet drawn up */
const WASHER = {
  sleep: { lean: -2.5, eyes: 'dark', brow: [-13, 0], mouth: 'flat', hose: [[128, 230, -20], [186, 190, -10], [182, 70, 10], [150, 14, 40], [84, 26, 104], [40, 20, 118]] },
  idle0: { lean: 2.6, eyes: 'dial', look: [4, -2], brow: [0, 2], mouth: 'smile', hose: [[128, 262, -20], [190, 290, 0], [212, 226, 10], [178, 170, 20], [190, 120, 24], [222, 128, 28]] },
  idle1: { lean: -2.6, eyes: 'dial', look: [4, -2], brow: [2, -2], mouth: 'smile', hose: [[128, 262, -20], [176, 306, 0], [220, 262, 10], [196, 206, 20], [180, 160, 24], [206, 142, 28]] },
  hop: { lean: 9, tuck: 1, eyes: 'dial', look: [5, -4], brow: [8, 3], mouth: 'smile', hose: [[128, 262, -20], [176, 244, 0], [200, 290, 10], [196, 330, 14], [220, 342, 18]] },
  fill: { lean: 2, eyes: 'dial', look: [6, 6], brow: [9, -3], mouth: 'smile', hose: [[128, 280, -30], [204, 316, -20], [160, 356, 0], [88, 346, 10], [54, 394, 14], [124, 406, 18], [188, 376, 20]], jet: 1 },
  open: { lean: -1, eyes: 'dial', look: [5, -4], brow: [7, 0], mouth: 'open', hose: [[128, 262, -20], [184, 274, 0], [206, 214, 10], [186, 160, 20], [212, 132, 24]] },
  spit: { lean: -8, eyes: 'strain', brow: [-6, 0], mouth: 'open', ball: 1, hose: [[128, 262, -20], [176, 286, 0], [180, 340, 10], [140, 366, 18]] },
  spin0: { lean: 5, eyes: 'wide', brow: [10, 5], mouth: 'blur', turn: 0, whiz: 1, hose: [[128, 262, -20], [186, 262, 0], [212, 312, 10], [186, 350, 14]] },
  spin1: { lean: -5, eyes: 'wide', brow: [6, -5], mouth: 'blur', turn: .63, whiz: 1, hose: [[128, 262, -20], [188, 280, 0], [196, 224, 10], [208, 184, 14]] },
  wobble0: { lean: 15, eyes: 'wide', brow: [12, 9], mouth: 'dirty', turn: .2, panel: -10, bits: 1, hose: [[128, 262, -20], [180, 262, 0], [188, 308, 10], [220, 304, 14]] },
  wobble1: { lean: -14, eyes: 'cross', brow: [2, -9], mouth: 'dirty', turn: .8, panel: -11, bits: 2, hose: [[128, 262, -20], [176, 286, 0], [196, 254, 10], [178, 218, 14]] },
  dizzy: { lean: 4, eyes: 'spiral', brow: [6, 8], mouth: 'open', spill: 1, hose: [[128, 262, -20], [180, 230, 0], [176, 110, 10], [180, 40, 30], [204, 18, 40]] },
  hurt: { lean: 10, eyes: 'cross', brow: [13, -6], mouth: 'ouch', hose: [[128, 262, -20], [186, 266, 0], [190, 320, 10], [160, 346, 14]] },
  out: { at: [172, 143, 0], lean: 86, yaw: 10, eyes: 'gone', brow: [4, 10], mouth: 'open', fall: 1, hose: [[128, 262, -20], [176, 250, 0], [186, 170, 10], [170, 96, 14]] }
};
for (const n in WASHER) { const p = WASHER[n]; p.name = n; p.yaw = p.yaw == null ? 14 : p.yaw; p.at = p.at || [0, Math.abs(Math.sin(p.lean * .01745)) * 128, 0]; p.rot = [0, p.yaw, p.lean]; }
const DOOR = [0, 130, 76];
const washer = p => k => {
  const on = () => k.on(p.at, p.rot), at = v => along(p.rot, v, p.at), open = p.mouth === 'open', FZ = 74;
  on();
  // the box, the hole in it
  k.box([0, 182, 0], [138, 148, 74], 30, W.cream, EN);
  if (open) k.disc([DOOR[0], DOOR[1], 60], 79, 90, 6, W.drum, { cut: 1, k: 3, mat: 3 });
  else k.disc([DOOR[0], DOOR[1], 84], 82, 14, 6, W.creamD, { cut: 1, k: 3, mat: 3 });
  if (p.panel) k.box([150, 170, 0], [20, 104, 52], 10, W.drum, { cut: 1, k: 3, mat: 3 }).coil([134, 230, 20], [150, 200, 20], [132, 160, 20], 8, 8, C.gold, EN).coil([134, 130, 24], [152, 110, 24], [132, 90, 24], 7, 7, W.red, EN);
  k.box([0, 330, 0], [143, 10, 79], 9, W.creamL, EN).box([0, 45, 0], [139.6, 10, 76], 8, W.powder, EN);
  k.box([0, 276, 70], [124, 45, 9], 14, W.powder, EN).box([0, 276, 74], [116, 38, 9], 11, [156, 206, 228], en({ k: 1 }));
  // four short feet
  for (const z of [-44, 44]) for (const x of [-100, 100]) { const y = p.tuck ? 14 : 0; k.coil([x, 48, z], [x, 34, z], [x * 1.03, 16 + y, z + 4], 20, 15, W.chromeD, EN).ball([x * 1.05, 12 + y, z + 8], [27, 13, 24], W.navy, EN).box([x * 1.05, y - 14, z + 8], [40, 14, 40], .5, W.navy, { cut: 1, k: 1, mat: 3 }); }
  // the soap drawer, his brow
  { const [up, a] = p.brow; k.on(at([0, 309 + up, 86]), [0, p.yaw, p.lean + a]); k.box([0, 0, 0], [100, 11, 17], 7, W.cream, EN).box([0, -9, 1], [101, 4, 18], 3.6, W.powderD, EN).box([0, 2, 18], [24, 4.4, 5], 3.6, W.chrome, EN); for (const x of [-84, 84]) k.ball([x, 2, 16], [4, 4, 3], W.chrome, EN); }
  // two dials, his eyes
  for (const s of [-1, 1]) { k.on(at([s * 61, 264, 82]), p.rot); const e = p.eyes, dark = e === 'dark';
    k.ring([0, 0, 0], 32, 5.4, W.chrome, EN).disc([0, 0, 1], 31, 4, 2, dark ? [112, 128, 146] : C.white, EN); if (!dark && e !== 'wide') for (let i = 0; i < 9; i++) { const a = (-30 + i * 30) * .01745; k.rod([Math.cos(a) * 25, Math.sin(a) * 25, 5], [Math.cos(a) * 28.4, Math.sin(a) * 28.4, 5], 1.2, 1.2, i > 6 ? W.red : W.chromeD, EN); }
    const bar = (a, b) => k.rod([...a, 8], [...b, 8], 4, 4, C.ink, EN);
    if (dark) k.coil([-20, -1, 7], [0, -14, 9], [20, -1, 7], 4, 4, C.ink, EN);
    else if (e === 'dial') orb(k, p.look[0], p.look[1], 5, 20, 1, 0);
    else if (e === 'wide') orb(k, 2, 0, 5, 12, 1, 0);
    else if (e === 'cross' || e === 'strain') { bar([s * 19, 14], [s * -15, 0]); bar([s * 19, -14], [s * -15, 0]); }
    else if (e === 'spiral') k.swirl([0, 0, 7], 8.6, 2.7, 3, C.ink, en({ rot: [0, 0, s * 70] }));
    else crossed(k, 0, 0, 8, 14, 4.6); }
  on(); for (const s of [-1, 1]) k.ball([s * 107, 246, 82], [8, 8, 5], p.eyes === 'dark' ? [128, 96, 100] : s < 0 ? W.red : W.green, EN);
  // the door, his mouth
  if (open) {
    k.disc([0, 130, 30], 80, 5, 2, W.drum, EN).ring([0, 130, 73], 82, 10, W.lips, EN);
    for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 16 + i * 3.6; k.ball([Math.cos(a) * r, 130 + Math.sin(a) * r, 35], [3.4, 3.4, 2], W.chromeD, EN); }
    for (const x of [-17, 17]) k.box([x, 192, 72], [14.6, 17, 8], 5, C.white, EN);
    if (!p.spill && !p.fall) for (const x of [-15, 15]) k.coil([x * .9, 78, 20], [x * 1.1, 92, 84], [x * 1.1, 42, 98], 24, 22, W.pink, en({ k: 5 }));          // a towel for a tongue
    // the glass, swung out on its hinge
    k.on(at([-95, 130, 80]), [0, p.yaw + (p.fall ? -96 : -140), p.lean]); k.ring([95, 0, 0], 82, 12, W.chrome, EN).disc([95, 0, 0], 76, 5, 3, W.glassL, EN).ball([178, 0, 0], [10, 24, 14], W.chromeD, EN);
    k.coil([56, -40, -9], [40, 10, -11], [78, 48, -9], 4, 6, C.white, EN).ball([72, -52, -9], [5, 5, 3], C.white, EN); on(); for (const y of [104, 156]) k.box([-97, y, 78], [9, 9, 12], 4, W.chromeD, EN);
  } else {
    k.ball([0, 130, 60], [78, 78, 30], W.glass, EN); const m = p.mouth, Z = 93;
    if (m === 'blur' || m === 'dirty') { k.on(at([0, 130, Z - 5]), p.rot); if (m === 'blur') { blur(k, 74, 2, p.turn); k.ball([0, 0, 3], [13, 13, 5], W.suds, EN); } else { for (let i = 0; i < 5; i++) { const a = p.turn + i * 1.2566, q = (d, r) => [Math.cos(a + d) * r, Math.sin(a + d) * r, 2]; k.coil(q(0, 8), q(.5, 44), q(1.5, 55), 5, 11, i % 2 ? W.grimeD : [140, 88, 48], EN); } k.ball([0, 0, 3], [13, 13, 5], C.caramel, EN); } on(); }
    else { for (const [x, y, r] of [[-44, 92, 12], [-26, 78, 14], [-4, 72, 14], [18, 74, 14], [38, 84, 13], [52, 100, 10]]) k.ball([x, y, 80], [r, r, 10], W.suds, en({ k: 1 }));
      if (m === 'smile') stripes(k, [-46, 142, 82], [2, 84, 104], [48, 146, 82], 9, 9, 9, RW, EN); else if (m === 'flat') stripes(k, [-38, 124, 86], [0, 116, 98], [38, 124, 86], 8, 8, 7, RW, EN); else { stripes(k, [-44, 108, 84], [-20, 156, 102], [2, 122, 90], 9, 9, 5, RW, EN); stripes(k, [2, 122, 90], [22, 90, 100], [46, 130, 82], 9, 9, 5, RW, EN); } }
    k.ring([0, 130, 76], 84, 11, W.chrome, EN); k.on(at([0, 130, 0]), p.rot); shine(k, 74, 86); on(); k.box([92, 130, 84], [8, 22, 9], 6, W.chromeD, EN).ring([-92, 130, 78], 6, 4, W.chromeD, EN);
  }
  // the hose, his trunk
  { const h = p.hose, n = h.length - 1; k.disc([133, h[0][1], -20], 24, 8, 4, W.powderD, en({ rot: [0, 90, 0] })); k.rope(h, 14, W.chromeD, EN); const mid = i => [0, 1, 2].map(j => (h[i][j] + h[i + 1][j]) / 2);
    for (let i = 1; i < n; i++) { const a = i > 1 ? mid(i - 1) : h[0], c = i < n - 1 ? mid(i) : h[n], L = Math.hypot(a[0] - h[i][0], a[1] - h[i][1], a[2] - h[i][2]) + Math.hypot(c[0] - h[i][0], c[1] - h[i][1], c[2] - h[i][2]), m = Math.max(2, Math.round(L / 19)); for (let j = 0; j < m; j++) k.ball(bez2(a, h[i], c, (j + .5) / m), 17.4, W.chrome, en({ k: 1 })); }
    const e = h[n], q = h[n - 1], d = Math.hypot(e[0] - q[0], e[1] - q[1], e[2] - q[2]), u = [0, 1, 2].map(i => (e[i] - q[i]) / d), to = l => e.map((v, i) => v + u[i] * l); k.rod(to(-6), to(6), 19, 21, W.red, EN).ball(to(24), 12, C.void, EN);
    if (p.jet) for (const [l, y, r] of [[44, 0, 10], [40, 12, 6], [58, -8, 7], [62, 6, 6]]) k.ball([to(l)[0], to(l)[1] + y, e[2]], r, W.sudsB, EN); }
  if (p.panel) { k.on(at([150, 62, 10]), [0, p.yaw, p.lean + p.panel]); k.box([4, 104, 0], [7, 106, 60], 6, W.creamL, EN).ball([12, 192, 30], [3, 5, 5], W.chrome, EN); }
  k.on();
  if (p.ball) wad(k, 66, 118, 150, 33, 40);
  if (p.whiz) for (const s of [-1, 1]) for (const [y, l] of [[60, 34], [200, 40], [320, 30]]) k.coil([s * 172, y - l, 0], [s * 188, y, 0], [s * 172, y + l, 0], 1.6, 4.6, C.white, EN);
  if (p.bits) for (const [x, y, r, b] of p.bits === 1 ? [[-196, 300, 13], [-210, 130, 10], [196, 60, 12], [150, 384, 9, 1], [-60, 386, 11], [214, 180, 9, 1]] : [[-190, 190, 12], [-150, 340, 10, 1], [10, 384, 12], [-204, 80, 10, 1], [-178, 262, 8]]) if (b) k.disc([x, y, 40], r, 5, 2, W.chrome, en({ rot: [40, 30, 0] })).disc([x + 3, y + 3, 40], r * .5, 12, 2, W.chromeD, en({ rot: [40, 30, 0] })); else k.ball([x, y, 40], r, W.suds, EN).ball([x + r, y - r * .8, 40], r * .6, W.sudsB, EN);
  if (p.spill) { const c = [[W.red, C.white], [W.yellow, W.green], [W.cobalt, W.pink], [W.teal, C.white]]; [[-46, 92, -96, 30, -70, 12, 13], [-14, 84, -30, 40, -20, 14, 15], [22, 84, 40, 30, 58, 12, 14], [52, 98, 84, 40, 116, 14, 12]].forEach(([x, y, u, v, a, b, r], i) => { stripes(k, [x, y, 60], [x * 1.1, y + 6, 130], [u, v, 124], r, r, 5, c[i], {}); stripes(k, [u, v, 124], [u, b, 128], [a, b, 144], r, r * 1.1, 3, c[i], {}); }); k.ball([4, 104, 74], [40, 22, 30], C.white, { k: 3 }); }
  if (p.fall) { const d = at([0, 130, 90]); for (const [x, y, r] of [[-50, 14, 16], [-26, 12, 14], [-2, 14, 17], [24, 12, 14], [48, 11, 12], [-14, 34, 12], [8, 40, 11], [2, 60, 9]]) k.ball([d[0] + x, y, 118], r, W.suds, en({ k: 1 })); const e = at([61, 264, 96]); stripes(k, [e[0] - 40, e[1] + 20, 96], [e[0] - 4, e[1] + 34, 132], [e[0] + 8, e[1] - 22, 116], 13, 14, 6, RW, {}); k.ball([e[0] + 14, e[1] - 34, 116], [21, 14, 14], W.navy, { k: 2 }); }
};
// what the world wants to know, from the anchor, in world px, y down: the face, the middle of the door and its radius, the body's box, and the mouth of the hose
const washerAt = p => { const n = Math.round, f = along(p.rot, [0, 264, 82], p.at), d = along(p.rot, DOOR, p.at), h = along(p.rot, p.hose[p.hose.length - 1], p.at), out = p.name === 'out'; return { fx: n(f[0]), fy: -n(f[1]), dx: n(d[0]), dy: -n(d[1]), dr: 75, bw: out ? 330 : 276, bh: out ? 286 : 336, hx: n(h[0]), hy: -n(h[1]) }; };

/* ---- the friends. WIPs: swap a friend's own colours and dress (S) and nothing else has to know. p: the same numbers as junji and momo.
   S: suit, belly, face, paw (colours); neck, head: what makes it that animal; shape: [width, height] of the head */
const pal = (S, p) => k => {
  const b = p.bend || 0, J = S.suit, [hw, hh] = S.shape;
  p.feet.forEach(([x, y, a], i) => { const s = i ? 1 : -1; k.coil([x * .62, 28 + p.y - b, 0], [x * .9, 18 + y, 1], [x, 8 + y, 2], 9.4, 13, J, { k: 4 }).ball([x + s, 6 + y, 4], [14, 6.6, 14], S.foot || J, { k: 3, rot: [0, 0, a] }); for (const q of [-7.4, 0, 7.4]) k.ball([x + s + q, 3.8 + y + q * Math.sin(a * .01745), 17.4 - Math.abs(q) * .4], [3.2, 3.4, 3.6], S.claw || S.paw, EN); });
  k.on([0, p.y - b, 0], [0, p.yaw, p.lean]); k.ball([0, 32, 0], [16.4, 17, 14], J, { k: 4 }).ball([0, 45, 0], [12, 11, 11], J, { k: 7 }).ball([0, 30, 8], [11, 13, 9], S.belly, { k: 1 }).ball([0, 29, 16.8], [1.3, 1.5, 1], C.void, EN); if (S.body) S.body(k);
  p.hands.forEach((h, i) => { const s = i ? 1 : -1; k.coil([s * 9, 48, 2], [(s * 13 + h[0]) / 2 + s * 4, (46 + h[1]) / 2 - 2, h[2] * .6], h, 5.4, 4.8, J, { k: 3 }).ball(h, [6, 5.6, 5], S.paw, { k: 1.4 }); for (const q of [-4, 0, 4]) k.ball([h[0] + q, h[1] + (h[1] > 44 ? 5.4 : -5.4) - Math.abs(q) * .2, h[2] + 1.6], [2.5, 3.1, 2.5], S.paw, EN); });
  k.on([p.head[0], 65 + p.y - b + p.head[1], 3], [p.nod, p.yaw, p.lean + p.tip]);
  k.ball([0, 0, 0], [hw, hh, 16], J, { k: 2 }).ball([0, -1.4, 6.6], [hw * .79, hh * .78, 11.6], S.face, { k: 1 }); S.head(k, p);
  const o = p.mood === 'sad' ? 1 : 0, ink = S.brow || J;
  if (p.mood === 'cheer') for (const s of [-1, 1]) k.coil([s * 10.6, .6, 15.2], [s * 7, 6.4, 19], [s * 3.2, .6, 18.4], 1.6, 1.6, C.ink); else for (const s of [-1, 1]) orb(k, s * 6.9, 1.4, 16, 3.8, p.mood === 'hop' ? .7 : 0, o * 1.2);
  if (o) { for (const s of [-1, 1]) k.coil([s * 11, 5.8, 14.6], [s * 7, 8.2, 17.6], [s * 3, 9.2, 17], 1.1, 1, ink, EN); k.coil([-3.4, -8.6, 16.6], [0, -5.4, 19], [3.4, -8.6, 16.6], 1.3, 1.3, C.ink).ball([9.6, -5.4, 15.8], [2, 2.6, 1.6], C.sweat, EN); }
  else { const q = p.mood === 'cheer' ? 1.2 : 1; k.ball([0, -6.2, 17], [5 * q, 3.8 * q, 2.2], C.void, EN).ball([0, -8.2 * q + .6, 18.6], [3, 1.6, 1.2], W.pink, EN).box([0, -3.8 - .3 * q, 18.8], [2.8, 1.1, .8], .5, C.white, EN); }
  for (const s of [-1, 1]) k.ball([s * 11, -4.6, 13.4], [2.3, 1.6, 1.3], C.flush, EN);
  k.on();
};
const RABBIT = { suit: W.rabbit, belly: W.rabbitB, face: W.rabbitB, paw: W.rabbit, claw: W.rabbitB, brow: [176, 30, 96], shape: [18, 17], head: (k, p) => { const d = p.mood === 'sad' ? 1 : 0; for (const s of [-1, 1]) { const f = d && s > 0; k.coil([s * 7, 12, -1], [s * 9, 30, -1], f ? [s * 24, 32, 2] : [s * (12 - d), 49, -2], 6, 5.6, W.rabbit, { k: 3 }).coil([s * 7.4, 17, 4], [s * 9, 30, 4.4], f ? [s * 21, 31, 6.6] : [s * (11.4 - d), 45, 3], 3, 2.6, W.rabbitB, {}); } } };
const REACH_WASHER = { sleep: [156, 208, 356, 4], idle0: [180, 256, 356, 4], idle1: [156, 252, 356, 4], hop: [212, 200, 420, 4], fill: [172, 260, 428, 4], open: [192, 248, 352, 8], spit: [180, 240, 396, 8], spin0: [200, 220, 412, 8], spin1: [200, 264, 372, 8], wobble0: [240, 232, 424, 4], wobble1: [220, 272, 404, 4], dizzy: [204, 244, 368, 8], hurt: [216, 160, 420, 4], out: [184, 188, 364, 8] };

function laundryCast(px) {
  const o = (seed, lump, m) => px({ seed, lump, ...m }), L = [], add = (...a) => L.push(a);
  add('sock.0', 88, 56, 48, 52, {}, [sock(26, 24, -2), o(6.1, .6)]); add('sock.1', 84, 68, 48, 64, {}, [sock(44, 18, 6), o(6.1, .6)]); add('sock.flat', 92, 32, 48, 28, {}, [sockFlat, o(6.1, .6)]);
  add('iron.0', 80, 56, 42, 52, {}, [iron(0, -2, 2.6), o(8.4, .4)]); add('iron.1', 80, 72, 42, 66, {}, [iron(13, 9, 4.4, 1), o(8.4, .4)]); add('iron.flat', 92, 40, 46, 33, {}, [ironFlat, o(8.4, .5)]);
  add('moth.0', 80, 64, 40, 36, {}, [moth(1, 0), o(3.1, .7)]); add('moth.1', 80, 64, 40, 36, {}, [moth(0, -6), o(3.1, .7)]); add('moth.pop', 80, 80, 40, 40, {}, [mothPop, o(3.1, .6)]);
  add('button', 48, 48, 24, 24, {}, [button, o(4.4, .3)]);
  add('peg.0', 52, 104, 26, 52, {}, [peg(-44, 0), o(7.7, .4)]); add('peg.stuck', 64, 104, 30, 97, {}, [peg(-3, 1), o(7.7, .4, { rot: [0, 0, -7] })]);
  add('powder.0', 36, 44, 18, 26, {}, [powder, o(1.9, .8)]); add('powder.splat', 64, 32, 32, 26, {}, [powderSplat, o(1.9, .8)]);
  add('lamp.tube', 104, 72, 52, 58, { glow: 1 }, [tube, o(1.9, 0)], [tubeShade, o(3.4, .3)]); add('spout.tap', 72, 80, 36, 72, {}, [spoutTap, o(5.2, .4)]);
  add('rope', 32, 8, 0, 4, {}, [washRope, o(5.2, 0)]); add('pegpost', 36, 36, 18, 21, {}, [pegpost, o(5.2, .4)]);
  add('wash.shirt', 84, 88, 42, 10, {}, [WASH.shirt, o(4.1, .9)]); add('wash.sock', 44, 76, 14, 12, {}, [WASH.sock, o(4.3, .8)]); add('wash.towel', 60, 104, 30, 10, {}, [WASH.towel, o(4.7, .9)]); add('wash.pants', 64, 68, 32, 10, {}, [WASH.pants, o(4.9, .9)]);
  for (const i of [0, 1]) add('belt.' + i, 64, 16, 0, 8, {}, [belt(i), o(5.8, 0)]);
  add('door.0', 120, 112, 56, 56, {}, [door(0), o(6.6, .5)]); add('door.1', 196, 112, 138, 56, {}, [door(1), o(6.6, .5)]); add('door.spin', 120, 112, 56, 56, {}, [door(0, .3), o(6.6, .5)]);
  for (const i of [0, 1]) add('ball.' + i, 76, 72, 38, 36, {}, [ball(i), o(3.8, .9)]);
  for (const i of [0, 1]) add('soapjet.' + i, 220, 72, 0, 36, {}, [soapjet(i), o(2.6, .2)]);
  add('shock', 100, 44, 50, 38, {}, [shockRing([44, 128, 236], C.white, [18, 40, 112]), o(2.2, .5)]); add('sudspatch', 124, 32, 62, 29, {}, [sudspatch, o(2.4, .4)]);
  for (const g of [1, 2, 3]) add('grime.' + g, 80, 80, 40, 40, { s: 2 }, [grime(g), { s: PX / 2, cell: 22, dent: .9, lump: 1.6, seed: 3.3 + g }]);
  add('bag', 124, 160, 62, 154, {}, [netBag, o(3.6, .3)]); add('bag.open', 152, 64, 76, 58, {}, [netOpen, o(3.6, .4)]);
  for (const n in WASHER) { const [l, r, u, d] = REACH_WASHER[n] || [280, 280, 480, 20]; add('washer.' + n, (l + r) / 2, (u + d) / 2, l / 2, u / 2, { s: 2, ...washerAt(WASHER[n]) }, [washer(WASHER[n]), { s: PX / 2, cell: 26, dent: .5, lump: 1.8, seed: 12.6 }]); }
  for (const n in MOMO) add('friend.rabbit.' + n, 96, 144, 48, 136, {}, [pal(RABBIT, MOMO[n]), o(9.3, .7)]);
  return L;
}

/* ------------------------------------------------------------------ the Kitchen Drain's cast (round 9) */
/* The pipe is wet slate, dull steel and bottle green; the food, and whatever lives on it, is the colour. D: the Drain's own colours. */
const D = {
  roach: [222, 112, 40], roachD: [138, 58, 32], roachL: [246, 184, 112], meat: [198, 98, 58], meatL: [228, 138, 84], gravy: [138, 54, 22], fly: [236, 164, 52], flyD: [150, 84, 34], eye: [226, 36, 44], wing: [206, 232, 238],
  pip: [246, 226, 158], pipD: [150, 92, 44], steel: [178, 190, 200], steelD: [92, 104, 116], red: [226, 50, 44], amber: [246, 162, 36], amberL: [255, 222, 128], peel: [252, 212, 58], peelD: [190, 136, 40], peelW: [255, 244, 200], noodle: [250, 222, 146], noodleD: [226, 178, 92],
  can: [54, 160, 92], apple: [214, 48, 50], pulp: [250, 236, 190], water: [150, 206, 216], waterD: [84, 156, 176], foam: [238, 248, 248],
  hide: [80, 124, 184], hideD: [50, 82, 134], belly: [228, 236, 240], gum: [244, 116, 134], maw: [168, 34, 60], throat: [48, 10, 26], cloth: [226, 54, 60],
  cow: [248, 244, 238], cowP: [84, 44, 104], cowF: [248, 162, 176], hoof: [96, 52, 118], horn: [250, 204, 76], fringe: [126, 78, 52]
};
// a cockroach who has seen you first. t: which feet are forward
const roach = t => k => {
  for (let i = 0; i < 3; i++) { const x = -15 + i * 13, d = (i + t) % 2 ? 6 : -5, u = (i + t) % 2 && t ? 3 : 0; k.coil([x, 12, 8], [x + d * .6, 15, 17], [x + d, 1.6 + u, 19], 2.4, 1.5, D.roachD, EN).coil([x + 3, 12, -8], [x + 3 - d * .6, 16, -14], [x + 3 - d, 2, -14], 2.2, 1.4, D.roachD, EN); }
  k.on([0, 0, 0], [0, 12, t ? 2 : -2]);
  k.ball([-7, 18, 0], [25, 13.4, 14], D.roach, EN).ball([-20, 16, 0], [13, 9, 11], D.roach, en({ k: 4 })).coil([-32, 19, 7], [-12, 25, 16.4], [8, 25, 10], 1, 1, D.roachD, { cut: 1, k: 1.4, mat: 3 }); for (const x of [-22, -13, -4]) k.coil([x, 9, 11], [x - 2, 6, 9], [x - 3, 5, 4], 2.2, 1.6, D.roachD, en({ k: 1 }));
  k.ball([18, 20, 1], [14, 13, 12.4], D.roachL, en({ k: 2 })).ball([12, 27, 0], [11, 7, 11], D.roach, en({ k: 2 }));
  eye(k, 15, 23, 11, 5.4, 1.6, .2); eye(k, 25.4, 22, 7.6, 4.8, 1.4, .2);
  k.coil([13, 14.6, 12.4], [21, 9.8, 13], [27.6, 16.6, 7], 1.6, 1.4, C.void, EN).box([19.4, 12.4, 13], [2.2, 1.7, 1], .5, C.white, EN);
  k.coil([18, 31, 2], [22, 43, 2], [36, 41, 3], 1.5, 1, D.roachD, EN).coil([14, 32, -2], [12, 46, -2], [25, 49, -2], 1.5, 1, D.roachD, EN).ball([36.4, 41, 3], 1.9, D.roachD, EN).ball([25.6, 49, -2], 1.9, D.roachD, EN); k.on();
};
const roachFlat = k => { k.ball([-4, 5, 0], [30, 5, 14], D.roach, EN).ball([22, 5, 1], [12, 5.4, 11], D.roachL, en({ k: 1.6 })); for (const [x, a] of [[-24, -1], [-12, 1], [2, -1], [12, 1]]) k.coil([x, 8, 3], [x + a * 4, 16, 3], [x + a * 10, 14, 3], 1.9, 1.3, D.roachD, EN); k.coil([-26, 7, 9], [-8, 11, 13], [10, 7, 9], 1, 1, D.roachD, EN); for (const x of [18, 28]) crossed2(k, x, 7, 11.6, 2.6, 1.2, C.white); k.coil([30, 9, 0], [38, 14, 0], [41, 8, 0], 1.3, .9, D.roachD, EN); };
// a meatball in gravy. w, h: half its size, y: its middle; air: it is off the ground
const meatball = (w, h, y, lean, gape, air) => k => {
  k.on([0, 0, 0], [0, 14, lean]); k.ball([0, y, 0], [w, h, 17], D.meat, { k: 2 }); for (const [a, b, r] of [[-1, .1, 7], [-.7, -.6, 6.4], [.8, -.5, 6], [.96, .2, 6], [-.6, .72, 6.4], [.55, .74, 6], [0, -.86, 7], [-.2, .2, 7]]) k.ball([a * w * .84, y + b * h * .84, 6 - Math.abs(a) * 5], [r, r * .9, r], (a * 10 | 0) % 2 ? D.meatL : D.meat, { k: 2 });
  k.ball([-2, y + h * .62, 0], [w * .8, h * .46, 15.4], D.gravy, en({ k: 1 })); for (const [x, l, z] of [[-14, 11, 11], [-4, 7, 15], [15, 12, 10]]) k.coil([x * w / 24, y + h * .5, z], [x * w / 24 - 1, y + h * .3, z + 2], [x * w / 24, y + h * .5 - l, z + 2], 4, 3.4, D.gravy, en({ k: 2 }));
  k.ball([-4, y + h + 3, 2], [6, 2, 4], C.leaf, en({ rot: [0, 0, 24] })).ball([3, y + h + 4, 2], [5.4, 2, 4], C.leaf, en({ rot: [0, 0, -30] }));
  eye(k, .6, y + 1, 16.4, 5.6, 1.4, -.6); eye(k, 12.6, y + 1, 14, 5.2, 1.3, -.6); k.coil([-7, y + 9, 16], [0, y + 8.4, 20.6], [5.4, y + 4.4, 20.4], 2.2, 2, D.gravy, EN).coil([20, y + 8, 10.6], [14.4, y + 8.4, 17], [9, y + 4.4, 19.4], 2.2, 2, D.gravy, EN);
  k.ball([6.6, y - h * .5, 15.6], [6, gape, 2.6], C.void, EN); for (const x of [3.8, 9]) k.box([x, y - h * .5 - gape * .5, 17.6], [1.7, 1.7, .9], .5, C.white, EN); k.on();
  if (air) for (const [x, v, r] of [[-12, 6, 3], [4, 3, 2.6], [15, 8, 2.4]]) k.ball([x, v, 4], [r, r * 1.3, r], D.gravy, EN); else k.ball([0, 1.4, 0], [w + 4, 2.4, 15], D.gravy, EN);
};
const meatballFlat = k => { k.ball([0, 2, 0], [36, 2.8, 15], D.gravy, EN).ball([0, 6, 0], [26, 6, 14], D.meat, { k: 2 }); for (const [x, y, r] of [[-22, 7, 5], [21, 7, 5.4], [-9, 11, 5], [9, 11, 5]]) k.ball([x, y, 2], [r * 1.2, r * .8, r], D.meatL, { k: 1.6 }); k.ball([-28, 4, 6], 3, D.gravy, EN).ball([31, 3, 6], 3, D.gravy, EN); for (const x of [-3, 11]) crossed2(k, x, 8.6, 14.6, 2.8, 1.3, C.white); k.ball([4, 4.4, 14.4], [2.8, 1.5, 1.2], C.void, EN); };
const fruitfly = (up, t) => k => {
  k.on([0, 0, 0], [0, 12, t]); for (const s of [-1, 1]) k.ball([s * 14 - 4, up ? 16 : 2, -5], up ? [7, 15, 2] : [15, 7, 2], D.wing, en({ rot: [0, s * -20, up ? s * -34 : s * -14] })).coil([s * 7 - 4, 7, -3], [s * 11 - 4, up ? 14 : 6, -2.6], [s * (up ? 17 : 24) - 4, up ? 24 : 3, -2.6], 1, .8, D.waterD, EN);
  k.ball([-6, -6, 0], [15, 13, 13], D.fly, EN); for (const [a, r] of [[-3, 14], [-11, 10.6]]) k.ring([-6 + (a + 6) * .1, a - 3, 0], r * .92, 1.9, D.flyD, en({ rot: [84, 0, 0] })); k.ball([7, 4, 3], [12, 11, 11], D.fly, en({ k: 3 }));
  for (const [x, y, z, r] of [[2.4, 7.6, 11, 6.8], [15, 7, 7.4, 6.2]]) k.ball([x, y, z], [r, r, r * .8], D.eye, EN).ball([x + 1.6, y - .6, z + r * .56], [r * .42, r * .46, r * .3], C.ink, EN).ball([x - r * .3, y + r * .4, z + r * .66], r * .2, C.white, EN);
  k.coil([4, -2, 13], [9, -5.4, 14], [14, -1.4, 10.6], 1.3, 1.3, C.void, EN); for (const s of [0, 1]) k.coil([6 + s * 6, 13, 6], [6 + s * 8, 20, 6], [11 + s * 9, 21, 6], 1.2, .8, D.flyD, EN); for (const x of [-9, 0, 7]) k.coil([x, -15 + Math.abs(x) * .3, 4], [x + 2, -21, 6], [x - 1, -24, 7], 1.4, 1, D.flyD, EN); k.on();
};
const flyPop = k => { for (let i = 0; i < 8; i++) { const a = i * .785 + .2, r = 20 + 4 * Math.sin(i * 3.1), c = Math.cos(a), s = Math.sin(a); k.coil([c * 7, s * 7, 0], [c * r * .7, s * r * .7, 0], [c * r, s * r, 0], 6, 2.6, i % 2 ? D.fly : D.flyD, en({ k: 2 })).ball([c * (r + 9), s * (r + 9), 0], 2.6, i % 2 ? D.fly : D.eye, EN); } k.ball([0, 0, 0], [13, 12, 8], D.fly, en({ k: 3 })).ball([-20, 21, 2], [9, 4, 1.6], D.wing, en({ rot: [0, 0, 40] })).ball([22, 18, 2], [9, 4, 1.6], D.wing, en({ rot: [0, 0, -30] })); for (const x of [-5, 6]) crossed2(k, x, 1.6, 9, 3, 1.4, C.white); };
const pip = k => { k.on([0, 0, 0], [0, -16, 0]); k.ball([-3, 0, 0], [15, 11, 5.4], D.pipD, EN).coil([4, 0, 0], [12, 0, 0], [19, 0, 0], 8.4, 2, D.pipD, en({ k: 3 })).ball([-3, 0, 3], [12, 8.2, 4.6], D.pip, EN).coil([4, 0, 3], [10, 0, 3], [15, 0, 2.4], 6, 1.4, D.pip, en({ k: 3 })).coil([-10, 3, 7], [-4, 5.4, 8], [3, 3.6, 6.4], .8, 1.1, C.white, EN); for (const y of [7, -7, 0]) k.rod([-24 - (y ? 0 : 4), y, 0], [-20, y, 0], 1.2, 1.6, D.pip, EN); k.on(); };
// a table fork, tines down
const tableFork = (y0, hit) => k => {
  k.on([0, y0, 0], [0, 22, 0]); for (const x of [-10.5, -3.5, 3.5, 10.5]) k.coil([x, 30, 0], [x * 1.04, 16, 3], [x * .96, 2, 0], 2.9, 1.3, D.steel, EN); k.coil([-10.5, 30, 0], [0, 22, 0], [10.5, 30, 0], 3.4, 3.4, D.steel, en({ k: 1 })).box([0, 34, 0], [13.4, 5.4, 3], 2.8, D.steel, en({ k: 2 })).coil([0, 38, 0], [0, 48, -3], [0, 58, 0], 7.4, 3.6, D.steel, en({ k: 3 }));
  k.coil([0, 56, 0], [0, 72, 1], [0, 90, 0], 4.6, 7, D.red, EN).ring([0, 56, 0], 4.8, 1.6, D.steelD, en({ rot: [90, 0, 0] })).coil([-3, 68, 5], [-3.6, 78, 6.6], [-3, 88, 6], 1, 1.3, C.white, EN).ball([0, 91, 5.6], [2.2, 2.2, 2], D.steelD, EN); k.on();
  if (hit) for (const [x, y, r] of [[-16, 3, 5], [15, 3, 5.4], [-7, 3, 4], [6, 2.4, 4], [23, 2, 3]]) k.ball([x, y, 8], [r, r * .7, r], r > 4.2 ? D.meatL : D.can, { k: 1 });
};
const grease = k => { k.ball([0, -3.4, 0], [7, 6.8, 6.6], D.amber, EN).coil([0, -2, 0], [0, 3, 0], [.6, 9.4, 0], 6, .8, D.amber, en({ k: 2 })).ball([1, -5, 4], [3.6, 3, 3], D.amberL, en({ k: 1.6 })).coil([-3.6, -4, 5], [-3.8, -1, 5], [-2.4, 2, 4], 1.1, .8, C.white, EN); };
const greaseSplat = k => { k.ball([0, -5, 0], [17, 3, 10], D.amber, EN); for (const [x, y, x1, y1, q] of [[-10, -4, -17, 3, 2.4], [-4, -4, -7, 6, 2.2], [4, -4, 5, 9, 2.4], [10, -4, 16, 2.4, 2.4]]) k.coil([x, y, 3], [x + (x1 - x) * .3, y + (y1 - y) * .6, 4], [x1, y1, 4], 2.8, q, D.amber, en({ k: 2 })); k.ball([-3, -3.6, 9], [5, 1.2, 1.2], D.amberL, EN).ball([7, -3.8, 8], [2, .9, 1], C.white, EN); };
// a banana skin: its strips from the stalk
const strip = (k, a, b, c, r) => k.coil(a, b, c, r, r * .5, D.peel, en({ k: 2 })).coil(a.map((v, i) => v + (i === 2 ? r * .55 : 0)), b.map((v, i) => v + (i === 2 ? r * .6 : 0)), c.map((v, i) => v + (i === 2 ? r * .34 : 0)), r * .66, r * .3, D.peelW, EN);
const peel = k => { k.on([0, 0, 0], [0, 0, -14]); for (const [x, y] of [[-20, -4], [20, -2]]) k.coil([0, 8, -3], [x * .9, 13, -2], [x, y, 0], 6.4, 3, D.peel, en({ k: 2 })); strip(k, [-2, 6, 3], [-13, 1, 7], [-12, -16, 5], 6.4); strip(k, [3, 6, 3], [14, 0, 7], [9, -18, 5], 6.4); k.coil([0, 6, 2], [0, 14, 2], [3, 22, 2], 7, 3, D.peel, en({ k: 3 })).ball([3.4, 23.6, 2], [3.4, 2.6, 3.4], D.peelD, EN).ball([-12.4, -18, 5], 2.4, D.peelD, EN).ball([9, -20, 5], 2.4, D.peelD, EN); k.on(); };
const peelSplat = k => { for (const [x, y, z] of [[-30, 3, 2], [30, 3, 2]]) k.coil([0, 8, 0], [x * .6, 12, 1], [x, y, z], 6.4, 3, D.peel, en({ k: 2 })).ball([x * 1.05, y, z], 2.6, D.peelD, EN); strip(k, [-3, 8, 3], [-13, 9, 12], [-19, 3, 15], 6.4); strip(k, [4, 8, 3], [13, 9, 12], [18, 3, 15], 6.4); k.coil([0, 7, 2], [0, 14, 2], [-4, 20, 2], 7, 3, D.peel, en({ k: 3 })).ball([-4.6, 21.4, 2], [3.2, 2.6, 3.2], D.peelD, EN); };

// a sink strainer let into the ceiling, seen from below: a round steel lid full of holes with daylight behind it. The origin is the middle of the lid
const strainLight = k => { k.on([0, 0, 0], [40, 0, 0]); k.disc([0, 0, -3], 28, 1.4, 1, C.white, { mat: 4 }); k.on(); };
const strainer = k => {
  k.on([0, 0, 0], [40, 0, 0]); k.disc([0, 0, 2], 30, 2.4, 1.4, D.steel, EN); for (const [n, r] of [[6, 10], [11, 21]]) for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + r; k.disc([Math.cos(a) * r, Math.sin(a) * r, 2], 4.1, 12, .4, D.steelD, { cut: 1, k: .6, mat: 3 }); }
  k.ring([0, 0, 2], 31, 5, D.steel, EN).ball([0, 0, 5], [4.6, 4.6, 3], D.steelD, EN); k.on();
  k.disc([0, 26, -14], 27, 9, 3, D.steelD, en({ rot: [90, 0, 0] })).disc([0, 43, -14], 14, 10, 1, D.steelD, en({ k: 3, rot: [90, 0, 0] })).ring([0, 40, -14], 15.4, 2.6, D.steel, en({ rot: [90, 0, 0] }));
};
// a pipe elbow; the origin is the middle of its mouth
const spoutElbow = k => {
  k.coil([-30, 34, -8], [2, 37, -4], [0, 4, 4], 15, 15, D.steel, EN).box([0, -30, 0], [60, 30, 60], 1, C.void, { cut: 1, k: .6, mat: 3 });
  k.disc([-29, 34, -8], 21, 5, 2.4, D.steelD, en({ rot: [0, 90, 0] })).disc([-16, 35.4, -7], 18, 4, 2, D.steel, en({ rot: [0, 90, 0] })); for (const a of [30, 90, 150]) k.ball([-23.4, 34 + Math.cos(a * .01745) * 17, -8 + Math.sin(a * .01745) * 17], 2.6, D.steel, EN);
  k.ring([0, 14, 3], 15.6, 2.6, D.amber, en({ rot: [90, 0, 0] })); k.on([0, 3, 4], [-14, 0, 0]); k.disc([0, -9, 0], 12.4, 14, 2, C.void, { cut: 1, k: 1.5, rot: [90, 0, 0] }).ring([0, 0, 0], 16.6, 4, D.steel, en({ rot: [90, 0, 0], k: 1 })); k.on();
};
// a fat noodle, 48 long and the same at both ends (its bends come round once in 48)
const noodle = k => { const x = y => 1.6 * Math.sin(y * .1309); for (let i = -1; i < 7; i++) { const y = -i * 9.6 + 4.8; k.coil([x(y), y, 0], [x(y - 4.8), y - 4.8, 0], [x(y - 9.6), y - 9.6, 0], 6.4, 6.4, D.noodle, en({ k: .4 })); } for (const y of [-8, -32]) k.coil([x(y) - 2.6, y, 5.4], [x(y - 6) - 2.6, y - 6, 6], [x(y - 12) - 2.6, y - 12, 5.4], .7, 1, C.white, EN).coil([x(y - 12) + 3, y - 10, 5], [x(y - 16) + 3, y - 16, 5.4], [x(y - 22) + 3, y - 22, 5], .7, .7, D.noodleD, EN); k.box([0, 40, 0], [40, 40, 40], .1, D.noodle, { cut: 1, k: .1, mat: 3 }).box([0, -88, 0], [40, 40, 40], .1, D.noodle, { cut: 1, k: .1, mat: 3 }); };
const noodleEnd = k => { k.coil([0, 12, 0], [0, -12, 0], [3, -20, 0], 6.4, 6.4, D.noodle, EN).coil([3, -20, 0], [8, -34, 1], [-4, -33, 3], 6.4, 5.8, D.noodle, en({ k: 1 })).coil([-4, -33, 3], [-13, -31, 6], [-7, -22, 8], 5.8, 4.4, D.noodle, en({ k: 1 })).coil([-2.6, -2, 5.4], [-2.6, -9, 6], [-1.6, -16, 5.4], .7, 1, C.white, EN).box([0, 40, 0], [40, 40, 40], .1, D.noodle, { cut: 1, k: .1, mat: 3 }); };
const TRASH = {
  bone: k => { k.on([0, 0, 0], [0, 12, 28]); k.rod([-15, 0, 0], [15, 0, 0], 5, 5, C.bone, EN); for (const s of [-1, 1]) for (const t of [-1, 1]) k.ball([s * 19, t * 5.4, 0], [6.6, 6.4, 6.4], C.bone, en({ k: 3 })); k.coil([-12, 2, 4.6], [0, 3, 5.4], [11, 2, 4.6], .8, .8, C.white, EN); k.on(); },
  can: k => { k.on([-2, -3, 0], [18, 20, -24], .9); k.disc([0, 0, 0], 15, 19, 3, D.can, en({ rot: [90, 0, 0] })).ball([15, 2, 8], [9, 10, 14], D.can, { cut: 1, k: 5, mat: 3 }).ball([-16, -8, 6], [7, 7, 12], D.can, { cut: 1, k: 5, mat: 3 }).ball([-3, 0, 14.4], [8, 9, 3], C.white, en({ k: 1 })).ball([-3, 0, 17], [4, 4.6, 2], D.red, EN); for (const y of [-19, 19]) k.ring([0, y, 0], 14.4, 2.4, D.steel, en({ rot: [90, 0, 0] })); k.disc([0, 19, 0], 13, 1, .6, D.steelD, en({ rot: [90, 0, 0] })).on([10, 19, 2], [10, 0, 62], .9); k.disc([0, 0, 0], 13, 1.4, .8, D.steel, en({ rot: [90, 0, 0] })); k.on(); },
  fishbone: k => { k.on([0, 0, 0], [0, 0, 18]); k.rod([-17, 0, 0], [10, 0, 0], 2.4, 2.8, C.bone, EN); [[-11, 6], [-5, 9], [1, 11], [7, 11]].forEach(([x, h]) => k.coil([x - 3, h, 0], [x + 2, h * .5, 2], [x + 2, 0, 1], 1.2, 2, C.bone, EN).coil([x - 3, -h, 0], [x + 2, -h * .5, 2], [x + 2, 0, 1], 1.2, 2, C.bone, EN)); k.coil([-16, 0, 0], [-20, 4, 0], [-26, 9, 0], 3.4, 2, [110, 176, 196], EN).coil([-16, 0, 0], [-20, -4, 0], [-26, -9, 0], 3.4, 2, [110, 176, 196], EN).ball([18, 0, 0], [10, 9, 6], [110, 176, 196], EN).box([29, -4, 0], [5, 2, 9], .6, C.void, { cut: 1, k: .8, mat: 3, rot: [0, 0, 20] }); crossed2(k, 17, 2, 6, 2.4, 1.1, C.ink); k.on(); },
  core: k => { k.on([0, 0, 0], [0, 14, -14]); k.ball([0, 12, 0], [15, 8, 13], D.apple, EN).ball([0, -13, 0], [13, 7.4, 12], D.apple, EN).coil([0, 12, 0], [0, 0, 0], [0, -13, 0], 9.6, 9, D.pulp, { k: 3 }).ball([-15, 0, 3], [8, 9, 14], D.pulp, { cut: 1, k: 2 }).ball([16, 0, 3], [8.6, 10, 14], D.pulp, { cut: 1, k: 2 }).ball([-1, 2, 8.6], [2, 3.4, 1.6], C.cocoa, EN).ball([3, -4, 8.4], [1.8, 3, 1.6], C.cocoa, EN).coil([0, 18, 0], [1, 24, 0], [5, 27, 0], 1.7, 1.5, C.wal, EN).ball([9, 24, 0], [6, 2.4, 3.4], C.leaf, en({ rot: [0, 0, 18] })); k.on(); }
};
const oneTooth = k => { k.on([0, 1, 0], [0, 0, 14]); k.coil([0, 8, 0], [0, -2, 0], [2, -14, 0], 9.4, 1.6, C.white, EN).ball([0, 9, 0], [11, 6, 8], C.white, en({ k: 3 })); for (const x of [-5.4, 5]) k.coil([x, 10, 0], [x * 1.1, 13, 0], [x * 1.2, 15, 0], 4.4, 3, D.gum, en({ k: 1.4 })); k.coil([-5, 6, 7], [-4, 0, 6.4], [-1.6, -6, 4], .8, .7, D.belly, EN); k.on(); };
// a whirlpool from the side: loops of it, one in another
const whirl = t => k => { k.on([0, 0, 0], [72, 0, 0], 1); [[116, 6, 0], [90, 6, -5], [64, 5.6, -11], [40, 5, -18], [19, 4.4, -26]].forEach(([R, r, z], i) => { const a = t * .7 + i * 1.1, p = d => [Math.cos(a + d) * R, Math.sin(a + d) * R * .84, z]; for (const o of [0, 2.1, 4.2]) { const c = p(o + .85), q = 1.5; k.coil(p(o), [c[0] * q, c[1] * q, z], p(o + 1.7), r * .3, r, i % 2 ? D.foam : D.water, en({ k: 1.6 })); } }); k.ball([0, 0, -30], [16, 14, 5], D.waterD, EN); k.on(); };
const wave = k => { k.coil([-56, 3, 0], [-20, 6, 0], [6, 30, 0], 4, 14, D.water, EN).coil([6, 30, 0], [28, 50, 2], [40, 30, 4], 14, 7, D.water, en({ k: 5 })).ball([10, 12, 0], [40, 12, 12], D.waterD, en({ k: 6 })).coil([-34, 12, 10], [-6, 20, 14], [14, 42, 12], 1.4, 2.8, D.foam, EN); for (const [x, y, r] of [[38, 24, 8], [30, 38, 7.6], [18, 47, 7], [44, 15, 6], [2, 46, 5], [47, 5, 6], [34, 4, 6], [52, 30, 3.4], [-10, 40, 3], [28, 54, 3.2]]) k.ball([x, y, 8], r, D.foam, en({ k: 1.4 })); };
const splash = t => k => {
  const J = t ? [[-70, 34, -92, 18, 9], [-40, 66, -66, 50, 9], [0, 74, -8, 78, 9], [38, 68, 62, 52, 9], [70, 36, 92, 16, 8]] : [[-44, 60, -80, 104, 13], [-20, 90, -36, 142, 13], [6, 96, 10, 152, 14], [30, 84, 48, 128, 13], [50, 52, 84, 92, 12]];
  k.ball([0, 6, -4], [t ? 88 : 64, t ? 14 : 24, 20], D.waterD, EN); for (const [a, b, c, d, r] of J) k.coil([a * .5, 4, 0], [a, b, 2], [c, d, 4], r * 1.5, r * .4, D.water, en({ k: 6 })).ball([c, d, 4], r * .62, D.foam, en({ k: 2 })).coil([a * .55, 12, 14], [a * .96, b * .9, 14], [c * .94, d * .9, 9], 2, 1.6, D.foam, EN);
  for (let i = 0; i < 9; i++) k.ball([-72 + i * 18, 6 + 4 * Math.sin(i * 2), 12], 9 + 2 * Math.sin(i * 3), D.foam, en({ k: 2 })); for (const [x, y, r] of t ? [[-54, 82, 5], [22, 96, 5], [52, 78, 4], [-22, 100, 4], [82, 46, 4]] : [[-62, 126, 5], [-10, 140, 4], [66, 116, 5], [30, 144, 4], [-88, 74, 4]]) k.ball([x, y, 0], [r, r * 1.3, r], D.water, EN);
  k.box([0, -60, 0], [200, 60, 200], .5, D.water, { cut: 1, k: 1, mat: 3 });
};

/* ---- the Disposal: a shark. A WIP: swap shark() and its poses, and nothing else has to know. World px at scale PX / 2; the origin is on the waterline under the middle of what shows, and everything below it is cut away at the end.
   how: up (a column out of the water), low (head and shoulders), long (lying along the surface), over (belly up). head: the middle of it, turn: [nod, yaw, lean]; mouth: [half width, half height] of the open mouth, or a word: grin, shut, puff, ache, gummy;
   eyes: orb, cross (looking at each other), squeeze, sad, gone; fin: [x, y, height, lean]; tail: it shows */
const SHARK = {
  fin0: { how: 'none', fin: [0, -4, 66, 0] }, fin1: { how: 'none', fin: [0, -7, 66, 7] },
  peek: { how: 'low', head: [16, 22, 20], turn: [4, 22, 2], mouth: 'grin', eyes: 'orb', fin: [-128, -4, 70, 0] },
  lunge0: { how: 'up', head: [8, 160, 20], turn: [-14, 18, 3], mouth: [66, 32], eyes: 'orb' },
  lunge1: { how: 'up', head: [4, 262, 24], turn: [-12, 14, -3], mouth: [80, 64], eyes: 'wide' },
  snap: { how: 'up', head: [2, 204, 24], turn: [4, 14, 5], mouth: 'shut', eyes: 'cross' },
  gulp0: { how: 'low', head: [26, 92, 20], turn: [-24, 20, -4], mouth: [72, 50], eyes: 'orb', fin: [-140, -4, 78, 0] },
  gulp1: { how: 'low', head: [26, 96, 20], turn: [-28, 20, 3], mouth: [79, 58], eyes: 'wide', fin: [-140, -6, 78, 5] },
  spit: { how: 'low', head: [22, 78, 20], turn: [-20, 20, 4], mouth: 'puff', eyes: 'squeeze', fin: [-134, -4, 74, 0] },
  thrash: { how: 'over', head: [96, 56, 30], turn: [4, 26, 158], mouth: 'grin', eyes: 'orb', tail: 1 },
  ache0: { how: 'long', head: [92, 66, 36], turn: [2, 24, -8], mouth: 'ache', eyes: 'sad', fin: [-84, 44, 96, 0], paw: 0 },
  ache1: { how: 'long', head: [92, 62, 36], turn: [6, 24, -4], mouth: 'ache', eyes: 'sad', fin: [-84, 42, 96, 3], paw: 1 },
  hurt: { how: 'long', head: [84, 52, 36], turn: [-10, 14, 14], mouth: [54, 30], eyes: 'squeeze', fin: [-84, 44, 94, -8], paw: 2 },
  out: { how: 'over', head: [86, 62, 34], turn: [0, 18, 168], mouth: 'gummy', eyes: 'gone' }
};
for (const n in SHARK) SHARK[n].name = n;
// the back fin, swept to the left, with a bite out of its edge. h: how high
const fin = (k, [x, y, h, a]) => { k.on([x, y, -6], [0, -14, a], h / 100);
  k.coil([-6, -8, 0], [18, 60, 0], [-36, 98, 0], 44, 7, D.hide, en({ k: 4 })).box([0, 40, 40], [120, 120, 26], 8, D.hide, { cut: 1, k: 8, mat: 3 }).box([0, 40, -40], [120, 120, 26], 8, D.hide, { cut: 1, k: 8, mat: 3 }).ball([-74, 44, 0], [46, 40, 60], D.hide, { cut: 1, k: 4, mat: 3 }).ball([-24, 66, 0], [11, 9, 60], D.hideD, { cut: 1, k: 2, mat: 3 }); for (const [u, v] of [[8, 22], [12, 40]]) k.coil([u - 14, v - 6, 13], [u, v, 15], [u + 12, v + 1, 13], 1.6, 2.4, D.hideD, EN); k.on(); };
// one row of teeth along the edge of an open mouth. j: which row, 0 outside
const teethIn = (k, X, Y, z, j) => { const n = [9, 8, 6][j], rx = X - 5 - j * X * .2, ry = Y - 3 - j * Y * .2, Z = z - j * 15, l = Y * (.34 - j * .05), w = X / n * (.94 - j * .1);
  for (const s of [1, -1]) for (let i = 0; i < n; i++) { const t = (i + .5) / n * 2.5 + .32, c = Math.cos(t), u = Math.sin(t) * s, x = c * rx, y = u * ry, dz = -Math.abs(c) * X * .18; k.coil([x, y, Z + dz], [x * .94, y - s * l * .6, Z + 6 + dz], [x * .86, y - s * l * (1.2 - Math.abs(c) * .5), Z + 4 + dz], w * .66, 1.2, j % 2 ? D.pulp : C.white, EN); } };
const sharkHead = (k, p) => {
  k.on(p.head, p.turn); const m = p.mouth, open = Array.isArray(m), over = p.how === 'over';
  k.ball([0, 0, 0], [98, 84, 84], D.hide, en({ k: 14 }));
  if (open) {
    const [X, Y] = m; k.ball([0, -26 - Y * .5, 12], [X + 14, Y * .8 + 20, 82], D.belly, en({ k: 6 })).ball([0, 40, 40], [80, 42, 62], D.hide, en({ k: 16 }));
    k.ball([0, -14, 92], [X, Y, 66], D.maw, { cut: 1, k: 5, mat: 3 }).ball([0, -16, 60], [X * .5, Y * .56, 66], D.throat, { cut: 1, k: 3, mat: 3 }).ball([0, -14 - Y * .62, 58], [X * .5, Y * .28, 32], D.gum, en({ k: 4 }));
    const P = (t, s) => [Math.cos(t) * (X + 2), -14 + Math.sin(t) * (Y + 2) * s, 86 - Math.abs(Math.cos(t)) * X * .3]; for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const a = i * .7854, b = a + .7854, c = P((a + b) / 2, s), A = P(a, s), Bq = P(b, s); k.coil(A, [2 * c[0] - (A[0] + Bq[0]) / 2, 2 * c[1] - (A[1] + Bq[1]) / 2, 2 * c[2] - (A[2] + Bq[2]) / 2], Bq, 7.6, 7.6, s > 0 ? D.hide : D.belly, en({ k: 3 })); }
    k.on(along(p.turn, [0, -14, 0], p.head), p.turn); for (const j of [2, 1, 0]) teethIn(k, X, Y, 84, j); k.on(p.head, p.turn);
  } else {
    k.ball([0, -34, 14], [88, 52, 78], D.belly, en({ k: 6 })).ball([0, 24, 34], [86, 54, 66], D.hide, en({ k: 14 }));
    const Z = (x, y) => Math.max(...[[0, -34, 14, 88, 52, 78], [0, 24, 34, 86, 54, 66], [0, 0, 0, 98, 84, 84]].map(([a, b, c, u, v, w]) => { const t = 1 - ((x - a) / u) ** 2 - ((y - b) / v) ** 2; return t > 0 ? c + w * Math.sqrt(t) : 0; }));
    if (m === 'grin') for (const [j, y0, d, w] of [[2, -32, 15, 6.4], [1, -20, 17, 7.6], [0, -7, 19, 8.6]]) { const n = 9 + (j < 2 ? 1 : 0), R = 66 - j * 4; for (let i = 0; i < n; i++) { const u = (i + .5) / n * 2 - 1, x = u * R, y = y0 - (1 - u * u) * 14 + 6, z = Z(x, y) + 2 - j; k.ball([x, y - 5, z - 5], [8.4, 9, 5], D.maw, en({ k: 2 })).coil([x, y, z], [x, y - d * .5, z + 3], [x, y - d * .86, z + 1], w * .72, 1.2, j === 1 ? D.pulp : C.white, EN); } }
    else if (m === 'shut') { for (let i = 0; i < 10; i++) { const u = (i + .5) / 5 - 1, x = u * 68, y = -16 + u * u * 12, z = Z(x, y) + 2; k.ball([x, y, z - 4], [9, 13, 5], D.maw, en({ k: 2 })).coil([x - 3, y + 9, z], [x - 3, y + 2, z + 4], [x - 3, y - 7, z + 1], 5.8, 1.2, C.white, EN).coil([x + 4, y - 11, z], [x + 4, y - 3, z + 3], [x + 4, y + 6, z], 5.2, 1.2, D.pulp, EN); } }
    else if (m === 'puff') { for (const s of [-1, 1]) k.ball([s * 56, -22, 46], [50, 44, 44], D.belly, en({ k: 5 })).ball([s * 74, -16, 80], [13, 9, 7], C.flush, en({ k: 3 })); k.ring([0, -16, 100], 15, 9, D.gum, EN).ball([0, -16, 98], [14, 14, 8], D.throat, EN); for (const [x, y, r] of [[4, 24, 9], [-16, 44, 6], [22, 48, 6.6]]) k.ball([x, y, 122], r, D.water, EN); }
    else if (m === 'ache') { k.ball([44, -30, 52], [42, 38, 34], D.belly, en({ k: 6 })).ball([54, -30, 84], [17, 13, 6], C.flush, en({ k: 4 })); for (const [a, b, c] of [[[-54, -26], [-38, -4], [-20, -20]], [[-20, -20], [-4, -36], [10, -20]], [[10, -20], [20, -8], [32, -18]]]) k.coil([...a, Z(...a) + 1], [...b, Z(...b) + 7], [...c, Z(...c) + 1], 4.4, 4.4, C.ink, EN); for (const x of [-32, -10]) k.coil([x, -16, Z(x, -16) + 3], [x, -24, Z(x, -16) + 5], [x, -30, Z(x, -26) + 2], 5, 1.2, C.white, EN); }
    else if (m === 'gummy') { for (let i = 0; i < 8; i++) { const u = (i + .5) / 4 - 1, x = u * 60, y = -12 - u * u * 18; k.ball([x, y, Z(x, y) - 1], [11, 15 - u * u * 7, 5], D.throat, en({ k: 2 })); } for (const [y, r] of [[-3, 6.4], [-27, 6]]) for (let i = 0; i < 7; i++) { const u = (i + .5) / 3.5 - 1, x = u * (y < -9 ? 40 : 52), v = y + 3 - u * u * 16; k.ball([x, v, Z(x, v) + 3], [7.6, r, 5], D.gum, en({ k: 1.6 })); } k.coil([10, -20, 86], [22, -8, 106], [34, 20, 98], 11, 15, C.gum, EN); }
  }
  // small round eyes, set wide
  for (const s of [-1, 1]) { const e = p.eyes, x = s * 68, y = 34, z = 66;
    k.ball([x, y, z - 8], [24, 23, 16], D.belly, en({ k: 5 }));
    if (e === 'orb' || e === 'wide') orb(k, x, y, z + 2, e === 'wide' ? 18 : 15.6, 1);
    else if (e === 'cross') k.ball([x, y + 6, z + 6], [25, 25, 20], C.white, EN).ball([x - s * 11, y + 1, z + 23], [10, 11, 6], C.ink, EN).ball([x - s * 11 - 3, y + 5, z + 28], 3, C.white, EN);
    else if (e === 'gone') crossed(k, x, y, z + 11, 12, 4.4);
    else if (e === 'squeeze') k.rod([x + s * 13, y + 11, z + 8], [x - s * 10, y, z + 13], 4.2, 4.2, C.ink, EN).rod([x + s * 13, y - 11, z + 8], [x - s * 10, y, z + 13], 4.2, 4.2, C.ink, EN);
    else { orb(k, x, y - 2, z + 2, 16, 0, 2); k.coil([x + s * 20, y + 8, z + 10], [x, y + 22, z + 16], [x - s * 17, y + 27, z + 12], 6, 5, D.hide, en({ k: 1 })); if (s < 0) k.coil([x - 8, y - 16, z + 8], [x - 10, y - 26, z + 10], [x - 10, y - 32, z + 10], 3, 8, C.sweat, EN); } }
  if (m === 'ache') { k.coil([-84, -26, 40], [-104, 30, 40], [-46, 74, 44], 9, 9, D.cloth, EN).coil([-46, 74, 44], [4, 98, 52], [54, 72, 44], 9, 9, D.cloth, EN).coil([54, 72, 44], [106, 34, 40], [86, -30, 46], 9, 9, D.cloth, EN).ball([6, 90, 54], [13, 11, 11], D.cloth, EN).coil([6, 92, 54], [-20, 122, 54], [-36, 104, 54], 8, 12, D.cloth, en({ k: 2 })).coil([6, 92, 54], [30, 124, 54], [48, 106, 54], 8, 12, D.cloth, en({ k: 2 })); for (const [x, y] of [[-34, 82], [-10, 92], [34, 86], [-34, 112], [44, 114], [-88, 24], [91, 24]]) k.ball([x, y, 62 - (Math.abs(x) > 80 ? 13 : 0)], [4.4, 4.4, 4], C.white, EN); }
  k.on();
};
const fork2 = (k, at, a) => { k.on(at, [0, 24, a]); k.coil([0, 0, 0], [16, 2, 0], [30, 0, 0], 4.4, 4.4, D.steel, EN).box([-8, 0, 0], [7, 13, 3.4], 3, D.steel, en({ k: 3 })); for (const y of [-10, -3.4, 3.4, 10]) k.rod([-12, y, 0], [-30, y, 0], 2.6, 2.2, D.steel, EN); k.coil([28, 0, 0], [46, 1, 0], [66, 0, 0], 5, 8, D.steel, en({ k: 2 })); k.on(); };
const flipper = (k, a, b, c, r) => k.coil(a, b, c, r, r * .4, D.hide, en({ k: 8 }));
const shark = p => k => {
  const H = p.head, w = p.how, G = en({ k: 16 });
  if (p.fin) fin(k, p.fin);
  if (w === 'up') {
    k.coil([-10, -60, -10], [-26, H[1] * .4, -14], [H[0], H[1] - 10, 0], 112, 88, D.hide, G).coil([-2, -60, 22], [-12, H[1] * .36, 22], [H[0], H[1] - 40, 24], 92, 74, D.belly, en({ k: 6 }));
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const y = H[1] - 104 - i * 15; if (y > 26) k.coil([s * 74 - 10, y + 13, 62], [s * 90 - 10, y, 48], [s * 86 - 10, y - 12, 52], 2.6, 2.6, D.hideD, EN); }
    const y = H[1] * .44; flipper(k, [-90, y, 20], [-140, y + 10, 40], [-168, y + (p.name === 'snap' ? -44 : 52), 40], 30); flipper(k, [78, y, 20], [130, y + 10, 40], [158, y + (p.name === 'snap' ? -40 : 58), 40], 30); if (H[1] > 150) fork2(k, [-104, 48, 74], 168);
  } else if (w === 'low') { k.ball([-8, H[1] * .3 - 26, -20], [112, H[1] * .3 + 40, 78], D.hide, G); if (H[1] > 60) { k.ball([4, H[1] * .26 - 24, 14], [94, H[1] * .3 + 30, 66], D.belly, en({ k: 6 })); flipper(k, [92, 14, 30], [128, 26, 56], [146, 4, 60], 24); } }
  else if (w === 'long') { k.coil([-150, -30, -10], [-80, 70, -10], [70, 10, 0], 34, 80, D.hide, G).ball([-40, 6, 0], [118, 60, 66], D.hide, G).ball([-20, -12, 26], [110, 40, 56], D.belly, en({ k: 6 })); for (let i = 0; i < 3; i++) k.coil([-8 - i * 15, 42, 60], [-16 - i * 15, 30, 70], [-10 - i * 15, 14, 72], 2.6, 2.6, D.hideD, EN); fork2(k, [-108, 30, 54], 160); }
  else if (w === 'over') { k.coil([-150, -20, -10], [-60, 44, -10], [70, 20, 0], 40, 82, D.hide, G).ball([-20, 14, 6], [128, 62, 70], D.hide, G).ball([-20, 26, 10], [114, 58, 64], D.belly, en({ k: 6 })); flipper(k, [10, 60, 40], [-6, 104, 50], p.tail ? [-40, 128, 50] : [-34, 92, 66], 24); flipper(k, [46, 66, 10], [56, 106, 10], p.tail ? [30, 138, 10] : [82, 104, 10], 22);
    if (p.tail) k.coil([-120, 0, -10], [-190, 30, 0], [-176, 104, 6], 44, 18, D.hide, G).coil([-176, 100, 6], [-190, 150, 8], [-236, 168, 8], 20, 6, D.hide, en({ k: 6 })).coil([-176, 100, 6], [-150, 148, 8], [-112, 156, 8], 19, 6, D.hide, en({ k: 6 })); }
  if (H) sharkHead(k, p);
  if (p.paw != null) { const t = p.paw, h = t === 2 ? [150, 118, 96] : [148, 34 + t * 6, 118]; k.coil([20, -4, 60], [100, -44, 120], h, 26, 19, D.hide, en({ k: 6 })).ball([h[0] - 2, h[1] + 6, h[2]], [20, 25, 13], D.hide, en({ k: 8 })); for (const [s, y] of [[-9, 10], [3, 14]]) k.coil([h[0] + s, h[1] + y + 10, h[2] + 12], [h[0] + s + 1, h[1] + y, h[2] + 14], [h[0] + s, h[1] + y - 12, h[2] + 13], 1.6, 1.6, D.hideD, EN); }
  // the water he is in
  k.box([0, -260, 0], [600, 260, 500], .5, D.waterD, { cut: 1, k: 1, mat: 3 });
  const B2 = p.how === 'none' ? [[-34, 34]] : p.how === 'up' ? [[-118, 112]] : p.how === 'low' ? [[-116, 116], ...(p.fin ? [[p.fin[0] - 34, p.fin[0] + 34]] : [])] : [[-160, 160]];
  for (const [a, b] of B2) { const n = Math.max(3, Math.round((b - a) / 26)); for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n, r = 9 + 4 * Math.sin(i * 2.7 + a); k.ball([x, r * .5, p.how === 'none' ? 20 : 96], [r * 1.5, r * .8, r], i % 3 ? D.foam : D.water, en({ k: 3 })); } }
  if (p.tail) for (const [x, y, r] of [[-222, 60, 9], [-240, 96, 7], [-130, 96, 7], [-206, 26, 11], [-250, 130, 5]]) k.ball([x, y, 30], [r, r * 1.2, r], D.water, EN);
};
// what the world wants to know, from the anchor, in world px, y down: the open mouth (middle, width, height), the back fin (middle, width, height), and what can be hit (width, height, standing on the water)
const sharkAt = p => {
  const n = Math.round, o = { mx: 0, my: 0, mw: 0, mh: 0, tx: 0, ty: 0, tw: 0, th: 0 }, box = { fin0: [66, 58], fin1: [66, 58], peek: [200, 100], lunge0: [200, 240], lunge1: [204, 344], snap: [200, 286], gulp0: [230, 170], gulp1: [230, 174], spit: [230, 156], thrash: [330, 124], ache0: [310, 128], ache1: [310, 126], hurt: [310, 124], out: [330, 124] }[p.name];
  if (Array.isArray(p.mouth)) { const c = along(p.turn, [0, -14, 86], p.head); Object.assign(o, { mx: n(c[0]), my: -n(c[1]), mw: 2 * p.mouth[0], mh: 2 * p.mouth[1] }); }
  if (p.fin) { const [x, y, h] = p.fin, base = Math.max(0, y), top = y + h * 1.02; Object.assign(o, { tx: n(x - h * .02), ty: -n((base + top) / 2), tw: n(h * .92), th: n(top - base) }); }
  return { ...o, bw: box[0], bh: box[1] };
};
const COW = { suit: D.cow, belly: D.cowF, face: D.cowF, paw: D.hoof, foot: D.cow, claw: D.hoof, brow: D.fringe, shape: [18.4, 17], body: k => { k.ball([-11, 40, 6], [6.4, 7, 6], D.cowP, { k: 1 }).ball([12.6, 25, 5], [6, 7, 7], D.cowP, { k: 1 }).ball([0, 51, 5], [9, 4.4, 7.4], D.cowP, { k: 2 }).coil([-14, 24, -10], [-28, 20, -8], [-29, 34, -6], 2.4, 2, D.cow, {}).ball([-29, 37, -6], [4, 5.4, 4], D.hoof, { k: 1 }); },
  head: k => { k.ball([8.6, 6, 11.6], [7.4, 8, 6.4], D.cowP, { k: 1.4 }).ball([-13, 9, 4], [6, 6, 8], D.cowP, { k: 1.4 }); for (const s of [-1, 1]) k.coil([s * 9, 14, 0], [s * 14, 20, 0], [s * 11, 28, 1], 4.6, 1.6, D.horn, EN).coil([s * 16, 7, -1], [s * 23, 9, 0], [s * 29, 4, 1], 5, 3.4, D.cow, { k: 2 }).coil([s * 18, 7, 3], [s * 23, 8, 4], [s * 27.4, 4.4, 4], 2.4, 1.8, D.cowF, EN); for (const [x, y, u, v] of [[-5, 15, -7, 9], [0, 16.4, 0, 9.4], [5, 15.4, 6.4, 10]]) k.coil([x, y, 8], [(x + u) / 2, y + 1, 16], [u, v, 16], 4.2, 2.2, D.fringe, { k: 1 }); } };
const REACH_SHARK = { fin0: [48, 48, 72, 8], fin1: [48, 48, 72, 8], peek: [188, 140, 112, 8], lunge0: [184, 176, 260, 8], lunge1: [184, 176, 360, 8], snap: [184, 176, 296, 8], gulp0: [196, 160, 196, 8], gulp1: [196, 160, 204, 8], spit: [192, 160, 184, 8], thrash: [260, 196, 196, 8], ache0: [180, 224, 188, 8], ache1: [180, 224, 188, 8], hurt: [180, 192, 172, 8], out: [192, 196, 160, 8] };
function drainCast(px) {
  const o = (seed, lump, m) => px({ seed, lump, ...m }), L = [], add = (...a) => L.push(a);
  for (const i of [0, 1]) add('roach.' + i, 84, 60, 42, 56, {}, [roach(i), o(6.1, .4)]); add('roach.flat', 88, 32, 42, 28, {}, [roachFlat, o(6.1, .4)]);
  add('meatball.0', 76, 56, 38, 52, {}, [meatball(24, 17, 18, -2, 3), o(8.4, .8)]); add('meatball.1', 76, 76, 38, 72, {}, [meatball(20.5, 21, 37, 7, 5, 1), o(8.4, .8)]); add('meatball.flat', 84, 32, 42, 28, {}, [meatballFlat, o(8.4, .7)]);
  add('fly.0', 68, 72, 34, 40, {}, [fruitfly(1, 0), o(3.1, .4)]); add('fly.1', 68, 64, 34, 32, {}, [fruitfly(0, -6), o(3.1, .4)]); add('fly.pop', 80, 80, 40, 40, {}, [flyPop, o(3.1, .4)]);
  add('pip', 64, 36, 36, 18, {}, [pip, o(4.4, .3)]);
  add('fork.0', 40, 112, 20, 56, {}, [tableFork(-46, 0), o(7.7, .3)]); add('fork.stuck', 64, 108, 30, 101, {}, [tableFork(-3, 1), o(7.7, .3, { rot: [0, 0, -7] })]);
  add('grease.0', 24, 32, 12, 16, {}, [grease, o(1.9, .4)]); add('grease.splat', 48, 32, 24, 20, {}, [greaseSplat, o(1.9, .5)]);
  add('peel.0', 56, 60, 28, 32, {}, [peel, o(1.9, .5)]); add('peel.splat', 80, 36, 40, 28, {}, [peelSplat, o(1.9, .5)]);
  add('lamp.strainer', 84, 92, 42, 58, { glow: 1 }, [strainLight, o(1.9, 0)], [strainer, o(3.4, .3)]); add('spout.elbow', 80, 72, 54, 64, {}, [spoutElbow, o(5.2, .4)]);
  add('noodle', 18, 48, 9, 0, {}, [noodle, o(5.2, 0)]); add('noodle.end', 32, 44, 18, 0, {}, [noodleEnd, o(5.2, 0)]);
  add('tooth', 36, 44, 18, 22, {}, [oneTooth, o(4.1, .3)]); for (const n in TRASH) add('trash.' + n, 68, 68, 34, 36, {}, [TRASH[n], o(4.7, .6)]);
  for (const i of [0, 1]) add('whirl.' + i, 264, 88, 132, 44, {}, [whirl(i), o(2.6, .4)]);
  add('wave', 124, 68, 62, 64, {}, [wave, o(2.4, .5)]); for (const i of [0, 1]) add('splash.' + i, i ? 216 : 196, i ? 120 : 176, i ? 108 : 98, i ? 112 : 168, {}, [splash(i), o(2.2, .8)]);
  for (const n in SHARK) { const [l, r, u, d] = REACH_SHARK[n] || [280, 280, 400, 20]; add('shark.' + n, (l + r) / 2, (u + d) / 2, l / 2, u / 2, { s: 2, ...sharkAt(SHARK[n]) }, [shark(SHARK[n]), { s: PX / 2, cell: 26, dent: .5, lump: 2, seed: 12.6 }]); }
  add('jar', 124, 164, 62, 156, {}, [jarGlass, o(2.6, .4)], [jarTrim, o(3.6, .6, { rot: [6, 0, 0] })]); add('jar.broken', 148, 88, 70, 80, {}, [jarBroken, o(2.6, .3)], [jarBits, o(3.6, .5)]);
  for (const n in MOMO) add('friend.cow.' + n, 96, 128, 48, 120, {}, [pal(COW, MOMO[n]), o(9.3, .7)]);
  return L;
}

/* ------------------------------------------------------------------ the Bathroom's cast (round 9) */
/* White tile and daylight: nothing here may be white all over. Rubber red, cleaner blue, lilac, and one big yellow glove. A: the Bathroom's own colours. */
const A9 = {
  paper: [250, 238, 220], paperD: [214, 190, 160], card: [178, 122, 78], rubber: [222, 62, 50], rubberD: [158, 34, 36], wood: [224, 170, 104], woodD: [168, 112, 62], lilac: [186, 150, 234], lilacD: [138, 98, 200], tab: [36, 116, 232], tabL: [120, 190, 255], mint: [84, 206, 170], stripe: [236, 60, 70],
  print: [38, 104, 206], steel: [96, 114, 138], steelD: [40, 52, 74], comb: [236, 74, 146], combD: [176, 40, 104], chrome: [172, 188, 200], chromeD: [92, 108, 126], plate: [232, 240, 246], water: [196, 228, 242], waterD: [120, 184, 218], foam: [250, 253, 255], smear: [128, 78, 36], smearD: [84, 46, 22],
  glove: [255, 200, 28], gloveL: [255, 226, 104], gloveD: [226, 150, 14], frill: [255, 128, 170], frillL: [255, 208, 222], skin: [238, 170, 138], skinD: [204, 124, 100], sore: [240, 74, 70], towel: [92, 176, 226],
  wombat: [150, 98, 62], wombatD: [92, 56, 40], tan: [240, 202, 154]
};
// a toilet roll on the run: the hole in the middle of it is its mouth. t: how far the tail of paper has flown up; a: its tilt
const tpRoll = (t, a, up) => k => {
  k.coil([-10, 4 + up, 0], [-26, 2 + t * .4, 2], [-37, 5 + t, 0], 3, 2.4, A9.paper, EN).box([-24, 4 + t * .4 + up * .4, 0], [13, 1.8, 11], 1.4, A9.paper, en({ k: 2, rot: [0, 0, -t * 1.2] })).box([-36, 6 + t, 0], [6, 1.6, 10.4], 1.2, A9.paper, en({ k: 2, rot: [0, 0, -16 - t] })); for (const [x, y, z] of [[-17, 6 + t * .3 + up * .4, -t * 1.2], [-25, 6 + t * .4 + up * .4, -t * 1.2], [-35, 7.8 + t, -16 - t]]) k.box([x, y, 0], [1.8, .9, 10.8], .8, A9.print, en({ k: .5, rot: [0, 0, z] }));
  k.on([2, 24.4 + up, 0], [0, 26, a]); k.disc([0, 0, 0], 24, 15, 3, A9.paper).disc([0, -6, 6], 8.4, 30, 1, C.void, { cut: 1, k: 1, mat: 3 }).ring([0, -6, 14.4], 9.4, 2.6, A9.card, EN).disc([0, -6, -4], 9, 2, 1, C.void, EN).ball([0, -11, 8], [6, 3.6, 5], W.pink, EN);
  k.ring([0, 0, 13], 22.4, 2.7, A9.print, EN); for (let i = 0; i < 10; i++) { const u = i * .628 + .3; k.ball([Math.cos(u) * 17.6, Math.sin(u) * 17.6, 15], [2.1, 2.1, 1.2], i % 2 ? A9.print : A9.stripe, EN); } for (const z of [-11, -2, 6]) k.ring([0, 0, z], 23.2, 1.7, A9.print, EN);
  for (const [r, s] of [[13.6, 2]]) for (let i = 0; i < 5; i++) { const u = s + i * 1.2566, p = d => [Math.cos(u + d) * r, Math.sin(u + d) * r, 14.8]; k.coil(p(0), p(.4).map((v, j) => j < 2 ? v * 1.06 : v), p(.8), .7, .7, A9.paperD, { k: .8 }); }
  eye(k, -8, 8, 14.6, 6, 1.6, -.6); eye(k, 7.4, 8, 14.6, 5.8, 1.6, -.6); k.coil([-16, 16.6, 15], [-9, 17.6, 18], [-3, 12.6, 18.4], 2, 1.8, A9.card, EN).coil([15, 16.6, 15], [8.6, 17.6, 18], [2.4, 12.6, 18.4], 2, 1.8, A9.card, EN); k.on();
};
const tpFlat = k => { k.box([-30, 2.4, 0], [12, 1.6, 10], 1.2, A9.paper, EN).ball([2, 7, 0], [29, 7, 15], A9.paper).coil([-26, 5, 9], [2, -1, 21], [30, 5, 9], 2.2, 2.2, A9.print, EN).coil([-25, 9.6, 9], [2, 17, 12], [29, 9.6, 9], 1.8, 1.8, A9.print, EN); for (const x of [-38, -31]) k.box([x, 3.8, 0], [1.6, .9, 10.4], .7, A9.print, EN); k.ball([2, 6, 13], [9, 2.6, 5], C.void, EN).coil([-8, 6, 14], [2, 11, 18], [12, 6, 14], 1.8, 1.8, A9.card, EN).coil([-8, 6, 14], [2, 1.6, 18], [12, 6, 14], 1.8, 1.8, A9.card, EN).coil([-22, 11, 8], [-2, 15, 10], [22, 10, 8], .8, .8, A9.paperD, {}); for (const x of [-15, 19]) crossed(k, x, 8, 13, 2.8, 1.3); };
// a plunger that hops on its cup. w, h: the cup, y: how high off the ground
const plunger = (w, h, y, a, gape) => k => {
  k.on([0, y, 0], [0, 14, a]); k.coil([0, h + 8, -2], [1, h + 24, -2], [0, h + 40, -2], 4.6, 4.6, A9.wood, {}).ball([0, h + 42, -2], [5.8, 5, 5.8], A9.wood, { k: 1 }).ring([0, h + 33, -2], 4.8, 1.3, A9.woodD, en({ rot: [90, 0, 0] }));
  k.ball([0, 3, 0], [w, h, 20], A9.rubber, EN).box([0, -40, 0], [60, 40, 60], .5, A9.rubberD, { cut: 1, k: 1, mat: 3 }).ring([0, 3.4, 0], w - 1, 3.6, A9.rubber, en({ rot: [90, 0, 0], k: 2 })).disc([0, h + 5, -2], 8.6, 4, 2, A9.rubberD, en({ rot: [90, 0, 0], k: 3 }));
  eye(k, -2.4, h * .56, 17.4, 5.6, 1.5, -.4); eye(k, 9.8, h * .56, 15.8, 5.2, 1.4, -.4); k.coil([-10, h * .56 + 7, 16], [-4, h * .56 + 8, 20], [2.4, h * .56 + 4, 20.6], 2, 1.8, A9.rubberD, EN).coil([17.6, h * .56 + 6.4, 12], [12, h * .56 + 7.6, 17], [6, h * .56 + 4, 20], 2, 1.8, A9.rubberD, EN);
  k.ball([4.4, h * .16 + 2.6, 19.4], [5.6, gape, 2.4], C.void, EN).box([4.4, h * .16 + 2.4 + gape * .6, 21], [3, 1.1, .9], .5, C.white, EN); k.on();
  if (y > 6) for (const [x, v, r] of [[-15, 4, 3.4], [-4, 2.6, 2.6], [9, 3, 3], [18, 6, 2.4]]) k.ball([x, v, 0], r, A9.waterD, EN);
};
const plungerFlat = k => { k.ball([0, 4, 0], [27, 5, 17], A9.rubber, EN).ring([0, 3, 0], 26, 3, A9.rubber, en({ rot: [90, 0, 0], k: 2 })).ball([-2, 9, -3], [9, 4, 8], A9.rubberD, en({ k: 2 })).coil([-4, 12, -4], [-18, 16, -4], [-34, 14, -4], 4.4, 4.4, A9.wood, {}); for (const x of [2, 15]) crossed2(k, x, 7.6, 16, 2.8, 1.3, C.white); k.ball([8.6, 3.6, 18.4], [2.6, 1.5, 1.2], C.void, EN); };
// a puff of air freshener, very pleased with itself. Made soft afterwards (SOFT)
const daisy = (k, x, y, z, r, c) => { for (let i = 0; i < 6; i++) { const a = i * 1.0472; k.ball([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [r * .62, r * .62, 2], c, EN); } k.ball([x, y, z + 1.6], [r * .6, r * .6, 2], C.gold, EN); };
const sprayPuff = (a, b, t) => k => {
  k.on([0, 0, 0], [0, 10, t]); k.ball([0, -1, 0], [19 * a, 17 * b, 15], A9.lilac, EN); for (const [x, y, r] of [[-15, -7, 9], [-14, 7, 10], [-2, 15, 10.4], [11, 11, 9.6], [16, -2, 8.6], [8, -13, 8.6], [-5, -14, 8.6]]) k.ball([x * a, y * b, 0], [r, r, 9], A9.lilac, en({ k: 3 }));
  k.coil([-18 * a, -9, 0], [-27 * a, -13, 0], [-26 * a, -2, 0], 5, 2, A9.lilacD, en({ k: 3 })); daisy(k, -9, 17 * b, 8, 5.4, C.white);
  orb(k, -4, 1.4, 14.4, 5, .6, -1.4); orb(k, 8, 1.4, 13.6, 4.8, .6, -1.4); for (const x of [-4, 8]) k.ball([x, 5.4, 14.6], [6, 3.4, 4.8], A9.lilacD, EN); k.coil([-3, -6, 14.6], [3, -8.4, 16.4], [9, -4.4, 13.6], 1.3, 1.2, C.ink, EN).ball([-10, -4.6, 12.6], [2.8, 1.9, 1.3], C.cheek, EN).ball([13, -4, 11], [2.4, 1.8, 1.3], C.cheek, EN); k.on();
};
const sprayPop = k => { for (let i = 0; i < 9; i++) { const a = i * .698 + .2, r = 23 + 4 * Math.sin(i * 5.1), c = Math.cos(a), s = Math.sin(a); k.ball([c * r, s * r, 0], 7 + 1.6 * Math.sin(i * 3), i % 2 ? A9.lilac : A9.lilacD, EN); } daisy(k, -17, 17, 10, 4.4, C.white); orb(k, -5, 1.4, 4, 4.6, 0, .6); orb(k, 5.8, 2.8, 4, 4.6, 0, .6); };
const tablet = k => { k.on([0, 0, 0], [16, -26, 20]); k.box([0, 0, 0], [15, 15, 7], 5, A9.tab, EN).box([0, 0, 7], [9.6, 9.6, 2], 2, A9.tabL, EN).ball([0, 0, 9], [3.4, 5, 1.6], C.white, EN).ball([0, 4.4, 9], [1.4, 3, 1.4], C.white, en({ k: 1 })); k.on(); for (const [x, y, r] of [[-20, 9, 3.2], [-21, -6, 2.4], [-14, 18, 2.4], [17, 17, 2.2], [-15, -17, 1.8]]) k.ball([x, y, 2], r, A9.tabL, EN); };
const STRIPE3 = [C.white, A9.stripe, A9.mint];
const paste = k => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const p = (t) => { const a = i * 2.094 + t * 2.6, r = [6.4, 6.8, 4.6, .4][Math.round(t)] ?? 4, y = -9 + t * 7.4; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, A = p(j), Z = p(j + 1), m = [0, 1, 2].map(q => (A[q] + Z[q]) / 2 * (q === 1 ? 1 : 1.5)); k.coil(A, m, Z, [6, 6.4, 5][j], [6.4, 5, 1.8][j], STRIPE3[i], en({ k: .6 })); } };
const pasteSplat = k => { k.ball([0, -6, 0], [19, 3, 11], C.white, EN); [[-14, 8, -4, A9.mint], [-4, 11, 4, A9.stripe], [6, 10, 3, A9.mint], [14, 7, -3, A9.stripe]].forEach(([x, z, l, c]) => k.coil([x, -5, z - 14], [x + l * .4, -2.4, z - 3], [x + l, -5.4, z], 2.4, 3, c, EN)); k.coil([-2, -4, 2], [-7, 5, 2], [2, 7, 2], 6, 2, C.white, en({ k: 2 })).coil([1, -3, 5], [-3, 3, 7], [3, 7, 5], 1.7, 1, A9.stripe, EN); for (const [x, y] of [[-22, -5], [23, -5], [18, 1]]) k.ball([x, y, 3], 2.4, C.white, EN); };
// a comb with a grip, teeth down
const comb = (y0, hit) => k => { k.on([0, y0, 0], [0, 20, 0]); for (let i = -3; i < 4; i++) k.coil([i * 6.6, 48, 0], [i * 6.6, 24, 1], [i * 6.2, 2 + Math.abs(i) * 1.2, 0], 2.7, 1.5, A9.comb, EN); k.box([0, 50, 0], [24, 7, 4.4], 4, A9.comb, EN).coil([0, 54, 0], [0, 66, 0], [0, 80, 0], 13, 8, A9.comb, en({ k: 5 })).box([0, 60, 24], [60, 60, 19.4], 1, A9.comb, { cut: 1, k: 1, mat: 3 }).disc([0, 78, 0], 4, 20, 1, A9.combD, { cut: 1, k: 1, mat: 3 }); for (const [x, y] of [[-14, 50], [0, 50], [14, 50]]) k.ball([x, y, 5], [2.4, 2.4, 1.4], C.white, EN); k.coil([-4, 58, 5], [-3, 63, 5.4], [0, 68, 5], 1.2, 1, C.white, EN); k.on(); if (hit) for (const [x, y, r] of [[-20, 3, 5], [19, 3, 5.4], [-9, 2.6, 4], [8, 2.6, 4]]) k.ball([x, y, 8], [r, r * .7, r], A9.waterD, { k: 1 }); };
const globe = k => k.ball([0, -2, 0], [26, 25, 25], C.white, { mat: 4 });
const globeStub = k => { k.disc([0, 24, 0], 15, 5, 2, A9.chrome, en({ rot: [90, 0, 0] })).ring([0, 19.6, 0], 14.6, 2.6, A9.chrome, en({ rot: [90, 0, 0] })).coil([0, 28, 0], [0, 36, 0], [0, 48, 0], 7, 5, A9.chromeD, en({ k: 3 })).disc([0, 49, 0], 13, 3.6, 2, A9.chrome, en({ rot: [90, 0, 0] })); };
// a chrome overflow: a plate with a slot and a lip under it; the origin is where the water leaves it
const spoutChrome = k => { k.box([0, 28, -13], [32.4, 28, 5], 15, A9.steelD, EN).box([0, 28.4, -9], [28.6, 24.4, 6], 13, A9.steel, EN).box([0, 26, -2], [21, 11, 14], 9, C.void, { cut: 1, k: 2, mat: 3 }).box([0, 26, -14], [22, 12, 3], 3, C.void, EN).coil([-22, 18, -4], [0, -3, 22], [22, 18, -4], 6.4, 6.4, A9.steel, en({ k: 2 })).ball([0, 9, 2], [17, 5, 10], A9.steel, en({ k: 4 })).coil([-19, 11.6, 5], [0, -4.6, 25], [19, 11.6, 5], 2, 2, A9.steelD, en({ k: 1 })).coil([-19, 19.6, 3], [0, 3, 27], [12, 14.6, 10], 1.4, 2, C.white, EN); for (const [x, y] of [[-21, 45], [21, 45]]) k.ball([x, y, -3], [3.4, 3.4, 2], A9.steelD, EN); k.coil([-15, 45, -2.6], [0, 48, -1.6], [15, 45, -2.6], 1.6, 2.2, C.white, EN).coil([-26, 20, -3], [-27.6, 30, -2.4], [-26, 38, -3], 1, 1.6, C.white, EN); };
/* the flush: falling water, 256 each way (at half size), and the same at all four edges: every lump comes again 256 further on, across and down */
const torrent = t => k => {
  const all = f => { for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) f(dx, dy); }, put = (x, y, l, r0, r1, z, c, b) => all((dx, dy) => { const X = x + dx, Y = y + dy; if (X > -8 && X < 264 && Y - l < 0 && Y > -256) k.coil([X, Y, z], [X + 5, Y - l * .5, z], [X, Y - l, z], r0, r1, c, en({ k: b })); });
  for (let i = -1; i < 10; i++) { const j = (i + 9) % 9, x = i * 28.444 + 12, r = 16 + 3 * Math.sin(j * 2.1); k.rod([x, 14, 0], [x, -270, 0], r, r, j % 2 ? [140, 202, 236] : j % 3 ? [184, 226, 244] : [112, 184, 228], en({ k: 5 })); }
  for (let i = 0; i < 10; i++) put((i * 47 + 12) % 256, -((i * 71 + t * 128) % 256), 84 + 26 * Math.sin(i * 3.1), 2, 5.6, 17, i % 3 ? A9.foam : [70, 150, 212], 3);
  for (const s of [-1, 1]) k.box([128 + s * 231, -128, 0], [100, 300, 100], .5, A9.water, { cut: 1, k: 1, mat: 3 }).box([128, -128 + s * 231, 0], [300, 100, 100], .5, A9.water, { cut: 1, k: 1, mat: 3 });
};
const smear = k => { k.ball([0, 0, 0], [16, 13, 4], A9.smear, EN); for (const [x, y, r] of [[-11, 6, 9], [10, 7, 9.4], [12, -6, 8], [-9, -8, 8.6], [1, -13, 6]]) k.ball([x, y, 0], [r, r * .9, 4], A9.smear, en({ k: 4 })); k.coil([-12, 3, 3.6], [0, 11, 4.6], [12, 3, 3.6], 1.8, 3, A9.smearD, en({ k: 2 })).coil([-10, -6, 3.6], [1, -1, 4.6], [11, -7, 3.6], 1.6, 2.6, A9.smearD, en({ k: 2 })); };
const lever = a => k => { k.box([-6, 0, -12], [34, 26, 5], 9, A9.plate, EN).box([-6, 0, -8], [29, 21, 3], 7, C.white, en({ k: 1 })).disc([0, 0, -4], 15, 7, 3, A9.chromeD, EN).ball([0, 0, 6], [12, 12, 8], A9.chrome, en({ k: 2 })); for (const x of [-32, 20]) k.ball([x, 0, -5], [2.6, 2.6, 1.6], A9.chromeD, EN); k.on([0, 0, 8], [0, -8, a]); k.coil([0, 0, 0], [28, 7, 3], [58, 0, 3], 8, 10, A9.chrome, EN).ball([62, 0, 3], [17, 12.6, 9], A9.chrome, en({ k: 4 })).coil([8, 5, 7], [32, 11, 10], [60, 7, 10], .9, 1.8, C.white, EN); k.on(); };
const shadowOval = k => k.ball([0, 0, 0], [110, 25, 5], [34, 44, 74], EN);
const TOY = {
  duck: k => { k.on([0, 0, 0], [0, 22, 0]); k.ball([-3, -8, 0], [20, 13.4, 14], C.duck, EN).coil([-16, -6, 0], [-24, -2, 0], [-26, 8, 0], 8, 2.4, C.duck, en({ k: 4 })).ball([9, 11, 0], [12.6, 12, 12], C.duck, en({ k: 3 })).ball([-5, -7, 11], [10, 7, 5], [240, 176, 30], en({ k: 1, rot: [0, 0, 12] })).ball([21, 8, 2], [7, 3, 6], C.beak, en({ k: 1 })); orb(k, 9, 14, 9.6, 3.8, .4); orb(k, 17.4, 14, 6, 3.4, .4); k.on(); },
  boat: k => { k.on([0, 0, 0], [0, 14, -8]); k.coil([-22, -8, 0], [0, -20, 0], [24, -6, 0], 9, 8, W.red, en({ k: 1 })).box([0, 5, 0], [60, 13, 40], .5, W.red, { cut: 1, k: 1, mat: 3 }).box([1, -8.4, 0], [27, 2, 9.6], 2, C.white, EN).box([-6, -1, 0], [10, 7, 7], 2.4, W.cobalt, EN).disc([-6, 11, 0], 5, 8, 1.6, W.yellow, en({ rot: [90, 0, 0] })).ring([-6, 16, 0], 4.8, 1.8, W.red, en({ rot: [90, 0, 0] })); for (const x of [-10, -2]) k.ball([x, 0, 7], [2.6, 2.6, 1.4], A9.tabL, EN); k.coil([8, -6, 0], [8, 4, 0], [8, 12, 0], 1.4, 1.4, A9.wood, EN).box([14, 9, 0], [6, 4, 1], .8, W.yellow, EN); k.on(); },
  brush: k => { k.on([0, 0, 0], [16, 14, 36]); k.coil([-27, 0, 0], [-6, 4, 0], [12, 0, 0], 5, 3.4, W.cobalt, EN).box([20, 0, 0], [10, 4, 5], 2.6, W.cobalt, en({ k: 3 })); for (let i = 0; i < 5; i++) k.box([12.6 + i * 3.8, 8.4, 0], [1.7, 6 + (i % 2), 4.4], 1, i % 2 ? A9.mint : C.white, EN); k.coil([-20, 1.6, 5], [-8, 4.4, 5.4], [4, 2.6, 4], 1.4, 1, W.yellow, EN).coil([12, 16, 0], [19, 21, 0], [27, 15, 0], 3, 2, A9.stripe, EN); k.on(); }
};

/* ---- the Hand, in its yellow rubber glove. A WIP: swap hand() and its poses, and nothing else has to know. World px at scale PX / 2; the origin is the middle of the palm; built hanging down, its back to us, thumb to the right, then turned by `rot`.
   tips: thumb, first, middle, ring, little: [how the finger bends (its middle), its end], from the palm; arm: where the arm leaves the picture, in the picture's own axes (not turned); palm: half its [width, height, depth]
   slip: how far the glove has come off; more: what else is in the picture */
const FB = [[78, 34, 12], [63, -66, 4], [21, -78, 6], [-22, -76, 4], [-63, -62, 0]], FR = [[34, 29], [32, 27], [33, 28], [32, 27], [29, 24]];
const DOWN = [[[142, 14, 20], [156, -84, 30]], [[78, -150, 14], [74, -214, 22]], [[26, -170, 16], [24, -236, 22]], [[-26, -164, 14], [-28, -228, 22]], [[-76, -140, 10], [-82, -196, 20]]];
const FOLD = [[[132, -14, 60], [44, -58, 104]], [[72, -150, 40], [58, -44, 82]], [[25, -160, 44], [20, -48, 86]], [[-24, -158, 42], [-20, -46, 84]], [[-72, -140, 38], [-58, -40, 78]]];
const mix = (over, base = DOWN) => base.map((v, i) => over[i] || v);
const HAND = {
  wait0: { rot: -3, tips: mix({ 1: [[82, -150, 24], [96, -196, 60]], 2: [[28, -170, 14], [28, -238, 14]] }), arm: [6, 172] },
  wait1: { rot: 3, tips: mix({ 3: [[-26, -156, 26], [-34, -196, 62]], 4: [[-80, -134, 24], [-96, -164, 56]], 0: [[146, 20, 20], [168, -66, 30]] }), arm: [-4, 172] },
  point: { rot: 10, tips: mix({ 1: [[74, -160, 24], [82, -250, 34]] }, FOLD), arm: [-24, 172] },
  slap0: { flat: 1, rot: 14, palm: [100, 44, 70], tips: [[[40, -56, 60], [88, -70, 76]], [[150, 34, -30], [226, 44, -30]], [[156, 14, 0], [244, 18, 0]], [[154, -8, 26], [238, -8, 26]], [[146, -28, 48], [212, -32, 52]]], bases: [[-10, -20, 50], [80, 22, -30], [84, 8, 0], [84, -6, 24], [78, -20, 44]], arm: [-70, 172] },
  slap1: { flat: 1, rot: 0, palm: [112, 48, 76], tips: [[[-136, 14, 40], [-178, -36, 60]], [[-94, -20, 70], [-116, -74, 90]], [[-22, -36, 90], [-28, -92, 104]], [[62, -26, 80], [74, -84, 96]], [[128, 0, 50], [158, -52, 70]]], bases: [[-84, 6, 20], [-60, -14, 44], [-18, -20, 50], [30, -18, 48], [76, -4, 30]], arm: [0, 172], more: 'thud' },
  grab0: { rot: 0, tips: [[[168, 10, 40], [138, -106, 80]], [[134, -140, 40], [98, -214, 90]], [[40, -190, 50], [26, -244, 96]], [[-64, -178, 46], [-50, -236, 92]], [[-150, -120, 36], [-118, -194, 84]]], arm: [0, 172] },
  grab1: { rot: 0, tips: FOLD, arm: [0, 172] },
  flick0: { rot: 26, tips: mix({ 0: [[148, 4, 40], [132, -94, 70]], 1: [[126, -166, 30], [98, -112, 58]], 2: [[34, -160, 20], [52, -220, 40]] }), arm: [-70, 172] },
  flick1: { rot: 26, tips: mix({ 0: [[150, 30, 30], [186, -40, 40]], 1: [[116, -128, 30], [176, -196, 40]], 2: [[34, -160, 20], [52, -220, 40]] }), arm: [-70, 172], more: 'flick' },
  reach: { rot: 80, tips: [[[130, 0, 30], [128, -90, 40]], [[86, -156, 14], [92, -226, 24]], [[30, -172, 16], [34, -248, 22]], [[-26, -166, 14], [-26, -240, 22]], [[-76, -140, 10], [-82, -202, 20]]], arm: [-236, 172] },
  pull: { rot: 62, tips: FOLD, arm: [-196, 172], more: 'heave' },
  eww0: { rot: -10, tips: [[[142, 52, 20], [206, 62, 30]], [[116, -142, 14], [152, -208, 20]], [[36, -170, 16], [48, -252, 20]], [[-44, -166, 14], [-66, -244, 20]], [[-114, -120, 10], [-166, -170, 16]]], arm: [34, 172], more: 'eww', t: 0 },
  eww1: { rot: 9, tips: [[[140, 60, 20], [200, 84, 30]], [[122, -130, 14], [170, -190, 20]], [[40, -168, 16], [60, -250, 20]], [[-38, -170, 14], [-52, -250, 20]], [[-108, -128, 10], [-150, -188, 16]]], arm: [-30, 172], more: 'eww', t: 1 },
  wipe: { rot: -6, tips: mix({ 0: [[136, -20, 60], [120, -112, 84]], 1: [[82, -146, 44], [66, -206, 74]], 2: [[30, -160, 46], [16, -220, 78]], 3: [[-20, -156, 46], [-34, -212, 76]], 4: [[-70, -136, 40], [-84, -186, 70]] }), arm: [16, 172], more: 'towel' },
  hurt: { rot: -8, tips: mix({ 0: [[128, -20, 50], [78, -66, 96]], 1: [[176, -104, 30], [192, 16, 40]] }, FOLD), arm: [26, 172], more: 'sore' },
  fist: { rot: 24, tips: FOLD, arm: [-84, 172], more: 'shake' },
  out: { rot: -12, slip: 1, tips: [[[136, -20, 30], [128, -108, 50]], [[92, -150, 10], [142, -206, 16]], [[42, -176, 12], [86, -246, 18]], [[-12, -174, 10], [26, -250, 16]], [[-62, -148, 8], [-34, -224, 14]]], arm: [30, 172] }
};
for (const n in HAND) { const p = HAND[n]; p.name = n; p.R = [0, 0, p.rot]; p.palm = p.palm || [88, 84, 42]; }
const hand = p => k => {
  const o = [0, 0, 0], on = () => k.on(o, p.R), at = v => along(p.R, v, o), [pw, ph, pd] = p.palm, G = en({ k: 6 }), flat = p.flat, off = p.slip;
  // the arm, from the wrist to the edge of the picture
  const wrist = flat ? at([-pw * (p.name === 'slap1' ? 0 : .62), ph * .5, -14]) : at([0, ph + 24, 0]), W0 = [p.arm[0], p.arm[1] + 24, -6], e = flat ? [W0[0], 120, -10] : [W0[0], Math.max(wrist[1] + 24, 116), -6];          // straight up where it leaves the picture, so that hand.arm goes on from there
  k.coil(wrist, e, W0, 48, 53, A9.skin, EN).box([W0[0], p.arm[1] + 99.4, 0], [100, 100, 100], .5, A9.skin, { cut: 1, k: 1, mat: 3 }); on();
  for (const [i, q] of [[0, .32], [1, .5], [2, .68]]) { const c = bez2(wrist, e, W0, q); k.on(c); k.coil([18 - i * 16, 4, 44], [24 - i * 16, -2, 51], [23 - i * 16, -12, 49], 1.8, 1, A9.skinD, EN); }
  // the palm and the back of the hand
  on(); if (off) k.ball([0, 74, 0], [62, 56, 34], A9.skin, en({ k: 10 }));
  if (flat) k.ball([0, 0, 0], [pw, ph, pd], A9.glove, EN).ball([-6, ph * .4, -4], [pw * .72, ph * .8, pd * .8], A9.glove, en({ k: 12 }));
  else k.box([0, off ? -14 : 0, 0], [pw, off ? 66 : ph, pd], 36, A9.glove, EN).ball([0, off ? -14 : 8, 12], [pw * .9, off ? 60 : ph * .9, pd], A9.glove, en({ k: 10 })).ball([50, 8, 10], [44, 50, 36], A9.glove, en({ k: 10 }));
  // the fingers
  p.tips.forEach(([m, t], i) => { const b = (p.bases || FB)[i], [r0, r1] = FR[i], fold = p.tips === FOLD || Math.hypot(b[0] - t[0], b[1] - t[1]) < 66; k.coil(b, m, t, r0 * (off ? .94 : 1), r1, A9.glove, G).ball(t, [r1 + 2, r1 + 2, r1 + 1], A9.glove, en({ k: 3 }));
    // a fold in the rubber at the knuckle, and a shine along it
    const c = bez2(b, m, t, .5), q = bez2(b, m, t, .56), L = Math.hypot(q[0] - c[0], q[1] - c[1]) || 1, nx = -(q[1] - c[1]) / L, ny = (q[0] - c[0]) / L, r = (r0 + r1) / 2; if (!fold) k.coil([c[0] + nx * r * .6, c[1] + ny * r * .6, c[2] + r * .78], [c[0] + (q[0] - c[0]) * 1.1, c[1] + (q[1] - c[1]) * 1.1, c[2] + r * 1.2], [c[0] - nx * r * .6, c[1] - ny * r * .6, c[2] + r * .78], 2.4, 2.4, A9.gloveD, en({ k: 1.4 }));
    const s = bez2(b, m, t, .66), u = bez2(b, m, t, .92), z = (a, w) => [a[0] - 9, a[1] + 4, a[2] + r1 * w]; k.coil(z(s, .98), z(bez2(b, m, t, .8), 1.06), z(u, .96), 2.2, 3.4, C.white, EN); });
  if (!flat) { for (const x of [42, 0, -42]) k.coil([x * 1.02, -44, pd + 8], [x, -58, pd + 12], [x, -72, pd + 4], 2, 3.4, A9.gloveD, en({ k: 2 })); if (p.tips !== FOLD) k.coil([-62, 44, pd - 2], [-40, 62, pd + 10], [-4, 66, pd + 10], 3, 5, C.white, EN); } else k.coil([-54, ph * .62, pd * .72], [-18, ph * .98, pd * .7], [26, ph * .8, pd * .74], 3, 5, C.white, EN);
  // the cuff: a roll and a frill, square to the arm
  { const c = flat ? bez2(wrist, e, W0, p.name === 'slap1' ? .34 : .16) : off ? at([0, 38, 0]) : at([0, ph + 14, 0]), d = flat ? bez2(wrist, e, W0, p.name === 'slap1' ? .5 : .4) : at([0, ph + 60, 0]), a = Math.atan2(d[1] - c[1], d[0] - c[0]) * 57.296 - 90, r = off ? 74 : 62; k.on(c, [flat ? 10 : 14, 0, a]);
    k.disc([0, -6, 0], r, 16, 8, A9.glove, en({ k: 5, rot: [90, 0, 0] })).ring([0, 12, 0], r - 3, 9, A9.glove, en({ rot: [90, 0, 0] })); const n = 17; for (let i = 0; i < n; i++) { const t = i / n * 6.2832, x = Math.cos(t), z = Math.sin(t); if (z < -.6) continue; k.ball([x * (r + 9), 25 + (i % 2 ? 3 : -2), z * (r + 5)], [13, 13, 12], i % 2 ? A9.frill : A9.frillL, en({ k: 3 })); } k.ring([0, 13, 0], r + 6, 3, A9.frill, en({ rot: [90, 0, 0] })); }
  k.on(); const m = p.more;
  if (m === 'eww') { const F = p.t ? [[-196, -210, 13], [-122, -264, 10], [212, -160, 12], [104, -272, 13], [196, 146, 11], [-150, -40, 9], [10, -282, 7]] : [[-216, -130, 12], [-150, -250, 13], [-10, -278, 9], [196, -210, 13], [236, 10, 10], [-120, -20, 8], [104, -274, 9]]; for (const [x, y, r] of F) { const l = Math.hypot(x, y); k.coil([x, y, 40], [x * (1 - r / l), y * (1 - r / l), 40], [x * (1 - 2.6 * r / l), y * (1 - 2.6 * r / l), 40], r, r * .24, A9.smear, EN); } for (const s of [-1, 1]) for (const [q, l] of [[122, 26], [146, 38]]) k.coil([s * q, 60 - l, 0], [s * (q + 12), 60, 0], [s * q, 60 + l, 0], 3.4, 5, A9.tabL, EN); }
  else if (m === 'thud') for (const [x, y, u, v] of [[-214, -84, -244, -70], [-208, -46, -240, -22], [214, -84, 244, -70], [204, -46, 236, -22]]) k.rod([x, y, 30], [u, v, 30], 4, 6, A9.tabL, EN);
  else if (m === 'flick') for (const [a, l] of [[-34, 40], [-12, 48], [10, 40]]) { const c = Math.cos(a * .01745), s = Math.sin(a * .01745), t = at([176, -196, 40]); k.rod([t[0] + c * 42, t[1] + s * 42, 40], [t[0] + c * (42 + l), t[1] + s * (42 + l), 40], 5, 2.6, A9.tabL, EN); }
  else if (m === 'shake' || m === 'heave') for (const [x, y, a, l] of m === 'shake' ? [[-124, 10, 0, 34], [-146, 10, 0, 46], [128, -40, 0, 34], [150, -40, 0, 46]] : [[96, 90, 0, 30], [120, 104, 0, 40]]) k.coil([x, y - l, 0], [x + Math.sign(x) * 14, y, 0], [x, y + l, 0], 3.4, 5, A9.tabL, EN);
  else if (m === 'sore') { const t = at([192, 16, 40]); k.ball(t, [38, 40, 36], A9.sore, en({ k: 6 })).coil([t[0] - 14, t[1] + 10, t[2] + 33], [t[0] - 10, t[1] + 22, t[2] + 32], [t[0] + 2, t[1] + 26, t[2] + 28], 3, 5, C.white, EN); for (let i = 0; i < 7; i++) { const a = -.5 + i * .62, r = i % 2 ? 56 : 50, c = Math.cos(a), s = Math.sin(a); k.rod([t[0] + c * r, t[1] + s * r, 40], [t[0] + c * (r + 20), t[1] + s * (r + 20), 40], 5, 2.6, A9.sore, EN); } }
  else if (m === 'towel') { k.on([0, -96, -66], [0, 0, 4]); k.box([0, 0, 0], [158, 104, 12], 12, A9.towel, {}); for (const y of [-44, -72]) k.box([0, y, 9], [157, 8, 7], 4, C.white, { k: 1.5 }); for (const [x, u] of [[-118, -84], [112, 84], [-132, -124]]) k.coil([x, 88, 14], [x * .9, 30, 20], [u, -26, 14], 5, 3, A9.towel, { k: 5 }); for (let i = 0; i < 11; i++) k.coil([-148 + i * 29.6, -100, 0], [-146 + i * 29.6, -112, 2], [-150 + i * 29.6, -124, 0], 6, 5, C.white, {}); k.on(); for (const s of [-1, 1]) for (const [q, l] of [[182, 26], [202, 36]]) k.coil([s * q, -70 - l, 0], [s * (q + 12), -70, 0], [s * q, -70 + l, 0], 3.4, 5, A9.tabL, EN); }
};
// a length of its arm, to be drawn upward from wx, wy (not asked for: the world may use it or not). put one every 128 px; each goes 8 px behind the one below, to hide the joint
const armPiece = k => { k.rod([0, -80, 0], [0, 240, 0], 52, 52, A9.skin, EN); for (const [x, y] of [[20, 104], [-14, 72], [8, 34]]) k.coil([x, y, 48], [x + 6, y - 5, 54], [x + 5, y - 14, 51], 1.8, 1, A9.skinD, EN); k.box([0, 228, 0], [100, 100, 100], .5, A9.skin, { cut: 1, k: 1, mat: 3 }).box([0, -108, 0], [100, 100, 100], .5, A9.skin, { cut: 1, k: 1, mat: 3 }); };
// what the world wants to know, from the anchor, in world px, y down: the five fingertips (thumb first), where the arm leaves the picture, the palm's box;
const handAt = p => { const n = Math.round, o = {}; p.tips.forEach(([, t], i) => { const q = along(p.R, t, [0, 0, 0]); o['f' + i] = [n(q[0]), -n(q[1])]; }); const c = Math.abs(Math.cos(p.rot * .01745)), s = Math.abs(Math.sin(p.rot * .01745)); return { ...o, wx: p.arm[0], wy: -p.arm[1], pw: n(2 * (p.palm[0] * c + p.palm[1] * s)), ph: n(2 * (p.palm[1] * c + p.palm[0] * s))}; };
const WOMBAT = { suit: A9.wombat, belly: A9.tan, face: A9.tan, paw: A9.wombatD, foot: A9.wombat, claw: C.white, brow: A9.wombatD, shape: [19.6, 16.6], head: k => { k.box([0, 1, -2], [18.4, 14.6, 12], 8, A9.wombat, { k: 3 }).ball([0, 12.6, 4], [12, 6.4, 10.4], A9.wombatD, { k: 2 }); for (const s of [-1, 1]) k.ball([s * 14.4, 15, -1], [6.8, 6.8, 5], A9.wombat, { k: 1.6 }).ball([s * 14.6, 15, 3], [4, 4, 2.4], A9.tan, EN); } };
const REACH_HAND = { wait0: [124, 188, 172, 276], wait1: [120, 208, 172, 272], point: [112, 160, 172, 268], slap0: [156, 268, 172, 84], slap1: [256, 256, 172, 128], grab0: [156, 180, 172, 280], grab1: [100, 136, 172, 148], flick0: [136, 196, 172, 252], flick1: [136, 300, 172, 252], reach: [292, 280, 172, 148], pull: [252, 160, 172, 136], eww0: [232, 252, 172, 296], eww1: [216, 232, 172, 296], wipe: [220, 220, 172, 260], hurt: [112, 276, 172, 152], fist: [164, 168, 172, 148], out: [116, 152, 172, 296] };
function bathCast(px) {
  const o = (seed, lump, m) => px({ seed, lump, ...m }), L = [], add = (...a) => L.push(a), big = (seed, m) => ({ s: PX / 2, cell: 26, dent: .5, lump: 2, seed, ...m });
  add('roll.0', 88, 60, 52, 56, {}, [tpRoll(3, -4, 0), o(6.1, .6)]); add('roll.1', 88, 64, 52, 60, {}, [tpRoll(13, 7, 3), o(6.1, .6)]); add('roll.flat', 88, 32, 48, 28, {}, [tpFlat, o(6.1, .7)]);
  add('plunger.0', 64, 76, 32, 72, {}, [plunger(25, 21, 0, -3, 2.8), o(8.4, .4)]); add('plunger.1', 68, 100, 34, 96, {}, [plunger(20.5, 28, 14, 8, 4.4), o(8.4, .4)]); add('plunger.flat', 88, 36, 48, 32, {}, [plungerFlat, o(8.4, .5)]);
  add('spray.0', 72, 64, 38, 34, {}, [sprayPuff(1, 1, 0), o(3.1, .5)]); add('spray.1', 72, 64, 38, 34, {}, [sprayPuff(1.05, .93, -8), o(3.1, .5)]); add('spray.pop', 80, 80, 40, 40, {}, [sprayPop, o(3.1, .5)]);
  add('tab', 56, 56, 30, 28, {}, [tablet, o(4.4, .3)]); add('paste.0', 36, 44, 18, 26, {}, [paste, o(1.9, .3)]); add('paste.splat', 56, 32, 28, 20, {}, [pasteSplat, o(1.9, .4)]);
  add('comb.0', 56, 104, 28, 52, {}, [comb(-45, 0), o(7.7, .3)]); add('comb.stuck', 68, 104, 32, 97, {}, [comb(-4, 1), o(7.7, .3, { rot: [0, 0, -7] })]);
  add('lamp.globe', 68, 92, 34, 58, { glow: 1 }, [globe, o(1.9, 0)], [globeStub, o(3.4, .3)]); add('spout.chrome', 72, 72, 36, 62, {}, [spoutChrome, o(5.2, .4)]);
  for (const i of [0, 1]) add('torrent.' + i, 128, 128, 0, 0, { s: 2 }, [torrent(i * .5), big(2.6, { lump: 1 })]);
  add('smear', 56, 52, 28, 27, {}, [smear, o(4.1, .8)]); add('lever.0', 136, 72, 46, 40, {}, [lever(9), o(6.6, .3)]); add('lever.1', 100, 100, 44, 32, {}, [lever(-52), o(6.6, .3)]);
  add('shadow', 116, 32, 58, 16, { s: 2 }, [shadowOval, big(4.2, { lump: 0 })]); add('shock', 100, 44, 50, 38, {}, [shockRing([44, 128, 236], C.white, [18, 40, 112]), o(2.2, .5)]);
  for (const n in TOY) add('toy.' + n, 68, 64, 34, 32, {}, [TOY[n], o(4.7, .4)]);
  for (const n in HAND) { const [l, r, u, d] = REACH_HAND[n] || [280, 280, 232, 320]; add('hand.' + n, (l + r) / 2, (u + d) / 2, l / 2, u / 2, { s: 2, ...handAt(HAND[n]) }, [hand(HAND[n]), big(12.6)]); }
  add('hand.arm', 60, 68, 30, 64, { s: 2 }, [armPiece, big(12.6)]);
  add('jar', 124, 164, 62, 156, {}, [jarGlass, o(2.6, .4)], [jarTrim, o(3.6, .6, { rot: [6, 0, 0] })]); add('jar.broken', 148, 88, 70, 80, {}, [jarBroken, o(2.6, .3)], [jarBits, o(3.6, .5)]);
  for (const n in MOMO) add('friend.wombat.' + n, 96, 128, 48, 120, {}, [pal(WOMBAT, MOMO[n]), o(9.3, .7)]);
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
const CASTS = { mushroom: [sumpCast, 'FRAMES_SUMP'], stoker: [boilerCast, 'FRAMES_BOILER'], washer: [laundryCast, 'FRAMES_LAUNDRY'], shark: [drainCast, 'FRAMES_DRAIN'], hand: [bathCast, 'FRAMES_BATH'] };      // by boss.kind; the wall's own way is older (wallSheets)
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
  const asked = wall ? wallNames() : [...wallNames().filter(n => !/^(monkey\.|dung$)/.test(n)), ...(CASTS[kind] ? words([CASTS[kind][1]]) : []), ...[stage.props && stage.props.lamp, stage.props && stage.props.spout, stage.foes && stage.foes.toss, ...Object.keys(stage.foes && stage.foes.mix || {}).map(n => n + '.0')].filter(n => n && !frames[n])];
  let blank = null; for (const n of new Set(asked)) if (!frames[n]) { warn1(n, 'is not in the call sheet'); if (!blank) { ({ O, size: [SW, SH] } = pages[0]); [ox, oy] = room(40, 40); blank = spr(n, 40, 40, 20, 36, [lump, px({ lump: .8, seed: 2.2 })]); } frames[n] = { ...blank }; }
  return { pages, frames };

  function room(w, h) { const on = Object.values(frames).filter(f => f.y < SHEET[1]); for (let y = 4; y + h <= SHEET[1] - 4; y += 4) for (let x = 4; x + w <= SHEET[0] - 4; x += 4) if (!on.some(f => x < f.x + f.w + 6 && f.x < x + w + 6 && y < f.y + f.h + 6 && f.y < y + h + 6)) return [x, y]; throw new Error('sprite sheet is too small'); }
  // any other stage: the things every boss room has, and the cast of its own, by shelf, tallest first, a new sheet when one is full
  function sheets() {
    const list = [['exit.shut', 208, 180, 104, 116, {}, [exitShut, k => px({ cell: 40, lump: 3, dent: 1.2, roof: k })]], ...Object.keys(TOSS).filter(n => n !== 'dung').map(n => [n, 64, 64, 32, 32, {}, [TOSS[n], px({ lump: n === 'suds' ? .3 : .8, seed: 4.4 })]]), ...Object.keys(FEAST).map(n => ['feast.' + n, 124, 124, 62, 62, {}, [FEAST[n], px({ lump: 1, seed: 4.4 })]]),
      ['pop.0', 80, 80, 40, 40, {}, [burst(false), px({ lump: .5 })]], ['pop.1', 80, 80, 40, 40, {}, [burst(true), px({ lump: .5 })]], ['kengo.tuft', 28, 40, 14, 34, {}, [curl, px({ s: PX * .9, lump: .3 })]], ...(CASTS[kind] ? CASTS[kind][0](px) : [])].sort((a, b) => b[2] - a[2]);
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
    The boiler's stoker.* carry fx, fy (the face), hx, hy (the blade of the shovel, or a hand when he has put it down), tx, ty, tw, th (the outer part of the tail: middle, width, height) and
    bw, bh (his body's box, standing on the anchor), the same way.
    opts.cache = false: bake afresh and keep nothing. icons: finished 64 x 64 pictures of the heart and the power-ups. opts.log: an array that collects timings, for the test page. */
async function bakeSprites(opts = {}) {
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

/* What everybody calls. The bake itself keeps its name and its text, because both are part of the key its sheets are kept under (version()): change a letter of bakeSprites and every
   stage is baked again. What only some frames need is done here, to what comes out. */
async function bakeAndSoften(opts) { const b = await bakeSprites(opts); soften(b.atlas, b.frames); return b; }
export { bakeAndSoften as bakeSprites };

// for live.js, which moves the same figures by the same numbers
export { C, Q, turn, along, Clay, POSES, MONKEY, monkey, curled };
