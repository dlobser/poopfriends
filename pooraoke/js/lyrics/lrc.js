// Reading .lrc: "[mm:ss.xx]words", several stamps on a line, [offset:], and word times inside a line ("<mm:ss.xx>word").
// The reading follows the owner's old player (karaoke/lrc-parser.js); the word times and the syllables are new. Pure: no DOM.

const STAMP = '\\[\\d{1,3}:\\d{1,2}(?:[.:]\\d{1,3})?\\]';
const LEADING = new RegExp(`^\\s*((?:${STAMP}\\s*)+)(.*)$`), ONE = new RegExp(STAMP, 'g');
const INSIDE = /[<[](\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?[>\]]/g;
const seconds = (m, s, f) => +m * 60 + +s + (f ? +f / 10 ** f.length : 0);
const stampOf = (s) => { const m = /(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?/.exec(s); return seconds(m[1], m[2], m[3]); };

/* ------------------------------------------------------------------ syllables */
const WIDE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;              // one sign, one syllable
const SMALL = /[ゃゅょぁぃぅぇぉっャュョァィゥェォッー]/u;                                                 // except these, which belong to the one before
const VOWELS = /[aeiouyæœøıаеёиоуыэюяіїєαεηιουω]+/giu;
const LATIN = /[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}]/u;
const SAYS = /[\p{L}\p{N}]/u;                                                                          // something a voice can say (not "♪", not an emoji)

export function syllables(word) {
  if (!SAYS.test(word)) return 0;
  if (WIDE.test(word)) { let n = 0; for (const c of word) if (WIDE.test(c) && !SMALL.test(c)) n++; return Math.max(1, n); }
  if (!LATIN.test(word)) return Math.max(1, Math.round((word.match(/\p{L}/gu)?.length || 1) / 2.6));      // digits, or a script that does not write its vowels
  const w = word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}]/gu, '');
  let n = w.match(VOWELS)?.length || 0;
  if (n > 1 && /[^aeiouyl]e(s|d)?[^\p{L}]*$/u.test(word.normalize('NFC').toLowerCase()) && !/(ted|ded|ses|ces|zes|ges|xes|shes|ches)$/.test(w)) n--;    // hope, hoped, hopes; but wanted, buses
  return Math.max(1, n);
}
// how wide the mouth opens for a bit of a word: "ah" and "oh" wide, "ee" and "oo" narrow
const openFor = (text, k) => {
  const v = (text.normalize('NFD').toLowerCase().match(/[aeiouy]/g) || [])[k] || 'eao'[(text.length + k) % 3];
  return { a: 0.95, o: 0.85, e: 0.72, i: 0.62, y: 0.62, u: 0.58 }[v];
};

/* ------------------------------------------------------------------ one line's timing */
/** the old player's pace: a line holds the screen until the next one, but its sweep does not crawl across a long gap */
function sweepEnd(time, until, text) {
  let long = 0;
  for (const c of text) long += WIDE.test(c) ? 2.2 : 1;
  return time + Math.min(Math.max(0.4, until - time), Math.max(1, long * 0.13));
}

// words of a line: [{ c0, c1, t0, t1 }] (c: places in the text). `marks` are the word times of the file, if it has them
function timeWords(line, until) {
  const { text, marks } = line, words = [];
  if (marks.length) {
    const inside = marks.filter((m, i) => i < marks.length - 1 || m.c < text.length || marks.length === 1), stop = marks.length > 1 && marks[marks.length - 1].c >= text.length ? marks[marks.length - 1].t : 0;
    if (inside[0].c > 0 && text.slice(0, inside[0].c).trim()) inside.unshift({ c: 0, t: Math.min(line.time, inside[0].t) });
    const gaps = [];
    inside.forEach((m, i) => {
      const next = inside[i + 1], c1 = next ? next.c : text.length, n = Math.max(1, syllables(text.slice(m.c, c1)));
      let t1 = next ? next.t : stop;
      if (!next && !stop) { gaps.sort((a, b) => a - b); t1 = Math.min(Math.max(until, m.t + 0.3), m.t + n * Math.min(1.4, Math.max(0.4, (gaps[gaps.length >> 1] || 0.4) * 1.6))); }
      else if (!stop || next) gaps.push((t1 - m.t) / n);
      words.push({ c0: m.c, c1, t0: m.t, t1: Math.max(m.t + 0.05, Math.min(t1, m.t + 3 + n * 0.3)) });      // nobody holds a word for ever: the rest is a breath
    });
    return words;
  }
  const end = sweepEnd(line.time, until, text), parts = [];
  if (/\s/.test(text.trim()) || !WIDE.test(text)) for (const m of text.matchAll(/\S+\s*/gu)) parts.push([m.index, m.index + m[0].length]);
  else { let c = 0; for (const s of text) { parts.push([c, c + s.length]); c += s.length; } }
  // share the time by syllables and a little by letters, so the colour neither runs over long words nor stands on short ones
  const weigh = parts.map(([a, b]) => { const w = text.slice(a, b); return syllables(w) + 0.12 * [...w].length; }), all = weigh.reduce((a, b) => a + b, 0) || 1;
  let t = line.time;
  parts.forEach(([c0, c1], i) => { const t1 = t + (end - line.time) * weigh[i] / all; words.push({ c0, c1, t0: t, t1 }); t = t1; });
  return words;
}

