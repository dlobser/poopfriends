import { start, press, release, step, FINISH, COUNT } from './game.js';
import { renderer } from './render.js';
import { play, unlock } from './sound.js';

const $=id=>document.getElementById(id);
const title=$('title'), hud=$('hud'), overlay=$('overlay'), dialog=$('dialog'), pads=$('pads');
const query=new URLSearchParams(location.search);
const touch=matchMedia('(pointer:coarse), (hover:none)');
const storage={
  read(key) { try {return Number(localStorage.getItem('pooperboy.'+key)) || 0;} catch {return 0;} },
  save(key,value) { try { localStorage.setItem('pooperboy.'+key,value); } catch {} }
};
let muted=query.has('mute') || !!storage.read('mute');
const sound=event=>{ if (!muted) play(event); };
let g=start(), screen='loading', draw, previous='title', last=0, dirty=true;
const keys=new Set(), active=new Map(), steering=[0,0];
const commands=[
  {KeyW:'up',KeyS:'down',Space:'throw'},
  {ArrowUp:'up',ArrowDown:'down',Enter:'throw',NumpadEnter:'throw'}
];
const button=(action,label,color='paper')=>'<button class="pf-btn '+color+'" data-action="'+action+'">'+label+'</button>';
const color=i=>i?'sky':'pink';

