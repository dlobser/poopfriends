// All GLSL. Everywhere: floor units, x right, y DOWN, z toward the viewer; textures have row 0 at the top (only what draws to the
// screen flips). Colours are sRGB in textures, lit in linear light, written out as sRGB, premultiplied.
// The light, the vignette and the sprite stream come from the story studio's renderer (poostudio/js/render/shaders.js); the painted floor is new.

export const NOISE = `
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p),u=p-i; u=u*u*u*(u*(u*6.-15.)+10.); return mix(mix(h12(i),h12(i+vec2(1,0)),u.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),u.x),u.y); }
float fbm3(vec2 p){ return (vn(p)*.5+vn(mat2(1.6,1.2,-1.2,1.6)*p+17.)*.25+vn(mat2(1.12,3.84,-3.84,1.12)*p+41.)*.125)/.875; }
`;

const VIG = `
float vig(vec2 s){ s=s*2.-1.; return 1.-.15*smoothstep(.5,1.9,dot(s,s)); }
`;

const LDIR = 'const vec3 L=vec3(-.5298,-.5494,.6463);\n';

/** One light for everything: a soft key from the upper left, sky above, ground below, a rim, a clear coat that mirrors a window.
    q 0: no rim and no window, a plain highlight in their place. */
const LIGHT = (q) => `${LDIR}
uniform vec3 uKey,uSky,uGnd;
vec3 lin(vec3 c){ return c*(c*(c*.3053+.6822)+.0125); }
vec3 srgb(vec3 c){ c=c/(1.+max(c-.72,0.)*.62); return pow(clamp(c,0.,1.),vec3(.4545)); }
float lobe(float nh,float a){ a*=a; float d=nh*nh*(a-1.)+1.; d=a/d; return d*d; }
/* m: rough shine coat subsurface. key: how much of the key light arrives. occ: how open it is. -> diffuse in rgb, highlights in spc */
vec3 lit(vec3 al,vec3 N,vec4 m,float key,float occ,out vec3 spc){
  float nl=dot(N,L),w=.10+.5*m.w; vec3 wr=vec3(w*1.35,w*.85,w*.7);
  vec3 dif=uKey*max((nl+wr)/(1.+wr),0.)*key;
  vec3 amb=mix(uGnd,uSky,.5-.5*N.y)*(.72+.28*N.z)*occ;
  vec3 c=al*(dif+amb)+al*al*dif*.22*m.w;
  float nh=max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),on=smoothstep(-.02,.15,nl)*key;
  spc=uKey*(on*lobe(nh,.05+m.x*m.x*.8)*mix(1.5,.035,sqrt(m.x))*m.y);
${q ? `  float e=1.-clamp(N.z,0.,1.),rim=e*e*e*clamp(.32+.6*N.x,0.,1.); c+=rim*uSky*(al*.7+.06)*occ*.8;
  if(m.z>.02){ // the coat: a two-pane window up on the left, a dim room elsewhere
    vec3 r=vec3(2.*N.z*N.xy,2.*N.z*N.z-1.); vec3 T=vec3(.7198,-.6942,0.),B=vec3(.4486,.4652,.7631);
    float f=dot(r,L); vec2 q=vec2(dot(r,T),dot(r,B))/max(f,.05); vec2 a=smoothstep(vec2(.42,.32),vec2(.26,.18),abs(q));
    float win=a.x*a.y*step(0.,f)*(1.-.7*smoothstep(.07,.03,abs(q.x))),fr=.05+.95*e*e*e*e;
    c*=1.-.12*m.z; spc+=m.z*(uKey*win*.62*key+uSky*(fr*1.1+.02)*(.35+.65*smoothstep(.6,-.8,r.y))*occ); }` : `  spc+=m.z*uKey*.5*smoothstep(.955,.985,nh)*on;`}
  return c; }
`;

