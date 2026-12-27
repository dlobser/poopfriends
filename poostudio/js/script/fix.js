// A line that did not work -> the nearest lines that would. Three ways, best first: put the spelling right and read it again; keep the part that
// made sense; the whole lines most like it. Every suggestion has been read by the parser before it is offered.
import * as W from './words.js';
import { ANIMALS, ANIMAL_IDS, PROPS, PROP_IDS, ACT_IDS, POOP_IDS } from '../core/catalog.js';
import { parseLine, tokenize, vocabulary } from './parse.js';

/** How many slips of the finger between two words (a swap of neighbours counts as one). Gives up above `max`. */
export function distance(a, b, max = 9) {
  const n = a.length, m = b.length; if (Math.abs(n - m) > max) return max + 1; if (a === b) return 0;
  let p2 = [], p1 = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const c = [i]; let low = i;
    for (let j = 1; j <= m; j++) { let v = Math.min(p1[j] + 1, c[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1); c[j] = v; if (v < low) low = v; }
    if (low > max) return max + 1; p2 = p1; p1 = c;
  }
  return p1[m];
}
const slack = (w) => (w.length <= 2 ? 0 : w.length <= 4 ? 1 : w.length <= 7 ? 2 : 3);

const COMMON = new Set('the to from in on at off left right middle top bottom far is a and with walks runs sneaks hops enters exits leaves poops turns looks says shouts whispers thinks sings laughs cries dances farts faints waves sits sleeps eats throws gives picks up us around away appears disappears camera caption title music set sound wait beat seconds bathroom kitchen garden sewer toilet slowly quickly for'.split(' '));
let VOCAB = null;

/** Everything a friend can be told to do, as the end of a line ("$" is another friend). */
const TAILS = (() => {
  const t = ['enters from the left', 'enters from the right', 'runs in from the left', 'runs in from the right', 'sneaks in from the left', 'drops in from the top', 'drops in from the top left', 'rises through the floor', 'walks to the middle', 'walks to the left', 'walks to the right', 'walks to $', 'walks to the toilet', 'runs to the middle', 'hops to the middle', 'waddles to the right', 'sneaks to $',
    'runs off to the left', 'runs off to the right', 'walks off to the left', 'exits left', 'exits right', 'leaves', 'turns left', 'turns right', 'turns around', 'turns away', 'turns to face us', 'turns toward $', 'looks at us', 'looks at $', 'looks up', 'looks down', 'looks left', 'looks right',
    'says: not again', 'shouts: CODE BROWN!', 'whispers: act normal', 'thinks: oh no', 'sings: la la la', 'poops to the left', 'poops to the right', 'poops on $', 'poops on the toilet', 'slips on the poop', 'sits on the toilet', 'sits on the box'];
  for (const p of POOP_IDS) t.push(p === 'poop' ? 'poops' : p === 'squirt' ? 'does a squirt' : 'poops ' + W.POOP_NOUNS[p][0]);
  for (const a of ACT_IDS) t.push(W.ACT_WORDS[a][0]); for (const a of ['waves at $', 'points at $', 'laughs at $', 'falls in love with $']) t.push(a);
  for (const h in W.TOUCH_WORDS) t.push(W.TOUCH_WORDS[h][0] + ' $');
  for (const p of W.HOLDABLE) t.push('picks up the ' + W.propName(p), `throws the ${W.propName(p)} at $`, `gives the ${W.propName(p)} to $`); for (const p of W.FOOD) t.push('eats the ' + W.propName(p));
  return t;
})();
const LINES = ['camera pushes in on $', 'camera cuts to $', 'camera follows $', 'camera pans to the left', 'camera pulls back', 'camera shakes', 'camera goes wide', 'wait a beat', 'wait 2 beats', 'wait 3 seconds', 'title: The Incident', 'caption: Later that day', 'the sign says: wet floor',
  ...Object.keys(W.SET_WORDS).map((s) => 'set: ' + s), ...Object.keys(W.TUNE_WORDS).map((s) => 'music: ' + s), 'sound: thunder', ...PROP_IDS.flatMap((p) => { const a = (/^[aeiou]/.test(W.propName(p)) ? 'an ' : 'a ') + W.propName(p); return [`${a} appears on the right`, `${a} appears`, `the ${W.propName(p)} disappears`]; })];
