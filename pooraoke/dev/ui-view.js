// The control desk with a made-up app: nothing of ours is needed but js/ui, css/ui.css and the catalog. Every song and name here is invented.
//   (nothing)  a song is on, three people wait       ?stage a stage window is connected        ?first   the first visit: only the three songs of our own
//   ?empty     no library at all            ?bad   every call into the app throws      ?manual  no clock: app.step(n)
//   ?n=5000    how many songs               ?tab=songs|queue|fun|show   ?page=friends|set|show|words|screen      ?dj  the jukebox is playing
//   ?more  a locked folder and a list with no folder as well       ?open=3  the first three artists are open       ?slow  a folder is being read       ?menu  the three dots of the first folder are open       ?help  the sheet behind the ?
import * as catalog from '../js/core/catalog.js';
import { createUI } from '../js/ui/index.js';
const Q = new URLSearchParams(location.search), BAD = Q.has('bad'), FIRST = Q.has('first'), EMPTY = Q.has('empty'); window.calls = [];
const ui = (f, ...a) => app.ui && app.ui[f](...a), tell = (...t) => ui('handle', t.map((x) => (typeof x === 'string' ? { type: x } : x)));

/* ---- the library */
const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(77), pick = (a) => a[Math.floor(rnd() * a.length)];
const W1 = ['Plastic', 'Midnight', 'Wobbly', 'Lonely', 'Golden', 'Soggy', 'Electric', 'Second-hand', 'Tiny', 'Backwards'], W2 = ['Lasagne', 'Bicycle', 'Moonboots', 'Umbrella', 'Weekend', 'Radiator', 'Tuesday', 'Submarine', 'Trousers', 'Lighthouse'], W3 = ['', '', ' Again', ' Forever', ' (Slow)', ' in the Rain', ' Tonight'];
const A1 = ['The Damp', 'Gravy', 'Captain', 'Doris and the', 'Velvet', 'DJ', 'Los', 'Little', 'Saint', 'Uncle', 'The Brass', 'Nervous', 'Big', 'Crumbly', 'Professor', 'The Northern', 'Sweaty', 'Lord', 'Ginger', 'The Last', 'Plain', 'Auntie', 'Rubber', 'The Quiet', 'Dizzy', 'Mister', 'Hairy', 'Young', 'The Other', 'Cousin'];
const A2 = ['Towels', 'Pigeons', 'Biscuit', 'Lampshades', 'Turnip', 'Marmots', 'Puddings', 'Kettles', 'Wardrobe', 'Gherkins', 'Ferrets', 'Ottoman', 'Sandals', 'Buckets', 'Parsnip', 'Mildew', 'Otters', 'Crumpet', 'Ladders', 'Haddock', 'Slippers', 'Trombone', 'Cupboard', 'Weasels', 'Flannel', 'Pickles', 'Badger', 'Curtains', 'Moths', 'Gravel', 'Napkins', 'Teapot', 'Walrus', 'Doilies', 'Beetroot', 'Gutters', 'Cushions', 'Hatstand', 'Spoons', 'Porridge'];
const CAST = A2.flatMap((b) => A1.map((a) => `${a} ${b}`)).sort();      // 1,200 acts that never were
let list = EMPTY ? [] : [['Three Ply', 'lrc'], ['Hold It In', 'lrc'], ['Plop Goes the Weekend', 'lrc']].map(([title, kind], i) => ({ id: 'own' + i, group: 'own', title, artist: 'The Poop Friends', kind, builtin: true }));
let groups = EMPTY ? [] : [{ id: 'own', name: 'Our own songs', count: 3, builtin: true, locked: false }], seq = 0;
let acts = 0;
function addGroup(name, n, first = acts, many = Math.max(1, Math.round(n * 0.24)), more = {}) { acts = first + many; const g = { id: 'g' + ++seq, name, count: n, builtin: false, locked: false, saved: Date.now() - 6e5, ...more }, L = []; for (let i = 0; i < n; i++) L.push({ id: `${g.id}-${i}`, group: g.id, title: `${pick(W1)} ${pick(W2)}${pick(W3)}`, artist: i % 97 === 5 ? '' : CAST[(first + i % many) % CAST.length], kind: i % 41 === 7 ? 'none' : i % 3 ? 'cdg' : 'lrc', builtin: false }); L.sort((a, b) => a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title)); list = list.concat(L); groups.push(g); return g; }
if (!FIRST && !EMPTY) { const n = +Q.get('n') || 5000; addGroup('Party discs', Math.round(n * 0.7)); addGroup('Slow ones', Math.round(n * 0.3)); if (Q.has('more')) { addGroup('Garage tapes', 40, 300, 12, { locked: true }); addGroup('From a friend', 30, 500, 9, { needsFolder: true, saved: 0 }); } }
let byId = new Map(); const index = () => { byId = new Map(list.map((s) => [s.id, s])); }; index();
const arts = new Map(); let kept = null;
async function read(g) { for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 300)); g.found += 310; const L = []; for (let k = 0; k < 250; k++) L.push({ id: `${g.id}-${i}-${k}`, group: g.id, title: `${pick(W1)} ${pick(W2)}${pick(W3)}`, artist: CAST[(k * 7 + i * 131) % 1200], kind: 'cdg', builtin: false }); list = list.concat(L); g.count += 250; index(); tell('library'); } Object.assign(g, { busy: false, saved: Date.now() }); tell('library'); }
const boom = () => { throw new Error('made to fail'); };
const songs = BAD ? { get groups() { return boom(); }, get list() { return boom(); }, get: boom, search: boom, addFolder: async () => boom(), addFiles: boom } : {
  get groups() { return groups; }, get list() { return list; }, get: (id) => byId.get(id),
  search(t) { const w = t.toLowerCase().split(/\s+/); return list.filter((s) => { const q = `${s.title} ${s.artist}`.toLowerCase(); return w.every((x) => q.includes(x)); }).map((s) => s.id); },
  artists(id) { if (kept !== list) { kept = list; arts.clear(); } let A = arts.get(id); if (!A) { const m = new Map(); for (const s of list) if (s.group === id) { const k = s.artist.toLowerCase(); let a = m.get(k); if (!a) m.set(k, a = { key: k, name: s.artist, ids: [] }); a.ids.push(s.id); } A = [...m.values()].sort((a, b) => !a.key - !b.key || a.name.localeCompare(b.name)); arts.set(id, A); } return A; },
  /** a slow drive: the songs come in batches */
  async addFolder() { const g = addGroup('A slow drive', 0, 0, 1, { busy: true, found: 0, saved: 0 }); tell('library'); await read(g); return g; },
  async refresh(id) { calls.push(['refresh', id]); const g = groups.find((x) => x.id === id); Object.assign(g, { busy: true, found: 0 }); tell('library'); for (let i = 1; i < 9; i++) { await new Promise((r) => setTimeout(r, 120)); g.found = i * 400; tell('library'); } Object.assign(g, { busy: false, saved: Date.now() }); tell('library'); return true; },
  exportList(id) { const g = groups.find((x) => x.id === id); return g ? { name: g.name + '.pooraoke.json', text: JSON.stringify({ pooraoke: 1, name: g.name, songs: list.filter((s) => s.group === id).length }) } : null; },
  importList(text) { let d; try { d = JSON.parse(text); } catch { /* not ours */ } if (!d || d.pooraoke !== 1) throw new Error('That file is not a saved song list.'); const g = addGroup(d.name, d.songs, 700, 20, { needsFolder: true, saved: 0 }); index(); tell('library'); return g; },
  addFiles(f) { calls.push(['addFiles', f.length]); const g = addGroup('Dropped', 2); index(); tell('library'); return g; },
  async unlock(id) { calls.push(['unlock', id]); const w = groups.find((g) => g.id === id); w.wrongFolder = window.pickWrong === 'wrong'; if (window.pickWrong) return false; Object.assign(groups.find((g) => g.id === id), { locked: false, needsFolder: false, saved: Date.now() }); tell('library'); return true; },
  remove(id) { groups = groups.filter((g) => g.id !== id); list = list.filter((s) => s.group !== id); index(); tell('library'); },
};

