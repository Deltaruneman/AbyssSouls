const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const RPG=require('../src/rpg_core.js'),Combat=require('../src/rpg_combat.js'),NPC=require('../src/npc_world.js'),Hunt=require('../src/tiu_hunt.js'),Actors=require('../src/world_actors.js'),Saves=require('../src/save_store.js');
const ctx={window:{}};vm.runInNewContext(fs.readFileSync(require.resolve('../src/map.js'),'utf8'),ctx);
const maps=ctx.window.TD_MAPS,source=fs.readFileSync(require.resolve('../src/script.js'),'utf8');
const rooms=vm.runInNewContext(source.slice(source.indexOf('const ROOM_DEF ='),source.indexOf('const ROOM_KEYS'))+';ROOM_DEF');
const clone=x=>JSON.parse(JSON.stringify(x)),ids=['WIBU','LINH','TRONG','TOBY'];
function fixture(night=1){
 RPG.init({playerClass:'fighter',rng:()=>.5});
 const s={chapter:1,night,gameMinutes:20,playerRoom:'C',tdX:10.5,tdY:4.5,monsterRoom:'E',tiuOn:false,invulnUntil:0,
  npcRoom:Object.fromEntries(ids.map(id=>[id,'A'])),worldActors:Object.fromEntries(ids.map((id,i)=>[id,{room:'A',x:2.5+i,y:4.5}])),
  activeEvents:{},scavenge:{},log:[],talked:{},duelDone:{},scouted:{},traps:{},npcDebuff:{}};
 const world=NPC.create({RPG,Combat,maps,rooms,rng:()=>.7});world.ensure(s);
 return {s,world};
}
const save=s=>({v:2,savedAt:100,state:clone(s),rpg:RPG.serialize()});
test('TIU respawns after one full hour beyond settlement and never spawns in the player room or safe rooms',()=>{
 for(const battleMinutes of [0,60]){
  const {s}=fixture();s.tiuOn=true;s.nightTotalMin=450;
  s.tiuChase={active:true,rooms:1,cooldownUntil:0};s.worldActors.TIU={room:'E',x:4,y:5};
  Hunt.ensure(s).failedPlan='guard';
  assert(Hunt.vanish(s,battleMinutes));s.gameMinutes+=battleMinutes;
  assert(!Hunt.vanish(s));assert(!s.tiuChase.active&&!s.tiuOn&&!s.worldActors.TIU);
  assert.equal(s.tiuHunt.failedPlan,'guard');assert.equal(s.tiuRespawnAt-s.gameMinutes,60);
  const data=save(s);assert(Saves.valid(data));const state=data.state;
  state.gameMinutes+=59.99;assert(!Hunt.respawn(state,rooms,()=>false));
  state.gameMinutes=s.tiuRespawnAt;
  assert(Hunt.respawn(state,rooms,r=>r!=='E'&&r!==state.playerRoom));
  assert.equal(state.monsterRoom,'E');assert(state.tiuOn);assert.equal(state.tiuRespawnAt,undefined);
  assert(!Hunt.respawn(state,rooms,()=>false));assert(Saves.valid(data));
  for(const bad of [NaN,Infinity,-1,s.gameMinutes+61]){const d=save(s);d.state.tiuRespawnAt=bad;assert(!Saves.valid(d));}
 }
});
test('Wibu prioritizes La Peace, walks to loot and transfers it once without extra rewards',()=>{
 const {s,world}=fixture(),f=RPG.get('WIBU');s.scavenge={A:'water',E:'lapeace:spellBreaker'};
 const task=world.choosePlan(s,f);assert.equal(task.kind,'loot');assert.equal(task.room,'E');
 s.npcWorld.tasks.WIBU=task;const before=f.drl;world.advance(s,1,{skipIds:['LINH','TRONG','TOBY']});assert(s.scavenge.E);
 const g=world.goal(s,'WIBU');s.npcRoom.WIBU='E';Object.assign(s.worldActors.WIBU,g);
 world.advance(s,1,{skipIds:['LINH','TRONG','TOBY']});
 assert(!s.scavenge.E);assert(f.pieces.includes('spellBreaker'));assert.equal(f.drl,before);
 const itemState=RPG.serialize();world.advance(s,1,{skipIds:ids});assert.deepEqual(RPG.serialize(),itemState);
 assert(Saves.valid(save(s)));
});
test('Linh physically brings one owned healing item to a trusted injured player',()=>{
 const {s,world}=fixture(),f=RPG.get('LINH'),p=RPG.player();f.trust=1;p.hp=30;
 const t=world.choosePlan(s,f);assert.equal(t.kind,'aid');assert.equal(t.target,'PLAYER');
 s.npcWorld.tasks.LINH=t;world.advance(s,1,{skipIds:['WIBU','TRONG','TOBY']});assert.equal(p.hp,30);
 s.npcRoom.LINH=s.playerRoom;Object.assign(s.worldActors.LINH,world.goal(s,'LINH'));
 const healed=30+Math.round(p.maxHp*.30);
 world.advance(s,1,{skipIds:['WIBU','TRONG','TOBY']});assert.equal(p.hp,healed);assert.equal(RPG.countItem(f,'bimbim'),0);
 world.advance(s,1,{skipIds:ids});assert.equal(p.hp,healed);assert(Saves.valid(save(s)));
});
test('memories persist and cooperation changes Wibu caution and Linh support priority',()=>{
 const {s,world}=fixture();s.playerRoom='A';s.scavenge.A='water';
 world.remember('WIBU','attacked');assert.equal(world.choosePlan(s,RPG.get('WIBU')).kind,'retreat');
 world.remember('WIBU','helped');assert.equal(world.choosePlan(s,RPG.get('WIBU')).kind,'loot');
 RPG.player().hp=30;world.remember('LINH','helped');
 assert.equal(world.choosePlan(s,RPG.get('LINH')).target,'PLAYER');
 const data=save(s);assert(Saves.valid(data));RPG.load(data.rpg);
 assert.equal(RPG.get('WIBU').npcMemory.attacked,1);assert.equal(RPG.get('LINH').npcMemory.helped,1);
});
test('Trong seeks a stronger opponent while Toby seeks a weak one and respects trust',()=>{
 const {s,world}=fixture();RPG.forceLevel(RPG.get('LINH'),4);
 assert.equal(world.choosePlan(s,RPG.get('TRONG')).target,'LINH');
 RPG.get('WIBU').hp=10;
 assert.equal(world.choosePlan(s,RPG.get('TOBY')).target,'WIBU');
 RPG.get('TRONG').hp=10;assert.equal(world.choosePlan(s,RPG.get('TRONG')).kind,'retreat');
 s.playerRoom='A';RPG.player().hp=30;RPG.get('TOBY').trust=0;
 assert.equal(world.choosePlan(s,RPG.get('TOBY')).kind,'stalk');
  RPG.get('TOBY').trust=1;RPG.player().quests={TOBY:{step:0}};
  assert.notEqual(world.choosePlan(s,RPG.get('TOBY'))?.kind,'stalk');
  world.remember('TOBY','attacked');
  assert.equal(world.choosePlan(s,RPG.get('TOBY')).kind,'stalk');
 RPG.get('TOBY').trust=2;assert.notEqual(world.choosePlan(s,RPG.get('TOBY'))?.kind,'stalk');
});
test('friendly personalities share incident rewards without creating more DRL or EXP',()=>{
 const {s,world}=fixture(),p=world.eventGoal('A');s.activeEvents.A={start:0,deadline:100};
 for(const id of ['WIBU','LINH']){Object.assign(s.worldActors[id],p);s.npcWorld.tasks[id]={kind:'incident',room:'A',progress:0};}
 const drl=RPG.get('WIBU').drl+RPG.get('LINH').drl;
 world.advance(s,15,{skipIds:['TRONG','TOBY']});
 assert(!s.activeEvents.A);assert.equal(s.npcWorld.battles.length,0);
 assert.equal(RPG.get('WIBU').drl+RPG.get('LINH').drl,drl+6);
 assert.equal(RPG.get('WIBU').exp+RPG.get('LINH').exp,12);
});
test('a saved two-hour timer credits elapsed time once, including old saves without hunt state',()=>{
 for(const elapsed of [0,15,60,95]){
  const {s}=fixture();s.monsterRoom=null;s.tiuRespawnAt=s.gameMinutes+120;s.gameMinutes+=elapsed;
  if(elapsed%2)s.tiuHunt={v:1,failedPlan:'guard'};
  assert(Saves.valid(save(s)));
  Hunt.restore(s);Hunt.restore(s);
  assert.equal(s.tiuRespawnAt-s.gameMinutes,Math.max(0,60-elapsed));
  assert(Saves.valid(save(s)));
 }
});
test('night 1 ignores noise while night 2 hears nearby sprint and combat with expiry and cooldown',()=>{
 let {s}=fixture(1);s.tiuOn=true;assert.equal(Hunt.noise(s,'A','sprint',rooms),false);assert(!s.tiuHunt);
 s.night=2;Hunt.sprint(s,1.9,rooms);assert(!s.tiuHunt.heard);Hunt.sprint(s,.2,rooms);assert.equal(s.tiuHunt.heard.kind,'sprint');
 assert.equal(Hunt.noise(s,'A','battle',rooms),false);s.gameMinutes+=36;Hunt.advance(s);assert.equal(s.tiuHunt.heard,null);
 s.monsterRoom='D';assert.equal(Hunt.noise(s,'PARK','sprint',rooms),false);assert(Hunt.noise(s,'PARK','battle',rooms));
 s.gameMinutes+=13;assert.equal(Hunt.noise(s,'PARK','battle',rooms,{safe:()=>true}),false);
 s.chapter=2;assert.equal(Hunt.noise(s,'A','sprint',rooms),false);
});
test('sight respects facing, distance and furniture, with contact behind the hunter',()=>{
 const {s}=fixture(),engine=Actors.create({maps,rooms});
 s.tiuOn=true;s.monsterRoom=s.playerRoom='A';
 const a=engine.ensure(s,[]).TIU;
 Object.assign(a,{x:6.5,y:4.5,faceX:1,faceY:0});
 const sees=(x,y)=>engine.visible(s,a,{room:'A',x,y});
 assert(sees(12.5,4.5));assert(!sees(16.5,4.5));assert(!sees(2.5,4.5));assert(sees(5.5,4.5));
 a.faceX=0;a.faceY=1;
 assert(!sees(6.5,6.5),'Seat between player and hunter');
 s.night=3;a.faceX=1;a.faceY=0;assert(sees(16.5,4.5));
});
test('last seen point survives cover and reload, search ends or reacquires',()=>{
 const {s}=fixture(2),engine=Actors.create({maps,rooms});
 s.tiuOn=true;s.monsterRoom=s.playerRoom='A';
 const a=engine.ensure(s,[]).TIU;
 Object.assign(a,{x:3.5,y:4.5,faceX:1,faceY:0});
 const player={room:'A',x:6.5,y:4.5};
 assert(engine.detect(s,player,()=>false,[]));player.y=6.5;
 for(let i=0;i<40;i++)engine.update(s,.05,{ids:[],player});
 assert.equal(s.tiuHunt.focus.y,4.5);assert(s.tiuChase.active);
 assert(Saves.valid(save(s)));
 const running=clone(s);Hunt.sprint(running,2,rooms,{point:player});
 assert.equal(running.tiuHunt.focus.y,6.5);assert.equal(running.tiuHunt.focus.left,3);
 const hidden=clone(s);
 for(let i=0;i<25;i++)engine.update(hidden,.05,{ids:[],player});
 assert.equal(hidden.tiuChase.active,false);assert.equal(hidden.tiuHunt.focus.kind,'search');
 const back=clone(hidden);assert(engine.detect(back,{...player,y:4.5},()=>false,[]));assert(back.tiuChase.active);
 for(let i=0;i<125;i++)engine.update(hidden,.05,{ids:[],player});
 assert.equal(hidden.tiuHunt.focus,null);
 const data=save(s);data.state.tiuHunt.focus.x=Infinity;assert(!Saves.valid(data));
});
test('only the failed combat plan carries over to later nights',()=>{
 const {s}=fixture(1);
 s.tiuHunt={v:1,failedPlan:'guard',trail:[{from:'A',to:'B',at:15}],heard:{room:'B'},ambush:{room:'E'}};
 const next=fixture(3).s;Hunt.inherit(next,s.tiuHunt);
 assert.deepEqual(next.tiuHunt,{v:2,failedPlan:'guard'});
 assert(Saves.valid(save(next)));
 const fresh=fixture(1).s;Hunt.inherit(fresh,s.tiuHunt);assert(!fresh.tiuHunt);
});
test('backtracking during pursuit changes the remembered door without earning an escape',()=>{
 const {s}=fixture(1),engine=Actors.create({maps,rooms});s.tiuOn=true;
 s.tiuChase={active:true,rooms:0,cooldownUntil:0};
 assert(!engine.playerMoved(s,'A','B'));s.prevRoom='A';
 assert(!engine.playerMoved(s,'B','A'));s.prevRoom='B';
 assert.equal(s.tiuChase.rooms,1);assert.equal(s.tiuHunt.focus.room,'A');
 assert(engine.playerMoved(s,'A','E'));assert(!s.tiuChase.active);assert(!s.tiuHunt.focus);
});
test('patrol boss varies openers, avoids failed plans and leaves the final boss and player skills alone',()=>{
 const plans=new Set();
 for(const failedPlan of [undefined,'guard','strike','summon']){
  for(const roll of [.01,.45,.95]){
   const {s}=fixture(1),boss=RPG.makeTiu(1);boss.failedPlan=failedPlan;
   const B=Combat.create({allies:[RPG.player()],enemies:[boss],rng:()=>roll,chapter:s.chapter,night:s.night});
   Combat.beginRound(B);const u=B.units[1];
   assert(u.openingPlan);assert.notEqual(u.openingPlan,failedPlan);plans.add(u.openingPlan);
   assert.notEqual(u.action.id,'legion');
  }
 }
 assert.equal(plans.size,3);
 const boss=RPG.makeTiu(1),legion=f=>RPG.getSkills(f).find(s=>s.id==='legion').effects[0].amount;
 assert.equal(legion(boss),7);boss.finalForm=true;assert.equal(legion(boss),50);
 RPG.init({playerClass:'summoner'});
 assert.equal(RPG.getSkills(RPG.player()).find(s=>s.id==='legion').effects[0].type,'pact');
});
test('night three checks the door that made noise without predicting the next room',()=>{
 const {s}=fixture(2);s.tiuOn=true;
 Hunt.enter(s,'A','B',rooms);assert(!s.tiuHunt.heard);
 s.night=3;Hunt.enter(s,'A','B',rooms);
 assert.equal(s.tiuHunt.heard.from,'A');assert(Saves.valid(save(s)));
 const engine=Actors.create({maps,rooms}),player={room:'C',x:5.5,y:4.5};
 const a=engine.ensure(s,[]).TIU;Object.assign(a,{x:9.5,y:5.5});
 const tick=()=>engine.update(s,.05,{ids:[],player});
 tick();assert.equal(a.to,'B');assert(!engine.patrol(s));
 for(let i=0;i<250&&s.tiuHunt.heard;i++)tick();
 assert.equal(a.room,'B');assert.equal(s.tiuHunt.focus.kind,'search');
 const door=maps.B.exits.find(e=>e.to==='A');
 assert.equal(s.tiuHunt.focus.x,door.x+.5);assert.equal(s.tiuHunt.focus.y,door.y+.5);
 assert(!s.tiuChase?.active&&!s.tiuHunt.ambush);
 for(let i=0;i<170;i++)tick();
 assert(!s.tiuHunt.focus);assert(engine.patrol(s));
});
test('a visible student takes priority over sound and a new noise cannot redirect pursuit',()=>{
 const {s}=fixture(2);s.tiuOn=true;s.monsterRoom='A';
 const engine=Actors.create({maps,rooms});
 const hunter=engine.ensure(s,['WIBU']).TIU;
 Object.assign(hunter,{x:4.5,y:4.5,faceX:1,faceY:0});
 Object.assign(s.worldActors.WIBU,{x:8.5,y:4.5});
 assert(Hunt.noise(s,'C','battle',rooms));
 engine.update(s,.05,{ids:['WIBU'],player:{room:'C',x:6.5,y:4.5}});
 assert.equal(hunter.prey,'WIBU');assert(!s.tiuHunt.heard&&hunter.x>4.9);
 s.gameMinutes+=15;assert(!Hunt.noise(s,'C','battle',rooms));
});
test('every patrol exit is chosen by the random roll on all nights, independently of the player',()=>{
 for(const night of [1,2,3]){
  const {s}=fixture(night);s.tiuOn=true;
  const exits=rooms.E.connects;
  for(const room of exits){
   s.playerRoom=room;
   for(const [i,to] of exits.entries()){
    const engine=Actors.create({maps,rooms,rng:()=>(i+.5)/exits.length});
    const a=engine.ensure(s,[]).TIU;a.to=null;
    assert(engine.patrol(s));assert.equal(a.to,to);
    assert.equal(s.monsterRoom,'E');assert(!s.tiuChase?.active);
   }
  }
 }
});
test('a saved scripted chase resumes immediately, with no ambush or grace period',()=>{
 const {s}=fixture();s.tiuOn=true;s.playerRoom='E';s.firstSight='running';
 s.tiuHunt={v:1,ambush:{room:'E',readyAt:30},arrivalUntil:40};
 s.tiuChase={active:true,rooms:0,cooldownUntil:0,headStart:2.5};
 Hunt.restore(s);assert(s.hasMetTiu&&!s.firstSight&&!s.tiuChase.headStart);
 const engine=Actors.create({maps,rooms}),player={room:'E',x:9.5,y:5.5};
 engine.ensure(s,ids);Object.assign(s.worldActors.TIU,player);
 assert(engine.detect(s,player));assert(!s.tiuHunt.ambush);assert(engine.touching(s,player));
});
test('night 3 needs three room exits, clearing pursuit clues when the player escapes',()=>{
 const {s}=fixture(3),engine=Actors.create({maps,rooms});s.tiuChase={active:true,rooms:0,cooldownUntil:0};
 Hunt.ensure(s).focus={kind:'track',room:'A',x:5,y:4,left:3};
 assert.equal(engine.playerMoved(s),false);assert.equal(engine.playerMoved(s),false);assert.equal(engine.playerMoved(s),true);
 assert.equal(s.tiuHunt.focus,null);assert(Saves.valid(save(s)));
});
test('new save data rejects invalid plans and memories while old saves remain readable',()=>{
 const {s,world}=fixture(3);assert(Saves.valid(save(s)));
 world.remember('WIBU','helped');Hunt.ensure(s);const good=save(s);assert(Saves.valid(good));
 for(const change of [d=>d.rpg.fighters.WIBU.npcMemory.helped=-1,d=>d.state.tiuHunt.heard={kind:'invalid',room:'C',at:20,expires:55},d=>d.state.tiuHunt.v=3,d=>d.state.tiuHunt.failedPlan='invalid',d=>d.state.npcWorld.tasks.WIBU={kind:'duel',room:'A',progress:0,target:'PLAYER'}]){
  const data=clone(good);change(data);assert.equal(Saves.valid(data),false);
 }
});

