import { BLOCK } from './game.js';

// A continuous strip of stippled clay, drawn once in ground coordinates.
// One tile spans a house lot. Both sidewalks meet at the tile boundaries.
export function street() {
  const tile=document.createElement('canvas');
  tile.width=BLOCK*2; tile.height=2200*2;
  const c=tile.getContext('2d');
  c.scale(2,2); c.translate(BLOCK/2,1100);
  let seed=119;
  const rand=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  function box(x,y,w,h,col,r=0) {
    c.fillStyle=col;
    if (!r) c.fillRect(x,y,w,h);
    else {c.beginPath();c.roundRect(x,y,w,h,r);c.fill();}
  }
  function strip(z,d,col){ box(-BLOCK/2,z,BLOCK,d,col); }
  function oval(x,z,a,b,col) {
    c.fillStyle=col;c.beginPath();c.ellipse(x,z,a,b,0,0,Math.PI*2);c.fill();
  }
  strip(-1100,2200,'#8dbd5b');
  strip(-353,265,'#a1c95d');
  strip(385,715,'#97c35b');
  // Thumb-sized impressions and scattered little tufts, lighter on one lip.
  for (let i=0;i<1600;i++) {
    const x=rand()*BLOCK-BLOCK/2,z=rand()*2200-1100, r=rand()*2+.4;
    oval(x,z+1,r*1.4,r,'#ffffb434'); oval(x,z,r*1.4,r,'#37572230');
    if (i%11===0) {
      for(const t of [-1,0,1]){
        c.save();c.translate(x+t*3,z);c.rotate(t*.52);
        oval(0,-3,1.65,4+rand()*3,t?'#669341':'#badc65');c.restore();
      }
    }
  }
  for (let i=0;i<5;i++) {
    const z=-339+i*50;
    box(-32,z+3,64,46,'#627844',10);box(-32,z,64,45,'#f3d7b5',9);
    box(-29,z+4,58,40,'#dbbb9c',8);
  }
  strip(-92,482,'#584358');
  const road=c.createLinearGradient(0,0,0,300);
  road.addColorStop(0,'#494257');road.addColorStop(.09,'#645a70');
  road.addColorStop(.66,'#6b6175');road.addColorStop(1,'#554c63');
  strip(0,300,road);
  for(let i=0;i<950;i++) {
    const x=rand()*BLOCK-BLOCK/2,z=rand()*300;
    oval(x,z,.5+rand()*1.6,.4+rand()*1.1,rand()<.5?'#ecd3be19':'#180f2525');
  }
  for(const z of [-91,302]) {
    strip(z,87,'#9f7d7a');
    for(let i=0;i<5;i++) {
      const x=-BLOCK/2+i*77;
      box(x,z,76.5,86,'#f9dcbb',5);
      box(x+1,z+2,75,83,['#e5c5a9','#eac8ae','#dfc2ac'][i%3],4);
      box(x+1,z+82,74,3,'#cfa893',1.5);
    }
    const edge=z<0?-19:296;
    strip(edge,19,'#866968');
    for(let i=0;i<7;i++) {
      const x=-BLOCK/2+i*55;
      box(x,edge,54.4,15,'#fff0ce',4);
      box(x+1,edge+3,53,12,'#e6cdb0',3);
    }
  }
  for(const z of [15,283]) strip(z,3.4,'#faf1d2ae');
  for(const x of [-143,-15,113]) {
    box(x,148,69,10,'#443746',5);
    box(x-1,146,69,10,'#f2b640',5);
    box(x,146,66,2,'#ffdf85',1);
  }
  box(-146,3,46,22,'#372835',4);
  for(let x=-142;x<-102;x+=6)box(x,4,3.6,20,'#938482',2);
  // Two scales of noise break up the broad areas without live pixel work.
  const im=c.getImageData(0,0,tile.width,tile.height);
  for (let i=0;i<im.data.length;i+=4) {
    const d=(rand()+rand()-1)*12;
    for(let j=0;j<3;j++) im.data[i+j]+=d;
  }
  c.putImageData(im,0,0);
  return tile;
}
