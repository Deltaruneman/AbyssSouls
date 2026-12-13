const assert=require('node:assert/strict');
module.exports=async function({evaluate,waitFor,screenshot,send,sleep}){
  const before=await evaluate(`JSON.parse(JSON.stringify({playerRoom:S.playerRoom,tdRoom:S.tdRoom,tdX:S.tdX,tdY:S.tdY,escapedRooftop:S.escapedRooftop||false,tiuOn:S.tiuOn,guardians:S.guardians,activeEvents:S.activeEvents,gameMinutes:S.gameMinutes}))`);
  await evaluate(`RoomTiles.preload();S.tiuOn=false;S.guardians={};S.activeEvents={};`);
  await waitFor(`Object.keys(RoomTiles.status().atlases).length===12 && Object.entries(RoomTiles.status().atlases).every(([id,a])=>a.ready && a.tiles===(id==='SEATING'?2:16))`,20000);
  const ids=await evaluate(`Object.keys(TD_MAPS)`);
  for(const id of ids){
    const room=id==='E_ROOFTOP'?'E':id;
    const fixture=await evaluate(`(()=>{const m=TD_MAPS[${JSON.stringify(id)}],dirs=[[1,0,'d','KeyD'],[-1,0,'a','KeyA'],[0,1,'s','KeyS'],[0,-1,'w','KeyW']];for(let y=1;y<m.tiles.length-1;y++)for(let x=1;x<m.tiles[y].length-1;x++)if([0,4,9].includes(m.tiles[y][x]))for(const [dx,dy,key,code]of dirs)if(m.tiles[y+dy]&&m.tiles[y+dy][x+dx]===8)return {x:x+.5,y:y+.5,dx,dy,key,code};return null;})()`);
    assert(fixture,'Missing furniture collision fixture '+id);
    await evaluate(`Object.assign(S,{playerRoom:${JSON.stringify(room)},tdRoom:${JSON.stringify(room)},tdX:${fixture.x},tdY:${fixture.y},escapedRooftop:${id==='E_ROOFTOP'}})`);
    await waitFor(`RoomTiles.status().lastRoom===${JSON.stringify(id)}`);
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:fixture.key,code:fixture.code});
    await sleep(280);
    await send('Input.dispatchKeyEvent',{type:'keyUp',key:fixture.key,code:fixture.code});
    const p=await evaluate(`({x:S.tdX,y:S.tdY})`);
    const moved=(p.x-fixture.x)*fixture.dx+(p.y-fixture.y)*fixture.dy;
    assert(moved>0 && moved<=.23,'Player did not stop at visible furniture in '+id+': '+moved);
    await screenshot('tiles-'+id.toLowerCase());
  }
  await evaluate(`Object.assign(S,${JSON.stringify(before)})`);
  await waitFor(`RoomTiles.status().lastRoom===${JSON.stringify(before.escapedRooftop?'E_ROOFTOP':before.playerRoom)}`);
  console.log('PASS: all 12 tile atlases loaded, including two north-facing seat sprites; all 10 rooms render and stop keyboard movement at furniture.');
};
