// What the poop is made of (fluid.js draws it; ?poop=old in the address brings back the smooth glossy liquid of FLUID_FS in shaders.js).
// The liquid: thin and dark with a lumpy slurry in it, matt, several browns that travel with it, see-through where it is thin; the floor round it is soaked, a puddle
// that has stood gets a dark rim and goes dull, and what light it catches is small and broken. MUCK_FS.
// The lumps and the drops (show/clods.js): a knot of balls, rough, crumbly, creased, one quad each. CLOD_VS, CLOD_FS.
import { NOISE, VIG, LIGHT, NIGHT } from './shaders.js';

const GRAD = `
/* value noise with its slope: x the value, yz d/dp */
vec3 vnd(vec2 p){ vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f-1.)*(f-1.); float a=h12(i),b=h12(i+vec2(1,0)),c=h12(i+vec2(0,1)),d=h12(i+vec2(1,1)),k=a-b-c+d; return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,du*(vec2(b-a,c-a)+k*u.yx)); }
/* a few browns out of one colour: 0 nearly black, .5 itself, 1 pale and yellowish */
vec3 browns(vec3 c,float t){ float l=dot(c,vec3(.3,.6,.1)); vec3 dk=mix(c*.40,vec3(.034,.014,.006)*(.6+l*6.),.35),pl=mix(c*1.55,vec3(1.,.66,.30)*(l*1.5+.03),.42); return t<.5?mix(dk,c,smoothstep(0.,.5,t)):mix(c,pl,(t-.5)*2.); }
`;

