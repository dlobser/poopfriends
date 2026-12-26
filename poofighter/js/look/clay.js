// The clay oven. A picture is a list of sculptures (soft lumps, as signed distances), ray-marched once,
// straight on, and lit there and then: a soft key light from the upper left, hanging lamps, contact
// shading, shadows, thumb marks. What comes out is a canvas. Same recipe as Flushed's sprites.js, but the
// light is baked in, because nothing in here moves.
//
// Units are the game's (1600 x 900 to a screen). Inside a sculpture x is right, y is UP, z is toward us.
// Where a sculpture stands in the picture is given the way the game does it: y down.

export const C = {
  white: [244, 238, 224], bone: [233, 221, 198], oat: [213, 196, 168], ink: [47, 33, 43], teal: [40, 154, 156], tealD: [10, 82, 92], mint: [86, 200, 194],
  pink: [240, 34, 122], rose: [208, 124, 132], blush: [240, 178, 186], plum: [106, 42, 100], aub: [70, 30, 68], choc: [98, 54, 35], cocoa: [66, 34, 24], wal: [140, 86, 54],
  caramel: [186, 128, 86], gold: [250, 188, 52], orange: [236, 112, 44], red: [222, 42, 40], leaf: [70, 140, 74], lime: [168, 206, 70], lilac: [168, 128, 176], chrome: [150, 163, 172], iron: [104, 112, 122], paper: [246, 242, 232], void: [34, 17, 34],
};
/* mat: 0 clay with thumb marks. 3 smooth glaze. 4 lit glass. 5 neon, lit in its own colour. 7 the view through a hole in the wall */

const MAXN = 48;
const VS = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const BASE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
uniform float uScale;      // pixels per unit
vec3 pos(ivec2 i, float z){ return vec3((vec2(i)+.5)/uScale*.01,z); }
`;
const DEPTH = 'gl_FragDepth=clamp((8.-z)/16.,0.,1.);';

const TRACE = BASE + `
uniform int uN, uRow; uniform sampler2D tP;
#define LP(i,j) texelFetch(tP,ivec2((i)*6+(j),uRow),0)
uniform vec3 uA; uniform mat3 uR; uniform float uSc, uLump, uSeed, uSoft, uFront, uBack, uId, uCell;
layout(location=0) out vec4 oZ; layout(location=1) out vec4 oN; layout(location=2) out vec4 oC;
vec3 qrot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
float bez(vec3 p, vec3 B, vec3 K, out float t){
  vec3 a=B, b=K-2.*B, c=a*2., d=-p; float kk=1./dot(b,b), kx=kk*dot(a,b), ky=kk*(2.*dot(a,a)+dot(d,b))/3., kz=kk*dot(d,a);
  float P=ky-kx*kx, q=kx*(2.*kx*kx-3.*ky)+kz, h=q*q+4.*P*P*P;
  if(h>=0.){ h=sqrt(h); vec2 x=(vec2(h,-h)-q)*.5; vec2 u=sign(x)*pow(abs(x),vec2(1./3.)); t=clamp(u.x+u.y-kx,0.,1.); return length(d+(c+b*t)*t); }
  float z=sqrt(-P), v=acos(clamp(q/(P*z*2.),-1.,1.))/3., m=cos(v), n=sin(v)*1.7320508; vec2 s=clamp(vec2(m+m,-n-m)*z-kx,0.,1.);
  float d1=length(d+(c+b*s.x)*s.x), d2=length(d+(c+b*s.y)*s.y); t=d1<d2?s.x:s.y; return min(d1,d2); }
