// node dev/pad-test.mjs : everything a controller needs, on the real page in a headless Edge (the dev server on 8377 must run), with four made-up pads:
//   standard          two sticks, d-pad, triggers as buttons
//   axes              mapping '', the Linux / Xbox order: triggers are axes 2 and 5 (at rest -1), d-pad axes 6 and 7, Select and Start are buttons 6 and 7
//   none              mapping '', ten buttons and two axes: an old PlayStation pad, its d-pad comes as the axes, no sticks and no triggers
//   hat               mapping '', a PlayStation pad through DirectInput: the d-pad is a hat on axis 9, triggers are buttons 6 and 7
import { open } from './browser.mjs';
import { fileURLToPath } from 'node:url';
const SHOTS = fileURLToPath(new URL('./shots/', import.meta.url)), b = await open(); let good = 0, bad = 0;
const ok = (what, yes, more = '') => { if (yes) good++; else { bad++; console.log('FAIL', what, typeof more === 'string' ? more : JSON.stringify(more)); } };
/** in the page: a made-up pad and somebody holding it */
const HAND = `
  const KIND = { standard: ['standard', 17, [0,0,0,0]], axes: ['', 11, [0,0,-1,0,0,-1,0,0]], none: ['', 10, [0,0]], hat: ['', 14, [0,0,0,-1,-1,0,0,0,0,1.2857]] };
  window.hand = (kind) => {
    const [mapping, n, axes] = KIND[kind], p = { id: 'made up: ' + kind, index: 0, connected: true, mapping, axes: [...axes], buttons: Array.from({ length: n }, () => ({ pressed: false, value: 0 })) };
    const B = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: kind === 'axes' ? 6 : 8, start: kind === 'axes' ? 7 : 9 }, btn = (i, on) => { p.buttons[i] = { pressed: on, value: on ? 1 : 0 }; };
    const tick = (n = 1) => { app.step(n); };
    const H = { p,
      set(k, on) { if (kind === 'axes' && (k === 'lt' || k === 'rt')) p.axes[k === 'lt' ? 2 : 5] = on ? 1 : -1; else btn(B[k], on); },
      press(k) { H.set(k, true); tick(); H.set(k, false); tick(); },
      /** the d-pad */
      dir(x, y) { if (kind === 'standard') { btn(12, y < 0); btn(13, y > 0); btn(14, x < 0); btn(15, x > 0); } else if (kind === 'axes') { p.axes[6] = x; p.axes[7] = y; } else if (kind === 'none') { p.axes[0] = x; p.axes[1] = y; }
        else p.axes[9] = !x && !y ? 1.2857 : [[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]].findIndex(([a, c]) => a === x && c === y) / 3.5 - 1; },
      flick(x, y) { H.dir(x, y); tick(); H.dir(0, 0); tick(); },
      /** the stick, pushed over as a thumb does */
      stick(x, y) { if (kind === 'none') { H.dir(x, y); tick(); return; } for (const k of x || y ? [0.5, 1] : [0]) { p.axes[0] = x * k; p.axes[1] = y * k; tick(); } },
      off() { __pads[0] = null; tick(2); } };
    __pads[0] = p; tick(3); return H;
  };
  window.fill = (...ids) => { const q = app.game.player; q.pack.length = 0; for (const id of ids) q.pack.push(!id ? null : id === 'cow' ? { kind: 'suit', id } : { kind: 'food', id }); while (q.pack.length < 4) q.pack.push(null); };
  window.empty = () => { const q = app.game.player; for (const k in q.gut) q.gut[k] = 0; app.act('debug.give', 'load', 'plop', 1); };
  window.words = (s) => { const n = document.querySelector(s); return n && !n.hidden && n.getClientRects().length ? n.innerText.replace(/\\s+/g, ' ').trim() : ''; };`;
