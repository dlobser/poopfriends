// All GLSL. Everywhere: world units, x right, y DOWN, z toward the viewer; textures have row 0 at the top (only passes that draw to
// the screen or to the mask flip). Colours are sRGB in textures, lit in linear light, written out as sRGB, premultiplied.

export const NOISE = `
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p),u=p-i; u=u*u*u*(u*(u*6.-15.)+10.); return mix(mix(h12(i),h12(i+vec2(1,0)),u.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),u.x),u.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+17.; a*=.5; } return s/.9375; }
`;

const VIG = `
float vig(vec2 s){ s=s*2.-1.; return 1.-.17*smoothstep(.45,1.9,dot(s,s)); }
`;

/** One light for everything: a soft key from the upper left, sky above, ground below, a rim, a clear coat that mirrors a window.
    The window idea is poofighter/js/render/shade.js, the lobe is sketches/flushed/climb/render.js. */
const LIGHT = `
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

/* ------------------------------------------------------------------ sky, backdrop, the wall's shadow */
export const BACK_FS = `${NOISE}${VIG}
uniform sampler2D uLy[4]; uniform vec4 uAt[4]; uniform vec4 uLk[4],uUp[4]; // u, v at the top left of the screen, how much of the picture the screen spans | lod, there, brightness | how the picture goes on above itself: see sky()
uniform sampler2D uMask,uField; uniform vec2 uRes; uniform vec3 uSky0,uSky1; uniform vec4 uCam,uMk,uFs; uniform float uWall; out vec4 o;
void lay(vec4 t,float b,inout vec4 c){ c+=(1.-c.a)*vec4(t.rgb*b,t.a); }
/* the picture goes on for ever upward: above row k.x the k.y rows below it come again and again, each time k.z further along; k.w: up to there it was
   baked with a fading top, which is made whole again (a wall does not end in mist) */
vec4 sky(sampler2D t,vec2 u,float lod,vec4 k){ float v=u.y; if(k.y>0.&&v<k.x){ float n=floor((k.x-v)/k.y)+1.; u=vec2(u.x+n*k.z,v+n*k.y); }
  vec4 c=textureLod(t,u,lod); return v<k.w?vec4(c.rgb/max(c.a,.02),1.)*vec2(1.-.16*smoothstep(k.w,k.w-1.1,v),1.).xxxy:c; }
