const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const RPG=require('../src/rpg_core.js'),Combat=require('../src/rpg_combat.js'),NPC=require('../src/npc_world.js'),Saves=require('../src/save_store.js');
const source=fs.readFileSync(require.resolve('../src/script.js'),'utf8'),ctx={window:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../src/map.js'),'utf8'),ctx);
const maps=ctx.window.TD_MAPS,rooms=vm.runInNewContext(source.slice(source.indexOf('const ROOM_DEF ='),source.indexOf('const ROOM_KEYS'))+';ROOM_DEF');
const clone=x=>JSON.parse(JSON.stringify(x));
function fixture(){
  RPG.init({playerClass:'fighter',rng:()=>.7});
  const s={chapter:1,night:1,gameMinutes:20,playerRoom:'A',tiuOn:false,monsterRoom:'E',invulnUntil:0,
    npcRoom:{WIBU:'A',LINH:'A',TRONG:'C',TOBY:'E'},activeEvents:{},worldActors:{WIBU:{room:'A',x:4.5,y:4.5},LINH:{room:'A',x:5.5,y:4.5}},
    log:[],scavenge:{},talked:{},duelDone:{},scouted:{},traps:{},npcDebuff:{}};
  const world=NPC.create({RPG,Combat,maps,rooms,rng:()=>.7});world.ensure(s);return {s,world};
}
function step(f,minutes=4){f.s.gameMinutes+=minutes;f.world.advance(f.s,minutes);}
test('betrayal halves the former ally’s current HP once without the incident debuff',()=>{
  fixture();
  const me=RPG.player(),foe=RPG.get('WIBU'),ally=RPG.get('LINH');
  for(const hp of [52,53,2,1]){
    foe.hp=hp;
    const battle=Combat.create({allies:[me,ally],enemies:[foe],betrayAlly:true});
    const unit=battle.units.find(u=>u.f===foe);
    assert.equal(unit.hp,Math.max(1,Math.floor(hp/2)));
    assert.equal(foe.hp,hp);
    assert(!unit.mods.some(m=>['atk','def'].includes(m.stat)&&m.amount<0));
    for(const u of battle.units.filter(u=>u.side==='A'&&!u.isSummon))assert.equal(u.hp,u.f.hp);
  }
});
test('all fresh fighters start Lv1 and EXP depends on actual opponent level without encounter scaling',()=>{
  fixture();for(const f of Object.values(RPG.getState().fighters)){assert.equal(f.level,1);assert.equal(f.exp,0);}
  const p=RPG.player(),e=RPG.get('WIBU');assert.equal(RPG.expForWin(p,e),30);
  RPG.forceLevel(e,4);const underdog=RPG.expForWin(p,e);assert(underdog>30);
  RPG.forceLevel(p,8);RPG.forceLevel(e,1);assert(RPG.expForWin(p,e)<30);
  const start=source.slice(source.indexOf('function startBattle(opts)'),source.indexOf('/* ---- Hộp thoại gõ chữ'));
  assert(!start.includes('forceLevel('));assert(!start.includes('scaleOpponents('));
});
test('NPC combat snapshots resume deterministically, including HP, skills, items, EXP and rewards once',()=>{
  const f=fixture();const battle=f.world.startFight(f.s,['WIBU','LINH']);
  step(f);step(f);const mid={s:clone(f.s),rpg:RPG.serialize()};
  assert(battle.snapshot.round===2);assert(NPC.valid(f.s.npcWorld,RPG.NPC_ROSTER.map(n=>n.id),Object.keys(rooms)));
  const save={v:2,savedAt:100,state:clone(f.s),rpg:RPG.serialize()};assert(Saves.valid(save));
  f.world.finishAll(f.s);const expected=RPG.serialize(),expectedHistory=clone(f.s.npcWorld.history);
  RPG.load(mid.rpg);const replay={s:clone(mid.s),world:NPC.create({RPG,Combat,maps,rooms,rng:()=>.7})};
  replay.world.finishAll(replay.s);assert.deepEqual(RPG.serialize(),expected);assert.deepEqual(replay.s.npcWorld.history,expectedHistory);
  const settled=RPG.serialize();replay.world.finishAll(replay.s);assert.deepEqual(RPG.serialize(),settled,'Repeated settlement paid again');
  const a=RPG.get('WIBU'),b=RPG.get('LINH');assert.equal((a.npcStats?.wins||0)+(b.npcStats?.wins||0),1);
  assert.equal((a.npcStats?.losses||0)+(b.npcStats?.losses||0),1);assert(a.combatMemory&&b.combatMemory);
  assert(a.activityLog.length>0&&b.activityLog.length>0);
});
test('NPCs solve incidents with the player reward and contest simultaneous claims',()=>{
  const f=fixture();f.s.activeEvents.A={start:0,deadline:100};
  const goal=f.world.eventGoal('A');Object.assign(f.s.worldActors.WIBU,goal);f.s.npcWorld.tasks.WIBU={room:'A',progress:0};
  const before=RPG.get('WIBU').drl;step(f,15);assert(!f.s.activeEvents.A);assert.equal(RPG.get('WIBU').drl,before+6);assert.equal(RPG.get('WIBU').npcStats.events,1);
  assert.equal(f.world.rewardEvent(f.s,'A',['WIBU']),false,'Incident paid twice');
  const contested=fixture();contested.s.activeEvents.A={start:0,deadline:100};
  const point=contested.world.eventGoal('A');for(const id of ['TRONG','TOBY']){contested.s.npcRoom[id]='A';contested.s.worldActors[id]={room:'A',...point};contested.s.npcWorld.tasks[id]={room:'A',progress:0};}
  step(contested,1);assert.equal(contested.s.npcWorld.battles.length,1);assert.equal(contested.s.npcWorld.battles[0].reason,'incident');assert(contested.s.activeEvents.A);
  const cooperative=fixture();cooperative.s.activeEvents.A={start:0,deadline:100};const p=RPG.player().drl,n=RPG.get('WIBU').drl;
  cooperative.world.rewardEvent(cooperative.s,'A',['PLAYER','WIBU']);assert.equal(RPG.player().drl-p,3);assert.equal(RPG.get('WIBU').drl-n,3);
});
test('an NPC physically reaches an incident through connected rooms before solving it',()=>{
  const Actors=require('../src/world_actors.js'),f=fixture(),actors=Actors.create({maps,rooms,rng:()=>.7});
  f.s.npcRoom.WIBU='E';f.s.worldActors={};f.s.activeEvents.A={start:20,deadline:200};f.s.npcWorld.tasks.WIBU={room:'A',progress:0};
  const player={room:'C',x:10.5,y:6.5};let crossed=false;
  for(let i=0;i<3000&&f.s.activeEvents.A;i++){
    actors.update(f.s,.05,{ids:['WIBU'],player,npcGoal:id=>f.world.goal(f.s,id),onRoomChange(){crossed=true;}});
    f.s.gameMinutes+=.05/1.5;f.world.advance(f.s,.05/1.5,{skipIds:['LINH','TRONG','TOBY']});
  }
  assert(crossed);assert.equal(f.s.npcRoom.WIBU,'A');assert(!f.s.activeEvents.A);assert.equal(RPG.get('WIBU').npcStats.events,1);
});
test('ganking interrupts a duel without awarding its winner and carries the real combat state',()=>{
  const f=fixture(),fight=f.world.startFight(f.s,['WIBU','LINH']);step(f);
  const before=RPG.serialize(),interrupted=f.world.interrupt(f.s,fight.id);assert(interrupted);assert.equal(f.s.npcWorld.battles.length,0);
  assert.equal(RPG.get('WIBU').exp,before.fighters.WIBU.exp);assert.equal(RPG.get('LINH').exp,before.fighters.LINH.exp);
  interrupted.snapshot.units[1].runeTarget=interrupted.snapshot.units[0].uid;
  const B=Combat.create({allies:[RPG.player()],enemies:interrupted.ids.map(RPG.get)});Combat.carryEnemies(B,interrupted.snapshot);
  assert.notEqual(B.units.find(u=>u.f?.id==='LINH').runeTarget,B.playerUnit.uid,'Old NPC target UID was accidentally reused for the player');
  for(const id of interrupted.ids){const old=interrupted.snapshot.units.find(u=>u.fighterId===id),u=B.units.find(u=>u.f?.id===id);assert.equal(u.hp,old.hp);assert.equal(u.sp,old.sp);assert.equal(u.rage,old.rage);assert.deepEqual(u.cds,old.cds);assert.equal(u.side,'E');}
});
test('NPC world saves reject duplicate actors, malformed snapshots and invalid progress',()=>{
  const f=fixture();f.world.startFight(f.s,['WIBU','LINH']);const good={v:2,savedAt:1,state:f.s,rpg:RPG.serialize()};assert(Saves.valid(good));
  for(const change of [w=>w.battles[0].ids=['WIBU','WIBU'],w=>w.battles[0].snapshot.units[0].hp=-1,w=>w.battles[0].snapshot.units[0].mods='bad',w=>w.battles[0].snapshot.units[0].fighterId='PLAYER',w=>w.tasks={WIBU:{room:'unknown',progress:0}},w=>w.battles[0].snapshot.playerUid='bad']){
    const bad=clone(good);change(bad.state.npcWorld);assert.equal(Saves.valid(bad),false);
  }
});
test('all NPC class pairings preserve valid resumable state through skills, summons and settlement',()=>{
  for(const left of RPG.CLASS_IDS)for(const right of RPG.CLASS_IDS)for(const level of [1,5,8]){
    const f=fixture(),a=RPG.get('WIBU'),b=RPG.get('LINH');a.classId=left;b.classId=right;RPG.forceLevel(a,level);RPG.forceLevel(b,level);
    f.world.startFight(f.s,['WIBU','LINH']);
    for(let i=0;i<25&&f.s.npcWorld.battles.length;i++){
      step(f);assert(NPC.valid(f.s.npcWorld,RPG.NPC_ROSTER.map(n=>n.id),Object.keys(rooms)),left+'/'+right+' Lv'+level);
      const save={v:2,savedAt:100,state:clone(f.s),rpg:RPG.serialize()};assert(Saves.valid(save),left+'/'+right+' invalid save');
      if(f.s.npcWorld.battles.length){
        const snap=f.s.npcWorld.battles[0].snapshot,rebuilt=Combat.restore(snap);
        assert.deepEqual(Combat.snapshot(rebuilt),snap,'Snapshot changed on round trip');
      }
    }
    assert.equal(f.s.npcWorld.battles.length,0,'Unfinished NPC duel');
  }
});

test('TIU interrupts a duel, resolves the NPC battle and records its actual loss',()=>{
  const {s,world}=fixture(),f=RPG.get('WIBU'),drl=f.drl,player=clone(RPG.player());
  world.startFight(s,['WIBU','LINH']);
  world.panic(s,f.id);world.caught(s,f.id);
  assert.equal(s.npcWorld.battles.length,0);
  assert.equal(f.drl,drl-RPG.CFG.TIU_PENALTY);
  assert.equal(f.hp,1);assert(f.alive);assert.equal(f.npcStats.losses,1);
  assert.deepEqual(clone(RPG.player()),player);
  assert.equal(s.npcWorld.history.at(-1).ids[0],f.id);
  assert(Saves.valid({v:2,savedAt:100,state:clone(s),rpg:RPG.serialize()}));
});
test('an NPC victory over the roaming TIU grants that NPC the combat reward',()=>{
  const {s,world}=fixture(),f=RPG.get('TRONG'),points=f.drl;
  f.statsOverride={hp:f.hp,atk:9999,def:9999,spd:9999};
  world.caught(s,f.id);
  assert.equal(f.drl,points);assert.equal(f.npcStats.wins,1);
  assert.equal(f.taintedDrl,RPG.CFG.TIU_TAINTED_WIN);assert(!RPG.player().taintedDrl);
  assert.match(s.npcWorld.history.at(-1).text,/hạ The TIU/);
});
test('night two partners coordinate a repair, respect trust and stop teaming after elimination',()=>{
  const {s,world}=fixture();
  assert.equal(world.partner(s,'LINH'),null);
  s.night=2;const wibu=RPG.get('WIBU'),linh=RPG.get('LINH');
  assert.equal(world.backup(s,'LINH'),wibu);
  wibu.trust=2;assert.equal(world.backup(s,'LINH'),null);
  s.activeEvents.A={deadline:110};s.npcWorld.tasks.LINH={kind:'incident',room:'A',progress:0};
  s.npcWorld.tasks.WIBU=world.choosePlan(s,wibu);
  assert.equal(s.npcWorld.tasks.WIBU.kind,'incident');
  for(const a of Object.values(s.worldActors))Object.assign(a,world.eventGoal('A'));
  world.advance(s,15);
  assert.equal(wibu.drl,34);assert.equal(linh.drl,34);
  linh.alive=false;assert.equal(world.partner(s,'WIBU'),null);assert.equal(world.partner(s,'LINH'),null);
});
