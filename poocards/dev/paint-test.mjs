// PAINT, headless: every automatic painting, and paint mode with made-up fingers.  node poocards/dev/paint-test.mjs [quick] [phone|desk|side]
// Pictures: poocards/dev/shots/paint-mode-*.jpg
import { open, sleep } from './browser.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const shots = join(dirname(fileURLToPath(import.meta.url)), 'shots'), b = await open({ tag: 'paint' });
let bad = 0; const ok = (yes, what, more = '') => { if (!yes) bad++; console.log((yes ? 'ok    ' : 'WRONG ') + what + (more !== '' ? '  ' + more : '')); };
const HELP = `const px = (c) => { c.getContext('2d').getImageData(0, 0, 1, 1); return c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data; };
  const look = (c) => { const d = px(c), w = c.width, h = c.height; let n = 0, solid = 0, sum = 0, edge = 0, x0 = w, y0 = h, x1 = 0, y1 = 0; for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4, a = d[i + 3]; if (a > 200) { solid++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (a > 0) n++; if (a > 60 && (x < 4 || y < 4 || x > w - 5 || y > h - 5)) edge++; sum = (sum * 31 + d[i] + a * 7) % 1000000007; } const t = w * h / 4; return { w, h, any: n / t, solid: solid / t, sum, edge, box: [x0 / w, y0 / h, x1 / w, y1 / h] }; };`;