void main(){
  vec2 s=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes; vec4 c=vec4(0.);
  if(uLk[3].y>.5) lay(sky(uLy[3],uAt[3].xy+s*uAt[3].zw,uLk[3].x,uUp[3]),uLk[3].z,c);
  if(c.a<.996&&uLk[2].y>.5) lay(sky(uLy[2],uAt[2].xy+s*uAt[2].zw,uLk[2].x,uUp[2]),uLk[2].z,c);
  if(c.a<.996&&uLk[1].y>.5) lay(sky(uLy[1],uAt[1].xy+s*uAt[1].zw,uLk[1].x,uUp[1]),uLk[1].z,c);
  if(c.a<.996&&uLk[0].y>.5) lay(sky(uLy[0],uAt[0].xy+s*uAt[0].zw,uLk[0].x,uUp[0]),uLk[0].z,c);
  if(c.a<.996) lay(vec4(mix(uSky0,uSky1,smoothstep(0.,1.,s.y)),1.),1.,c);
  { float g=dot(c.rgb,vec3(.35,.5,.15)); vec3 q=mix(c.rgb,vec3(g),.12); c.rgb=mix(q,mix(uSky0,uSky1,.5)*.5+.34,.11)*.955; } // air between: a little paler and quieter than the play in front of it
  if(uWall>0.){ vec2 w=uCam.xy+(s-.5)*uCam.zw,q=(w-vec2(24.,34.)-uMk.xy)*uMk.zw+.5; // the light comes from the upper left, so what shades this spot is up and to the left of it
    float a=tx(uMask,q).a,d=smoothstep(.12,.72,tx(uField,(w-vec2(34.,46.))/uFs.xy).y);
    c.rgb*=mix(vec3(1.),vec3(.50,.43,.47),max(a,d*.9)*uWall); }
  c.rgb*=vec3(1.035,1.02,.985)+(.5-s.x-s.y)*.05;
  o=vec4(c.rgb*vig(s)+(h12(gl_FragCoord.xy)-.5)/255.,1.); }`;

/* ------------------------------------------------------------------ everything that stands or flies, one stream of quads */
// modes: 0 sprite of the atlas, 1 a finished still, 2 a live figure, 3 rope, 4 pip, 5 halo, 6 placeholder
export const SPR_VS = `
layout(location=0) in vec4 a0; // x y angle flip
layout(location=1) in vec4 a1; // uv box: u v du dv
layout(location=2) in vec4 a2; // size and anchor, units (already scaled)
layout(location=3) in vec4 a3; // glow, damage, seed, layer + 8 mode
layout(location=4) in vec4 a4; // tint, opacity
layout(location=5) in vec4 a5; // rough shine coat subsurface
uniform vec4 uV; uniform vec2 uAs; uniform float uPx; // centre and units -> clip; atlas size; screen px per unit
out vec2 uv; out vec2 vL; out vec2 vW; flat out vec4 vR,vB,vS,vT,vM,vG; flat out float vLod; flat out int vK;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1),l=q*a2.xy-a2.zw; vL=l; float f=a0.w<0.?-1.:1.; l.x*=f; float c=cos(a0.z),s=sin(a0.z);
  vec2 w=a0.xy+vec2(c*l.x-s*l.y,s*l.x+c*l.y); vW=w; uv=a1.xy+q*a1.zw;
  int k=int(a3.w+.5); vK=k>>3; float ly=float(k&7);
  vec2 tp=a1.zw*uAs/max(a2.xy*uPx,vec2(1e-4)); vLod=clamp(log2(max(min(tp.x,tp.y),1e-3))+(ly<.5?1.15:0.),0.,3.); // what is behind is a little out of focus
  vec2 in_=.5*exp2(vLod)/uAs; vB=vec4(a1.xy+in_,a1.xy+a1.zw-in_); vR=vec4(c,s,f,ly); vS=a2; vG=a3; vT=a4; vM=a5;
  gl_Position=vec4((w-uV.xy)*uV.zw,0.,1.); }`;

const VARY = `in vec2 uv; in vec2 vL; in vec2 vW; flat in vec4 vR,vB,vS,vT,vM,vG; flat in float vLod; flat in int vK;
uniform sampler2D uA,uR,uStill,uFig;`;

/** the silhouettes: r everything from layer 1 up, g from layer 2 up, b layer 3, a = r (blurred wider later) */
export const MASK_FS = `${VARY} out vec4 o;
void main(){ float a; 
  if(vK==0) a=smoothstep(.0,.6,textureLod(uA,clamp(uv,vB.xy,vB.zw),vLod).a); else if(vK==1) a=textureLod(uStill,uv,1.).a; else if(vK==2) a=tx(uFig,uv).a; else if(vK==3) a=.7; else if(vK==6) a=1.; else discard;
  a*=vT.a; o=vec4(a,vR.w>1.5?a:0.,vR.w>2.5?a:0.,a); }`;

export const BLUR_FS = `uniform sampler2D uT; uniform vec4 uD; out vec4 o; // uD: step of the narrow blur, of the wide one
void main(){ vec2 px=1./vec2(textureSize(uT,0)),p=gl_FragCoord.xy*px; vec4 s=tx(uT,p); float w=1.;
  for(int i=1;i<6;i++){ float x=float(i)*.5,k=exp(-x*x*.5); vec2 a=uD.xy*x*px,b=uD.zw*x*px;
    s+=k*vec4(tx(uT,p+a).rgb+tx(uT,p-a).rgb,tx(uT,p+b).a+tx(uT,p-b).a); w+=2.*k; } o=s/w; }`;

export const SPR_FS = (relief) => `${VARY}${NOISE}${VIG}${LIGHT}
uniform sampler2D uMask,uField; uniform vec4 uMk,uFs; uniform vec2 uRes; uniform vec3 uDirt; out vec4 o;
/* cracks: borders of wobbly cells, only some of them, more as the damage grows. xy: which way the border lies, z: distance to it, w: how sure */
vec4 crack(vec2 p,float sd,float dmg){
  p+=(vec2(vn(p*.16+sd),vn(p*.16+sd+40.))-.5)*9.; p=p/25.+sd*7.3; vec2 n=floor(p),f=p-n,mg,mr; float md=9.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),r=g+.12+.76*h22(n+g)-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; } }
  float b=9.; vec2 bd=vec2(0.),id=vec2(0.);
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=mg+vec2(x,y),r=g+.12+.76*h22(n+g)-f,e=r-mr; if(dot(e,e)<1e-5)continue; e=normalize(e); float d=dot(.5*(mr+r),e); if(d<b){ b=d; bd=e; id=2.*n+mg+g; } }
  return vec4(bd,b*25.,smoothstep(0.,.18,dmg*1.25-h12(id+3.))); }
