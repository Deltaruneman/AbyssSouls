const assert=require('node:assert/strict');
module.exports=async function({evaluate,waitFor,key,click,send,screenshot,finishDialogue}){
  const footer=async label=>{
    const index=await evaluate(`Array.from(document.querySelectorAll('#mgFooter button')).findIndex(b=>b.textContent.includes(${JSON.stringify(label)}))`);
    assert(index>=0,'Missing '+label);await click('#mgFooter button:nth-child('+(index+1)+')');
  };
  assert.equal(await evaluate('S.playerRoom'),'A');
  await waitFor("JSON.parse(localStorage.getItem('uit_savegame_v2')).story.history.some(l=>l.text.includes('thua mất 25%'))");
  await evaluate("S.nextEventAt=.05;S.nextMonsterMoveAt=999;S.guardians={}");
  await waitFor("S.activeEvents.A?.opening && S.npcWorld.tasks.TOBY?.progress>0",18000);
  await waitFor("document.querySelector('#nightBrief').textContent.includes('Toby rủ')");
  assert(await evaluate("Number(document.querySelector('#nightBrief').textContent.match(/khoảng (\\d+) phút/)?.[1])<=45"),'Invite must use Toby’s repair time');
  await screenshot('journey-invite');
  // Place this save at the same work station as Toby, then use the normal interaction.
  await key('Escape');await click('#pauseSaveBtn');
  const base=await evaluate("JSON.parse(localStorage.getItem('uit_savegame_v2'))");
  async function resume(d){
    await evaluate(`S.running=false;localStorage.setItem('uit_savegame_v2',${JSON.stringify(JSON.stringify(d))})`);
    await send('Page.reload');await waitFor('typeof TiuGame!=="undefined"');await click('#continueBtn');
    await waitFor('TiuGame.canExplore()');
  }
  base.state.tdX=base.state.worldActors.TOBY.x;base.state.tdY=base.state.worldActors.TOBY.y;
  await resume(base);
  await waitFor('TiuGame.touchState().interaction.length>0');await key('e','KeyE');
  if(await evaluate("document.querySelector('#mgTitle').textContent.includes('GẶP GỠ')"))await footer('Tranh chấp');
  await footer('Cùng sửa');
  for(let i=0;i<3;i++)await click('.stageCell.odd');
  assert(await evaluate("S.report.shared===1 && S.report.events===1 && RPG.player().drl===33 && RPG.get('TOBY').drl===33"));
  await evaluate("S.tiuOn=false;S.gameMinutes=449.95;RPG.player().drl=50");
  await waitFor("document.querySelector('#winRecap').innerText.includes('30 → 50')");
  await screenshot('journey-recap');await click('#nextNightBtn');await finishDialogue();
  await waitFor('S.night===2 && TiuGame.canExplore()');
  await evaluate("S.tiuOn=false;S.request.at=0;RPG.forceLevel(RPG.player(),3)");
  await key('q','KeyQ');await footer('Tin nhắn');await footer('Trả lại');
  assert.equal(await evaluate('S.request.answer'),'returned');
  await key('q','KeyQ');await footer('Luyện kỹ năng');await footer('Tập trung');
  assert(await evaluate("JSON.parse(localStorage.getItem('uit_savegame_v2')).rpg.fighters.PLAYER.training==='focus'"));
  await key('Escape');await key('Escape');await click('#pauseMainMenuBtn');
  await evaluate("localStorage.setItem('tiu_endings',JSON.stringify(['normal']))");
  await click('#archiveBtn');await screenshot('journey-archive');
  assert(await evaluate("!!document.querySelector('.caseFile')&&document.querySelector('.caseFile').innerText.includes('1/5')"));
  await footer('Giới nghiêm');await footer('Chọn nhân vật');await key('Enter');
  await waitFor("document.querySelector('#classPicker').dataset.state==='deck'");
  await key('Enter');await waitFor("document.querySelector('#classPicker').dataset.state==='detail'");
  await key('Tab');await key('Enter');await finishDialogue();await waitFor('TiuGame.canExplore()');
  assert(await evaluate('RPG.player().curfew && S.nightTotalMin===360'));
  const prep=structuredClone(base);
  Object.assign(prep.state,{chapter:2,night:1,tiuOn:false,opening:false,activeEvents:{},npcWorld:undefined});
  delete prep.state.report;
  await resume(prep);await key('q','KeyQ');await footer('Sẵn sàng');await footer('Ở lại');
  await footer('Sẵn sàng');await footer('Kết thúc chuẩn bị');
  assert(await evaluate("!S.running && S.lapeaceDealt && document.querySelector('#winRecap').innerText.includes('Chuẩn bị')"));
  await click('#nextNightBtn');await waitFor("S.chapter===2&&S.night===2&&S.final");
  console.log('PASS: cooperative opening, recap, message, training, case files, curfew and early finale from older save.');
};
