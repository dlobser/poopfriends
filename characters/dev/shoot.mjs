// node characters/dev/shoot.mjs [id ...] [--whole] [--scale 1] [--to folder]      pictures of every pose into ../img/<id>-<pose>.png, drawn by
// clayCraft's own renderer in a headless Edge or Chrome that this starts and that ends by itself. The dev server must be running.
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CAST } from './cast.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a.splice(i, 2)[1]; }, scale = opt('scale', '1'), to = opt('to', fileURLToPath(new URL('../img', import.meta.url))), base = opt('base', 'http://127.0.0.1:8377'), page = opt('page', ''), from = opt('from', '');
const flag = (k) => a.includes('--' + k), ids = a.filter((v) => !v.startsWith('-')), list = ids.length ? ids : [...CAST.map((e) => e.id), 'creatures', 'sheet'];
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync); if (!exe) throw new Error('no Edge or Chrome found'); mkdirSync(to, { recursive: true });
for (const id of page ? [page] : list) {
  const whole = flag('whole') || id === 'sheet', url = page ? base + page : `${base}/characters/dev/shoot.html?ids=${id}&scale=${scale}${whole ? '&whole&bg' : ''}${from ? '&from=' + from : ''}`, dir = mkdtempSync(join(tmpdir(), 'shoot-'));
  const html = await new Promise((ok, no) => execFile(exe, ['--headless=new', '--disable-gpu-sandbox', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--no-first-run', '--user-data-dir=' + dir, '--virtual-time-budget=60000', '--timeout=90000', '--dump-dom', url], { maxBuffer: 4e8, timeout: 150000 }, (e, o) => (o ? ok(o) : no(e))));
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* left in the temp folder */ }
  let n = 0; for (const m of html.matchAll(/PIC (\S+) (\S+) ([A-Za-z0-9+/=]+)/g)) { writeFileSync(join(to, `${m[1]}-${m[2]}.png`), Buffer.from(m[3], 'base64')); n++; }
  const err = /(?:\n|>)ERR [^<]*/.exec(html); console.log(id, n + ' pictures', err ? err[0] : n ? '' : html.slice(0, 400));
}
