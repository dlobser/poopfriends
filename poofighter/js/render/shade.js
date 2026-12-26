// The last pass: the wall with its stains, the fighters in front of it, the poo in front of them, all in
// one light. A soft key light (a bathroom window, upper left), a dim fill, shadows marched through the
// height map, and a window-shaped reflection on everything wet.
import { NOISE, SCALE } from './glsl.js';

export const SHADE_FS = `
${NOISE}${SCALE}
layout(location=0) out vec4 o0;
uniform sampler2D uC0,uC1,uC2,uQ0,uB0,uB1,uBack,uAct,uStain,uWisp,uGasP,uClay;
uniform vec2 uDocPx; uniform float uPpu; uniform float uTime;
uniform vec4 uKick;    // dx dy (uv), zoom, flash
uniform float uClayOn; uniform vec4 uPeek[2]; // clay fighters; x, half width, lowest y, on: a buried one's head is in front of the poo
uniform vec4 uOn;      // actors, gas, glow, stains
const vec3 LD=vec3(-.52,.62,.68);
const vec3 P1=vec3(.93,.26,.56), P2=vec3(.12,.69,.68);   // the two players: hot pink and teal, as in the menus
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
  vec2 uv=(gl_FragCoord.xy/uDocPx-.5)*uKick.z+.5+uKick.xy, cv=vec2(uv.x,1.-uv.y); // canvases are stored top row first
  vec2 px=1./uDocPx, ld=normalize(LD.xy)*uPpu*px; // ld: one world unit toward the light
  vec4 c0=tx(uC0,uv), c1=tx(uC1,uv); float H=c1.x*HS, a=c0.a;

  // shadows: walk toward the light through the small height map
  float sh=0., Hb=tx(uB0,uv).x*HS, base=mix(H,min(H,hq(uv)),.35);
  const float ds[6]=float[6](2.4,5.,8.5,13.5,21.,32.);
  for(int i=0;i<6;i++){ float t=ds[i]; float o=hq(uv+ld*t)-base-t*.72; sh=max(sh,smoothstep(-.6,1.2+t*.17,o)*(1.-t*.011)); }
  sh=max(sh,smoothstep(.05,.9,tx(uB0,uv+ld*15.).y)*.34*(1.-a)); // and a soft one on the wall far behind
  float dip=Hb-H, ao=1./(1.+max(0.,dip)*mix(.11,.17,a)), crest=clamp(-dip*.05,0.,.16);

  vec3 O=tx(uBack,cv).rgb;
  if(uOn.w>.5){ vec4 s=tx(uStain,uv);
    if(s.a>.03){ // dried in: flat, matte, blotchy, a darker tide line at the edge
      vec2 p=uv*uDocPx/uPpu; float n=vn(p*.16)*.6+vn(p*.5+30.)*.4, m=s.a*(.6+.8*n);
      float body=smoothstep(.12,.34,m), ring=smoothstep(.10,.18,m)*smoothstep(.40,.22,m);
      vec3 c=s.rgb/s.a; float top=max(c.r,max(c.g,c.b)); c=mix(vec3(.9),c/max(top,.05),.72)*(.42+.3*top);
      O=mix(O,O*c,body*(.52+.25*n)+ring*.18); } }
  if(uOn.x>.5){
    vec4 A=tx(uAct,cv); vec2 l=vec2(ld.x,-ld.y);
    float d=(tx(uAct,cv+l*7.).a+tx(uAct,cv+l*11.+l.yx*vec2(3.,-3.)).a+tx(uAct,cv+l*11.-l.yx*vec2(3.,-3.)).a+tx(uAct,cv+l*15.).a)*.25;
    O*=1.-.17*d; O=O*(1.-A.a)+A.rgb; }
  vec4 K=vec4(0.);
  if(uClayOn>.5){ // the clay figures: a tight shadow close behind them and a wide faint one on the wall
    K=tx(uClay,uv); vec2 s=normalize(vec2(LD.y,-LD.x))*uPpu*px;
    float d=0.,e=0.; for(int i=0;i<4;i++){ float t=4.+float(i)*4.,w=float(i&1)*2.-1.; d+=tx(uClay,uv+ld*t+s*w*(1.+t*.25)).a; e+=tx(uClay,uv+ld*(17.+float(i)*5.)+s*w*(6.+float(i)*2.)).a; }
    O*=mix(vec3(1.),vec3(.58,.52,.56),d*.25*.62)*(1.-.10*e*.25); O=O*(1.-K.a)+K.rgb; }
  O*=mix(vec3(1.),vec3(.40,.35,.36),sh)*mix(vec3(.55,.47,.43),vec3(1.),ao);

  if(a>.003){
    // slope of the wet surface
    vec2 g=vec2(tx(uC1,uv+vec2(px.x,0.)).x-tx(uC1,uv-vec2(px.x,0.)).x,tx(uC1,uv+vec2(0.,px.y)).x-tx(uC1,uv-vec2(0.,px.y)).x)*HS*uPpu*.5;
    g/=1.+length(g)*.2; vec3 N=normalize(vec3(-g*.95,1.));
    vec4 c2=tx(uC2,uv);
    vec3 L=normalize(LD), al=lin(c0.rgb); float nl=dot(N,L);
    float rough=mix(.5,.045,sqrt(c1.y));
    // light leaks into the matter: the shadow side stays warm and saturated, thin parts glow through
    float w=.32; vec3 wrap=clamp((vec3(nl)+vec3(w*1.5,w*.8,w*.5))/(vec3(L.z)+vec3(w*1.5,w*.8,w*.5)),0.,1.7);
    vec3 key=vec3(1.04,1.,.94)*wrap*mix(vec3(1.),vec3(.2,.14,.13),sh);
    vec3 fill=mix(vec3(.27,.29,.33),vec3(.36,.31,.27),.5-.5*N.y)*mix(vec3(.5,.42,.38),vec3(1.),ao);
    vec3 col=al*(key*.78+fill*.78+crest)+al*al*vec3(.55,.3,.16)*exp(-H*.42)*.6;
    float side=1.-N.z; col*=1.-.45*smoothstep(.25,.75,side)*smoothstep(.2,-.6,nl); // a dark underside against the pale wall
    float open=1.-sh*.8;
    vec3 R=reflect(vec3(0.,0.,-1.),N); float fr=.045+.955*pow(1.-clamp(N.z,0.,1.),5.);
    vec3 spec=room(R,rough)*(fr*2.4+.05)*mix(.22,1.35,mix(.35,1.,c1.y))*mix(1.,.35,rough)*mix(open,1.,.25)*mix(.35,1.,ao);
    float hl=max(dot(N,normalize(L+vec3(0,0,1))),0.); spec+=vec3(1.,.96,.9)*(pow(hl,mix(90.,9.,rough))*mix(.30,.04,rough))*open;
    if(c2.y>.03){ // glitter: flakes at random tilts, each flashing when it lines up
      vec2 gp=uv*uDocPx/uPpu*.3; vec3 sp=vec3(0.);
      for(int k=0;k<2;k++){ vec2 q=gp*(1.+float(k)*.83)+float(k)*31.,i=floor(q); vec2 r1=h22(i),r2=h22(i+71.); vec2 o=q-i-.25-.5*r1;
        float tw=pow(.5+.5*sin(uTime*(1.2+r2.x*3.5)+r2.y*40.+dot(N.xy,r1-.5)*14.),14.);
        float fl=smoothstep(.34,.1,length(o)); float star=max(0.,1.-abs(o.x)*9.)*max(0.,1.-abs(o.y)*2.2)+max(0.,1.-abs(o.y)*9.)*max(0.,1.-abs(o.x)*2.2);
        vec3 tint=mix(vec3(1.),.55+.45*cos(6.283*(r1.x+vec3(0.,.33,.67))),.45);
        sp+=tint*(fl*(.1+2.6*tw)+star*tw*3.2)*step(.62,r2.x+r1.y*.3); }
      spec+=sp*c2.y*a*(.35+.65*open); }
    // whose it is: a thin coloured light around the rim
    float own=(c1.z-.5)*2.; float rim=smoothstep(.22,.8,side)*(.55+.45*smoothstep(-.5,.4,nl));
    vec3 tint=(own<0.?P1:P2); vec3 lit=col+spec+tint*tint*rim*min(abs(own),1.)*.95;
    if(c2.x>.01){ float pulse=.9+.1*sin(uTime*2.1+dot(uv,vec2(9.,7.))); lit+=mix(al,al*al*1.6+al*.6,.4)*c2.x*pulse*(.35+.65*wrap)*(.95+2.*crest)-col*.35*c2.x; }
    lit=mix(lit,1.-exp(-lit*1.15),smoothstep(.55,1.4,max(lit.r,max(lit.g,lit.b))));
    // a smear is a stain before it is a coat: thin poo filters the light coming back off what is behind it
    vec3 hue=c0.rgb/max(max(c0.r,max(c0.g,c0.b)),.05); O*=mix(vec3(1.),mix(vec3(1.),hue,.8),smoothstep(0.,.55,a)*.85);
    float ab=a*mix(.55,1.,a); O=O*(1.-ab)+srgb(lit)*ab;
  }
  if(K.a>.0) for(int i=0;i<2;i++) if(uPeek[i].w>.5&&abs(uv.x-uPeek[i].x)<uPeek[i].y){ float m=smoothstep(-.003,.003,uv.y-uPeek[i].z); O=mix(O,O*(1.-K.a)+K.rgb,m); }
  if(uOn.z>.5){ vec4 q=tx(uB1,uv); vec3 b=1.-exp(-q.rgb*(1.35+q.a*.3)*.85); O+=b*(1.-O*.75)*(1.-a*.55); }

  if(uOn.y>.5) for(int k=0;k<2;k++){ // farts: k=1 is the one the game uses
    vec4 s=k==0?tx(uGasP,uv):tx(uWisp,uv);
    float d1=k==0?0.:tx(uWisp,uv+ld*9.).a;
    O*=1.-.13*clamp(d1,0.,1.)*(1.-clamp(s.a,0.,1.)); // its shadow on the wall
    if(s.a<.004)continue;
    float d2=k==0?s.a:tx(uWisp,uv+ld*24.).a;
    vec3 c=clamp(s.rgb/s.a,0.,1.); float self=clamp((s.a-d1)*1.3+(s.a-d2)*.7,-.5,.6);
    c=c*(.86+self*.6)+max(0.,self)*.12; float cover=(1.-exp(-s.a*2.1))*.80;
    O*=mix(vec3(1.),vec3(.86,.92,.62),smoothstep(0.,.2,s.a)); // even the thin edge of it is not clean air
    O=O*(1.-cover)+clamp(c,0.,1.)*cover; }
  O=mix(O,vec3(1.),uKick.w);
  O+=(h12(gl_FragCoord.xy+fract(uTime)*61.)-.5)/255.;
  o0=vec4(clamp(O,0.,1.),1.); }`;
