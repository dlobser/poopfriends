// The shaders that turn item maps into a picture, in the order they run. See index.js for the plumbing.
//   compose   items of one layer -> height, distance, who is on top      stack    one layer on top of what is below
//   detail    hand-made detail, colour and material per pixel            normal   slope of the result
//   ao        how much sky every pixel sees                              shadow   one light, marched through the heights
//   bounce    small picture of the light leaving everything              light    the lit picture: clay, and background
//   view      canvas, checkerboard, reference and zoom
// Materials with a tiling picture (TEX): detail also lays the pictures, and normal tilts the surface by them. See textures.js.
// See-through materials add: glass (what gets through every pixel, and how far it is bent) and variants of most passes behind CLEAR and UNDER. See stage.js.

import { TEXTURED } from './textures.js';
import { SPLINE } from './bed.js';

/** Everything about the look that is not a setting of the document. */
export const LOOK = {
  // hand-made detail (heights in document px at strength 1 and detailScale 1)
  LUMP: 5.0,          // broad unevenness
  PRINT: 0.40,        // depth of fingerprint ridges
  GRAIN: 0.42,        // depth of the fine speckle
  SPECKLE: 0.30,      // its effect on the colour
  MOTTLE_DARK: 0.55,  // the shade mottling goes to when there is no second colour
  SLOPE_EASE: 0.30,   // steep walls are turned a little toward the viewer so that their colour is not lost
  WALL_LO: 0.31, WALL_HI: 0.42,   // z of the normal between which highlights fade out: with SLOPE_EASE 0.30 that is a slope of about 20 down to 6 px per px
  CLIFF_LO: 2.0, CLIFF_HI: 6.0,   // slopes (height per px) between which the normal goes over from its 3 x 3 to its 5 x 5 neighbourhood: cliffs only, so creases stay crisp
  BUMP_EASE: 0.03,    // the steepest bumps of a normal picture are held back a little
  BUMP_WALL: 0.12,    // and no bump turns the surface further away from the viewer than this (z of the normal)
  // light
  GAIN: 0.80,         // all lights
  REACH: 800,         // document px at which a point light has fallen to half
  AMBIENT: 1.0,
  LIFT: 0.20,         // ambient comes more from above (screen up) than from below
  WRAP: 0.55,         // how far light creeps round an edge at sss 1
  GLOW: 0.55,         // light through thin clay at sss 1
  THIN: 9,            // document px of clay that takes most of that light
  BOUNCE: 1.5,
  // a light behind the clay
  BACK: 1.05,         // what comes through the thinnest clay at sss 1
  BACK_THIN: 17,      // document px of clay that takes most of it
  BACK_TINT: 0.55,    // how much deeper the colour gets over that thickness
  AO_REACH: 26,       // document px
  // highlights
  SPEC_SHARP: 5.0,    // peak of the highlight at rough 0
  SPEC_CHALK: 0.10,   // and at rough 1
  COAT: 11.0,         // peak of the clear coat's highlight
  COAT_ROUGH: 0.20,
  COAT_SKY: 1.0,      // reflected surroundings in the coat
  SHEEN: 0.50,        // what a light's `highlight` 1 adds to the roughness, for its highlight only
  SHEEN_COAT: 0.28,   // and in the clear coat
  SHEEN_DIM: 1.0,     // how much of its peak a highlight gives up as it spreads (0 = none)
  EXPOSURE: 1.0,
  // see-through materials. Thickness t is the piece's own height at the pixel, in document px
  CLOSE: 2.5,         // what gets through is clear * exp(-(t / T)^1.5) with T = CLOSE / density^CLOSE_POW: 2.5 px at density 1, 7 at .75, 30 at .5, 68 at .4, 370 at .25
  CLOSE_POW: 3.6,
  TINT_DEPTH: 10,     // px in which the tint reaches 63% of the full colour (as an exponent of the colour)
  TINT_LIFT: 0.35,    // dark colours make lighter glass than their paint is dark: colour / brightest channel ^ this
  BEND: 1.5,          // displacement against that of a real body with a flat back, lying on what it shows
  BEND_MAX: 90,       // the most of it, px
  VEIL: 0.35,         // cut out, over nothing: how bright the tint of clear material is in its own right (alpha alone could only darken)
  CLEAR_SHADE: 0.86,  // even clear glass drops a faint shadow: this much of the light goes on
  CLEAR_BACK: 0.75,   // a light behind the clay, through clear material
  DRAPE: 14,          // document px: an upper layer bridges steps in what it rests on over about this distance
};
const f = v => { const s = String(v); return /[.e]/.test(s) ? s : s + '.'; };
const K = Object.entries(LOOK).map(([k, v]) => `const float ${k}=${f(v)};`).join('\n') + '\n';

export const MAXL = 12, BATCH = 5, TILE = 1024;
/** px: the most that what lies under a piece this high may be displaced (the steepest slope the normals can have, see SLOPE_EASE) */
export const bendOf = (h, ior) => { const a = Math.atan(1 / LOOK.SLOPE_EASE); return ior > 1 ? Math.min(LOOK.BEND_MAX, LOOK.BEND * h * Math.tan(a - Math.asin(Math.sin(a) / ior))) : 0; };

const LIN = `vec3 lin(vec3 c){ return c*(c*(c*.3053+.6822)+.0125); }
`;

// ---------------------------------------------------------------- see-through materials
// Palette row 4: clear, 1 / T (see CLOSE), ior, level. The level says which picture is seen through it: 1 = that of the first stage under this one, and so on (index.js).
const THROUGH = `
float gone(vec4 k,float t){ return k.x*exp(-pow(max(t,0.)*k.y,1.5)); }
vec3 tint(vec3 al,float t){ return pow(max(al/pow(max(max(al.r,max(al.g,al.b)),.004),TINT_LIFT),vec3(.004)),vec3(1.-exp(-max(t,0.)/TINT_DEPTH))); }
`;
// One more picture beside state, slots and paint, E: rgb what see-through pieces of the SAME level that are buried under the top one let through (all others are in the picture seen through it), a two numbers in one: thickness of the top piece, and what the buried ones let through apart from their tint.
// Only documents where that happens have all this (BURIED); in the others E is one number, the thickness.
const PACK = `
#if defined(WHOLE)&&defined(BURIED)
float pack(vec2 v){ return floor(min(v.x,2000.)*64.+.5)+clamp(v.y,0.,1.)*.99; } vec2 unpack(float a){ return vec2(floor(a)/64.,fract(a)/.99); }
#else
float pack(vec2 v){ return v.x; } vec2 unpack(float a){ return vec2(a,1.); } // (without full float pictures buried pieces only tint)
#endif
#ifndef BURIED
#define E4(e) vec4(1.,1.,1.,(e).r)
#else
#define E4(e) (e)
#endif
`;
const VEIL = `${LIN}${THROUGH}${PACK}vec4 E; float Q; // the picture E taken apart
void load(vec4 e){ e=E4(e); vec2 v=unpack(e.a); E=vec4(e.rgb,v.x); Q=v.y; } 
#ifdef BURIED
vec4 save(){ return vec4(E.rgb,pack(vec2(E.a,Q))); }
#else
vec4 save(){ return vec4(E.a); }
#endif

void lie(vec4 f,float t,float w){ E=mix(E,vec4(f.rgb,max(t,0.)),w); Q=mix(Q,f.a,w); } // a piece t thick comes on top; f: what is buried under it
const vec4 NONE=vec4(1.); uniform sampler2D uPal;
vec4 kind(float slot){ return texelFetch(uPal,ivec2(int(slot*255.+.5),4),0); }

#ifndef BURIED
#define veil(s,g,c) NONE
#else
vec4 veil(float slot,vec4 g,vec4 c){ vec4 n=kind(slot); if(n.x<=0.)return NONE; float s=g.b>.5?g.g:g.r; vec4 b=kind(s); if(b.x<=0.||b.w!=n.w)return NONE;
  vec3 al=lin(mix(texelFetch(uPal,ivec2(int(s*255.+.5),0),0).rgb,c.rgb/max(c.a,.01),c.a)); float q=gone(b,E.a); return vec4(E.rgb*q*tint(al,E.a),Q*q); }
#endif
`;

