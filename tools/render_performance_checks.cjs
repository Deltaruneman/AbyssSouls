const assert=require('node:assert/strict');
module.exports=async function({evaluate,waitFor,send,sleep,output,screenshot}){
 const fs=require('node:fs'),path=require('node:path'),results=[];
 await evaluate("S.tiuOn=false;S.guardians={};S.activeEvents={B:{deadline:9999,start:0}};S.nextEventAt=99999;S.npcRoom={WIBU:'FIELD',LINH:'FIELD',TRONG:'FIELD',TOBY:'FIELD'};");
 async function measure(name,width,height,mobile,paused=false,moving=false){
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:mobile?3:1,mobile});
  await send('Emulation.setTouchEmulationEnabled',{enabled:mobile,maxTouchPoints:5});
  await evaluate('S.paused='+paused);
  await sleep(350);
  await evaluate("window.renderMeasure={mutations:0,frames:RoomAtmosphere.status().frames,start:performance.now(),gameMinutes:S.gameMinutes};window.renderObserver=new MutationObserver(records=>{renderMeasure.mutations+=records.length;});for(const id of ['hud','miniMapWrap','mapModal','mobileControls'])renderObserver.observe(document.getElementById(id),{subtree:true,childList:true,attributes:true,characterData:true});");
  const startX=await evaluate('S.tdX');
  if(moving)await send('Input.dispatchKeyEvent',{type:'keyDown',key:'d',code:'KeyD'});
  await sleep(2000);
  if(moving){await send('Input.dispatchKeyEvent',{type:'keyUp',key:'d',code:'KeyD'});assert(await evaluate('S.tdX')>startX+5,'Paint budget slowed physical movement');}
  const result=await evaluate("(()=>{renderObserver.disconnect();const c=document.querySelector('#tdCanvas'),r=document.querySelector('#roomBanner').getBoundingClientRect();return {...renderMeasure,elapsed:performance.now()-renderMeasure.start,frames:RoomAtmosphere.status().frames-renderMeasure.frames,gameElapsed:S.gameMinutes-renderMeasure.gameMinutes,canvasPixels:c.width*c.height,roomHeight:r.height,metrics:window.TiuGame.renderStats?.()||null};})()");
  delete result.start;delete result.gameMinutes;
  results.push({name,...result});
  await screenshot('performance-'+name);
 }
 await measure('desktop',1440,900,false);
 await measure('mobile-portrait',390,844,true);
 await measure('mobile-landscape',844,390,true);
 await measure('paused',1440,900,false,true);
 await evaluate("Object.assign(S,{paused:false,playerRoom:'A',tdRoom:'A',tdX:8.5,tdY:10.5,escapedRooftop:false});");
 await measure('mobile-moving',844,390,true,false,true);
 if(results.every(r=>r.metrics)){
  for(const r of results){
   assert(r.mutations<500,r.name+' excessive DOM writes '+r.mutations);
   if(r.name.startsWith('mobile')){assert(r.frames<=66,r.name+' exceeded mobile paint budget');assert(r.gameElapsed>.8,r.name+' slowed the game clock');}
   if(r.name==='paused'){assert.equal(r.frames,0);assert.equal(r.gameElapsed,0);}
  }
 }
 fs.writeFileSync(path.join(output,'render-performance.json'),JSON.stringify(results,null,2));
 console.log('RENDER MEASUREMENTS '+JSON.stringify(results));
};
