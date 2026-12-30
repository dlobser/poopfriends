// node dev/audio-test.mjs: every sound and tune is made, none is broken, too loud or silent, and nothing is heard of a deal. (How it sounds needs ears.)
import { readFileSync, readdirSync } from 'node:fs';
import { SR, rngFrom } from '../js/audio/dsp.js';
import { SOUNDS } from '../js/audio/sounds.js';
import { SCORES, TUNES, parse, renderTune } from '../js/audio/tunes.js';
import { NAMES, setClip } from '../js/audio/recordings.js';
import { createAudio } from '../js/audio/index.js';
let bad = 0, n = 0; const ok = (v, t) => { n++; if (!v) { bad++; console.log('WRONG', t); } }, look = (chs) => { let top = 0, e = 0, c = 0, nan = 0; for (const x of chs) for (const v of x) { if (!Number.isFinite(v)) nan++; top = Math.max(top, Math.abs(v)); e += v * v; c++; } return { top, rms: Math.sqrt(e / c), nan, secs: chs[0].length / SR }; };
const dir = new URL('../sounds/', import.meta.url), files = readdirSync(dir); for (const f of NAMES) { ok(files.includes(f + '.wav'), 'missing ' + f); const b = readFileSync(new URL(f + '.wav', dir)); setClip(f, b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); } ok(files.length === NAMES.length, 'a recording nobody uses');
for (const k in SOUNDS) { const [f, takes, steps] = SOUNDS[k]; let line = `${k.padEnd(7)}`; for (let s = 0; s < steps; s++) for (let t = 0; t < takes; t++) { const q = look(f(rngFrom(s * 100 + t + 1), s, t)); ok(!q.nan && q.top < .95 && q.top > .05 && q.secs < 5, `${k} ${s} ${t} ${JSON.stringify(q)}`); if (!t && s < 3) line += `  ${q.secs.toFixed(2)} s peak ${q.top.toFixed(2)}`; } console.log(line); }
for (const t of TUNES) { const S = SCORES[t]; for (const p of ['tune', 'reed', 'both', 'chords']) if (S[p]) ok(Math.abs(parse(S[p]).total - S.beats) < 1e-6 || (S.once && p !== 'chords' && parse(S[p]).total <= S.beats), `${t}.${p} is ${parse(S[p]).total} beats, not ${S.beats}`); const q = look(renderTune(t)); ok(!q.nan && q.top <= .8 && q.rms > .02, t + JSON.stringify(q)); console.log(`tune ${t}  ${q.secs.toFixed(1)} s peak ${q.top.toFixed(2)}`); }
const heard = createAudio({ context: {} }).listens; for (const s of ['deal', 'wave', 'wobble', 'fidget']) ok(!heard.includes(s), 'you can hear a ' + s);
console.log(bad ? `${bad} of ${n} WRONG` : `all ${n} right`); process.exit(bad ? 1 : 0);
