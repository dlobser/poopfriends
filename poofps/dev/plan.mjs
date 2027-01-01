// node poofps/dev/plan.mjs <level id> [out.jpg] [--n] [--only=x,y,w,h] : the plan page as a picture, 1400 x 1000. The server on 8377 must be running.
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { open } from './browser.mjs';
const args = process.argv.slice(2), [id, file] = args.filter((a) => !a.startsWith('--')), only = args.find((a) => a.startsWith('--only=')); if (!id) { console.log('which level? node poofps/dev/plan.mjs e1m1 [out.jpg] [--n]'); process.exit(1); }
const out = resolve(file || join(dirname(fileURLToPath(import.meta.url)), 'shots', `map-plan-${id}.jpg`)); mkdirSync(dirname(out), { recursive: true });
const b = await open({ prefix: 'map-', base: 'http://127.0.0.1:8377/poofps/dev/plan.html' }); let bad = null;
try { await b.size(1400, 1000); if (!await b.go(`&level=${encodeURIComponent(id)}${args.includes('--n') ? '&n' : ''}${only ? '&' + only.slice(2) : ''}`)) bad = 'the page did not load: ' + b.errors.join(' | '); else { bad = await b.run('return app.error || null'); await b.shot(out); } } finally { await b.close(); }
console.log(bad || out); process.exit(bad ? 1 : 0);