void main(){
  vec2 s=gl_FragCoord.xy/uRes; float vg=vig(s),al=vT.a; vec2 mq=(vW-uMk.xy)*uMk.zw+.5; vec3 spc;
  if(vK==0||vK==6){
    vec2 u=clamp(uv,vB.xy,vB.zw); vec4 a,r; vec3 N; float h=.5,wet=0.;
    if(vK==0){ a=textureLod(uA,u,vLod); if(a.a<.004)discard; r=textureLod(uR,u,vLod)/a.a; a.rgb/=a.a; h=r.a; N=r.rgb*2.-1.; float ln=length(N); N/=max(ln,.05); wet=clamp((.93-ln)*5.,0.,1.)*(m_clear()?1.:smoothstep(.85,1.,a.a)); } // the art says with the normal's length how glazed a spot is: 1 matt, .7 glazed
    else { vec2 e=vS.xy*.5-abs(vL); float d=min(e.x,e.y); a=vec4(1.,.28,.62,smoothstep(0.,1.5,d)); if(fract((vL.x+vL.y)/22.)<.5)a.rgb*=.8; N.xy=(e.x<e.y?vec2(sign(vL.x),0.):vec2(0.,sign(vL.y)))*smoothstep(7.,0.,d)*.7; }
    vec4 m=vM; m.xyz=mix(m.xyz,vec3(min(m.x,.16),max(m.y,.85),max(m.z,.7)),wet); vec3 t=vT.rgb; float dk=1.,k1=1.;
    if(vG.y>.004){ vec4 c=crack(vL,vG.z,vG.y); float wd=(.45+1.05*vG.y)*c.w,in1=smoothstep(wd+.7,wd-.5,c.z)*c.w,lip=smoothstep(wd+4.5,wd,c.z)*c.w; // a dark gap whose edges lean into it
      N.xy+=c.xy*lip*.62; vec3 gap=m.z>.75&&m.x<.12?vec3(.93,.98,1.):a.rgb*vec3(.36,.31,.32); a.rgb=mix(a.rgb,gap,in1*.88); a.a=max(a.a,in1*a.a*1.5); a.a=min(a.a,1.); k1=1.-.5*in1; }
    float lz=min(dot(N.xy,N.xy),.98); N.z=sqrt(1.-lz); N.xy*=inversesqrt(max(dot(N,N),1e-4)); N.x*=vR.z; N.xy=vec2(vR.x*N.x-vR.y*N.y,vR.y*N.x+vR.x*N.y);
    vec4 mk=tx(uMask,mq-vec2(5.,8.)*uMk.zw),fd=tx(uField,vW/uFs.xy);
    float over=vR.w<.5?mk.a*.75:vR.w<1.5?mk.g*.8:vR.w<2.5?mk.b*.85:0.,near=vR.w>3.5?0.:smoothstep(.06,.5,fd.y);
    float key=(1.-over*.78)*k1,occ=(1.-over*.45)*(1.-near*.42)*(vR.w>.5&&vR.w<1.5?1.-.22*mk.a:1.);
${relief ? `    if(vK==0&&vR.w>.5&&vR.w<3.5){ // the relief throws small shadows on itself
      vec2 d=normalize(L.xy); d=vec2(vR.x*d.x+vR.y*d.y,-vR.y*d.x+vR.x*d.y); d.x*=vR.z; vec2 st=d*vB_scale(); float sh=0.;
      for(int i=0;i<${relief};i++){ float g=i==0?3.5:i==1?8.:15.; vec2 v=u+st*g; if(v.x<vB.x||v.y<vB.y||v.x>vB.z||v.y>vB.w)break; vec4 e=textureLod(uR,v,vLod+.5); float ea=textureLod(uA,v,vLod+.5).a; sh=max(sh,smoothstep(.4,3.4,(e.a-h*ea)*50.-g*.62*ea)*(1.-g*.03)); }
      key*=1.-.7*sh; }
` : ''}    vec3 c=lin(clamp(a.rgb*t,0.,1.)); vec3 w=lit(c,N,m,key,occ,spc);
    w+=c*lin(uDirt)*near*max(N.y,0.)*.5; // light thrown back by the dirt
    if(vG.x>.004){ float g=vG.x,f=N.z*N.z; vec3 hot=c/max(max(c.r,max(c.g,c.b)),.04); w=mix(w,w*.45+(c*.55+hot*hot*vec3(1.,.86,.58)*(.12+.55*f))*(.5+.6*g),min(g,1.)*.85); }
    vec3 C=srgb(w+spc); float cover=a.a*al,see=m.z>.88?1.:0.,sa=see*max(spc.r,max(spc.g,spc.b))*smoothstep(0.,.12,a.a)*al*(1.-a.a);
    o=vec4(C*cover+see*pow(min(spc,1.),vec3(.6))*(1.-a.a)*smoothstep(0.,.12,a.a)*al*.8,min(cover+sa*.5,1.)); o.rgb*=vg; return; }
  if(vK==1||vK==2){ vec4 a=vK==1?textureLod(uStill,uv,max(vLod-.3,0.)):tx(uFig,uv); if(a.a<.004)discard; float g=tx(uMask,mq-vec2(5.,8.)*uMk.zw).g*(vR.w<1.5?1.:0.); a*=al; o=vec4(a.rgb*vT.rgb*mix(vec3(1.),vec3(.60,.55,.60),g*.8)*vg,a.a); return; }
  if(vK==3){ // a rope of clay: round, lit, faintly twisted
    vec2 q=vL; float r=vS.y*.5-1.; q.x=max(abs(q.x)-(vS.x*.5-r-1.),0.); float d=length(q),a=smoothstep(r+.6,r-.6,d); if(a<=0.)discard;
    float y=clamp(vL.y/r,-1.,1.); vec3 N=vec3(0.,y*.95,0.); N.y+=.10*sin((vL.x+vL.y*1.2)*.42); N.z=sqrt(max(1.-N.y*N.y,.05)); N.xy=vec2(vR.x*N.x-vR.y*N.y,vR.y*N.x+vR.x*N.y);
    vec3 w=lit(lin(vT.rgb),N,vM,1.,1.,spc); a*=al; o=vec4(srgb(w+spc)*a*vg,a); return; }
  if(vK==4){ float r=vS.x*.5-3.,d=length(vL),a=smoothstep(r+.7,r-.7,d),sh=smoothstep(r+3.,r-1.,length(vL-vec2(1.,1.5)))*.34; // a white pip with a little shadow
    vec3 N=vec3(vL/r,0.); N.z=sqrt(max(1.-dot(N.xy,N.xy),.05)); vec3 w=lit(lin(vT.rgb),N,vM,1.,1.,spc); a*=al; sh*=al*(1.-a); o=vec4(srgb(w+spc)*a*vg,a+sh); return; }
  float d=length(vL)/(vS.x*.5),g=max(1.-d,0.); g=g*g*(1.+1.6*g*g)*vG.x*al; o=vec4(vT.rgb*g*.75,g*.12); }`
  .replace('void main(){\n  vec2 s=gl', `bool m_clear(){ return vM.z>.88; } // glass, bubbles, water: highlights stand on them even where one sees through
