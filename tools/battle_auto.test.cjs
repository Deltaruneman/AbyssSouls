const assert=require('node:assert/strict'),{test}=require('node:test');
const RPG=require('../src/rpg_core.js'),Combat=require('../src/rpg_combat.js'),Auto=require('../src/battle_auto.js');
function fixture(cls='mage',level=8,opponent){
 RPG.init({playerName:'Auto tester',playerClass:cls});
 const me=RPG.player(),foe=opponent?RPG.aliveFighters().find(f=>f.classId===opponent):RPG.get('WIBU');RPG.forceLevel(me,level);RPG.forceLevel(foe,level);
 me.hp=me.maxHp;foe.hp=foe.maxHp;
 const B=Combat.create({allies:[me],enemies:[foe],rng:()=>.99,maxRounds:12,aiLevel:2});
 return {B,u:B.playerUnit,e:B.units.find(u=>u.side==='E')};
}
test('Auto produces legal commands for all five classes, levels and exhausted/cooldown states without consuming inventory',()=>{
 for(const cls of ['fighter','assassin','mage','healer','summoner'])for(const level of [1,3,8]){
  const {B,u}=fixture(cls,level);u.f.items.bimbim=9;u.f.items.antidote=9;
  const items=JSON.stringify(u.f.items);
  while(!B.over){
   const info=Combat.beginRound(B);
   for(const uid of info.pending){
    const acting=Combat.unit(B,uid),action=Auto.choose(B,acting,RPG,Combat);
    assert(!['item','dialogue'].includes(action.type));
    assert.equal(Combat.submit(B,uid,action).ok,true,cls+' '+JSON.stringify(action));
   }
   Combat.runRound(B);
  }
  assert.equal(JSON.stringify(u.f.items),items,cls+' spent inventory');
 }
});
test('Priority AUTO casts Ultimate, then available skills in descending level order, then attacks',()=>{
 const {B,u,e}=fixture('fighter',8,'assassin');
 Combat.beginRound(B);e.action={type:'ultimate',target:u.uid};u.rage=100;
 assert.equal(Auto.choose(B,u,RPG,Combat).type,'ultimate');
 u.rage=0;u.sp=100;
 for(const id of ['bulwark','lastStand','counter','guard']){
   assert.equal(Auto.choose(B,u,RPG,Combat).id,id);
   u.cds[id]=2;
 }
 assert.deepEqual(Auto.choose(B,u,RPG,Combat),{type:'attack',target:e.uid});
 u.cds={};u.sp=0;assert.equal(Auto.choose(B,u,RPG,Combat).type,'attack');
});
test('Tactical Auto guards against a committed enemy Ultimate and restores exhausted stamina',()=>{
 const {B,u,e}=fixture('mage',8,'assassin');Combat.beginRound(B);e.action={type:'ultimate',target:u.uid};
 assert.equal(Auto.tactical(B,u,RPG,Combat).type,'defend');
 e.action={type:'attack'};u.sp=0;u.cds={};
 assert.equal(Auto.tactical(B,u,RPG,Combat).type,'defend');
});
test('Tactical Auto can pressure an exposed summoner using a non-damaging Ultimate',()=>{
 const {B,u,e}=fixture('fighter',1,'summoner');
 Combat.beginRound(B);e.action={type:'ultimate',form:'guard'};
 const a=Auto.tactical(B,u,RPG,Combat);
 assert.equal(a.style,'heavy');assert.equal(a.target,e.uid);
 assert.equal(Combat.submit(B,u.uid,a).ok,true);
});
test('Auto Ultimate uses the same 70 percent skip rule as a manual QTE skip',()=>{
 const {B,u,e}=fixture();Combat.beginRound(B);u.rage=100;e.action={type:'defend'};
 const a=Auto.choose(B,u,RPG,Combat);assert.equal(a.type,'ultimate');assert.equal(a.quality,.4);assert.equal(a.skipped,true);
 assert.equal(Combat.submit(B,u.uid,a).ok,true);
});
test('Auto does not spend healing items at low health and never selects locked/cooling skills',()=>{
 const {B,u,e}=fixture('fighter',1);Combat.beginRound(B);e.action={type:'defend'};
 u.hp=1;u.f.items.bimbim=5;u.sp=100;RPG.getSkills(u.f).forEach(s=>u.cds[s.id]=9);
 const action=Auto.choose(B,u,RPG,Combat);
 assert.equal(action.type,'attack');assert.equal(Combat.submit(B,u.uid,action).ok,true);assert.equal(u.f.items.bimbim,5);
 B.over=true;assert.equal(Auto.choose(B,u,RPG,Combat),null);
});
