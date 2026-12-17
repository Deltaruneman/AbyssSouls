/* Continuous room actors. Room ownership changes only after walking to a door. */
(function(root){
  'use strict';
  const Hunt=root.TiuHunt||(typeof require!=='undefined'?require('./tiu_hunt.js'):null);
  const walkable=tile=>[0,2,4,9,10].includes(tile);
  function create({maps,rooms,rng=Math.random}){
    const cache=new WeakMap();
    const map=room=>maps[room];
    const floor=(m,x,y)=>!!m&&walkable(m.tiles[y]?.[x]);
    function sightRadius(s,a){
      return 7+Hunt.mode(s)+(s.tiuChase?.active||a.prey?2:0);
    }
    function sightRange(s,a,dx,dy,d){
      const tracking=!!s.tiuChase?.active||!!a.prey;
      if(!tracking&&(a.faceX||a.faceY)&&dx*(a.faceX||0)+dy*(a.faceY||0)<d*.25)return 2.25;
      return sightRadius(s,a);
    }
    // First obstruction as a fraction of the segment, shared by detection and
    // the floor overlay. Two solid corners do not form a diagonal window.
    function obstruction(a,dx,dy){
      const m=map(a.room),sx=Math.sign(dx),sy=Math.sign(dy);
      let x=Math.floor(a.x),y=Math.floor(a.y);
      const endX=Math.floor(a.x+dx),endY=Math.floor(a.y+dy);
      const stepX=dx?1/Math.abs(dx):Infinity,stepY=dy?1/Math.abs(dy):Infinity;
      let tx=dx?(x+(sx>0?1:0)-a.x)/dx:Infinity,ty=dy?(y+(sy>0?1:0)-a.y)/dy:Infinity;
      while(x!==endX||y!==endY){
        const hit=Math.min(tx,ty);
        if(Math.abs(tx-ty)<1e-9&&x!==endX&&y!==endY){
          if(!floor(m,x+sx,y)&&!floor(m,x,y+sy))return hit;
          x+=sx;y+=sy;tx+=stepX;ty+=stepY;
        }else if(y===endY||(x!==endX&&tx<ty)){x+=sx;tx+=stepX;}
        else{y+=sy;ty+=stepY;}
        if(!floor(m,x,y))return hit;
      }
      return Infinity;
    }
    function visible(s,a,p){
      if(!a||a.room!==p.room)return false;
      const dx=p.x-a.x,dy=p.y-a.y,d=Math.hypot(dx,dy);
      return d<=sightRange(s,a,dx,dy,d)&&obstruction(a,dx,dy)===Infinity;
    }
    function sightOutline(s,a){
      const points=[];
      function sample(angle){
        const x=Math.cos(angle),y=Math.sin(angle),range=sightRange(s,a,x,y,1);
        const r=range*Math.min(1,obstruction(a,x*range,y*range));
        return {x:a.x+x*r,y:a.y+y*r,r};
      }
      // Subdivide sharp changes at cover and at the sides of the cone.
      function append(start,end,p,depth){
        if(depth<5&&Math.abs(points.at(-1).r-p.r)>.25){
          const mid=(start+end)/2;
          append(start,mid,sample(mid),depth+1);
          append(mid,end,p,depth+1);
        }else points.push(p);
      }
      points.push(sample(0));
      const rays=364,step=2*Math.PI/rays;
      for(let i=1;i<=rays;i++)append((i-1)*step,i*step,sample(i*step),0);
      return points;
    }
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
    function path(room,from,target,nearest=false){
      const m=map(room),sx=Math.floor(from.x),sy=Math.floor(from.y),tx=Math.floor(target.x),ty=Math.floor(target.y);
      if(!floor(m,sx,sy)||(!nearest&&!floor(m,tx,ty)))return null;
      const key=(x,y)=>x+','+y,start=key(sx,sy),goal=key(tx,ty),queue=[[sx,sy]],seen=new Map([[start,null]]);
      for(let i=0;i<queue.length&&!seen.has(goal);i++){
        const [x,y]=queue[i];
        for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){
          const nx=x+dx,ny=y+dy,k=key(nx,ny);
          if(floor(m,nx,ny)&&!seen.has(k)){seen.set(k,[x,y]);queue.push([nx,ny]);}
        }
      }
      const out=[];let p=[tx,ty];
      if(!seen.has(goal)){
        if(!nearest)return null;
        const distance=([x,y])=>(x+.5-target.x)**2+(y+.5-target.y)**2;
        p=queue.reduce((best,v)=>distance(v)<distance(best)?v:best);
        if(key(...p)===start)return null;
      }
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
    function patrol(s,to,{player,ids,safe=()=>false,onRoomChange=()=>{}}){
      const a=s.worldActors?.TIU;
      if(!s.tiuOn||!a||s.tiuChase?.active||a.prey||a.to||!rooms[a.room]?.connects.includes(to))return false;
      if(a.room===player.room)return plan(s,'TIU',to);
      const from=a.room;
      Object.assign(a,spawn(to,'TIU',from),{moving:false});delete a.gx;delete a.gy;cache.delete(a);
      s.monsterRoom=to;
      if(player.room===to){s.lastSeenRoom=to;s.lastSeenAt=s.gameMinutes;}
      if(to===s.tiuLureRoom)delete s.tiuLureRoom;
      detect(s,player,safe,ids);
      onRoomChange('TIU',from,to);
      return true;
    }
    function move(a,target,distance){
      let moved=false;
      for(let n=0;n<8&&distance>1e-8;n++){
        let step=cache.get(a);
        if(!step){
          const route=path(a.room,a,target,true);
          if(!route)return false;
          step=route[0]||{x:target.x,y:target.y};cache.set(a,step);
        }
        const dx=step.x-a.x,dy=step.y-a.y,len=Math.hypot(dx,dy);
        if(len<1e-7){cache.delete(a);if(Math.hypot(a.x-target.x,a.y-target.y)<1e-7)break;continue;}
        const d=Math.min(distance,len);a.faceX=dx/len;a.faceY=dy/len;a.x+=a.faceX*d;a.y+=a.faceY*d;distance-=d;moved=true;
        if(d===len)cache.delete(a);
      }
      return moved;
    }
    // Party members travel with the player, outside the autonomous NPC and
    // prey lists. Keep a real room position for interactions and departures.
    function follow(s,id,player,dt=0){
      const {room,x,y}=player,m=map(room);
      s.worldActors=s.worldActors||{};
      s.npcRoom[id]=room;
      let a=s.worldActors[id];
      const adjacent=()=>{
        const cx=Math.floor(x)+.5,cy=Math.floor(y)+.5;
        return [[-1,0],[1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:cx+dx,y:cy+dy}))
          .filter(p=>floor(m,Math.floor(p.x),Math.floor(p.y))&&m.tiles[Math.floor(p.y)][Math.floor(p.x)]!==10)
          .sort((p,q)=>Math.abs(Math.hypot(p.x-x,p.y-y)-1.2)-Math.abs(Math.hypot(q.x-x,q.y-y)-1.2))[0];
      };
      if(a?.room!==room||!floor(m,Math.floor(a.x),Math.floor(a.y))||(!dt&&Math.hypot(a.x-x,a.y-y)>3)){
        const p=adjacent()||player;
        a=s.worldActors[id]={room,x:p.x,y:p.y,faceX:0,faceY:1};
      }
      if(!dt){
        cache.delete(a);
        a.to=null;a.panicking=false;a.moving=false;delete a.gx;delete a.gy;
        return;
      }
      const dx=x-a.x,dy=y-a.y,d=Math.hypot(dx,dy);
      const step=Math.min(.05,dt)*(d>2?9:7.5);
      a.moving=false;
      if(obstruction(a,dx,dy)!==Infinity){
        a.moving=move(a,player,step);
        return;
      }
      cache.delete(a);
      if(d>1.2){
        a.faceX=dx/d;a.faceY=dy/d;
        const travel=Math.min(step,d-1.2);
        a.x+=a.faceX*travel;a.y+=a.faceY*travel;a.moving=travel>.001;
      }else if(d<.85&&!player.moving){
        const p=adjacent();
        if(p)a.moving=move(a,p,step);
      }else if(d>0){
        a.faceX=dx/d;a.faceY=dy/d;
      }
    }
    function update(s,dt,{ids,player,safe=()=>false,onRoomChange=()=>{},npcGoal=()=>null,onNpcCaught=()=>{},onPanic=()=>{},onLost=()=>{}}){
      const actors=ensure(s,ids);
      if(s.tiuChase?.active&&safe(player.room)){
        s.tiuChase.active=false;Hunt.lost(s);
        if(actors.TIU){actors.TIU.to=null;cache.delete(actors.TIU);}
      }
      const seen=detect(s,player,safe,ids);
      const hunter=actors.TIU;
      const headStart=s.firstSight==='running'&&s.tiuChase?.active&&s.tiuChase.headStart>0;
      const holdHunter=headStart||(seen&&(s.firstSight==='armed'||s.firstSight==='warning'));
      if(headStart)s.tiuChase.headStart=Math.max(0,s.tiuChase.headStart-dt);
      // Older saves didn't record a last seen point. Start at the hunter's
      // position if the player is now hidden, never at the hidden player's feet.
      if(hunter&&s.tiuChase?.active&&!s.tiuHunt?.focus&&hunter.room===player.room){
        Hunt.ensure(s).focus={kind:'track',room:hunter.room,x:hunter.x,y:hunter.y,left:3};
      }
      const h=s.tiuHunt;
      if(s.tiuOn&&hunter&&h){
        const f=h.focus;
        if(!seen&&f&&(!s.tiuChase?.active||hunter.room===f.room)){
          f.left-=Math.min(.05,dt);
          if(f.left<=0){
            if(s.tiuChase?.active){
              s.tiuChase.active=false;
              f.kind='search';f.left=6;hunter.to=null;
              onLost();
            }else h.focus=null;
          }
        }
        if(!s.tiuChase?.active&&!h.ambush&&h.heard?.room===hunter.room&&!safe(hunter.room)){
          const clue=h.heard;
          const door=map(hunter.room).exits.find(e=>clue.kind==='door'&&e.to===(clue.from||h.trail.at(-1)?.from));
          const spot=clue.point||(door&&{x:door.x+.5,y:door.y+.5});
          if(spot&&floor(map(hunter.room),Math.floor(spot.x),Math.floor(spot.y))){
            h.focus={room:hunter.room,x:spot.x,y:spot.y,kind:'search',left:8};
            h.heard=null;
          }
        }
        if(h.ambush)h.ambush.inPosition=false;
      }
      for(const id of [...ids,...(s.tiuOn?['TIU']:[])]){
        const a=actors[id];if(!a)continue;
        a.moving=false;
        const tiu=id==='TIU';
        if(tiu&&holdHunter)continue;
        // A fleeing student can round a corner or leave before the hunter moves.
        if(tiu&&a.prey)detect(s,player,safe,ids);
        const prey=tiu&&actors[a.prey];
        const focus=tiu&&h?.focus;
        const quarry=tiu?(prey||focus||player):player;
        const panic=!tiu&&s.tiuOn&&!safe(a.room)&&(hunter?.room===a.room||hunter?.prey===id);
        if(panic){
          if(!a.panicking||!a.to){
            if(!a.panicking)onPanic(id);
            a.panicking=true;
            const exits=map(a.room).exits;
            const score=d=>(safe(d.to)?100:0)-(d.to===hunter.room?100:0)+
              (hunter.room===a.room?Math.hypot(d.x+.5-hunter.x,d.y+.5-hunter.y):0)-1.3*Math.hypot(d.x+.5-a.x,d.y+.5-a.y);
            const exit=exits.slice().sort((x,y)=>score(y)-score(x))[0];
            if(exit)plan(s,id,exit.to);
          }
        }else if(!tiu)a.panicking=false;
        const hunting=tiu?!!prey||(!!s.tiuChase?.active&&s.gameMinutes>=s.invulnUntil&&!safe(player.room)):!panic&&s.npcApproach?.id===id;
        const searching=focus&&focus.kind==='search'&&focus.room===a.room&&!safe(a.room);
        if(tiu&&!hunting&&!searching&&a.room!==player.room&&!(s.tiuHunt?.ambush?.room===a.room&&s.tiuHunt.ambush.expires>s.gameMinutes))continue;
        if(!tiu&&!panic&&s.npcWorld?.battles?.some(b=>b.ids.includes(id)))continue;
        if(hunting&&a.room===quarry.room){a.to=null;delete a.gx;delete a.gy;}
        else if(hunting){
          const next=roomStep(a.room,quarry.room,tiu?safe:()=>false);if(next)plan(s,id,next);
        }
        let target;
        const ambush=tiu&&!hunting&&s.tiuHunt?.ambush;
        if(ambush&&ambush.room===a.room&&ambush.expires>s.gameMinutes){
          const door=map(a.room)?.exits?.find(e=>e.to===ambush.from);
          if(door){a.to=null;target={x:door.x+.5,y:door.y+.5};}
        }
        if(hunting&&a.room===quarry.room)target=quarry;
        if(!hunting&&searching&&!target){
          a.to=null;
          if(Math.hypot(a.x-focus.x,a.y-focus.y)<.1){
            a.faceX=Math.cos(focus.left*2);a.faceY=Math.sin(focus.left*2);
            continue;
          }
          target=focus;
        }
        const goal=!tiu&&!hunting&&!panic?npcGoal(id):null;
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
        // Faster than the player's 7.26 tile/s sprint. Cover and doors still break pursuit.
        const chaseSpeed=8.6+Math.max(0,(s.night||1)-1)*.45;
        const speed=tiu?(hunting?chaseSpeed:searching?3.6:2.4)*(s.mod==='blackout'?1.3:1):panic?4.4:hunting?2.3:1.35;
        if(tiu&&ambush&&ambush.room===a.room&&Math.hypot(a.x-target.x,a.y-target.y)<.02){
          ambush.inPosition=true;
          const entry=map(a.room).exits.find(e=>e.to===ambush.from);
          if(entry){
            a.faceX=entry.x===0?1:entry.x===map(a.room).tiles[0].length-1?-1:0;
            a.faceY=a.faceX?0:entry.y===0?1:-1;
          }
          continue;
        }
        a.moving=move(a,target,Math.min(.05,dt)*speed);
        if(Math.hypot(a.x-target.x,a.y-target.y)<.02){
          if(a.to){
            const from=a.room,to=a.to,entry=spawn(to,id,from);
            Object.assign(a,entry,{moving:false});delete a.gx;delete a.gy;cache.delete(a);
            if(tiu){
              s.monsterRoom=to;
              if(player.room===from||player.room===to){s.lastSeenRoom=player.room;s.lastSeenAt=s.gameMinutes;}
              if(to===s.tiuLureRoom)delete s.tiuLureRoom;
            }
            else s.npcRoom[id]=to;
            onRoomChange(id,from,to);
            if(tiu)detect(s,player,safe,ids);
          }else{delete a.gx;delete a.gy;a.idle=1.5+rng()*3;}
        }
      }
      if(s.tiuOn&&hunter&&!holdHunter&&!safe(hunter.room)){
        const id=nearestVisible(s,player,safe,ids);
        const a=id&&id!=='PLAYER'&&actors[id];
        if(a&&Math.hypot(a.x-hunter.x,a.y-hunter.y)<.75){
          if(!a.panicking){onPanic(id);a.panicking=true;}
          a.caughtUntil=s.gameMinutes+60;
          if(hunter.prey===id)hunter.prey=null;
          onNpcCaught(id);
          Hunt.vanish(s);
        }
      }
    }
    function nearestVisible(s,player,safe,ids){
      const a=s.worldActors?.TIU;
      if(!s.tiuOn||!a||safe(a.room))return null;
      let best=null,distance=Infinity;
      function consider(id,p){
        if(!p||p.room!==a.room)return;
        const d=(p.x-a.x)**2+(p.y-a.y)**2;
        if(d>distance||(d===distance&&id!==a.prey)||!visible(s,a,p))return;
        best=id;distance=d;
      }
      if(Hunt.canDetect(s)&&s.gameMinutes>=s.invulnUntil)consider('PLAYER',player);
      for(const id of ids){
        const npc=s.worldActors[id];
        // A save or a room transfer can update ownership before the next actor sync.
        if(s.npcRoom?.[id]!==a.room)continue;
        if(npc&&!(npc.caughtUntil>s.gameMinutes))consider(id,npc);
      }
      return best;
    }
    function detect(s,player,safe=()=>false,ids=Object.keys(s.npcRoom||{})){
      const a=s.worldActors?.TIU;
      if(!a)return false;
      // No new pursuit starts during the scripted freeze. Re-evaluate everyone on release.
      const frozen=s.firstSight==='running'&&s.tiuChase?.active&&s.tiuChase.headStart>0;
      const target=nearestVisible(s,player,safe,frozen?[]:ids);
      const prey=target==='PLAYER'?null:target;
      if((a.prey||null)!==prey){
        a.prey=prey;
        delete a.preyUntil;
        cache.delete(a);
      }
      if(prey){
        if(s.tiuChase?.active){
          s.tiuChase.active=false;
          Hunt.lost(s);
        }
        return false;
      }
      if(!target)return false;
      if(!s.tiuChase?.active){
        cache.delete(a);
        s.tiuChase={active:true,rooms:0,cooldownUntil:0};
        Hunt.detected(s);
      }
      const h=Hunt.ensure(s);
      if(h.focus?.kind!=='track')h.focus={kind:'track'};
      h.focus.room=player.room;h.focus.x=player.x;h.focus.y=player.y;h.focus.left=3;
      return true;
    }
    function playerMoved(s,from,to){
      if(!s.tiuChase?.active)return false;
      const entry=map(to)?.exits.find(e=>e.to===from);
      if(entry)Hunt.ensure(s).focus={kind:'track',room:to,x:entry.x+.5,y:entry.y+.5,left:3};
      if(!s.tiuChase.rooms||!to||to!==s.prevRoom)s.tiuChase.rooms++;
      if(s.tiuChase.rooms<Hunt.escapeRooms(s))return false;
      s.tiuChase.active=false;s.tiuChase.cooldownUntil=0;Hunt.lost(s);
      const a=s.worldActors?.TIU;if(a){a.to=null;delete a.gx;delete a.gy;cache.delete(a);}
      return true;
    }
    function touching(s,player,safe=()=>false){
      if(s.firstSight==='running'&&s.tiuChase?.headStart>0)return false;
      const a=s.worldActors?.TIU;
      return !!(s.tiuOn&&Hunt.canDetect(s)&&s.tiuChase?.active&&a&&!a.prey&&a.room===player.room&&!safe(player.room)&&s.gameMinutes>=s.invulnUntil&&Math.hypot(a.x-player.x,a.y-player.y)<.7&&visible(s,a,player));
    }
    return {ensure,plan,patrol,update,follow,move,touching,path,roomStep,detect,playerMoved,visible,sightOutline,sightRadius};
  }
  root.WorldActors={create};
  if(typeof module!=='undefined')module.exports=root.WorldActors;
})(typeof window!=='undefined'?window:globalThis);
