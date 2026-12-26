// The live renderer: flattened clay relief lit by 2D bounced light. See CONTRACT.md for the shapes used here.
//
// One frame:
//   clay     bitten cells -> smooth fat clay, merged with the fixed set. Cached: only the changed rectangle is redrawn.
//   chunks   loose lumps summed as soft kernels into a field, so they fuse with each other and with the clay.
//   surface  (full size) colour + cover, normal + height of everything in the play layer; sprites on top.
//   coarse   the same surface at 320x180 -> signed distance to the nearest edge (jump flood).
//   sight    how much of each light every coarse pixel can see, marched through the distance field.
//   glow     light leaving each coarse pixel: colour x (direct light + last frame's bounce).
//   cascades radiance cascades carry that glow through the picture plane: coloured bounce and ambient occlusion.
//   shade    (full size, to the screen) the relief against all of that, wall behind, foreground, tone. Then the HUD.
// Every texture has world y pointing down (row 0 = top); only the passes that write to the screen flip.
import { W, H, GW, GH, CELL, GUT, MATERIALS } from './consts.js';

// ---------------------------------------------------------------- numbers to retune when the art changes
const ART = {
  // baked pieces (set, wall, sprites)
  BAKED_NORMAL: 1.0,        // strength of the baked normals (1 = as baked)
  SHEEN: 0.10,              // broad clay highlight
  SHEEN_POWER: 18,          // its tightness
  WALL_NORMAL: 1.0,
  // live clay (the edible mound)
  CLAY_HEIGHT: 31,          // px, thickness of the mound in the middle
  LUMPS: 2.6,               // px, slow lumps and thumb dents
  FINE: 0.34,               // px, small roughness
  PRINTS: 0.20,             // px, depth of fingerprint ridges
  TUNNEL_BACK: 0.85,        // how strongly the pink back of the mound shows inside tunnels (0 = bare wall)
  // light
  EXPOSURE: 1.0,
  LIGHT_GAIN: 2.15,          // all lights
  LIGHT_REACH: 235,         // px, where a light has fallen to half
  LIGHT_Z: 52,              // px in front of the back plane
  LIGHT_LIFT: 0.42,         // lights lean toward the viewer with distance, so flat faces are not lost
  FACE_FLOOR: 0.40,         // light that still reaches a front face when it is behind a lot of matter
  FACE_DEPTH: 120,          // px of matter that takes most of it
  BOUNCE: 2.5,              // strength of bounced light when shading
  BOUNCE_COLOUR: 1.12,      // saturation of what matter sends back (1 = physical)
  AMBIENT_FACE: 0.55,       // part of bake.ambient that comes from the viewer's side and is never blocked
  WALL_GAP: 9,              // px between the wall and the play layer (shadow offset)
  WALL_DIM: 0.60,           // the wall sits back a little
  THIN_GLOW: 0.9,           // light through thin clay edges
};

const QUALITY = [ // scale: size of the surface and shading passes; sight: size of the shadow field; probe: spacing of light probes in px; levels: number of cascades
  { scale: 0.75, sight: 1, probe: 16, levels: 3, contact: 0, chunk: 2 },
  { scale: 1, sight: 1, probe: 8, levels: 4, contact: 6, chunk: 2 },
  { scale: 1, sight: 2, probe: 4, levels: 5, contact: 12, chunk: 1 },
];
const MAXL = 4;        // lights with their own exact shadows; any further ones are added to the bounce field as glowing discs
const MAXS = 256;      // sprites
const RELIEF = 40;     // px of height at 1.0

const f = v => { const s = String(v); return /[.e]/.test(s) ? s : s + '.'; };
const v3 = a => `vec3(${a.map(f).join(',')})`;

// ---------------------------------------------------------------- shaders
const head = half => `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
#define HALF ${half ? 1 : 0}
#define tx(s,u) textureLod(s,u,0.)
const vec2 WH=vec2(${W}.,${H}.);
${Object.entries(ART).map(([k, v]) => `const float ${k}=${f(v)};`).join('\n')}
vec3 lin(vec3 c){ return c*(c*(c*.3053+.6822)+.0125); }
#if HALF
vec4 encR(vec3 c,float a){ return vec4(c,a); }
vec3 decR(vec3 c){ return c; }
float encD(float d){ return d; }
float decD(float d){ return d; }
#else
vec4 encR(vec3 c,float a){ return vec4(sqrt(clamp(c*.25,0.,1.)),a); }
vec3 decR(vec3 c){ return c*c*4.; }
float encD(float d){ return clamp(d/256.+.5,0.,1.); }
float decD(float d){ return (d-.5)*256.; }
#endif
`;
const NOISE = `
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),u=p-i; u=u*u*u*(u*(u*6.-15.)+10.); return mix(mix(h12(i),h12(i+vec2(1,0)),u.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),u.x),u.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+17.; a*=.5; } return s/.9375; }
`;
// smooth (cubic B-spline) lookup from four linear ones
const BACKCOL = `vec3 backCol(){ return lin(${v3([.50,.17,.36])})*TUNNEL_BACK; }
`;
const SPLINE = `
vec4 spline(sampler2D s,vec2 uv,vec2 size){
  vec2 p=uv*size-.5,i=floor(p),u=p-i,w0=(1.-u)*(1.-u)*(1.-u)/6.,w1=(4.-6.*u*u+3.*u*u*u)/6.,w3=u*u*u/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3;
  vec2 a=(i-.5+w1/g0)/size,b=(i+1.5+w3/g1)/size;
  return (tx(s,a)*g0.x+tx(s,vec2(b.x,a.y))*g1.x)*g0.y+(tx(s,vec2(a.x,b.y))*g0.x+tx(s,b)*g1.x)*g1.y; }
`;
const LIGHTS = `
uniform vec4 uL[${MAXL}];   // x y radius power
uniform vec3 uLc[${MAXL}];
uniform int uLn;
float fall(float d){ return LIGHT_GAIN/(1.+d*d/(LIGHT_REACH*LIGHT_REACH)); }
`;
const FULL_VS = `void main(){ gl_Position=vec4(float((gl_VertexID<<1)&2)*2.-1.,float(gl_VertexID&2)*2.-1.,0.,1.); }`;

// --- clay
const CLAY_FIELD = `uniform sampler2D uGrid; out vec4 o; ${SPLINE}
void main(){ vec2 uv=gl_FragCoord.xy/vec2(${W / 2}.,${H / 2}.),g=vec2(${GW}.,${GH}.); o=vec4(0.); // a little wider than one cell, or the cells show as teeth along the edge
  for(int i=0;i<4;i++){ vec2 q=vec2(i&1,i>>1)*2.-1.; o+=.25*spline(uGrid,uv+vec2(q.x*.9+q.y*.45,q.y*.9-q.x*.45)/g,g); } o.a=o.r+o.g; }`;
// a: total clay, blurred wide; the rest passes through
const CLAY_BLUR = `uniform sampler2D uT; uniform vec2 uD; out vec4 o;
void main(){ vec2 px=1./vec2(${W / 2}.,${H / 2}.),uv=gl_FragCoord.xy*px; o=tx(uT,uv); float s=o.a,w=1.;
  for(int i=1;i<9;i++){ float x=float(i)*1.5,k=exp(-x*x/36.); s+=k*(tx(uT,uv+uD*px*x).a+tx(uT,uv-uD*px*x).a); w+=2.*k; } o.a=s/w; }`;