// ---------------------------------------------------------------- items of one layer
// state: x signed distance (positive inside, -1000 = nothing), y height above the layer's floor, z fuse width, w place on the profile
// slots: r, g the two most important materials here, b how much of the second, a wetness.  paint: colour x weight, weight
const MIXSLOT = `
// weighted pair (a, b, m) and a newcomer pair n with weight w -> the two heaviest
vec3 pick2(vec3 s,vec3 n,float w){
  float W[4]=float[4]((1.-s.z)*(1.-w),s.z*(1.-w),(1.-n.z)*w,n.z*w),I[4]=float[4](s.x,s.y,n.x,n.y);
  for(int i=0;i<3;i++)for(int j=i+1;j<4;j++)if(abs(I[i]-I[j])<.002){ W[i]+=W[j]; W[j]=0.; }
  int a=0; for(int i=1;i<4;i++)if(W[i]>W[a])a=i; int b=a==0?1:0; for(int i=0;i<4;i++)if(i!=a&&W[i]>W[b])b=i;
  if(W[b]<.004)return vec3(I[a],I[a],0.); 
  if(I[a]>I[b]){ int t=a; a=b; b=t; } return vec3(I[a],I[b],W[b]/(W[a]+W[b])); }
`;
const item = i => `
  if(uN>${i}){ vec2 u=(P-uR[${i}].xy)*uR[${i}].zw; bool in_=u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.; vec4 m=in_?tx(uI${i},u):vec4(-1e3,0.,0.,0.); m.g=rt(m.g);
    if(uP[${i}].z>1.5) coat(m.r,m.g,uP[${i}],in_?tx(uC${i},u):vec4(0.),uQ[${i}]); else if(uP[${i}].z>.5) cut(m.r,m.g,uP[${i}],uQ[${i}]); else join(m.r,m.g,uP[${i}],uQ[${i}]); }`;
export const COMPOSE = `
#ifdef CLEAR
${K}${VEIL}uniform sampler2D uS3; layout(location=3) out vec4 o3;
#endif
uniform sampler2D uS0,uS1,uS2,${Array.from({ length: BATCH }, (_, i) => `uI${i},uC${i}`).join(',')};
uniform vec4 uR[${BATCH}],uP[${BATCH}],uQ[${BATCH}]; // map rectangle | height, fuse, kind, slot | round
uniform int uN,uFirst; uniform vec2 uOrg; uniform float uS;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
vec4 s,g,c;
float sq(float t){ return t*abs(t); } float rt(float g){ return g<0.?-sqrt(-g):sqrt(g); }
float smx(float a,float b,float k){ if(k<.01)return max(a,b); float q=max(k-abs(a-b),0.)/k; return max(a,b)+q*q*k*.25; }
${MIXSLOT}
void put(vec4 p,float w,float wet){ g=vec4(pick2(g.rgb,vec3(p.w,p.w,0.),w),mix(g.a,wet,w)); }
// Two pieces melt together in squared height: a round profile is a straight line there right through the outline, so the join has no kinks.
void join(float d,float u,vec4 p,vec4 q){
  float T=p.x*u,D=s.x,B=s.y; if(d<-900.)return; if(D<-900.){ s=vec4(d,T,p.y,u); g=vec4(p.w,p.w,0.,0.);
#ifdef CLEAR
    lie(NONE,T,1.);
#endif
    return; }
  float df=max(T,min(d,0.))-max(B,min(D,0.))+.02,aa=clamp(max(d>0.?T/max(d,1.):1.,D>0.?B/max(D,1.):1.),.8,20.)/uS,k=sqrt(p.y*s.z),du=smx(d,D,k),h=max(T,B);
  if(k>.01){ float a=sq(T),b=sq(B),v=.5*(max(abs(a)/max(abs(d),.02),p.x*.5)+max(abs(b)/max(abs(D),.02),p.x*.5)),f=1.-smoothstep(.8,1.,min(u,s.w))*step(0.,min(d,D));
    h=rt(max(mix(max(a,b),smx(a,b,k*v),f),du>0.?min(du*v*.7,sq(k*.5)):-1e9)); }
  float w=k*.3>aa?smoothstep(-k*.3,k*.3,df):clamp(df/aa+.5,0.,1.); if(D<-.5&&d>-.5)w=k>.01?max(w,smoothstep(-.5,.5,d-D)):1.;
  if(k>.01&&d<0.&&D<0.)w=smoothstep(-k*.3,k*.3,d-D);

#ifdef CLEAR
  { vec4 n=kind(p.w),o=kind(g.b>.5?g.g:g.r); float f=D>0.?max(B,0.):0.; if(n.x>0.&&o.x>0.&&n.w==o.w)E.a=max(h-f+(D>0.?E.a:0.),0.); else lie(NONE,h-f,w); } // one lump of clear clay, or the part that stands out of the clay it is melted into
#endif
  s=vec4(du,h,mix(s.z,p.y,w),mix(s.w,u,w)); put(p,w,0.); c*=1.-w; }
void cut(float d,float u,vec4 p,vec4 q){
  if(s.x<-900.||d<-p.y-1.)return; float k=p.y*.9,D=d>0.?p.x*u:d,dep=smx(D,0.,k),H=max(s.y,0.),h=H-dep; if(s.x<=0.&&s.y<=0.)return;
  // where the cut goes right through: how far its floor's edge is from here
  if(p.x>=H-.05&&d>-1.){ float r=min(H/max(p.x,.01),1.),t=mix(r,1.-sqrt(max(1.-r*r,0.)),q.x),v=min(u,1.),tv=mix(v,1.-sqrt(max(1.-v*v,0.)),q.x);
    float hole=(h-.2)*2.5,by=tv>.001?d*(t/tv-1.):max(H,1.); if(q.y<.5&&u<.98&&abs(by)<abs(hole))hole=by; if(d>0.)s.x=min(s.x,hole); }
  s.y=s.x>0.?max(h,0.):min(s.x,-.01);
#ifdef CLEAR
  E.a=max(E.a-(H-max(s.y,0.)),0.);
#endif
}
void coat(float d,float u,vec4 p,vec4 pc,vec4 q){ // paint lies on the clay of its layer
  if(d<-900.)return; float w=clamp(d*uS+.5,0.,1.),B=max(s.y,0.),fresh=s.x<-900.?1.:0.;

#ifdef CLEAR
  if(fresh>.5||s.x<=d&&B<=0.)lie(NONE,p.x*u,1.); else lie(veil(p.w,g,c),p.x*u,w);
#endif
  s=vec4(max(s.x,d),B+p.x*u*step(0.,d),fresh>.5?p.y:mix(s.z,p.y,w),fresh>.5?u:mix(s.w,u,w));
  if(fresh>.5||s.x<=d&&B<=0.){ g=vec4(p.w,p.w,0.,pc.a); c=vec4(pc.rgb,1.); } else { put(p,w,pc.a); c=mix(c,vec4(pc.rgb,1.),w); } if(s.x<0.)s.y=min(s.x,s.y); }
void main(){ vec2 P=gl_FragCoord.xy/uS+uOrg; ivec2 i=ivec2(gl_FragCoord.xy);
#ifdef CLEAR
  if(uFirst==1){ E=vec4(1.,1.,1.,0.); Q=1.; } else load(texelFetch(uS3,i,0));
#endif
  if(uFirst==1){ s=vec4(-1e3,0.,0.,0.); g=vec4(0.); c=vec4(0.); } else { s=texelFetch(uS0,i,0); g=texelFetch(uS1,i,0); c=texelFetch(uS2,i,0); }
${Array.from({ length: BATCH }, (_, i) => item(i)).join('')}
  o0=s; o1=g; o2=c;
#ifdef CLEAR
  o3=save();
#endif
}`;

