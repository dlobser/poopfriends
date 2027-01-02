// Photograph the clay models with the same lighting as Look Out Below.
// This runs at development time so even devices without WebGL2 can play.
import { solid, createDarkroom } from '../js/art/clay.js';
import { neighborhood } from '../js/art/neighborhood.js';
import { bikes } from '../js/art/bikes.js';
import { targets } from '../js/art/targets.js';
import { logo } from '../js/art/logo.js';

export async function bake() {
  const room = await createDarkroom();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const art = {};
  async function shoot(name, make, yaw, scale) {
    const o = solid(make, [0,0,0], {lump: scale > 2 ? .36 : .8, cell: 23, seed: 1.8});
    const a = yaw * Math.PI/180, b = 38 * Math.PI/180;
    const u = Math.cos(a), v = Math.sin(a), c = Math.cos(b), s = Math.sin(b);
    o.R = [u,0,v, s*v,c,-s*u, -c*v,s,c*u];
    // Project the corners of each primitive's bounds to find the tight crop and pivot.
    const xs = [], ys = [];
    for (let i = 0; i < o.B.length; i += 6) {
      for (const dx of [-1,1]) for (const dy of [-1,1]) for (const dz of [-1,1]) {
        const x = o.B[i] + dx*o.B[i+3], y = o.B[i+1] + dy*o.B[i+4], z = o.B[i+2] + dz*o.B[i+5];
        xs.push(u*x + v*z);
        ys.push(-s*v*x - c*y + s*u*z);
      }
    }
    const x = 6 - Math.floor(Math.min(...xs)), y = 6 - Math.floor(Math.min(...ys));
    const w = x + 6 + Math.ceil(Math.max(...xs)), h = y + 6 + Math.ceil(Math.max(...ys));
    o.at = [x,y,0];
    const im = await room.picture({w, h, px: scale, ss: 2, objs:[o], ao:11,
      key:[2.05,1.88,1.66], sky:[.46,.46,.54], ground:[.36,.30,.30]});
    canvas.width = im.width; canvas.height = im.height;
    ctx.putImageData(im,0,0);
    art[name] = {x,y,w,h,src:canvas.toDataURL('image/webp',.96).split(',')[1]};
  }
  try {
    const mark = await room.picture(logo());
    canvas.width = mark.width; canvas.height = mark.height;
    ctx.putImageData(mark,0,0);
    art.logo = {src:canvas.toDataURL('image/webp',.97).split(',')[1]};
    for (const [name,make] of Object.entries({...neighborhood,...bikes,...targets})) {
      if (name === 'toilet' || name === 'golden') {
        for (const yaw of [-45,-20,5,30,55,75]) await shoot(name+yaw, make, yaw, 3);
      } else await shoot(name,make,25, name === 'poop' ? 5 : name.startsWith('rider') ? 3 : 2);
    }
    return art;
  } finally { room.close(); }
}
