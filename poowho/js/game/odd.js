// Does anybody move unlike the rest? Built from what is on the screen alone (watch.js): the longest walk in one straight line without a stop, turning on
// the spot, walking against a wall, dithering, standing fidgeting too long. The computer player uses it, and dev/tell-test.mjs scores everybody with it.
export function createOdd(n) {
  const S = Array.from({ length: n }, () => ({ x: 0, y: 0, face: 0, line: 0, walk: 0, spin: 0, push: 0, fidget: 0, turns: 0, on: false, mx: 0, my: 0, mt: 0, lineMax: 0, walkMax: 0, spinMax: 0, pushMax: 0, fidgetMax: 0 }));
  return { of: S,
    step(dt, seen) {
      for (let i = 0; i < n; i++) {
        const s = S[i], b = seen[i]; if (!s.on) { s.on = true; s.x = b.x; s.y = b.y; s.face = b.face; s.mx = b.x; s.my = b.y; continue; }
        const d = Math.hypot(b.x - s.x, b.y - s.y); s.x = b.x; s.y = b.y;
        if (b.pose === 'point' || b.pose === 'blush' || !b.there) { s.line = s.walk = s.spin = s.push = s.fidget = 0; continue; }
        const turned = b.face !== s.face; if (turned) s.face = b.face;
        if (b.moving) { s.walk += dt; s.line = turned ? 0 : s.line + d; s.push = d < 40 * dt ? s.push + dt : Math.max(0, s.push - 2 * dt); } else { s.walk = s.line = 0; s.push = Math.max(0, s.push - dt); }
        // eighths of a turn while getting nowhere
        if (Math.hypot(b.x - s.mx, b.y - s.my) > 70) { s.mx = b.x; s.my = b.y; s.turns = 0; } if (turned) s.turns++; s.turns = Math.max(0, s.turns - dt * 0.9); s.spin = s.turns;
        s.fidget = b.fidget > 0 ? s.fidget + dt : 0;
        for (const k of ['line', 'walk', 'spin', 'push', 'fidget']) if (s[k] > s[k + 'Max']) s[k + 'Max'] = s[k];
      }
    },
    /** 0: like the rest. 1 and more: nobody in the crowd does this. (The limits: what the crowd hardly ever goes past, measured by dev/tell-test.mjs) */
    now(i) { const s = S[i]; return Math.max(0, (s.line - LIMIT.line) / 200, (s.walk - LIMIT.walk) / 4, (s.spin - LIMIT.spin) / 5, (s.push - LIMIT.push) / 0.8, (s.fidget - LIMIT.fidget) / 1.2); },
    most(i) { const s = S[i]; return Math.max(s.lineMax / LIMIT.line, s.walkMax / LIMIT.walk, s.spinMax / LIMIT.spin, s.pushMax / LIMIT.push, s.fidgetMax / LIMIT.fidget); } };
}
export const LIMIT = { line: 1250, walk: 14, spin: 14, push: 2.2, fidget: 3.4 };
