import { browser } from './browser.mjs';
import { sleep } from '../../poopigeon/dev/browser.mjs';
import { fileURLToPath } from 'node:url';
await browser(async b=>{
  await b.size(960,390);
  await b.go('&test');
  await b.run("document.getElementById('title').style.visibility='hidden'");
  await sleep(140);
  await b.shot(fileURLToPath(new URL('../../menu/shots/pooperboy.jpg',import.meta.url)),{x:410,y:14,width:480,height:360,scale:1});
});
