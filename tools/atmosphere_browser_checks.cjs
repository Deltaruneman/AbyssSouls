const assert=require('node:assert/strict');
module.exports=async function({evaluate,waitFor,screenshot,send,sleep}){
 const before=await evaluate('JSON.parse(JSON.stringify({...S,escapedRooftop:!!S.escapedRooftop}))');
 const saved=await evaluate("localStorage.getItem('uit_savegame_v2')");
 try{
  await evaluate("S.paused=true;S.tiuOn=false;S.guardians={};S.activeEvents={};RoomTiles.preload();");
  await waitFor("['SCHOOL','CAMPUS','MATERIALS','FITTINGS'].every(k=>RoomTiles.status().atlases[k]?.ready)&&Object.values(RoomTiles.status().atlases).every(a=>a.ready)");
  const collision=await evaluate("JSON.stringify(Object.fromEntries(Object.entries(TD_MAPS).map(([id,m])=>[id,{tiles:m.tiles,exits:m.exits}])))");
  for(const id of ['A','C','LIB','CANTEEN','PARK','FIELD','E_ROOFTOP']){
   const room=id==='E_ROOFTOP'?'E':id;
   await evaluate('Object.assign(S,'+JSON.stringify({playerRoom:room,tdRoom:room,tdX:9.5,tdY:6.5,escapedRooftop:id==='E_ROOFTOP'})+')');
   await evaluate("(()=>{const d=JSON.parse(localStorage.getItem('uit_savegame_v2'));d.state=JSON.parse(JSON.stringify(S));d.rpg=RPG.serialize();localStorage.setItem('uit_savegame_v2',JSON.stringify(d));document.querySelector('#continueBtn').click();S.paused=true;})()");
   if(id==='E_ROOFTOP')await evaluate("S.escapedRooftop=true");
   await waitFor('RoomAtmosphere.status().room==='+JSON.stringify(id));
   assert(await evaluate('RoomAtmosphere.status().lights>0'));
   await screenshot('atmosphere-'+id.toLowerCase());
  }
  assert.equal(await evaluate("JSON.stringify(Object.fromEntries(Object.entries(TD_MAPS).map(([id,m])=>[id,{tiles:m.tiles,exits:m.exits}])))"),collision,'Art changed collision maps');
  // Isolate light on a white floor so occlusion is measured independently of the artwork.
  const light=await evaluate("(()=>{const m={cols:20,rows:12,tiles:Array.from({length:12},()=>Array(20).fill(0))};m.tiles[6][7]=8;const c=document.createElement('canvas');c.width=400;c.height=240;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,400,240);RoomAtmosphere.lighting(ctx,m,'B',20,0,0,{x:6.5,y:6.5,time:0,reduced:true,flash:false});const value=(x,y)=>ctx.getImageData(x*20,y*20,1,1).data[0];return {blocked:value(8.5,6.5),clear:value(4.5,6.5),near:value(6.5,6.5),far:value(16,9)};})()");
  assert(light.clear>light.blocked+15&&light.near>light.far+40,JSON.stringify(light));
  const steady=await evaluate("(()=>{const m=TD_MAPS.A,c=document.createElement('canvas');c.width=m.cols*20;c.height=m.rows*20;const ctx=c.getContext('2d');const draw=time=>{ctx.clearRect(0,0,c.width,c.height);RoomAtmosphere.lighting(ctx,m,'A',20,0,0,{x:9.5,y:10.5,time,reduced:false,flash:false});return c.toDataURL();};return draw(0)===draw(18);})()");
  assert(steady,'Flash-disabled lighting changed intensity over time');
  await evaluate("Object.assign(S,{playerRoom:'A',tdRoom:'A',tdX:9.5,tdY:10.5,escapedRooftop:false,paused:false})");
  await waitFor("RoomAtmosphere.status().room==='A'&&RoomTiles.status().lastRoom==='A'");
  const initial=await evaluate('S.tdX');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'d',code:'KeyD'});
  await sleep(260);
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'d',code:'KeyD'});
  assert(await evaluate('S.tdX')>initial+.4,'Animated player stopped moving');
  await evaluate("S.paused=true");await sleep(150);
  const paused=await evaluate("document.querySelector('#tdCanvas').toDataURL()");
  const pausedTime=await evaluate("RoomAtmosphere.status().time");await sleep(180);
  assert.equal(await evaluate("RoomAtmosphere.status().time"),pausedTime);
  assert.equal(await evaluate("document.querySelector('#tdCanvas').toDataURL()"),paused,'Paused room kept animating');
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  // Reduced motion still allows roaming NPCs. Keep them outside the room for pixel comparisons.
  await evaluate("for(const [id,a] of Object.entries(S.worldActors))if(id!=='TIU'){a.room=S.npcRoom[id]='FIELD';a.to=null;} S.paused=false");
  await waitFor("RoomAtmosphere.status().motes===0");
  const quiet=await evaluate("document.querySelector('#tdCanvas').toDataURL()");await sleep(180);
  assert.equal(await evaluate("RoomAtmosphere.status().motes"),0);
  assert.equal(await evaluate("document.querySelector('#tdCanvas').toDataURL()"),quiet,'Reduced motion kept ambient animation');
  await screenshot('atmosphere-reduced-motion');
  await send('Emulation.setEmulatedMedia',{features:[]});
  await evaluate("S.paused=false");
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  for(const [name,width,height]of [['portrait',390,844],['landscape',844,390]]){
   await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
   await waitFor("document.body.classList.contains('touch-ui')&&!document.querySelector('#mobileControls').classList.contains('hidden')");
   await sleep(200);
   assert(await evaluate("document.documentElement.scrollWidth<=innerWidth"),'Mobile overflow');
   await screenshot('atmosphere-mobile-'+name);
  }
  assert(await evaluate("RoomAtmosphere.status().cacheSize<=10"));
  console.log('PASS: room lighting, wall/furniture occlusion, untouched collisions, moving player, pause/reduced motion and mobile atmosphere.');
 }finally{
  await send('Emulation.setTouchEmulationEnabled',{enabled:false});
  await send('Emulation.setEmulatedMedia',{features:[]});
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await evaluate('localStorage.setItem("uit_savegame_v2",'+JSON.stringify(saved)+');Object.assign(S,'+JSON.stringify(before)+');S.lastTick=performance.now()');
 }
};
