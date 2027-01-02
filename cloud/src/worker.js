// Hearts and notes for poopfriends.com: a Cloudflare Worker with a D1 database. Setting it up: ../README.md. Tests: ../test.mjs.
//   GET  /likes          { on, hearts, notes, likes: { game: people } }      (may be 30 seconds old)
//   POST /like           { game, visitor, on }          -> { game, count }
//   POST /note           { text, email, game, page }    -> { ok }
// and for the owner, with `Authorization: Bearer <ADMIN_TOKEN>`:
//   GET  /notes?before=id   { notes: [...], more }      POST /notes/delete { id }      POST /switch { hearts, notes }
// What is kept about a person: for a heart, the random id their browser made up; for a note, what they wrote and the browser's name. An address
// (IP) is never stored: only, for the rate limit, a hash of it with a random salt, and both are thrown away when the day is over.
import { IDS } from './ids.js';

const GAMES = new Set(IDS), FRESH = 30;      // seconds an answer of GET /likes may be old
// the Android app serves its pages from appassets.androidplatform.net, the Windows program from app://poopfriends
const HOMES = new Set(['https://poopfriends.com', 'https://www.poopfriends.com', 'https://appassets.androidplatform.net', 'app://poopfriends']);
const ours = (o) => !!o && (HOMES.has(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(o));
// how many of each one address may send: [seconds, how many] (a school or an office shares one address)
const LIMITS = { like: [[60, 40], [86400, 400]], note: [[600, 5], [86400, 30]], wrong: [[600, 10]] };
const MAX_BODY = 16384, MAX_TEXT = 2000;

class No extends Error { constructor(status, why) { super(why); this.status = status; } }
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = (s) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
const str = (v, name) => { if (v === undefined || v === null) return ''; if (typeof v !== 'string') throw new No(400, name + ' must be text'); return v; };
/** plain text: no control characters but new lines and tabs, no stray halves of letters */
const clean = (s) => s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').trim();

async function body(req) {
  if (!/^application\/json\b/i.test(req.headers.get('content-type') || '')) throw new No(415, 'send JSON');
  if (+(req.headers.get('content-length') || 0) > MAX_BODY) throw new No(413, 'too long');
  const reader = req.body ? req.body.getReader() : null, parts = []; let n = 0;
  while (reader) { const { done, value } = await reader.read(); if (done) break; n += value.length; if (n > MAX_BODY) { await reader.cancel(); throw new No(413, 'too long'); } parts.push(value); }
  const all = new Uint8Array(n); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; }
  let o; try { o = JSON.parse(new TextDecoder().decode(all)); } catch { throw new No(400, 'not JSON'); }
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new No(400, 'not an object');
  return o;
}

let today = null;      // { day, salt }, so that most requests need not ask for it
async function saltOf(env) {
  const day = new Date().toISOString().slice(0, 10); if (today && today.day === day) return today.salt;
  const made = await env.DB.prepare('INSERT OR IGNORE INTO salts (day, salt) VALUES (?, ?)').bind(day, hex(crypto.getRandomValues(new Uint8Array(32)))).run();
  if (made.meta.changes) await env.DB.batch([env.DB.prepare('DELETE FROM salts WHERE day <> ?').bind(day), env.DB.prepare('DELETE FROM taps')]);      // a new day: yesterday's hashes mean nothing now
  const row = await env.DB.prepare('SELECT salt FROM salts WHERE day = ?').bind(day).first(); today = { day, salt: row.salt }; return row.salt;
}
/** count one more of `kind` from this address, or refuse. look: only ask whether it is over already */
async function tap(req, env, kind, look = false) {
  const who = hex(await sha((await saltOf(env)) + '|' + (req.headers.get('cf-connecting-ip') || 'nobody'))).slice(0, 32), now = Date.now() / 1000;
  for (const [secs, most] of LIMITS[kind]) {
    const slot = `${kind}:${secs}:${Math.floor(now / secs)}`, late = () => new No(429, 'too many, try again later');
    if (look) { const r = await env.DB.prepare('SELECT n FROM taps WHERE who = ? AND slot = ?').bind(who, slot).first(); if (r && r.n >= most) throw late(); continue; }
    // at the limit nothing is written and no row comes back
    const r = await env.DB.prepare('INSERT INTO taps (who, slot, n) VALUES (?1, ?2, 1) ON CONFLICT (who, slot) DO UPDATE SET n = n + 1 WHERE n < ?3 RETURNING n').bind(who, slot, most).first();
    if (!r) throw late();
  }
}
async function owner(req, env) {
  if (!env.ADMIN_TOKEN) throw new No(503, 'no ADMIN_TOKEN is set');
  await tap(req, env, 'wrong', true);
  const m = /^Bearer (.+)$/.exec(req.headers.get('authorization') || ''), [a, b] = await Promise.all([sha(m ? m[1] : ''), sha(env.ADMIN_TOKEN)]);
  if (!m || !crypto.subtle.timingSafeEqual(a, b)) { await tap(req, env, 'wrong'); throw new No(401, 'wrong token'); }
}
async function switches(env) { const s = { hearts: true, notes: true }; for (const r of (await env.DB.prepare('SELECT name, value FROM switches').all()).results) if (r.name in s) s[r.name] = !!r.value; return s; }

