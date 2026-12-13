/* Campaign hunting rules. Persistent clues never move an actor themselves. */
(function(root){
'use strict';
const mode=s=>s.chapter===2?1:Math.max(1,Math.min(3,s.night||1));
const names={1:'Tuần tra',2:'Lắng nghe',3:'Chặn đường'};
function ensure(s){
 if(!s.tiuHunt)s.tiuHunt={v:1,heard:null,ambush:null,trail:[],nextAmbushAt:0,noiseAt:-999,sprintDistance:0,arrivalUntil:0};
 return s.tiuHunt;
}
function valid(h,rooms){
 const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v),num=Number.isFinite,room=r=>rooms.includes(r);
 if(!obj(h)||h.v!==1||!['nextAmbushAt','noiseAt','sprintDistance','arrivalUntil'].every(k=>num(h[k]))||h.sprintDistance<0||h.sprintDistance>3)return false;
 if(!Array.isArray(h.trail)||h.trail.length>4||!h.trail.every(t=>obj(t)&&room(t.from)&&room(t.to)&&num(t.at)))return false;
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
function noise(s,room,kind,rooms,{safe=()=>false,log=()=>{}}={}){
 if(!s.tiuOn||mode(s)<2||s.final||s.escapedRooftop||(kind!=='battle'&&s.gameMinutes<s.invulnUntil)||safe(room)||s.tiuChase?.active)return false;
 const h=ensure(s),range=kind==='battle'?3:2;
 if(s.gameMinutes-h.noiseAt<12||distance(rooms,s.monsterRoom,room)>range)return false;
 h.heard={room,kind,at:s.gameMinutes,expires:s.gameMinutes+35};h.noiseAt=s.gameMinutes;
 const label=kind==='sprint'?'tiếng chạy':kind==='battle'?'tiếng giao tranh':'tiếng cửa';
 log('👂 '+label+' tại '+rooms[room].name+' đã thu hút The TIU. Hãy rời đi hoặc đi bộ để giữ yên lặng.','warn');
 return true;
}
function sprint(s,tiles,rooms,opts){
 if(mode(s)<2||!s.tiuOn)return;
 const h=ensure(s);h.sprintDistance+=tiles;
 if(h.sprintDistance>=2){h.sprintDistance=0;return noise(s,s.playerRoom,'sprint',rooms,opts);}
}
function enter(s,from,to,rooms,opts){
 if(mode(s)<2||!s.tiuOn)return;
 const h=ensure(s);
 h.trail.push({from,to,at:s.gameMinutes});h.trail=h.trail.slice(-4);
 if(h.ambush?.room===to)h.arrivalUntil=s.gameMinutes+2;
 if(mode(s)===3)noise(s,to,'door',rooms,opts);
}
function advance(s,safe=()=>false){
 const h=s.tiuHunt;if(!h)return;
 if(h.heard&&(h.heard.expires<=s.gameMinutes||safe(h.heard.room)))h.heard=null;
 if(h.ambush&&(h.ambush.expires<=s.gameMinutes||safe(h.ambush.room)))h.ambush=null;
}
function target(s,rooms,{safe=()=>false,log=()=>{}}={}){
 advance(s,safe);if(mode(s)<2||!s.tiuOn||s.final||s.escapedRooftop)return null;
 const h=ensure(s);if(h.ambush)return h.ambush.room;
 if(!h.heard)return null;
 if(mode(s)===3&&s.gameMinutes>=h.nextAmbushAt){
  const from=h.heard.room,last=h.trail.at(-1);
  const choices=(rooms[from]?.connects||[]).filter(r=>!safe(r)&&r!==last?.from);
  choices.sort((a,b)=>distance(rooms,s.monsterRoom,a)-distance(rooms,s.monsterRoom,b)||a.localeCompare(b));
  const room=choices[0];
  if(room){
   h.ambush={from,room,readyAt:s.gameMinutes+12,expires:s.gameMinutes+60};h.nextAmbushAt=s.gameMinutes+90;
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
function lost(s){if(s.tiuHunt){s.tiuHunt.heard=null;s.tiuHunt.ambush=null;s.tiuHunt.arrivalUntil=0;}}
function escapeRooms(s){return mode(s)===3?3:2;}
function description(s){
 const n=mode(s);
 return n===1?'Đêm 1 · Tuần tra. Cắt đuôi sau hai lần đổi phòng.':n===2?
 'Đêm 2 · Lắng nghe tiếng chạy và giao tranh gần đó. Đi bộ để giữ yên lặng, cắt đuôi sau hai lần đổi phòng.':
 'Đêm 3 · Nghe tiếng cửa và dự đoán lối đi. Mai phục báo trước 12 phút, cắt đuôi sau ba lần đổi phòng. Căn tin bảo vệ trong giờ an toàn.';
}
root.TiuHunt={mode,name:s=>names[mode(s)],ensure,valid,noise,sprint,enter,advance,target,canDetect,detected,lost,escapeRooms,description,distance};
if(typeof module!=='undefined')module.exports=root.TiuHunt;
})(typeof window!=='undefined'?window:globalThis);
