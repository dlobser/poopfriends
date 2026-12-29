// Round the Bend: all GLSL. World and sheet: x right, y DOWN, z toward the viewer; textures have row 0 at the top. Colours are sRGB in textures and lists,
// lit in linear light, written out as sRGB, premultiplied. HEAT (CONTRACT.md 0.1): no loops, one texture read for the ground and for a wall, two for the
// inside of a pipe, two for a sprite. The light stays with the SCREEN (upper left); the world turns under it.
const COLOUR = `
const vec3 L=vec3(-.5298,-.5494,.6463), HV=vec3(-.2919,-.3027,.9072);
uniform vec3 uKey,uSky; uniform float uDim;
vec3 tone(vec3 a,vec3 b,vec3 c,float t){ t*=2.; return t<1.?mix(a,b,t):mix(b,c,t-1.); }
vec3 show(vec3 c){ c=c/(1.+max(c-.72,0.)*.62); return sqrt(clamp(c,0.,1.))*uDim; }
`;
/* ------------------------------------------------------------------ the ground: one quad a view */
// uBox: the view's rectangle on the sheet. uSh: sheet -> clip. uAt: the anchor on the sheet, 1 / zoom. uRo: cos, sin of the camera's turn. uCam: its place
export const GROUND_VS = `uniform vec4 uBox,uSh; uniform vec3 uAt; uniform vec2 uRo,uCam; out vec2 vW;
void main(){ vec2 s=uBox.xy+vec2(gl_VertexID&1,gl_VertexID>>1)*uBox.zw,d=(s-uAt.xy)*uAt.z; vW=uCam+vec2(uRo.x*d.x+uRo.y*d.y,-uRo.y*d.x+uRo.x*d.y); gl_Position=vec4(s*uSh.xy+uSh.zw,0.,1.); }`;
// uAx: the way the drain falls. uB: how far along it each zone's ground ends. uSea: the line of the sea wall (normal, distance), 1 if there is one. uDrift: the sea's own movement
export const GROUND_FS = `in vec2 vW; ${COLOUR}
uniform sampler2DArray uG; uniform vec2 uAx,uRo,uDrift; uniform vec4 uB,uSea; uniform vec3 uPal[18]; out vec4 o;
void main(){
  float p=dot(vW,uAx),q=dot(vW,vec2(-uAx.y,uAx.x)); p+=22.*sin(q*.011)+9.*sin(q*.037+2.);
  vec4 e=abs(p-uB); float crack=min(min(e.x,e.y),min(e.z,e.w)),z=dot(step(uB,vec4(p)),vec4(1.)),sea=(dot(vW,uSea.xy)-uSea.z)*uSea.w; vec2 u=vW;
  if(sea>0.){ z=5.; u+=uDrift; crack=99.; }
  vec4 t=texture(uG,vec3(u/512.,z)); int k=int(z)*3; vec3 c=tone(uPal[k],uPal[k+1],uPal[k+2],t.r)*(t.g*1.333);
  c*=(1.-.6*smoothstep(13.,2.,crack))*(1.-.35*smoothstep(40.,8.,crack));
  if(uSea.w>.5) c*=1.-.45*smoothstep(46.,0.,sea)*step(0.,sea);
  vec2 n=t.ba*2.-1.; n=vec2(uRo.x*n.x-uRo.y*n.y,uRo.y*n.x+uRo.x*n.y); vec3 N=vec3(n,sqrt(max(1.-dot(n,n),.05)));
  o=vec4(show(c*(uKey*max((dot(N,L)+.22)*.82,0.)+uSky*(.75+.25*N.z))),1.); }`;

/* ------------------------------------------------------------------ the pipes: one static mesh */
// a0: x, y, along (units), off. off: at a wall, units outwards from its inner edge; inside, from side to side -1..1
// a1: the way the pipe runs. a2: zone, side (0 the left one: -n, 1 the right one), and how far each side is open into a neighbour (left, right). a3: half the inside width in 64ths, height of a joint 0..65535
const PIPE_VS = (body, vary) => `layout(location=0) in vec4 a0; layout(location=1) in vec2 a1; layout(location=2) in vec4 a2; layout(location=3) in vec2 a3;
uniform vec4 uSh; uniform vec3 uAt; uniform vec2 uRo,uCam; ${vary}
void main(){ vec2 d=a0.xy-uCam,s=uAt.xy+uAt.z*vec2(uRo.x*d.x-uRo.y*d.y,uRo.y*d.x+uRo.x*d.y); gl_Position=vec4(s*uSh.xy+uSh.zw,0.,1.);
  vT=vec2(uRo.x*a1.x-uRo.y*a1.y,uRo.y*a1.x+uRo.x*a1.y); ${body} }`;
