// Passes that edit the settled painting under a brush, and the ones that read it out and put it back.
import { NOISE, STATE } from './glsl.js';

export const OP = { smudge: 0, erase: 1, dry: 2, wet: 3, wash: 4, cut: 5 };

/** Runs over the brush's bounding box: reads the scratch copy, writes the layer. All lengths in layer
 *  pixels, y up. */
export const BRUSH_FS = `
${NOISE}${STATE}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
uniform ivec2 uOff; uniform vec4 uBox; // x0 y0 x1 y1 of the copied region
uniform int uOp; uniform vec2 uPos; uniform float uRad; uniform vec2 uDelta; uniform float uStr;
uniform float uSeed; uniform sampler2D uLoad; uniform vec4 uSlot;
S at(vec2 px){ return flatten_(loadS(ivec2(clamp(px,uBox.xy,uBox.zw-1.))-uOff)); }
/** bilinear sample of settled paint; the discrete parts come from the nearest texel */
S smooth_(vec2 px){
  vec2 q=px-.5,i=floor(q),f=q-i; S a=at(i),b=at(i+vec2(1,0)),c=at(i+vec2(0,1)),d=at(i+1.);
  vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
  S n; if(f.x<.5){ if(f.y<.5)n=a; else n=c; } else { if(f.y<.5)n=b; else n=d; }
  vec4 k=w*vec4(a.bcov,b.bcov,c.bcov,d.bcov); float t=dot(k,vec4(1)); float q1=1./max(t,1e-4);
  if(t>1e-4){ n.bc=(a.bc*k.x+b.bc*k.y+c.bc*k.z+d.bc*k.w)*q1; n.t=(a.t*k.x+b.t*k.y+c.t*k.z+d.t*k.w)*q1;
    n.gloss=(a.gloss*k.x+b.gloss*k.y+c.gloss*k.z+d.gloss*k.w)*q1; }
  n.bcov=t; n.H=dot(w,vec4(a.H,b.H,c.H,d.H)); return n; }
void main(){
  vec2 p=gl_FragCoord.xy, o=(p-uPos)/uRad; float d=length(o);
  ivec2 ip=ivec2(p); float rnd=h12(p+uSeed*17.);
  if(d>=1.25){ S s=loadS(ip-uOff); storeS(s,.5,o0,o1,o2,o3); return; }
  float f=1.-smoothstep(.5,1.,d);
  if(uOp==0){
    float L=length(uDelta); vec2 dir=uDelta/max(L,1e-3), nrm=vec2(-dir.y,dir.x);
    float u=dot(o,nrm);
    // the ridges of a fingertip: fixed across the stroke, so they comb the paint into streaks
    float comb=vn(vec2(u*11.+uSeed*50.,uSeed*9.))*.65+vn(vec2(u*27.+uSeed*20.,3.))*.35;
    S here=at(p); float hereWet=1.-dryness(here.t,here.H);
    S near=at(p-uDelta*f*.9); float srcWet=1.-dryness(near.t,near.H);
    float wet=near.bcov>.05?srcWet:hereWet; if(near.kind!=0)wet*=.3;
    float mob=mix(.035,1.,smoothstep(.02,.55,wet));
    float thin=1.-smoothstep(.6,4.5,near.H);
    float carry=f*uStr*mob*mix(1.,.35+.75*comb,thin*.85+.12);
    S s=smooth_(p-uDelta*carry);
    if(s.bcov<.004) s.t=here.t;
    // conservation: where the push runs into slower paint it heaps up, behind the finger it thins
    float t=clamp((d-.5)/.5,0.,1.), slope=6.*t*(1.-t)/.5;
    float squeeze=dot(uDelta/uRad,o/max(d,1e-3))*slope*uStr*mob;
    float rel=min(L/uRad,.5);
    s.H*=clamp(1.+squeeze*.9,.72,1.35);
    s.H*=1.-f*rel*mob*.16*(.55+.9*(1.-comb));
    // what the finger already carries
    vec4 ld=texture(uLoad,uSlot.xy+uSlot.zw*(clamp(o*.5/1.,-.48,.48)+.5));
    float amt=ld.a*f*uStr*(.3+.7*comb);
    float mixc=clamp(amt*rel*2.6*mix(.12,1.,mob),0.,.85);
    float dep=mixc*(1.-s.bcov)*1.1;
    if(s.bcov<.3&&dep>.01){ s.t=mix(uNow,s.t,s.bcov/.3); s.gloss=mix(.6,s.gloss,s.bcov/.3); s.kind=0; }
    // each step leaves a little wave one step long: averaging over exactly that length removes it
    vec2 st=uDelta, sd=nrm*1.6*uPpu; float mean=(at(p+st*.375).H+at(p+st*.125).H+at(p-st*.125).H+at(p-st*.375).H)*.17+(at(p+sd).H+at(p-sd).H)*.16;
    s.H=mix(s.H,mean,.8*mob*smoothstep(1.25,.9,d)*min(1.,rel*7.)*step(.01,s.bcov));
    s.bc=s.bcov>.01?mix(s.bc,ld.rgb,mixc):ld.rgb;
    s.H=max(s.H,dep*1.6); s.bcov=min(1.,s.bcov+dep);
    // the leading edge of the finger shoves a lip in front of it
    float lead=smoothstep(.1,.9,dot(o/max(d,1e-3),dir));
    s.H+=ld.a*rel*uStr*mob*lead*exp(-(d-.92)*(d-.92)*38.)*1.5*smoothstep(.1,.6,s.bcov); s.H*=smoothstep(0.,.45,s.bcov);
    // smearing irons out lumps and cracks; thin paint feathers away
    float iron=f*rel*mob; if(rnd<iron*1.6){ s.lumpy=max(0.,s.lumpy-.067); s.crack=max(0.,s.crack-.067); }
    s.bcov*=1.-thin*(1.-comb)*f*rel*mob*.3; if(s.bcov<.03&&s.H<.2){ s.bcov=0.; s.H=0.; }
    // dry paint hardly moves: it only scuffs pale and dull
    float scuff=f*rel*uStr*(1.-mob)*smoothstep(.45,.85,comb);
    s.bc=mix(s.bc,s.bc*1.12+.07,scuff*.35); s.gloss*=1.-scuff*.5;
    storeS(s,rnd,o0,o1,o2,o3); return;
  }
  S s=at(p);
  if(uOp==1){ // toilet paper: streaky, and the last of it stains
    vec2 along=uDelta/max(length(uDelta),1e-3); if(length(uDelta)<.5)along=vec2(1.,0.);
    vec2 wv=vec2(dot(p,along),dot(p,vec2(-along.y,along.x)))/uPpu; float weave=.6+.5*vn(wv*vec2(.03,.35))+.4*vn(wv*vec2(.05,.9)+9.); float k=clamp(uStr*f*weave,0.,1.); if(uStr>.97)k=max(k,smoothstep(.2,.6,f));
    float stain=min(s.bcov,.16*(1.-uStr)*(.4+vn(p*.3/uPpu)));
    s.H*=1.-k; s.bcov=mix(s.bcov,stain,k); s.water*=1.-k; if(rnd<k){ s.lumpy*=.6; s.crack*=.6; }
    s.gloss*=1.-k*.4; if(s.bcov<.012){ s.bcov=0.; s.H=0.; }
  } else if(uOp==2){ s.t-=uStr*f*4.5; s.water=max(0.,s.water-f*uStr*.12); }
  else if(uOp==3){ s.t=mix(s.t,uNow,clamp(f*uStr,0.,1.)); }
  else if(uOp==4){
    float run=.4+1.2*vn(vec2(p.x*.42,p.y*.07)/uPpu+uSeed*3.); float k=clamp(f*uStr*run,0.,1.);
    S up=smooth_(p+vec2(0.,1.)*k*uPpu*1.8-uDelta*k*.5); // it trickles down as it goes
    if(up.bcov>.01){ s.bc=mix(s.bc,up.bc,k*.8); s.bcov=mix(s.bcov,up.bcov,k*.8); s.H=mix(s.H,up.H,k*.8); }
    s.bcov*=1.-k*.13; s.H*=1.-k*.2; s.t=mix(s.t,uNow,min(1.,k*4.)); s.water=min(2.,s.water+k*.35); s.gloss=mix(s.gloss,1.,k*.3);
    if(s.bcov<.02){ s.bcov=0.; s.H=0.; }
  } else if(uOp==5){ float k=1.-smoothstep(.93,1.,d); s.bcov*=1.-k; s.H*=1.-k; s.water*=1.-k; if(k>.5){ s.kind=0; s.lumpy=0.; s.crack=0.; s.glow=0.; s.spark=0.; } }
  storeS(s,rnd,o0,o1,o2,o3); }`;

