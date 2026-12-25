// The big ones: boulders, wombat cubes and mega boulders. They are simulated by the game as rigid
// circles, so they are drawn as one sculpted height field each, in the same buffers and light as the goo.
import { NOISE, SCALE, FIELD } from './glsl.js';

export const MAX_PROPS = 24;
/** floats per prop: x y r rot | rgb kind | fx squash seed owner */
export const PROP_STRIDE = 12;

export const PROP_VS = `
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2;
uniform vec2 uDoc;
out vec2 vP; flat out vec4 v0; flat out vec4 v1; flat out vec4 v2;
void main(){ vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  vP=q*a0.z*1.5; v0=a0; v1=a1; v2=a2;
  float sy=1.-.4*clamp(a2.y,-.5,1.); vec2 w=a0.xy+vP*vec2(1./sy,sy)+vec2(0.,a0.z*(1.-sy)); // flattens onto what it stands on
  gl_Position=vec4(w.x/uDoc.x*2.-1.,1.-w.y/uDoc.y*2.,0.,1.); }`;

export const PROP_FS = `
${NOISE}${SCALE}${FIELD}
in vec2 vP; flat in vec4 v0; flat in vec4 v1; flat in vec4 v2;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){
  float r=v0.z,sd=v2.z*37.; float c=cos(v0.w),s=sin(v0.w);
  vec2 q=mat2(c,-s,s,c)*vP/r; // everything on it turns with it
  int kind=int(v1.w+.5); vec3 col=v1.rgb; float cov,h,gloss,corn=0.;
  float u=1./r; // detail is sized in world units, so a mega boulder has more of it, not bigger
  if(kind==1){
    vec2 w=q+(vec2(vn(q*2.3+sd),vn(q*2.3+sd+40.))-.5)*.13;
    vec2 e=abs(w)-.62; float d=length(max(e,0.))+min(max(e.x,e.y),0.)-.36; // rounded square
    cov=clamp(-d*r*uPpu+.5,0.,1.); if(cov<.02)discard;
    float b=clamp(-d/.42,0.,1.); float dome=sqrt(1.-(1.-b)*(1.-b));
    float g=fbm(q*4.2+sd), pit=smoothstep(.62,.8,vn(q*5.5+sd+9.));
    h=r*(.72*dome+.10*(1.-dot(w,w))+(g-.5)*.17-pit*.07); 
    float hay=smoothstep(.7,.86,vn(mat2(.8,.6,-.6,.8)*q*vec2(2.6,17.)+sd));
    col*=.72+.6*g; col*=1.-.35*pit; col=mix(col,col*1.6+.07,hay*.55); gloss=.34+.2*g;
  } else {
    float mega=kind==2?1.:0.;
    float an=vn(q/max(length(q),.01)*1.7+sd+5.), rr=1.+.26*(an-.5); // lumpy outline
    float d=length(q)/rr; cov=clamp((1.-d)*r*uPpu+.5,0.,1.); if(cov<.02)discard;
    float z=sqrt(max(0.,1.-d*d));
    vec2 p=q*(1.+.45*d*d)*mix(.85,1.25,mega); // bunches up toward the rim, like a ball
    p+=(vec2(vn(p*2.1+sd),vn(p*2.1+sd+31.))-.5)*.5;
    float big=vn(p*2.7+sd), mid=vn(p*6.1+sd+3.), fine=vn(p*14.+sd+8.);
    float fold=1.-abs(2.*vn(p*vec2(1.7,3.4)+sd+20.)-1.); fold=smoothstep(.72,1.,fold); // creases where it was squeezed together
    h=r*(.70*z+(.22*(big-.5)+.10*(mid-.5)+.035*(fine-.5)-.08*fold)*smoothstep(0.,.45,z));
    col*=.72+.46*big+.30*mid+.14*fine; col*=1.-.42*fold;
    col=mix(col,col*vec3(1.25,1.05,.72),smoothstep(.5,.8,mid)*.5);
    // things that never got digested
    vec2 g=p*mix(1.7,2.3,mega),i=floor(g),rnd=h22(i+sd+11.); vec2 o=g-i-.3-.4*rnd; float pick=h12(i+sd+4.);
    float t=rnd.x*6.28; o=mat2(cos(t),-sin(t),sin(t),cos(t))*o; float k=smoothstep(1.,.75,length(o*vec2(5.0,3.5)))*step(pick,.36);
    if(k>0.){ bool seed=pick>.27; col=mix(col,seed?vec3(.10,.06,.035):vec3(.93,.70,.16)*(.8+.4*rnd.y),k); h+=r*.055*k*(1.-dot(o,o)*8.); corn=k; }
    gloss=mix(.45,.8,smoothstep(.3,.7,vn(p*3.3+sd+50.)))+.15*corn;
  }
  // loose poo heaps up against it: near the rim the goo is higher and covers it
  float goo=gooH(gl_FragCoord.xy/uDocPx); cov*=1.-smoothstep(-1.5,2.5,goo-h*1.15)*.96; if(cov<.01)discard;
  float fx=v2.x; o0=vec4(clamp(col,0.,1.),cov); o1=vec4(max(h,0.)/HS,gloss,v2.w,cov);
  o2=vec4(mod(fx,2.),mod(floor(fx/2.),2.),0.,cov); }`;
