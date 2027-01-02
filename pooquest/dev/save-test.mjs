// node dev/save-test.mjs [node] : the save as a string (CONTRACT.md section 15). First the string by itself, then the save screen on the real page (a headless
// Edge; a dev server on 8377, or QUEST_PORT): a late game with the Moon and the Driver goes out, is wiped, comes back, and comes up in a browser profile that never saw it.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deepStrictEqual } from 'node:assert';
import { fileURLToPath } from 'node:url';
import { createGame } from '../js/game/index.js';
import { writeSaveString, readSaveString } from '../js/core/savestring.js';
import { open, sleep } from './browser.mjs';
let good = 0, bad = 0;
const ok = (what, yes, more = '') => { if (yes) good++; else { bad++; console.log('FAIL', what, typeof more === 'string' ? more : JSON.stringify(more)); } };
const same = (what, a, b) => { try { deepStrictEqual(a, b); ok(what, true); } catch (e) { ok(what, false, String(e.message).slice(0, 600)); } };
const why = async (t) => { try { await readSaveString(t); return ''; } catch (e) { return e.why || String(e); } };

/** Far into the game: every area walked through so that much is picked and growing back, four friends and the Driver, the Moon's pot on, the end seen. Runs here and in the page. */
function late(G, step) {
  const D = G.debug, p = G.player; D.god(true);
  for (const id in G.up) D.up(id, 9); for (const id of ['cook', 'navigator', 'mechanic', 'doctor', 'driver']) D.rescue(id);
  D.give('corn', null, 1234); for (const id of ['cow', 'goose', 'wombat', 'rabbit', 'dino']) D.give('suit', id);
  for (const a of ['pasture', 'pond', 'woods', 'hill', 'moon', 'yard']) { D.goto(a); step(2); for (const t of [...G.things]) { if (G.area !== a) break; p.x = t.x; p.y = t.y + 20; step(3); } if (a === 'moon' && G.area === a) D.find('starfruit', 7); }
  D.broken(true); D.outhouses(true); D.give('food', 'chili', 3); D.give('food', 'pie', 2); D.give('stock', 'milk', 40); D.give('stock', 'egg', 40); D.plant('pumpkin'); G.garden[1].state = 2; G.garden[1].grow = 1;
  D.goto('moon'); D.find('mooncheese', 5); D.find('starfruit', 5); const c = G.things.find((t) => t.kind === 'cauldron'); p.x = c.x; p.y = c.y + 80; step(2); G.use(); G.brew && G.brew('fondue'); D.tank(3);
  for (const k of ['plop', 'pie', 'glow', 'gas']) D.give('load', k, 2); G.done = true; D.god(false); D.calm(true); step(30);
}

/* ---- the string by itself */
{
  const g = createGame({ now: 1.8e12 }); late(g, (n) => { for (let i = 0; i < n; i++) g.step(1 / 60, g.now + 1000 / 60); });
  const save = { v: 1, vol: { music: 0.3, fx: 1 }, quality: 2, seen: { starve: 1, moon: 1, glow: 1 }, game: g.snapshot() }, at = 1800000012345, s = await writeSaveString(save, at), json = JSON.stringify(save);
  console.log(`a late game: ${json.length} letters of JSON, ${s.length} as a string, ${Object.keys(save.game.grown).length} things growing back | starts ${s.slice(0, 40)}`);
  const first = await writeSaveString({ ...save, game: createGame({ now: 1.8e12 }).snapshot() }, at); console.log(`a new game: ${first.length}`);
  ok('it is late', Object.keys(save.game.crew).length === 5 && save.game.area === 'moon' && save.game.done && save.game.tank === 3 && save.game.pot.ovens[0].now === 'fondue' && Object.keys(save.game.grown).length > 20, save.game);
  same('there and back', await readSaveString(s), { at, save }); ok('only safe letters', /^[\w.-]+$/.test(s), s);
  const wraps = { spaces: s.replace(/(.{60})/g, '$1 '), lines: s.replace(/(.{76})/g, '$1\r\n'), quotes: `"${s}"`, curly: `\u201c${s}\u201d\n`, mail: s.replace(/(.{70})/g, '$1\n> '), words: `Here is my save: ${s} thanks, see you`, code: '```\n' + s + '\n```', dots: s + '...', hidden: s.replace(/(.{50})/g, '$1\u200b'), dashes: s.replace(/--/g, '\u2014'), soft: s.replace(/(.{75})/g, '$1=\n') };
  for (const k in wraps) same(`pasted with ${k}`, await readSaveString(wraps[k]).catch((e) => e.why), { at, save });
  ok('nothing', await why('  \n') === 'empty'); ok('not a save', await why('hello there') === 'none'); ok('a later one', await why(s.replace('PQ1', 'PQ2')) === 'newer');
  for (const n of [5, 8, 13, 40, s.length >> 1, s.length - 1]) ok(`cut at ${n}`, await why(s.slice(0, n)) === 'cut', await why(s.slice(0, n)));
  ok('without its head', await why(s.slice(30)) === 'none');
  let through = 0; for (let i = 4; i < s.length; i++) { const c = s[i] === 'a' ? 'b' : 'a'; if (!await why(s.slice(0, i) + c + s.slice(i + 1))) through++; } ok('one wrong letter anywhere is refused', !through, `${through} got through`);
  const { CompressionStream: C } = globalThis; globalThis.CompressionStream = undefined; const p = await writeSaveString(save, at); globalThis.CompressionStream = C; ok('a browser that cannot pack', p.startsWith('PQ1.p')); same('reads the same', await readSaveString(p), { at, save });
  ok('no markup from strangers', await why(await writeSaveString({ ...save, game: { ...save.game, area: '<img src=x>' } }, at)) === 'damaged');
  // today's strings stay readable for good: this one was made when the format was new. Never change it.
  same('a string from 2027-01-01', await readSaveString('PQ1.p2o.wj0mcf.eyJhdCI6MTgwMDAwMDAwMDAwMCwic2F2ZSI6eyJ2IjoxLCJnYW1lIjp7InYiOjQsInlvdSI6e30sImtpdGNoZW4iOnt9fX19').catch((e) => e.why), { at: 1.8e12, save: { v: 1, game: { v: 4, you: {}, kitchen: {} } } });
}

