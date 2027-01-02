// A headless Edge over DevTools for sound-test.mjs and screens-test.mjs: dev/browser.mjs with a profile name of its own (pooccer-screens-), and pages with sound on
// request (go(query, { sound: true }): the browser itself is still silent). One finger of several is lifted with touch('touchEnd', [the one that lifts]).
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function open({ hz = 0, base = process.env.POOCCER_BASE || 'http://127.0.0.1:8377/pooccer/' } = {}) {
  const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync), dir = mkdtempSync(join(tmpdir(), 'pf-pooccer-'));
  const proc = spawn(exe, ['--headless=new', '--disable-gpu-sandbox', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--no-first-run', '--mute-audio', '--remote-debugging-port=0', '--user-data-dir=' + dir, 'about:blank'], { stdio: 'ignore' });
  let port; for (let i = 0; i < 100 && !port; i++) { await sleep(100); try { port = readFileSync(join(dir, 'DevToolsActivePort'), 'utf8').split('\n'); } catch { /* not yet */ } }
  const tab = (await (await fetch(`http://127.0.0.1:${port[0]}/json/list`)).json()).find((t) => t.type === 'page'), ws = new WebSocket(tab.webSocketDebuggerUrl), wait = new Map(); let id = 0; const errors = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { const [ok, no] = wait.get(d.id); wait.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); } else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); else if (d.method === 'Runtime.consoleAPICalled' && /error|warning/.test(d.params.type)) errors.push(d.params.args.map((x) => x.value ?? x.description).join(' ')); };
  await new Promise((ok) => { ws.onopen = ok; }); const send = (method, params = {}) => new Promise((y, z) => { wait.set(++id, [y, z]); ws.send(JSON.stringify({ id, method, params })); });
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${(hz) => {
    const H = window.__n = { raf: 0, gl: 0 }, step = 1000 / hz; window.__pads = [null, null, null, null]; navigator.getGamepads = () => window.__pads;
    if (hz) { let q = [], seq = 0, set = false; const go = () => { set = false; const l = q; q = []; const t = performance.now(); for (const [, f] of l) { H.raf++; f(t); } }; window.requestAnimationFrame = (f) => { q.push([++seq, f]); if (!set) { set = true; const t = performance.now(); setTimeout(go, Math.ceil(t / step + 0.02) * step - t); } return seq; }; window.cancelAnimationFrame = (i) => { q = q.filter((e) => e[0] !== i); }; }
    else { const f = window.requestAnimationFrame; window.requestAnimationFrame = (g) => f.call(window, (t) => { H.raf++; g(t); }); }
    const P = WebGL2RenderingContext.prototype; for (const n of ['drawArrays', 'drawArraysInstanced']) { const f = P[n]; P[n] = function (...a) { H.gl++; return f.apply(this, a); }; }
  }})(${hz})` });
  const run = async (code) => { const r = await send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const until = async (check, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await run(`return !!(${check})`)) return true; } catch { /* the page is not there yet */ } await sleep(100); } return false; };
  const key = async (code, ms = 40) => { const vk = { Enter: 13, Escape: 27, Space: 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 }[code] || code.charCodeAt(3); await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code, key: code, windowsVirtualKeyCode: vk }); await sleep(ms); await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code, windowsVirtualKeyCode: vk }); };
  const touch = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, i = 0]) => ({ x, y, id: i })) });
  let fingers = false;
  return {
    send, run, until, key, touch, errors,
    async size(w, h, phone = false) { fingers = phone; await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: phone ? 3 : 1, mobile: phone, screenWidth: w, screenHeight: h }); await send('Emulation.setTouchEmulationEnabled', { enabled: phone, maxTouchPoints: 5 }); },
    async go(query = '', { sound = false } = {}) { await run('window.__old = 1'); errors.length = 0; await send('Page.navigate', { url: `${base}?${sound ? '' : 'mute&'}fresh${/arena=/.test(query) ? '' : '&arena=washroom'}${query}` }); return until(`!window.__old && window.app && app.ui && app.step && app.ui.screen !== 'loading' && app.screen !== 'loading'`, 180000);      // not the page before it, which may still answer for a moment
    },
    /** press what a person would press: by its place on the screen */
    async tap(sel) { const p = await run(`const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => e.offsetParent); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]`); if (!p) throw new Error('nothing to press: ' + sel); if (fingers) { await touch('touchStart', [p]); await sleep(30); await touch('touchEnd', []); } else for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); await sleep(120); },
    async heat(ms = 3000) { const ask = `return { ...__n, t: performance.now() }`, a = await run(ask); await sleep(ms); const b = await run(ask), s = (b.t - a.t) / 1000; return { calls: Math.round((b.raf - a.raf) / s), draws: Math.round((b.gl - a.gl) / s) }; },
    async shot(file, clip) { const jpg = /jpe?g$/.test(file), r = await send('Page.captureScreenshot', { format: jpg ? 'jpeg' : 'png', ...(jpg ? { quality: 86 } : {}), ...(clip ? { clip } : {}) }); writeFileSync(file, Buffer.from(r.data, 'base64')); },
    // the profile is a few hundred megabytes: wait for Edge to be gone and keep trying, or it stays in the temp folder for good (the owner, 2026-12-29: the disk filled up)
    async close() { const gone = new Promise((r) => proc.once('exit', r)); await Promise.race([send('Browser.close').catch(() => {}), sleep(2500)]); await Promise.race([gone, sleep(4000)]); if (proc.exitCode === null) { try { execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone already */ } } try { ws.close(); } catch { /* closed */ } await sleep(300); const wipe = () => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 12, retryDelay: 250 }); return true; } catch { return false; } };
      if (!wipe()) {      // parts of it outlive the first process: those that were started with this very profile, and no others
        try { execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "Name='msedge.exe' or Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${basename(dir)}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`], { stdio: 'ignore', timeout: 60000 }); } catch { /* nothing to stop */ }
        await sleep(800); if (!wipe()) console.log('could not remove the browser profile ' + dir); } },
  };
}
