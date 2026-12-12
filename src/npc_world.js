/* Persistent NPC activities and round-by-round duels, using the player combat engine. */
(function(root){
  'use strict';
  const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  function valid(w,npcIds,roomIds){
    const finite=n=>Number.isFinite(n),id=k=>npcIds.includes(k),room=k=>roomIds.includes(k);
    if(!object(w)||w.v!==1||!Number.isInteger(w.nextId)||w.nextId<1||!finite(w.nextThink)||
      !Array.isArray(w.battles)||w.battles.length>2||!object(w.tasks)||!object(w.cooldowns)||!object(w.pairs)||!Array.isArray(w.history)||w.history.length>80)return false;
    if(!Object.entries(w.tasks).every(([k,t])=>id(k)&&object(t)&&room(t.room)&&finite(t.progress)&&t.progress>=0&&t.progress<1000))return false;
    if(!Object.entries(w.cooldowns).every(([k,v])=>id(k)&&finite(v)))return false;
    if(!Object.entries(w.pairs).every(([k,v])=>k.split(':').length===2&&k.split(':').every(id)&&Number.isInteger(v)&&v>=0))return false;
    if(!w.history.every(e=>object(e)&&finite(e.at)&&typeof e.text==='string'&&e.text.length<4000&&room(e.room)&&Array.isArray(e.ids)&&e.ids.every(k=>id(k)||k==='PLAYER')))return false;
    const participants=new Set(),battleIds=new Set();
    for(const b of w.battles){
      if(!object(b)||typeof b.id!=='string'||battleIds.has(b.id)||!room(b.room)||!['incident','rivalry'].includes(b.reason)||
        !Array.isArray(b.ids)||b.ids.length!==2||new Set(b.ids).size!==2||!b.ids.every(id)||b.ids.some(k=>participants.has(k))||
        !finite(b.remaining)||b.remaining>4||b.remaining< -500||!Number.isInteger(b.seed)||b.seed<0||b.seed>0xffffffff)return false;
      b.ids.forEach(k=>participants.add(k));battleIds.add(b.id);
      const snap=b.snapshot;
      if(!object(snap)||snap.v!==1||!object(snap.opts)||snap.opts.autoPlayer!==true||!Number.isInteger(snap.opts.maxRounds)||snap.opts.maxRounds<1||snap.opts.maxRounds>40||
        !Number.isInteger(snap.round)||snap.round<0||snap.round>40||!Number.isInteger(snap.nextUid)||snap.nextUid<1||snap.nextUid>10000||
        typeof snap.over!=='boolean'||typeof snap.settled!=='boolean'||!Array.isArray(snap.units)||snap.units.length<2||snap.units.length>16||
        !Array.isArray(snap.log)||snap.log.length>60||!object(snap.known)||!object(snap.dialogues)||!Array.isArray(snap.promises))return false;
      const uids=new Set(snap.units.map(u=>u?.uid));if(uids.size!==snap.units.length||!uids.has(snap.playerUid))return false;
      if(!snap.units.every(u=>object(u)&&typeof u.uid==='string'&&['A','E'].includes(u.side)&&typeof u.isSummon==='boolean'&&typeof u.alive==='boolean'&&
        finite(u.hp)&&u.hp>=0&&finite(u.maxHp)&&u.maxHp>0&&u.maxHp<100000&&u.hp<=u.maxHp&&finite(u.sp)&&u.sp>=0&&u.sp<=100&&finite(u.rage)&&u.rage>=0&&u.rage<=100&&
        object(u.base)&&['atk','def','spd'].every(k=>finite(u.base[k])&&u.base[k]>=0)&&object(u.cds)&&Object.values(u.cds).every(n=>finite(n)&&n>=0&&n<1000)&&
        object(u.st)&&Array.isArray(u.mods)&&u.mods.every(m=>object(m)&&['atk','def','spd'].includes(m.stat)&&finite(m.amount)&&finite(m.turns))&&
        (u.isSummon?snap.units.some(owner=>owner.uid===u.ownerUid&&!owner.isSummon&&owner.side===u.side):b.ids.includes(u.fighterId))))return false;
      const fighters=snap.units.filter(u=>!u.isSummon);
      if(fighters.length!==2||new Set(fighters.map(u=>u.fighterId)).size!==2||fighters[0].fighterId!==b.ids[0]||fighters[1].fighterId!==b.ids[1]||fighters[0].side!=='A'||fighters[1].side!=='E'||snap.playerUid!==fighters[0].uid)return false;
      if(!snap.log.every(e=>object(e)&&typeof e.msg==='string'))return false;
    }
    return true;
  }
  function create({RPG,Combat,maps,rooms,rng=Math.random}){
    const clone=v=>JSON.parse(JSON.stringify(v));
    const roster=()=>RPG.NPC_ROSTER.map(n=>RPG.get(n.id)).filter(f=>f?.alive&&!f.inParty);
    function ensure(s){
      if(!s.npcWorld)s.npcWorld={v:1,nextId:1,nextThink:s.gameMinutes+8,battles:[],tasks:{},cooldowns:{},pairs:{},history:[]};
      return s.npcWorld;
    }
    function stats(f){return f.npcStats||(f.npcStats={wins:0,losses:0,events:0});}
    const fightFor=(s,id)=>ensure(s).battles.find(b=>b.ids.includes(id));
    function eventGoal(room){
      const m=maps[room],free=[];let event;
      for(let y=0;y<m.tiles.length;y++)for(let x=0;x<m.tiles[y].length;x++){
        if(m.tiles[y][x]===3)event={x:x+.5,y:y+.5};
        if([0,2,4,9].includes(m.tiles[y][x]))free.push({x:x+.5,y:y+.5});
      }
      if(!event)event={x:m.tiles[0].length/2,y:m.tiles.length/2};
      return free.sort((a,b)=>Math.hypot(a.x-event.x,a.y-event.y)-Math.hypot(b.x-event.x,b.y-event.y))[0];
    }
    function goal(s,id){
      const task=ensure(s).tasks[id];
      if(!task||!s.activeEvents[task.room]||s.activeEvents[task.room].deadline<=s.gameMinutes||fightFor(s,id))return null;
      return Object.assign({room:task.room},eventGoal(task.room));
    }
    function distance(from,to){
      const q=[[from,0]],seen=new Set([from]);
      for(let i=0;i<q.length;i++){
        const [room,d]=q[i];if(room===to)return d;
        for(const next of rooms[room]?.connects||[])if(!seen.has(next)){seen.add(next);q.push([next,d+1]);}
      }
      return 99;
    }
    function addHistory(s,entry,log){
      const w=ensure(s);w.history.push(Object.assign({at:s.gameMinutes},entry));w.history=w.history.slice(-80);
      log(entry.text,entry.kind==='incident'?'good':'warn');
      for(const id of entry.ids||[]){const f=RPG.get(id);if(f&&!f.isPlayer){f.activityLog=f.activityLog||[];f.activityLog.push({at:s.gameMinutes,chapter:s.chapter,night:s.night,text:entry.text});f.activityLog=f.activityLog.slice(-40);}}
    }
    function syncFighters(B){
      B.units.filter(u=>!u.isSummon).forEach(u=>{
        u.f.hp=Math.max(1,Math.min(u.f.maxHp,u.hp));
        u.f.combatMemory={sp:u.sp,rage:u.rage,cds:clone(u.cds),statuses:clone(u.st)};
      });
    }
    function startFight(s,ids,reason='rivalry',log=()=>{}){
      const w=ensure(s),[a,b]=ids.map(RPG.get);
      if(!a||!b||a.id===b.id||!a.alive||!b.alive||a.inParty||b.inParty||ids.some(id=>fightFor(s,id)||s.npcApproach?.id===id)||s.npcRoom[a.id]!==s.npcRoom[b.id])return null;
      const room=s.npcRoom[a.id];
      ids.forEach(id=>{delete w.tasks[id];RPG.autoTalents(RPG.get(id),0);});
      const B=Combat.create({allies:[a],enemies:[b],autoPlayer:true,maxRounds:24,chapter:s.chapter,night:s.night,aiLevel:1});
      const fight={id:'npc-'+w.nextId++,room,ids:ids.slice(),reason,remaining:4,seed:Math.floor(rng()*0xffffffff)>>>0,snapshot:Combat.snapshot(B)};
      w.battles.push(fight);const pair=ids.slice().sort().join(':');w.pairs[pair]=(w.pairs[pair]||0)+1;
      addHistory(s,{kind:'fight',ids:ids.slice(),room,text:'⚔ '+a.name+' và '+b.name+' đang giao chiến tại '+rooms[room].name+(reason==='incident'?' để tranh quyền xử lý sự cố.':'.')},log);
      return fight;
    }
    function settleFight(s,fight,B,log){
      const w=ensure(s),summary=Combat.settle(B);if(!summary)return;
      const winner=RPG.get(fight.ids[B.winner==='A'?0:1]),loser=RPG.get(fight.ids[B.winner==='A'?1:0]);
      if(B.winner==='E')RPG.lootRandomItem(loser,winner);
      stats(winner).wins++;stats(loser).losses++;
      w.cooldowns[winner.id]=s.gameMinutes+35;w.cooldowns[loser.id]=s.gameMinutes+65;
      w.battles=w.battles.filter(b=>b.id!==fight.id);
      if(fight.reason==='incident'&&s.activeEvents[fight.room])w.tasks[winner.id]={room:fight.room,progress:0};
      addHistory(s,{kind:'result',ids:fight.ids.slice(),room:fight.room,winner:winner.id,loser:loser.id,
        text:'⚔ '+winner.name+' thắng '+loser.name+' · Lv'+winner.level+' · HP '+winner.hp+'/'+winner.maxHp+'.'},log);
    }
    function stepFight(s,fight,log){
      const B=Combat.restore(fight.snapshot);
      const seeded=()=>{fight.seed=(Math.imul(fight.seed,1664525)+1013904223)>>>0;return fight.seed/4294967296;};
      Combat.setRng(seeded);
      RPG.setRng(seeded);
      try{Combat.beginRound(B);Combat.runRound(B);syncFighters(B);fight.snapshot=Combat.snapshot(B);if(B.over)settleFight(s,fight,B,log);}
      finally{Combat.setRng(Math.random);RPG.setRng(Math.random);}
    }
    function contenders(s,room){
      return roster().filter(f=>{
        const task=ensure(s).tasks[f.id],a=s.worldActors?.[f.id],g=goal(s,f.id);
        return task?.room===room&&a?.room===room&&g&&Math.hypot(a.x-g.x,a.y-g.y)<1.4;
      });
    }
    function rewardEvent(s,room,ids,log=()=>{}){
      if(!s.activeEvents[room])return false;
      const reward=Math.round((4+s.night*2)*(s.mod==='midterm'?1.5:1));
      const eligible=[...new Set(ids)].map(RPG.get).filter(f=>f?.alive);if(!eligible.length)return false;
      // Split the same reward; cooperation does not create extra DRL/EXP.
      eligible.forEach((f,i)=>{
        f.drl+=Math.floor(reward/eligible.length)+(i<reward%eligible.length?1:0);
        RPG.addExp(f,Math.floor(12/eligible.length)+(i<12%eligible.length?1:0));
        if(!f.isPlayer)stats(f).events++;
      });
      delete s.activeEvents[room];
      for(const [id,t]of Object.entries(ensure(s).tasks))if(t.room===room)delete s.npcWorld.tasks[id];
      addHistory(s,{kind:'incident',ids:eligible.map(f=>f.id),room,text:'🔧 '+eligible.map(f=>f.name).join(' và ')+' xử lý sự cố tại '+rooms[room].name+' · tổng +'+reward+' ĐRL, +12 EXP.'},log);
      return true;
    }
    function interrupt(s,fightId,log=()=>{}){
      const w=ensure(s),fight=w.battles.find(b=>b.id===fightId);if(!fight)return null;
      syncFighters(Combat.restore(fight.snapshot));w.battles=w.battles.filter(b=>b.id!==fightId);
      fight.ids.forEach(id=>{w.cooldowns[id]=s.gameMinutes+45;delete w.tasks[id];});
      addHistory(s,{kind:'interrupted',ids:fight.ids.slice(),room:fight.room,text:'🗡 '+RPG.player().name+' úp sọt '+fight.ids.map(id=>RPG.get(id).name).join(' và ')+'. Trận tay đôi bị ngắt.'},log);
      return clone(fight);
    }
    function release(s,ids){ids.forEach(id=>{delete ensure(s).tasks[id];});}
    function finishAll(s,log=()=>{}){
      for(const fight of [...ensure(s).battles])for(let i=0;i<32&&s.npcWorld.battles.includes(fight);i++)stepFight(s,fight,log);
    }
    function advance(s,minutes,{log=()=>{},skipIds=[],dirty=()=>{}}={}){
      if(s.final||s.escapedRooftop)return;
      const w=ensure(s),active=roster(),valid=new Set(active.map(f=>f.id));
      for(const fight of [...w.battles]){
        if(fight.ids.some(id=>!valid.has(id))){w.battles=w.battles.filter(b=>b.id!==fight.id);continue;}
        if(fight.ids.some(id=>skipIds.includes(id)))continue;
        fight.remaining-=minutes;
        for(let guard=0;fight.remaining<=0&&w.battles.includes(fight)&&guard<32;guard++){
          fight.remaining+=4;stepFight(s,fight,log);dirty();
        }
      }
      for(const [id,task]of Object.entries(w.tasks))if(!valid.has(id)||!s.activeEvents[task.room])delete w.tasks[id];
      // Two participants arriving at the same incident contest it before either gets paid.
      for(const room of Object.keys(s.activeEvents)){
        if(s.activeEvents[room].deadline<=s.gameMinutes)continue;
        const claimants=contenders(s,room).filter(f=>!skipIds.includes(f.id));
        if(claimants.length>=2){startFight(s,claimants.slice(0,2).map(f=>f.id),'incident',log);continue;}
        const f=claimants[0];if(!f||fightFor(s,f.id))continue;
        w.tasks[f.id].progress+=minutes;
        if(w.tasks[f.id].progress>=15)rewardEvent(s,room,[f.id],log);
      }
      if(s.gameMinutes<w.nextThink)return;w.nextThink=s.gameMinutes+8;
      for(const f of active){
        if(skipIds.includes(f.id)||fightFor(s,f.id)||w.tasks[f.id]||s.npcApproach?.id===f.id)continue;
        if((w.cooldowns[f.id]||0)>s.gameMinutes)continue;
        const events=Object.keys(s.activeEvents).sort((a,b)=>distance(s.npcRoom[f.id],a)-distance(s.npcRoom[f.id],b));
        if(events.length){w.tasks[f.id]={room:events[0],progress:0};continue;}
        if((w.cooldowns[f.id]||0)>s.gameMinutes||f.hp<f.maxHp*.45)continue;
        const a=s.worldActors?.[f.id];if(!a)continue;
        const other=active.find(o=>o.id!==f.id&&!skipIds.includes(o.id)&&!fightFor(s,o.id)&&!w.tasks[o.id]&&s.npcApproach?.id!==o.id&&
          (w.cooldowns[o.id]||0)<=s.gameMinutes&&o.hp>=o.maxHp*.45&&s.npcRoom[o.id]===a.room&&
          Math.hypot((s.worldActors[o.id]?.x||0)-a.x,(s.worldActors[o.id]?.y||0)-a.y)<2.5&&
          (w.pairs[[f.id,o.id].sort().join(':')]||0)<2);
        if(other&&rng()<.2)startFight(s,[f.id,other.id],'rivalry',log);
      }
    }
    return {ensure,goal,fightFor,startFight,contenders,rewardEvent,interrupt,release,advance,eventGoal,finishAll};
  }
  root.NPCWorld={create,valid};if(typeof module!=='undefined')module.exports=root.NPCWorld;
})(typeof window!=='undefined'?window:globalThis);