int gId;
float map(vec3 p){
  float d=1e3; gId=-1;
  for(int i=0;i<uN;i++){
    vec4 M=LP(i,5), K=LP(i,4); float lb=length(p-M.xyz)-M.w; bool cut=K.y>.5;
    if(lb>.35+K.x+(cut?0.:uSoft)){ if(!cut) d=min(d,lb); continue; }
    vec4 A=LP(i,0), Q=LP(i,1), S=LP(i,2); vec3 q=p-A.xyz; float e, t; int ty=int(A.w+.5);
    if(ty==2){ e=bez(q,S.xyz,Q.xyz,t); e-=mix(S.w,Q.w,t); }
    else if(ty==6){ t=clamp(dot(q,Q.xyz)/dot(Q.xyz,Q.xyz),0.,1.); e=length(q-Q.xyz*t)-mix(S.w,Q.w,t); }
    else { q=qrot(Q,q);
      if(ty==0){ float k0=length(q/S.xyz), k1=length(q/(S.xyz*S.xyz)); e=k0*(k0-1.)/max(k1,1e-4); }
      else if(ty==1){ vec3 w=abs(q)-S.xyz+S.w; e=length(max(w,0.))+min(max(w.x,max(w.y,w.z)),0.)-S.w; }
      else if(ty==3){ e=length(vec2(length(q.xy)-S.x,q.z*S.z))-S.y; }
      else if(ty==4){ vec2 w=vec2(length(q.xy)-S.x,abs(q.z)-S.y)+S.w; e=length(max(w,0.))+min(max(w.x,w.y),0.)-S.w; }
      else { float x=q.x*K.w, dr=(.5-.5*cos(x))*(.55+.45*sin(x*.37+K.z*7.)); q.y+=K.z*dr*smoothstep(S.y,-S.y,q.y);      // icing: a box whose lower edge hangs down in tongues
        vec3 w=abs(q)-S.xyz+S.w; e=(length(max(w,0.))+min(max(w.x,max(w.y,w.z)),0.)-S.w)*.72; }
    }
    float k=max(K.x,.0005);
    if(cut){ float g=max(k-abs(d+e),0.)/k, n=max(d,-e)+g*g*k*.25; if(-e>d-k*.25) gId=i; d=n; }
    else { e=max(e,lb); if(e<d) gId=i; float g=max(k-abs(d-e),0.)/k; d=min(d,e)-g*g*k*.25; }
  }
  if(d<.3) d-=uLump*(vn(p*1.7+uSeed)-.5+.5*(vn(p*4.3+uSeed*1.7)-.5)+.16*(vn(p*11.+uSeed)-.5));
  return d; }
void main(){
  vec3 rd, ro, p=vec3(0.), k=vec3(0.), n=vec3(0.); float t=0., tb=(uFront-uBack)/uSc, e=.006/min(uScale,2.), hit=.002/min(uScale,2.); int st=0, id=0;
  ro=uR*(vec3(gl_FragCoord.xy/uScale*.01,uFront)-uA)/uSc; rd=uR*vec3(0.,0.,-1.);
  { float t0=1e3, t1=-1.; for(int i=0;i<uN;i++){ if(LP(i,4).y>.5) continue; vec4 M=LP(i,5); vec3 q=M.xyz-ro; float b=dot(q,rd), r=M.w+LP(i,4).x, h=r*r-dot(q,q)+b*b; if(h<=0.) continue; h=sqrt(h); t0=min(t0,b-h); t1=max(t1,b+h); }   // where this ray can meet anything at all
    if(t1<0.) discard; t=max(0.,t0); tb=min(tb,t1); }
  for(int i=0;i<120;i++){
    float d=map(st==0?ro+rd*t:p+k*e);
    if(st==0){ if(d<hit){ p=ro+rd*t; id=gId; } else { t+=max(d*.85,hit); if(t>tb||i>=114) discard; continue; } }
    else n+=k*d;
    if(st==4) break;
    k=.5773*(2.*vec3(float(((st+3)>>1)&1),float((st>>1)&1),float(st&1))-1.); st++;
  }
  if(id<0) discard;
  vec4 c=LP(id,3); float z=(transpose(uR)*p*uSc+uA).z;
  oZ=vec4(z,uId,uSeed,uCell); oN=vec4(normalize(transpose(uR)*n),0.); oC=vec4(sqrt(c.rgb),c.w/8.); ${DEPTH} }`;

/* The back wall: bands of tiles, bricks or plain plaster, with holes in it. One sheet, so it is a height, not lumps. */
const WALL = BASE + `
uniform int uZn, uHn; uniform vec4 uZ[24]; uniform vec3 uCol[16]; uniform vec4 uHole[8]; uniform vec2 uSize; uniform sampler2D tFar;
layout(location=0) out vec4 oZ; layout(location=1) out vec4 oN; layout(location=2) out vec4 oC;
/* Z[k*4]: y0 y1 (up) tile w h.  +1: stagger gap radius z.  +2: bulge tilt seed first colour. colours: three for tiles, one for the grout */
float H(vec2 q, out vec3 col){
  col=vec3(.5); float h=0.;
  for(int k=0;k<uZn;k++){ vec4 a=uZ[k*4], b=uZ[k*4+1], c=uZ[k*4+2]; if(q.y<a.x||q.y>=a.y) continue;
    int ci=int(c.w+.5); vec2 g=(q-vec2(0.,a.x))/a.zw; float row=floor(g.y); g.x+=b.x*row; vec2 id=floor(g), f=(fract(g)-.5)*a.zw; vec3 r=h33(vec3(id+c.z,c.z+3.));
    f+=(vec2(vn(vec3(q*.05,c.z)),vn(vec3(q*.05,c.z+9.)))-.5)*b.y*.9;
    vec2 w=abs(f)-a.zw*.5+b.y*.5+b.z; float d=length(max(w,0.))+min(max(w.x,w.y),0.)-b.z;      // < 0 on the tile
    float s=clamp(-d/max(c.x,.01),0.,1.); h=b.w+c.x*(sqrt(1.-(1.-s)*(1.-s))-1.)+dot(f/a.zw,(r.xy-.5))*c.y*s;
    vec3 cc=r.z<.62?uCol[ci]:r.z<.88?uCol[ci+1]:uCol[ci+2]; cc*=.93+.14*r.x; col=mix(uCol[ci+3],cc,smoothstep(.6,-.6,d-.3)); }
  h+=(vn(vec3(q*.006,2.))-.5)*7.+(vn(vec3(q*.019,5.))-.5)*2.5;
  return h; }
