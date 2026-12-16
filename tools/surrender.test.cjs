const {test}=require('node:test'),assert=require('node:assert/strict');
const RPG=require('../src/rpg_core.js'),Combat=require('../src/rpg_combat.js');

function fixture(enemies,points=30,opts={}){
  RPG.init({playerClass:'fighter',rng:()=>.5});
  const me=RPG.player();me.drl=points;
  const B=Combat.create({allies:[me],enemies:enemies(),rng:()=>.8,...opts});
  Combat.beginRound(B);
  return B;
}
const npc=()=>[RPG.get('WIBU')];
for(const [name,enemies,points,loss,opts] of [
  ['challenge',npc,30,7,{challenge:true}],
  ['two enemies',()=>[RPG.get('TRONG'),RPG.get('LINH')],30,12],
  ['low score',npc,3,1],['no points',npc,0,0],
  ['guardian',()=>[RPG.makeMob('guard',1)],30,3],
  ['guardian last point',()=>[RPG.makeMob('guard',1)],1,1],
  ['TIU',()=>[RPG.makeTiu(1)],30,5],
  ['TIU low score',()=>[RPG.makeTiu(1)],2,2],
  ['final',()=>[RPG.makeTiu(1)],30,5,{final:true}],
  ['rooftop',()=>{RPG.player().items.dark_core=1;return [RPG.makeEscapedOne(1)];},30,1,{escapedOne:true}]
]){
  test('surrender preview matches one settlement · '+name,()=>{
    const B=fixture(enemies,points,opts),me=RPG.player(),hp=me.hp;
    assert.equal(Combat.surrenderLoss(B),loss);
    assert.equal(me.drl,points);assert(!B.over);
    assert(Combat.surrender(B));assert(!Combat.surrender(B));
    const summary=Combat.settle(B);
    assert.equal(summary.winner,'E');assert.equal(summary.duels.reduce((n,d)=>n+d.lost,0),loss);
    assert.equal(Combat.settle(B),null);assert.equal(me.drl,points-loss);
    assert.equal(me.hp,hp);assert.equal(me.exp,0);assert(!me.taintedDrl);
    if(opts?.escapedOne)assert.equal(me.escapedOutcome,'lost');
  });
}
test('surrender is unavailable after committing an action and during AI simulation',()=>{
  const B=fixture(npc);
  assert(Combat.submit(B,B.playerUnit.uid,{type:'defend'}).ok);
  assert(!Combat.surrender(B));assert(!B.over);
  assert(!Combat.surrender(fixture(npc,30,{autoPlayer:true})));
});
