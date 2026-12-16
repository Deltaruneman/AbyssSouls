// Browser test fixture. Only change position, leaving the real movement
// checks, input, transition, chase and stamina logic in charge.
module.exports=async function({evaluate,waitFor},room){
  const [x,y]=await evaluate(`(()=>{
    const m=TD_MAPS[S.playerRoom],e=m.exits.find(d=>d.to===${JSON.stringify(room)});
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      if(![0,2,4,9].includes(m.tiles[e.y+dy]?.[e.x+dx]))continue;
      S.tdX=e.x+dx+.5;S.tdY=e.y+dy+.5;
      return [S.tdX,S.tdY];
    }
    throw Error('No open cell at exit');
  })()`);
  await waitFor(`TiuGame.touchState().interaction.includes('Đi tới')&&S.tdX===${x}&&S.tdY===${y}`);
};
