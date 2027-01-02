// node test.mjs           Runs the Worker on this computer (wrangler dev --local, port 8541, a throwaway database) and tries every route.
// node test.mjs --stay    The same Worker on port 8540, left running, for trying the site with: see ../menu/LIKES.md.
// Nothing here talks to a Cloudflare account.
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fresh } from './ids.mjs';
import { IDS } from './src/ids.js';
const HERE = fileURLToPath(new URL('.', import.meta.url)), STAY = process.argv.includes('--stay'), PORT = STAY ? 8540 : 8541, URL0 = `http://127.0.0.1:${PORT}`, TOKEN = 'only-for-the-test', sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dir = mkdtempSync(join(tmpdir(), 'pf-likes-db-')), W = join(HERE, 'node_modules/wrangler/bin/wrangler.js'), env = { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' };
execFileSync(process.execPath, [W, 'd1', 'execute', 'poopfriends', '--local', '--persist-to', dir, '--file', 'schema.sql'], { cwd: HERE, env, stdio: 'pipe' });
const dev = spawn(process.execPath, [W, 'dev', '--local', '--ip', '127.0.0.1', '--port', String(PORT), '--inspector-port', String(PORT + 5), '--persist-to', dir, '--var', `ADMIN_TOKEN:${TOKEN}`], { cwd: HERE, env, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; dev.stdout.on('data', (d) => { log += d; }); dev.stderr.on('data', (d) => { log += d; });
const stop = async () => { try { if (process.platform === 'win32') execFileSync('taskkill', ['/pid', String(dev.pid), '/t', '/f'], { stdio: 'ignore' }); else dev.kill(); } catch { /* gone */ } await sleep(800); rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 }); };
let bad = 0, n = 0; const ok = (what, yes, got) => { n++; if (!yes) bad++; console.log((yes ? 'ok   ' : 'FAIL ') + what + (yes ? '' : '   got ' + JSON.stringify(got))); };
const SITE = 'https://poopfriends.com';
const ask = async (method, path, o, { origin = SITE, ip = '10.0.0.1', raw, ...head } = {}) => {
  const r = await fetch(URL0 + path, { method, headers: { ...(o || raw ? { 'content-type': 'application/json' } : {}), ...(origin ? { origin } : {}), 'cf-connecting-ip': ip, 'user-agent': 'TestBrowser/1.0', ...head }, body: raw ?? (o ? JSON.stringify(o) : undefined) });
  const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch { /* not JSON */ } return { s: r.status, j, h: r.headers };
};
const V = (k) => 'visitor-number-' + String(k).padStart(4, '0');
try {
  let up = false; for (let i = 0; i < 240 && !up; i++) { await sleep(500); try { up = (await fetch(URL0 + '/likes')).ok; } catch { /* not yet */ } } if (!up) throw new Error('wrangler did not start\n' + log);
  if (STAY) { console.log(`the Worker is on ${URL0}, token ${TOKEN}; Ctrl+C stops it`); await new Promise((r) => { process.on('SIGINT', r); process.on('SIGTERM', r); }); }
  else {
    ok('the list of games is the one in menu/games.js', fresh() === readFileSync(join(HERE, 'src/ids.js'), 'utf8').replace(/\r\n/g, '\n'), 'run node ids.mjs');
    let r = await ask('GET', '/likes'); ok('counts: every game, all nought, both switches on', r.s === 200 && IDS.every((g) => r.j.likes[g] === 0) && r.j.on && r.j.hearts && r.j.notes, r.j); ok('counts may be kept 30 seconds', r.h.get('cache-control') === 'public, max-age=30', r.h.get('cache-control'));
    r = await ask('POST', '/like', { game: 'golf', visitor: V(1), on: true }); ok('a heart counts 1', r.s === 200 && r.j.count === 1, r);
    r = await ask('POST', '/like', { game: 'golf', visitor: V(1), on: true }); ok('the same visitor again is still 1', r.j.count === 1, r.j);
    r = await ask('POST', '/like', { game: 'golf', visitor: V(2), on: true }); ok('a second visitor makes 2', r.j.count === 2, r.j);
    r = await ask('POST', '/like', { game: 'skid', visitor: V(1), on: true }); ok('another game counts for itself', r.j.count === 1, r.j);
    r = await ask('POST', '/like', { game: 'golf', visitor: V(1), on: false }); ok('taken back: 1', r.j.count === 1, r.j);
    r = await ask('POST', '/like', { game: 'golf', visitor: V(1), on: false }); ok('taken back twice: still 1', r.j.count === 1, r.j);
    const two = await Promise.all([1, 2, 3, 4, 5, 6].map(() => ask('POST', '/like', { game: 'tube', visitor: V(9), on: true }))); ok('six at once from one visitor count 1', two.every((q) => q.s === 200 && q.j.count === 1), two.map((q) => q.j));
    for (const [what, o, s] of [['an unknown game', { game: 'chess', visitor: V(1), on: true }, 400], ['a built-in name as a game', { game: '__proto__', visitor: V(1), on: true }, 400], ['a short visitor', { game: 'golf', visitor: 'x', on: true }, 400], ['a visitor with odd signs', { game: 'golf', visitor: "a' OR 1=1 --aaaaaaaaaa", on: true }, 400], ['on is not true or false', { game: 'golf', visitor: V(1), on: 1 }, 400], ['a list', [1], 400]]) { r = await ask('POST', '/like', o); ok(`refused: ${what}`, r.s === s, r); }
    r = await ask('POST', '/like', null, { raw: '{"game":' }); ok('refused: broken JSON', r.s === 400, r); r = await ask('POST', '/like', { game: 'golf', visitor: V(1), on: true }, { 'content-type': 'text/plain' }); ok('refused: not sent as JSON', r.s === 415, r);
    r = await ask('GET', '/like'); ok('the wrong method: 405', r.s === 405, r); r = await ask('GET', '/etc'); ok('no such address: 404', r.s === 404, r);

    for (const o of [SITE, 'http://localhost:8377', 'http://127.0.0.1:5000', 'https://appassets.androidplatform.net', 'app://poopfriends']) { r = await ask('OPTIONS', '/like', null, { origin: o }); ok('CORS: ' + o + ' may', r.s === 204 && r.h.get('access-control-allow-origin') === o, [r.s, r.h.get('access-control-allow-origin')]); }
    for (const o of ['https://evil.example', 'https://poopfriends.com.evil.example', 'http://poopfriends.com', 'http://localhost.evil.example', 'null']) { r = await ask('OPTIONS', '/like', null, { origin: o }); const w = await ask('POST', '/like', { game: 'golf', visitor: V(3), on: true }, { origin: o }); ok('CORS: ' + o + ' may not', r.s === 403 && !r.h.get('access-control-allow-origin') && w.s === 403 && !w.h.get('access-control-allow-origin'), [r.s, w.s]); }
    r = await ask('POST', '/like', { game: 'golf', visitor: V(3), on: true }, { origin: '' }); ok('a write with no origin: no', r.s === 403, r);

    const all = []; for (let i = 0; i < 45; i++) all.push((await ask('POST', '/like', { game: 'belt', visitor: V(100 + i), on: true }, { ip: '10.0.0.7' })).s); const good = all.filter((s) => s === 200).length, late = all.filter((s) => s === 429).length;
    ok('hearts from one address stop at 40 a minute', good + late === 45 && late > 0 && good >= 40, { good, late }); r = await ask('POST', '/like', { game: 'belt', visitor: V(300), on: true }, { ip: '10.0.0.8' }); ok('another address is not held up', r.s === 200, r);

    const mean = '<img src=x onerror=alert(1)> \u{1F4A9} \u0000\u202Eand\r\na second line';
    r = await ask('POST', '/note', { text: mean, email: 'a@b.co', game: 'golf', page: '/poogolf/?secret=1#x' }, { ip: '10.0.1.1' }); ok('a note goes in', r.s === 200 && r.j.ok, r);
    r = await ask('POST', '/note', { text: 'no email, from the main page', page: '/' }, { ip: '10.0.1.1' }); ok('a note with no email and no game', r.s === 200, r);
    for (const [what, o, s] of [['an empty note', { text: '  \n ' }, 400], ['a note of 2001', { text: 'x'.repeat(2001) }, 413], ['a body of 20000', { text: 'x'.repeat(20000) }, 413], ['a bad email', { text: 'hi', email: 'nope' }, 400], ['text that is a number', { text: 5 }, 400], ['an unknown game', { text: 'hi', game: 'chess' }, 400], ['a page elsewhere', { text: 'hi', page: 'https://x.y' }, 400]]) { r = await ask('POST', '/note', o, { ip: '10.0.1.2' }); ok(`refused: ${what}`, r.s === s, r); }
    r = await ask('POST', '/note', { text: '\u{1F4A9}'.repeat(2000) }, { ip: '10.0.1.3' }); ok('2000 poops are 2000 letters', r.s === 200, r);
    const ns = []; for (let i = 0; i < 7; i++) ns.push((await ask('POST', '/note', { text: 'note ' + i }, { ip: '10.0.1.4' })).s); ok('notes from one address stop at 5 in ten minutes', ns.filter((s) => s === 200).length >= 5 && ns.at(-1) === 429, ns);

    const key = { authorization: 'Bearer ' + TOKEN, ip: '10.0.2.1' };
    r = await ask('GET', '/notes', null, { ip: '10.0.2.2' }); ok('notes with no token: 401', r.s === 401 && !r.j.notes, r); r = await ask('GET', '/notes', null, { ip: '10.0.2.2', authorization: 'Bearer nope' }); ok('notes with a wrong token: 401', r.s === 401 && !r.j.notes, r); r = await ask('POST', '/notes/delete', { id: 1 }, { ip: '10.0.2.2' }); ok('deleting with no token: 401', r.s === 401, r); r = await ask('POST', '/switch', { hearts: false }, { ip: '10.0.2.2' }); ok('the switches with no token: 401', r.s === 401, r);
    r = await ask('GET', '/notes', null, key); const mineN = r.j.notes?.find((q) => q.game === 'golf'); ok('with the token: newest first', r.s === 200 && r.j.notes.length >= 7 && r.j.notes.every((q, i, a) => !i || q.id < a[i - 1].id), r);
    ok('a note keeps its words, email, game, page and browser, and nothing else', mineN && mineN.text === '<img src=x onerror=alert(1)> \u{1F4A9} and\na second line' && mineN.email === 'a@b.co' && mineN.page === '/poogolf/' && mineN.agent === 'TestBrowser/1.0' && Object.keys(mineN).sort().join() === 'agent,at,email,game,id,page,text', mineN);
    const had = r.j.notes.length; r = await ask('POST', '/notes/delete', { id: mineN.id }, key); const r2 = await ask('GET', '/notes', null, key); ok('deleted: one fewer', r.j.gone === 1 && r2.j.notes.length === had - 1 && !r2.j.notes.some((q) => q.id === mineN.id), r);
    r = await ask('POST', '/switch', { hearts: false }, key); ok('hearts off from the server', r.s === 200 && r.j.hearts === false && r.j.notes === true, r); const off = await ask('GET', '/likes'); ok('and the site is told at once', off.j.hearts === false && off.j.notes === true, off.j); r = await ask('POST', '/like', { game: 'golf', visitor: V(5), on: true }, { ip: '10.0.2.3' }); ok('then a heart is refused', r.s === 403, r);
    r = await ask('POST', '/switch', { hearts: true, notes: false }, key); r = await ask('POST', '/note', { text: 'hi' }, { ip: '10.0.2.3' }); ok('notes off: a note is refused', r.s === 403, r); await ask('POST', '/switch', { notes: true }, key);
    const tries = []; for (let i = 0; i < 12; i++) tries.push((await ask('GET', '/notes', null, { ip: '10.0.2.9', authorization: 'Bearer guess' + i })).s); ok('guessing the token stops at 10 in ten minutes', tries.at(-1) === 429, tries); r = await ask('GET', '/notes', null, { ...key, ip: '10.0.2.9' }); ok('and then even the right one must wait there', r.s === 429, r);
    await sleep(31000); r = await ask('GET', '/likes'); ok('after 30 seconds the counts are new', r.j.likes.golf === 1 && r.j.likes.skid === 1 && r.j.likes.tube === 1 && r.j.likes.belt === good + 1, r.j);
    const dump = execFileSync(process.execPath, [W, 'd1', 'execute', 'poopfriends', '--local', '--persist-to', dir, '--json', '--command', 'SELECT * FROM taps'], { cwd: HERE, env }).toString(); ok('no address is stored, only hashes', /"who": "[0-9a-f]{32}"/.test(dump) && !/10\.0\./.test(dump), dump.slice(0, 300));
    console.log(`\n${n - bad} of ${n} passed`);
  }
} catch (e) { bad++; console.error(e.message || e); } finally { await stop(); }
process.exit(bad ? 1 : 0);