/** what sticks to the finger */
export const LOAD_FS = `
${STATE}
layout(location=0) out vec4 o0;
uniform sampler2D uLoad; uniform vec4 uSlot; uniform vec4 uSlotPx; uniform vec2 uPos; uniform float uRad; uniform float uMove; uniform float uFresh;
void main(){ vec2 q=(gl_FragCoord.xy-uSlotPx.xy)/uSlotPx.zw; vec4 l=texelFetch(uLoad,ivec2(gl_FragCoord.xy),0); if(uFresh>.5)l=vec4(0);
  vec2 px=uPos+(q*2.-1.)*uRad*.85;
  float pick=0.; vec3 c=l.rgb;
  if(all(greaterThanEqual(px,vec2(0)))&&all(lessThan(px,uDocPx))){ S s=flatten_(loadS(ivec2(px)));
    pick=s.bcov*(1.-dryness(s.t,s.H))*smoothstep(.3,4.,s.H)*(s.kind==0?1.:.2); c=s.bc; }
  float a=l.a*exp(-uMove*.34); float k=pick*min(1.,.25+uMove*.9);
  o0=vec4(mix(l.rgb,c,clamp(k/max(a+k,1e-3),0.,1.)*(l.a<.02?1.:.55)),max(a,mix(a,pick,min(1.,.3+uMove)))); }`;

