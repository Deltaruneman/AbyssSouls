const {test}=require('node:test');
const assert=require('node:assert/strict');
const RPG=require('../src/rpg_core.js'),Combat=require('../src/rpg_combat.js');

function party(){
  RPG.init({playerClass:'fighter'});
  const me=RPG.player(),mate=RPG.get('WIBU');
  mate.trust=2;
  assert(RPG.recruit(mate).ok);
  function battle(enemies,winner='A',allies=[me,mate]){
    const b=Combat.create({allies,enemies});
    b.over=true;b.winner=winner;
    const summary=Combat.settle(b);
    assert.equal(Combat.settle(b),null);
    return summary;
  }
  return {me,mate,battle};
}
test('party splits duel rewards once per battle, keeping the odd point and unique loot with the player',()=>{
  const {me,mate,battle}=party(),foe=RPG.get('TOBY');
  const item=Object.keys(RPG.ITEMS)[0],initial=me.items[item]||0;
  foe.items={[item]:1};
  const result=battle([foe]);
  assert.equal(me.items[item],initial+1);
  assert.deepEqual([me.drl,mate.drl,foe.drl],[34,33,23]);
  assert.deepEqual([me.exp,mate.exp],[15,15]);
  assert.deepEqual([result.duels[0].drl,result.duels[0].lost,result.allyExp[0].drl],[4,7,3]);
  battle([RPG.get('TRONG'),RPG.get('LINH')]);
  assert.deepEqual([me.drl,mate.drl],[41,40]);
  // The first 15 EXP levels the player up, reducing the next award to 20.
  assert.deepEqual([me.exp,mate.exp],[40,40]);
});
test('mini-boss drops stay with the player, shared rewards are conserved',()=>{
  const {me,mate,battle}=party();
  const before=me.components.pipe||0;
  battle(RPG.makeMobGroup('janitor',1));
  assert.deepEqual([me.drl,mate.drl,me.exp,mate.exp],[33,32,19,19]);
  assert.equal(me.components.pipe,before+1);
});
test('The TIU splits tainted points and raw EXP before level caps',()=>{
  const {me,mate,battle}=party();
  battle([RPG.makeTiu(1)]);
  assert.deepEqual([me.taintedDrl,mate.taintedDrl,me.exp,mate.exp],[4,4,28,27]);
  RPG.forceLevel(me,RPG.CFG.MAX_LEVEL);
  battle([RPG.makeTiu(me.level)]);
  assert.equal(mate.exp,27+Math.floor((40+15*me.level)/2));
});
test('solo encounters and losses never pay a nonparticipating or losing ally',()=>{
  const {me,mate,battle}=party();
  battle([RPG.get('TOBY')],'A',[me]);
  assert.deepEqual([me.drl,mate.drl,me.exp,mate.exp],[37,30,30,0]);
  const loss=battle([RPG.get('TRONG')],'E');
  assert.deepEqual([me.drl,mate.drl,me.exp,mate.exp],[28,30,30,0]);
  assert.deepEqual(loss.allyExp,[]);
});
