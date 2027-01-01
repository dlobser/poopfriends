// node poofps/dev/game-shots.mjs [level] [skill] (from the repository's root): the bot plays a whole level in the page; a picture whenever a few friends are in view
// and one is throwing (five at most), into dev/shots/game-fight*.jpg; and all along it counts friends inside each other, standing in doorways, and throwing the wrong way. Needs the server on 8377.
import { open } from './browser.mjs';
const level = process.argv[2] || 'test', skill = process.argv[3] || 3, b = await open({ prefix: 'game-' });
try {
  await b.size(960, 540); await b.go(`&manual&level=${level}&skill=${skill}&bot&god`); let n = 0, s; const t0 = Date.now();
  do {
    s = await b.run(`const g = app.game, p = g.player, C = window.__c || (window.__c = { looks: 0, inside: 0, doorway: 0, throws: 0, wrong: 0, last: -9, door: {}, was: {} }); let shoot = false;
      for (let i = 0; i < 600 && g.state === 'play' && !shoot; i++) { app.step(1); if (i % 6) continue; let seen = 0, busy = 0; const on = g.friends.filter((f) => !f.out && f.state !== 'sleep'); C.looks += on.length;
        on.forEach((f, k) => { for (const o of on.slice(k + 1)) if (!f.flies && !o.flies && Math.abs(f.z - o.z) < 40 && Math.hypot(f.x - o.x, f.y - o.y) < (f.r + o.r) * 0.6) C.inside++;
          const m = f.sector && f.sector.machine; if (m && m.type === 'door' && f.speed < 5) { C.door[f.id] = (C.door[f.id] || 0) + 0.1; if (C.door[f.id] > 3) C.doorway++; } else C.door[f.id] = 0;
          const gone = !!f.deed && f.deed.t >= f.deed.wind; if (gone && !C.was[f.id] && !f.foe) { C.throws++; const a = Math.atan2(p.y - f.y, p.x - f.x) - f.angle; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.6) C.wrong++; } C.was[f.id] = gone;
          const a = Math.atan2(f.y - p.y, f.x - p.x) - p.angle; if (f.sees && Math.hypot(f.x - p.x, f.y - p.y) < 700 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.6) { seen++; if (f.deed) busy++; } });
        if (seen >= 3 && busy && g.time - C.last > 15) { C.last = g.time; shoot = true; } }
      return [app.screen, g.time.toFixed(1), Math.round(p.x), Math.round(p.y), Math.round(p.clean), p.weapon, g.state, g.stats.covered + '/' + g.stats.friends, app.errors.length, shoot, JSON.stringify({ ...C, door: undefined, was: undefined })]`);
    if (s[9] && n < 5) { await b.shot(`poofps/dev/shots/game-fight${++n}.jpg`); console.log(n, s.join(' ')); }
  } while (s[6] === 'play' && Date.now() - t0 < 140000);
  console.log('end', s.join(' ')); console.log(b.errors.slice(0, 6).join('\n'));
} finally { await b.close(); }
