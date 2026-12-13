const assert=require('node:assert/strict');
module.exports=async function({evaluate,waitFor,send,sleep,screenshot,key}){
 const base=await evaluate("({v:2,savedAt:Date.now(),state:JSON.parse(JSON.stringify(S)),rpg:RPG.serialize(),story:JSON.parse(localStorage.getItem('uit_savegame_v2')).story})");
 const clone=x=>JSON.parse(JSON.stringify(x));
 function fixture(night=1){
  const d=clone(base);Object.assign(d.state,{chapter:1,night,playerRoom:'A',tdRoom:'A',tdX:6.5,tdY:4.5,gameMinutes:20,introPending:false,escapedRooftop:false,tiuOn:false,monsterRoom:'E',invulnUntil:0,
   activeEvents:{},guardians:{},guardianPending:null,scavenge:{},npcApproach:undefined,tiuHunt:undefined,tiuChase:{active:false,rooms:0,cooldownUntil:0},
   nextMonsterMoveAt:9999,nextEventAt:9999,npcRoom:{WIBU:'FIELD',LINH:'A',TRONG:'FIELD',TOBY:'FIELD'},
   worldActors:{LINH:{room:'A',x:5.5,y:4.5,to:null,idle:99}},
   npcWorld:{v:1,nextId:1,nextThink:9999,battles:[],tasks:{},cooldowns:{WIBU:9999,LINH:9999,TRONG:9999,TOBY:9999},pairs:{},history:[]}});
  return d;
 }
 async function load(data){
  await evaluate("S.running=false;localStorage.setItem('uit_savegame_v2',"+JSON.stringify(JSON.stringify(data))+")");
  await send('Page.reload');await waitFor("typeof TiuGame!=='undefined'&&!document.querySelector('#titleScreen').classList.contains('hidden')");
  await evaluate("document.querySelector('#continueBtn').click()");await waitFor('TiuGame.canExplore()');
 }
 const aid=fixture();aid.rpg.fighters.PLAYER.hp=30;aid.rpg.fighters.LINH.trust=1;aid.rpg.fighters.LINH.items={bimbim:1};
 aid.state.npcWorld.tasks.LINH={kind:'aid',room:'A',target:'PLAYER',progress:0};
 await load(aid);await waitFor("RPG.player().hp>=60&&!(RPG.get('LINH').items.bimbim)");
 assert(await evaluate("S.npcWorld.history.some(e=>e.kind==='personality'&&e.ids.includes('LINH'))"));
 await key('e','KeyE');await waitFor("!document.querySelector('#mgModal').classList.contains('hidden')");
 assert(await evaluate("document.querySelector('.npcPersonality').textContent.includes('Bảo vệ')"));
 await screenshot('p2-npc-personality');await key('Escape');
 await key('q','KeyQ');assert(await evaluate("document.querySelector('.npcActivity').textContent.includes('Hiếu chiến')&&document.querySelector('.huntGuide').textContent.includes('Đêm 1')"));
 await screenshot('p2-journal');await key('Escape');
 // The actual Shift movement path must emit a nearby noise clue.
 const hearing=fixture(2);hearing.state.tiuOn=true;hearing.state.monsterRoom='B';hearing.rpg.fighters.PLAYER.hp=hearing.rpg.fighters.PLAYER.maxHp;
 await load(hearing);
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Shift',code:'ShiftLeft',modifiers:8});
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'d',code:'KeyD',modifiers:8});
 await sleep(600);
 await send('Input.dispatchKeyEvent',{type:'keyUp',key:'d',code:'KeyD',modifiers:8});
 await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Shift',code:'ShiftLeft'});
 await waitFor("S.tiuHunt?.heard?.kind==='sprint'&&document.querySelector('#tiuLastSeen').textContent.includes('điều tra')");
 await screenshot('p2-night2-hearing');
 const heard=await evaluate('JSON.parse(JSON.stringify(S.tiuHunt.heard))');
 await send('Page.reload');await waitFor("typeof TiuGame!=='undefined'&&!document.querySelector('#titleScreen').classList.contains('hidden')");
 await evaluate("document.querySelector('#continueBtn').click()");await waitFor('TiuGame.canExplore()');
 assert.deepEqual(await evaluate('S.tiuHunt.heard'),heard,'Reload discarded a heard clue');
 // The third night announces an interception on a reachable exit.
 const ambush=fixture(3);ambush.state.tiuOn=true;ambush.state.nextMonsterMoveAt=.1;
 ambush.state.tiuHunt={v:1,heard:{room:'A',kind:'door',at:20,expires:55},ambush:null,trail:[{from:'B',to:'A',at:19}],nextAmbushAt:0,noiseAt:20,sprintDistance:0,arrivalUntil:0};
 await load(ambush);
 await waitFor("!!S.tiuHunt.ambush&&document.querySelector('#nightBrief').textContent.includes('mai phục')");
 const interception=await evaluate("({room:S.tiuHunt.ambush.room,readyAt:S.tiuHunt.ambush.readyAt,now:S.gameMinutes})");
 assert(interception.readyAt>interception.now+9,'No reaction window before ambush');
 assert(await evaluate("document.querySelector('#mini-node-'+S.tiuHunt.ambush.room).classList.contains('ambush-warning')"));
 await screenshot('p2-night3-ambush');
 await key('q','KeyQ');assert(await evaluate("document.querySelector('.huntGuide').textContent.includes('ba lần')"));await key('Escape');
 // Travel through three real map doors while a distant hunter is following.
 const chase=fixture(3);chase.state.tiuOn=true;chase.state.monsterRoom='A';
 chase.state.worldActors.TIU={room:'A',x:1.5,y:4.5,to:null,idle:0};chase.state.tiuChase={active:true,rooms:0,cooldownUntil:0};
 await load(chase);await waitFor("document.querySelector('#tiuLastSeen').textContent.includes('3 lần')");
 for(const [index,room]of ['B','C','D'].entries()){
  await key('m','KeyM');await waitFor("!document.querySelector('#mapModal').classList.contains('hidden')");
  await evaluate("document.querySelector('#modal-node-"+room+"').click()");
  await waitFor('S.playerRoom==='+JSON.stringify(room));await waitFor('TiuGame.canExplore()');
  if(index<2)assert(await evaluate("S.tiuChase.active&&S.tiuChase.rooms==="+(index+1)));
 }
 assert(await evaluate("!S.tiuChase.active&&S.log.some(l=>l.msg.includes('3 lần đổi phòng'))"));
 await screenshot('p2-night3-escaped');
 console.log('PASS P2: real NPC aid/traits, night-specific journal, sprint hearing and reload, telegraphed ambush and three-door physical escape.');
};
