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

/* ------------------------------------------------------------------ one floor: sky, far wall, what stands along it, the lanes */
export const WAY_VS = `uniform vec4 uV,uBox; out vec2 vW; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vW=uBox.xy+q*uBox.zw; gl_Position=vec4((vW-uV.xy)*uV.zw,0.,1.); }`;
// uWl, uMd: u at x 0, u a unit, y of the top, 1 / height | uLod: wall, middle. uE: the sheet's y for the floor picture's rows uR (its top, the four edges of the lanes, its end)
// uF: u at x 0, u a unit, how far a unit of y is a unit of x (the floor is seen from a little to the left), y that is measured from. uP: beat, px a unit, has pictures, shade under the slab
export const WAY_FS = `in vec2 vW; ${NOISE}${VIG}
uniform sampler2D uWall,uMid,uFloor; uniform vec4 uBox,uWl,uMd,uF,uP; uniform float uE[6],uR[6]; uniform vec2 uLod,uRes; uniform vec3 uSky0,uSky1,uC0,uC1; out vec4 o;
void lay(vec4 t,inout vec3 c){ c=c*(1.-t.a)+t.rgb; }
void main(){
  vec2 p=vW; float h=max(uE[0]-uBox.y,1.); vec3 c=mix(uSky0,uSky1,smoothstep(0.,1.,(p.y-uBox.y)/h)),air=mix(uSky0,uSky1,.5);
  float pulse=exp(-5.*fract(uP.x)); int r=0; for(int i=1;i<5;i++) if(p.y>=uE[i]) r=i; float t=(p.y-uE[r])/(uE[r+1]-uE[r]),slope=(uR[r+1]-uR[r])/(uE[r+1]-uE[r]);
  float lane=r>=1&&r<=3?1.:0.,line=0.; for(int i=2;i<4;i++) line=max(line,smoothstep(7.,2.,abs(p.y-uE[i])));
  if(uP.z>.5){
    if(p.y<uE[1]){
      float v=(p.y-uWl.z)*uWl.w; if(v<1.) lay(textureLod(uWall,vec2(uWl.x+p.x*uWl.y,max(v,.002)),uLod.x),c);
      float g=dot(c,vec3(.35,.5,.15)); c=mix(mix(c,vec3(g),.10),air*.5+.36,.10)*.95; // air between: a little paler and quieter than what is on the lanes
      v=(p.y-uMd.z)*uMd.w; if(v>0.&&v<1.) { vec4 m=textureLod(uMid,vec2(uMd.x+p.x*uMd.y,v),uLod.y); m.rgb=mix(m.rgb,(air*.5+.3)*m.a,.17); lay(m,c); } }
    if(p.y>uE[0]){ if(t>1.) t=1.-.4*abs(fract((t-1.)*1.25+.5)*2.-1.); vec2 u=vec2(uF.x+(p.x+(p.y-uF.w)*uF.z)*uF.y,uR[r]+t*(uR[r+1]-uR[r]));
      lay(textureGrad(uFloor,vec2(u.x,min(u.y,.996)),vec2(uF.y/uP.y,0.),vec2(uF.z*uF.y,slope)/uP.y),c); }
  } else if(p.y>uE[0]){ float x=(uF.x+(p.x+(p.y-uF.w)*uF.z)*uF.y)*16.; c=lane>.5?mix(uC0,uC1,.25*step(1.,mod(x,2.))+(r==2?.35:0.)):uC0*.6; c=mix(c,vec3(.95,.92,.85),line); }
  c*=(lane>.5?(r==2?1.05:.95):1.)*(1.+pulse*(.055*lane+.20*line)); c+=pulse*line*vec3(.05,.045,.03);
  c*=1.-.45*smoothstep(uE[4]+30.,uE[4]+190.,p.y);
  c*=1.-.42*uP.w*smoothstep(76.,14.,p.y-uBox.y);                                                                       // under the slab
  vec2 s=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes; o=vec4(c*vec3(1.03,1.015,.985)*vig(s)+(h12(gl_FragCoord.xy)-.5)/255.,1.); }`;
/** what goes by under our noses, out of focus */
export const NEAR_FS = `in vec2 vW; uniform sampler2D uT; uniform vec4 uBox,uAt; uniform float uLod; out vec4 o; void main(){ float v=(vW.y-uAt.z)*uAt.w; if(v>1.||v<0.)discard; o=textureLod(uT,vec2(uAt.x+vW.x*uAt.y,v),uLod)*.96; }`;