/* ---- the app: what main offers, over a clock */
const settings = { ...catalog.SETTINGS }, now = { song: null, t: 0, duration: 0, playing: false, state: 'idle', cast: { singer: null, dancers: [], set: 'club' }, measured: false, dj: false, djIn: 0 };
const save = { v: 1, settings, vol: { music: 0.8, fx: 0.45 }, dj: false, mic: false, seen: FIRST || EMPTY ? {} : { sang: 1 }, groupsOpen: {} };
const app = window.app = { catalog, params: {}, save, saveSoon() {}, screen: 'ready', songs, settings, now, queue: [], stage: { connected: false, full: false, fps: 0, w: 0, h: 0 },
  audio: { get micLevel() { return Math.max(0, Math.sin(performance.now() / 260)) * 0.9; } },
  figures: { portrait: (id, px) => { const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'); x.fillStyle = `hsl(${id.length * 47},45%,62%)`; x.beginPath(); x.ellipse(px / 2, px / 2, px * 0.36, px * 0.42, 0, 0, 7); x.fill(); x.fillStyle = '#160e14'; for (const e of [0.38, 0.62]) { x.beginPath(); x.arc(px * e, px * 0.44, px * 0.07, 0, 7); x.fill(); } return c; } },
  art: { thumb: async (id, px) => { await new Promise((r) => setTimeout(r, 40)); const c = document.createElement('canvas'), t = catalog.THEMES[id]; c.width = px; c.height = px * 0.75; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, c.height); g.addColorStop(0, `rgb(${t.sky[0]})`); g.addColorStop(1, `rgb(${t.sky[1]})`); x.fillStyle = g; x.fillRect(0, 0, px, px); x.fillStyle = `rgb(${t.dirt})`; x.fillRect(0, px * 0.56, px, px); x.fillStyle = `rgb(${t.crust})`; x.fillRect(0, px * 0.55, px, 6); return c; } } };
const log = (n, f) => { app[n] = (...a) => { calls.push([n, ...a]); return BAD ? boom() : f(...a); }; };
let key = 0; const start = (id, by, dj) => { const s = byId.get(id), I = catalog.ANIMAL_IDS, k = Math.floor(rnd() * 9); now.song = { ...s, by: by || '', dj: !!dj }; now.t = 0; now.duration = 214; now.playing = true; now.state = 'playing'; now.djIn = 0; now.cast = { singer: dj ? null : I[k], dancers: [I[(k + 2) % 9], I[(k + 4) % 9], I[(k + 5) % 9]], set: settings.set === 'auto' ? 'tokyo' : settings.set }; tell('song', 'play'); };
log('sing', (id, by) => start(id, by)); log('enqueue', (id, by = '') => { app.queue.push({ key: ++key, id, by }); tell('queue'); }); log('dequeue', (k) => { app.queue = app.queue.filter((q) => q.key !== k); tell('queue'); });
log('move', (k, by) => { const i = app.queue.findIndex((q) => q.key === k), [q] = app.queue.splice(i, 1); app.queue.splice(i + by, 0, q); tell('queue'); });
log('stop', () => { Object.assign(now, { song: null, playing: false, state: 'idle', t: 0, duration: 0 }); tell('song'); });
log('next', () => { const q = app.queue.shift(); if (q) { start(q.id, q.by); tell('queue'); } else app.stop(); });
log('play', () => { now.playing = true; now.state = 'playing'; tell('play'); }); log('pause', () => { now.playing = false; now.state = 'paused'; tell('pause'); }); log('toggle', () => (now.playing ? app.pause() : app.play())); log('seek', (t) => { now.t = t; tell('seek'); }); log('restart', () => { now.t = 0; app.play(); });
log('set', (k, v) => { settings[k] = v; tell('settings'); }); log('cue', () => {}); log('setVolume', (b, v) => { save.vol[b] = v; }); log('mic', async (on) => on); log('cast', () => now.cast);
log('setDJ', (on) => { save.dj = on; now.dj = on; if (!on) { now.djIn = 0; if (now.song) now.song.dj = false; } else if (!now.song) now.djIn = 5; tell('dj'); }); log('fullscreen', () => document.getElementById('sheet').requestFullscreen());
log('popOut', () => { app.stage.connected = !app.stage.connected; Object.assign(app.stage, { w: 1920, h: 1080, fps: 60 }); fit(); tell('stage'); return true; });

/* ---- a picture: coloured lumps on a floor */
const sheet = document.createElement('div'), cv = document.createElement('canvas'), x = cv.getContext('2d'); sheet.id = 'sheet'; sheet.append(cv); cv.width = 800; cv.height = 450;
const rest = document.createElement('div'); rest.style.cssText = 'position:absolute;inset:0;display:grid;place-content:center;text-align:center;background:rgba(19,12,22,.85);color:#f8bc34;font:900 26px "Trebuchet MS"'; rest.textContent = 'On the big screen'; sheet.append(rest);
function fit() { const s = document.getElementById('screen'); if (!s) return; if (sheet.parentNode !== s) s.append(sheet); const W = s.clientWidth, H = s.clientHeight, k = Math.min(W / 16, H / 9), w = 16 * k | 0, h = 9 * k | 0; sheet.style.cssText = `left:${(W - w) / 2 | 0}px;top:${(H - h) / 2 | 0}px;width:${w}px;height:${h}px;`; rest.hidden = !app.stage.connected; rest.style.display = app.stage.connected ? 'grid' : 'none'; }
function draw() { const g = x.createLinearGradient(0, 0, 0, 450); g.addColorStop(0, '#46224f'); g.addColorStop(1, '#24123a'); x.fillStyle = g; x.fillRect(0, 0, 800, 450); x.fillStyle = '#543446'; x.fillRect(0, 360, 800, 90); for (let i = 0; i < 4; i++) { x.fillStyle = `hsl(${i * 77 + 330},45%,62%)`; x.beginPath(); x.ellipse(220 + i * 125, 320 - 12 * Math.abs(Math.sin(now.t * 6)), 34, 58, 0, 0, 7); x.fill(); } x.fillStyle = '#F6EBD6'; x.font = '900 34px "Arial Rounded MT Bold","Trebuchet MS",sans-serif'; x.textAlign = 'center'; x.fillText(now.song ? 'made-up words go up here' : 'Pooraoke', 400, 60); }
app.step = (n = 1) => { for (let i = 0; i < n; i++) { if (now.playing) { now.t += 1 / 60; if (now.t >= now.duration) { now.playing = false; now.state = 'ended'; tell('end'); } } if (now.djIn > 0 && (now.djIn -= 1 / 60) <= 0) start(list[0].id, '', true); ui('update', 1 / 60); } if (!app.stage.connected) draw(); };

app.ui = createUI(app); fit(); addEventListener('resize', () => { ui('resize'); fit(); }); new ResizeObserver(fit).observe(document.getElementById('screen'));
if (!FIRST && !EMPTY && !BAD) { const L = list.filter((s) => !s.builtin); start(L[3].id, 'Dana', false); now.t = 47; app.enqueue(L[40 % L.length].id, 'Big Trev'); app.enqueue(L[900 % L.length].id, 'Aunt Mo and the twins'); app.enqueue(L[77 % L.length].id, ''); if (Q.has('dj')) { app.queue = []; save.dj = now.dj = true; start(L[9].id, '', true); } }
if (Q.has('tab')) app.ui.go(Q.get('tab')); if (Q.has('page')) app.ui.show.show(Q.get('page')); if (Q.has('stage')) app.popOut(); if (Q.has('slow')) songs.addFolder();
for (let i = 0; i < (+Q.get('open') || 0); i++) { const n = [...document.querySelectorAll('.po-art')].filter((e) => e.offsetParent && !e.classList.contains('is-open')).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[i ? 1 : 0]; if (n) n.click(); } app.step(1); calls.length = 0;
if (Q.has("menu")) document.querySelectorAll(".po-gmore:not([hidden])")[0].click();
if (Q.has('help')) document.querySelector('.po-ask4').click();
let last = performance.now(); if (!Q.has('manual')) requestAnimationFrame(function f(t) { requestAnimationFrame(f); const n = Math.min(6, Math.round((t - last) / 16.7)); if (n > 0) { last = t; app.step(n); } });