/** Down to a small grid of RGBA8 for the microwave: one texel per future particle */
export const PICK_FS = `
${STATE}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
uniform vec2 uPos; uniform float uCell; uniform float uGrid;
void main(){ vec2 g=gl_FragCoord.xy-.5; vec2 px=uPos+(g-(uGrid-1.)*.5)*uCell; o0=vec4(0); o1=vec4(0);
  if(any(lessThan(px,vec2(0)))||any(greaterThanEqual(px,uDocPx)))return;
  S s=flatten_(loadS(ivec2(px))); o0=vec4(s.bc,s.bcov);
  o1=vec4(s.H/64.,(float(s.kind)*85.+s.gloss*84.)/255.,pack2(vec2(s.lumpy,s.crack),.5),pack2(vec2(s.glow,s.spark),.5)); }`;

/** Whole painting -> three RGBA8 images. E1 = height hi, height lo, age (sqrt), kind+gloss */
export const EXPORT_FS = `
${STATE}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
uniform ivec2 uOff;
void main(){ S s=flatten_(loadS(ivec2(gl_FragCoord.xy)+uOff));
  o0=vec4(0);o1=vec4(0);o2=vec4(0); if(s.bcov<.004&&s.water<.02)return;
  float h=floor(clamp(s.H/64.,0.,1.)*65535.+.5); float age=clamp(uNow-s.t,0.,400.);
  o0=vec4(s.bc,s.bcov); o1=vec4(floor(h/256.)/255.,mod(h,256.)/255.,sqrt(age/400.),(float(s.kind)*85.+s.gloss*84.)/255.);
  o2=vec4(pack2(vec2(s.lumpy,s.crack),.5),pack2(vec2(s.glow,s.spark),.5),waterNow(s)/4.,0.); }`;

export const IMPORT_FS = `
${STATE}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
uniform sampler2D uE0,uE1,uE2; uniform vec4 uRect;
void main(){ vec2 uv=(gl_FragCoord.xy-uRect.xy)/uRect.zw;
  vec4 a=texture(uE0,uv),b=texture(uE1,uv),c=texture(uE2,uv); if(a.a<.002&&c.z<.002)discard;
  o0=a; o1=vec4(a.rgb,b.a); float h=(floor(b.r*255.+.5)*256.+floor(b.g*255.+.5))/65535.*64.;
  o2=enc2(vec4(h,uNow-b.b*b.b*400.,0.,0.)); o3=c; }`;

/** copy a layer texel for texel, moving its clock by uShift seconds (undo tiles, epoch changes) */
export const COPY_FS = `
${STATE}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
uniform ivec2 uOff; uniform float uShift;
void main(){ ivec2 c=ivec2(gl_FragCoord.xy)-uOff; o0=texelFetch(uL0,c,0); o1=texelFetch(uL1,c,0); o3=texelFetch(uL3,c,0);
  vec4 g=dec2(texelFetch(uL2,c,0)); g.y=max(g.y+uShift,-1000.); o2=enc2(g); }`;
