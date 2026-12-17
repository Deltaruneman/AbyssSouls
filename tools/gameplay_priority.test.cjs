const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const RPG=require('../src/rpg_core.js'),Combat=require('../src/rpg_combat.js');
const source=fs.readFileSync(require.resolve('../src/script.js'),'utf8');
const seeded=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
test('standings use the elimination rules and show a tied last place without drawing randomness',()=>{
  RPG.init({playerClass:'fighter'});const me=RPG.player();
  for(const f of RPG.aliveFighters())if(!f.isPlayer)f.exp=1;
  assert.deepEqual(RPG.standing(me),{rank:5,tied:1,total:5,atRisk:true});
  assert.equal(RPG.eliminateLowest().eliminated.id,me.id);
  RPG.init({playerClass:'fighter'});RPG.setRng(()=>{throw Error('Displaying standings consumed randomness');});
  assert.deepEqual(RPG.standing(RPG.player()),{rank:1,tied:5,total:5,atRisk:true});
  RPG.player().drl++;
  assert.deepEqual(RPG.standing(RPG.player()),{rank:1,tied:1,total:5,atRisk:false});
  RPG.setRng(Math.random);
});
test('rank labels include elimination risk',()=>{
  RPG.init({playerClass:'fighter'});for(const f of RPG.aliveFighters())if(!f.isPlayer)f.exp=1;
  const ctx={RPG};vm.createContext(ctx);
  vm.runInContext(source.slice(source.indexOf('function standingText('),source.indexOf('function refreshNightBrief(')),ctx);
  assert.match(ctx.standingText(RPG.player()),/Hạng 5[/]5.*Nguy cơ bị loại/);
});
test('both AI sides commit before speed and defense are resolved, without observing another planned action',()=>{
  RPG.init({playerClass:'fighter'});const [a,b]=RPG.aliveFighters().filter(f=>!f.isPlayer);
  const B=Combat.create({allies:[a],enemies:[b],autoPlayer:true,rng:()=>.5,aiLevel:1});
  Combat.beginRound(B);assert(B.units.every(u=>u.action));
  const plans=B.units.map(u=>JSON.stringify(u.action));Combat.beginRound(B);
  assert.deepEqual(B.units.map(u=>JSON.stringify(u.action)),plans);
  const stunned=B.units[0];stunned.st.stun={turns:1};Combat.beginRound(B);
  assert.equal(stunned.action,null);
});
test('NPC duels stay comparable after swapping sides',()=>{
  const wins=[0,0];
  for(let swap=0;swap<2;swap++)for(let seed=1;seed<=200;seed++){
    const rng=seeded(seed*345679);RPG.init({playerClass:'fighter',rng});
    const [a,b]=['assassin','healer'].map(c=>RPG.aliveFighters().find(f=>f.classId===c));
    const B=Combat.create({allies:[swap?b:a],enemies:[swap?a:b],autoPlayer:true,maxRounds:24,aiLevel:1,rng});
    Combat.autoBattle(B);wins[swap]+=+(B.winner===(swap?'E':'A'));
  }
  assert(Math.abs(wins[0]-wins[1])<=25,JSON.stringify(wins));
});
function travelFixture(time){
  const ctx={S:{gameMinutes:time,nightStartClockMin:0,playerRoom:'B',running:true,paused:false,stamina:0},
    ROOM_DEF:{B:{connects:['CANTEEN']},CANTEEN:{safe:true,name:'Căn tin'}},TRAVEL:{busy:false},RPG,
    moveCost:()=>10,showModal(){ctx.warned=true;},startTravel(){ctx.traveled=true;}};
  vm.createContext(ctx);
  vm.runInContext(source.slice(source.indexOf('const BASE_MOVE_COST_MIN'),source.indexOf('/* ---- Tiến trình: Chapter 1'))+
    source.slice(source.indexOf('function isExhausted()'),source.indexOf('function movePlayerNow(')),ctx);
  return ctx;
}
test('exhaustion warnings use arrival time at both canteen windows and exact closing boundaries',()=>{
  for(const [time,warned] of [[49,true],[50,false],[55,false],[109,false],[110,true],[115,true],[229,true],[230,false],[289,false],[290,true]]){
    const ctx=travelFixture(time);ctx.movePlayer('CANTEEN');
    assert.equal(!!ctx.warned,warned,'departure '+time);assert.equal(!!ctx.traveled,!warned);
  }
  const ctx=travelFixture(115);ctx.movePlayer('CANTEEN',true);assert(ctx.traveled);
});
test('normal nights take 7m30 or 5m, preserving curfew and fixed game-time costs',()=>{
  const ctx={SETTINGS:{storyPace:true}};
  vm.createContext(ctx);
  vm.runInContext(source.match(/const GAME_MINUTES_TOTAL = [^;]+;/)[0]+
    source.slice(source.indexOf('function realMsPerGameMin()'),source.indexOf('/* ---- Căn tin:'))+
    'globalThis.normal=GAME_MINUTES_TOTAL; globalThis.travel=BASE_MOVE_COST_MIN;',ctx);
  assert.equal(ctx.normal,450);
  assert.equal(ctx.travel,10);
  for(const [slow,normal,curfew] of [[true,450000,360000],[false,300000,240000]]){
    ctx.SETTINGS.storyPace=slow;
    assert.equal(Math.round(ctx.normal*ctx.realMsPerGameMin()),normal);
    assert.equal(Math.round(360*ctx.realMsPerGameMin()),curfew);
  }
});
test('transition frames do not advance the clock beyond the fixed travel cost',()=>{
  const ctx={S:{running:true,paused:false,lastTick:0,gameMinutes:55},TRAVEL:{busy:true},
    document:{hidden:false},tdLoop(){},requestAnimationFrame:()=>1};
  vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('let rafId ='),source.indexOf('/* ---- BAD ENDING')),ctx);
  ctx.tick(1000);assert.equal(ctx.S.gameMinutes,55);assert.equal(ctx.S.lastTick,1000);
});