const CLAY_HEIGHT = `uniform sampler2D uF,uB; out vec4 o; ${NOISE}${SPLINE}
float prof(float t){ t=1.-clamp(t,0.,1.); return sqrt(1.-t*t); }
void main(){
  vec2 p=gl_FragCoord.xy,uv=p/WH,sz=vec2(${W / 2}.,${H / 2}.); vec4 F=spline(uF,uv,sz); float b=spline(uB,uv,sz).a;
  float cut=clamp(F.b*1.25/max(F.a,.25),0.,1.),n1=fbm(p*.021),n2=fbm(p*.075+40.);
  float e=F.a-.5+(n2-.5)*.22*(1.-cut*.6);                         // hand-made outline
  float in1=e*2.2,in2=(b-.44)*1.9;
  // rounded shoulders where it is old, a crisper bevel with a squeezed-up lip where it was cut
  float body=mix(.30*prof(in1)+.70*prof(in2),.62*prof(in1*1.25)+.38*prof(in2),cut);
  float h=CLAY_HEIGHT*body;
  h+=cut*2.6*smoothstep(.1,.5,in1)*smoothstep(.62,.2,in2);
  h+=cut*sin(atan(dFdy(b),dFdx(b))*14.+n1*18.)*.5*smoothstep(.65,.1,in2);
  // lumps, thumb dents, roughness
  float inner=smoothstep(.0,.5,in1);
  h+=((n1-.5)*2.*LUMPS+(n2-.5)*2.*FINE*1.6+(vn(p*.38)-.5)*FINE)*inner;
  vec2 c=floor(p/74.); float dent=0.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=c+vec2(x,y); float k=h12(g+3.7); if(k<.5)continue;
    vec2 q=p-(g+.2+.6*vec2(h12(g+11.),h12(g+23.)))*74.; float a=k*40.; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; float r=length(q*vec2(1.,1.5))/(15.+13.*h12(g+5.)); dent+=smoothstep(1.,.35,r)-.45*smoothstep(.35,.0,abs(r-1.12)); }
  h-=dent*LUMPS*.75*inner*(1.-cut);
  // fingerprints: whorled ridges in patches
  float patchy=smoothstep(.52,.66,vn(p*.017+90.))*(1.-cut)*inner; vec2 w=p+vec2(fbm(p*.012+7.),fbm(p*.012+70.))*150.;
  h+=patchy*PRINTS*sin(length(fract(w/210.)*210.-105.)*1.75);
  o=vec4(h,smoothstep(-.035,.035,e),cut,in2+floor(clamp(F.g/max(F.a,.01),0.,1.)*7.9)*4.);
#if !HALF
  o=vec4(h/${RELIEF}.,o.g,cut,clamp(in2,0.,1.));
#endif
}`;
// what shows at the back of a tunnel: where there was clay at the start and there is still clay around it
const BACK = `uniform sampler2D uGrid,uWas; out vec4 o;
void main(){ vec2 uv=gl_FragCoord.xy/vec2(${GW}.,${GH}.); float s=0.,z=0.; for(int i=0;i<28;i++){ float r=sqrt((float(i)+.5)/28.)*58.,a=float(i)*2.39996; vec2 u=uv+vec2(cos(a),sin(a))*r/WH; s+=min(dot(tx(uGrid,u).rg,vec2(1.)),1.); z+=tx(uWas,uv+vec2(cos(a),sin(a))*r*.24/WH).r; }
  o=vec4(smoothstep(.12,.34,s/28.)*smoothstep(.45,1.,z/28.),0.,0.,1.); }`;
const SKIN = MATERIALS.map(m => m && m.skin), FL = MATERIALS.map(m => m && m.flesh), FL2 = MATERIALS.map(m => m && m.flesh2);
const CLAY_FINAL = `uniform sampler2D uHt,uSetA,uSetR,uF; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; ${NOISE}
#if HALF
#define HU 1.
#else
#define HU ${RELIEF}.
#endif
void main(){
  ivec2 i=ivec2(gl_FragCoord.xy),m=ivec2(${W - 1},${H - 1}); vec2 p=gl_FragCoord.xy; vec4 c=texelFetch(uHt,i,0);
  float gx=texelFetch(uHt,min(i+ivec2(1,0),m),0).r-texelFetch(uHt,max(i-ivec2(1,0),ivec2(0)),0).r,gy=texelFetch(uHt,min(i+ivec2(0,1),m),0).r-texelFetch(uHt,max(i-ivec2(0,1),ivec2(0)),0).r;
  vec2 g=vec2(gx,gy)*.5*HU; g/=1.+length(g)*.25; vec3 N=normalize(vec3(-g,1.));
  vec4 F=tx(uF,p/WH); float poo=clamp(F.g/max(F.a,.01),0.,1.);
#if HALF
  float in2=c.a-floor(floor(c.a+.5)/4.)*4.; if(in2>2.)in2-=4.;
#else
  float in2=c.a;
#endif
  float n=fbm(p*.05+9.),fine=vn(p*.6)*.5+vn(p*.27)*.5;
  vec3 skin=mix(${v3(SKIN[1])},${v3(SKIN[2])},poo),fl=mix(${v3(FL[1])},${v3(FL[2])},poo),fl2=mix(${v3(FL2[1])},${v3(FL2[2])},poo);
  skin*=.98+.46*n; skin=mix(skin,skin*vec3(1.35,1.0,1.18),smoothstep(.55,.8,vn(p*.02+50.))*.6);
  // the cut: pale rim, then a wavering pink vein, then skin
  float wob=(vn(p*.13)-.5)*.16+(vn(p*.4)-.5)*.06,d=in2+wob,cut=smoothstep(.16,.36,c.b+wob*.4);
  float vein=smoothstep(.34,.40,d)*smoothstep(.70,.60,d);
  vec3 cc=mix(fl*(.88+.2*fine),fl2*(.9+.2*n),max(vein,smoothstep(.62,.72,d)*.55)); cc=mix(cc,fl2*.8,smoothstep(.10,-.06,in2)*.5);
  vec3 col=mix(skin*(.93+.14*fine),cc,cut*smoothstep(1.02,.84,d));
  vec4 a=texelFetch(uSetA,i,0),r=texelFetch(uSetR,i,0);
  float k=c.g; a.rgb=mix(a.rgb,col,a.a>0.?k:step(.004,k));
  vec2 sn=(r.rg*2.-1.)*BAKED_NORMAL; float bh=max(r.a,clamp(c.r*HU/${RELIEF}.,0.,1.)*step(.004,k));
  o0=vec4(a.rgb,max(a.a,k)); o1=vec4(mix(a.a>0.?sn:N.xy,N.xy,k)*.5+.5,mix(r.a,bh,k),clamp(F.a,0.,1.)); }`;

