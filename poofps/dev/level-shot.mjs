// First-person pictures of a level from set places, for the level designers. Mine (the orchestrator's).
//   node poofps/dev/level-shot.mjs <level> <x,y,degrees> [<x,y,degrees> …] [--out=poofps/dev/shots/<level>] [--skill=2] [--steps=4] [--prefix=level-]
// A place may also be @thing or @thing#2 (the second of that kind): stands near it, looking at it.
// Saves <out>-1.jpg, <out>-2.jpg … (960 x 540). Angle in DEGREES, 0 = east (+x), 90 = north. Friends are there as on that skill and
// Kengo cannot be hurt; `--steps` game steps pass before the picture (more lets a door you stand at open, friends wake and throw).
// The server on 8377 must be running. One browser, closed at the end.
import { open, sleep } from './browser.mjs';
const args = process.argv.slice(2), opt = (k, d) => { const a = args.find((s) => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const level = args[0], places = args.slice(1).filter((s) => !s.startsWith('--'));
if (!level || !places.length) { console.log('usage: node poofps/dev/level-shot.mjs <level> <x,y,degrees> … [--out=] [--skill=2] [--steps=4] [--prefix=level-]'); process.exit(1); }
const out = opt('out', `poofps/dev/shots/${level}`), skill = opt('skill', '2'), steps = +opt('steps', '4');
const b = await open({ prefix: opt('prefix', 'level-') });
let bad = 0;
try {
  await b.size(960, 540);
  // one page load (slow on a busy machine), then a fresh start of the level for every place
  let ok = false, first = {};
  for (let go = 0; go < 2 && !ok; go++) {
    ok = await b.go(`&manual&god&level=${level}&skill=${skill}`);
    first = await b.run(`if (!window.app || !app.game) return { no: (window.app && app.errors) || ['no page'] }; app.step(2); const s = app.renderer && app.renderer.stats; return { missing: (s && s.missing) || [], draws: !!app.renderer, parts: ['ui', 'renderer', 'splat', 'art', 'cast'].filter((k) => !app[k]), errors: app.errors };`);
    ok = ok && !first.no && first.draws && !first.missing.length && !first.parts.length;
  }
  if (!ok) { console.log('NO PICTURES: ' + (first.no ? 'the level did not start ' + JSON.stringify(first.no) : !first.draws ? 'the page has no renderer' : first.parts.length ? 'the page loaded without ' + first.parts.join(', ') + ' ' + JSON.stringify(first.errors) : 'pictures are missing: ' + first.missing.slice(0, 6).join(', '))); bad = places.length; }
  for (let i = 0; ok && i < places.length; i++) {
    const file = `${out}-${i + 1}.jpg`, at = places[i].startsWith('@');      // @thing or @thing#2: stand near that thing, looking at it
    let [x, y, deg] = at ? [0, 0, 0] : places[i].split(',').map(Number), a = (deg || 0) * Math.PI / 180;
    const stand = at ? `const [kind, nth] = ${JSON.stringify(places[i].slice(1))}.split('#'), T = app.map.things.filter((t) => t.type === kind)[(+nth || 1) - 1]; if (!T) return { bad: 'no such thing in this level' };
        let ok = false; for (const r of [170, 120, 230, 90, 300]) { for (let k = 0; k < 12 && !ok; k++) { const d = k * Math.PI / 6 + 0.3, px = T.x + Math.cos(d) * r, py = T.y + Math.sin(d) * r; ok = !!app.map && app.place(px, py, Math.atan2(T.y - py, T.x - px)) && Math.abs(app.game.player.z - (T.z ?? app.game.player.z)) < 64; } if (ok) break; } if (!ok) return { bad: 'no place to stand near it' };`
      : `if (!app.place(${x}, ${y}, ${a.toFixed(4)})) return { bad: 'that place is in solid, against a wall or on an edge: name a place at least 24 from every wall' };`;
    const info = await b.run(`await app.start(${JSON.stringify(level)}, ${+skill}); if (!app.game) return { no: app.errors }; ${stand} app.step(${steps}); const p = app.game.player; return { x: Math.round(p.x), y: Math.round(p.y), z: Math.round(p.z), deg: Math.round(p.angle * 180 / Math.PI), errors: app.errors };`);
    if (info.no) { bad++; console.log(`${places[i]}: NO PICTURE, the level did not start ${JSON.stringify(info.no)}`); continue; }
    if (info.bad) { bad++; console.log(`${places[i]}: NO PICTURE, ${info.bad}`); continue; }
    await sleep(120); await b.shot(file);
    console.log(`${file}: at ${info.x}, ${info.y}, floor ${info.z}, looking ${info.deg} degrees${info.errors && info.errors.length ? '  ERRORS: ' + info.errors.join(' | ') : ''}`);
  }
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
