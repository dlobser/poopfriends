// All GLSL. Everywhere: world units, x right, y DOWN, z toward the viewer; textures have row 0 at the top (only passes that draw to
// the screen or to the mask flip). Colours are sRGB in textures, lit in linear light, written out as sRGB, premultiplied.

export const NOISE = `
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p),u=p-i; u=u*u*u*(u*(u*6.-15.)+10.); return mix(mix(h12(i),h12(i+vec2(1,0)),u.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),u.x),u.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+17.; a*=.5; } return s/.9375; }
`;

export const VIG = `
float vig(vec2 s){ s=s*2.-1.; return 1.-.13*smoothstep(.5,1.9,dot(s,s)); }
`;

/** How dark the room is. uSp: the round light on somebody (x, y, radius) and the dark, 0..1. uTn: the colour of the dark, and how much of it there is with the lights on */
export const NIGHT = `
uniform vec4 uSp,uTn;
float ring(vec2 d){ return uSp.z>0.?smoothstep(1.,.25,length(d)/uSp.z):0.; }
vec3 tone(float g){ return mix(vec3(1.),uTn.rgb,max(uTn.a,1.-g)); } // what is darker has more of the colour
vec3 night(vec3 c,float D,float glow){ float m=max(c.r,max(c.g,c.b)),k=glow*smoothstep(.68,.96,m),f=mix(1.,mix(.26,.96,k),D); return c*f*mix(tone(f),vec3(1.),k*.7); } // lamps and neon stay lit
`;

/** One light for everything: a soft key from the upper left, sky above, ground below, a rim, a clear coat that mirrors a window.
    The window idea is poofighter/js/render/shade.js, the lobe is sketches/flushed/climb/render.js. */
export const LIGHT = `
const vec3 L=vec3(-.5298,-.5494,.6463);
uniform vec3 uKey,uSky,uGnd;
vec3 lin(vec3 c){ return c*(c*(c*.3053+.6822)+.0125); }
vec3 srgb(vec3 c){ c=c/(1.+max(c-.72,0.)*.62); return pow(clamp(c,0.,1.),vec3(.4545)); }
float lobe(float nh,float a){ a*=a; float d=nh*nh*(a-1.)+1.; d=a/d; return d*d; }
/* m: rough shine coat subsurface. key: how much of the key light arrives. occ: how open it is. -> diffuse in rgb, highlights in spc */
vec3 lit(vec3 al,vec3 N,vec4 m,float key,float occ,out vec3 spc){
  float nl=dot(N,L),w=.10+.5*m.w; vec3 wr=vec3(w*1.35,w*.85,w*.7);
  vec3 dif=uKey*max((nl+wr)/(1.+wr),0.)*key;
  vec3 amb=mix(uGnd,uSky,.5-.5*N.y)*(.72+.28*N.z)*occ;
  float e=1.-clamp(N.z,0.,1.),rim=e*e*e*clamp(.32+.6*N.x,0.,1.);
  vec3 c=al*(dif+amb)+al*al*dif*.22*m.w+rim*uSky*(al*.7+.06)*occ*.8;
  float nh=max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),on=smoothstep(-.02,.15,nl)*key;
  spc=uKey*(on*lobe(nh,.05+m.x*m.x*.8)*mix(1.5,.035,sqrt(m.x))*m.y);
  if(m.z>.02){ // the coat: a two-pane window up on the left, a dim room elsewhere
    vec3 r=vec3(2.*N.z*N.xy,2.*N.z*N.z-1.); vec3 T=vec3(.7198,-.6942,0.),B=vec3(.4486,.4652,.7631);
    float f=dot(r,L); vec2 q=vec2(dot(r,T),dot(r,B))/max(f,.05); vec2 a=smoothstep(vec2(.42,.32),vec2(.26,.18),abs(q));
    float win=a.x*a.y*step(0.,f)*(1.-.7*smoothstep(.07,.03,abs(q.x))),fr=.05+.95*e*e*e*e;
    c*=1.-.12*m.z; spc+=m.z*(uKey*win*.62*key+uSky*(fr*1.1+.02)*(.35+.65*smoothstep(.6,-.8,r.y))*occ); }
  return c; }
`;