/* ------------------------------------------------------------------ everything that stands or flies, one stream of quads */
// modes: 0 sprite of the atlas, 1 a finished still, 2 a live figure, 5 halo, 6 placeholder
export const SPR_VS = `
layout(location=0) in vec4 a0; // x y angle flip
layout(location=1) in vec4 a1; // uv box: u v du dv
layout(location=2) in vec4 a2; // size and anchor, units (already scaled)
layout(location=3) in vec4 a3; // glow, mode, -, -
layout(location=4) in vec4 a4; // tint, opacity
layout(location=5) in vec4 a5; // rough shine coat subsurface
uniform vec4 uV; uniform vec2 uAs; uniform float uPx; // centre and units -> clip; atlas size; screen px per unit
out vec2 uv; out vec2 vL; out vec2 vW; flat out vec4 vR,vB,vS,vT,vM,vG; flat out float vLod; flat out int vK;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1),l=q*a2.xy-a2.zw; vL=l; float f=a0.w<0.?-1.:1.; l.x*=f; float c=cos(a0.z),s=sin(a0.z);
  vec2 w=a0.xy+vec2(c*l.x-s*l.y,s*l.x+c*l.y); vW=w; uv=a1.xy+q*a1.zw;
  vK=int(a3.y+.5);
  vec2 tp=a1.zw*uAs/max(a2.xy*uPx,vec2(1e-4)); vLod=clamp(log2(max(min(tp.x,tp.y),1e-3))-.15,0.,3.);
  vec2 in_=.5*exp2(vLod)/uAs; vB=vec4(a1.xy+in_,a1.xy+a1.zw-in_); vR=vec4(c,s,f,0.); vS=a2; vG=a3; vT=a4; vM=a5;
  gl_Position=vec4((w-uV.xy)*uV.zw,0.,1.); }`;

const VARY = `in vec2 uv; in vec2 vL; in vec2 vW; flat in vec4 vR,vB,vS,vT,vM,vG; flat in float vLod; flat in int vK;
uniform sampler2D uA,uR,uStill,uFig;`;

const CRACK = `/* cracks: borders of wobbly cells, only some of them, more as the damage grows. xy: which way the border lies, z: distance to it, w: how sure */
vec4 crack(vec2 p,float sd,float dmg){
  p+=(vec2(vn(p*.16+sd),vn(p*.16+sd+40.))-.5)*9.; p=p/25.+sd*7.3; vec2 n=floor(p),f=p-n,mg,mr; float md=9.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),r=g+.12+.76*h22(n+g)-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; } }
  float b=9.; vec2 bd=vec2(0.),id=vec2(0.);
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=mg+vec2(x,y),r=g+.12+.76*h22(n+g)-f,e=r-mr; if(dot(e,e)<1e-5)continue; e=normalize(e); float d=dot(.5*(mr+r),e); if(d<b){ b=d; bd=e; id=2.*n+mg+g; } }
  return vec4(bd,b*25.,smoothstep(0.,.18,dmg*1.25-h12(id+3.))); }
`;