function speakers() {
  for(const el of document.querySelectorAll('[data-action=sound]')) {
    el.setAttribute('aria-label',muted?'Turn sound on':'Mute sound');
    el.innerHTML='<svg viewBox="0 0 24 24"><path d="M2 8H6L13 2V22L6 16H2Z"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.4" d="'+
      (muted?'M16 9L22 15M22 9L16 15':'M16 8Q19 12 16 16M19 5Q25 12 19 19')+'"/></svg>';
  }
}
function show(next) {
  keys.clear(); active.clear();
  pads.querySelectorAll('.on').forEach(el=>el.classList.remove('on'));
  for(const r of g.riders) r.held=null;
  screen=next;
  title.hidden=next!=='title';
  hud.hidden=next!=='play';
  overlay.hidden=!title.hidden || !hud.hidden;
  dirty=true;
  last=performance.now();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
function modal(next,heading,body) {
  dialog.innerHTML='<h2 id="heading">'+heading+'</h2>'+body;
  show(next);
  speakers();
}
function help() {
  previous=screen;
  modal('help','How to play',
    '<div class="line"><img src="art/rider0.webp" alt=""><p>Pedal automatically. Steer across the road to dodge bins, dogs, cones and slicks.</p></div>'+
    '<div class="line"><img src="art/poop.webp" alt=""><p>Hold to aim farther. The dots follow the next bowl. Release when the ring turns green.</p></div>'+
    '<div class="line"><img src="art/golden30.webp" alt=""><p>First in the bowl scores. Gold pays double. Chain hits for up to 100 extra points per throw.</p></div>'+
    '<p><b>P1</b> &nbsp; W / S &nbsp; · &nbsp; Hold Space<br><b>P2</b> &nbsp; ↑ / ↓ &nbsp; · &nbsp; Hold Enter</p>'+
    '<p>On a pad, steer with the left stick and hold A. On touch, use the arrows and hold Fling.</p>'+
    button('back','Got it','pink'));
}
function pause() {
  if (screen!=='play') return;
  modal('pause','Pit stop',button('resume','Resume','pink')+button('restart','Restart','yel')+
    '<div class="buttons">'+button('help','How to play')+'<button class="pf-btn icon mint" data-action="sound"></button></div>'+button('title','Quit to title'));
}
function finish() {
  const [one,two]=g.riders;
  const heading=!two?'Route complete!':one.score===two.score?'It’s a tie!':(one.score>two.score?'Player 1':'Player 2')+' wins!';
  const best=Math.max(storage.read('best'),one.score);
  if(!two) storage.save('best',best);
  modal('result',heading,g.riders.map(r=>
    '<div class="pf-plate result '+color(r.id)+'"><img src="art/rider'+r.id+'.webp" alt=""><div><b>P'+(r.id+1)+' · '+r.score+' pts</b>'+
    '<small>'+r.hits+' of '+COUNT+' bowls · '+r.throws+(r.throws===1?' throw':' throws')+'</small><small>Best streak &nbsp; '+r.top+'</small></div></div>').join('')+
    (two?'':'<p>Personal best &nbsp; '+best+'</p>')+button('restart','Ride again','pink')+button('title','Back to title'));
}

function begin(n) {
  g=start(n);
  $('scores').innerHTML=g.riders.map(r=>'<div class="pf-plate '+color(r.id)+'">P'+(r.id+1)+'<strong>0</strong></div>').join('');
  pads.innerHTML=g.riders.map(r=>'<div class="player" data-id="'+r.id+'"><div class="steer">'+
    ['up','down'].map((dir,i)=>'<button aria-label="Player '+(r.id+1)+' '+dir+'" class="pf-btn paper" data-control="'+dir+'">'+(i?'▼':'▲')+'</button>').join('')+
    '</div><button class="pf-btn icon fire '+color(r.id)+'" data-control="throw">Fling</button></div>').join('');
  $('tip').innerHTML=g.riders.map(r=>'<span class="pf-plate '+color(r.id)+'">'+
    (touch.matches?'Hold Fling · Release on green':window.pfPad?.active?'Hold A · Release on green':r.id?'P2 &nbsp; ↑ ↓ &nbsp; Hold Enter':n===1?'W / S to steer &nbsp; · &nbsp; Hold Space & release on green':'P1 &nbsp; W S &nbsp; Hold Space')+'</span>').join('');
  show('play');updateHUD();
}
function updateHUD() {
  g.riders.forEach(r=>{
    const el=$('scores').children[r.id].lastElementChild;
    if(el.textContent!==String(r.score)) el.textContent=r.score;
  });
  const counter=g.bowls.filter(b=>b.owner!==-1).length+' / '+COUNT;
  if($('counter').textContent!==counter) $('counter').textContent=counter;
  $('distance').querySelector('i').style.width=(100*g.x/FINISH)+'%';
  $('tip').hidden=g.time>6 || g.riders.every(r=>r.throws>0);
}
function back() {
  if(screen==='play') pause();
  else if (screen==='pause') show('play');
  else if (screen==='help') previous==='pause'?restorePause():show('title');
  else if (screen==='result') home();
}
function restorePause() { show('play');pause(); }
function home() {g=start();show('title');}
function action(name) {
  if(name==='sound') {
    muted=!muted;
    if (!query.has('mute')) storage.save('mute',Number(muted));
    if(!muted)unlock();
    speakers();
  }
  sound('click');
  switch(name) {
    case 'solo':begin(1);break;
    case 'duo':begin(2);break;
    case 'pause':pause();break;
    case 'resume':show('play');break;
    case 'restart':begin(g.riders.length);break;
    case 'title':home();break;
    case 'help':help();break;
    case 'back':back();break;
    case 'full':
      (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{});
      break;
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(b && !b.dataset.control) action(b.dataset.action||b.id);
});
function control(token,id,cmd,down) {
  if(screen!=='play') return;
  const r=g.riders[id];
  if(!r) return;
  if(down) {
    if(active.has(token))return;
    active.set(token,{id,cmd});
    if(cmd==='throw') press(g,r);
  } else {
    if(!active.delete(token))return;
    if(cmd==='throw' && r.held!==null && !isDown(id,cmd)) {
      release(g,r);sound('throw');
    }
  }
}
function isDown(id,cmd) {
  for (const input of active.values()) if(input.id===id && input.cmd===cmd) return true;
  return false;
}
document.addEventListener('keydown',e=>{
  if (e.ctrlKey||e.altKey||e.metaKey||e.repeat||keys.has(e.code))return;
  if(!muted)unlock();
  keys.add(e.code);
  if(e.code==='Escape'||e.code==='KeyP') {e.preventDefault();back();return;}
  if(screen!=='play') {
    if ((e.code==='Space'||e.code==='Enter') && document.activeElement===document.body) {
      e.preventDefault();
      (overlay.hidden?$('solo'):dialog.querySelector('.pink'))?.click();
    }
    return;
  }
  for(let i=0;i<2;i++) if(commands[i][e.code]) {
    e.preventDefault();
    control(e.code,g.riders.length===1?0:i,commands[i][e.code],true);
  }
});
document.addEventListener('keyup',e=>{
  keys.delete(e.code);
  const input=active.get(e.code);
  if(input) {e.preventDefault();control(e.code,input.id,input.cmd,false);}
});
document.addEventListener('pointerdown',e=>{
  if(!muted)unlock();
  if(screen!=='play' || e.button!==0)return;
  const b=e.target.closest('[data-control]');
  if(!b && e.target!==$('street')) return;
  const id=b?Number(b.parentElement.closest('[data-id]').dataset.id):Number(g.riders.length>1 && e.clientX>innerWidth/2);
  e.preventDefault();
  e.target.setPointerCapture(e.pointerId);
  b?.classList.add('on');
  control(e.pointerId,id,b?.dataset.control||'throw',true);
});
function lift(e) {
  const input=active.get(e.pointerId);
  if(!input)return;
  e.target.closest('[data-control]')?.classList.remove('on');
  if(e.type==='pointercancel' && input.cmd==='throw')g.riders[input.id].held=null;
  control(e.pointerId,input.id,input.cmd,false);
}
for (const event of ['pointerup','pointercancel','lostpointercapture']) document.addEventListener(event,lift);
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();});
window.addEventListener('resize',()=>{dirty=true;});
window.addEventListener('contextmenu',e=>e.preventDefault());

