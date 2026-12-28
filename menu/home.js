// Two things every page of the site shares, loaded by /menu/inapp.js (so a page gets them by including that one script):
//
// 1. ON THE MAIN PAGE: a "Full screen" button. A browser drops full screen whenever the page changes, so while the main page is full
//    screen a game is not gone to: it opens in a frame over the main page, which never leaves, and full screen holds. The frame is
//    only used while full screen is on (or a game is already open in it); otherwise a tile is the plain link it always was.
//    window.pfShell = { open(url), close(), isOpen }.
// 2. ON EVERY OTHER PAGE: a small tab on the left edge that leads back to the main page. One tap opens it ("Poop Friends"), a second
//    tap goes: a stray touch in the middle of a game cannot throw you out. Inside the frame of (1) it closes the frame instead.
//
// Not on /music/ (Scraggle Band is its own thing and does not load this). In the Android app (window.IN_APP) there is no full-screen
// button: the app is full screen already. ?nohome leaves the tab off (for taking pictures).
(function () {
  if (window.pfHome) return; window.pfHome = true;
  var doc = document, root = doc.documentElement, path = location.pathname.replace(/index\.html$/, '');
  var MAIN = path === '/', shell = null;
  try { if (window.parent !== window && window.parent.pfShell) shell = window.parent.pfShell; } catch (e) { /* another site's frame */ }
  var ready = function (f) { if (doc.body) f(); else doc.addEventListener('DOMContentLoaded', f); };
  var css = function (text) { var s = doc.createElement('style'); s.textContent = text; (doc.head || root).appendChild(s); };
  var POO = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6c5 3 7 7 5 12 7 1 11 5 11 11 0 2-.5 3.500-1.500 5 6 2 9.500 6 9.500 11.500C56 53 49 58 32 58S8 53 8 45.500C8 40 11.500 36 17.500 34c-1-1.500-1.500-3-1.500-5 0-6 4-10 11-11-1-5 1-9 5-12z" fill="#7a4a22"/><path d="M19 33c8 3 18 3 26 0M14 45c11 4 25 4 36 0" fill="none" stroke="#5a3416" stroke-width="2.500" stroke-linecap="round"/><circle cx="25" cy="41" r="4" fill="#fff"/><circle cx="39" cy="41" r="4" fill="#fff"/><circle cx="26" cy="41.500" r="2" fill="#2a1a12"/><circle cx="40" cy="41.500" r="2" fill="#2a1a12"/><path d="M27 49c3 3 7 3 10 0" fill="none" stroke="#2a1a12" stroke-width="2.200" stroke-linecap="round"/></svg>';

  /* ------------------------------------------------------------------ a game page: the way home */
  if (!MAIN) {
    if (/[?&]nohome(?=[=&]|$)/.test(location.search)) return;
    ready(function () {
      css('#pf-home{position:fixed;left:0;top:50%;z-index:2147483000;transform:translateY(-50%);display:flex;align-items:center;gap:8px;height:52px;padding:0 6px 0 3px;margin:0;border:2px solid #472149;border-left:0;border-radius:0 16px 16px 0;background:#F6EBD6;color:#472149;font:700 15px/1 "Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif;opacity:.62;cursor:pointer;box-shadow:0 3px 0 rgba(0,0,0,.35);transition:opacity .15s,padding .15s;-webkit-tap-highlight-color:transparent;touch-action:manipulation;user-select:none;-webkit-user-select:none}'
        + '#pf-home svg{width:22px;height:22px;flex:none;display:block}#pf-home span{display:none;white-space:nowrap}'
        + '#pf-home:hover{opacity:.9}#pf-home:focus-visible{opacity:1;outline:3px solid #F8BC34;outline-offset:2px}'
        + '#pf-home.open{opacity:1;padding:0 14px 0 8px;background:#F0227A;border-color:#fff;color:#fff}#pf-home.open span{display:inline}#pf-home.open svg{width:28px;height:28px}'
        + '@media (pointer:coarse){#pf-home{top:30%}}@media (max-height:420px){#pf-home{height:44px}}@media print{#pf-home{display:none}}');
      var b = doc.createElement('button'), t = 0;
      b.id = 'pf-home'; b.type = 'button'; b.title = 'Back to Poop Friends'; b.setAttribute('aria-label', 'Back to Poop Friends, the main page');
      b.innerHTML = POO + '<span>Poop Friends</span>';
      var shut = function () { clearTimeout(t); b.classList.remove('open'); };
      var go = function () { if (shell) { try { shell.close(); return; } catch (e) { /* fall through */ } } location.href = '/'; };
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (b.classList.contains('open')) { shut(); go(); } else { b.classList.add('open'); clearTimeout(t); t = setTimeout(shut, 3500); }
      });
      // a game must not take the tab's touches for its own (aiming, painting, walking)
      ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'keydown', 'keyup'].forEach(function (k) { b.addEventListener(k, function (e) { e.stopPropagation(); }); });
      doc.addEventListener('pointerdown', function (e) { if (e.target !== b && !b.contains(e.target)) shut(); }, true);
      doc.body.appendChild(b);
    });
    return;
  }

  /* ------------------------------------------------------------------ the main page */
  if (shell) { try { shell.close(); } catch (e) { /* stay */ } return; }      // a game's own "all games" link, followed inside the frame: that means "close me"
  if (window.IN_APP) return;                                                 // the app is full screen already, and its pages change as usual
  var req = root.requestFullscreen || root.webkitRequestFullscreen, exit = doc.exitFullscreen || doc.webkitExitFullscreen;
  var can = !!(req && exit && (doc.fullscreenEnabled || doc.webkitFullscreenEnabled));
  var isFull = function () { return !!(doc.fullscreenElement || doc.webkitFullscreenElement); };
  var frame = null, btn = null, pushed = false;

  function paint() {
    if (!btn) return; var on = isFull();
    btn.classList.toggle('on', on); btn.querySelector('span').textContent = on ? 'Leave full screen' : 'Full screen';
    btn.title = on ? 'Leave full screen' : 'Fill the screen, and stay that way from game to game';
    btn.querySelector('path').setAttribute('d', on ? 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5' : 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5');
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  function close(fromHistory) {
    if (!frame) return; var f = frame; frame = null;
    try { f.src = 'about:blank'; } catch (e) { /* going anyway */ }
    f.remove(); root.classList.remove('pf-playing');
    if (pushed && !fromHistory) { pushed = false; try { history.back(); } catch (e) { /* no history */ } } else pushed = false;
    doc.title = TITLE; try { window.focus(); } catch (e) { /* fine */ }
  }
  function open(url) {
    if (frame) close(true);
    var f = frame = doc.createElement('iframe');
    f.id = 'pf-frame'; f.title = 'The game'; f.setAttribute('allow', 'fullscreen; gamepad; autoplay; clipboard-write; web-share; screen-wake-lock');
    f.setAttribute('allowfullscreen', '');
    f.addEventListener('load', function () {
      if (frame !== f) return;
      try { var p = f.contentWindow.location.pathname.replace(/index\.html$/, ''); if (p === '/') { close(); return; } if (f.contentDocument && f.contentDocument.title) doc.title = f.contentDocument.title; } catch (e) { /* it went to another site: leave it be */ }
      try { f.contentWindow.focus(); } catch (e) { /* fine */ }
    });
    f.src = url; doc.body.appendChild(f); root.classList.add('pf-playing');
    try { history.pushState({ pfGame: url }, '', location.href); pushed = true; } catch (e) { pushed = false; }
    try { f.focus(); } catch (e) { /* fine */ }
  }
  var TITLE = doc.title;
  window.pfShell = { open: open, close: function () { close(false); }, get isOpen() { return !!frame; } };
  addEventListener('popstate', function () { if (frame) { pushed = false; close(true); } });

  if (!can) return;                                                          // an iPhone: no full screen for pages at all, so no button and plain links
  ready(function () {
    css('#pf-full{position:fixed;right:max(10px,env(safe-area-inset-right));top:max(10px,env(safe-area-inset-top));z-index:50;display:flex;align-items:center;gap:8px;height:44px;padding:0 16px 0 12px;margin:0;border:3px solid #F6EBD6;border-radius:22px;background:#F0227A;color:#fff;font:700 16px/1 "Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 0 #8d1247,0 8px 14px rgba(0,0,0,.35);-webkit-tap-highlight-color:transparent;touch-action:manipulation;user-select:none;-webkit-user-select:none}'
      + '#pf-full:hover{filter:brightness(1.1)}#pf-full:active{transform:translateY(3px);box-shadow:0 1px 0 #8d1247}#pf-full:focus-visible{outline:3px solid #F8BC34;outline-offset:3px}'
      + '#pf-full svg{width:20px;height:20px;flex:none}#pf-full.on{background:#472149;opacity:.8;height:36px;font-size:13px;padding:0 12px 0 9px;box-shadow:0 3px 0 rgba(0,0,0,.4)}#pf-full.on svg{width:16px;height:16px}'
      + '@media (max-width:520px){#pf-full{height:38px;font-size:14px;padding:0 12px 0 9px}}'
      + '#pf-full.in-logo{position:absolute;right:6px;top:6px;z-index:5;width:46px;height:46px;padding:0;justify-content:center;border-width:3px;opacity:1;pointer-events:auto}#pf-full.in-logo span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}#pf-full.in-logo svg{width:23px;height:23px}'
      + '@media (max-width:520px){#pf-full.in-logo{width:34px;height:34px;right:4px;top:4px}#pf-full.in-logo svg{width:17px;height:17px}}'
      + '#pf-frame{position:fixed;inset:0;width:100%;height:100%;border:0;margin:0;z-index:2147483000;background:#472149;color-scheme:normal}'
      + 'html.pf-playing,html.pf-playing body{overflow:hidden!important}html.pf-playing #pf-full{display:none}');
    btn = doc.createElement('button'); btn.id = 'pf-full'; btn.type = 'button';
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Full screen</span>';
    btn.addEventListener('click', function () {
      try {
        if (isFull()) exit.call(doc);
        else { var p = req.call(root, { navigationUI: 'hide' }); if (p && p.catch) p.catch(function () { /* the browser said no */ }); }
      } catch (e) { /* the browser said no */ }
    });
    // It lives in the corner of the logo's plate (menu/arcade.js draws that, and draws it again when the window changes size); with
    // no plate (the plain list) it sits in the corner of the page.
    var place = function () { var logo = doc.querySelector('#sheet .logo'), home = logo || doc.body; if (btn.parentNode !== home) home.appendChild(btn); btn.classList.toggle('in-logo', !!logo); };
    place(); paint();
    try { new MutationObserver(place).observe(doc.body, { childList: true, subtree: true }); } catch (e) { /* it stays where it is */ }
    doc.addEventListener('fullscreenchange', paint); doc.addEventListener('webkitfullscreenchange', paint);
    // a tile is a plain link; while the page is full screen it opens here instead
    doc.addEventListener('click', function (e) {
      if (!isFull() || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      var u; try { u = new URL(a.href, location.href); } catch (x) { return; }
      if (u.origin !== location.origin || u.pathname.replace(/index\.html$/, '') === '/') return;
      e.preventDefault(); open(u.href);
    });
  });
})();
