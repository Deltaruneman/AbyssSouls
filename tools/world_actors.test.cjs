const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const Actors=require('../src/world_actors.js');
const context={window:{}};vm.runInNewContext(fs.readFileSync(require.resolve('../src/map.js'),'utf8'),context);
const maps=context.window.TD_MAPS;
const gameSource=fs.readFileSync(require.resolve('../src/script.js'),'utf8');
const rooms=vm.runInNewContext(gameSource.slice(gameSource.indexOf('const ROOM_DEF ='),gameSource.indexOf('const ROOM_KEYS'))+';ROOM_DEF');
function fixture(){
  const engine=Actors.create({maps,rooms,rng:()=>.2});
  const s={npcRoom:{WIBU:'A'},monsterRoom:'E',tiuOn:false,night:1,gameMinutes:20,invulnUntil:0};
  const player={room:'A',x:18.5,y:4.5};engine.ensure(s,['WIBU']);
  return {engine,s,player};
}
test('the opening head start suspends movement and contact, including a nearby NPC',()=>{
  const {s,engine,player}=fixture();
  Object.assign(s,{firstSight:'armed',tiuOn:true,monsterRoom:'A'});
  const hunter=s.worldActors.TIU;
  Object.assign(hunter,{room:'A',x:18,y:4.5,faceX:1,faceY:0});
  Object.assign(s.worldActors.WIBU,{x:17.4,y:4.5});
  const tick=()=>engine.update(s,.05,{ids:['WIBU'],player,onNpcCaught:()=>assert.fail('caught a student during the head start')});
  tick();assert(s.tiuChase.active);
  s.firstSight='running';s.tiuChase.headStart=2.5;
  s.worldActors.WIBU.x=18;
  for(let i=0;i<50;i++){
    assert(!engine.touching(s,player));tick();assert.equal(hunter.x,18);
  }
  assert(s.tiuChase.headStart<1e-8);
  engine.update(s,.05,{ids:[],player});
  assert(engine.touching(s,player));
});
test('a follower takes the aisle, stops in talking range and enters the next room beside the player',()=>{
  const {engine,s,player}=fixture(),a=s.worldActors.WIBU;
  Object.assign(a,{x:5.5,y:4.5,to:'B',panicking:true});
  player.x=6;
  engine.follow(s,'WIBU',player);
  assert(!a.panicking&&!a.to);
  player.y=6.5;
  for(let i=0;i<60;i++){
    const {x,y}=a;
    engine.follow(s,'WIBU',player,.05);
    assert(Math.hypot(x-a.x,y-a.y)<=.451);
    assert([0,2,4,9].includes(maps.A.tiles[Math.floor(a.y)][Math.floor(a.x)]));
  }
  assert(!a.moving && Math.hypot(a.x-player.x,a.y-player.y)<=1.7);
  player.room='B';player.x=1.5;
  engine.follow(s,'WIBU',player);
  const b=s.worldActors.WIBU;
  assert.equal(b.room,'B');assert.equal(s.npcRoom.WIBU,'B');
  assert(Math.hypot(b.x-player.x,b.y-player.y)<=1.7);
});
test('TIU outline matches cover, close peripheral vision and wider pursuit sight',()=>{
  const {engine,s}=fixture();
  const a={room:'A',x:9.5,y:4.5,faceX:1,faceY:0};
  const outline=engine.sightOutline(s,a);
  assert.equal(outline[0].x,17.5);
  assert(outline.some(p=>Math.abs(p.x-7.25)<1e-6&&Math.abs(p.y-4.5)<1e-6));
  assert(outline.some(p=>Math.abs(p.y-4)<1e-6&&Math.abs(p.x-9.5)<1e-6));
  s.tiuChase={active:true};
  const chase=engine.sightOutline(s,a);
  assert.equal(chase[0].x,19);
  assert(chase.some(p=>Math.abs(p.x-1)<1e-6&&Math.abs(p.y-4.5)<1e-6));
});
test('NPCs walk around furniture to every real room door before changing room',()=>{
  for(const room of Object.keys(rooms))for(const to of rooms[room].connects){
    const {engine,s,player}=fixture();s.npcRoom.WIBU=room;engine.ensure(s,['WIBU']);
    const a=s.worldActors.WIBU,before={x:a.x,y:a.y};
    assert(engine.plan(s,'WIBU',to));assert.equal(s.npcRoom.WIBU,room);
    const door=maps[room].exits.find(e=>e.to===to);assert(engine.path(room,a,{x:door.x+.5,y:door.y+.5}),room+' -> '+to);
    let changed=0;
    for(let i=0;i<2500&&a.room===room;i++){
      const prev={x:a.x,y:a.y};
      engine.update(s,.05,{ids:['WIBU'],player,onRoomChange(){changed++;}});
      if(a.room===room){
        assert(Math.hypot(a.x-prev.x,a.y-prev.y)<=1.35*.05+1e-8,'NPC teleported');
        assert([0,2,4,9,10].includes(maps[room].tiles[Math.floor(a.y)][Math.floor(a.x)]),'NPC entered furniture');
      }
    }
    assert.equal(a.room,to,room+' NPC never reached '+to);assert.equal(s.npcRoom.WIBU,to);assert.equal(changed,1);
    assert.equal(a.moving,false,'Arrival must not keep the old room gait');
    assert.equal(a.gx,undefined);assert.equal(a.gy,undefined);
    const entry=maps[to].exits.find(e=>e.to===room);assert(entry,'Missing reverse door');
    assert.equal(a.x,entry.x+.5);assert.equal(a.y,entry.y+.5);assert(Number.isFinite(before.x));
  }
});
test('The TIU visibly pursues a moving target and catches only at contact',()=>{
  const {engine,s,player}=fixture();s.tiuOn=true;s.monsterRoom='A';engine.ensure(s,['WIBU']);
  const a=s.worldActors.TIU;Object.assign(a,{x:1.5,y:4.5,faceX:1,faceY:0});player.x=7.5;
  assert.equal(engine.touching(s,player),false,'Same room must not immediately catch');
  const start=a.x;engine.update(s,.05,{ids:['WIBU'],player});assert(s.tiuChase.active);
  assert(a.x-start>7.26*.05&&a.x-start<=8.6*.05+1e-8);
  player.x+=2;
  for(let i=0;i<300&&!engine.touching(s,player);i++)engine.update(s,.05,{ids:['WIBU'],player});
  assert(engine.touching(s,player));assert(Math.hypot(a.x-player.x,a.y-player.y)<.7);
  assert.equal(engine.touching(s,player,()=>true),false,'Safe rooms must protect player');
  s.invulnUntil=100;assert.equal(engine.touching(s,player),false,'Post-battle grace must protect player');
});
test('an NPC ambush walks across rooms towards the player instead of relocating instantly',()=>{
  const {engine,s,player}=fixture();s.npcRoom.WIBU='B';delete s.worldActors.WIBU;engine.ensure(s,['WIBU']);
  s.npcApproach={id:'WIBU',exhausted:true,betrayal:false};
  const a=s.worldActors.WIBU,before={x:a.x,y:a.y};engine.update(s,.05,{ids:['WIBU'],player});
  assert.equal(s.npcRoom.WIBU,'B');assert(Math.hypot(a.x-before.x,a.y-before.y)<=2.3*.05+1e-8);
  for(let i=0;i<1500&&(a.room!==player.room||Math.hypot(a.x-player.x,a.y-player.y)>1);i++)engine.update(s,.05,{ids:['WIBU'],player});
  assert.equal(a.room,'A');assert(Math.hypot(a.x-player.x,a.y-player.y)<=1);
});
test('TIU crosses connected doors; local roaming and mid-walk saves retain actor positions',()=>{
  let {engine,s,player}=fixture();s.tiuOn=true;player.room='E';player.x=3.5;player.y=4.5;
  s.monsterRoom='A';engine.ensure(s,['WIBU']);
  s.tiuChase={active:true,rooms:0,cooldownUntil:0};
  let crossed=false;
  for(let i=0;i<2000&&s.monsterRoom!=='E';i++)engine.update(s,.05,{ids:['WIBU'],player,onRoomChange(id){if(id==='TIU')crossed=true;}});
  assert(crossed);assert.equal(s.monsterRoom,'E');
  engine.plan(s,'WIBU','B');engine.update(s,.05,{ids:['WIBU'],player});
  const saved=JSON.stringify(s),position={...s.worldActors.WIBU};s=JSON.parse(saved);engine=Actors.create({maps,rooms,rng:()=>.2});
  engine.ensure(s,['WIBU']);assert.deepEqual(s.worldActors.WIBU,position);
  engine.update(s,.05,{ids:['WIBU'],player});assert(Math.hypot(s.worldActors.WIBU.x-position.x,s.worldActors.WIBU.y-position.y)<=.06751);
  const roaming=fixture(),a=roaming.s.worldActors.WIBU,origin={x:a.x,y:a.y};
  for(let i=0;i<100;i++)roaming.engine.update(roaming.s,.05,{ids:['WIBU'],player:roaming.player});
  assert(Math.hypot(a.x-origin.x,a.y-origin.y)>.1,'NPC never walked inside room');
});
test('TIU does not track across rooms while patrolling and loses pursuit after two player exits',()=>{
  const {engine,s,player}=fixture();s.tiuOn=true;player.room='A';
  const origin=s.monsterRoom;
  for(let i=0;i<300;i++)engine.update(s,.05,{ids:['WIBU'],player});
  assert.equal(s.monsterRoom,origin);assert.equal(s.tiuChase?.active,undefined);
  Object.assign(player,{room:origin,x:s.worldActors.TIU.x-1,y:s.worldActors.TIU.y});
  engine.update(s,.05,{ids:['WIBU'],player});assert.equal(s.tiuChase.active,true);
  player.room='B';assert.equal(engine.playerMoved(s),false);assert.equal(s.tiuChase.rooms,1);
  player.room='C';assert.equal(engine.playerMoved(s),true);assert.equal(s.tiuChase.active,false);
  const room=s.monsterRoom;for(let i=0;i<300;i++)engine.update(s,.05,{ids:['WIBU'],player});assert.equal(s.monsterRoom,room);
});
test('offscreen TIU patrol advances one room per clock step and detects a player at the entry',()=>{
  const {engine,s,player}=fixture();s.tiuOn=true;
  const a=s.worldActors.TIU,position={x:a.x,y:a.y};
  for(let i=0;i<300;i++)engine.update(s,.05,{ids:['WIBU'],player});
  assert.deepEqual({x:a.x,y:a.y},position,'Offscreen patrol must not simulate walking');
  const next=rooms[a.room].connects.find(r=>r!==player.room),from=a.room;
  let changes=0;
  assert(engine.patrol(s,next,{player,onRoomChange(id,f,t){assert.equal(id,'TIU');assert.equal(f,from);assert.equal(t,next);changes++;}}));
  assert.equal(s.monsterRoom,next);assert.equal(a.room,next);assert.equal(changes,1);
  const door=maps[next].exits.find(e=>e.to===from);
  assert.equal(a.x,door.x+.5);assert.equal(a.y,door.y+.5);
  assert.equal(s.tiuChase?.active,undefined);
  const target=rooms[next].connects[0],arrival=maps[target].exits.find(e=>e.to===next);
  player.room=target;player.x=arrival.x+.5;player.y=arrival.y+.5;
  assert(engine.patrol(s,target,{player}));assert.equal(s.tiuChase.active,true);
  assert.equal(engine.patrol(s,next,{player}),false,'Patrol cannot override pursuit');
});
test('visible TIU patrol departures walk to the door; save/load preserves clock patrol and detection guards',()=>{
  let {engine,s,player}=fixture();s.tiuOn=true;player.room=s.monsterRoom;
  s.invulnUntil=100;const a=s.worldActors.TIU;
  Object.assign(a,{x:3.5,y:4.5});
  const from=a.room,to=rooms[from].connects[0];
  assert(engine.patrol(s,to,{player}));assert.equal(s.monsterRoom,from);
  for(let i=0;i<2000&&s.monsterRoom===from;i++)engine.update(s,.05,{ids:['WIBU'],player});
  assert.equal(s.monsterRoom,to);assert.equal(s.tiuChase?.active,undefined);
  s=JSON.parse(JSON.stringify(s));engine=Actors.create({maps,rooms,rng:()=>.2});engine.ensure(s,['WIBU']);
  const saved={...s.worldActors.TIU,moving:false};
  for(let i=0;i<300;i++)engine.update(s,.05,{ids:[],player});
  assert.deepEqual(s.worldActors.TIU,saved);
  player.room=to;player.x=saved.x;player.y=saved.y;s.invulnUntil=0;engine.detect(s,player,()=>true);assert.equal(s.tiuChase?.active,undefined);
  s.tiuChase={active:false,rooms:2,cooldownUntil:30};engine.detect(s,player);assert.equal(s.tiuChase.active,true,'Legacy cooldown must not block a new encounter');
});
test('returning to TIU after two exits immediately starts a fresh chase, including after save/load',()=>{
  let {engine,s,player}=fixture();s.tiuOn=true;player.room=s.monsterRoom;
  player.x=s.worldActors.TIU.x-1;player.y=s.worldActors.TIU.y;
  engine.detect(s,player);assert(s.tiuChase.active);
  player.room='B';assert.equal(engine.playerMoved(s),false);
  player.room='C';assert.equal(engine.playerMoved(s),true);assert(!s.tiuChase.active);
  const minute=s.gameMinutes;
  s=JSON.parse(JSON.stringify(s));engine=Actors.create({maps,rooms,rng:()=>.2});engine.ensure(s,['WIBU']);
  engine.detect(s,player);assert(!s.tiuChase.active,'Remaining in another room must not restart pursuit');
  player.room=s.monsterRoom;engine.detect(s,player);
  assert.equal(s.gameMinutes,minute);assert(s.tiuChase.active);assert.equal(s.tiuChase.rooms,0);
  player.room='B';assert.equal(engine.playerMoved(s),false);player.room='C';assert.equal(engine.playerMoved(s),true);
  player.room=s.monsterRoom;s.invulnUntil=minute+10;engine.detect(s,player);assert(!s.tiuChase.active,'Post-battle immunity still applies');
});
const source=fs.readFileSync(require.resolve('../src/script.js'),'utf8');
function mover(){
  const cost=Number(source.match(/const TD_STAMINA_PER_TILE = ([\d.]+)/)[1]);
  const ctx={TD:{x:0,y:0,keys:{d:true}},S:{stamina:100},TD_SPEED:4.4,TD_SPRINT_MULT:1.65,TD_STAMINA_PER_TILE:cost,tdCollides:()=>false,Math};
  vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('function tdUpdate('),source.indexOf('function tdInteract()')),ctx);return ctx;
}
test('room travel costs 50 percent more on normal and blood moon nights',()=>{
  const RPG=require('../src/rpg_core.js');
  const calc=gameSource.slice(gameSource.indexOf('function moveCost()'),gameSource.indexOf('function tiuMoveRoll'));
  for(const [mod,previous] of [[null,5],['bloodmoon',8]])
    assert.equal(vm.runInNewContext(calc+';moveCost()',{RPG,S:{mod}}),previous*1.5);
});
test('Shift is faster and costs exactly twice the stamina for the same distance, without wall drain',()=>{
  const walk=mover(),run=mover();run.TD.keys.shift=true;
  walk.tdUpdate({},.05);run.tdUpdate({},.05/1.65);
  assert(Math.abs((100-walk.S.stamina)-walk.TD.x*.225)<1e-9);
  assert(Math.abs(walk.TD.x-run.TD.x)<1e-9);assert(Math.abs((100-run.S.stamina)-2*(100-walk.S.stamina))<1e-9);
  const fast=mover();fast.TD.keys.shift=true;fast.tdUpdate({},.05);assert(fast.TD.x>walk.TD.x*1.6);
  const blocked=mover();blocked.TD.keys.shift=true;blocked.tdCollides=()=>true;blocked.tdUpdate({},.05);assert.equal(blocked.S.stamina,100);assert.equal(blocked.TD.sprinting,false);
  const tired=mover();tired.S.stamina=0;tired.TD.keys.shift=true;tired.tdUpdate({},.05);assert.equal(tired.TD.x,walk.TD.x);assert.equal(tired.S.stamina,0);
  tired.TD.x=0;tired.S.stamina=.01;tired.tdUpdate({},.05);assert.equal(tired.TD.x,walk.TD.x,'Tiny regeneration should not grant free sprint frames');
});

