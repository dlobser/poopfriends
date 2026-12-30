// What somebody looking at the screen can know, and nothing else: the only thing the computer player is given. Places, the way each animal faces, what it is
// seen to do, the clouds, the score at the top, the clock. Not in here: who is a player, who dealt what, how much gas anybody has.
export function createWatch(n) {
  const seen = Array.from({ length: n }, (_, id) => ({ id, x: 0, y: 0, face: 0, pose: 'idle', moving: false, fidget: 0, wobble: false, seat: false, there: true }));
  return { time: 0, phase: 'find', left: 0, gasT: 0, shown: [0, 0], seen, clouds: [],
    look(round) {
      this.time = round.time; this.phase = round.phase; this.left = round.left; this.gasT = round.gasT; this.shown[0] = round.shown[0]; this.shown[1] = round.shown[1];
      for (const b of round.bodies) { const s = seen[b.id]; s.x = b.x; s.y = b.y; s.face = b.face; s.pose = b.pose; s.moving = b.moving; s.fidget = b.fidget; s.wobble = b.wobbleT > 0; s.seat = b.seat; s.there = !b.gone && !b.huff; }
      this.clouds.length = 0; for (const c of round.clouds) this.clouds.push(c.pub); return this;
    } };
}
