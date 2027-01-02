// The site from its root, for the page checks: node dev/serve.mjs [port, default 8512] [another folder to lay over it, looked in first]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOTS = [...(process.argv[3] ? [resolve(process.argv[3])] : []), resolve(fileURLToPath(new URL('../../', import.meta.url)))], TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.json': 'application/json', '.wav': 'audio/wav' };
createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  for (const root of ROOTS) { const f = resolve(root + p); if (!f.startsWith(root + sep)) break; try { const b = await readFile(f); r.writeHead(200, { 'content-type': TYPE[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b); return; } catch { /* the next one */ } }
  r.writeHead(404); r.end();
}).listen(Number(process.argv[2]) || 8512, '127.0.0.1');