vec2 vB_scale(){ return (vB.zw-vB.xy)/max(vS.xy,vec2(1.)); } // uv for one unit
void main(){\n  vec2 s=gl`);

/* ------------------------------------------------------------------ the dirt */
// Its shape is worked out once (and again round a fresh hole) into two textures, which are then drawn like any sprite.
// The recipe for shoulders, lumps, thumb dents and finger prints is that of sketches/flushed/climb/render.js.

/** field: r narrow, g medium, b wide blur of the solid; a = narrow blur of what has been dug away. Two passes. */
export const FIELD_FS = `uniform sampler2D uT,uWas; uniform ivec2 uDir; uniform int uFirst; out vec4 o;
vec4 at(ivec2 p,ivec2 m){ p=clamp(p,ivec2(0),m); if(uFirst==0)return texelFetch(uT,p,0); float n=texelFetch(uT,p,0).r; return vec4(n,n,n,max(texelFetch(uWas,p,0).r-n,0.)); }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(uT,0)-1; vec4 s=at(p,m),w=vec4(1.);
  for(int i=1;i<24;i++){ float x=float(i*i); vec4 k=exp(-x*vec4(.62,.0408,.0062,.32)); s+=k*(at(p+uDir*i,m)+at(p-uDir*i,m)); w+=2.*k; } o=s/w; }`;

const EARTH = `${NOISE}
uniform sampler2D uField; uniform vec2 uGrid; uniform vec2 uO; uniform float uS; // cells; world place of this tile's first texel; texels per unit
const float CELL=6.;
vec4 spline(vec2 p){ // cubic B-spline from four linear taps: the grid must not show
  vec2 q=p/CELL-.5,i=floor(q),u=q-i,w0=(1.-u)*(1.-u)*(1.-u)/6.,w1=(4.-6.*u*u+3.*u*u*u)/6.,w3=u*u*u/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3;
  vec2 a=(i-.5+w1/g0)/uGrid,b=(i+1.5+w3/g1)/uGrid;
  vec4 F=(tx(uField,a)*g0.x+tx(uField,vec2(b.x,a.y))*g1.x)*g0.y+(tx(uField,vec2(a.x,b.y))*g0.x+tx(uField,b)*g1.x)*g1.y;
  return mix(F,vec4(1.,1.,1.,0.),smoothstep(0.,46.,p.y-uGrid.y*CELL)); } // under the level it is solid, whatever was dug above
float inv(float f){ f=clamp(f,.004,.996); return log(f/(1.-f))*.5875; }
/* units inside the surface (negative outside), stitched from three blurs: exact near the edge, rough deep down */
float depth(vec4 F){ float a=inv(F.x)*8.4,b=inv(F.y)*21.9,c=inv(F.z)*54.5; float d=mix(a,b,smoothstep(5.,13.,abs(a))); return mix(d,c,smoothstep(26.,48.,abs(b))); }
float prof(float t){ t=1.-clamp(t,0.,1.); return sqrt(1.-t*t); }
/* the icing: how far this spot is above its lower edge (positive: iced). It lies on what faces up and hangs down in drips */
float icing(vec2 p,float d,vec4 F){
  vec2 e=vec2(8.,0.)/(uGrid*CELL),u=p/(uGrid*CELL); vec2 g=vec2(tx(uField,u+e).y-tx(uField,u-e).y,tx(uField,u+vec2(0.,8.)/(uGrid*CELL)).y-tx(uField,u-vec2(0.,8.)/(uGrid*CELL)).y);
  float up=g.y/max(length(g),.012),s=p.x,T=13.+9.*(vn(vec2(s*.021,3.))-.5)+4.*(vn(vec2(s*.07,9.))-.5),c=floor(s/44.),D=0.;
  for(int i=-1;i<2;i++){ float j=c+float(i),r=h12(vec2(j,5.)),q=(s-(j+.25+.5*h12(vec2(j,17.)))*44.)/(7.+6.*fract(r*7.)),l=h12(vec2(j,29.)); q*=q; D=max(D,(r>.30?4.+27.*l*l:0.)*exp(-q*q*q*.55-q*.12)); }
  vec2 q=p-g/max(length(g),.012)*(max(d,0.)+5.); float gone=max(F.w,tx(uField,q/(uGrid*CELL)).a); // is the surface above this spot an old one, or was it dug?
  T=(T+D)*smoothstep(.30,.72,up)*(1.-smoothstep(.10,.34,gone)); return T<2.5?-60.:T-max(d,0.); }
