// One map per item, kept while its geometry does not change: signed distance to its edge (document px, positive inside)
// and its height profile (0..1, stored squared with its sign, which is smooth through the edge; surface.height is applied later). The map lives in a frame that has the item's rotation
// and scale but not its position, so dragging an item costs nothing here.
//
// Outlines and tubes: the polygon edges themselves are jump-flooded (which edge is nearest, at half resolution), then every
// texel measures its exact distance to the nearest candidates, so edges and bevels come out free of steps.
// Paint: blobs are summed as soft kernels. Blobs that are set are only ever added to the sums; wet ones are redrawn.
// Baked paint (core/field.js) is what the sums of set blobs start from; baked.js keeps it on the graphics card.
import { fieldEmpty, fieldBounds, keyTX, keyTY, TILE } from '../core/field.js';
import { createBaked } from './baked.js';

export const MAP = {
  TOL: 0.12,         // flattening tolerance of curves for the picture (document px)
  RIDGE: 0.55,       // how far the crease along the middle of a pillow is melted (part of the distance to the edge)
  RIDGE_BEVEL: 0.3,  // the same for a bevel of a given width
  GRID: 64,          // map sizes are rounded up to this
  MAX_AREA: 5e6,     // texels; bigger items use a coarser map
  BLOB: 1.6,         // reach of a paint blob's kernel, in radii
  THR: 0.3714,       // kernel sum at the paint's edge: exactly the blob's radius for a lone blob, (1 - 1 / BLOB^2)^2
};

const DIST = `
float segd(vec2 p,vec4 s){ vec2 d=s.zw-s.xy,q=p-s.xy; float l=dot(d,d); return length(q-d*(l>0.?clamp(dot(q,d)/l,0.,1.):0.)); }`;

const WIND_VS = `layout(location=0) in vec2 p; uniform vec2 uSize; void main(){ gl_Position=vec4(p/uSize*2.-1.,0.,1.); }`;
const WIND_FS = `out vec4 o; void main(){ o=vec4(gl_FrontFacing?1.:-1.); }`;

// Flooded cells hold a segment (four coordinates x uFx). For a tube's centre line they also hold the radius at both ends, in the upper halves.
const CELL = tube => tube ? `const int NONE=-2147483647-1; ivec4 enc(vec4 s,vec2 r){ ivec4 a=ivec4(floor(s*uFx+.5)); return (a&65535)|(ivec4(floor(r*uFx+.5),0,0)<<16); }
float far(vec2 p,ivec4 t,out float R){ vec4 s=vec4((t<<16)>>16)/uFx; vec2 r=vec2(t.xy>>16)/uFx,d=s.zw-s.xy,q=p-s.xy; float l=dot(d,d),k=l>0.?clamp(dot(q,d)/l,0.,1.):0.; R=mix(r.x,r.y,k); return length(q-d*k)-R; }`
  : `const int NONE=-32768; ivec4 enc(vec4 s,vec2 r){ return ivec4(floor(s*uFx+.5)); }
float far(vec2 p,ivec4 t,out float R){ R=0.; return segd(p,vec4(t)/uFx); }`;
// a small quad around each edge; it writes that edge into the grid cells next to it (the nearest one wins, by depth)
const SEED_VS = `layout(location=0) in vec4 s; layout(location=1) in vec2 r; uniform vec2 uSize; flat out vec4 S; flat out vec2 R;
void main(){ S=s; R=r; vec2 d=s.zw-s.xy; float l=length(d); d=l>1e-5?d/l:vec2(1.,0.); vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);
  vec2 p=mix(s.xy-d*3.,s.zw+d*3.,q.x)+vec2(-d.y,d.x)*(q.y*2.-1.)*3.; gl_Position=vec4(p/uSize*2.-1.,0.,1.); }`;
