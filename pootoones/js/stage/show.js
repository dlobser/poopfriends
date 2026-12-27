// Who goes, and when: the running gag of the film, planned a bar or two ahead so that it lands on the beat.
//
// On every first beat of a bar it looks at the bar in which somebody who sits down now would be done, and
// decides: does anybody go there? Loud parts more often than quiet ones, never two neighbours at once, and
// rather someone who plays a note on that very beat (then the noise and what comes with it are one thing). Now and then
// one strains and only air comes, and has to try again. The last bar of the whole song is the finale: all of
// them, together or one after the other down the line. When another part begins the mop comes by.
// Outside the film: nothing but a single one, once in a long while.

import { rand, pick, chance, weighted, clamp } from './set.js';

export function createShow({ dance, beat, poo, film = () => false, recording = () => false, stare = () => false }) {
  let nextAt = 0, lastAt = new Map(), stares = [], lastStare = -1e9, lastMop = -1e9, rounds = 0, round = null, lastPart = '', due = null, seen = 0, finaleAt = -1e9, blockTo = -1e9;
  const count = { squats: 0, teases: 0, finales: 0, stares: 0 };
  let log = [];

  function reset() { nextAt = 0; lastAt = new Map(); stares = []; lastStare = lastMop = -1e9; rounds = 0; round = null; lastPart = ''; due = null; seen = 0; finaleAt = blockTo = -1e9; log = []; for (const k of Object.keys(count)) count[k] = 0; }
  function stop() { stares = []; due = null; blockTo = finaleAt = -1e9; lastPart = ''; rounds = 0; round = null; }

  // Bars from this one (0) to the end of everything that goes round, and to the end of this part.
  function ahead(score, e) {
    const k = score.chain ? e.chainIndex : 0, part = score.seq[k];
    if (!part || part.id !== e.songId) return null;
    const left = Math.ceil((part.to - e.step) / 4);
    let all = left, secs = 0, bars = 0;
    for (let i = 0; i < score.seq.length; i++) { const q = score.seq[i]; if (!q) continue; const n = Math.ceil((q.to - q.from) / 4); bars += n; secs += (q.to - q.from) * q.dur; if (i > k) all += n; }
    const parts = score.seq.filter(Boolean).length;
    return { part, left, all, secs, bars, last: score.seq.slice(k + 1).every((x) => !x), parts };
  }
  const playsAt = (part, step, id) => (part.notes[step] ?? []).some((h) => h.at < 0.01 && h.ids.includes(id));

  function send(id, drop, ms, opt) {
    if (!dance.squat(id, drop, opt)) return false;
    lastAt.set(id, ms);
    count.squats++;
    if (opt.tease) count.teases++;
    log.push({ id, drop, at: ms, tease: opt.tease || 0, finale: !!opt.finale });
    if (log.length > 400) log.shift();
    return true;
  }
  // may this one go, with its drop on that beat? Not while somebody next to it is at it.
  const free = (id) => { const list = dance.order(), i = list.indexOf(id); return !dance.busy(id) && !dance.busy(list[i - 1]) && !dance.busy(list[i + 1]); };

  // A bar begins. d: its beat, ms: now.
  function bar(e, score, d, ms) {
    if (!dance.canPoo() || !dance.order().length) return;
    const info = ahead(score, e);
    if (!info) return;
    if (!film()) {
      if (ms > nextAt) { if (nextAt && !poo.any() && chance(0.4)) { const id = pick(dance.order()); send(id, drops(d), ms, {}); } nextAt = ms + rand(22000, 45000); }
      return;
    }
    seen++;
    const loud = dance.next()?.prof.loud ?? 4, B = beat.bar(), secs = beat.secs(), target = drops(d), over = Math.round((target - d) / B);
    const key = `${e.chainIndex}|${e.songId}`, started = e.step === info.part.from;
    if (started) { if (round !== null && (info.parts < 2 || (e.chainIndex ?? 0) === firstLink(score))) rounds++; round = key; }

    // between parts: the mop (after a finale it waits a bar, so that they can admire it)
    const enough = poo.total() >= Math.max(5, dance.order().length * 0.7), turn = started && lastPart && (key !== lastPart || info.parts < 2);
    lastPart = key;
    if ((turn && (enough || finaleAt > -1e9) && ms - lastMop > 9000) || (due !== null && d >= due)) {
      if (due === null && d < finaleAt + B * 1.9) due = d + B;
      else {
        const long = Math.max(4, Math.ceil(2.6 / (secs * B)) * B), from = d;
        due = null; finaleAt = -1e9; lastMop = ms;
        if (poo.startMop(from, from + long, (id) => dance.jump(id, ms))) blockTo = from + long;
      }
    }

    // the finale: the first beat of the very last bar (a short round only gets one now and then, or when it is being filmed)
    const every = recording() ? 1 : Math.max(1, Math.ceil(14 / Math.max(1, info.secs)));
    const last = info.all - 1 - over === 0 && (rounds + 1) % every === 0 && info.bars * B > dance.lead() + 1;
    if (last && dance.order().length > 1) { finale(target, ms, B); return; }
    if (finaleAt > d) return;                                     // it has been called: nobody goes before it
    if (info.all - 1 - over <= 2 && info.all - 1 - over > 0 && (rounds + 1) % every === 0 && info.bars > 4) { return; }     // a breath before it
    if (target < blockTo + 0.5 || ms + secs * B * 400 < nextAt || (target > blockTo && due !== null)) return;

    const big = clamp(loud / 14, 0, 1), step = info.part.from + ((e.step - info.part.from + over * 4) % (info.part.to - info.part.from));
    let n = big > 0.5 && dance.order().length > 4 && chance(0.6) ? 2 : 1;
    while (n--) {
      const id = weighted(dance.order().filter(free).map((x) => [x, Math.min(6, (ms - (lastAt.get(x) ?? ms - 30000)) / 5000) * (playsAt(info.part, step, x) ? 2.6 : 1)]));
      if (!id) break;
      const tease = seen > 4 && chance(0.16) && info.all - 1 - over > 2 ? Math.ceil((dance.lead() + 0.5) / B) * B : 0;
      const more = tease ? [] : chance(0.25 + big * 0.35) ? (chance(0.5) ? [0.5] : [0.5, 1]) : [];
      if (send(id, target, ms, { more, tease, proud: chance(0.65), big: tease ? 1.7 : chance(0.12) ? 1.45 : 1 }) && ms - lastStare > 4200 && chance(0.8)) {
        stares.push({ id, at: target + tease - Math.min(1.5, dance.lead()), drop: target + tease, till: target + tease + 2 });
      }
    }
    nextAt = ms + rand(0.75, 1.25) * (3200 - 2100 * big);
  }
  const firstLink = (score) => Math.max(0, score.seq.findIndex(Boolean));
  // The first downbeat that leaves time to sit down and strain.
  function drops(d) { const B = beat.bar(); return d + Math.ceil((dance.lead() + 0.2) / B) * B; }

  function finale(target, ms, B) {
    const list = dance.order(), wave = list.length > 3 && chance(0.5), left = chance(0.5);
    finaleAt = target;
    count.finales++;
    list.forEach((id, i) => {
      const k = left ? i : list.length - 1 - i, at = wave ? target + (k / list.length) * Math.min(2, B) * 0.75 : target;
      send(id, wave ? Math.round(at * 4) / 4 : at, ms, { more: chance(0.6) ? [0.5] : [0.5, 1], big: 1.25, finale: true });
    });
    stares = [{ id: null, at: target - Math.min(2, dance.lead()), drop: target, till: target + 2 }];
  }

  // Every frame: the camera's cues, and how many flies there ought to be.
  function tick(d, ms, progress) {
    if (!film()) return;
    for (let i = stares.length - 1; i >= 0; i--) {
      const s = stares[i];
      if (d < s.at) continue;
      if (d > s.drop - 0.5 || (s.id !== null && !dance.busy(s.id))) { stares.splice(i, 1); continue; }        // too late: the camera was busy with something else
      if (stare(s.id, beat.when(s.drop, ms), beat.when(s.till, ms))) { lastStare = ms; count.stares++; stares.length = 0; break; }
    }
    const n = poo.biggest();
    poo.flies(n < 3 ? 0 : progress > 0.62 ? 3 + Math.min(4, n >> 1) : n >= 9 ? 2 : 0);
  }
  // How far into the whole thing we are, 0..1 (a part that just goes round: the second time is late enough).
  function progress(score, e) {
    const i = ahead(score, e);
    if (!i) return 0;
    return i.last && i.parts > 1 ? 1 : i.parts < 2 && rounds > 1 ? 1 : 1 - i.all / Math.max(1, i.bars);
  }
  return { bar, tick, reset, stop, progress, count, log: () => log.slice(), block: () => blockTo };
}