export const WALL_VS = PIPE_VS(`float r=a2.y>.5?1.:-1.; vN=r*vec2(vT.y,-vT.x); vP=vec4(a0.z/512.,a0.w,1.+.3*a3.y/65535.,smoothstep(.05,.45,a2.y>.5?a2.w:a2.z)); vZ=a2.x*255.;`, `out vec4 vP; out vec2 vT,vN; flat out float vZ;`);
// uFade: x how solid (a bridge we look through), y how dark its shadow. uPx: canvas pixels to a unit
export const WALL_FS = (T, S) => `in vec4 vP; in vec2 vT,vN; flat in float vZ; ${COLOUR}
uniform sampler2DArray uP; uniform vec3 uPal[15]; uniform float uGloss[5],uPx; uniform vec2 uFade; out vec4 o;
void main(){ float T=${T.toFixed(1)}*vP.z,d=vP.y,t=d/T,aa=.7/uPx; vec4 s=texture(uP,vec3(vP.x,clamp(t,.02,.98),vZ)); 
  float w=max(1.-(d-T)/${S.toFixed(1)},0.),sh=w*w*uFade.y*(.45+.55*clamp(dot(vN,-L.xy)*1.4,-.6,1.)),in_=smoothstep(aa,-aa,d-T); // outside its edge: the shadow it throws on the ground
  int k=int(vZ+.5); int j=k*3; float x=clamp(t*2.-1.,-1.,1.),r=x*x*x*.95; vec2 b=s.ba*2.-1.,n=vN*r+(vT*b.x+vN*b.y)*(1.-.5*abs(r)); n*=min(1.,.97/max(length(n),.01)); vec3 N=vec3(n,sqrt(1.-dot(n,n)));
  vec3 c=tone(uPal[j],uPal[j+1],uPal[j+2],s.r)*(s.g*1.333)*(1.-.35*smoothstep(.75,1.,abs(x)));
  float nh=max(dot(N,HV),0.); nh*=nh; nh*=nh; nh*=nh; nh*=nh; c=c*(uKey*max((dot(N,L)+.25)*.8,0.)+uSky*(.7+.3*N.z))+uKey*uGloss[k]*(nh*nh*.45+nh*.07);
  float f=uFade.x*(1.-vP.w),a=mix(sh,1.,in_)*f; o=vec4(show(c)*in_*f,a); }     // vP.w: this edge lies in a neighbour's water: no wall there`;
export const INSIDE_VS = PIPE_VS(`vP=vec4(a0.z/512.,a0.w,a3.x/64.,a3.y/65535.); vZ=a2.x*255.; vO=a2.zw;`, `out vec4 vP; out vec2 vT,vO; flat out float vZ;`);
// uRun: how far the water of each zone has run, in tiles
export const INSIDE_FS = `in vec4 vP; in vec2 vT,vO; flat in float vZ; ${COLOUR}
uniform sampler2DArray uP; uniform vec3 uPal[15],uWat[5]; uniform float uRun[5],uPx; uniform vec2 uFade; out vec4 o;
void main(){ float v=vP.y,av=abs(v),e=(1.-av)*vP.z,open=v<0.?vO.x:vO.y,sd=v<0.?-1.:1.; int k=int(vZ+.5),j=k*3; vec2 R=vec2(vT.y,-vT.x);
  vec4 s=texture(uP,vec3(vP.x,v*.49+.5,vZ+5.)),f=texture(uP,vec3(vP.x-uRun[k],v*.42+.5,10.));
  float wet=smoothstep(.98,.72,av),shut=1.-open; vec2 b=(s.ba*2.-1.)*(1.-.4*wet)+(f.ba*2.-1.)*.55*wet;
  vec2 n=-R*v*av*.62*shut+vT*b.x+R*b.y; n*=min(1.,.97/max(length(n),.01)); vec3 N=vec3(n,sqrt(1.-dot(n,n)));
  vec3 c=tone(uPal[j],uPal[j+1],uPal[j+2],s.r)*(s.g*1.333)*(1.-.45*vP.w*vP.w);
  float lee=clamp(dot(R*sd,L.xy)*1.3,0.,1.),shady=1.-shut*(.62*smoothstep(9.,0.,e)+.5*lee*smoothstep(30.,4.,e)); // the edge shades the inside, more on the side the light comes from
  c*=(uKey*max((dot(N,L)+.3)*.72,0.)+uSky*.9)*max(shady,.12);
  c+=uWat[k]*wet*shady*(f.r*.085+f.g*.75*.10); float nh=max(dot(N,HV),0.); nh*=nh; nh*=nh; nh*=nh; nh*=nh; nh*=nh; c+=uKey*nh*wet*.035*shady;
  float a=mix(smoothstep(-.7,.7,e*uPx),smoothstep(0.,26.,e),open)*uFade.x; o=vec4(show(c)*a,a); }`;

