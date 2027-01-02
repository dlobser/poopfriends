// What the four arenas share (CONTRACT.md section 20): every one is made of two halves, the second the first turned half round, so neither
// player has the better side. `both(f)` paints f twice: T turns points, boxes, angles and things; T.half is 0 or 1 (for another colour there).
export const PI = Math.PI, E = 0, N = PI / 2, W = PI, S = -PI / 2;
export function kit(L) {
  const turn = (half) => {
    const s = half ? -1 : 1, p = ([x, y]) => [x * s + 0, y * s + 0];
    return {
      half, p, poly: (l) => l.map(p), box: (x, y, w, h) => L.box(x, y, w, h).map(p), pick: (a, b) => (half ? b : a),
      ngon: (x, y, r, n, t) => L.ngon(x, y, r, n, t).map(p),
      /** a box lying at an angle: its middle, its length along the angle, its width */
      slab: (r, a, len, wid, across = 0) => [[-len / 2, -wid / 2], [len / 2, -wid / 2], [len / 2, wid / 2], [-len / 2, wid / 2]].map(([u, v]) => p([Math.round((r + u) * Math.cos(a) - (v + across) * Math.sin(a)), Math.round((r + u) * Math.sin(a) + (v + across) * Math.cos(a))])),
      thing: (type, x, y, o = {}) => { const [a, b] = p([x, y]); L.thing(type, a, b, { ...o, ...(o.angle !== undefined ? { angle: o.angle + (half ? PI : 0) } : {}) }); },
      wall: (a, b, o) => L.wall(p(a), p(b), o), line: (a, b, o) => L.line(p(a), p(b), o), switch: (a, b, o) => L.switch(p(a), p(b), o),
    };
  };
  const A = turn(0), B = turn(1);
  return {
    A, B, both(f) { f(A); f(B); },
    /** steps filling a box, going up towards 'n' | 's' | 'e' | 'w': from height z0 (the floor before the first) to z1 (the floor after the last) */
    stairs(T, props, x, y, w, h, up, z0, z1) {
      const n = Math.max(1, Math.round(Math.abs(z1 - z0) / 16) - 1), dz = (z1 - z0) / (n + 1);
      for (let i = 0; i < n; i++) {
        const f = z0 + dz * (i + 1), a = Math.round(i / n * (up === 'n' || up === 's' ? h : w)), b = Math.round((i + 1) / n * (up === 'n' || up === 's' ? h : w));
        const q = up === 'n' ? [x, y + a, w, b - a] : up === 's' ? [x, y + h - b, w, b - a] : up === 'e' ? [x + a, y, b - a, h] : [x + w - b, y, b - a, h];
        L.room({ ...props, floor: f }, T.box(...q));
      }
    },
  };
}
/** a spot to come in at; the first of a level is the player thing */
export function spawner(L) { let n = 0; return (T, x, y, angle) => { const [a, b] = T.p([x, y]), g = angle + (T.half ? PI : 0); if (!n++) L.thing('player', a, b, { angle: g }); else L.thing('spot', a, b, { name: 'spawn' + n, angle: g }); }; }