// ---------------------------------------------------------------- resting on what is below: a layer on the layers under it (STACK), an 'over' item on the clay of its own layer (REST)
const RESTS = `
float soft1(vec2 uv,float l){ vec2 z=vec2(textureSize(uSm,int(l))),p=uv*z-.5,i=floor(p),u=p-i,w0=(1.-u)*(1.-u)*(1.-u)/6.,w1=(4.-6.*u*u+3.*u*u*u)/6.,w3=u*u*u/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/z,b=(i+1.5+w3/g1)/z;
  return (textureLod(uSm,a,l).r*g0.x+textureLod(uSm,vec2(b.x,a.y),l).r*g1.x)*g0.y+(textureLod(uSm,vec2(a.x,b.y),l).r*g0.x+textureLod(uSm,b,l).r*g1.x)*g1.y; }
float soft(vec2 uv,float l){ float a=floor(l); return mix(soft1(uv,a),soft1(uv,a+1.),l-a); } // smooth look-up between mip levels
// what is below, smoothed a little under the piece, so that a coil bridges a step; at the outline the piece hugs it
float drape(float b,float d,vec2 uv){ if(d>.5){ float q=min(d*.7,DRAPE)*uS; if(q>.3)b=mix(b,soft(uv,clamp(log2(q)-.5,0.,6.)),smoothstep(.3,1.5,q)); } return b; }
// BED (only for a piece or a layer with follow below 1): b, what it would rest on at P, d inside its outline, exchanged for the levelled bed (bed.js); right at the outline the piece still hugs what is there
#ifdef BED
${SPLINE}uniform sampler2D uBed; uniform vec3 uBedAt; uniform float uFollow; // document position of its corner, px per cell
// follow 1: the relief below. .5: the levelled skin (hugging what is there right at the outline). 0 (round 6): one flat height, the same right up to the outline: nothing below shapes it
float gF=1.;   // how much this fragment follows what is below: main() sets it (a layer: the least of its own and of the piece that is here, see STIFFMASK)
float level(float b,float d,vec2 P){ if(d<=0.)return b; vec2 k=spline(uBed,(P-uBedAt.xy)/(uBedAt.z*vec2(textureSize(uBed,0)))); return mix(mix(b,k.r,clamp(2.-2.*gF,0.,1.)*smoothstep(0.,uBedAt.z*1.25,d)),k.g,clamp(1.-2.*gF,0.,1.)); }
#define STIFF clamp(2.*gF,0.,1.)   // the fillet where it meets what it rests on fades with the same half of the slider: at 0 there is none
#else
#define STIFF 1.
#endif
// T height of the piece, Z how much of that is a straight wall at its outline, d distance inside its outline, D distance inside the clay it
// rests on, F width of the fillet, u how far up its own profile it is here (1 = the top) -> height to add, cover. The fillet is a curve of the distance alone, tangent to what is below, that goes over
// into the piece by distance too (by height there would be a crease: a pillow starts vertical); it narrows to nothing toward the edge of the clay below.
vec2 lay(float T,float Z,float u,float d,float D,float F){ float w=clamp(d*uS+.5,0.,1.),t=F>.01?clamp(D/(1.5*F),0.,1.):0.; F*=t*(2.-t); if(F<.05)return vec2(T,w);
  float A=F*.4+min(Z,F*.6),m=2.*A/F,a=max(d+F,0.)/F,C=d<0.?a*a*A:A+m*d/(1.+m*d/(F*.15)),k=F*.35,q=max(k-abs(T-C),0.)/k,v=1.-(1.-smoothstep(0.,F*.5,d))*(1.-smoothstep(.6,1.,u));
  return vec2(mix(C,mix(C,max(T,C)+q*q*k*.25,v),w),clamp((d+F*(1.-sqrt(min(F*.02,.3)/A)))*uS+.5,0.,1.)); }
`;
export const STACK = `${K}
uniform sampler2D uSm; uniform sampler2D uB0,uB1,uB2,uL0,uL1,uL2; uniform int uFirst; uniform float uS,uZ,uFuse;
#ifdef BED
uniform vec2 uOrg; uniform sampler2D uStiff; uniform int uMask;   // uStiff (when uMask is 1): the pieces of this layer with follow below 1: distance inside, follow
#endif
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; // height, cover, distance inside the outline | slots | paint
${MIXSLOT}${RESTS}
#ifdef CLEAR
${VEIL}uniform sampler2D uB3,uL3; layout(location=3) out vec4 o3;
#endif
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); vec4 b=vec4(0.,0.,-1e3,0.),bg=vec4(0.),bc=vec4(0.); if(uFirst==0){ b=texelFetch(uB0,i,0); bg=texelFetch(uB1,i,0); bc=texelFetch(uB2,i,0); }
  vec4 l=texelFetch(uL0,i,0),g=texelFetch(uL1,i,0),c=texelFetch(uL2,i,0);
#ifdef BED
  float dS=-1e3; gF=uFollow; if(uMask==1){ vec4 q=texelFetch(uStiff,i,0); dS=q.r; if(q.r>0.)gF=min(gF,q.g); }   // a piece that does not follow what is below does not follow the layers below either
#endif
  float top=uZ+max(l.y,0.); vec2 k=l.x>-900.?lay(top,uZ,l.w,l.x,b.y>0.?b.z:-1.,uFuse*STIFF):vec2(0.); float w=k.y,D=max(b.z,l.x);
#ifdef CLEAR
  { E=vec4(1.,1.,1.,0.); Q=1.; if(uFirst==0)load(texelFetch(uB3,i,0)); if(w>0.){ vec4 n=E4(texelFetch(uL3,i,0)); vec2 v=unpack(n.a); vec4 f=vec4(n.rgb,v.y); if(b.y>0.)f*=veil(g.b>.5?g.g:g.r,bg,bc); lie(f,v.x,b.y<=0.?1.:w); } o3=save(); }
#endif
  if(w<=0.){ o0=vec4(b.xy,D,1.); o1=bg; o2=bc; return; }
  float base=uFirst==0?drape(b.x,l.x,gl_FragCoord.xy/vec2(textureSize(uB0,0))):0.,add=b.y<=0.?top:w*k.x; // at the rim of a piece the cover fades, not the height
#ifdef BED
  base=level(base,uFollow<1.?l.x:dS,gl_FragCoord.xy/uS+uOrg);
#endif
  o0=vec4(base+add,b.y+(1.-b.y)*w,D,1.); o1=b.y<=0.?g:vec4(pick2(bg.rgb,g.rgb,w),mix(bg.a,g.a,w)); o2=b.y<=0.?c:mix(bc,c,w); }`;
/** An 'over' item on the running state of its layer (same outputs as COMPOSE). uSm: heights of that state around the item, with mips; uAt: its corner in this picture. */
export const REST = `${K}
uniform sampler2D uS0,uS1,uS2,uI,uSm; uniform vec4 uR,uP; uniform vec2 uOrg,uAt; uniform float uS;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
${MIXSLOT}${RESTS}
#ifdef CLEAR
${VEIL}uniform sampler2D uS3; layout(location=3) out vec4 o3;
#endif
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); vec4 s=texelFetch(uS0,i,0),g=texelFetch(uS1,i,0),c=texelFetch(uS2,i,0); vec2 P=gl_FragCoord.xy/uS+uOrg,v=(P-uR.xy)*uR.zw;
#ifdef BED
  gF=uFollow;
#endif
#ifdef CLEAR
  o3=texelFetch(uS3,i,0); load(o3);
#endif
  o0=s; o1=g; o2=c; if(v.x<=0.||v.y<=0.||v.x>=1.||v.y>=1.)return; vec4 m=tx(uI,v); float d=m.r,u=m.g<0.?-sqrt(-m.g):sqrt(m.g),D=s.x; if(d<-900.)return;
  if(D<-900.){ o0=vec4(d,uP.x*u,uP.y,u); o1=vec4(uP.w,uP.w,0.,0.); o2=vec4(0.);
#ifdef BED
    o0.y+=level(0.,d,P);
#endif
#ifdef CLEAR
    lie(NONE,uP.x*u,1.); o3=save();
#endif
    return; }
  float T=uP.x*max(u,0.),B=D>0.?max(s.y,0.):0.,base=drape(B,d,(gl_FragCoord.xy-uAt)/vec2(textureSize(uSm,0)));
#ifdef BED
  base=level(base,d,P);
#endif
  vec2 k=lay(T,0.,u,d,D,min(uP.y,uP.x*1.2)*STIFF);
  float w=D>0.?k.y:max(k.y,step(D,d)),h=D>0.?mix(B,base+k.x,k.y):base+T;
#ifdef CLEAR
  lie(D>0.?veil(uP.w,g,c):NONE,D>0.?k.x:T,w); o3=save();
#endif
  o0=vec4(max(D,d),D<=0.&&d<=0.?(D>d?s.y:uP.x*u):h,mix(s.z,uP.y,w),mix(s.w,u,w)); o1=vec4(pick2(g.rgb,vec3(uP.w,uP.w,0.),w),mix(g.a,0.,w)); o2=c*(1.-w); }`;
/** One piece with follow below 1 into the picture of such pieces of its layer (STACK's uStiff): where it is, its distance inside and its follow. */
export const STIFFMASK = `${K}
uniform sampler2D uI; uniform vec4 uR; uniform vec2 uOrg; uniform float uS,uF; out vec4 o;
void main(){ vec2 P=gl_FragCoord.xy/uS+uOrg,v=(P-uR.xy)*uR.zw; if(v.x<=0.||v.y<=0.||v.x>=1.||v.y>=1.)discard; float d=tx(uI,v).r; if(d<=0.)discard; o=vec4(d,uF,0.,1.); }`;
export const PATCH = `uniform sampler2D uT; uniform vec2 uAt; uniform float uS; out vec4 o; void main(){ vec4 s=texelFetch(uT,ivec2(gl_FragCoord.xy+uAt),0); o=vec4(clamp(s.x*uS+.5,0.,1.)*max(s.y,0.),0.,0.,1.); }`;
export const COPY3 = `
#ifdef CLEAR
uniform sampler2D uS3; layout(location=3) out vec4 o3;
#endif
uniform sampler2D uS0,uS1,uS2; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; void main(){ ivec2 i=ivec2(gl_FragCoord.xy); o0=texelFetch(uS0,i,0); o1=texelFetch(uS1,i,0); o2=texelFetch(uS2,i,0);
#ifdef CLEAR
  o3=texelFetch(uS3,i,0);
#endif
}`;
export const TOP = `uniform sampler2D uT; out vec4 o; void main(){ ivec2 i=ivec2(gl_FragCoord.xy)*4,m=textureSize(uT,0)-1; float b=0.; for(int k=0;k<16;k++)b=max(b,texelFetch(uT,min(i+ivec2(k&3,k>>2),m),0).r); o=vec4(b); }`;
export const COPY = `uniform sampler2D uT; out vec4 o; void main(){ o=texelFetch(uT,ivec2(gl_FragCoord.xy),0); }`;

