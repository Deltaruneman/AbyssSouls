const {test}=require('node:test'),assert=require('node:assert/strict');
const RPG=require('../src/rpg_core.js'),Combat=require('../src/rpg_combat.js');
function fixture(cls='assassin',level=8){
  RPG.init({playerName:'AI test',playerClass:cls});
  const me=RPG.player(),foe=RPG.get('WIBU');RPG.forceLevel(me,level);RPG.forceLevel(foe,level);
  me.hp=me.maxHp;foe.hp=foe.maxHp;me.items={};foe.items={};
  const B=Combat.create({allies:[me],enemies:[foe],rng:()=>.5,aiLevel:2});
  return {B,u:B.playerUnit,e:B.units.find(u=>u.side==='E')};
}
test('assassin base stats and Trace on apply the requested balance at runtime',()=>{
  const {B,u}=fixture('assassin',1);
  assert.deepEqual(RPG.CLASSES.assassin.base,{hp:65,atk:62,def:11,spd:70});
  Combat.beginRound(B);B.units.find(x=>x.side==='E').action={type:'defend'};
  const before=Combat.eff(u,'atk');
  assert(Combat.submit(B,u.uid,{type:'skill',id:'nimble',quality:1}).ok);Combat.runRound(B);
  assert.equal(Combat.eff(u,'atk'),before+10);
});
test('AI selects a lethal basic attack without spending stamina or full rage',()=>{
  const {B,u,e}=fixture();u.rage=100;e.hp=1;
  const before=JSON.stringify({hp:u.hp,sp:u.sp,rage:u.rage,mods:u.mods,cds:u.cds});
  const a=Combat.aiChoose(B,u);
  assert.equal(a.type,'attack');assert.equal(a.style,undefined);assert.equal(a.target,e.uid);
  assert.equal(JSON.stringify({hp:u.hp,sp:u.sp,rage:u.rage,mods:u.mods,cds:u.cds}),before,'Planning mutates state');
});
test('AI avoids immune targets while respecting taunt',()=>{
  const {B,u,e}=fixture();const f=RPG.get('TRONG');RPG.forceLevel(f,8);f.hp=f.maxHp;f.items={};
  const fight=Combat.create({allies:[u.f],enemies:[e.f,f],rng:()=>.5,aiLevel:2});
  const a=fight.playerUnit,targets=fight.units.filter(x=>x.side==='E');
  targets[0].st.immune={turns:2};targets[1].hp=1;
  assert.equal(Combat.aiChoose(fight,a).target,targets[1].uid);
  targets[0].taunt=true;
  const action=Combat.aiChoose(fight,a);
  if(action.target)assert.equal(action.target,targets[0].uid);
});
test('AI heals in danger, cleanses stacked poison and recovers exhausted stamina',()=>{
  let {B,u}=fixture('healer');u.hp=1;
  let action=Combat.aiChoose(B,u);assert.equal(action.type,'skill');assert.equal(action.id,'blessing');
  ({B,u}=fixture('fighter'));u.f.items.antidote=1;u.st.poison={turns:3,stacks:3,dotPower:.5};
  action=Combat.aiChoose(B,u);assert(['antidote','lastStand'].includes(action.id),JSON.stringify(action));
  Combat.beginRound(B);B.units.find(x=>x.side==='E').action={type:'defend'};
  Combat.submit(B,u.uid,action);Combat.runRound(B);assert.equal(u.st.poison,undefined);
  ({B,u}=fixture('mage'));u.sp=0;
  assert.equal(Combat.aiChoose(B,u).type,'defend');
});
test('AI detonates built runes and fuses a sword only when seals are available',()=>{
  let {B,u,e}=fixture('mage',3);u.runes=3;u.runeTarget=e.uid;u.cds={fireball:9,iceWall:9};
  let action=Combat.aiChoose(B,u);assert.equal(action.type,'attack');assert.equal(action.style,'detonate');
  ({B,u,e}=fixture('summoner',5));
  Combat.beginRound(B);e.action={type:'defend'};
  Combat.submit(B,u.uid,{type:'skill',id:'summonSword',quality:1});Combat.runRound(B);
  assert.equal(Combat.aiChoose(B,u).type,'attack');
  u.seals=2;
  action=Combat.aiChoose(B,u);assert.equal(action.type,'skill');assert.equal(action.id,'fusion');
  Combat.beginRound(B);e.action={type:'defend'};Combat.submit(B,u.uid,action);Combat.runRound(B);
  assert(B.units.some(x=>x.alive&&x.owner===u&&x.kind==='swordsman'));
});
test('AI preserves Trace on and can recover from an empty pact with a full rage bar',()=>{
  const {B,u}=fixture('assassin',1);u.mods.push({stat:'atk',amount:10,turns:2});
  assert.notEqual(Combat.aiChoose(B,u).id,'nimble');
  const f=fixture('summoner');f.u.rage=100;
  const choice=Combat.aiChoose(f.B,f.u);
  assert.equal(choice.type,'ultimate');assert.equal(choice.form,'sword');
});
