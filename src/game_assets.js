/* Original pixel icons. Text labels remain outside the artwork. */
(function(root){
  'use strict';
  const ids={
    class:['fighter','assassin','mage','healer','summoner'],
    summon:['sword','guard','swordsman','void-sword','void-guard','void-swordsman'],
    component:['pin','wire','tape','pipe'],
    item:['bimbim','water','camera','flash','grenade','trap','antidote','tainted_bimbim','tainted_core','tainted_shroud','armor']
  };
  function path(kind,id){
    if(kind==='summon'&&ids.summon.includes(id))return 'assets/images/pixel/summons/'+id+'.png';
    if(kind==='component'&&ids.component.includes(id))return 'assets/images/components/'+id+'.png';
    return Object.hasOwn(ids,kind)&&ids[kind].includes(id)?'assets/images/pixel/'+(kind==='class'?'classes':'items')+'/'+id+'.png':null;
  }
  const escape=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function html(kind,id,fallback='',size=''){
    const src=path(kind,id);if(!src)return escape(fallback);
    const cls=['large','hero'].includes(size)?' '+size:'';
    return '<span class="gameAssetIcon'+cls+'" aria-hidden="true"><span class="gameAssetFallback">'+escape(fallback)+'</span><img class="gameAssetImage" src="'+src+'" width="16" height="16" alt="" draggable="false" decoding="async" onload="this.parentNode.classList.add(\'asset-ready\')" onerror="this.parentNode.classList.remove(\'asset-ready\');this.remove()"></span>';
  }
  root.GameAssets={ids,path,html};
  if(typeof module!=='undefined')module.exports=root.GameAssets;
})(typeof window!=='undefined'?window:globalThis);