test('a seat blocks initial NPC detection but a clear aisle starts pursuit immediately',()=>{
  const {engine,s,player}=fixture();s.monsterRoom='A';s.tiuOn=true;player.room='C';
  const {TIU,WIBU}=engine.ensure(s,['WIBU']);
  Object.assign(TIU,{x:6.5,y:4.5,faceX:0,faceY:1});
  Object.assign(WIBU,{x:6.5,y:6.5});
  engine.update(s,.05,{ids:['WIBU'],player});
  assert(!TIU.prey&&!TIU.moving);
  Object.assign(WIBU,{x:8.5,y:4.5});
  engine.update(s,.05,{ids:['WIBU'],player});
  assert.equal(TIU.prey,'WIBU');assert(TIU.moving);
});
test('TIU chases offscreen and vanishes after one contact even with two students together',()=>{
  const {engine,s,player}=fixture();
  s.tiuOn=true;s.monsterRoom='A';player.room='C';s.npcRoom.LINH='A';
  const ids=['WIBU','LINH'],actors=engine.ensure(s,ids),caught=[],fleeing=[];
  Object.assign(actors.TIU,{x:3.5,y:4.5,faceX:1,faceY:0});
  for(const id of ids)Object.assign(actors[id],{x:5.5,y:4.5});
  const step=()=>engine.update(s,.05,{ids,player,onPanic:id=>fleeing.push(id),onNpcCaught:id=>{
    assert(Math.hypot(actors.TIU.x-actors[id].x,actors.TIU.y-actors[id].y)<.75);
    caught.push(id);
  }});
  step();assert.deepEqual(fleeing,ids);assert.equal(caught.length,0);
  assert.equal(actors.TIU.prey,'WIBU');assert(actors.TIU.x>3.5+7.26*.05);
  for(let i=0;i<120&&!caught.length;i++)step();
  assert.deepEqual(caught,['WIBU']);assert(!s.tiuChase?.active);
  assert(!s.tiuOn&&!actors.TIU&&!actors.LINH.panicking);assert.equal(s.tiuRespawnAt,140);
  for(let i=0;i<10;i++)step();
  assert.equal(caught.length,1);assert(!actors.TIU);
});
test('the hunter can investigate a known position around obstacles in every campus room',()=>{
  for(const room of Object.keys(rooms)){
    const {s,engine,player}=fixture();
    s.monsterRoom=player.room=room;s.tiuOn=true;
    const hunter=engine.ensure(s,[]).TIU;
    const m=maps[room],spots=[];
    m.tiles.forEach((row,y)=>row.forEach((v,x)=>{if(v===0)spots.push({x:x+.5,y:y+.5});}));
    const dist=p=>Math.hypot(p.x-hunter.x,p.y-hunter.y);
    Object.assign(player,spots.sort((a,b)=>dist(b)-dist(a))[0]);
    const Hunt=require('../src/tiu_hunt.js');
    Hunt.ensure(s).heard={room,kind:'sprint',at:20,expires:55,point:{x:player.x,y:player.y}};
    for(let i=0;i<500&&!engine.touching(s,player);i++)engine.update(s,.05,{ids:[],player});
    assert(engine.touching(s,player),room+' pursuit stalled');
  }
});

