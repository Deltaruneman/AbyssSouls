/* Small exploration-only overlays. The gameplay module remains the source of state. */
(function(){
'use strict';
const $=id=>document.getElementById(id),game=window.TiuGame;
const hud=$('hud'),menu=$('hudToolsMenu'),trigger=$('hudMenuBtn'),bag=$('bagArea'),toast=$('exploreToast');
document.body.appendChild(menu);
let compact=null,toastTimer=null,lastNotice='',lastNoticeAt=0,lastHeight=0;
function closeMenu(focus){
 menu.classList.add('hidden');$('hiddenStatsPopover').classList.add('hidden');trigger.setAttribute('aria-expanded','false');
 if(focus)trigger.focus({preventScroll:true});
}
function updateHeight(){
 const h=Math.round(hud.getBoundingClientRect().bottom);
 if(h!==lastHeight){lastHeight=h;document.documentElement.style.setProperty('--explore-hud-height',h+'px');}
}
trigger.onclick=()=>{
 if(!game.canExplore())return;
 const open=menu.classList.contains('hidden');closeMenu();
 if(open){menu.classList.remove('hidden');trigger.setAttribute('aria-expanded','true');menu.querySelector('button').focus({preventScroll:true});}
};
document.addEventListener('click',e=>{
 if(trigger.contains(e.target))return;
 if(!menu.contains(e.target)){closeMenu();return;}
 const b=e.target.closest('button');
 if(b&&b.id!=='hiddenStatsBtn'&&b.id!=='soundToggleBtn')closeMenu();
});
document.addEventListener('keydown',e=>{
 if(menu.classList.contains('hidden'))return;
 if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeMenu(true);}
 else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  const buttons=Array.from(menu.querySelectorAll('button')).filter(b=>!b.disabled&&b.getClientRects().length);
  const at=buttons.indexOf(document.activeElement),next=(at+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;
  if(buttons[next]){e.preventDefault();e.stopImmediatePropagation();buttons[next].focus();}
 }
},true);
let lastSyncKey='';
function sync(){
 const key=JSON.stringify([innerWidth<=1100,document.body.classList.contains('touch-ui'),game.canExplore(),game.touchState().interaction,$('tiuLastSeen').textContent]);
 if(key===lastSyncKey)return;lastSyncKey=key;
 const small=innerWidth<=1100||document.body.classList.contains('touch-ui');
 if(compact!==small){compact=small;closeMenu();if(small)menu.insertBefore(bag,menu.firstChild);else hud.insertBefore(bag,trigger);updateHeight();}
 const active=game.canExplore();document.body.classList.toggle('exploring',active);
 if(!active)closeMenu();
 const label=game.touchState().interaction||'';
 const interaction=$('exploreInteraction');
 interaction.classList.toggle('hidden',!label||!active);
 if($('exploreInteractionText').textContent!==label)$('exploreInteractionText').textContent=label;
 interaction.title=label;
 const trace=$('mobileTiuTrace');if(trace)trace.textContent='TIU: '+$('tiuLastSeen').textContent;
}
$('exploreInteraction').onclick=()=>game.interact();
function notify(message,kind){
 if(!['warn','bad','danger','good'].includes(kind)||!game.canExplore())return;
 const now=Date.now();if(message===lastNotice&&now-lastNoticeAt<8000)return;
 lastNotice=message;lastNoticeAt=now;toast.textContent=message;toast.dataset.kind=kind;toast.classList.remove('hidden');
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.add('hidden'),4500);
}
new ResizeObserver(updateHeight).observe(hud);
window.addEventListener('resize',()=>{closeMenu();updateHeight();});
window.ExplorationUI={sync,notify,closeMenu};sync();updateHeight();
})();
