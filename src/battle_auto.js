/* Auto chooses legal player commands; inventory and dialogue remain manual. */
(function(root){
'use strict';
function choose(B,u,RPG,Combat){
  if(!u||!u.alive||B.over)return null;
  const op=Combat.options(B,u),legal=Combat.legalTargets(B,u,false);
  if(!legal.length)return {type:'defend'};
  const incoming=B.units.some(e=>e.side!==u.side&&e.alive&&e.action&&e.action.type==='ultimate'&&(RPG.getUltimate(e.f).target==='aoe'||!e.action.target||e.action.target===u.uid));
  if(incoming)return {type:'defend'};
  const exhausted=u.sp<15&&op.skills.some(s=>s.unlocked&&!(u.cds[s.id]>0)&&s.cost>u.sp);
  if(exhausted)return {type:'defend'};
  let action=Object.assign({},Combat.aiChoose(B,u));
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
