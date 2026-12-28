// Two things every page of the site shares, loaded by /menu/inapp.js (so a page gets them by including that one script):
//
// 1. ON THE MAIN PAGE: a "Full screen" button. A browser drops full screen whenever the page changes, so while the main page is full
//    screen a game is not gone to: it opens in a frame over the main page, which never leaves, and full screen holds. The frame is
//    only used while full screen is on (or a game is already open in it); otherwise a tile is the plain link it always was.
//    window.pfShell = { open(url), close(), isOpen }.
// 2. ON A PAGE WITH NO MENU OF ITS OWN (<html data-pf-home="top">: /legacy/ and /characters/): the way back to the main page, the clay lump
//    "Poop Friends" (window.pfClay.home(), from the menu kit: /menu/clay-ui.js), at the top left. Every other page puts that same lump in
//    its own title screen or top bar, and nothing is added to it from here (see /menu/CLAY-UI.md). It is a plain link to /; inside the
//    frame of (1) the main page sees / load there and closes the frame.
//
// Not on /music/ (Scraggle Band is its own thing and does not load this). In the Android app (window.IN_APP) there is no full-screen
// button: the app is full screen already. In the Windows program (desktop/, window.pfDesktop) the button works the program's own window,
// no frame is used, and a Quit button sits under it.
(function () {
  if (window.pfHome) return; window.pfHome = true;
  var doc = document, root = doc.documentElement, path = location.pathname.replace(/index\.html$/, '');
  var MAIN = path === '/', shell = null;
  try { if (window.parent !== window && window.parent.pfShell) shell = window.parent.pfShell; } catch (e) { /* another site's frame */ }
  var ready = function (f) { if (doc.body) f(); else doc.addEventListener('DOMContentLoaded', f); };
  var css = function (text) { var s = doc.createElement('style'); s.textContent = text; (doc.head || root).appendChild(s); };

  /* ------------------------------------------------------------------ any other page: the way back, where the page asks for it */
  if (!MAIN) {
    if (root.getAttribute('data-pf-home') !== 'top') return;
    var KIT = '/menu/clay-ui.', V = '?v=1';                                    // V goes up with the kit (see CLAY-UI.md)
    var lump = function () {
      var a;
      if (window.pfClay) a = window.pfClay.home();
      else { a = doc.createElement('a'); a.href = '/'; a.className = 'pf-home'; a.textContent = 'Poop Friends'; }      // the kit did not come: a plain link still leads back
      a.classList.add('fixed'); doc.body.appendChild(a);
    };
    ready(function () {
      if (!doc.querySelector('link[href*="/menu/clay-ui.css"]')) { var l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = KIT + 'css' + V; (doc.head || root).appendChild(l); }
      if (window.pfClay) return lump();
      var s = doc.createElement('script'); s.src = KIT + 'js' + V; s.onload = s.onerror = lump; (doc.head || root).appendChild(s);
    });
    return;
  }

  /* ------------------------------------------------------------------ the main page */
  if (shell) { try { shell.close(); } catch (e) { /* stay */ } return; }      // a game's own "all games" link, followed inside the frame: that means "close me"
  if (window.IN_APP) return;                                                 // the app is full screen already, and its pages change as usual
  // The Windows program (desktop/) hands the pages window.pfDesktop. There the button fills the screen with the program's own window,
  // which stays that way from page to page: no frame is needed, a tile is a plain link, and there is a Quit button beside it.
  var desk = window.pfDesktop && typeof window.pfDesktop.setFullscreen === 'function' ? window.pfDesktop : null;
  var req = root.requestFullscreen || root.webkitRequestFullscreen, exit = doc.exitFullscreen || doc.webkitExitFullscreen;
  var can = !!desk || !!(req && exit && (doc.fullscreenEnabled || doc.webkitFullscreenEnabled));
  var isFull = function () { return desk ? !!desk.isFullscreen() : !!(doc.fullscreenElement || doc.webkitFullscreenElement); };
  var frame = null, btn = null, quit = null, pushed = false;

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
        if (desk) desk.setFullscreen(!isFull());
        else if (isFull()) exit.call(doc);
        else { var p = req.call(root, { navigationUI: 'hide' }); if (p && p.catch) p.catch(function () { /* the browser said no */ }); }
      } catch (e) { /* the browser said no */ }
    });
    // It lives in the corner of the logo's plate (menu/arcade.js draws that, and draws it again when the window changes size); with
    // no plate (the plain list) it sits in the corner of the page.
    // The program's Quit button, in the plate's other corner. Two clicks: the first asks ("Quit?"), the second goes.
    if (desk && typeof desk.quit === 'function') {
      css('#pf-quit{position:fixed;right:max(10px,env(safe-area-inset-right));top:66px;z-index:50;display:flex;align-items:center;justify-content:center;gap:7px;box-sizing:border-box;height:46px;min-width:46px;padding:0 9px;margin:0;border:3px solid #F6EBD6;border-radius:23px;background:#472149;color:#F6EBD6;font:700 16px/1 "Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 0 #24102a,0 8px 14px rgba(0,0,0,.35);user-select:none;-webkit-user-select:none}'
        + '#pf-quit svg{width:21px;height:21px;flex:none}#pf-quit span{display:none;white-space:nowrap}#pf-quit:hover{filter:brightness(1.3)}#pf-quit:active{transform:translateY(3px);box-shadow:0 1px 0 #24102a}#pf-quit:focus-visible{outline:3px solid #F8BC34;outline-offset:3px}'
        + '#pf-quit.ask{background:#F0227A;color:#fff;padding:0 16px 0 12px;box-shadow:0 4px 0 #8d1247,0 8px 14px rgba(0,0,0,.35)}#pf-quit.ask span{display:inline}'
        + '#pf-quit.in-logo{position:absolute;right:6px;top:auto;bottom:6px;z-index:5;pointer-events:auto}html.pf-playing #pf-quit{display:none}');
      quit = doc.createElement('button'); quit.id = 'pf-quit'; quit.type = 'button'; quit.title = 'Quit Poop Friends'; quit.setAttribute('aria-label', 'Quit Poop Friends');
      quit.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v9M6.300 6.800a8 8 0 1 0 11.400 0" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg><span>Quit?</span>';
      var qt = 0, calm = function () { clearTimeout(qt); quit.classList.remove('ask'); };
      quit.addEventListener('click', function () { if (quit.classList.contains('ask')) { calm(); desk.quit(); } else { quit.classList.add('ask'); clearTimeout(qt); qt = setTimeout(calm, 3500); } });
      doc.addEventListener('pointerdown', function (e) { if (e.target !== quit && !quit.contains(e.target)) calm(); }, true);
    }
    var place = function () {
      var logo = doc.querySelector('#sheet .logo'), home = logo || doc.body;
      [btn, quit].forEach(function (b) { if (!b) return; if (b.parentNode !== home) home.appendChild(b); b.classList.toggle('in-logo', !!logo); });
    };
    place(); paint();
    try { new MutationObserver(place).observe(doc.body, { childList: true, subtree: true }); } catch (e) { /* it stays where it is */ }
    doc.addEventListener('fullscreenchange', paint); doc.addEventListener('webkitfullscreenchange', paint);
    if (desk) { try { desk.onFullscreen(paint); } catch (e) { /* the button still works, it only shows the old word */ } }
    // a tile is a plain link; while the page is full screen it opens here instead
    doc.addEventListener('click', function (e) {
      if (desk || !isFull() || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      var u; try { u = new URL(a.href, location.href); } catch (x) { return; }
      if (u.origin !== location.origin || u.pathname.replace(/index\.html$/, '') === '/') return;
      e.preventDefault(); open(u.href);
    });
  });
})();
