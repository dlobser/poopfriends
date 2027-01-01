// node pooraoke/dev/lyrics-test.mjs : reading .lrc and .cdg, and at(). Made-up words only. No DOM.
import { createLyrics, stageLines } from '../js/lyrics/index.js';
import { readLrc, syllables } from '../js/lyrics/lrc.js';
import { createCdg } from '../js/lyrics/cdg.js';
import { fakeCdg, WORDS, TIMED } from './lyrics-fake.mjs';

let bad = 0, n = 0;
const ok = (c, what) => { n++; if (!c) { bad++; console.log('  FAILED  ' + what); } };
const near = (a, b, e, what) => ok(Math.abs(a - b) <= e, `${what}: ${a} is not ${b}`);

{ // reading
  const l = readLrc('\uFEFF[ti:Nothing]\r\n[ar:Nobody]\n[00:01.5]one two\n[00:10.250][00:20:25] again \n\n[00:15.00]\n[01:02]sixty two\n[xx]junk\nplain\n[100:00.00]far');
  ok(l.length === 5, 'five lines, got ' + l.length);
  near(l[0].time, 1.5, 1e-9, 'tenths'); near(l[1].time, 10.25, 1e-9, 'thousandths'); near(l[2].time, 20.25, 1e-9, 'a colon before the fraction'); near(l[3].time, 62, 1e-9, 'no fraction'); near(l[4].time, 6000, 1e-9, 'three figures of minutes');
  ok(l[1].text === 'again' && l[2].text === 'again', 'two stamps, two lines'); near(l[1].until, 15, 1e-9, 'an empty line clears the screen');
  near(readLrc('[00:10.00]a b\n[offset:+500]')[0].time, 9.5, 1e-9, 'a positive offset is sooner, wherever it stands'); near(readLrc('[offset:-500]\n[00:10.00]a b')[0].time, 10.5, 1e-9, 'a negative one later'); near(readLrc('[offset:9000]\n[00:01.00]a')[0].time, 0, 1e-9, 'never before the start');
  ok(readLrc('').length === 0 && readLrc(null).length === 0 && readLrc('no stamps at all').length === 0, 'nothing in, nothing out');
  const two = readLrc('[00:05.00]mop mop\n[00:05.00]balai balai\n[00:09.00]end'); ok(two.length === 2 && two[0].text === 'mop mop\nbalai balai', 'a translation at the same moment is a second row');
  const long = readLrc('[00:10.00]plop goes it\n[00:40.00]next')[0]; ok(long.end < 12.5, 'no crawl across a gap: ' + long.end); near(readLrc('[00:10.00]a long enough line of words to sing\n[00:12.00]next')[0].end, 12, 1e-6, 'a quick line is done when the next begins');
}
{ // word times
  const [a, b] = readLrc(TIMED.split('\n').slice(0, 2).join('\n'));
  ok(a.text === 'Mop it up now' && a.timed, 'the stamps are not in the text: ' + a.text);
  ok(a.words.map((w) => a.text.slice(w.c0, w.c1)).join('|') === 'Mop |it |up |now', 'words'); near(a.words[1].t0, 2.4, 1e-9, 'a word time'); near(a.end, 4.4, 1e-9, 'the stamp at the end of the line ends it');
  ok(b.text === 'Slippery floor', 'a word in bits: ' + b.text); ok(b.words.length === 4, 'four stamps, four bits');
  const r = readLrc('[00:10.00][00:30.00]<00:10.00>la <00:10.50>lo'); near(r[1].words[1].t0, 30.5, 1e-9, 'word times move with a second stamp');
  near(readLrc('[offset:1000]\n[00:10.00]<00:10.00>la <00:10.50>lo')[0].words[1].t0, 9.5, 1e-9, 'and with the offset');
  const s = readLrc('[00:10.00]Hop [00:11.00]hop'); ok(s[0].text === 'Hop hop' && s[0].words.length === 2, 'square brackets inside a line are word times too');
}
for (const [w, k] of Object.entries({ plop: 1, toilet: 2, hope: 1, hoped: 1, wanted: 2, table: 2, banana: 3, rhythm: 1, the: 1, 'don\'t': 1, 'café': 2, '♪': 0, '🎤': 0, '99': 1, 'ばなな': 3, 'きゃ': 1, 'привет': 2, '바나나': 3 })) ok(syllables(w) === k, `syllables of ${w}: ${syllables(w)}, not ${k}`);