/* ------------------------------------------------------------------ the painted floor, 1: a stamp goes into the raw paint */
// Raw paint, three half-float textures in floor units (js/render/mess.js):
//   paint  rgb the colour times `stain`
//   stain  how stained the floor is here (it outlasts the paint: a wiped floor keeps a faint smear)
//   body   r  W: paint is here (its edge is where W passes .34; new paint adds up, so plops that touch flow together)
//          g  H: the shape of the top, 0..1; a new stamp presses ITS shape into what lies there, so a trail across a trail shows as one, however deep the floor is
//          b  B: bleached
// One blend for all of it: src + dst * (1 - alpha), alpha per texture (what lands in their alpha channels means nothing). So painting and cleaning are the same instanced draw, in the order they came.
export const STAMP_VS = `
layout(location=0) in vec4 a0; // x y, half size of the quad
layout(location=1) in vec4 a1; // angle, seed, kind, amount
layout(location=2) in vec4 a2; // r, half length, -, -
layout(location=3) in vec4 a3; // colour
uniform vec2 uArena; out vec2 l; out vec2 vP; flat out vec4 vA,vR; flat out vec3 vC;
void main(){ vec2 q=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*a0.zw; float c=cos(a1.x),s=sin(a1.x); l=q; vA=a1; vR=a2; vC=a3.rgb;
  vP=a0.xy+vec2(c*q.x-s*q.y,s*q.x+c*q.y); gl_Position=vec4(vP/uArena*2.-1.,0.,1.); }`;