/** uMat: what each place of the grid is like: r which brown, g how long it has stood, b what the mop or a sliding lump left on the floor. uPool.x: from here down it is floor */
export const MUCK_FS = `in vec2 vW; ${NOISE}${VIG}${LIGHT}${NIGHT}${GRAD}
uniform sampler2D uField,uMat,uMask,uMir; uniform vec4 uBox,uMk,uK,uG,uPool; uniform vec3 uCol; uniform vec2 uRes; uniform vec4 uCut; out vec4 o;
vec3 spline(vec2 q){ q-=.5; vec2 i=floor(q),u=q-i,w0=(1.-u)*(1.-u)*(1.-u)/6.,w1=(4.-6.*u*u+3.*u*u*u)/6.,w3=u*u*u/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/uG.xy,b=(i+1.5+w3/g1)/uG.xy;
  return (tx(uField,a).rgb*g0.x+tx(uField,vec2(b.x,a.y)).rgb*g1.x)*g0.y+(tx(uField,vec2(a.x,b.y)).rgb*g0.x+tx(uField,b).rgb*g1.x)*g1.y; }
float inv(float f){ f=clamp(f,.004,.996); return log(f/(1.-f))*.5875; }
void main(){
  vec2 p=vW-uBox.xy,cell=uBox.zw/uG.xy,q=p/cell; float cs=.5*(cell.x+cell.y),t=uK.x; vec3 F=spline(q); vec4 M=tx(uMat,q/uG.xy);
  float pool=smoothstep(uPool.x-4.,uPool.x+12.,vW.y); if(F.r<.03&&F.g<.05&&(M.b<.02||pool<=0.))discard;
  if(pool<=0.&&F.r<.10)discard; // outside, and nothing to soak into
  vec2 P=p+uG.z*31.,A=P;
  vec2 e=vec2(.9,0.); vec2 x0=(q+e)/uG.xy,x1=(q-e)/uG.xy,y0=(q+e.yx)/uG.xy,y1=(q-e.yx)/uG.xy; vec3 gx=(tx(uField,x0).rgb-tx(uField,x1).rgb)/(1.8*cell.x),gy=(tx(uField,y0).rgb-tx(uField,y1).rgb)/(1.8*cell.y);
  vec2 g1=vec2(gx.r,gy.r),g2=vec2(gx.g,gy.g); float l1=length(g1);
  float d1=(F.r-.5)/max(l1,.35/cs*.12),d2=inv(F.g)*2.13*cs,d3=inv(F.b)*5.9*cs;
  const mat2 TU=mat2(.8,.6,-.6,.8),TV=mat2(.28,.96,-.96,.28); vec3 n0=vnd(TU*A*.031),n1=vnd(TV*A*.083+7.),n2=vnd(A*.21+3.); n0.yz=n0.yz*TU; n1.yz=n1.yz*TV; // three sizes of uneven
  d1+=((n1.x-.5)*5.6+(n2.x-.5)*3.4+(n0.x-.5)*3.)*mix(.72,1.,pool); // no edge is smooth
  float d=mix(d1,max(d2,min(d1,6.)),smoothstep(3.,9.,d1)),deep=max(mix(d,d3,smoothstep(16.,40.,d2)),0.),aa=.75/uK.y,a=smoothstep(-aa,aa,d1);
  vec3 base=lin(uCol); float dry=M.g*pool; vec4 under=vec4(0.);
  if(pool>0.&&a<1.){ // soaked in round the edge, and what was wiped over the boards
    P.y+=3.*sin(P.x*.021)+1.6*sin(P.x*.057+1.); float halo=smoothstep(.05,.40,F.g+(n1.x-.5)*.16)*(.34+.26*dry),s=.56*vn(vec2(P.x*.009,P.y*.19))+.26*vn(vec2(P.x*.026+4.,P.y*.55))+.18*n1.x,wipe=smoothstep(.60-.34*M.b,.92-.18*M.b,s)*smoothstep(0.,.35,M.b)*(.30+.42*vn(vec2(P.x*.017,P.y*.06)+9.));
    float k=max(halo,wipe)*pool; vec3 sc=browns(base,.20+.35*s)*(uKey*.52+uSky*.5); under=vec4(srgb(sc)*k,k); }
  vec4 body=vec4(0.);
  if(a>0.){
    vec2 out_=-(g1*.35+g2); out_/=max(length(out_),1e-5); float R=mix(min(15.,1.9*cs+4.),20.,pool),k=1.-clamp(d/R,0.,1.);
    float thick=1.-exp(-deep/34.),th=smoothstep(0.,15.,d+(n0.x-.5)*9.);
    // the slurry: soft knobs of two sizes, more of them where it is thick and where the noise says so
    vec3 col; float knob=0.,rim=0.; vec2 slope=n0.yz*.30+n1.yz*.24+n2.yz*.10;
    vec2 c0=A/15.+n0.yz*.12,ci=floor(c0-.5); float id=0.; for(int y=0;y<2;y++)for(int x=0;x<2;x++){ // the four nearest cells are enough: none reaches further than .7 of one
      vec2 g=ci+vec2(x,y),h=h22(g+uG.z); float s=h12(g+5.); if(s<.50-.16*thick)continue; vec2 v=(c0-g-.2-.6*h)*15.; v*=vec2(.92,mix(1.,1.5,pool)); float r=2.6+6.6*fract(s*7.31),l=length(v)+(n2.x-.5)*4.6+(n1.x-.5)*6.,w=smoothstep(r+1.3,r-1.3,l); rim=max(rim,smoothstep(r+5.,r-1.,l)*(1.-w)*smoothstep(-.4,.9,(v.y+v.x*.6)/r)); if(w>knob){ knob=w; id=s; slope=mix(slope,-v/r*.62*smoothstep(0.,r,l)+n2.yz*.10,w); } }
    knob*=smoothstep(2.,7.,d)*mix(.55,1.,pool); rim*=smoothstep(2.,7.,d);
    float tone=M.r+(n0.x-.5)*.62+(n1.x-.5)*.30+(n2.x-.5)*.16; tone=mix(tone,.38+.34*fract(id*19.7)+(n2.x-.5)*.3,knob*.75); tone-=.20*thick*(1.-knob)+.26*rim-.10*(1.-th);
    col=browns(base,clamp(tone,0.,1.)); col=mix(col,col*col/max(dot(col,vec3(.4,.5,.1)),.01),.22*(1.-knob)); col*=mix(1.08,.74,thick)*(.94+.12*vn(A*.72));
    { vec2 f=A/6.3,fi=floor(f); float h=h12(fi+11.); if(h>.90){ vec2 v=(f-fi-.3-.4*h22(fi+2.))*6.3; float r=.5+h12(fi+23.)*.9,w=smoothstep(r+.5,r-.4,length(v*vec2(1.,1.5)))*smoothstep(3.,6.,d); col=mix(col,h>.9955?vec3(.62,.34,.05):h>.955?col*2.1+.01:col*.35,w*.85); } } // crumbs, and now and then a bit of sweetcorn
    float set=dry*smoothstep(.15,.6,dry); col*=1.-.52*set*smoothstep(0.,1.6,d)*smoothstep(8.5,3.2,d+(n1.x-.5)*3.); col=mix(col,mix(col,vec3(dot(col,vec3(.33))),.30)*1.22+.006,set*smoothstep(4.,11.,d)); // a dark rim where it stood, and inside it pales
    vec3 N=vec3(out_*k*k*mix(.84,.86,pool)-slope*mix(.44,.50,pool),0.); N.xy*=min(1.,.94/max(length(N.xy),1e-4)); N.z=sqrt(max(1.-dot(N.xy,N.xy),.06));
    vec4 mk=tx(uMask,(vW-vec2(5.,8.)-uMk.xy)*uMk.zw+.5); float over=uG.w<1.5?mk.g:uG.w<2.5?mk.b:0.,key=1.-.7*over;
    vec3 spc,c=lit(col,N,vec4(.92,.10,0.,.30),key,(1.-.35*over)*(1.-.35*rim),spc); spc*=.5;
    // wet: only bits of a glint, where the small bumps happen to face the lamp
    float wet=(1.-.9*set)*(1.-knob*.72),gate=smoothstep(.44,.60,.6*vn(A*.055+vec2(t*.05,2.))+.4*n1.x); vec3 Ng=normalize(vec3(out_*k*k*mix(.80,.35,pool)-(n0.yz*.55+n1.yz*.62+n2.yz*.10)*mix(.62,1.,pool),1.)); float nh=max(dot(Ng,normalize(L+vec3(0.,0.,1.))),0.);
    spc+=(uKey*.50+uSky*.14)*(smoothstep(.975,.996,nh)*1.1+smoothstep(.80,.99,nh)*.10)*mix(.25,1.,gate)*wet*key*mix(.62,.55,pool);
    spc+=uSky*.30*(1.-pool)*exp(-(d-2.6)*(d-2.6)*.45)*smoothstep(.35,.95,-out_.y)*smoothstep(.45,.72,vn(vec2(A.x*.07,A.y*.05)))*wet*key; // and a broken thread of it along the top
    if(pool>0.&&uPool.y>0.){ float hh=max(vW.y-uPool.x+7.,0.)*2.6; vec4 m=textureLod(uMir,(vec2(vW.x+N.x*26.,uPool.x-hh)-uMk.xy)*uMk.zw+.5,2.2+hh*.012); c+=lin(m.rgb)*.15*pool*wet*smoothstep(4.,12.,d); } // hardly a mirror
    float see=mix(mix(.84,.66,pool),mix(.95,.985,pool),th); see=max(see,max(knob*.97,smoothstep(12.,26.,d))); see=max(see,min(1.,spc.r*1.3)); float al=a*see; body=vec4(srgb(c+spc)*al,al);
  }
  o=body+under*(1.-body.a); float gn=mix(1.,.60,uSp.w*(1.-.9*ring((vW-uSp.xy)*vec2(1.,.6)))); o.rgb*=vig(gl_FragCoord.xy/uRes)*gn*tone(gn); if(o.a<.004)discard; }`;