// --- chunks
const CHUNK_VS = `layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; // x y r seed | vx vy mat -
out vec2 q; flat out vec4 vC; flat out float vS;
void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float sp=length(a1.xy),st=1.+min(max(sp-160.,0.)*.0012,.9); vec2 ax=sp>1.?a1.xy/sp:vec2(1,0);
  float R=a0.z*1.95; vec2 w=a0.xy+ax*q.x*R*st+vec2(-ax.y,ax.x)*q.y*R/sqrt(st); vS=a0.w*83.;
  float fl=a1.z<1.5&&fract(a0.w*7.7)<.3?1.:0.; vC=vec4(a1.z<1.5?1.-fl:0.,a1.z<1.5?0.:1.,fl,a0.z/16.);
  gl_Position=vec4(w/WH*2.-1.,0.,1.); }`;
const CHUNK_FS = `in vec2 q; flat in vec4 vC; flat in float vS; out vec4 o; ${NOISE}
void main(){ float d=1.-dot(q,q); if(d<=0.)discard; float w=d*d*(.72+.56*vn(q*2.3+vS));
#if !HALF
  w*=.4;
#endif
  o=vec4(vC.rgb,vC.a)*w; }`;

// --- full-size surface: cached clay and set, plus the chunk field
const SURF = `uniform sampler2D uS0,uS1,uC; uniform float uCs; uniform vec2 uRes; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
#if HALF
const float CG=1.;
#else
const float CG=2.5;
#endif
// height of the chunk skin (px) and its field strength; b = help from the clay next to it
vec2 sk(vec2 uv,float b){ vec4 c=tx(uC,uv)*CG; float w=c.r+c.g+c.b,t=clamp((w+b-.30)*1.15,0.,1.); return vec2(c.a*16./max(w,.02)*1.75*sqrt(t*(2.-t)),w); }
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; vec4 a=tx(uS0,uv),s=tx(uS1,uv); vec4 c=tx(uC,uv)*CG; float w=c.r+c.g+c.b;
  o0=a; o1=vec4(s.rgb,a.a);
  if(w>.03){
    float b=s.a*.35*smoothstep(.03,.2,w); vec2 h=sk(uv,b); float k=smoothstep(.29,.37,w+b);
    if(k>0.){
      float e=max(1.,uCs*.75); vec2 dx=vec2(e,0.)/WH,dy=vec2(0.,e)/WH;
      vec2 g=vec2(sk(uv+dx,b).x-sk(uv-dx,b).x,sk(uv+dy,b).x-sk(uv-dy,b).x)*.5/e; g/=1.+length(g)*.35; vec3 N=normalize(vec3(-g,1.));
      vec3 col=(c.r*${v3(SKIN[1])}*1.1+c.g*${v3(SKIN[2])}*1.1+c.b*${v3(FL2[1])})/w;
      col*=.72+.28*smoothstep(.3,.75,w);
      o0=vec4(a.a>0.?mix(a.rgb,col,k):col,max(a.a,k)); float hh=min(s.b*.55*a.a+h.x/${RELIEF}.,1.);
      o1=vec4(mix(s.rg,N.xy*.5+.5,a.a>0.?k:1.),mix(s.b*a.a,hh,k),o0.a); } }
  o0.rgb*=o0.a; o1.rgb*=o0.a; }`; // from here on both targets hold colour x cover

// --- sprites
const SPR_VS = `layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec2 a2; // x y rot flip | frame x y w h | ax ay
uniform vec2 uAt; out vec2 uv; flat out vec4 vR; flat out vec4 vB;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1),l=q*a1.zw-a2; l.x*=a0.w; float c=cos(a0.z),s=sin(a0.z);
  uv=(a1.xy+q*a1.zw)/uAt; vB=vec4(a1.xy+.5,a1.xy+a1.zw-.5)/uAt.xyxy; vR=vec4(c,s,a0.w,0.); gl_Position=vec4((a0.xy+vec2(c*l.x-s*l.y,s*l.x+c*l.y))/WH*2.-1.,0.,1.); }`;
const SPR_FS = `in vec2 uv; flat in vec4 vR; flat in vec4 vB; uniform sampler2D uA,uR; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ vec2 u=clamp(uv,vB.xy,vB.zw); vec4 a=tx(uA,u); if(a.a<.01)discard; vec4 r=tx(uR,u); vec2 n=(r.rg*2.-1.)*BAKED_NORMAL; n.x*=vR.z; n=vec2(vR.x*n.x-vR.y*n.y,vR.y*n.x+vR.x*n.y);
  o0=a; o1=vec4(n*.5+.5,r.a,a.a); }`;
const CORD_VS = `uniform vec4 uE; out vec2 q; flat out vec2 vN;
void main(){ vec2 d=uE.zw-uE.xy; float L=max(length(d),1.); d/=L; vN=vec2(-d.y,d.x); q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; q.y=(q.y*.5+.5)*L; gl_Position=vec4((uE.xy+d*q.y+vN*q.x*3.6)/WH*2.-1.,0.,1.); }`;
const CORD_FS = `in vec2 q; flat in vec2 vN; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ float x=q.x*3.6/2.6,k=clamp((1.-abs(x))*2.6+.5,0.,1.); x=clamp(x,-1.,1.); float tw=.12*sin(q.y*.9+x*2.); o0=vec4(vec3(.17,.10,.16)*(1.+tw),k); o1=vec4(vN*x*.8*.5+.5,.72+.1*sqrt(1.-x*x),k); }`;

// --- coarse copy, distance field
const COARSE = `uniform sampler2D uG0,uG1; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ vec2 uv=gl_FragCoord.xy/vec2(${GW}.,${GH}.),e=1./WH; vec4 s=vec4(0.); float h=0.;
  for(int i=0;i<4;i++){ vec2 u=uv+(vec2(i&1,i>>1)*2.-1.)*e; s+=tx(uG0,u); h+=tx(uG1,u).b; }
  h*=.25; float cov=s.a*.25; o0=vec4(s.rgb/max(s.a,.01),cov*smoothstep(.04,.14,h/max(cov,.05))); o1=vec4(h,0.,0.,1.); }`;
const PACK = `
vec4 pack(vec2 p){ vec2 v=floor(p*64.+.5),h=floor(v/256.); return vec4(h.x,v.x-h.x*256.,h.y,v.y-h.y*256.)/255.; }
vec2 unpack(vec4 c){ c=floor(c*255.+.5); return vec2(c.x*256.+c.y,c.z*256.+c.w)/64.; }
`; // coarse pixels, up to 1024; 1000 = none
const SEED = `uniform sampler2D uT; out vec4 o; ${PACK}
float c(ivec2 i){ return texelFetch(uT,clamp(i,ivec2(0),ivec2(${GW - 1},${GH - 1})),0).a-.5; }
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); float m=c(i),l=c(i-ivec2(1,0)),r=c(i+ivec2(1,0)),u=c(i-ivec2(0,1)),d=c(i+ivec2(0,1));
  o=pack(vec2(1000.)); bool s=m>0.;
  if(s!=(l>0.)||s!=(r>0.)||s!=(u>0.)||s!=(d>0.)){ vec2 g=vec2(r-l,d-u)*.5; float q=max(dot(g,g),.02); vec2 k=-g*m/q; o=pack(max(gl_FragCoord.xy+clamp(k,-1.,1.),0.)); } }`;