export const STAMP_FS = `in vec2 l; in vec2 vP; flat in vec4 vA,vR; flat in vec3 vC; ${NOISE}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
float smax(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
float dome(float t){ t=clamp(t,0.,1.); return sqrt(t*(2.-t)); }
void main(){
  float sd=vA.y,am=vA.w,r=vR.x,hl=vR.y; int k=int(vA.z+.5); vec2 h1=h22(vec2(sd,3.7)),h2=h22(vec2(sd,9.1)); float D=-9.,pr=0.;   // D: how far inside, units
  if(k>=4){ // ---- something takes it off
    vec2 dir=vec2(cos(vA.x),sin(vA.x)); float ln=dot(vP,vec2(-dir.y,dir.x)),al=dot(vP,dir),lane=vn(vec2(ln*.42,al*.018+7.)),fine=vn(vec2(ln*1.1,al*.03));  // bristles: they lie in the floor, not in the stamp, so one wipe after another makes one swathe
    if(k==4){ float d=length(l)-r+(lane-.5)*9.+(vn(vP*.12)-.5)*5.; float c=smoothstep(2.5,-5.,d)*am; c*=mix(1.,.72+.28*lane,smoothstep(-r*.6,0.,d)); o0=o2=vec4(0.,0.,0.,c*.55); o1=vec4(0.,0.,0.,c); return; }
    if(k==5){ vec2 e=vec2(abs(l.x)-hl-r*.5+(lane-.5)*16.,abs(l.y)-r+(vn(vec2(al*.05,sd))-.5)*5.); float c=smoothstep(3.,-3.,e.y)*smoothstep(4.,-7.,e.x)*am; c*=1.-.30*smoothstep(.60,.86,lane)*(.4+.6*fine); o0=o2=vec4(0.,0.,0.,c*(.26+.34*fine)); o1=vec4(0.,0.,0.,c); return; }
    float th=atan(l.y,l.x),d=length(l)-r*(.95+.06*sin(3.*th+h1.x*6.3)+.04*sin(5.*th+h1.y*6.3))+(vn(vP*.09)-.5)*10.; float c=smoothstep(2.,-6.,d)*am; // bleach: blotchy, strongest in a ring at its edge
    o0=o2=vec4(0.,0.,0.,c); o1=vec4(0.,0.,c*(.62+.38*smoothstep(-26.,-4.,d))*(.8+.35*fbm3(vP*.05)),c); return; }
  float lump=fbm3(l*.075+sd*3.1);
  if(k==0){ // ---- a plop: a soft dollop, never the same twice
    vec2 q=l/r-(h2-.5)*.10; q.y*=1.+.22*h1.x; float th=atan(q.y,q.x),rr=length(q),R=.98+.085*sin(2.*th+h1.y*6.3)+.06*sin(3.*th+h2.x*6.3)+.035*sin(5.*th+h2.y*6.3);
    D=(R-rr)*r; if(h1.y<.45){ vec2 o=vec2(cos(h2.x*40.),sin(h2.x*40.))*.62; D=smax(D,(.46+.14*h2.y-length(q-o))*r,7.); }
    float u=clamp(rr/R,0.,1.),coil=.5+.5*sin(th*(h1.x<.5?1.:-1.)+u*(7.5+3.*h2.y)+h1.x*20.);                                        // the coil it was laid in
    pr=dome(D/max(r*.62,3.))*(.62+.24*coil*smoothstep(1.,.75,u)+.22*(lump-.4))+.16*smoothstep(.34,.0,length(q-(h1-.5)*.3)); }
  else if(k==1){ // ---- a splat: fingers thrown out all round, and drops that flew further
    vec2 q=l/r; float th=atan(q.y,q.x),rr=length(q),n=floor(clamp(7.+h1.x*3.+r*.045,7.,21.)),st=6.2832/n,f=floor(th/st);
    float R=.70+.08*smoothstep(60.,200.,r)+.05*sin(2.*th+h1.y*6.3)+.045*sin(5.*th+h2.x*6.3)+.03*sin(9.*th+h2.y*6.3),kk=min(.16*r,12.); D=(R-rr)*r;
    for(int i=-1;i<2;i++){ float id=f+float(i),j=mod(id,n); vec2 a=h22(vec2(j+1.3,sd*7.)),b=h22(vec2(j+4.9,sd*13.)); float an=(id+.5+(a.x-.5)*.75)*st; vec2 d=vec2(cos(an),sin(an)); float x=dot(q,d),y=abs(dot(q,vec2(-d.y,d.x))+(b.x-.5)*.5*max(x-.55,0.)*max(x-.55,0.)*2.);
      float Lf=.78+.46*a.y*a.y,w=(.085+.075*b.x)*mix(1.,9./n,.5); float t=clamp((x-.45)/(Lf-.45),0.,1.),F=x<Lf?w*mix(1.5,.62,t)-y:-9.; F=max(F,w*(.9+.5*b.y)-length(vec2(x-Lf,y)));
      D=smax(D,F*r,kk); if(b.y>.35) D=max(D,((.022+.05*b.x)*mix(1.,9./n,.5)-length(vec2(x-Lf-.16-.26*a.x,(y)*1.25)))*r); }
    float u=clamp(rr,0.,1.),big=smoothstep(45.,130.,r),ray=vn(vec2(th*n*.7,sd)); vec2 wv=l*.021+sd+vec2(vn(l*.013+sd),vn(l*.013+sd+9.))*2.2; float fold=1.-abs(2.*vn(wv)-1.),roll=fbm3(l*.026+sd*2.3); // a big one is folded over on itself like batter
    pr=dome(D/clamp(r*.42,3.,15.))*(mix(.50,.26,big)+mix(.30,.18,big)*smoothstep(.15,.7,u)*(.6+.8*ray)+.34*(lump-.38)*mix(1.,.45,big)+.10*(1.-big)*vn(l*.17+sd)+big*(.42*fold*fold+.50*(roll-.35))); }
  else if(k==2){ // ---- a streak: long, combed the way it went, ragged at both ends
    float x=l.x,y=l.y,ln=vn(vec2(y*.30+sd*5.,x*.012)),lf=vn(vec2(y*.75+sd*9.,x*.02)),w=r*(.86+.26*(vn(vec2(x*.035,sd))-.5)+.16*(vn(vec2(x*.11,sd+5.))-.5));
    float side=w-abs(y+(vn(vec2(x*.022,sd+9.))-.5)*r*.35),tail=smoothstep(-hl,-hl*.3,x),end=hl+r*.5-abs(x)-(ln*1.1+lf*.5)*min(hl*.5,r*1.5)*mix(1.3,.8,tail);
    D=min(side*mix(.75,1.,tail),end*.7); vec2 c=vec2(x/ (r*.7),y/(r*.7)),i=floor(c); vec2 a=h22(i+sd*3.); if(a.x>.80&&abs(x)<hl+r*.8) D=max(D,(.10+.16*a.y)*r*.7-length(c-i-.5)*r*.7);
    pr=dome(D/clamp(r*.55,3.,13.))*(.50+.34*ln+.16*lf+.20*(lump-.4)); }
  else { float s=l.y>0.?1.:1.25; vec2 q=vec2(l.x,l.y*s)/r; float th=atan(q.y,q.x); D=(.95+.10*sin(2.*th+h1.x*6.3)+.05*sin(3.*th+h1.y*6.3)-length(q))*r; pr=dome(D/max(r*.8,2.))*.9; } // ---- a drip
  float bw=clamp(r*.22,1.6,4.),w=smoothstep(-bw,bw,D)*.97; if(w<=0.&&D<-bw)discard;
  // where two colours meet they fold into each other instead of one covering the other
  float marble=smoothstep(.30,.66,fbm3(vP*.045+vec2(sd*.37,-sd*.21)+(lump-.5)*1.6)); float ca=smoothstep(-bw,bw*2.2,D)*mix(.50,.97,marble);
  vec3 c=vC*(.95+.12*(lump-.5));
  float pale=smoothstep(.72,.86,min(vC.r,min(vC.g,vC.b))); if(pale>0.) c=mix(c,vec3(.36,.35,.24),pale*.8*smoothstep(.50,.72,fbm3(l*mix(.11,.04,smoothstep(30.,120.,r))+sd*1.7)+.22*smoothstep(.75,.0,length(l)/r)-.08)); // a pigeon's has a dark heart: white on white marble would not read
  o0=vec4(c*ca,ca); o2=vec4(ca,0.,0.,ca); o1=vec4(w,clamp(am*1.12*pr,0.,1.)*w,0.,w); }`;

