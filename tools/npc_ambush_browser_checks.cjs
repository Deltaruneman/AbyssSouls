const assert=require('node:assert/strict');
module.exports=async function({evaluate,key,click,waitFor,screenshot,send,sleep,finishDialogue}){
  const original=await evaluate(`localStorage.getItem('uit_savegame_v2')`),base=JSON.parse(original);
  const fixture=structuredClone(base);Object.assign(fixture.state,{playerRoom:'A',tdRoom:'A',tdX:6,tdY:4.5,introPending:false,tiuOn:false,guardians:{},guardianPending:null,npcApproach:undefined,activeEvents:{},scavenge:{},gameMinutes:20,npcRoom:{WIBU:'A',LINH:'FIELD',TRONG:'FIELD',TOBY:'FIELD'},worldActors:{WIBU:{room:'A',x:5.5,y:4.5,to:null,idle:100}},talked:{},duelDone:{},npcWorld:{v:1,nextId:1,nextThink:10000,battles:[],tasks:{},cooldowns:{},pairs:{},history:[]}});
  fixture.rpg.fighters.WIBU.trust=2;fixture.rpg.fighters.WIBU.dialogueTrustStages={};fixture.story={flags:{},stage:{},history:[]};
  async function load(data){
    await evaluate(`S.running=false;localStorage.setItem('uit_savegame_v2',${JSON.stringify(JSON.stringify(data))})`);
    await send('Page.reload');await waitFor(`typeof TiuGame!=='undefined'`);await click('#continueBtn');await waitFor(`TiuGame.canExplore()&&RoomTiles.status().lastRoom==='A'`);await sleep(100);
  }
  await load(fixture);
  const positions=await evaluate(`(()=>{const probe=NPCWorld.create({RPG,Combat:RPGCombat,maps:TD_MAPS,rooms:{}}),g=probe.eventGoal('A'),p=[[0,1],[0,-1],[1,0],[-1,0]].map(([x,y])=>[g.x+x,g.y+y]).find(([x,y])=>[0,2,4,9].includes(TD_MAPS.A.tiles[Math.floor(y)]?.[Math.floor(x)]));return {g,p};})()`);
  const working=structuredClone(fixture);working.state.activeEvents.A={start:20,deadline:1000};working.state.npcWorld.tasks.WIBU={room:'A',progress:0};working.state.duelDone.WIBU=true;
  Object.assign(working.state.worldActors.WIBU,positions.g);[working.state.tdX,working.state.tdY]=positions.p;
  working.rpg.fighters.WIBU.hp=Math.floor(working.rpg.fighters.WIBU.maxHp*.8);
  await load(working);await key('e','KeyE');await waitFor(`!document.querySelector('#mgModal').classList.contains('hidden')`);
  assert(await evaluate(`Array.from(document.querySelectorAll('#mgFooter button')).some(b=>b.textContent.includes('Đánh lén')&&!b.disabled) && !Array.from(document.querySelectorAll('#mgFooter button')).some(b=>b.textContent.includes('Khiêu chiến'))`),'Working NPC did not offer direct sneak attack after an earlier challenge');
  await screenshot('npc-working-sneak-action');
  await evaluate(`window.ambushCreate=RPGCombat.create;RPGCombat.create=function(o){if(o.playerSneak)window.sneakBefore={hp:o.enemies[0].hp,playerHp:o.allies[0].hp};const b=ambushCreate(o);if(o.playerSneak)window.sneakBattle=b;return b;};Array.from(document.querySelectorAll('#mgFooter button')).find(b=>b.textContent.includes('Đánh lén')).click()`);
  await waitFor(`isBattleActive()&&window.sneakBattle`);
  assert(await evaluate(`(()=>{const e=sneakBattle.units.find(u=>u.side==='E');return sneakBattle.opts.playerSneak&&!sneakBattle.opts.challenge&&e.hp===Math.max(1,sneakBefore.hp-Math.ceil(sneakBefore.hp*.25))&&e.mods.filter(m=>['atk','def'].includes(m.stat)&&m.turns===2&&m.amount<=0).length===2&&!sneakBattle.playerUnit.st.stun&&sneakBattle.playerUnit.hp===sneakBefore.playerHp;})()`),'Sneak attack failed to weaken the opponent or penalized the player');
  const checkpoint=await evaluate(`JSON.parse(localStorage.getItem('uit_savegame_v2'))`);assert(checkpoint.state.npcWorld.tasks.WIBU,'Reload checkpoint lost the NPC job before the interrupted player battle');
  await load(checkpoint);assert(await evaluate(`!!S.npcWorld.tasks.WIBU && RPG.get('WIBU').hp===${checkpoint.rpg.fighters.WIBU.hp}`));
  // Ordinary challenges remain one per night, and a win costs one trust.
  await load(fixture);await key('e','KeyE');await click('#mgFooter button.danger');
  assert(await evaluate(`document.querySelector('#mgBody').textContent.includes('giảm 1 Tin tưởng')`));
  await evaluate(`window.challengeCreate=RPGCombat.create;RPGCombat.create=function(o){const b=challengeCreate(o);if(o.challenge)window.challengeBattle=b;return b;}`);
  await click('#mgFooter button.primary');await finishDialogue();await waitFor(`isBattleActive()&&window.challengeBattle`);
  await evaluate(`challengeBattle.over=true;challengeBattle.winner='A';challengeBattle.units.filter(u=>u.side==='E').forEach(u=>{u.hp=0;u.alive=false;})`);
  for(let i=0;i<12;i++){if(await evaluate(`!document.querySelector('#mgModal').classList.contains('hidden')`))break;await key('Enter');}
  await waitFor(`!document.querySelector('#mgModal').classList.contains('hidden')`);
  assert(await evaluate(`RPG.get('WIBU').trust===1 && document.querySelector('#mgBody').textContent.includes('−1')`),'Winning a challenge did not remove exactly one trust');
  await click('#mgFooter button');await finishDialogue();await waitFor('TiuGame.canExplore()');await key('Escape');await click('#pauseSaveBtn');
  const won=await evaluate(`JSON.parse(localStorage.getItem('uit_savegame_v2'))`);assert.equal(won.rpg.fighters.WIBU.trust,1);assert(won.state.duelDone.WIBU);
  await load(won);await key('e','KeyE');assert(await evaluate(`Array.from(document.querySelectorAll('#mgFooter button')).some(b=>b.textContent.includes('Khiêu chiến')&&b.disabled)`),'Ordinary challenge remained repeatable');
  const conversation=structuredClone(fixture);conversation.rpg.fighters.WIBU.trust=0;
  await load(conversation);await key('e','KeyE');await click('#mgFooter button.primary');await finishDialogue();await waitFor('TiuGame.canExplore()');
  assert(await evaluate(`RPG.get('WIBU').trust===1&&RPG.get('WIBU').dialogueTrustStages['1']===true`),'First conversation did not award trust');
  await key('Escape');await click('#pauseSaveBtn');const talked=await evaluate(`JSON.parse(localStorage.getItem('uit_savegame_v2'))`);assert.equal(talked.rpg.fighters.WIBU.trust,1);assert(talked.rpg.fighters.WIBU.dialogueTrustStages['1']);
  await evaluate(`S.running=false;localStorage.setItem('uit_savegame_v2',${JSON.stringify(original)})`);await send('Page.reload');await waitFor(`typeof TiuGame!=='undefined'`);await click('#continueBtn');await waitFor('TiuGame.canExplore()');
  console.log('PASS: direct sneak action while NPC repairs, weakness on enemy only, safe NPC restore, challenge win -1 trust, challenge lock, first-conversation trust and persistence.');
};
