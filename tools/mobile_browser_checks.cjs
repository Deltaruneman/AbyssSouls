const assert=require('node:assert/strict');
module.exports=async function({evaluate,waitFor,screenshot,send,sleep,output}){
  const fs=require('node:fs'),path=require('node:path');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  await evaluate(`localStorage.setItem('tiu_tut_done',JSON.stringify({basic:true,survival:true,battle:true,growth:true,events:true,social:true,gear:true,story:true}))`);
  await waitFor(`document.body.classList.contains('touch-ui')`);
  async function tap(selector){
    const p=await evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el||el.disabled)throw Error('Missing/disabled tap target '+${JSON.stringify(selector)});el.scrollIntoView({block:'nearest',inline:'nearest'});const r=el.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;const hit=document.elementFromPoint(x,y);if(!hit||!el.contains(hit))throw Error('Covered tap target '+${JSON.stringify(selector)}+' by '+hit?.outerHTML.slice(0,200));return {x,y};})()`);
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...p,id:1}]});
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await sleep(90);
  }
  async function tapText(scope,text){
    await evaluate(`(()=>{document.querySelectorAll('[data-tap-target]').forEach(e=>e.removeAttribute('data-tap-target'));const el=Array.from(document.querySelectorAll(${JSON.stringify(scope+' button')})).find(e=>!e.disabled&&(e.querySelector('.pkBtnLbl')||e).textContent.includes(${JSON.stringify(text)}));if(!el)throw Error('Missing button '+${JSON.stringify(text)});el.dataset.tapTarget='1';})()`);
    await tap('[data-tap-target]');
  }
  async function dialogue(){
    for(let i=0;i<80;i++){
      if(await evaluate(`document.querySelector('#vnOverlay').classList.contains('hidden')`))return;
      if(await evaluate(`!document.querySelector('#vnChoices').classList.contains('hidden') && document.querySelector('#vnChoices button')`))await tap('#vnChoices button');
      else await tap('#vnSkipBtn');
    }
    throw Error('Touch dialogue did not finish');
  }
  async function closeModal(){await tapText('#mgFooter','Đóng');await waitFor('TiuGame.canExplore()');}
  async function shortcut(action){await waitFor(`!document.querySelector('#mobileControls').classList.contains('hidden')`);await tap(`[data-mobile-action="${action}"]`);}
  async function layout(name){
    assert(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),'Horizontal overflow '+name);
    assert(await evaluate(`(()=>{const c=document.querySelector('#mobileControls').getBoundingClientRect(),b=document.querySelector('#app').getBoundingClientRect();return c.bottom<=innerHeight+1&&c.left>=0&&c.right<=innerWidth+1&&b.bottom<=innerHeight+1;})()`),'Dock outside viewport '+name);
    await screenshot('mobile-'+name);
    assert(await evaluate(`(()=>{
      const status=document.querySelector('#chaseStatus'),old=status.textContent;
      const classes=document.body.classList,active=classes.contains('tiu-chase-active');
      try {
        classes.add('tiu-chase-active');
        status.textContent='Cắt đuôi · Đổi phòng 3 lần nữa';
        const box=status.getBoundingClientRect(),bar=status.parentElement.getBoundingClientRect();
        if(!box.width||box.right>innerWidth+1||box.bottom>bar.bottom+1||
          status.scrollWidth>status.clientWidth+1||status.scrollHeight>status.clientHeight+1)
          throw Error(JSON.stringify({box,bar,scroll:[status.scrollWidth,status.scrollHeight]}));
        return true;
      } finally {status.textContent=old;classes.toggle('tiu-chase-active',active);}
    })()`),'Clipped chase status '+name);
  }
  // New game and class selection use actual taps. Text insertion represents the soft keyboard.
  await tap('#startBtn');await waitFor(`!!document.querySelector('#playerNameInput')`);
  await tap('#playerNameInput');await send('Input.insertText',{text:'Touch Player'});await tap('#mgFooter [data-action="confirm"]');
  await waitFor("document.querySelector('#classPicker')?.dataset.state==='deck'");
  await tap('.classCard[data-class="mage"]');
  await waitFor("document.querySelector('#classPicker').dataset.state==='detail'");
  await tap('#classConfirmBtn');await dialogue();await waitFor('TiuGame.canExplore()');
  assert(await evaluate(`!document.querySelector('#talentBtn,[data-mobile-action="talent"]') && document.querySelectorAll('#mobileShortcuts button').length===4`));
  await evaluate(`S.tiuOn=false;S.guardians={};S.activeEvents={}`);await layout('portrait');
  await tap('#tasksToggleBtn');
  assert(await evaluate("!document.querySelector('#pinnedTasks').offsetWidth"));
  await tap('#tasksToggleBtn');
  assert(await evaluate("document.querySelector('#pinnedTasks').offsetWidth>0"));
  const roomHeight=await evaluate("document.querySelector('#roomBanner').getBoundingClientRect().height");
  assert(roomHeight>500,'Floating controls did not release room space');
  await tap('#mobileZoomBtn');
  assert(await evaluate("document.querySelector('#mobileZoomBtn').getAttribute('aria-pressed')==='true'&&TiuGame.touchState().zoom===1.6"),'Zoom did not activate');
  await layout('portrait-zoom');
  await tap('#mobileZoomBtn');
  assert(await evaluate("TiuGame.touchState().zoom===1"),'Full-room view did not restore');
  const base=await evaluate(`JSON.parse(localStorage.getItem('uit_savegame_v2'))`);
  async function load(data){
    await evaluate(`S.running=false;localStorage.setItem('uit_savegame_v2',${JSON.stringify(JSON.stringify(data))})`);
    await send('Page.reload');await waitFor(`typeof TiuGame!=='undefined' && !document.querySelector('#titleScreen').classList.contains('hidden')`);
    await tap('#continueBtn');await waitFor('TiuGame.canExplore()');await sleep(100);
  }
  async function roomFixture(room,tile=0,event=false){
    const data=structuredClone(base);Object.assign(data.state,{playerRoom:room,tdRoom:room,introPending:false,worldActors:{},tiuOn:false,guardians:{},guardianPending:null,activeEvents:event?{[room]:{deadline:500}}:{},npcRoom:{WIBU:'FIELD',LINH:'FIELD',TRONG:'FIELD',TOBY:'FIELD'},scavenge:{},gameMinutes:20});
    const pos=await evaluate(`(()=>{const m=TD_MAPS[${JSON.stringify(room)}],free=[];let target;for(let y=0;y<m.tiles.length;y++)for(let x=0;x<m.tiles[y].length;x++){if(m.tiles[y][x]===${tile}&&!target)target=[x,y];if(m.tiles[y][x]===0)free.push([x,y]);}free.sort((a,b)=>Math.hypot(a[0]-m.tiles[0].length/2,a[1]-m.tiles.length/2)-Math.hypot(b[0]-m.tiles[0].length/2,b[1]-m.tiles.length/2));target=target||free[${{3:7,2:2,5:12,6:17}[tile]||0}%free.length];free.sort((a,b)=>Math.hypot(a[0]-target[0],a[1]-target[1])-Math.hypot(b[0]-target[0],b[1]-target[1]));return free.find(([x,y])=>Math.hypot(x-target[0],y-target[1])<=1.4).map(v=>v+.5);})()`);
    [data.state.tdX,data.state.tdY]=pos;return data;
  }
  // Find a genuine corridor, then move and cancel using the joystick.
  const walk=await roomFixture('A');
  const corridor=await evaluate(`(()=>{const m=TD_MAPS.A;for(let y=1;y<m.tiles.length-1;y++)for(let x=1;x<m.tiles[y].length-2;x++)if(m.tiles[y][x]===0&&m.tiles[y][x+1]===0)return [x+.5,y+.5];})()`);
  [walk.state.tdX,walk.state.tdY]=corridor;await load(walk);
  const stick=await evaluate(`(()=>{const r=document.querySelector('#mobileStick').getBoundingClientRect();return {x:r.left+r.width*.86,y:r.top+r.height/2,id:3};})()`);
  const before=await evaluate('S.tdX');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[stick]});await sleep(180);
  await send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await sleep(80);
  const moved=await evaluate('S.tdX');assert(moved>before+.1,'Touch joystick did not move player');
  await sleep(160);assert.equal(await evaluate('S.tdX'),moved,'Cancelled touch kept moving');
  await tap('#mobileSprint');assert(await evaluate(`document.querySelector('#mobileSprint').getAttribute('aria-pressed')==='true'`),'Touch run did not enable');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[stick]});await sleep(100);
  await send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await sleep(80);
  assert(await evaluate(`document.querySelector('#mobileSprint').getAttribute('aria-pressed')==='false'`),'Cancelled stick left sprint enabled');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[stick]});await sleep(60);
  await send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await sleep(120);
  const rotated=await evaluate('S.tdX');await sleep(120);assert.equal(await evaluate('S.tdX'),rotated,'Rotation kept joystick held');
  await layout('landscape');
  assert(await evaluate("document.querySelector('#roomBanner').getBoundingClientRect().height>240"),'Landscape room is too short');
  await tap('#mobileZoomBtn');await layout('landscape-zoom');await tap('#mobileZoomBtn');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await sleep(100);
  for(const [action,title] of [['bag','TÚI ĐỒ'],['journal','NHẬT KÝ']]){
    await shortcut(action);assert(await evaluate(`document.querySelector('#mgTitle').textContent.includes(${JSON.stringify(title)})`));
    await closeModal();
  }
  await tap('#mapToggleBtn');assert(await evaluate(`document.querySelector('#miniMapWrap').classList.contains('panel-open')`));await tap('#miniMapWrap .mobilePanelClose');
  await tap('#logToggleBtn');assert(await evaluate(`document.querySelector('#logPane').classList.contains('panel-open')`));await tap('#logPane .mobilePanelClose');
  await shortcut('map');assert(await evaluate('S.paused'));const oldRoom=await evaluate('S.playerRoom');
  await tap('#mapSvgWrap .room-node.reachable');await waitFor(`TiuGame.canExplore()&&S.playerRoom!==${JSON.stringify(oldRoom)}`,12000);
  await tap('#hudMenuBtn');await tap('#helpBtn');await waitFor(`document.querySelector('#mgTitle').textContent.includes('HƯỚNG DẪN')`);
  await tap('#mgBody [data-tut="basic"]');await waitFor('TiuTutorial.isActive()');await tap('#tutNext');await tap('#tutSkip');await waitFor('!TiuTutorial.isActive()');
  await shortcut('pause');await tap('#pauseSaveBtn');assert(await evaluate(`document.querySelector('#pauseSaveStatus').textContent.includes('Đã lưu')`));
  await tap('#pauseSettingsBtn');await screenshot('mobile-settings');await tap('#exportSaveBtn');
  const good=path.join(output,'mobile-journey.json');fs.writeFileSync(good,JSON.stringify(base));
  const doc=await send('DOM.getDocument'),input=await send('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#importSaveFile'});
  await send('DOM.setFileInputFiles',{nodeId:input.nodeId,files:[good]});await waitFor(`document.querySelector('#mgTitle').textContent==='KHÔI PHỤC HÀNH TRÌNH?'`);
  await tapText('#mgFooter','Khôi phục');await dialogue();await waitFor('TiuGame.canExplore()');
  console.log('PASS mobile: tap-only onboarding/dialogue, joystick/sprint/cancel/rotation, menus/map/log/tutorial and save export/import.');
  // All six puzzle types, opened from the context interaction button.
  for(const room of ['A','B','C','D','E','LIB']){
    await load(await roomFixture(room,3,true));await waitFor(`!document.querySelector('#mobileInteract').disabled`);await tap('#mobileInteract');
    await waitFor(`document.querySelector('#mgModal').dataset.minigame==='1'`);
    assert(await evaluate(`document.querySelector('#mobileControls').classList.contains('hidden')`));
    await screenshot('incident-'+room);
    if(room==='A'){
      await tap('.stageCell:not(.odd)');
      assert(await evaluate("document.querySelector('#incidentFeedback').textContent.includes('−3')"));
      for(let i=0;i<3;i++)await tap('.stageCell.odd');
    }
    if(room==='B'){
      const rows=await evaluate(`Array.from(document.querySelectorAll('.floorRow')).map((r,i)=>({i,lamps:Array.from(r.querySelectorAll('.floorLamp')).map(l=>l.classList.contains('on'))})).filter(r=>r.lamps[0]!==r.lamps[1]).map(r=>r.i)`);
      assert.equal(rows.length,3);
      await tapText('#mgFooter','Xác nhận');
      for(const i of rows)await tap(`.fbtn[data-i="${i}"]`);await tapText('#mgFooter','Xác nhận');
    }
    if(room==='C'){
      const colors=await evaluate(`Array.from(document.querySelectorAll('#wireLeftCol button')).map(b=>b.title)`);
      async function dragWire(color,from,to,cancel=false){
        const points=await evaluate(`[${JSON.stringify(from)},${JSON.stringify(to)}].map(side=>{
          const r=document.querySelector('#'+side+' button[title='+${JSON.stringify(JSON.stringify(color))}+']').getBoundingClientRect();
          return {x:r.x+r.width/2,y:r.y+r.height/2,id:1};
        })`);
        await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[points[0]]});
        await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2,id:1}]});
        await sleep(80);
        assert(await evaluate("document.querySelector('#wireSvg line').style.display!=='none'"));
        await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[points[1]]});
        await send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});
        await sleep(80);
      }
      await dragWire(colors[0],'wireLeftCol','wireRightCol',true);
      assert(await evaluate("document.querySelectorAll('.wireEndpoint.done').length===0"));
      for(let i=0;i<colors.length;i++){
        await dragWire(colors[i],i%2?'wireRightCol':'wireLeftCol',i%2?'wireLeftCol':'wireRightCol');
        if(i<colors.length-1)assert.equal(await evaluate("document.querySelectorAll('.wireEndpoint.done').length"),(i+1)*2);
      }
    }
    if(room==='D'){
      const answers=['Trường Đại học Công nghệ Thông tin','Đại học Quốc gia TP.HCM','2006','Thủ Đức','00:00','Căn tin','Bim Bim','Mất điện','Nhà C'];
      for(let i=0;i<3;i++){
        const options=await evaluate("Array.from(document.querySelectorAll('.qOpt'),b=>b.textContent)");
        const correct=answers.find(text=>options.includes(text));
        assert(correct);
        const choice=options.findIndex(text=>(text===correct)===(i!==0));
        assert.notEqual(choice,-1);
        await tap('.qOpt[data-number="'+(choice+1)+'"]');
        assert(await evaluate("document.querySelectorAll('.qOpt.correct').length===1"));
        await waitFor("TiuGame.canExplore()||!!document.querySelector('.qOpt:not(:disabled)')");
      }
    }
    if(room==='E'){
      await screenshot('mobile-wibu');const symbols=await evaluate(`Array.from(document.querySelector('#arrowSeq').children).map(n=>n.textContent)`);
      await tap(symbols[0]==='↑'?'[data-direction="ArrowDown"]':'[data-direction="ArrowUp"]');
      for(const sym of symbols)await tap(`[data-direction="${{'↑':'ArrowUp','↓':'ArrowDown','←':'ArrowLeft','→':'ArrowRight'}[sym]}"]`);
    }
    if(room==='LIB'){
      await tapText('.bookRow','3');
      for(let i=1;i<=6;i++)await tapText('.bookRow',String(i));
    }
    await waitFor('TiuGame.canExplore()');assert(await evaluate(`!S.activeEvents[${JSON.stringify(room)}]`));
    assert.equal(await evaluate('RPG.player().drl'),base.rpg.fighters.PLAYER.drl+6,'Touch puzzle reward '+room);
  }
  console.log('PASS mobile: all six puzzles via context interaction and touch buttons, including the Wibu sequence.');
  const shop=await roomFixture('CANTEEN',5);shop.state.gameMinutes=60;shop.state.stamina=30;
  shop.rpg.fighters.PLAYER.hp=Math.floor(shop.rpg.fighters.PLAYER.maxHp/2);await load(shop);
  await tap('#mobileInteract');await waitFor(`document.querySelector('#mgTitle').textContent==='QUẦY CĂN TIN'`);
  const owned=await evaluate('RPG.countItem(RPG.player(),"bimbim")');await tap('[data-buy="bimbim"]');assert.equal(await evaluate('RPG.countItem(RPG.player(),"bimbim")'),owned+1);
  await tap('#restBtn');await waitFor('TiuGame.canExplore()');assert(await evaluate('S.gameMinutes>=120'));
  const craft=await roomFixture('CANTEEN',6);craft.rpg.fighters.PLAYER.components={pin:20,wire:20,tape:20,pipe:20};await load(craft);
  await tap('#mobileInteract');await waitFor(`document.querySelector('#mgTitle').textContent.includes('CHẾ TẠO')`);
  await tap('[data-craft]:not(:disabled)');await tap('[data-craftequip]:not(:disabled)');assert(await evaluate('Object.values(RPG.player().equip||{}).some(Boolean)'));await closeModal();
  console.log('PASS mobile: shop purchase, resting, item crafting and equipment crafting through touch.');
  // A live solo fight: menus, target selection, descriptions and ultimate touch QTE.
  const npc=await roomFixture('A',2);npc.state.npcRoom.WIBU='A';await load(npc);
  await evaluate(`window.mobileCreate=RPGCombat.create;RPGCombat.create=function(opts){window.mobileBattle=mobileCreate({...opts,rng:()=>.99});const foe=mobileBattle.units.find(u=>u.side==='E');foe.hp=foe.maxHp=10000;foe.base.atk=1;return mobileBattle;}`);
  await waitFor(`!document.querySelector('#mobileInteract').disabled`);await tap('#mobileInteract');await tapText('#mgFooter','Khiêu chiến');
  if(await evaluate(`document.querySelector('#mgTitle').textContent.includes('XÁC NHẬN')`))await tap('#mgFooter button.primary');
  await dialogue();await waitFor('isBattleActive()');await tap('#pkFast');
  await waitFor(`document.querySelector('#pkMenu').dataset.mode==='main' && !!document.querySelector('#pkMenu button')`,15000);
  assert(await evaluate(`document.querySelector('#mobileControls').classList.contains('hidden')`));
  await tapText('#pkMenu','CHIẾN ĐẤU');
  const press=await evaluate(`(()=>{const r=document.querySelector('#pkMenu .buster').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,id:1};})()`);
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[press]});await sleep(420);
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await sleep(120);
  assert(await evaluate(`!mobileBattle.playerUnit.action && document.querySelector('#pkMenu').dataset.mode==='fight'
    && !document.querySelector('#pkPreview').hidden && !!document.querySelector('#pkPreview .damage')
    && document.querySelector('#pkPreview').getBoundingClientRect().bottom<document.querySelector('#pkMenu').getBoundingClientRect().top`),'Holding must preview without casting or covering commands');
  await screenshot('mobile-skill-preview');
  await tapText('#pkMenu','Tấn công');
  if(await evaluate(`document.querySelector('#pkMenu').dataset.mode==='target'`))await tap('#pkMenu .pkBtn:not(.fgoBack)');
  await waitFor(`mobileBattle.round>=2 && document.querySelector('#pkMenu').dataset.mode==='main' && !!document.querySelector('.fgoTalk')`,15000);
  await tap('.fgoTalk');await waitFor(`document.querySelector('#pkMenu').dataset.mode==='dialogue'`);await tapText('#pkMenu','Quay lại');
  await evaluate('mobileBattle.playerUnit.rage=100');
  await tapText('#pkMenu','CHIẾN ĐẤU');await tapText('#pkMenu','Quay lại'); // refresh command readiness
  await tapText('#pkMenu','ULTIMATE');
  if(await evaluate(`document.querySelector('#pkMenu').dataset.mode==='target'`))await tap('#pkMenu .pkBtn:not(.fgoBack)');
  await waitFor(`!document.querySelector('#dodgeOverlay').classList.contains('hidden')`);
  await screenshot('mobile-qte-portrait');
  await waitFor(`['↑','↓','←','→'].includes(document.querySelector('#qteArrow').textContent)`);
  const arrow=await evaluate(`document.querySelector('#qteArrow').textContent`);
  await tap(`#qtePad [data-dir="${{'↑':'ArrowUp','↓':'ArrowDown','←':'ArrowLeft','→':'ArrowRight'}[arrow]}"]`);
  await tap('#qteSkipBtn');await waitFor(`document.querySelector('#dodgeOverlay').classList.contains('hidden')`);
  await waitFor(`document.querySelector('#pkMenu').dataset.mode==='main' && !!document.querySelector('#pkMenu button')`,15000);
  await screenshot('mobile-combat');
  const autoRound=await evaluate('mobileBattle.round');
  await tap('#pkAuto');assert(await evaluate(`document.querySelector('#pkAuto').getAttribute('aria-pressed')==='true'`));
  await waitFor(`mobileBattle.round>${autoRound} && document.querySelector('#pkMenu').dataset.mode==='main' && !!document.querySelector('#pkMenu button')`,20000);
  await tap('#pkAuto');assert(await evaluate(`document.querySelector('#pkAuto').getAttribute('aria-pressed')==='false'`));
  const autoStopped=await evaluate('mobileBattle.round');await sleep(800);assert.equal(await evaluate('mobileBattle.round'),autoStopped,'Touch Auto did not stop');
  assert(await evaluate(`Array.from(document.querySelectorAll('#pkMenu .pkTouchHint')).every(h=>h.getBoundingClientRect().bottom<=h.closest('button').getBoundingClientRect().bottom+1)`),'Touch descriptions overlap other commands');
  await send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await sleep(100);
  await evaluate('mobileBattle.playerUnit.rage=100');await tapText('#pkMenu','CHIẾN ĐẤU');await tapText('#pkMenu','Quay lại');await tapText('#pkMenu','ULTIMATE');
  if(await evaluate(`document.querySelector('#pkMenu').dataset.mode==='target'`))await tap('#pkMenu .pkBtn:not(.fgoBack)');
  await waitFor(`!document.querySelector('#dodgeOverlay').classList.contains('hidden')`);await screenshot('mobile-qte-landscape');await tap('#qteSkipBtn');
  // A wide touch tablet must retain the QTE pad and touch feature descriptions.
  await send('Emulation.setDeviceMetricsOverride',{width:1024,height:768,deviceScaleFactor:1,mobile:true});await sleep(100);
  assert(await evaluate(`document.body.classList.contains('touch-ui')`));
  await load(walk);await layout('tablet');
  await send('Emulation.setDeviceMetricsOverride',{width:320,height:568,deviceScaleFactor:1,mobile:true});await sleep(100);await layout('small-phone');
  const partySave=structuredClone(walk);
  Object.assign(partySave.rpg.fighters.WIBU,{inParty:true,trust:2});
  partySave.rpg.fighters.PLAYER.quests={WIBU:{step:0,accepted:true}};
  Object.assign(partySave.rpg.fighters.PLAYER.components,{wire:2,tape:1});
  await load(partySave);await shortcut('journal');
  await tapText('#mgFooter','Wibu');
  await tapText('#mgFooter','Báo cáo');
  assert(await evaluate('RPG.player().quests.WIBU.step===1 && RPG.player().components.wire===0 && RPG.player().components.tape===0'));
  await closeModal();
  console.log('PASS mobile: combat/target/talk/ultimate/QTE and Auto toggle/stop with touch, portrait/landscape, wide tablet and small phone.');
};
