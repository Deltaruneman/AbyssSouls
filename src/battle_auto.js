/* Auto chooses legal player commands; inventory and dialogue remain manual. */
(function(root){
'use strict';
function choose(B,u,RPG,Combat){
  if(!u||!u.alive||B.over)return null;
  if(u.f?.classId==='summoner'){
    const action=Combat.pactChoice(B,u,true);
    if(action.type==='ultimate')Object.assign(action,{quality:.4,skipped:true});
    return action;
  }
  const op=Combat.options(B,u),legal=Combat.legalTargets(B,u,false);
  const foes=B.units.filter(t=>t.alive&&t.side!==u.side);
  const target=legal.slice().sort((a,b)=>Number(!!a.st.immune)-Number(!!b.st.immune)||Number(a.isSummon)-Number(b.isSummon)||a.hp-b.hp)[0]?.uid;
  // Skip casts with no valid recipient or effect.
  function usable(s){
    if(!s.ready||(s.target==='single'&&!target))return false;
    switch(s.id){
      case 'bitterMedicine':return foes.some(t=>t.st.poison);
      case 'blessing':return u.hp<u.maxHp;
      default:return true;
    }
  }
  if(usable(op.ultimate))return {type:'ultimate',target,quality:.4,skipped:true};
  const skill=op.skills.filter(usable).sort((a,b)=>b.lvl-a.lvl)[0];
  if(skill)return {type:'skill',id:skill.id,target,quality:1};
  return target?{type:'attack',target}:{type:'defend'};
}
function tactical(B,u,RPG,Combat){
  if(!u||!u.alive||B.over)return null;
  const op=Combat.options(B,u),legal=Combat.legalTargets(B,u,false);
  if(!legal.length)return {type:'defend'};
  const foes=B.units.filter(e=>e.side!==u.side&&e.alive&&!e.isSummon);
  const incoming=foes.some(e=>{
    if(e.action?.type!=='ultimate')return false;
    const target=e.f.classId==='summoner'?(e.action.form==='guard'?'summon':e.action.form==='swordsman'?'aoe':'single'):RPG.getUltimate(e.f).target;
    return target==='aoe'||(target==='single'&&(!e.action.target||e.action.target===u.uid));
  });
  // When poison will outlast a block, take the faster finishing shot.
  if(u.f.classId==='summoner'&&u.st.poison){
    const action=Combat.pactChoice(B,u);
    if(action.type==='ultimate'&&foes.every(e=>Combat.eff(e,'spd')<Combat.eff(u,'spd'))){
      const target=legal.find(t=>t.uid===action.target);
      const hit=Combat.previewAction(B,u,action).rows.find(r=>r.uid===action.target);
      const lethalPoison=u.hp<=u.st.poison.dmg*u.st.poison.stacks*2;
      if(target&&hit?.skipped?.[1]*(lethalPoison?RPG.CFG.CRIT_MULT:1)>=target.hp){
        return {...action,quality:.4,skipped:true};
      }
    }
    if(!incoming&&action.type==='attack'&&u.rage+RPG.CFG.RAGE_ON_ATTACK>=RPG.CFG.RAGE_MAX)return action;
  }
  if(incoming)return {type:'defend'};
  const rival=B.distinct&&u.f.classId==='fighter'&&foes.length===1?foes[0]:null;
  // Faster enemies apply poison before the guard removes it.
  if(rival?.action?.id==='poison'&&Combat.eff(rival,'spd')>Combat.eff(u,'spd'))return {type:'defend'};
  const exhausted=u.sp<15&&op.skills.some(s=>s.unlocked&&!(u.cds[s.id]>0)&&s.cost>u.sp);
  if(exhausted)return {type:'defend'};
  let action=Object.assign({},Combat.aiChoose(B,u));
  if(rival&&legal.includes(rival)&&Combat.attackChoices(B,u).some(s=>s.id==='heavy'&&s.ready)){
    // Pressure a summoner while reachable. Avoid paying 25% HP into a guard at high health.
    const pressure=rival.f.classId==='summoner'&&(action.type==='attack'||action.type==='defend'||action.id==='guard');
    const costly=action.type==='ultimate'&&rival.action?.type==='defend'&&u.hp>u.maxHp*.6;
    if(pressure||costly)return {type:'attack',style:'heavy',target:rival.uid};
  }
  if(!['attack','skill','defend','ultimate'].includes(action.type))action={type:'attack'};
  if(action.type==='skill'&&!op.skills.some(s=>s.id===action.id&&s.ready))action={type:'attack'};
  if(action.type==='ultimate'&&!op.ultimate.ready)action={type:'attack'};
  if(action.style&&!Combat.attackChoices(B,u).some(s=>s.id===action.style&&s.ready))delete action.style;
  if(action.type!=='defend'&&!legal.some(t=>t.uid===action.target))action.target=legal[0].uid;
  if(action.type==='ultimate'){action.quality=.4;action.skipped=true;}
  else if(action.type==='skill')action.quality=1;
  return action;
}
const api={choose,tactical};root.BattleAuto=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
