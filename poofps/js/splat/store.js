// Where the triangles live. One straight list, oldest first, drawn in that order, so a new splat always lies on top of older ones.
// A coarse grid on every surface remembers which splat is uppermost in each cell. A splat that no longer shows in any cell is buried:
// it is marked and goes at the next tidy(). Nothing is made while playing: fixed arrays, freed places used again.
export const FLOATS = 16, CELL = 8;
const SLOTS = 1 << 14, HASH = 1 << 16;

export function createStore(max) {
  const verts = new Float32Array(max * 3 * FLOATS);
  // a splat's slot: how many triangles, in how many cells it is uppermost, and what prints ask for. gen tells a reused slot from its last owner
  const tris = new Int32Array(SLOTS), shows = new Int32Array(SLOTS), gen = new Int32Array(SLOTS), dead = new Uint8Array(SLOTS), born = new Float64Array(SLOTS), size = new Float32Array(SLOTS), tint = new Uint8Array(SLOTS);
  const free = new Int32Array(SLOTS), order = new Int32Array(SLOTS); let nFree = SLOTS, n = 0;
  for (let i = 0; i < SLOTS; i++) free[i] = SLOTS - 1 - i;
  let where = new Int32Array(HASH), place = new Int32Array(HASH), owner = new Int32Array(HASH).fill(-1), where2 = new Int32Array(HASH), place2 = new Int32Array(HASH), owner2 = new Int32Array(HASH), used = 0;      // the grid: surface, cell, slot + gen * SLOTS

  const S = {
    verts, count: 0, dirty: null, tris: 0, dead: 0, splats: 0, buried: 0, dropped: 0, tidied: 0, full: 0, max, born, size, tint,
    touch(a, b) { const d = S.dirty; if (!d) S.dirty = [a, b]; else { if (a < d[0]) d[0] = a; if (b > d[1]) d[1] = b; } },
    /** a new splat: its slot. Then tri() as often as needed, cover() for its cells, and end() */
    begin(time, side, colour, room) {
      if (S.tris + room > max || n >= SLOTS - 1 || !nFree) { S.full++; tidy(Math.min(max - room, Math.floor(max * 0.875))); }
      if (used > HASH * 0.6) rehash();
      const s = free[--nFree]; tris[s] = shows[s] = dead[s] = 0; born[s] = time; size[s] = side; tint[s] = colour; order[n++] = s; S.splats++; return s;
    },
    vert(x, y, zoff, ref, u, v, seed, time, kind, side, colour, light, nx, ny, nz, grow) {
      let o = S.count++ * FLOATS; verts[o] = x; verts[++o] = y; verts[++o] = zoff; verts[++o] = ref; verts[++o] = u; verts[++o] = v; verts[++o] = seed; verts[++o] = time; verts[++o] = kind; verts[++o] = side; verts[++o] = colour; verts[++o] = light; verts[++o] = nx; verts[++o] = ny; verts[++o] = nz; verts[++o] = grow;
    },
    /** the splat in slot s is uppermost in this cell now */
    cover(s, surface, cx, cy) {
      const cell = (cx + 32768) * 65536 + (cy + 32768) | 0; let i = spot(surface, cell); const o = owner[i], me = s + gen[s] * SLOTS;
      if (o === me) return; if (o < 0) { used++; where[i] = surface; place[i] = cell; } else { const q = o & SLOTS - 1; if (gen[q] === (o - q) / SLOTS && !dead[q] && --shows[q] <= 0) { dead[q] = 1; S.dead += tris[q]; S.buried++; S.splats--; } }
      owner[i] = me; shows[s]++;
    },
    /** which splat is uppermost there: its slot, or -1 */
    top(surface, cx, cy) { const o = owner[spot(surface, (cx + 32768) * 65536 + (cy + 32768) | 0)]; if (o < 0) return -1; const q = o & SLOTS - 1; return gen[q] === (o - q) / SLOTS && !dead[q] ? q : -1; },
    end(s, from) {
      const t = (S.count - from) / 3; tris[s] = t; S.tris += t;
      if (!t) { n--; gone(s); S.splats--; return 0; } S.touch(from, S.count); if (!shows[s]) shows[s] = 1;
      if (S.dead > TIDY) tidy(max); return t;
    },
    clear() { for (let i = 0; i < n; i++) gone(order[i]); n = 0; S.count = S.tris = S.dead = S.splats = 0; owner.fill(-1); used = 0; S.dirty = null; },
  };
  const TIDY = Math.min(160, Math.max(8, max >> 3));
  const gone = (s) => { gen[s] = (gen[s] + 1) & 0xffff; free[nFree++] = s; };
  const spot = (surface, cell) => { let h = Math.imul(surface + 1, 0x9e3779b1) ^ Math.imul(cell, 0x85ebca6b); h = (h ^ h >>> 15) & HASH - 1; while (owner[h] >= 0 && (where[h] !== surface || place[h] !== cell)) h = h + 1 & HASH - 1; return h; };
  /** takes the buried ones out, and the oldest too until no more than `keep` triangles are left; closes the gaps */
  function tidy(keep) {
    let live = S.tris - S.dead, at = 0, to = 0, m = 0, first = -1; S.tidied++;
    for (let i = 0; i < n; i++) {
      const s = order[i], t = tris[s], old = live > keep && !dead[s]; if (old) { live -= t; S.dropped++; S.splats--; }
      if (old || dead[s]) { if (first < 0) first = to; gone(s); } else { if (at !== to) verts.copyWithin(to * 3 * FLOATS, at * 3 * FLOATS, (at + t) * 3 * FLOATS); to += t; order[m++] = s; }
      at += t;
    }
    n = m; S.tris = to; S.count = to * 3; S.dead = 0; if (S.dirty) { S.dirty[0] = Math.min(S.dirty[0], S.count); S.dirty[1] = Math.min(S.dirty[1], S.count); } if (first >= 0) S.touch(first * 3, S.count);
  }
  function rehash() {
    owner2.fill(-1); const a = where, b = place, c = owner; where = where2; place = place2; owner = owner2; where2 = a; place2 = b; owner2 = c; used = 0;
    for (let i = 0; i < HASH; i++) { const o = c[i]; if (o < 0) continue; const q = o & SLOTS - 1; if (gen[q] !== (o - q) / SLOTS || dead[q]) continue; const k = spot(a[i], b[i]); where[k] = a[i]; place[k] = b[i]; owner[k] = o; used++; }
    if (used > HASH * 0.5) { owner.fill(-1); used = 0; }      // cannot happen with real sizes; then the grid simply starts again
  }
  return S;
}
