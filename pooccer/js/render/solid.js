// What stands on the floor, for the shaders: field(p) < 0 inside something (p: pitch units from the middle, y down). The same pills as the match (core/arenas.js).
import { PITCH as P } from '../core/catalog.js';
import { ARENAS } from '../core/arenas.js';
export const SOLID = `uniform vec4 uSa[8], uSb[8]; uniform int uSn;
float field(vec2 p){ float d=1e3; for(int i=0;i<uSn;i++){ vec2 a=uSa[i].xy, b=uSa[i].zw-a, q=p-a; float t=clamp(dot(q,b)/max(dot(b,b),1.),0.,1.); d=min(d,length(q-b*t)-uSb[i].x); } return d; }`;
const kept = new Map();
export function setSolids(prog, id) {
  let k = kept.get(id); if (!k) { const S = (ARENAS[id] || ARENAS.washroom).solids.slice(0, 8), a = new Float32Array(32), b = new Float32Array(32); S.forEach((s, i) => { a.set([s.a[0] - P.L / 2, s.a[1] - P.W / 2, s.b[0] - P.L / 2, s.b[1] - P.W / 2], i * 4); b[i * 4] = s.r; }); kept.set(id, k = { a, b, n: S.length }); }
  return prog.i1('uSn', k.n).v4('uSa', k.a).v4('uSb', k.b);
}
