// Short synthetic sound effects, started only by a player gesture.
let ctx;
export function unlock() {
  if (!window.AudioContext) return;
  ctx ??= new AudioContext();
  if (ctx.state==='suspended') ctx.resume().catch(()=>{});
}
export function play(event) {
  if (!ctx || ctx.state!=='running') return;
  function pop(a,b,delay,duration,volume,type='sine') {
    const osc=ctx.createOscillator(), gain=ctx.createGain(), t=ctx.currentTime+delay;
    osc.type=type;
    osc.frequency.setValueAtTime(a,t);
    osc.frequency.exponentialRampToValueAtTime(b,t+duration);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime(volume,t+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);osc.stop(t+duration+.02);
  }
  if (event==='flush') {
    for(let i=0;i<7;i++) pop(260+i*45,620+i*96,i*.045,.15,.11);
    pop(1120,1140,.18,.45,.065);
  } else if (event==='bump') pop(148,36,0,.31,.19,'triangle');
  else if (event==='miss' || event==='late') {
    pop(185,55,0,.22,.19);pop(112,54,.06,.13,.13,'triangle');
  } else if (event==='throw') pop(270,825,0,.23,.095);
  else pop(650,365,0,.14,.1);
}
