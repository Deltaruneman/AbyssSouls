/* Campaign pursuit and recovery rules. */
(function(root){
'use strict';
const mode=s=>s.chapter===2?1:Math.max(1,Math.min(3,s.night||1));
const respawnMinutes=60,legacyRespawnMinutes=120;
function savedRespawnMinutes(s){
 return s.tiuHunt?.v===2?respawnMinutes:legacyRespawnMinutes;
}
// The battle cost is charged when the results close. Start the wait after that cost.
function vanish(s,battleMinutes=0){
 if(!s.tiuOn||s.final)return false;
 s.tiuOn=false;
 s.tiuRespawnAt=s.gameMinutes+battleMinutes+respawnMinutes;
 s.monsterRoom=null;
 s.lastSeenRoom=null;
 s.tiuChase={active:false,rooms:0,cooldownUntil:0};
 ensure(s).sprintDistance=0;
 lost(s);
 if(s.worldActors){
  delete s.worldActors.TIU;
  for(const actor of Object.values(s.worldActors)){
   if(actor.panicking){actor.panicking=false;actor.to=null;actor.moving=false;}
  }
 }
 return true;
}
function respawn(s,rooms,safe,rng=Math.random){
 if(s.tiuRespawnAt==null||s.gameMinutes<s.tiuRespawnAt||s.final||s.escapedRooftop||s.gameMinutes>=s.nightTotalMin)return false;
 const choices=Object.keys(rooms).filter(r=>r!==s.playerRoom&&!safe(r));
 const empty=choices.filter(r=>!Object.values(s.npcRoom).includes(r));
 const pool=empty.length?empty:choices;
 if(!pool.length)return false;
 s.monsterRoom=pool[Math.floor(rng()*pool.length)];
 delete s.tiuRespawnAt;
 s.tiuOn=true;
 return true;
}
function ensure(s){
 if(!s.tiuHunt)s.tiuHunt={v:2};
 return s.tiuHunt;
}
function valid(h,rooms){
 const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v),num=Number.isFinite,room=r=>rooms.includes(r);
 if(!obj(h)||![1,2].includes(h.v))return false;
 const point=p=>obj(p)&&num(p.x)&&num(p.y)&&p.x>=0&&p.y>=0&&p.x<256&&p.y<256;
 if(h.noiseAt!=null&&!num(h.noiseAt))return false;
 if(h.sprintDistance!=null&&(!num(h.sprintDistance)||h.sprintDistance<0||h.sprintDistance>=2))return false;
 if(h.heard!=null){
  const c=h.heard;
  if(!obj(c)||!room(c.room)||!['sprint','battle','door'].includes(c.kind)||!num(c.at)||!num(c.expires)||c.expires<c.at)return false;
  if(c.point!=null&&!point(c.point)||c.from!=null&&!room(c.from))return false;
 }
 if(h.failedPlan!=null&&!['guard','summon','strike'].includes(h.failedPlan))return false;
 if(h.focus!=null&&(!point(h.focus)||!room(h.focus.room)||!['track','search'].includes(h.focus.kind)||!num(h.focus.left)||h.focus.left<0||h.focus.left>10))return false;
 return true;
}
function restore(s){
 // Old saves stored a two-hour deadline and, sometimes, a scripted first chase.
 if(s.tiuHunt?.v!==2){
  if(s.tiuRespawnAt!=null)s.tiuRespawnAt=Math.max(s.gameMinutes,s.tiuRespawnAt-legacyRespawnMinutes+respawnMinutes);
  if(s.tiuHunt||s.tiuRespawnAt!=null){
   const {focus,failedPlan,heard,noiseAt,sprintDistance}=s.tiuHunt||{};
   s.tiuHunt={v:2,focus,failedPlan,heard,noiseAt,sprintDistance};
  }
  if(!s.tiuChase?.active&&s.worldActors?.TIU&&(s.firstSight||s.tiuLureRoom))s.worldActors.TIU.to=null;
 }
 if(s.firstSight)s.hasMetTiu=s.firstSight!=='armed';
 delete s.firstSight;
 delete s.tiuChase?.headStart;
 delete s.tiuLureRoom;
}
function distance(rooms,from,to){
 const q=[[from,0]],seen=new Set([from]);
 for(let i=0;i<q.length;i++){
  const [room,n]=q[i];if(room===to)return n;
  for(const next of rooms[room]?.connects||[])if(!seen.has(next)){seen.add(next);q.push([next,n+1]);}
 }
 return 99;
}
function noise(s,room,kind,rooms,{safe=()=>false,log=()=>{},point}={}){
 if(!s.tiuOn||mode(s)<2||(kind==='door'&&mode(s)<3)||s.worldActors?.TIU?.prey||s.final||s.escapedRooftop||(kind!=='battle'&&s.gameMinutes<s.invulnUntil)||safe(room)||s.tiuChase?.active)return false;
 const h=ensure(s),range=kind==='battle'?3:2;
 if((h.noiseAt!=null&&s.gameMinutes-h.noiseAt<12)||distance(rooms,s.monsterRoom,room)>range)return false;
 h.heard={room,kind,at:s.gameMinutes,expires:s.gameMinutes+35};h.noiseAt=s.gameMinutes;
 if(point)h.heard.point={x:point.x,y:point.y};
 else if(kind==='battle'&&s.tdRoom===room&&Number.isFinite(s.tdX)&&Number.isFinite(s.tdY))h.heard.point={x:s.tdX,y:s.tdY};
 h.focus=null;
 if(s.worldActors?.TIU)s.worldActors.TIU.to=null;
 const label=kind==='sprint'?'tiếng chạy':kind==='battle'?'tiếng giao tranh':'tiếng cửa';
 log('👂 '+label+' tại '+rooms[room].name+' đã thu hút The TIU. Hãy rời đi hoặc đi bộ để giữ yên lặng.','warn');
 return true;
}
function sprint(s,tiles,rooms,opts){
 if(mode(s)<2||!s.tiuOn)return;
 const h=ensure(s);h.sprintDistance=(h.sprintDistance||0)+tiles;
 if(h.sprintDistance<2)return;
 h.sprintDistance=0;
 // During pursuit only a nearby burst of running updates the last known
 // point. Walking behind cover leaves it untouched.
 if(s.tiuChase?.active&&s.playerRoom===s.monsterRoom&&h.focus&&opts?.point&&
    !opts.safe?.(s.playerRoom)&&s.gameMinutes>=s.invulnUntil){
  h.focus.x=opts.point.x;h.focus.y=opts.point.y;h.focus.left=3;
  return true;
 }
 return noise(s,s.playerRoom,'sprint',rooms,opts);
}
function enter(s,from,to,rooms,opts){
 if(!s.tiuOn||mode(s)<2)return;
 const h=ensure(s);
 h.sprintDistance=0;
 if(mode(s)===3&&noise(s,to,'door',rooms,opts))h.heard.from=from;
}
function advance(s,safe=()=>false){
 const h=s.tiuHunt;if(!h)return;
 if(h.heard&&(h.heard.expires<=s.gameMinutes||safe(h.heard.room))){
  h.heard=null;
  if(s.worldActors?.TIU&&!s.tiuChase?.active&&!s.worldActors.TIU.prey)s.worldActors.TIU.to=null;
 }
 if(h.focus?.kind==='search'&&safe(h.focus.room))h.focus=null;
}
function lost(s){if(s.tiuHunt){s.tiuHunt.focus=null;s.tiuHunt.heard=null;}}
function inherit(s,previous){
 if(previous?.failedPlan&&s.chapter===1&&s.night>1)ensure(s).failedPlan=previous.failedPlan;
}
function escapeRooms(s){return mode(s)===3?3:2;}
function description(s){
 const sound=mode(s)===3?' Nó nghe tiếng chạy, giao tranh và mở cửa.':mode(s)===2?' Nó nghe tiếng chạy và giao tranh.':'';
 return 'Đêm '+mode(s)+' · The TIU đi ngẫu nhiên và chạy đuổi người gần nhất trong tầm nhìn.'+sound+' Nấp sau vật cản hoặc đổi phòng '+(escapeRooms(s)===3?'ba lần':'hai lần')+' để cắt đuôi. Quay lại ngay không tính.';
}
root.TiuHunt={mode,ensure,inherit,valid,restore,noise,sprint,enter,advance,lost,escapeRooms,description,vanish,respawn,respawnMinutes,savedRespawnMinutes};
if(typeof module!=='undefined')module.exports=root.TiuHunt;
})(typeof window!=='undefined'?window:globalThis);
