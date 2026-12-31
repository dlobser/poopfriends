// The ball: the one thing that is modelled while you look at it. A sphere and the lumps that stuck to it, ray-marched into a square of the size of the ball (a hundred pixels or so),
// so that it really rolls: the stage turns it as it travels, and everything on it goes with it.
export const LUMPS = 44;      // the most that can stick to it
export const BALL_VS = `uniform vec4 uAt, uAx; uniform vec3 uCam; uniform vec2 uView; out vec2 q; void main(){ q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.; vec2 p=(uAt.xy+uAx.xy*q.x+uAx.zw*q.y)*uCam.z+uCam.xy; gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.); }`;
/* ball radii; x right, y DOWN the screen, z to us. uL: middle and size of a lump, on the ball. uC: its colour (0..2 poo, 3 corn), four to a vector. uK: radius of the sphere, how lumpy its skin, darkness (falling down the drain), glow */
export const BALL_FS = `in vec2 q; uniform mat3 uRot; uniform int uN; uniform vec4 uL[${LUMPS}], uC[${LUMPS / 4}], uK; uniform vec3 uSun; uniform float uPx, uAl; out vec4 o;
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float gC, gM;
float map(vec3 p){ float d=length(p)-uK.x, dc=9.; gC=0.; float b=d; if(d<.5) for(int i=0;i<uN;i++){ vec4 l=uL[i]; float c=uC[i>>2][i&3], corn=step(2.5,c), k=mix(.13,.03,corn), e=length(p-l.xyz)-l.w; if(corn>.5){ vec3 u=normalize(l.xyz), t=normalize(cross(u,vec3(.3,.8,.5))), v=p-l.xyz; e=(length(v+t*dot(v,t)*-.38)-l.w); dc=min(dc,e); } else if(e<b){ b=e; gC=c; } float g=max(k-abs(d-e),0.)/k; d=min(d,e)-g*g*k*.25; } gM=smoothstep(.03,-.012,dc-b); return d; }
void main(){ vec3 ro=vec3(q*1.34,1.4); vec2 e2=q*1.34; if(dot(e2,e2)>1.78) discard; mat3 inv=transpose(uRot); vec3 p=inv*ro, rd=inv*vec3(0.,0.,-1.); float t=0., near=9., d=0.; bool hit=false;
  for(int i=0;i<30;i++){ d=map(p+rd*t); near=min(near,d); if(d<.004){ hit=true; break; } t+=d*.92; if(t>2.2) break; }
  float al=hit?1.:1.-smoothstep(0.,uPx*1.5,near); if(al<.01) discard; vec3 s=p+rd*t; map(s); float c=gC, corn=gM; vec2 h=vec2(.02,0.); float m0=vn(s*4.+3.), m1=vn(s*11.);
  vec3 n=normalize(vec3(map(s+h.xyy)-map(s-h.xyy),map(s+h.yxy)-map(s-h.yxy),map(s+h.yyx)-map(s-h.yyx)));
  if(corn<.5){ float e=.05; n=normalize(n-uK.y*vec3(vn((s+vec3(e,0,0))*7.)-vn((s-vec3(e,0,0))*7.),vn((s+vec3(0,e,0))*7.)-vn((s-vec3(0,e,0))*7.),vn((s+vec3(0,0,e))*7.)-vn((s-vec3(0,0,e))*7.))*1.1); }
  float deep=clamp((length(s)-uK.x)/.16,0.,1.); vec3 w=uRot*n; w.z=max(w.z,.02); w=normalize(w);
  vec3 a=c>1.5?vec3(.41,.235,.125):c>.5?vec3(.62,.385,.20):vec3(.52,.31,.155); { a*=.84+.32*m0; a=mix(a,a*.6,smoothstep(.62,.8,m1)*.6); a=mix(a,vec3(.80,.60,.30),smoothstep(.80,.88,vn(s*6.+20.))*.55); } a=mix(a,vec3(1.,.80,.27),corn); a=pow(a,vec3(2.2));
  float ao=mix(.52,1.,deep)*mix(.55,1.,smoothstep(-.1,.75,(uRot*s).z)), nl=dot(w,uSun); vec3 wrap=clamp((vec3(nl)+vec3(.26,.15,.12))/vec3(1.16),0.,1.);
  vec3 e=vec3(2.,1.84,1.62)*wrap+mix(vec3(.37,.31,.30),vec3(.48,.48,.55),.5-.5*w.y)*(.55+.45*w.z)*ao; vec3 hv=normalize(uSun+vec3(0,0,1)); float nh=max(dot(w,hv),0.); vec3 col=a*e*mix(.75,1.,ao)+vec3(1.9,1.8,1.6)*(.30*pow(nh,60.)+.05*pow(nh,10.));
  col=1.-exp(-1.35*col); col=pow(col,vec3(.4545)); col=mix(col,vec3(1.,.82,.35),uK.w*pow(1.-clamp(w.z,0.,1.),2.)); al*=uAl; o=vec4(col*(1.-uK.z)*al,al); }`;