/* ---- on the page */
const SHOTS = fileURLToPath(new URL('./shots/', import.meta.url)), only = process.argv.includes('node');
const LATE = `const late = ${late}; const G = app.game; late(G, (n) => app.step(n)); app.step(1);`, CARD = `document.querySelector('.pq-cards:not([hidden]) .pq-card')`, SAY = `document.querySelector('.pq-say').textContent`, OUT = `document.querySelector('[data-save=out]').value`;
const disk = `JSON.parse(localStorage.getItem('pooquest.save'))`, strip = (v) => { const { copies, ...rest } = v; return rest; };
const paste = (t) => `const t = document.querySelector('[data-save=in]'); t.value = ${JSON.stringify(t)}; t.dispatchEvent(new Event('input', { bubbles: true }));`;
let text = '', saved = null; const load = async (b, q) => { for (let i = 0; i < 3; i++) { if (await b.go(q, false) && !b.errors.some((e) => /did not load/.test(e))) return true; console.log('the page did not load, again:', b.errors.slice(0, 2)); } return false; };      // (a busy machine)
const scratch = mkdtempSync(join(tmpdir(), 'pf-pooquest-files-'));
if (!only) try {
  let b = await open();
  try {
    await b.size(1280, 720); await b.send('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {}); await b.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: scratch }).catch(() => {});
    ok('the page loads', await load(b, '&manual&start'), b.errors.slice(0, 3)); await b.run(LATE);
    await b.run(`app.setVolume('music', 0.2); app.setQuality(0); app.pause(true); return 0`); await b.tap('.pq-pause [data-act=settings]'); await b.tap('.pq-settings [data-act=save]'); ok('the string is there', await b.until(`${OUT}.length > 100`, 8000));
    text = await b.run(`return ${OUT}`); saved = await b.run(`return ${disk}`); console.log(`on the page: ${text.length} letters`);
    await b.tap('[data-act="save copy"]'); await sleep(300); ok('copied', /^Copied/.test(await b.run(`return ${SAY}`)), await b.run(`return ${SAY}`)); ok('the clipboard has it', await b.run(`return navigator.clipboard.readText()`) === text);
    ok('selected', await b.run(`const t = document.querySelector('[data-save=out]'); return document.activeElement === t && t.selectionStart === 0 && t.selectionEnd === t.value.length`)); ok('it remembers that a copy was made', await b.run(`return ${disk}.copies.at > 0`));
    await b.run(`navigator.clipboard.writeText = () => Promise.reject(new Error('no')); document.execCommand = () => false; return 0`); await b.tap('[data-act="save copy"]'); await sleep(200); ok('refused: says what to do', /selected/.test(await b.run(`return ${SAY}`)), await b.run(`return ${SAY}`));
    await b.tap('[data-act="save file"]'); let f = []; for (let i = 0; i < 60 && !/\.txt$/.test(f[0]); i++) { await sleep(250); f = readdirSync(scratch); } ok('a file with the same string', f.length === 1 && /^poop-quest-save-[\d-]+\.txt$/.test(f[0]) && readFileSync(join(scratch, f[0]), 'utf8') === text, f);
    await b.shot(SHOTS + 'save-screen.jpg');
    // wiped, then back in
    await b.run(`app.reset(); localStorage.clear(); return 0`); await load(b, '&manual&start'); await b.run(`app.act('debug.give', 'corn', null, 7); app.step(60); app.pause(true); app.ui.show('settings'); app.ui.show('save'); return 0`); await sleep(300);
    const mine = await b.run(`return ${disk}`); ok('a new game now', mine.game.you.corn === 7);
    await b.run(paste('hello')); await sleep(200); ok('rubbish is refused', /not a Poop Quest save/.test(await b.run(`return ${SAY}`)) && await b.run(`return !${CARD}`)); await b.run(paste(text.slice(0, -9))); await sleep(200); ok('a cut one too', /end of that save/.test(await b.run(`return ${SAY}`)));
    await b.run(paste(`"${text.replace(/(.{70})/g, '$1\n')}"`)); ok('the card', await b.until(CARD, 5000)); const card = await b.run(`return ${CARD}.innerText.replace(/\\s+/g, ' ')`); ok('says what is in both', /5 of 5/.test(card) && /0 of 5/.test(card) && /Made/.test(card), card); await b.shot(SHOTS + 'save-load.jpg');
    same('nothing replaced yet', await b.run(`return ${disk}`), mine); await b.key('Escape'); ok('Escape: no', await b.run(`return !${CARD}`)); same('still nothing', await b.run(`return ${disk}`), mine);
    await b.run(paste(text)); await b.until(CARD, 5000); await b.tap('.pq-cards [data-act=card]'); ok('loaded', /^Loaded/.test(await b.run(`return ${SAY}`))); same('the whole save, to the last number', strip(await b.run(`return ${disk}`)), strip(saved)); ok('back to where a title is', await b.run(`return !app.game`));
    await b.shot(SHOTS + 'save-loaded.jpg');
    await b.tap('[data-act="save back"]'); same('put back what I had', strip(await b.run(`return ${disk}`)), strip(mine)); await b.tap('[data-act="save back"]'); same('and the other again', strip(await b.run(`return ${disk}`)), strip(saved));
    await b.tap('.pq-save [data-act=carry]'); await sleep(300); ok('it plays on, on the Moon', await b.run(`app.step(5); return app.game.area === 'moon' && app.game.done && app.game.crew.driver && app.game.player.corn`) === saved.game.you.corn);
    ok('no errors', !b.errors.length, b.errors.slice(0, 3));

    // a controller: from the title to both file buttons, and the card starts on No
    await b.run(`app.menu(); window.t = performance.now(); window.press = (k) => { pfPad.fake([pfPad.pad({ b: [k] })]); pfPad.poll(t += 500); pfPad.fake([pfPad.pad()]); pfPad.poll(t += 20); }; press('down'); return 0`);
    const walk = (sel, n = 25) => b.run(`const want = document.querySelector(${JSON.stringify(sel)}), seen = new Set(), q = [[]]; const c = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
      for (let i = 0; i < ${n} && pfPad.marked !== want; i++) { const [x, y] = pfPad.marked ? c(pfPad.marked) : [0, 0], [u, v] = c(want), was = pfPad.marked; press(Math.abs(v - y) > 12 && i % 3 !== 2 ? (v > y ? 'down' : 'up') : u > x ? 'right' : 'left'); } return pfPad.marked === want || (pfPad.marked && pfPad.marked.innerText)`);
    for (const s of ['.pq-title [data-act=settings]', '.pq-settings [data-act=save]']) { ok(`controller: to ${s}`, await walk(s) === true); await b.run(`press('a'); return 0`); }
    await sleep(300); for (const a of ['save copy', 'save open', 'save paste', 'save back', 'save file']) { const r = await walk(`[data-act="${a}"]`); ok(`controller: to ${a}`, r === true, r); }
    await b.run(`window.__file = 0; HTMLInputElement.prototype.click = function () { __file++; }; return 0`); await walk('[data-act="save open"]'); ok('controller: A opens a file', await b.run(`press('a'); return __file`) === 1);
    await b.run(`const d = new DataTransfer(); d.items.add(new File([${JSON.stringify(text)}], 'x.txt')); const i = document.querySelector('.pq-save input'); i.files = d.files; i.dispatchEvent(new Event('change')); return 0`); ok('a file is read', await b.until(CARD, 5000)); await b.run(`pfPad.poll(t += 500); pfPad.poll(t += 20); return 0`); ok('controller: starts on No', await b.run(`return pfPad.marked && pfPad.marked.dataset.act`) === 'uncard'); await b.run(`press('b'); return 0`); ok('controller: B is no', await b.run(`return !${CARD}`)); await b.run(`press('b'); return 0`); ok('controller: B goes back to Settings', await b.run(`return app.ui.screen`) === 'settings'); await b.run(`pfPad.fake(null); return 0`);

    // the reminder: once, at home, never again
    const far = `app.newGame(); const s = app.save; Object.assign(s.seen, Object.fromEntries(['starve','kitchen','moon','dark','glow','gas','full','tuft','sew','empty'].map((k) => [k, 1])));`;
    const hear = (time) => b.run(`app.game.time = ${time}; let said = ''; for (let i = 0; i < 1200; i++) { app.step(1); const n = [...document.querySelectorAll('.pq-hud *')].map((e) => e.children.length || !e.getClientRects().length ? '' : e.textContent).find((x) => /copy your save/.test(x)); if (n) said = n; } return said`);
    await b.run(`${far} s.copies.at = 0; s.copies.told = false; return 0`); ok('no reminder early on', !await hear(300)); const said = await hear(2000); ok('after a good while: once', /come a long way/.test(said), said); ok('not twice', !await hear(4000)); await b.run(`${far} return 0`); ok('nor in the next game', !await hear(4000));
    await b.run(`${far} s.copies.told = false; s.copies.at = 5; return 0`); ok('nor for who has a copy', !await hear(4000));
    await b.run(`${far} s.copies.told = false; s.copies.at = 0; Storage.prototype.setItem = () => { throw new Error('full'); }; return 0`); ok('a browser that stores nothing: soon', /does not keep/.test(await hear(200)));
    ok('no errors at the end', !b.errors.length, b.errors.slice(0, 3));
  } finally { await b.close(); }

  // a browser that never saw the game: a phone, upright, two hours later
  b = await open();
  try {
    await b.size(412, 915, true); ok('a fresh profile loads', await load(b, '&manual')); ok('and has nothing', await b.run(`return localStorage.getItem('pooquest.save') === null && !app.hasSave()`));
    await b.tap('.pq-title [data-act=settings]'); await b.tap('.pq-settings [data-act=save]'); await sleep(200); await b.shot(SHOTS + 'save-phone-empty.jpg'); await b.run(`const c = app.clock, T = ${saved.game.kitchen.last} + 7200e3 - c(); app.clock = () => c() + T; return 0`); await b.run(paste(text)); ok('the card', await b.until(CARD, 5000)); await sleep(100); await b.shot(SHOTS + 'save-phone.jpg');
    await b.tap('.pq-cards [data-act=card]'); same('the whole save in another browser', strip(await b.run(`return ${disk}`)), strip(saved)); await sleep(200); await b.shot(SHOTS + 'save-phone-loaded.jpg'); await b.tap('.pq-save [data-act=carry]'); await sleep(300);
    const r = await b.run(`app.step(3); const a = app.game.kitchen.away; return { a, card: (${CARD} || {}).innerText }`); ok('two hours away, like any two hours', r.a && Math.abs(r.a.secs - 7200) < 5 && /While you were away/.test(r.card), r);
    await b.size(915, 412, true); await sleep(300); await b.run(`if (${CARD}) document.querySelector('.pq-cards [data-act=card]').click(); app.pause(true); app.ui.show('settings'); return 0`); await sleep(200); await b.shot(SHOTS + 'save-side-settings.jpg'); await b.run(`app.ui.show('save'); return 0`); await sleep(300); await b.shot(SHOTS + 'save-side.jpg');
    // the fullest the screen gets: a message, a save kept aside, the way on. It must fit both ways up
    await b.run(paste(text)); await b.until(CARD, 5000); await b.run(`document.querySelector('.pq-cards [data-act=card]').click(); return 0`); const fits = `const r = document.querySelector('.pq-save .pq-card').getBoundingClientRect(); return [r.top, innerHeight - r.bottom].map(Math.round)`;
    await sleep(300); let f = await b.run(fits); ok('the fullest screen fits on its side', f[0] >= 0 && f[1] >= 0, f); await b.shot(SHOTS + 'save-side-full.jpg'); await b.size(375, 620, true); await sleep(300); f = await b.run(fits); ok('and on a small phone upright', f[0] >= 0 && f[1] >= 0, f); await b.shot(SHOTS + 'save-small-full.jpg');
    ok('no errors there', !b.errors.length, b.errors.slice(0, 3));
  } finally { await b.close(); }
} finally { rmSync(scratch, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } else rmSync(scratch, { recursive: true, force: true });
console.log(`${good} checks passed, ${bad} failed`); process.exitCode = bad ? 1 : 0;