/* the slabs the ground was laid down in: x = which tone, y = units to the nearest seam */
vec2 slab(vec2 p,float n1){ float y=(p.y+34.*sin(p.x*.0043+1.)+15.*sin(p.x*.0117)+34.*(n1-.5))/118.,k=floor(y),f=y-k; return vec2(mod(k,2.),min(f,1.-f)*118.); }
/* bits pressed into the clay. xy: their id, z: units inside one */
vec3 bits(vec2 p){ vec2 c=floor(p/78.); vec3 b=vec3(0.,0.,-9.); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=c+vec2(x,y); float k=h12(g+1.7); if(k<.62)continue;
  vec2 q=p-(g+.2+.6*h22(g+8.))*78.; float a=k*50.; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; float d=(3.5+6.*h12(g+4.))-length(q*vec2(1.,1.35+.5*h12(g+6.))); if(d>b.z)b=vec3(g,d); } return b; }
`;

/** height, packed: rg = height (-16..64 units) in 16 bits, b = icing, a = freshly cut */
export const EARTH_H = `${EARTH} out vec4 o;
void main(){
  vec2 p=uO+(gl_FragCoord.xy-1.)/uS; vec4 F=spline(p); if(F.x<.006&&F.w<.02){ o=vec4(0.); return; }
  float d=depth(F),n1=fbm(p*.021),n2=fbm(p*.075+40.); d+=(n2-.5)*2.6; float cut=smoothstep(.05,.30,F.w),ic=icing(p,d,F),ice=smoothstep(-1.2,1.2,ic);
  float in1=smoothstep(2.,22.,d),h=30.*mix(.42*prof(d/15.)+.58*prof(d/52.),.62*prof(d/10.)+.38*prof(d/44.),cut);
  float rough=in1*(1.-.8*ice); h+=((n1-.5)*7.+(n2-.5)*3.+(vn(p*.38)-.5)*.5)*rough;
  float dent=0.; vec2 c=floor(p/74.); // thumbs
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=c+vec2(x,y); float k=h12(g+3.7); if(k<.42)continue; vec2 q=p-(g+.2+.6*vec2(h12(g+11.),h12(g+23.)))*74.; float a=k*40.; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; float r=length(q*vec2(1.,1.5))/(15.+13.*h12(g+5.)); dent+=smoothstep(1.15,.1,r)-.16*smoothstep(.45,.0,abs(r-1.25)); }
  h-=dent*2.3*rough*(1.-cut);
  float patchy=smoothstep(.50,.64,vn(p*.017+90.))*(1.-cut)*rough; vec2 w=p+vec2(fbm(p*.012+7.),fbm(p*.012+70.))*150.; h+=patchy*.22*sin(length(fract(w/210.)*210.-105.)*1.75);
  vec2 sl=slab(p,n1); h+=(-2.4*exp(-sl.y*sl.y*.06)+1.3*exp(-(sl.y-9.)*(sl.y-9.)*.02))*(1.-ice)*smoothstep(4.,16.,d); // where one slab of clay lies on the next
  vec3 b=bits(p); h+=smoothstep(-1.,2.5,b.z)*1.9*smoothstep(26.,40.,d)*(1.-ice);
  h+=cut*sin(atan(F.y-.5,F.z-.5)*30.+p.x*.21+n1*18.)*.7*smoothstep(26.,4.,d);          // where it was torn
  h+=ice*(5.5*prof((ic+1.)/8.)+(vn(p*vec2(.03,.05)+7.)-.5)*3.);
  float q=clamp((h+16.)/80.,0.,1.)*255.; o=vec4(floor(q)/255.,fract(q),ice,cut); }`;

/** the finished surface. o0: colour (contact shading in it), cover. o1: normal xy, height as in the sprites (.5 = the plane of play), gloss */
export const EARTH_FS = `${EARTH} uniform sampler2D uH; uniform vec3 uDirt,uCrust; uniform float uMow; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
float hh(vec4 t){ return (t.r*255.+t.g)*(80./255.)-16.; }
void main(){
  ivec2 i=ivec2(gl_FragCoord.xy)+1-ivec2(uTile); vec2 p=uO+(vec2(i)-.5)/uS; vec4 F=spline(p); o0=vec4(uDirt,0.); o1=vec4(.5,.5,0.,0.); if(F.x<.006&&F.w<.02)return;
  vec4 c=texelFetch(uH,i,0); float h=hh(c); vec2 g=vec2(hh(texelFetch(uH,i+ivec2(1,0),0))-hh(texelFetch(uH,i-ivec2(1,0),0)),hh(texelFetch(uH,i+ivec2(0,1),0))-hh(texelFetch(uH,i-ivec2(0,1),0)))*.5*uS;
  float n1=fbm(p*.021),n2=fbm(p*.075+40.),d=depth(F)+(n2-.5)*2.6,ice=c.b,cut=c.a,ic=icing(p,d,F),fine=vn(p*.6)*.5+vn(p*.27)*.5;
  float cover=smoothstep(-.7,.7,d+2.4*smoothstep(-6.,4.,ic));
  vec3 col=uDirt*(.90+.20*n1)*(.95+.10*fine); float m=fbm(p*vec2(.008,.013)+n1*1.4+60.);
  col=mix(col,uDirt*vec3(.84,.78,.82),smoothstep(.50,.56,m)*.55); col=mix(col,min(uDirt*1.13+.03,1.),smoothstep(.40,.34,m)*.5); // two clays kneaded together
  vec2 sl=slab(p,n1); col*=mix(vec3(1.),vec3(.83,.78,.82),.5+(sl.x-.5)*smoothstep(0.,1.6,sl.y)); col*=1.-.28*exp(-sl.y*sl.y*.12);
  vec3 b=bits(p); float bm=smoothstep(-.6,.6,b.z)*smoothstep(26.,40.,d)*(1.-cut*.7); float bk=h12(b.xy+31.); vec3 bc=bk<.4?uDirt*.55:bk<.75?min(uDirt*1.25+.08,1.):mix(uCrust,uDirt,.25); col*=1.-.28*smoothstep(-4.,0.,b.z)*(1.-bm)*smoothstep(26.,40.,d); col=mix(col,bc,bm);
  col=mix(col,uDirt*vec3(.66,.58,.60)*(.88+.24*fine),cut*(.75+.25*smoothstep(30.,6.,d)));                     // fresh from the inside: darker and damp
  col*=1.-.42*exp(-max(-ic,0.)/5.)*(1.-ice)*step(-50.,ic);                                                    // the icing shades what it hangs over
  float mown=1.+uMow*(smoothstep(-.14,.14,sin((p.x+.35*p.y+5.*n1)*.0449))-.5); col=mix(col,uCrust*(.95+.07*fine)*vec3(mown,mix(1.,mown,.7),mix(1.,mown,.4)),ice); /* uMow: a lawn is mown in stripes, 70 units wide */ float gloss=mix(.18+.35*cut,1.,ice);
  g/=1.+length(g)*.28; vec3 N=normalize(vec3(-g,1.)); col*=mix(.80,1.,smoothstep(0.,9.,d+3.*ice));
  float away=1.-cover; if(away>.0){ // the back of a hole: a slab set far behind, in the shade of what is left standing, torn off where little is
    float t=(F.x+F.w)*1.05,k=smoothstep(.42,.56,t)*smoothstep(.02,.10,F.w)*smoothstep(.40,.46,F.z+(n2-.5)*.10); if(k>0.){
      float sh=smoothstep(.10,.75,tx(uField,(p-vec2(15.,20.))/(uGrid*CELL)).y); vec3 bb=uDirt*vec3(.40,.33,.37)*(.85+.3*n2)*(1.-.55*sh); 
      float A=cover+(1.-cover)*k; col=mix(bb,col,cover/A); N=normalize(mix(vec3((n1-.5)*.8,(n2-.5)*.8,1.),N,cover/A)); h=mix(-16.,h,cover/A); gloss=mix(0.,gloss,cover/A); cover=A; } }
  o0=vec4(clamp(col,0.,1.),cover); o1=vec4(N.xy*.5+.5,clamp(.5+h/80.,0.,1.),gloss); }`.replace('uniform sampler2D uH;', 'uniform sampler2D uH; uniform vec2 uTile;');

/** a small tiling picture of what skin leaves on clay: normal in rg */
export const GRAIN_FS = `${NOISE} out vec4 o;
float tl(vec2 p,float n){ vec2 i=floor(p),u=p-i; u=u*u*(3.-2.*u); return mix(mix(h12(mod(i,n)),h12(mod(i+vec2(1,0),n)),u.x),mix(h12(mod(i+vec2(0,1),n)),h12(mod(i+vec2(1,1),n)),u.x),u.y); }
float f(vec2 p){ p=p/256.; float pits=smoothstep(.72,.9,tl(p*40.+9.,40.)); return tl(p*64.,64.)*.55+tl(p*128.,128.)*.35-pits*.9+tl(p*18.,18.)*.8; }
void main(){ vec2 p=gl_FragCoord.xy; float a=f(p); vec2 g=vec2(f(p+vec2(1.,0.))-a,f(p+vec2(0.,1.))-a); o=vec4(clamp(-g*1.4+.5,0.,1.),0.,1.); }`;

export const LAND_VS = `uniform vec4 uV; uniform vec4 uBox; out vec2 vW; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vW=mix(uBox.xy,uBox.zw,q); gl_Position=vec4((vW-uV.xy)*uV.zw,0.,1.); }`;
export const LAND_FS = `in vec2 vW; ${VIG}${LIGHT}
uniform sampler2D u0,u1,uGr,uMask; uniform vec4 uMk,uFs; uniform vec2 uRes; uniform float uLod; out vec4 o;
void main(){
  vec2 u=vW/uFs.zw; if(u.y<0.)discard; vec4 a,r;
  /* Deeper than what was modelled: the last DEEP units of it again and again. DEEP is three pairs of slabs (6 x 118), so the slabs run on unbroken;
     the last FADE units of each turn fade into what lies just above the first */
  const float DEEP=708.,FADE=60.; float d=vW.y-(uFs.w-DEEP-6.);
  float n=max(0.,floor(d/DEEP)),k=smoothstep(DEEP-FADE,DEEP,d-n*DEEP); vec2 v=vec2(u.x,u.y-n*DEEP/uFs.w);
  a=textureLod(u0,v,uLod); r=textureLod(u1,v,uLod);
  if(k>0.){ v.y-=DEEP/uFs.w; a=mix(a,textureLod(u0,v,uLod),k); r=mix(r,textureLod(u1,v,uLod),k); }
  if(a.a<.004)discard;
  vec3 N=vec3(r.rg*2.-1.,0.); vec2 f=fract(u*.5); if(f.x>.5)N.x=-N.x;  // beyond its edges the land is mirrored
  N.xy+=(textureLod(uGr,vW/205.,uLod).rg-.5)*(.34-.22*r.a); N.z=sqrt(max(1.-dot(N.xy,N.xy),.04)); N=normalize(N);
  vec2 q=(vW-uMk.xy)*uMk.zw+.5; float s=max(tx(uMask,q-vec2(4.,8.)*uMk.zw).r,tx(uMask,q-vec2(13.,19.)*uMk.zw).r*.7); s=smoothstep(.05,.62,s);
  vec3 spc,c=lit(lin(a.rgb),N,vec4(mix(.72,.34,r.a),mix(.25,.6,r.a),r.a*r.a*.22,.35),1.-.85*s,1.-.58*s,spc);
  o=vec4(srgb(c+spc)*a.a*vig(gl_FragCoord.xy/uRes),a.a); }`;

/* ------------------------------------------------------------------ ponds */
// Water as a model maker pours it: a slab of gel in the dip, set against the bank, its top edge rounded and catching the light. One quad a pond, all in one call.
export const WATER_VS = `uniform vec4 uV; uniform vec4 uP[8]; out vec2 vW; flat out vec4 vP; // x0 x1 y depth
void main(){ vec4 P=uP[gl_InstanceID]; vP=P; vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vW=mix(vec2(P.x-26.,P.z-30.),vec2(P.y+26.,P.z+P.w+30.),q); gl_Position=vec4((vW-uV.xy)*uV.zw,0.,1.); }`;
export const WATER_FS = `in vec2 vW; flat in vec4 vP; ${EARTH}${VIG}${LIGHT}
uniform sampler2D uMask; uniform vec4 uMk,uK; uniform vec3 uTop,uDeep,uDirt; uniform vec2 uRes; out vec4 o; // uK: time, px per unit, how sudsy, lily pads
float wave(float x,float t){ return 1.5*sin(x*.019+t*1.05)+1.0*sin(x*.043-t*1.6+1.)+.45*sin(x*.101+t*2.3); }
void main(){
  vec2 p=vW; float t=uK.x,aa=.75/uK.y; vec4 F=spline(p); float d=-depth(F),side=min(p.x-vP.x,vP.y-p.x); // d: units from the bank out into the water
  float lev=vP.z+wave(p.x,t),s=p.y-lev+4.5*exp(-max(d,0.)/8.);                                           // units under the surface, which creeps up the bank a little
  float hold=smoothstep(-15.,0.,d)*smoothstep(-24.,-8.,side)*smoothstep(vP.w+28.,vP.w+14.,p.y-vP.z),a=smoothstep(-aa,aa,s)*hold;
  vec3 c=vec3(0.),spc=vec3(0.); vec4 mk=vec4(tx(uMask,(p-vec2(5.,8.)-uMk.xy)*uMk.zw+.5).r); float key=1.-.45*smoothstep(.05,.6,mk.r);
  if(a>.002){
    float D=clamp(vP.w*.55,40.,130.),u=max(s,0.),thick=1.-exp(-u/D),n=fbm(p*.026+3.),e=exp(-u/(D*.62));
    vec3 body=mix(lin(uTop),lin(uDeep),thick)*(.92+.16*n);
    vec2 cp=p*vec2(.034,.05)+vec2(n*1.6,t*.05); float ca=1.-abs(vn(cp+vec2(t*.11,0.))+vn(cp*1.7-vec2(t*.13,4.))-1.); ca*=ca; ca*=ca; ca*=ca; // light dancing on the bed
    vec3 bed=lin(uDirt)*(.55+.75*n)*(.75+.5*smoothstep(.45,.6,fbm(p*vec2(.012,.03)+20.)))*mix(vec3(1.),lin(uTop)*2.2,.6)*(1.+1.5*ca*e);
    c=mix(body,bed,clamp(.52*e+.40*smoothstep(30.,0.,d)*(1.-.6*thick),0.,.85)); c*=mix(vec3(.80)*mix(lin(uDirt),vec3(1.),.7),vec3(1.),smoothstep(-2.,13.,d));
    float lip=1.-clamp(u/8.,0.,1.); vec3 N=vec3((vn(p*.022+t*.05)-.5)*.35,(vn(p*.022+vec2(40.,-t*.04))-.5)*.35-lip*lip*.8,0.); N.z=sqrt(max(1.-dot(N.xy,N.xy),.05));
    c=lit(c,N,vec4(.16,.8,.55,.55),key,mix(.78,1.,smoothstep(0.,12.,d)),spc);
    float st=smoothstep(.50,.74,vn(vec2(p.x*.011+t*.07,(p.y-lev)*.13-t*.03)+7.)); c+=uSky*(.30*exp(-u/9.)+.42*st*exp(-u/26.))*key;      // the sky, broken up
    spc+=(uKey*.5+uSky*.3)*exp(-(u-2.6)*(u-2.6)*.32)*(.35+.65*vn(vec2(p.x*.03-t*.25,2.)))*key*smoothstep(-6.,4.,d);                     // the bright line along the top
    float lean=tx(uField,vec2(p.x-10.,p.y)/(uGrid*CELL)).y-tx(uField,vec2(p.x+10.,p.y)/(uGrid*CELL)).y; // the glaze: a long soft light that runs down along the left bank
    spc+=(uKey*.30+uSky*.12)*exp(-(d-19.)*(d-19.)*.045)*smoothstep(.02,.12,lean)*smoothstep(9.,24.,s)*(1.-smoothstep(vP.w*.45,vP.w*.75,s))*key;
    vec2 bq=vec2(p.x,p.y+t*5.)/58.,bi=floor(bq); vec2 bh=h22(bi+3.); if(bh.x>.45){ vec2 q=(bq-bi-.25-.5*h22(bi+9.))*58.; float r=1.6+3.2*bh.y,l=length(q),in_=smoothstep(r+.6,r-.6,l)*smoothstep(10.,24.,s)*smoothstep(6.,14.,d); // bubbles caught in it
      c+=in_*(.05+.35*smoothstep(r*.45,r,l))*uSky; spc+=in_*uKey*.7*smoothstep(r*.38,r*.2,length(q+r*.36)); } }
  vec3 C=srgb(c+spc)*a; float A=a;
  if(s<20.&&d>-9.){
    if(uK.w>0.){ float w=190.,i=floor(p.x/w),h=h12(vec2(i,71.)); if(h<uK.w){ float X=(i+.35+.3*h12(vec2(i,5.)))*w+3.*sin(t*.3+i),R=20.+14.*h12(vec2(i,8.)); // a lily pad, seen from the side
      vec2 q=vec2(p.x-X,p.y-vP.z-wave(X,t)+1.+.04*(p.x-X)*cos(t*.8+i)); float l=length(q*vec2(1.,R/4.4)),in_=smoothstep(R+aa*3.,R-aa*3.,l)*smoothstep(R+4.,R+16.,min(X-vP.x,vP.y-X)); if(in_>0.){
      vec3 z,N=vec3(q.x/R*.5,clamp(q.y/4.4,-1.,1.)*.85,0.); N.z=sqrt(max(1.-dot(N.xy,N.xy),.05)); vec3 g=lit(lin(vec3(.40,.64,.26)*(.9+.2*vn(p*.2))),N,vec4(.4,.5,.3,.4),key,1.,z); C=mix(C,srgb(g+z),in_); A=mix(A,1.,in_); } } }
    if(uK.z>0.) for(int k=0;k<3;k++) for(int j=-1;j<2;j++){ // suds: clumps of little balls riding on the top
      float w=k==0?15.:k==1?12.:10.,i=floor(p.x/w)+float(j),h=h12(vec2(i,31.+float(k))),X=(i+.5+.5*(h-.5))*w,m=smoothstep(1.-uK.z,1.34-uK.z,vn(vec2(X*.0125+t*.015,55.)))*smoothstep(-4.,10.,min(X-vP.x,vP.y-X)),r=(k==0?12.:k==1?9.5:8.)*(.42+.8*h*h)*min(1.,m*1.7-(k==0?0.:k==1?.35:.8)+.25*h); if(r<1.)continue;
      vec2 q=p-vec2(X,vP.z+wave(X,t)-(k==0?1.:k==1?2.+7.*m:4.+14.*m)*(.7+.5*h)+.6*sin(t*1.3+h*40.)); float l=length(q),in_=smoothstep(r+aa,r-aa,l)*smoothstep(-9.,-3.,d); if(in_<=0.)continue;
      vec3 z,N=vec3(q/r*.92,0.); N.z=sqrt(max(1.-dot(N.xy,N.xy),.05)); vec3 g=lit(vec3(.80,.86,.88)*mix(vec3(1.),vec3(1.05,.92,1.),h),N,vec4(.2,.8,.5,.8),key,1.,z); C=mix(C,srgb(g+z),in_*.96); A=mix(A,1.,in_*.96); }
  }
  if(A<.003)discard; o=vec4(C*vig(gl_FragCoord.xy/uRes),A); }`;
