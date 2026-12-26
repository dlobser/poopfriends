// The tiling pictures of the materials (material.texture) on the graphics card. See CONTRACT.md, "Round 4", Textures.
// Every picture in use is one layer of a texture array. There is an array per size (256 to 4096 texels, always square; a picture that is not square is stretched into its
// layer and gets its proportions back from the tiling), so any number of pictures fits behind five samplers and small ones stay cheap.
// A height picture is turned into a normal picture when it is sent up, so the shaders know only colours and normals, and mip levels average slopes, not steps.
//   set = pictures.get(materials, assets) -> null when no material shows a picture, or { rev, ref(id, kind) -> { at, n } | null, arrays }
// Nothing is sent again unless the pictures in use change; a picture no material names any more is thrown away.

export const LIMIT = { SIZES: [256, 512, 1024, 2048, 4096], BYTES: 512e6 };   // over BYTES all pictures are kept smaller (down to 1024), and then the last ones are left out
// how steep the bumps from a height picture are: such that over the whole picture their slopes are RMS on average, within limits. A height of 1 is then GAIN tiles high
const RMS = 0.35, GAIN = [0.004, 0.15];

const TILT = `uniform sampler2D uT; uniform float uGain,uRatio; out vec4 o; // height -> normal, x right, y up (the way most normal pictures are), across the seam of the tile
float h(vec2 p){ vec4 c=textureLod(uT,fract(p),0.); return dot(c.rgb,vec3(1./3.)); }
void main(){ float n=float(textureSize(uT,0).x),k=n>1000.?1.5:1.; vec2 p=gl_FragCoord.xy/n,e=vec2(k/n,0.); float a=h(p-e.xx),b=h(p-e.yx),c=h(p+vec2(e.x,-e.x)),d=h(p-e.xy),f=h(p+e.xy),g=h(p+vec2(-e.x,e.x)),i=h(p+e.yx),j=h(p+e.xx);
  vec2 s=vec2(c+2.*f+j-a-2.*d-g,g+2.*i+j-a-2.*b-c)/8.*n/k*uGain; s.y/=uRatio; o=vec4(floor(normalize(vec3(-s.x,s.y,1.))*127.+128.5)/255.,1.); }`;

export function createPictures(G) {
  const { gl } = G, aniso = gl.getExtension('EXT_texture_filter_anisotropic'), arrays = LIMIT.SIZES.map(() => null), sizes = LIMIT.SIZES.filter(s => s <= G.maxTex), most = gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS);
  let have = new Map(), want0 = new Map(), rev = 0, serial = 0, set = null; const told = new Set(), dark = G.layers(1, 1, 1, 'rgba8');
  const tell = (k, s) => { if (!told.has(k)) { told.add(k); console.warn('[render] ' + s); } }, cost = s => s * s * 4 * 4 / 3;

  /** What the materials ask for: key -> { bitmap, tilt }. With a normal picture the height picture is not needed. */
  function wanted(materials, assets) {
    const w = new Map(), add = (id, tilt) => { const a = id && assets.get(id); if (a && a.bitmap && a.bitmap.width) w.set((tilt ? 'h:' : 'p:') + id, { bitmap: a.bitmap, tilt }); return !!(a && a.bitmap); };
    for (const { texture: t } of materials) if (t) { add(t.color, false); if (!add(t.normal, false)) add(t.height, true); } return w;
  }
  /** The picture as a square the size of its layer */
  function square(bitmap, s) { if (bitmap.width === s && bitmap.height === s) return bitmap; const c = new OffscreenCanvas(s, s), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bitmap, 0, 0, s, s); return c; }
  function gain(bitmap, s) {
    const n = Math.min(s, 1024), c = new OffscreenCanvas(n, n), x = c.getContext('2d', { willReadFrequently: true }), ratio = bitmap.height / bitmap.width; x.imageSmoothingQuality = 'high'; x.drawImage(bitmap, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data, h = i => d[i] + d[i + 1] + d[i + 2]; let q = 0;
    for (let y = 0; y < n; y += 2) for (let i = 0; i < n; i += 2) { const o = y * n, a = h((o + (i + 1) % n) * 4) - h((o + (i + n - 1) % n) * 4), b = (h(((y + 1) % n * n + i) * 4) - h(((y + n - 1) % n * n + i) * 4)) / ratio; q += a * a + b * b; }
    return Math.min(GAIN[1], Math.max(GAIN[0], RMS / Math.max(1e-6, Math.sqrt(q / (n * n / 4)) / 765 / 2 * n)));
  }
  function send(p, array) {
    const src = square(p.bitmap, p.size), s = p.size; gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    if (p.tilt) { const t = G.texture(s, s, 'rgba8'); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, s, s, gl.RGBA, gl.UNSIGNED_BYTE, src); G.pass(G.program('tilt', TILT), [array.layers[p.layer]], { uT: t, uGain: gain(p.bitmap, s), uRatio: p.bitmap.height / p.bitmap.width }); G.drop(t); }
    else { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, array.tex); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, p.layer, s, s, 1, gl.RGBA, gl.UNSIGNED_BYTE, src); }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }

  function change(want) {
    // the size of each: its own, up to a limit that comes down until all of them fit
    const next = new Map(), fit = (b, cap) => sizes.find(s => s >= Math.min(cap, Math.max(b.width, b.height))) || sizes[sizes.length - 1]; let cap = sizes[sizes.length - 1]; const all = c => [...want.values()].reduce((n, p) => n + cost(fit(p.bitmap, c)), 0);
    while (cap > 1024 && all(cap) > LIMIT.BYTES) cap /= 2; if (cap < sizes[sizes.length - 1] && [...want.values()].some(p => Math.max(p.bitmap.width, p.bitmap.height) > cap)) tell('size', `The textures of the materials take too much graphics memory at full size: kept at ${cap} px`);
    let bytes = 0; const count = sizes.map(() => 0);
    for (const [k, p] of want) { const size = fit(p.bitmap, cap), c = sizes.indexOf(size), old = have.get(k); if (bytes + cost(size) > LIMIT.BYTES || count[c] >= Math.min(256, most)) { tell('count', 'Too many textures for the graphics memory: some are not shown'); continue; } bytes += cost(size);
      const same = old && old.bitmap === p.bitmap && old.size === size; next.set(k, { ...p, size, c, layer: count[c]++, from: same ? old.layer : -1, n: same ? old.n : ++serial }); }
    // an array whose pictures changed is made anew; pictures it had already are copied on the card
    sizes.forEach((s, c) => {
      const mine = [...next.values()].filter(p => p.c === c), old = arrays[c]; if ((old ? old.layers.length : 0) === mine.length && mine.every(p => p.from === p.layer)) return;
      let a = null; if (mine.length) { a = G.layers(s, s, mine.length, 'rgba8', { mips: true, repeat: true }); if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
        for (const p of mine) if (p.from >= 0) { gl.bindFramebuffer(gl.FRAMEBUFFER, G.fbo([old.layers[p.from]])); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, a.tex); gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, p.layer, 0, 0, s, s); } else { send(p, a); api.sent++; }
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, a.tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
      G.drop(old); arrays[c] = a;
    });
    have = next; rev++; const find = k => { const p = have.get(k); return p ? { at: p.c * 256 + p.layer, n: p.n, ratio: p.bitmap.height / p.bitmap.width } : null; };
    set = have.size ? { rev, color: t => t.color && find('p:' + t.color), bump: t => { const n = t.normal && find('p:' + t.normal); return n ? { ...n, flip: t.flip } : t.height && find('h:' + t.height); }, samplers: Object.fromEntries(LIMIT.SIZES.map((_, i) => ['uX' + i, arrays[i] || dark])) } : null;
  }

  const api = {
    /** for tests: pictures sent to the card so far */
    sent: 0,
    /** The pictures of these materials, brought up to date. */
    get(materials, assets) {
      if (!have.size && !materials.some(m => m.texture)) return null; const w = wanted(materials, assets);
      if (w.size !== want0.size || [...w].some(([k, p]) => { const o = want0.get(k); return !o || o.bitmap !== p.bitmap; })) { change(w); want0 = w; } return set;
    },
    list: () => [...have].map(([k, p]) => [k, p.size, p.layer]), get rev() { return rev; },
  };
  return api;
}

