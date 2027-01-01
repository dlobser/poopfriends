// node poofps/dev/game-bot.mjs <level> [skill 1..3, or all] [--god] [--seed=n] [--log] : can the bot play this level to its exit?
// Prints whether it got out, how long it took, what it found, and where and why it stopped if it did not. Ends with 1 when it did not get out.
import { loadLevel } from '../js/map/index.js';
import { createGame } from '../js/game/index.js';
import { createBot } from '../js/game/bot.js';
import { SKILLS } from '../js/core/catalog.js';

export async function play(id, skill = 2, { god = false, seed = 1, most = 1500, log = false } = {}) {
  const map = await loadLevel(id), game = createGame({ map, skill, seed, god }), bot = createBot(game, { seed: seed + 4 }), t = performance.now(); let soiled = 0, worst = 0, fired = 0;
  while (game.state === 'play' && !bot.gaveUp && game.time < most) { game.step(bot.input()); for (const e of game.events) { if (e.type === 'ouch') { soiled += e.amount; worst = Math.max(worst, e.amount); } if (e.type === 'fire') fired++; } game.events.length = 0; }
  const p = game.player, out = game.state === 'done', why = out ? (game.secretExit ? 'by the secret exit' : 'by the exit') : game.state === 'flopped' ? `covered at (${Math.round(p.x)}, ${Math.round(p.y)}), after ${bot.goal}` : bot.gaveUp || `time ran out, after ${bot.goal}`;
  if (log) for (const [at, what] of bot.log) console.log(`    ${String(at).padStart(6)} s  ${what}`);
  return { out, why, time: game.time, steps: game.steps, clean: Math.round(p.clean), coat: Math.round(p.coat), ammo: { ...p.ammo }, stats: { ...game.stats }, soiled, worst, fired, ms: performance.now() - t, proof: bot.ways.proof };
}
if (process.argv[1] && /game-bot\.mjs$/.test(process.argv[1])) {
  const args = process.argv.slice(2), plain = args.filter((a) => !a.startsWith('--')), id = plain[0]; if (!id) { console.log('which level? node poofps/dev/game-bot.mjs e1m1 [1|2|3|all] [--god] [--seed=n] [--log]'); process.exit(1); }
  const skills = plain[1] === 'all' ? [1, 2, 3] : [+plain[1] || 2], seed = +(args.find((a) => a.startsWith('--seed=')) || '').slice(7) || 1; let bad = 0;
  for (const k of skills) {
    const o = await play(id, k, { god: args.includes('--god'), seed, log: args.includes('--log') }); if (!o.out) bad++;
    if (k === skills[0]) for (const e of o.proof.errors) console.log('  the checker says: ' + e);
    console.log(`${id} on ${SKILLS[k - 1].name}${args.includes('--god') ? ' (god)' : ''}: ${o.out ? 'GOT OUT' : 'DID NOT GET OUT'} ${o.why}`);
    console.log(`  ${o.time.toFixed(1)} s of play (${o.steps} steps, par ${o.stats.par} s), clean ${o.clean}, coat ${o.coat}, hit for ${Math.round(o.soiled)} in all (worst ${o.worst})`);
    console.log(`  friends ${o.stats.covered} of ${o.stats.friends}, things ${o.stats.items} of ${o.stats.itemsAll}, secrets ${o.stats.secrets} of ${o.stats.secretsAll}, ${o.fired} throws, ammo left ${Object.entries(o.ammo).map(([a, n]) => `${a} ${n}`).join(', ')}  [${Math.round(o.ms)} ms]`);
  }
  process.exit(bad ? 1 : 0);
}
