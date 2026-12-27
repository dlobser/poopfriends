// The levelled bed: what a piece (or a whole layer) with `follow` below 1 lies on instead of the relief under it. CONTRACT.md, "Round 5".
//
// The bed knows what lies under the piece in two ways only, so that no ridge, step or outline that is buried can show in it:
//   H   the heights along the piece's own outline, carried inward like a skin stretched over that rim (Laplace), so that the rim still meets the clay around it;
//   W   a smooth dome over the same outline (Poisson, 0 at the rim), times ONE number: how much higher than that skin the clay under the piece is, taken together.
// It is worked out on a coarse grid that is fixed to the document, by the stage that shows the whole canvas; the pieces of an export and the sharp piece of the viewport
// look it up there (stage.base), so they fit together.
export const BED = {
  CELL: 1.5,     // document px: the finest grid
  MOST: 400,     // cells along the longer side of an item
  MOST_LAYER: 640,
  FIRST: 12,     // cells of the coarsest grid
  STEPS: 24,     // rounds of smoothing on each grid, and
  STEPS_FIRST: 80, // on the coarsest
  LIFT: 0.8,     // share of the height under the piece that the dome makes up
  AREA: 96,      // document px: in a layer, pieces further apart than about this have a dome of their own
};

// average over the cell: x height of the clay below where the piece is not, y how much of the cell the piece covers, z height below where it is
const SEED = `uniform sampler2D uT,uI; uniform vec4 uR; uniform vec3 uG; uniform vec2 uOrg; uniform float uS; uniform int uN,uLayer; out vec4 o;
void main(){ vec3 a=vec3(0.); ivec2 m=textureSize(uT,0)-1; for(int y=0;y<uN;y++)for(int x=0;x<uN;x++){ vec2 P=uG.xy+(gl_FragCoord.xy-.5+(vec2(x,y)+.5)/float(uN))*uG.z; ivec2 i=clamp(ivec2(floor((P-uOrg)*uS)),ivec2(0),m); vec4 s=texelFetch(uT,i,0); float d,b;
    if(uLayer==1){ d=texelFetch(uI,i,0).x; b=s.y>0.?max(s.x,0.):0.; } else { vec2 v=(P-uR.xy)*uR.zw; d=v.x>0.&&v.y>0.&&v.x<1.&&v.y<1.?tx(uI,v).r:-1e3; b=s.x>0.?max(s.y,0.):0.; }
    a+=d>0.?vec3(0.,1.,b):vec3(b,0.,0.); }
  o=vec4(a/float(uN*uN),1.); }`;
const HALF = `uniform sampler2D uT; out vec4 o; void main(){ ivec2 i=ivec2(gl_FragCoord.xy)*2,m=textureSize(uT,0)-1; o=.25*(texelFetch(uT,min(i,m),0)+texelFetch(uT,min(i+ivec2(1,0),m),0)+texelFetch(uT,min(i+ivec2(0,1),m),0)+texelFetch(uT,min(i+1,m),0)); }`;
const AT = `uniform sampler2D uA,uV; vec2 at(ivec2 i){ i=clamp(i,ivec2(0),textureSize(uA,0)-1); vec4 a=texelFetch(uA,i,0); return a.g>.5?texelFetch(uV,i,0).rg:vec2(a.r/(1.-a.g),0.); }
`;
const RELAX = `${AT}uniform float uH; out vec4 o; void main(){ ivec2 i=ivec2(gl_FragCoord.xy); if(texelFetch(uA,i,0).g<=.5){ o=vec4(at(i),0.,1.); return; }
  vec2 e=at(i+ivec2(1,0))+at(i-ivec2(1,0))+at(i+ivec2(0,1))+at(i-ivec2(0,1)),c=at(i+1)+at(i-1)+at(i+ivec2(1,-1))+at(i+ivec2(-1,1)); o=vec4((4.*e+c)/20.+vec2(0.,uH*uH*.3),0.,1.); }`;