const SEED_FS = tube => `flat in vec4 S; flat in vec2 R; uniform sampler2D uW; uniform float uFx; uniform int uNZ; out ivec4 o; ${DIST}${CELL(tube)}
float w(vec2 p){ ivec2 i=clamp(ivec2(p),ivec2(0),textureSize(uW,0)-1); return abs(texelFetch(uW,i,0).r); }
void main(){ vec2 p=gl_FragCoord.xy*2.; float d=segd(p,S);
  if(uNZ==1){ vec2 v=S.zw-S.xy,m=(S.xy+S.zw)*.5; float l=length(v); if(l>.01){ vec2 n=vec2(-v.y,v.x)/l*1.5; if(w(m+n)>.5&&w(m-n)>.5)discard; } } // inside a tube that overlaps itself: not an edge
  gl_FragDepth=clamp(d/16.,0.,1.); o=enc(S,R); }`;
const FLOOD_FS = tube => `uniform isampler2D uT; uniform int uJ; uniform float uFx; out ivec4 o; ${DIST}${CELL(tube)}
void main(){ ivec2 i=ivec2(gl_FragCoord.xy),m=textureSize(uT,0)-1; vec2 p=gl_FragCoord.xy*2.; float b=1e9,R; o=ivec4(NONE);
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ ivec2 j=i+ivec2(x,y)*uJ; if(j.x<0||j.y<0||j.x>m.x||j.y>m.y)continue; ivec4 t=texelFetch(uT,j,0); if(t.x==NONE)continue; float d=far(p,t,R); if(d<b){ b=d; o=t; } } }`;
// r distance to the edge; for a tube also g, the height of its round cross-section (px)
const DIST_FS = tube => `uniform isampler2D uT,uC; uniform sampler2D uW; uniform float uFx,uRes; uniform int uEO,uFlat; out vec4 o; ${DIST}
#define far farE
#define enc encE
#define NONE NONE_E
${CELL(false)}
#undef far
#undef enc
#undef NONE
${tube ? CELL(true) : ''}
void main(){ ivec2 i=ivec2(gl_FragCoord.xy),c=ivec2(floor(gl_FragCoord.xy*.5-.5)),m=textureSize(uT,0)-1; vec2 p=gl_FragCoord.xy; float b=1e5,R;
  for(int k=0;k<4;k++){ ivec4 t=texelFetch(uT,clamp(c+ivec2(k&1,k>>1),ivec2(0),m),0); if(t.x!=NONE_E)b=min(b,farE(p,t,R)); }
  float w=abs(texelFetch(uW,i,0).r),d=b/uRes; if(!(uEO==1?mod(floor(w+.5),2.)>.5:w>.5))d=-d; o=vec4(d,0.,0.,1.);
  ${tube ? `float n=1e5,Q=0.; for(int k=0;k<4;k++){ ivec4 t=texelFetch(uC,clamp(c+ivec2(k&1,k>>1),ivec2(0),m),0); if(t.x==NONE)continue; float f=far(p,t,R); if(f<n){ n=f; Q=R; } }
  float e=(n+Q)/uRes; Q/=uRes; if(uFlat==0)Q=min(Q,max(d,0.)+e); o.g=sqrt(max(Q*Q-e*e,0.));` : ''} }`;
// blur whose reach grows with the distance from the edge: melts creases along the middle, never touches the edge. uSoft: a constant reach, which melts the outline
const MELT_FS = `uniform sampler2D uT; uniform vec2 uD; uniform float uK,uSoft,uMax; out vec4 o;
void main(){ vec2 sz=vec2(textureSize(uT,0)),uv=gl_FragCoord.xy/sz; vec4 c=tx(uT,uv); float r=uSoft+uK*clamp(c.r,0.,uMax); if(r<.4){ o=c; return; }
  float s=c.r,w=1.; for(int i=1;i<8;i++){ float x=float(i)/7.,k=exp(-x*x*3.); vec2 e=uD*x*r/sz; s+=k*(tx(uT,uv+e).r+tx(uT,uv-e).r); w+=2.*k; } o=vec4(s/w,c.gba); }`;
