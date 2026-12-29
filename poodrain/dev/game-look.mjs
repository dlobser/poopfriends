// Round the Bend: look at a drain. node poodrain/dev/game-look.mjs <seed> [short|normal|long] [file.svg]
// With a file name it is drawn (with the planner's own swim down it as a thin line); without one it is told in words.
import { writeFileSync } from 'node:fs';
import { buildDrain, createRace, plan } from '../js/game/index.js';
import { TUNE } from '../js/game/tune.js';

const seed = +process.argv[2] || 1, size = process.argv[3] || 'normal', file = process.argv[4], D = buildDrain({ seed, size }), P = plan(D, D.things, { margin: 6, side: -18 });
if (!file) {
  console.log(`Drain No. ${seed}, ${size}: ${D.length.toFixed(0)} units, ${D.segs.length} pipes, ${D.things.length} things, a clean run ${P.time.toFixed(0)} s, ${(D.bounds.x1 - D.bounds.x0).toFixed(0)} wide and ${(D.bounds.y1 - D.bounds.y0).toFixed(0)} tall`);
  for (const g of D.segs) {
    let turn = 0, tight = 0; for (let i = 0; i < g.n; i++) { turn += g.k[i] * g.ds; tight = Math.max(tight, Math.abs(g.k[i])); } const w = [...g.w], T = D.things.filter((t) => t.seg === g.id).map((t) => `${t.kind} ${t.s.toFixed(0)}`);
    console.log(`${String(g.id).padStart(3)} ${D.zones[g.zone].id.padEnd(7)} ${g.s0.toFixed(0).padStart(6)}..${g.s1.toFixed(0).padEnd(6)} ${g.bridge ? `BRIDGE over ${g.over}` : g.twin >= 0 ? `ARM ${g.tight ? 'short' : 'long '} ${((g.n - 1) * g.ds).toFixed(0)}` : 'pipe'}`.padEnd(48), `half width ${Math.min(...w).toFixed(0)}-${Math.max(...w).toFixed(0)}, tightest ${tight ? (1 / tight).toFixed(0) : '-'}, turns ${(turn * 57.3).toFixed(0)} deg`, T.length ? '| ' + T.join(', ') : '');
  }
} else {
  const C = ['#e9e4d6', '#c98a4b', '#8f97a0', '#d5653c', '#9a6b5a'], b = D.bounds, W = b.x1 - b.x0 + 200, H = b.y1 - b.y0 + 700; let out = '';
  const tube = (g, more, col) => { let l = '', r = ''; for (let i = 0; i < g.n; i++) { const w = g.w[i] + more; l += `${i ? 'L' : 'M'}${(g.x[i] + g.ty[i] * w).toFixed(0)},${(g.y[i] - g.tx[i] * w).toFixed(0)}`; r = `L${(g.x[i] - g.ty[i] * w).toFixed(0)},${(g.y[i] + g.tx[i] * w).toFixed(0)}` + r; } return `<path d="${l + r}Z" fill="${col}"/>`; };
  const swim = () => { const r = createRace({ drain: { ...D, things: D.things.filter((t) => t.solid || t.soft) }, players: [{}], diff: 'hard' }); while (r.state.phase === 'count') r.step(1 / TUNE.hz); let p = 'M'; for (const l of P.leans) { r.steer(0, l); for (let c = 0; c < P.tick; c++) { r.step(1 / TUNE.hz); if (c % 5 === 0) p += `${r.poops[0].x.toFixed(0)},${r.poops[0].y.toFixed(0)} `; } } return `<path d="${p}" fill="none" stroke="#3050ff" stroke-width="5"/>`; };
  out += `<ellipse cx="${D.bowl.x}" cy="${D.bowl.y}" rx="${D.bowl.r}" ry="${D.bowl.r}" fill="#fff" opacity=".3"/>`;
  for (const over of [false, true]) for (const more of [14, 0]) for (const g of D.segs) if (g.bridge === over) out += tube(g, more, more ? '#15101a' : C[g.zone]);
  for (const t of D.things) { const col = t.pick ? '#ffd400' : t.soft ? '#3fae4a' : '#d00020', c = Math.cos(t.a), s = Math.sin(t.a), from = t.bar === 2 ? -t.len : 0; out += t.bar || t.kind === 'jet' ? `<line x1="${t.x + c * from}" y1="${t.y + s * from}" x2="${t.x + c * t.len}" y2="${t.y + s * t.len}" stroke="${col}" stroke-width="${t.bar ? 2 * t.r : 14}" stroke-linecap="round"/>` : `<circle cx="${t.x}" cy="${t.y}" r="${t.r}" fill="${col}"/>`; out += `<text x="${t.x + 60}" y="${t.y}" font-size="40" fill="#fff">${t.kind}</text>`; }
  writeFileSync(file, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${b.x0 - 100} ${b.y0 - 560} ${W} ${H}" height="1800"><rect x="${b.x0 - 100}" y="${b.y0 - 560}" width="${W}" height="${H}" fill="#4a4038"/>${out}${swim()}</svg>`); console.log(`drawn to ${file}`);
}
