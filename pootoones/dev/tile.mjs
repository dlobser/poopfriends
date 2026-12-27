// node pootoones/dev/tile.mjs      draws the main menu's PooToones tile strip in a headless Edge or Chrome (the dev server must be running).
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync); if (!exe) throw new Error('no Edge or Chrome');
const url = 'http://127.0.0.1:8377/pootoones/dev/tile.html' + (process.argv[2] ? '?' + process.argv[2] : ''), dir = mkdtempSync(join(tmpdir(), 'tile-'));
const html = await new Promise((ok, no) => execFile(exe, ['--headless=new', '--disable-gpu-sandbox', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--no-first-run', '--user-data-dir=' + dir, '--virtual-time-budget=60000', '--timeout=90000', '--dump-dom', url], { maxBuffer: 4e8, timeout: 150000 }, (e, o) => (o ? ok(o) : no(e))));
try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* left in the temp folder */ }
const m = /PIC (\S+) (\S+) ([A-Za-z0-9+/=]+)/.exec(html), to = fileURLToPath(new URL('../../menu/pootoones-dance.png', import.meta.url));
if (m) { writeFileSync(to, Buffer.from(m[3], 'base64')); console.log('saved', to); } else console.log((/ERR [^<]*/.exec(html) || [html.slice(0, 400)])[0]);