/* ------------------------------------------------------------------ the set: sky, wall, floor, and every shadow and reflection on them */
// The set is where art/lens.js says it is: pictures standing at depths behind the stage plane, and the floor as the camera sees it at rest. uE: the camera's eye (x, y,
// distance from the stage plane); every pixel's ray is followed to each of them, so a pan slides the near over the far and a push lets the wall hang back.
// The friends stand on the stage plane: their silhouettes (uMask) are thrown on the floor behind them and the wall by the same key light that lights them, darken
// the floor they stand on, and are mirrored (uMir, in colour) in a floor that shines.
export const BACK_FS = `${NOISE}${VIG}${NIGHT}
uniform sampler2D uLy[3]; uniform vec4 uRc[3]; uniform vec3 uZs; uniform sampler2D uFl,uMask,uMir; uniform vec4 uFr; uniform vec2 uRes; uniform vec3 uSky0,uSky1,uDirt,uE; uniform vec4 uCam,uMk,uLn,uOn; uniform float uGloss,uGlow; uniform vec4 uDp[8],uDq[8]; uniform int uDn; out vec4 o; // uDp, uDq: who stands off the stage plane: left, right, top and foot in the frame; depth, how many times smaller, opacity
// uRc: a picture's corner and size, in units at its depth uZs. uFr: the floor picture's first row and height, floor line, wall's depth. uLn: W H D, eye y at rest. uOn: how many pictures, floor there, a wall to cast on, reflections
void lay(int i,vec2 u,inout vec3 c){ vec4 t=i==0?texture(uLy[0],u):i==1?texture(uLy[1],u):texture(uLy[2],u); t*=i>0?step(0.,min(u.x,u.y))*step(max(u.x,u.y),1.):1.; c=c*(1.-t.a)+t.rgb; } // the wall goes on past its edges, nothing else does
float in01(vec2 q){ vec2 e=smoothstep(vec2(0.),vec2(.02),q)*smoothstep(vec2(1.),vec2(.98),q); return e.x*e.y; }
float sil(vec2 w,float wide){ vec2 q=(w-uMk.xy)*uMk.zw+.5; vec4 m=tx(uMask,q); return m.a*in01(q)*mix(1.12,1.,wide); }
/* 1 where p is in the box round somebody, with soft edges */
float box(int i,vec2 p){ vec4 b=uDp[i]; return smoothstep(b.x-34.,b.x+6.,p.x)*smoothstep(b.y+34.,b.y-6.,p.x)*smoothstep(b.z-34.,b.z+6.,p.y); }
/* the silhouette of one of those, at x and h over the floor in the plane they stand on: their own place in the frame */
float own(int i,float x,float h){ vec4 b=uDp[i]; float k=uDq[i].y; vec2 p=vec2(uE.x+(x-uE.x)/k,uE.y+(uFr.z-h-uE.y)/k); if(p.x<b.x-12.||p.x>b.y+12.||p.y<b.z-12.) return 0.; return tx(uMask,(p-uMk.xy)*uMk.zw+.5).r*uDq[i].z; }
void main(){
  vec2 s=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes,w=uCam.xy+(s-.5)*uCam.zw; vec3 c=mix(uSky0,uSky1,smoothstep(0.,.8,w.y/uLn.y)); float FY=uFr.z,zw=uFr.w,pxu=uRes.y/uCam.w;
  vec3 P=vec3(uE.xy+(w-uE.xy)*(uE.z+uZs.x)/uE.z,0.); vec2 u0=(P.xy-uRc[0].xy)/uRc[0].zw,u1=(uE.xy+(w-uE.xy)*(uE.z+uZs.y)/uE.z-uRc[1].xy)/uRc[1].zw,u2=(uE.xy+(w-uE.xy)*(uE.z+uZs.z)/uE.z-uRc[2].xy)/uRc[2].zw;
  float dn=max(w.y-uE.y,.01),t=(FY-uE.y)/dn,z=uE.z*(t-1.),yw=uE.y+(FY-uE.y)*uE.z/(uE.z+zw),fl=smoothstep(-2.,2.,(w.y-yw)*pxu); // the row where floor and wall meet
  z=min(z,zw); float X=uE.x+(w.x-uE.x)*(1.+z/uE.z),k=uLn.z/(uLn.z+z),hx=uLn.x*.5+(X-uLn.x*.5)*k,hy=uLn.w+(FY-uLn.w)*k; float fu=abs(hx/uLn.x); fu=fu>1.?2.-fu:fu; vec4 ft=texture(uFl,vec2(fu,(hy-uFr.x)/uFr.y));
  if(uOn.x>.5) lay(0,u0,c); float far=uZs.x>zw+1.?1.:0.; if(uOn.x>1.5&&far>.5) lay(1,u1,c); // behind the floor's far end
  if(uOn.z>0.&&fl<1.){ float up=FY-(uE.y+(w.y-uE.y)*(1.+zw/uE.z)),x=uE.x+(w.x-uE.x)*(1.+zw/uE.z); float w_=sil(vec2(x-.82*zw,FY-up-.85*zw),1.); for(int i=0;i<uDn;i++){ float d=zw-uDq[i].x; w_=max(w_,own(i,x-.82*d,up+.85*d)); } c*=1.-.42*min(w_,1.); }
  if(fl>0.){ float fa=uOn.y>.5?ft.a:1.; vec3 f=uOn.y>.5?ft.rgb:uDirt*(.8+.25*smoothstep(400.,-600.,z));
    if(uOn.w>0.&&z<0.){ float hh=(FY-uE.y)*(-z)/(uE.z+z); vec2 r=vec2(uE.x+(X-uE.x)*uE.z/(uE.z+z),FY-hh),q=(r-uMk.xy)*uMk.zw+.5; q.x+=(vn(vec2(X,z)*.03)-.5)*.012; float in_=1.; for(int i=0;i<uDn;i++) in_*=1.-box(i,r); vec4 m=textureLod(uMir,q,clamp(hh*.02,0.,3.5))*in01(q)*in_; float fr=uGloss*.52*exp(-hh/300.); f=f*(1.-m.a*fr)+m.rgb*fr*.92; }
    if(uOn.w>0.) for(int i=0;i<uDn;i++){ float zf=uDq[i].x; if(z>=zf) continue; float hh=(FY-uE.y)*(zf-z)/(uE.z+z); vec2 r=vec2(uE.x+(X-uE.x)*uE.z/(uE.z+z),uE.y+(FY-hh-uE.y)/uDq[i].y); float bx=box(i,r); if(bx<=0.) continue; vec2 q=(r-uMk.xy)*uMk.zw+.5; q.x+=(vn(vec2(X,z)*.03)-.5)*.012; vec4 m=textureLod(uMir,q,clamp(hh*.02,0.,3.5))*in01(q)*bx; float fr=uGloss*.52*exp(-hh/300.); f=f*(1.-m.a*fr)+m.rgb*fr*.92; }
    float h=max(z,0.)*.85,cs=z>0.?sil(vec2(X-.82*z,FY-h-6.),smoothstep(20.,90.,h))*exp(-h/330.)*smoothstep(0.,14.,z):0.;
    float a=z/(z>0.?70.:52.),ct=sil(vec2(X,FY-9.),1.)*exp(-a*a),near=sil(vec2(X,FY-5.),0.)*exp(-a*a*7.);
    for(int i=0;i<uDn;i++){ float d=z-uDq[i].x,b=d/(d>0.?70.:52.),e=exp(-b*b); if(d>0.){ float g=d*.85; cs=max(cs,own(i,X-.82*d,g+6.)*exp(-g/330.)*smoothstep(0.,14.,d)); } if(e>.01){ float m=own(i,X,8.); ct=max(ct,m*e); near=max(near,m*exp(-b*b*7.)); } }
    f*=mix(vec3(1.),vec3(.40,.32,.40),clamp(.62*cs,0.,1.))*mix(vec3(1.),vec3(.34,.26,.34),clamp(.75*ct+.35*near,0.,1.)); c=c*(1.-fl*fa)+f*fl; } // a round floor (the moon) is empty over its edge
  if(uOn.x>1.5&&far<.5) lay(1,u1,c); if(uOn.x>2.5) lay(2,u2,c);
  { float g=dot(c,vec3(.35,.5,.15)),far_=clamp(z/zw,0.,1.)*fl+1.-fl; c=mix(c,vec3(g)*.96+.02,.10*far_); } // a little quieter than the play in front of it
  { float open=uOn.z>0.?1.:.45,k=mix(ring((w-uSp.xy)*vec2(1.,.92))*open,ring(vec2(w.x-uSp.x,(w.y-FY-4.)*2.9)),fl),D=clamp(uSp.w*(1.-.94*k),0.,1.); D=min(1.,D+.16*uSp.w*smoothstep(.42,.05,s.y)*(1.-k)); D*=1.-.17*fl; c=night(c,D,uGlow)*(1.+.10*k*uSp.w); } // darkest at the top, where the words are
  c*=vec3(1.03,1.015,.99)+(.5-s.x-s.y)*.05; o=vec4(c*vig(s)+(h12(gl_FragCoord.xy)-.5)/255.,1.); }`;