try {
  await b.size(1280, 720);
  for (const kind of ['standard', 'axes', 'none', 'hat']) {
    await b.go('&manual&start'); await b.run(HAND); const two = kind !== 'none', T = (what, yes, more) => ok(`${kind}: ${what}`, yes, more);
    await b.run(`window.H = hand('${kind}'); app.act('debug.up', 'pack', 2); app.act('debug.up', 'belly', 2); app.act('debug.calm', true); app.act('debug.give', 'suit', 'cow'); empty()`);
    // walking, with whatever it has
    let r = await b.run(`const q = app.game.player, x0 = q.x; H.stick(1, 0); app.step(20); const x1 = q.x; H.stick(0, 0); app.step(3); return [x1 - x0, words('.pq-hud .pq-bagline')]`); T('walks', r[0] > 40, r);
    // the backpack without a trigger
    r = await b.run(`fill('bun', 'cow', null, 'bun'); app.step(2); const q = app.game.player, said = [words('.pq-hud .pq-bagline')], x0 = q.x;
      ${two ? `H.stick(1, 0); H.flick(1, 0); said.push(words('.pq-hud .pq-bagline')); H.flick(0, -1);` : `H.press('select'); said.push(words('.pq-hud .pq-bagline')); H.press('select'); said.push(words('.pq-hud .pq-bagline')); H.press('a');`}
      const suit = q.suit, moved = q.x - x0; H.stick(0, 0); empty(); ${two ? `H.flick(1, 0); said.push(words('.pq-hud .pq-bagline')); H.flick(0, -1);` : `H.press('select'); H.press('select'); H.press('a');`}
      return { suit, last: q.pack[3], first: q.pack[0] && q.pack[0].id, gut: q.gutN, said, moved }`);
    T('puts the suit on, then eats the last snack', r.suit === 'cow' && r.last === null && r.first === 'bun' && r.gut === 2, r); if (two) T('walking all the while', r.moved > 10, r.moved); console.log(kind, '|', r.said.join(' | '));
    r = await b.run(`empty(); fill(null, null, 'bun'); H.press('select'); const w = words('.pq-hud .pq-bagline'), cls = document.querySelectorAll('.pq-hud .pq-slot')[2].className; H.press('a'); return [app.game.player.pack[2], w, cls]`); T('Select and A: any pad', r[0] === null && /Eat Bun/.test(r[1]) && /is-open/.test(r[2]), r);
    r = await b.run(`fill(); H.press('select'); app.step(40); const h = words('.pq-hint'), g = app.game.player.gutN; H.press('a'); app.step(5); return [h, g - app.game.player.gutN]`); T('an empty pack says so, and A still poops', /Nothing in your backpack/.test(r[0]) && r[1] === 1, r);
    if (kind !== 'none') { r = await b.run(`empty(); fill('bun', 'bun'); H.set('lt', true); app.step(1); const l = [...document.querySelectorAll('.pq-hud .pq-slot b')].map((n) => n.textContent); H.press('b'); H.set('lt', false); app.step(1); return [app.game.player.pack.map((s) => s && s.id), l]`); T('the trigger and B: slot two', r[0][0] === 'bun' && r[0][1] === null && r[1].join('') === 'ABXY', r); }
    if (kind === 'none') { await b.run(`empty(); fill('bun', 'cow'); H.press('select'); H.press('select')`); await b.shot(SHOTS + 'pack-select.jpg'); } else if (kind === 'standard') { await b.run(`empty(); fill('bun', 'cow'); H.flick(1, 0)`); await b.shot(SHOTS + 'pack-dpad.jpg'); }
    // jump, change kind, the bus
    r = await b.run(`fill(); app.act('debug.fill'); app.act('debug.give', 'load', 'pie', 1); const q = app.game.player, s0 = q.sel; q.gut.plop = 3; q.gut.pie = 2; H.press('rb'); const s1 = q.sel; H.press('lb'); const s2 = q.sel; H.press('b'); const up = q.jumpT >= 0; app.step(60); return [s0, s1, s2, up]`); T('jumps and changes kind', r[1] !== r[2] && r[2] === r[0] && r[3], r);
    r = await b.run(`Object.assign(app.game.player, { x: 420, y: 1250 }); app.step(2); const w = words('.pq-prompt'); H.press('x'); const open = words('.pq-cards .pq-card'); __pads[0] = H.p; H.set('a', true); pfPad.poll(performance.now()); H.set('a', false); pfPad.poll(performance.now() + 20); H.set('a', true); pfPad.poll(performance.now() + 40); H.set('a', false); pfPad.poll(performance.now() + 60); app.step(3); return [w, open.slice(0, 30), words('.pq-cards .pq-card')]`); T('the bus card opens and shuts', /the bus/i.test(r[0]) && /bus/i.test(r[1]) && r[2] === '', r);
    // the outhouse: sit down, pick another area, go there; then stay
    r = await b.run(`app.act('debug.goto', 'woods'); app.act('debug.calm', true); app.act('debug.fill'); app.act('debug.outhouses', true); Object.assign(app.game.player, { x: 420, y: 385 }); app.step(3); H.press('x'); app.step(2); const card = words('.pq-card.is-travel'), g = app.game.player.gutN; let t = performance.now(); const go = (f) => { f(); pfPad.poll(t += 400); }; go(() => {}); go(() => H.dir(1, 0)); go(() => H.dir(0, 0)); ${kind === 'hat' || kind === 'axes' ? `go(() => { H.p.axes[0] = 1; }); go(() => { H.p.axes[0] = 0; });` : ''} const m = document.querySelector('.is-travel .pf-padmark, .is-travel :focus'); const on = m && m.dataset.act; go(() => H.set('a', true)); go(() => H.set('a', false)); app.step(3); const area = app.game.area, paid = g - app.game.player.gutN; H.press('x'); app.step(2); const again = !!words('.pq-card.is-travel'); go(() => {}); go(() => H.set('b', true)); go(() => H.set('b', false)); app.step(3); return { card: card.slice(0, 60), on, area, paid, again, shut: !words('.pq-card.is-travel') }`);
    T('the outhouse: picks a place and goes', /outhouse/i.test(r.card) && r.area !== 'woods' && r.paid === 2, r); T('and B stays', r.again && r.shut, r); console.log(kind, '| outhouse:', r.on, '->', r.area);
    await b.run(`app.act('debug.goto', 'yard'); app.step(3)`);
    // the kitchen
    r = await b.run(`app.act('debug.goto', 'kitchen'); app.act('debug.give', 'corn', null, 100); fill(); app.game.player.suit = null; app.step(3); const at = () => { const m = document.querySelector('.pq-kitchen .pf-padmark'); return m ? m.dataset.do || m.dataset.game || m.dataset.choose || m.dataset.tab || '?' : null; }; const o = [at()]; for (let i = 0; i < 2; i++) { H.flick(0, 1); o.push(at()); } const K = app.game.kitchen, n = app.game.player.gutN; for (const k in app.game.player.gut) app.game.player.gut[k] = 0; app.step(1); H.press('a'); app.step(2); return { o, line: words('.pq-padline'), gut: app.game.player.gutN, was: n }`);
    T('the d-pad steers the panel', r.o[0] === 'tap 0' && r.o[1] !== r.o[0], r); console.log(kind, '| kitchen:', r.line); T('and A eats', r.gut > 0 || /eat|stow|tap/.test(r.o[2]), r);
    r = await b.run(`const ov = app.game.kitchen.ovens[0], t = ov.t; H.press('y'); const d = ov.t - t; H.press('rb'); app.game.player.suit = null; const p1 = words('.pq-page:not([hidden])').slice(0, 8); app.act('stow', 'suit', 'cow'); app.step(2); const w = [...document.querySelectorAll('[data-suit=cow] button')][0]; const l = w.innerText; w.click(); app.step(2); const on = app.game.player.suit; H.press('lb'); return [d, p1, l, on]`); T('Y hurries every oven; bumpers turn the pages; the packed suit can be put on in the panel', r[0] > 0.9 && /suits/i.test(r[1]) && /put on/i.test(r[2]) && r[3] === 'cow', r);
    r = await b.run(`Object.assign(app.game.player, { x: 630, y: 880 }); app.step(2); ${kind === 'none' ? `H.press('select'); const w = words('.pq-padline');` : `const w = '';`} H.stick(0, 1); for (let i = 0; i < 60 && app.game.area === 'kitchen'; i++) app.step(1); H.stick(0, 0); return [app.game.area, w]`); T('walks out of the kitchen', r[0] === 'yard', r);
    if (kind === 'none') { await b.run(`app.act('debug.goto', 'kitchen'); app.step(3); H.press('select')`); r = await b.run(`const w = app.game.player.x; H.stick(1, 0); app.step(15); H.dir(0, 0); app.step(1); const x = app.game.player.x; H.press('a'); H.flick(0, 1); return [x - w, app.game.player.x - x, !!document.querySelector('.pq-kitchen .pf-padmark')]`); T('Select: walk about, A: back to the panel', r[0] > 20 && r[1] < 25 && r[2], r); }
    // pause and out
    r = await b.run(`H.press('start'); const a = app.ui.screen; let t = performance.now(); const go = (f) => { f(); pfPad.poll(t += 400); }; go(() => {}); go(() => H.set('a', true)); go(() => H.set('a', false)); app.step(2); return [a, app.ui.screen]`); T('Start pauses, A goes on', r[0] === 'pause' && r[1] === 'play', r);
    T('no errors', !b.errors.length, b.errors.slice(0, 3).join(' // '));
  }
  // what the game says about it, for each
  for (const kind of ['standard', 'none']) { await b.go('&manual'); await b.run(HAND); const r = await b.run(`app.act('debug.fill'); app.menu(); window.H = hand('${kind}'); dispatchEvent(new Event('gamepadconnected')); const wait = () => new Promise((r) => setTimeout(r, 150)); for (const v of [0.6, 1, 0]) { H.p.axes[1] = v; await wait(); } app.ui.show('how'); await wait(); return [...document.querySelectorAll('.pq-how article')].map((n) => n.innerText.replace(/\\s+/g, ' ')).filter((t) => /Poop |Dress|Bake/.test(t)).join('\\n')`); console.log(`--- how to play, ${kind}\n${r}`); await b.shot(SHOTS + `how-${kind}.jpg`); }
} finally { await b.close(); }
console.log(`${good} checks passed, ${bad} failed`); process.exitCode = bad ? 1 : 0;
