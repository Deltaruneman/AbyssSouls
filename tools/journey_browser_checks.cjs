const assert=require('node:assert/strict');
module.exports=async function({evaluate,waitFor,key,click,send,screenshot,finishDialogue}){
  async function approachGate(){
    await evaluate("(()=>{const p=QuestAssets.spot(TD_MAPS[S.playerRoom]);S.tdX=p[0]+.5;S.tdY=p[1]+.5;})()");
    await waitFor("TiuGame.touchState().interaction.includes('Màn sương')");
  }
  const footer=async label=>{
    const index=await evaluate(`Array.from(document.querySelectorAll('#mgFooter button')).findIndex(b=>b.textContent.includes(${JSON.stringify(label)}))`);
    assert(index>=0,'Missing '+label);await click('#mgFooter button:nth-child('+(index+1)+')');
  };
  assert.equal(await evaluate('S.playerRoom'),'A');
  await waitFor("document.querySelector('#pinnedTasks').offsetWidth>0 && document.querySelector('#pinnedTasks').innerText.includes('La Peace')");
  await click('#tasksToggleBtn');assert(await evaluate("!document.querySelector('#pinnedTasks').offsetWidth"));
  await click('#tasksToggleBtn');
  await waitFor("JSON.parse(localStorage.getItem('uit_savegame_v2')).story.flags.origin");
  const story=await evaluate("JSON.parse(localStorage.getItem('uit_savegame_v2')).story");
  assert.equal(story.flags.mind,'cold');
  for(const line of ['23:00','Năm Đại Trụ','Gâu.','Tình nghĩa không giúp mình','Thua, bạn mất 25%','Ca đêm bắt đầu','Tôi chỉ MÔ PHỎNG']){
    assert(story.history.some(l=>l.text.includes(line)),'Missing opening line '+line);
  }
  assert(await evaluate("!('opening' in S) && S.nextEventAt>12 && RPG.partyAllies().length===0"));
  await evaluate("S.nextEventAt=.05;S.nextMonsterMoveAt=999;S.guardians={}");
  await waitFor("Object.keys(S.activeEvents).length>0",18000);
  assert(await evaluate("!Object.values(S.activeEvents).some(e=>e.opening) && !document.querySelector('#nightBrief').textContent.includes('Toby rủ')"));
  await screenshot('journey-independent-start');
  await key('Escape');await click('#pauseSaveBtn');
  const base=await evaluate("JSON.parse(localStorage.getItem('uit_savegame_v2'))");
  async function resume(d){
    await evaluate(`S.running=false;localStorage.setItem('uit_savegame_v2',${JSON.stringify(JSON.stringify(d))})`);
    await send('Page.reload');await waitFor('typeof TiuGame!=="undefined"');await click('#continueBtn');
    await waitFor('TiuGame.canExplore()');
  }
  // An older pending invitation must neither restart nor assign an ally.
  const pending=structuredClone(base);pending.state.opening=true;pending.state.nextEventAt=12;
  await resume(pending);
  assert(await evaluate("!('opening' in S) && S.nextEventAt>S.gameMinutes+12 && RPG.partyAllies().length===0"));
  const invited=structuredClone(base);
  invited.state.activeEvents.A={start:0,deadline:110,opening:true};
  invited.state.npcWorld.tasks.TOBY={kind:'incident',room:'A',progress:3};
  await resume(invited);
  assert(await evaluate("!S.activeEvents.A && !(S.npcWorld.tasks.TOBY?.kind==='incident'&&S.npcWorld.tasks.TOBY.room==='A') && RPG.partyAllies().length===0"));
  await evaluate("S.tiuOn=false;S.gameMinutes=449.95;RPG.player().drl=50");
  await waitFor("document.querySelector('#winRecap').innerText.includes('30 → 50')");
  await screenshot('journey-recap');await click('#nextNightBtn');await finishDialogue();
  await waitFor('S.night===2 && TiuGame.canExplore()');
  await evaluate("S.tiuOn=false;S.request.at=0;RPG.forceLevel(RPG.player(),3)");
  await waitFor("document.querySelector('#pinnedTaskActions').innerText.includes('Tin nhắn')");
  await screenshot('journey-tasks');
  await evaluate("S.guardians[S.playerRoom]={kind:'guard',defeated:false}");
  await waitFor("document.querySelector('#pinnedTaskActions').innerText.includes('Tìm màn sương')");
  assert(await evaluate("TiuGame.canExplore()"));
  await approachGate();await key('e','KeyE');await footer('Bỏ qua');
  await waitFor("TiuGame.canExplore()");
  await click('#pinnedTaskActions button');await footer('Trả lại');
  assert.equal(await evaluate('S.request.answer'),'returned');
  await waitFor("document.querySelector('#pinnedTaskActions').innerText.includes('Luyện kỹ năng') && !document.querySelector('#pinnedTaskActions').innerText.includes('Tin nhắn')");
  await click('#pinnedTaskActions button');await footer('Tập trung');
  assert(await evaluate("JSON.parse(localStorage.getItem('uit_savegame_v2')).rpg.fighters.PLAYER.training==='focus'"));
  await key('Escape');
  await evaluate("window.companion=RPG.aliveFighters().find(f=>!f.isPlayer&&f.id!=='TOBY');companion.inParty=true;RPG.player().quests[companion.id]={step:0};RPG.player().components.wire=2;RPG.player().components.tape=1;RPG.player().items.water=1;RPG.player().items.bimbim=1");
  await waitFor("Array.from(document.querySelectorAll('#pinnedTaskActions button')).some(b=>b.textContent.includes('Báo cáo'))");
  await click('#pinnedTaskActions button:first-child');await footer('Báo cáo');
  assert(await evaluate('RPG.player().quests[companion.id].step===1'));
  await footer('Đóng');await key('Escape');await click('#pauseMainMenuBtn');
  await evaluate("localStorage.setItem('tiu_endings',JSON.stringify(['normal']))");
  await click('#archiveBtn');await screenshot('journey-archive');
  assert(await evaluate("!!document.querySelector('.caseFile')&&document.querySelector('.caseFile').innerText.includes('1/5')"));
  await footer('Giới nghiêm');await footer('Chọn nhân vật');await key('Enter');
  await waitFor("document.querySelector('#classPicker').dataset.state==='deck'");
  await key('Enter');await waitFor("document.querySelector('#classPicker').dataset.state==='detail'");
  await key('Tab');await key('Enter');await finishDialogue();await waitFor('TiuGame.canExplore()');
  assert(await evaluate('RPG.player().curfew && S.nightTotalMin===360'));
  // Navigate normally with Toby outside the party, including a reload mid-search.
  const dog=structuredClone(base);
  Object.assign(dog.state,{tiuOn:false,opening:false,activeEvents:{},guardians:{},nextEventAt:999,invulnUntil:999});
  dog.rpg.fighters.TOBY.trust=1;
  await evaluate("localStorage.setItem('tiu_tut_done',JSON.stringify({battle:true}))");
  await resume(dog);
  async function travel(room){
    await key('m','KeyM');await click('#modal-node-'+room);
    await waitFor("S.playerRoom==='"+room+"' && TiuGame.canExplore()",12000);
  }
  assert.equal(await evaluate("RPG.player().quests.TOBY.step"),0);
  await travel('E');await travel('FIELD');
  await waitFor("document.querySelector('#pinnedTasks').innerText.includes('Chỗ gửi xe')");
  await waitFor("JSON.parse(localStorage.getItem('uit_savegame_v2')).rpg.fighters.PLAYER.quests?.TOBY.step===1");
  await resume(await evaluate("JSON.parse(localStorage.getItem('uit_savegame_v2'))"));
  await travel('C');await travel('B');await travel('PARK');
  await waitFor("RPG.player().quests.TOBY.step===2 && document.querySelector('#pinnedTasks').innerText.includes('Đã tìm thấy Friend')");
  await screenshot('journey-friend');
  // Keep the battle short but exercise the actual optional challenge and reward path.
  await evaluate(`window.makeBattle=RPGCombat.create;RPGCombat.create=function(opts){
    if(opts.enemies.some(f=>f.mob)&&opts.enemies.length!==1)throw Error('Expected a single mini-boss');
    const battle=makeBattle(opts);
    if(opts.allies.some(f=>f.isPlayer)){
      battle.units.filter(u=>u.side==='E').forEach((u,i)=>{u.hp=i===0?1:0;u.base.atk=1;});
      battle.playerUnit.base.atk=9999;
    }
    return battle;
  }`);
  await approachGate();await key('e','KeyE');await screenshot('journey-fog-confirm');await footer('Bước vào');
  await waitFor("document.querySelector('#pkAuto')?.offsetWidth>0");await screenshot('journey-single-boss');await click('#pkFast');await click('#pkAuto');
  await waitFor("RPG.player().mobKills===1",30000);await footer('Tiếp tục');
  await waitFor("document.querySelector('#pinnedTaskActions').innerText.includes('Báo cáo · Toby')");
  const items=await evaluate("RPG.player().items");
  const trustBefore=await evaluate("RPG.get('TOBY').trust");
  await click('#pinnedTaskActions button:last-child');await footer('Báo cáo');await finishDialogue();
  await waitFor("JSON.parse(localStorage.getItem('uit_savegame_v2')).rpg.fighters.PLAYER.bonds?.TOBY");
  await resume(await evaluate("JSON.parse(localStorage.getItem('uit_savegame_v2'))"));
  assert(await evaluate("RPG.player().bonds.TOBY && !document.querySelector('#pinnedTasks').innerText.includes('Chú chó đi lạc')"));
  for(const item of ['bimbim','water'])assert.equal(await evaluate("RPG.player().items."+item),(items[item]||0)+1);
  assert.equal(await evaluate("RPG.get('TOBY').trust"),Math.min(3,trustBefore+1));
  assert(await evaluate("RPG.get('TOBY').trustRewards.personalQuest"));
  // Legacy saves could have both visits and a victory pending hand-in.
  Object.assign(dog.rpg.fighters.PLAYER,{visited:{FIELD:true,PARK:true},mobKills:1,quests:{TOBY:{step:0}}});
  await resume(dog);await key('q','KeyQ');await footer('Toby');await footer('Báo cáo');await finishDialogue();
  assert(await evaluate("RPG.player().bonds.TOBY && !S.guardians.PARK"));
  // Previously completed quests receive their missing trust, without duplicate items.
  const completed=structuredClone(dog);
  completed.rpg.fighters.PLAYER.bonds={WIBU:true,LINH:true,TRONG:true,TOBY:true};
  completed.rpg.fighters.PLAYER.quests={WIBU:{step:2},LINH:{step:2},TRONG:{step:2},TOBY:{step:3}};
  for(const id of ['WIBU','LINH','TRONG','TOBY']){
    completed.rpg.fighters[id].trust=id==='LINH'?3:1;
    delete completed.rpg.fighters[id].trustRewards?.personalQuest;
  }
  await resume(completed);
  for(const id of ['WIBU','LINH','TRONG','TOBY']){
    assert.equal(await evaluate("RPG.get('"+id+"').trust"),id==='LINH'?3:2);
  }
  assert.deepEqual(await evaluate("RPG.player().items"),completed.rpg.fighters.PLAYER.items);
  await waitFor("JSON.parse(localStorage.getItem('uit_savegame_v2')).rpg.fighters.TOBY.trustRewards?.personalQuest");
  const rewarded=await evaluate("JSON.parse(localStorage.getItem('uit_savegame_v2'))");
  rewarded.rpg.fighters.LINH.trust=2;
  await resume(rewarded);
  for(const id of ['WIBU','LINH','TRONG','TOBY'])assert.equal(await evaluate("RPG.get('"+id+"').trust"),2);
  console.log('PASS: full prologue, dog search, single boss, quest trust reward, legacy compensation and no repeat rewards.');
  const prep=structuredClone(base);
  Object.assign(prep.state,{chapter:2,night:1,tiuOn:false,opening:false,activeEvents:{},npcWorld:undefined});
  delete prep.state.report;
  await resume(prep);await screenshot('journey-ready');await click('#prepareEarlyBtn');await footer('Ở lại');
  await footer('Sẵn sàng');await footer('Kết thúc chuẩn bị');
  assert(await evaluate("!S.running && S.lapeaceDealt && document.querySelector('#winRecap').innerText.includes('Chuẩn bị')"));
  await click('#nextNightBtn');await waitFor("S.chapter===2&&S.night===2&&S.final");
  console.log('PASS: independent opening, legacy invitation removal, recap, message, training, case files, curfew and early finale from older save.');
};
