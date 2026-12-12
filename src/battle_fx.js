/* One bounded animation clock for cast, travel and impact. Combat rules stay in RPGCombat. */
(function(root){
'use strict';
const COLORS={slash:'#f1d19a',fire:'#ff9957',ice:'#a1e2ff',thunder:'#d7bbff',poison:'#b0df77',void:'#b299f4',wind:'#a1dfca',heal:'#91e2bf',shield:'#9ecbf1',physical:'#e5c291'};
const SKILLS={guard:'shield',counter:'shield',bulwark:'shield',lastStand:'heal',nimble:'slash',instinct:'void',finisher:'slash',shadowStep:'slash',perfectKill:'slash',fireball:'fire',iceWall:'ice',windSpirit:'wind',meteor:'fire',thunder:'thunder',poison:'poison',plague:'poison',toxicBlast:'poison',bitterMedicine:'poison',blessing:'heal',manaTransfer:'heal',summonSword:'void',summonGuard:'void',voidSummon:'void',legion:'void',lastStopper:'physical'};
let hooks=null,raf=0,layer=null,owner=null,created=0;
const entries=new Set(),images=new Map(),casts=new Map();
function battle(){return hooks&&hooks.getBattle();}
function reduced(){return !!(hooks&&hooks.reducedMotion());}
function motionTime(ms){return ms*(battle()&&battle().fast ? .72 : 1);}
function anchor(uid){
 const bt=battle(),card=bt&&bt.sprites[uid];if(!card||!card.isConnected)return null;
 const field=hooks.getField();if(!field)return null;
 const fr=field.getBoundingClientRect(),r=(card.querySelector('.dcArt')||card).getBoundingClientRect();
 return {x:r.left-fr.left+r.width/2,y:r.top-fr.top+r.height/2,top:card.getBoundingClientRect().top-fr.top,width:r.width,height:r.height,fieldWidth:fr.width,card,field};
}
function remove(entry,complete){
 if(!entries.delete(entry))return;
 entry.node.remove();
 if(complete&&entry.done&&battle()===entry.owner&&!entry.owner.closed)entry.done();
}
function clear(){
 if(raf)root.cancelAnimationFrame(raf);raf=0;
 for(const e of entries)e.node.remove();entries.clear();casts.clear();
 if(layer)layer.remove();layer=null;owner=null;
}
function host(){
 const bt=battle(),field=hooks&&hooks.getField();if(!bt||bt.closed||!field)return null;
 if(owner!==bt){clear();owner=bt;}
 if(!layer||!layer.isConnected){layer=document.createElement('div');layer.id='battleFxLayer';layer.setAttribute('aria-hidden','true');field.appendChild(layer);}
 return layer;
}
function tick(now){
 raf=0;
 for(const e of Array.from(entries)){
  if(battle()!==e.owner||e.owner.closed||!e.node.isConnected){remove(e,false);continue;}
  const elapsed=now-e.start;if(elapsed<e.delay)continue;
  const p=Math.min(1,(elapsed-e.delay)/e.life);
  e.node.style.visibility='visible';
  e.draw(p,now-e.start-e.delay,reduced());
  if(p>=1||reduced()&&e.travel)remove(e,true);
 }
 if(entries.size&&!raf)raf=root.requestAnimationFrame(tick);
}
function spawn(node,life,draw,opts={}){
 const target=host();if(!target)return null;
 if(entries.size>=24){const old=Array.from(entries).find(e=>!e.done);if(old)remove(old,false);else return null;}
 node.style.visibility=opts.delay?'hidden':'visible';target.appendChild(node);
 const entry={node,life:Math.max(1,life),draw,start:performance.now(),delay:opts.delay||0,owner:battle(),done:opts.done,travel:!!opts.travel};
 entries.add(entry);created++;
 if(!raf)raf=root.requestAnimationFrame(tick);return entry;
}
function nodeAt(uid,cls,size,color){
 const a=anchor(uid);if(!a)return null;
 const n=document.createElement('div');n.className=cls;
 n.style.left=a.x-size/2+'px';n.style.top=a.y-size/2+'px';n.style.width=size+'px';n.style.height=size+'px';n.style.setProperty('--fx-color',color||COLORS.void);
 return n;
}
function load(key){
 if(images.has(key))return images.get(key);
 const state={image:new Image(),ready:false,error:false};images.set(key,state);
 state.image.onload=()=>{state.ready=true;};state.image.onerror=()=>{state.error=true;};state.image.src=hooks.root+key+'.png';return state;
}
function play(uid,key,opts={}){
 if(!hooks||!hooks.catalog[key])return false;
 const a=anchor(uid);if(!a)return false;
 const image=load(key),meta=hooks.catalog[key];if(!image.ready)return false;
 const size=opts.size||Math.max(78,Math.min(340,a.width*(opts.scale||1.4),a.height*1.6));
 const n=nodeAt(uid,'pkVfx pkFxSprite',size,opts.color);if(!n)return false;
 n.dataset.fx=key;n.style.backgroundImage='url("'+image.image.src+'")';n.style.backgroundSize=meta.frames*100+'% 100%';
 if(opts.flip)n.style.transform='scaleX(-1)';
 const isReduced=reduced(),loops=Math.max(1,Math.min(3,opts.loops||1));
 const life=isReduced?220:motionTime(1000*meta.frames/meta.fps*loops);
 return !!spawn(n,life,(p,t,staticFrame)=>{
  const frame=staticFrame?Math.floor(meta.frames*.4):Math.floor(p*loops*meta.frames)%meta.frames;
  n.style.backgroundPosition=(meta.frames>1?frame/(meta.frames-1)*100:0)+'% 0';
  n.style.opacity=staticFrame?'.65':String(p>.82?(1-p)/.18:1);
 },{delay:opts.delay||0});
}
function accent(uid,type,color,opts={}){
 if(!hooks)return;
 // These are local rings and trails; never a full-screen flash.
 const a=anchor(uid);if(!a)return;
 const size=Math.min(320,Math.max(74,a.width*(opts.scale||1.15))),n=nodeAt(uid,'pkFxAccent pkFx-'+type,size,color);if(!n)return;
 n.dataset.fx=type;
 const soft=reduced()||!hooks.flash();n.classList.toggle('fx-soft',soft);
 spawn(n,soft?220:motionTime(opts.life||520),(p,t,quiet)=>{
  if(quiet||soft){n.style.opacity='.5';n.style.transform='none';return;}
  const scale=type==='charge'?.75+p*.3:type==='shield'?1:.5+p*.85;
  n.style.transform='scale('+scale+') rotate('+(type==='charge'?p*70:0)+'deg)';n.style.opacity=String(Math.sin(Math.PI*p)*.8);
 },{delay:opts.delay||0});
}
function cast(ev,info={}){
 const bt=battle();if(!bt||!host())return;
 const element=SKILLS[ev.skill]||ev.element||'physical';
 const data={element,skill:ev.skill,ultimate:!!ev.ultimate,name:info.name||'',style:info.style||null,targets:info.targets||[]};casts.set(ev.src,data);
 const first=data.targets[0],a=anchor(ev.src),t=first&&anchor(first);
 if(a&&t){const dx=t.x-a.x,dy=t.y-a.y,len=Math.hypot(dx,dy)||1;a.card.style.setProperty('--strike-x',dx/len*25+'px');a.card.style.setProperty('--strike-y',dy/len*25+'px');}
 const color=COLORS[element]||COLORS.physical;
 accent(ev.src,element==='shield'?'shield':'charge',color,{scale:ev.ultimate?1.55:1.12,life:ev.ultimate?780:460});
 if(ev.type==='cast'){
  const key={shield:'magic/shield',heal:'magic/heal_side',wind:'nature/leaves_side',void:'nature/portal',fire:'nature/fire_side',ice:'magic/ice_hit_side',thunder:'magic/lightning_side',poison:'status/poison'}[element]||'magic/magic_burst';
  play(ev.src,key,{scale:ev.ultimate?1.6:1.1,color});
 }
 if(ev.ultimate&&a){
  const n=document.createElement('div');n.className='pkFxCastTitle';n.dataset.fx='ultimate-title';n.textContent='ULT · '+(data.name||'ULTIMATE');
  n.style.left=Math.max(8,Math.min(a.fieldWidth-288,a.x-140))+'px';n.style.top=Math.max(52,a.top-36)+'px';n.style.setProperty('--fx-color',color);
  spawn(n,motionTime(1000),(p)=>{n.style.opacity=reduced()?'1':String(p>.8?(1-p)/.2:1);});
 }
}
function travel(ev,done){
 if(!hooks||ev.dot||!ev.src||!ev.dst||reduced())return false;
 const from=anchor(ev.src),to=anchor(ev.dst);if(!from||!to||ev.src===ev.dst)return false;
 const data=casts.get(ev.src)||{},element=ev.element||data.element||'physical',color=COLORS[element]||COLORS.physical;
 const origin=data.skill==='meteor'?{x:to.x-70,y:Math.max(65,to.y-180)}:from;
 const dx=to.x-origin.x,dy=to.y-origin.y,distance=Math.hypot(dx,dy);if(distance<10)return false;
 const fire=element==='fire'?load('magic/fireball'):null;
 const slash=element==='slash'||element==='physical',size=fire&&fire.ready?Math.max(44,Math.min(76,from.width*.5)):slash?14:element==='thunder'?10:26;
 const n=document.createElement('div');n.className='pkFxProjectile '+(slash?'fx-slash':element==='thunder'?'fx-lightning':'fx-orb');
 n.classList.toggle('fx-soft',!hooks.flash());
 n.classList.add('fx-'+element);if(data.style==='heavy')n.classList.add('fx-heavy');
 if(fire&&fire.ready){n.classList.add('fx-sheet');n.style.backgroundImage='url("'+fire.image.src+'")';n.style.backgroundSize='1200% 100%';}
 n.dataset.fx='projectile-'+element;n.style.width=size+'px';n.style.height=size+'px';n.style.setProperty('--fx-color',color);
 const theta=Math.atan2(dy,dx)*180/Math.PI;
 const life=motionTime(element==='thunder'?130:slash?170:280);
 return !!spawn(n,life,(p,t,quiet)=>{
  const q=quiet?1:1-Math.pow(1-p,1.4),arc=slash?0:Math.sin(Math.PI*q)*Math.min(44,distance*.06);
  n.style.left=origin.x+dx*q-size/2+'px';n.style.top=origin.y+dy*q-size/2-arc+'px';
  if(fire&&fire.ready)n.style.backgroundPosition=(Math.floor(p*18)%12)/11*100+'% 0';
  n.style.transform='rotate('+theta+'deg)';n.style.opacity='1';
 },{done,travel:true});
}
function impact(ev){
 const data=casts.get(ev.src)||{},element=ev.element||data.element||'physical',color=COLORS[element]||COLORS.physical;
 accent(ev.dst,element==='ice'?'frost':ev.critical?'critical':'impact',color,{scale:ev.ultimate?1.6:1.1,life:ev.ultimate?650:420});
 if(ev.dot)return;
 if(data.style==='heavy'||data.skill==='meteor'||data.skill==='lastStopper')play(ev.dst,'combat/ground_slam_side',{scale:ev.ultimate?1.8:1.4});
 if(element==='thunder')play(ev.dst,'magic/lightning_top',{scale:ev.ultimate?1.7:1.25});
 if(element==='void')play(ev.dst,'nature/portal',{scale:ev.ultimate?1.5:1.12});
}
function init(config){clear();hooks=config;images.clear();}
function preload(){if(hooks)Object.keys(hooks.catalog).forEach(load);}
function stats(){return {active:entries.size,clock:!!raf,created,assets:Object.fromEntries(Array.from(images,([key,s])=>[key,{ready:s.ready,error:s.error}]))};}
root.BattleFX={init,preload,play,accent,cast,travel,impact,clear,stats};
})(typeof window!=='undefined'?window:globalThis);
