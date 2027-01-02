import { frames } from '../art/frames.js';
import { BLOCK, FIRST, FINISH, aim, trajectory, position } from './game.js';
import { street } from './street.js';

const rad=Math.PI/180, c=Math.cos(25*rad), s=Math.sin(25*rad);
const pitch=Math.sin(38*rad), up=Math.cos(38*rad);
const colors=['#ff3286','#31caff'];
const pen=['#a00b57','#005d98'];
const spin=['','a','b','c'];
const full=2*Math.PI;

export async function renderer(canvas) {
  const ctx=canvas.getContext('2d',{alpha:false}), road=street();
  const images={};
  await Promise.all(Object.keys(frames).map(async name=>{
    const im=images[name]=new Image();
    im.src='./art/'+name+'.webp';
    await im.decode();
  }));
  let w,h,ox,oy,cam;
  const X=(x,z)=>ox+(x-cam)*c+z*s;
  const Y=(x,z,y=0)=>oy+pitch*(z*c-(x-cam)*s)-up*y;
  function sprite(name,x,y,k=1,a=0) {
    const f=frames[name];
    if (a) {
      ctx.save();ctx.translate(x,y);ctx.rotate(a);
      ctx.drawImage(images[name],-f.x*k,-f.y*k,f.w*k,f.h*k);
      ctx.restore();
    } else ctx.drawImage(images[name],x-f.x*k,y-f.y*k,f.w*k,f.h*k);
  }
  function oval(x,y,rx,ry,col,stroke=0) {
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,full);
    if (stroke) {ctx.strokeStyle=col;ctx.lineWidth=stroke;ctx.stroke();}
    else {ctx.fillStyle=col;ctx.fill();}
  }
  const shade=document.createElement('canvas');
  shade.width=shade.height=128;
  const sc=shade.getContext('2d'), grad=sc.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'#25133299');grad.addColorStop(.6,'#25133260');grad.addColorStop(1,'#25133200');
  sc.fillStyle=grad;sc.fillRect(0,0,128,128);
  function shadow(x,y,r,d) { ctx.drawImage(shade,x-r,y-d,r*2,d*2); }
  function text(t,x,y,size,fill='#fff8de',edge='#51263a') {
    ctx.font='900 '+size+'px "Trebuchet MS",sans-serif';ctx.textAlign='center';
    ctx.lineJoin='round';ctx.lineWidth=size*.26;ctx.strokeStyle=edge;
    ctx.strokeText(t,x,y+1);ctx.fillStyle=fill;ctx.fillText(t,x,y);
  }
  function trail(shot,locked,hero=false) {
    const col=hero?'#fff5cf':locked?'#bcff62':colors[shot.id];
    for(let i=2;i<17;i++) {
      const [x,z,y]=position(shot,i/17), a=X(x,z), b=Y(x,z,y);
      const r=hero?2.9:i%2?3.6:4;
      oval(a+1,b+1,r+.8,r+.8,'#4625369c');
      oval(a,b,r,r,col);
      oval(a-.7,b-1,r*.45,r*.4,'#fffadcc4');
    }
    if (hero) return;
    const x=X(shot.x,shot.z), y=Y(shot.x,shot.z,45);
    oval(x,y,26,16,'#4a243b',8);
    oval(x,y,26,16,col,5);
    oval(x,y,5,3.5,col);
    if (locked) {
      const offset=shot.id?43:-43;
      oval(x+offset,y,14,14,pen[shot.id]);
      text('P'+(shot.id+1),x+offset,y+5,14,'#fff8de',pen[shot.id]);
    }
  }
  function drawShot(shot,u,hero=false) {
    const [x,z,y]=position(shot,u), a=X(x,z), b=Y(x,z,y);
    shadow(a,Y(x,z),19,10);
    sprite('poop',a,b,hero?1.7:1.12,hero?-.28:full*u);
  }
  function burst(e) {
    const x=X(e.x,e.z), y=Y(e.x,e.z,e.kind==='bump'?57:45);
    const t=e.age, flush=e.kind==='flush';
    ctx.globalAlpha=Math.min(1,Math.max(0,(1.15-t)*3));
    for(let i=0;i<14;i++) {
      const a=i*2.39, r=3+i%5, dy=t*(150+i%4*42)-340*t*t;
      if (dy<-28) continue;
      const dx=Math.sin(a)*t*155;
      const col=flush?(i%2?'#80f5ff':'#fffbed'):e.kind==='bump'?'#ffca32':'#7a4026';
      oval(x+dx,y-dy,r,r*1.15,col);
      oval(x+dx-1,y-dy-2,r*.44,r*.44,'#fff9d894');
    }
    text(e.label,x,y-60-Math.min(1,t*2)*42,flush?35:24,'#fff5cc',pen[e.id]);
    ctx.globalAlpha=1;
  }
  function draw(g,hero=false) {
    const W=canvas.clientWidth,H=canvas.clientHeight;
    const ratio=Math.min(devicePixelRatio||1,2,2200/Math.max(W,H));
    const cw=Math.round(W*ratio),ch=Math.round(H*ratio);
    if (cw!==canvas.width || ch!==canvas.height) {canvas.width=cw;canvas.height=ch;}
    const portrait=W/H<.93;
    const scale=hero?Math.min(W/(portrait?414:765),H/(portrait?890:435)):Math.min(W/535,H/660);
    w=W/scale;h=H/scale;
    ctx.setTransform(cw/w,0,0,ch/h,0,0);
    ctx.fillStyle='#8dbd5b';ctx.fillRect(0,0,w,h);
    cam=hero?0:g.x;
    ox=hero?(portrait?w*.5-117:w*.53):Math.max(135,w*.34);
    oy=hero?(portrait?h*.9:h*.89)-80:h*.59;
    // Draw the pavement in the same orthographic projection as the sculptures.
    ctx.save();ctx.transform(c,-s*pitch,s,c*pitch,ox,oy);
    const lots=Math.ceil((w+h)/BLOCK)+2, nearest=Math.floor((cam-FIRST)/BLOCK);
    for(let i=nearest-lots;i<=nearest+lots;i++)
      ctx.drawImage(road,FIRST+i*BLOCK-cam-BLOCK/2,-1100,BLOCK+.4,2200);
    if (!hero && FINISH-cam<w) {
      for(let i=0;i<15;i++) for(let j=0;j<2;j++) {
        ctx.fillStyle=(i+j)%2?'#fff5cd':'#382536';
        ctx.fillRect(FINISH-cam+j*20,i*20,20.3,20.3);
      }
    }
    ctx.restore();
    const queue=[];
    function add(name,x,z,k=1,size=0,draw=null) {
      const a=X(x,z), b=Y(x,z);
      if(a< -220 || a>w+220 || b< -125 || b>h+260) return;
      queue.push({name,a,b,k,draw,size});
    }
    for(let i=nearest-lots;i<=nearest+lots;i++) {
      const x=FIRST+BLOCK*i, n=(i+400)%4;
      add('house'+n,x,-407,1.06,185);
      add('tree'+n%2,x-180,-354,1.05,66);
      add('tree'+(1-n%2),x+143,-470,1.1,66);
      add('fence',x-115,-285,1.07,68);
      add('bush',x+109,-307,1.1,38);
      add('flowers',x+84,-277,1,22);
      add('flowers',x-130,-250,.95,22);
      if (!hero) add('mailbox',x+135,-112,.85,19);
      if(!hero && i%2===0)add('hydrant',x-145,-60,.85,23);
      add('bush',x-116,-134,.76,28);
      add('flowers',x-86,-123,.68,12);
      add('fence',x+55,441,1.15,70);
      add('flowers',x+73,407,1.05,18);
      add('tree'+(n%2),x-105,509,1.35,92);
      add('bush',x-52,470,1.25,42);
      add('tree'+(1-n%2),x+151,590,1.75,108);
      for(let j=0;j<4;j++) {
        add('tree'+(n+j)%2,x+j*99,-610-j%2*49,1.45,70);
        add('tree'+(n+j)%2,x+j*99,750+j%2*68,1.6,80);
      }
    }
    const previews=hero?[]:g.riders.filter(r=>r.held!==null).map(r=>trajectory(r,g,aim(g,r)));
    const bowls=hero?[{x:330,z:-112,yaw:30,owner:-1}]:g.bowls;
    for(const b of bowls) {
      const k=hero?1.28:1;
      add((b.gold?'golden':'toilet')+b.yaw,b.x,b.z,k,49*k,(a,v,name)=>{
        const y=v-45*up*k;
        if (b.owner===-1 && !hero) {
          const r=48+3*Math.sin(g.time*4);
          oval(a,v,r,r*pitch,b.gold?'#ffc528':'#fff4cf',3);
          if (b.gold) oval(a,v,r+6,(r+6)*pitch,'#ffeb70',2);
        }
        sprite(name,a,v,k);
        if (hero) return;
        if (b.owner>=0) {
          sprite('poop',a,y-6,.95);
          text('P'+(1+b.owner),a,y-52,23,'#fff9d9',pen[b.owner]);
        } else if (b.owner===-1) {
          if (previews.some(shot=>shot.target===b)) text('NOW!',a,y-75,23,'#d8ff88','#27482f');
          else if (y>163) text(b.gold?'★ '+b.points:String(b.points),a,y-83+3*Math.sin(g.time*3),21,
              b.gold?'#ffdd4e':'#fff9e0',b.gold?'#8e4819':'#483042');
        }
      });
    }
    if (!hero) for (const o of g.obstacles) {
      if (Math.abs(o.x-g.x)>w+350) continue;
      add(o.type,o.x,o.z,1,o.type==='puddle'?0:36,(a,b,name)=>{
        sprite(name,a,b-(name==='dog'?Math.abs(Math.sin(g.time*10))*6:0),1.1);
      });
    }
    for (const r of g.riders) {
      const k=hero?1.48:1, x=cam+r.x;
      add('rider'+r.id+spin[Math.floor(g.time*8)%4],x,r.z,k,0,(a,b,name)=>{
        const t=r.stun/.46;
        ctx.save();ctx.translate(a,b);ctx.rotate(-.28);
        shadow(3,1,72*k,16*k);ctx.restore();
        sprite(name,a,b-24*Math.sin(Math.PI*t),k,Math.sin(t*10)*.18-r.vz*.00032);
        if (hero) return;
        if (g.riders.length>1) text('P'+(r.id+1),a,b+36,22,'#fff7d7',pen[r.id]);
        if (r.streak>1) text('×'+r.streak,a-44,b-110,20,'#ffed80',pen[r.id]);
      });
    }
    queue.sort((a,b)=>a.b-b.b);
    for (const {a,b,size} of queue) if(size) shadow(a+size*.15,b+1,size,size*.49);
    for (const {name,a,b,k,draw} of queue) {
      if (draw) draw(a,b,name); else sprite(name,a,b,k);
    }
    if (hero) {
      const shot={from:41,near:125,x:330,z:-112,high:108};
      trail(shot,false,true);
      drawShot(shot,.42+.035*Math.sin(g.time*2.6),true);
      return;
    }
    for(const shot of previews) trail(shot,shot.target);
    for(const shot of g.shots) drawShot(shot,shot.t/shot.duration);
    for(const e of g.bursts) burst(e);
  }
  return draw;
}
