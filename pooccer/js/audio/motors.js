// The engines: two oscillators a kart (one on a phone for the karts that are not yours), a filter that opens with the load, a place from left to right. They live as long
// as the match does and are turned, not started: createMotors(desk).  set(i, { speed 0..1.6, gas 0..1, boost, pan, own, on })  stop()
// Boost lets the farting loop (sounds.js: gas) in beside it: its pitch goes up the chord of F as the kart gets faster, F C F A.
const WAVE = [0, 1, .62, .5, .3, .24, .14, .1, .07], LOW = [0, 1, .35, .4, .12, .16];
export const CHORD = [1, 1.26, 1.5, 2];
export function createMotors(desk) {
  let M = [], waves = null; const c = () => desk.ctx;
  const wave = (l) => c().createPeriodicWave(new Float32Array(l.length), Float32Array.from(l));
  function make(own) {
    waves ||= [wave(WAVE), wave(LOW)]; const C = c(), g = C.createGain(), f = C.createBiquadFilter(), p = desk.panner(0), O = []; g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = .8;
    for (let i = 0; i < (desk.light && !own ? 1 : 2); i++) { const o = C.createOscillator(); o.setPeriodicWave(waves[i]); o.frequency.value = i ? 27 : 54; o.detune.value = i ? 9 : 0; o.connect(f); o.start(); O.push(o); } f.connect(g); if (p) { g.connect(p); p.connect(desk.nodes.bed); } else g.connect(desk.nodes.bed); return { O, f, g, p, own };
  }
  return {
    get count() { return M.length; }, get nodes() { return M.reduce((a, m) => a + m.O.length + 3, 0); },
    start(owns) { if (M.length || !c()) return; M = owns.map((own, i) => { const m = make(own); m.tone = 1 + [0, .06, -.05, .11][i % 4]; return m; }); },      // no two of them quite alike
    set(i, { speed, gas, boost, pan, vol }) { const m = M[i]; if (!m) return; const t = c().currentTime, hz = (52 + 96 * Math.min(1.7, speed) + 9 * gas) * m.tone; m.O[0].frequency.setTargetAtTime(hz, t, .07); if (m.O[1]) m.O[1].frequency.setTargetAtTime(hz / 2, t, .07); m.f.frequency.setTargetAtTime(260 + 520 * gas + 620 * Math.min(1.6, speed) + (boost ? 700 : 0), t, .06); m.g.gain.setTargetAtTime(vol * (.4 + .3 * gas + .3 * Math.min(1, speed)), t, .06); if (m.p) m.p.pan.setTargetAtTime(pan, t, .08); },
    stop() { if (!M.length) return; const t = c().currentTime; for (const m of M) { m.g.gain.cancelScheduledValues(t); m.g.gain.setTargetAtTime(0, t, .06); m.O.forEach((o, i) => { o.stop(t + .6); if (!i) o.onended = () => { try { for (const q of m.O) q.disconnect(); m.f.disconnect(); m.g.disconnect(); m.p && m.p.disconnect(); } catch { /* gone */ } }; }); } M = []; },
  };
}
