// Is this page running inside the Android app (android/)? Loaded first thing in the head of the main page and of each game: a plain script,
// so a page that cannot get it is simply the website. It sets window.IN_APP and the class "in-app" on <html>.
// To see the app's look on a computer: ?app in the address (that page only), or localStorage.pfApp = '1' (every page, until removed).
(function () {
  var on = /PoopFriendsApp\//.test(navigator.userAgent) || /[?&]app(?=[=&]|$)/.test(location.search);
  try { on = on || localStorage.pfApp === '1'; } catch (e) { /* no storage */ }
  window.IN_APP = on;
  if (on) document.documentElement.classList.add('in-app');
  // the rest of what every page shares (the way back to the main page; on the main page, the full-screen button): /menu/home.js
  try { var s = document.createElement('script'); s.src = '/menu/home.js'; s.async = true; (document.head || document.documentElement).appendChild(s); } catch (e) { /* the page works without it */ }
})();