/* ------------------------------------------------------------------ the painted floor, 2: what changed is worked out once */
// "Developed" paint, two RGBA8 textures the frame reads:
//   skin   rgb colour as it lies (deep: darker), a: over .5 inside the paint, the distance to its edge at 7 units a full step; under .5 a stain (film)
//   form   rg the normal's xy, b: light that arrives (.75 all of it; more: bleached), a: thickness
export const TILE_VS = `layout(location=0) in vec2 a0; uniform vec2 uTile,uSize; void main(){ vec2 p=min((a0+vec2(gl_VertexID&1,gl_VertexID>>1))*uTile,uSize); gl_Position=vec4(p/uSize*2.-1.,0.,1.); }`;
export const DEVELOP_FS = `${NOISE}${LDIR}
uniform sampler2D uPaint,uBody,uStain; uniform float uU; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; // uU: units a texel
const float THR=.34,TALL=11.5;
float up(vec4 b){ float s=clamp((b.r-THR)/.54,0.,1.); return sqrt(s*(2.-s))*(1.7+TALL*b.g); }
void main(){
  vec2 sz=vec2(textureSize(uBody,0)),px=1./sz,uv=gl_FragCoord.xy*px,un=px/uU,P=gl_FragCoord.xy*uU; vec4 b=tx(uBody,uv),c=vec4(tx(uPaint,uv).rgb,tx(uStain,uv).r);
  vec4 e=tx(uBody,uv+vec2(px.x,0.)),w=tx(uBody,uv-vec2(px.x,0.)),s=tx(uBody,uv+vec2(0.,px.y)),n=tx(uBody,uv-vec2(0.,px.y));
  vec4 se=tx(uBody,uv+px),nw=tx(uBody,uv-px),ne=tx(uBody,uv+vec2(px.x,-px.y)),sw=tx(uBody,uv+vec2(-px.x,px.y));
  float h=up(b); vec2 g=vec2(up(e)-up(w),up(s)-up(n))*.25+vec2(up(se)+up(ne)-up(sw)-up(nw),up(se)+up(sw)-up(ne)-up(nw))*.125; g/=uU;
  vec2 gw=vec2(e.r-w.r,s.r-n.r)/(2.*uU); float d=(b.r-THR)/max(length(gw),.018),edge=clamp(.5+d/7.,0.,1.);
  // the light it stands in: its own small shadows, thrown away from the window, and the dark at the foot of every fold
  vec2 ld=normalize(L.xy); float sh=0.; for(int i=0;i<5;i++){ float t=i==0?1.8:i==1?3.6:i==2?6.:i==3?9.:13.; sh=max(sh,smoothstep(.0,2.6,up(tx(uBody,uv+ld*t*un))-h-t*.52)*(1.-t*.03)); }
  float ring=0.,near=0.; for(int i=0;i<8;i++){ float a=float(i)*.7854+.3; vec2 v=vec2(cos(a),sin(a)); ring+=up(tx(uBody,uv+v*11.*un)); if((i&1)==0) near+=up(tx(uBody,uv+v*4.5*un)); }
  float dip=max(ring*.125-h,0.),nick=max(near*.25-h,0.),ao=1./(1.+dip*.075+nick*.16); float light=(1.-.62*sh)*ao;
  vec3 N=normalize(vec3(-g*1.05,1.));
  vec3 col=c.rgb/max(c.a,1e-3); if(c.a<.002)col=vec3(.4,.27,.18);
  float deep=1.-exp(-h/7.); col=col*col; col*=mix(1.22,.66,deep); float m=dot(col,vec3(.3,.55,.15)); col=max(mix(vec3(m),col,mix(1.,1.16,deep)),0.); col*=.93+.14*fbm3(P*.03); col=sqrt(clamp(col,0.,1.));
  float film=.44*smoothstep(.03,.70,c.a)*step(edge,.5);
  o0=vec4(col,max(edge,film)); o1=vec4(N.xy*.5+.5,.75*light+.25*clamp(b.b,0.,1.)*(1.-smoothstep(.4,.6,edge)),clamp(h/14.,0.,1.)); }`;
