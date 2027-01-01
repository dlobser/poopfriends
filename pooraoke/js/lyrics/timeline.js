// When the words are sung, whatever file they came from: a list of lines, each a list of syllables with a start and an end.
// Pure: no DOM. lrc.js and cdg.js build the lines, `at` answers for any moment, in any order.
//   line: { time, end (the last syllable is over), syl: [{ t0, t1, open 0..1 (how wide the mouth goes) }] }

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

const BRIDGE = 0.6;        // seconds: a gap shorter than this between two lines is a breath, not a rest (`singing` stays true, the mouth shuts)
const QUICK = 0.17;        // seconds: a mouth that opens and shuts faster than this only flickers, so quick syllables share one opening
const REST = 0.1;          // how open the mouth stays between two syllables of a line

/** the last entry of a sorted list whose `key` is at or before t, or -1 */
export function lastAt(list, t, key = 'time') {
  let lo = 0, hi = list.length - 1, found = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (list[mid][key] <= t) { found = mid; lo = mid + 1; } else hi = mid - 1; }
  return found;
}

/** quick syllables together, so that no opening is shorter than QUICK */
export function settle(syl) {
  const out = [];
  for (const s of syl) {
    const p = out[out.length - 1];
    if (p && s.t0 - p.t1 < 0.05 && (p.t1 - p.t0 < QUICK || s.t1 - s.t0 < QUICK * 0.6)) { p.t1 = Math.max(p.t1, s.t1); p.open = Math.max(p.open, s.open); } else out.push({ ...s });
  }
  return out;
}

export function createTimeline(lines) {
  const mouths = lines.map((l) => settle(l.syl));

  function mouthAt(i, t) {
    const list = mouths[i], k = lastAt(list, t, 't0');
    if (k < 0) return 0;
    const s = list[k], next = list[k + 1], d = s.t1 - s.t0, before = k && s.t0 - list[k - 1].t1 < 0.12 ? REST : 0;
    const after = next && next.t0 - s.t1 < 0.12 ? REST : 0;
    if (t >= s.t1) return after;
    const long = smooth((d - 0.3) / 0.6), top = s.open + (1 - s.open) * long;      // a long note goes as wide as the mouth does
    const up = Math.min(0.1, d * 0.4), down = Math.min(0.16, d * 0.45);
    const wob = long * 0.05 * Math.sin((t - s.t0) * 34) * smooth((t - s.t0 - 0.35) / 0.3);      // and trembles a little
    if (t < s.t0 + up) return before + (top - before) * smooth((t - s.t0) / up);
    if (t > s.t1 - down) return after + (clamp(top + wob) - after) * smooth((s.t1 - t) / down);
    return clamp(top + wob);
  }

  return {
    lines,
    at(t, out = {}) {
      const n = lines.length;
      out.hasWords = n > 0;
      if (!n || !Number.isFinite(t)) return Object.assign(out, { line: -1, singing: false, mouth: 0, wordsIn: Infinity, idleFor: Math.max(0, t || 0), first: n ? lines[0].time : 0, last: n ? lines[n - 1].end : 0 });
      const i = lastAt(lines, t), line = lines[i], next = lines[i + 1];
      out.line = i;
      out.first = lines[0].time; out.last = lines[n - 1].end;
      out.singing = !!line && (t < line.end || (!!next && next.time - line.end < BRIDGE));
      out.mouth = line && t < line.end ? mouthAt(i, t) : 0;
      out.wordsIn = out.singing ? 0 : next ? next.time - t : Infinity;
      out.idleFor = out.singing ? 0 : Math.max(0, t - (line ? line.end : 0));
      return out;
    },
  };
}
