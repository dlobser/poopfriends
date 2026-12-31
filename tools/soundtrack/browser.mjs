// A hidden, muted Edge of our own for the pieces that need Web Audio, and a small listener on a free port that takes the samples back.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), PAGE = 'http://127.0.0.1:8377/tools/soundtrack/render.html';
export async function open() {
  const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync), dir = mkdtempSync(join(tmpdir(), 'pfsound-'));
  const proc = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--mute-audio', '--disable-background-timer-throttling', '--remote-debugging-port=0', '--user-data-dir=' + dir, 'about:blank'], { stdio: 'ignore' }), inbox = [];
  const server = createServer((q, a) => { a.setHeader('Access-Control-Allow-Origin', '*'); a.setHeader('Access-Control-Allow-Headers', '*'); a.setHeader('Access-Control-Allow-Private-Network', 'true'); if (q.method !== 'POST') return a.end(); const got = []; q.on('data', (d) => got.push(d)); q.on('end', () => { const b = Buffer.concat(got); inbox[+q.url.slice(1)] = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); a.end('ok'); }); });
  const close = async () => { server.close(); const gone = new Promise((r) => proc.once('exit', r)); if (proc.exitCode == null) { proc.kill(); await Promise.race([gone, sleep(4000)]); } await sleep(300); try { rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 }); } catch { console.log('could not remove the browser profile ' + dir); } };
  try {
    await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
    let port; for (let i = 0; i < 150 && !port; i++) { await sleep(100); try { port = readFileSync(join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { /* not yet */ } }
    const tab = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page'), ws = new WebSocket(tab.webSocketDebuggerUrl), wait = new Map(); let id = 0;
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (!d.id) return; const [ok, no] = wait.get(d.id); wait.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); };
    ws.onclose = () => { for (const [, no] of wait.values()) no(new Error('the browser went away')); wait.clear(); };
    await new Promise((ok) => { ws.onopen = ok; }); const send = (method, params = {}) => new Promise((y, z) => { wait.set(++id, [y, z]); ws.send(JSON.stringify({ id, method, params })); }); await send('Page.enable');
    const run = async (code) => { const r = await send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    return { close, async render(what, job) {        // -> { chs: [L, R], rate, lead, ... }; a fresh page every time, so nothing piles up
      await send('Page.navigate', { url: PAGE + '?' + Date.now() }); for (let i = 0; i < 200; i++) { await sleep(50); try { if (await run('return !!window.soundtrack')) break; } catch { /* loading */ } }
      inbox.length = 0; const info = await run(`return await window.soundtrack.${what}(${JSON.stringify({ ...job, to: `http://127.0.0.1:${server.address().port}` })})`); return { ...info, chs: inbox.splice(0, 2) };
    } };
  } catch (e) { await close(); throw e; }
}