test('TIU switches between the player and the closest visible student without locking on',()=>{
  const {s,engine,player}=fixture();
  s.tiuOn=true;s.monsterRoom='A';s.npcRoom.LINH='A';
  const ids=['WIBU','LINH'],a=engine.ensure(s,ids),hunter=a.TIU;
  Object.assign(hunter,{x:4.5,y:4.5,faceX:1,faceY:0});
  Object.assign(a.WIBU,{x:9.5,y:4.5});
  Object.assign(a.LINH,{x:11.5,y:4.5});
  player.x=8.5;
  assert(engine.detect(s,player));
  player.x=12;
  // The nearest NPC is five tiles away, outside the old interception radius.
  assert(!engine.detect(s,player));assert.equal(hunter.prey,'WIBU');
  assert(!s.tiuChase.active);assert.equal(s.tiuHunt.focus,null);
  hunter.preyUntil=999;
  a.LINH.x=8.5;
  assert(!engine.detect(s,player));assert.equal(hunter.prey,'LINH');
  player.x=6.5;
  assert(engine.detect(s,player));assert(!hunter.prey&&s.tiuChase.active);
  assert.equal(s.tiuHunt.focus.x,6.5);
});
test('an unseen or ineligible NPC cannot pull TIU away from a visible player',()=>{
  const {s,engine,player}=fixture();
  s.tiuOn=true;s.monsterRoom='A';player.x=10.5;
  const a=engine.ensure(s,['WIBU']),hunter=a.TIU;
  Object.assign(hunter,{x:4.5,y:4.5,faceX:1,faceY:0});
  Object.assign(a.WIBU,{x:6.5,y:4.5});
  assert(!engine.detect(s,player));assert.equal(hunter.prey,'WIBU');
  a.WIBU.y=6.5; // Across the row of seats.
  assert(engine.detect(s,player));assert(!hunter.prey);
  a.WIBU.y=4.5;a.WIBU.caughtUntil=100;
  assert(engine.detect(s,player));
  delete a.WIBU.caughtUntil;
  assert(engine.detect(s,player,()=>false,[])); // No independent NPCs in the room.
  s.npcRoom.WIBU='FIELD';
  assert(engine.detect(s,player)); // Stale sprite before ensure() must not break a chase.
  s.npcRoom.WIBU='A';
  s.invulnUntil=100;
  assert(!engine.detect(s,player));assert.equal(hunter.prey,'WIBU');
  a.WIBU.room='B';
  assert(!engine.detect(s,player));assert(!hunter.prey);
});
test('contact range cannot see or catch through two solid corners',()=>{
  const engine=Actors.create({maps:{A:{tiles:[[0,1],[1,0]]}},rooms:{A:{connects:[]}}});
  const s={tiuOn:true,gameMinutes:1,invulnUntil:0,tiuChase:{active:true},worldActors:{TIU:{room:'A',x:.8,y:.8}}};
  const player={room:'A',x:1.2,y:1.2};
  assert(!engine.detect(s,player));assert(!engine.touching(s,player));
});
test('contact resolves against the nearest visible target even when several overlap',()=>{
  const {s,engine,player}=fixture();
  s.tiuOn=true;s.monsterRoom='A';s.npcRoom.LINH='A';
  const ids=['WIBU','LINH'],a=engine.ensure(s,ids),caught=[];
  Object.assign(a.TIU,{x:4.5,y:4.5});
  Object.assign(a.WIBU,{x:5.1,y:4.5});
  Object.assign(a.LINH,{x:4.8,y:4.5});
  player.x=4.6;
  const tick=()=>engine.update(s,0,{ids,player,onNpcCaught:id=>caught.push(id)});
  tick();assert(engine.touching(s,player));assert.deepEqual(caught,[]);
  player.x=5;tick();assert.deepEqual(caught,['LINH']);
});
test('intercepting a nearby student ends the player chase immediately',()=>{
  const {s,engine,player}=fixture();s.tiuOn=true;s.monsterRoom=player.room;
  const a=engine.ensure(s,['WIBU']);Object.assign(a.TIU,{x:4.5,y:4.5,faceX:1,faceY:0});player.x=10.5;
  Object.assign(a.WIBU,{x:3.5,y:4.5});
  assert(engine.detect(s,player,()=>false,[]));
  const caught=[];
  for(let i=0;i<200&&!engine.touching(s,player);i++){
    engine.update(s,.05,{ids:['WIBU'],player,onNpcCaught:id=>caught.push(id)});
  }
  assert.deepEqual(caught,['WIBU']);
  assert(!s.tiuOn&&!engine.touching(s,player)&&!s.tiuChase.active&&!s.tiuHunt.focus);
});
