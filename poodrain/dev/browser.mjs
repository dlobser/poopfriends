// A headless Edge over DevTools for the page checks: dev/page-test.mjs. The dev server on 8377 must be running. Every page it opens is muted, and
// BEND_URL names another server: under load the python one drops a module now and then, and the page stays on Loading. navigator.getGamepads is replaced: a real controller may be plugged in.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function open({ hz = 0, base = process.env.BEND_URL || 'http://127.0.0.1:8377/poodrain/' } = {}) {
  const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync), dir = mkdtempSync(join(tmpdir(), 'pf-poodrain-'));
  const proc = spawn(exe, ['--headless=new', '--disable-gpu-sandbox', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--no-first-run', '--mute-audio', '--remote-debugging-port=0', '--user-data-dir=' + dir, 'about:blank'], { stdio: 'ignore' });
  // the profile is a few hundred megabytes: wait for Edge to be gone and keep trying, or it stays in the temp folder for good (the owner, 2026-12-29: the disk filled up)
  let bye = null; const close = async () => { const gone = new Promise((r) => (proc.exitCode != null || proc.signalCode ? r() : proc.once('exit', r))); try { if (bye) await Promise.race([bye(), sleep(3000)]); } catch { /* it went first */ } await Promise.race([gone, sleep(5000)]); if (proc.exitCode == null) spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); await Promise.race([gone, sleep(8000)]); await sleep(300); for (let i = 0; i < 20; i++) { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 250 }); return; } catch { await sleep(500); } } console.log('could not remove the browser profile ' + dir); };
  try { return await begin(); } catch (e) { await close(); throw e; }
  async function begin() {
  let port; for (let i = 0; i < 400 && !port; i++) { await sleep(100); try { port = readFileSync(join(dir, 'DevToolsActivePort'), 'utf8').split('\n'); } catch { /* not yet */ } }
  const tab = (await (await fetch(`http://127.0.0.1:${port[0]}/json/list`)).json()).find((t) => t.type === 'page'), ws = new WebSocket(tab.webSocketDebuggerUrl), wait = new Map(); let id = 0; const errors = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { const [ok, no] = wait.get(d.id); wait.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); } else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); else if (d.method === 'Runtime.consoleAPICalled' && /error|warning/.test(d.params.type)) errors.push(d.params.args.map((x) => x.value ?? x.description).join(' ')); };
  await new Promise((ok) => { ws.onopen = ok; }); const send = (method, params = {}) => new Promise((y, z) => { wait.set(++id, [y, z]); ws.send(JSON.stringify({ id, method, params })); });
  bye = () => send('Browser.close'); await send('Runtime.enable'); await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${(hz) => {
    const H = window.__n = { raf: 0, gl: 0 }, step = 1000 / hz; window.__pads = [null, null, null, null]; navigator.getGamepads = () => window.__pads;
    if (hz) { let q = [], seq = 0, set = false; const go = () => { set = false; const l = q; q = []; const t = performance.now(); for (const [, f] of l) { H.raf++; f(t); } }; window.requestAnimationFrame = (f) => { q.push([++seq, f]); if (!set) { set = true; const t = performance.now(); setTimeout(go, Math.ceil(t / step + 0.02) * step - t); } return seq; }; window.cancelAnimationFrame = (i) => { q = q.filter((e) => e[0] !== i); }; }
    else { const f = window.requestAnimationFrame; window.requestAnimationFrame = (g) => f.call(window, (t) => { H.raf++; g(t); }); }
    const P = WebGL2RenderingContext.prototype; for (const n of ['drawArrays', 'drawArraysInstanced']) { const f = P[n]; P[n] = function (...a) { H.gl++; return f.apply(this, a); }; }
  }})(${hz})` });
  const run = async (code) => { const r = await send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const until = async (check, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await Promise.race([run(`return !!(${check})`), sleep(30000).then(() => false)])) return true; } catch { /* the page is not there yet */ } await sleep(100); } return false; };
  const key = async (code, ms = 40, { modifiers = 0, repeats = 0 } = {}) => { const vk = { Enter: 13, Escape: 27, Space: 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Tab: 9, F2: 113, ShiftLeft: 16, ControlLeft: 17, AltLeft: 18, Slash: 191, Backspace: 8 }[code] || code.charCodeAt(3); await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code, key: code, windowsVirtualKeyCode: vk, modifiers }); for (let i = 0; i < repeats; i++) await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code, key: code, windowsVirtualKeyCode: vk, modifiers, autoRepeat: true }); await sleep(ms); await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code, windowsVirtualKeyCode: vk }); };
  const touch = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, i = 0]) => ({ x, y, id: i })) });
  let fingers = false;
  return {
    send, run, until, key, touch, errors,
    async size(w, h, phone = false) { fingers = phone; await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: phone ? 3 : 1, mobile: phone, screenWidth: w, screenHeight: h }); await send('Emulation.setTouchEmulationEnabled', { enabled: phone, maxTouchPoints: 5 }); },
    async go(query = '') {      // on a loaded machine a page now and then never gets past loading: say where it stood, and load it once more
      for (let t = 0; t < 3; t++) {
        errors.length = 0; await Promise.race([run(`window.__old = 1; return 0`).catch(() => 0), sleep(5000)]); await send('Page.navigate', { url: `${base}?mute&fresh${query}` });
        if (await until(`location.pathname.includes('poodrain') && !window.__old && window.app && app.screen !== 'loading'`, 90000)) return true;
        console.log('    (loading again: ' + errors.slice(0, 2).join(' | ').slice(0, 300) + ' ' + JSON.stringify(await Promise.race([run(`return [location.href, document.readyState, !!window.__old, window.app && app.screen, (document.getElementById('veilline') || {}).textContent]`).catch((e) => String(e)), sleep(8000).then(() => 'no answer')])) + ')');
      } throw new Error('the page did not come up: ' + query);
    },
    /** press what a person would press: by its place on the screen */
    async tap(sel) { const p = await run(`const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => e.offsetParent); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]`); if (!p) throw new Error('nothing to press: ' + sel); if (fingers) { await touch('touchStart', [p]); await sleep(30); await touch('touchEnd', []); } else for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); await sleep(120); },
    async heat(ms = 3000) { const ask = `return { ...__n, t: performance.now() }`, a = await run(ask); await sleep(ms); const b = await run(ask), s = (b.t - a.t) / 1000; return { calls: Math.round((b.raf - a.raf) / s), draws: Math.round((b.gl - a.gl) / s) }; },
    async shot(file, clip) { const jpg = /jpe?g$/.test(file), r = await send('Page.captureScreenshot', { format: jpg ? 'jpeg' : 'png', ...(jpg ? { quality: 86 } : {}), ...(clip ? { clip } : {}) }); writeFileSync(file, Buffer.from(r.data, 'base64')); },
    close,
  };
}
}