const MAX_FS = `uniform sampler2D uT; out vec4 o; void main(){ ivec2 i=ivec2(gl_FragCoord.xy)*4,m=textureSize(uT,0)-1; float b=0.; for(int k=0;k<16;k++)b=max(b,texelFetch(uT,min(i+ivec2(k&3,k>>2),m),0).r); o=vec4(b); }`;
const PROFILE_FS = `uniform sampler2D uT,uM; uniform float uBevel,uRound,uTube; out vec4 o;
void main(){ vec4 c=texelFetch(uT,ivec2(gl_FragCoord.xy),0); float d=max(c.r,0.),M=max(texelFetch(uM,ivec2(0),0).r,.01),B=uBevel<0.?M:min(uBevel,M),u;
  if(B<.02)u=step(-.75,c.r); else { float t=d/B,k=clamp(4./B,.15,.6); k*=min(1.,(M-B)/(k*B)); if(k>.001){ float e=max(k-abs(t-1.),0.)/k; t=min(t,1.)-e*e*k*.25; } t=min(t,1.); // clay has no knife edges: the end of a bevel is rounded over a few px
    float q=sqrt(t*(2.-t)); if(uTube>0.){ float r=min(M,uTube); q=min(c.g/r,1.); t=1.-sqrt(1.-q*q); } u=mix(t,q,uRound); }
  if(c.r<0.&&(B>=.02||c.r<-.75)){ float t=-c.r/max(B,1.); u=-mix(t,sqrt(2.*t),uRound); } // outside: the profile carried on below the ground, so that pieces can melt together smoothly
  o=vec4(c.r,u*abs(u),0.,1.); }`;

// --- paint
const BLOB_VS = `layout(location=0) in vec4 a; layout(location=1) in vec4 c; uniform vec4 uM; uniform vec2 uA,uSize; uniform float uRes,uK,uSoft; out vec2 q; flat out vec4 C; flat out vec2 R;
void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float r=a.z*uK; R=vec2(r/64.,a.w); C=c; vec2 p=vec2(uM.x*a.x-uM.y*a.y,uM.y*a.x+uM.x*a.y);
  gl_Position=vec4(((p+q*(r*${MAP.BLOB}+uSoft)-uA)*uRes)/uSize*2.-1.,0.,1.); }`;
const BLOB_FS = `in vec2 q; flat in vec4 C; flat in vec2 R; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){ float k=1.-dot(q,q); if(k<=0.)discard; k*=k; // colour goes over what is there, the sum of kernels (alpha) just adds up
  o0=vec4(C.rgb*k,k); o1=vec4(k,R.y*k,0.,k); o2=vec4(R.x*k,0.,0.,0.); } // o2: alpha 0, so it is a plain sum`;
// uS*: set blobs, uL*: wet ones
const PAINT_FS = `uniform sampler2D uS0,uS1,uS2,uL0,uL1,uL2; uniform float uRes,uH,uRound,uSoft; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
ivec2 m; float W(ivec2 i){ i=clamp(i,ivec2(0),m); return texelFetch(uS0,i,0).a+texelFetch(uL0,i,0).a; }
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); m=textureSize(uS0,0)-1; float w=W(i); o0=vec4(-1e3,0.,0.,1.); o1=vec4(0.); if(w<=.002)return;
  vec4 l0=texelFetch(uL0,i,0),l1=texelFetch(uL1,i,0),s0=texelFetch(uS0,i,0),s1=texelFetch(uS1,i,0); float A=l1.r;
  vec3 c=l0.rgb+s0.rgb*(1.-A),e=l1.rgb+s1.rgb*(1.-A); float n=max(e.r,1e-3); c/=n; e/=n; float mass=(texelFetch(uS2,i,0).r+texelFetch(uL2,i,0).r)*64.,r=mass/w;
  vec2 g=vec2(W(i+ivec2(1,0))-W(i-ivec2(1,0)),W(i+ivec2(0,1))-W(i-ivec2(0,1)))*.5*uRes; float x=w-${MAP.THR},d=x/max(length(g),.35/max(r,1.));
  d=clamp(x>0.?max(d,x*r*.4):d*${MAP.THR}/w,-300.,60.)-uSoft*.5; // outside, the distance runs off to minus infinity where the kernels end
  // a lone drop is a low dome as high as it is wide; where many blobs lie on each other the paint reaches its full height
  float h=uH*(1.-exp(-mass*.62/max(uH,.5))),t=clamp(d/max(min(r*.95,h*1.6+1.),1.),0.,1.);
  h*=mix(t,sqrt(t*(2.-t)),uRound)/max(uH,.01); o0=vec4(d,h*h,0.,1.); o1=vec4(clamp(c,0.,1.),clamp(e.g,0.,1.)); }`;