const words = (s) => tokenize(s).map((t) => t.w);
const SPLIT = new Map(); const split = (s) => { let w = SPLIT.get(s); if (!w) SPLIT.set(s, (w = words(s))); return w; };

/** How alike two lots of words are, 0..1; the first word (the verb) counts most. */
function alike(a, b) {
  if (!a.length || !b.length) return 0; let sum = 0, all = 0;
  a.forEach((w, i) => { let best = 0; for (const v of b) { const long = Math.max(w.length, v.length), d = distance(w, v, Math.ceil(long / 2)); best = Math.max(best, 1 - d / long, v.startsWith(w) && w.length > 1 ? 0.8 : 0); if (best === 1) break; } const k = i ? 1 : 2.2; sum += (best > 0.5 ? best : best * 0.3) * k; all += k; });
  return sum / all - Math.max(0, b.length - a.length) * 0.03;
}

/**
 * `p` is what parseLine gave for a line that failed; `ctx`: { names, sound, tell, near: [ids of friends to use for "somebody"] }.
 * -> up to four whole lines, nearest first.
 */
export function suggest(p, ctx) {
  const { names, sound, tell } = ctx, out = [], body = p.body || p.text.trim(), lead = p.together ? 'meanwhile ' : '';
  const offer = (line, tidy = false) => { if (out.length >= 4 || !line) return false; const full = (lead + line).trim(), r = parseLine(full, names, sound); if (r.kind === 'error' || r.kind === 'blank' || r.kind === 'comment' || r.nodes.some((n) => n.free)) return false; const s = tidy ? tell(r) : full; if (s && !out.includes(s) && s.toLowerCase() !== p.text.trim().toLowerCase()) out.push(s); return true; };
  if (p.whole) { const w = String(p.word || '').trim().toLowerCase(); const far = (l) => { const id = l.split(': ')[1], all = [id, ...(W.SET_WORDS[id] || []), ...(W.TUNE_WORDS[id] || [])]; return Math.min(...w.replace(/^the /, '').split(/\s+/).concat(w).flatMap((x) => all.map((y) => distance(x, y) / Math.max(x.length, y.length, 1)))); }; (w ? [...p.whole].sort((a, b) => far(a) - far(b)) : p.whole).slice(0, 4).forEach((l) => offer(l)); return out; }
  if (!VOCAB) VOCAB = [...vocabulary()];
  const toks = tokenize(body), nameWords = new Set(); for (const k of names.map.keys()) k.split(' ').forEach((w) => nameWords.add(w));
  const known = ctx.known || (ctx.known = new Set([...VOCAB, ...nameWords, ...['of', 'by', 'him', 'her', 'them', 'they', 'he', 'she', 'it', 'his', 'their', 'an', 'be', 'near', 'down', 'over', 'has', 'does', 'go', 'goes']]));
  const subject = toks.length ? subjectOf(body, names) : null, someone = (ctx.near || []).find((id) => !subject || id !== subject.id) || ANIMAL_IDS.find((id) => (!subject || id !== subject.id)), other = names.show[someone];

  // somebody nobody has heard of: perhaps a slip for a name; perhaps somebody new
  let stranger = '';
  if (p.bad === 'name') {
    const said = words(p.stranger).join(''), l = [...names.map].map(([k, id]) => ({ id, d: distance(said, k.replace(/ /g, ''), 3) })).sort((a, b) => a.d - b.d)[0], rest = body.slice(p.strangerEnd);
    if (l && l.d <= Math.max(1, slack(said))) offer(names.show[l.id] + rest);
    const free = ANIMAL_IDS.find((id) => !names.given.has(id) && !(ctx.near || []).includes(id));
    if (free && p.stranger.split(/\s+/).length <= 2) stranger = `${p.stranger} the ${ANIMALS[free].words[0]}${rest}`;      // gives them a part, for the whole film
  }
  const wrong = []; toks.forEach((t, i) => { if (!known.has(t.w) && !/^\d/.test(t.w) && !W.isVerb(t.w)) wrong.push(i); });
  const spell = (idx) => { const w = toks[idx].w, m = slack(w), l = []; if (!m) return l; for (const v of known) { const d = distance(w, v, m); if (d <= m) l.push({ v, d: d - (COMMON.has(v) ? 0.6 : 0) - (nameWords.has(v) && !idx ? 0.7 : 0) - (v[0] === w[0] ? 0.3 : 0) - (v.length === w.length ? 0.1 : 0) }); } return l.sort((a, b) => a.d - b.d).slice(0, 5).map((x) => x.v); };
  if (wrong.length && wrong.length <= 4 && !p.crash) {
    let lists = [[]]; for (const i of wrong) { const c = spell(i); if (!c.length) { lists = []; break; } const next = []; for (const l of lists) for (const v of c) next.push([...l, v]); lists = next.slice(0, 40); }
    let tries = 0; for (const l of lists) { if (out.length >= 2 || tries++ > 24) break; let s = body; for (let k = wrong.length - 1; k >= 0; k--) { const t = toks[wrong[k]]; s = s.slice(0, t.s) + l[k] + s.slice(t.e); } offer(s, true); }
  }
  if (p.fixes) for (const f of p.fixes) { if (Array.isArray(f)) offer(`${subject ? subject.name : other} ${f[0]}`); else if (f[0] === '!') offer(f.slice(1)); else offer(`${subject ? subject.name : other} ${f.replace('$', other)}`); }
  if (stranger && parseLine(stranger, ctx.withName(stranger), sound).kind !== 'error') out.splice(1, 0, lead + stranger);
  // the front of the line that did make sense
  if (p.leftover && p.char > 0) offer(body.slice(0, p.char).replace(/[\s,]+$/, ''), true);
  // the lines most like it
  if (out.length < 3 && toks.length) {
    const rest = subject ? words(body.slice(subject.e)) : words(body), who = subject ? subject.name : names.show[(ctx.near || [])[0]] || names.show[ANIMAL_IDS[0]], l = [];
    if (rest.length || subject) { for (const t of TAILS) l.push([alike(rest, split(t)) + (subject ? 0.05 : -0.1), `${who} ${t.replace('$', other)}`]); if (!subject) for (const t of LINES) l.push([alike(rest, split(t)), t.replace('$', who)]); }
    if (!rest.length && subject) for (const t of ['walks to the middle', 'poops', 'says: not again']) offer(`${who} ${t}`);
    l.sort((a, b) => b[0] - a[0]); const floor = out.length ? 0.62 : 0.4; for (const [s, line] of l.slice(0, 6)) if (s >= floor && out.length < 3) offer(line);
    if (!out.length && subject) for (const t of ['walks to the middle', 'poops', 'says: not again']) offer(`${who} ${t}`);
  }
  return out;
}
/** The friend a line starts with, and where their name ends. */
function subjectOf(body, names) {
  const t = tokenize(body); let i = t[0] && /^(the|a|an)$/.test(t[0].w) ? 1 : 0;
  for (let n = Math.min(names.maxWords, t.length - i); n >= 1; n--) { const id = names.map.get(t.slice(i, i + n).map((q) => q.w).join(' ')); if (id) return { id, name: names.show[id], e: t[i + n - 1].e }; }
  if (t[i]) for (const id of ANIMAL_IDS) if (ANIMALS[id].words.includes(t[i].w)) return { id, name: names.show[id], e: t[i].e };
  return null;
}
