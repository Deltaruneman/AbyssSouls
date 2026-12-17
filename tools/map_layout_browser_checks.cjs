const assert=require('node:assert/strict');
module.exports=async function({evaluate,waitFor,screenshot,send,sleep,key}){
 const base=await evaluate('(()=>{const data=JSON.parse(localStorage.getItem("uit_savegame_v2"));data.state=JSON.parse(JSON.stringify(S));data.rpg=RPG.serialize();return data;})()');
 async function load(data){
  await evaluate('S.running=false;localStorage.setItem("uit_savegame_v2",'+JSON.stringify(JSON.stringify(data))+')');
  await send('Page.reload');await waitFor("typeof TiuGame!=='undefined'");await evaluate("document.querySelector('#continueBtn').click()");await waitFor('TiuGame.canExplore()');
 }
 const fixture=structuredClone(base);
 Object.assign(fixture.state,{playerRoom:'E',tdRoom:'E',tdX:9.5,tdY:9.5,worldActors:{},introPending:false,tiuOn:false,guardians:{},activeEvents:{},scavenge:{},gameMinutes:20,nextEventAt:999,nextNpcMoveAt:999,nextMonsterMoveAt:999,stamina:100});
 delete fixture.state.npcWorld;
 for(const f of Object.values(fixture.rpg.fighters))if(!f.isPlayer)f.alive=false;
 await load(fixture);await waitFor("RoomTiles.status().lastRoom==='E'");
 assert(await evaluate("S.tdY<9&&TD_MAPS.E.tiles[Math.floor(S.tdY)][Math.floor(S.tdX)]!==8"),'Legacy position stayed inside elevator');
 await evaluate("if(!document.querySelector('#miniMapWrap').classList.contains('panel-open'))document.querySelector('#mapToggleBtn').click()");
 await screenshot('layout-elevators');
 await key('m','KeyM');await waitFor("!document.querySelector('#mapModal').classList.contains('hidden')");
 const positions=await evaluate("Object.entries(TD_CAMPUS_POS).map(([id,p])=>({id,expected:p,mini:[parseFloat(document.querySelector('#mini-node-'+id).style.left),parseFloat(document.querySelector('#mini-node-'+id).style.top)],full:[parseFloat(document.querySelector('#modal-node-'+id).style.left),parseFloat(document.querySelector('#modal-node-'+id).style.top)]}))");
 for(const p of positions){assert.deepEqual(p.mini,p.expected,p.id);assert.deepEqual(p.full,p.expected,p.id);}
 await screenshot('layout-campus-clockwise');await key('Escape');await waitFor('TiuGame.canExplore()');
 const route=['E','A','LIB','PARK','B','CANTEEN','C','D','FIELD','E'];
 for(let i=0;i<route.length-1;i++){
  const from=route[i],to=route[i+1];
  await evaluate("(()=>{const m=TD_MAPS["+JSON.stringify(from)+"],e=m.exits.find(e=>e.to==="+JSON.stringify(to)+");const p=[[1,0],[-1,0],[0,1],[0,-1]].map(([x,y])=>[e.x+x,e.y+y]).find(([x,y])=>[0,2,4,9].includes(m.tiles[y]?.[x]));if(!p)throw Error('Blocked approach');S.tdX=p[0]+.5;S.tdY=p[1]+.5;})()");
  await sleep(140);await key('e','KeyE');
  await waitFor("document.querySelector('#travelLoading.on .tlBg')");
  assert(await evaluate(`(async()=>{
    const bg=document.querySelector('#travelLoading .tlBg');
    const img=new Image();
    img.src=getComputedStyle(bg).backgroundImage.slice(5,-2);
    await img.decode();
    return [...document.querySelectorAll('.carouselSlide')].some(slide=>
      getComputedStyle(slide).backgroundImage===getComputedStyle(bg).backgroundImage);
  })()`),'Missing travel or carousel artwork for '+to);
  if(to==='PARK'||to==='A'){await sleep(300);await screenshot('travel-'+to.toLowerCase());}
  await waitFor('S.playerRoom==='+JSON.stringify(to));await waitFor('TiuGame.canExplore()');
  assert(await evaluate("(()=>{const e=TD_MAPS["+JSON.stringify(to)+"].exits.find(e=>e.to==="+JSON.stringify(from)+");return Math.hypot(S.tdX-e.x-.5,S.tdY-e.y-.5)<=1.1;})()"),'Arrival did not use reciprocal portal '+from+' -> '+to);
  if(to==='A'||to==='D'){await sleep(140);await screenshot('layout-'+to.toLowerCase());}
 }
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await sleep(200);await key('m','KeyM');
 assert(await evaluate("document.documentElement.scrollWidth<=innerWidth"),'Mobile map overflow');await screenshot('layout-campus-mobile');await key('Escape');
 await send('Emulation.setTouchEmulationEnabled',{enabled:false});await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await load(base);
 console.log('PASS: rotated mini/full schematic, old-save relocation, all nine rooms through reciprocal real gates and mobile map.');
};
