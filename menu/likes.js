// Hearts on the games, and a note to the people who make them. Loaded on every page by /menu/home.js; what it does is written up in /menu/LIKES.md.
(function () {
  /* ───────── the switches: everything that turns this on or off is here ───────── */
  var ADDRESS = 'https://poopfriends-cloud.davidlobser.workers.dev';          // where the Worker of /cloud/ lives, such as 'https://poopfriends-cloud.NAME.workers.dev'. Empty: no heart, no note, no request, ever.
  var HEARTS = true;         // false: no hearts anywhere
  var NOTES = true;          // false: no "message the devs"
  var IN_GAMES = false;      // false: the main page only (the owner's wish, 2027-01-01). true: a heart in every game's corner too; then /menu/home.js must load this file there as well (its line says how)
  // (Both can also be turned off from /cloud/inbox.html, with no push.)

  /* ───────── where the heart sits in each game ─────────
     at: a corner (tl tr bl br) or the middle of a side (ml mr), or the middle of the top or bottom (mt mb);  x, y: that many px further in.
     slide: it stands in a gap between buttons (mt, mb) whose place depends on the window: it moves along until it is on none of them.
     tall: the same for an upright window.  full: the game puts one element of its own in full screen, and the heart goes along.
     pad: false where pressing the right stick already means something: there the controller's pointer can click the heart.
     A game that is not here gets DEFAULT. */
  var DEFAULT = { at: 'br', tall: { at: 'bl', x: -8, y: -9 } };
  var LOW = { at: 'bl', x: -8, y: -9 };      // tight in the corner, under the last row of buttons
  var PLACE = {
    flushed: { at: 'br', full: true, tall: { at: 'mb', x: -30, y: -2 } }, skid: { at: 'br', tall: LOW }, quest: { at: 'br', tall: { at: 'mb', x: -4, y: -9 } }, pigeon: { at: 'br', tall: LOW }, snake: { at: 'br', tall: LOW }, dig: { at: 'br', tall: LOW }, fps: { at: 'br', tall: { at: 'ml', y: -72 } },
    fighter: { at: 'mb', x: -271, y: 4, slide: true, tall: { at: 'mr', y: 150 } }, puzzle: { at: 'br', x: -4, tall: { at: 'br', x: -4, y: -9 } }, wars: { at: 'br', tall: { at: 'mb', x: -4, y: -9 } }, who: { at: 'br', tall: { at: 'mb', x: -36, y: -9 } }, belt: { at: 'br', tall: LOW }, poople: { at: 'br', tall: LOW },
    runs: { at: 'br', tall: LOW }, drain: { at: 'br', tall: { at: 'bl' } }, hockey: { at: 'br', x: -4, y: -4, tall: { at: 'mb', x: 18, y: -9 } }, tube: { at: 'br', tall: LOW }, pooccer: { at: 'br', tall: LOW },
    angry: { at: 'br', tall: { at: 'mr', y: 29 } }, golf: { at: 'br', tall: { at: 'mr', y: -5 } }, chinko: { at: 'br', tall: { at: 'bl' } }, patrol: { at: 'br', tall: LOW },
    painter: { at: 'bl', pad: false, tall: { at: 'tl', y: 62 } }, studio: { at: 'mt', x: 135, y: 6, slide: true, tall: { at: 'mt', x: 45, y: 4 } }, toones: { at: 'bl', pad: false, tall: { at: 'tr', y: 2 } }, cards: { at: 'br', tall: { at: 'bl', y: 72 } }, karaoke: { at: 'mt', x: 300, y: 4, slide: true, tall: { at: 'tl', y: 64 } },
  };
  // pages that are a listed game though its link in menu/games.js is another address
  var ALSO = { '/sketches/flushed/climb/': '/flushed/' };

  if (window.pfLikes) return;
  var doc = document, root = doc.documentElement, path = location.pathname.replace(/index\.html$/, ''), MAIN = path === '/';
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {      // on this computer only: another Worker to try with
    // ?cloud=http://127.0.0.1:8540 is remembered (localStorage pfCloud), so it holds from the main page into a game; ?cloud=off forgets it
    try { var asked = new URLSearchParams(location.search).get('cloud'); if (asked === 'off') localStorage.removeItem('pfCloud'); else if (asked) localStorage.setItem('pfCloud', asked); ADDRESS = localStorage.getItem('pfCloud') || ADDRESS; } catch (e) { /* no storage */ }
  }
  ADDRESS = ADDRESS.replace(/\/+$/, '');
  if (!ADDRESS || !(HEARTS || NOTES) || (!MAIN && !IN_GAMES) || /^\/(music|mp3)\//.test(path)) return;

  var GAMES = [], data = null, game = null, kit = null, KEEP = 'pfHearts', HOLD = 350;      // ms the right stick is held in for a heart
  var touchy = function () { return matchMedia('(hover: none) and (pointer: coarse)').matches; };
  var css = function (text) { var s = doc.createElement('style'); s.textContent = text; (doc.head || root).appendChild(s); };
  var el = function (tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };

  /* ───────── what this browser remembers: a random id, which games it has hearted, and the last counts it was told ───────── */
  var mem = { visitor: '', on: {}, seen: {} };
  function recall() {
    try { var o = JSON.parse(localStorage.getItem(KEEP) || 'null'); if (o && typeof o.visitor === 'string') mem = { visitor: o.visitor, on: o.on || {}, seen: o.seen || {} }; } catch (e) { /* as it was */ }
    // the Worker's counts may be half a minute old: what it said to our own heart is newer
    if (data) for (var id in mem.seen) if (Date.now() - mem.seen[id][1] < 60000) data.likes[id] = mem.seen[id][0];
  }
  function keep() {
    if (!mem.visitor) { var b = crypto.getRandomValues(new Uint8Array(16)); mem.visitor = Array.prototype.map.call(b, function (v) { return (v + 256).toString(16).slice(1); }).join(''); }
    try { localStorage.setItem(KEEP, JSON.stringify(mem)); } catch (e) { /* for this page only, then */ }
  }
  var mine = function (id) { return !!mem.on[id]; }, count = function (id) { return Math.max(data.likes[id] || 0, mine(id) ? 1 : 0); };
  var words = function (id) { var n = count(id); return !n ? 'Be the first to love this' : n === 1 ? (mine(id) ? 'You love this' : '1 person loves this') : n.toLocaleString() + ' people love this'; };
  var can = function (g) { return !!(g && data && data.hearts && Object.prototype.hasOwnProperty.call(data.likes, g.id)); };

  function send(where, o) {
    var stop = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (stop) stop.abort(); }, 9000);
    return fetch(ADDRESS + where, { method: o ? 'POST' : 'GET', headers: o ? { 'content-type': 'application/json' } : {}, body: o ? JSON.stringify(o) : undefined, signal: stop ? stop.signal : undefined, credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (r) { clearTimeout(t); if (!r.ok) { var e = new Error('no'); e.status = r.status; throw e; } return r.json(); }, function (e) { clearTimeout(t); throw e; });
  }
  /* A heart given or taken back: shown at once, then told to the Worker; put back as it was if that says no. */
  var busy = {};
  function toggle(g) {
    if (!can(g)) return; var id = g.id, was = mine(id), n = count(id);
    if (was) delete mem.on[id]; else mem.on[id] = 1;
    data.likes[id] = Math.max(0, n + (was ? -1 : 1)); delete mem.seen[id]; keep(); paint(id, !was);
    if (busy[id]) return; busy[id] = true;      // pressed again while the last one is under way: what it is by then is sent after
    (function tell(from, count0) {
      var want = mine(id);
      send('/like', { game: id, visitor: mem.visitor, on: want }).then(function (r) {
        if (mine(id) !== want) return tell(want, r.count);
        busy[id] = false; data.likes[id] = r.count; mem.seen[id] = [r.count, Date.now()]; keep(); paint(id);
      }, function () { busy[id] = false; if (from) mem.on[id] = 1; else delete mem.on[id]; data.likes[id] = count0; keep(); paint(id); });
    })(was, n);
  }

  /* ───────── the look ───────── */
  var HEART = '<svg viewBox="0 0 40 38" aria-hidden="true"><path class="b" d="M20 35.500C9 27.500 2.500 20.500 2.500 12.500 2.500 6.500 7 2.500 12 2.500c3.600 0 6.400 2 8 5 1.600-3 4.400-5 8-5 5 0 9.500 4 9.500 10 0 8-6.500 15-17.500 23z"/><path class="d" d="M20 35.500C9 27.500 2.500 20.500 2.500 12.500c0 0 .8 6 6.500 11.500S18 31 22 31.500c6-3.500 13.500-9.500 15.500-19 0 8-6.500 15-17.500 23z"/><path class="l" d="M6.800 12c.3-3.300 2.500-5.200 5.200-5.300"/></svg>';
  var FONT = 'font-family:"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif';
  css('.pf-hs svg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(1px 2px 1px rgba(40,14,34,.55))}.pf-hs .b{fill:#F6EBD6;stroke:#432536;stroke-opacity:.35;stroke-width:1}.pf-hs .d{fill:#8d5a72;opacity:.42}.pf-hs .l{fill:none;stroke:#fff;stroke-width:2.600;stroke-linecap:round;opacity:.85}'
    + '.pf-hs.on .b{fill:#F0307F}.pf-hs.on .d{fill:#8d1247;opacity:.55}.pf-hs.on .l{stroke:#ffc9de}'
    + '#pf-heart{all:initial;position:fixed;z-index:2147482000;width:48px;height:48px;' + FONT + ';-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}#pf-heart *{box-sizing:border-box}#pf-heart[hidden]{display:none}'
    + '#pf-heart>button{all:unset;box-sizing:border-box;display:block;width:48px;height:48px;padding:7px;cursor:pointer;opacity:.55;transition:opacity .4s,transform .15s;touch-action:manipulation;-webkit-touch-callout:none}'
    + '#pf-heart.calm>button{opacity:.3}#pf-heart.up>button,#pf-heart>button:hover,#pf-heart>button:focus-visible,#pf-heart>button.pf-padmark{opacity:1}#pf-heart>button:focus-visible{outline:3px dashed #F8BC34;outline-offset:-2px;border-radius:14px}#pf-heart>button:hover{transform:scale(1.1)}'
    + '.pf-pop svg{animation:pf-pop .5s cubic-bezier(.3,1.6,.5,1)}@keyframes pf-pop{0%{transform:scale(.6)}45%{transform:scale(1.45) rotate(-8deg)}100%{transform:none}}'
    + '#pf-heart>div{position:absolute;display:none;width:max-content;max-width:min(240px,70vw);padding:9px 13px 10px;border-radius:15px 18px 14px 19px;background:#F6EBD6;color:#432536;font-size:15px;font-weight:700;line-height:1.25;text-align:center;box-shadow:inset 2px 2px 2px rgba(255,255,255,.8),inset -2px -3px 3px rgba(67,37,54,.22),2px 4px 8px rgba(30,8,24,.5)}'
    + '#pf-heart.up>div{display:block}#pf-heart>div b{display:block;font-weight:700}#pf-heart>div small{display:block;margin-top:1px;font-size:12px;opacity:.72}'
    + '#pf-heart>div button{all:unset;display:inline-block;margin-top:5px;padding:5px 12px 6px;border-radius:11px;background:#F8BC34;color:#432536;font-size:13px;font-weight:700;cursor:pointer;box-shadow:inset 1px 1px 1px rgba(255,255,255,.65),inset -1px -2px 2px rgba(67,37,54,.28),1px 2px 2px rgba(30,8,24,.4)}#pf-heart>div button:hover{filter:brightness(1.07)}#pf-heart>div button:focus-visible{outline:3px dashed #F0307F;outline-offset:1px}'
    + '@media (prefers-reduced-motion:reduce){.pf-pop svg{animation:none}#pf-heart>button{transition:none}}@media print{#pf-heart{display:none}}');

  /* ───────── the heart of a game's page ───────── */
  var box = null, btn = null, say = null, line = null, shutT = 0, calmT = 0, placeOf = function () { return PLACE[game.id] || DEFAULT; };
  function paint(id, pop) {
    if (box && game && game.id === id) {
      var on = mine(id); btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on ? 'true' : 'false'); btn.setAttribute('aria-label', (on ? 'You hearted this game. ' : 'Heart this game. ') + words(id)); line.textContent = words(id);
      btn.classList.remove('pf-pop'); if (pop) { void btn.offsetWidth; btn.classList.add('pf-pop'); }
    }
    if (MAIN) home.paint(id, pop);
  }
  function show(ms) { clearTimeout(shutT); box.classList.add('up'); if (ms) shutT = setTimeout(hide, ms); }
  function hide() { clearTimeout(shutT); box.classList.remove('up'); }
  var at = 0, from = 0;      // (slide) how far along it stands now, and how far it would like to
  function put() {
    var p = placeOf(); if (p.tall && innerHeight > innerWidth) p = p.tall; var s = box.style, a = p.at, x = p.x || 0, y = p.y || 0, t = say.style;
    s.cssText = ''; t.cssText = ''; var safe = function (side, n) { return 'calc(' + (4 + n) + 'px + env(safe-area-inset-' + side + ',0px))'; };
    if (a[0] === 'm') {
      if (a[1] === 'l' || a[1] === 'r') { s[a[1] === 'l' ? 'left' : 'right'] = safe(a[1] === 'l' ? 'left' : 'right', x); s.top = 'calc(50% - ' + (24 - y) + 'px)'; t[a[1] === 'l' ? 'left' : 'right'] = '50px'; t.top = '2px'; }
      else { s[a[1] === 't' ? 'top' : 'bottom'] = safe(a[1] === 't' ? 'top' : 'bottom', y); s.left = 'calc(50% - ' + (24 - x) + 'px)'; t[a[1] === 't' ? 'top' : 'bottom'] = '50px'; t.left = '24px'; t.transform = 'translateX(-50%)'; }
    } else {
      var v = a[0] === 't' ? 'top' : 'bottom', h = a[1] === 'l' ? 'left' : 'right'; s[v] = safe(v, y); s[h] = safe(h, x); t[v] = '50px'; t[h] = '2px';
    }
    at = from = x; slide();
  }
  function slide() {
    var p = placeOf(); if (p.tall && innerHeight > innerWidth) p = p.tall; if (!p.slide || doc.hidden || box.matches(':hover')) return;
    var y = box.getBoundingClientRect().top + 24, mid = innerWidth / 2, taken = function (x) {
      if (mid + x < 30 || mid + x > innerWidth - 30) return true;
      for (var k = -24; k <= 24; k += 12) { var e = doc.elementFromPoint(mid + x + k, y); if (!e) continue; if (e.closest('button,a,input,select,textarea,[role=button],h1,h2,h3,img,svg')) return true; for (var n = e.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.nodeValue.trim()) return true; }
      return false;
    };
    box.style.pointerEvents = 'none'; btn.style.pointerEvents = 'none';
    var go = at; if (taken(at)) for (var d = 0; d < innerWidth; d += 8) { if (!taken(from + d)) { go = from + d; break; } if (!taken(from - d)) { go = from - d; break; } }
    box.style.pointerEvents = btn.style.pointerEvents = ''; if (go !== at) { at = go; box.style.left = 'calc(50% - ' + (24 - at) + 'px)'; }
  }
  function lodge() {      // a game may put an element of its own in full screen: only what is inside it can be seen then
    var f = doc.fullscreenElement || doc.webkitFullscreenElement, to = f && f !== root && placeOf().full ? f : root; if (box.parentNode !== to) to.appendChild(box);
  }
  function build() {
    box = el('div'); box.id = 'pf-heart'; btn = el('button', 'pf-hs'); btn.innerHTML = HEART; say = el('div'); line = el('b'); line.setAttribute('role', 'status'); say.appendChild(line);
    if (!touchy()) say.appendChild(el('small', '', 'Click the heart or press F2'));
    if (data.notes) { var n = el('button', '', 'Send a note'); n.addEventListener('click', function () { hide(); letter(game); }); say.appendChild(n); }
    box.appendChild(btn); box.appendChild(say);
    // what is pressed here is not for the game underneath; what began in the game and ends here is
    var ours = false, held = 0, long = false;
    box.addEventListener('pointerdown', function (e) { ours = true; e.stopPropagation(); if (e.target.closest('button') === btn && e.button === 0) { long = false; clearTimeout(held); if (data.notes) held = setTimeout(function () { long = true; hide(); letter(game); }, 600); } });
    box.addEventListener('mousedown', function (e) { e.preventDefault(); e.stopPropagation(); });      // (no focus: the space bar stays the game's)
    ['pointerup', 'mouseup', 'touchend', 'touchcancel', 'pointercancel'].forEach(function (k) { box.addEventListener(k, function (e) { clearTimeout(held); if (ours) e.stopPropagation(); }); });
    ['touchstart', 'click', 'dblclick'].forEach(function (k) { box.addEventListener(k, function (e) { e.stopPropagation(); }, { passive: true }); });
    ['keydown', 'keyup', 'keypress'].forEach(function (k) { box.addEventListener(k, function (e) { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); }); });
    box.addEventListener('contextmenu', function (e) { e.preventDefault(); e.stopPropagation(); clearTimeout(held); if (data.notes && !long) { hide(); letter(game); } });
    btn.addEventListener('click', function (e) { ours = false; if (long) { long = false; return; } if (e.pfPad) btn.blur(); toggle(game); show(2600); });
    box.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && !e.buttons) show(); });
    box.addEventListener('pointerleave', function (e) { clearTimeout(held); if (e.pointerType === 'mouse') { clearTimeout(shutT); shutT = setTimeout(hide, 260); } });
    box.addEventListener('focusin', function (e) { if (e.target.matches(':focus-visible')) show(); }); box.addEventListener('focusout', function () { clearTimeout(shutT); shutT = setTimeout(hide, 260); });
    lodge(); put(); paint(game.id); addEventListener('resize', put); if (placeOf().slide) setInterval(slide, 1500); doc.addEventListener('fullscreenchange', lodge); doc.addEventListener('webkitfullscreenchange', lodge);
    clearTimeout(calmT); calmT = setTimeout(function () { box.classList.add('calm'); }, 8000);
  }

  /* ───────── the note ───────── */
  var open = null, draft = '', addr = '';
  function dress(then) {      // the clay kit, on a page that has none
    if (!doc.querySelector('link[href*="/menu/clay-ui.css"]')) { var l = el('link'); l.rel = 'stylesheet'; l.href = '/menu/clay-ui.css?v=1'; (doc.head || root).appendChild(l); }
    if (window.pfClay || kit) return then(); kit = el('script'); kit.src = '/menu/clay-ui.js?v=1'; kit.onload = kit.onerror = then; (doc.head || root).appendChild(kit);
  }
  css('#pf-letter{position:fixed;inset:0;z-index:2147482500;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:12px;overflow:auto;background:rgba(40,14,34,.62);font-size:16px;' + FONT + ';touch-action:auto;user-select:text;-webkit-user-select:text;cursor:default}#pf-letter *{box-sizing:border-box}'
    + '#pf-letter .pf-slab{width:min(30em,100%);margin:auto;text-align:left;color:#432536}#pf-letter h2{margin:0 0 .25em;font:900 1.7em/1.1 "Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif;color:#F0307F;text-shadow:.03em .04em 0 rgba(67,37,54,.75);letter-spacing:.01em}#pf-letter p{margin:0 0 .7em;font-size:1em;line-height:1.35;font-weight:700;color:#432536}#pf-letter p.small{margin:.7em 0;font-size:.8em;opacity:.78}'
    + '#pf-letter :is(textarea,input){display:block;width:100%;margin:0 0 .6em;padding:.65em .8em;border:0;border-radius:.9em 1.05em .85em 1.1em;background:#fffaf0;color:#432536;font:700 16px/1.35 "Trebuchet MS","Segoe UI",system-ui,sans-serif;box-shadow:inset 2px 3px 5px rgba(62,18,50,.45),inset -1px -1px 2px rgba(255,255,255,.9);resize:none;outline:none;-webkit-user-select:text;user-select:text}#pf-letter textarea{height:min(8.5em,32vh)}#pf-letter :is(textarea,input)::placeholder{color:#432536;opacity:.5}#pf-letter :is(textarea,input):focus{outline:3px solid #F8BC34}'
    + '#pf-letter .row{display:flex;gap:.8em;justify-content:flex-end}#pf-letter .bad{min-height:1.3em;margin:0 0 .4em;font-size:.88em;color:#b3134f}#pf-letter .pf-padmark{outline:3px dashed #F0307F!important;outline-offset:3px}'
    + '#pf-letter-btn{position:fixed;left:max(10px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top));z-index:50;display:flex;align-items:center;justify-content:center;box-sizing:border-box;width:46px;height:46px;margin:0;padding:0;border:3px solid #F6EBD6;border-radius:50%;background:#3D9DC8;color:#F6EBD6;cursor:pointer;box-shadow:0 4px 0 #1f5f7d,0 8px 14px rgba(0,0,0,.35);-webkit-tap-highlight-color:transparent;touch-action:manipulation}#pf-letter-btn.in-logo{position:absolute;left:6px;top:6px;z-index:5}'
    + '#pf-letter-btn svg{width:25px;height:25px}#pf-letter-btn:hover{filter:brightness(1.1)}#pf-letter-btn:active{transform:translateY(3px);box-shadow:0 1px 0 #1f5f7d}#pf-letter-btn:focus-visible{outline:3px solid #F8BC34;outline-offset:3px}#pf-letter-btn.pf-padmark{outline:4px dashed #472149!important;outline-offset:3px}html.pf-playing #pf-letter-btn{display:none}@media (max-width:520px){#pf-letter-btn.in-logo{width:34px;height:34px;left:4px;top:4px}#pf-letter-btn svg{width:18px;height:18px}}');
  function letter(g) {
    if (open || !data || !data.notes) return; open = true;
    dress(function () {
      var veil = el('div'), slab = el('div', 'pf-slab paper'), from = doc.activeElement; veil.id = 'pf-letter'; veil.setAttribute('role', 'dialog'); veil.setAttribute('aria-modal', 'true'); veil.setAttribute('aria-labelledby', 'pf-letter-h');
      var h = el('h2', '', 'What\u2019s the poop?'), p = el('p', '', 'Send us comments and bug reports. Add your email if you want an answer.'), t = el('textarea'), m = el('input'), bad = el('p', 'bad'), row = el('div', 'row'), no = el('button', 'pf-btn', 'Cancel'), yes = el('button', 'pf-btn pink', 'Send');
      h.id = 'pf-letter-h'; t.maxLength = 2000; t.value = draft; t.placeholder = g ? 'About ' + g.name + '...' : 'Your note'; t.setAttribute('aria-label', g ? 'Your note about ' + g.name : 'Your note'); m.type = 'email'; m.maxLength = 200; m.value = addr; m.autocomplete = 'email'; m.placeholder = 'Your email (only if you want)'; m.setAttribute('aria-label', 'Your email, only if you want an answer'); bad.setAttribute('role', 'alert');
      row.appendChild(no); row.appendChild(yes); [h, p, t, m, el('p', 'small', 'Only the people who make Poop Friends can read it' + (g ? '. It says which game you were in, and which browser.' : '. It says which browser you have.')), bad, row].forEach(function (e) { slab.appendChild(e); }); veil.appendChild(slab);
      var full = doc.fullscreenElement || doc.webkitFullscreenElement; (full && full !== root && !/^(CANVAS|VIDEO|IFRAME|IMG)$/.test(full.tagName) ? full : root).appendChild(veil);
      try { if (doc.pointerLockElement) doc.exitPointerLock(); } catch (e) { /* fine */ }
      try { window.dispatchEvent(new Event('blur')); } catch (e) { /* the game goes on */ }      // as if the window had been left: games let go of held keys, and many pause
      var busy = false, done = false, pads = hush(veil, function () { shut(); });
      function shut() { if (!open) return; draft = done ? '' : t.value; addr = m.value; removeEventListener('keydown', keys, true); removeEventListener('keyup', keys, true); removeEventListener('keypress', keys, true); pads(); veil.remove(); open = null; try { if (from && from !== doc.body && from.focus) from.focus({ preventScroll: true }); else window.focus(); } catch (e) { /* fine */ } }
      function keys(e) {      // no key reaches the game while this is up
        e.stopImmediatePropagation(); if (!veil.contains(e.target)) e.preventDefault(); if (e.type !== 'keydown' || e.isComposing) return;
        if (e.key === 'Escape') { e.preventDefault(); shut(); } else if (e.key === 'Enter' && (e.target === m || e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); }
        else if (e.key === 'Tab') { var all = Array.prototype.slice.call(veil.querySelectorAll('textarea,input,button')), i = all.indexOf(doc.activeElement); e.preventDefault(); all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus(); }
      }
      addEventListener('keydown', keys, true); addEventListener('keyup', keys, true); addEventListener('keypress', keys, true);
      ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'mousemove', 'touchstart', 'touchmove', 'touchend', 'wheel', 'click', 'dblclick', 'contextmenu', 'paste', 'copy', 'cut', 'input', 'change'].forEach(function (k) { veil.addEventListener(k, function (e) { e.stopPropagation(); }, { passive: true }); });
      function go() {
        if (busy) return; var text = t.value.trim(), mail = m.value.trim(); if (!text) { bad.textContent = 'Write something first.'; t.focus(); return; }
        if (mail && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(mail)) { bad.textContent = 'That email looks odd. Fix it or leave it out.'; m.focus(); return; }
        busy = true; bad.textContent = ''; yes.disabled = true; yes.textContent = 'Sending...';
        send('/note', { text: text, email: mail, game: g ? g.id : '', page: path }).then(function () {
          done = true; slab.textContent = ''; var ok = el('button', 'pf-btn pink', 'Close'), r = el('div', 'row'); h.textContent = 'Thanks!'; p.textContent = 'We read every one.'; p.setAttribute('role', 'status'); r.appendChild(ok); [h, p, r].forEach(function (e) { slab.appendChild(e); }); ok.addEventListener('click', shut); if (open) ok.focus();
        }, function (e) { busy = false; yes.disabled = false; yes.textContent = 'Send'; bad.textContent = e.status === 429 ? 'That is a lot of notes. Try again in a while.' : e.status === 403 ? 'Notes are closed just now.' : 'It did not go. Try again in a moment.'; });
      }
      no.addEventListener('click', shut); yes.addEventListener('click', go); veil.addEventListener('click', function (e) { if (e.target === veil && !t.value.trim()) shut(); });
      if (!touchy()) t.focus(); else yes.blur();
    });
  }

  /* ───────── controllers ─────────
     Holding the right stick in for a moment is a heart. While the note is up every game's controller is unplugged (the page is told there is none) and the
     stick moves over the note's own boxes and buttons. Nothing here runs without a controller. */
  var ask = function () { try { return Array.prototype.filter.call(Navigator.prototype.getGamepads.call(navigator), function (p) { return p && p.connected; }); } catch (e) { return []; } };
  var down = function (p, i) { var b = p.buttons[i]; return !!(b && (b.pressed || b.value > 0.5)); };
  function hush(veil, back) {
    var t = 0, was = null, cur = null, nextT = 0;
    try { navigator.getGamepads = function () { return []; }; } catch (e) { return function () {}; }
    var mark = function (e) { if (cur) cur.classList.remove('pf-padmark'); cur = e; if (e) { e.classList.add('pf-padmark'); e.scrollIntoView({ block: 'nearest' }); } };
    t = setInterval(function () {
      var now = {}; ask().forEach(function (p) { var x = p.axes[0] || 0, y = p.axes[1] || 0; now.a = now.a || down(p, 0); now.b = now.b || down(p, 1); now.up = now.up || down(p, 12) || down(p, 14) || y < -0.55 || x < -0.55; now.dn = now.dn || down(p, 13) || down(p, 15) || y > 0.55 || x > 0.55; });
      var w = was; was = now; if (!w) return; var all = Array.prototype.slice.call(veil.querySelectorAll('textarea,input,button')), i = all.indexOf(cur), d = now.dn ? 1 : now.up ? -1 : 0;
      if (d && ((d > 0 ? !w.dn : !w.up) || Date.now() > nextT)) { nextT = Date.now() + 350; mark(all[i < 0 ? (d > 0 ? 0 : all.length - 1) : Math.min(all.length - 1, Math.max(0, i + d))]); }
      if (now.b && !w.b) return back();
      if (now.a && !w.a) { if (i < 0) mark(all[0]); else if (cur.tagName === 'BUTTON') cur.click(); else cur.focus(); }
    }, 40);
    return function () {      // the controller goes back to the game once every button is up
      clearInterval(t); mark(null); var n = 0, free = setInterval(function () { if (open) return clearInterval(free); if (++n < 75 && ask().some(function (p) { return p.buttons.some(function (b) { return b.pressed; }); })) return; clearInterval(free); delete navigator.getGamepads; if (window.pfPad) window.pfPad.fake(null); }, 40);
    };
  }
  function padWatch(act) {
    var timer = 0, since = 0;
    var look = function () {
      var all = ask(); if (!all.length) { clearInterval(timer); timer = 0; return; }
      if (open || doc.hidden || root.classList.contains('pf-playing') || !all.some(function (p) { return down(p, 11); })) { since = 0; return; }
      if (!since) since = Date.now(); else if (since > 0 && Date.now() - since >= HOLD) { since = -1; act(); }
    };
    var wake = function () { if (!timer && ask().length) timer = setInterval(look, 70); };
    addEventListener('gamepadconnected', wake); doc.addEventListener('visibilitychange', wake); addEventListener('focus', wake); wake();
  }
  // F2, before the game sees it. (Flushed opens its developer panel with F2 as well as with the ` key: with hearts on, ` is the one.)
  function keyWatch(act) { addEventListener('keydown', function (e) { if (e.code !== 'F2' || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || open) return; if (act(e.repeat) === false) return; e.preventDefault(); e.stopImmediatePropagation(); }, true); }

  /* ───────── the main page: the note's button on the logo's plate, a heart on the tile the mouse is on, the counts ───────── */
  var home = (function () {
    var chip = null, at = null, menu = function () { return window.menu && window.menu.say ? window.menu : null; };
    var hot = function () { var m = window.pfPad && window.pfPad.marked, f = doc.activeElement; return (m && m.pfGame) || (menu() && menu().hot) || (f && f.pfGame) || null; };
    var tag = function (a) { var g = a.pfGame, s = a.querySelector('.shot'), i = a.querySelector('.pf-count'); if (!s || !can(g)) return; if (!i) { i = el('i', 'pf-count pf-hs'); i.innerHTML = HEART; i.appendChild(el('b')); s.appendChild(i); } var n = count(g.id); i.hidden = !n; i.classList.toggle('on', mine(g.id)); i.lastChild.textContent = n.toLocaleString(); };
    var over = function (a) {
      var g = a.pfGame; if (!can(g) || touchy()) return; at = a;
      if (!chip) { chip = el('button', 'pf-hs'); chip.id = 'pf-chip'; chip.tabIndex = -1; chip.innerHTML = HEART; chip.appendChild(el('b'));
        chip.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (at) toggle(at.pfGame); });
        chip.addEventListener('pointerenter', function () { if (at && menu()) menu().say(at.pfGame); }); chip.addEventListener('pointerleave', function (e) { if (e.relatedTarget !== at) off(); if (menu()) menu().say(null); }); }
      var s = a.querySelector('.shot'); if (!s) return; if (chip.parentNode !== a.parentNode) a.parentNode.appendChild(chip);
      chip.style.left = a.offsetLeft + s.offsetLeft + 5 + 'px'; chip.style.top = a.offsetTop + s.offsetTop + 5 + 'px'; chip.hidden = false; dot();
    };
    var off = function () { if (chip) chip.hidden = true; at = null; };
    var dot = function () { if (!chip || !at) return; var g = at.pfGame, n = count(g.id); chip.classList.toggle('on', mine(g.id)); chip.lastChild.textContent = n ? n.toLocaleString() : ''; chip.title = words(g.id); chip.setAttribute('aria-label', (mine(g.id) ? 'Take back your heart: ' : 'Heart ') + g.name); };
    return {
      /** menu/arcade.js calls this when its slab turns to a game: one line on how to heart it, with the count */
      slab: function (info, g) {
        if (!can(g)) return; var d = el('div', 'pf-love pf-hs' + (mine(g.id) ? ' on' : '')), w = el('p'); d.innerHTML = HEART; w.appendChild(el('b', '', words(g.id))); w.appendChild(el('small', '', 'To heart it: click the heart, press F2, or ' + ((PLACE[g.id] || DEFAULT).pad === false ? 'point at it with a controller.' : 'hold the right stick in.'))); d.appendChild(w); info.insertBefore(d, info.querySelector('.peek'));
      },
      paint: function (id, pop) {
        dot(); if (menu()) menu().again(); Array.prototype.forEach.call(doc.querySelectorAll('#sheet a'), function (a) { if (a.pfGame && a.pfGame.id === id) tag(a); });
        if (pop) [chip, doc.querySelector('#sheet .pf-love')].forEach(function (e) { if (e && !e.hidden) { e.classList.remove('pf-pop'); void e.offsetWidth; e.classList.add('pf-pop'); } });
      },
      start: function () {
        css('#sheet .pf-love{display:flex;align-items:center;gap:.4em;margin-top:.5em;width:100%}#sheet .pf-love svg{flex:none;width:1.5em;height:1.45em}#sheet .pf-love p{margin:0;min-width:0}#sheet .pf-love p b{margin:0;font-size:.74em;text-shadow:none}#sheet .pf-love small{display:block;font-size:.56em;font-weight:700;line-height:1.2;opacity:.8}'
          + '#pf-chip{position:absolute;z-index:4;display:flex;align-items:center;gap:4px;height:34px;margin:0;padding:4px 8px;border:0;border-radius:17px;background:rgba(40,14,34,.72);color:#F6EBD6;font:700 15px/1 "Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif;cursor:pointer}#pf-chip[hidden],#sheet .pf-count[hidden]{display:none}#pf-chip svg{width:24px;height:23px}#pf-chip:hover{background:rgba(40,14,34,.9)}#pf-chip:hover svg{transform:scale(1.12)}#pf-chip b:empty{display:none}'
          + '#sheet .pf-count{position:absolute;left:4px;top:4px;display:flex;align-items:center;gap:3px;height:20px;padding:2px 6px 2px 4px;border-radius:10px;background:rgba(40,14,34,.66);color:#F6EBD6;font:700 11px/1 "Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif}#sheet .pf-count svg{width:14px;height:13px;filter:none}body.wide #sheet .pf-count{display:none}');
        if (data.hearts) {
          // the little counts are for the phone, where there is no slab; on a computer a tile gets its heart when the mouse is on it
          var look = function () { Array.prototype.forEach.call(doc.querySelectorAll('#sheet .sec .in a'), function (a) { if (a.pfGame && !a.querySelector('.pf-count')) tag(a); }); if (chip && !chip.isConnected) off(); };
          look(); new MutationObserver(look).observe(doc.body, { childList: true, subtree: true });
          doc.addEventListener('pointerover', function (e) { if (e.pointerType !== 'mouse' || !e.target.closest) return; var a = e.target.closest('#sheet a'); if (a && a.pfGame) over(a); else if (at && !e.target.closest('#pf-chip')) off(); });
          var act = function (again) { var g = hot(); if (!g || root.classList.contains('pf-playing')) return false; if (!again) toggle(g); }; keyWatch(act); padWatch(act); if (menu()) menu().again();
        }
        if (data.notes) {
          var b = el('button'); b.id = 'pf-letter-btn'; b.title = 'What\u2019s the poop? Send us a note'; b.setAttribute('aria-label', 'Send us a note'); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.500 3.500h15a2.500 2.500 0 0 1 2.500 2.500v8a2.500 2.500 0 0 1-2.500 2.500H12L6.500 21.500v-5h-2A2.500 2.500 0 0 1 2 14V6a2.500 2.500 0 0 1 2.500-2.500z" fill="currentColor"/><g fill="#1f5f7d"><circle cx="7.500" cy="10" r="1.500"/><circle cx="12" cy="10" r="1.500"/><circle cx="16.500" cy="10" r="1.500"/></g></svg>';
          b.addEventListener('click', function () { b.blur(); letter(null); });
          var set = function () { var l = doc.querySelector('#sheet .logo'), to = l || doc.body; if (b.parentNode !== to) to.appendChild(b); b.classList.toggle('in-logo', !!l); }; set(); new MutationObserver(set).observe(doc.body, { childList: true, subtree: true });
        }
      },
    };
  })();

  window.pfLikes = { slab: function (info, g) { if (data) home.slab(info, g); }, note: function () { letter(game); }, toggle: function () { if (game) { toggle(game); show(2600); } }, get ready() { return !!data; }, get game() { return game && game.id; } };

  /* ───────── start: ask once; no answer, no heart ───────── */
  var ready = function (f) { if (doc.readyState !== 'loading') f(); else doc.addEventListener('DOMContentLoaded', f); };
  Promise.all([send('/likes'), import('/menu/games.js')]).then(function (r) {
    var d = r[0]; if (!d || !d.likes || d.on === false) return; GAMES = r[1].GAMES; data = { hearts: HEARTS && d.hearts !== false, notes: NOTES && d.notes !== false, likes: d.likes }; recall();
    var href = ALSO[path] || path; game = GAMES.filter(function (g) { return g.href === href; })[0] || null;
    addEventListener('storage', function (e) { if (e.key === KEEP) { recall(); for (var id in data.likes) if (MAIN || (game && game.id === id)) paint(id); } }); addEventListener('pageshow', function (e) { if (e.persisted) { recall(); for (var id in data.likes) if (MAIN || (game && game.id === id)) paint(id); } });
    ready(function () {
      if (MAIN) return home.start();
      if (!can(game)) { if (!game || !data.hearts) return; return; }
      build(); var act = function (again) { if (!again) { toggle(game); show(2600); } }; keyWatch(act); if (placeOf().pad !== false) padWatch(act);
    });
  }).catch(function () { /* the Worker cannot be reached: the page is as it was */ });
})();