/** the half-size copy, for when the camera is far off */
export const HALF_FS = `uniform sampler2D uPaint,uBody; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ vec2 uv=gl_FragCoord.xy*2./vec2(textureSize(uPaint,0)); o0=tx(uPaint,uv); o1=tx(uBody,uv); }`;
export const COPY_FS = `uniform vec2 uSize; uniform sampler2D uPaint,uBody,uStain; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){ vec2 uv=gl_FragCoord.xy/uSize; o0=tx(uPaint,uv); o1=tx(uBody,uv); o2=tx(uStain,uv); }`;

/* ------------------------------------------------------------------ the room: surround, far wall, floor and mess in one pass over the screen */
export const ROOM_FS = (q) => `${NOISE}${VIG}${LIGHT(q)}
uniform sampler2D uFa,uFr,uWall,uSkin,uForm,uGrain; uniform vec4 uCam; uniform vec2 uRes,uArena; uniform vec3 uDark,uClean; uniform vec4 uLod; uniform vec3 uTile,uHas; uniform vec4 uPatch[16],uPatchC[16]; uniform int uPatchN; out vec4 o;
// uCam: middle and size of the view. uTile: units a floor tile covers, the wall's height, units a repeat of the wall. uLod: floor, mess, wall, grain. uHas: floor there, wall there, units a pixel
void main(){
  vec2 s=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes,P=uCam.xy+(s-.5)*uCam.zw; float upp=uHas.z; vec3 C;
  vec2 q=max(-P,P-uArena); float out_=max(q.x,q.y);
  if(out_<upp){
    vec4 g1=textureLod(uGrain,P/190.,uLod.w+.4),g2=textureLod(uGrain,P/1370.+.31,0.);
    vec3 al=uClean,N=vec3(0.,0.,1.); float gl=0.;
    if(uHas.x>.5){ vec2 u=P/uTile.x; al=textureLod(uFa,u,uLod.x).rgb; vec3 r=textureLod(uFr,u,uLod.x).rgb*2.-1.; float ln=length(r); N=r/max(ln,.05); gl=clamp((.97-ln)*4.,0.,1.); }
    al=lin(al)*(.955+.09*g2.b); N.xy*=1.15;
    for(int i=0;i<16;i++){ if(i>=uPatchN)break; vec4 p=uPatch[i]; float d=length((P-p.xy)/p.zw)+(g2.r-.5)*.30+(g1.g-.5)*.14,k=smoothstep(1.,.72,d)*uPatchC[i].a; al=mix(al,dot(al,vec3(.3,.55,.15))*uPatchC[i].rgb,k); } // patches of other ground (a path, a lawn): the floor's own picture in another colour, ragged at the edge; the mess goes over them like over any floor
    vec2 mu=P/uArena; vec4 sk=textureLod(uSkin,mu,uLod.y),fo=textureLod(uForm,mu,uLod.y);
    float aa=clamp(upp*.75/7.,.03,.34),cov=smoothstep(.5-aa,.5+aa,sk.a),film=clamp(sk.a*2.3,0.,1.)*(1.-cov),light=min(fo.b/.75,1.),ble=clamp((fo.b-.75)*4.,0.,1.)*(1.-cov),thick=fo.a;
    vec3 mc=lin(sk.rgb),hue=mc/max(max(mc.r,max(mc.g,mc.b)),.02);
    al=mix(al,vec3(dot(al,vec3(.3,.55,.15)))*1.12+.13,ble*.62); al*=1.-.10*ble*smoothstep(.35,.7,g1.b);                        // bleach: paler than the floor ever was
    al*=mix(vec3(1.),hue*.80,film*.42);                                                                                          // a stain filters what the floor sends back
    vec3 n=vec3(fo.rg*2.-1.,0.);
${q > 0 ? '    n.xy+=(g1.rg-.5)*mix(.12,.30,thick);\n' : ''}    n.xy+=N.xy*.45*(1.-smoothstep(.05,.35,thick));                                                                               // thin paint follows the tiles under it
    n.xy*=min(1.,.96/max(length(n.xy),1e-4)); n.z=sqrt(max(1.-dot(n.xy,n.xy),.05));
    N=normalize(mix(N,n,cov)); float see=cov*mix(.86,1.,smoothstep(.02,.22,thick)); al=mix(al,mc,see);
    vec4 m=mix(vec4(mix(.62,.30,gl),mix(.22,.55,gl),.22*gl,.25),vec4(.25,.80,.54,.46),cov); m.xy=mix(m.xy,vec2(.3,.6),film*.6);
    float wall=1.-.42*exp(-max(P.y,0.)/26.)-.16*exp(-max(P.y,0.)/110.),rim=min(min(P.x,uArena.x-P.x),uArena.y-P.y); wall*=1.-.30*exp(-max(rim,0.)/16.);
    vec3 spc,c=lit(al,N,m,light*mix(1.,wall,.7),mix(1.,light,.8)*wall,spc);
    C=srgb(c+spc*mix(1.,light,.6)); if(out_>-upp) C=mix(C,uDark*.8,smoothstep(-upp,upp,out_)); }
  if(out_>=upp||P.y<upp){
    vec3 dk=uDark*(1.+.35*exp(-max(out_,0.)/90.))*mix(.55,1.,1.-exp(-max(out_,0.)/14.));                                        // the floor's own shadow under its edge, then a little of its light
    if(P.y<0.&&P.y>-uTile.y-2.&&P.x>-2.&&P.x<uArena.x+2.){ vec3 w=uClean*.62; if(uHas.y>.5) w=textureLod(uWall,vec2(P.x/uTile.z,1.+P.y/uTile.y),uLod.z).rgb;
      w*=1.-.35*exp(P.y/16.); float in_=smoothstep(-2.,0.,P.x)*smoothstep(uArena.x+2.,uArena.x,P.x)*smoothstep(-uTile.y-1.,-uTile.y+1.,P.y); w*=mix(.62,1.,smoothstep(-uTile.y,-uTile.y*.45,P.y)); dk=mix(uDark,w,in_); }
    C=out_>=upp?dk:mix(dk,C,smoothstep(-upp,upp,P.y)); }
  o=vec4(C*vig(gl_FragCoord.xy/uRes)+(h12(gl_FragCoord.xy)-.5)/255.,1.); }`;