function toSyllables(text, words) {
  const out = [];
  for (const w of words) {
    const s = text.slice(w.c0, w.c1), n = syllables(s);
    if (!n) continue;
    const each = Math.min((w.t1 - w.t0) / n, 0.3);                                  // in a long word the last syllable is the one that is held
    for (let k = 0; k < n; k++) out.push({ t0: w.t0 + each * k, t1: k === n - 1 ? w.t1 : w.t0 + each * (k + 1), open: openFor(s, k) });
  }
  return out;
}

/* ------------------------------------------------------------------ the file */
/**
 * -> [{ time, end (the sweep is over), until (the screen is free: the next stamp), text, words: [{ c0, c1, t0, t1 }], syl: [{ t0, t1, open }], timed }]
 * Only lines with something in them. Never throws: what cannot be read is left out.
 */
export function readLrc(source) {
  const found = []; let offset = 0;
  for (const raw of String(source ?? '').replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)) {
    const tag = /^\s*\[offset:\s*([+-]?\d+(?:\.\d+)?)\s*\]\s*$/i.exec(raw);
    if (tag) { offset = +tag[1] / 1000; continue; }
    const m = LEADING.exec(raw);
    if (!m) continue;                                                              // a blank line, or a tag such as [ar:]
    let text = '', last = 0; const marks = [];
    for (const w of m[2].matchAll(INSIDE)) { text += m[2].slice(last, w.index); last = w.index + w[0].length; if (!text.trim()) text = ''; marks.push({ c: text.length, t: seconds(w[1], w[2], w[3]) }); }
    text = (text + m[2].slice(last)).replace(/[\t\u00a0]/g, ' ');
    const lead = text.length - text.trimStart().length; text = text.trim();
    for (const k of marks) k.c = Math.min(text.length, Math.max(0, k.c - lead));
    const stamps = m[1].match(ONE).map(stampOf);
    for (const s of stamps) found.push({ time: s, text, marks: marks.map((k) => ({ c: k.c, t: k.t + s - stamps[0] })) });
  }
  // a positive [offset:] means the words come that much sooner
  for (const e of found) { e.time = Math.max(0, e.time - offset); for (const k of e.marks) k.t = Math.max(0, k.t - offset); }
  found.sort((a, b) => a.time - b.time);
  const all = [];
  for (const e of found) {                                                          // two at the same moment (a line and its translation) are one line in two rows
    const p = all[all.length - 1];
    if (p && e.time - p.time < 0.02) { if (e.text && e.text !== p.text && !p.text.includes('\n')) { if (p.text) p.text += '\n' + e.text; else { p.text = e.text; p.marks = e.marks; } } } else all.push(e);
  }
  const lines = [];
  all.forEach((e, i) => {
    if (!e.text) return;
    const until = i + 1 < all.length ? all[i + 1].time : e.time + 6;
    for (let k = 1; k < e.marks.length; k++) e.marks[k].t = Math.max(e.marks[k].t, e.marks[k - 1].t);
    const own = e.text.indexOf('\n'), words = timeWords(own < 0 ? e : { ...e, text: e.text.slice(0, own) }, until), syl = toSyllables(e.text, words);
    const time = Math.min(e.time, words[0].t0), end = Math.max(words[words.length - 1].t1, time + 0.05);
    lines.push({ time: e.marks.length ? words[0].t0 : time, shown: time, end, until: Math.max(until, end), text: e.text, words, syl, timed: e.marks.length > 0 });
  });
  lines.sort((a, b) => a.time - b.time);
  return lines;
}
