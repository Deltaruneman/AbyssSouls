/* Reproducible balance measurements. Run after combat rule changes. */
'use strict';
const RPG=require('../src/rpg_core.js'),Combat=require('../src/rpg_combat.js'),Auto=require('../src/battle_auto.js');
const args=process.argv.slice(2),trialArg=args.indexOf('--trials');
const trials=trialArg<0?100:Number(args[trialArg+1]);
if(!Number.isInteger(trials)||trials<1||trials>10000)throw Error('--trials must be an integer from 1 to 10000');
const seeded=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const seedArg=args.indexOf('--seed'),seed=seedArg<0?0:Number(args[seedArg+1]);
if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('--seed must be an unsigned 32-bit integer');
const results=[];
for(const mode of ['npc','tactical','auto'])for(const level of [1,3,5,8]){
  const rows=[];
  for(const classId of RPG.CLASS_IDS){
    const matchups=[];
    for(const opponent of RPG.CLASS_IDS.filter(c=>c!==classId)){
      let wins=0,rounds=0,firstRoundLosses=0;
      for(let trial=1;trial<=trials;trial++){
        const rng=seeded((Math.imul(trial,345679)+seed)>>>0);
        RPG.init({playerClass:mode!=='npc'?classId:RPG.CLASS_IDS.find(c=>c!==classId&&c!==opponent),rng});
        const me=RPG.aliveFighters().find(f=>f.classId===classId);
        const foe=RPG.aliveFighters().find(f=>f.classId===opponent);
        for(const f of [me,foe]){RPG.forceLevel(f,level);f.hp=f.maxHp;f.items={};}
        const B=Combat.create({allies:[me],enemies:[foe],autoPlayer:mode==='npc',
          aiLevel:1,allyAiLevel:1,maxRounds:24,chapter:1,night:1,rng});
        while(!B.over){
          const {pending}=Combat.beginRound(B);
          for(const uid of pending){
            const command=(mode==='tactical'?Auto.tactical:Auto.choose)(B,Combat.unit(B,uid),RPG,Combat);
            const result=Combat.submit(B,uid,command);
            if(!result.ok)throw Error(JSON.stringify({classId,opponent,level,command,result}));
          }
          Combat.runRound(B);
        }
        wins+=+(B.winner==='A');rounds+=B.round;
        firstRoundLosses+=+(B.winner==='E'&&B.round===1);
      }
      matchups.push({opponent,wins,trials,winRate:100*wins/trials,meanRounds:rounds/trials,firstRoundLosses});
    }
    rows.push({classId,winRate:matchups.reduce((n,m)=>n+m.winRate,0)/matchups.length,matchups});
  }
  results.push({mode,level,rows});
}
if(args.includes('--json'))console.log(JSON.stringify({trials,seed,conditions:'Equal level, full HP, no items/equipment/pieces, AI level 1, 24 rounds; npc uses tactical AI on both sides, tactical uses optional tactical AUTO, auto uses priority AUTO.',results},null,2));
else{
  console.log('Equal level, full HP, no items/equipment/pieces. AI level 1. Percent wins against four other classes.');
  console.log('NPC uses tactical AI. TACTICAL and AUTO use the two player command modes. Results measure these policies, not manual play.');
  for(const result of results){
    console.log(result.mode+' Lv'+result.level);
    console.table(result.rows.map(r=>({class:r.classId,winRate:r.winRate.toFixed(1)+'%',
      ...Object.fromEntries(r.matchups.map(m=>[m.opponent,m.winRate.toFixed(1)+'%']))})));
  }
}
