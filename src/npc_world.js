/* Persistent NPC activities and round-by-round duels, using the player combat engine. */
(function(root){
  'use strict';
  const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  function valid(w,npcIds,roomIds){
    const finite=n=>Number.isFinite(n),id=k=>npcIds.includes(k),room=k=>roomIds.includes(k);
    if(!object(w)||w.v!==1||!Number.isInteger(w.nextId)||w.nextId<1||!finite(w.nextThink)||
      !Array.isArray(w.battles)||w.battles.length>2||!object(w.tasks)||!object(w.cooldowns)||!object(w.pairs)||!Array.isArray(w.history)||w.history.length>80)return false;
    if(!Object.entries(w.tasks).every(([k,t])=>id(k)&&object(t)&&room(t.room)&&finite(t.progress)&&t.progress>=0&&t.progress<1000&&
      (t.kind===undefined||['incident','loot','aid','duel','retreat','stalk'].includes(t.kind))&&
      (!['aid','duel','stalk'].includes(t.kind)||(typeof t.target==='string'&&t.target!==k&&(t.kind==='duel'?id(t.target):id(t.target)||t.target==='PLAYER')))&&
      (t.kind!=='stalk'||t.target==='PLAYER')))return false;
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
  function create({RPG,Combat,maps,rooms,rng=Math.random,safe=()=>false,lootSpot=null}){
    const clone=v=>JSON.parse(JSON.stringify(v));
    const roster=()=>RPG.NPC_ROSTER.map(n=>RPG.get(n.id)).filter(f=>f?.alive&&!f.inParty);
    function ensure(s){
      if(!s.npcWorld)s.npcWorld={v:1,nextId:1,nextThink:s.gameMinutes+8,battles:[],tasks:{},cooldowns:{},pairs:{},history:[]};
      return s.npcWorld;
    }
    function stats(f){return f.npcStats||(f.npcStats={wins:0,losses:0,events:0});}
    const fightFor=(s,id)=>ensure(s).battles.find(b=>b.ids.includes(id));
    const personalities={
      WIBU:{name:'Thận trọng',text:'Ưu tiên La Peace và đồ nhặt, tránh The TIU và người từng đánh lén mình.'},
      LINH:{name:'Bảo vệ',text:'Dùng Bim bim giúp người bị thương, ưu tiên người chơi đã hợp tác. Sẵn sàng chia thưởng sự cố.'},
      TRONG:{name:'Hiếu chiến',text:'Tìm đối thủ mạnh để khiêu chiến. Bị thương nặng sẽ nghỉ trước khi trở lại.'},
      TOBY:{name:'Cơ hội',text:'Ưu tiên đối thủ yếu, đồ nhặt và sự cố ít người tranh. Có thể lần theo người chơi yếu máu khi chưa đủ Tin tưởng.'}
    };
    function personality(id){return personalities[id]||{name:'Khám phá',text:'Khám phá khuôn viên.'};}
    function remember(id,kind){
      const f=RPG.get(id);if(!f||!['helped','attacked','challenged'].includes(kind))return;
      if(!f.npcMemory)f.npcMemory={helped:0,attacked:0,challenged:0};
      f.npcMemory[kind]=Math.min(999,(f.npcMemory[kind]||0)+1);
    }
    function avoidsAmbush(f){
      const player=RPG.player(),memory=f.npcMemory||{};
      if(player.bonds?.[f.id]||f.trust>=2)return true;
      const goodwill=(memory.helped||0)-(memory.attacked||0);
      return goodwill>0||!!(goodwill===0&&f.trust>=1&&player.quests?.[f.id]);
    }
    function memoryText(f){
      const m=f.npcMemory||{};
      if((m.attacked||0)>(m.helped||0))return 'Còn cảnh giác vì bạn từng đánh lén.';
      if(m.helped)return 'Nhớ những lần bạn cùng xử lý sự cố.';
      if(m.challenged)return 'Nhớ cuộc khiêu chiến công khai với bạn.';
      return 'Chưa có kỷ niệm đặc biệt với bạn.';
    }
    const kind=t=>t.kind||'incident';
    function roomOf(s,id){return id==='PLAYER'||RPG.get(id)?.inParty?s.playerRoom:s.npcRoom[id];}
    function actorOf(s,id){return id==='PLAYER'||RPG.get(id)?.inParty?{x:s.tdX,y:s.tdY}:s.worldActors?.[id];}
    function planValid(s,t,owner){
      if(t.kind==='aid'&&owner&&RPG.countItem(RPG.get(owner),'bimbim')<1)return false;
      const k=kind(t);
      if(k==='incident')return !!s.activeEvents[t.room]&&s.activeEvents[t.room].deadline>s.gameMinutes;
      if(k==='loot')return !!s.scavenge?.[t.room];
      if(k==='retreat')return true;
      const f=RPG.get(t.target);
      return !!f?.alive&&!fightFor(s,t.target)&&(k!=='duel'||(!f.inParty&&s.npcApproach?.id!==t.target&&(ensure(s).cooldowns[t.target]||0)<=s.gameMinutes))&&(k==='duel'||f.hp<f.maxHp*.7);
    }
    function lootPoint(s,room){
      if(lootSpot)return lootSpot(s,room);
      const m=maps[room];
      for(let y=0;y<m.tiles.length;y++)for(let x=0;x<m.tiles[y].length;x++)if(m.tiles[y][x]===4)return {x:x+.5,y:y+.5};
      return eventGoal(room);
    }
    function choosePlan(s,f){
      const a=s.worldActors?.[f.id];if(!a)return null;
      const memories=f.npcMemory||{},player=RPG.player(),myRoom=s.npcRoom[f.id];
      const retreat=f.hp<f.maxHp*.3||(s.tiuOn&&myRoom===s.monsterRoom)||(f.id==='WIBU'&&(memories.attacked||0)>(memories.helped||0)&&myRoom===s.playerRoom);
      if(retreat){
        const next=(rooms[myRoom]?.connects||[]).slice().sort((x,y)=>{
          const score=r=>(safe(r)?100:0)+(r!==s.monsterRoom?20:0)+distance(r,s.playerRoom);
          return score(y)-score(x);
        })[0];
        if(next)return {kind:'retreat',room:next,progress:0};
      }
      const mate=partner(s,f.id);
      if(mate){
        const plan=ensure(s).tasks[mate.id];
        if(plan&&kind(plan)==='incident'&&planValid(s,plan,mate.id)&&(!s.tiuOn||plan.room!==s.monsterRoom))
          return {kind:'incident',room:plan.room,progress:0};
      }
      if(f.id==='LINH'&&RPG.countItem(f,'bimbim')>0){
        const patients=RPG.aliveFighters().filter(o=>o.id!==f.id&&o.hp<o.maxHp*.45&&!fightFor(s,o.id)&&
          (!o.isPlayer||(f.trust||0)>=1||(memories.helped||0)>(memories.attacked||0)||player.bonds?.[f.id]));
        patients.sort((x,y)=>(y.isPlayer?2:0)+(1-y.hp/y.maxHp)-(x.isPlayer?2:0)-(1-x.hp/x.maxHp));
        const patient=patients[0];
        if(patient&&distance(myRoom,roomOf(s,patient.id))<=2)return {kind:'aid',room:roomOf(s,patient.id),target:patient.id,progress:0};
      }
      if(f.id==='TOBY'&&player.hp<=player.maxHp*.4&&!avoidsAmbush(f)&&!safe(s.playerRoom)&&distance(myRoom,s.playerRoom)<=1&&f.hp>=f.maxHp*.6&&!s.npcApproach){
        return {kind:'stalk',room:s.playerRoom,target:'PLAYER',progress:0};
      }
      const foes=roster().filter(o=>o.id!==f.id&&o.id!==partner(s,f.id)?.id&&!fightFor(s,o.id)&&s.npcApproach?.id!==o.id&&!safe(s.npcRoom[o.id])&&
        (ensure(s).cooldowns[o.id]||0)<=s.gameMinutes&&(ensure(s).pairs[[o.id,f.id].sort().join(':')]||0)<2);
      if(f.id==='TRONG'&&f.hp>=f.maxHp*.65){
        foes.sort((a,b)=>b.level-a.level||b.drl-a.drl);
        if(foes[0])return {kind:'duel',room:s.npcRoom[foes[0].id],target:foes[0].id,progress:0};
      }
      if(f.id==='TOBY'){
        const weak=foes.filter(o=>o.hp<o.maxHp*.5&&o.level<=f.level&&distance(myRoom,s.npcRoom[o.id])<=2).sort((a,b)=>b.drl-a.drl);
        if(weak[0])return {kind:'duel',room:s.npcRoom[weak[0].id],target:weak[0].id,progress:0};
      }
      const loot=Object.keys(s.scavenge||{}).filter(r=>!(s.tiuOn&&r===s.monsterRoom));
      loot.sort((a,b)=>{
        const score=r=>(String(s.scavenge[r]).startsWith('lapeace:')?10:0)-distance(myRoom,r)*2;
        return score(b)-score(a);
      });
      if((f.id==='WIBU'||f.id==='TOBY')&&loot[0])return {kind:'loot',room:loot[0],progress:0};
      const events=Object.keys(s.activeEvents).filter(r=>s.activeEvents[r].deadline>s.gameMinutes&&!(s.tiuOn&&r===s.monsterRoom));
      events.sort((a,b)=>distance(myRoom,a)-distance(myRoom,b));
      if(f.id==='TOBY')events.sort((a,b)=>Object.values(ensure(s).tasks).filter(t=>t.room===a).length-Object.values(ensure(s).tasks).filter(t=>t.room===b).length);
      if(events[0])return {kind:'incident',room:events[0],progress:0};
      return null;
    }
    function describeTask(s,id){
      const t=ensure(s).tasks[id],f=RPG.get(id);
      if(s.npcApproach?.id===id)return 'Đang lần theo bạn';
      if(!t)return personality(id).name+' · đang thăm dò';
      if(kind(t)==='loot')return 'Đang tìm đồ tại '+rooms[t.room].name;
      if(kind(t)==='aid')return 'Đang mang Bim bim giúp '+RPG.get(t.target).name;
      if(kind(t)==='duel')return 'Đang tìm '+RPG.get(t.target).name+' để khiêu chiến';
      if(kind(t)==='stalk')return 'Đang dò cơ hội tiếp cận bạn';
      if(kind(t)==='retreat')return 'Đang rút về '+rooms[t.room].name;
      return 'Đang xử lý sự cố tại '+rooms[t.room].name;
    }
    function completePlan(s,f,t,log){
      const k=kind(t);let message='';
      if(k==='loot'){
        const item=s.scavenge[t.room];if(!item)return;
        if(item.startsWith('lapeace:'))RPG.addLaPeace(f,item.slice(8));
        else if(RPG.COMPONENTS[item])RPG.addComponent(f,item,1);
        else RPG.addItem(f,item,1);
        delete s.scavenge[t.room];
        message=f.name+' nhặt '+(item.startsWith('lapeace:')?'mảnh La Peace':(RPG.ITEMS[item]||RPG.COMPONENTS[item]||RPG.RELICS[item])?.name||item)+' tại '+rooms[t.room].name+'.';
      }else if(k==='aid'){
        const target=RPG.get(t.target);
        if(RPG.countItem(f,'bimbim')<1||!target?.alive||target.hp>=target.maxHp*.7)return;
        RPG.removeItem(f,'bimbim',1);const healed=RPG.healPct(target,.3);
        message=f.name+' chia một Bim bim, giúp '+target.name+' hồi '+healed+' HP.';
      }
      delete ensure(s).tasks[f.id];ensure(s).cooldowns[f.id]=s.gameMinutes+(k==='retreat'?12:24);
      if(message)addHistory(s,{kind:'personality',ids:[f.id,...(t.target?[t.target]:[])],room:s.npcRoom[f.id],text:message},log);
    }

    const eventPoints=new Map();
    function eventGoal(room){
      if(eventPoints.has(room))return eventPoints.get(room);
      const m=maps[room],free=[];let event;
      for(let y=0;y<m.tiles.length;y++)for(let x=0;x<m.tiles[y].length;x++){
        if(m.tiles[y][x]===3)event={x:x+.5,y:y+.5};
        if([0,2,4,9].includes(m.tiles[y][x]))free.push({x:x+.5,y:y+.5});
      }
      if(!event)event={x:m.tiles[0].length/2,y:m.tiles.length/2};
      const point=free.sort((a,b)=>Math.hypot(a.x-event.x,a.y-event.y)-Math.hypot(b.x-event.x,b.y-event.y))[0];eventPoints.set(room,point);return point;
    }
    function partner(s,id){
      if(s.chapter!==1||s.night<2||!RPG.get(id)?.alive||RPG.get(id).inParty)return null;
      const other={WIBU:'LINH',LINH:'WIBU',TRONG:'TOBY',TOBY:'TRONG'}[id],f=RPG.get(other);
      return f?.alive&&!f.inParty?f:null;
    }
    function backup(s,id){
      const mate=partner(s,id);
      if(!mate||s.npcRoom[mate.id]!==s.playerRoom||fightFor(s,mate.id)||avoidsAmbush(mate)||
        s.worldActors?.[mate.id]?.panicking||ensure(s).cooldowns[mate.id]>s.gameMinutes)return null;
      return mate;
    }
    function panic(s,id,log=()=>{}){
      const w=ensure(s),fight=fightFor(s,id);
      if(fight){
        syncFighters(Combat.restore(fight.snapshot));
        w.battles=w.battles.filter(b=>b!==fight);
      }
      delete w.tasks[id];
      if(s.npcApproach?.id===id)delete s.npcApproach;
      w.cooldowns[id]=Math.max(w.cooldowns[id]||0,s.gameMinutes+12);
      if(s.playerRoom===s.npcRoom[id])log(RPG.get(id).name+' thấy The TIU và bỏ chạy!','warn');
    }
    function caught(s,id,log=()=>{}){
      const f=RPG.get(id);if(!f?.alive||f.inParty)return;
      ensure(s).cooldowns[id]=s.gameMinutes+60;
      const level=Math.min(5,(s.night||1)-1+(s.ng||0));
      const battle=Combat.create({allies:[f],enemies:[RPG.roamingTiu(s,f.level)],autoPlayer:true,
        chapter:s.chapter,night:s.night,aiLevel:level,allyAiLevel:level,rng});
      Combat.autoBattle(battle);
      const result=Combat.settle(battle),won=result.winner==='A',duel=result.duels[0];
      stats(f)[won?'wins':'losses']++;
      const text=won?f.name+' hạ The TIU · +'+duel.tainted+' ĐRL vấy bẩn.':
        'The TIU hạ '+f.name+' · −'+duel.lost+' ĐRL.';
      addHistory(s,{kind:'result',ids:[id],room:s.npcRoom[id],text:text+' The TIU tan biến trong 2 giờ.'},log);
    }
    function goal(s,id){
      const task=ensure(s).tasks[id];
      if(fightFor(s,id))return null;
      if(!task||!planValid(s,task,id)){
        const mate=partner(s,id),a=mate&&s.worldActors?.[mate.id];
        if(a&&!a.panicking&&!fightFor(s,mate.id)&&(id<mate.id||s.npcApproach?.id===mate.id)&&
          !(s.tiuOn&&a.room===s.monsterRoom)&&!(s.worldActors[id]?.caughtUntil>s.gameMinutes)){
          const me=s.worldActors[id];
          if(me.room!==a.room||Math.hypot(me.x-a.x,me.y-a.y)>1.4)return {room:a.room,x:a.x,y:a.y};
          return {room:me.room,x:me.x,y:me.y};
        }
        return null;
      }
      if(kind(task)==='duel'||kind(task)==='aid'||kind(task)==='stalk'){
        const a=actorOf(s,task.target);if(!a)return null;
        return {room:roomOf(s,task.target),x:a.x,y:a.y};
      }
      return Object.assign({room:task.room},kind(task)==='loot'?lootPoint(s,task.room):eventGoal(task.room));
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
      ids.forEach(id=>{delete w.tasks[id];});
      const level=Math.min(5,(s.chapter===2?4:s.night)+(s.ng||0)+(RPG.player().curfew?1:0));
      const B=Combat.create({allies:[a],enemies:[b],autoPlayer:true,maxRounds:24,chapter:s.chapter,night:s.night,aiLevel:level,allyAiLevel:level});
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
    function repairMinutes(){return 15;}
    function contenders(s,room){
      return roster().filter(f=>{
        const task=ensure(s).tasks[f.id],a=s.worldActors?.[f.id],g=goal(s,f.id);
        return task&&kind(task)==='incident'&&task.room===room&&a?.room===room&&g&&Math.hypot(a.x-g.x,a.y-g.y)<1.4;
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
        if(!f.isPlayer){stats(f).events++;if(eligible.some(other=>other.isPlayer))remember(f.id,'helped');}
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
    function advance(s,minutes,{log=()=>{},skipIds=[],dirty=()=>{},approach=null}={}){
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
      for(const [id,task]of Object.entries(w.tasks))if(!valid.has(id)||!planValid(s,task,id))delete w.tasks[id];
      for(const f of active){
        const t=w.tasks[f.id];if(!t||kind(t)==='incident'||skipIds.includes(f.id)||fightFor(s,f.id))continue;
        const a=s.worldActors?.[f.id],g=goal(s,f.id);
        if(!a||!g||a.room!==g.room||Math.hypot(a.x-g.x,a.y-g.y)>1.4)continue;
        if(kind(t)==='duel'){if(startFight(s,[f.id,t.target],'rivalry',log))dirty();else delete w.tasks[f.id];}
        else if(kind(t)!=='stalk'){completePlan(s,f,t,log);dirty();}
      }
      // Hostile competitors contest incidents; the other personalities can share work.
      for(const room of Object.keys(s.activeEvents)){
        if(s.activeEvents[room].deadline<=s.gameMinutes)continue;
        const claimants=contenders(s,room).filter(f=>!skipIds.includes(f.id));
        if(claimants.length>=2){
          const hostile=claimants.find(f=>['TRONG','TOBY'].includes(f.id)&&claimants.some(o=>o!==f&&o.id!==partner(s,f.id)?.id));
          if(hostile){startFight(s,[hostile.id,claimants.find(f=>f!==hostile&&f.id!==partner(s,hostile.id)?.id).id],'incident',log);continue;}
        }
        const workers=claimants.filter(f=>!fightFor(s,f.id));if(!workers.length)continue;
        workers.forEach(f=>{w.tasks[f.id].progress+=minutes;});
        const needed=repairMinutes(s.activeEvents[room]);
        if(workers.some(f=>w.tasks[f.id].progress>=needed)){rewardEvent(s,room,workers.map(f=>f.id),log);dirty();}
      }
      if(s.gameMinutes<w.nextThink)return;w.nextThink=s.gameMinutes+8;
      for(const f of active){
        if(s.worldActors?.[f.id]?.panicking||skipIds.includes(f.id)||fightFor(s,f.id)||w.tasks[f.id]||s.npcApproach?.id===f.id)continue;
        if((w.cooldowns[f.id]||0)>s.gameMinutes)continue;
        const plan=choosePlan(s,f);
        if(plan){
          w.tasks[f.id]=plan;
          if(plan.kind==='stalk'&&approach){
            delete w.tasks[f.id];w.cooldowns[f.id]=s.gameMinutes+60;approach(f.id);dirty();
          }
        }
      }
    }
    return {partner,backup,panic,caught,personality,memoryText,remember,avoidsAmbush,choosePlan,describeTask,ensure,goal,fightFor,startFight,contenders,repairMinutes,rewardEvent,interrupt,release,advance,eventGoal,finishAll};
  }
  root.NPCWorld={create,valid};if(typeof module!=='undefined')module.exports=root.NPCWorld;
})(typeof window!=='undefined'?window:globalThis);