/** what stands on the stage in plain colours, small: for the floor to mirror */
export const FLAT_FS = () => `${VARY} out vec4 o;
void main(){ vec4 a; if(vK==0){ a=textureLod(uA,clamp(uv,vB.xy,vB.zw),vLod); a.rgb*=vT.rgb*.88; } else if(vK==2) a=tx(uFig,uv); else if(vK==3) a=vec4(vT.rgb,1.)*step(abs(vL.y),vS.y*.4); else discard; o=a*vT.a; }`;
/** a finished picture on a quad (what is close to the lens; bubbles, cards). uV: its corners, clip space. uC: opacity; a colour instead of its own (or -1); uL: how much softer, in mips */
export const WORD_VS = `uniform vec2 uV[4]; out vec2 uv; void main(){ uv=vec2(gl_VertexID&1,gl_VertexID>>1); gl_Position=vec4(uV[gl_VertexID],0.,1.); }`;
export const QUAD_FS = `${NIGHT}in vec2 uv; uniform float uGlow; uniform sampler2D uP; uniform vec4 uC; uniform vec2 uL; out vec4 o; void main(){ vec4 c=texture(uP,uv*vec2(uL.y,1.),uL.x)*(uL.y<1.?smoothstep(1.,.75,uv.x):1.); if(uC.y>=0.) c.rgb=uC.yzw*c.a; if(c.a>.002) c.rgb=night(c.rgb/c.a,uSp.w,uGlow)*c.a; o=c*uC.x; }`;

