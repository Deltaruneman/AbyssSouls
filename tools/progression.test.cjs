const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const RPG=require('../src/rpg_core.js'),Combat=require('../src/rpg_combat.js');
const clone=x=>JSON.parse(JSON.stringify(x));
const oldTalents={atk1:true,atk2:true,atk3:true,def1:true,def2:true,def3:true,sp1:true,sp2:true,sp3:true};
test('fresh fighters have no talent progression and old saves discard it while preserving HP ratio and equipment',()=>{
  RPG.init({playerClass:'fighter'});
  for(const f of Object.values(RPG.serialize().fighters))assert(!Object.hasOwn(f,'talents'));
  const data=RPG.serialize();
  for(const f of Object.values(data.fighters)){f.talents=clone(oldTalents);f.bonusPoints=8;f.maxHp=Math.round(RPG.getStats(f).hp*1.15);f.hp=Math.floor(f.maxHp/2);}
  const original=clone(data);RPG.load(data);
  for(const f of Object.values(RPG.serialize().fighters)){
    const old=original.fighters[f.id];
    assert(!Object.hasOwn(f,'talents'));assert(!Object.hasOwn(f,'bonusPoints'));
    assert.equal(f.maxHp,RPG.getStats(f).hp);assert.equal(f.hp,Math.round(f.maxHp*old.hp/old.maxHp));
    for(const key of ['equip','items','level','exp','drl'])assert.deepEqual(f[key],old[key]);
  }
  const once=RPG.serialize();RPG.load(once);assert.deepEqual(RPG.serialize(),once,'Reload applied HP conversion twice');
  for(const key of ['TALENTS','TALENT_BRANCHES','autoTalents','takeTalent','resetTalents','talentPoints'])assert.equal(RPG[key],undefined);
});
test('retired talents cannot affect stats, resources, damage, defense or survival, even if injected from old data',()=>{
  function run(withOld){
    RPG.init({playerClass:'fighter',rng:()=>.5});const me=RPG.player(),foe=RPG.get('WIBU');
    RPG.forceLevel(me,8);RPG.forceLevel(foe,8);me.hp=me.maxHp;foe.hp=foe.maxHp;
    if(withOld)for(const f of [me,foe]){f.talents=clone(oldTalents);f.bonusPoints=9;}
    const B=Combat.create({allies:[me],enemies:[foe],rng:()=>.5,autoPlayer:true});
    Combat.autoBattle(B);return {log:B.log,units:B.units.map(u=>({hp:u.hp,maxHp:u.maxHp,sp:u.sp,rage:u.rage,cds:u.cds}))};
  }
  assert.deepEqual(run(true),run(false));
});
test('ongoing NPC snapshots shed legacy bonus HP while keeping the battle and resources',()=>{
  RPG.init({playerClass:'fighter'});
  const B=Combat.create({allies:[RPG.get('WIBU')],enemies:[RPG.get('LINH')],autoPlayer:true,rng:()=>.5});
  const data=Combat.snapshot(B);
  for(const u of data.units){u.maxHp=Math.round(u.maxHp*1.15);u.hp=Math.floor(u.maxHp/2);u.sp=17;u.rage=31;u.cds={nimble:2};}
  const restored=Combat.restore(data);
  for(let i=0;i<restored.units.length;i++){
    const u=restored.units[i],old=data.units[i];assert.equal(u.maxHp,RPG.getStats(u.f).hp);
    assert.equal(u.hp,Math.round(old.hp/old.maxHp*u.maxHp));assert.equal(u.sp,17);assert.equal(u.rage,31);assert.deepEqual(u.cds,{nimble:2});
  }
  Combat.autoBattle(restored);assert(restored.over);
});
test('New Game+ keeps the existing ending bonds and items without talent rewards',()=>{
  const source=fs.readFileSync(require.resolve('../src/script.js'),'utf8');
  for(const ending of ['normal','alone','together','tiu','all']){
    RPG.init({playerClass:'fighter'});const old=RPG.player();old.bonds={WIBU:true};old.items.water=2;old.talents=clone(oldTalents);old.bonusPoints=6;
    const ctx={RPG,S:{},ENDINGS:{},addLog(){},resetStory(){},beginNight(){}};
    vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('function startNewGamePlus('),source.indexOf('function endFinal(')),ctx);
    ctx.startNewGamePlus(ending);const me=RPG.player();
    assert.equal(me.level,1);assert.equal(me.items.water,2);assert(!Object.hasOwn(me,'talents'));assert(!Object.hasOwn(me,'bonusPoints'));
    assert.equal(!!me.bonds.WIBU,['normal','together','all'].includes(ending));
  }
});
