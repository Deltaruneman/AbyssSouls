(function(root){
  'use strict';
  const base='assets/images/quests/';
  const spots=new WeakMap();
  function image(id){return base+id+'.png';}
  // Pick a floor tile connected to the spawn, clear of doors and fixed props.
  function spot(m,offset=0){
    if(spots.has(m))return spots.get(m)[offset?1:0];
    const start=m._ix.spawn,queue=[start],seen=new Set([start.join(',')]);
    for(let i=0;i<queue.length;i++){
      const [x,y]=queue[i];
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const nx=x+dx,ny=y+dy,key=nx+','+ny;
        if(seen.has(key)||![0,2,4,9].includes(m.tiles[ny]?.[nx]))continue;
        seen.add(key);queue.push([nx,ny]);
      }
    }
    const free=queue.filter(([x,y])=>m.tiles[y][x]===0&&
      m._ix.exitList.every(e=>Math.hypot(x-e.pos[0],y-e.pos[1])>2)&&
      m._ix.items.every(p=>Math.hypot(x-p[0],y-p[1])>1)&&
      (!m._ix.event||Math.hypot(x-m._ix.event[0],y-m._ix.event[1])>2));
    free.sort((a,b)=>Math.hypot(a[0]-m.cols/2,a[1]-m.rows/2)-Math.hypot(b[0]-m.cols/2,b[1]-m.rows/2)||a[1]-b[1]||a[0]-b[0]);
    const gate=free[0]||start,friend=free.find(p=>Math.hypot(p[0]-gate[0],p[1]-gate[1])>=3)||free.at(-1)||start;
    spots.set(m,[gate,friend]);
    return offset?friend:gate;
  }
  const api={image,spot};
  if(typeof module==='object')module.exports=api;
  else root.QuestAssets=api;
})(typeof window==='object'?window:globalThis);