// ---------------------------------------------------------------- the tile of hand-made detail: r lumps, g fingerprints, b grain, a mottle. It repeats after TILE document px.
export const TILE_FS = `out vec4 o; uniform float uT;
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float gn(vec2 p,float n,float s){ p*=n; vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.); float v[4]; // periodic gradient noise, about -1..1
  for(int k=0;k<4;k++){ vec2 c=vec2(k&1,k>>1); float a=h22(mod(i+c,n)+s).x*6.2832; v[k]=dot(vec2(cos(a),sin(a)),f-c); } return mix(mix(v[0],v[1],u.x),mix(v[2],v[3],u.x),u.y)*1.5; }
float vn(vec2 p,float n,float s){ p*=n; vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); float v[4]; for(int k=0;k<4;k++)v[k]=h22(mod(i+vec2(k&1,k>>1),n)+s).y; return mix(mix(v[0],v[1],f.x),mix(v[2],v[3],f.x),f.y)*2.-1.; }
void main(){ vec2 p=gl_FragCoord.xy/uT,q=p*${TILE}.;
  float L=gn(p,11.,1.)*.50+gn(p,23.,2.)*.32+gn(p,53.,3.)*.15+gn(p,107.,4.)*.045; // dented by hand
  float dent=0.; { float n=9.; vec2 c=floor(p*n); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=c+vec2(x,y),m=mod(g,n); vec2 r=h22(m+41.),r2=h22(m+77.); if(r2.x<.45)continue;
      vec2 v=q-(g+.15+.7*r)*(${TILE}./n); float a=r2.y*6.28; v=vec2(cos(a)*v.x+sin(a)*v.y,cos(a)*v.y-sin(a)*v.x)*vec2(1.,1.5); float k=length(v)/(20.+20.*r2.x); dent+=smoothstep(1.,.2,k)-.35*smoothstep(.4,0.,abs(k-1.15)); } }
  L-=dent*.42;
  float R=0.,cov=0.; { float n=9.; vec2 c=floor(p*n); vec2 warp=vec2(gn(p,19.,5.),gn(p,19.,6.))*11.+vec2(gn(p,61.,15.),gn(p,61.,16.))*2.4;
    for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=c+vec2(x,y),m=mod(g,n); vec2 r=h22(m+7.),r2=h22(m+19.); if(r2.x<.22)continue;
      vec2 v=q-(g+.1+.8*r)*(${TILE}./n); float a=r2.y*6.28; v=vec2(cos(a)*v.x+sin(a)*v.y,cos(a)*v.y-sin(a)*v.x);
      float e=length(v/vec2(27.+12.*r.x,40.+16.*r.y)),k=smoothstep(1.,.45,e+gn(p,31.,8.)*.35); if(k<=cov)continue; cov=k; // one finger: loops around a point off its centre
      vec2 w=v+warp+vec2(8.*(r2.x-.6),12.+22.*r.x); float ph=length(w*vec2(1.25,.8-.25*step(0.,w.y)))*1.42; R=(sin(ph)*.8+.2*sin(ph*2.))*k*(.55+.6*smoothstep(-.6,.5,gn(p,97.,9.))); } }
  float G=vn(p,512.,11.)*.55+vn(p,341.,12.)*.45; G=sign(G)*pow(abs(G),1.3); float pit=0.; { float n=150.; vec2 c=floor(p*n); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=c+vec2(x,y),m=mod(g,n); vec2 a=h22(m+131.),b=h22(m+173.); if(b.x<.84)continue; float d=length((p*n-g-a)*vec2(1.,.7+.6*b.y)); pit=max(pit,smoothstep(.10+.24*b.y,.04,d)); } } G-=pit*1.5;
  float M=gn(p,5.,21.)*.5+gn(p,13.,22.)*.35+gn(p,37.,23.)*.18+gn(p,89.,24.)*.10;
  o=vec4(L,R,G,M); }`;

// ---------------------------------------------------------------- colour, material and detailed height
export const DETAIL = `${K}
uniform sampler2D uS0,uS1,uS2,uPal,uTile; uniform float uS,uTq,uOn; uniform vec2 uOrg;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; // height | colour, cover | rough spec coat sss
vec3 A; vec4 M; float H;${TEXTURED}
void one(float slot,vec2 P,vec4 pc,float wet){ int i=int(slot*255.+.5); vec4 a=texelFetch(uPal,ivec2(i,0),0),b=texelFetch(uPal,ivec2(i,1),0),m=texelFetch(uPal,ivec2(i,2),0),d=texelFetch(uPal,ivec2(i,3),0);
  vec3 col=mix(a.rgb,pc.rgb/max(pc.a,.01),pc.a); float ds=b.a; vec4 n=vec4(0.);
#ifdef TEX
  col=paper(i,P,col); B*=1.-.55*wet*.9;
#endif
  if(uOn>.5&&dot(d,vec4(1.))>0.){ vec2 u=P/(${TILE}.*ds); float l=log2(uTq/(ds*uS)); n=textureLod(uTile,u,l);
    vec3 to=a.a>.5?b.rgb:col*mix(vec3(1.),vec3(.96,.9,.98)*MOTTLE_DARK,.9); float k=smoothstep(-.12,.55,n.a); col=mix(col,to,k*d.w); if(a.a<.5)col+=col*(1.-col)*smoothstep(.05,-.6,n.a)*d.w*.5;
    col*=1.+n.b*d.z*SPECKLE; col*=1.+n.r*d.x*.05; }
  A=col; M=m; H=(n.r*d.x*LUMP*ds+n.g*d.y*PRINT*ds)+n.b*d.z*GRAIN*min(ds,1.5);
  M.x=clamp(M.x+n.g*d.y*.05,min(M.x,0.),1.); wet*=.9; M.x=mix(M.x,min(M.x,.12),wet); M.y=mix(M.y,max(M.y,.7),wet); M.z=mix(M.z,max(M.z,.9),wet); H*=1.-.55*wet; }
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); vec4 s=texelFetch(uS0,i,0); o0=vec4(s.x); o1=vec4(0.); o2=vec4(0.);
#ifdef TEX
  o3=vec4(0.);
#endif
  if(s.y<=0.)return;
  vec4 g=texelFetch(uS1,i,0),c=texelFetch(uS2,i,0); vec2 P=gl_FragCoord.xy/uS+uOrg;
  one(g.r,P,c,g.a); vec3 a=A; vec4 m=M; float h=H;
#ifdef TEX
  o3.rg=B;
#endif
  if(g.b>.003){ one(g.g,P,c,g.a); a=mix(a,A,g.b); m=mix(m,M,g.b); h=mix(h,H,g.b);
#ifdef TEX
    o3.rg=mix(o3.rg,B,g.b);
#endif
  }
  o0=vec4(s.x+h*smoothstep(0.,7.,s.x)*s.y); o1=vec4(clamp(a,0.,1.),s.y); o2=m; }`;
