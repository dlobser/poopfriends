// Scraggle Band sound engine: which song link play walks.
//
// Words: a part is one loop of 1 to 8 bars (`project.songs[]` in the code), a song is an ordered list
// of linked parts, the band is everything.

const NONE = Object.freeze([]);

/**
 * The current song: { id, links: [partId, ...] }. links is empty when there is no such song.
 * Reads project.chains with currentChainId, or else the single `chain` array older projects have.
 */
export function chainOf(p) {
  if (p && Array.isArray(p.chains)) {
    for (const c of p.chains) if (c && c.id === p.currentChainId) return { id: c.id, links: Array.isArray(c.links) ? c.links : NONE };
    return { id: null, links: NONE };
  }
  return { id: '', links: p && Array.isArray(p.chain) ? p.chain : NONE };
}
