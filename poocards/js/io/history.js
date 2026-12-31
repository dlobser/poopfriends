// Undo and redo: a stack of whole cards, kept as JSON so that nothing in it can change behind its back.
const bare = (json) => json.replace(/"changed":\d+,?/, '');      // the time of the last change is not a change
export function createHistory(limit = 100) {
  const most = Math.max(2, limit | 0); let list = [], at = -1;
  const read = () => JSON.parse(list[at]);
  return {
    /** the card as it is now. The same card again is ignored; anything that had been undone is gone. */
    push(card) { const s = JSON.stringify(card); if (at >= 0 && bare(list[at]) === bare(s)) return false; list = list.slice(Math.max(0, at + 2 - most), at + 1); list.push(s); at = list.length - 1; return true; },
    undo() { if (at < 1) return null; at--; return read(); },
    redo() { if (at >= list.length - 1) return null; at++; return read(); },
    get canUndo() { return at > 0; }, get canRedo() { return at < list.length - 1; },
    clear() { list = []; at = -1; },
  };
}