/* ------------------------------------------------------------------ everything that stands or flies, one stream of quads */
// modes: 0 sprite of the atlas, 2 a live figure, 3 rope, 4 pip, 5 halo, 6 placeholder, 7 light: added to what is there (its own opacity is almost nothing)
export const SPR_VS = `${NIGHT}
layout(location=0) in vec4 a0; // x y angle flip
layout(location=1) in vec4 a1; // uv box: u v du dv
layout(location=2) in vec4 a2; // size and anchor, units (already scaled)
layout(location=3) in vec4 a3; // glow, stands off the stage plane, how little the dark does to it, layer + 8 mode
layout(location=4) in vec4 a4; // tint, opacity
layout(location=5) in vec4 a5; // rough shine coat subsurface; for a figure: the light it catches
uniform vec4 uV; uniform vec2 uAs; uniform float uPx; // centre and units -> clip; atlas size; screen px per unit
out vec2 uv; out vec2 vL; out vec2 vW; flat out vec4 vR,vB,vS,vT,vM,vG; flat out float vLod; flat out int vK;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1),l=q*a2.xy-a2.zw; vL=l; float f=a0.w<0.?-1.:1.; l.x*=f; float c=cos(a0.z),s=sin(a0.z);
  vec2 w=a0.xy+vec2(c*l.x-s*l.y,s*l.x+c*l.y); vW=w; uv=a1.xy+q*a1.zw;
  int k=int(a3.w+.5); vK=k>>3; float ly=float(k&7);
  vec2 tp=a1.zw*uAs/max(a2.xy*uPx,vec2(1e-4)); vLod=clamp(log2(max(min(tp.x,tp.y),1e-3))+(ly<.5?1.15:0.),0.,3.); // what is behind is a little out of focus
  vec2 in_=.5*exp2(vLod)/uAs; vB=vec4(a1.xy+in_,a1.xy+a1.zw-in_); vR=vec4(c,s,f,ly); vS=a2; vG=a3; vT=a4; vM=a5;
  { vec2 m=a0.xy+(vK==0||vK==2||vK==6?a2.xy*.5-a2.zw:vec2(0.)); float D=uSp.w*(1.-.9*ring((m-uSp.xy)*vec2(1.,.6))); vG.z=mix(1.,vK==2?.80:ly>3.5?.86:.60,D*(1.-clamp(a3.x+a3.z,0.,1.))); } // the friends stay easy to see in the dark, things less so
  gl_Position=vec4((w-uV.xy)*uV.zw,0.,1.); }`;

const VARY = `in vec2 uv; in vec2 vL; in vec2 vW; flat in vec4 vR,vB,vS,vT,vM,vG; flat in float vLod; flat in int vK;
uniform sampler2D uA,uR,uFig;`;

/** the silhouettes: r everything from layer 1 up, g from layer 2 up, b layer 3, a all of it that stands on the stage plane (blurred wider later) */
export const MASK_FS = `${VARY} out vec4 o;
void main(){ float a; 
  if(vK==0) a=smoothstep(.0,.6,textureLod(uA,clamp(uv,vB.xy,vB.zw),vLod).a); else if(vK==2) a=tx(uFig,uv).a; else if(vK==3) a=.7; else if(vK==6) a=1.; else discard;
  a*=vT.a; o=vec4(vR.w>.5?a:0.,vR.w>1.5?a:0.,vR.w>2.5?a:0.,vG.y>.5?0.:a); }`;

