// In the page (?mute&manual): puts a menu up at rest and measures it. await menu('pause') -> what sticks out of the window or its box, and buttons under 44 px.
//   title how settings loading play pause howp settingsp (those two from pause) result. Never writes the save.
export async function menu(name) {
  const app = window.app; app.saveNow = () => {}; document.getElementById('veil').style.display = 'none';
  if (!document.getElementById('dev-still')) { const s = document.createElement('style'); s.id = 'dev-still'; s.textContent = '*{animation-play-state:paused!important;animation-delay:-1.5s!important;transition:none!important}'; document.head.append(s); }
  if (['title', 'how', 'settings', 'loading'].includes(name)) { app.menu('title'); if (name !== 'title') app.ui.show(name); if (name === 'loading') app.ui.progress(0.55, 'Rolling out the clay'); }
  else {
    if (!app.world) await app.start({ seed: 7 }); app.step(2);
    if (name === 'result') { const w = app.world, A = ['rabbit', 'wombat', 'goose', 'cow', 'penguin', 'elephant'], N = ['The throne', 'Side bowl', 'The gutter', 'The throne', 'Side bowl', 'The tray'];
      app.result = { score: 23450, best: 23450, was: 0, isBest: true, drops: A.map((a, i) => ({ animal: a, points: [5000, 1500, 0, 5000, 1500, 200][i], total: [9200, 3150, 640, 6400, 3200, 860][i], name: N[i], mult: i ? 1 : 2 })), fresh: Object.keys((await import('../js/game/world.js')).SECRETS).slice(0, 2), found: Object.fromEntries(Object.keys((await import('../js/game/world.js')).SECRETS).slice(0, 4).map((k) => [k, 1])), broken: 5, cups: 3 };
      void w; app.ui.show('result', app.result); app.screen = 'result'; await new Promise((r) => setTimeout(r, 1200)); }
    else { app.screen = 'play'; app.pause(name !== 'play'); if (name.endsWith('p')) app.ui.show(name.slice(0, -1)); }
  }
  await new Promise((r) => setTimeout(r, 250));
  const v = document.getElementById('sheet').getBoundingClientRect(), out = [], small = [], ui = document.getElementById('ui');
  for (const n of ui.querySelectorAll('button,a,h1,h3,p,b,small,input,output,.pf-slab,.pf-toast')) { const r = n.getBoundingClientRect(); if (!r.width || n.closest('.ap-logo,.ap-arc') || getComputedStyle(n).visibility === 'hidden') continue; const roll = n.closest('.pf-scroll');
    const who = n.tagName + '.' + n.className + ' ' + (n.textContent || '').trim().slice(0, 24), tilt = 3;
    if (r.left < v.left - 1 || r.right > v.right + 1 || !roll && (r.top < v.top - 1 || r.bottom > v.bottom + 1)) out.push(who);
    const c = n.closest('.pf-btn,.pf-slab:not(.ap-how .pf-slab)'); if (c && c !== n && !roll) { const q = c.getBoundingClientRect(); if (r.left < q.left - tilt || r.right > q.right + tilt || r.bottom > q.bottom + tilt) out.push('box: ' + who); }
    if (n.scrollWidth > n.clientWidth + 2 && n.clientWidth && !/INPUT/.test(n.tagName)) out.push('wide: ' + who);
    if (/BUTTON|^A$/.test(n.tagName) && (r.width < 43.5 || r.height < 43.5)) small.push(who + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
  const rolls = [...ui.querySelectorAll('.pf-scroll')].filter((n) => n.clientHeight).map((n) => n.scrollHeight - n.clientHeight);
  return { name, out, small, rolls };
}
