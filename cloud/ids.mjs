// node ids.mjs     Writes src/ids.js, the list of games the Worker knows, from ../menu/games.js. `npm run deploy` runs it first.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
/** the ids in the text of menu/games.js (read as text: that file wants a browser) */
export const idsOf = (text) => [...new Set([...text.matchAll(/^\s*\{ id: '([a-z0-9-]+)', cat: '[a-z]+', name: .*? href: ['"]\//gm)].map((m) => m[1]))].sort();
export const fresh = () => `// Made by ids.mjs from menu/games.js. Do not edit.\nexport const IDS = ${JSON.stringify(idsOf(readFileSync(at('../menu/games.js'), 'utf8')))};\n`;
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) { const t = fresh(); writeFileSync(at('src/ids.js'), t); console.log(`${JSON.parse(t.match(/\[.*\]/)[0]).length} games`); }
