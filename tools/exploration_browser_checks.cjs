const assert=require('node:assert/strict');
module.exports=async function({evaluate,waitFor,screenshot,send,sleep,key}){
  const before=await evaluate(`JSON.parse(JSON.stringify({playerRoom:S.playerRoom,tdRoom:S.tdRoom,tdX:S.tdX,tdY:S.tdY,gameMinutes:S.gameMinutes,tiuOn:S.tiuOn,guardians:S.guardians,activeEvents:S.activeEvents,npcRoom:S.npcRoom,scavenge:S.scavenge,mod:S.mod,lastSeenRoom:S.lastSeenRoom,lastSeenAt:S.lastSeenAt,invulnUntil:S.invulnUntil}))`);
  const hp=await evaluate('RPG.player().hp');
  await evaluate(`S.tiuOn=false;S.guardians={};S.activeEvents={};`);
  await waitFor(`document.body.classList.contains('exploring')`);
  async function tap(selector){
    const p=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)}),r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(!e.contains(document.elementFromPoint(x,y)))throw Error('Covered target '+${JSON.stringify(selector)});return {x,y};})()`);
    await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...p});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...p});await sleep(80);
  }
  const standingsBefore=await evaluate("RPG.aliveFighters().map(f=>({id:f.id,drl:f.drl,exp:f.exp}))");
  await evaluate("RPG.aliveFighters().forEach(f=>{f.drl=30;f.exp=f.isPlayer?0:1;})");
  await waitFor("document.querySelector('#nightBrief').textContent.includes('Hạng 5/5')&&document.querySelector('#nightBrief').textContent.includes('Nguy cơ bị loại')");
  await key('q','KeyQ');
  assert(await evaluate("document.querySelector('.journalNight').textContent.includes('Hạng 5/5')&&document.querySelector('.journalNight').textContent.includes('bốc thăm')"),'Journal and HUD must agree on EXP tiebreak');
  await key('Escape');
  await evaluate("RPG.aliveFighters().forEach(f=>{f.exp=0;})");
  await waitFor("document.querySelector('#nightBrief').textContent.includes('Cả 5 đang hòa')&&!document.querySelector('#nightBrief').textContent.includes('Nguy cơ bị loại')");
  await evaluate('('+JSON.stringify(standingsBefore)+').forEach(saved=>Object.assign(RPG.get(saved.id),saved))');
  assert(await evaluate(`document.querySelector('#logToggleBtn').getAttribute('aria-expanded')==='false'`),'Log should start closed');
  assert(await evaluate(`document.querySelector('#hud').getBoundingClientRect().height<=80 && document.querySelector('#roomBanner').getBoundingClientRect().height>innerHeight*.7`),'HUD/room proportions');
  assert(await evaluate(`document.querySelectorAll('#miniMapSvgWrap .room-node').length===9 && !document.querySelector('#miniMapSvgWrap img')`),'Compact schematic must retain all rooms');
  const marker=await evaluate(`(()=>{const el=document.querySelector('#miniMapSvgWrap .current-marker .room-box'),c=getComputedStyle(el);return {text:el.textContent,bg:c.backgroundColor,color:c.color};})()`);
  assert(marker.text&&marker.bg==='rgb(213, 184, 117)'&&marker.color==='rgb(23, 28, 37)','Current room should be clearly marked: '+JSON.stringify(marker));
  const narrow=await evaluate(`document.querySelector('#roomBanner').getBoundingClientRect().width`);
  await tap('#mapToggleBtn');
  assert(await evaluate(`document.querySelector('#roomBanner').getBoundingClientRect().width>${narrow}+180`),'Closing schematic should expand room');
  await tap('#logToggleBtn');
  assert(await evaluate(`document.querySelector('#logPane').classList.contains('panel-open')&&!document.querySelector('#miniMapWrap').classList.contains('panel-open')`));
  await tap('#mapToggleBtn');
  assert(await evaluate(`!document.querySelector('#logPane').classList.contains('panel-open')`),'Only one auxiliary panel at once');
  await tap('#miniMapWrap .mobilePanelClose');
  await key('m','KeyM');assert(await evaluate(`!document.querySelector('#mapModal').classList.contains('hidden')`),'M must work with mini-map closed');await key('Escape');
  await tap('#hudMenuBtn');assert(await evaluate(`!TiuGame.touchState().canMove`),'Menu must capture movement');
  await key('Escape');assert(await evaluate(`TiuGame.canExplore()&&document.activeElement.id==='hudMenuBtn'`),'Escape closes tools before pausing');
  await tap('#hudMenuBtn');await tap('#profileBtn');
  assert(await evaluate(`document.querySelector('#mgTitle').textContent==='NHÂN VẬT'&&document.querySelectorAll('.profileStats dd').length===6&&!document.querySelector('#mgBody').textContent.includes('NaN')`),'Profile must show actual stats');await key('Escape');
  // In the compact desktop layout B still works inside the closed menu.
  await send('Emulation.setDeviceMetricsOverride',{width:1024,height:768,deviceScaleFactor:1,mobile:false});await sleep(100);
  assert(await evaluate(`document.querySelector('#bagArea').parentElement.id==='hudToolsMenu'`));
  for(const [k,title]of [['b','TÚI ĐỒ']]){
    await key(k,'Key'+k.toUpperCase());assert(await evaluate(`document.querySelector('#mgTitle').textContent.includes(${JSON.stringify(title)})`));await key('Escape');
  }
  await screenshot('exploration-compact');
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await sleep(100);
  await evaluate(`RPG.player().hp=8;S.tiuOn=true;S.invulnUntil=99999;S.lastSeenRoom='C';S.lastSeenAt=S.gameMinutes-12;S.mod=null;S.activeEvents={[S.playerRoom]:{deadline:S.gameMinutes+7}};`);
  await waitFor(`document.querySelector('#staminaOuter').classList.contains('hp-critical')&&document.querySelector('#tiuLastSeen').textContent.includes('12 phút trước')&&document.querySelector('#nightBrief').classList.contains('urgent')`);
  await screenshot('exploration-critical');
  await tap('#nightBrief button');
  assert(await evaluate(`document.querySelector('.journalNight').textContent.includes('Sự cố gần nhất')&&!document.querySelector('.journalNight .darkDetermination')`),'First-night journal must keep objectives without revealing the secret quest');
  const secretVisibility=await evaluate(`(()=>{
    const rpg=RPG.serialize(),chapter=S.chapter,night=S.night,results=[];
    const reopen=()=>{document.querySelector('#mgFooter [data-back]').click();document.querySelector('#journalBtn').click();};
    for(const [n,wins]of [[1,0],[1,3],[1,4],[2,3],[2,4],[3,4]]){
      const me=RPG.player();me.firstNightWins=[];me.darkDetermination=false;
      RPG.recordFirstNightWins(me,RPG.NPC_ROSTER.slice(0,wins).map(f=>f.id),1,1);
      S.chapter=1;S.night=n;reopen();
      results.push(!!document.querySelector('.journalNight .darkDetermination'));
    }
    RPG.load(rpg);S.chapter=chapter;S.night=night;reopen();return results;
  })()`);
  assert.deepEqual(secretVisibility,[false,false,false,false,true,true],'Secret journal entry needs all four first-night wins and night 2 or later');
  await key('Escape');
  await evaluate(`S.mod='fog'`);await waitFor(`document.querySelector('#tiuLastSeen').textContent==='Vị trí bị che bởi sương mù'`);
  assert(await evaluate(`!document.querySelector('#tiuLastSeen').title.includes('TÒA C')`),'Fog must hide stale location in tooltip too');
  await evaluate(`S.tiuOn=false;S.activeEvents={};S.mod=null;ExplorationUI.notify('Thông báo kiểm tra','warn')`);
  await waitFor(`!document.querySelector('#exploreToast').classList.contains('hidden')`);
  await sleep(4600);assert(await evaluate(`document.querySelector('#exploreToast').classList.contains('hidden')`),'Toast should expire');
  // Open a real room action through the new fixed interaction dock.
  await evaluate(`(()=>{const m=TD_MAPS.CANTEEN;let p;for(let y=0;y<m.tiles.length;y++)for(let x=0;x<m.tiles[y].length;x++)if(m.tiles[y][x]===5)p=[x,y];let free;for(let y=0;y<m.tiles.length;y++)for(let x=0;x<m.tiles[y].length;x++)if(m.tiles[y][x]===0&&Math.hypot(x-p[0],y-p[1])<=1.4)free=[x+.5,y+.5];if(!free)throw Error('No shop approach');Object.assign(S,{playerRoom:'CANTEEN',tdRoom:'CANTEEN',tdX:free[0],tdY:free[1],npcRoom:{WIBU:'FIELD',LINH:'FIELD',TRONG:'FIELD',TOBY:'FIELD'},scavenge:{}});})()`);
  await waitFor(`document.querySelector('#exploreInteractionText').textContent.includes('Mở quầy')`);
  await tap('#exploreInteraction');assert(await evaluate(`document.querySelector('#mgTitle').textContent.includes('CĂN TIN')`));await key('Escape');
  await evaluate(`Object.assign(S,${JSON.stringify(before)});RPG.player().hp=${hp};S.lastTick=performance.now();`);
  await waitFor(`RoomTiles.status().lastRoom===${JSON.stringify(before.playerRoom)}`);
  await tap('#mapToggleBtn');await screenshot('exploration-final');
  console.log('PASS: compact exploration, panel exclusivity/room expansion, hidden-button shortcuts, tool focus, profile stats, critical HP, aged/fogged TIU trace, full journal, expiring notices and real interaction dock.');
};