test('NPC plans drop unavailable duel targets and healing tasks with no owned item',()=>{
 const {s,world}=fixture();
 s.npcWorld.tasks.TRONG={kind:'duel',room:'A',target:'LINH',progress:0};
 RPG.get('LINH').inParty=true;assert.equal(world.goal(s,'TRONG'),null);
 RPG.get('LINH').inParty=false;s.npcWorld.cooldowns.LINH=99;assert.equal(world.goal(s,'TRONG'),null);
 s.npcWorld.tasks.LINH={kind:'aid',room:'C',target:'PLAYER',progress:0};RPG.player().hp=30;RPG.get('LINH').items={};
 assert.equal(world.goal(s,'LINH'),null);world.advance(s,1,{skipIds:ids});assert(!s.npcWorld.tasks.LINH);
});
test('offscreen TIU roams the floor instead of waiting at an old ambush point',()=>{
 const {s}=fixture(3);s.tiuOn=true;s.playerRoom='A';
 s.tiuHunt={v:1,ambush:{from:'A',room:'E',readyAt:32,expires:80}};
 Hunt.restore(s);
 const engine=Actors.create({maps,rooms,rng:()=>.25}),player={room:'A',x:6.5,y:4.5};
 const a=engine.ensure(s,[]).TIU;
 const positions=new Set();
 for(let i=0;i<500;i++){
  engine.update(s,.05,{ids:[],player});
  positions.add(Math.floor(a.x)+','+Math.floor(a.y));
 }
 assert.equal(a.room,'E');assert(positions.size>3);
 assert(!s.tiuChase?.active&&!s.tiuHunt.ambush);
});