export const BLUR_FS = `uniform sampler2D uT; uniform vec4 uD; out vec4 o; // uD: step of the narrow blur, of the wide one
void main(){ vec2 px=1./vec2(textureSize(uT,0)),p=gl_FragCoord.xy*px; vec4 s=tx(uT,p); float w=1.;
  for(int i=1;i<6;i++){ float x=float(i)*.5,k=exp(-x*x*.5); vec2 a=uD.xy*x*px,b=uD.zw*x*px;
    s+=k*vec4(tx(uT,p+a).rgb+tx(uT,p-a).rgb,tx(uT,p+b).a+tx(uT,p-b).a); w+=2.*k; } o=s/w; }`;

const CRACK = `/* cracks: borders of wobbly cells, only some of them, more as the damage grows. xy: which way the border lies, z: distance to it, w: how sure */
vec4 crack(vec2 p,float sd,float dmg){
  p+=(vec2(vn(p*.16+sd),vn(p*.16+sd+40.))-.5)*9.; p=p/25.+sd*7.3; vec2 n=floor(p),f=p-n,mg,mr; float md=9.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),r=g+.12+.76*h22(n+g)-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; } }
  float b=9.; vec2 bd=vec2(0.),id=vec2(0.);
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=mg+vec2(x,y),r=g+.12+.76*h22(n+g)-f,e=r-mr; if(dot(e,e)<1e-5)continue; e=normalize(e); float d=dot(.5*(mr+r),e); if(d<b){ b=d; bd=e; id=2.*n+mg+g; } }
  return vec4(bd,b*25.,smoothstep(0.,.18,dmg*1.25-h12(id+3.))); }
`;

/** mud: what poop is made of (muck.js), or nothing: then it is glazed clay like the rest. A record whose glow is -1 is poop */
export const SPR_FS = (relief, mud = '') => `${VARY}${NOISE}${VIG}${LIGHT}${NIGHT}${mud}
uniform sampler2D uMask; uniform vec4 uMk; uniform vec2 uRes; out vec4 o;
void main(){
  vec2 s=gl_FragCoord.xy/uRes; float vg=vig(s),al=vT.a; vec2 mq=(vW-uMk.xy)*uMk.zw+.5; vec3 spc,nt=vG.z*tone(vG.z);
  if(vK==7){ vec4 a=textureLod(uA,clamp(uv,vB.xy,vB.zw),vLod)*al; if(a.a<.002)discard; o=vec4(max(a.rgb*vT.rgb*vg+(h12(gl_FragCoord.xy)-.5)/255.,0.),a.a*.10); return; } // light
  if(vK==0||vK==6){
    vec2 u=clamp(uv,vB.xy,vB.zw); vec4 a,r; vec3 N; float h=.5,wet=0.;
    if(vK==0){ a=textureLod(uA,u,vLod); if(a.a<.004)discard; r=textureLod(uR,u,vLod)/a.a; a.rgb/=a.a; h=r.a; N=r.rgb*2.-1.; float ln=length(N); N/=max(ln,.05); wet=clamp((.93-ln)*5.,0.,1.)*(m_clear()?1.:smoothstep(.85,1.,a.a)); } // the art says with the normal's length how glazed a spot is: 1 matt, .7 glazed
    else { vec2 e=vS.xy*.5-abs(vL); float d=min(e.x,e.y); a=vec4(1.,.28,.62,smoothstep(0.,1.5,d)); if(fract((vL.x+vL.y)/22.)<.5)a.rgb*=.8; N.xy=(e.x<e.y?vec2(sign(vL.x),0.):vec2(0.,sign(vL.y)))*smoothstep(7.,0.,d)*.7; }
${mud ? '    if(vG.x<-.5){ mud(a.rgb,N,vL,h,vS.x*.37); wet*=.10; }\n' : ''}    vec4 m=vM; m.xyz=mix(m.xyz,vec3(min(m.x,.16),max(m.y,.85),max(m.z,.7)),wet); vec3 t=vT.rgb; 
    float lz=min(dot(N.xy,N.xy),.98); N.z=sqrt(1.-lz); N.xy*=inversesqrt(max(dot(N,N),1e-4)); N.x*=vR.z; N.xy=vec2(vR.x*N.x-vR.y*N.y,vR.y*N.x+vR.x*N.y);
    vec4 mk=tx(uMask,mq-vec2(5.,8.)*uMk.zw);
    float over=vR.w<.5?mk.r*.75:vR.w<1.5?mk.g*.8:vR.w<2.5?mk.b*.85:0.;
    float key=1.-over*.78,occ=(1.-over*.45)*(vR.w>.5&&vR.w<1.5?1.-.22*mk.a:1.);
${relief ? `    if(vK==0&&vR.w>.5&&vR.w<3.5){ // the relief throws small shadows on itself
      vec2 d=normalize(L.xy); d=vec2(vR.x*d.x+vR.y*d.y,-vR.y*d.x+vR.x*d.y); d.x*=vR.z; vec2 st=d*vB_scale(); float sh=0.;
      for(int i=0;i<${relief};i++){ float g=i==0?3.5:i==1?8.:15.; vec2 v=u+st*g; if(v.x<vB.x||v.y<vB.y||v.x>vB.z||v.y>vB.w)break; vec4 e=textureLod(uR,v,vLod+.5); float ea=textureLod(uA,v,vLod+.5).a; sh=max(sh,smoothstep(.4,3.4,(e.a-h*ea)*50.-g*.62*ea)*(1.-g*.03)); }
      key*=1.-.7*sh; }
