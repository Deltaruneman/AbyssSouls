/* Objective markers use the same room graph and collision paths as exploration. */
(function(root){
'use strict';
function target(goal,list){
  if(!goal)return null;
  const next=goal.route?.[1];
  if(next)return list.find(it=>it.kind==='exit'&&it.to===next);
  return list.find(it=>it.kind===goal.kind&&(goal.kind!=='npc'||it.meta?.id===goal.npc));
}
function escapeDoor(s,m,player,path,safe){
  const hunter=s.worldActors?.TIU;
  let best=null,bestScore=Infinity;
  for(const e of m.exits){
    const steps=path(s.playerRoom,player,{x:e.x+.5,y:e.y+.5});
    if(!steps)continue;
    let score=steps.length;
    if(s.tiuChase.rooms&&s.prevRoom===e.to)score+=100;
    if(safe(e.to))score-=3;
    if(hunter?.room===s.playerRoom){
      // Prefer a longer aisle over one that takes the player through the hunter.
      const clearance=p=>Math.hypot(p.x-hunter.x,p.y-hunter.y);
      if(steps.some(p=>clearance(p)<Math.min(1.65,clearance(player))))score+=30;
    }else if(hunter?.room===e.to)score+=30;
    if(score<bestScore){best=e.to;bestScore=score;}
  }
  return best;
}
function onRoute(route,a,b){
  const i=route.indexOf(a);
  return i!==-1&&(route[i+1]===b||route[i-1]===b);
}
// Only recompute the floor route when either end crosses a tile boundary.
let cached=null;
function draw(ctx,it,view,path){
  if(!it)return;
  const {room,x,y,tp,ox,oy,W,H,t,reach,chase}=view;
  const gx=it.pos[0]+.5,gy=it.pos[1]+.5;
  const cx=ox+gx*tp,cy=oy+gy*tp;
  const key=[room,Math.floor(x),Math.floor(y),Math.floor(gx),Math.floor(gy)].join('/');
  if(cached?.key!==key)cached={key,steps:path(room,{x,y},{x:gx,y:gy},true)||[]};
  const near=Math.hypot(gx-x,gy-y)<=reach,edge=cx<12||cx>W-12||cy<12||cy>H-12;
  const color=chase?'#78ffc9':'#ffda6c',dark='#20170d';
  const size=Math.max(2,Math.min(4,Math.round(tp*.055)));
  ctx.save();ctx.lineJoin='miter';
  if(!near){
    let a={x,y};
    for(const b of cached.steps){
      if(Math.hypot(b.x-gx,b.y-gy)<.52)break;
      for(const f of [.5,1]){
        const px=a.x+(b.x-a.x)*f,py=a.y+(b.y-a.y)*f;
        if(Math.hypot(px-x,py-y)<.7||Math.hypot(px-gx,py-gy)<.75)continue;
        const left=Math.round(ox+px*tp-size/2),top=Math.round(oy+py*tp-size/2);
        ctx.fillStyle='#11131ad9';ctx.fillRect(left-1,top-1,size+2,size+2);
        ctx.fillStyle=color;ctx.fillRect(left,top,size,size);
      }
      a=b;
    }
  }
  if(edge){
    const dx=cx-W/2,dy=cy-H/2;
    const k=Math.min((W/2-18)/Math.abs(dx),(H/2-18)/Math.abs(dy));
    ctx.translate(W/2+dx*k,H/2+dy*k);
    ctx.rotate(Math.atan2(dy,dx));
    ctx.beginPath();ctx.moveTo(12,0);ctx.lineTo(-8,10);ctx.lineTo(-4,0);ctx.lineTo(-8,-10);ctx.closePath();
    ctx.lineWidth=4;ctx.strokeStyle=dark;ctx.stroke();ctx.fillStyle=color;ctx.fill();
  }else if(it.kind==='npc'){
    // A small pixel exclamation above the name, or beside it against the top edge.
    const u=Math.max(2,Math.min(4,Math.round(tp/17)));
    const top=Math.round(cy-.7*tp-17-9*u+Math.sin(3*t)*2);
    const px=Math.round(top<4?Math.min(W-6*u,cx+.52*tp):cx-2*u),py=top<4?Math.max(3,cy-5*u):top;
    ctx.fillStyle=dark;ctx.fillRect(px,py,u*4,u*9);
    ctx.fillStyle=color;ctx.fillRect(px+u,py+u,u*2,u*4);ctx.fillRect(px+u,py+u*6,u*2,u*2);
  }else{
    const r=Math.round(tp*.45),len=Math.max(6,r*.48);
    ctx.translate(Math.round(cx),Math.round(cy));
    ctx.beginPath();
    for(let i=0;i<4;i++){
      ctx.moveTo(-r,-r+len);ctx.lineTo(-r,-r);ctx.lineTo(-r+len,-r);ctx.rotate(Math.PI/2);
    }
    ctx.strokeStyle=dark;ctx.lineWidth=5;ctx.stroke();
    ctx.strokeStyle=color;ctx.lineWidth=3;ctx.stroke();
  }
  ctx.restore();
}
const api={target,escapeDoor,onRoute,draw};
root.FieldGuide=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
