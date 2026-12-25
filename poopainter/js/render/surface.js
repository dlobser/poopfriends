// What is being painted on. Drawn once into a texture (it never moves), so these can be as fussy as
// they like. Coordinates: p in world units, y down, light from the upper left as in the shade pass.
import { NOISE } from './glsl.js';

export const SURFACE_IDS = ['tile', 'paper', 'porcelain', 'sidewalk', 'lawn', 'board', 'night', 'color', 'image'];

export const SURFACE_FS = `
${NOISE}
layout(location=0) out vec4 o0;
uniform int uKind; uniform vec2 uDocPx; uniform vec2 uDoc; uniform vec3 uColor; uniform sampler2D uImg; uniform vec4 uFit;
float grain(vec2 p){ return vn(p*1.1)*.5+vn(p*2.3+7.)*.5; }

vec3 tile(vec2 p){
  // whole tiles across the sheet, so none is a sliver
  vec2 n=max(vec2(1.),floor(uDoc/118.+.5)), sz=uDoc/n, q=p/sz, id=floor(q), f=(q-id)*sz;
  vec2 e=min(f,sz-f); float gw=2.6, r=5.; vec2 k=max(r+gw-e,0.); float d=min(min(e.x,e.y),r+gw-length(k))-gw;
  float rnd=h12(id+3.); vec2 tl=h22(id+11.)-.5;
  vec3 c=vec3(.945,.95,.94)*(1.+(rnd-.5)*.022); c.b*=1.+(h12(id+8.)-.5)*.014;
  // each glazed face leans its own way and catches the window a little differently
  vec2 u=f/sz-.5; c+=.03*dot(u,vec2(-.6,-.8)+tl*1.4);
  float gl=smoothstep(.55,.0,length((u-vec2(-.22,-.26)-tl*.18)*vec2(1.1,1.6))); c+=gl*.028;
  c+=(vn(f*.05+id*9.)-.5)*.012;
  // pillowed edge
  float b=smoothstep(4.2,0.,d); vec2 nr=vec2(step(f.x,sz.x-f.x)*-2.+1.,step(f.y,sz.y-f.y)*-2.+1.);
  vec2 side=e.x<e.y?vec2(nr.x,0.):vec2(0.,nr.y); if(k.x>0.&&k.y>0.) side=nr*normalize(k);
  float lit=dot(side,vec2(-.62,-.78)); c+=b*lit*.075; c+=smoothstep(1.6,.5,abs(d-1.9))*max(lit,0.)*.09;
  vec3 gr=vec3(.735,.72,.69)*(1.+(grain(p*.9)-.5)*.2)*(1.-.16*smoothstep(.35,.75,fbm(p*.012+4.)));
  gr*=mix(.78,1.,smoothstep(-2.6,-.4,d-0.)*0.+smoothstep(0.,2.2,-d));
  return mix(gr,c,smoothstep(-.45,.45,d)); }

vec3 paper(vec2 p){
  float t=fbm(p*.5)+.5*fbm(p*1.3+30.), tx=fbm((p+vec2(.9,.9))*.5)+.5*fbm((p+vec2(.9,.9))*1.3+30.);
  vec3 c=vec3(.968,.955,.92)+(tx-t)*-.17; c*=1.-.03*fbm(p*.006+2.);
  vec2 q=p*.05,i=floor(q); for(int j=0;j<2;j++){ vec2 r=h22(i+float(j)*19.); float an=r.x*6.28; vec2 o=(q-i-r)*20.; o=mat2(cos(an),-sin(an),sin(an),cos(an))*o; o.y+=o.x*o.x*.03*(r.y-.5);
    c-=smoothstep(.7,.1,abs(o.y))*smoothstep(7.,4.,abs(o.x))*step(r.y,.35)*.05; }
  return c; }

vec3 porcelain(vec2 p){
  vec2 u=(p-uDoc*.5)/uDoc.y; vec2 b=abs(u)-vec2(uDoc.x/uDoc.y*.5,.5)+.34; float d=length(max(b,0.))/.34; // the bowl curves up at the rim
  float s=d*d; vec2 n=normalize(u+1e-4)*s; float l=dot(n,vec2(.6,.76));
  vec3 c=vec3(.955,.962,.965); c+=l*.05-s*.05; c-=vec3(.03,.018,.01)*s;
  float h=smoothstep(.11,.05,abs(length((u-vec2(.1,.12))*vec2(.62,1.))-.62))*smoothstep(-.05,-.5,u.y+u.x*.35); c+=h*.05;
  c+=(fbm(p*.008)-.5)*.02; return c; }

vec3 sidewalk(vec2 p){
  float n=fbm(p*.02),g=grain(p); vec3 c=mix(vec3(.63,.615,.585),vec3(.72,.705,.67),n);
  c*=1.+(g-.5)*.22+(fbm(p*.25)-.5)*.16;
  for(int j=0;j<2;j++){ vec2 q=p*(.2+.17*float(j))+float(j)*40.,i=floor(q),r=h22(i); float d=length((q-i-.2-.6*r)*vec2(1.,1.2+r.x)); float a=smoothstep(.27,.17,d*(1.+r.y)); float k=h12(i+4.);
    c=mix(c,k<.45?vec3(.44,.43,.42):(k<.75?vec3(.83,.81,.77):vec3(.6,.52,.45)),a*.55*step(.35,h12(i+90.))); }
  vec2 q=p*.09,i=floor(q),r=h22(i+5.),pc=.15+.7*h22(i+77.); float pit=length((q-i-pc)*vec2(1.,.75+.5*r.x))/(.05+.1*r.x*r.x)+(vn(p*.9)-.5)*.7; if(r.y>.8){ c*=1.-.45*smoothstep(1.1,.7,pit); c+=.12*smoothstep(.35,.0,abs(pit-1.15))*step(0.,dot(q-i-pc,vec2(1.))); }
  // expansion joint and a wandering crack
  float jx=abs(p.x-uDoc.x*.68+ (vn(p*.3)-.5)*1.2), jd=smoothstep(4.6,3.2,jx); c=mix(c,vec3(.36,.34,.32)*(1.+(g-.5)*.4),jd); c+=.1*smoothstep(3.,0.,abs(jx-6.))*(1.-jd)*step(p.x,uDoc.x*2.);
  float cy=uDoc.y*.62+(fbm(vec2(p.x*.012,3.))-.5)*230.+(vn(vec2(p.x*.09,9.))-.5)*16.+(vn(vec2(p.x*.4,2.))-.5)*4.; float w=1.6*vn(vec2(p.x*.05,7.))+.35;
  if(p.x<uDoc.x*.68){ float d=abs(p.y-cy); c*=1.-.65*smoothstep(w+.7,w-.4,d); c+=.08*smoothstep(2.,0.,abs(p.y-cy-w-1.6)); }
  vec2 gm=(p-uDoc*vec2(.17,.24)); float gd=length(gm*vec2(.8,1.1))+ (fbm(p*.12)-.5)*9.; c=mix(c,vec3(.33,.31,.31)*(1.+(g-.5)*.1),smoothstep(11.,9.,gd)*.85); // old gum
  return c; }

vec3 lawn(vec2 p){
  float patch_=fbm(p*.008+3.); vec3 c=mix(vec3(.07,.115,.035),vec3(.12,.12,.05),vn(p*.1)*.7);
  for(int L=0;L<9;L++){ float fl=float(L), sc=.075+.004*fl; vec2 q=p*sc+fl*vec2(7.3,3.1),i=floor(q);
    for(int y=-1;y<=2;y++)for(int x=-1;x<=1;x++){ vec2 id=i+vec2(x,y); vec2 r=h22(id+fl*37.),r2=h22(id+fl*91.+5.);
      vec2 o=(q-id-r)/sc; float len=17.+13.*r2.x, bend=(r2.y-.5)*17.+(vn(id*.4+fl)-.5)*13.; float t=-o.y/len+.1; if(t<0.||t>1.)continue;
      float cx=bend*t*t+(r.x-.5)*5.*t, w=(1.65+.6*r.y)*(1.-t*t)*.95; float d=o.x-cx; float a=smoothstep(w+.45,w-.35,abs(d)); if(a<=0.)continue;
      float hue=r2.x*.6+patch_*.6; vec3 b=mix(vec3(.2,.37,.09),vec3(.43,.58,.17),hue); if(r.y>.945)b=vec3(.66,.58,.32);
      b*=(.42+.72*t)*(.5+.075*fl)*(1.+.26*step(d,0.)-.13)+.0; b+=smoothstep(.5,.0,abs(d+w*.15))*.045*t;
      c=mix(c*(1.-.35*smoothstep(w+3.,w,abs(d-1.6))),b,a); } }
  return c*1.06; }

vec3 board(vec2 p){
  vec3 c=vec3(.135,.2,.17)*(1.+(fbm(p*.02)-.5)*.16); vec2 q=mat2(.94,.34,-.34,.94)*p;
  float sm=fbm(vec2(q.x*.004,q.y*.03)+3.)*fbm(p*.006+8.); c+=vec3(.75,.8,.76)*smoothstep(.16,.5,sm)*.2*(.6+.8*vn(vec2(q.x*.02,q.y*.9)));
  c+=(grain(p*1.2)-.5)*.022; c+=vec3(.9)*smoothstep(.86,.98,vn(p*1.7))*.035;
  vec2 e=min(p,uDoc-p); c*=.82+.18*smoothstep(0.,120.,min(e.x,e.y)); return c; }

vec3 night(vec2 p){
  vec2 u=p/uDoc.y; vec3 c=mix(vec3(.018,.02,.052),vec3(.045,.032,.085),u.y);
  float band=exp(-pow((u.y-.52+(u.x-.85)*.42+(fbm(u*2.6)-.5)*.42)*3.6,2.)); float n=fbm(u*5.+3.),n2=fbm(u*13.+9.);
  c+=band*(vec3(.17,.12,.24)*smoothstep(.2,.8,n)+vec3(.05,.1,.16)*n2+vec3(.12,.05,.05)*smoothstep(.5,.8,n2))*.95; c*=1.-.5*band*smoothstep(.5,.72,fbm(u*8.+40.));
  for(int j=0;j<4;j++){ float s=.028+.03*float(j)+.045*float(j*j)*.35; vec2 q=p*s+float(j)*13.,i=floor(q),r=h22(i+float(j)*7.); vec2 o=(q-i-.15-.7*r)/s; float m=h12(i+33.);
    float keep=step(m,.1+.09*band*float(j)+.02*float(j)); float br=pow(h12(i+66.),4.)*1.25+.07; float d=length(o); float sz=j==0?1.25:.75;
    vec3 t=mix(vec3(1.,.82,.62),vec3(.68,.82,1.),h12(i+12.)); c+=keep*br*t*(exp(-d*d/(sz*sz))+ (j==0?.16*exp(-d*.42):0.)+(j==0?.35*br*(exp(-abs(o.x)*2.4-abs(o.y)*.3)+exp(-abs(o.y)*2.4-abs(o.x)*.3)):0.)); }
  return c; }

vec3 flat_(vec2 p){ float t=fbm(p*.4),tx=fbm((p+1.1)*.4); return uColor*(1.+(t-tx)*.09)*(1.+(fbm(p*.007)-.5)*.03); }

vec3 pic(vec2 p){
  if(uKind==0)return tile(p); if(uKind==1)return paper(p); if(uKind==2)return porcelain(p); if(uKind==3)return sidewalk(p);
  if(uKind==4)return lawn(p); if(uKind==5)return board(p); if(uKind==6)return night(p); return flat_(p); }
void main(){
  vec2 uv=gl_FragCoord.xy/uDocPx; uv.y=1.-uv.y;
  if(uKind==8){ o0=vec4(texture(uImg,(uv-.5)*uFit.xy+.5).rgb,1.); return; }
  vec2 o=.25*uDoc/uDocPx, p=uv*uDoc; // 4x supersampled
  vec3 c=uKind==4?pic(p):(pic(p+o)+pic(p-o)+pic(p+vec2(o.x,-o.y))+pic(p+vec2(-o.x,o.y)))*.25;
  if(uKind!=6&&uKind!=4){ vec2 v=uv-vec2(.42,.36); c*=1.03-.1*dot(v,v); }
  o0=vec4(clamp(c+(h12(gl_FragCoord.xy)-.5)/255.,0.,1.),1.); }`;