` : ''}    vec3 c=lin(clamp(a.rgb*t,0.,1.)); vec3 w=lit(c,N,m,key,occ,spc);
    if(vG.x>.004){ float g=vG.x,f=N.z*N.z; vec3 hot=c/max(max(c.r,max(c.g,c.b)),.04); w=mix(w,w*.45+(c*.55+hot*hot*vec3(1.,.86,.58)*(.12+.55*f))*(.5+.6*g),min(g,1.)*.85); }
    vec3 C=srgb(w+spc); float cover=a.a*al,see=m.z>.88?1.:0.,sa=see*max(spc.r,max(spc.g,spc.b))*smoothstep(0.,.12,a.a)*al*(1.-a.a);
    o=vec4(C*cover+see*pow(min(spc,1.),vec3(.6))*(1.-a.a)*smoothstep(0.,.12,a.a)*al*.8,min(cover+sa*.5,1.)); o.rgb*=vg*nt; return; }
  if(vK==2){ vec4 a=tx(uFig,uv); if(a.a<.004)discard; vec4 km=tx(uMask,mq-vec2(5.,8.)*uMk.zw); float g=vR.w<1.5?km.g:vR.w<2.5?km.b:0.; a*=al; o=vec4(a.rgb*vT.rgb*mix(vec3(1.),vec3(.60,.55,.60),g*.8)*vg*nt*(1.+.34*vM.rgb),a.a); return; }
  if(vK==3){ // a rope of clay: round, lit, faintly twisted
    vec2 q=vL; float r=vS.y*.5-1.; q.x=max(abs(q.x)-(vS.x*.5-r-1.),0.); float d=length(q),a=smoothstep(r+.6,r-.6,d); if(a<=0.)discard;
    float y=clamp(vL.y/r,-1.,1.); vec3 N=vec3(0.,y*.95,0.); N.y+=.10*sin((vL.x+vL.y*1.2)*.42); N.z=sqrt(max(1.-N.y*N.y,.05)); N.xy=vec2(vR.x*N.x-vR.y*N.y,vR.y*N.x+vR.x*N.y);
    vec3 w=lit(lin(vT.rgb),N,vM,1.,1.,spc); a*=al; o=vec4(srgb(w+spc)*a*vg*nt,a); return; }
  if(vK==4){ float r=vS.x*.5-3.,d=length(vL),a=smoothstep(r+.7,r-.7,d),sh=smoothstep(r+3.,r-1.,length(vL-vec2(1.,1.5)))*.34; // a white pip with a little shadow
    vec3 N=vec3(vL/r,0.); N.z=sqrt(max(1.-dot(N.xy,N.xy),.05)); vec3 w=lit(lin(vT.rgb),N,vM,1.,1.,spc); a*=al; sh*=al*(1.-a); o=vec4(srgb(w+spc)*a*vg,a+sh); return; }
  float d=length(vL)/(vS.x*.5),g=max(1.-d,0.); g=g*g*(1.+1.6*g*g)*vG.x*al; o=vec4(vT.rgb*g*.75,g*.12); }`
  .replace('void main(){\n  vec2 s=gl', `bool m_clear(){ return vM.z>.88; } // glass, bubbles, water: highlights stand on them even where one sees through
vec2 vB_scale(){ return (vB.zw-vB.xy)/max(vS.xy,vec2(1.)); } // uv for one unit
void main(){\n  vec2 s=gl`);

