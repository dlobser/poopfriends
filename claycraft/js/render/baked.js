// Baked paint on the graphics card: a field (core/field.js) kept as two textures over the box of its tiles, and the passes that
// turn it into the sums a paint map starts from (maps.js). One copy per item and coarseness, shared by every map that wants it
// (viewport, sharp piece, export). Texels: uC = colour (premultiplied) and cover, uW = kernel sum and mass / 64.
//
// A map much coarser than the field reads a copy whose texels are averages of 2^level x 2^level of the field's, so at most two
// texels fall on one of the map's and nothing aliases. The same thing keeps huge fields inside the size limits.
import { TILE, keyTX, keyTY } from '../core/field.js';

const MAX_AREA = 1.6e7;   // texels of one field's textures (12 bytes each); beyond that a coarser copy
const TOP = 6;            // the coarsest copy: one texel per tile

// Interpolated with a cubic that passes through the texels: with a linear one the slope of the sums, and so the light, breaks into facets
const SUMS = `uniform sampler2D uC,uW; uniform vec2 uA,uO; uniform vec2 uI; uniform float uRes,uQ; vec4 C; vec2 M;
vec4 cr(float t){ float a=t*t,b=a*t; return vec4(-b+2.*a-t,3.*b-5.*a+2.,-3.*b+4.*a+t,b-a)*.5; }
void sums(){ C=vec4(0.); M=vec2(0.); vec2 p=uA+gl_FragCoord.xy/uRes,u=vec2(uI.x*p.x+uI.y*p.y,uI.x*p.y-uI.y*p.x)*uQ-uO-.5,f=floor(u); ivec2 i=ivec2(f),n=textureSize(uC,0); if(i.x<-1||i.y<-1||i.x>=n.x||i.y>=n.y)return;
  ivec2 a=max(i,ivec2(0)),b=min(i+1,n-1); if(texelFetch(uW,a,0).r+texelFetch(uW,ivec2(b.x,a.y),0).r+texelFetch(uW,ivec2(a.x,b.y),0).r+texelFetch(uW,b,0).r<=0.)return; // nothing here
  vec4 x=cr(u.x-f.x),y=cr(u.y-f.y); for(int k=0;k<4;k++)for(int j=0;j<4;j++){ ivec2 q=i+ivec2(j,k)-1; if(q.x<0||q.y<0||q.x>=n.x||q.y>=n.y)continue; float w=x[j]*y[k]; C+=texelFetch(uC,q,0)*w; M+=texelFetch(uW,q,0).rg*w; }
  C=clamp(C,0.,1.); M=max(M,0.); }`;
// into the sums of set blobs: see BLOB_FS and FIELD in maps.js for what goes where
const OUT = `uniform float uK; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; void put(vec4 c,vec2 m){ o0=vec4(c.rgb,m.x); o1=vec4(c.a,0.,0.,m.x); o2=vec4(m.y*uK,0.,0.,0.); }`;
const START_FS = `${SUMS}${OUT} void main(){ sums(); put(C,M); }`;
const COPY_FS = `uniform sampler2D uC,uW; ${OUT} void main(){ ivec2 i=ivec2(gl_FragCoord.xy); put(texelFetch(uC,i,0),texelFetch(uW,i,0).rg); }`;
const TURN_FS = `${SUMS} layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; void main(){ sums(); o0=C; o1=vec4(M,0.,0.); }`;
// Soft. A live kernel of reach R becomes one of reach R + soft: its variance grows by (2 R soft + soft^2) / 8 and its total by ((R + soft) / R)^2.
// Baked kernels are no longer apart, but mass / sum still says how big they are around here, so a blur of that variance and that gain comes close.
const SOFT_FS = `uniform sampler2D uC,uW,uM; uniform vec2 uD; uniform float uSoft,uRes,uK,uReach; uniform int uLast; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ vec2 sz=vec2(textureSize(uC,0)),uv=gl_FragCoord.xy/sz; float l=log2(max(1.,uSoft*uRes)); vec2 m=textureLod(uM,uv,l+.5).rg; if(m.r<1e-4)m=textureLod(uM,uv,l+2.5).rg; o0=o1=vec4(0.); if(m.r<1e-6)return;
  float R=max(m.g/m.r*64.*uK*uReach,.5),s=sqrt((2.*R*uSoft+uSoft*uSoft)/8.)*uRes,t=0.; vec4 c=vec4(0.); vec2 w=vec2(0.);
  for(int i=-12;i<=12;i++){ float x=float(i)/12.*2.4,k=exp(-x*x*.5); vec2 e=uv+uD*x*s/sz; if(e.x<0.||e.y<0.||e.x>1.||e.y>1.){ t+=k; continue; } c+=tx(uC,e)*k; w+=tx(uW,e).rg*k; t+=k; } c/=t; w/=t;
  if(uLast==1){ float g=(R+uSoft)/R; g*=g; w*=g; float a=1.-pow(1.-min(c.a,.9999),g); c*=a/max(c.a,1e-5); }
  o0=c; o1=vec4(w,0.,0.); }`;