const FLOOD = `uniform sampler2D uT; uniform int uJ; out vec4 o; ${PACK}
void main(){ ivec2 i=ivec2(gl_FragCoord.xy),m=ivec2(${GW - 1},${GH - 1}); float b=1e9;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ ivec2 j=i+ivec2(x,y)*uJ; if(j.x<0||j.y<0||j.x>m.x||j.y>m.y)continue; vec4 t=texelFetch(uT,j,0); vec2 d=unpack(t)-gl_FragCoord.xy; float k=dot(d,d); if(k<b){ b=k; o=t; } } }`;
const DIST = `uniform sampler2D uT,uC; out vec4 o; ${PACK}
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); float d=min(length(unpack(texelFetch(uT,i,0))-gl_FragCoord.xy)*${CELL}.,120.); o=vec4(encD(texelFetch(uC,i,0).a>.5?-d:d)); }`;

// --- how much of each light can be seen. o0: from the open air / the wall; o1: from the front of the matter
const SIGHT = `uniform sampler2D uD; uniform vec2 uSz; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; ${LIGHTS}
void main(){ vec2 p=gl_FragCoord.xy/uSz*WH; vec4 a0=vec4(0.),a1=vec4(0.);
  for(int j=0;j<${MAXL};j++){ if(j>=uLn)break;
    vec2 v=uL[j].xy-p; float R=uL[j].z,D=length(v),end=D-R*1.15,t=2.,vis=1.,path=0.; vec2 u=v/max(D,1.);
    for(int n=0;n<44;n++){ if(t>end)break; float d=decD(tx(uD,(p+u*t)/WH).r),w=max(R*t/D,3.);
      vis=min(vis,mix(1.,smoothstep(-min(w,3.5),w,d),smoothstep(WALL_GAP*.4,WALL_GAP*1.3,t)));
      float s=max(abs(d)*.92,3.2); path+=min(s,end-t)*smoothstep(2.5,-2.5,d); t+=s; if(vis<.004&&path>FACE_DEPTH*3.)break; }
    a0[j]=vis; a1[j]=mix(FACE_FLOOR,1.,exp(-path*path/(FACE_DEPTH*(FACE_DEPTH*.55+path)))); }
  o0=a0; o1=a1; }`;

// --- light leaving every coarse pixel; a = signed distance
const GLOW = `uniform sampler2D uD,uC,uV,uWall,uFar,uP,uBk; uniform vec4 uX[4]; uniform vec3 uXc[4]; uniform int uXn; out vec4 o; ${LIGHTS}${BACKCOL}
void main(){ vec2 uv=gl_FragCoord.xy/vec2(${GW}.,${GH}.),p=uv*WH; vec4 c=texelFetch(uC,ivec2(gl_FragCoord.xy),0),w=textureLod(uWall,uv,2.),vis=tx(uV,uv);
  vec3 L=vec3(0.); for(int j=0;j<${MAXL};j++){ if(j>=uLn)break; L+=uLc[j]*uL[j].w*fall(length(uL[j].xy-p))*vis[j]; }
  vec2 q=clamp(uv*vec2(1.,${H}./768.),0.,1.)*.5; vec3 b=decR(tx(uP,q).rgb)+decR(tx(uP,q+vec2(.5,0.)).rgb)+decR(tx(uP,q+vec2(0.,.5)).rgb)+decR(tx(uP,q+.5).rgb);
  vec3 D=L*.62,B=b*.25; vec3 I=D+B*.7; vec3 air=mix(lin(textureLod(uFar,uv,2.).rgb)*.5,lin(w.rgb)*I*WALL_DIM,w.a); air=mix(air,backCol()*I,tx(uBk,uv).r);
  vec3 a=lin(c.rgb); float m=dot(a,vec3(.33)); a=max(mix(vec3(m),a,BOUNCE_COLOUR),0.);     // matter in a corner lights itself again and again: richer colour
  vec3 e=mix(air,a*D*1.6+lin(c.rgb)*B*.6, // what comes back must stay well under what went out, or the loop runs away
    smoothstep(.2,.7,c.a));
  for(int j=0;j<4;j++){ if(j>=uXn)break; e+=uXc[j]*uX[j].w*4.*smoothstep(uX[j].z,uX[j].z*.7,length(uX[j].xy-p)); }
  o=encR(e,tx(uD,uv).r); }`;

// --- one radiance cascade: 4^(i+1) directions, each a small picture of probes; merged with the next one up
const CASCADE = `uniform sampler2D uE,uN; uniform vec4 uK; uniform ivec4 uI; uniform vec3 uAmb; out vec4 o;
// uK: probe spacing, ray start, ray length, 1/texture width .. uI: probes x, probes y, tiles per side, 1 = last
void main(){
  ivec2 f=ivec2(gl_FragCoord.xy),n=uI.xy,tile=f/n; vec2 pr=vec2(f-tile*n)+.5,p=pr*uK.x; int k=uI.z,di=tile.y*k+tile.x; float D=float(k*k),an=(float(di)+.5)/D*6.2831853; vec2 u=vec2(cos(an),sin(an));
  float t=uK.y,end=uK.y+uK.z,mn=max(3.,uK.z*.03),T=1.; vec3 L=vec3(0.);
  for(int s=0;s<16;s++){ vec2 q=(p+u*t)/WH; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.){ L+=T*uAmb; T=0.; break; }
    vec4 e=tx(uE,q); float d=decD(e.a),st=min(max(abs(d),mn),end-t),a=1.-exp(-st*mix(.0022,.11,clamp(.5-d*.25,0.,1.))); L+=T*a*decR(e.rgb); T*=1.-a; t+=st; if(t>=end-.01||T<.02)break; }
  if(T>=.02){ if(uI.w==1)L+=T*uAmb; else { ivec2 m=n/2; vec2 c=clamp(pr*.5,vec2(.5),vec2(m)-.5),S=vec2(n*k); int k2=k*2; vec3 a=vec3(0.);
    for(int s=0;s<4;s++){ int d=di*4+s; a+=decR(tx(uN,(c+vec2(d%k2,d/k2)*vec2(m))/S).rgb); } L+=T*a*.25; } }
  o=encR(L,1.); }`;

