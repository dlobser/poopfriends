// The last pass: light. One soft key light (a bathroom window, upper left), a dim fill, real shadows
// marched through the height map, and a window-shaped reflection on everything wet.
import { NOISE } from './glsl.js';

export const SHADE_FS = `
${NOISE}
layout(location=0) out vec4 o0;
uniform sampler2D uC0,uC1,uC2,uQ0,uB0,uB1,uAir,uSurf,uWisp,uGasP;
uniform vec2 uDocPx; uniform float uPpu; uniform float uTime;
uniform vec4 uSwirl;   // cx cy (uv, y up), amount, aspect
uniform vec4 uKick;    // shake: dx dy (uv), angle, -
uniform vec4 uOn;      // surface, gas, glow, air
#if HF
const float HS=1.;
#else
const float HS=64.;
#endif
const vec3 LD=vec3(-.52,.62,.68);
vec3 lin(vec3 c){ return c*c*(c*.3+.7); }
vec3 srgb(vec3 c){ return pow(max(c,0.),vec3(.4545)); }
float hq(vec2 uv){ return tx(uQ0,uv).x*HS; }

/** what a wet surface sees when it looks up: a two-pane window, a soft lamp far right, dim ceiling */
vec3 room(vec3 r,float ro){
  vec3 L=normalize(LD), T=normalize(vec3(L.y,-L.x,0.)), B=cross(L,T);
  float f=dot(r,L); vec2 q=vec2(dot(r,T),dot(r,B))/max(f,.05); float e=.05+ro*.75;
  vec2 a=smoothstep(vec2(.36,.27)+e,vec2(.36,.27)-e*.7,abs(q));
  float win=a.x*a.y*step(0.,f)*mix(1.-.75*smoothstep(.055,.02,abs(q.x)),1.,smoothstep(.05,.3,ro));
  win*=mix(1.,.2,smoothstep(0.,.75,ro));
  float strip=smoothstep(.3+ro,.02,abs(dot(r,normalize(vec3(.8,-.25,.5)))-1.)*2.4)*.2;
  float sky=.045+.1*smoothstep(-.3,1.,r.y*.6+r.z*.5);
  return vec3(1.,.975,.93)*win*2.6+vec3(.9,.92,1.)*strip+vec3(.95,.97,1.)*sky; }

void main(){
  vec2 uv0=gl_FragCoord.xy/uDocPx, uv=uv0; float vis=1.; mat2 rot=mat2(1.,0.,0.,1.);
  if(uKick.z!=0.||uKick.x!=0.){ vec2 c=uv-.5; c.x*=uSwirl.w; float s=sin(uKick.z); c=vec2(c.x-c.y*s,c.y+c.x*s)*.985; c.x/=uSwirl.w; uv=c+.5+uKick.xy; }
  vec2 suv=uv;
  if(uSwirl.z>0.){
    vec2 c=uv-uSwirl.xy; c.x*=uSwirl.w; float k=uSwirl.z, r=length(c), sc=1.-pow(k,2.1);
    // the middle spins fastest, the rim follows: a drain, not a turntable
    float a=-k*k*(17.*exp(-r/max(sc,.02)*3.2)+3.5)-k*1.5; rot=mat2(cos(a),sin(a),-sin(a),cos(a));
    c=rot*c/max(sc,1e-3); c.x/=uSwirl.w; uv=c+uSwirl.xy;
    vec2 e=smoothstep(vec2(-.004),vec2(.004),uv)*smoothstep(vec2(1.004),vec2(.996),uv); vis=e.x*e.y*smoothstep(0.,.02,sc);
  }
  vec2 px=1./uDocPx;
  vec4 c0=tx(uC0,uv), c1=tx(uC1,uv), c2=tx(uC2,uv);
  float H=c1.x*HS, a=c0.a*vis, film=c2.z*vis, ao=1., sh=0.;
  float Hb=tx(uB0,uv).x*HS;

  // shadows: walk toward the light through the small height map
  vec2 ld=normalize(LD.xy)*uPpu*px; float jit=h12(gl_FragCoord.xy)*.0+1.;
  float base=mix(H,min(H,hq(uv)),.35);
  float ds[6]=float[6](2.4,5.,8.5,13.5,21.,32.);
  for(int i=0;i<6;i++){ float t=ds[i]*jit; float o=hq(uv+ld*t)-base-t*.72; sh=max(sh,smoothstep(-.6,1.2+t*.17,o)*(1.-t*.011)); }
  float dip=Hb-H; ao=1./(1.+max(0.,dip)*.17);
  float crest=clamp(-dip*.05,0.,.16);
  if(uOn.w>.5){ float s=tx(uAir,uv).x; sh=max(sh,1.-exp(-s*1.1)); }
  sh*=vis; ao=mix(1.,ao,vis);

  // slope of the wet surface
  float s1=1.1, hx=(tx(uC1,uv+vec2(px.x*s1,0.)).x-tx(uC1,uv-vec2(px.x*s1,0.)).x)*HS*uPpu/(2.*s1);
  float hy=(tx(uC1,uv+vec2(0.,px.y*s1)).x-tx(uC1,uv-vec2(0.,px.y*s1)).x)*HS*uPpu/(2.*s1);
  vec2 g=vec2(hx,hy); g=transpose(rot)*g; float gl=length(g); g/=1.+gl*.16;
  vec3 N=normalize(vec3(-g*.85,1.));

  // what is underneath
  vec4 S=uOn.x>.5?tx(uSurf,suv+(film*N.xy*9.+a*(1.-a)*N.xy*2.)*px*uPpu):vec4(0.);
  vec3 shade=mix(vec3(1.),vec3(.40,.35,.36),sh)*mix(vec3(.62,.55,.52),vec3(1.),ao);
  float dark=1.-dot(shade,vec3(.333));
  vec4 O=vec4(S.rgb*S.a*shade,1.); O.a=S.a+(1.-S.a)*dark*.75*uOn.x+(1.-uOn.x)*dark*.75;
  if(S.a<.01&&uOn.x<.5) O.rgb=vec3(.05,.03,.02)*O.a;
  { // water: a lens. Its far side gathers light, its near side is dark
    float e=1.-N.z, side=dot(g,normalize(LD.xy)); O.rgb*=mix(vec3(1.),vec3(.88,.925,.94),film); O.rgb*=1.-film*clamp(e*1.6-side*.35,0.,.45); O.rgb+=film*clamp(side,0.,1.)*.10*O.a; }

  float rough=mix(mix(.5,.045,sqrt(c1.y)),.72,c1.z*.86);
  if(a>.003||film>.01){
    vec3 L=normalize(LD);
    float nl=dot(N,L), flat_=L.z;
    vec3 al=lin(c0.rgb);
    // light leaks into the matter: the shadow side stays warm and saturated, thin parts glow through
    float w=.32; vec3 wrap=clamp((vec3(nl)+vec3(w*1.5,w*.8,w*.5))/(vec3(flat_)+vec3(w*1.5,w*.8,w*.5)),0.,1.7);
    float thin=exp(-H*.42);
    vec3 key=vec3(1.04,1.,.94)*wrap*mix(vec3(1.),vec3(.2,.14,.13),sh);
    vec3 fill=mix(vec3(.27,.29,.33),vec3(.36,.31,.27),.5-.5*N.y)*mix(vec3(.5,.42,.38),vec3(1.),ao);
    vec3 col=al*(key*.78+fill*.78+crest);
    col+=al*al*vec3(.55,.3,.16)*thin*.6;
    float open=1.-sh*.8; 
    vec3 R=reflect(vec3(0.,0.,-1.),N); float fr=.045+.955*pow(1.-clamp(N.z,0.,1.),5.);
    float wet=1.-c1.z; float gloss=mix(.35,1.,c1.y);
    vec3 rm=room(R,rough); 
    vec3 spec=rm*(fr*2.4+.045)*mix(.22,1.35,wet*gloss)*mix(1.,.35,rough)*mix(open,1.,.25)*mix(.35,1.,ao);
    // broad velvet sheen of half-dry clay
    float hl=max(dot(N,normalize(L+vec3(0,0,1))),0.); spec+=vec3(1.,.96,.9)*pow(hl,mix(90.,9.,rough))*mix(.16,.035,rough)*open;
    if(c2.y>.03){ // glitter: flakes at random tilts, each flashing when it lines up
      vec2 gp=uv*uDocPx/uPpu*.3; vec3 sp=vec3(0.);
      for(int k=0;k<2;k++){ vec2 q=gp*(1.+float(k)*.83)+float(k)*31.,i=floor(q); vec2 r1=h22(i),r2=h22(i+71.); vec2 o=q-i-.25-.5*r1;
        float tw=pow(.5+.5*sin(uTime*(1.2+r2.x*3.5)+r2.y*40.+dot(N.xy,r1-.5)*14.),14.);
        float fl=smoothstep(.34,.1,length(o)); float star=max(0.,1.-abs(o.x)*9.)*max(0.,1.-abs(o.y)*2.2)+max(0.,1.-abs(o.y)*9.)*max(0.,1.-abs(o.x)*2.2);
        vec3 tint=mix(vec3(1.),.55+.45*cos(6.283*(r1.x+vec3(0.,.33,.67))),.45);
        sp+=tint*(fl*(.1+2.6*tw)+star*tw*3.2)*step(.62,r2.x+r1.y*.3); }
      spec+=sp*c2.y*a*(.35+.65*open); }
    vec3 emit=vec3(0.);
    if(uOn.z>.5){ float pulse=.9+.1*sin(uTime*2.1+dot(uv,vec2(9.,7.))); col=mix(col,col*.55,c2.x); emit=mix(al,al*al*1.6+al*.6,.4)*c2.x*pulse*(1.15+.35*crest*6.); }
    vec3 lit=col+emit+spec*step(.003,a);
    lit=mix(lit,1.-exp(-lit*1.15),smoothstep(.55,1.4,max(lit.r,max(lit.g,lit.b))));
    vec3 P=srgb(lit);
    // a smear is a stain before it is a coat: thin paint filters the light coming back off the sheet
    vec3 hue=c0.rgb/max(max(c0.r,max(c0.g,c0.b)),.05); hue=mix(vec3(1.),hue,.8);
    O.rgb*=mix(vec3(1.),hue,smoothstep(0.,.55,a)*.85); float ab=a*mix(.55,1.,a);

    O.rgb=O.rgb*(1.-ab)+P*ab; O.a=O.a*(1.-a)+a;
    if(film>.01){ vec3 fs=srgb(max(rm*(fr*1.8+.035)*1.3*open-.0075,0.))*film*(1.-a); float l=max(fs.r,max(fs.g,fs.b));
      O.rgb=O.rgb*(1.-l*.6)+fs*.9; O.a=max(O.a,min(1.,l)); }
  }
  if(uOn.z>.5){ vec3 b=(tx(uB1,uv).rgb*1.35+tx(uB1,uv).rgb*tx(uB1,uv).a*.3)*vis; b=1.-exp(-b*.85); O.rgb=O.rgb+b*(1.-O.rgb*.75)*(1.-a*.55); O.a=max(O.a,max(b.r,max(b.g,b.b))*.9); O.rgb=min(O.rgb,vec3(1.)); }

  // smoke
  if(uOn.y>.5){
    vec2 so=normalize(LD.xy)*px*uPpu;
    for(int k=0;k<2;k++){
      vec4 s=k==0?tx(uGasP,uv):tx(uWisp,uv); s*=vis;
      float d1=k==0?tx(uGasP,uv+so*7.).a:tx(uWisp,uv+so*7.).a, d2=k==0?tx(uGasP,uv+so*18.).a:tx(uWisp,uv+so*18.).a;
      float d0=k==0?tx(uGasP,uv+so*12.).a:0.; O.rgb*=1.-.16*clamp(d0,0.,1.)*vis*(1.-clamp(s.a,0.,1.)); // its shadow on the sheet
      if(s.a<.002)continue;
      float al=clamp(s.a,0.,1.); vec3 c=clamp(s.rgb/max(s.a,1e-3),0.,1.);
      float self=clamp((s.a-d1)*1.5+(s.a-d2)*.8,-.6,.6); float deep=exp(-max(0.,d1+d2-s.a)*.35);
      c=c*(.8+.24*deep+self*.55)+max(0.,self)*.14; float cover=1.-exp(-al*1.55); cover*=k==0?.94:.72;
      O.rgb=O.rgb*(1.-cover)+clamp(c,0.,1.)*cover; O.a=O.a*(1.-cover)+cover; }
  }
  O.rgb+=(h12(gl_FragCoord.xy+fract(uTime)*61.)-.5)/255.*O.a;
  o0=vec4(min(O.rgb,vec3(O.a)),O.a); }`;
