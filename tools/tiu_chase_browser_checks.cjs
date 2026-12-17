const assert=require('node:assert/strict');
module.exports=async function({evaluate,waitFor,screenshot,send,sleep}){
  await evaluate(`window.chaseSavedState=JSON.parse(JSON.stringify(S));
    window.wispDraws=0;window.chaseDrawImage=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
      if(img.src?.endsWith('/tiu-wisps.png'))wispDraws++;
      return chaseDrawImage.call(this,img,...args);
    };
    S.firstSight='done';S.tiuOn=true;S.invulnUntil=0;S.nextMonsterMoveAt=99999;S.nextEventAt=99999;
    S.npcRoom.TOBY='FIELD'; // Keep other prey out of this pursuit.
    S.tiuChase={active:false,rooms:0,cooldownUntil:0};S.monsterRoom=S.playerRoom;
    // The clear aisle in A is eight tiles long, just inside night-one vision.
    S.playerRoom=S.monsterRoom=S.tdRoom='A';S.tdX=9.5;S.tdY=4.5;
    S.worldActors.TIU={room:'A',x:1.5,y:4.5,faceX:1,faceY:0,to:null,idle:0};`);
  try{
    await waitFor(`S.tiuChase.active&&document.body.classList.contains('tiu-chase-glitch')`);
    assert(await evaluate(`getComputedStyle(document.querySelector('#tiuChaseFx')).display==='block'`));
    assert(await evaluate(`getComputedStyle(document.querySelector('#tdCanvas')).animationName==='tiuChaseShake'`));
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'d',code:'KeyD'});
    await waitFor('wispDraws>4&&S.worldActors.TIU.x>=6&&S.tdX>10');
    await evaluate('S.paused=true');
    await screenshot('02-tiu-pursuit');
    await evaluate('S.paused=false');
    await send('Input.dispatchKeyEvent',{type:'keyUp',key:'d',code:'KeyD'});
    // Movement preferences update during a live chase; the border remains readable.
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await waitFor(`!document.body.classList.contains('tiu-chase-shake')&&!document.body.classList.contains('tiu-chase-glitch')`);
    const stopped=await evaluate('wispDraws');await sleep(90);
    assert.equal(await evaluate('wispDraws'),stopped,'Wisps kept rendering with reduced motion');
    assert(await evaluate(`getComputedStyle(document.querySelector('#tiuChaseFx')).display==='block'`));
    await evaluate(`S.paused=true;S.tiuChase.rooms=1;S.monsterRoom=S.playerRoom==='A'?'B':'A';S.worldActors.TIU.room=S.monsterRoom;`);
    await sleep(60);
    assert(await evaluate(`document.body.classList.contains('tiu-chase-active')`),'Warning ended after only one exit');
    assert(await evaluate(`document.querySelector('#chaseStatus').offsetWidth>0&&document.querySelector('#chaseStatus').textContent.includes((TiuHunt.escapeRooms(S)-1)+' lần')`));
    await evaluate(`S.tiuChase={active:false,rooms:2,cooldownUntil:S.gameMinutes+5}`);
    await waitFor(`!document.body.classList.contains('tiu-chase-active')`);
    assert(await evaluate(`getComputedStyle(document.querySelector('#tiuChaseFx')).display==='none'`));
  }finally{
    await send('Input.dispatchKeyEvent',{type:'keyUp',key:'d',code:'KeyD'});
    await evaluate('CanvasRenderingContext2D.prototype.drawImage=chaseDrawImage;delete window.chaseDrawImage;delete window.wispDraws;');
    await send('Emulation.setEmulatedMedia',{features:[]});
    await evaluate(`for(const k of Object.keys(S))delete S[k];Object.assign(S,chaseSavedState);delete window.chaseSavedState;`);
    await sleep(60);
  }
  console.log('PASS: live TIU encounter, persistent pursuit border, glitch/shake and reduced motion cleanup.');
};
