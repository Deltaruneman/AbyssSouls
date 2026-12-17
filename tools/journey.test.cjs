const {test}=require('node:test');
const assert=require('node:assert/strict');
const RPG=require('../src/rpg_core.js'),Combat=require('../src/rpg_combat.js'),Auto=require('../src/battle_auto.js');

test('duel preview and settlement round down for both player and NPC',()=>{
  for(const points of [30,35])for(const playerLoses of [true,false]){
    RPG.init({playerClass:'fighter'});
    const pair=[RPG.player(),RPG.get('TOBY')];
    const [winner,loser]=playerLoses?pair.reverse():pair;
    loser.drl=points;
    const start=winner.drl,expected=points===30?7:8;
    assert.deepEqual(RPG.duelPoints(loser),{gain:expected,lost:expected});
    RPG.resolveDuel(winner,loser);
    assert.equal(winner.drl-start,expected);
    assert.equal(loser.drl,points-expected);
  }
});
test('elimination explains points, experience or draw using the bottom two before removal',()=>{
  for(const reason of ['points','experience','draw']){
    RPG.init({playerClass:'mage'});
    const [a,b]=RPG.aliveFighters();
    a.drl=23;b.drl=reason==='points'?24:23;
    b.exp=reason==='experience'?1:0;
    const out=RPG.eliminateLowest();
    assert.equal(out.reason,reason);
    assert.deepEqual(new Set([out.eliminated,out.runnerUp]),new Set([a,b]));
    if(reason!=='draw')assert.equal(out.eliminated,a);
    assert(out.runnerUp.alive);
  }
});

function match(cls,opponent,level=1){
  RPG.init({playerClass:cls,rng:()=>.5});
  const me=RPG.player(),foe=RPG.aliveFighters().find(f=>f.classId===opponent);
  RPG.forceLevel(me,level);
  const B=Combat.create({allies:[me],enemies:[foe],rng:()=>.5});
  return {B,u:B.playerUnit,e:B.units.find(x=>x.side==='E')};
}
function turn({B,u,e},command,foe={type:'defend'}){
  Combat.beginRound(B);
  e.action=foe;
  assert(Combat.submit(B,u.uid,command||Auto.choose(B,u,RPG,Combat)).ok);
  Combat.runRound(B);
}
test('fighter can time guard against faster poison and remove one stack without stacking attack buffs',()=>{
  const m=match('fighter','healer'),{u}=m;
  turn(m,{type:'defend'},{type:'skill',id:'poison',quality:1});
  assert.equal(u.hp,u.maxHp);assert.equal(u.st.poison,undefined);
  assert.equal(u.mods.find(x=>x.detox).amount,9);
  u.st.poison={stacks:2,turns:3,dmg:1};
  turn(m,{type:'defend'});
  assert.equal(u.st.poison.stacks,1);
  assert.equal(u.mods.filter(x=>x.detox).length,1);
});
test('mage ward reduces only first-round direct damage',()=>{
  const m=match('mage','healer'),{u}=m;
  const strike=()=>{const hp=u.hp;turn(m,{type:'defend'},{type:'attack',target:u.uid});return hp-u.hp;};
  const first=strike(),next=strike();
  assert(first>0&&first<next,JSON.stringify({first,next}));
});
test('sword damage scales with seals, not a passive third-round timer',()=>{
  const m=match('summoner','healer'),{u,e}=m;
  turn(m,{type:'skill',id:'summonSword',quality:1});
  const wait=()=>{const hp=e.hp;turn(m,{type:'defend'});return hp-e.hp;};
  e.base.def=0;
  const second=wait();u.seals=3;
  const third=wait(),fourth=wait();
  assert(second<third&&third===fourth,JSON.stringify({second,third,fourth}));
});
test('skill training starts at level three and grants one resource bonus per cast',()=>{
  function cast(level,training){
    const m=match('fighter','assassin',level),{u}=m;
    u.f.training=training;u.sp=50;
    turn(m,{type:'skill',id:'guard',quality:1});
    return [u.rage,u.sp];
  }
  assert.deepEqual(cast(1,'focus'),cast(1));
  const [rage,sp]=cast(3);
  assert.deepEqual(cast(3,'focus'),[rage+12,sp]);
  assert.deepEqual(cast(3,'flow'),[rage,sp+8]);
});