void main(){
  vec2 q=gl_FragCoord.xy/uScale; vec3 c, _; float z=0.; int mat=0; vec3 n=vec3(0,0,1);
  for(int i=0;i<uHn;i++){ vec4 o=uHole[i*2]; float r=uHole[i*2+1].x; vec2 w=abs(q-o.xy)-o.zw+r; float d=length(max(w,0.))+min(max(w.x,w.y),0.)-r; if(d<0.){ vec3 t=texture(tFar,vec2(q.x,uSize.y-q.y)/uSize).rgb; oZ=vec4(-.9,1.,0.,1.); oN=vec4(0,0,1,0); oC=vec4(sqrt(pow(t,vec3(2.2))*mix(.55,1.,smoothstep(0.,34.,-d))),7./8.); z=-.9; ${DEPTH} return; } }
  float e=.6, h=H(q,c), hx=H(q+vec2(e,0),_)-H(q-vec2(e,0),_), hy=H(q+vec2(0,e),_)-H(q-vec2(0,e),_);
  n=normalize(vec3(-hx,-hy,2.*e)); z=h*.01;
  oZ=vec4(z,0.,3.7,.34); oN=vec4(n,0.); oC=vec4(sqrt(c),0.); ${DEPTH} }`;

/* what fingers leave behind: dents, a print here and there, drag marks, grain */
const HEIGHT = BASE + `
uniform sampler2D g0,g2; out vec4 o;
void main(){ ivec2 ip=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(g0,ip,0); o=vec4(0.); if(a.g<0.) return; if(texelFetch(g2,ip,0).a*8.>2.5) return;
  float sd=a.b, cell=a.a; vec3 p=pos(ip,a.r), g=p/cell+sd, i0=floor(g), f=fract(g); float h=0., b1=9.; vec3 bq=vec3(0.), br=vec3(0.);
  for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec3 c=vec3(x,y,z), r=h33(i0+c), q=c+r*.8+.1-f; float d2=dot(q,q); vec3 s=fract(r*7.31);
    h-=(s.x>.45?.085:.025)*s.y*pow(max(1.-d2*.826,0.),6.); if(d2<b1){ b1=d2; bq=q; br=s; } }
  { vec3 u=p/cell*2.1+sd*3.; h-=.045*vn(u)+.02*vn(u*2.3); }
  h*=cell*.8;
  float ridge=0.; if(br.z>.45){ vec3 q=bq*cell; q+=.03*sin(q.yzx*17.+br*9.); q*=mix(vec3(1.,1.55,1.),vec3(1.5,1.,1.),br.x); q.x+=.09; ridge=sin(length(q)*170.)*smoothstep(.22,.05,b1); }
  h+=ridge*.0015*smoothstep(.35,.6,vn(p*3.1+sd*3.));
  h+=.0036*vn(vec3(p.x*5.,p.y*46.+p.x*9.,p.z*5.)+sd)*smoothstep(.50,.75,vn(p*2.1+9.+sd));
  h+=.0044*vn(p*21.)+.0026*vn(p*47.)-.006*smoothstep(.84,.95,vn(p*15.+4.*sd));
  o=vec4(h); }`;

const LIT = BASE + `
uniform sampler2D g0,g1,g2,gH; uniform float uAo, uSprite; uniform int uLn; uniform vec4 uLp[8]; uniform vec3 uLc[8]; uniform vec3 uKey, uSky, uGround, uDir; out vec4 o;
float near(ivec2 ip, vec4 a, vec3 p, vec3 n, float R, float ph, ivec2 sz){ float s=0., px=100.*uScale, k=.2/R;
  for(int i=0;i<12;i++){ float f=(float(i)+.5)/12., an=ph+float(i)*2.4; ivec2 q=clamp(ip+ivec2(vec2(cos(an),sin(an))*f*R*px),ivec2(0),sz); vec4 t=texelFetch(g0,q,0); if(t.g<0.) continue;
    vec3 d=(pos(q,t.r)-p)*k; float l2=dot(d,d); s+=max(dot(d,n)-.006,0.)*max(1.-l2/.09,0.)/(l2+.004); }
  return s*.022; }
