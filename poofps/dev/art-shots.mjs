// Pictures of the contact sheet: node poofps/dev/art-shots.mjs name 'view=walls&from=0&to=12' [width] [height] ...
import { fileURLToPath } from 'node:url';
import { open } from './browser.mjs';
const a = process.argv.slice(2), b = await open({ prefix: 'art-' });
try { for (let i = 0; i < a.length; i += 2) { await b.size(1560, 1500); await b.send('Page.navigate', { url: 'http://127.0.0.1:8377/poofps/dev/art-sheet.html?' + a[i + 1] + '&t=' + Date.now() }); await b.until('window.ready', 20000); const h = await b.run('return document.documentElement.scrollHeight'); await b.size(1560, Math.min(4000, h)); await b.shot(/[\\/]/.test(a[i]) ? a[i] : fileURLToPath(new URL('./shots/art-' + a[i] + '.jpg', import.meta.url))); console.log(a[i], h, b.errors.join('\n')); } } finally { await b.close(); }