{ // at(): every song of ours, thirty minutes of nonsense, in order and out of order
  for (const [name, text] of [['lines', WORDS], ['words', TIMED]]) {
    const L = createLyrics(); L.load({ kind: 'lrc', text }); const lines = stageLines(readLrc(text)), end = lines[lines.length - 1].end;
    let last = -1, m0 = 0, jump = 0, opens = 0, up = false, shutAt = 0, quick = 0, seen = [];
    for (let t = -1; t < end + 10; t += 1 / 60) {
      const o = L.at(t, {}); seen.push(o);
      ok(o.line >= last && o.mouth >= 0 && o.mouth <= 1 && (o.singing ? o.wordsIn === 0 && o.idleFor === 0 : o.mouth === 0 && o.wordsIn > 0), `${name} at ${t}: ${JSON.stringify(o)}`); last = o.line;
      jump = Math.max(jump, Math.abs(o.mouth - m0)); m0 = o.mouth;
      if (!up && o.mouth > 0.45) { up = true; opens++; if (t - shutAt < 0.12) quick++; shutAt = t; } else if (up && o.mouth < 0.25) up = false;
    }
    const syl = lines.reduce((s, l) => s + l.syl.length, 0), sung = lines.reduce((s, l) => s + l.end - l.time, 0);
    ok(jump < 0.4, `${name}: the mouth jumps ${jump.toFixed(2)} in a frame`); ok(opens >= syl * 0.7 && opens <= syl, `${name}: ${opens} openings for ${syl} syllables`); ok(!quick, name + ': flickers');
    console.log(`  ${name}: ${lines.length} lines, ${syl} syllables, ${opens} openings, ${(opens / sung).toFixed(1)} a second, biggest step in a frame ${jump.toFixed(2)}`);
    let i = seen.length; while (i > 0) { i -= 37; if (i < 0) break; const t = -1 + i / 60; if (JSON.stringify(L.at(t, {})) !== JSON.stringify(seen[i])) { const o = L.at(t, {}); if (Math.abs(o.mouth - seen[i].mouth) > 0.02) ok(false, name + ': going backward gives something else at ' + t); } }
    const o = L.at(end + 5, {}); ok(o.wordsIn === Infinity && !o.singing && Math.abs(o.idleFor - 5) < 0.01, name + ': after the end'); near(o.last, end, 1e-9, name + ' last'); near(L.at(0, {}).first, lines[0].time, 1e-9, name + ' first');
    for (let k = 0; k < lines.length; k++) { ok(lines[k].up <= (lines[k].shown ?? lines[k].time), 'a line is up before it is sung'); ok(lines[k].gone >= Math.min(lines[k].end, lines[k + 1]?.up ?? 1e9) - 1e-9, 'and not gone while it is'); }
  }
  const L = createLyrics(), o = {}; for (const w of [null, undefined, {}, { kind: 'lrc' }, { kind: 'lrc', text: '' }, { kind: 'cdg' }, { kind: 'cdg', bytes: new ArrayBuffer(7) }, { kind: 'zzz' }]) { L.load(w); L.at(3, o); ok(!o.hasWords && o.line === -1 && !o.singing && o.mouth === 0 && o.wordsIn === Infinity, 'no words: ' + JSON.stringify(w)); L.draw(null, 10, 10, 1, {}); }
  L.load({ kind: 'lrc', text: '[00:01.00]♪\n[00:05.00]la' }); ok(L.at(1.5, {}).mouth === 0, 'nobody sings a note sign');
}
{ // held notes are wide, short ones less
  const L = createLyrics(); L.load({ kind: 'lrc', text: '[00:01.00]<00:01.00>pip <00:01.25>pip <00:01.50>looong<00:04.00>' });
  const top = (a, b) => { let m = 0; for (let t = a; t < b; t += 0.01) m = Math.max(m, L.at(t, {}).mouth); return m; };
  ok(top(1.5, 4) > 0.93 && top(1, 1.24) < 0.8 && L.at(3, {}).mouth > 0.85 && L.at(4.01, {}).mouth === 0, 'a long note: ' + [top(1, 1.24), top(1.5, 4), L.at(3, {}).mouth]);
}
{ // CD+G
  const f = fakeCdg(), g = createCdg(f.bytes), once = [];
  for (let t = 0; t < g.seconds; t += 0.5) { g.seek(t); once.push(g.pixels.slice()); }
  const same = (a, b) => a.every((v, i) => v === b[i]);
  let r = 7, wrong = 0; for (let i = 0; i < 200; i++) { r = (r * 1103515245 + 12345) & 0x7fffffff; const k = r % once.length; g.seek(k * 0.5); if (!same(g.pixels, once[k])) wrong++; }
  ok(!wrong, wrong + ' of 200 seeks gave another picture');
  const t0 = performance.now(); for (let i = 0; i < 60; i++) g.seek(i % 2 ? 1 : g.seconds - 0.1); console.log(`  cdg: a seek from one end to the other ${((performance.now() - t0) / 60).toFixed(2)} ms`);
  ok(g.lines.length === f.lines.length, `${f.lines.length} wiped lines, found ${g.lines.length}`);
  g.lines.forEach((l, i) => { near(l.time, f.lines[i].from, 0.05, `wipe ${i} begins`); near(l.end, f.lines[i].to, 0.4, `wipe ${i} ends`); });
  const L = createLyrics(); L.load({ kind: 'cdg', bytes: f.bytes.buffer }); const a = f.lines[0], b = f.lines[2];
  ok(L.at((a.from + a.to) / 2, {}).singing && !L.at(a.from - 0.3, {}).singing, 'singing while it wipes'); near(L.at(b.from - 2, {}).wordsIn, 2, 0.06, 'wordsIn'); let m = 0; for (let t = a.from; t < a.to; t += 0.02) m = Math.max(m, L.at(t, {}).mouth); ok(m > 0.6, 'the mouth opens');
  const rgba = new Uint8ClampedArray(300 * 216 * 4); g.seek(a.to + 0.1); g.paint(rgba); let clear = 0, solid = 0, dark = 0; for (let i = 0; i < rgba.length; i += 4) { if (!rgba[i + 3]) clear++; else if (rgba[i + 3] === 255) solid++; else dark++; }
  ok(clear > 300 * 216 * 0.6 && solid > 500 && dark > solid * 0.5, `clear ${clear}, letters ${solid}, edge ${dark}`);
  const part = new Uint8ClampedArray(rgba.length), fresh = new Uint8ClampedArray(rgba.length); g.seek(0); for (let t = 0; t < g.seconds; t += 1 / 60) { g.seek(t); g.paint(part); } g.repaint(); g.paint(fresh); ok(same(part, fresh), 'painting only what changed gives the same picture');
  const junk = new Uint8Array(24 * 900); for (let i = 0; i < junk.length; i++) { r = (r * 1103515245 + 12345) & 0x7fffffff; junk[i] = r >> 8; if (i % 24 === 0) junk[i] = 9; } const j = createCdg(junk); j.seek(2); j.paint(new Uint8ClampedArray(rgba.length));
}
console.log(bad ? `${bad} of ${n} checks FAILED` : `all ${n} checks passed`); process.exit(bad ? 1 : 0);
