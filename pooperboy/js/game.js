// Distances are in clay units. X runs down the block, Z crosses the road,
// and Y is height above the ground. The camera never changes the physics.
export const BLOCK = 385, FIRST = 490, COUNT = 24, FINISH = FIRST + (COUNT-1)*BLOCK + 140;
export const clamp = (v,lo,hi) => Math.max(lo,Math.min(v,hi));
const routes = [
  // Depth into the yard, direction of the lid, stagger along the lot.
  [110,5,0],[170,30,-22],[105,-20,32],[215,55,0],
  [150,-45,20],[250,5,-20],[120,30,12],[206,75,-14],
  [242,-20,0],[115,55,-36],[190,5,32],[265,-45,2],
  [135,75,-26],[223,30,36],[120,-20,-12],[258,55,0],
  [175,-45,18],[264,75,-22],[105,5,-36],[205,55,27],
  [268,-20,0],[115,75,-38],[225,-45,18],[263,75,0]
];

export function start(players=1) {
  const bowls = routes.map(([depth,yaw,dx],i) => ({
    x:FIRST+BLOCK*i+dx, z:-depth, yaw, gold:i%4===3, owner:-1,
    points: (depth>=215 ? 150 : depth>=160 ? 125 : 100) * (i%4===3 ? 2 : 1)
  }));
  const obstacles = [];
  for (let i=2;i<COUNT;i++) {
    const x = FIRST+BLOCK*i-224;
    const type = ['puddle','bin','cone','dog','cone','puddle','bin'][i%7];
    const z = [208,68,145,216,105,166,242,52,129][i%9];
    obstacles.push({x,z,type,hit:0});
    if (i>=12 && i%3===0) obstacles.push({x:x+66,z:z<150?237:55,type:'cone',hit:0});
  }
  return {x:0,time:0,done:false, bowls, obstacles, shots:[], bursts:[],
    riders:Array.from({length:players},(_,id)=>({
      id,x:players===1?0:id?52:-52,z:players===1?138:id?207:83,
      vz:0,score:0,hits:0,throws:0,streak:0,top:0,stun:0,held:null,cool:0,
    }))};
}

export function aim(g,r) {
  // The rider turns to follow a bowl in a forward cone. The player chooses
  // the depth of the toss by releasing the button on the way out or back.
  const t = ((r.held ?? 0) / 1.42) % 2;
  const power = 1-Math.abs(1-t);
  const z = r.z-106-492*power;
  let x = g.x+215, target=null;
  for (const b of g.bowls) {
    if (b.owner!==-1 || b.x<g.x+73 || b.x>g.x+367) continue;
    const dx = b.x-x;
    x += clamp(dx,-112,122);
    const angle = (b.yaw-25)*Math.PI/180;
    const along = (x-b.x)*Math.sin(angle)+(z-b.z)*Math.cos(angle);
    const across = (x-b.x)*Math.cos(angle)-(z-b.z)*Math.sin(angle);
    const radius = (g.x<3300 ? 53 : g.x<6400 ? 47 : 42) - Math.abs(b.yaw-5)*.105;
    if (Math.hypot(along,across*1.15)<radius) target=b;
    break;
  }
  return {x:target?.x ?? x,z:target?.z ?? z,power,target};
}

export function press(g,r) {
  if (!g.done && r.held===null && !r.stun && !r.cool) r.held=0;
}

export function trajectory(r,g,a) {
  return {id:r.id,from:g.x+r.x+19,near:r.z,x:a.x,z:a.z,
    high:78+a.power*72, duration:.43+.26*a.power, t:0, target:a.target};
}

export function release(g,r) {
  if (r.held===null || g.done) return;
  g.shots.push(trajectory(r,g,aim(g,r)));
  r.held=null;
  r.cool=.13;
  r.throws++;
}

export function position(shot,u) {
  return [shot.from+(shot.x-shot.from)*u,shot.near+(shot.z-shot.near)*u,
    78-33*u+4*shot.high*u*(1-u)];
}

function effect(g,r,kind,x,z,label) {
  g.bursts.push({id:r.id,kind,x,z,label,age:0});
}

function land(g,shot) {
  const r=g.riders[shot.id], b=shot.target;
  if (b && b.owner===-1) {
    b.owner=r.id;
    r.hits++;
    r.top=Math.max(r.top,++r.streak);
    const points=b.points + 25*Math.min(4,r.streak-1);
    r.score+=points;
    effect(g,r,'flush',b.x,b.z,'+'+points);
  } else {
    // A rival beat this shot into the bowl while it was in the air.
    if (!b) r.streak=0;
    effect(g,r,b?'late':'miss',shot.x,shot.z,b?'Too late!':'Splat!');
  }
}

export function step(g,dt,steer) {
  if (g.done) return;
  g.time+=dt;
  g.x+=dt*(g.x<3300 ? 142 : g.x<6400 ? 171 : 202);
  for (const r of g.riders) {
    r.stun=Math.max(0,r.stun-dt);
    r.cool=Math.max(0,r.cool-dt);
    if (r.held!==null) r.held+=dt;
    const dir=r.stun?0:steer[r.id] || 0;
    r.vz+=(dir*248-r.vz)*(1-Math.exp(-dt*17));
    r.z=clamp(r.z+dt*r.vz,32,268);
  }
  for (const o of g.obstacles) {
    if (Math.abs(o.x-g.x)>1000) continue;
    if (o.type==='dog') o.z=150+Math.sin(g.time*2.2+o.x)*112;
    for (const r of g.riders) {
      if (o.hit & (1<<r.id) || r.stun || Math.abs(o.x-g.x-r.x)>38 || Math.abs(o.z-r.z)>32) continue;
      o.hit |= 1<<r.id;
      r.stun=.46; r.streak=0; r.held=null;
      effect(g,r,'bump',o.x,o.z,o.type==='puddle'?'Slip!':'Oof!');
    }
  }
  for (const e of g.bursts) e.age+=dt;
  while (g.bursts[0]?.age>1.15) g.bursts.shift();
  for (const shot of g.shots) shot.t+=dt;
  for (let i=0;i<g.shots.length;) {
    const shot=g.shots[i];
    if (shot.t<shot.duration) {i++; continue;}
    land(g,shot);
    g.shots.splice(i,1);
  }
  for (const b of g.bowls) {
    if (b.owner===-1 && b.x<g.x-85) {
      b.owner=-2;
      for (const r of g.riders) r.streak=0;
    }
  }
  g.done=g.x>=FINISH;
}
