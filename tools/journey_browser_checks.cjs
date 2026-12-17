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
  await evaluate("window.companion=RPG.aliveFighters().find(f=>!f.isPlayer&&f.id!=='TOBY');companion.inParty=true;RPG.player().quests={[companion.id]:{step:0,accepted:true}};RPG.player().components.wire=2;RPG.player().components.tape=1;RPG.player().items.water=1;RPG.player().items.bimbim=1");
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
  // Iggy is on the field. A normal fog gate and previous kills cannot finish his quest.
  const dog=structuredClone(base);
  Object.assign(dog.state,{tiuOn:false,opening:false,activeEvents:{},guardians:{FIELD:{kind:'guard',defeated:false}},nextEventAt:999,invulnUntil:999});
  dog.rpg.fighters.TOBY.trust=1;
  dog.rpg.fighters.PLAYER.quests={TOBY:{step:0,accepted:true}};
  dog.rpg.fighters.PLAYER.mobKills=2;
  await evaluate("localStorage.setItem('tiu_tut_done',JSON.stringify({battle:true}))");
  await resume(dog);
  for(const room of ['E','FIELD']){
    await key('m','KeyM');await click('#modal-node-'+room);
    await waitFor("S.playerRoom==='"+room+"' && TiuGame.canExplore()",12000);
  }
  await waitFor("document.querySelector('#pinnedTasks').innerText.includes('Đến gần Iggy')");
  assert(await evaluate("RPG.player().quests.TOBY.step===0&&!S.friendHunter&&!RPG.player().bonds?.TOBY"));
  await waitFor("getComputedStyle(document.querySelector('#travelLoading')).opacity==='0'");
  await screenshot('journey-iggy');
  await evaluate("(()=>{const p=QuestAssets.spot(TD_MAPS.FIELD,5);S.tdX=p[0]+1.5;S.tdY=p[1]+.5;})()");
  await waitFor("S.friendHunter && RPG.player().quests.TOBY.step===1");
  const chase=await evaluate("JSON.parse(localStorage.getItem('uit_savegame_v2'))");
  assert(chase.state.friendHunter);
  await waitFor("Math.hypot(S.friendHunter.x-S.tdX,S.friendHunter.y-S.tdY)<5.5");
  await screenshot('journey-chase');
  const items=await evaluate("RPG.player().items");
  async function fieldBattle(){
    await evaluate(`window.createBattle=RPGCombat.create;RPGCombat.create=function(opts){
      const battle=createBattle(opts);
      if(opts.protectFriend)window.fieldFight=battle;
      return battle;
    }`);
    await waitFor("window.fieldFight && isBattleActive()",12000);
    assert(await evaluate("fieldFight.opts.enemies.length===1 && fieldFight.opts.enemies[0].mobKind==='janitor'"));
    if(!await evaluate("document.querySelector('#pkFast').classList.contains('on')"))await click('#pkFast');
    await waitFor("!!document.querySelector('#pkMenu .fgoAtk')");
  }
  async function winFieldBattle(){
    await evaluate("fieldFight.playerUnit.base.atk=9999;fieldFight.units.find(u=>u.side==='E').hp=1");
    await click('#pkMenu .fgoAtk');await click('#pkMenu .buster');
    await waitFor("RPG.player().mobKills===3",20000);
    assert(await evaluate("!S.guardians.FIELD.defeated && !S.friendHunter"));
    await footer('Tiếp tục');
    await waitFor("!document.querySelector('#vnOverlay').classList.contains('hidden')");
    assert(await evaluate("S.npcRoom.TOBY==='FIELD' && Math.hypot(S.worldActors.TOBY.x-S.tdX,S.worldActors.TOBY.y-S.tdY)<3"));
    for(const text of ['Gâu!','Cuối cùng','Cảm ơn']){
      await waitFor("document.querySelector('#vnText').textContent.includes('"+text+"') && !document.querySelector('#vnText .vnGhost')");
      if(text!=='Cảm ơn')await key('Enter');
    }
    assert(await evaluate("document.querySelector('#vnText').textContent.includes('bảo vệ Iggy') && !document.querySelector('#pinnedTasks').innerText.includes('Bảo vệ Iggy')"));
    await screenshot('journey-toby');
    await finishDialogue();
    await waitFor("JSON.parse(localStorage.getItem('uit_savegame_v2')).rpg.fighters.PLAYER.bonds?.TOBY");
    const saved=await evaluate("JSON.parse(localStorage.getItem('uit_savegame_v2'))");
    assert(saved.story.history.some(line=>line.speaker==='TOBY'&&line.text.includes('Cảm ơn')));
    await resume(saved);
    assert(await evaluate("RPG.player().bonds.TOBY && !S.friendHunter && !document.querySelector('#pinnedTasks').innerText.includes('Chú chó đi lạc')"));
    for(const item of ['bimbim','water'])assert.equal(await evaluate("RPG.player().items."+item),(items[item]||0)+1);
    assert.equal(await evaluate("RPG.get('TOBY').trust"),2);
    assert(await evaluate("RPG.get('TOBY').trustRewards.personalQuest"));
  }
  await fieldBattle();await screenshot('journey-single-boss');
  await winFieldBattle();
  assert(!await evaluate("RPG.get('TOBY').inParty"));
  // Resume mid-chase and lose a real round. Toby joins before any settlement.
  const fullParty=structuredClone(chase);
  Object.assign(fullParty.rpg.fighters.LINH,{inParty:true,trust:2});
  fullParty.state.npcWorld=undefined;
  await resume(fullParty);await fieldBattle();
  assert(await evaluate("RPG.partyAllies()[0]?.id==='LINH'"));
  await evaluate(`fieldFight.playerUnit.hp=1;window.boss=fieldFight.units.find(u=>u.side==='E');
    boss.hp=53;boss.base.atk=999;boss.base.spd=999;boss.action={type:'attack',target:fieldFight.playerUnit.uid}`);
  await click('#pkMenu .fgoAtk');await click('#pkMenu .buster');
  await waitFor("fieldFight.rescued && !!document.querySelector('#pkMenu .fgoAtk')",18000);
  assert(await evaluate("!fieldFight.settled && fieldFight.round===2 && fieldFight.units.some(u=>u.side==='A'&&u.f===RPG.get('TOBY')&&u.action) && RPG.get('TOBY').inParty && boss.hp===53 && !RPG.player().bonds?.TOBY"));
  assert(await evaluate("fieldFight.units.some(u=>u.f===RPG.get('LINH')) && !RPG.get('LINH').inParty"));
  for(const [width,height] of [[1366,640],[1024,768],[1440,900]]){
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    assert(await evaluate(`(()=>{
      const team=document.querySelector('#pkAllySprites'),cards=[...team.querySelectorAll('.duelCard:not(.summon)')];
      return cards.length===3 && cards.every((c,i)=>!i || c.offsetTop>=cards[i-1].offsetTop+cards[i-1].offsetHeight)
        && team.scrollHeight<=team.clientHeight+1 && team.scrollWidth<=team.clientWidth+1;
    })()`),'The three allies should stack without clipping or scrolling at '+width+'x'+height);
  }
  await screenshot('journey-rescue');
  await evaluate("boss.base.atk=1;boss.base.spd=1;boss.action={type:'defend'}");
  await winFieldBattle();
  assert(await evaluate("RPG.partyAllies().length===1&&RPG.get('TOBY').inParty"));
  Object.assign(dog.rpg.fighters.PLAYER,{visited:{FIELD:true,PARK:true},mobKills:1,quests:{TOBY:{step:2}}});
  await resume(dog);
  assert(await evaluate("!RPG.player().bonds?.TOBY && RPG.player().quests.TOBY.step===0 && !S.guardians.PARK"));
  // Previously completed quests receive their missing trust, without duplicate items.
  const completed=structuredClone(dog);
  completed.story.history.push({chapter:1,night:1,speaker:'CHÓ CỦA TOBY',text:'Gâu!'},
    {chapter:1,night:1,speaker:'TOBY',text:'Friend! Lại đây nào! Cảm ơn cậu, Friend.'});
  completed.state.log.unshift({t:'00:00',msg:'🐾 Gâu! Friend chui ra từ sau hàng xe và chạy đến bên bạn.'});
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
  assert(rewarded.story.history.some(l=>l.speaker==='IGGY'&&l.text==='Gâu!'));
  assert(rewarded.story.history.some(l=>l.text==='Iggy! Lại đây nào! Cảm ơn cậu, Friend.'));
  assert(rewarded.state.log.some(l=>l.msg.includes('Gâu! Iggy')));
  rewarded.rpg.fighters.LINH.trust=2;
  await resume(rewarded);
  for(const id of ['WIBU','LINH','TRONG','TOBY'])assert.equal(await evaluate("RPG.get('"+id+"').trust"),2);
  console.log('PASS: prologue, field chase, solo win, Toby rescue with full party, quest trust, legacy compensation and no repeat rewards.');
  const prep=structuredClone(base);
  Object.assign(prep.state,{chapter:2,night:1,tiuOn:false,opening:false,activeEvents:{},npcWorld:undefined});
  delete prep.state.report;
  await resume(prep);await screenshot('journey-ready');await click('#prepareEarlyBtn');await footer('Ở lại');
  await footer('Sẵn sàng');await footer('Kết thúc chuẩn bị');
  assert(await evaluate("!S.running && S.lapeaceDealt && document.querySelector('#winRecap').innerText.includes('Chuẩn bị')"));
  await click('#nextNightBtn');await waitFor("S.chapter===2&&S.night===2&&S.final");
  console.log('PASS: independent opening, legacy invitation removal, recap, message, training, case files, curfew and early finale from older save.');
};
