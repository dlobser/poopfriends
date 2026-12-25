// Full-resolution pass between particles and light:
//   COMPOSE  field -> C0 colour, cover   C1 height, gloss, owner   C2 glow, glitter
//   QUARTER  C* -> small height / glow map, then blurred, for shadows, occlusion and bloom
import { NOISE, SCALE, FIELD } from './glsl.js';

/** Tiles: only the parts of the picture with loose goo are composed. */
export const TILE_VS = `
layout(location=0) in vec2 aT; // px
uniform vec2 uDocPx; uniform float uTile;
void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));
  gl_Position=vec4(min(aT+c*uTile,uDocPx)/uDocPx*2.-1.,0.,1.); }`;

export const COMPOSE_FS = `
${NOISE}${SCALE}${FIELD}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
uniform float uFx;
void main(){
  vec2 uv=gl_FragCoord.xy/uDocPx; if(tx(uF1,uv).x<.05*S0) discard;
  vec4 b=cubic(uF1,uv,uFSize.xy); float w=b.x/S0; if(w<THR-DEL) discard;
  vec4 c=tx(uF0,uv); vec3 q=b.yzw/b.x; float cov=topCov(w);
  float H=topH(w,cubic(uFD,uv,uFSize.zw).x/S1);
  float a=cov*(1.-exp(-H*.95));
  vec2 bead=tx(uBump,uv).xy; bead.x/=SB; H+=bead.x*smoothstep(THR-DEL,THR+.35,w);
  float crease=smoothstep(.62,.12,bead.y)*smoothstep(.1,1.2,bead.x); // where two logs touch it is dark and wet
  o0=vec4(c.a>1e-5?clamp(c.rgb/c.a,0.,1.)*(1.-.5*crease):vec3(.3),a);
  o1=vec4(H/HS,clamp(q.x,0.,1.),q.z,1.);
  o2=uFx>.5?vec4(clamp(tx(uF2,uv).xy/b.x,0.,1.),0.,1.):vec4(0.,0.,0.,1.); }`;

export const QUARTER_FS = `
uniform sampler2D uC0,uC1,uC2; uniform vec2 uQSize; uniform vec2 uDocPx;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ vec2 uv=gl_FragCoord.xy/uQSize; vec4 h=vec4(0),g=vec4(0);
  for(int i=0;i<4;i++){ vec2 q=uv+(vec2(float(i&1),float(i>>1))*2.-1.)/uDocPx;
    vec4 c=texture(uC0,q); h+=vec4(texture(uC1,q).x*smoothstep(0.,.35,c.a),c.a,0.,0.); g+=vec4(c.rgb,1.)*texture(uC2,q).x*c.a; }
  o0=h*.25; o1=g*.25; }`;

export const BLUR_FS = `
uniform sampler2D uT,uT2; uniform vec2 uDir; uniform vec2 uQSize;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ vec2 uv=gl_FragCoord.xy/uQSize;
  vec4 a=texture(uT,uv)*.2,b=texture(uT2,uv)*.14;
  float wa[4]=float[4](.18,.12,.07,.03), wb[4]=float[4](.14,.12,.1,.07);
  for(int i=0;i<4;i++){ vec2 o=uDir*(float(i)*1.6+1.3),o2=uDir*(float(i)*2.9+1.5);
    a+=(texture(uT,uv+o)+texture(uT,uv-o))*wa[i]; b+=(texture(uT2,uv+o2)+texture(uT2,uv-o2))*wb[i]; }
  o0=a; o1=b; }`;
