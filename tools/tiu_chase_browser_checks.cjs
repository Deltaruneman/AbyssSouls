const assert=require('node:assert/strict');
module.exports=async function({evaluate,waitFor,screenshot,send,sleep}){
  await evaluate(`window.chaseSavedState=JSON.parse(JSON.stringify(S));
    S.tiuOn=true;S.invulnUntil=0;S.nextMonsterMoveAt=99999;S.nextEventAt=99999;
    S.tiuChase={active:false,rooms:0,cooldownUntil:0};S.monsterRoom=S.playerRoom;
    const tiles=TD_MAPS[S.playerRoom].tiles,p=[];
    for(let y=0;y<tiles.length;y++)for(let x=0;x<tiles[y].length;x++)if(tiles[y][x]===0)p.push({x:x+.5,y:y+.5});
    p.sort((a,b)=>Math.hypot(b.x-S.tdX,b.y-S.tdY)-Math.hypot(a.x-S.tdX,a.y-S.tdY));
    S.worldActors.TIU={room:S.playerRoom,...p[0],to:null,idle:0};`);
  try{
    await waitFor(`S.tiuChase.active&&document.body.classList.contains('tiu-chase-glitch')`);
    assert(await evaluate(`getComputedStyle(document.querySelector('#tiuChaseFx')).display==='block'`));
    assert(await evaluate(`getComputedStyle(document.querySelector('#tdCanvas')).animationName==='tiuChaseShake'`));
    await screenshot('02-tiu-pursuit');
    // Movement preferences update during a live chase; the border remains readable.
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await waitFor(`!document.body.classList.contains('tiu-chase-shake')&&!document.body.classList.contains('tiu-chase-glitch')`);
    assert(await evaluate(`getComputedStyle(document.querySelector('#tiuChaseFx')).display==='block'`));
    await evaluate(`S.paused=true;S.tiuChase.rooms=1;S.monsterRoom=S.playerRoom==='A'?'B':'A';S.worldActors.TIU.room=S.monsterRoom;`);
    await sleep(60);
    assert(await evaluate(`document.body.classList.contains('tiu-chase-active')`),'Warning ended after only one exit');
    assert(await evaluate(`document.querySelector('#chaseStatus').offsetWidth>0&&document.querySelector('#chaseStatus').textContent.includes((TiuHunt.escapeRooms(S)-1)+' lần')`));
    await evaluate(`S.tiuChase={active:false,rooms:2,cooldownUntil:S.gameMinutes+5}`);
    await waitFor(`!document.body.classList.contains('tiu-chase-active')`);
    assert(await evaluate(`getComputedStyle(document.querySelector('#tiuChaseFx')).display==='none'`));
  }finally{
    await send('Emulation.setEmulatedMedia',{features:[]});
    await evaluate(`for(const k of Object.keys(S))delete S[k];Object.assign(S,chaseSavedState);delete window.chaseSavedState;`);
    await sleep(60);
  }
  console.log('PASS: live TIU encounter, persistent pursuit border, glitch/shake and reduced motion cleanup.');
};
