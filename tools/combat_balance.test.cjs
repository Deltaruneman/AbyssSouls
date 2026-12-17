const {test}=require('node:test'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const RPG=require('../src/rpg_core.js'),Combat=require('../src/rpg_combat.js');
function duel(cls,level=1){
  RPG.init({playerClass:cls,rng:()=>.5});const me=RPG.player(),foe=RPG.get('WIBU');
  RPG.forceLevel(me,level);foe.statsOverride={hp:10000,atk:1,def:0,spd:1};foe.hp=foe.maxHp=10000;
  return Combat.create({allies:[me],enemies:[foe],rng:()=>.5});
}
function use(B,command){
  Combat.beginRound(B);B.units.find(u=>u.side==='E').action={type:'defend'};
  B.playerUnit.sp=100;
  assert(Combat.submit(B,B.playerUnit.uid,command).ok);
  Combat.runRound(B);
}
test('changing pact keeps the same unit and proportional HP without a free fusion',()=>{
  const B=duel('summoner',3),u=B.playerUnit;
  use(B,{type:'skill',id:'summonSword',quality:1});
  let sword=B.units.find(s=>s.kind==='sword');
  assert.equal(sword.maxHp,Math.round(u.maxHp*.55));assert.equal(sword.atkPct,.75);
  sword.hp=23;
  const ratio=sword.hp/sword.maxHp;
  use(B,{type:'skill',id:'summonGuard',quality:1});
  assert.deepEqual(B.units.filter(s=>s.alive&&s.isSummon),[sword]);
  assert.equal(sword.kind,'guard');assert(sword.taunt);
  assert.equal(sword.maxHp,Math.round(u.maxHp*.9));assert.equal(sword.hp,Math.round(ratio*sword.maxHp));
});
test('plague leaves room to react and respects the three-stack ordinary cap',()=>{
  const B=duel('healer',8),foe=B.units.find(u=>u.side==='E');
  foe.f.classId='assassin'; // A defending fighter now removes one poison stack.
  use(B,{type:'skill',id:'plague',quality:1});
  assert.equal(foe.st.poison.stacks,2);
  assert.equal(foe.st.poison.dmg,Math.round(Combat.eff(B.playerUnit,'atk')*.4*Combat.CC.DMG_SCALE));
  use(B,{type:'skill',id:'poison',quality:1});
  assert.equal(foe.st.poison.stacks,3);
});
test('older saves adopt new class HP while keeping the health ratio and progression',()=>{
  RPG.init({playerClass:'mage'});const data=RPG.serialize(),me=data.fighters.PLAYER;
  me.maxHp=80;me.hp=40;me.drl=37;me.equip={};me.items={bimbim:2};
  const summoner=Object.values(data.fighters).find(f=>f.classId==='summoner');
  summoner.maxHp=110;summoner.hp=55;
  RPG.load(data);
  assert.equal(RPG.player().maxHp,100);assert.equal(RPG.player().hp,50);
  assert.equal(RPG.get(summoner.id).maxHp,90);assert.equal(RPG.get(summoner.id).hp,45);
  assert.equal(RPG.player().drl,37);assert.deepEqual(RPG.player().items,{bimbim:2});
  const once=RPG.serialize();RPG.load(once);assert.deepEqual(RPG.serialize(),once);
});
test('resuming an older NPC battle updates base stats without discarding commands or resources',()=>{
  RPG.init({playerClass:'fighter',rng:()=>.5});
  const a=RPG.aliveFighters().find(f=>f.classId==='summoner'),b=RPG.aliveFighters().find(f=>f.classId==='mage');
  const B=Combat.create({allies:[a],enemies:[b],autoPlayer:true,rng:()=>.5});
  const data=Combat.snapshot(B),old=data.units[0];
  old.maxHp=110;old.hp=55;old.base={atk:30,def:40,spd:20};old.sp=17;old.rage=31;old.cds={summonSword:2};
  const restored=Combat.restore(data),u=restored.units[0];
  assert.equal(u.hp,45);assert.deepEqual(u.base,{atk:38,def:30,spd:35});
  assert.equal(u.sp,17);assert.equal(u.rage,31);assert.deepEqual(u.cds,{summonSword:2});
  assert.deepEqual(Combat.snapshot(Combat.restore(Combat.snapshot(restored))),Combat.snapshot(restored));
});
test('NPC and tactical AUTO stay within class win-rate limits, priority AUTO completes every matchup',()=>{
  const result=spawnSync(process.execPath,[require.resolve('./combat_balance.cjs'),'--trials','80','--seed','918273','--json'],{encoding:'utf8',windowsHide:true});
  assert.equal(result.status,0,result.stderr);
  const report=JSON.parse(result.stdout);
  for(const sample of report.results)for(const row of sample.rows){
    if(sample.mode==='auto'){
      assert.equal(row.matchups.length,4);
      for(const m of row.matchups)assert(m.trials===80&&m.meanRounds>=1&&m.meanRounds<=24);
      continue;
    }
    assert(row.winRate>=15&&row.winRate<=85,JSON.stringify({mode:sample.mode,level:sample.level,classId:row.classId,winRate:row.winRate}));
  }
});
