/* Auto chooses legal player commands; inventory and dialogue remain manual. */
(function(root){
'use strict';
function choose(B,u,RPG,Combat){
  if(!u||!u.alive||B.over)return null;
  const op=Combat.options(B,u),legal=Combat.legalTargets(B,u,false);
  if(!legal.length)return {type:'defend'};
  const foes=B.units.filter(e=>e.side!==u.side&&e.alive&&!e.isSummon);
  const incoming=foes.some(e=>{
    if(e.action?.type!=='ultimate')return false;
    const target=RPG.getUltimate(e.f).target;
    return target==='aoe'||(target==='single'&&(!e.action.target||e.action.target===u.uid));
  });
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
const api={choose};root.BattleAuto=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
