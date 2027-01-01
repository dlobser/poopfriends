// The main session's own check: does the control page load, with a made-up song, and what does it look like?  node dev/main-load.mjs [query] [shot name] [steps]
import { open } from './browser.mjs';
const q = process.argv[2] || '&fake&manual', name = process.argv[3] || 'main-load', steps = +(process.argv[4] || 300);
const b = await open({ prefix: 'main-' });
try {
  await b.size(1280, 720);
  const ok = await b.go(q);
  console.log('loaded', ok);
  const out = await b.run(`
    const a = window.app; if (!a) return 'no app';
    let t = 0; for (let i = 0; i < ${steps} / 30; i++) t = a.step(30);
    const th = a.theatre, N = th.now;
    return JSON.stringify({ t, phase: N.phase, beat: +N.beat.toFixed(2), energy: N.energy, singing: N.singing, mouth: +N.mouth.toFixed(2), show: th.show.isStandIn ? 'stand-in' : 'real', renderer: th.renderer.isStandIn ? 'stand-in' : 'real', lyrics: th.lyrics.isStandIn ? 'stand-in' : 'real', figs: (th.show.figures || []).map((f) => f.id + ':' + f.pose), items: th.show.itemN, cast: th.cast(), ui: !!a.ui, songs: a.songs.isStandIn ? 'stand-in' : a.songs.list.length, audio: a.audio.isStandIn ? 'stand-in' : 'real', bench: a.bench(30) })`);
  console.log(out);
  await b.shot(`dev/shots/${name}.jpg`);
  console.log('errors', b.errors.slice(0, 8));
} finally { await b.close(); }