export const NORMAL = `${K}
#ifdef TEX
uniform sampler2D uBp;
#endif
uniform sampler2D uH; uniform float uS,uDepth; uniform vec2 uOrg,uDoc; out vec4 o; // normal, hollowness (positive in creases)
float c; float h(ivec2 i){ float v=texelFetch(uH,clamp(i,ivec2(0),textureSize(uH,0)-1),0).r; return v==0.?c:v; } // where there is no clay the surface is taken to go on: its rim is cut, not bent down
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); c=texelFetch(uH,i,0).r; float l=h(i-ivec2(1,0)),r=h(i+ivec2(1,0)),u=h(i-ivec2(0,1)),d=h(i+ivec2(0,1)),e=h(i+ivec2(1,1)),f=h(i-ivec2(1,1)),q=h(i+ivec2(1,-1)),t=h(i+ivec2(-1,1));
  vec2 g=(vec2(r-l,d-u)*.28+vec2(e-f+q-t,e-f-q+t)*.11)*uS*uDepth;
  float st=length(g); if(st>CLIFF_LO){ // a cliff (one piece standing on another, a cut): on a slanted edge the 3 x 3 slope differs from texel to texel along the staircase,
    // and a tight highlight then lit every other one, a dotted line (seen on the user's shoe, 2026-12-27). There the slope is taken from 5 x 5 texels instead
    vec2 w=vec2(0.); const float sm[5]=float[5](1.,4.,6.,4.,1.),dv[5]=float[5](-1.,-2.,0.,2.,1.);
    for(int y=0;y<5;y++)for(int x=0;x<5;x++){ float v=h(i+ivec2(x-2,y-2)); w+=v*vec2(dv[x]*sm[y],sm[x]*dv[y]); }
    g=mix(g,w*(uS*uDepth/128.),smoothstep(CLIFF_LO,CLIFF_HI,st)); }
  g/=1.+length(g)*SLOPE_EASE; o=vec4(normalize(vec3(-g,1.)),clamp((l+r+u+d-4.*c)*uS*.5,-2.,2.));
#ifdef TEX
  vec2 b=texelFetch(uBp,i,0).rg; if(b.x!=0.||b.y!=0.){ b/=1.+dot(b,b)*BUMP_EASE; vec3 t=o.xyz+vec3(0.,0.,1.),v=normalize(vec3(-b,1.)); t=t*(dot(t,v)/t.z)-v; o.xyz=normalize(vec3(t.xy,max(t.z,BUMP_WALL))); } // the picture's normal turned as the surface under it is; never away from the viewer
#endif
}`;

/** For see-through clay, per pixel. o0: rgb what gets through (tinted; 0 = solid), a its level. o1: xy how far from here what is seen through it lies (document px), z how much of the body's own
 *  colour shows, w how clear it is below. o2, for shadows: rgb what gets through everything here down to the canvas or to solid clay, a the height of that solid clay. */
export const GLASS = `${K}${LIN}${THROUGH}${PACK}
uniform sampler2D uS0,uS1,uA,uNm,uE,uPal,uG0,uK1,uK2; uniform float uDepth,uBend; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); vec4 s=texelFetch(uS0,i,0),g=texelFetch(uS1,i,0),a=texelFetch(uA,i,0),E=E4(texelFetch(uE,i,0)); vec2 v=unpack(E.a); E.a=v.x; o0=vec4(0.); o1=vec4(0.,0.,1.,0.); o2=vec4(1.,1.,1.,0.); if(s.y<=0.)return; o2=vec4(0.,0.,0.,s.x);
  vec4 k=texelFetch(uPal,ivec2(int(g.r*255.+.5),4),0),q=g.b>.003?texelFetch(uPal,ivec2(int(g.g*255.+.5),4),0):k; if(k.x<=0.&&q.x<=0.)return;
  float t=mix(gone(k,E.a),gone(q,E.a),g.b); vec4 m=q.x>0.&&(k.x<=0.||g.b>.5)?q:k; o0=vec4(t*tint(lin(a.rgb),E.a)*E.rgb,m.w); o1.z=1.-t*v.y; // what buried pieces keep back shows as body colour
  vec4 u; if(m.w<1.5){ u=texelFetch(uG0,i,0); u=vec4(vec3(1.-u.y),u.x); } else u=m.w<2.5?texelFetch(uK1,i,0):texelFetch(uK2,i,0);
  o1.w=max(u.r,max(u.g,u.b)); o2=vec4(o0.rgb*u.rgb,mix(s.x,u.a,m.x>0.&&(k.x<=0.||q.x<=0.)?(k.x>0.?1.-g.b:g.b):1.));
  if(m.z>1.){ vec3 r=refract(vec3(0.,0.,-1.),normalize(texelFetch(uNm,i,0).xyz),1./m.z); vec2 d=r.xy/max(-r.z,.1)*E.a*uDepth*BEND; o1.xy=d*min(1.,uBend/max(length(d),1e-3)); } }`; // a light ray straight down, bent at the surface, as far as the flat back of the piece

// ---------------------------------------------------------------- occlusion and shadows (both read uM: the smooth height with mip levels)
export const AO = `${K}
uniform sampler2D uM; uniform float uS,uDepth; uniform vec2 uOrg,uDoc; out vec4 o;
#ifdef CLEAR
uniform sampler2D uK; float high(vec2 u,float l,float need){ float m=textureLod(uM,u,l).r; if(m<=need)return m; vec4 k=textureLod(uK,u,l); return mix(m,k.a,max(k.r,max(k.g,k.b))); } // clear clay hides no sky. need: lower than this it does not matter
#else
#define high(u,l,n) textureLod(uM,u,l).r
#endif
void main(){ vec2 sz=vec2(textureSize(uM,0)),uv=gl_FragCoord.xy/sz,e=uS/sz; float h=tx(uM,uv).r;
  vec2 G=vec2(tx(uM,uv+vec2(e.x*1.5,0.)).r-tx(uM,uv-vec2(e.x*1.5,0.)).r,tx(uM,uv+vec2(0.,e.y*1.5)).r-tx(uM,uv-vec2(0.,e.y*1.5)).r)/3.; float a=0.;
  for(int i=0;i<8;i++){ float t=(float(i)+.5)*.7854; vec2 d=vec2(cos(t),sin(t)); float b=clamp(dot(G,d),-1.2,1.2)*.6,m=0.;
    for(int j=0;j<3;j++){ float r=j==0?3.:j==1?AO_REACH*.38:AO_REACH; float s=(high(uv+d*r*e,max(0.,log2(r*uS*.55)),h+r*(max(b,0.)+m/(uDepth*(j==2?.8:1.))))-h)/r-max(b,0.); m=max(m,s*uDepth*(j==2?.8:1.)); }
    a+=m/sqrt(1.+m*m); }
  o=vec4(1.-clamp(a*.125*1.25,0.,1.)); }`;
export const SHADOW = `
#ifdef CLEAR
${K}uniform sampler2D uK,uFarK; // see GLASS, o2. Result: rgb the light that arrives, tinted by the clear clay it came through; a the same with solid clay only
#endif
uniform sampler2D uM,uMax,uFar; uniform float uFarS; // uFar: heights of the whole canvas at uFarS texels per px, for what is further away than NEAR (0 = none: this picture is the whole canvas). Always by distance, never by where a piece ends, so that pieces fit together
const float NEAR=60.;
 uniform float uS,uDepth; uniform vec2 uOrg,uDoc; uniform vec4 uL; uniform float uW; uniform int uSun; out vec4 o;
// uL: position (or direction, for a sun), uW: size of the light (or its angle, for a sun)
float n(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ vec2 sz=vec2(textureSize(uM,0)),P=gl_FragCoord.xy/uS+uOrg; float h=tx(uM,gl_FragCoord.xy/sz).r*uDepth; vec3 v=uSun==1?uL.xyz:vec3(uL.xy-P,uL.z-h);
  float D=length(v.xy),w=uSun==1?uW:uW/length(v),top=texelFetch(uMax,ivec2(0),0).r*uDepth; o=vec4(1.); if(D<1e-4)return;
  vec2 d=v.xy/D; float sl=v.z/D,T=sl>1e-3?(top-h)/sl+2.:4000.; if(uSun==0)T=min(T,D); T=min(T,1600.); if(T<1.||top-h<.3)return;

#ifdef CLEAR
  vec3 vis=vec3(1.); float vo=1.,
#else
  float vis=1.,
#endif
  j=n(floor(P*uS)+.5)-.5; w=max(w,.03); float el=atan(sl);
  for(int i=0;i<28;i++){ float a=(float(i)+1.+j*.8)/28.,t=T*a*a+.8,st=T*a*2./28.; vec2 q=(P+d*t); if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,uDoc)))break;
    float wd=max(st,t*w*.5)*.7; vec2 e=(q-uOrg)*uS/sz; bool far=uFarS>0.&&(t>NEAR||min(e.x,e.y)<0.||max(e.x,e.y)>1.);
    float b=(far?textureLod(uFar,q*uFarS/vec2(textureSize(uFar,0)),max(0.,log2(wd*uFarS))).r:textureLod(uM,e,max(0.,log2(wd*uS))).r)*uDepth,up=b-h;
#ifdef CLEAR
    float oc=smoothstep(-w*.5,w*.5,atan(up/t)-el)*clamp(up*2.-.2,0.,1.); if(oc<=0.)continue; // nothing in the way, clear or not
    vec4 k=far?textureLod(uFarK,q*uFarS/vec2(textureSize(uFarK,0)),max(0.,log2(wd*uFarS))):textureLod(uK,e,max(0.,log2(wd*uS))); float us=k.a*uDepth-h;
    vis=min(vis,1.-oc*(1.-CLEAR_SHADE*k.rgb)); vo=min(vo,1.-smoothstep(-w*.5,w*.5,atan(us/t)-el)*clamp(us*2.-.2,0.,1.)); if(vo<.004)break; }
  o=vec4(min(vis,vec3(vo)),vo); }
#else
    vis=min(vis,1.-smoothstep(-w*.5,w*.5,atan(up/t)-el)*clamp(up*2.-.2,0.,1.)); if(vis<.004)break; }
  o=vec4(vis); }
#endif`;

