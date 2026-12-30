// node pootube/dev/measure.mjs [courses=60] [folder with js/ in it]      how much there is to do in every stretch, a pace at a time (CONTRACT.md, Round 2)
//   lots   times a moment comes when something lands          dodge  things that land and hurt or hold
//   move   how many of those moments somebody who happens to stand anywhere on the rim has to leave their place for (the part of the rim each covers, the acid too, added up)
//   gap    moments when more than half the rim is covered: find the gap        flip   moments when a flip is worth it (more than a third of the places that are hit are 1.2 rad or more from safety, and the other side is safe)
//   All of them for each ten seconds. still: the longest wait in it with nothing landing, usual and worst. acid: part of the time the pool is up
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const n = +(process.argv[2] || 60), dir = process.argv[3] ? pathToFileURL(resolve(process.argv[3]) + '/').href : new URL('../', import.meta.url).href;
const { buildCourse } = await import(dir + 'js/game/index.js'), { ZONES, PACE_IDS, TUNE: T, wrap, TAU } = await import(dir + 'js/core/catalog.js');
for (const pace of PACE_IDS) {
  const Z = ZONES.map(() => ({ secs: 0, lots: 0, dodge: 0, move: 0, gap: 0, flip: 0, still: [], acid: 0, empty: 0 }));
  for (let seed = 1; seed <= n; seed++) {
    const C = buildCourse({ seed, pace }), at = new Map(); for (const th of C.things) if (th.fam !== 'pick') { const k = th.t.toFixed(3); at.has(k) ? at.get(k).push(th) : at.set(k, [th]); }
    C.zones.forEach((z, i) => {
      const q = Z[i]; q.secs += (z.to - z.from) / n; let last = z.from, still = 0; for (let t = z.from; t < z.to; t += 0.1) if (C.pool(t) > 0.06) q.acid += 0.1;
      for (const l of [...at.values()].sort((a, b) => a[0].t - b[0].t)) {
        const t = l[0].t; if (t < z.from || t >= z.to) continue; still = Math.max(still, t - last); last = t; q.lots++; q.dodge += l.length;
        const N = 180, wet = C.pool(t), m = C.mid ? C.mid(t) : 0, s = Array.from({ length: N }, (_, c) => !(wet > 0.06 && Math.abs(wrap(c * TAU / N - m)) < wet) && l.every((th) => Math.abs(wrap(c * TAU / N - th.a)) >= th.w + T.hit)), hit = s.filter((v) => !v).length; q.move += hit / N; if (hit > N / 2) q.gap++;
        let good = 0; for (let c = 0; c < N; c++) if (!s[c] && s[(c + N / 2) % N]) { let k = 1; while (k < N / 2 && !s[(c + k) % N] && !s[(c - k + N) % N]) k++; if (k * TAU / N >= 1.2) good++; } if (good * 3 > hit && hit) q.flip++;
      } still = Math.max(still, z.to - last); q.still.push(still); });
  }
  console.log(`\n${pace}, ${n} courses`.padEnd(26), 'secs   lots  dodge  move   gap    flip   still usual/worst  acid'); ZONES.forEach((z, i) => { const q = Z[i], k = 10 / q.secs / n, s = q.still.sort((a, b) => a - b); console.log('  ' + z.name.padEnd(22), q.secs.toFixed(1).padStart(5), ...['lots', 'dodge', 'move', 'gap', 'flip'].map((w) => (q[w] * k).toFixed(1).padStart(6)), `${s[n >> 1].toFixed(1).padStart(9)} / ${s[n - 1].toFixed(1)}`, `${(100 * q.acid / q.secs / n).toFixed(0)}%`.padStart(10)); });
}
