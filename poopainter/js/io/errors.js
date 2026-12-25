/** Everything io throws on purpose. `code` picks the words the player sees (see SAY).
 *  codes: 'not-png' 'corrupt' 'version' 'too-big' 'unsupported' 'empty' */
export class PoopFileError extends Error {
  constructor(code, message) { super(message || code); this.name = 'PoopFileError'; this.code = code; }
}

const SAY = {
  'not-png': 'That is not a picture we can stomach.',
  corrupt: 'This one is damaged. It has gone off.',
  version: 'That was made with a newer Poopainter. Reload the page and try again.',
  'too-big': 'That is far too big to pass.',
  unsupported: 'This browser is too old to wake that painting up.',
  empty: 'There is nothing in there. Suspicious.',
};
export const explain = (err, fallback = 'Something got stuck.') => (err && SAY[err.code]) || fallback;