// ---- for the shaders
/** Three rows of numbers per palette entry. 0: where its colour picture is (array * 256 + layer, -1 = none), where its bumps are, amount (below 0: it tints), strength of the bumps (below 0: green points down).
 *  1: canvas px -> tiles. 2: cosine and sine of the turn, and which pictures these are (only to notice a change). */
export function describe(t, set, o, i, n) {
  const c = set && t && t.amount > 0 ? set.color(t) : null, b = set && t && t.bump > 0 ? set.bump(t) : null; o[i * 4] = c ? c.at : -1; o[i * 4 + 1] = b ? b.at : -1; if (!c && !b) return;
  const a = t.rot * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), rc = (c || b).ratio, x = 1 / t.size, y = x / rc;
  o[i * 4 + 2] = c ? t.tint ? -t.amount : t.amount : 0; o[i * 4 + 3] = b ? b.flip ? -t.bump : t.bump : 0;
  o.set([cs * x, sn * x, -sn * y, cs * y], (n + i) * 4); o.set([cs, sn, c ? c.n : 0, b ? b.n : 0], (n * 2 + i) * 4);
}
export const TEXTURED = `
#ifdef TEX
precision highp sampler2DArray; uniform sampler2DArray uX0,uX1,uX2,uX3,uX4; uniform sampler2D uTxp; layout(location=3) out vec4 o3; vec2 B; // B: which way, and how steeply, the pictures tilt the surface, in canvas x and y
vec4 pic(float r,vec2 u,vec2 a,vec2 b){ int k=int(r); vec3 q=vec3(fract(u),k&255); k>>=8; return k==0?textureGrad(uX0,q,a,b):k==1?textureGrad(uX1,q,a,b):k==2?textureGrad(uX2,q,a,b):k==3?textureGrad(uX3,q,a,b):textureGrad(uX4,q,a,b); }
vec3 paper(int i,vec2 P,vec3 col){ B=vec2(0.); vec4 r=texelFetch(uTxp,ivec2(i,0),0); if(r.x<0.&&r.y<0.)return col; vec4 m=texelFetch(uTxp,ivec2(i,1),0),q=texelFetch(uTxp,ivec2(i,2),0); vec2 u=vec2(dot(m.xy,P),dot(m.zw,P)),a=m.xz/uS,b=m.yw/uS;
  if(r.y>=0.){ vec3 n=(pic(r.y,u,a,b).rgb*255.-128.)/127.; vec2 s=n.xy/max(n.z,.15)*abs(r.w); if(r.w>0.)s.y=-s.y; B=vec2(q.x*s.x-q.y*s.y,q.y*s.x+q.x*s.y); }
  if(r.x>=0.){ vec4 t=pic(r.x,u,a,b); vec3 c=t.rgb/max(t.a,.004); col=mix(col,r.z<0.?col*c:c,abs(r.z)*t.a); } return col; }
#endif
`;