function frame(now) {
  const dt=Math.max(0,Math.min(.1,(now-last)/1000));
  if(screen==='play') {
    last=now;
    for(const r of g.riders) {
      steering[r.id]=Number(isDown(r.id,'down'))-Number(isDown(r.id,'up'));
      if(isDown(r.id,'throw') && r.held===null) press(g,r);
    }
    for(let left=dt;left>0;left-=1/120) step(g,Math.min(left,1/120),steering);
    for(const e of g.bursts) if(!e.played) {sound(e.kind);e.played=true;}
    draw(g);updateHUD();
    if(g.done) finish();
  } else if (dirty || (screen==='title' && dt>=1/24)) {
    last=now;
    if(screen==='title') g.time+=dt;
    draw(g,screen==='title' || (screen==='help' && previous==='title'));
  }
  dirty=false;
  requestAnimationFrame(frame);
}
async function init() {
  title.prepend(window.pfClay.home());
  $('full').hidden=!document.fullscreenEnabled;
  speakers();
  draw=await renderer($('street'));
  $('loading').hidden=true;
  show('title');
  window.pfPad?.setup({
    menu:()=>screen==='title'?title:overlay.hidden?false:dialog,
    home:()=>screen==='title'?$('solo'):dialog.querySelector('.pink'),
    back,menuKeys:{start:'Escape'},
    keys:[{up:'KeyW',down:'KeyS',a:'Space',rt:'Space',start:'Escape'},
      {up:'ArrowUp',down:'ArrowDown',a:'Enter',rt:'Enter',start:'Escape'}]
  });
  if(query.has('test')) window.app={get game(){return g;},get screen(){return screen;},draw:()=>draw(g)};
  requestAnimationFrame(frame);
}
init().catch(error=>{
  console.error(error);
  $('loading').querySelector('span').textContent='Couldn’t load the street. Reload to try again.';
});
