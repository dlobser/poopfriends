// The choreographer: who dances what, from the notes. Pure: no drawing, no DOM; numbers in, numbers out.
//
// It knows the score (rare.js readScore) and the beat (clock.js createBeat), and says for every figure on
// every frame what to do: { move, phase, energy, face, lean, hit, look }, ready for band's actor.set().
//
//   The plan.  Made on the first step of a part and again every 4 bars (8 when the bars are short): one
//     groove each, kept until the next plan. Busy players get a lively one, others a gentler one. When most
//     of the band plays (a chorus) everybody gets the SAME one, in step, neighbours mirrored.
//   The bar.  Drummers dance through. Whoever carries a tune dances while its phrase goes on, and stands
//     and listens when it has two bars or more of rest.
//   The note.  Someone with only a note now and then stands there and does something ON the note: a jump,
//     a clap, or, when a long silence follows, a pose that is held into it.
//   The business.  squat(): strain, drop on the beat it was asked for, a wiggle, and a proud look at it.
//     Neighbours lean away and stare.
// All of it is timed in beats, so nothing has to be corrected when the tempo changes.

const DRUMS = new Set(['kick', 'snare', 'hat', 'shaker']);
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

export function createDance({ moves, beat, familyOf = () => '', suits = () => null, rnd = Math.random, onDrop = () => {}, onDone = () => {} }) {
  const who = new Map();         // id -> what it is up to
  let order = [], score = null, plan = null, bars = 0, lastBar = null, playing = false;
  const chance = (p) => rnd() < p;

  // ---------- the library ----------
  const M = () => moves() ?? {};
  const fits = (m, ch) => { const f = m.for ?? m.who ?? m.characters; return !f || (Array.isArray(f) ? f.includes(ch) : f === ch); };
  const kind = (k, ch) => Object.keys(M()).filter((id) => M()[id].kind === k && (!ch || fits(M()[id], ch)));
  // What suits this one (band's REPERTOIRE, when there is one): its own grooves, and its favourite accent.
  function grooves(id) {
    const all = kind('groove', who.get(id).character), own = suits(id)?.grooves?.filter((g) => all.includes(g));
    return own?.length ? own : all;
  }
  const beatsOf = (id, d = 2) => Math.max(0.25, M()[id]?.beats || d);
  const has = (id) => !!M()[id];
  const named = (id, k) => (has(id) ? id : kind(k)[0] ?? '');
  // one of `ids` whose energy is near e, not one of `not` if that can be helped
  function choose(ids, e, not = []) {
    let total = 0;
    const w = ids.map((id) => { const d = ((M()[id].energy ?? 0.5) - e) / 0.24, v = (Math.exp(-d * d) + 0.03) * (not.includes(id) ? 0.04 : 1); total += v; return v; });
    let r = rnd() * total;
    for (let i = 0; i < ids.length; i++) { r -= w[i]; if (r <= 0) return ids[i]; }
    return ids[ids.length - 1] ?? '';
  }

  // ---------- the cast ----------
  function cast(list) {          // [{ id, character }], left to right
    order = list.map((x) => x.id);
    const keep = new Set(order);
    for (const id of who.keys()) if (!keep.has(id)) who.delete(id);
    list.forEach((x, i) => {
      let a = who.get(x.id);
      if (!a) {
        a = { id: x.id, base: '', from: 0, over: null, poo: null, hitAt: -1e9, face: 1, energy: 0.5, used: [], accent: '', pose: '', role: 'idle', glance: 0, look: { x: 0, y: 0 }, lean: 0, seed: rnd() * 100, away: null };
        who.set(x.id, a);
      }
      a.i = i; a.character = x.character; a.drum = DRUMS.has(familyOf(x.character));
      if (playing && plan && !a.base) dress(a);
    });
  }

  // ---------- reading the part ----------
  // Notes of every player in the part that is sounding: per bar, and the steps they are on.
  function profile(part) {
    const out = new Map();
    let loud = 0;
    for (let s = part.from; s < part.to; s++) for (const hit of part.notes[s] ?? []) for (const id of hit.ids) {
      let p = out.get(id);
      if (!p) { p = { n: 0, bars: new Map(), at: [] }; out.set(id, p); }
      const b = Math.floor(s / 4);
      p.n++; p.bars.set(b, (p.bars.get(b) ?? 0) + 1); p.at.push(s + hit.at);
      loud++;
    }
    const n = Math.max(1, (part.to - part.from) / 4);
    for (const p of out.values()) p.density = p.n / n;
    return { players: out, bars: n, loud: loud / n };
  }
  const partOf = (e) => (score ? (score.chain ? (score.seq[e.chainIndex]?.id === e.songId ? score.seq[e.chainIndex] : null) : score.seq.find((x) => x?.id === e.songId) ?? null) : null);
  // Steps from a note of this player to its next one, going round.
  function gap(p, part, s) {
    const next = p.at.find((x) => x > s + 0.01);
    return next !== undefined ? next - s : part.to - s + (p.at[0] - part.from);
  }

  // ---------- the plan ----------
  function makePlan(e, part, d) {
    const prof = profile(part), on = order.filter((id) => prof.players.has(id));
    const chorus = on.length >= 3 && on.length >= Math.ceil(order.length * 0.7) && (order.length >= 4 || prof.loud >= 8);
    plan = { key: `${e.chainIndex}|${e.songId}`, part, prof, chorus, from: d - (e.step % 4) / beat.spb(), k0: Math.floor(e.step / 4), bar: bars, groove: '', energy: 0.5 };
    if (chorus) {
      const e2 = clamp(0.45 + prof.loud / 36, 0.5, 1), votes = new Map();
      for (const id of order) for (const g of grooves(id)) votes.set(g, (votes.get(g) ?? 0) + 1);
      const all = [...votes].filter(([, n]) => n >= order.length * 0.4).map(([g]) => g);      // something a good part of them does anyway
      plan.energy = e2;
      plan.groove = choose(all.length ? all : kind('groove'), e2, order.length ? who.get(order[0]).used : []);
    }
    const accents = kind('accent');
    for (const id of order) {
      const a = who.get(id);
      const own = suits(id)?.accent;
      a.accent = own && accents.includes(own) && chance(0.6) ? own : accents.length ? choose(accents.filter((x) => fits(M()[x], a.character)), 0.5 + rnd() * 0.5, [a.accent]) : '';
      a.base = '';
      dress(a);
    }
  }
  function dress(a) {
    const p = plan.prof.players.get(a.id), mid = (order.length - 1) / 2;
    a.from = plan.from;
    if (plan.chorus) {
      a.role = 'chorus'; a.base = plan.groove; a.energy = plan.energy;
      a.face = a.i % 2 ? -1 : 1;
    } else {
      const d = p?.density ?? 0;
      a.role = !p ? 'rest' : d <= 1.25 && !(a.drum && d >= 1) ? 'sparse' : 'groove';
      a.energy = clamp(0.3 + d * 0.13 + plan.prof.loud / 60, 0.3, 1);
      a.base = a.role === 'groove' ? choose(grooves(a.id), clamp(0.18 + d * 0.16, 0.2, 0.95), a.used) : named('idle', 'idle');
      a.face = a.i < mid ? 1 : a.i > mid ? -1 : chance(0.5) ? 1 : -1;        // turned a little to the middle
      if (a.role === 'groove' && chance(0.25)) a.face = -a.face;
    }
    if (M()[a.base]?.kind === 'groove') { a.used.push(a.base); if (a.used.length > 3) a.used.shift(); }
  }

  // ---------- events ----------
  // A step was heard. d: its beat. ids: who sounded. -> { downbeat, part, chorus, loud }
  function step(e, ids, d, ms) {
    playing = true;
    const first = (e.cell ?? 0) === 0, down = first && e.step % 4 === 0, part = partOf(e);
    if (down || lastBar === null) { bars++; lastBar = d; }
    if (part) {
      const key = `${e.chainIndex}|${e.songId}`, span = beat.secs() * beat.bar() < 1.7 ? 8 : 4;
      const stale = plan && (plan.part !== part || plan.key !== key);                 // the notes were edited under us: same plan, new numbers
      if (!plan || plan.key !== key || (down && bars - plan.bar >= span)) makePlan(e, part, d - (first ? 0 : d % 1));
      else if (stale) {
        plan.part = part; plan.prof = profile(part);
        for (const id of order) { const a = who.get(id), had = a.role !== 'rest'; if (had !== plan.prof.players.has(id) && !plan.chorus) dress(a); }
      }
    }
    for (const id of ids) {
      const a = who.get(id);
      if (!a) continue;
      a.hitAt = ms;
      const p = plan?.prof.players.get(id);
      if (!plan || !p || a.role === 'groove' || a.role === 'chorus') continue;
      // a note all by itself: do something on it
      const quiet = gap(p, plan.part, e.step + (e.cell ?? 0) / Math.max(1, Math.round(beat.secs() / beat.spb() / e.dur))), holds = kind('hold', a.character);
      if (quiet >= 6 && holds.length && (a.pose || chance(0.6))) {
        a.pose ||= choose(holds, 0.5);
        a.over = { move: a.pose, d, beats: Math.min(quiet / beat.spb() - 0.5, beat.bar() * 1.5), hold: true };
      } else if (a.accent) a.over = { move: a.accent, d: d - (M()[a.accent].hit ?? 0) * beatsOf(a.accent), beats: beatsOf(a.accent) };
    }
    return { down, part, chorus: !!plan?.chorus, loud: plan?.prof.loud ?? 0 };
  }
  // One note out of the blue (an audition): something short, whoever it is.
  function tap(id, ms) {
    const a = who.get(id);
    if (!a) return;
    a.hitAt = ms;
    if (playing && a.role !== 'sparse' && a.role !== 'rest') return;
    const l = kind('accent', a.character);
    if (l.length) { const m = choose(l, 0.7, [a.accent]); a.accent = m; a.over = { move: m, d: beat.at(ms), beats: beatsOf(m) }; }
  }
  function jump(id, ms, d = beat.at(ms)) {      // out of the way of the mop
    const a = who.get(id), m = kind('accent').find((x) => /jump|hop/i.test(x)) ?? kind('accent')[0];
    if (a && !a.poo && m) a.over = { move: m, d, beats: Math.min(2, beatsOf(m)) };
  }

  // ---------- the business ----------
  const SQUAT = () => (has('poo.squat') ? 'poo.squat' : ''), dropAt = () => clamp(M()[SQUAT()]?.drop ?? 0.66, 0.05, 0.98);
  const lead = () => dropAt() * beatsOf(SQUAT(), 4);                          // beats from sitting down to the drop
  // Sit down so that it drops on beat `drop`. more: beats after it for the ones that follow. tease: at first
  // nothing comes but air, and he has to try again: the real one drops that many beats later.
  function squat(id, drop, { more = [], tease = 0, face = 0, proud = true, big = 1, finale = false } = {}) {
    const a = who.get(id);
    if (!a || !SQUAT() || (a.poo && !(a.poo.drop + 1.5 <= drop - lead() && a.poo.i >= a.poo.drops.length))) return false;      // (admiring the last one can be cut short)
    const len = beatsOf(SQUAT(), 4), start = drop - lead(), seq = [];
    if (tease) { seq.push({ m: SQUAT(), a: start, b: drop + tease - lead(), len }); if (seq[0].b < drop + 0.3) return false; }
    const real = drop + tease;
    let t = Math.max(real - lead() + len, real + Math.max(0, ...more) + 0.4);
    seq.push({ m: SQUAT(), a: real - lead(), b: t, len });
    for (const [m, yes] of [['poo.shake', true], ['poo.proud', proud]]) if (yes && has(m)) { const n = beatsOf(m, 2); seq.push({ m, a: t, b: t + n, len: n }); t += n; }
    a.poo = { seq, drops: [...(tease ? [{ d: drop, air: true }] : []), ...[0, ...more].map((x, k) => ({ d: real + x, air: false, k }))], i: 0, big, finale, end: t, drop: real, start };
    a.over = null;
    if (face) a.face = face;
    return true;
  }
  const busy = (id) => !!who.get(id)?.poo;

  // ---------- every frame ----------
  function frame(ms) {
    const d = beat.at(ms), out = new Map();
    let show = null;                                            // the squat everybody has noticed
    for (const id of order) {
      const a = who.get(id), p = a.poo;
      if (!p) continue;
      while (p.i < p.drops.length && d >= p.drops[p.i].d) { const q = p.drops[p.i++]; onDrop(id, q, p, d - q.d); }
      if (d >= p.end) { a.poo = null; onDone(id); }
      else if (d > p.drop - 1.2 && d < p.drop + 2.5 && (!show || p.drop > show.p.drop)) show = { a, p };
    }
    for (const id of order) {
      const a = who.get(id);
      let move = a.base || named('idle', 'idle'), phase = 0, energy = a.energy;
      const idle = named('idle', 'idle');
      if (!playing) { move = idle; energy = 0.5; }
      else if (a.role === 'groove' && !a.drum && resting(a, d)) move = idle;
      if (a.over && (d < a.over.d - 0.01 || d >= a.over.d + a.over.beats)) { if (d >= a.over.d) a.over = null; }
      const o = a.over && d >= a.over.d - 0.01 ? a.over : null, s = a.poo && a.poo.seq.find((x) => d >= x.a && d < x.b);
      if (s) { move = s.m; phase = clamp((d - s.a) / s.len, 0, 0.999); energy = a.poo.big > 1.3 ? 1 : 0.8; }
      else if (o) { move = o.move; const u = (d - o.d) / (o.hold ? Math.max(o.beats, 0.5) : o.beats); phase = M()[move]?.loop ? (((d - o.d) / beatsOf(move)) % 1 + 1) % 1 : clamp(u, 0, 0.999); energy = Math.max(0.75, a.energy); }
      else { const n = beatsOf(move, 4), from = move === idle ? -a.seed : a.from; phase = (((d - from) / n) % 1 + 1) % 1; }
      // eyes and leaning
      let lx = 0, ly = 0, lean = 0;
      if (show && show.a !== a) {
        const far = show.a.i - a.i, near = Math.abs(far) <= 2;
        if (near || d > show.p.drop) { lx = clamp(far * 0.8, -1, 1); ly = -0.35; }
        if (Math.abs(far) === 1 && d < show.p.drop + 1.5) lean = -Math.sign(far) * 0.7;
      } else if (!s) {
        const slow = Math.sin(d * 0.39 + a.seed * 7);
        lx = playing && a.role === 'chorus' ? a.face * 0.35 : slow > 0.55 ? 0.7 : slow < -0.6 ? -0.7 : 0;
        ly = Math.sin(d * 0.27 + a.seed) * 0.2;
        if (plan?.chorus && playing) lean = a.face * 0.35 * Math.sin(Math.PI * (d - a.from) / 2);
      }
      a.lean += (lean - a.lean) * 0.18; a.look.x += (lx - a.look.x) * 0.25; a.look.y += (ly - a.look.y) * 0.25;
      out.set(id, { move, phase, energy, face: a.face, lean: a.lean, hit: Math.min(99, Math.max(0, (ms - a.hitAt) / 1000)), look: { x: a.look.x, y: a.look.y } });
    }
    return out;
  }
  // In a rest of two bars or more: nothing in this bar and the next one, or this bar and the last.
  function resting(a, d) {
    const p = plan?.prof.players.get(a.id);
    if (!p) return true;
    const n = plan.prof.bars, b0 = Math.floor(plan.part.from / 4), k = Math.floor((d - plan.from) / beat.bar() + 1e-6), at = (i) => p.bars.has(b0 + (((plan.k0 - b0 + k + i) % n) + n) % n);
    return n >= 2 && !at(0) && (!at(1) || !at(-1));
  }

  function stop() {
    playing = false; plan = null; lastBar = null;
    const d = beat.at();
    for (const a of who.values()) { a.over = null; a.base = ''; a.pose = ''; if (a.poo && a.poo.start > d) a.poo = null; }        // who has sat down finishes
  }
  return {
    cast, step, tap, jump, squat, busy, frame, stop, lead,
    setScore(s) { score = s; }, hasScore: () => !!score,
    canPoo: () => !!SQUAT(),
    next: () => plan,
    who: (id) => who.get(id), order: () => order,
    debug: () => ({ chorus: !!plan?.chorus, groove: plan?.groove ?? '', loud: plan?.prof.loud ?? 0, bars, roles: order.map((id) => { const a = who.get(id); return { id, role: a.role, base: a.base, face: a.face, over: a.over?.move ?? null, poo: !!a.poo }; }) }),
  };
}