// --- final
const SHADE = `uniform sampler2D uG0,uG1,uWA,uWR,uFar,uFg,uV0,uV1,uP,uE,uH,uBk; uniform vec2 uPs; uniform int uCn; uniform vec3 uAmb; uniform float uT; uniform float uBulb; uniform vec2 uRes; out vec4 o; ${LIGHTS}${BACKCOL}
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 P; vec3 b0,b1,b2,b3;
vec3 bounce(vec2 n){ n*=.95; return .25*(b0*max(.55+n.x+n.y,0.)+b1*max(.55-n.x+n.y,0.)+b2*max(.55-n.x-n.y,0.)+b3*max(.55+n.x-n.y,0.)); }
vec3 lit(vec3 al,vec3 N,float z,vec4 vis,float sheen){
  vec3 dif=vec3(0.),spc=vec3(0.); float bw=-1.,far=0.; vec3 bL=vec3(0.,0.,1.),bd=vec3(0.),bs=vec3(0.);
  for(int j=0;j<${MAXL};j++){ if(j>=uLn)break; vec2 v=uL[j].xy-P; float d=length(v); vec3 L=normalize(vec3(v,LIGHT_Z+LIGHT_LIFT*d-z)); float a=uL[j].w*fall(d)*vis[j];
    float nl=dot(N,L),w=max(0.,(nl+.14)/1.14); vec3 c=uLc[j]*a,cd=c*w,cs=c*sheen*pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),SHEEN_POWER)*step(0.,nl);
    dif+=cd; spc+=cs; if(a>bw){ bw=a; far=d-uL[j].z*1.8; bL=L; bd=cd; bs=cs; } }
  if(uCn>0){ // small shadows cast by the relief itself, toward the strongest light
    float l=length(bL.xy),sl=bL.z/max(l,.05),t=1.8,s=0.,gr=uCn>8?1.28:1.62; vec2 u=bL.xy/max(l,.05);
    for(int i=0;i<16;i++){ if(i>=uCn||t>far)break; vec4 g=tx(uG1,(P+u*t)/WH); s=max(s,smoothstep(.3,2.+t*.22,g.b*${RELIEF}.-24.*(1.-g.a)-z-t*sl)*(1.-t*.012)); t*=gr; if(uCn>8)t+=.6; }
    dif-=bd*s*.85; spc-=bs*s; }
  vec3 amb=uAmb*AMBIENT_FACE*(.75+.25*N.z-.2*N.y);
  float lum=dot(al,vec3(.3,.5,.2));
  return al*(dif+bounce(N.xy)*BOUNCE+amb)+spc+al*al*dif*.35; }
vec3 tone(vec3 c){ c*=EXPOSURE; c=c*(2.2*c+.05)/(c*(2.0*c+.66)+.10); return pow(clamp(c,0.,1.),vec3(.4545)); }
void main(){
  vec2 uv=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes; P=uv*WH; vec4 g0=tx(uG0,uv),g1=tx(uG1,uv);
  vec4 fg=tx(uFg,uv); vec3 O=vec3(0.);
  vec2 q=clamp(P/vec2(${W}.,768.)*uPs,vec2(.5),uPs-.5),S=uPs*2.; b0=decR(tx(uP,q/S).rgb); b1=decR(tx(uP,(q+vec2(uPs.x,0.))/S).rgb); b2=decR(tx(uP,(q+vec2(0.,uPs.y))/S).rgb); b3=decR(tx(uP,(q+uPs)/S).rgb);
  // tiles run 45, 135, 225, 315 degrees
  float hb=tx(uH,uv).r*${RELIEF}.; vec2 e=vec2(9.,0.)/WH; float hw=(tx(uH,uv+e).r+tx(uH,uv-e).r+tx(uH,uv+vec2(0.,9.)/WH).r+tx(uH,uv-vec2(0.,9.)/WH).r)*.25*${RELIEF}.; hw=mix(hb,hw,.6);
  vec3 col=vec3(0.);
  if(g0.a<.997){ vec4 w=tx(uWA,uv); vec3 back=tx(uFar,uv).rgb;
    float bk=tx(uBk,uv).r; bk=smoothstep(.42,.56,bk+.05*(sin(P.y*.31+2.*sin(P.x*.13))+sin(P.x*.27+P.y*.11))*step(.01,bk)); // a torn edge, not smoke
    if(w.a>0.||bk>.01){ vec4 r=tx(uWR,uv); vec3 N=normalize(vec3((r.rg*2.-1.)*WALL_NORMAL,max(r.b*2.-1.,.05))),al=lin(w.rgb)*WALL_DIM;
      if(bk>.01){ float a=P.x*.16+1.6*sin(P.y*.045)+.8*sin(P.x*.05+P.y*.021); N=normalize(mix(N,vec3(-cos(a)*.55,.12*sin(P.y*.21+P.x*.07),1.),bk)); al=mix(al,backCol()*(.8+.3*sin(a)),bk); w.a=max(w.a,bk); }
      vec3 c=lit(al,N,r.a*${RELIEF}.*.4-WALL_GAP,tx(uV0,uv),SHEEN*.25); c*=1./(1.+hw*.028); back=mix(back,tone(c),w.a); }
    O=back; }
  if(g0.a>.003){ g0.rgb/=g0.a; g1.rgb/=g0.a; vec2 n=g1.rg*2.-1.; float z=g1.b*${RELIEF}.; vec3 N=vec3(n,sqrt(max(1.-dot(n,n),.02))),al=lin(g0.rgb); vec4 vf=tx(uV1,uv);
    vec3 c=lit(al,N,z,vf,SHEEN); c*=1./(1.+max(hw-z,0.)*.075);
    float d=decD(tx(uE,uv).a); if(d>-26.){ vec4 va=tx(uV0,uv); vec3 thr=vec3(0.); // light coming through thin edges
    for(int j=0;j<${MAXL};j++){ if(j>=uLn)break; vec2 v=uL[j].xy-P; float D=length(v); thr+=uLc[j]*uL[j].w*fall(D)*va[j]*max(0.,.35+.65*dot(n,v/max(D,1.))); }
    float m=max(al.r,max(al.g,al.b)); c+=thr*al*sqrt(al/max(m,.02))*THIN_GLOW*exp(min(d,0.)*.16); }
    if(uBulb>0.){ float r=length(P-uL[0].xy)/uBulb,k=smoothstep(1.25,.75,r)*smoothstep(.25,.6,dot(g0.rgb,vec3(.4,.4,.2))); c=mix(c,uLc[0]*(2.6+5.*max(1.-r*r,0.)),k); }
    O=mix(O,tone(c),g0.a); }
  if(uBulb>0.){ float r=length(P-uL[0].xy)/uBulb; vec3 g=uLc[0]*(.34*exp(-r*r*.45)+.13/(1.+r*r*.35)); O=1.-(1.-O)*exp(-g*uL[0].w); }
  O=mix(O,fg.rgb,fg.a);
  vec2 vg=(uv-.5)*vec2(1.,.85); O*=1.-.75*dot(vg,vg)*smoothstep(.1,.75,length(vg));
  O+=(h12(gl_FragCoord.xy+fract(uT*7.13)*311.)-.5)*.014;
  o=vec4(O,1.); }`;