export const CLOD_VS = `layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2; layout(location=3) in vec4 a3; uniform vec4 uV; out vec2 vP,vW; flat out vec4 v0,v1,v2,v3;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; if(a1.w>.5&&a1.w<1.5){ float c=cos(a2.w),s=sin(a2.w); q*=vec2(a2.z,1.)*a0.z+1.; vP=mat2(c,s,-s,c)*q; } else vP=q*(a0.z*1.28+1.5); vW=a0.xy+vP; v0=a0; v1=a1; v2=a2; v3=a3; gl_Position=vec4((vW-uV.xy)*uV.zw,0.,1.); }`;
export const CLOD_FS = `in vec2 vP,vW; flat in vec4 v0,v1,v2,v3; ${NOISE}${VIG}${LIGHT}${NIGHT}${GRAD}
uniform sampler2D uMask; uniform vec4 uMk,uK; uniform vec2 uRes; out vec4 o;
mat2 turn(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
void main(){
  float r=v0.z,px=1./(uK.y*r),sd=v3.x,wet=v2.y,kind=v1.w; vec2 q=vP/r; mat2 D=turn(v2.w),I=transpose(D); q=I*q; q*=vec2(1./v2.z,sqrt(v2.z)); q=D*q; q.y=(q.y-.5*v3.z)/(1.-v3.z); q.x*=1.-v3.z*.5; // longer as it flies, flatter as it lands
  vec3 base=lin(v1.rgb),N,col,spc; float a,occ=1.,gl=0.;
  if(kind>.5&&kind<1.5){ // a drop of the thin stuff: a round head and a tail behind it
    vec2 u=I*(vP/r); u.x/=v2.z; u.y*=1.+max(-u.x,0.)*1.5; u.y+=.12*sin(u.x*5.+sd); float l=length(u); a=smoothstep(.86+px,.86-px,l); if(a<=0.)discard;
    N=vec3(D*(u/.86)*.8,0.); N.z=sqrt(max(1.-dot(N.xy,N.xy),.1)); col=browns(base,.34+.3*vn(u*2.+sd)); a*=.90; gl=smoothstep(.20,.08,length(u-I*vec2(-.26,-.30)))*.5; }
  else {
    mat2 T=turn(v0.w),U=transpose(T); vec2 s=U*q; float h=-1.; vec2 g=vec2(0.); float who=0.; bool corn=kind>1.5;
    vec3 w0=vnd(s*2.3+sd),w1=vnd(s*6.1+sd*3.); vec2 sw=s+(w0.yz*.035+w1.yz*.014)*(corn?.3:1.);
    float crease=0.; { float k=.15; for(int i=0;i<(corn?1:4);i++){ vec2 hh=h22(vec2(sd*7.+float(i)*3.1,sd+float(i))); float an=float(i)*2.3+hh.x*1.6,R=i==0?.64:.32+.24*hh.y; vec2 c=i==0?vec2(0.):vec2(cos(an),sin(an)*.72)*(.30+.22*hh.x),v=sw-c; v*=corn?vec2(1.,1.35-.5*v.x):i==0?vec2(.80,1.06+.3*fract(sd*1.7)):vec2(1.); float z=R*R-dot(v,v); z=z>0.?sqrt(z)+(i==0?0.:.06):z*2.;
      if(i==0){ h=z; g=v/R; who=hh.y; } else { float d=clamp(.5+.5*(z-h)/k,0.,1.); h=mix(h,z,d)+k*d*(1.-d); g=mix(g,v/R,d); who=mix(who,hh.y,d); crease=max(crease*(1.-d),4.*d*(1.-d)); } } } a=smoothstep(-px*2.5,px*2.5,h); // soft knobs pressed together; where two meet it is darker
    vec2 ns=g*.84-(w0.yz*.15+w1.yz*.12)*(corn?.15:1.); N=vec3(T*ns,0.); N.xy*=min(1.,.95/max(length(N.xy),1e-4)); N.z=sqrt(max(1.-dot(N.xy,N.xy),.06));
    if(corn){ col=base*(.72+.5*w0.x)*mix(.55,1.,smoothstep(-.6,.1,s.x)); gl=smoothstep(.17,.05,length(q-vec2(-.20,-.24)))*.28; }
    else { float t=.44+.26*who+(w0.x-.5)*.55+(w1.x-.5)*.26; col=browns(base,clamp(t,0.,1.))*(1.-.42*crease)*(.86+.28*vn(s*15.+sd)); occ=1.-.45*crease; float f=h12(floor(s*5.5+sd)+2.); if(f>.93) col=mix(col,f>.97?col*2.2+.01:col*.3,.7*smoothstep(.45,.15,length(fract(s*5.5+sd)-.5)));
      if(fract(sd*3.77)<.14){ vec2 v=(s-vec2(.20,-.16))*vec2(1.,1.4); float w=smoothstep(.20,.15,length(v)); col=mix(col,vec3(.66,.38,.06)*(.75+.4*w0.x),w); N.xy=mix(N.xy,T*(v*3.4),w*.8); } // a kernel in it
      gl=wet*smoothstep(.95,.985,dot(normalize(vec3(N.xy-T*w1.yz*.10,N.z)),normalize(L+vec3(0.,0.,1.))))*smoothstep(.50,.68,w0.x)*.16; col*=mix(1.15,.95,wet); } }
  float wl=v2.x-vW.y+(vn(vec2(vW.x*.22,sd))-.5)*2.4; if(v2.x<1e5){ a*=smoothstep(-1.4,1.,wl); col*=mix(.42,1.,smoothstep(0.,r*.45,wl)); } // up to here it stands in the liquid
  float sh=0.; if(v3.w<1e5){ vec2 v=(vW-vec2(v0.x+r*.16,v3.w))/vec2(r*1.05,r*.30); sh=.50*smoothstep(1.15,.25,length(v)); col*=mix(.62,1.,smoothstep(-.1,r*.7,v3.w-vW.y)); }
  vec4 mk=tx(uMask,(vW-vec2(5.,8.)-uMk.xy)*uMk.zw+.5); float key=1.-.7*mk.b; vec3 c=lit(col,N,vec4(.95,.08,0.,.26),key,occ*(1.-.3*mk.b),spc); c+=spc*.4+(uKey*.55+uSky*.15)*gl*key;
  a*=v3.y; sh*=v3.y*(1.-a); if(a+sh<.004)discard; float gn=mix(1.,.60,uSp.w*(1.-.9*ring((vW-uSp.xy)*vec2(1.,.6)))); o=vec4(srgb(c)*vig(gl_FragCoord.xy/uRes)*gn*tone(gn)*a,a+sh); }`;

/** For the poop that is a picture of the atlas (piles, pellets, cubes, splashes), in SPR_FS: a is the art's colour before the tint, N its normal, l where on it. It takes the glaze away and gives it browns and a grain */
export const MUD = `${GRAD}
void mud(inout vec3 a,inout vec3 N,vec2 l,float h,float sd){ float face=smoothstep(.16,.34,dot(a,vec3(.3,.6,.1))); vec3 n0=vnd(l*.055+sd),n1=vnd(l*.17+sd+9.),n2=vnd(l*.47+3.); float t=.5+((n0.x-.5)*.75+(n1.x-.5)*.5+(n2.x-.5)*.22)*face; a*=mix(vec3(.50,.44,.40),mix(vec3(1.),vec3(1.34,1.22,1.02),max(t*2.-1.,0.)),smoothstep(0.,.55,t)); a*=1.-.20*(1.-smoothstep(.30,.62,h))*face;
  float f=h12(floor(l*.36)+sd); if(f>.93&&face>.5) a*=mix(1.,f>.97?1.7:.45,smoothstep(.5,.15,length(fract(l*.36)-.5))); N.xy-=(n1.yz*.16+n2.yz*.20)*face; }
`;