export function createBaked(G) {
  const { gl } = G, recs = new Map(); let gens = 0;
  const tc = new Float32Array(TILE * TILE * 4), tw = new Float32Array(TILE * TILE * 2), zero = new Float32Array(TILE * TILE * 4);

  /** The copy with this coarseness of an item's field; let go of it with release(). */
  function acquire(id, want) { const key = id + ':' + want; let r = recs.get(key); if (!r) recs.set(key, r = { key, want, level: want, res: 0, rev: -1, gen: 0, users: 0, box: null, C: null, W: null, revs: new Map() }); r.users++; return r; }
  function release(r) { if (r && --r.users <= 0) { G.drop(r.C); G.drop(r.W); r.C = r.W = null; if (recs.get(r.key) === r) recs.delete(r.key); } }

  function put(r, key, t) {
    const q = TILE >> r.level, x = (keyTX(key) - r.box[0]) * q, y = (keyTY(key) - r.box[1]) * q; if (x < 0 || y < 0 || x + q > r.C.w || y + q > r.C.h) return;
    let c = zero, w = zero;
    if (t && !r.level) { c = t.c; w = tw; for (let i = 0; i < w.length; i += 2) { w[i] = t.w[i]; w[i + 1] = t.w[i + 1] / 64; } }
    else if (t) { c = tc; w = tw; const n = 1 << r.level, k = 1 / (n * n); c.fill(0, 0, q * q * 4); w.fill(0, 0, q * q * 2);
      for (let j = 0, o = 0; j < TILE; j++) for (let i = 0; i < TILE; i++, o++) { const p = (j >> r.level) * q + (i >> r.level); for (let e = 0; e < 4; e++) c[p * 4 + e] += t.c[o * 4 + e] * k; w[p * 2] += t.w[o * 2] * k; w[p * 2 + 1] += t.w[o * 2 + 1] * k / 64; } }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, r.C.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, q, q, gl.RGBA, gl.FLOAT, c);
    gl.bindTexture(gl.TEXTURE_2D, r.W.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, q, q, gl.RG, gl.FLOAT, w);
  }

  /** Make the copy agree with the field. Only tiles that changed are sent. r.gen changes when all of it was made anew. */
  function sync(r, f) {
    if (r.rev === f.rev) return; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const key of f.tiles.keys()) { const x = keyTX(key), y = keyTY(key); if (x < x0) x0 = x; if (y < y0) y0 = y; if (x >= x1) x1 = x + 1; if (y >= y1) y1 = y + 1; }
    const o = r.box, same = o && r.res === f.res;
    if (!same || x0 < o[0] || y0 < o[1] || x1 > o[2] || y1 > o[3]) {
      const fits = (b, l) => { const q = TILE >> l, w = (b[2] - b[0]) * q, h = (b[3] - b[1]) * q; return w <= G.maxTex && h <= G.maxTex && w * h <= MAX_AREA; };
      let b = [x0, y0, x1, y1], level = r.want; const tight = b;
      if (same) b = [x0 < o[0] ? x0 - 2 : o[0], y0 < o[1] ? y0 - 2 : o[1], x1 > o[2] ? x1 + 2 : o[2], y1 > o[3] ? y1 + 2 : o[3]];   // room to grow, or every new tile would mean new textures
      if (!fits(b, level)) { b = tight; while (level < TOP && !fits(b, level)) level++; }
      const q = TILE >> level, W = Math.min(G.maxTex, (b[2] - b[0]) * q), H = Math.min(G.maxTex, (b[3] - b[1]) * q), C = G.texture(W, H, 'rgba16f', { nearest: true }), M = G.texture(W, H, 'rg16f', { nearest: true });   // new textures are all zero
      if (same && level === r.level) {   // what is there already moves over
        const X0 = Math.max(b[0], o[0]), Y0 = Math.max(b[1], o[1]), w = Math.min(b[2], o[2]) - X0, h = Math.min(b[3], o[3]) - Y0; gl.activeTexture(gl.TEXTURE0);
        for (const [from, to] of [[r.C, C], [r.W, M]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, G.fbo([from])); gl.bindTexture(gl.TEXTURE_2D, to.tex); if (w > 0 && h > 0) gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, (X0 - b[0]) * q, (Y0 - b[1]) * q, (X0 - o[0]) * q, (Y0 - o[1]) * q, w * q, h * q); }
      } else { r.revs.clear(); r.gen = ++gens; }
      G.drop(r.C); G.drop(r.W); r.C = C; r.W = M; r.box = b; r.level = level; r.res = f.res;
    }
    for (const key of r.revs.keys()) if (!f.tiles.has(key)) { put(r, key, null); r.revs.delete(key); }
    for (const [key, t] of f.tiles) if (r.revs.get(key) !== t.rev) { put(r, key, t); r.revs.set(key, t.rev); }
    r.rev = f.rev;
  }

  // where a texel of the map m (origin, res; item turned and scaled by c, s) lies in the copy
  const place = (r, m, c, s) => { const k = c * c + s * s, q = TILE >> r.level; return { uC: r.C, uW: r.W, uA: [m.x0, m.y0], uO: [r.box[0] * q, r.box[1] * q], uI: [c / k, s / k], uRes: m.res, uQ: r.res / (1 << r.level) }; };
  /** Write the baked sums into `out` (the sums of set blobs) inside rect, replacing what is there. */
  const start = (r, m, c, s, scale, out, rect) => G.pass(G.program('bakeStart', START_FS), out, { ...place(r, m, c, s), uK: scale }, { rect });
  /** The same from the softened sums made by soften(). */
  const startSoft = (base, scale, out, rect) => G.pass(G.program('bakeCopy', COPY_FS), out, { uC: base[0], uW: base[1], uK: scale }, { rect });
  /** Fill base = [rgba16f, rg16f], as big as the map, with the sums melted by `soft` document px. */
  function soften(r, m, c, s, scale, soft, reach, base) {
    const { w, h } = base[0], a = [G.take(w, h, 'rgba16f'), G.take(w, h, 'rg16f', { mips: true })], b = [G.take(w, h, 'rgba16f'), G.take(w, h, 'rg16f')], p = G.program('bakeSoft', SOFT_FS), v = { uM: a[1], uSoft: soft, uRes: m.res, uK: scale, uReach: reach };
    G.pass(G.program('bakeTurn', TURN_FS), a, place(r, m, c, s)); G.mipmap(a[1]);
    G.pass(p, b, { ...v, uC: a[0], uW: a[1], uD: [1, 0], uLast: 0 }); G.pass(p, base, { ...v, uC: b[0], uW: b[1], uD: [0, 1], uLast: 1 }); [...a, ...b].forEach(G.give);
  }
  /** How coarse a copy a map wants that has `ratio` texels of the field to one of its own. */
  const levelFor = ratio => Math.max(0, Math.min(TOP, Math.ceil(Math.log2(ratio) - 1.001)));
  return { acquire, release, sync, start, startSoft, soften, levelFor, /** for tests */ recs };
}