// --- hearts and gut
const HUDW = 330, HUDH = 118;
const HUD_VS = `out vec2 p; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); p=q*vec2(${HUDW}.,${HUDH}.); gl_Position=vec4(p.x/WH.x*2.-1.,1.-p.y/WH.y*2.,0.,1.); }`;
const HUD_FS = `in vec2 p; out vec4 o; uniform float uGut[${GUT}]; uniform float uHearts; ${NOISE}
float heart(vec2 q){ q.x=abs(q.x); q.y=-q.y+4.; float a=length(q-vec2(6.2,6.))-7.; vec2 k=q-vec2(0.,-8.5); float m=max(dot(k,vec2(1.,0.))-13.,0.);
  float b=max(dot(q-vec2(0.,-9.),vec2(.76,-.65)),q.y-6.); return min(a,b-1.); }
float caps(vec2 q,float l,float r){ q.x-=clamp(q.x,0.,l); return length(q)-r; }
float H0; vec3 C; float cov;
void put(float d,float r,float h,vec3 c){ float k=clamp(.5-d,0.,1.); if(k<=0.)return; float t=clamp(-d/r,0.,1.); H0=mix(H0,h*sqrt(t*(2.-t)),k); C=mix(C,c,k); cov=max(cov,k); }
void scene(vec2 q){ H0=0.; C=vec3(0.); cov=0.; vec2 w=q+(vec2(vn(q*.11),vn(q*.11+9.))-.5)*2.2;
  for(int i=0;i<3;i++){ vec2 c=vec2(47.+float(i)*42.,42.); float on=step(float(i)+.5,uHearts); put(heart(w-c),7.,on>.5?7.:3.,on>.5?vec3(.93,.16,.42):vec3(.24,.15,.22)); }
  put(caps(w-vec2(46.,86.),226.,14.),9.,8.,vec3(.62,.47,.74)); put(caps((w-vec2(276.,82.))*mat2(.55,-.83,.83,.55),17.,7.5),6.,8.,vec3(.62,.47,.74));
  for(int i=0;i<${GUT};i++){ vec2 c=w-vec2(50.+float(i)*31.,86.); float d=length(c*vec2(.92,1.))-10.5,k=clamp(.5-d,0.,1.); H0=mix(H0,-5.*clamp(-d/4.,0.,1.)+4.,k); C=mix(C,vec3(.20,.11,.24),k);
    float m=uGut[i]; if(m>.5){ d=length(c+vec2(0.,.4))-8.8; put(d,7.,10.,m<1.5?${v3(SKIN[1])}*1.45:${v3(SKIN[2])}*1.35); if(m>1.5)H0+=1.1*sin(length(c)*1.5+atan(c.y,c.x))*smoothstep(0.,-3.,d); } } }
void main(){ scene(p+vec2(.7,0.)); float hx=H0; scene(p+vec2(0.,.7)); float hy=H0; scene(p-vec2(5.,6.)); float sh=cov; float s2=0.; scene(p-vec2(3.,8.)); s2=cov; scene(p);
  H0+=(vn(p*.35)-.5)*.0; vec3 N=normalize(vec3(-(hx-H0)/.7,-(hy-H0)/.7,1.25)); vec3 L=normalize(vec3(.45,-.6,.75)); float nl=max(dot(N,L),0.);
  vec3 c=lin(C)*(.35+1.25*nl)*(.9+.2*vn(p*.4))+pow(max(dot(N,normalize(L+vec3(0,0,1))),0.),26.)*.22; c=pow(clamp(c,0.,1.),vec3(.4545));
  float s=(sh+s2)*.19; o=vec4(c*cov,cov+(1.-cov)*s); }`;