const up = (v, g) => Math.max(g, Math.ceil(v / g) * g);

export function createMaps(G, geom) {
  const { gl } = G;
  const P = (n, f, v) => G.program(n, f, v);
  const tri = G.vertices([[2, gl.FLOAT, false, 0]], 8), seg = G.vertices([[4, gl.FLOAT, false, 0], [2, gl.FLOAT, false, 16]], 24, 1);
  const inst = G.vertices([[4, gl.FLOAT, false, 0], [4, gl.UNSIGNED_BYTE, true, 16]], 20, 1);
  const baked = createBaked(G); let serial = 1;

  function flood(segs, n, w, h, fx, wind, nonzero, keep, tube) {
    const jw = w >> 1, jh = h >> 1, fmt = tube ? 'rgba32i' : 'rgba16i', none = tube ? -2147483648 : -32768; let a = keep(jw, jh, fmt), b = keep(jw, jh, fmt);
    G.clear([a], [none, none, none, none]);
    const p = P(tube ? 'seedT' : 'seed', SEED_FS(tube), SEED_VS); G.target([a], { depth: true }); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(p.o); G.uniforms(p, { uSize: [w, h], uFx: fx, uW: wind, uNZ: nonzero ? 1 : 0 }); seg.set(segs); gl.bindVertexArray(seg.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    const f = P(tube ? 'floodT' : 'flood', FLOOD_FS(tube)); let j = 1; while (j * 2 < Math.max(jw, jh)) j *= 2;
    for (; j >= 1; j >>= 1) { G.pass(f, [b], { uT: a, uJ: j, uFx: fx }); [a, b] = [b, a]; }
    return a;
  }

  /** Outline or tube -> map, or null when it covers nothing. scale = texels per document px. */
  function shape(item, scale, pad) {
    const { polys, rule } = geom.itemPolygons(item, Math.min(1, MAP.TOL / item.scale)), a = item.rot * Math.PI / 180, c = Math.cos(a) * item.scale, s = Math.sin(a) * item.scale;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, nt = 0; const list = [];
    for (const q of polys) {
      if (q.length < 6) continue; const o = new Float32Array(q.length); nt += q.length / 2 - 2; list.push(o);
      for (let i = 0; i < q.length; i += 2) { const x = o[i] = q[i] * c - q[i + 1] * s, y = o[i + 1] = q[i] * s + q[i + 1] * c; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (!list.length || !(x1 > x0) || !(y1 > y0)) return null;
    const m = pad + 3 + item.surface.soft * 1.5, near = item.surface.soft * 1.5 + item.surface.fuse * 1.2 + 2, box = [x0 - near, y0 - near, x1 + near, y1 + near]; x0 = Math.floor(x0 - m); y0 = Math.floor(y0 - m); x1 += m; y1 += m;
    let res = Math.min(scale, Math.sqrt(MAP.MAX_AREA / ((x1 - x0) * (y1 - y0))), (Math.min(4032, G.maxTex) - MAP.GRID) / Math.max(x1 - x0, y1 - y0));
    const w = up((x1 - x0) * res, MAP.GRID), h = up((y1 - y0) * res, MAP.GRID), fx = Math.max(w, h) < 2040 ? 16 : 8;
    const temps = [], keep = (tw, th, f) => { const t = G.take(tw, th, f); temps.push(t); return t; };
    // fill: signed winding number, summed triangle fans
    const T = new Float32Array(nt * 6); let k = 0, ns = 0; const nz = rule === 'nonzero', cut = nz ? 6 : 1e9;
    for (const o of list) { for (let i = 0; i < o.length; i += 2) { o[i] = (o[i] - x0) * res; o[i + 1] = (o[i + 1] - y0) * res; }
      for (let i = 2; i < o.length - 2; i += 2) { T[k++] = o[0]; T[k++] = o[1]; T[k++] = o[i]; T[k++] = o[i + 1]; T[k++] = o[i + 2]; T[k++] = o[i + 3]; }
      for (let i = 0, j = o.length - 2; i < o.length; j = i, i += 2) ns += Math.max(1, Math.ceil(Math.hypot(o[i] - o[j], o[i + 1] - o[j + 1]) / cut)); }
    const wind = keep(w, h, 'r16f'); G.clear([wind]);
    const wp = P('wind', WIND_FS, WIND_VS); G.target([wind], { blend: [gl.ONE, gl.ONE, gl.ONE, gl.ONE] }); gl.useProgram(wp.o); G.uniforms(wp, { uSize: [w, h] }); tri.set(T); gl.bindVertexArray(tri.vao); gl.drawArrays(gl.TRIANGLES, 0, nt * 3);
    // nearest edge
    const S = new Float32Array(ns * 6); k = 0;
    for (const o of list) for (let i = 0, j = o.length - 2; i < o.length; j = i, i += 2) {
      const n = Math.max(1, Math.ceil(Math.hypot(o[i] - o[j], o[i + 1] - o[j + 1]) / cut));
      for (let q = 0; q < n; q++) { const u = q / n, v = (q + 1) / n; S[k++] = o[j] + (o[i] - o[j]) * u; S[k++] = o[j + 1] + (o[i + 1] - o[j + 1]) * u; S[k++] = o[j] + (o[i] - o[j]) * v; S[k++] = o[j + 1] + (o[i + 1] - o[j + 1]) * v; k += 2; }
    }
    const edges = flood(S, ns, w, h, fx, wind, nz, keep);
    // tubes: nearest point of the centre line, for a truly round cross-section
    const surf = item.surface, tube = item.type === 'tube' && surf.bevel == null; let centre = null, thick = 0;
    if (tube) {
      const L = [];
      for (const p of item.paths) { const q = geom.samplePath(p, Math.min(1, MAP.TOL / item.scale)), n = q.length; for (let i = 0; i < n - (p.closed ? 0 : 1); i++) { const e = [q[i], q[(i + 1) % n]]; for (const z of e) L.push((z.x * c - z.y * s - x0) * res, (z.x * s + z.y * c - y0) * res); for (const z of e) { const r = z.w * item.width / 2 * item.scale; thick = Math.max(thick, r); L.push(r * res); } } }
      if (L.length) centre = flood(new Float32Array(L), L.length / 6, w, h, fx, wind, false, keep, true);
    }
    let d = keep(w, h, 'map'), e = keep(w, h, 'map');
    G.pass(P(centre ? 'distT' : 'dist', DIST_FS(!!centre)), [d], { uT: edges, uC: centre, uW: wind, uFx: fx, uRes: res, uEO: nz ? 0 : 1, uFlat: item.caps === 'flat' ? 1 : 0 });
    const ridge = (tube ? 0 : surf.bevel == null ? MAP.RIDGE : MAP.RIDGE_BEVEL) * surf.round, soft = surf.soft * 1.3;
    if (ridge > 0.01 || soft > 0.2) { const mp = P('melt', MELT_FS), v = { uK: ridge * res, uSoft: soft * res, uMax: surf.bevel == null ? 1e5 : surf.bevel };
      G.pass(mp, [e], { uT: d, uD: [1, 0], ...v }); G.pass(mp, [d], { uT: e, uD: [0, 1], ...v }); }
    let t = d; const mx = P('max', MAX_FS); while (t.w > 1 || t.h > 1) { const n = keep(Math.ceil(t.w / 4), Math.ceil(t.h / 4), 'map'); G.pass(mx, [n], { uT: t }); t = n; }
    const out = G.take(w, h, 'map');
    G.pass(P('profile', PROFILE_FS), [out], { uT: d, uM: t, uBevel: surf.bevel == null ? -1 : surf.bevel, uRound: surf.round, uTube: thick });
    for (const x of temps) G.give(x);
    return { serial: serial++, tex: out, col: null, box, x0, y0, w: w / res, h: h / res, res, free() { G.give(out); } };
  }

  // ---- paint
  const FIELD = [gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE];
  const packed = (s, i) => s.cr[i] | s.cg[i] << 8 | s.cb[i] << 16;

  /** Update (or start) the map of a paint item. m = the map it had before, or null. */
  function paint(item, set, scale, m) {
    const a = item.rot * Math.PI / 180, c = Math.cos(a) * item.scale, s = Math.sin(a) * item.scale, soft = item.surface.soft, n = set.n, key = [item.rot, item.scale, soft, scale].join();
    const px = set.x, py = set.y, pr = set.r, rk = item.scale, reach = MAP.BLOB * rk;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < n; i++) { const R = pr[i] * reach, x = px[i] * c - py[i] * s, y = px[i] * s + py[i] * c; if (x - R < x0) x0 = x - R; if (x + R > x1) x1 = x + R; if (y - R < y0) y0 = y - R; if (y + R > y1) y1 = y + R; }
    const field = fieldEmpty(set.baked) ? null : set.baked, turned = (b, e) => { const o = [1e9, 1e9, -1e9, -1e9]; for (const x of [b.x0, b.x1]) for (const y of [b.y0, b.y1]) { const X = x * c - y * s, Y = x * s + y * c; o[0] = Math.min(o[0], X - e); o[1] = Math.min(o[1], Y - e); o[2] = Math.max(o[2], X + e); o[3] = Math.max(o[3], Y + e); } return o; };
    if (field && fieldBounds(field)) for (const [key, t] of field.tiles) {   // fieldBounds measures each tile; turned one by one they fit closer than their common box, and a map that need not grow stays as sharp as it was
      if (!t.box) continue; const X = keyTX(key) * TILE, Y = keyTY(key) * TILE, o = turned({ x0: (X + t.box[0]) / field.res, y0: (Y + t.box[1]) / field.res, x1: (X + t.box[2] + 1) / field.res, y1: (Y + t.box[3] + 1) / field.res }, 0);
      x0 = Math.min(x0, o[0]); y0 = Math.min(y0, o[1]); x1 = Math.max(x1, o[2]); y1 = Math.max(y1, o[3]);
    }
    if (!(x1 > x0)) { if (m) m.free(); return null; }
    x0 -= soft + 2; y0 -= soft + 2; x1 += soft + 2; y1 += soft + 2; const tight = [x0, y0, x1, y1];   // what it covers now; the map itself is larger
    if (!m || m.key !== key || x0 < m.x0 || y0 < m.y0 || x1 > m.x0 + m.w || y1 > m.y0 + m.h) {
      const old = m && m.key === key ? m : null; if (old) { x0 = Math.min(x0, old.x0); y0 = Math.min(y0, old.y0); x1 = Math.max(x1, old.x0 + old.w); y1 = Math.max(y1, old.y0 + old.h); }
      const held = m && m.rec; if (held) held.users++; if (m) m.free();   // hold on to the baked paint on the card: the new map most likely wants it too
      const q = 128; x0 = Math.floor(x0 / q) * q; y0 = Math.floor(y0 / q) * q; const W = up(x1 - x0, q), H = up(y1 - y0, q), res = Math.min(scale, Math.sqrt(MAP.MAX_AREA / (W * H)), G.maxTex / Math.max(W, H)), w = Math.round(W * res), h = Math.round(H * res);
      const T = ['rgba16f', 'rgba16f', 'rgba16f', 'rgba16f', 'map', 'rgba8', 'r16f', 'r16f'].map(f => G.take(w, h, f));
      m = { key, serial: 0, x0, y0, w: W, h: H, res, T, tex: T[4], col: T[5], n: 0, bx: new Float32Array(0), by: null, br: null, bc: null, bs: null, live: null, dirty: null, set: null, height: -1, seen: new Map(), fres: 0, frev: 0, gen: 0, rec: null, base: null, free() { for (const t of T) G.give(t); if (m.base) m.base.forEach(G.give); baked.release(m.rec); m.rec = m.base = null; m.freed = true; } };
      m.set3 = [T[0], T[1], T[6]]; m.wet3 = [T[2], T[3], T[7]]; G.clear(m.set3); G.clear(m.wet3); G.clear([T[4]], [-1e3, 0, 0, 1]); G.clear([T[5]]);
      if (held) { if (field && held.want === baked.levelFor(field.res / (rk * res))) m.rec = held; else baked.release(held); }
    }
    const T = m.T, SET = m.set3, WET = m.wet3, box = () => [1e9, 1e9, -1e9, -1e9], add = (b, x, y, r) => { const X = x * c - y * s, Y = x * s + y * c, R = r * reach + soft + 1.5; if (X - R < b[0]) b[0] = X - R; if (Y - R < b[1]) b[1] = Y - R; if (X + R > b[2]) b[2] = X + R; if (Y + R > b[3]) b[3] = Y + R; };
    const texels = b => b[2] < b[0] ? null : [Math.max(0, Math.floor((b[0] - m.x0) * m.res)), Math.max(0, Math.floor((b[1] - m.y0) * m.res)), Math.min(T[0].w, Math.ceil((b[2] - m.x0) * m.res)), Math.min(T[0].h, Math.ceil((b[3] - m.y0) * m.res))];
    if (m.bx.length < n) { const g = k => { const o = new Float32Array(Math.max(1024, n * 1.5 | 0)); if (m[k]) o.set(m[k].subarray(0, m.n)); return o; }; m.bx = g('bx'); m.by = g('by'); m.br = g('br'); const o = new Int32Array(m.bx.length).fill(-1); if (m.bc) o.set(m.bc.subarray(0, m.n)); m.bc = o; }
    // compare with what is in the sums: bc = -1 means "not in them"
    const redo = box(), more = box(), adds = [], wet = []; let bad = false; const grow = (b, o) => { b[0] = Math.min(b[0], o[0]); b[1] = Math.min(b[1], o[1]); b[2] = Math.max(b[2], o[2]); b[3] = Math.max(b[3], o[3]); };
    // baked paint: which tiles are not the ones the sums were started from (a rev stands for one content, for good)
    if (field) {
      const want = baked.levelFor(field.res / (rk * m.res)); if (m.rec && m.rec.want !== want) { baked.release(m.rec); m.rec = null; } if (!m.rec) m.rec = baked.acquire(item.id, want); baked.sync(m.rec, field);
    } else if (m.rec) { baked.release(m.rec); m.rec = null; }
    if ((field ? field.rev : 0) !== m.frev || (m.rec && m.rec.gen !== m.gen)) {
      const anew = !field || m.gen !== m.rec.gen, tile = (key, res) => { const x = keyTX(key) * TILE / res, y = keyTY(key) * TILE / res; bad = true; grow(redo, turned({ x0: x, y0: y, x1: x + TILE / res, y1: y + TILE / res }, (m.rec ? 2 << m.rec.level : 2) / res * rk + 2 / m.res)); };
      for (const key of m.seen.keys()) if (anew || !field.tiles.has(key)) { tile(key, m.fres); m.seen.delete(key); }
      if (field) for (const [key, t] of field.tiles) if (m.seen.get(key) !== t.rev) { tile(key, field.res); m.seen.set(key, t.rev); }
      m.frev = field ? field.rev : 0; m.gen = field ? m.rec.gen : 0; m.fres = field ? field.res : 0;
      if (bad && soft > 0) {   // softened sums reach far, so they are made in one piece and kept
        grow(redo, [m.x0, m.y0, m.x0 + m.w, m.y0 + m.h]);
        if (field) { if (!m.base) m.base = [G.take(T[0].w, T[0].h, 'rgba16f'), G.take(T[0].w, T[0].h, 'rg16f')]; baked.soften(m.rec, m, c, s, rk, soft, MAP.BLOB, m.base); }
      }
      // baking takes the oldest blobs out, so the others move down: find by how many, or every one of them would seem to have changed
      const is = (j, i) => m.bx[j] === px[i] && m.by[j] === py[i] && m.br[j] === pr[i] && m.bc[j] === packed(set, i);
      if (n && m.n && !is(0, 0)) for (let k = 1; k < m.n; k++) if (is(k, 0) && (n < 2 || k + 1 >= m.n || is(k + 1, 1) || set.life[1] > 0)) {
        for (let i = 0; i < k; i++) if (m.bc[i] !== -1) { bad = true; add(redo, m.bx[i], m.by[i], m.br[i]); }
        for (const a of [m.bx, m.by, m.br, m.bc]) a.copyWithin(0, k, m.n); m.bc.fill(-1, m.n - k, m.n); m.n -= k; break;
      }
    }
    for (let i = 0; i < n; i++) {
      const isWet = set.life[i] > 0, col = isWet ? -1 : packed(set, i); if (isWet) wet.push(i);
      if (m.bc[i] === col && (isWet || (m.bx[i] === px[i] && m.by[i] === py[i] && m.br[i] === pr[i]))) continue;
      if (m.bc[i] !== -1) { bad = true; add(redo, m.bx[i], m.by[i], m.br[i]); }
      if (!isWet) { adds.push(i); add(more, px[i], py[i], pr[i]); }
      m.bx[i] = px[i]; m.by[i] = py[i]; m.br[i] = pr[i]; m.bc[i] = col;
    }
    for (let i = n; i < m.n; i++) if (m.bc[i] !== -1) { bad = true; add(redo, m.bx[i], m.by[i], m.br[i]); m.bc[i] = -1; }
    m.n = n;
    const p = P('blob', BLOB_FS, BLOB_VS), draw = (ids, out, rect) => {
      if (!ids.length) return; const buf = new ArrayBuffer(ids.length * 20), f = new Float32Array(buf), u = new Uint8Array(buf);
      ids.forEach((i, j) => { f[j * 5] = px[i]; f[j * 5 + 1] = py[i]; f[j * 5 + 2] = pr[i]; f[j * 5 + 3] = Math.min(1, Math.max(0, set.life[i] * 2)); u[j * 20 + 16] = set.cr[i]; u[j * 20 + 17] = set.cg[i]; u[j * 20 + 18] = set.cb[i]; u[j * 20 + 19] = 255; });
      G.target(out, { blend: FIELD, rect }); gl.useProgram(p.o); G.uniforms(p, { uM: [c, s, 0, 0], uA: [m.x0, m.y0], uSize: [T[0].w, T[0].h], uRes: m.res, uK: rk, uSoft: soft }); inst.set(new Uint8Array(buf)); gl.bindVertexArray(inst.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ids.length);
    };
    const dirty = box();
    if (bad) {
      grow(redo, more); const rect = texels(redo), ids = [], e = 1 / m.res;   // e: rect is rounded outward to whole texels
      for (let i = 0; i < n; i++) { if (m.bc[i] === -1) continue; const X = px[i] * c - py[i] * s, Y = px[i] * s + py[i] * c, R = pr[i] * reach + soft + e; if (X + R >= redo[0] && X - R <= redo[2] && Y + R >= redo[1] && Y - R <= redo[3]) ids.push(i); }
      if (!field) G.clear(SET, undefined, rect); else if (soft > 0) baked.startSoft(m.base, rk, SET, rect); else baked.start(m.rec, m, c, s, rk, SET, rect);
      draw(ids, SET, rect); grow(dirty, redo);
    } else if (adds.length) { draw(adds, SET); grow(dirty, more); }
    if (m.live) { G.clear(WET, undefined, texels(m.live)); grow(dirty, m.live); m.live = null; }
    if (wet.length) { m.live = box(); for (const i of wet) add(m.live, px[i], py[i], pr[i]); draw(wet, WET); grow(dirty, m.live); }
    const H = item.surface.height, all = m.height !== H || m.round !== item.surface.round;
    const rect = all ? null : texels(dirty);
    if (all || rect) {
      G.pass(P('paint', PAINT_FS), [T[4], T[5]], { uS0: T[0], uS1: T[1], uL0: T[2], uL1: T[3], uS2: T[6], uL2: T[7], uRes: m.res, uH: H, uRound: item.surface.round, uSoft: soft }, { rect });
      m.height = H; m.round = item.surface.round; if (all) { dirty[0] = m.x0; dirty[1] = m.y0; dirty[2] = m.x0 + m.w; dirty[3] = m.y0 + m.h; }
      if (m.dirty) grow(m.dirty, dirty); else m.dirty = dirty; m.serial = m.serial || serial++; m.rev = (m.rev || 0) + 1;
    }
    m.set = set; m.version = set.version; m.box = tight; return m;
  }
  return { shape, paint, baked };
}
