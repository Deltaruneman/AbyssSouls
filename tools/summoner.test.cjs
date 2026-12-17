const {test}=require('node:test');
const assert=require('node:assert/strict');
const RPG=require('../src/rpg_core.js'),Combat=require('../src/rpg_combat.js');
const skill=id=>({type:'skill',id,quality:1});
const ult=form=>({type:'ultimate',form,quality:1});
const defend={type:'defend'},attack={type:'attack'};
function fixture(two=false){
  RPG.init({playerClass:'summoner',rng:()=>.5});
  const me=RPG.player(),foes=[RPG.get('WIBU')];
  if(two)foes.push(RPG.get('TRONG'));
  RPG.forceLevel(me,8);me.hp=me.maxHp;
  for(const f of foes){
    f.classId='mage';f.maxHp=f.hp=10000;
    f.statsOverride={hp:10000,spd:1,atk:28,def:5};
  }
  const B=Combat.create({allies:[me],enemies:foes,rng:()=>.5});
  const u=B.playerUnit,e=B.units[1];
  const pet=()=>B.units.find(x=>x.owner===u&&x.alive);
  function turn(command,enemy=defend){
    Combat.beginRound(B);u.sp=100;
    for(const t of B.units.filter(t=>t.side==='E'))t.action=enemy;
    assert(Combat.submit(B,u.uid,command).ok,JSON.stringify(command));
    return Combat.runRound(B).events;
  }
  return {B,u,e,pet,turn};
}
test('pact metadata, cooldowns, lockouts and 3-seal cap',()=>{
  const {B,u,pet,turn}=fixture();
  assert.deepEqual(RPG.getSkills(u.f).map(s=>[s.cost,s.cd]),[[20,2],[25,2],[35,4],[45,5]]);
  u.sp=100;assert.equal(Combat.submit(B,u.uid,skill('fusion')).reason,'pact');
  turn(skill('summonSword'));
  assert.equal(u.sp,85);assert.equal(u.cds.summonSword,2);
  assert.equal(Combat.submit(B,u.uid,skill('fusion')).reason,'pact');
  for(let i=0;i<4;i++)turn(attack);
  assert.equal(u.seals,3);
  const events=turn(skill('summonSword'));
  assert.equal(events.find(e=>e.type==='cast').skillName,'Truy Sát');
  assert.equal(events.filter(e=>e.type==='damage'&&e.src===pet().uid).length,2);
  turn(skill('fusion'));assert.equal(u.seals,1);
  assert.equal(Combat.submit(B,u.uid,skill('summonGuard')).reason,'pact');
});
test('mark selects the same target, sword kills grant a seal and loss breaks the link',()=>{
  const {B,u,e,pet,turn}=fixture(true);
  turn(skill('summonSword'));
  const second=B.units[2];e.hp=200;
  const events=turn({...attack,target:second.uid});
  assert.equal(u.mark,second.uid);
  assert.equal(events.find(x=>x.type==='damage'&&x.src===pet().uid).dst,second.uid);
  second.hp=1;
  turn(defend);assert.equal(u.seals,2);
  pet().hp=1;pet().st.burn={turns:1,dmg:3};u.rage=10;
  turn(defend);assert(!pet());assert.equal(u.rage,25);assert.equal(u.seals,0);
});
for(const kind of ['sword','guard'])test('fusion inherits '+kind+', extends once and reverts without a heal',()=>{
  const {u,pet,turn}=fixture();
  turn(skill(kind==='sword'?'summonSword':'summonGuard'));
  const s=pet();s.hp=Math.round(s.hp*.5);u.seals=2;
  turn(skill('fusion'));assert.equal(pet(),s);
  assert.equal(s.kind,'swordsman');assert.equal(s.origin,kind);assert.equal(s.taunt,kind==='guard');
  assert.equal(s.atkPct,1.2);assert.equal(s.maxHp,u.maxHp);assert.equal(s.fusionTurns,2);
  assert(Math.abs(s.hp/s.maxHp-.5)<.02);
  turn(skill('legion'));assert.equal(s.fusionTurns,2);
  turn(defend);turn(defend);
  assert.equal(s.kind,kind);assert.equal(s.origin,null);assert.equal(s.hasRage,false);
  assert(Math.abs(s.hp/s.maxHp-.5)<.02);
});
test('guard blocks, reflects and bashes, bastion and owner defense reduce damage',()=>{
  const {B,u,pet,turn}=fixture();
  turn(skill('summonGuard'));
  const s=pet();
  const damage=events=>events.find(e=>e.type==='damage'&&e.dst===s.uid).amount;
  const first=turn(attack,attack);
  assert.equal(u.seals,2);
  assert.equal(first.find(e=>e.type==='damage'&&e.src===s.uid).amount,Math.round(damage(first)*.25));
  assert(damage(turn(defend,attack))<damage(first));
  assert(damage(turn(skill('summonGuard'),attack))<damage(first));
  assert.equal(Combat.attackChoices(B,u)[0].name,'Phản Kích');
  assert(turn({...attack,style:'command'}).some(e=>e.type==='damage'&&e.src===s.uid));
});
test('legion grants a full sword and two seals, fires five blades or shields the team',()=>{
  const {B,u,pet,turn}=fixture();
  turn(skill('legion'));assert.equal(u.seals,2);assert.equal(pet().hp,pet().maxHp);
  u.cds.legion=0;
  assert.equal(turn(skill('legion')).filter(e=>e.type==='damage'&&e.skill==='legion').length,5);
  turn(skill('summonGuard'));u.cds.legion=0;
  turn(skill('legion'));
  for(const x of B.units.filter(x=>x.side==='A'))assert.equal(x.barrier,Math.round(x.maxHp*.35));
  const hp=pet().hp,shield=pet().barrier;
  turn(defend,attack);assert.equal(pet().hp,hp);assert(pet().barrier<shield);
});
test('Void without a familiar offers exactly two forms, failure cancels and skip scales damage',()=>{
  const {B,u,pet,turn}=fixture();
  assert.deepEqual(Combat.options(B,u).ultimate.choices.map(c=>c.form),['sword','guard']);
  B.round=1; // Skip the target mage's first-round damage reduction.
  u.rage=100;assert(!Combat.submit(B,u.uid,ult('swordsman')).ok);
  turn({...ult('sword'),quality:0});assert(!pet());assert(!u.voidActive);
  u.rage=100;
  const preview=Combat.previewAction(B,u,ult('sword')).rows[0];
  const events=turn({...ult('sword'),skipped:true},{...attack,target:u.uid});
  const d=events.find(e=>e.type==='damage'&&e.ultimate).amount;
  assert(d>=preview.skipped[0]&&d<=preview.skipped[1],JSON.stringify({d,preview}));
  assert.equal(pet().hp,Math.round(pet().maxHp*.7));
  assert.equal(pet().name,'Hỗn Mang Kiếm');
  assert.equal(turn(defend).filter(x=>x.type==='damage'&&x.src===pet().uid).length,2);
});
test('Void guard heals, shields, reflects 40% and protects its owner even after death',()=>{
  const {u,e,turn,pet}=fixture();
  turn(skill('summonGuard'));pet().hp=10;u.rage=100;
  turn(ult());const s=pet();
  assert.equal(s.hp,10+Math.round(s.maxHp*.5));assert.equal(u.barrier,Math.round(u.maxHp*.3));
  assert.equal(u.st.protected.turns,2);
  s.barrier=0;s.hp=1;const events=turn(attack,attack);
  assert(!pet());assert.equal(u.st.protected.turns,1);
  const d=events.find(x=>x.type==='damage'&&x.dst===s.uid).amount;
  assert.equal(events.find(x=>x.type==='damage'&&x.src===s.uid).amount,Math.round(d*.4));
  e.base.spd=200;u.barrier=0;const hp=u.hp;turn(defend,attack);
  assert.equal(u.hp,hp);assert(!u.st.protected);
});
test('an empty guard pact starts at 70% and its shield does not stack with Legion',()=>{
  const {u,turn,pet}=fixture();
  u.rage=100;
  turn(ult('guard'));
  const s=pet();
  assert.equal(s.name,'Giáp Hư Không');
  assert.equal(s.hp,Math.round(s.maxHp*.7));
  assert.equal(s.barrier,Math.round(s.maxHp*.3));
  turn(skill('legion'));
  assert.equal(s.barrier,Math.round(s.maxHp*.35));
  u.rage=100;
  turn(ult());
  assert.equal(s.barrier,Math.round(s.maxHp*.35));
  assert.equal(s.hp,s.maxHp);
});
test('defending against the evolved sword previews both strikes after one barrier',()=>{
  const {B,u,e,turn,pet}=fixture();
  u.rage=100;
  turn(ult('sword'));e.barrier=3;
  Combat.beginRound(B);
  const preview=Combat.previewAction(B,e,defend).rows.find(r=>r.uid===pet().uid);
  assert.equal(preview.hits,2);
  e.action=defend;u.action=defend;
  const total=Combat.runRound(B).events.filter(x=>x.type==='damage'&&x.src===pet().uid).reduce((n,x)=>n+x.amount,0);
  assert(total>=preview.normal[0]&&total<=preview.normal[1]);
});
test('Void knight persists, sweeps both targets and releases a separate rage attack',()=>{
  const {B,u,pet,turn}=fixture(true);
  turn(skill('legion'));turn(skill('fusion'));u.rage=100;
  const s=pet(),events=turn(ult());
  assert.equal(events.filter(e=>e.type==='damage'&&e.ultimate).length,2);
  assert(s.hasRage);assert.equal(s.fusionTurns,0);
  s.rage=90;
  assert.equal(turn(defend).filter(e=>e.type==='damage'&&e.skill==='voidSlash').length,2);
  assert.equal(s.rage,0);
  const saved=Combat.snapshot(B),restored=Combat.restore(saved);
  assert.deepEqual(Combat.snapshot(restored),saved);
  assert.equal(restored.units.find(x=>x.pact).owner,restored.playerUnit);
});
test('a command spends the target barrier only once in preview and combat',()=>{
  const {B,u,e,turn}=fixture();
  turn(skill('summonSword'));
  B.round=2;
  const command={...attack,style:'command',target:e.uid};
  const preview=()=>Combat.previewAction(B,u,command).rows[0];
  const before=preview();
  e.barrier=5;
  const after=preview();
  assert.equal(after.hits,2);
  assert.deepEqual(after.normal,before.normal.map(n=>n-5));
  assert.equal(e.barrier,5);
  const damage=turn(command,attack).filter(ev=>ev.type==='damage'&&ev.dst===e.uid);
  assert.equal(e.barrier,0);
  const total=damage[0].amount+damage[1].amount;
  assert(total>=after.normal[0]&&total<=after.normal[1]);
});
test('an old two-summon battle migrates once and retains proportional health and cooldowns',()=>{
  const {B,turn}=fixture();
  turn(skill('summonSword'));
  const data=Combat.snapshot(B),s=data.units.find(x=>x.pact);
  delete s.pact;
  s.hp=10;s.maxHp=40;
  data.units.push({...s,kind:'guard',uid:'u'+data.nextUid++,hp:50,maxHp:80});
  data.units[0].cds.manaTransfer=2;
  const restored=Combat.restore(data),u=restored.playerUnit;
  const pets=restored.units.filter(x=>x.owner===u&&x.alive);
  assert.equal(pets.length,1);
  assert.equal(pets[0].kind,'swordsman');
  assert.equal(pets[0].hp,Math.round(u.maxHp*.5));
  assert.equal(pets[0].fusionTurns,3);
  assert.equal(u.cds.fusion,2);
  assert(!('manaTransfer' in u.cds));
  const save=Combat.snapshot(restored);
  assert.deepEqual(Combat.snapshot(Combat.restore(save)),save);
});