/* ------------------------------------------------------------------ wet poop */
/** field: r the grid as it came, g a soft blur of it, b a wide one. Two passes at the grid's own size. */
export const FIELD_FS = `uniform sampler2D uT; uniform ivec2 uDir; uniform int uFirst; out vec4 o;
vec3 at(ivec2 p,ivec2 m){ vec4 t=texelFetch(uT,clamp(p,ivec2(0),m),0); return uFirst==1?t.rrr:t.rgb; }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(uT,0)-1; vec3 c=at(p,m),s=c,w=vec3(1.);
  for(int i=1;i<16;i++){ vec3 k=exp(-float(i*i)*vec3(99.,.11,.0145)); s+=k*(at(p+uDir*i,m)+at(p-uDir*i,m)); w+=2.*k; } o=vec4(s/w,1.); }`;

export const FLUID_VS = `uniform vec4 uV,uBox,uCut; out vec2 vW; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); q=mix(uCut.xy,uCut.zw,q); vW=uBox.xy+q*uBox.zw; gl_Position=vec4((vW-uV.xy)*uV.zw,0.,1.); }`;
export const FLUID_FS = `in vec2 vW; ${NOISE}${VIG}${LIGHT}${NIGHT}${CRACK}
uniform sampler2D uField,uMask,uMir; uniform vec4 uBox,uMk,uK,uG,uPool; uniform vec3 uCol; uniform vec2 uRes; uniform vec4 uCut; out vec4 o; // uPool: the floor line, how much of what stands on it shows in a pool. uK: time, px per unit, skin. uG: cells, seed, layer.
vec3 spline(vec2 q){ // cubic B-spline from four linear taps: the grid must not show
  q-=.5; vec2 i=floor(q),u=q-i,w0=(1.-u)*(1.-u)*(1.-u)/6.,w1=(4.-6.*u*u+3.*u*u*u)/6.,w3=u*u*u/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/uG.xy,b=(i+1.5+w3/g1)/uG.xy;
  return (tx(uField,a).rgb*g0.x+tx(uField,vec2(b.x,a.y)).rgb*g1.x)*g0.y+(tx(uField,vec2(a.x,b.y)).rgb*g0.x+tx(uField,b).rgb*g1.x)*g1.y; }
float inv(float f){ f=clamp(f,.004,.996); return log(f/(1.-f))*.5875; }
void main(){
  vec2 p=vW-uBox.xy,cell=uBox.zw/uG.xy,q=p/cell; float cs=.5*(cell.x+cell.y),t=uK.x,skin=uK.z; vec3 F=spline(q); if(F.r<.03&&F.g<.05)discard;
  vec2 e=vec2(.9,0.); vec3 gx=(tx(uField,(q+e)/uG.xy).rgb-tx(uField,(q-e)/uG.xy).rgb)/(1.8*cell.x),gy=(tx(uField,(q+e.yx)/uG.xy).rgb-tx(uField,(q-e.yx)/uG.xy).rgb)/(1.8*cell.y);
  vec2 g1=vec2(gx.r,gy.r),g2=vec2(gx.g,gy.g); float l1=length(g1);
  float d1=(F.r-.5)/max(l1,.35/cs*.12),d2=inv(F.g)*2.13*cs,d3=inv(F.b)*5.9*cs; // units inside the surface: exact at the edge, rough deep down
  float d=mix(d1,max(d2,min(d1,6.)),smoothstep(3.,9.,d1)); float deep=max(mix(d,d3,smoothstep(16.,40.,d2)),0.);
  float aa=.75/uK.y,a=smoothstep(-aa,aa,d1); if(a<=0.)discard;
  vec2 out_=-(g1*.35+g2); out_/=max(length(out_),1e-5);                                                        // which way the surface lies
  float R=min(15.,1.9*cs+4.),k=1.-clamp(d/R,0.,1.); vec2 P=p+uG.z*31.; float n1=fbm(P*.017+vec2(t*.018,-t*.03)),n2=vn(P*.05+vec2(n1*3.,t*.09));
  float cr_=0.; vec3 N=vec3(out_*k*k*.96,0.);
  vec2 wq=P*.019+vec2(t*.08,-t*.05); float w0=vn(wq); N.xy+=vec2(w0-vn(wq+vec2(.4,0.)),w0-vn(wq+vec2(0.,.4)))*(.36+skin*.5)*(1.-k*.6); // it is never quite flat
  vec3 col=lin(uCol); float lum=dot(col,vec3(.3,.6,.1)); col=mix(col,col*col/max(lum,.03),.12);
  float dark=1.-exp(-deep/85.); col*=mix(.92,.46,dark); 
  float swirl=smoothstep(.42,.60,fbm(P*vec2(.012,.020)+n1*2.2+vec2(0.,-t*.02))); col*=mix(.89,1.10,swirl)*(.95+.10*n2);
  vec2 bq=(P+vec2(0.,t*2.5))/46.,bi=floor(bq),bh=h22(bi+3.); if(bh.x>.62){ vec2 b=(bq-bi-.28-.44*h22(bi+9.))*46.; float r=1.6+2.6*bh.y,l=length(b),in_=smoothstep(r+.7,r-.7,l)*smoothstep(9.,18.,d)*(1.-skin); N.xy=mix(N.xy,b/r*.7,in_); col*=1.+.16*in_; } // slow bubbles
  float rough=mix(.17,.80,smoothstep(0.,.7,skin)),shine=mix(.95,.10,smoothstep(0.,.6,skin)),coat=mix(.62,0.,smoothstep(0.,.55,skin)),key=1.,gap=0.;
  if(skin>.01){ // it dries from the top down: paler, dull, then it splits
    float s=skin*smoothstep(30.+130.*skin,8.,deep); col=mix(col,mix(col,vec3(dot(col,vec3(.33))),.25)*1.35+.018,s);
    float c=smoothstep(.12,.95,s); if(c>.01){ vec4 ck=crack(p*.86+uG.z,uG.z,c*.92); float wd=(.35+1.7*c)*ck.w; gap=smoothstep(wd+.8,wd-.5,ck.z)*ck.w; float lip=smoothstep(wd+5.,wd,ck.z)*ck.w; N.xy+=ck.xy*lip*.7*c; } }
  float wall=1.,pool=smoothstep(uPool.x-9.,uPool.x+5.,vW.y); N.xy*=mix(1.,.30,pool*smoothstep(1.,6.,d)); // what lies on the floor is seen from above: flat
  N.xy*=min(1.,.97/max(length(N.xy),1e-4)); N.z=sqrt(max(1.-dot(N.xy,N.xy),.04));
  vec2 mq=(vW-vec2(5.,8.)-uMk.xy)*uMk.zw+.5; vec4 mk=tx(uMask,mq); float over=uG.w<1.5?mk.g:uG.w<2.5?mk.b:0.; key*=1.-.7*over;
  vec3 spc,c=lit(col*(1.-.62*gap),N,vec4(rough,shine,coat,.42),key,wall*(1.-.35*over),spc); c*=mix(.86,1.,wall);
  float up=smoothstep(.25,.85,-out_.y)*(1.-skin)*mix(.42,.8,smoothstep(14.,40.,d+d2))*(1.-.55*pool); // the wet line along the top, broken up as it moves
  float br=.45+.55*vn(vec2(p.x*.035-t*.28,3.+uG.z)); spc+=(uKey*.60+uSky*.35)*exp(-(d-4.2)*(d-4.2)*.16)*up*br*key; c+=col*uSky*1.1*exp(-d/7.)*up*key;
  spc+=uKey*.22*exp(-(d-6.)*(d-6.)*.10)*smoothstep(.45,.95,-out_.x)*(1.-skin)*key*(.4+.6*n2);
  if(pool>0.&&uPool.y>0.){ float hh=max(vW.y-uPool.x+7.,0.)*2.6; vec2 r=vec2(vW.x+N.x*14.+(n1-.5)*8.,uPool.x-hh); vec4 m=textureLod(uMir,(r-uMk.xy)*uMk.zw+.5,1.+hh*.012); float w=pool*smoothstep(1.,7.,d)*(1.-skin); c=c*(1.-.30*m.a*w)+lin(m.rgb)*.42*w; spc+=uSky*.10*w*(1.-m.a)*(.6+.8*n2); }
  spc*=1.-gap; float see=mix(.90,.96,smoothstep(0.,12.,d)); see=mix(see,.986,max(smoothstep(12.,46.,d),skin*.8)); see=max(see,min(1.,max(spc.r,spc.g)*1.2)); // a little see-through, most of all at the surface
  float A=a*see,gn=mix(1.,.60,uSp.w*(1.-.9*ring((vW-uSp.xy)*vec2(1.,.6)))); o=vec4(srgb(c+spc)*vig(gl_FragCoord.xy/uRes)*gn*tone(gn)*A,A); }`;
