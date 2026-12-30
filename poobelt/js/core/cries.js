// The battle cries: which big move has which word, and when each syllable of it is due. Pure: no sound and no screen; js/audio/director.js sings it and js/ui/hud.js writes it.
// The words are ours (the first one is the owner's, 2026-12-30: "haapoopen"). Small moves have none, so that these stay special. How a word is SUNG is in js/audio/cries.js.
//   on    what each part waits for: 'move' the wind-up begins, 'act' it goes off, 'impact' it lands on somebody or on the floor, 'rec' it is over, 'hit' each time it lands
//   show  what is written for each part: [syllable, seconds after the part begins, big?]
//   late  how long after its moment the next part is sung (so that a very short wind-up leaves room for a syllable)
//   gap   how long before the next part the voice shuts its lips (a P needs a moment of nothing in front of it)
export const CRIES = {
  blast: { word: 'haa-POO-pen!', on: ['move', 'act'], gap: 0.055, show: [[['haaa', 0]], [['-POO', 0, 1], ['-pen!', 0.36]]] },
  brown: { word: 'brow-NAAA-mi!', on: ['move', 'act', 'rec'], show: [[['brow', 0]], [['-NAAA', 0, 1]], [['-mi!', 0]]] },
  bomb: { word: 'kaa-BUM-ba!', on: ['move', 'impact'], show: [[['kaaa', 0]], [['-BUM', 0, 1], ['-ba!', 0.27]]] },
  gey: { word: 'pee-YOOO!', on: ['move', 'act'], show: [[['pee', 0]], [['-YOOO!', 0, 1]]] },
  spin: { word: 'hoo-LOO-la!', on: ['move', 'act'], late: 0.07, show: [[['hoo', 0]], [['-LOO', 0, 1], ['-la!', 0.22]]] },
  hat: { word: 'hap-pee-POO!', on: ['hit', 'hit', 'hit'], show: [[['hap', 0]], [['-pee', 0]], [['-POO!', 0, 1]]] },
};
export const CRY_IDS = Object.keys(CRIES);

/** Watches a bout. Call step(b) once after every b.step(): it gives back what is to be sung now, [{ p, id, part, tired, wind }] or { p, id, cut: true } when he was hit before he could finish.
 *  It only reads the bout. Every big move begins its word once; the Party Hat only when it has landed on a head. */
export function createCrier() {
  const on = [null, null], out = [];
  const cue = (p, f) => { const c = on[p]; out.push({ p, id: c.id, part: c.n, tired: c.tired, wind: c.n ? 0 : f.wind, x: f.x }); if (++c.n >= CRIES[c.id].on.length) on[p] = null; };
  const due = (p, id, what) => { const c = on[p]; return c && c.id === id && CRIES[id].on[c.n] === what; };
  return {
    step(b) {
      out.length = 0; const F = b.fighters;
      for (const e of b.events) {
        if (e.type === 'round') { on[0] = on[1] = null; continue; }
        if (e.type === 'move') { on[e.p] = null; const c = CRIES[e.move]; if (c && c.on[0] === 'move') { on[e.p] = { id: e.move, n: 0, tired: e.tired || 0, uid: F[e.p].uid }; cue(e.p, F[e.p]); } }
        else if (e.type === 'act') { if (due(e.p, e.move, 'act')) cue(e.p, F[e.p]); }
        else if (e.type === 'grab') { if (e.kind === 'hat') on[e.p] = { id: 'hat', n: 0, tired: F[e.p].tired || 0, uid: F[e.p].uid }; }
        else if ((e.type === 'hit' || e.type === 'block') && e.by !== undefined) { if (due(e.by, e.move, 'impact') || (e.type === 'hit' && due(e.by, e.move, 'hit'))) cue(e.by, F[e.by]); }
        else if (e.type === 'touch') { if (due(e.p, e.move, 'impact')) cue(e.p, F[e.p]); }
      }
      for (let p = 0; p < 2; p++) {
        const c = on[p], f = F[p]; if (!c) continue; const busy = c.id === 'hat' ? f.state === 'grab' && f.throwKind === 'hat' : f.state === 'move' && f.move === c.id && f.uid === c.uid;
        if (due(p, c.id, 'rec') && ((busy && f.phase === 'rec') || (!busy && b.state === 'over' && b.roundWinner === p))) cue(p, f);      // (it was the last thing the other one needed: he may finish the word)
        else if (!busy) { if (c.n) out.push({ p, id: c.id, cut: true }); on[p] = null; }
      }
      return out;
    },
  };
}
