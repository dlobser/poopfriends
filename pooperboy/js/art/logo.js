// Each letter is a coil pinched into shape. Separate solids keep adjacent
// letters from melting into each other where they touch.
import { C, solid } from './clay.js';
export function logo() {
  const objs = [];
  function letter(ch, x, y, angle, size, color, eyes) {
    const make = k => {
      const line = (a,b,r=10) => k.rod([...a,0],[...b,0],r,r,color,{k:3});
      const arc = (a,b,c,r=10) => k.coil([...a,0],[...b,0],[...c,0],r,r,color,{k:3});
      if ('PREB'.includes(ch)) line([-14,-22],[-14,22],10.5);
      if ('PRB'.includes(ch)) {
        arc([-14,22],[14,27],[14,11]);
        arc([14,11],[14,-2],[-13,0]);
      }
      if (ch==='R') line([0,0],[17,-22]);
      if (ch==='B') {
        arc([-9,0],[17,2],[17,-12]);
        arc([17,-12],[17,-26],[-14,-22]);
      }
      if (ch==='E') {
        for (const a of [-22,0,22]) line([-14,a],[a?14:9,a],9);
      }
      if (ch==='Y') {
        line([-17,22],[0,0]); line([17,22],[0,0]); line([0,0],[0,-23],11);
      }
      if (ch==='O') {
        arc([-17,0],[-17,23],[0,23]); arc([0,23],[17,23],[17,0]);
        arc([17,0],[17,-23],[0,-23]); arc([0,-23],[-17,-23],[-17,0]);
        if (eyes) {
          k.ball([0,0,1],[11,16,9],C.white);
          k.ball([3,1,9],[6,9,4],C.ink,{mat:1});
          k.ball([2,5,13],2,C.snow,{mat:1});
        }
      }
    };
    objs.push(solid(make,[x,y,0],{s:size,rot:[0,0,angle],lump:.65,cell:18,seed:x/100}));
  }
  [...'POOPER'].forEach((ch,i) => letter(ch,[35,92,152,209,262,315][i],[47,43,44,44,47,44][i],[-6,5,-4,6,-4,4][i],1.04,C.gold,true));
  [...'BOY'].forEach((ch,i) => letter(ch,[94,179,269][i],[136,136,134][i],[-5,4,-6][i],1.52,C.paper,false));
  for (const side of [-1,1]) objs.push(solid(k=>{
    for (const j of [-1,0,1]) k.rod([0,18*j,0],[side*(j?18:33),25*j,0],6,4,C.pink);
  },[side<0?39:323,136,0]));
  return {w:364,h:197,px:3,ss:2,objs,ao:10};
}