export const SPR_FS = (relief) => `${VARY}${VIG}${LIGHT}
uniform vec2 uRes; out vec4 o;
vec2 scale(){ return (vB.zw-vB.xy)/max(vS.xy,vec2(1.)); } // uv for one unit
void main(){
  vec2 s=gl_FragCoord.xy/uRes; float vg=vig(s),al=vT.a; vec3 spc;
  if(vK==0||vK==6){
    vec2 u=clamp(uv,vB.xy,vB.zw); vec4 a,r; vec3 N; float h=.5,wet=0.;
    if(vK==0){ a=textureLod(uA,u,vLod); if(a.a<.004)discard; r=textureLod(uR,u,vLod)/a.a; a.rgb/=a.a; h=r.a; N=r.rgb*2.-1.; float ln=length(N); N/=max(ln,.05); wet=clamp((.93-ln)*5.,0.,1.)*smoothstep(.85,1.,a.a); } // the art says with the normal's length how glazed a spot is: 1 matt, .7 glazed
    else { vec2 e=vS.xy*.5-abs(vL); float d=min(e.x,e.y); a=vec4(1.,.28,.62,smoothstep(0.,1.5,d)); if(fract((vL.x+vL.y)/22.)<.5)a.rgb*=.8; N.xy=(e.x<e.y?vec2(sign(vL.x),0.):vec2(0.,sign(vL.y)))*smoothstep(7.,0.,d)*.7; }
    vec4 m=vM; m.xyz=mix(m.xyz,vec3(min(m.x,.16),max(m.y,.85),max(m.z,.7)),wet); float key=1.;
    float lz=min(dot(N.xy,N.xy),.98); N.z=sqrt(1.-lz); N.x*=vR.z; N.xy=vec2(vR.x*N.x-vR.y*N.y,vR.y*N.x+vR.x*N.y);
${relief ? `    if(vK==0){ // the relief throws small shadows on itself
      vec2 d=normalize(L.xy); d=vec2(vR.x*d.x+vR.y*d.y,-vR.y*d.x+vR.x*d.y); d.x*=vR.z; vec2 st=d*scale(); float sh=0.;
      for(int i=0;i<${relief};i++){ float g=i==0?3.5:i==1?8.:15.; vec2 v=u+st*g; if(v.x<vB.x||v.y<vB.y||v.x>vB.z||v.y>vB.w)break; vec4 e=textureLod(uR,v,vLod+.5); float ea=textureLod(uA,v,vLod+.5).a; sh=max(sh,smoothstep(.4,3.4,(e.a-h*ea)*50.-g*.62*ea)*(1.-g*.03)); }
      key*=1.-.7*sh; }
` : ''}    vec3 c=lin(clamp(a.rgb*vT.rgb,0.,1.)),w=lit(c,N,m,key,1.,spc);
    if(vG.x>.004){ float g=vG.x,f=N.z*N.z; vec3 hot=c/max(max(c.r,max(c.g,c.b)),.04); w=mix(w,w*.45+(c*.55+hot*hot*vec3(1.,.86,.58)*(.12+.55*f))*(.5+.6*g),min(g,1.)*.85); }
    float cover=a.a*al; o=vec4(srgb(w+spc)*cover*vg,cover); return; }
  if(vK==1||vK==2){ vec4 a=vK==1?textureLod(uStill,uv,max(vLod-.3,0.)):tx(uFig,uv); if(a.a<.004)discard; a*=al; vec3 c=a.rgb*vT.rgb; o=vec4((c+c*vG.x*vec3(.5,.42,.2))*vg,a.a); return; }
  float d=length(vL)/(vS.x*.5),g=max(1.-d,0.); g=g*g*(1.+1.6*g*g)*vG.x*al; o=vec4(vT.rgb*g*.75,g*.12); }`;

/* ------------------------------------------------------------------ wet poop */
/** field: r the grid as it came, g a soft blur of it, b a wide one. Two passes at the grid's own size. */
export const FIELD_FS = `uniform sampler2D uT; uniform ivec2 uDir; uniform int uFirst; out vec4 o;
vec3 at(ivec2 p,ivec2 m){ vec4 t=texelFetch(uT,clamp(p,ivec2(0),m),0); return uFirst==1?t.rrr:t.rgb; }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(uT,0)-1; vec3 c=at(p,m),s=c,w=vec3(1.);
  for(int i=1;i<16;i++){ vec3 k=exp(-float(i*i)*vec3(99.,.11,.0145)); s+=k*(at(p+uDir*i,m)+at(p-uDir*i,m)); w+=2.*k; } o=vec4(s/w,1.); }`;

