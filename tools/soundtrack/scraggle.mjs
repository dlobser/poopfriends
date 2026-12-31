// A looping .scraggle song -> an arrangement of about four minutes with an intro, a middle and an ending. Node only, no sound made here: the
// result is note data, which render-page.js hands to Scraggle Band's own engine. Nothing is faded or cut from a finished mix: parts come and go
// because their notes are, or are not, written.
//
//   A song file is a chain of parts ("a1 a2 b1 b2 lift1 ..."). a1+a2 are the two halves of one phrase: a UNIT. A MASK says who plays in a stretch of
//   a unit, by role: D drums, B bass, C chords and plucked accompaniment, K colour (bells round a tune), L the tune. 'CB DCB' = first half, second half.
import { readFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url);
const build = readFileSync(new URL('music/index.html', ROOT), 'utf8').match(/src="([^"]+)\/js\/main\.js"/)[1];
const { PRESETS, ladderSemis } = await import(new URL(`music/${build}/js/audio/presets.js`, ROOT));
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = (n) => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); };

// which note each recorded voice was made at, read out of the scripts that made the songs
const MAKERS = ['sketches/flushed/climb/dev/audio-make-themes.mjs', ...['poogolf', 'angrypoop2', 'poopuzzle', 'poohorde', 'poorace', 'poostudio'].map((g) => `${g}/dev/audio-make-songs.mjs`)];
const AT = {}, SUS = new Set(), UP = {}, SIX = new Set();       // SIX: songs in six-eight, written two half steps to a step
for (const f of MAKERS) {
  const src = readFileSync(new URL(f, ROOT), 'utf8'), game = f.split('/')[0];
  for (const [, name, at, rest] of src.matchAll(/(\w+): \{ at: '([A-G][#b]?\d)'([^}]*?)make/g)) { AT[name] = midi(at); if (/sus: true/.test(rest)) SUS.add(name); }
  for (const [, file, rest] of src.matchAll(/file: '([\w-]+)', tempo: \d+([^{\n]*)/g)) { const u = /up: (-?\d+)/.exec(rest); UP[`${game}/${file}`] = u ? +u[1] : 0; if (/pairs: true/.test(rest)) SIX.add(`${game}/${file}`); }
}
const VOICES = Object.keys(AT).sort((a, b) => b.length - a.length);
/** 'v-ukem', 'v-horn4#', 'v-pad6', 'i-bear' -> { voice, q (m, 7), cut (how many steps long it was recorded), black } */
export function parts(id) {
  if (!id.startsWith('v-')) return { voice: id, q: '', cut: 0, black: false };
  const body = id.slice(2).replace(/#$/, ''), voice = VOICES.find((v) => body.startsWith(v) && /^L?(m|7)?\d*$/.test(body.slice(v.length))) || body, rest = body.slice(voice.length).replace(/^L/, '');
  const q = rest.startsWith('m') ? 'm' : rest === '7' && !SUS.has(voice) ? '7' : ''; return { voice, q, cut: +(rest.replace(/^m/, '') || 0) * (q === '7' ? 0 : 1), black: id.endsWith('#') };
}
const DRUM = /^(i-(trike|fox|raccoon|hedgehog)|timp|chuff|chuf|slosh|slop)$/, BASS = /^(tuba|contra|upright|slap|bom|i-bear)$/, CHORD = /^(uke|pah|pad|nylon|pizz|pluck|chop|piano|clav|organ|squeeze|stacc|ooh|i-moose)$/, COLOUR = /^(glock|xylo|mbox|chime|marimba|celesta|toot|i-witch|i-cat|i-snail)$/;
const NO_PITCH = /^(i-(trike|fox|raccoon|hedgehog)|chuff|chuf|slosh|slop)$/;

/** phrases that are an introduction by nature: the first time they are the intro, not the tune */
const BARE = /^(drip|stomps?|paddle|snore|bare|tiptoe|chops|peek|count)$/;

const ALL = 'DBCKL';
export function readSong(path) {
  const b = readFileSync(new URL(path, ROOT)), m = b.readUInt32LE(12), p = JSON.parse(b.subarray(16, 16 + m).toString('utf8')).project;
  const chain = (p.chains || []).find((c) => c.id === p.currentChainId) || p.chains[0], links = chain.links.map((id) => p.songs.find((s) => s.id === id)), inst = Object.fromEntries(p.instruments.map((i) => [i.id, i]));
  const seconds = links.reduce((a, s) => a + s.steps.length * 60 / s.tempo, 0), game = path.split('/')[0], file = path.split('/').pop().replace('.scraggle', ''), up = UP[`${game}/${file}`] ?? 0;
  const units = []; for (const s of links) { const name = s.id.replace(/^s-/, ''), base = name.replace(/\d$/, ''), last = units.at(-1); if (/2$/.test(name) && last && last.name === base && last.half) { last.steps.push(...s.steps); last.half = false; } else units.push({ name: /1$/.test(name) ? base : name, half: /1$/.test(name), tempo: s.tempo, steps: [...s.steps] }); }
  const song = { path, file, up, inst, units, seconds };
  for (const u of units) {        // who has the tune here: with no other voice in the unit a bell IS the tune
    const ids = new Set(u.steps.flatMap((s) => s.cells.flatMap((c) => c.map((n) => n.inst)))), role = {}, v = (id) => parts(id).voice;
    for (const id of ids) role[id] = DRUM.test(v(id)) ? 'D' : BASS.test(v(id)) ? 'B' : CHORD.test(v(id)) ? 'C' : COLOUR.test(v(id)) ? 'K' : 'L';
    if (!Object.values(role).includes('L')) { const bells = [...ids].filter((id) => role[id] === 'K' && !/witch|cat|toot/.test(id)); if (bells.length) for (const id of bells) role[id] = 'L';
      else { const n = (id) => u.steps.reduce((a, s) => a + s.cells.reduce((k, c) => k + c.filter((x) => x.inst === id).length, 0), 0), strings = [...ids].filter((id) => role[id] === 'C').sort((a, b) => n(b) - n(a)); if (strings.length) for (const id of ids) if (v(id) === v(strings[0])) role[id] = 'L'; } }
    u.bare = BARE.test(u.name);
    u.role = role; u.bar = SIX.has(`${game}/${file}`) ? 3 : u.steps.length % 32 ? 6 : 8; u.dur = u.steps.length * 60 / u.tempo; u.notes = u.steps.reduce((a, s) => a + s.cells.reduce((k, c) => k + c.length, 0), 0);
  }
  return song;
}
/** the MIDI note of a note of the file (null: a drum) */
export function pitchOf(song, n) {
  const { voice, black } = parts(n.inst); if (NO_PITCH.test(voice)) return null; const i = song.inst[n.inst], fx = (n.fx || i.fx || {}).pitch || 0, bend = { [-2]: -12, [-1]: -7, 0: 0, 1: 7, 2: 12 }[fx];
  if (i.kind !== 'sample') { const r = (PRESETS[n.preset || i.preset] || {}).root; return r == null ? null : r + ladderSemis(n.pitch, r) + bend; }
  return AT[voice] == null ? null : AT[voice] + song.up + (black ? 1 : 0) + ladderSemis(n.pitch, 60) + bend;
}
/** the note of `song` for a voice at a pitch class near a height, made of the recordings the song has; the longest one there is */
function place(song, test, pc, near, { q = '', fx = {} } = {}) {
  let best = null;
  for (const i of Object.values(song.inst)) {
    if (!song.used.has(i.id)) continue; const p = parts(i.id); if (NO_PITCH.test(p.voice) || !test(p.voice, i) || p.q !== q) continue;
    for (let pitch = -5; pitch <= 7; pitch++) for (const bend of [0, -1, 1]) {
      const n = { inst: i.id, pitch, fx: { echo: 0, reverb: 0, crunch: 0, underwater: 0, wobble: 0, ...i.fx, ...fx, pitch: bend } }, m = pitchOf(song, n); if (m == null || ((m - pc) % 12 + 12) % 12) continue;
      const cost = Math.abs(m - near) + (Math.abs(pitch) > 4 ? 3 : 0) + (bend ? 2 : 0) - Math.min(4, p.cut) * 2.5; if (!best || cost < best.cost) best = { cost, note: n, midi: m };
    }
  }
  return best;
}
const mask = (u, text, part = 1, from = 0) => {       // -> steps of the unit with only the roles the mask names, stretch by stretch (cut on bar lines)
  const list = text.split(' '), N = u.steps.length;
  return u.steps.map((s, i) => {
    const k = list[Math.min(list.length - 1, Math.floor(Math.floor(i / u.bar) * u.bar / N * list.length))], has = (r) => k.includes(r);
    return { cells: s.cells.map((c) => c.filter((n) => has(u.role[n.inst]))) };
  });
};
const busy = (steps) => steps.reduce((a, s) => a + s.cells.reduce((k, c) => k + c.length, 0), 0);
/** no stretch of a masked unit may be empty: whoever the unit has is let back in, in this order */
function safe(u, text) {
  const list = text.split(' '), roles = new Set(Object.values(u.role)), N = u.steps.length / list.length;
  return list.map((m, i) => { for (const r of ['', 'B', 'C', 'L', 'D', 'K']) { const t = m + (m.includes(r) ? '' : r); if (r && !roles.has(r)) continue; const st = mask(u, t).slice(Math.floor(i * N), Math.floor((i + 1) * N)); let gap = 0, worst = 0, begun = false; for (const s of st) { if (s.cells.some((c) => c.length)) { gap = 0; begun = true; } else worst = Math.max(worst, ++gap * (begun ? 1 : 2)); } worst = Math.max(worst, gap * 2); if (busy(st) && worst * 60 / u.tempo < 1.6) return t; } return 'DBCKL'; }).join(' ');
}
const INTRO = { drums: 'D D DB DB DBC DBC DBCK DBCK', chords: 'C C CB CB CB DCB DCBK DCBK', bass: 'B B BC BC BCD BCD BCDK BCDK', bells: 'K KC KC KCB KCB KCB DCBK DCBK' };
/** what happens after the first time through, in turn: each over a stretch of some 15 seconds, one long phrase or two or three short ones */
const LATER = ['LKC LKC LKCB LKCB', 'BC DBC DBCK DBCKL', ALL, 'LDB LDB DBCKL DBCKL', 'LKCB LKCB DBCKL DBCKL', 'DBCK DBCKL DBCKL DBCKL', 'LB LBC DBCKL DBCKL', ALL, 'DB DBL DBCL DBCKL', 'LC LCB DBCKL DBCKL'];

/** the same for a small band: drums, bass and a tune, where leaving out the chords changes nothing */
const SPARSE = ['L L LB LB', 'B DB DB DBCKL', 'LD LD LDCK DBCKL', 'LB LB LB DBCKL', 'DB DB DBCK DBCKL', ALL, 'L LB LB LDB', 'D DB DB DBCKL', 'LDCK LDCK LBCK DBCKL', 'LB LB DBCKL DBCKL'];

/**
 * opts: intro (drums | chords | bass | bells), home: 'D' or 'Am' (the key the song sounds in), target (s), key (true: the last stretch goes up a semitone and that much faster,
 * as the game does when somebody is in trouble), end: name of the last unit, calm: name of the breakdown unit, sparse: a small band (SPARSE).
 */
export function arrange(song, opts = {}) {
  const { target = 240, home = 'C', up: lift = false } = opts, minor = home.endsWith('m'), pc = midi(home.replace('m', '') + '4') % 12, U = song.units;
  song.used = new Set(U.flatMap((u) => Object.keys(u.role)));
  const out = [], marks = [], hearts = U.map((u, i) => i).filter((i) => !U[i].bare); let t = 0;
  const add = (steps, tempo, seg) => { out.push({ tempo, steps, seg }); t += steps.length * 60 / tempo / (seg ? 2 ** (1 / 12) : 1); };
  const note = (what, u, m, pass) => marks.push({ at: +t.toFixed(3), what, unit: u ? u.name : null, dur: u ? +u.dur.toFixed(3) : 0, mask: m, pass });
  // ---- intro
  const first = U[0], style = INTRO[opts.intro || 'chords'].split(' '), bare = first.bare;
  if (first.dur < 11) { const m1 = safe(first, style.slice(0, 4).join(' ')), m2 = safe(first, style.slice(4).join(' ')); note('intro', first, m1, 0); add(mask(first, m1), first.tempo); note('intro', first, m2, 0); add(mask(first, m2), first.tempo); }
  else { const m = safe(first, style.filter((_, i) => i % 2 === 0).join(' ')); note('intro', first, m, 0); add(mask(first, m), first.tempo); }
  // ---- once through, as the game has it
  const once = U.slice(bare ? 1 : 0); for (const u of once) { note('through', u, ALL, 1); add(u.steps, u.tempo); }
  // ---- which phrase ends it: the last one (or the one named) whose last bar stands on the home note
  const lands = (u) => { for (let i = u.steps.length - u.bar; i < u.steps.length; i++) for (const c of u.steps[i].cells) for (const n of c) if (u.role[n.inst] === 'B' || /timp/.test(n.inst)) { const m = pitchOf(song, n); return m != null && m % 12 === pc; } return false; };
  const tuneful = U.filter((u) => !u.bare), end = tuneful.filter((u) => u.name === opts.end).at(-1) || tuneful.filter(lands).at(-1) || tuneful.at(-1), landed = lands(end);
  // ---- again, but different: from the quietest phrase, for as long as there is time
  const room = target - t - end.dur - 6, calm = U.findIndex((u) => u.name === opts.calm), quiet = calm >= 0 ? calm : hearts.reduce((a, i) => (U[i].notes / U[i].dur < U[a].notes / U[a].dur ? i : a), hearts[0]);
  const again = []; let left = room; for (let k = 0; k < 400; k++) { const u = U[(quiet + k) % U.length]; if (left < u.dur * .5) break; again.push(u); left -= u.dur; }
  if (again.length && again.at(-1).name === end.name && again.length > 1) { const other = tuneful.find((u) => u.name !== end.name); if (other) again[again.length - 1] = other; }
  const plan = opts.sparse ? SPARSE : LATER, blocks = []; for (const u of again) { const b = blocks.at(-1); if (b && b.dur + u.dur < 19) { b.units.push(u); b.dur += u.dur; } else blocks.push({ units: [u], dur: u.dur }); }
  blocks.forEach((b, k) => {
    const quarters = (k === blocks.length - 1 ? 'DBCK DBCKL DBCKL DBCKL' : plan[k % plan.length]).split(' '); let from = 0;
    for (const u of b.units) {              // the four quarters of the stretch, shared out over its phrases
      const list = [0, 1, 2, 3].map((q) => quarters[Math.min(quarters.length - 1, Math.floor((from + (q + .5) / 4 * u.dur) / b.dur * quarters.length))]), m = safe(u, list.join(' ')), seg = lift && k >= blocks.length - 2;
      note(k === 0 ? 'breakdown' : seg ? 'up a semitone' : 'again', u, m, 2); add(mask(u, m), u.tempo, seg ? 1 : 0); from += u.dur;
    }
  });
  // ---- the last time: the drums leave, the last two bars slow down
  { const m = safe(end, lift ? 'DBCKL DBCKL DBCKL LBCK' : 'DBCKL DBCKL BCKL LBC'), st = mask(end, m), n = st.length, b = end.bar, seg = lift ? 1 : 0; note('last time', end, m, 9);
    add(st.slice(0, n - 2 * b), end.tempo, seg); add(st.slice(n - 2 * b, n - b), end.tempo * .94, seg); add(st.slice(n - b, n - b / 2), end.tempo * .84, seg); add(st.slice(n - b / 2), end.tempo * .74, seg); }
  // ---- and home: the chord, a bell, and the chord again low down, left to ring
  const slow = end.tempo * .66, wet = { reverb: 2 }, q = minor ? 'm' : '', chordPc = pc, vs = { bass: (v) => BASS.test(v), timp: (v) => v === 'timp', chord: (v) => /^(uke|pah|pad|organ|squeeze|piano|ooh|chop)$/.test(v), pluck: (v) => /^(nylon|pizz|pluck|stacc|i-frog)$/.test(v), bell: (v) => /^(glock|celesta|chime|mbox|xylo|marimba|i-snail)$/.test(v), tune: (v) => !DRUM.test(v) && !BASS.test(v) && !CHORD.test(v) && !COLOUR.test(v) };
  const third = pc + (minor ? 3 : 4), fifth = pc + 7, get = (test, p, near, o) => { const r = place(song, test, ((p % 12) + 12) % 12, near, { ...o, fx: wet }); return r && Math.abs(r.midi - near) <= 14 ? r.note : null; };
  const pick = (...l) => { const seen = new Set(); return l.filter((n) => n && !seen.has(n.inst) && seen.add(n.inst)); }, kick = song.used.has('i-trike') ? { inst: 'i-trike', pitch: 0 } : null;
  const chord = get(vs.chord, chordPc, 62, { q }), low = get(vs.bass, pc, 38) || get(vs.timp, pc, 45), tune = get(vs.tune, pc, 72), over = get(vs.tune, third, 76), under = get(vs.tune, fifth, 67), plucks = [get(vs.pluck, pc, 60), get(vs.pluck, third, 64), get(vs.pluck, fifth, 67)], bell = get(vs.bell, pc, 84), bell2 = get(vs.bell, fifth, 79);
  const two = (a, b) => [...pick(a), ...(b ? [{ ...b, layer: 1 }] : [])], spread = [tune, over && !chord ? { ...over, layer: 1 } : null, !chord && under ? { ...under, layer: 2 } : null, plucks[0], plucks[1] && { ...plucks[1], layer: 1 }, plucks[2] && { ...plucks[2], layer: 2 }].filter(Boolean);
  const e = () => ({ cells: [[]] }), c = [e(), e(), e(), e(), e(), e(), e(), e(), e(), e(), e(), e()];
  c[0].cells[0] = [low, chord, ...spread, kick, song.used.has('timp') ? get(vs.timp, pc, 45) : null].filter(Boolean); c[2].cells[0] = two(bell2, null); c[4].cells[0] = [bell, chord && !bell ? chord : null].filter(Boolean);
  if (!bell && !chord) c[4].cells[0] = plucks.filter(Boolean).slice(0, 1);
  c[6].cells[0] = [low, chord, tune && over ? { ...tune } : null, plucks[0], plucks[2] && { ...plucks[2], layer: 1 }].filter(Boolean);
  marks.push({ at: +t.toFixed(3), what: 'home', unit: null, dur: +(12 * 60 / slow).toFixed(3), mask: '', pass: 9 }); const homeNotes = c.flatMap((s) => s.cells[0].map((n) => [n.inst, pitchOf(song, n)])); add(c, slow, lift ? 1 : 0); out.at(-1).home = true;
  // in words: neighbours that do the same thing are one stretch
  const words = []; let was = null; for (const m of marks) { const list = m.mask === ALL || !m.mask ? [ALL] : m.mask.split(' '); if (was && was.what === m.what && m.unit && !(m.what === 'again' && list[0].length < 5 && was.list.at(-1).length === 5)) { was.units.push(m.unit); was.list.push(...list); } else words.push(was = { what: m.what, units: m.unit ? [m.unit] : [], list }); }
  const say = (w) => { const l = w.list.map((x) => (x.length === 5 ? 'all' : x)).filter((x, i, a) => x !== a[i - 1]).join(' > '); return `${w.what}${w.units.length ? ': ' + w.units.join(' ') : ''}${w.units.length && l !== 'all' ? ` (${l})` : ''}`; };
  return { pieces: out, marks, seconds: t, loop: song.seconds, landed, homeNotes, words: words.map(say) };
}
/** a piece that plays once: the whole of it, as written, its last note ringing out */
export const once = (song) => { song.used = new Set(song.units.flatMap((u) => Object.keys(u.role))); return { pieces: song.units.map((u) => ({ tempo: u.tempo, steps: u.steps, seg: 0 })), marks: [], seconds: song.seconds, loop: song.seconds, words: ['as it is'] }; };
