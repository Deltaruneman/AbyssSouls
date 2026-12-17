const assert = require('node:assert/strict');
module.exports = async function({evaluate,key,waitFor,screenshot,send,sleep,finishDialogue}) {
  const saved = await evaluate(`localStorage.getItem('uit_savegame_v2')`);
  const fixture = JSON.parse(saved);
  const pact=process.argv.includes('--summoner-only');
  const spot = await evaluate(`(()=>{const m=TD_MAPS.A,free=[];let npc;for(let y=0;y<m.tiles.length;y++)for(let x=0;x<m.tiles[y].length;x++){if(m.tiles[y][x]===2&&!npc)npc=[x,y];if(m.tiles[y][x]===0)free.push([x,y]);}free.sort((a,b)=>Math.hypot(a[0]-m.tiles[0].length/2,a[1]-m.tiles.length/2)-Math.hypot(b[0]-m.tiles[0].length/2,b[1]-m.tiles.length/2));npc=npc||free[2];return free.find(p=>Math.hypot(p[0]-npc[0],p[1]-npc[1])<=1.4).map(v=>v+.5);})()`);
  assert(spot,'Missing NPC interaction square');
  Object.assign(fixture.state,{playerRoom:'A',tdRoom:'A',tdX:spot[0],tdY:spot[1],worldActors:{},tiuOn:false,guardians:{},activeEvents:{},scavenge:{},npcRoom:{WIBU:'A',LINH:'FIELD',TRONG:'FIELD',TOBY:'FIELD'}});
  await evaluate(`S.running=false;localStorage.setItem('uit_savegame_v2',${JSON.stringify(JSON.stringify(fixture))})`);
  await send('Page.reload');await waitFor(`document.readyState==='complete' && typeof TiuGame!=='undefined' && !document.querySelector('#titleScreen').classList.contains('hidden')`);
  // Capture the public engine and renderer; the game's private UI stays private.
  await evaluate(`window.testCreate=RPGCombat.create;RPGCombat.create=function(opts){
    if(${pact}){
      const me=opts.allies[0];me.classId='summoner';RPG.forceLevel(me,8);me.hp=me.maxHp;
      opts.rng=()=>.99;
    }
    window.testBattle=testCreate(opts);const foe=testBattle.units.find(u=>u.side==='E');
    if(${pact}){
      testBattle.playerUnit.rage=100;
      const begin=RPGCombat.beginRound;
      RPGCombat.beginRound=B=>{const info=begin(B);foe.action={type:'defend'};return info;};
    }
    foe.hp=foe.maxHp=10000;foe.base.atk=1;return testBattle;};
    window.testHpUpdate=HealthBars.update;window.hpCalls=new Map();
    HealthBars.update=function(fill,hp,max,opts){hpCalls.set(fill,{hp,max,opts});testHpUpdate(fill,hp,max,opts);};
    document.querySelector('#continueBtn').click();`);
  await waitFor(`TiuGame.canExplore()`);await sleep(150);await key('e','KeyE');
  await waitFor(`!document.querySelector('#mgModal').classList.contains('hidden')`);
  await key('2','Digit2');await key('Enter');await finishDialogue();await waitFor(`isBattleActive()`);
  await evaluate(`document.querySelector('#pkFast').click()`);
  for(let i=0;i<30;i++) {
    if(await evaluate(`document.querySelector('#pkMenu').dataset.mode==='main'`)) break;
    await key('Enter');
  }
  await waitFor(`document.querySelector('#pkMenu').dataset.mode==='main'`);
  if(pact)return require('./summoner_browser_checks.cjs')({evaluate,key,waitFor,screenshot,send,sleep});
  assert(await evaluate(`document.querySelector('.fgoTalk').disabled`),'Talk opened too early');
  await evaluate(`Array.from(document.querySelectorAll('#pkMenu button')).find(b=>b.textContent.includes('PHÒNG THỦ')).click()`);
  await waitFor(`testBattle.round===2 && document.querySelector('#pkMenu').dataset.mode==='main'`);
  assert(await evaluate(`!document.querySelector('.fgoTalk').disabled`),'Round 2 did not expose optional talk');
  await evaluate(`document.querySelector('.fgoTalk').click()`);
  assert(await evaluate(`document.querySelector('#pkMenu').dataset.mode==='dialogue'`));
  await key('Escape');
  assert(await evaluate(`document.querySelector('#pkMenu').dataset.mode==='main' && Object.keys(testBattle.dialogues).length===0 && !testBattle.playerUnit.action`),'Back consumed dialogue or action');
  await evaluate(`document.querySelector('.fgoTalk').click()`);
  await evaluate(`Array.from(document.querySelectorAll('#pkMenu button')).find(b=>b.textContent.includes('Cam kết đấu công bằng')).click()`);
  assert(await evaluate(`testBattle.promises.length===1 && !testBattle.playerUnit.action && document.querySelector('#pkMenu').dataset.mode==='main' && document.querySelector('.fgoTalk').disabled`),'Promise must return to commands without consuming the action');
  // Check the actual card's renderer, including interpolation and rapid interruptions.
  await sleep(1300);
  await evaluate(`window.hpFill=document.querySelector('#pkAllySprites .pkHpFill');
    window.hpCall=hpCalls.get(hpFill);window.hpModel=testBattle.playerUnit.hp;
    window.hpRender=hp=>testHpUpdate(hpFill,hp,hpCall.max,hpCall.opts);
    hpRender(Math.floor(hpCall.max*.15));`);
  await sleep(140);
  const mid = await evaluate(`(()=>{const box=hpFill.closest('.duelCard');return {
    width:parseFloat(hpFill.style.width),trail:parseFloat(box.querySelector('.hpTrail').style.width),
    hp:Number(box.querySelector('.pkNum').textContent.split('/')[0]),max:hpCall.max,
    shaken:box.querySelector('.pkHpRow').classList.contains('hpHit'),model:testBattle.playerUnit.hp,original:hpModel};})()`);
  assert(mid.hp>mid.max*.15 && mid.hp<mid.original,'Damage number did not ease');
  assert(Math.abs(mid.hp/mid.max*100-mid.width)<1,'HP number and fill disagree');
  assert(mid.trail>mid.width,'Damage trail must drain behind the fill');
  assert(mid.shaken,'HP row did not shake');assert.equal(mid.model,mid.original,'Animation changed combat HP');
  await sleep(1250);
  assert(await evaluate(`getComputedStyle(hpFill).backgroundColor==='rgb(235, 73, 83)'`),'Low HP is not red');
  await screenshot('11-hp-low-talk');
  await evaluate(`hpRender(hpCall.max)`);await sleep(180);
  assert(await evaluate(`parseFloat(hpFill.style.width)<100 && parseFloat(hpFill.style.width)>15`),'Healing snapped instead of easing');
  await sleep(950);
  assert(await evaluate(`getComputedStyle(hpFill).backgroundColor==='rgb(81, 211, 139)'`),'Full HP is not green');
  await evaluate(`hpRender(hpCall.max-20);hpRender(hpCall.max-35);hpRender(hpCall.max-25)`);await sleep(1300);
  assert(await evaluate(`Number(hpFill.closest('.duelCard').querySelector('.pkNum').textContent.split('/')[0])===hpCall.max-25`),'Consecutive events left stale HP');
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await evaluate(`hpRender(hpCall.max)`);
  assert(await evaluate(`hpFill.style.width==='100%' && !hpFill.closest('.pkHpRow').classList.contains('hpHealing')`),'Reduced motion must update immediately');
  // Exercise real combat popups under the OS preference, not only an HP fixture.
  await evaluate(`testBattle.playerUnit.st.burn={turns:2,dmg:1,fresh:false};
    testBattle.playerUnit.st.poison={turns:2,dmg:1,stacks:1,fresh:false};
    Array.from(document.querySelectorAll('#pkMenu button')).find(b=>b.textContent.includes('PHÒNG THỦ')).click()`);
  await waitFor(`!!document.querySelector('.pkPop')`);
  await evaluate(`window.readablePop=document.querySelector('.pkPop')`);
  await sleep(250);
  assert(await evaluate(`readablePop.isConnected && getComputedStyle(readablePop).opacity==='1' && getComputedStyle(readablePop).animationName==='none'`),'Reduced motion hid actual combat numbers');
  await screenshot('13-reduced-motion-damage');
  await sleep(1100);
  assert(await evaluate(`!readablePop.isConnected`),'Combat popup did not clean up');
  await waitFor(`document.querySelector('#pkMenu').dataset.mode==='main' && !document.querySelector('#pkMenu').matches(':empty')`);
  await send('Emulation.setEmulatedMedia',{features:[]});
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
  await screenshot('12-mobile-talk');
  assert(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),'Talk menu overflows on mobile');
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await require('./battle_menu_checks.cjs')({evaluate,key,waitFor,screenshot,send,sleep});
  // Ending combat clears the live Auto indicator, but preserves the player's choice.
  assert(await evaluate(`(()=>{const p=JSON.parse(localStorage.getItem('tiu_preferences'));return p.battleAuto===true && p.battleFast===true;})()`),'Battle cleanup erased combat preferences');
  await evaluate(`S.running=false;localStorage.setItem('uit_savegame_v2',${JSON.stringify(JSON.stringify(fixture))})`);
  await send('Page.reload');await waitFor(`typeof TiuGame!=='undefined' && !document.querySelector('#titleScreen').classList.contains('hidden')`);
  await evaluate(`document.querySelector('#continueBtn').click()`);await waitFor('TiuGame.canExplore()');await sleep(150);
  await key('e','KeyE');await waitFor(`!document.querySelector('#mgModal').classList.contains('hidden')`);
  await key('2','Digit2');await key('Enter');await finishDialogue();await waitFor('isBattleActive()');
  assert(await evaluate(`['#pkAuto','#pkFast'].every(s=>document.querySelector(s).getAttribute('aria-pressed')==='true')`),'Reload/new combat did not restore Auto and Fast');
  await evaluate(`document.querySelector('#pkAuto').click();document.querySelector('#pkFast').click()`);
  assert(await evaluate(`(()=>{const p=JSON.parse(localStorage.getItem('tiu_preferences'));return p.battleAuto===false && p.battleFast===false;})()`),'Turning combat preferences off was not saved');
  await evaluate(`S.running=false;localStorage.setItem('uit_savegame_v2',${JSON.stringify(saved)})`);
  await send('Page.reload');await waitFor(`document.readyState==='complete' && typeof TiuGame!=='undefined' && !document.querySelector('#titleScreen').classList.contains('hidden')`);
  await evaluate(`document.querySelector('#continueBtn').click()`);await waitFor(`TiuGame.canExplore()`);
  console.log('PASS: optional talk/back/promise, smooth HP damage/heal, damage trail, shake, dynamic colors, rapid events, reduced motion and mobile talk menu.');
};
