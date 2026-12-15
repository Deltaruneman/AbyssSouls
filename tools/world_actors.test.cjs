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
    const entry=maps[to].exits.find(e=>e.to===room);assert(entry,'Missing reverse door');
    assert.equal(a.x,entry.x+.5);assert.equal(a.y,entry.y+.5);assert(Number.isFinite(before.x));
  }
});
test('The TIU visibly pursues a moving target and catches only at contact',()=>{
  const {engine,s,player}=fixture();s.tiuOn=true;s.monsterRoom='A';engine.ensure(s,['WIBU']);
  const a=s.worldActors.TIU;Object.assign(a,{x:1.5,y:4.5});
  assert.equal(engine.touching(s,player),false,'Same room must not immediately catch');
  const start=a.x;engine.update(s,.05,{ids:['WIBU'],player});assert(a.x>start&&a.x-start<=4.8*.05+1e-8);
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
  player.room=origin;engine.update(s,.05,{ids:['WIBU'],player});assert.equal(s.tiuChase.active,true);
  player.room='B';assert.equal(engine.playerMoved(s),false);assert.equal(s.tiuChase.rooms,1);
  player.room='C';assert.equal(engine.playerMoved(s),true);assert.equal(s.tiuChase.active,false);
  const room=s.monsterRoom;for(let i=0;i<300;i++)engine.update(s,.05,{ids:['WIBU'],player});assert.equal(s.monsterRoom,room);
});
test('offscreen TIU patrol advances one room per clock step and detects entry immediately',()=>{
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
  const target=rooms[next].connects[0];player.room=target;player.x=18.5;player.y=4.5;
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
  for(let i=0;i<300;i++)engine.update(s,.05,{ids:['WIBU'],player});
  assert.deepEqual(s.worldActors.TIU,saved);
  player.room=to;s.invulnUntil=0;engine.detect(s,player,()=>true);assert.equal(s.tiuChase?.active,undefined);
  s.tiuChase={active:false,rooms:2,cooldownUntil:30};engine.detect(s,player);assert.equal(s.tiuChase.active,true,'Legacy cooldown must not block a new encounter');
});
test('returning to TIU after two exits immediately starts a fresh chase, including after save/load',()=>{
  let {engine,s,player}=fixture();s.tiuOn=true;player.room=s.monsterRoom;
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
test('Shift is faster and costs exactly twice the stamina for the same distance, without wall drain',()=>{
  const walk=mover(),run=mover();run.TD.keys.shift=true;
  walk.tdUpdate({},.05);run.tdUpdate({},.05/1.65);
  assert(Math.abs((100-walk.S.stamina)-walk.TD.x*.15)<1e-9);
  assert(Math.abs(walk.TD.x-run.TD.x)<1e-9);assert(Math.abs((100-run.S.stamina)-2*(100-walk.S.stamina))<1e-9);
  const fast=mover();fast.TD.keys.shift=true;fast.tdUpdate({},.05);assert(fast.TD.x>walk.TD.x*1.6);
  const blocked=mover();blocked.TD.keys.shift=true;blocked.tdCollides=()=>true;blocked.tdUpdate({},.05);assert.equal(blocked.S.stamina,100);assert.equal(blocked.TD.sprinting,false);
  const tired=mover();tired.S.stamina=0;tired.TD.keys.shift=true;tired.tdUpdate({},.05);assert.equal(tired.TD.x,walk.TD.x);assert.equal(tired.S.stamina,0);
  tired.TD.x=0;tired.S.stamina=.01;tired.tdUpdate({},.05);assert.equal(tired.TD.x,walk.TD.x,'Tiny regeneration should not grant free sprint frames');
});
