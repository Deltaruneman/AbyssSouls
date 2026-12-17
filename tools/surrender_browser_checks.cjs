const assert=require('node:assert/strict');
module.exports=async function({evaluate,waitFor,key,click,send,screenshot,sleep,finishDialogue}){
  const main="!!document.querySelector('#pkMenu[data-mode=main] #pkSurrender')";
  const original=await evaluate("localStorage.getItem('uit_savegame_v2')");
  await evaluate(`S.firstSight='done';S.nextEventAt=S.nextMonsterMoveAt=S.nextNpcMoveAt=9999;
    S.activeEvents={};S.npcRoom={WIBU:'FIELD',LINH:'FIELD',TRONG:'FIELD',TOBY:'FIELD'};
    S.worldActors={TIU:{room:S.playerRoom,x:S.tdX,y:S.tdY,to:null}};
    S.tiuOn=true;S.monsterRoom=S.playerRoom;S.invulnUntil=0;
    window.originalCreate=RPGCombat.create;RPGCombat.create=o=>window.duel=originalCreate(o);`);
  await waitFor("!!document.querySelector('#mgModal:not(.hidden) [data-action=confirm]')");
  await click('#mgFooter [data-action=confirm]');await waitFor('isBattleActive()');
  await click('#pkFast');await waitFor(main);
  const before=await evaluate('({score:RPG.player().drl,time:S.gameMinutes,round:duel.round,hp:duel.playerUnit.hp})');
  await click('#pkAuto');await key('6','Digit6');await sleep(750);
  assert(await evaluate("!!document.querySelector('#pkConfirmSurrender')&&!duel.over&&document.querySelector('#pkAuto').ariaPressed==='false'"));
  await key('Escape');await waitFor(main);
  assert.deepEqual(await evaluate('({score:RPG.player().drl,time:S.gameMinutes,round:duel.round,hp:duel.playerUnit.hp})'),before);
  for(const [name,width,height] of [['desktop',1440,900],['small',320,568],['mobile',390,844],['landscape',844,390],['laptop',1366,640]]){
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<900});
    await send('Emulation.setTouchEmulationEnabled',{enabled:width<900,maxTouchPoints:5});
    await sleep(160);
    for(const mode of ['main','surrender']){
      if(mode==='surrender')await click('#pkSurrender');
      await screenshot('combat-'+mode+'-'+name);
      const problems=await evaluate(`(()=>{
        const menu=document.querySelector('#pkMenu'),r=menu.getBoundingClientRect();
        return [...menu.querySelectorAll('button,.pkLossPreview')].filter(b=>{
          const a=b.getBoundingClientRect();
          return a.top<r.top-1||a.bottom>r.bottom+1||a.left<0||a.right>innerWidth+1||b.scrollWidth>b.clientWidth+1;
        }).map(b=>b.textContent);
      })()`);
      assert.deepEqual(problems,[],name+' '+mode+' clips commands');
    }
    await click('#pkMenu .fgoBack');await waitFor(main);
  }
  await click('#pkSurrender');
  const loss=await evaluate('RPG.CFG.TIU_PENALTY');
  assert((await evaluate("document.querySelector('.pkLossPreview').textContent")).includes(before.score+' → '+(before.score-loss)));
  await click('#pkConfirmSurrender');
  await waitFor("document.querySelector('#mgTitle').textContent==='ĐÃ ĐẦU HÀNG'");
  assert(await evaluate("duel.settled&&duel.surrendered&&duel.winner==='E'&&!S.tiuOn&&!S.worldActors.TIU"));
  assert.equal(await evaluate('RPG.player().drl'),before.score-loss);
  await screenshot('combat-result');
  await click('#mgFooter button');await finishDialogue();await waitFor('TiuGame.canExplore()');
  const saved=await evaluate("JSON.parse(localStorage.getItem('uit_savegame_v2')).state");
  assert(Math.abs(saved.tiuRespawnAt-saved.gameMinutes-120)<.01);
  assert(Math.abs(saved.gameMinutes-before.time-60)<.01);
  await send('Page.reload');await waitFor("typeof TiuGame!=='undefined'");await click('#continueBtn');
  await waitFor("TiuGame.canExplore()&&document.querySelector('#tiuLastSeen').textContent.includes('Hồi sinh')");
  assert(await evaluate('!S.tiuOn&&!S.worldActors.TIU&&S.tiuRespawnAt==='+saved.tiuRespawnAt));
  await evaluate('S.gameMinutes=S.tiuRespawnAt-.2');
  await waitFor('S.tiuOn&&!!S.worldActors.TIU');
  assert(await evaluate('S.monsterRoom!==S.playerRoom&&!S.tiuRespawnAt&&!S.tiuChase.active'));
  const points=await evaluate('RPG.player().drl');
  await evaluate(`S.npcRoom.WIBU=S.monsterRoom='A';S.playerRoom='C';
    S.worldActors.TIU={room:'A',x:5.5,y:4.5,faceX:1,faceY:0};
    S.worldActors.WIBU={room:'A',x:5.6,y:4.5};`);
  await waitFor('!S.tiuOn&&!!S.tiuRespawnAt');
  assert(await evaluate('!S.worldActors.TIU&&S.tiuRespawnAt-S.gameMinutes>119&&S.npcWorld.history.some(e=>e.text.includes("tan biến"))'));
  assert.equal(await evaluate('RPG.player().drl'),points);
  // Play a one-round encounter for each ordinary outcome, without going through surrender.
  for(const winner of ['A','E']){
    await evaluate(`S.running=false;localStorage.setItem('uit_savegame_v2',${JSON.stringify(original)})`);
    await send('Page.reload');await waitFor("typeof TiuGame!=='undefined'");await click('#continueBtn');
    await waitFor('TiuGame.canExplore()');
    await evaluate(`S.firstSight='done';S.tiuOn=true;S.invulnUntil=0;S.monsterRoom=S.playerRoom;
      S.npcRoom={WIBU:'FIELD',LINH:'FIELD',TRONG:'FIELD',TOBY:'FIELD'};
      S.worldActors={TIU:{room:S.playerRoom,x:S.tdX,y:S.tdY}};
      const create=RPGCombat.create;
      RPGCombat.create=opts=>{
        const b=window.duel=create({...opts,maxRounds:1,rng:()=>.8});
        b.units.find(u=>u.side!=='${winner}').hp=1;
        return b;
      };`);
    await waitFor("!!document.querySelector('#mgModal:not(.hidden) [data-action=confirm]')");
    await click('#mgFooter [data-action=confirm]');await waitFor(main);
    await evaluate("duel.units.find(u=>u.side==='E').action={type:'defend'}");
    await key('3','Digit3');await waitFor('duel.settled');
    assert.equal(await evaluate('duel.winner'),winner);
    assert(await evaluate("!duel.surrendered&&!S.tiuOn&&!S.worldActors.TIU&&!S.tiuChase.active"));
    await click('#mgFooter button');await finishDialogue();await waitFor('TiuGame.canExplore()');
    assert(await evaluate('S.tiuRespawnAt-S.gameMinutes>119&&S.tiuRespawnAt-S.gameMinutes<=120'));
  }
  console.log('PASS: five combat layouts, Auto cancellation, surrender, saved cooldown, respawn, NPC capture, player victory and defeat.');
};