// ---------------------------------------------------------------- light
// MORE is defined when the document has a light with a range, a beam, its own highlight size, or a place behind the clay (see `more` in stage.js). Without
// it the shader is the one from before those existed, to the last bit, and costs the same.
const LIGHTS = `
uniform vec4 uLp[${MAXL}],uLc[${MAXL}]; uniform int uLn,uLm; // position, 1 = sun | colour x power, size (px, or angle for a sun). 0 .. uLn-1 stand before the clay, uLn .. uLm-1 behind it
uniform vec4 uLs[${MAXL}]; uniform vec3 uLq[${MAXL}]; // spot: axis of the beam, half its angle (0 = not a spot) | 1 / range (0 = natural falloff only), highlight (-1 = follows the size), soft share of a spot's angle
uniform sampler2D uV0,uV1,uV2; uniform vec4 uAmb; uniform float uShadow,uGround,uAo,uDepth;
#ifdef CLEAR
#define VT vec3
precision highp sampler2DArray; uniform sampler2DArray uVa; VT V[${MAXL}]; float Vo[${MAXL}]; // what arrives of each light: tinted by clear clay, and with solid clay only
void sight(vec2 uv){ vec2 e=.8/vec2(textureSize(uVa,0).xy); for(int j=0;j<uLn;j++){ float z=float(j);
  vec4 s=.25*(texture(uVa,vec3(uv+vec2(e.x,e.y*.4),z))+texture(uVa,vec3(uv+vec2(-e.x*.4,e.y),z))+texture(uVa,vec3(uv-vec2(e.x,e.y*.4),z))+texture(uVa,vec3(uv+vec2(e.x*.4,-e.y),z))); V[j]=s.rgb; Vo[j]=s.a; } }
#else
#define VT float
#define Vo V
VT V[${MAXL}];
vec4 four(sampler2D s,vec2 uv){ vec2 e=.8/vec2(textureSize(s,0)); return .25*(tx(s,uv+vec2(e.x,e.y*.4))+tx(s,uv+vec2(-e.x*.4,e.y))+tx(s,uv-vec2(e.x,e.y*.4))+tx(s,uv+vec2(e.x*.4,-e.y))); }
void sight(vec2 uv){ vec4 a=four(uV0,uv),b=uLn>4?four(uV1,uv):vec4(1.),c=uLn>8?four(uV2,uv):vec4(1.); for(int i=0;i<4;i++){ V[i]=a[i]; V[i+4]=b[i]; V[i+8]=c[i]; } }
#endif
// what is left of a light at distance d (v: from the surface to it): the reach fades with no slope left at its end, not even in the finished picture, so that no ring shows; the beam's edge is never sharper than a texel
float limit(int j,vec3 v,float d){ float k=1.,A=uLs[j].w; if(uLq[j].x>0.){ float x=min(d*uLq[j].x,1.); x*=x; x=1.-x*x; k=x*x*x; }
  if(A>0.){ float a=atan(length(cross(v,uLs[j].xyz)),-dot(v,uLs[j].xyz)),e=min(1.5/(uS*max(d,1.)),A),w=max(A*uLq[j].z,e); k*=smoothstep(0.,1.,(A-a)/w); } return k; }
vec3 toward(int j,vec2 P,float h,out vec3 I,out float ang){ if(uLp[j].w>.5){ I=uLc[j].rgb*GAIN; ang=uLc[j].a; return uLp[j].xyz; }
  vec3 v=vec3(uLp[j].xy-P,uLp[j].z-h); float q=dot(v,v),d=sqrt(q); I=uLc[j].rgb*GAIN*1.5/(1.+q/(REACH*REACH)); ang=uLc[j].a/d;
#ifdef MORE
  if(uLq[j].x>0.||uLs[j].w>0.)I*=limit(j,v,d);
#endif
  return v/max(d,1.); }
// What a light behind the canvas sends through clay of thickness h and colour al (linear) at P. It reaches the back of the clay at height 0, spread by its slant there, and
// is eaten on the way: thin clay glows pale and bright, thick clay dim and deep in colour.
vec3 behind(int j,vec2 P,float h,vec3 al){ vec3 I; float w,t=max(h,0.)/BACK_THIN; vec3 L=toward(j,P,0.,I,w),hue=al/max(max(al.r,max(al.g,al.b)),.02); return I*max(-L.z,0.)*exp(-t)*pow(max(hue,vec3(.004)),vec3(.45+BACK_TINT*t)); }
`;
export const BOUNCE_FS = `${K}${LIN}
#ifdef CLEAR
uniform sampler2D uT,uR,uBu; // uBu: this picture for what lies under
#endif
uniform sampler2D uA,uNm,uH,uBg,uAoT; uniform vec2 uSz,uOrg; uniform float uS; uniform int uBgLit; out vec4 o; ${LIGHTS}
void main(){ vec2 uv=gl_FragCoord.xy/uSz,P=uv*vec2(textureSize(uA,0))/uS+uOrg; vec4 a=tx(uA,uv); vec3 N=normalize(tx(uNm,uv).xyz); float h=texelFetch(uH,ivec2(uv*vec2(textureSize(uH,0))),0).r*uDepth; sight(uv);
  vec3 bg=lin(tx(uBg,uv).rgb),d=uAmb.rgb*.6,g=d; for(int j=0;j<uLn;j++){ vec3 I; float w; vec3 L=toward(j,P,h,I,w); VT v=mix(VT(1.),V[j],uShadow); d+=I*max(dot(N,L),0.)*v; g+=I*max(L.z,0.)*mix(VT(1.),V[j],uGround); }
#ifdef CLEAR
  o=vec4(mix(uBgLit==1?bg*g:vec3(0.),lin(a.rgb)*d*tx(uR,uv).z+tx(uT,uv).rgb*tx(uBu,uv).rgb,a.a),1.); return;
#endif
  o=vec4(mix(uBgLit==1?bg*g:vec3(0.),lin(a.rgb)*d,a.a),1.); }`;
