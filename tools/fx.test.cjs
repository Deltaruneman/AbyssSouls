const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs'),vm=require('node:vm');
const RPG=require('../src/rpg_core.js'),Combat=require('../src/rpg_combat.js');
const source=fs.readFileSync(require.resolve('../src/script.js'),'utf8');

test('TIU pursuit FX survive a room exit and independently respect shake, flash and reduced motion',()=>{
  const classes=new Set(),status={};
  const ctx={S:{running:true,tiuOn:true,tiuChase:{active:true,rooms:0},paused:false},SETTINGS:{shake:true,flash:true},
    window:{TiuHunt:{escapeRooms:()=>2}},$:()=>status,
    reduce:false,battle:false,isBattleActive:()=>ctx.battle,reducedMotion:()=>ctx.reduce,
    shakeFxAllowed:()=>ctx.SETTINGS.shake&&!ctx.reduce,
    document:{body:{classList:{toggle(k,on){if(on)classes.add(k);else classes.delete(k);}}}}};
  vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('function syncTiuChaseFx('),source.indexOf('function tdLoop(')),ctx);
  const sync=()=>ctx.syncTiuChaseFx();sync();
  assert.deepEqual([...classes],['tiu-chase-active','tiu-chase-shake','tiu-chase-glitch']);
  assert.match(status.textContent,/2 lần/);
  ctx.S.tiuChase.rooms=1;sync();assert(classes.has('tiu-chase-active'));
  assert.match(status.textContent,/1 lần/);
  ctx.SETTINGS.shake=false;sync();assert(!classes.has('tiu-chase-shake'));assert(classes.has('tiu-chase-glitch'));
  ctx.SETTINGS.shake=true;ctx.SETTINGS.flash=false;sync();assert(classes.has('tiu-chase-shake'));assert(!classes.has('tiu-chase-glitch'));
  ctx.SETTINGS.flash=true;ctx.reduce=true;sync();assert.deepEqual([...classes],['tiu-chase-active']);
  ctx.reduce=false;ctx.S.paused=true;sync();assert.deepEqual([...classes],['tiu-chase-active']);
  ctx.S.paused=false;ctx.S.tiuChase.active=false;sync();assert.equal(classes.size,0);
  ctx.S.tiuChase.active=true;ctx.battle=true;sync();assert.equal(classes.size,0);
  ctx.battle=false;ctx.S.running=false;sync();assert.equal(classes.size,0);
  ctx.S=null;sync();assert.equal(classes.size,0);
});

test('burn and poison preserve their identity without changing damage calculations',()=>{
  RPG.init({playerName:'FX',playerClass:'assassin'});
  const B=Combat.create({allies:[RPG.player()],enemies:[RPG.get('WIBU')],rng:()=>.99});
  const u=B.playerUnit;u.st.burn={turns:3,dmg:2,fresh:false};u.st.poison={turns:3,dmg:3,stacks:2,fresh:false};
  Combat.beginRound(B);Combat.submit(B,u.uid,{type:'defend'});
  B.units.find(x=>x.side==='E').action={type:'defend'};Combat.runRound(B);
  const dots=B.log.filter(x=>x.type==='damage'&&x.dst===u.uid);
  assert.deepEqual(dots.map(x=>[x.element,x.dot,x.amount]),[['fire',true,2],['poison',true,6]]);
});

test('combat renderer selects burn/poison FX and forwards actual event to audio',()=>{
  const calls=[],sounds=[];
  const ctx={BATTLE:{disp:{target:100},sprites:{}},window:{CombatAudio:{play:ev=>sounds.push(ev)}},
    shakeFxAllowed:()=>false,playBattleVfx:(uid,key)=>calls.push([uid,key]),pkPop(){},renderBattle(){}};
  vm.createContext(ctx);
  vm.runInContext(source.slice(source.indexOf('function applyEventFx('),source.indexOf('/* ---- Menu phía dưới')),ctx);
  for(const element of ['fire','poison'])ctx.applyEventFx({type:'damage',dst:'target',amount:5,element,dot:true});
  assert.deepEqual(calls,[['target','status/burn'],['target','status/poison']]);
  assert.equal(sounds.length,2);assert.equal(ctx.BATTLE.disp.target,90);
});

test('damage numbers, HP and audio wait for projectile impact, and stale battles cannot apply delayed effects',()=>{
 let impact,done=0,sounds=0,renders=0;
 const ctx={BATTLE:{disp:{target:100},sprites:{}},window:{CombatAudio:{play:()=>sounds++},BattleFX:{travel:(ev,cb)=>{impact=cb;return true;},impact(){}}},
  shakeFxAllowed:()=>false,playBattleVfx(){},pkPop(){},renderBattle:()=>renders++};
 vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('function applyEventFx('),source.indexOf('/* ---- Menu phía dưới')),ctx);
 ctx.applyEventFx({type:'damage',dst:'target',amount:7,element:'fire'},()=>done++);
 assert.equal(ctx.BATTLE.disp.target,100);assert.equal(sounds,0);assert.equal(done,0);
 impact();assert.equal(ctx.BATTLE.disp.target,93);assert.equal(sounds,1);assert.equal(renders,1);assert.equal(done,1);
 ctx.applyEventFx({type:'damage',dst:'target',amount:5,element:'ice'},()=>done++);
 ctx.BATTLE={disp:{target:200},sprites:{}};impact();assert.equal(ctx.BATTLE.disp.target,200);assert.equal(done,1);
});