/* ------------------------------------------------------------------ everything that lies or swims in them, one stream of quads, already on the sheet */
// modes: 0 sprite of the atlas, 5 halo, 6 placeholder (only with no art at all)
export const SPR_VS = `
layout(location=0) in vec4 a0; // x y angle flip
layout(location=1) in vec4 a1; // uv box: u v du dv
layout(location=2) in vec4 a2; // size and anchor, sheet units (already scaled)
layout(location=3) in vec4 a3; // tint, opacity
layout(location=4) in vec4 a4; // rough shine coat subsurface
layout(location=5) in vec4 a5; // glow, mode / 255
uniform vec4 uSh; uniform vec2 uAs; uniform float uPx;
out vec2 uv; out vec2 vL; flat out vec4 vR,vT,vM; flat out vec2 vG; flat out float vLod;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1),l=q*a2.xy-a2.zw; vL=(q*2.-1.); float c=cos(a0.z),s=sin(a0.z); l.x*=a0.w;
  vec2 w=a0.xy+vec2(c*l.x-s*l.y,s*l.x+c*l.y); uv=a1.xy+q*a1.zw; vec2 tp=a1.zw*uAs/max(a2.xy*uPx,vec2(1e-4)); vLod=clamp(log2(max(min(tp.x,tp.y),1e-3))-.15,0.,3.);
  vR=vec4(c,s,a0.w,0.); vG=vec2(a5.x,a5.y*255.); vT=a3; vM=a4; gl_Position=vec4(w*uSh.xy+uSh.zw,0.,1.); }`;
export const SPR_FS = `in vec2 uv; in vec2 vL; flat in vec4 vR,vT,vM; flat in vec2 vG; flat in float vLod; uniform sampler2D uA,uR; ${COLOUR}
out vec4 o;
void main(){ float al=vT.a;
  if(vG.y>4.5&&vG.y<5.5){ float g=max(1.-length(vL),0.); g=g*g*(1.+1.6*g*g)*vG.x*al; o=vec4(vT.rgb*g*.75*uDim,g*.12); return; }
  vec4 a,r; vec3 N; float wet=0.;
  if(vG.y<1.){ a=textureLod(uA,uv,vLod); if(a.a<.004)discard; r=textureLod(uR,uv,vLod)/a.a; a.rgb/=a.a; N=r.rgb*2.-1.; float ln=length(N); N/=max(ln,.05); wet=clamp((.93-ln)*5.,0.,1.); } // the art says with the normal's length how glazed a spot is: 1 matt, .7 glazed
  else { a=vec4(.95,.3,.6,smoothstep(1.,.9,length(vL))); N=normalize(vec3(vL*.7,1.)); }
  N.x*=vR.z; N.xy=vec2(vR.x*N.x-vR.y*N.y,vR.y*N.x+vR.x*N.y);
  vec4 m=vM; m.xyz=mix(m.xyz,vec3(min(m.x,.2),max(m.y,.8),max(m.z,.6)),wet); vec3 c=a.rgb*vT.rgb; c*=c;
  float nl=dot(N,L),w=.12+.45*m.w,e=1.-clamp(N.z,0.,1.),nh=max(dot(N,HV),0.),p=exp2(-(1.-nh)/(.0025+m.x*m.x*.25));
  vec3 k=c*(uKey*max((nl+w)/(1.+w),0.)*1.06+uSky*(.78+.22*N.z))+uSky*e*e*(c*.5+.05);                  // key, sky, a rim
  k+=uKey*p*m.y*mix(.75,.05,sqrt(m.x))+uSky*m.z*e*e*.35;
  if(vG.x>.004) k=mix(k,k*.5+c*1.5+vec3(.05,.04,.02),min(vG.x,1.)*.8);
  float A=a.a*al; o=vec4(show(k)*A,A); }`;
