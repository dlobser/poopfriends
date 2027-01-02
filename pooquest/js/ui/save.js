// The save screen (from Settings): copy the whole progress as a string, load one, put back what was there (CONTRACT.md section 15).
import { CREW_IDS } from '../core/catalog.js';
import { readSaveString, SaveStringError } from '../core/savestring.js';
import { el, num, many, btn, howLong, coarse, padOn } from './dom.js';

const WHY = {
  empty: 'There is nothing to paste yet. Copy your save first.', none: 'That is not a Poop Quest save. One starts with PQ1.', newer: 'That save comes from a newer Poop Quest. Reload the page and try again.',
  cut: 'The end of that save is missing. Copy all of it and try again.', damaged: 'That save is damaged, so it was not loaded. Try copying it again.', old: 'This browser is too old to open it. Try another one.', wontload: 'That save does not work in this game, so it was not loaded.',
};
const day = (ms) => { const d = new Date(ms); return ms > 0 && Number.isFinite(d.getTime()) ? d.toLocaleString([], { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'some time ago'; };
const grand = (n) => Math.floor(num(n)).toLocaleString();
/** what a save holds, in a few lines of HTML (numbers only: nothing in it is the save's own words) */
export function holds(save) {
  const g = (save && save.game) || {}, n = CREW_IDS.filter((id) => (g.crew || {})[id]).length;
  return `<b>${n} of ${CREW_IDS.length} friends found</b><span>${grand((g.stats || {}).baked)} things baked</span><span>${grand((g.you || {}).corn)} corn</span><span>${howLong(g.time)} played</span>${g.done ? '<span>Everybody got home</span>' : ''}`;
}

/** ask(html, yes, f): the card that asks before anything is replaced. loaded(): the progress is another one now */
export function createSaves(app, { ask, loaded }) {
  const node = el(`<section class="pq-screen pq-save"><div class="pq-card pf-slab"><h1 class="pf-plate big">Your save</h1><p class="pq-say" role="status" aria-live="polite"></p><div class="pq-two">
    <div class="pq-half"><h3>Keep it safe</h3><p>This is all your progress. Paste it into a note or an email to yourself.</p><textarea class="pq-text" data-scroll data-save="out" rows="3" readonly spellcheck="false" aria-label="Your save"></textarea>${btn('save copy', 'Copy my save', 'pink')}${btn('save file', 'Save to a file')}</div>
    <div class="pq-half"><h3>Load a save</h3><p>Paste one here. You see what is in it before anything changes.</p><textarea class="pq-text" data-scroll data-save="in" rows="3" inputmode="none" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="PQ1..." aria-label="Paste a save here"></textarea>${btn('save paste', 'Paste', 'mint')}${btn('save open', 'Load from a file', 'mint')}</div></div>
    <div class="pq-aside"><p></p>${btn('save back', 'Put back what I had', 'sm yel')}</div><div class="pf-row">${btn('carry', 'Carry on', 'pink')}${btn('settings', 'Done')}</div><input type="file" accept=".txt,text/plain" hidden></div></section>`);
  const q = (s) => node.querySelector(s), out = q('[data-save=out]'), into = q('[data-save=in]'), say = q('.pq-say'), aside = q('.pq-aside'), file = q('input'), paste = q('[data-act="save paste"]'), carry = q('[data-act=carry]');
  let ready = null, turn = 0;          // ready: the promise of the string in the box. turn: counts the pastes, so that only the last one is answered
  const tell = (t, bad = false) => { say.textContent = t; say.classList.toggle('is-bad', bad); };
  const pick = () => { out.focus({ preventScroll: true }); out.select(); out.setSelectionRange(0, out.value.length); };
  const kept = () => app.markCopied && app.markCopied();

  function paint() {
    const has = !!app.hasSave(), old = app.aside();
    for (const a of ['save copy', 'save file']) q(`[data-act="${a}"]`).disabled = !has;
    out.value = ''; out.placeholder = has ? '' : 'Nothing to save yet. Play a little first.'; into.value = ''; paste.hidden = !(navigator.clipboard && navigator.clipboard.readText);
    aside.hidden = !old; if (old) aside.firstElementChild.innerHTML = `Kept aside from ${day(old.at)}: ${holds(old.save).replace(/<\/?b>/g, '').replace(/<\/span><span>|<span>/g, ', ').replace(/<\/span>/g, '')}.`;
    ready = has ? app.saveString().then((s) => (out.value = s), (e) => { console.warn('ui: no save string', e); tell('Your save could not be written out. Try again.', true); return ''; }) : Promise.resolve('');
  }
  async function copy() {
    const s = out.value || await ready; if (!s) return; let ok = false; pick();
    try { await navigator.clipboard.writeText(s); ok = true; } catch { pick(); try { ok = document.execCommand('copy'); } catch { /* by hand, then */ } }
    if (ok) kept(); tell(ok ? 'Copied. Now paste it somewhere safe.' : `This browser would not copy it. It is selected in the box: ${coarse() ? 'hold your finger on it and choose Copy' : 'press Ctrl+C'}, or save it to a file.`, !ok);
  }
  async function toFile() {
    const s = out.value || await ready; if (!s) return; const d = new Date(), two = (n) => String(n).padStart(2, '0'), name = `poop-quest-save-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.txt`;
    const url = URL.createObjectURL(new Blob([s], { type: 'text/plain' })), a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    kept(); tell(`Saved as ${name}. Look in your downloads.`);
  }
  /** a pasted string, or a file's: checked, shown, and only then asked about */
  async function check(text) {
    const my = ++turn; let got; try { got = await readSaveString(text); const why = app.trySave(got.save); if (why) throw new SaveStringError(why); } catch (e) { if (my === turn) tell(WHY[e.why] || WHY.damaged, true); return; }
    if (my !== turn || node.hidden) return; into.blur(); tell('');
    const has = app.hasSave(), ago = (app.clock() - got.at) / 1000;
    ask(`<h1 class="pf-plate big">Load this save?</h1><div class="pq-two"><div class="pq-half pf-slab mint"><h3>This save</h3>${holds(got.save)}<small>Made ${day(got.at)}${got.at && ago > 90 ? `, ${howLong(ago)} ago` : ''}</small></div>${has ? `<div class="pq-half pf-slab sunk"><h3>What you have now</h3>${holds(app.save)}</div>` : ''}</div><p>${has ? 'What you have now is kept aside, so you can put it back.' : 'The ovens have been baking since you left it.'}</p>`, 'Load it', () => { app.takeSave(got.save); loaded(); tell(`Loaded.${has ? ' What you had is kept aside.' : ''}`); });
  }
  into.addEventListener('input', () => { if (into.value.trim()) check(into.value); else { turn++; tell(''); } });
  file.addEventListener('change', async () => { const f = file.files[0]; file.value = ''; if (!f) return; if (f.size > 2e6) { tell(WHY.none, true); return; } try { check(await f.text()); } catch { tell('That file could not be read.', true); } });
  node.addEventListener('focusin', (e) => { if (e.target === out) out.select(); });
  for (const t of [out, into]) t.addEventListener('keydown', (e) => { if (e.code === 'Escape') { t.blur(); e.stopPropagation(); } });          // (main leaves the keys of a text box alone)
  document.addEventListener('copy', () => { if (document.activeElement === out && out.selectionEnd - out.selectionStart === out.value.length && out.value) kept(); });
  document.addEventListener('paste', (e) => { if (node.hidden || e.target === into) return; const t = e.clipboardData && e.clipboardData.getData('text'); if (t) { e.preventDefault(); into.value = t; check(t); } });          // Ctrl+V anywhere on this screen

  return {
    node, primary: 'settings', back: 'settings',
    enter(from) { tell(''); carry.hidden = true; paint(); return from; },
    act(what) {
      switch (what) {
        case 'copy': copy(); break;
        case 'file': toFile(); break;
        case 'paste': navigator.clipboard.readText().then((t) => { into.value = t; check(t); }, () => tell(coarse() ? 'Hold your finger on the lower box and choose Paste.' : 'Click the box and press Ctrl+V.', true)); break;
        case 'open': if (padOn() && navigator.userActivation && !navigator.userActivation.isActive) tell('If no window opens, press that button with a mouse or a finger.'); file.click(); break;
        case 'back': if (app.putBack()) { loaded(); tell('Put back. The other one is kept aside now.'); } break;
        default: break;
      }
    },
    /** the progress was replaced: show the new one, and the way on */
    fresh() { paint(); carry.hidden = !app.hasSave(); },
  };
}