test('puzzle pressure independently respects shake, flash and reduced motion; cleanup cancels timers',()=>{
  for(const [shake,flash,reduced] of [[false,false,false],[false,true,false],[true,false,false],[true,true,true],[true,true,false]]) {
    const timers=new Map(),nodes=new Map();let next=0;
    function node(){const classes=new Set();return {id:'',classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)},closest:()=>true,appendChild(n){nodes.set(n.id,n);}};}
    const box=node();nodes.set('mgBox',box);nodes.set('mgModal',node());
    const ctx={SETTINGS:{shake,flash},S:{night:1},TIU_JUMPSCARE_SFX:'',window:{matchMedia:()=>({matches:reduced})},
      document:{getElementById:id=>nodes.get(id),createElement:node},rand:a=>a,
      setTimeout:fn=>{const id=++next;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id)};
    vm.createContext(ctx);
    vm.runInContext(source.slice(source.indexOf('function reducedMotion()'),source.indexOf('if(window.CombatAudio)')),ctx);
    vm.runInContext(source.slice(source.indexOf('let mgPressureHandle = null;'),source.indexOf('function startMinigame(room)')),ctx);
    ctx.startMinigamePressureFx(box);const [id,fire]=[...timers][0];timers.delete(id);fire();
    assert.equal(box.classList.contains('pressureGlitch'),shake&&!reduced);
    assert.equal(!!nodes.get('mgStaticOverlay')?.classList.contains('show'),flash&&!reduced);
    ctx.stopMinigamePressureFx();assert.equal(timers.size,0);
    assert.equal(box.classList.contains('pressureGlitch'),false);
    assert(!nodes.get('mgStaticOverlay')?.classList.contains('show'));
  }
});

function audioHarness({unavailable=false,suspended=false}={}) {
  const contexts=[],listeners={},notes=[];let volume=1;
  class Context {
    constructor(){this.state=suspended?'suspended':'running';this.currentTime=0;this.sampleRate=48000;this.destination={};this.resumes=0;contexts.push(this);}
    createGain(){const values=[];return {values,gain:{setValueAtTime:v=>values.push(v),linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}};}
    createBuffer(){return {getChannelData:()=>new Float32Array(9600)};}
    createOscillator(){return this.makeSource();}
    createBufferSource(){return this.makeSource();}
    makeSource(){const note={frequency:{setValueAtTime(v){note.hz=v;},exponentialRampToValueAtTime(){}},connect(){},disconnect(){},start(t){note.startAt=t;},stop(t){note.stopAt=t;if(t==null)note.onended?.();}};notes.push(note);return note;}
    resume(){this.resumes++;return Promise.resolve();}
  }
  const root={document:{addEventListener:(name,fn)=>listeners[name]=fn},...(unavailable?{}:{AudioContext:Context})};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/combat_audio.js'),'utf8'),{window:root});
  root.CombatAudio.init(()=>volume);
  return {audio:root.CombatAudio,contexts,notes,listeners,setVolume:v=>volume=v};
}

test('combat audio unlocks lazily and produces distinct bounded hit/critical/block/heal cues',()=>{
  const h=audioHarness();assert.equal(h.contexts.length,0);
  h.listeners.pointerdown();assert.equal(h.contexts.length,1);
  const signatures=[];
  for(const event of [{type:'damage',amount:5},{type:'damage',amount:5,critical:true},{type:'parry'},{type:'heal',amount:5}]) {
    h.contexts[0].currentTime+=1;const before=h.notes.length;h.audio.play(event);
    const notes=h.notes.slice(before);assert(notes.length>0);
    assert(notes.every(n=>n.stopAt-n.startAt<=.21));
    signatures.push(notes.map(n=>n.hz||'noise').join(','));
  }
  assert.equal(new Set(signatures).size,4);
  const count=h.notes.length;h.audio.play({type:'heal',amount:5});assert.equal(h.notes.length,count,'Duplicate cues should be throttled');
  h.audio.play({type:'heal',amount:0});assert.equal(h.notes.length,count);
  h.setVolume(0);h.audio.sync();h.contexts[0].currentTime++;
  h.audio.play({type:'damage',amount:10});assert.equal(h.notes.length,count,'Mute should schedule no cues');
  h.setVolume(.5);h.audio.play({type:'damage',amount:10});assert(h.notes.length>count);
});

test('combat audio handles missing/suspended audio and limits overlapping voices',()=>{
  const missing=audioHarness({unavailable:true});assert.doesNotThrow(()=>missing.audio.play({type:'parry'}));
  const suspended=audioHarness({suspended:true});suspended.audio.play({type:'parry'});
  assert(suspended.contexts[0].resumes>0);assert.equal(suspended.notes.length,0,'Do not queue stale cues while suspended');
  const h=audioHarness();h.listeners.keydown();
  for(let i=0;i<10;i++){h.contexts[0].currentTime+=.05;h.audio.play({type:'damage',amount:1});}
  assert.equal(h.notes.filter(n=>n.stopAt!==undefined).length,12,'Only six two-note voices may remain active');
});