const FINER = `${AT}out vec4 o; void main(){ vec2 p=gl_FragCoord.xy*.5-.5,f=fract(p); ivec2 i=ivec2(floor(p)); o=vec4(mix(mix(at(i),at(i+ivec2(1,0)),f.x),mix(at(i+ivec2(0,1)),at(i+1),f.x),f.y),0.,1.); }`;
const FIT = `uniform sampler2D uA,uV; out vec4 o; void main(){ ivec2 i=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(uA,i,0); vec2 v=texelFetch(uV,i,0).rg; o=a.g>.5?vec4((a.b/a.g-v.x)*v.y,v.y*v.y,0.,1.):vec4(0.,0.,0.,1.); }`;
/** Smooth look-up (cubic B-spline) in a picture that can be filtered. */
export const SPLINE = `vec2 spline(sampler2D s,vec2 uv){ vec2 z=vec2(textureSize(s,0)),p=uv*z-.5,i=floor(p),u=p-i,w0=(1.-u)*(1.-u)*(1.-u)/6.,w1=(4.-6.*u*u+3.*u*u*u)/6.,w3=u*u*u/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/z,b=(i+1.5+w3/g1)/z;
  return (tx(s,a).rg*g0.x+tx(s,vec2(b.x,a.y)).rg*g1.x)*g0.y+(tx(s,vec2(a.x,b.y)).rg*g0.x+tx(s,b).rg*g1.x)*g1.y; }
`;
const LAST = `${SPLINE}uniform sampler2D uV,uF; uniform vec2 uK; uniform float uLift; out vec4 o; void main(){ vec2 v=texelFetch(uV,ivec2(gl_FragCoord.xy),0).rg,k=spline(uF,gl_FragCoord.xy*uK); o=vec4(v.x+v.y*uLift*max(k.x,0.)/max(k.y,1e-9),0.,0.,1.); }`;

/** state: the picture of what is below (of an item: the running state of its layer; of a layer: the finished stack under it). map: the item's map, or for a layer its state. box: document rectangle.
 *  Returns { tex, at: [x, y, cell] } or null when there is nothing to do. */
export function makeBed(G, { state, map, rect, box, layer, org, S }) {
  const W = box[2] - box[0], H = box[3] - box[1]; if (!(W > 0) || !(H > 0)) return null;
  const cell = Math.max(BED.CELL, Math.max(W, H) / (layer ? BED.MOST_LAYER : BED.MOST)), temps = [], take = (w, h) => { const t = G.take(w, h, 'state'); temps.push(t); return t; }, P = (n, f) => G.program('bed' + n, f), half = v => Math.ceil(v / 2);
  const A = [take(Math.max(1, Math.ceil(W / cell)), Math.max(1, Math.ceil(H / cell)))];
  G.pass(P('Seed', SEED), [A[0]], { uT: state, uI: map, uR: rect || [0, 0, 1, 1], uG: [box[0], box[1], cell], uOrg: org, uS: S, uN: Math.min(8, Math.max(1, Math.ceil(cell * S))), uLayer: layer ? 1 : 0 });
  while (Math.max(A[A.length - 1].w, A[A.length - 1].h) > BED.FIRST) { const a = A[A.length - 1], b = take(half(a.w), half(a.h)); G.pass(P('Half', HALF), [b], { uT: a }); A.push(b); }
  let v = null; const relax = P('Relax', RELAX), size = Math.max(A[0].w, A[0].h);
  for (let l = A.length - 1; l >= 0; l--) {
    const a = A[l]; let x = take(a.w, a.h), y = take(a.w, a.h); if (v) G.pass(P('Finer', FINER), [x], { uA: A[l + 1], uV: v }); else G.clear([x]);
    for (let i = v ? BED.STEPS : BED.STEPS_FIRST; i > 0; i--) { G.pass(relax, [y], { uA: a, uV: x, uH: 2 ** l / size }); [x, y] = [y, x]; } v = x;
  }
  let f = take(v.w, v.h), c = cell; G.pass(P('Fit', FIT), [f], { uA: A[0], uV: v }); while ((f.w > 1 || f.h > 1) && !(layer && c >= BED.AREA)) { const b = take(half(f.w), half(f.h)); G.pass(P('Half', HALF), [b], { uT: f }); f = b; c *= 2; }
  const F = G.take(f.w, f.h, 'soft2'), tex = G.take(v.w, v.h, 'soft2'); G.pass(G.program('bedCopy', 'uniform sampler2D uT; out vec4 o; void main(){ o=texelFetch(uT,ivec2(gl_FragCoord.xy),0); }'), [F], { uT: f });
  G.pass(P('Last', LAST), [tex], { uV: v, uF: F, uK: [cell / c / f.w, cell / c / f.h], uLift: BED.LIFT }); G.give(F); temps.forEach(G.give);
  return { tex, at: [box[0], box[1], cell] };
}
