const assert=require('node:assert/strict');
module.exports=async function({evaluate,key,click,waitFor,screenshot,send,sleep,finishDialogue}){
  const original=await evaluate(`localStorage.getItem('uit_savegame_v2')`),base=JSON.parse(original);
  const data=structuredClone(base);Object.assign(data.state,{playerRoom:'A',tdRoom:'A',tdX:6,tdY:4.5,introPending:false,tiuOn:false,tiuChase:{active:false,rooms:0,cooldownUntil:0},npcWorld:undefined,npcApproach:undefined,monsterRoom:'E',guardians:{},activeEvents:{},scavenge:{},gameMinutes:20,nextNpcMoveAt:1000,npcRoom:{WIBU:'A',LINH:'A',TRONG:'FIELD',TOBY:'FIELD'},worldActors:{WIBU:{room:'A',x:5.5,y:4.5,to:null,idle:100},LINH:{room:'A',x:6.5,y:4.5,to:null,idle:100}},duelDone:{WIBU:true,LINH:true}});
  async function load(fixture){
    await evaluate(`S.running=false;localStorage.setItem('uit_savegame_v2',${JSON.stringify(JSON.stringify(fixture))})`);
    await send('Page.reload');await waitFor(`typeof TiuGame!=='undefined'`);await click('#continueBtn');await waitFor(`TiuGame.canExplore() && RoomTiles.status().lastRoom==='A'`);await sleep(100);
  }
  async function probe(){
    await evaluate(`window.npcProbe=NPCWorld.create({RPG,Combat:RPGCombat,maps:TD_MAPS,rooms:Object.fromEntries(Object.entries(TD_MAPS).filter(([k])=>k!=='E_ROOFTOP').map(([k,m])=>[k,{name:m.name,connects:m.exits.map(e=>e.to)}])),rng:()=>.7});npcProbe.ensure(S).nextThink=10000;`);
  }
  await load(data);await probe();
  await evaluate(`window.npcDuel=npcProbe.startFight(S,['WIBU','LINH']);npcDuel.snapshot.units.filter(u=>!u.isSummon).forEach((u,i)=>{u.hp=30+i*10;u.sp=15+i*10;u.rage=40+i*10;});`);
  await waitFor(`document.querySelector('#exploreInteractionText').textContent.includes('Hai NPC')`);await screenshot('npc-duel-world');await key('e','KeyE');
  assert(await evaluate(`document.querySelectorAll('.npcFightCard').length===2`));await screenshot('npc-duel-map-menu');
  await click('#mgFooter [data-back]');await key('Escape');await click('#pauseSaveBtn');
  const saved=await evaluate(`JSON.parse(localStorage.getItem('uit_savegame_v2'))`);assert.equal(saved.state.npcWorld.battles.length,1);
  const snapshot=saved.state.npcWorld.battles[0].snapshot;
  await load(saved);await waitFor(`document.querySelector('#exploreInteractionText').textContent.includes('Hai NPC')`);await key('e','KeyE');
  await evaluate(`window.realGankCreate=RPGCombat.create;RPGCombat.create=function(o){const b=realGankCreate(o);if(o.allies.some(f=>f.isPlayer))window.gankBattle=b;return b;};`);
  await click('#mgFooter button.danger');await waitFor('isBattleActive()');
  assert(await evaluate(`gankBattle.opts.enemies.length===2`));
  for(const old of snapshot.units.filter(u=>!u.isSummon)){
    assert(await evaluate(`(()=>{const u=gankBattle.units.find(u=>u.f?.id===${JSON.stringify(old.fighterId)});return u.hp===${old.hp}&&u.sp===${old.sp}&&u.rage===${old.rage};})()`),'Gank reset NPC combat resources');
  }
  assert(await evaluate(`S.npcWorld.battles.length===0`),'Interrupted duel still active');await screenshot('npc-gank-two-enemies');
  await evaluate(`gankBattle.over=true;gankBattle.winner='A';gankBattle.units.filter(u=>u.side==='E').forEach(u=>{u.hp=0;u.alive=false;})`);
  for(let i=0;i<8;i++){if(await evaluate(`!document.querySelector('#mgModal').classList.contains('hidden')`))break;await key('Enter');}
  await waitFor(`!document.querySelector('#mgModal').classList.contains('hidden')`);await click('#mgFooter button');await finishDialogue();await waitFor('TiuGame.canExplore()');
  assert(await evaluate(`RPG.get('WIBU').npcStats.losses>=1 && RPG.get('LINH').npcStats.losses>=1 && RPG.player().exp>0`));
  // A working NPC exposes the contested incident through both the world and NPC menu.
  await load(data);await probe();
  const eventFixture=await evaluate(`(()=>{S.activeEvents.A={start:20,deadline:200};const g=npcProbe.eventGoal('A');S.npcWorld.tasks.WIBU={room:'A',progress:3};Object.assign(S.worldActors.WIBU,g);S.npcRoom.LINH='FIELD';delete S.worldActors.LINH;const p=[[0,1],[0,-1],[1,0],[-1,0]].map(([x,y])=>[g.x+x,g.y+y]).find(([x,y])=>[0,2,4,9].includes(TD_MAPS.A.tiles[Math.floor(y)]?.[Math.floor(x)]));[S.tdX,S.tdY]=p;return JSON.parse(JSON.stringify({v:2,savedAt:Date.now(),state:S,rpg:RPG.serialize(),story:{flags:{},stage:{},history:[]}}));})()`);
  await load(eventFixture);await waitFor(`document.querySelector('#exploreInteractionText').textContent.includes('sự cố')`);await key('e','KeyE');
  if(await evaluate(`!document.querySelector('#mgTitle').textContent.includes('TRANH CHẤP')`)){
    await evaluate(`Array.from(document.querySelectorAll('#mgFooter button')).find(b=>b.textContent.includes('Tranh chấp sự cố')).click()`);
  }
  await waitFor(`document.querySelector('#mgTitle').textContent.includes('TRANH CHẤP')`);await screenshot('npc-incident-contest');
  const drl=await evaluate(`({p:RPG.player().drl,n:RPG.get('WIBU').drl})`);
  await click('#mgFooter button.primary');await waitFor(`document.querySelector('#mgModal').dataset.minigame==='1'`);
  for(let i=0;i<3;i++)await evaluate(`document.querySelector('.stageCell.odd').click()`);
  await waitFor('TiuGame.canExplore()');assert(await evaluate(`RPG.player().drl===${drl.p+3} && RPG.get('WIBU').drl===${drl.n+3} && RPG.get('WIBU').npcStats.events===1 && !S.activeEvents.A`),'Cooperation duplicated or lost rewards');
  await key('Escape');await click('#pauseSaveBtn');const resolved=await evaluate(`JSON.parse(localStorage.getItem('uit_savegame_v2'))`);
  assert(resolved.rpg.fighters.WIBU.npcStats.events===1);assert(resolved.rpg.fighters.WIBU.activityLog.some(e=>e.text.includes('xử lý sự cố')));
  await evaluate(`S.running=false;localStorage.setItem('uit_savegame_v2',${JSON.stringify(original)})`);await send('Page.reload');await waitFor(`typeof TiuGame!=='undefined'`);await click('#continueBtn');await waitFor('TiuGame.canExplore()');
  console.log('PASS: visible NPC duel, ongoing battle save/reload, gank of two previously challenged NPCs with preserved resources, settlement and shared incident rewards saved.');
};
