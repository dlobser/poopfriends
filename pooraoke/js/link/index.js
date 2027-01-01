// Pooraoke: the line between the control window and the stage window (CONTRACT.md 3.2). Owned by the main session.
//
// One BroadcastChannel that every Pooraoke window of this browser opens. A message is { from: 'control' | 'stage', id, type, ...data }.
// Nothing here remembers anything: either window may be closed or reloaded at any moment, and whoever is still there keeps asking
// (the stage says `hello` until a control answers with `state`; a control that starts says `who` and every stage says `hello`).
import { LINK } from '../core/catalog.js';

/** role: 'control' | 'stage'.  on(type, data, message): every message from the OTHER role. */
export function createLink(role, on) {
  const id = role[0] + Date.now().toString(36) + ((Math.random() * 1e6) | 0).toString(36);
  let ch = null, sent = 0, got = 0;
  try { if (typeof BroadcastChannel === 'function') ch = new BroadcastChannel(LINK.channel); } catch { ch = null; }
  if (ch) ch.onmessage = (e) => {
    const m = e.data; if (!m || typeof m !== 'object' || m.from === role || typeof m.type !== 'string') return;
    got++; try { on(m.type, m, m); } catch (err) { console.error('[pooraoke] a message could not be handled', m.type, err); }
  };
  return {
    id, role, ok: !!ch,
    /** data must survive structuredClone (typed arrays and ArrayBuffers are copied, which is what we want) */
    send(type, data) { if (!ch) return false; try { ch.postMessage({ ...data, from: role, id, type }); sent++; return true; } catch (err) { console.error('[pooraoke] could not send', type, err); return false; } },
    close() { try { if (ch) ch.close(); } catch { /* gone already */ } ch = null; },
    get stats() { return { sent, got }; },
  };
}