let kept = null;      // the last answer, for the case where the edge cache does nothing (it may not on a workers.dev address)
async function likes(req, env, ctx) {
  if (kept && Date.now() - kept.at < FRESH * 1000) return kept.text;
  const key = new Request(new URL('/likes', req.url).href), hit = await caches.default.match(key).catch(() => null); if (hit) return hit.text();
  const [s, rows] = await Promise.all([switches(env), env.DB.prepare('SELECT game, COUNT(*) AS n FROM likes GROUP BY game').all()]), all = {};
  for (const g of IDS) all[g] = 0; for (const r of rows.results) if (GAMES.has(r.game)) all[r.game] = r.n;
  const text = JSON.stringify({ on: s.hearts || s.notes, hearts: s.hearts, notes: s.notes, likes: all }); kept = { at: Date.now(), text };
  ctx.waitUntil(caches.default.put(key, new Response(text, { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${FRESH}` } })).catch(() => {}));
  return text;
}
async function like(req, env) {
  const o = await body(req); if (typeof o.game !== 'string' || !GAMES.has(o.game)) throw new No(400, 'no such game');
  if (typeof o.visitor !== 'string' || !/^[a-zA-Z0-9-]{16,64}$/.test(o.visitor)) throw new No(400, 'bad visitor'); if (typeof o.on !== 'boolean') throw new No(400, 'on must be true or false');
  if (!(await switches(env)).hearts) throw new No(403, 'hearts are off'); await tap(req, env, 'like');
  const [, n] = await env.DB.batch([
    o.on ? env.DB.prepare('INSERT OR IGNORE INTO likes (game, visitor, at) VALUES (?, ?, ?)').bind(o.game, o.visitor, Date.now()) : env.DB.prepare('DELETE FROM likes WHERE game = ? AND visitor = ?').bind(o.game, o.visitor),
    env.DB.prepare('SELECT COUNT(*) AS n FROM likes WHERE game = ?').bind(o.game)]);
  return { game: o.game, on: o.on, count: n.results[0].n };
}
async function note(req, env) {
  const o = await body(req), text = clean(str(o.text, 'text')), email = clean(str(o.email, 'email')), game = str(o.game, 'game'), page = clean(str(o.page, 'page')).split(/[?#]/)[0];
  if (!text) throw new No(400, 'the note is empty'); if ([...text].length > MAX_TEXT) throw new No(413, 'the note is too long');
  if (email && (email.length > 200 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email))) throw new No(400, 'that is not an email address');
  if (game && !GAMES.has(game)) throw new No(400, 'no such game'); if (page && (page.length > 200 || page[0] !== '/')) throw new No(400, 'bad page');
  if (!(await switches(env)).notes) throw new No(403, 'notes are off'); await tap(req, env, 'note');
  await env.DB.prepare('INSERT INTO notes (at, text, email, game, page, agent) VALUES (?, ?, ?, ?, ?, ?)').bind(Date.now(), text, email, game, page, clean(req.headers.get('user-agent') || '').slice(0, 300)).run();
  return { ok: true };
}
async function notes(req, env) {
  await owner(req, env); const before = Number(new URL(req.url).searchParams.get('before')) || Number.MAX_SAFE_INTEGER;
  const { results } = await env.DB.prepare('SELECT id, at, text, email, game, page, agent FROM notes WHERE id < ? ORDER BY id DESC LIMIT 101').bind(before).all();
  return { notes: results.slice(0, 100), more: results.length > 100 };
}
async function erase(req, env) {
  await owner(req, env); const o = await body(req); if (!Number.isSafeInteger(o.id) || o.id < 1) throw new No(400, 'which note?');
  return { ok: true, gone: (await env.DB.prepare('DELETE FROM notes WHERE id = ?').bind(o.id).run()).meta.changes };
}
async function flip(req, env) {
  await owner(req, env); const o = await body(req), set = ['hearts', 'notes'].filter((k) => k in o); if (!set.length || set.some((k) => typeof o[k] !== 'boolean')) throw new No(400, 'hearts or notes, true or false');
  await env.DB.batch(set.map((k) => env.DB.prepare('INSERT INTO switches (name, value) VALUES (?1, ?2) ON CONFLICT (name) DO UPDATE SET value = ?2').bind(k, o[k] ? 1 : 0))); kept = null; await caches.default.delete(new Request(new URL('/likes', req.url).href)).catch(() => {});
  return switches(env);
}
const ROUTES = { 'GET /likes': likes, 'POST /like': like, 'POST /note': note, 'GET /notes': notes, 'POST /notes/delete': erase, 'POST /switch': flip };

export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get('origin'), path = new URL(req.url).pathname, mine = ours(origin);
    const head = { 'content-type': 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff', vary: 'Origin', ...(mine ? { 'access-control-allow-origin': origin } : {}) };
    const say = (status, o, more) => new Response(typeof o === 'string' ? o : JSON.stringify(o), { status, headers: { ...head, 'cache-control': 'no-store', ...more } });
    try {
      if (req.method === 'OPTIONS') return new Response(null, { status: mine ? 204 : 403, headers: { vary: 'Origin', ...(mine ? { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type, authorization', 'access-control-max-age': '86400' } : {}) } });
      const route = ROUTES[req.method + ' ' + path]; if (!route) throw new No(Object.keys(ROUTES).some((r) => r.endsWith(' ' + path)) ? 405 : 404, 'nothing here');
      if (req.method === 'POST' && !mine) throw new No(403, 'not from here');
      return say(200, await route(req, env, ctx), route === likes ? { 'cache-control': `public, max-age=${FRESH}` } : {});
    } catch (e) {
      if (e instanceof No) return say(e.status, { error: e.message });
      console.error(e); return say(500, { error: 'something broke' });
    }
  },
};
