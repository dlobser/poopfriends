import assert from 'node:assert/strict';
import { start, step, aim, press, release, position, COUNT, FINISH } from '../js/game.js';

const dt=1/120;
function advance(g,seconds,steer=[0,0]) {
  for(let i=0;i<Math.round(seconds/dt);i++)step(g,dt,steer);
}

// A single route can be cleared at full speed, with real hold/release input.
// Riding at the curb is safe from all static obstacles except near-side bins.
const solo=start();
let next=0;
const rider=solo.riders[0];
while (!solo.done && solo.time<90) {
  const b=solo.bowls[next];
  // Weave around oncoming hazards instead of steering through them.
  const hazard=solo.obstacles.find(o=>o.x>solo.x-45 && o.x<solo.x+125);
  const lane=hazard && hazard.z<126?223:61;
  const steer=Math.abs(rider.z-lane)<11 ? 0 : Math.sign(lane-rider.z);
  if (b && b.x-solo.x<357) {
    press(solo,rider);
    if (aim(solo,rider).target===b && rider.held!==null) {
      release(solo,rider);
      const shot=solo.shots.at(-1);
      const [x,z,y]=position(shot,1);
      assert.ok(Math.hypot(x-b.x,z-b.z,y-45)<1e-8);
      assert.ok(position(shot,.5)[2]>100);
      next++;
    }
  }
  step(solo,dt,[steer]);
}
assert.equal(solo.done,true);
assert.equal(rider.hits,COUNT);
assert.ok(solo.x>=FINISH);
assert.equal(new Set(solo.bowls.map(b=>b.yaw)).size,6);
assert.ok(solo.bowls.some(b=>b.gold && b.points>=250));
const end=solo.time;advance(solo,1);assert.equal(solo.time,end);
console.log('Cleared',rider.hits,'in',end.toFixed(1),'seconds for',rider.score,'points');

// Simultaneous gestures stay independent. Two throws into the same target
// award one delivery, even when both are in flight before either lands.
const duel=start(2), [pink,blue]=duel.riders;
advance(duel,1);
press(duel,blue);advance(duel,.36);press(duel,pink);advance(duel,.25);
assert.equal(aim(duel,pink).target,duel.bowls[0]);
assert.equal(aim(duel,blue).target,duel.bowls[0]);
release(duel,blue);release(duel,pink);
assert.equal(duel.shots.length,2);
advance(duel,.8);
assert.equal(pink.hits+blue.hits,1);
assert.equal(pink.score+blue.score,100);
assert.ok(duel.bursts.some(e=>e.kind==='late'));
advance(duel,1,[-1,1]);
assert.equal(pink.z,32);assert.equal(blue.z,268);
const miss=start();
press(miss,miss.riders[0]);release(miss,miss.riders[0]);advance(miss,1);
assert.equal(miss.bursts[0].kind,'miss');
advance(miss,7);
assert.ok(miss.obstacles[0].hit);
assert.equal(miss.bowls[0].owner,-2);
console.log('Duel, steering, misses and collisions passed');
