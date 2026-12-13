/* Continuous room actors. Room ownership changes only after walking to a door. */
(function(root){
  'use strict';
  const Hunt=root.TiuHunt||(typeof require!=='undefined'?require('./tiu_hunt.js'):null);
  const walkable=tile=>[0,2,4,9,10].includes(tile);
  function create({maps,rooms,rng=Math.random}){
    const cache=new WeakMap();
    const map=room=>maps[room];
    const floor=(m,x,y)=>!!m&&walkable(m.tiles[y]?.[x]);
    function spots(room){
      const m=map(room),out=[];
      if(m)for(let y=0;y<m.tiles.length;y++)for(let x=0;x<m.tiles[y].length;x++)
        if([0,2,4,9].includes(m.tiles[y][x]))out.push({x:x+.5,y:y+.5,tile:m.tiles[y][x]});
      return out;
    }
    function spawn(room,id,from){
      const m=map(room),door=m?.exits?.find(e=>e.to===from),pool=spots(room);
      const central=pool.filter(p=>p.tile===0).sort((a,b)=>Math.hypot(a.x-.5-m.tiles[0].length/2,a.y-.5-m.tiles.length/2)-Math.hypot(b.x-.5-m.tiles[0].length/2,b.y-.5-m.tiles.length/2));
      const initialDoor=id==='TIU'?m?.exits?.[0]:null;
      const p=door?{x:door.x+.5,y:door.y+.5}:initialDoor?{x:initialDoor.x+.5,y:initialDoor.y+.5}:
        pool.find(p=>p.tile===(id==='TIU'?9:2))||central[2]||pool[0]||{x:1.5,y:1.5};
      const entry=door||initialDoor;
      const faceX=entry?.x===0?1:entry?.x===m.tiles[0].length-1?-1:0;
      const faceY=faceX?0:entry?.y===m.tiles.length-1?-1:1;
      return {room,x:p.x,y:p.y,to:null,idle:2.5,faceX,faceY};
    }
    function ensure(s,ids){
      if(!s.worldActors||typeof s.worldActors!=='object'||Array.isArray(s.worldActors))s.worldActors={};
      for(const id of [...ids,'TIU']){
        const room=id==='TIU'?s.monsterRoom:s.npcRoom[id];
        if(!map(room))continue;
        const a=s.worldActors[id];
        if(!a||a.room!==room||!Number.isFinite(a.x)||!Number.isFinite(a.y)||!floor(map(room),Math.floor(a.x),Math.floor(a.y))){
          const next=spawn(room,id,a?.room);
          const occupied=p=>ids.some(other=>other!==id&&s.worldActors[other]?.room===room&&Math.hypot(s.worldActors[other].x-p.x,s.worldActors[other].y-p.y)<.75);
          if(id!=='TIU'&&occupied(next)){
            const p=spots(room).filter(p=>!occupied(p)&&path(room,next,p)).sort((a,b)=>Math.hypot(a.x-next.x,a.y-next.y)-Math.hypot(b.x-next.x,b.y-next.y))[0];
            if(p){next.x=p.x;next.y=p.y;}
          }
          s.worldActors[id]=next;
        }else if(a.to&&!rooms[room]?.connects.includes(a.to)){a.to=null;cache.delete(a);}
      }
      return s.worldActors;
    }
    function path(room,from,target){
      const m=map(room),sx=Math.floor(from.x),sy=Math.floor(from.y),tx=Math.floor(target.x),ty=Math.floor(target.y);
      if(!floor(m,sx,sy)||!floor(m,tx,ty))return null;
      const key=(x,y)=>x+','+y,start=key(sx,sy),goal=key(tx,ty),queue=[[sx,sy]],seen=new Map([[start,null]]);
      for(let i=0;i<queue.length&&!seen.has(goal);i++){
        const [x,y]=queue[i];
        for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){
          const nx=x+dx,ny=y+dy,k=key(nx,ny);
          if(floor(m,nx,ny)&&!seen.has(k)){seen.set(k,[x,y]);queue.push([nx,ny]);}
        }
      }
      if(!seen.has(goal))return null;
      const out=[];let p=[tx,ty];
      while(key(...p)!==start){out.push({x:p[0]+.5,y:p[1]+.5});p=seen.get(key(...p));}
      return out.reverse();
    }
    function plan(s,id,to){
      const a=s.worldActors?.[id];
      if(!a||!rooms[a.room]?.connects.includes(to)||a.to===to)return false;
      // Finish the current floor segment before turning towards the door.
      a.to=to;a.idle=0;delete a.gx;delete a.gy;return true;
    }
    function roomStep(from,to,avoid){
      if(from===to)return null;
      const q=[[from]],seen=new Set([from]);
      for(let i=0;i<q.length;i++)for(const next of rooms[q[i].at(-1)]?.connects||[]){
        if(seen.has(next)||avoid(next))continue;
        const route=q[i].concat(next);if(next===to)return route[1];
        seen.add(next);q.push(route);
      }
      return null;
    }
    // Outside the player's room patrols advance on the world clock, as before.
    // A visible departure still walks to its door; arrivals spawn at the entry.
    function patrol(s,to,{player,safe=()=>false,onRoomChange=()=>{}}){
      const a=s.worldActors?.TIU;
      if(!s.tiuOn||!a||s.tiuChase?.active||a.to||!rooms[a.room]?.connects.includes(to))return false;
      if(a.room===player.room)return plan(s,'TIU',to);
      const from=a.room;
      Object.assign(a,spawn(to,'TIU',from),{moving:false});delete a.gx;delete a.gy;cache.delete(a);
      s.monsterRoom=to;s.lastSeenRoom=from;s.lastSeenAt=s.gameMinutes;
      if(to===s.tiuLureRoom)delete s.tiuLureRoom;
      detect(s,player,safe);
      onRoomChange('TIU',from,to);
      return true;
    }
    function move(a,target,distance){
      let moved=false;
      for(let n=0;n<8&&distance>1e-8;n++){
        let step=cache.get(a);
        if(!step){
          const route=path(a.room,a,target);if(!route)return false;
          step=route[0]||{x:target.x,y:target.y};cache.set(a,step);
        }
        const dx=step.x-a.x,dy=step.y-a.y,len=Math.hypot(dx,dy);
        if(len<1e-7){cache.delete(a);if(Math.hypot(a.x-target.x,a.y-target.y)<1e-7)break;continue;}
        const d=Math.min(distance,len);a.faceX=dx/len;a.faceY=dy/len;a.x+=a.faceX*d;a.y+=a.faceY*d;distance-=d;moved=true;
        if(d===len)cache.delete(a);
      }
      return moved;
    }
    function update(s,dt,{ids,player,safe=()=>false,onRoomChange=()=>{},npcGoal=()=>null}){
      const actors=ensure(s,ids);
      detect(s,player,safe);
      for(const id of [...ids,...(s.tiuOn?['TIU']:[])]){
        const a=actors[id];if(!a)continue;
        a.moving=false;
        const tiu=id==='TIU',hunting=tiu?!!s.tiuChase?.active&&s.gameMinutes>=s.invulnUntil&&!safe(player.room):s.npcApproach?.id===id;
        if(tiu&&!hunting&&a.room!==player.room&&!(s.tiuHunt?.ambush?.room===a.room&&s.tiuHunt.ambush.expires>s.gameMinutes))continue;
        if(!tiu&&s.npcWorld?.battles?.some(b=>b.ids.includes(id)))continue;
        if(hunting&&a.room===player.room){a.to=null;delete a.gx;delete a.gy;}
        else if(hunting&&!a.to){
          const next=roomStep(a.room,player.room,tiu?safe:()=>false);if(next)plan(s,id,next);
        }
        let target;
        const ambush=tiu&&!hunting&&s.tiuHunt?.ambush;
        if(ambush&&ambush.room===a.room&&ambush.expires>s.gameMinutes){
          const door=map(a.room)?.exits?.find(e=>e.to===ambush.from);
          if(door){a.to=null;target={x:door.x+.5,y:door.y+.5};}
        }
        if(hunting&&a.room===player.room)target=player;
        const goal=!tiu&&!hunting?npcGoal(id):null;
        if(goal){
          if(goal.room===a.room){a.to=null;target=goal;}
          else{const next=roomStep(a.room,goal.room,()=>false);if(next)plan(s,id,next);}
        }
        if(!target&&a.to){
          const door=map(a.room)?.exits?.find(e=>e.to===a.to);
          if(door)target={x:door.x+.5,y:door.y+.5};else a.to=null;
        }
        if(!target){
          a.idle=Math.max(0,(a.idle||0)-dt);if(a.idle>0)continue;
          if(!Number.isFinite(a.gx)||!Number.isFinite(a.gy)){
            const pool=spots(a.room).filter(p=>Math.hypot(p.x-a.x,p.y-a.y)>1&&Math.hypot(p.x-a.x,p.y-a.y)<6&&path(a.room,a,p));
            const p=pool[Math.floor(rng()*pool.length)];
            if(!p){a.idle=2;continue;}a.gx=p.x;a.gy=p.y;
          }
          target={x:a.gx,y:a.gy};
        }
        const speed=tiu?(4.8+Math.max(0,(s.night||1)-1)*.3)*(s.mod==='blackout'?1.3:1):hunting?2.3:1.35;
        a.moving=move(a,target,Math.min(.05,dt)*speed);
        if(Math.hypot(a.x-target.x,a.y-target.y)<.02){
          if(a.to){
            const from=a.room,to=a.to,entry=spawn(to,id,from);
            Object.assign(a,entry);cache.delete(a);
            if(tiu){s.monsterRoom=to;s.lastSeenRoom=from;s.lastSeenAt=s.gameMinutes;if(to===s.tiuLureRoom)delete s.tiuLureRoom;}
            else s.npcRoom[id]=to;
            onRoomChange(id,from,to);
            if(tiu)detect(s,player,safe);
          }else{delete a.gx;delete a.gy;a.idle=1.5+rng()*3;}
        }
      }
    }
    function detect(s,player,safe=()=>false){
      const a=s.worldActors?.TIU;
      if(s.tiuOn&&Hunt.canDetect(s)&&a?.room===player.room&&!safe(player.room)&&s.gameMinutes>=s.invulnUntil&&
        !s.tiuChase?.active){s.tiuChase={active:true,rooms:0,cooldownUntil:0};Hunt.detected(s);}
    }
    function playerMoved(s){
      if(!s.tiuChase?.active)return false;
      s.tiuChase.rooms++;
      if(s.tiuChase.rooms<Hunt.escapeRooms(s))return false;
      s.tiuChase.active=false;s.tiuChase.cooldownUntil=0;Hunt.lost(s);
      const a=s.worldActors?.TIU;if(a){a.to=null;delete a.gx;delete a.gy;cache.delete(a);}
      return true;
    }
    function touching(s,player,safe=()=>false){
      const a=s.worldActors?.TIU;
      return !!(s.tiuOn&&Hunt.canDetect(s)&&s.tiuChase?.active&&a&&a.room===player.room&&!safe(player.room)&&s.gameMinutes>=s.invulnUntil&&Math.hypot(a.x-player.x,a.y-player.y)<.7);
    }
    return {ensure,plan,patrol,update,touching,path,roomStep,detect,playerMoved};
  }
  root.WorldActors={create};
  if(typeof module!=='undefined')module.exports=root.WorldActors;
})(typeof window!=='undefined'?window:globalThis);
