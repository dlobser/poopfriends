// Who is up: the queue in order, and the jukebox that fills in when nobody is.
import { el, esc, safely, setText, setHtml, setOn, setHidden, setAttr, juke, ICON, round } from './dom.js';

export function createQueue({ app, toSongs }) {
  const node = el(`<section class="pf-slab po-page po-queue" aria-label="Up next">
    <header><h2>Up next <span></span></h2><label class="po-juke"><span><b>Jukebox</b><small></small></span><button type="button" class="pf-toggle" role="switch" aria-checked="false" aria-label="Jukebox: plays songs by itself while nobody sings"></button></label></header>
    <button type="button" class="pf-btn pink po-start" hidden></button>
    <ol data-scrolls></ol></section>`);
  const count = node.querySelector('h2 span'), ol = node.querySelector('ol'), sw = node.querySelector('.pf-toggle'), say = node.querySelector('.po-juke small'), start = node.querySelector('.po-start');
  const on = () => !!(app.save ? app.save.dj : app.now && app.now.dj);
  sw.addEventListener('click', () => { const v = !on(); safely(() => app.setDJ(v)); tick(); });
  start.addEventListener('click', () => safely(() => app.next()));
  ol.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'), li = b && b.closest('li'); if (b && b.dataset.act === 'songs') { toSongs(); return; } if (!li) return;
    const q = (app.queue || [])[+li.dataset.i]; if (!q) return;
    if (b.dataset.act === 'up') safely(() => app.move(q.key, -1)); if (b.dataset.act === 'dn') safely(() => app.move(q.key, 1)); if (b.dataset.act === 'out') safely(() => app.dequeue(q.key));
    render();
  });
  function render() {
    const Q = app.queue || [];
    setText(count, Q.length ? String(Q.length) : ''); setHidden(count, !Q.length);
    setHtml(ol, Q.length ? Q.map((q, i) => {
      const s = safely(() => app.songs.get(q.id), null) || { title: String(q.id), artist: '' }, big = q.by || s.title, small = q.by ? s.title : s.artist;
      return `<li data-i="${i}" class="${i ? '' : 'is-first'}"><i>${i + 1}</i><span><b>${esc(big)}</b><small>${esc(small)}</small></span>${round('up', 'up', 'Sooner: ' + big, 'po-quiet', i ? '' : 'disabled')}${round('dn', 'down', 'Later: ' + big, 'po-quiet', i < Q.length - 1 ? '' : 'disabled')}${round('out', 'close', 'Take off the queue: ' + big)}</li>`;
    }).join('') : `<li class="is-none"><p>Nobody is waiting.<br>Press ${ICON.plus} beside a song to line it up.</p><button type="button" class="pf-btn yel sm po-tosongs" data-act="songs">Choose a song</button></li>`);
    tick();
  }
  /** cheap: runs every frame (the countdown) */
  function tick() {
    const n = app.now || {}, v = on(), wait = n.djIn > 0 ? Math.ceil(n.djIn) : 0, Q = app.queue || [], idle = n.state !== 'loading' && (!n.song || n.state === 'ended' || n.state === 'idle' || juke(n));
    setAttr(sw, 'aria-checked', v); setText(say, wait ? `starts in ${wait}` : juke(n) ? 'playing now' : v ? 'when nobody sings' : 'off'); setOn(say, 'is-hot', wait > 0);
    const go = idle && Q.length > 0; setHidden(start, !go); if (go) { const s = safely(() => app.songs.get(Q[0].id), null) || {}; setText(start, `Start ${Q[0].by || s.title || 'the first one'}`); }
  }
  return { node, render, tick };
}
