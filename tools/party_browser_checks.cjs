const assert=require('node:assert/strict');
module.exports=async function({evaluate,key,click,waitFor,screenshot,send,finishDialogue}){
  const saved=await evaluate("localStorage.getItem('uit_savegame_v2')"),fixture=JSON.parse(saved);
  Object.assign(fixture.state,{playerRoom:'A',tdRoom:'A',tdX:4.5,tdY:4.5,tiuOn:false,gameMinutes:20,
    nextMonsterMoveAt:999,nextNpcMoveAt:999,nextEventAt:999,guardians:{},activeEvents:{},scavenge:{},
    talked:{WIBU:true},npcRoom:{WIBU:'A',LINH:'FIELD',TRONG:'FIELD',TOBY:'FIELD'},
    worldActors:{WIBU:{room:'A',x:3.5,y:4.5,idle:999}},
    npcWorld:{v:1,nextId:1,nextThink:999,battles:[],tasks:{},cooldowns:{},pairs:{},history:[]}});
  fixture.rpg.fighters.WIBU.trust=2;
  async function load(data){
    await evaluate(`S.running=false;localStorage.setItem('uit_savegame_v2',${JSON.stringify(data)})`);
    await send('Page.reload');await waitFor("typeof TiuGame!=='undefined'");
    await click('#continueBtn');await waitFor('TiuGame.canExplore()');
  }
  await load(JSON.stringify(fixture));
  await key('e','KeyE');await click('[data-npc-action="recruit"]');await finishDialogue();
  await waitFor("TiuGame.touchState().interaction.includes('Đồng đội')");
  await evaluate('TiuGame.interact()');
  assert(await evaluate(`!document.querySelector('[data-npc-action="talk"]').disabled &&
    !document.querySelector('[data-npc-action="duel"],[data-npc-action="recruit"]')`));
  await click('[data-npc-action="talk"]');await finishDialogue();
  await waitFor('TiuGame.canExplore()');assert.equal(await evaluate("RPG.get('WIBU').trust"),2);
  await evaluate('TiuGame.touchMove(1,0)');await waitFor('S.tdX>6.5');await evaluate('TiuGame.touchMove(0,0)');
  await waitFor('S.worldActors.WIBU.x>5 && Math.abs(S.worldActors.WIBU.x-S.tdX)<1.4');
  await evaluate(`S.monsterRoom='A';S.worldActors.TIU={room:'A',x:10.5,y:6.5,faceX:1,faceY:0,idle:999};
    S.tiuOn=true;S.invulnUntil=0;window.draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
      if(!window.sawVision && this.canvas.id==='tdCanvas' && this.globalCompositeOperation==='screen' &&
         img instanceof HTMLCanvasElement && img.width===img.height){
        const mid=img.width/2,g=img.getContext('2d');
        const pixel=x=>g.getImageData(mid+x,mid,1,1).data;
        const near=pixel(8),far=pixel(48);
        window.sawVision=near[2]>near[0] && near[0]>near[1] && near[3]>far[3] && far[3]>0 && pixel(-40)[3]===0;
      }
      return draw.call(this,img,...args);
    };`);
  await waitFor('window.sawVision');await screenshot('party-vision');
  await evaluate('CanvasRenderingContext2D.prototype.drawImage=draw;S.tiuOn=false');
  await require('./stage_at_exit.cjs')({evaluate,waitFor},'B');
  await key('e','KeyE');await waitFor("S.playerRoom==='B' && TiuGame.canExplore()");
  assert(await evaluate("S.npcRoom.WIBU==='B' && S.worldActors.WIBU.room==='B'"));
  await key('Escape');await click('#pauseSaveBtn');
  await load(await evaluate("localStorage.getItem('uit_savegame_v2')"));
  assert(await evaluate("S.playerRoom==='B' && TiuGame.roomNPCs().some(n=>n.id==='WIBU'&&n.inParty)"));
  await evaluate(`S.npcRoom.LINH='B';S.worldActors.LINH={room:'B',x:S.tdX,y:S.tdY,idle:999};
    RPG.get('LINH').drl=30;window.createBattle=RPGCombat.create;
    RPGCombat.create=opts=>window.partyBattle=createBattle(opts)`);
  await waitFor("TiuGame.touchState().interaction.includes('Gặp')");
  await key('e','KeyE');await click('[data-npc-action="duel"]');
  assert(await evaluate("document.querySelector('#mgBody').textContent.includes('Thắng +4 ĐRL')"));
  await click('#mgFooter button.primary');await finishDialogue();
  await waitFor('window.partyBattle && isBattleActive()');
  await evaluate(`partyBattle.over=true;partyBattle.winner='A';
    partyBattle.units.filter(u=>u.side==='E').forEach(u=>{u.hp=0;u.alive=false;})`);
  for(let i=0;i<12&&await evaluate('isBattleActive()');i++)await key('Enter');
  await waitFor("document.querySelector('#mgBody').textContent.includes('Phần của')");
  const summary=await evaluate("document.querySelector('#mgBody').textContent");
  assert.match(summary,/\+4 ĐRL.*\+15 EXP.*Phần của .*\+3 ĐRL · \+15 EXP/);
  await screenshot('party-rewards');
  fixture.rpg.fighters.WIBU.inParty=true;
  fixture.rpg.fighters.WIBU.hp=53;
  await load(JSON.stringify(fixture));
  await waitFor("TiuGame.touchState().interaction.includes('Đồng đội')");
  await key('e','KeyE');await screenshot('betray-menu');
  await click('[data-npc-action="betray"]');await screenshot('betray-confirm');
  await key('Escape');
  assert(await evaluate("RPG.get('WIBU').inParty&&document.querySelector('[data-npc-action=betray]')!==null"));
  await click('[data-npc-action="betray"]');
  const hp=await evaluate("RPG.get('WIBU').hp");
  await evaluate("window.origCombat=RPGCombat.create;RPGCombat.create=o=>window.betrayFight=origCombat(o)");
  await click('#mgFooter .danger');
  await waitFor("document.querySelector('#vnText').innerText.includes('có bạn')&&!document.querySelector('#vnText .vnGhost')");
  await screenshot('betray-dialogue');await finishDialogue();
  await waitFor('window.betrayFight&&isBattleActive()');
  assert(await evaluate(`!RPG.get('WIBU').inParty&&betrayFight.opts.betrayAlly&&betrayFight.units.filter(u=>u.f.id==='WIBU').length===1
    &&betrayFight.units.some(u=>u.side==='E'&&u.f.id==='WIBU'&&u.hp===${Math.max(1,Math.floor(hp/2))})
    &&RPG.get('WIBU').npcMemory.attacked===1&&JSON.parse(localStorage.getItem('uit_savegame_v2')).rpg.fighters.WIBU.inParty`));
  await screenshot('betray-battle');
  await evaluate("betrayFight.over=true;betrayFight.winner='A';betrayFight.units.find(u=>u.side==='E').hp=0");
  for(let i=0;i<12&&await evaluate('isBattleActive()');i++)await key('Enter');
  await waitFor("!isBattleActive()&&!document.querySelector('#mgModal').classList.contains('hidden')");
  await click('#mgFooter button');await finishDialogue();
  await waitFor("TiuGame.canExplore()&&!JSON.parse(localStorage.getItem('uit_savegame_v2')).rpg.fighters.WIBU.inParty");
  console.log('PASS: cancelled and confirmed betrayal, NPC dialogue, half current HP, pre-battle checkpoint and party removal.');
  await load(saved);
  console.log('PASS: recruit, repeat dialogue, movement, purple vision, door priority, save, restore and shared victory.');
};