try {
  await b.size(1280, 720); ok(await b.go('dev/paint.html?none', 'window.ready'), 'the page is up'); ok(await b.run('return paint.ok'), 'paint.ok');
  /* ---- by itself */
  const cold = await b.run(`const t = performance.now(), c = await paint.auto({ kind: 'pile', seed: 1 }, { w: 1000, h: 1400 }); c.getContext('2d').getImageData(0, 0, 1, 1); return performance.now() - t`);
  console.log('      the first one, cold: ' + Math.round(cold) + ' ms');
  for (const [w, h] of process.argv[2] === 'quick' ? [[1000, 1400]] : [[1000, 1400], [1400, 1000], [1000, 1000]]) {
    const r = await b.run(HELP + `const out = {}; for (const a of paint.AUTOS) { const o = { kind: a.id, seed: 5, color: '#683E22', text: 'Happy birthday to you' }, t = performance.now(), c = await paint.auto(o, { w: ${w}, h: ${h} }), A = look(c), ms = performance.now() - t, B = look(await paint.auto(o, { w: ${w}, h: ${h} })), D = look(await paint.auto({ ...o, seed: 6 }, { w: ${w}, h: ${h} })); out[a.id] = { ...A, ms, same: A.sum === B.sum, other: A.sum !== D.sum }; } return out;`);
    for (const [id, q] of Object.entries(r)) {
      const wrong = []; if (Math.abs(q.w / q.h - w / h) > 0.004) wrong.push('shape ' + q.w + 'x' + q.h); if (!(q.solid > 0.01)) wrong.push('empty'); if (q.any > 0.93) wrong.push('no see-through'); if (!q.same) wrong.push('not the same twice'); if (!q.other && id !== 'words') wrong.push('seed changes nothing'); if (q.edge) wrong.push('touches the edge'); if (q.box[0] < 0.02 || q.box[1] < 0.02 || q.box[2] > 0.98 || q.box[3] > 0.98) wrong.push('no margin ' + q.box.map((v) => v.toFixed(2)));
      ok(!wrong.length, `${w}x${h} ${id}`, wrong.join(', ') || `${Math.round(q.ms)} ms, covers ${(q.solid * 100).toFixed(0)}%, ${q.w}x${q.h}`);
    }
  }
  const odd = await b.run(HELP + `const out = []; for (const text of ['', 'A', 'supercalifragilisticexpialidocious', 'Happy 40th, Müller & Söhne! (It is only a number: 40)', '日本語 🎉', 'one\\ntwo\\nthree', 'a b c d e f g h i j k l m n o p q r s t u v w x y z 0 1 2 3 4 5 6 7 8 9']) { const q = look(await paint.auto({ kind: 'words', seed: 2, text }, { w: 5, h: 7 })); out.push([text, q.solid, q.edge, q.w]); } const z = look(await paint.auto({ kind: 'nonsense' }, { w: 300, h: 100 })); out.push(['unknown kind', z.solid, z.edge, z.w]); return out;`);
  for (const [t, s, e, w] of odd) ok(s > 0.002 && !e && w > 700, 'words ' + JSON.stringify(t), (s * 100).toFixed(1) + '%');
  await b.run('await paint.auto({ kind: "heart", seed: 1 }, { w: 1000, h: 1400 })'); await sleep(7000);
  ok(await b.run(`const n = performance.now(); await paint.auto({ kind: 'heart', seed: 1 }, { w: 1000, h: 1400 }); window.warm = performance.now() - n; return true`), 'comes back after it was let go', Math.round(await b.run('return warm')) + ' ms');

  /* ---- by hand */
  for (const [w, h, phone, tag] of [[412, 915, true, 'phone'], [1280, 720, false, 'desk'], [915, 412, true, 'side']].filter((q) => !process.argv[3] || q[3] === process.argv[3])) {
    await b.size(w, h, phone); await b.go('dev/paint.html?none', 'window.ready');
    await b.run('openMode(); return 1'); ok(await b.until('paint.mode && paint.mode.pick', 90000), tag + ': paint mode opens');
    const seen = await b.run(`const R = (s) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()), out = [...R('.pc-top button, .pc-tool, .pc-acts button')].filter((r) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).length, small = [...R('.pc-tool, .pc-acts button, .pc-top button, .pc-col')].filter((r) => r.width < 43 || r.height < 43).map((r) => Math.round(r.width) + 'x' + Math.round(r.height)), f = R('.pc-face')[0]; return { out, small, face: [f.left, f.top, f.width, f.height] }`);
    ok(!seen.out, tag + ': every button is on the screen', seen.out || ''); ok(!seen.small.length, tag + ': big enough to press', seen.small.join(' '));
    const [fx, fy, fw, fh] = seen.face; console.log('      the face is ' + Math.round(fw) + ' x ' + Math.round(fh));
    const drag = async (pts) => { const P = pts.map(([x, y]) => [fx + x * fw, fy + y * fh]); if (phone) { await b.touch('touchStart', [P[0]]); for (const p of P.slice(1)) { await b.touch('touchMove', [p]); await sleep(16); } await b.touch('touchEnd', []); } else { const m = (type, p, buttons) => b.send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: type === 'mouseMoved' ? 'none' : 'left', buttons, clickCount: 1 }); await m('mouseMoved', P[0], 0); await m('mousePressed', P[0], 1); for (const p of P.slice(1)) { await m('mouseMoved', p, 1); await sleep(16); } await m('mouseReleased', P[P.length - 1], 0); } };
    const wave = (y, n = 26) => Array.from({ length: n }, (_, i) => [0.14 + (0.72 * i) / (n - 1), y + 0.035 * Math.sin(i * 0.75)]), amount = () => b.run(HELP + `const m = paint.mode; m.host.settle(); return look(m.host.R.exportImage({ transparent: true })).solid`), T = (i) => `.pc-tool:nth-child(${i})`;
    await drag(wave(0.3)); await sleep(400); const one = await amount(); ok(one > 0.01, tag + ': squirt paints', (one * 100).toFixed(1) + '%'); if (phone) ok((await b.run('return scrollY')) === 0, tag + ': the page did not scroll');
    await b.tap('.pc-col:nth-child(3)'); await b.tap(T(2)); await drag(wave(0.45)); const two = await amount(); ok(two > one, tag + ': spray adds', (two * 100).toFixed(1) + '%');
    await b.tap(T(3)); await drag(wave(0.58)); await b.tap('.pc-col:nth-child(4)'); await b.tap(T(4)); await drag([[0.3, 0.75], [0.27, 0.78], [0.22, 0.82], [0.2, 0.84]]); await sleep(700); await b.tap(T(5)); await drag(wave(0.68)); await b.tap(T(6)); await drag([[0.75, 0.8]].concat([[0.75, 0.8]])); await sleep(900);
    const six = await amount(); ok(six > two, tag + ': pellets, fling, drip and swirl add', (six * 100).toFixed(1) + '%');
    await b.shot(join(shots, `paint-mode-${tag}.jpg`));
    await b.tap(T(7)); await drag(wave(0.3)); await b.tap(T(8)); await drag(wave(0.45)); await drag(wave(0.45)); const wiped = await amount(); ok(wiped < six, tag + ': wipe takes away', (wiped * 100).toFixed(1) + '%');
    await b.tap('.pc-acts button:nth-child(1)'); await b.tap('.pc-acts button:nth-child(1)'); const back = await amount(); ok(Math.abs(back - wiped) > 0.002, tag + ': undo gives it back', (back * 100).toFixed(1) + '%');
    await b.tap('.pc-acts button:nth-child(2)'); ok((await amount()) < 0.0005, tag + ': clear'); await b.tap('.pc-acts button:nth-child(1)'); ok(Math.abs((await amount()) - back) < 0.01, tag + ': undo after clear');
    await b.until('paint.mode.asleep', 15000); ok(await b.run('return paint.mode.asleep'), tag + ': the loop sleeps when nothing moves');
    await b.tap('.pc-auto'); await sleep(300); ok(await b.until(`[...document.querySelectorAll('.pc-kind canvas')].every((c) => c.width > 20)`, 60000), tag + ': pictures in the list'); await b.shot(join(shots, `paint-mode-${tag}-auto.jpg`));
    await b.run(`document.querySelector('.pc-words').value = 'Poop on'; document.querySelector('.pc-words').oninput(); return 1`); await b.tap('.pc-kind:nth-child(4)'); await sleep(500); ok(await b.run('return paint.mode.painting'), tag + ': it paints itself while you watch'); ok(await b.until('!paint.mode.painting', 15000), tag + ': and gets done'); await sleep(300); await b.shot(join(shots, `paint-mode-${tag}-words.jpg`));
    await b.tap('.pc-done'); ok(await b.until('window.result !== undefined && !document.querySelector(".pc")'), tag + ': Done closes it');
    const r = await b.run(HELP + 'return result ? { ...look(result), empty: result.empty } : null'); ok(r && Math.abs(r.w / r.h - 5 / 7) < 0.004 && r.solid > 0.02 && r.any < 0.98 && r.empty === false, tag + ': a see-through picture of the right shape', r && `${r.w}x${r.h}, ${(r.solid * 100).toFixed(1)}%`);
    // again, over the last one: it is still there, and the wipe can take it
    await b.run('openMode(result); return 1'); await b.until('paint.mode && paint.mode.pick'); await b.tap('.pc-col:nth-child(6)'); await drag(wave(0.9)); await sleep(300); await b.tap('.pc-done'); await b.until('window.result !== undefined && !document.querySelector(".pc")');
    const more = await b.run(HELP + 'return look(result).solid'); ok(more > r.solid, tag + ': what was there is still there', (more * 100).toFixed(1) + '%');
    await b.run('openMode(result); return 1'); await b.until('paint.mode && paint.mode.pick'); await b.tap(T(8)); await drag(wave(0.5)); await sleep(200); await b.tap('.pc-done'); await b.until('window.result !== undefined && !document.querySelector(".pc")'); const less = await b.run(HELP + 'return look(result).solid'); ok(less < more, tag + ': old paint can be wiped', (less * 100).toFixed(1) + '%');
    await b.run('openMode(); return 1'); await b.until('paint.mode && paint.mode.pick'); await b.tap('.pc-top button'); ok(await b.until('window.result === null'), tag + ': Cancel gives null');
    await b.run('openMode(); return 1'); await b.until('paint.mode && paint.mode.pick'); await drag(wave(0.5)); await b.tap('.pc-top button'); ok(await b.run(`return !!document.querySelector('.pc-ask')`), tag + ': it asks before throwing paint away'); await b.tap('.pc-bin'); ok(await b.until('window.result === null'), tag + ': and then gives null');
    ok(!b.errors.length, tag + ': no errors', b.errors.slice(0, 4).join(' | '));
  }
} catch (err) { bad++; console.log('WRONG ' + err.stack, b.errors.slice(0, 5)); } finally { await b.close(); }
console.log(bad ? bad + ' WRONG' : 'all good'); process.exit(bad ? 1 : 0);
