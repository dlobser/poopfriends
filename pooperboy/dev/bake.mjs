import { browser } from './browser.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const dest = new URL('../art/',import.meta.url);
mkdirSync(dest,{recursive:true});
await browser(async (b,base) => {
  await b.send('Page.navigate',{url:base+'dev/bake.js'});
  await b.until("location.pathname.endsWith('bake.js') && document.readyState==='complete'", 5000);
  const art = await b.run("return await (await import('./bake.js')).bake()");
  for (const [name, frame] of Object.entries(art)) {
    writeFileSync(new URL(name+'.webp',dest),Buffer.from(frame.src,'base64'));
    delete frame.src;
  }
  writeFileSync(new URL('frames.js',dest),'export const frames = '+JSON.stringify(art,null,2)+';\n');
  console.log(Object.keys(art).length,'models baked');
});
