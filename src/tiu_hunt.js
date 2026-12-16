/* Campaign hunting rules. Persistent clues never move an actor themselves. */
(function(root){
'use strict';
const mode=s=>s.chapter===2?1:Math.max(1,Math.min(3,s.night||1));
const names={1:'Tuần tra',2:'Lắng nghe',3:'Chặn đường'};
const memorySize=12;
const respawnMinutes=120;
// The battle cost is charged when the results close. Start the wait after that cost.
function vanish(s,battleMinutes=0){
 if(!s.tiuOn||s.final)return false;
 s.tiuOn=false;
 s.tiuRespawnAt=s.gameMinutes+battleMinutes+respawnMinutes;
 s.monsterRoom=null;
 s.lastSeenRoom=null;
 delete s.tiuLureRoom;
 s.tiuChase={active:false,rooms:0,cooldownUntil:0};
 lost(s);
 if(s.tiuHunt)s.tiuHunt.sprintDistance=0;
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
 if(!s.tiuHunt)s.tiuHunt={v:1,heard:null,ambush:null,trail:[],nextAmbushAt:0,noiseAt:-999,sprintDistance:0,arrivalUntil:0};
 return s.tiuHunt;
}
function valid(h,rooms){
 const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v),num=Number.isFinite,room=r=>rooms.includes(r);
 if(!obj(h)||h.v!==1||!['nextAmbushAt','noiseAt','sprintDistance','arrivalUntil'].every(k=>num(h[k]))||h.sprintDistance<0||h.sprintDistance>3)return false;
 if(!Array.isArray(h.trail)||h.trail.length>memorySize||!h.trail.every(t=>obj(t)&&room(t.from)&&room(t.to)&&num(t.at)))return false;
 const point=p=>obj(p)&&num(p.x)&&num(p.y)&&p.x>=0&&p.y>=0&&p.x<256&&p.y<256;
 if(h.failedPlan!=null&&!['guard','summon','strike'].includes(h.failedPlan))return false;
 if(h.focus!=null&&(!point(h.focus)||!room(h.focus.room)||!['track','search'].includes(h.focus.kind)||!num(h.focus.left)||h.focus.left<0||h.focus.left>10))return false;
 if(h.heard?.point!=null&&!point(h.heard.point))return false;
 if(h.heard?.from!=null&&!room(h.heard.from))return false;
 if(h.ambush?.inPosition!=null&&typeof h.ambush.inPosition!=='boolean')return false;
 if(h.heard!==null&&(!obj(h.heard)||!room(h.heard.room)||!['sprint','battle','door'].includes(h.heard.kind)||!num(h.heard.at)||!num(h.heard.expires)||h.heard.expires<h.heard.at))return false;
 if(h.ambush!==null&&(!obj(h.ambush)||!room(h.ambush.room)||!room(h.ambush.from)||!num(h.ambush.readyAt)||!num(h.ambush.expires)||h.ambush.expires<h.ambush.readyAt))return false;
 return true;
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
 if(!s.tiuOn||mode(s)<2||s.final||s.escapedRooftop||(kind!=='battle'&&s.gameMinutes<s.invulnUntil)||safe(room)||s.tiuChase?.active)return false;
 const h=ensure(s),range=kind==='battle'?3:2;
 if(s.gameMinutes-h.noiseAt<12||distance(rooms,s.monsterRoom,room)>range)return false;
 h.heard={room,kind,at:s.gameMinutes,expires:s.gameMinutes+35};h.noiseAt=s.gameMinutes;
 if(point)h.heard.point={x:point.x,y:point.y};
 else if(kind==='battle'&&s.tdRoom===room&&Number.isFinite(s.tdX)&&Number.isFinite(s.tdY))h.heard.point={x:s.tdX,y:s.tdY};
 h.focus=null;
 const label=kind==='sprint'?'tiếng chạy':kind==='battle'?'tiếng giao tranh':'tiếng cửa';
 log('👂 '+label+' tại '+rooms[room].name+' đã thu hút The TIU. Hãy rời đi hoặc đi bộ để giữ yên lặng.','warn');
 return true;
}
function sprint(s,tiles,rooms,opts){
 if(mode(s)<2||!s.tiuOn)return;
 const h=ensure(s);h.sprintDistance+=tiles;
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
 if(!s.tiuOn||s.chapter===2)return;
 const h=ensure(s);
 h.trail.push({from,to,at:s.gameMinutes});h.trail=h.trail.slice(-memorySize);
 h.sprintDistance=0;
 h.arrivalUntil=h.ambush?.room===to?s.gameMinutes+2:0;
 if(mode(s)===3&&noise(s,to,'door',rooms,opts))h.heard.from=from;
}
function advance(s,safe=()=>false){
 const h=s.tiuHunt;if(!h)return;
 if(h.heard&&(h.heard.expires<=s.gameMinutes||safe(h.heard.room)))h.heard=null;
 if(h.focus?.kind==='search'&&safe(h.focus.room))h.focus=null;
 if(h.ambush&&(h.ambush.expires<=s.gameMinutes||safe(h.ambush.room)))h.ambush=null;
}
function target(s,rooms,{safe=()=>false,log=()=>{}}={}){
 advance(s,safe);if(mode(s)<2||!s.tiuOn||s.final||s.escapedRooftop)return null;
 const h=ensure(s);if(h.ambush)return h.ambush.room;
 if(!h.heard)return null;
 if(mode(s)===3&&s.gameMinutes>=h.nextAmbushAt&&h.heard.room!==s.monsterRoom){
  const from=h.heard.room,last=h.trail.at(-1);
  const avoid=h.heard.from||(last?.to===from?last.from:null);
  // Only promise an interception reachable on this patrol step. A familiar
  // exit beats a convenient one, with more weight on the last four trips.
  const choices=(rooms[from]?.connects||[]).filter(r=>!safe(r)&&r!==avoid&&distance(rooms,s.monsterRoom,r)<=1);
  const score=r=>h.trail.reduce((n,t,i)=>n+(t.from===from&&t.to===r?(i>=h.trail.length-4?3:2):0),r===s.monsterRoom?1:0);
  choices.sort((a,b)=>score(b)-score(a)||a.localeCompare(b));
  const room=choices[0];
  if(room){
   h.ambush={from,room,readyAt:s.gameMinutes+12,expires:s.gameMinutes+60,inPosition:false};h.nextAmbushAt=s.gameMinutes+90;
   log('🚪 Tiếng cào cửa vọng từ '+rooms[room].name+'. The TIU đang tìm đường chặn lối từ '+rooms[from].name+'. Còn 12 phút chuẩn bị, hãy chọn đường khác.','warn');
   return room;
  }
 }
 return h.heard.room;
}
function canDetect(s){
 const h=s.tiuHunt;
 return (!h||s.gameMinutes>=h.arrivalUntil)&&!(h?.ambush&&h.ambush.room===s.playerRoom&&s.gameMinutes<h.ambush.readyAt);
}
function detected(s){if(s.tiuHunt){s.tiuHunt.heard=null;s.tiuHunt.ambush=null;}}
function lost(s){if(s.tiuHunt){s.tiuHunt.heard=null;s.tiuHunt.ambush=null;s.tiuHunt.focus=null;s.tiuHunt.arrivalUntil=0;}}
function inherit(s,previous){
 if(!previous||s.chapter!==1||s.night<=1)return;
 const h=ensure(s);
 h.trail=previous.trail.slice(-memorySize);
 if(previous.failedPlan)h.failedPlan=previous.failedPlan;
}
function escapeRooms(s){return mode(s)===3?3:2;}
function description(s){
 const n=mode(s);
 const tip=n===1?'Đêm 1 · Tuần tra.':n===2?
 'Đêm 2 · Lắng nghe tiếng chạy và giao tranh. Đi bộ để giữ yên lặng.':
 'Đêm 3 · Nghe tiếng cửa và nhớ lối đi quen. Mai phục báo trước 12 phút.';
 return tip+' Nấp sau vật cản hoặc đến gần cửa để đổi phòng '+(n===3?'ba lần':'hai lần')+'. Quay lại ngay không tính.';
}
root.TiuHunt={mode,name:s=>names[mode(s)],ensure,inherit,valid,noise,sprint,enter,advance,target,canDetect,detected,lost,escapeRooms,description,distance,vanish,respawn,respawnMinutes};
if(typeof module!=='undefined')module.exports=root.TiuHunt;
})(typeof window!=='undefined'?window:globalThis);
