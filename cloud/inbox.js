// The script of inbox.html. Everything a stranger wrote goes on the page with textContent, never as HTML.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, KEEP = 'pfInbox', me = null, oldest = 0;
  try { me = JSON.parse(localStorage.getItem(KEEP) || 'null'); } catch (e) { /* none */ }
  var say = function (t) { $('say').textContent = t || ''; }, el = function (tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  function call(path, o) {
    return fetch(me.where + path, { method: o ? 'POST' : 'GET', cache: 'no-store', credentials: 'omit', headers: Object.assign({ authorization: 'Bearer ' + me.token }, o ? { 'content-type': 'application/json' } : {}), body: o ? JSON.stringify(o) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(r.status === 401 ? 'That token is not right.' : r.status === 429 ? 'Too many wrong tries. Wait ten minutes.' : r.status === 503 ? 'The Worker has no ADMIN_TOKEN yet (see README.md).' : (j.error || 'It said no') + ' (' + r.status + ')'); e.status = r.status; throw e; } return j; }); }, function () { throw new Error('The Worker did not answer. Is the address right?'); });
  }
  function door(t) { $('in').hidden = true; $('ask').hidden = false; $('where').value = me ? me.where : ''; say(t); }
  function one(n) {
    var d = el('article', '', 'note'), foot = el('footer'), left = el('span'), del = el('button', 'Delete', 'red'), sure = 0;
    d.appendChild(el('small', new Date(n.at).toLocaleString() + '  ·  ' + (n.game || 'main page') + '  ·  ' + n.page)); d.appendChild(el('p', n.text));
    if (n.email) { var a = el('a', n.email); a.href = 'mailto:' + encodeURIComponent(n.email); left.appendChild(a); } else left.textContent = 'no email'; d.appendChild(el('small', n.agent));
    del.type = 'button'; del.addEventListener('click', function () { if (!sure) { del.textContent = 'For good?'; sure = setTimeout(function () { sure = 0; del.textContent = 'Delete'; }, 3500); return; } clearTimeout(sure); del.disabled = true; call('/notes/delete', { id: n.id }).then(function () { d.remove(); }, function (e) { del.disabled = false; say(e.message); }); });
    foot.appendChild(left); foot.appendChild(del); d.appendChild(foot); return d;
  }
  function page(before) {
    return call('/notes' + (before ? '?before=' + before : '')).then(function (r) { if (!before) $('notes').textContent = ''; r.notes.forEach(function (n) { $('notes').appendChild(one(n)); oldest = n.id; }); if (!before && !r.notes.length) $('notes').textContent = 'No notes yet.'; $('more').hidden = !r.more; });
  }
  function load() {
    say('Looking...');
    return page(0).then(function () { return call('/likes'); }).then(function (r) {
      $('ask').hidden = true; $('in').hidden = false; $('hearts').checked = r.hearts; $('letters').checked = r.notes; $('likes').textContent = '';
      Object.keys(r.likes).sort(function (a, b) { return r.likes[b] - r.likes[a] || (a < b ? -1 : 1); }).forEach(function (g) { var t = el('tr'); t.appendChild(el('td', g)); t.appendChild(el('td', String(r.likes[g]))); $('likes').appendChild(t); });
      try { localStorage.setItem(KEEP, JSON.stringify(me)); } catch (e) { /* asked again next time */ } say('');
    }).catch(function (e) { door(e.message); });
  }
  $('ask').addEventListener('submit', function (e) { e.preventDefault(); me = { where: $('where').value.trim().replace(/\/+$/, ''), token: $('token').value.trim() }; $('token').value = ''; load(); });
  $('again').addEventListener('click', load); $('more').addEventListener('click', function () { page(oldest).catch(function (e) { say(e.message); }); });
  $('out').addEventListener('click', function () { try { localStorage.removeItem(KEEP); } catch (e) { /* gone */ } me = null; $('notes').textContent = ''; door('Forgotten.'); });
  [['hearts', 'hearts'], ['letters', 'notes']].forEach(function (q) { $(q[0]).addEventListener('change', function () { var o = {}; o[q[1]] = this.checked; say('Saving...'); call('/switch', o).then(function (r) { $('hearts').checked = r.hearts; $('letters').checked = r.notes; say('Saved. The site follows within a minute.'); }, function (e) { say(e.message); load(); }); }); });
  if (me && me.where && me.token) load(); else door('');
})();
