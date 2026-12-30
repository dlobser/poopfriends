// What the rules say -> sounds, and a small drum pattern under a fight. Nobody has listened to any of this yet.
export function createDirector(engine, shot, loop) {
  const held = [null, null], at = (x) => ({ x }); const stop = (p) => { if (held[p]) { try { held[p].stop?.(); } catch { /* it was gone */ } held[p] = null; } };
  const hold = (p, name, x) => { stop(p); held[p] = loop(name, { x }) || null; };
  let next = 0, beat = 0, timer = 0, hot = 0;
  function hear(events, b) {
    for (const e of events) {
      const f = e.p !== undefined ? b.fighters[e.p] : null, x = e.x ?? (f ? f.x : 620), who = f ? f.char.id : 0, o = at(x);
      switch (e.type) {
        case 'round': shot('ding', { x: 620, pitch: 0.8 }); break; case 'fight': shot('go', { x: 620, gain: 0.8 }); break;
        case 'move': stop(e.p); if (e.move === 'blast') hold(e.p, 'strain', x); else if (e.move === 'brown') { hold(e.p, 'strain', x); shot('gurgle', { x, pitch: 0.7 }); shot('heave', { x, who }); } else if (e.move === 'lob') shot('grunt', { x, who }); else if (e.move === 'shake') shot('eww', { x, who }); break;
        case 'act': stop(e.p); if (e.move === 'fling' || e.move === 'low') shot('whoosh', { x, pitch: 1.15 + e.string * 0.12 }); else if (e.move === 'smear') shot('squish', o); else if (e.move === 'blast') { shot('bigfart', { x, pitch: 1.1 }); shot('spatter', o); } else if (e.move === 'brown') { shot('bigfart', { x, pitch: 0.72 }); shot('boom', o); hold(e.p, 'jet', x); } else if (e.move === 'lob') shot('slidewhistle', { x, gain: 0.7 }); else if (e.move === 'skid') { shot('squeak', o); hold(e.p, 'slide', x); } else if (e.move === 'shake') shot('flap', o); else if (e.move === 'grab') shot('whoosh', { x, pitch: 0.8 }); break;
        case 'hit': { const g = Math.min(1.2, 0.5 + e.amount / 14); shot(e.amount > 7 ? 'splat' : 'plop', { x, gain: g, pitch: 1.15 - e.amount / 50, wet: 0.8 }); if (!e.more) shot('slap', { x, gain: g * 0.8 }); if (e.amount > 6 && !e.more) shot(e.move === 'smear' || e.move === 'rub' ? 'bleh' : 'ow', { x, who, delay: 0.05 }); if (e.move === 'lob') shot('bonk', o); break; }
        case 'block': shot('slap', { x, gain: 0.5, pitch: 0.8 }); shot('spatter', { x, gain: 0.5 }); break; case 'broken': shot('birdies', o); shot('gasp', { x, who }); break;
        case 'grab': shot('squish', { x, pitch: 0.8 }); shot('gasp', { x, who: b.fighters[e.on].char.id }); break; case 'escape': case 'clash': shot('bonk', o); break;
        case 'fleck': if (e.n > 0.2) shot('spatter', { x, gain: Math.min(0.8, e.n) }); break; case 'splat': shot('splat', o); break; case 'thud': shot('thud', o); shot('flop', { x, gain: 0.6 }); break; case 'dash': shot('hop', o); break; case 'shaken': shot('spatter', { x, gain: 1 }); break;
        case 'full': shot('gurgle', { x, pitch: 1.1 }); break; case 'sudden': shot('matchpoint', { x: 620 }); break;
        case 'over': stop(0); stop(1); shot(e.how === 'covered' ? 'flush' : 'ding', { x: 620 }); if (e.winner >= 0) shot('woohoo', { x: b.fighters[e.winner].x, who: b.fighters[e.winner].char.id, delay: 0.7 }); break; case 'done': shot('tada', { x: 620 }); break;
      }
    }
    for (let p = 0; p < 2; p++) if (held[p] && b.fighters[p].state !== 'move') stop(p); hot = Math.max(b.fighters[0].cover, b.fighters[1].cover) / 100;
  }
  /* the drums: a low one, a high one, a wooden click and four notes; faster hands as somebody gets covered */
  const hit = (t, f0, f1, len, g, type = 'sine') => { const c = engine.ctx, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len * 0.6); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(a); a.connect(engine.musicBus); o.start(t); o.stop(t + len + 0.02); };
  const NOTES = [147, 175, 196, 220, 262, 220, 196, 175];
  const tick = () => { const c = engine.ctx; if (!c || !engine.musicBus || c.state !== 'running') return; const step = 60 / 112 / 4; if (next < c.currentTime) next = c.currentTime + 0.05;
    while (next < c.currentTime + 0.3) { const i = beat % 32, q = i % 16; if (q === 0 || q === 6 || q === 10) hit(next, 118, 46, 0.32, 0.5); if (q === 4 || q === 12) hit(next, 250, 120, 0.18, 0.3, 'triangle'); if (i % 2 === 1 && (hot > 0.55 || i % 4 === 3)) hit(next, 900, 760, 0.04, 0.10, 'square'); if (q === 0 || q === 3 || q === 8 || q === 11) hit(next, NOTES[(beat >> 2) % 8], NOTES[(beat >> 2) % 8] * 0.995, 0.34, 0.16, 'triangle'); beat++; next += step; } };
  return { hear, music(on) { clearInterval(timer); timer = 0; if (on) { next = 0; timer = setInterval(tick, 120); } else { stop(0); stop(1); } } };
}