/* the picture itself is the height map the shadows are marched through */
float dark(vec3 p, vec3 L, float far, float ph, float soft, ivec2 sz){ float s=0.;
  for(int i=0;i<22;i++){ float u=(float(i)+ph)/22., t=far*u*u+.012; vec3 r=p+L*t; ivec2 q=ivec2(r.xy*100.*uScale); if(q.x<0||q.y<0||q.x>sz.x||q.y>sz.y) break; vec4 b=texelFetch(g0,q,0); if(b.g<0.) continue;
    if(texelFetch(g2,q,0).a*8.>3.5) continue; float over=b.r-r.z; if(over<1.5) s=max(s,smoothstep(.004,.02+t*soft,over)*(1.-.35*u)); }
  return s; }
void main(){
  ivec2 ip=ivec2(gl_FragCoord.xy), sz=textureSize(g0,0)-1; vec4 a=texelFetch(g0,ip,0); o=vec4(0.); if(a.g<0.) return;
  float z=a.r, sd=a.b; vec3 p=pos(ip,z), v=vec3(0,0,1); vec4 t2=texelFetch(g2,ip,0); vec3 n0=texelFetch(g1,ip,0).xyz, n=n0, al=t2.rgb*t2.rgb; float mat=floor(t2.a*8.+.5), cav=1.;
  if(mat>6.5){ o=vec4(pow(al,vec3(.4545)),1.); return; }
  if(mat>3.5&&mat<4.5){ float nv=max(n.z,0.); o=vec4(mix(vec3(1.,.80,.55),vec3(1.,.985,.94),smoothstep(.1,.85,nv)),1.); return; }
  if(mat>4.5&&mat<5.5){ float nv=max(n.z,0.); o=vec4(mix(pow(al,vec3(.4545))*.86,vec3(1.,.97,.95),.62*smoothstep(.72,1.,nv)),1.); return; }   // neon: its own colour, white in the middle
  if(mat<.5){ // clay: a little uneven in colour, and the marks bend the light
    al*=.88+.24*vn(p*2.3+sd*2.); al=mix(al,al*al*1.15+al*.12,.35*smoothstep(.55,.8,vn(vec3(p.x*3.,p.y*8.,p.z*3.)+sd*5.)));
    float h=texelFetch(gH,ip,0).r; vec3 S[2]; float dh[2];
    for(int i=0;i<2;i++){ ivec2 e=i==0?ivec2(1,0):ivec2(0,1), i1=min(ip+e,sz), i2=max(ip-e,ivec2(0)); vec4 q1=texelFetch(g0,i1,0), q2=texelFetch(g0,i2,0); bool k1=q1.g==a.g&&abs(q1.r-z)<.12, k2=q2.g==a.g&&abs(q2.r-z)<.12;
      S[i]=(k1?pos(i1,q1.r):p)-(k2?pos(i2,q2.r):p); dh[i]=(k1?texelFetch(gH,i1,0).r:h)-(k2?texelFetch(gH,i2,0).r:h); }
    vec3 R1=cross(S[1],n0), R2=cross(n0,S[0]); float de=dot(S[0],R1); vec3 g=sign(de)*(dh[0]*R1+dh[1]*R2); g*=min(1.,abs(de)*1.3/max(length(g),1e-9)); if(abs(de)>1e-9) n=normalize(abs(de)*n0-g);
    if(dot(n,v)<.02) n=normalize(n+v*(.02-dot(n,v)));
    cav=0.; for(int i=0;i<6;i++){ float an=float(i)*1.0472; ivec2 q=clamp(ip+ivec2(vec2(cos(an),sin(an))*4.*uScale),ivec2(0),sz); cav+=(texelFetch(g0,q,0).g==a.g?texelFetch(gH,q,0).r:h)-h; } cav=clamp(1.-cav*9.,.72,1.10); }
  float ph=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))), ao=near(ip,a,p,n0,uAo,ph*6.28,sz)+.6*near(ip,a,p,n0,uAo*3.2,ph*6.28+1.,sz); ao=clamp(1.-ao,.2,1.);
  float mx=max(al.r,max(al.g,al.b)); vec3 aoC=mix(vec3(ao),pow(vec3(ao),1.-.5*al/(mx+.02)),.8);
  bool glaze=mat>2.5; vec3 L=normalize(uDir), e, sp=vec3(0.);
  float nl=dot(n,L), sh=1.-dark(p,L,1.9,ph,.34,sz)*mix(1.,.55,uSprite); vec3 wrap=clamp((vec3(nl)+vec3(.20,.12,.10))/vec3(1.16),0.,1.);
  e=uKey*wrap*mix(vec3(.10,.085,.10),vec3(1.),sh)+mix(uGround,uSky,.5+.5*n.y)*(.55+.45*n.z)*aoC;
  vec3 hv=normalize(L+v); float nh=max(dot(n,hv),0.); sp+=uKey*sh*(glaze?.42*pow(nh,90.)+.07*pow(nh,14.):.035*pow(nh,12.));
  for(int i=0;i<uLn;i++){ vec3 d=uLp[i].xyz-p; float r=length(d); d/=r; float fall=1./(1.+r*r/(uLp[i].w*uLp[i].w)); fall*=smoothstep(-.25,.42,d.y+.12)*.93+.07;      // the shade sends it down
    float s=1.-dark(p,d,min(r*.9,1.9),ph,.5,sz)*.85; vec3 li=uLc[i]*fall*s; e+=li*max(dot(n,d)*.8+.2,0.)*mix(vec3(1.),aoC,.6); float q=max(dot(n,normalize(d+v)),0.); sp+=li*(glaze?.30*pow(q,60.):.03*pow(q,12.)); }
  if(glaze){ vec3 R=reflect(-v,n); sp+=vec3(.9,.94,1.)*(.10*smoothstep(.1,.9,R.y)*(1.-n.z)+.05*pow(1.-n.z,3.))*ao; }
  vec3 c=al*e*mix(1.,cav,.8)*mix(vec3(1.),aoC,.45)+sp; c=1.-exp(-1.35*c); o=vec4(pow(clamp(c,0.,1.),vec3(.4545)),1.); }`;
const DOWN = BASE + `uniform sampler2D tC; uniform int uSS; out vec4 o; void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*uSS; vec4 s=vec4(0.); for(int y=0;y<uSS;y++) for(int x=0;x<uSS;x++) s+=texelFetch(tC,b+ivec2(x,y),0); o=s/float(uSS*uSS); }`;

/* ------------------------------------------------------------------ modelling */
const lin = (c) => c.map((v) => Math.pow(v / 255, 2.2));
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
function turn(r) { // Rz*Ry*Rx in degrees, row by row
  const [x, y, z] = (r || [0, 0, 0]).map((v) => v * Math.PI / 180), s = Math.sin, k = Math.cos;
  return [k(z) * k(y), k(z) * s(y) * s(x) - s(z) * k(x), k(z) * s(y) * k(x) + s(z) * s(x), s(z) * k(y), s(z) * s(y) * s(x) + k(z) * k(x), s(z) * s(y) * k(x) - k(z) * s(x), -s(y), k(y) * s(x), k(y) * k(x)];
}
function quat(r) { // the inverse of that
  if (!r) return [0, 0, 0, 1];
  const [x, y, z] = r.map((v) => v * Math.PI / 360);
  const q = qmul(qmul([0, 0, Math.sin(z), Math.cos(z)], [0, Math.sin(y), 0, Math.cos(y)]), [Math.sin(x), 0, 0, Math.cos(x)]);
  return [-q[0], -q[1], -q[2], q[3]];
}
/** A lump of clay to build with. Every call adds one lump and returns the sculpture.
    o: { k: how far it melts into the rest, cut: carve it out instead, mat, rot: [x, y, z] degrees } */
export function Clay() {
  const L = []; let F = null;
  const mv = (v) => [0, 1, 2].map((i) => F.s * (F.R[i * 3] * v[0] + F.R[i * 3 + 1] * v[1] + F.R[i * 3 + 2] * v[2]));
  const add = (ty, c, q, s, col, o = {}, bc, br) => {
    const cl = lin(col); let kk = o.k || 0;
    if (F) {
      const pl = (v) => mv(v).map((u, i) => u + F.p[i]), f = F.s; c = pl(c); bc = pl(bc); br *= f; kk *= f;
      if (ty === 2 || ty === 6) { q = [...mv(q), q[3] * f]; s = [...mv(s), s[3] * f]; } else { q = qmul(q, F.q); s = ty === 3 ? [s[0] * f, s[1] * f, s[2], 0] : s.map((v) => v * f); }
    }
    L.push(c[0] / 100, c[1] / 100, c[2] / 100, ty, ...q, ...s, cl[0], cl[1], cl[2], o.mat || 0, kk / 100, o.cut ? 1 : 0, (o.drip || 0) / 100, (o.wave || 0) * 100, bc[0] / 100, bc[1] / 100, bc[2] / 100, br / 100 + 0.06);
  };
  const S = (a, r) => [a[0] / 100, a[1] / 100, a[2] / 100, (r || 0) / 100];
  const k = {
    L,
    /** model the next lumps in a frame of their own: at p, turned, scaled. on() with nothing goes back. */
    on: (p, rot, s) => { F = p ? { p, R: turn(rot), q: quat(rot), s: s || 1 } : null; return k; },
    ball: (c, r, col, o) => { const s = Array.isArray(r) ? r : [r, r, r]; add(0, c, quat(o && o.rot), S(s), col, o, c, Math.max(...s)); return k; },
    box: (c, s, r, col, o) => { add(1, c, quat(o && o.rot), S(s, r), col, o, c, Math.hypot(...s)); return k; },
    ring: (c, R, r, col, o) => { add(3, c, quat(o && o.rot), [R / 100, r / 100, (o && o.sq) || 1, 0], col, o, c, R + r); return k; },
    disc: (c, R, h, r, col, o) => { add(4, c, quat(o && o.rot), [R / 100, h / 100, 0, r / 100], col, o, c, Math.hypot(R, h)); return k; },
    /** a box of icing: `drip` units of tongues hang from its lower edge, one every `every` units */
    ice: (c, s, r, col, drip, every, o) => { add(7, c, [0, 0, 0, 1], S(s, r), col, { ...o, drip, wave: 2 * Math.PI / every }, c, Math.hypot(s[0], s[1] + drip, s[2])); return k; },
    coil: (a, b, c, r0, r1, col, o) => {
      const d = (i) => [i[0] - a[0], i[1] - a[1], i[2] - a[2]], B = d(b), K = d(c), bend = Math.hypot(K[0] - 2 * B[0], K[1] - 2 * B[1], K[2] - 2 * B[2]);
      const m = [0, 1, 2].map((i) => (Math.min(a[i], b[i], c[i]) + Math.max(a[i], b[i], c[i])) / 2), R = Math.max(...[a, b, c].map((p) => Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]))) + Math.max(r0, r1);
      add(bend < Math.hypot(...K) * 0.04 ? 6 : 2, a, [...K.map((v) => v / 100), r1 / 100], S(B, r0), col, o, m, R); return k;
    },
    rod: (a, c, r0, r1, col, o) => k.coil(a, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], c, r0, r1, col, o),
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

/* ------------------------------------------------------------------ the oven */
let oven = null;
/** The one shared oven. `.ok` false: no WebGL2 or no float targets. `.ready`: a promise of true (warm) or false (never will be). `.warm`: usable right now. */
export function getOven() { return oven || (oven = createOven()); }

function createOven() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 4;
  const me = { ok: false, warm: false, ms: 0, n: 0, ready: Promise.resolve(false), bake() { return null; } };
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('flat')) return me;   // ?flat: the old flat drawings, here too
  let gl = null;
  try { gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); } catch (e) { /* none */ }
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return me;
  me.ok = true;
  cv.addEventListener('webglcontextlost', () => { me.ok = me.warm = false; });
  const born = performance.now(), par = gl.getExtension('KHR_parallel_shader_compile'), Pr = {};
  const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, vs = mk(gl.VERTEX_SHADER, VS);
  for (const [n, src] of Object.entries({ TRACE, WALL, HEIGHT, LIT, DOWN })) { const p = gl.createProgram(), f = mk(gl.FRAGMENT_SHADER, src); gl.attachShader(p, vs); gl.attachShader(p, f); gl.linkProgram(p); Pr[n] = { p, f, u: {} }; }
  gl.bindVertexArray(gl.createVertexArray());
  const rest = () => new Promise((r) => setTimeout(r, 12));

  me.ready = (async () => {
    try {
      if (par) for (const n in Pr) while (me.ok && !gl.getProgramParameter(Pr[n].p, par.COMPLETION_STATUS_KHR)) await rest();
      else await rest();
      for (const n in Pr) if (!gl.getProgramParameter(Pr[n].p, gl.LINK_STATUS)) throw new Error(`clay shader ${n}: ${gl.getShaderInfoLog(Pr[n].f) || gl.getProgramInfoLog(Pr[n].p)}`);
      me.ms = performance.now() - born; me.warm = me.ok;
    } catch (err) { console.warn('[look]', err); me.ok = me.warm = false; }
    return me.warm;
  })();

  const loc = (P, k) => (k in P.u ? P.u[k] : (P.u[k] = gl.getUniformLocation(P.p, k)));
  const texture = (f, w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
  const fbo = (...ts) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((t, i) => gl.COLOR_ATTACHMENT0 + i)); return f; };
  const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

  /** scene: { w, h: units; px: pixels per unit; ss: samples a pixel each way; objs: [{ build(k), at: [x, y, z], rot, s, seed, cell, lump }];
      wall: { zones, colors, holes }, far: canvas behind the holes; key, sky, ground: light; lamps: [{ at, color, reach }]; ao }
      -> the oven's own canvas: copy it before the next bake. */
  let hold = null;
  me.bake = (sc) => {
    if (hold) { hold.copy = copyOf(hold.cv); hold = null; }
    if (!me.warm) return null; me.n++;
    const T0 = performance.now(), log = (n) => { if (me.trace) { gl.finish(); me.trace.push(n + ' ' + Math.round(performance.now() - T0)); } };
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE), W = Math.round(sc.w * sc.px), HH = Math.round(sc.h * sc.px), made = [], fbs = [];
    let ss = sc.ss || 2; while (ss > 1 && Math.max(W, HH) * ss > max) ss--;
    const w = W * ss, h = HH * ss, scale = w / sc.w;
    const T = (f, a, b) => { const t = texture(f, a, b); made.push(t); return t; }, B = (...t) => { const f = fbo(...t); fbs.push(f); return f; };
    const use = (n, tex) => { const P = Pr[n]; gl.useProgram(P.p); let i = 0; for (const k in tex) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[k]); gl.uniform1i(loc(P, k), i++); } gl.activeTexture(gl.TEXTURE7); gl.uniform1f(loc(P, 'uScale'), scale); return P; };
    const g0 = T(gl.RGBA32F, w, h), g1 = T(gl.RGBA16F, w, h), g2 = T(gl.RGBA8, w, h), gH = T(gl.R32F, w, h), lit = T(gl.RGBA8, w, h);
    const shot = B(g0, g1, g2), rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);

    // cut every sculpture into tiles that only know the lumps near them
    const work = [];
    (sc.objs || []).forEach((ob, oi) => {
      const k = Clay(); ob.build(k); const n = k.L.length / 24; if (!n) return;
      const o = { L: k.L, at: [ob.at[0] / 100, (sc.h - ob.at[1]) / 100, (ob.at[2] || 0) / 100], R: turn(ob.rot), s: ob.s || 1, seed: ob.seed ?? (oi * 1.37) % 19 + 0.5, cell: (ob.cell || 30) / 100, lump: (ob.lump ?? 1.6) / 100, id: oi + 2 };
      const G = []; for (let i = 0; i < n; i++) { const b = i * 24, q = [0, 1, 2].map((j) => o.L[b + 20 + j] * o.s), r = o.L[b + 23] * o.s, c = [0, 1, 2].map((j) => o.at[j] + o.R[j * 3] * q[0] + o.R[j * 3 + 1] * q[1] + o.R[j * 3 + 2] * q[2]), m = (r + o.L[b + 16] * o.s * 0.4) * 104 + 2; G.push({ c, r, cut: o.L[b + 17] > 0.5, x0: c[0] * 100 - m, y0: c[1] * 100 - m, x1: c[0] * 100 + m, y1: c[1] * 100 + m }); }
      const body = G.filter((l) => !l.cut), lo = (q) => Math.max(0, Math.min(...body.map((l) => l[q]))), hi = (q, m) => Math.min(m, Math.max(...body.map((l) => l[q])));
      const go = (x0, y0, x1, y1) => {
        if (x1 <= x0 || y1 <= y0) return; const idx = []; G.forEach((l, i) => { if (l.x1 > x0 && l.x0 < x1 && l.y1 > y0 && l.y0 < y1) idx.push(i); });
        const dx = x1 - x0, dy = y1 - y0, big = Math.max(dx, dy);
        if ((big > 64 && idx.length > 3) || (idx.length > MAXN && big > 16)) { if (dx > dy) { const c = (x0 + x1) / 2; go(x0, y0, c, y1); go(c, y0, x1, y1); } else { const c = (y0 + y1) / 2; go(x0, y0, x1, c); go(x0, c, x1, y1); } return; }
        const list = idx.slice(0, MAXN), firm = list.filter((i) => !G[i].cut); if (!firm.length) return; const X = Math.floor(x0 * scale), Y = Math.floor(y0 * scale);
        work.push({ o, idx: list, soft: Math.max(...firm.map((i) => o.L[i * 24 + 16])), f: Math.max(...firm.map((i) => G[i].c[2] + G[i].r)), b: Math.min(...firm.map((i) => G[i].c[2] - G[i].r)), sc: [X, Y, Math.ceil(x1 * scale) - X, Math.ceil(y1 * scale) - Y] });
      };
      go(lo('x0'), lo('y0'), hi('x1', sc.w), hi('y1', sc.h));
    });
    if (me.trace) me.trace.push('models ' + Math.round(performance.now() - T0) + ' tiles ' + work.length);
    const rows = new Float32Array(MAXN * 24 * Math.max(1, work.length)); work.forEach((p, r) => p.idx.forEach((i, j) => { const L = p.o.L, a = i * 24, b = (r * MAXN + j) * 24; for (let q = 0; q < 24; q++) rows[b + q] = L[a + q]; }));
    const tP = T(gl.RGBA32F, MAXN * 6, Math.max(1, work.length)); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAXN * 6, Math.max(1, work.length), gl.RGBA, gl.FLOAT, rows);

    gl.bindFramebuffer(gl.FRAMEBUFFER, shot); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    gl.clearBufferfv(gl.COLOR, 0, [0, -1, 0, 1]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 1, 0]); gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true);
    if (sc.wall) {
      const { zones, colors, holes = [] } = sc.wall, tF = gl.createTexture(); made.push(tF); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tF);
      if (sc.far) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sc.far); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([40, 60, 70, 255]));
      for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
      const P = use('WALL', { tFar: tF }), Z = new Float32Array(96), HO = new Float32Array(32), K = new Float32Array(48);
      zones.slice(0, 6).forEach((q, i) => Z.set([sc.h - q.y1, sc.h - q.y0, q.tw, q.th, q.stagger || 0, q.gap ?? 5, q.r ?? 8, q.z || 0, q.bulge ?? 7, q.tilt ?? 5, i * 3.1 + 1, q.col || 0, 0, 0, 0, 0], i * 16));
      holes.slice(0, 4).forEach((q, i) => HO.set([q.x, sc.h - q.y, q.w / 2, q.h / 2, q.r, 0, 0, 0], i * 8)); colors.slice(0, 16).forEach((q, i) => K.set(lin(q), i * 3));
      gl.uniform1i(loc(P, 'uZn'), Math.min(6, zones.length)); gl.uniform1i(loc(P, 'uHn'), Math.min(4, holes.length)); gl.uniform4fv(loc(P, 'uZ[0]'), Z); gl.uniform4fv(loc(P, 'uHole[0]'), HO); gl.uniform3fv(loc(P, 'uCol[0]'), K); gl.uniform2f(loc(P, 'uSize'), sc.w, sc.h); tri();
    }
    let P = use('TRACE', { tP }), last = null; gl.enable(gl.SCISSOR_TEST);
    work.forEach((p, i) => {
      const o = p.o, u = (q) => loc(P, q);
      if (last !== o) { last = o; gl.uniform3fv(u('uA'), o.at); gl.uniformMatrix3fv(u('uR'), false, o.R); gl.uniform1f(u('uSc'), o.s); gl.uniform1f(u('uSeed'), o.seed); gl.uniform1f(u('uLump'), o.lump); gl.uniform1f(u('uId'), o.id); gl.uniform1f(u('uCell'), o.cell); }
      gl.scissor(...p.sc); gl.uniform1i(u('uRow'), i); gl.uniform1i(u('uN'), p.idx.length); gl.uniform1f(u('uSoft'), p.soft); gl.uniform1f(u('uFront'), p.f + 0.1); gl.uniform1f(u('uBack'), p.b - 0.1); tri();
    });
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); log('march');
    use('HEIGHT', { g0, g2 }); gl.bindFramebuffer(gl.FRAMEBUFFER, B(gH)); tri(); log('marks');

    P = use('LIT', { g0, g1, g2, gH }); const lamps = (sc.lamps || []).slice(0, 8), Lp = new Float32Array(32), Lc = new Float32Array(24);
    lamps.forEach((q, i) => { Lp.set([q.at[0] / 100, (sc.h - q.at[1]) / 100, q.at[2] / 100, (q.reach || 200) / 100], i * 4); Lc.set(q.color, i * 3); });
    gl.uniform1i(loc(P, 'uLn'), lamps.length); gl.uniform4fv(loc(P, 'uLp[0]'), Lp); gl.uniform3fv(loc(P, 'uLc[0]'), Lc); gl.uniform1f(loc(P, 'uAo'), (sc.ao || 14) / 100); gl.uniform1f(loc(P, 'uSprite'), sc.wall ? 0 : 1);
    gl.uniform3fv(loc(P, 'uKey'), sc.key || [2.0, 1.8, 1.55]); gl.uniform3fv(loc(P, 'uSky'), sc.sky || [0.42, 0.42, 0.50]); gl.uniform3fv(loc(P, 'uGround'), sc.ground || [0.34, 0.27, 0.26]); gl.uniform3fv(loc(P, 'uDir'), sc.dir || [-0.52, 0.62, 0.68]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, B(lit)); tri(); log('light');
    cv.width = W; cv.height = HH; P = use('DOWN', { tC: lit }); gl.uniform1i(loc(P, 'uSS'), ss); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, HH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); tri();
    for (const f of fbs) gl.deleteFramebuffer(f); for (const t of made) gl.deleteTexture(t); gl.deleteRenderbuffer(rb);
    const err = gl.getError(); if (err) { console.warn('[look] gl error', err); if (!gl.isContextLost()) return null; me.ok = me.warm = false; return null; }
    return cv;
  };
  /** wait for the card without holding up the page, so the next copy of the canvas does not stall */
  me.settle = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; i < 400 && me.ok; i++) { await rest(); const s = gl.clientWaitSync(f, 0, 0); if (s !== gl.TIMEOUT_EXPIRED) break; } gl.deleteSync(f); };
  /** Bakes with fn() (which calls bake) and hands over a copy, without making the page wait for the card. null if it cannot. */
  // if somebody else needs the oven before the picture has been fetched, it is taken out first (see bake), not baked again
  me.take = async (fn) => { const cv = fn(); if (!cv) return null; const h = hold = { cv, copy: null }; await me.settle(); if (!me.warm) return h.copy; if (hold === h) hold = null; return h.copy || copyOf(cv); };
  return me;
}
/** A copy of what the oven just baked. */
export function copyOf(cv) { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); return c; }
