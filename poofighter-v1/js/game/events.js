// Things the game tells the others: bus events, floating words, short effects, camera and time kicks.
import { num, sweep } from './util.js';

const FX_LIFE = { stars: 1, dust: 0.35, shock: 0.45, sweat: 0.6, honk: 0.6, gust: 0.5, slam: 0.4, eat: 0.4, wipe: 0.6, crack: 0.5, steam: 0.8, sparkle: 0.7, splat: 0.35 };

export function createEvents(G) {
  const { state } = G;
  G.emit = (ev) => G.app.bus.emit('game', ev);
  G.popup = (x, y, text, kind = 'info', owner = -1) => {
    if (state.popups.length > 14) state.popups.shift();
    state.popups.push({ x: Math.min(1520, Math.max(80, num(x, 800))), y: Math.max(110, num(y, 400)), text: String(text), kind, owner, age: 0, life: kind === 'big' ? 1.5 : kind === 'score' ? 0.9 : 1.2 });
  };
  G.fx = (kind, x, y, o = {}) => {
    if (state.fx.length > 40) state.fx.shift();
    state.fx.push({ kind, x: num(x), y: num(y), age: 0, life: num(o.life, FX_LIFE[kind] || 0.5), dir: num(o.dir, 0), r: num(o.r, 40), owner: num(o.owner, -1) });
  };
  G.shake = (amount) => { G.app.renderer.setFx({ shake: num(amount) }); };
  G.sound = (name, { x = 800, gain = 1, pitch = 1 } = {}) => G.emit({ type: 'sfx', name, x, gain, pitch });
  /** Freeze for a moment: it is what makes a hit feel heavy. Real seconds. */
  G.hitStop = (s) => { G.stop = Math.max(G.stop, s); };
  const old = (o) => o.age >= o.life;
  return {
    step(dt) {
      for (const o of state.popups) o.age += dt;
      for (const o of state.fx) o.age += dt;
      sweep(state.popups, old); sweep(state.fx, old);
    },
  };
}
