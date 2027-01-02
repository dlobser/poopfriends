// The moves as strips of pictures: node dev/strips.mjs [out folder] [name,name] [rabbit,cow]. Look at them.
import { open } from './browser.mjs'; import { writeFileSync, mkdirSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const out = process.argv[2] || fileURLToPath(new URL('./moves', import.meta.url)), only = process.argv[3]?.split(',').filter(Boolean), f = process.argv[4]?.split(','); mkdirSync(out, { recursive: true });
const B = await open({ base: (process.env.BELT_HOST || 'http://127.0.0.1:8377') + '/poobelt/dev/move.html' });
try {
  await B.size(1180, 720); if (!await B.go('&manual')) { console.log('did not start', B.errors); process.exitCode = 1; } else {
    const save = (n, u) => writeFileSync(`${out}/${n}.jpg`, Buffer.from(u.split(',')[1], 'base64'));
    for (const n of only || ['fling', 'combo', 'low', 'smear', 'blast', 'lob', 'skid', 'grab', 'sit', 'shake', 'brown', 'hit', 'blocked', 'down', 'walk', 'win', 'jump', 'mail', 'spin', 'dust', 'jet', 'bomb', 'bombmiss', 'hat', 'geyser', 'punish', 'punishblast', 'dry', 'loaded', 'parry', 'tired', 'tiredparry']) { if (n === 'cover') continue; save(n, await B.run(`return app.strip(${JSON.stringify(n)}, ${JSON.stringify({ f: f || (n === 'down' || n === 'hit' ? ['cow', 'rabbit'] : ['rabbit', 'cow']) })})`)); }
    if (!only || only.includes('cover')) save('cover', await B.run(`const c = document.createElement('canvas'); c.width = 1600; c.height = 900; const g = c.getContext('2d'); let i = 0; for (const v of [0, 30, 60, 90]) { app.wide = 380; app.scene('idle', ${JSON.stringify(f || ['rabbit', 'cow'])}, [v, v]); for (let k = 0; k < 30; k++) app.tick(); g.drawImage(app.R.gl.canvas, (i % 2) * 800, (i >> 1) * 450, 800, 450); g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.fillText(v, (i % 2) * 800 + 12, (i >> 1) * 450 + 36); i++; } app.wide = 0; return c.toDataURL('image/jpeg', 0.88)`));
    console.log(JSON.stringify(await B.run('return { stats: app.R.stats, n: app.R.bits.n }'))); }
  if (B.errors.length) console.log('errors', B.errors.slice(0, 5));
} finally { await B.close(); }
