// node pootoones/dev/heat.mjs [name=value ...]      how much WORK A SECOND PooToones is on a phone, scene by scene (the dev server must be running).
//   url=http://127.0.0.1:8377/pootoones/   query=cool=0   scenes=idle,play,film,plate   secs=8   n=9 (figures)   hz=60 (120: a phone that asks for 120)   shots=<folder>
// Made for the owner's "my phone got pretty hot ... it ran fine basically" (2026-12-29): frames that are on time say nothing about heat, so this does not look
// at milliseconds a frame but at what a second of the real thing costs. A headless Edge or Chrome plays phone (412 x 915, 3 device pixels, a finger for a
// pointer) in real time, with the real sound engine running, and we read:
//   raf      animation-frame callbacks a second (beats: frames of the display on which there was at least one)      drawn   pictures of the stage, a second          poses  figures sculpted, a second
//   js       main-thread ms of script a second (style, layout, all tasks beside it)     figs / draw  of that, taking the figures / painting the stage
//   gl, 2d   WebGL draw calls and canvas drawImage calls a second                       clay   GPU ms a second of the figures' passes (their own timer query)
//   gpu      ms a second this browser kept the graphics card busy, everything together: figures, canvas, chrome (Windows' own counter, per process)
//   cpu      ms a second of processor, all processes together (page, graphics, sound)
// A laptop's milliseconds are not a phone's; the ratio between two runs is what counts.
import { execFile, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const o = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return [a.slice(0, i), a.slice(i + 1)]; }));
const base = o.url || 'http://127.0.0.1:8377/pootoones/', secs = +(o.secs || 8), n = +(o.n || 9), hz = +(o.hz || 60), scenes = (o.scenes || 'idle,play,film,plate,silent').split(',');
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync); if (!exe) throw new Error('no Edge or Chrome');
const dir = mkdtempSync(join(tmpdir(), 'heat-')), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proc = spawn(exe, ['--headless=new', '--disable-gpu-sandbox', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--force_low_power_gpu', '--remote-debugging-port=0', '--user-data-dir=' + dir, 'about:blank'], { stdio: 'ignore' });
let port; for (let i = 0; i < 100 && !port; i++) { await sleep(100); try { port = readFileSync(join(dir, 'DevToolsActivePort'), 'utf8').split('\n'); } catch { /* not yet */ } }
function dial(url) {
  const ws = new WebSocket(url), wait = new Map(), on = {}; let id = 0;
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { const [ok, no] = wait.get(d.id); wait.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); } else on[d.method]?.(d.params); };
  return new Promise((ok) => { ws.onopen = () => ok({ on, send: (method, params = {}) => new Promise((y, z) => { wait.set(++id, [y, z]); ws.send(JSON.stringify({ id, method, params })); }) }); });
}
const root = await dial(`ws://127.0.0.1:${port[0]}${port[1].trim()}`);
const tab = (await (await fetch(`http://127.0.0.1:${port[0]}/json/list`)).json()).find((t) => t.type === 'page'), page = await dial(tab.webSocketDebuggerUrl);
const run = async (f, ...a) => { const r = await page.send('Runtime.evaluate', { expression: `(${f})(...${JSON.stringify(a)})`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const errors = []; page.on['Runtime.exceptionThrown'] = (e) => errors.push(e.exceptionDetails.exception?.description || e.exceptionDetails.text); page.on['Runtime.consoleAPICalled'] = (e) => { if (e.type === 'error') errors.push(e.args.map((x) => x.value ?? x.description).join(' ')); };
await page.send('Runtime.enable'); await page.send('Page.enable'); await page.send('Performance.enable', { timeDomain: 'timeTicks' });
await page.send('Emulation.setDeviceMetricsOverride', { width: +(o.w || 412), height: +(o.h || 915), deviceScaleFactor: +(o.dpr || 3), mobile: o.desk !== '1', screenWidth: +(o.w || 412), screenHeight: +(o.h || 915) });
if (o.desk !== '1') await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${(hz) => {
  const H = window.__heat = { raf: 0, beats: 0, gl: 0, img: 0, figs: 0, poses: 0 }, real = window.requestAnimationFrame.bind(window);
  // The display's beat is ours (a timer on a fixed grid): a headless browser's own is anything from 35 to 400 a second. A late frame is a dropped frame, as on glass.
  let q = [], seq = 0, set = false; const step = 1000 / hz;
  const go = () => { set = false; const l = q; q = []; const t = performance.now(); for (const [, f] of l) { H.raf++; f(t); } if (l.length) H.beats = (H.beats || 0) + 1; };
  window.requestAnimationFrame = (f) => { q.push([++seq, f]); if (!set) { set = true; const t = performance.now(); setTimeout(go, Math.ceil(t / step + 0.02) * step - t); } return seq; }; window.cancelAnimationFrame = (id) => { q = q.filter((e) => e[0] !== id); }; void real;
  const count = (P, name, key) => { const f = P[name]; P[name] = function (...a) { H[key]++; return f.apply(this, a); }; };
  count(WebGL2RenderingContext.prototype, 'drawArrays', 'gl'); count(WebGL2RenderingContext.prototype, 'drawArraysInstanced', 'gl'); count(CanvasRenderingContext2D.prototype, 'drawImage', 'img');
}})(${hz})` });
await page.send('Page.navigate', { url: base + (o.query ? '?' + o.query : '') });
await run(async () => { while (!window.__app?.stage) await new Promise((r) => setTimeout(r, 100)); });
await run(async (n, base) => {
  await import(new URL('dev/stage-sim.js', base).href);
  const H = window.__heat, app = window.__app, band = app.art.band;
  if (band?.render) { const f = band.render; band.render = function (...a) { const t = performance.now(); f.apply(this, a); H.figs += performance.now() - t; H.poses += band.stats.took; }; }
  window.sim.crowd(n, 200);
  // the clock of the beat: how evenly the step events come, whatever is being drawn
  H.steps = []; app.bus.on('step', (e) => H.steps.push([performance.now(), e.time]));
  H.gpu = 0; const cam = band?.camera; if (cam) { let v = 0; Object.defineProperty(cam.stats, 'lastGpu', { get: () => v, set: (x) => { v = x; H.gpu += x; }, configurable: true }); }
}, n, base);
await sleep(6000);        // pictures, clips and shaders are made
const gpuNow = (pid) => new Promise((ok) => execFile('powershell', ['-NoProfile', '-Command', `$s=(Get-Counter '\\GPU Engine(pid_${pid}_*)\\Running Time' -ErrorAction SilentlyContinue).CounterSamples; "$(($s|measure RawValue -Sum).Sum) $($s[0].Timestamp100NSec)"`], (e, out) => ok(String(out).trim().split(' ').map(Number))));
const look = async () => ({ at: Date.now(), m: Object.fromEntries((await page.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])), p: (await root.send('SystemInfo.getProcessInfo')).processInfo,
  h: await run(() => { const s = window.__app.stage, d = s.debug.stats(), b = window.__app.art.band?.stats; const { steps, ...H } = window.__heat; window.__heat.steps = []; return { ...H, draws: d.draws, drawMs: d.draws * d.drawMs, canvas: d.canvas.join('x'), level: d.level, texels: b ? +b.texels.toFixed(2) : 0, sheet: window.__app.art.band ? [window.__app.art.band.camera.stats.w, window.__app.art.band.camera.stats.h].join('x') : '', now: performance.now(), steps, audio: window.__app.audio.context()?.state ?? '-', cool: window.__app.cool?.on?.() ?? '-', anims: document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().iterations === Infinity).length }; }) });
const DO = {
  idle: () => {}, silent: async () => { const a = window.__app.audio; window.__app.stage.movie.leave(); if (a.isPlaying()) a.stop(); await new Promise((r) => setTimeout(r, 12000)); },
  play: () => { const a = window.__app; a.stage.movie.leave(); a.audio.unlock(); if (!a.audio.isPlaying()) a.audio.play('song'); },
  film: () => { const a = window.__app; a.audio.unlock(); a.stage.movie.enter(); },
  sleep: async () => { const a = window.__app; a.stage.movie.leave(); if (a.audio.isPlaying()) a.audio.stop(); await new Promise((r) => setTimeout(r, 24000)); },      // left alone for longer than 20 s
  shelf: () => { if (!document.body.classList.contains('shelf-open')) window.__app.els.btnLock.click(); },
  plate: () => { const a = window.__app; a.stage.movie.leave(); if (!a.audio.isPlaying()) a.audio.play('song'); document.querySelector('#seq .spot').click(); },
  shut: () => dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
  studio: () => { const a = window.__app; a.stage.movie.leave(); if (a.audio.isPlaying()) a.audio.stop(); document.querySelector('#btnStudio').click(); },
};
if (o.shots) mkdirSync(o.shots, { recursive: true });
const rows = [];
for (const s of scenes) {
  await run(DO[s]); await sleep(3000);
  const pid = (await root.send('SystemInfo.getProcessInfo')).processInfo.find((p) => p.type === 'GPU')?.id, g0 = await gpuNow(pid); await look();
  const a = await look(); await sleep(secs * 1000); const b = await look(), g1 = await gpuNow(pid);
  const T = (b.h.now - a.h.now) / 1000, per = (x) => +(x / T).toFixed(1), h = (k) => per(b.h[k] - a.h[k]), m = (k) => per((b.m[k] - a.m[k]) * 1000), cpu = (t) => per(b.p.filter((p) => !t || p.type === t).reduce((q, p) => q + p.cpuTime - (a.p.find((z) => z.id === p.id)?.cpuTime ?? 0), 0) * 1000);
  // how far the step events stray from the audio clock (ms, most against least)
  const off = b.h.steps.map(([t, e]) => t - e * 1000), stray = off.length ? +(Math.max(...off) - Math.min(...off)).toFixed(1) : null;
  rows.push({ scene: s, raf: h('raf'), beats: h('beats'), drawn: per(b.h.draws), poses: h('poses'), task: m('TaskDuration'), js: m('ScriptDuration'), style: per((b.m.RecalcStyleDuration + b.m.LayoutDuration - a.m.RecalcStyleDuration - a.m.LayoutDuration) * 1000), figs: h('figs'), draw: per(b.h.drawMs), gl: h('gl'), '2d': h('img'), clay: h('gpu'), gpu: +((g1[0] - g0[0]) / (g1[1] - g0[1]) * 1000).toFixed(1), cpu: cpu(), cpuGpuProc: cpu('GPU'), canvas: b.h.canvas, texels: b.h.texels, sheet: b.h.sheet, lvl: b.h.level, cool: b.h.cool, audio: b.h.audio, anims: b.h.anims, stray });
}
// (pictures last: a headless browser that has been asked for one no longer keeps to 60 frames a second)
if (o.shots) for (const s of scenes) { await run(DO[s]); await sleep(2500); for (let i = 0; i < 2; i++) { const { data } = await page.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(o.shots, `${o.name || 'heat'}-${s}-${i}.png`), Buffer.from(data, 'base64')); await sleep(400); } }
console.log(await run(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g?.getExtension('WEBGL_debug_renderer_info'); return (e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?') + ' | dpr ' + devicePixelRatio + ' ' + innerWidth + 'x' + innerHeight; }), `| ${base} ${o.query || ''} ${n} figures, ${hz} Hz`);
const keys = Object.keys(rows[0]), wide = keys.map((k) => Math.max(k.length, ...rows.map((r) => String(r[k]).length)));
for (const r of [Object.fromEntries(keys.map((k) => [k, k])), ...rows]) console.log(keys.map((k, i) => String(r[k]).padStart(wide[i])).join('  '));
if (errors.length) console.log('ERRORS', [...new Set(errors)].slice(0, 8).join('\n'));
try { await Promise.race([root.send('Browser.close'), sleep(3000)]); } catch { /* gone */ } await sleep(500); proc.kill();
try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* left in the temp folder */ }
process.exit(0);
