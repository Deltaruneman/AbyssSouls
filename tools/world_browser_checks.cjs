const assert=require('node:assert/strict');
module.exports=async function({evaluate,key,waitFor,screenshot,send,sleep}){
  const saved=await evaluate(`localStorage.getItem('uit_savegame_v2')`),base=JSON.parse(saved),fixture=structuredClone(base);
  Object.assign(fixture.state,{playerRoom:'A',tdRoom:'A',tdX:1.5,tdY:4.5,introPending:false,escapedRooftop:false,tiuOn:false,monsterRoom:'A',invulnUntil:0,guardians:{},guardianPending:null,activeEvents:{},scavenge:{},gameMinutes:20,stamina:100,nextNpcMoveAt:1000,nextMonsterMoveAt:1000,npcRoom:{WIBU:'A',LINH:'FIELD',TRONG:'FIELD',TOBY:'FIELD'},worldActors:{WIBU:{room:'A',x:12.5,y:4.5,to:null,idle:100},TIU:{room:'A',x:18.5,y:4.5,to:null,idle:0}}});
  fixture.state.firstSight='done'; // Exercise normal contact and combat after the opening chase.
  async function load(data){
    await evaluate(`S.running=false;localStorage.setItem('uit_savegame_v2',${JSON.stringify(JSON.stringify(data))})`);
    await send('Page.reload');await waitFor(`typeof TiuGame!=='undefined'`);
    await evaluate(`document.querySelector('#continueBtn').click()`);await waitFor(`TiuGame.canExplore() && RoomTiles.status().lastRoom==='A'`);await sleep(80);
  }
  async function hold(sprint){
    if(sprint)await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Shift',code:'ShiftLeft',modifiers:8});
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'d',code:'KeyD',modifiers:sprint?8:0});await sleep(260);
    await send('Input.dispatchKeyEvent',{type:'keyUp',key:'d',code:'KeyD'});
    if(sprint)await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Shift',code:'ShiftLeft'});
    return evaluate('({x:S.tdX,stamina:S.stamina})');
  }
  await load(fixture);const walk=await hold(false);await load(fixture);const run=await hold(true);
  assert(run.x-1.5>(walk.x-1.5)*1.4,'Shift did not accelerate actual keyboard input: '+JSON.stringify({walk,run}));
  assert(run.stamina<walk.stamina,'Sprint did not use more stamina');
  const stopped=await evaluate('S.tdX');await sleep(180);assert.equal(await evaluate('S.tdX'),stopped,'Released input kept moving');
  await evaluate(`S.worldActors.WIBU.idle=0`);await sleep(700);
  const npc=await evaluate('({...S.worldActors.WIBU})');assert(Math.hypot(npc.x-12.5,npc.y-4.5)>.1,'NPC did not move');
  await key('Escape');const frozen=await evaluate('JSON.stringify(S.worldActors)');await sleep(250);
  assert.equal(await evaluate('JSON.stringify(S.worldActors)'),frozen,'Actors moved through a pause menu');await key('Escape');
  // Capture the real canvas image draws, including dimensions of the unmasked TIU.
  await evaluate(`window.actorDraws=[];window.actorDraw=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(img,...args){if(img.src&&(img.src.endsWith('/topdown/player.png')||img.src.endsWith('/images/TIU.png')))actorDraws.push({src:img.src,w:args.at(-2),h:args.at(-1)});return actorDraw.call(this,img,...args);};S.worldActors.WIBU={room:'A',x:11.5,y:4.5,to:null,idle:0};S.tiuOn=true;S.invulnUntil=0;S.worldActors.TIU={room:'A',x:18.5,y:4.5,to:null,idle:0};`);
  await sleep(600);
  // At 8.6 tiles/s the hunter covers about five tiles during this 600 ms sample.
  assert(await evaluate(`S.worldActors.TIU.x<18.4 && S.worldActors.TIU.x>12 && document.querySelector('#mgModal').classList.contains('hidden') && document.querySelector('#jumpscareOverlay').classList.contains('hidden')`),'TIU teleported or caught from across room');
  assert(await evaluate(`(()=>{const p=actorDraws.find(d=>d.src.includes('player.png')),t=actorDraws.find(d=>d.src.includes('TIU.png'));return p&&t&&t.h>p.h*3&&Math.abs(t.w/t.h-.75)<.001;})()`),'Player sprite or large TIU image missing');
  await screenshot('world-player-npc-tiu');
  await evaluate(`CanvasRenderingContext2D.prototype.drawImage=actorDraw;S.worldActors.TIU={room:'A',x:S.tdX+.4,y:S.tdY,to:null,idle:0};`);
  await waitFor("document.querySelector('#jumpscareOverlay.lunge') && document.querySelector('#jsMonster').naturalWidth>0");
  const contactTime=await evaluate('S.gameMinutes');
  assert(await evaluate("S.paused&&!TiuGame.canExplore()&&document.querySelector('#mgModal').classList.contains('hidden')&&document.querySelector('#jsMonster').src.endsWith('/tiu-contact.png')"));
  await sleep(220);await screenshot('world-tiu-jumpscare');
  await waitFor(`document.querySelector('#mgTitle').textContent.includes('ĐÃ ĐUỔI KỊP') && !document.querySelector('#mgModal').classList.contains('hidden')`);
  assert.equal(await evaluate('S.gameMinutes'),contactTime);
  assert(await evaluate("document.querySelector('#jumpscareOverlay').classList.contains('hidden') && document.querySelector('#jumpscareSfxAudio').paused"));
  await screenshot('world-tiu-contact');
  await evaluate(`window.chaseCreate=RPGCombat.create;RPGCombat.create=function(o){window.chaseBattle=chaseCreate(o);return chaseBattle;};document.querySelector('#mgFooter [data-action="confirm"]').click()`);
  await waitFor('isBattleActive()');assert(await evaluate(`chaseBattle.opts.enemies[0].tiu`),'Contact did not lead to TIU battle');
  await load(fixture);
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await evaluate("window.UIT_SOUND_MUTED=true;S.tiuOn=true;S.invulnUntil=0;S.worldActors.TIU={room:'A',x:S.tdX+.4,y:S.tdY,to:null,idle:0};");
  await waitFor("document.querySelector('#jumpscareOverlay:not(.hidden)')");
  assert(await evaluate("getComputedStyle(document.querySelector('#jsMonster')).animationName==='none' && !document.querySelector('#jumpscareOverlay.pulse') && document.querySelector('#jumpscareSfxAudio').paused"));
  await waitFor("document.querySelector('#mgModal:not(.hidden) #mgFooter [data-action=decline]')");
  await evaluate("document.querySelector('#mgFooter [data-action=decline]').click()");
  await waitFor("!document.querySelector('#vnOverlay').classList.contains('hidden')");
  await send('Emulation.setEmulatedMedia',{features:[]});
  await load(fixture);
  await evaluate(`S.npcRoom.WIBU='FIELD';S.tiuOn=true;S.invulnUntil=0;S.nextMonsterMoveAt=1000;S.tiuChase={active:true,rooms:0,cooldownUntil:0};S.worldActors.TIU={room:'A',x:18.5,y:4.5,to:null,idle:0};`);
  for(const [room,count]of [['B',1],['C',2]]){
    await require('./stage_at_exit.cjs')({evaluate,waitFor},room);
    await key('m','KeyM');await evaluate(`document.querySelector('#mapSvgWrap [data-room="${room}"]').click()`);
    await waitFor(`S.playerRoom==='${room}' && TiuGame.canExplore()`,12000);
    assert.equal(await evaluate('S.tiuChase.rooms'),count,'Wrong room-escape count');
  }
  assert(await evaluate(`S.tiuChase.active===false && S.log.some(e=>e.msg.includes('mất dấu'))`),'Two room transitions did not break pursuit');
  await screenshot('world-tiu-two-room-escape');
  // Give the test time to observe pursuit before contact in B's clear aisle.
  await evaluate(`S.monsterRoom='B';const door=TD_MAPS.B.exits.find(e=>e.to==='C');
    S.worldActors.TIU={room:'B',x:door.x+.5,y:door.y-4.5,faceX:0,faceY:1,to:null,idle:0};S.tiuChase.cooldownUntil=S.gameMinutes+999;`);
  await key('m','KeyM');await evaluate(`document.querySelector('#mapSvgWrap [data-room="B"]').click()`);
  await waitFor(`S.playerRoom==='B' && TiuGame.canExplore()`,12000);
  assert(await evaluate(`S.tiuChase.active&&S.tiuChase.rooms===0&&document.body.classList.contains('tiu-chase-active')`),'Returning to TIU did not immediately restart pursuit and warning');
  await screenshot('world-tiu-reencounter');
  await evaluate(`S.running=false;localStorage.setItem('uit_savegame_v2',${JSON.stringify(saved)})`);
  await send('Page.reload');await waitFor(`typeof TiuGame!=='undefined'`);await evaluate(`document.querySelector('#continueBtn').click()`);await waitFor('TiuGame.canExplore()');
  console.log('PASS: Shift/stamina/release, moving/paused NPCs, TIU contact/battle, two-room escape and immediate pursuit on returning to TIU.');
};