export const LIGHT = `${K}${LIN}
uniform sampler2D uA,uMt,uNm,uH,uBg,uAoT,uB; uniform vec4 uBm; uniform vec2 uOrg; // uBm: document origin and 1 / size of the bounce picture
 uniform float uS,uExp,uBounce,uGrain; uniform int uBgMode,uBgLit; // 0 = none, 1 = picture or colour.
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; ${LIGHTS}
vec3 tone(vec3 c){ c*=uExp*EXPOSURE; c=c*(2.2*c+.05)/(c*(2.0*c+.66)+.10); return pow(clamp(c,0.,1.),vec3(.4545)); }
float lum(vec3 c){ return dot(c,vec3(.3,.55,.15)); }
// CLEAR: this stage has see-through clay. uU: the finished pictures under it (premultiplied, as shown, with their background), uZ: how much of the light arrives in them, how much of them is clay.
// UNDER: this picture is only seen through something: clay and background in one, and o1 is what uZ needs.
#if defined(CLEAR)||defined(UNDER)
#define LOSS 1
#endif
float unt(float y){ y=pow(y,2.2); float a=2.2-2.*y,b=.05-.66*y; return (-b+sqrt(b*b+.4*a*y))/(2.*a); } vec3 untone(vec3 c){ return vec3(unt(c.r),unt(c.g),unt(c.b))/(uExp*EXPOSURE); } // back to light
#ifdef CLEAR
uniform sampler2D uT,uR,uU0,uU1,uU2,uZ0,uZ1,uZ2; uniform vec2 uDoc;
#endif
float lobe(float nh,float a){ a*=a; float d=nh*nh*(a-1.)+1.; d=a/d; return d*d; } // GGX, peak 1
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); vec2 uv=gl_FragCoord.xy/vec2(textureSize(uA,0)),P=gl_FragCoord.xy/uS+uOrg,ub=(P-uBm.xy)*uBm.zw; vec4 a=texelFetch(uA,i,0); sight(uv);
  float ao=mix(1.,texelFetch(uAoT,i,0).r,uAo); o0=vec4(0.); o1=vec4(0.); float gr=(h12(floor(P*uS)+.5)+h12(floor(P*uS)+91.)-1.)*uGrain*.16;
#ifdef LOSS
  vec2 lost=vec2(0.),cl=vec2(1.,0.); // share of the light that solid clay takes away, from the background and from the surface here | for uZ
#endif
  { // the background, a matte sheet at height 0. Also under the clay, or the edges would be mixed with nothing when the picture is scaled
    vec3 I0=uAmb.rgb,I1=uAmb.rgb*mix(1.,ao,min(uGround*1.4,1.)); for(int j=0;j<uLn;j++){ vec3 I; float w; vec3 L=toward(j,P,0.,I,w); I*=max(L.z,0.); I0+=I; I1+=I*mix(VT(1.),V[j],uGround);
#ifdef LOSS
      lost.x+=lum(I)*(1.-Vo[j]);
#endif
    }
#ifdef LOSS
    lost.x/=max(lum(I0),1e-4);
#endif
    vec3 b=textureLod(uB,ub,3.5).rgb*(1.-ao)*uBounce*BOUNCE;
    if(uBgMode==0){
#ifdef MORE
      float r=clamp((lum(I1)+.02)/(lum(I0)+.02),0.,1.); // where a light ends there may be next to nothing to take away: no shadow then
#else
      float r=clamp(lum(I1)/max(lum(I0),1e-4),0.,1.);
#endif
#ifdef CLEAR
      vec3 rc=pow(clamp((I1+.02)/(I0+.02),0.,1.),vec3(.4545)); r=min(rc.r,min(rc.g,rc.b)); o1=vec4((rc-r)*VEIL,1.-r); } // the tint of a clear thing's shadow, as well as one alpha can say it
#else
      o1=vec4(0.,0.,0.,1.-pow(r,.4545)); }
#endif
    else { vec3 c=tx(uBg,uv).rgb; if(uBgLit==1)c=tone(lin(c)*(I1+b)); o1=vec4(clamp(c+gr,0.,1.),1.); } }
  if(a.a>0.){ vec4 m=texelFetch(uMt,i,0),n=texelFetch(uNm,i,0); vec3 N=n.xyz,al=lin(a.rgb); float h=texelFetch(uH,i,0).r*uDepth,shp=clamp(1.+.72*min(m.x,0.),.28,1.),rough=max(m.x,0.),sss=m.w,nv=N.z; // shp: rough below 0 (2026-12-27, "i want negative roughness - my highlights are still too soft") narrows every highlight, also what the bend of the surface and the size of the light add to it: -1 leaves 28 % of the width (at 8 % a highlight on a gently curved piece was thinner than a pixel and all but gone)
    float cre=clamp(n.w,-1.,1.)*.10,occ=ao*(1.-max(cre,0.)); vec3 d=vec3(0.),sp=vec3(0.),ct=vec3(0.),gl=vec3(0.); vec3 V3=vec3(0.,0.,1.);
#ifdef LOSS
    float all=lum(uAmb.rgb);
#endif
    float kv=min(abs(n.w)*.35,1.)*shp,ra=(.03+rough*rough*.75)*shp,rv=sqrt(ra*ra+kv*kv*.3),ca=(COAT_ROUGH*COAT_ROUGH+.02)*shp,cv=sqrt(ca*ca+kv*kv*.3),pk=mix(SPEC_SHARP,SPEC_CHALK,pow(rough,.32))/sqrt(shp),wr=sss*WRAP,chalk=smoothstep(.75,1.,rough),thin=exp(-max(h,0.)/THIN),edge=pow(1.-nv,1.5);
    for(int j=0;j<uLn;j++){ vec3 I; float w; vec3 L=toward(j,P,h,I,w); VT v=mix(VT(1.),V[j],uShadow); float nl=dot(N,L),q=(nl+wr)/(1.+wr); q=max(q,0.); q=mix(q,q*q*(1.5-.5*q)+.0,sss*.35); q=mix(q,sqrt(max(nl,0.))*.86,chalk*.45);
      d+=I*q*mix(v,VT(1.),sss*.12); vec3 Hh=normalize(L+V3); float nh=max(dot(N,Hh),0.),fr=pow(1.-max(dot(V3,Hh),0.),5.); VT on=smoothstep(-.02,.12,nl)*v;
#ifdef LOSS
      { float e=lum(I)*max(L.z,0.); lost.y+=e*(1.-Vo[j]); all+=e; }
#endif
#ifdef MORE
      if(uLq[j].y>=0.){ float s=uLq[j].y*sqrt(uLq[j].y)*shp,ws=s*SHEEN,wc=s*SHEEN_COAT; // the light has its own highlight size: apart from the softness of its shadows, and spread out it is dimmer
        sp+=I*on*lobe(nh,clamp(rv+ws,0.,1.))*(1.+fr*3.)*pk*ra/rv*pow(rv/(rv+ws),SHEEN_DIM); if(m.z>0.)ct+=I*on*lobe(nh,clamp(cv+wc,0.,1.))*(.8+fr*4.)*ca/cv*pow(cv/(cv+wc),SHEEN_DIM); } else
#endif
      { sp+=I*on*lobe(nh,clamp(rv+w*.35*shp,0.,1.))*(1.+fr*3.)*pk*ra/rv; if(m.z>0.)ct+=I*on*lobe(nh,clamp(cv+w*.10*shp,0.,1.))*(.8+fr*4.)*ca/cv; }
      gl+=I*(thin*.22+edge*.45*max(dot(N,L)+.55,0.))*mix(v,VT(1.),.35); }
#ifdef LOSS
    lost.y/=max(all,1e-4);
#endif
    vec3 amb=uAmb.rgb*AMBIENT*(1.+LIFT*(-N.y)-.12*(1.-nv)),bn=textureLod(uB,ub+N.xy*18.*uBm.zw,2.6).rgb*(1.-nv)*.6+textureLod(uB,ub,4.).rgb*(1.-ao)*.7;
    vec3 mo=mix(vec3(occ),pow(vec3(max(occ,.001)),1.-.45*al/(max(al.r,max(al.g,al.b))+.02)),.8); // light in a corner bounces off the clay itself and takes its colour
    vec3 c=al*(d*mix(1.,occ,.45)+amb*mo+bn*uBounce*BOUNCE);
    float mx=max(al.r,max(al.g,al.b)); c+=sqrt(al/max(mx,.02))*al*gl*sss*GLOW;
#ifdef MORE
    if(sss>0.)for(int j=uLn;j<uLm;j++)c+=behind(j,P,h,al)*sss*max(2.-sss,1.)*BACK;
#endif
#ifdef CLEAR
    vec4 T=texelFetch(uT,i,0),R=texelFetch(uR,i,0); c*=R.z; // the clearer, the less of its own colour; highlights, coat and reflections stay
#ifdef MORE
    if(R.w>0.)for(int j=uLn;j<uLm;j++){ vec3 I; float w; vec3 L=toward(j,P,0.,I,w); c+=I*max(-L.z,0.)*T.rgb*R.w*CLEAR_BACK; }
#endif
#endif
    float wall=smoothstep(WALL_LO,WALL_HI,nv); // a sheer wall one texel wide (one piece standing on another) is seen edge-on: no highlight on it, or its staircase glints as a dotted line
    c+=sp*wall*m.y*mix(vec3(1.),al/max(mx,.05),.15*rough)*mix(1.,occ,.6);
    if(m.z>0.){ float F=.05+.95*pow(1.-nv,4.); vec3 R=reflect(-V3,N); float sky=smoothstep(-.6,.9,-R.y)*.75+.25; sky*=.35+.65*smoothstep(-.3,.9,R.z); // clear coat: sharp highlight and a dim room
      vec3 room=vec3(0.); for(int j=0;j<uLn;j++){ vec3 I; float w; vec3 L=toward(j,P,h,I,w); room+=I; } room=room*.35+uAmb.rgb; c*=1.-.5*F*m.z;
#ifdef CLEAR
      T.rgb*=1.-.5*F*m.z;
#endif
      c+=m.z*(ct*wall*COAT*.5+room*sky*F*COAT_SKY)*mix(1.,occ,.7); }
    o0=vec4(clamp(tone(c)+gr,0.,1.)*a.a,a.a);
#ifdef LOSS
    cl=vec2(1.-uShadow*lost.y,1.);
#endif
#ifdef CLEAR
    if(max(T.r,max(T.g,T.b))>.0005){ vec2 z=vec2(textureSize(uA,0)),e=.5/z,q=clamp((clamp(P+R.xy,vec2(0.),max(uDoc,P))-uOrg)*uS/z,e,1.-e); if(R.x==0.&&R.y==0.)q=uv; int l=int(T.a+.5); vec4 U=l<2?tx(uU0,q):l<3?tx(uU1,q):tx(uU2,q); vec2 Z=(l<2?tx(uZ0,q):l<3?tx(uZ1,q):tx(uZ2,q)).rg;
      // what stands above the clear piece takes light from what lies under it too, unless that is in shadow already
      float sh=1.-mix(uGround,uShadow,Z.y)*lost.y; T.rgb*=min(1.,(sh+.02)/(Z.x+.02)); cl=vec2(min(sh,Z.x),Z.y);
      vec4 r=vec4(tone(c+T.rgb*untone(clamp(U.rgb/max(U.a,.004),0.,1.))),1.);
      if(U.a<.999){ float k=min(T.r,min(T.g,T.b)); vec3 b=tone(c+(T.rgb-k)*VEIL); r=mix(vec4(b,max(1.-pow(k,.4545),max(b.r,max(b.g,b.b)))),r,U.a); } // over nothing: the clearer, the lower the alpha; the tint and the highlights stay as a veil of colour
      o0=vec4(clamp(r.rgb+gr*r.a,0.,1.),r.a)*a.a; }
#endif
  }
#ifdef UNDER
  o0+=o1*(1.-o0.a); o1=vec4(mix(vec2(1.-uGround*lost.x,0.),cl,a.a),0.,1.);
#endif
}`;