/* ------------------------------------------------------------------ everything that stands or flies, one stream of quads */
// modes: 0 sprite of the atlas, 2 a live figure, 3 a band, 4 pip, 6 placeholder, 7 a flat picture (shadows: no light)
export const SPR_VS = `
layout(location=0) in vec4 a0; // x y angle flip
layout(location=1) in vec4 a1; // uv box: u v du dv
layout(location=2) in vec4 a2; // size and anchor, units (already scaled)
layout(location=3) in vec2 a3; // glow, mode
layout(location=4) in vec4 a4; // tint, opacity
layout(location=5) in vec4 a5; // rough shine coat subsurface
uniform vec4 uV; uniform vec2 uAs; uniform float uPx; // centre and units -> clip; atlas size; screen px per unit
out vec2 uv; out vec2 vL; flat out vec4 vR,vB,vS,vT,vM; flat out float vLod,vG; flat out int vK;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1),l=q*a2.xy-a2.zw; vL=l; float f=a0.w<0.?-1.:1.; l.x*=f; float c=cos(a0.z),s=sin(a0.z);
  vec2 w=a0.xy+vec2(c*l.x-s*l.y,s*l.x+c*l.y); uv=a1.xy+q*a1.zw; vK=int(a3.y+.5); vG=a3.x;
  vec2 tp=a1.zw*uAs/max(a2.xy*uPx,vec2(1e-4)); vLod=clamp(log2(max(min(tp.x,tp.y),1e-3)),0.,3.);
  vec2 in_=.5*exp2(vLod)/uAs; vB=vec4(a1.xy+in_,a1.xy+a1.zw-in_); vR=vec4(c,s,f,0.); vS=a2; vT=a4; vM=a5;
  gl_Position=vec4((w-uV.xy)*uV.zw,0.,1.); }`;

