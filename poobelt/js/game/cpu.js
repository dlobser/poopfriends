// The computer's hands. It sees the other fighter a little late (CPUS[level].see), has an idea now and then, and presses the same buttons a person would.
import { CPUS, MOVES, RULES, ROOM, TIRES } from '../core/catalog.js';

const blank = () => ({ x: 0, down: false, up: false, fling: false, blast: false, grab: false, block: false });
export function createBrain(b, me, level, rng) {
  const L = CPUS[level], past = [], script = [], N = 40; let hand = blank(), wait = 0, seenUid = -1, answer = null, comboDone = -1, brokeAt = -1, mood = 0.5, seenJump = -1, repaid = -1, fear = 0, wasHit = 0, knewUid = -1, paidReel = -1;
  const f = b.fighters[me], o = b.fighters[1 - me];
  /** What he looked like `see` seconds ago. */
  const look = () => past[Math.max(0, past.length - 1 - Math.round(L.see * 60))];
  const press = (keys, hold = 0.05, after = 0) => { script.push({ t: hold, h: keys }); if (after) script.push({ t: after, h: {} }); };
  const DO = {
    fling: () => press({ fling: true }), low: () => press({ down: true, fling: true }), smear: () => press({ x: 't', fling: true }), blast: () => press({ blast: true }), lob: () => press({ x: 'a', blast: true }), skid: () => press({ down: true, blast: true }),
    rub: () => press({ x: 't', grab: true }, 0.24), sit: () => press({ x: 'a', grab: true }, 0.24), shake: () => press({ down: true, grab: true }), brown: () => press({ fling: true, blast: true }),
    come: (t = 0.3) => press({ x: 't' }, t), leave: (t = 0.3) => press({ x: 'a' }, t), dash: () => { press({ x: 't' }, 0.05); press({}, 0.05); press({ x: 't' }, 0.06); }, hop: () => { press({ x: 'a' }, 0.05); press({}, 0.05); press({ x: 'a' }, 0.06); },
    gey: () => press({ x: 'a', fling: true }), over: () => { press({ up: true, x: 't' }, 0.06); press({ x: 't' }, 0.14); },
    // jump, wait for the right moment, and press: how long depends on how far there is to go
    mail: () => { up('t'); press({}, 0.20); press({ fling: true }, 0.05); if (rng.next() < L.combo) { press({}, 0.12); press(rng.next() < 0.5 ? { fling: true } : { down: true, blast: true }, 0.05); } },
    dust: () => { up('t'); press({}, 0.05); press({ blast: true }, 0.05); if (rng.next() < L.combo) { press({}, 0.20); press({ blast: true }, 0.05); } },
    bomb: () => { up('t'); press({}, 0.20 + rng.next() * 0.06); press({ down: true, blast: true }, 0.05); }, hat: () => { up('t'); press({}, 0.27); press({ grab: true }, 0.05); },
    spin: () => { up('t'); press({}, 0.10); press({ fling: true }, 0.05); press({}, 0.12); press({ fling: true }, 0.05); }, flee: () => { up('a'); if (rng.next() < 0.5) { press({}, 0.04); press({ blast: true }, 0.05); } },
    guard: (t, low) => press({ block: true, down: !!low }, t), duck: () => press({ down: true }, 0.25), stand: (t = 0.2) => press({}, t),
  };
  const up = (x) => { press({ up: true, x }, 0.06); press({ x }, 0.06); };
  /** Block, tapped when the move of the other one is about to land, and then held: too early is still a block. left: seconds until it lands */
  const tapAt = (left, tired, low, hold) => { script.length = 0; const win = RULES.parry + RULES.parryTired * tired, w = left - win * 0.5; if (w > 0.02) press({}, w); DO.guard(hold, low); };
  const LANDS = { dust: 0.10, bomb: 0.12, hat: 0.05, skid: 0.08, lob: 0.72, blast: 0.06 };      // how long after its wind-up it usually lands
  /** what he has used too often lately he likes less, and what is tired he leaves alone */
  const fresh = (list) => list.map(([k, w]) => { const u = f.stale[TIRES[k] || k] || 0; return [k, w * (u >= RULES.staleFree - 0.5 ? (level > 1 ? 0.04 : 0.15) : 1 - (level > 1 ? 0.22 : 0.15) * u)]; }).map(([k, w]) => [k, w * ((k === 'blast' || k === 'lob') && f.load < 1 ? (level > 1 ? 0 : 0.12) : 1)]);
  const pick = (list) => { list = fresh(list); let s = 0; for (const [, w] of list) s += Math.max(0, w); let r = rng.next() * s; for (const [k, w] of list) { r -= Math.max(0, w); if (r <= 0) return k; } return list[0][0]; };

  function idea(s) {
    const gap = b.gap(), near = gap < 46, mid = gap < 100, far = gap > 210, free = s.state === 'idle' || s.state === 'walk' || s.state === 'crouch' || s.state === 'block', full = f.meter >= RULES.meterMax, corner = Math.min(f.x, ROOM.w - f.x) < 130;
    const open = s.state === 'broken' || (s.state === 'move' && s.phase === 'rec' && (gap < 100 || MOVES[s.move].load !== undefined || s.move === 'skid' || s.move === 'brown' || s.move === 'shake')) || s.state === 'land' || (s.state === 'move' && s.move === 'shake') || s.state === 'hit';
    if (open && rng.next() < L.punish) {
      if (full && s.state !== 'hit' && rng.next() < 0.6) return DO.brown(); if (near) return DO[pick([['smear', 1.2], ['fling', 1], ['low', 0.15]])](); if (mid) return DO[pick([['fling', 1], ['low', 0.3]])](); if (gap < 230) { DO.dash(); return DO[pick([['smear', 1.2], ['fling', 0.8], ['low', 0.1]])](); } return f.load >= 1 && rng.next() < 0.7 ? DO.blast() : DO.dash();
    }
    if (s.state === 'down' || s.state === 'rise' || s.state === 'fall') {      // he is on the floor: time for a shake, or to get close, or to throw one that lands when he is up
      if (f.cover > 30 && gap > 60 && rng.next() < 0.18 + f.cover * 0.006) return DO.shake(); return DO[pick([['come', gap > 60 ? 3 : 0], ['lob', gap > 120 ? 1.2 : 0.2], ['guard', 0.5], ['leave', near ? 1.4 : 0.2], ['blast', far ? 0.8 : 0.1], ['dust', mid ? 0 : 0.3]])](0.25);
    }
    if (f.cover > 38 && gap > 170 && free && rng.next() < 0.10 + f.cover * 0.0032) return DO.shake();
    if (full && gap < 420 && rng.next() < 0.10 + 0.10 * level) return DO.brown();
    if (rng.next() > L.bold) return DO[pick([['stand', 2.2 - level * 0.4], ['leave', mid ? 1.6 : 0.5], ['come', far ? 3 : 1], ['guard', mid ? 1.4 : 0.3], ['duck', 0.4], ['hop', near ? 0.7 : 0.1]])](0.12 + rng.next() * 0.3, rng.next() < 0.4);
    const turtle = s.state === 'block' || s.blocking ? 1 : 0, J = L.jump * (s.state === 'crouch' ? 1.6 : 1);
    if (near) return DO[pick([['fling', 2.6], ['low', 1.7], ['smear', 2.0], ['rub', 0.8 + turtle * 3], ['sit', 0.6 + turtle * 2 + (corner ? 1.2 : 0)], ['hop', 0.4], ['skid', 0.35], ['blast', 0.18], ['hat', 0.35 * J + turtle * 0.6], ['flee', 0.2 * J], ['over', corner ? 0.7 * J : 0.05], ['shake', f.cover > 60 ? 0.2 : 0]])]();
    if (mid) return DO[pick([['fling', 2.8], ['low', 1.9], ['smear', 1.0], ['dash', 0.6], ['skid', 0.8], ['blast', 0.4], ['come', 1.2], ['lob', 0.3], ['mail', 0.8 * J], ['hat', 0.4 * J + turtle * 0.7], ['bomb', 0.5 * J], ['spin', 0.4 * J], ['dust', 0.3 * J], ['over', corner ? 0.6 * J : 0.05]])]();
    if (!far) return DO[pick([['come', 2.4], ['dash', 1.6], ['skid', 1.1], ['blast', 1.3], ['lob', 1.0], ['leave', 0.3], ['mail', 0.8 * J], ['bomb', 0.7 * J], ['dust', 0.9 * J], ['spin', 0.3 * J]])]();
    return DO[pick([['come', 2.6], ['dash', 1.6], ['blast', 2.2], ['lob', 1.8], ['dust', 0.35 * J], ['skid', 0.5], ['stand', 0.4], ['shake', f.cover > 20 ? 0.5 : 0]])]();
  }

  return function hands(dt) {
    past.push({ state: o.state, move: o.move, phase: o.phase, uid: o.uid, x: o.x, y: o.y, jumps: o.jumps, blocking: o.blocking, lob: b.shots.some((s) => s.kind === 'lob' && s.by !== me) }); if (past.length > N) past.shift();
    const s = look(), gap = b.gap(); if (b.state !== 'fight') { script.length = 0; return (hand = blank()); }
    // hit again and again, he starts to block more
    if (f.hits0 !== o.hits) { if (o.hits > (f.hits0 || 0)) fear = Math.min(0.4, fear + 0.10); f.hits0 = o.hits; } fear = Math.max(0, fear - dt * 0.08); const guards = Math.min(0.95, L.block + fear * (level > 1 ? 1 : 0.5));
    // he has parried something, and the other one reels: this is what it was for
    if (o.reel && paidReel !== o.uid && f.state !== 'hit') { paidReel = o.uid; if (rng.next() < 0.4 + L.punish * 0.6) { script.length = 0; if (gap < 60) DO[pick([['smear', 1.4], ['fling', 1], ['rub', level > 1 ? 0.3 : 0.1]])](); else if (gap < 100) DO[pick([['fling', 1.2], ['low', 0.8]])](); else if (gap < 260) { DO.dash(); DO[pick([['fling', 1], ['smear', 0.6]])](); } else if (f.load >= 1) DO.blast(); } }
    // a move he has seen too often: he knows it before it is half begun, and the more tired it is the surer he parries it
    if (o.state === 'move' && o.tired > 0 && knewUid !== o.uid && o.phase === 'wind' && o.t >= L.guess && f.state !== 'hit') { knewUid = o.uid; const m = MOVES[o.move], left = o.wind - o.t + (LANDS[o.move] || 0), aloft = !!m.aloft, reach = aloft ? 150 : m.reach + m.step + 40;
      if (o.move !== 'shake' && gap < (o.move === 'skid' ? 330 : reach) && rng.next() < L.parry * (0.55 + 0.22 * o.tired)) { seenUid = o.uid; if (aloft) seenJump = o.jumps; if (m.high === 'grab') { if (aloft) DO.hop(); else { script.length = 0; DO.fling(); } } else tapAt(left, o.tired, m.high === 'low', 0.3); } }
    // he has blocked something: now it is his turn
    if (f.state === 'block' && !f.swat && repaid !== o.uid && (o.state === 'move' || o.state === 'land')) { repaid = o.uid; if (rng.next() < L.punish) { script.length = 0; if (gap < 60 && (level < 2 || rng.next() < 0.45)) DO[pick([['smear', 1.5], ['fling', 0.5]])](); else if (gap < 105) DO[pick([['fling', 0.7], ['low', 0.3]])](); else if (o.state === 'move' && MOVES[o.move].load !== undefined && gap < 260) { DO.dash(); DO.fling(); } else if (o.state === 'move' && f.load >= 1 && gap > 170) DO.blast(); } }
    // he has jumped: one chance to do something about it
    if (s.y > 0 && s.jumps !== seenJump && s.state !== 'fall') { seenJump = s.jumps; if (gap < 190) { const r = rng.next(); if (r < L.up) { script.length = 0; if (gap < 75) DO.gey(); else { press({}, 0.05); DO.gey(); } } else if (r < L.up + guards * 0.6) { script.length = 0; DO.guard(0.45, false); } else if (level > 1 && r > 0.93) { script.length = 0; DO.hop(); } } }
    // an attack is coming: one chance to notice it
    if (s.state === 'move' && s.uid !== seenUid && s.phase !== 'rec' && s.move !== 'shake' && s.move !== 'dry' && !MOVES[s.move].aloft) {
      seenUid = s.uid; const m = MOVES[s.move], threat = m.reach > 200 || gap < m.reach + m.step + 30 || s.move === 'skid'; answer = null;
      if (threat) {
        const slow = m.wind > 0.35;
        if (s.move === 'grab') { if (rng.next() < guards) { script.length = 0; if (rng.next() < 0.75) DO.fling(); else { press({ up: true, x: 'a' }, 0.06); } } }
        else if (slow && s.phase === 'wind' && gap < 90 && rng.next() < L.punish * 0.6) { script.length = 0; DO.fling(); }      // too slow, too close: hit him first
        else if (rng.next() < guards) { const right = rng.next() < L.read, low = m.high === 'low' ? right : m.high === 'high' ? !right : rng.next() < 0.3; if (level > 1 && s.move !== 'brown' && o.uid === s.uid && o.state === 'move' && o.phase === 'wind' && rng.next() < L.parry * 0.6) { tapAt(o.wind - o.t + (LANDS[s.move] || 0) + (s.move === 'blast' ? gap / m.stream : 0), o.tired, low, 0.35); return (hand = blank()); } script.length = 0; DO.guard(s.move === 'brown' ? 1.6 : s.move === 'lob' ? 0.9 : slow ? 0.62 : 0.3, low); }
      }
    }
    if (f.state === 'held' && brokeAt !== o.uid) { brokeAt = o.uid; if (rng.next() < L.brk + 0.14 * o.tired) { script.length = 0; press({ grab: true }, 0.05); } }
    // it has landed: go on?
    if (f.state === 'move' && f.landed && comboDone !== f.uid && MOVES[f.move].chain.length) {
      comboDone = f.uid; if (rng.next() < L.combo) { const c = MOVES[f.move].chain, close = gap < 58; let n;
        if (c.includes('brown')) n = f.meter >= RULES.meterMax ? 'brown' : ''; else if (f.move === 'smear') n = f.load >= 1 && rng.next() < 0.7 ? 'blast' : 'skid'; else if (f.string >= 3) n = close && rng.next() < 0.45 ? 'smear' : f.load >= 1 && rng.next() < 0.7 ? 'blast' : 'skid'; else n = pick([['fling', 2.4], ['low', 1.8], ['smear', close ? 1.6 : 0], ['blast', level > 1 ? 0.6 : 0.2]]);
        if (n) { script.length = 0; DO[n](); } }
    }
    if (!script.length) { wait -= dt; if (wait <= 0 && f.state !== 'hit' && f.state !== 'fall' && f.state !== 'down' && f.state !== 'air' && f.state !== 'squat' && f.state !== 'move') { wait = rng.range(...L.think) * (0.8 + mood * 0.4); mood = rng.next(); idea(s); } }
    hand = blank(); const now = script[0];
    if (now) { Object.assign(hand, now.h); hand.x = now.h.x === 't' ? f.facing : now.h.x === 'a' ? -f.facing : 0; now.t -= dt; if (now.t <= 0) script.shift(); }
    return hand;
  };
}
