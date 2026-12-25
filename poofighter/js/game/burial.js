// Being covered in it, and digging your way out.
import { clamp, num } from './util.js';

export function createBurial(G) {
  const { T, state } = G;
  const B = T.bury, box = { dens: 0, stiff: 0, slip: 0, own: 0 };

  function release(p) {
    const k = p.int;
    k.isBuried = false; k.buryImm = B.immune; k.stunImm = T.status.stunImmune; k.resist = 0; k.buryBy = -1;
    p.buried = 0; p.dig = 0; p.invuln = Math.max(p.invuln, B.invuln);
  }

  /** While buried: every key press counts, and it goes up slowly by itself. */
  function dig(p, pressed, dt) {
    let n = 0;
    for (const b in pressed) if (pressed[b]) n++;
    p.dig = Math.min(1, p.dig + n * B.dig + B.autoDig * dt);
    if (n) { G.emit({ type: 'dig', p: p.i }); G.fx('dust', p.x + G.rng.signed() * 30, p.y - p.h, { r: 14, owner: p.i }); }
    if (p.dig < 1) return;
    release(p);
    G.app.sim.radial(p.x, p.y - p.h * 0.5, B.popR, B.popStrength);
    p.vy = -B.hop; G.leaveGround(p);
    G.emit({ type: 'free', p: p.i });
    G.fx('shock', p.x, p.y - p.h * 0.5, { r: B.popR, owner: p.i });
  }

  /** After the sim: how covered is everybody? */
  function step(p, cover, dt) {
    const k = p.int, sim = G.app.sim, H = p.char.size[1], hw = p.w * 0.35;
    box.dens = 0;
    sim.boxFill(p.x - hw, p.y - H - 24, p.x + hw, p.y - H * 0.7, box);
    const raw = B.coverPart * clamp(num(cover) / B.cover, 0, 1) + (1 - B.coverPart) * clamp(num(box.dens) / B.head, 0, 1);
    if (k.isBuried) {
      const o = state.players[k.buryBy];
      if (o && k.buryPaid < B.maxExtra) {
        const d = Math.min(B.perSec * dt, B.maxExtra - k.buryPaid);
        k.buryPaid += d; G.scoring.add(o, d, { quiet: true });
      }
      p.buried = 1;
      if (raw < B.letGo) { release(p); G.emit({ type: 'free', p: p.i }); } // it slid off or was blown away
      return;
    }
    if (k.buryImm > 0 || p.flags.unstoppable || state.phase !== 'play') { p.buried = Math.max(0, p.buried - B.fall * dt); return; }
    p.buried = clamp(p.buried + clamp(raw - p.buried, -B.fall * dt, B.rise * dt), 0, 1);
    if (p.buried < 0.985) return;

    G.interrupt(p);
    p.buried = 1; p.dig = 0; k.isBuried = true; k.buryPaid = 0; k.buryBy = -1; k.jumpBuf = k.poopBuf = 0;
    p.vx = 0;
    box.own = 0;
    sim.boxFill(p.x - p.w, p.y - H * 1.2, p.x + p.w, p.y, box);
    const own = num(box.own), by = own < -0.12 ? 0 : own > 0.12 ? 1 : -1;
    G.emit({ type: 'buried', p: p.i, by });
    G.popup(p.x, p.y - H - 40, 'BURIED!', 'big', by);
    G.shake(T.shake.bury);
    if (by !== 1 - p.i) return;
    k.buryBy = by; p.lastHitBy = by;
    state.stats[by].burials++;
    G.scoring.add(state.players[by], B.points, { x: p.x, y: p.y - H - 8 });
  }

  return { step, dig, release };
}