export const SPR_FS = (q, relief) => `in vec2 uv; in vec2 vL; flat in vec4 vR,vB,vS,vT,vM; flat in float vLod,vG; flat in int vK;
uniform sampler2D uA,uR,uFig; uniform vec2 uRes; out vec4 o; ${VIG}${LIGHT(q)}
void main(){
  float vg=vig(gl_FragCoord.xy/uRes),al=vT.a; vec3 spc;
  if(vK==7){ vec4 a=textureLod(uA,clamp(uv,vB.xy,vB.zw),vLod)*al; o=vec4(a.rgb*vT.rgb*vg,a.a); return; }
  if(vK==0||vK==6){
    vec2 u=clamp(uv,vB.xy,vB.zw); vec4 a,r; vec3 N; float h=.5,wet=0.; bool clear=vM.z>.88; // clear: glass, bubbles, water: highlights stand on them even where one sees through
    if(vK==0){ a=textureLod(uA,u,vLod); if(a.a<.004)discard; r=textureLod(uR,u,vLod)/a.a; a.rgb/=a.a; h=r.a; N=r.rgb*2.-1.; float ln=length(N); N/=max(ln,.05); wet=clamp((.93-ln)*5.,0.,1.)*(clear?1.:smoothstep(.85,1.,a.a)); } // the art says with the normal's length how glazed a spot is: 1 matt, .7 glazed
    else { vec2 e=vS.xy*.5-abs(vL-(.5*vS.xy-vS.zw)); float d=min(e.x,e.y); a=vec4(1.,.28,.62,smoothstep(0.,1.5,d)); if(fract((vL.x+vL.y)/22.)<.5)a.rgb*=.8; N=vec3((e.x<e.y?vec2(sign(vL.x),0.):vec2(0.,sign(vL.y)))*smoothstep(7.,0.,d)*.7,0.); }
    vec4 m=vM; m.xyz=mix(m.xyz,vec3(min(m.x,.16),max(m.y,.85),max(m.z,.7)),wet);
    float lz=min(dot(N.xy,N.xy),.98); N.z=sqrt(1.-lz); N.xy*=inversesqrt(max(dot(N,N),1e-4)); N.x*=vR.z; N.xy=vec2(vR.x*N.x-vR.y*N.y,vR.y*N.x+vR.x*N.y);
    float key=1.;
${relief ? `    if(vK==0){ // the relief throws small shadows on itself
      vec2 d=normalize(L.xy); d=vec2(vR.x*d.x+vR.y*d.y,-vR.y*d.x+vR.x*d.y); d.x*=vR.z; vec2 st=d*(vB.zw-vB.xy)/max(vS.xy,vec2(1.)); float sh=0.;
      for(int i=0;i<${relief};i++){ float g=i==0?3.5:i==1?8.:15.; vec2 v=u+st*g; if(v.x<vB.x||v.y<vB.y||v.x>vB.z||v.y>vB.w)break; vec4 e=textureLod(uR,v,vLod+.5); float ea=textureLod(uA,v,vLod+.5).a; sh=max(sh,smoothstep(.4,3.4,(e.a-h*ea)*50.-g*.62*ea)*(1.-g*.03)); }
      key=1.-.7*sh; }