export const FLUID_VS = `uniform vec4 uV,uBox,uK; out vec2 vW; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); q.y=mix(uK.w,1.,q.y); vW=uBox.xy+q*uBox.zw; gl_Position=vec4((vW-uV.xy)*uV.zw,0.,1.); }`;
export const FLUID_FS = `in vec2 vW; ${NOISE}${VIG}${LIGHT}${CRACK}
uniform sampler2D uField; uniform vec4 uBox,uK,uG; uniform vec3 uCol; uniform vec2 uRes; uniform float uSk[8]; uniform int uSn; out vec4 o; // uK: time, px per unit, skin, top row. uG: cells, seed, layer. uSk: skin by column, if uSn > 0
float skinAt(float x){ if(uSn==0)return uK.z; float q=clamp(x*float(uSn)-.5,0.,float(uSn)-1.); int i=int(q); return mix(uSk[i],uSk[min(i+1,uSn-1)],smoothstep(.2,.8,fract(q))); }
vec3 spline(vec2 q){ // cubic B-spline from four linear taps: the grid must not show
  q-=.5; vec2 i=floor(q),u=q-i,w0=(1.-u)*(1.-u)*(1.-u)/6.,w1=(4.-6.*u*u+3.*u*u*u)/6.,w3=u*u*u/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/uG.xy,b=(i+1.5+w3/g1)/uG.xy;
  return (tx(uField,a).rgb*g0.x+tx(uField,vec2(b.x,a.y)).rgb*g1.x)*g0.y+(tx(uField,vec2(a.x,b.y)).rgb*g0.x+tx(uField,b).rgb*g1.x)*g1.y; }
float inv(float f){ f=clamp(f,.004,.996); return log(f/(1.-f))*.5875; }
void main(){
  vec2 p=vW-uBox.xy,cell=uBox.zw/uG.xy,q=p/cell; float cs=.5*(cell.x+cell.y),t=uK.x,skin=skinAt(p.x/uBox.z); vec3 F=spline(q); if(F.r<.03&&F.g<.05)discard;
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
  float dark=1.-exp(-deep/85.); col*=mix(1.22,.50,dark); 
  float swirl=smoothstep(.42,.60,fbm(P*vec2(.012,.020)+n1*2.2+vec2(0.,-t*.02))); col*=mix(.89,1.10,swirl)*(.95+.10*n2);
  vec2 bq=(P+vec2(0.,t*2.5))/46.,bi=floor(bq),bh=h22(bi+3.); if(bh.x>.62){ vec2 b=(bq-bi-.28-.44*h22(bi+9.))*46.; float r=1.6+2.6*bh.y,l=length(b),in_=smoothstep(r+.7,r-.7,l)*smoothstep(9.,18.,d)*(1.-skin); N.xy=mix(N.xy,b/r*.7,in_); col*=1.+.16*in_; } // slow bubbles
  float rough=mix(.17,.80,smoothstep(0.,.7,skin)),shine=mix(.95,.10,smoothstep(0.,.6,skin)),coat=mix(.62,0.,smoothstep(0.,.55,skin)),key=1.,gap=0.;
  if(skin>.01){ // it dries from the top down: paler, dull, then it splits
    float s=skin*smoothstep(30.+130.*skin,8.,deep); col=mix(col,mix(col,vec3(dot(col,vec3(.33))),.25)*1.35+.018,s);
    float c=smoothstep(.12,.95,s); if(c>.01){ vec4 ck=crack(p*.86+uG.z,uG.z,c*.92); float wd=(.35+1.7*c)*ck.w; gap=smoothstep(wd+.8,wd-.5,ck.z)*ck.w; float lip=smoothstep(wd+5.,wd,ck.z)*ck.w; N.xy+=ck.xy*lip*.7*c; } }
  float side=min(p.x,uBox.z-p.x),wall=mix(.70,1.,smoothstep(0.,16.,side)); 
  N.xy*=min(1.,.97/max(length(N.xy),1e-4)); N.z=sqrt(max(1.-dot(N.xy,N.xy),.04));
  
  vec3 spc,c=lit(col*(1.-.62*gap),N,vec4(rough,shine,coat,.42),key,wall,spc); c*=mix(.86,1.,wall);
  float up=smoothstep(.25,.85,-out_.y)*(1.-skin); // the wet line along the top, broken up as it moves
  float br=.45+.55*vn(vec2(p.x*.035-t*.28,3.+uG.z)); spc+=(uKey*.60+uSky*.35)*exp(-(d-4.2)*(d-4.2)*.16)*up*br*key; c+=col*uSky*1.1*exp(-d/7.)*up*key;
  spc+=uKey*.22*exp(-(d-6.)*(d-6.)*.10)*smoothstep(.45,.95,-out_.x)*(1.-skin)*key*(.4+.6*n2);
  spc*=1.-gap; float see=mix(.76,.90,smoothstep(0.,12.,d)); see=mix(see,.986,max(smoothstep(12.,46.,d),skin*.8)); see=max(see,min(1.,max(spc.r,spc.g)*1.2)); // a little see-through, most of all at the surface
  float A=a*see; o=vec4(srgb(c+spc)*vig(gl_FragCoord.xy/uRes)*A,A); }`;