// ----------------------------------------------------------------
export function createRenderer(canvas, bake) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This test needs WebGL2');
  const half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const HEAD = head(half), T2 = gl.TEXTURE_2D;

  // programs: start every compile first, then collect, so the driver can work on them side by side
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, HEAD + src); gl.compileShader(s); return s; };
  const fullVs = sh(gl.VERTEX_SHADER, FULL_VS), pending = [];
  const prog = (name, fs, vs) => { const p = gl.createProgram(), a = vs ? sh(gl.VERTEX_SHADER, vs) : fullVs, b = sh(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); const o = { p, u: {} }; pending.push([name, o, a, b]); return o; };
  const P = {
    field: prog('field', CLAY_FIELD), blur: prog('blur', CLAY_BLUR), height: prog('height', CLAY_HEIGHT), clay: prog('clay', CLAY_FINAL), back: prog('back', BACK),
    chunk: prog('chunk', CHUNK_FS, CHUNK_VS), surf: prog('surf', SURF), spr: prog('spr', SPR_FS, SPR_VS), cord: prog('cord', CORD_FS, CORD_VS),
    coarse: prog('coarse', COARSE), seed: prog('seed', SEED), flood: prog('flood', FLOOD), dist: prog('dist', DIST),
    sight: prog('sight', SIGHT), glow: prog('glow', GLOW), casc: prog('casc', CASCADE), shade: prog('shade', SHADE), hud: prog('hud', HUD_FS, HUD_VS),
  };
  for (const [name, o, a, b] of pending) {
    if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) throw new Error('render.js shader "' + name + '": ' + (gl.getShaderInfoLog(a) || '') + (gl.getShaderInfoLog(b) || '') + gl.getProgramInfoLog(o.p));
    gl.useProgram(o.p); let unit = 0;
    for (let i = 0, n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const info = gl.getActiveUniform(o.p, i), k = info.name.replace('[0]', ''), loc = gl.getUniformLocation(o.p, info.name);
      if (info.type === gl.SAMPLER_2D) { gl.uniform1i(loc, unit); o.u[k] = unit++; } else o.u[k] = loc; // samplers: fixed texture unit
    }
  }

  // textures and targets
  const setTex = (filter) => { gl.texParameteri(T2, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(T2, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR); gl.texParameteri(T2, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(T2, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
  const image = (img, mip) => { const t = gl.createTexture(); gl.bindTexture(T2, t); gl.texStorage2D(T2, mip ? 4 : 1, gl.RGBA8, img.width, img.height); gl.texSubImage2D(T2, 0, 0, 0, img.width, img.height, gl.RGBA, gl.UNSIGNED_BYTE, img.data); if (mip) gl.generateMipmap(T2); setTex(mip ? gl.LINEAR_MIPMAP_NEAREST : gl.LINEAR); return t; };
  const HF = half ? gl.RGBA16F : gl.RGBA8, HR = half ? gl.R16F : gl.RGBA8;
  const target = (w, h, fmts, filter = gl.LINEAR) => {
    const tex = fmts.map(fm => { const t = gl.createTexture(); gl.bindTexture(T2, t); gl.texStorage2D(T2, 1, fm, w, h); setTex(filter); return t; });
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, T2, t, 0)); gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { w, h, tex, t: tex[0], fb };
  };
  const drop = t => { if (t) { t.tex.forEach(x => gl.deleteTexture(x)); gl.deleteFramebuffer(t.fb); } };

  // sprites are drawn turned and between pixels, so spread edge colours outward into the empty border first
  const spread = (alb, rel) => {
    const w = alb.width, h = alb.height, a = new Uint8Array(alb.data), r = new Uint8Array(rel.data); let on = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) on[i] = a[i * 4 + 3] > 0 ? 1 : 0;
    for (let pass = 0; pass < 2; pass++) { const nx = on.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (on[i]) continue; const j = on[i - 1] ? i - 1 : on[i + 1] ? i + 1 : on[i - w] ? i - w : on[i + w] ? i + w : -1; if (j < 0) continue; for (let k = 0; k < 3; k++) { a[i * 4 + k] = a[j * 4 + k]; r[i * 4 + k] = r[j * 4 + k]; } r[i * 4 + 3] = r[j * 4 + 3]; nx[i] = 1; } on = nx; }
    return [{ width: w, height: h, data: a }, { width: w, height: h, data: r }];
  };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const [atA, atR] = spread(bake.sprites.atlas.albedo, bake.sprites.atlas.relief);
  const tex = { far: image(bake.far, true), wallA: image(bake.wall.albedo, true), wallR: image(bake.wall.relief), setA: image(bake.set.albedo), setR: image(bake.set.relief), fg: image(bake.fg), atA: image(atA), atR: image(atR) };
  const frames = bake.sprites.frames, atW = atA.width, atH = atA.height;

  const gridBytes = new Uint8Array(GW * GH * 4), gridTex = gl.createTexture(); gl.bindTexture(T2, gridTex); gl.texStorage2D(T2, 1, gl.RGBA8, GW, GH); setTex(gl.LINEAR);
  const was = new Uint8Array(GW * GH * 4); for (let i = 0; i < GW * GH; i++) was[i * 4] = bake.clay[i] ? 255 : 0;
  const wasTex = image({ width: GW, height: GH, data: was });
  const R = {
    field: target(W / 2, H / 2, [HF]), blurA: target(W / 2, H / 2, [HF]), blurB: target(W / 2, H / 2, [HF]), height: target(W, H, [HF], gl.NEAREST),
    stat: target(W, H, [gl.RGBA8, gl.RGBA8]), g: null, out: null, coarse: target(GW, GH, [gl.RGBA8, gl.RGBA8]),
    jA: target(GW, GH, [gl.RGBA8], gl.NEAREST), jB: target(GW, GH, [gl.RGBA8], gl.NEAREST), dist: target(GW, GH, [HR]), glow: target(GW, GH, [HF]),
    back: target(GW, GH, [gl.RGBA8]), sight: null, chunk: null, casc: [null, null],
  };

  // geometry that changes every frame
  const MAXP = bake.maxParts || 3000, emptyVao = gl.createVertexArray();
  const inst = (n, sizes) => { const stride = sizes.reduce((a, b) => a + b), data = new Float32Array(n * stride), buf = gl.createBuffer(), vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); let o = 0; sizes.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, stride * 4, o * 4); gl.vertexAttribDivisor(i, 1); o += s; }); gl.bindVertexArray(null); return { data, buf, vao, stride, max: n }; };
  const chunks = inst(MAXP, [4, 4]), sprites = inst(MAXS, [4, 4, 2]);

  const stats = { quality: 1, gpuMs: 0, gpu: '' };
  { const d = gl.getExtension('WEBGL_debug_renderer_info'); stats.gpu = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); stats.halfFloat = half; }
  let Q = QUALITY[1], first = true;
  function setQuality(q) {
    q = Math.max(0, Math.min(2, q | 0)); if (R.sight && stats.quality === q) return; stats.quality = q; Q = QUALITY[q];
    drop(R.g); drop(R.out); R.g = target(W * Q.scale, H * Q.scale, [gl.RGBA8, gl.RGBA8]); R.out = Q.scale < 1 ? target(R.g.w, R.g.h, [gl.RGBA8]) : null;
    drop(R.sight); drop(R.chunk); drop(R.casc[0]); drop(R.casc[1]);
    R.sight = target(GW * Q.sight, GH * Q.sight, [gl.RGBA8, gl.RGBA8]); R.chunk = target(W / Q.chunk, H / Q.chunk, [HF]);
    const pw = W / Q.probe * 2, ph = 768 / Q.probe * 2; R.casc[0] = target(pw, ph, [HF]); R.casc[1] = target(pw, ph, [HF]); warm = 4;
  }
  let warm = 0; // after a cold start, run the light loop a few extra times so the bounce is there at once
  setQuality(1);

  let cur = null;
  const use = p => { cur = p; gl.useProgram(p.p); };
  const bind = (name, t) => { gl.activeTexture(gl.TEXTURE0 + cur.u[name]); gl.bindTexture(T2, t); };
  const into = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, t ? t.w : W, t ? t.h : H); };
  const tri = () => { gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  // ---- clay: only what changed
  function updateClay(grid) {
    let { x0, y0, x1, y1 } = first ? { x0: 0, y0: 0, x1: GW, y1: GH } : grid.dirty;
    x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(GW, Math.ceil(x1)); y1 = Math.min(GH, Math.ceil(y1)); if (x1 <= x0 || y1 <= y0) return;
    const { mat, amt, cut } = grid;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * GW + x, k = i * 4, m = mat[i], a = m ? amt[i] : 0; gridBytes[k] = m === 2 ? 0 : a; gridBytes[k + 1] = m === 2 ? a : 0; gridBytes[k + 2] = m ? cut[i] * a / 255 : 0; gridBytes[k + 3] = 255; }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T2, gridTex); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, GW); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0);
    gl.texSubImage2D(T2, 0, x0, y0, x1 - x0, y1 - y0, gl.RGBA, gl.UNSIGNED_BYTE, gridBytes);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    const M = 44, X0 = Math.max(0, x0 * CELL - M), Y0 = Math.max(0, y0 * CELL - M), X1 = Math.min(W, x1 * CELL + M), Y1 = Math.min(H, y1 * CELL + M);
    const box = s => gl.scissor(X0 / s | 0, Y0 / s | 0, Math.ceil((X1 - X0) / s) + 1, Math.ceil((Y1 - Y0) / s) + 1);
    gl.enable(gl.SCISSOR_TEST); box(2);
    into(R.field); use(P.field); bind('uGrid', gridTex); tri();
    into(R.blurA); use(P.blur); bind('uT', R.field.t); gl.uniform2f(cur.u.uD, 1, 0); tri();
    into(R.blurB); bind('uT', R.blurA.t); gl.uniform2f(cur.u.uD, 0, 1); tri();
    box(1);
    into(R.height); use(P.height); bind('uF', R.field.t); bind('uB', R.blurB.t); tri();
    into(R.stat); use(P.clay); bind('uHt', R.height.t); bind('uSetA', tex.setA); bind('uSetR', tex.setR); bind('uF', R.field.t); tri();
    gl.disable(gl.SCISSOR_TEST);
    into(R.back); use(P.back); bind('uGrid', gridTex); bind('uWas', wasTex); tri();
  }

  // ---- sprites
  let sn = 0;
  const addSprite = (name, x, y, rot, flip) => {
    const fr = frames[name]; if (!fr || sn >= MAXS) return; const d = sprites.data; let k = sn++ * 10;
    d[k++] = x; d[k++] = y; d[k++] = rot; d[k++] = flip; d[k++] = fr.x; d[k++] = fr.y; d[k++] = fr.w; d[k++] = fr.h; d[k++] = fr.ax; d[k] = fr.ay;
  };
  const drawSprites = () => {
    if (!sn) return; gl.bindBuffer(gl.ARRAY_BUFFER, sprites.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sprites.data, 0, sn * 10);
    use(P.spr); bind('uA', tex.atA); bind('uR', tex.atR); gl.uniform2f(cur.u.uAt, atW, atH); gl.bindVertexArray(sprites.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sn); sn = 0;
  };
  const CUBES = ['cube.0', 'cube.1', 'cube.2'];

  const Lp = new Float32Array(MAXL * 4), Lc = new Float32Array(MAXL * 3), Xp = new Float32Array(16), Xc = new Float32Array(12), gut = new Float32Array(GUT); let ln = 0, xn = 0;
  const setLights = () => { gl.uniform4fv(cur.u.uL, Lp); if (cur.u.uLc) gl.uniform3fv(cur.u.uLc, Lc); gl.uniform1i(cur.u.uLn, ln); };
  const amb = bake.ambient || [.1, .1, .12];

  // ---- gpu timing
  const queries = timer ? [0, 1, 2, 3].map(() => ({ q: gl.createQuery(), busy: false })) : [];
  let timed = 0; // the first few frames include driver warm-up
  const beginTimer = () => {
    for (const s of queries) if (s.busy && gl.getQueryParameter(s.q, gl.QUERY_RESULT_AVAILABLE)) { s.busy = false; if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(s.q, gl.QUERY_RESULT) / 1e6; if (++timed > 6) stats.gpuMs += (ms - stats.gpuMs) * (stats.gpuMs ? .1 : 1); } }
    for (const s of queries) if (!s.busy) { gl.beginQuery(timer.TIME_ELAPSED_EXT, s.q); s.busy = true; return true; }
    return false;
  };

  function light() {
    gl.disable(gl.BLEND);
    into(R.sight); use(P.sight); bind('uD', R.dist.t); gl.uniform2f(cur.u.uSz, R.sight.w, R.sight.h); setLights(); tri();
    bounce();
  }
  function bounce() {
    into(R.glow); use(P.glow); bind('uD', R.dist.t); bind('uC', R.coarse.t); bind('uV', R.sight.t); bind('uWall', tex.wallA); bind('uFar', tex.far); bind('uP', R.casc[0].t); bind('uBk', R.back.t); setLights();
    gl.uniform1i(cur.u.uXn, xn); if (xn) { gl.uniform4fv(cur.u.uX, Xp); gl.uniform3fv(cur.u.uXc, Xc); } tri();
    use(P.casc); bind('uE', R.glow.t); gl.uniform3f(cur.u.uAmb, amb[0], amb[1], amb[2]);
    const len = Q.probe * 1.15;
    for (let i = Q.levels - 1; i >= 0; i--) {
      const k = 1 << i, g = 1 << (2 * i); into(R.casc[i & 1]); bind('uN', R.casc[(i + 1) & 1].t);
      gl.uniform4f(cur.u.uK, Q.probe * k, len * (g - 1) / 3, len * g, 0); gl.uniform4i(cur.u.uI, W / Q.probe / k, 768 / Q.probe / k, k * 2, i === Q.levels - 1 ? 1 : 0); tri();
    }
  }

  function draw(world, t) {
    const timing = timer && beginTimer();
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    const { grid, parts, cubes, hero, lights } = world;
    if (first || grid.dirty) { updateClay(grid); if (first) warm = 4; first = false; } grid.dirty = null;

    ln = xn = 0;
    for (let i = 0; i < lights.length; i++) { const l = lights[i]; if (ln < MAXL) { Lp[ln * 4] = l.x; Lp[ln * 4 + 1] = l.y; Lp[ln * 4 + 2] = l.radius; Lp[ln * 4 + 3] = l.power; Lc[ln * 3] = l.color[0]; Lc[ln * 3 + 1] = l.color[1]; Lc[ln * 3 + 2] = l.color[2]; ln++; }
      else if (xn < 4) { Xp[xn * 4] = l.x; Xp[xn * 4 + 1] = l.y; Xp[xn * 4 + 2] = l.radius; Xp[xn * 4 + 3] = l.power; Xc[xn * 3] = l.color[0]; Xc[xn * 3 + 1] = l.color[1]; Xc[xn * 3 + 2] = l.color[2]; xn++; } }

    // chunks
    into(R.chunk); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const n = Math.min(parts.n, chunks.max);
    if (n) {
      const d = chunks.data; for (let i = 0, k = 0; i < n; i++) { d[k++] = parts.x[i]; d[k++] = parts.y[i]; d[k++] = parts.r[i]; d[k++] = parts.seed[i]; d[k++] = parts.vx[i]; d[k++] = parts.vy[i]; d[k++] = parts.mat[i]; k++; }
      gl.bindBuffer(gl.ARRAY_BUFFER, chunks.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * 8);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(P.chunk); gl.bindVertexArray(chunks.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND);
    }

    // full-size surface
    into(R.g); use(P.surf); bind('uS0', R.stat.tex[0]); bind('uS1', R.stat.tex[1]); bind('uC', R.chunk.t); gl.uniform1f(cur.u.uCs, Q.chunk); gl.uniform2f(cur.u.uRes, R.g.w, R.g.h); tri();
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    sn = 0;
    for (let i = 0; i < cubes.n; i++) addSprite(CUBES[cubes.variant[i] % 3], cubes.x[i], cubes.y[i], cubes.rot[i], 1);
    for (let i = 0; i < bake.actors.length; i++) { const a = bake.actors[i]; addSprite(a.frame, a.x, a.y, 0, a.face === -1 ? -1 : 1); }
    addSprite(frames[hero.frame] ? hero.frame : 'kengo.stand', hero.x, hero.y, 0, hero.face === -1 ? -1 : 1);
    drawSprites();

    // coarse copy and distance field (before the bulb is drawn: it must not shadow itself)
    gl.disable(gl.BLEND);
    into(R.coarse); use(P.coarse); bind('uG0', R.g.tex[0]); bind('uG1', R.g.tex[1]); tri();
    into(R.jA); use(P.seed); bind('uT', R.coarse.t); tri();
    use(P.flood); let a = R.jA, b = R.jB; for (let j = 32; j >= 1; j >>= 1) { into(b); bind('uT', a.t); gl.uniform1i(cur.u.uJ, j); tri(); const s = a; a = b; b = s; }
    into(R.dist); use(P.dist); bind('uT', a.t); bind('uC', R.coarse.t); tri();

    // the bulb and its cord, in front
    const L0 = lights[0], bulb = L0 && frames.bulb && L0.movable !== false ? frames.bulb : null;
    if (bulb) {
      const an = (bake.lights[0] && bake.lights[0].anchor) || { x: L0.x, y: -10 }; let dx = an.x - L0.x, dy = an.y - L0.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const top = Math.min(bulb.ay - 4, l);
      into(R.g); gl.enable(gl.BLEND); use(P.cord); gl.uniform4f(cur.u.uE, L0.x + dx * top, L0.y + dy * top, an.x, an.y); gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      addSprite('bulb', L0.x, L0.y, Math.atan2(dx, -dy), 1); drawSprites();
    }

    light(); while (warm > 0) { bounce(); warm--; }

    into(R.out); use(P.shade); gl.uniform2f(cur.u.uRes, R.g.w, R.g.h); bind('uG0', R.g.tex[0]); bind('uG1', R.g.tex[1]); bind('uWA', tex.wallA); bind('uWR', tex.wallR); bind('uFar', tex.far); bind('uFg', tex.fg); bind('uV0', R.sight.tex[0]); bind('uV1', R.sight.tex[1]); bind('uP', R.casc[0].t); bind('uE', R.glow.t); bind('uH', R.coarse.tex[1]); bind('uBk', R.back.t);
    gl.uniform2f(cur.u.uPs, W / Q.probe, 768 / Q.probe); gl.uniform1i(cur.u.uCn, Q.contact); gl.uniform3f(cur.u.uAmb, amb[0], amb[1], amb[2]); gl.uniform1f(cur.u.uT, t % 64); gl.uniform1f(cur.u.uBulb, bulb ? L0.radius : 0); setLights(); tri();
    if (R.out) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.out.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, R.out.w, R.out.h, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.LINEAR); into(null); }

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(P.hud); for (let i = 0; i < GUT; i++) gut[i] = hero.gut[i]; gl.uniform1fv(cur.u.uGut, gut); gl.uniform1f(cur.u.uHearts, hero.hearts); gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
    if (timing) gl.endQuery(timer.TIME_ELAPSED_EXT);
  }

  const one = new Uint8Array(4);
  return { draw, finish() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); gl.finish(); }, setQuality, stats };
}