` : ''}    vec3 c=lin(clamp(a.rgb*vT.rgb,0.,1.)),w=lit(c,N,m,key,1.,spc);
    vec3 C=srgb(w+spc); C=mix(C,vec3(1.,.985,.95)*(.80+.20*N.z),clamp(vG,0.,1.)*.92);
    float cover=a.a*al,see=clear?1.:0.,sa=see*max(spc.r,max(spc.g,spc.b))*smoothstep(0.,.12,a.a)*al*(1.-a.a);
    o=vec4(C*cover+see*pow(min(spc,1.),vec3(.6))*(1.-a.a)*smoothstep(0.,.12,a.a)*al*.8,min(cover+sa*.5,1.)); o.rgb*=vg; return; }
  if(vK==2){ vec4 a=tx(uFig,uv); if(a.a<.004)discard; vec3 c=mix(a.rgb*vT.rgb,vec3(a.a),clamp(vG,0.,1.)*.85); o=vec4(c*vg,a.a)*al; return; }
  if(vK==3){ // a band of clay: round, lit, faintly twisted
    vec2 q=vL; float r=vS.y*.5-1.; q.x=max(abs(q.x)-(vS.x*.5-r-1.),0.); float d=length(q),a=smoothstep(r+.6,r-.6,d); if(a<=0.)discard;
    float y=clamp(vL.y/r,-1.,1.); vec3 N=vec3(0.,y*.95,0.); N.y+=.10*sin((vL.x+vL.y*1.2)*.42); N.z=sqrt(max(1.-N.y*N.y,.05)); N.xy=vec2(vR.x*N.x-vR.y*N.y,vR.y*N.x+vR.x*N.y);
    vec3 w=lit(lin(vT.rgb),N,vM,1.,1.,spc); a*=al; o=vec4(srgb(w+spc)*a*vg,a); return; }
  float r=vS.x*.5-1.,a=smoothstep(r+.7,r-.7,length(vL)); vec3 N=vec3(vL/r,0.); N.z=sqrt(max(1.-dot(N.xy,N.xy),.05)); vec3 w=lit(lin(vT.rgb),N,vM,1.,1.,spc); a*=al; o=vec4(srgb(w+spc)*a*vg,a); }`;
