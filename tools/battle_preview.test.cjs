const {test}=require('node:test');
const assert=require('node:assert/strict');
const RPG=require('../src/rpg_core.js'),Combat=require('../src/rpg_combat.js');

function fixture(cls){
  RPG.init({playerClass:cls});
  const me=RPG.player(),enemy=RPG.get('WIBU');
  RPG.forceLevel(me,8);
  enemy.hp=enemy.maxHp=10000;
  enemy.statsOverride={hp:10000,atk:1,def:15,spd:1};
  const B=Combat.create({allies:[me],enemies:[enemy]});
  const u=B.playerUnit,t=B.units[1];
  B.round=1;u.sp=u.rage=100;u.base.spd=150;
  t.action={type:'attack',target:u.uid};
  return {B,u,t};
}
test('inspecting all five skill sets never rolls RNG, changes the board or reveals affinities',()=>{
  for(const cls of Object.keys(RPG.CLASSES)){
    const {B,u}=fixture(cls);
    const state=JSON.stringify(B);
    Combat.setRng(()=>assert.fail('preview rolled RNG'));
    for(const a of [{type:'attack'},{type:'ultimate'},...Combat.attackChoices(B,u).map(s=>({type:'attack',style:s.id})),
      ...RPG.getSkills(u.f).map(s=>({type:'skill',id:s.id}))]){
      const result=Combat.previewAction(B,u,a);
      assert(!JSON.stringify(result).includes('null'),JSON.stringify(a));
      assert.equal(JSON.stringify(B),state);
    }
  }
});
test('preview bounds match actual rolls with guard, multiple hits, runes, statuses and Ultimate QTE',()=>{
  for(const [cls,action] of [
    ['fighter',{type:'attack'}],['fighter',{type:'attack',style:'heavy'}],
    ['assassin',{type:'attack',style:'flurry'}],['mage',{type:'attack',style:'detonate'}],
    ['mage',{type:'skill',id:'fireball'}],['mage',{type:'skill',id:'windSpirit'}],
    ['healer',{type:'skill',id:'toxicBlast'}],['fighter',{type:'ultimate'}],
    ['healer',{type:'ultimate',quality:.4,skipped:true}]
  ])for(const index of [0,1])for(const crit of [true,false]){
    if(crit&&action.skipped)continue;
    const {B,u,t}=fixture(cls);
    Object.assign(u,{guardReady:true,runes:3,runeTarget:t.uid,spirit:{age:3}});
    u.f.darkDetermination=true;
    t.f.classId='mage';t.st.freeze={turns:2};t.st.poison={stacks:2,dmg:4,turns:3};
    const r=Combat.previewAction(B,u,action).rows[0];
    const rolls=[.5,.5,index,crit?0:.999,index,crit?0:.999];
    Combat.setRng(()=>rolls.shift()??.999);
    assert(Combat.submit(B,u.uid,action).ok);
    const actual=Combat.runRound(B).events.filter(ev=>ev.type==='damage'&&ev.src===u.uid).reduce((sum,ev)=>sum+ev.amount,0);
    const expected=(action.skipped?r.skipped:crit?r.critical:r.normal)[index];
    assert.equal(actual,expected,cls+' '+JSON.stringify(action));
  }
});
test('healing respects missing HP, poison respects stacks and an Ultimate cannot spend the last HP',()=>{
  const {B,u,t}=fixture('healer');
  u.hp=u.maxHp-2;
  assert.deepEqual(Combat.previewAction(B,u,{type:'skill',id:'blessing'}).rows[0].heal,
    {amount:Math.round(u.maxHp*.25),actual:2});
  t.st.poison={stacks:2,dmg:4,turns:2};
  const poison=Combat.previewAction(B,u,{type:'skill',id:'plague'}).rows[0].poison;
  assert.equal(poison.stacks,3);
  assert.equal(poison.damage,Math.round(u.base.atk*.4*Combat.CC.DMG_SCALE)*3);
  const f=fixture('fighter');f.u.hp=1;
  assert.equal(Combat.previewAction(f.B,f.u,{type:'ultimate'}).facts[0][1],'0 HP');
});
test('defense and counter assume an ordinary attack without reading the enemy plan',()=>{
  for(const action of [{type:'defend'},{type:'skill',id:'counter'}]){
    const {B,u,t}=fixture('fighter');
    t.base.atk=100;
    t.action={type:'ultimate'};
    const expected=Combat.previewAction(B,u,action).rows[0].normal;
    t.action={type:'attack',target:u.uid};
    assert.deepEqual(Combat.previewAction(B,u,action).rows[0].normal,expected);
    Combat.setRng(()=>.999);
    assert(Combat.submit(B,u.uid,action).ok);
    const hit=Combat.runRound(B).events.find(e=>e.type==='damage');
    assert.equal(hit.amount,expected[1]);
    assert.equal(hit.dst,action.type==='defend'?u.uid:t.uid);
  }
});
test('single target and area previews honor taunt, immunity and the target actually selected',()=>{
  const {B,u,t}=fixture('mage');
  const guard={...t,uid:'guard',taunt:true,st:{immune:{turns:1}}};
  B.units.push(guard);
  const attack=Combat.previewAction(B,u,{type:'attack'}).rows;
  assert.equal(attack.length,1);assert.equal(attack[0].uid,'guard');
  assert.deepEqual(attack[0].normal,[0,0]);
  const fire=Combat.previewAction(B,u,{type:'skill',id:'fireball'}).rows;
  assert.equal(fire.length,2);assert(fire[0].normal[0]>0);
  guard.taunt=false;
  assert.deepEqual(Combat.previewAction(B,u,{type:'attack',target:t.uid}).rows.map(r=>r.uid),[t.uid]);
});