// ---------------------------------------------------------------- distance to the nearest clay edge, from the finished cover
const NEARP = `vec2 dec(ivec4 t){ return vec2(t.xy)/8.; }`;
export const EDGE_SEED = `uniform sampler2D uT; out ivec4 o; float c(ivec2 i){ return texelFetch(uT,clamp(i,ivec2(0),textureSize(uT,0)-1),0).g-.5; }
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); float m=c(i),l=c(i-ivec2(1,0)),r=c(i+ivec2(1,0)),u=c(i-ivec2(0,1)),d=c(i+ivec2(0,1)); o=ivec4(-32768); bool s=m>0.;
  if(s!=(l>0.)||s!=(r>0.)||s!=(u>0.)||s!=(d>0.)){ vec2 g=vec2(r-l,d-u)*.5; float n=length(g); vec2 k=n>.01?-g/n*clamp(m/max(n,.5),-.75,.75):vec2(0.); o=ivec4(floor((gl_FragCoord.xy+k)*4.+.5),0,0); } }`;
export const EDGE_FLOOD = `uniform isampler2D uT; uniform int uJ; out ivec4 o;
void main(){ ivec2 i=ivec2(gl_FragCoord.xy),m=textureSize(uT,0)-1; float b=1e12; o=ivec4(-32768); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ ivec2 j=i+ivec2(x,y)*uJ; if(j.x<0||j.y<0||j.x>m.x||j.y>m.y)continue;
    ivec4 t=texelFetch(uT,j,0); if(t.x==-32768)continue; vec2 d=vec2(t.xy)*.25-gl_FragCoord.xy; float q=dot(d,d); if(q<b){ b=q; o=t; } } }`;
/** height, signed distance (negative inside) */
export const EDGE_DIST = `uniform isampler2D uT; uniform sampler2D uC,uH; uniform float uS; out vec4 o;
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); ivec4 t=texelFetch(uT,i,0); float c=texelFetch(uC,i,0).g,d=t.x==-32768?64.:min(length(vec2(t.xy)*.25-gl_FragCoord.xy)/uS,64.); o=vec4(c>0.?max(texelFetch(uH,i,0).r,0.):0.,c>.5?-d:d,c,1.); }`;

// ---------------------------------------------------------------- the other view modes: 1 colour, 2 normal, 3 height, 4 material, 5 distance
export const MODES = `uniform sampler2D uA,uMt,uNm,uD; uniform int uMode; uniform float uTop; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(uA,i,0),d=texelFetch(uD,i,0); vec3 c=a.rgb; o1=vec4(.13,.137,.15,1.);
  if(uMode==2)c=texelFetch(uNm,i,0).xyz*.5+.5; if(uMode==3){ c=vec3(clamp(d.r/uTop,0.,1.)); o1=vec4(0.,0.,0.,1.); } if(uMode==4){ vec4 m=texelFetch(uMt,i,0); c=vec3(m.r,m.g,max(m.b,m.a*.6)); }
  if(uMode==5){ float v=d.g,b=.5+.5*cos(v*6.2832/8.); c=mix(v<0.?vec3(1.,.72,.30):vec3(.35,.62,1.),vec3(1.),0.)*(.35+.45*exp(-abs(v)/40.)+.18*b); c=mix(c,vec3(1.),smoothstep(1.6,.6,abs(v))); a.a=0.; o1=vec4(c,1.); }
  o0=vec4(c*a.a,a.a); }`;
/** straight-alpha output for export. uKind 0: clay over background; 1: colour; 2: normal; 3: material */
export const OUT = `uniform sampler2D uA,uB,uC; uniform int uKind; out vec4 o;
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(uA,i,0);
  if(uKind==0){ vec4 b=texelFetch(uB,i,0); float A=a.a+b.a*(1.-a.a); o=vec4(A>0.?(a.rgb+b.rgb*b.a*(1.-a.a))/A:vec3(0.),A); } else if(uKind==2)o=vec4(a.xyz*.5+.5,texelFetch(uC,i,0).a); else o=a; }`;

// ---------------------------------------------------------------- the viewport
export const VIEW = `uniform sampler2D uC,uG,uR,uFc,uFg; uniform vec4 uFr; uniform int uFine; uniform vec2 uOut,uAt,uDoc,uCs; // uCs: document size of the whole cached picture, which is a little larger than the canvas
 uniform float uZ,uDpr,uLod,uRefA; uniform vec4 uRef; uniform int uUnder,uCubic; out vec4 o;
vec4 cub(sampler2D s,vec2 u){ vec2 z=vec2(textureSize(s,0)),p=u*z-.5,f=fract(p),c=floor(p)+.5; vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,q=w2/w; // Catmull-Rom
  vec2 a=(c-1.)/z,b=(c+q)/z,d=(c+2.)/z; vec4 r=tx(s,vec2(b.x,a.y))*w.x*w0.y+tx(s,vec2(a.x,b.y))*w0.x*w.y+tx(s,b)*w.x*w.y+tx(s,vec2(d.x,b.y))*w3.x*w.y+tx(s,vec2(b.x,d.y))*w.x*w3.y;
  r/=w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y; float A=clamp(r.a,0.,1.); return vec4(clamp(r.rgb/max(r.a,.004),0.,1.)*A,A); }
void main(){ vec2 s=vec2(gl_FragCoord.x,uOut.y-gl_FragCoord.y),p=s/uZ+uAt,u=p/uCs; vec3 c=${'vec3(23.,25.,28.)/255.'}; vec2 q=min(p,uDoc-p)*uZ; float in_=min(q.x,q.y);
  if(in_>0.){ vec4 a=uCubic==1?cub(uC,u):textureLod(uC,u,uLod),b=uCubic==1?cub(uG,u):textureLod(uG,u,uLod); if(uFine==1){ vec2 v=(p-uFr.xy)/uFr.zw; if(v.x>=0.&&v.y>=0.&&v.x<=1.&&v.y<=1.){ a=cub(uFc,v); b=cub(uFg,v); } } vec2 k=floor(s/uDpr/8.); c=mix(vec3(.40),vec3(.48),mod(k.x+k.y,2.)); c=c*(1.-b.a)+b.rgb;
    vec4 r=vec4(0.); if(uRefA>0.){ vec2 v=(p-uRef.xy)/uRef.zw; if(v.x>0.&&v.y>0.&&v.x<1.&&v.y<1.)r=texture(uR,v)*uRefA; }
    if(uUnder==1)c=c*(1.-r.a)+r.rgb; c=c*(1.-a.a)+a.rgb; if(uUnder==0)c=c*(1.-r.a)+r.rgb; }
  else if(in_>-uDpr)c=vec3(.29,.31,.34);
  o=vec4(c,1.); }`;
export const BG = `uniform sampler2D uT; uniform vec4 uFit; uniform vec2 uOrg; uniform float uS; uniform vec3 uCol; uniform int uImg; out vec4 o;
void main(){ vec2 p=gl_FragCoord.xy/uS+uOrg; if(uImg==0){ o=vec4(uCol,1.); return; } vec4 t=textureLod(uT,(p-uFit.xy)/uFit.zw,max(0.,log2(float(textureSize(uT,0).x)/(uFit.z*uS)))); o=vec4(t.rgb+uCol*(1.-t.a),1.); }`;
