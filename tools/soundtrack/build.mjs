// The Poop Friends soundtrack.   node tools/soundtrack/build.mjs            everything (the dev server must run: http://127.0.0.1:8377/)
//                                node tools/soundtrack/build.mjs Flushed    one game (part of its name is enough); --only=3,7 for track numbers; --missing for those not there yet
// Writes soundtrack/*.mp3, soundtrack/measurements.json and soundtrack/README.md, track by track: a run that is stopped leaves whole tracks behind.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALBUM } from './album.mjs';
import { readSong, arrange, once } from './scraggle.mjs';
import { loadTunes, arrangeTune, onceTune } from './tunes.mjs';
import { PLANS } from './fighter.mjs';
import { encode, check, passes, trim, join2 } from './encode.mjs';
import { open } from './browser.mjs';
import { writeReadme } from './readme.mjs';
const OUT = fileURLToPath(new URL('../../soundtrack/', import.meta.url)), DATA = join(OUT, 'measurements.json'), args = process.argv.slice(2), want = args.find((a) => !a.startsWith('--')), only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',').map(Number), missing = args.includes('--missing');
const STAGE = { flushed: [{ frog: -1, moose: -1, hedgehog: -1, cat: -1, snail: 1, raccoon: 1, witch: 1, bat: 1 }, .65], other: [{ moose: -1, cat: -1, snail: 1, bat: 1 }, .6] };
mkdirSync(OUT, { recursive: true }); const scratch = process.env.SOUNDTRACK_TMP || mkdtempSync(join(tmpdir(), 'pfsound-work-')); mkdirSync(scratch, { recursive: true });
const load = () => (existsSync(DATA) ? JSON.parse(readFileSync(DATA, 'utf8')) : {}), pad = (n) => String(n).padStart(2, '0'); let web = null; const page = async () => (web ||= await open());
const nameOf = (t, n) => `${pad(n)} - ${t.game} - ${t.title.replace(/[:?"<>|*\\/]/g, (c) => (c === ':' ? ' -' : ''))}.mp3`;

async function make(t) {          // -> { chs, rate, marks, cut, words, loop }
  if (t.kind === 'song') {
    const parts = []; let last; for (const f of t.files) { const s = readSong(f), a = t.once ? once(s) : arrange(s, t), [stage, spread] = STAGE[t.stage || 'other'], r = await (await page()).render('song', { path: f, pieces: a.pieces, stage, spread }), c = trim(r.chs, r.rate); parts.push(c.chs); last = { ...a, rate: r.rate, cut: c.cut, marks: a.marks.map((m) => ({ ...m, at: m.at + r.lead })), ms: r.ms }; }
    return { ...last, chs: join2(parts), words: t.once ? [t.files.length > 1 ? 'as they are, one after another' : 'as it is'] : last.words };
  }
  if (t.kind === 'tune') { const mod = await loadTunes(t.dir, scratch), list = t.names.map((n) => (t.once ? onceTune(mod, n) : arrangeTune(mod, n, t))), cuts = list.map((l) => trim(l.chs, l.rate)); return { ...list.at(-1), chs: join2(cuts.map((c) => c.chs)), cut: cuts.at(-1).cut, words: t.once ? ['as they are, one after another'] : list[0].words }; }
  if (t.kind === 'fighter') { const p = PLANS[t.plan](), r = await (await page()).render('fighter', { bars: p.bars }), c = trim(r.chs, r.rate), marks = p.marks.map((m) => ({ ...m, at: r.at[m.bar], dur: (r.at[m.bar + m.bars] ?? r.at.at(-1)) - r.at[m.bar], mask: '' })); return { chs: c.chs, rate: r.rate, cut: c.cut, marks, words: p.marks.map((m) => m.what + (m.unit && m.unit !== m.what ? ` (${m.unit})` : '')), loop: 0, live: r.live }; }
  if (t.kind === 'belt') return (await import('./belt.mjs')).make(t, page, scratch);
  throw new Error('what is a ' + t.kind);
}
try {
  for (const [i, t] of ALBUM.entries()) {
    const n = i + 1, file = nameOf(t, n); if (want && !t.game.toLowerCase().includes(want.toLowerCase())) continue; if (only && !only.includes(n)) continue; if (missing && existsSync(join(OUT, file))) continue;
    const t0 = Date.now(), out = join(OUT, file), key = `${t.game} - ${t.title}`; for (const f of readdirSync(OUT)) if (f.endsWith('.mp3') && f !== file && f.slice(f.indexOf(' - ') + 3) === file.slice(5)) rmSync(join(OUT, f));      // the number changed
    try {
      const m = await make(t), p = t.once ? null : passes(m.chs, m.rate, m.marks, m.cut), e = encode({ chs: m.chs, rate: m.rate, out, scratch, tags: { title: t.title, artist: 'Poop Friends', album_artist: 'Poop Friends', album: 'Poop Friends: The Soundtrack', track: `${n}/${ALBUM.length}`, date: '2026', genre: 'Soundtrack', comment: `${t.game}: ${t.where}` } }), c = check(out, { looped: !t.once, expect: m.chs[0].length / m.rate });
      if (p && p.sameShare > .5) c.fails.push(`${Math.round(p.sameShare * 100)} % of the later passes is the same as the first`); if (e.peak > -1) c.fails.push(`true peak ${e.peak} dB`); if (Math.abs(e.lufs + 16) > 1.05) c.fails.push(`loudness ${e.lufs} LUFS`);
      const all = load(); all[key] = { game: t.game, title: t.title, where: t.where, once: !!t.once, loopSeconds: +(m.loop || 0).toFixed(1), arrangement: m.words, made: new Date().toISOString(), ...c, lufs: e.lufs, range: e.range, truePeak: e.peak, gain: e.gain, limited: e.limited, sameShare: p ? p.sameShare : null, passes: p ? p.later : undefined, marks: t.once ? undefined : m.marks.map((k) => [+(k.at - m.cut).toFixed(1), k.what, k.unit]) }; writeFileSync(DATA, JSON.stringify(all, null, 1)); writeReadme(ALBUM, OUT, nameOf, load());
      console.log(`${file}  ${Math.floor(c.seconds / 60)}:${pad(Math.floor(c.seconds % 60))}  ${e.lufs} LUFS (LRA ${e.range})  peak ${e.peak}${e.limited ? `  limited ${e.limited}` : ''}  first2 ${c.first2} mid ${c.middle} last5 ${c.last5}  hole ${c.hole} tail ${c.tail}  same ${p ? p.sameShare : '-'}  ${c.kbps}k  ${((Date.now() - t0) / 1000).toFixed(0)} s${m.landed === false ? '  [no home bass]' : ''}${c.fails.length ? '  FAILED: ' + c.fails.join('; ') : ''}`);
    } catch (err) { console.log(`${file}  NOT MADE: ${err.stack || err}`); process.exitCode = 1; }
  }
} finally { if (web) await web.close(); if (!process.env.SOUNDTRACK_TMP) rmSync(scratch, { recursive: true, force: true }); }
