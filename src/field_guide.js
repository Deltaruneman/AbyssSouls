/* Objective markers use the same room graph and collision paths as exploration. */
(function(root){
'use strict';
function target(goal,list){
  if(!goal)return null;
  const next=goal.route?.[1];
  if(next)return list.find(it=>it.kind==='exit'&&it.to===next);
  return list.find(it=>it.kind===goal.kind&&(goal.kind!=='npc'||it.meta?.id===goal.questId));
}
function questRoute(s,me,goal,path){
  if(!goal.questId||!goal.kind||!goal.room||s.tiuChase?.active||s.escapedRooftop)return [];
  const quest=me.quests?.[goal.questId];
  // Older saves only record the step. A reported step implies the quest was started.
  if(!(quest?.accepted||quest?.step>0)||me.bonds?.[goal.questId])return [];
  return path(s.playerRoom,goal.room,false)||[];
}
function onRoute(route,a,b){
  const i=route.indexOf(a);
  return i!==-1&&(route[i+1]===b||route[i-1]===b);
}
// Only recompute the floor route when either end crosses a tile boundary.
let cached=null;
function draw(ctx,it,view,path){
  if(!it)return;
  const {room,x,y,tp,ox,oy,W,H,t,reach}=view;
  const gx=it.pos[0]+.5,gy=it.pos[1]+.5;
  const cx=ox+gx*tp,cy=oy+gy*tp;
  const key=[room,Math.floor(x),Math.floor(y),Math.floor(gx),Math.floor(gy)].join('/');
  if(cached?.key!==key)cached={key,steps:path(room,{x,y},{x:gx,y:gy},true)||[]};
  const near=Math.hypot(gx-x,gy-y)<=reach,edge=cx<12||cx>W-12||cy<12||cy>H-12;
  const color='#ffda6c',dark='#20170d';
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
// A single pointer near the player. It never changes the personal quest trail.
function drawIncident(ctx,it,{x,y,tp,ox,oy,W,H,t}){
  const dx=it.pos[0]+.5-x,dy=it.pos[1]+.5-y;
  const distance=Math.hypot(dx,dy);
  const size=Math.max(9,Math.min(16,tp*.29));
  const angle=distance<.6?Math.PI/2:Math.atan2(dy,dx);
  const radius=distance<.6?-Math.max(22,tp*.9):Math.max(size*2.2,tp*.95)+Math.sin(t*4)*2;
  const pos=(center,dir,limit)=>Math.max(size+3,Math.min(limit-size-3,Math.round(center+dir*radius)));
  ctx.save();
  ctx.translate(pos(ox+x*tp,Math.cos(angle),W),pos(oy+y*tp,Math.sin(angle),H));
  ctx.rotate(angle);
  ctx.lineJoin='round';
  ctx.beginPath();
  ctx.moveTo(size,0);ctx.lineTo(-size*.2,-size*.82);ctx.lineTo(-size*.2,-size*.34);
  ctx.lineTo(-size,-size*.34);ctx.lineTo(-size,size*.34);ctx.lineTo(-size*.2,size*.34);
  ctx.lineTo(-size*.2,size*.82);ctx.closePath();
  ctx.lineWidth=5;ctx.strokeStyle='#2b0710';ctx.stroke();
  ctx.fillStyle='#ff3045';ctx.fill();
  ctx.lineWidth=1.3;ctx.strokeStyle='#ffb2ab';ctx.stroke();
  ctx.restore();
}
const api={target,questRoute,onRoute,draw,drawIncident};
root.FieldGuide=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
