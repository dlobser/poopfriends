// Runs the abilities of app.cast: starts them, steps them, always ends them, and cleans up after them.
export function createAbilities(G) {
  const { T, state } = G;
  const find = (id) => { const all = G.app.cast.abilities; return all ? all[id] : null; };

  function call(ab, name, p, dt) {
    const impl = find(ab.id);
    if (!impl || typeof impl[name] !== 'function') return name === 'update';
    try { return impl[name](G.ctx, p, ab, dt); } catch (err) {
      console.error(`[game] ability "${ab.id}" ${name} threw`, err);
      return true;
    }
  }

  function stop(p) {
    const ab = p.ability;
    if (!ab) return;
    p.ability = null;         // first: whatever `end` does must not come back here
    call(ab, 'end', p);
    p.cd[ab.slot] = p.char.abilities[ab.slot].cd;
    for (const k in p.flags) p.flags[k] = false;
    p.speedMul = 1; p.forcePose = '';
    G.emit({ type: 'ability', p: p.i, id: ab.id, on: false });
  }

  function start(p, slot) {
    const def = p.char.abilities[slot], impl = def && find(def.id);
    if (!impl || typeof impl.start !== 'function') return;
    if (def.needs === 'load' && !p.gut.length) { G.moves.toot(p); return; }
    G.moves.end(p);
    p.ability = { id: def.id, slot, t: 0, data: {} };
    G.emit({ type: 'ability', p: p.i, id: def.id, on: true });
    call(p.ability, 'start', p);
  }

  function step(p, dt) {
    const k = p.int, ab = p.ability;
    if (ab) {
      if (state.phase !== 'play' || G.helpless(p)) { stop(p); return; }
      ab.t += dt;
      // the ability may have stunned its own fighter, which has ended it already
      if ((call(ab, 'update', p, dt) || ab.t > T.abilityMax) && p.ability === ab) stop(p);
      return;
    }
    if (!G.ctx.canAct(p) || (p.move && p.move.id === 'slam')) return;
    if (k.aBuf > 0 && !(p.cd[0] > 0)) { k.aBuf = 0; start(p, 0); } else if (k.bBuf > 0 && !(p.cd[1] > 0)) { k.bBuf = 0; start(p, 1); }
  }

  return { step, stop };
}
