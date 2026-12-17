/* One bounded animation clock for cast, travel and impact. Combat rules stay in RPGCombat. */
(function(root){
'use strict';
const COLORS={slash:'#f1d19a',fire:'#ff9957',ice:'#a1e2ff',thunder:'#d7bbff',poison:'#b0df77',void:'#b299f4',wind:'#a1dfca',heal:'#91e2bf',shield:'#9ecbf1',physical:'#e5c291'};
// Each sheet has four skills in unlock order, the Ultimate and a hollow casting seal.
const SHEETS={
 fighter:{guard:'shield',counter:'shield',lastStand:'heal',bulwark:'shield',lastStopper:'physical'},
 assassin:{nimble:'slash',finisher:'slash',instinct:'void',shadowStep:'slash',perfectKill:'slash'},
 mage:{fireball:'fire',iceWall:'ice',windSpirit:'wind',meteor:'fire',thunder:'thunder'},
 healer:{poison:'poison',blessing:'heal',toxicBlast:'poison',plague:'poison',bitterMedicine:'poison'},
 summoner:{summonSword:'void',summonGuard:'void',fusion:'void',legion:'void',voidSummon:'void'}
};
const sprites=new Map();
for(const [id,skills] of Object.entries(SHEETS)){
 Object.entries(skills).forEach(([skill,element],cell)=>sprites.set(skill,{id,cell,element}));
}
// The TIU still casts Mana Transfer using the same spiral as the pact transformation.
sprites.set('manaTransfer',sprites.get('fusion'));
let hooks=null,raf=0,layer=null,owner=null,created=0;
const entries=new Set(),images=new Map(),casts=new Map(),links=new Map();
let observer=null;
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
 if(observer)observer.disconnect();observer=null;
 if(layer)layer.parentNode?.removeEventListener('scroll',positionLinks,true);
 links.clear();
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
function positionLinks(){
 for(const [uid,{node,master}] of links){
  const a=anchor(master),b=anchor(uid);
  if(!a||!b){node.hidden=true;continue;}
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
  const bounds=a.card.parentElement.getBoundingClientRect();
  node.hidden=[a,b].some(p=>{
   const r=p.card.querySelector('.dcArt').getBoundingClientRect();
   return r.right<bounds.left||r.left>bounds.right||r.top>bounds.bottom||r.bottom<bounds.top;
  });
  // On phones the familiar sits below the owner's stats. Keep the link off the bars.
  const start=dy>Math.abs(dx)?(a.card.getBoundingClientRect().bottom-a.field.getBoundingClientRect().top-a.y)*d/dy:a.width*.36;
  node.style.left=a.x+dx*start/d+'px';node.style.top=a.y+dy*start/d+'px';
  node.style.width=Math.max(0,d-start-b.width*.36)+'px';
  node.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
 }
}
function syncPacts(units){
 if(!hooks)return;
 const pets=units.filter(s=>s.pact&&s.alive);
 if(!pets.length&&!links.size)return;
 const target=host();if(!target)return;
 for(const [uid,link] of links)if(!pets.some(s=>s.uid===uid)){
  link.node.remove();links.delete(uid);
 }
 for(const pet of pets){
  if(links.has(pet.uid))continue;
  const node=document.createElement('div');node.className='pkPactLink';
  target.appendChild(node);links.set(pet.uid,{node,master:pet.owner.uid});
  if(!observer&&root.ResizeObserver){
   observer=new root.ResizeObserver(positionLinks);observer.observe(target);
   target.parentNode.addEventListener('scroll',positionLinks,true);
  }
 }
 positionLinks();
}
function pactBurst(uid,type,kind,awakened=false){
 const a=anchor(uid);if(!a||reduced()||!hooks.flash())return;
 const veil=type==='veil',shards=type==='break',fusion=type==='fusion',blades=type==='blades';
 const size=Math.min(220,a.width*1.45);
 const n=nodeAt(uid,'pkPactBurst',size,COLORS.void,a);
 n.dataset.fx='pact-'+type;
 if(veil){
  n.classList.add('pkVoidVeil');
  spawn(n,motionTime(760),p=>{n.style.opacity=String(.32*Math.sin(Math.PI*p));});
  return;
 }
 const parts=Array.from({length:shards?14:fusion?2:blades?7:5},(_,i)=>{
  const part=document.createElement('i');
  if(shards)part.className='pkShard';
  else{
   const id=fusion?(i?'sword':'guard'):kind;
   const src=root.GameAssets.path('summon',(awakened?'void-':'')+id);
   part.style.backgroundImage='url("'+src+'")';
   part.style.width=(fusion?70:blades?42:32)+'%';
  }
  n.appendChild(part);return part;
 });
 spawn(n,motionTime(shards?550:700),p=>{
  n.style.opacity=String(Math.min(1,p*10,(1-p)*4));
  parts.forEach((part,i)=>{
   const angle=2*Math.PI*i/parts.length-Math.PI/2;
   const r=size*(shards?p*(.35+(i%3)*.13):fusion?.6*(1-p):blades?.68-.54*p:.55);
   const x=fusion?(i?1:-1)*r:Math.cos(angle)*r;
   const y=shards?Math.sin(angle)*r+size*p*(p-.6):fusion?0:Math.sin(angle)*r;
   const rotation=blades?angle+Math.PI/2:0;
   part.style.transform='translate(-50%,-50%) translate('+Math.round(x)+'px,'+Math.round(y)+'px) rotate('+rotation+'rad)';
  });
 },{delay:blades?0:motionTime(80)});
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
function nodeAt(uid,cls,size,color,a=anchor(uid)){
 if(!a)return null;
 const n=document.createElement('div');n.className=cls;
 n.style.left=a.x-size/2+'px';n.style.top=a.y-size/2+'px';n.style.width=size+'px';n.style.height=size+'px';n.style.setProperty('--fx-color',color||COLORS.void);
 return n;
}
function load(key,path=hooks.root+key+'.png'){
 if(images.has(key))return images.get(key);
 const state={image:new Image(),ready:false,error:false};images.set(key,state);
 state.image.onload=()=>{state.ready=true;};state.image.onerror=()=>{state.error=true;};state.image.src=path;return state;
}
function sheet(id){return load('classes/'+id,'assets/vfx/classes/'+id+'.png');}
function skillColor(skill,element){
 const id=sprites.get(skill)?.id;
 if(id==='fighter')return '#ffca64';
 if(id==='assassin')return '#ff697d';
 return COLORS[element]||COLORS.physical;
}
function classFx(uid,skill,phase='impact',flip=false){
 const sprite=sprites.get(skill);
 if(!hooks||!sprite)return false;
 const atlas=sheet(sprite.id);if(!atlas.ready)return false;
 const a=anchor(uid);if(!a)return false;
 const seal=phase==='seal',ult=sprite.cell===4,cell=seal?5:sprite.cell;
 const scale=seal?(ult?1.4:1.26):phase==='cast'?(ult?1.04:.92):(ult?1.34:1.16);
 const size=Math.round(Math.max(62,Math.min(300,a.width*scale,a.height*scale)));
 const color=skillColor(skill,sprite.element);
 const n=nodeAt(uid,seal?'pkFxAccent pkClassSeal':'pkClassFx',size,color,a);
 n.dataset.fx=seal?'seal-'+sprite.id:'skill-'+skill;
 n.style.backgroundImage='url("'+atlas.image.src+'")';
 n.style.backgroundPosition=(cell%3*50)+'% '+(cell>=3?100:0)+'%';
 const quiet=reduced()||!hooks.flash();
 const life=quiet?220:motionTime(ult?940:650);
 const strike=phase==='impact';
 const drop=strike&&(skill==='lastStopper'||skill==='thunder');
 const cut=!seal&&['finisher','shadowStep','counter'].includes(skill);
 const rise=!seal&&['iceWall','bulwark','summonSword','summonGuard','legion','blessing','lastStand','fusion','windSpirit'].includes(skill);
 const facing=flip?-1:1;
 let lastFrame=-1;
 return !!spawn(n,life,(p,t,still)=>{
  if(quiet||still){n.style.opacity=seal?'.48':'.8';n.style.transform='none';n.style.clipPath='none';n.style.setProperty('--sparks','none');return;}
  n.style.opacity=String(Math.min(1,p*10,(1-p)*3)*(seal ? .82 : 1));
  // Stepped motion keeps pixel edges aligned. Reveal the strike from its leading edge.
  const q=Math.floor(p*16)/16,enter=Math.min(1,q*4),leave=Math.max(0,(q-.62)/.38);
  if(lastFrame===q)return;
  lastFrame=q;
  const inset=Math.round((1-enter)*100)+'%';
  if(drop)n.style.clipPath='inset(0 0 '+inset+' 0)';
  if(rise)n.style.clipPath='inset('+inset+' 0 0 0)';
  if(cut)n.style.clipPath='inset(0 '+inset+' 0 0)';
  const zoom=seal ? .8+.2*enter+.06*leave : skill==='perfectKill'?1.3-.3*enter:1;
  const dy=rise?-Math.round(q*size*.11):drop?-Math.round((1-enter)*size*.24):0;
  const dx=strike&&skill==='meteor'?Math.round((1-enter)*size*.35):0;
  n.style.transform='translate('+dx+'px,'+(dy-dx)+'px) scale('+(facing*zoom)+','+zoom+')';
  if(ult&&(seal||strike)){
   // One pseudo-element for all eight sparks. Pull inward on cast, scatter on impact.
   const radius=size*(seal ? .59-.3*q : .12+.37*(1-(1-q)**3));
   const sparks=Array.from({length:8},(_,i)=>{
    const theta=i*Math.PI/4+q*.6;
    const x=Math.round(Math.cos(theta)*radius);
    const y=Math.round(Math.sin(theta)*radius+(seal?0:size*.16*q*q));
    return x+'px '+y+'px '+(i%2?color:'#fff3c8');
   });
   n.style.setProperty('--sparks',sparks.join(','));
  }
 },{delay:phase==='cast'&&!quiet?motionTime(60):0});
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
 const element=sprites.get(ev.skill)?.element||ev.element||'physical';
 const data={element,skill:ev.skill,form:ev.form,ultimate:!!ev.ultimate,name:info.name||'',style:info.style||null,targets:info.targets||[]};casts.set(ev.src,data);
 const first=data.targets[0],a=anchor(ev.src),t=first&&anchor(first);
 if(a&&t){const dx=t.x-a.x,dy=t.y-a.y,len=Math.hypot(dx,dy)||1;a.card.style.setProperty('--strike-x',dx/len*25+'px');a.card.style.setProperty('--strike-y',dy/len*25+'px');}
 const color=skillColor(ev.skill,element);
 const custom=ev.type==='cast'&&classFx(ev.src,ev.skill,'seal');
 if(custom){
  if(!ev.failed)classFx(ev.src,ev.skill,'cast');
 }else accent(ev.src,element==='shield'?'shield':'charge',color,{scale:ev.ultimate?1.55:1.12,life:ev.ultimate?780:460});
 if(ev.type==='cast'&&!custom){
  const key={shield:'magic/shield',heal:'magic/heal_side',wind:'nature/leaves_side',void:'nature/portal',fire:'nature/fire_side',ice:'magic/ice_hit_side',thunder:'magic/lightning_side',poison:'status/poison'}[element]||'magic/magic_burst';
  play(ev.src,key,{scale:ev.ultimate?1.6:1.1,color});
 }
 if(ev.ultimate&&a){
  const n=document.createElement('div');n.className='pkFxCastTitle';n.dataset.fx='ultimate-title';n.textContent='ULT · '+(data.name||'ULTIMATE');
  n.style.left=Math.max(8,Math.min(a.fieldWidth-288,a.x-140))+'px';n.style.top=Math.max(52,a.top-60)+'px';n.style.setProperty('--fx-color',color);
  spawn(n,motionTime(1000),(p)=>{n.style.opacity=reduced()?'1':String(p>.8?(1-p)/.2:1);});
 }
}
function travel(ev,done){
 if(!hooks||ev.dot||!ev.src||!ev.dst||reduced())return false;
 const from=anchor(ev.src),to=anchor(ev.dst);if(!from||!to||ev.src===ev.dst)return false;
 const data=casts.get(ev.src)||{},element=ev.element||data.element||'physical',color=skillColor(ev.skill,element);
 const origin=ev.skill==='meteor'?{x:to.x+70,y:Math.max(65,to.y-180)}:from;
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
function impact(ev,flip=false){
 const data=casts.get(ev.src)||{},element=ev.element||data.element||'physical',color=COLORS[element]||COLORS.physical;
 if(ev.skill==='voidSummon'&&data.form==='sword')pactBurst(ev.dst,'blades','sword',true);
 if(ev.skill==='voidSlash'||ev.skill==='voidSummon'&&data.form==='swordsman'){
  classFx(ev.dst,'voidSummon');
  play(ev.dst,'combat/slash_x',{scale:1.55});
  return true;
 }
 if(!ev.dot&&classFx(ev.dst,ev.skill,'impact',flip)){
  if(ev.ultimate)play(ev.dst,ev.skill==='thunder'?'magic/lightning_top':ev.skill==='lastStopper'?'combat/ground_slam_side':'magic/magic_burst',{scale:1.55,delay:motionTime(140)});
  return true;
 }
 accent(ev.dst,element==='ice'?'frost':ev.critical?'critical':'impact',color,{scale:ev.ultimate?1.6:1.1,life:ev.ultimate?650:420});
 if(ev.dot)return;
 if(data.style==='heavy'||data.skill==='meteor'||data.skill==='lastStopper')play(ev.dst,'combat/ground_slam_side',{scale:ev.ultimate?1.8:1.4});
 if(element==='thunder')play(ev.dst,'magic/lightning_top',{scale:ev.ultimate?1.7:1.25});
 if(element==='void')play(ev.dst,'nature/portal',{scale:ev.ultimate?1.5:1.12});
}
function init(config){clear();hooks=config;images.clear();}
function preload(){
 if(!hooks)return;
 Object.keys(SHEETS).forEach(sheet);
 Object.keys(hooks.catalog).forEach(key=>load(key));
}
function stats(){return {active:entries.size,clock:!!raf,created,assets:Object.fromEntries(Array.from(images,([key,s])=>[key,{ready:s.ready,error:s.error}]))};}
root.BattleFX={init,preload,play,accent,cast,travel,impact,classFx,syncPacts,pactBurst,clear,stats};
})(typeof window!=='undefined'?window:globalThis);
