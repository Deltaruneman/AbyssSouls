// Battle commands share a single floating panel outside the scrolling list.
(function(){
  'use strict';
  const menu=document.getElementById('pkMenu'),panel=document.getElementById('pkPreview');
  let anchor=null,hold=null,held=null;
  const range=([lo,hi])=>lo===hi?String(lo):lo+'–'+hi;
  function element(parent,tag,cls,text){
    const node=document.createElement(tag);
    node.className=cls;
    if(text!=null)node.textContent=text;
    parent.appendChild(node);
    return node;
  }
  function values(r){
    const parts=[];
    if(r.normal){
      parts.push([range(r.normal)+' sát thương'+(r.hits>1?' · '+r.hits+' đòn':''),'damage']);
      if(r.critical&&r.critical[1])parts.push([(r.hits>1?'Tất cả chí mạng ':'Chí mạng ')+range(r.critical),'crit']);
      if(r.skipped)parts.push(['Bỏ QTE '+range(r.skipped),'skip']);
    }
    if(r.siphon)parts.push(['Hồi '+range(r.siphon)+' HP','heal']);
    if(r.heal)parts.push(['+'+r.heal.actual+' HP'+(r.heal.actual<r.heal.amount?' · tối đa '+r.heal.amount:''),'heal']);
    if(r.poison)parts.push([r.poison.stacks?r.poison.damage+' HP/lượt × '+r.poison.turns+' · '+r.poison.stacks+' tầng Độc':'Chưa có Độc','poison']);
    return parts;
  }
  function render(it,preview){
    panel.replaceChildren();
    const head=element(panel,'div','previewHead');
    element(head,'strong','',it.previewName||it.label);
    if(it.sub)element(head,'span','',it.sub);
    if(preview){
      const {rows,facts}=preview;
      if(rows.some(r=>r.normal)){
        const caption=it.action.type==='defend'?'Nhận khi đỡ đòn thường':
          it.action.id==='counter'?'Phản lại nếu địch đánh thường':
          it.action.type==='ultimate'?'Sát thương dự kiến · QTE hoàn hảo':'Sát thương dự kiến';
        element(panel,'div','previewCaption',caption);
      }
      for(const r of rows){
        const row=element(panel,'div','previewRow');
        element(row,'span','previewName',r.name);
        const amounts=element(row,'div','previewAmounts');
        for(const [text,cls] of values(r))element(amounts,'span',cls,text);
      }
      for(const [label,value] of facts){
        const fact=element(panel,'div','previewRow');
        element(fact,'span','previewName',label);
        element(fact,'b','previewFact',value);
      }
    }
    if(it.hint)element(panel,'p','',it.hint);
  }
  function position(){
    if(!anchor)return;
    const m=menu.getBoundingClientRect(),b=anchor.getBoundingClientRect();
    if(!anchor.isConnected||b.bottom<=m.top||b.top>=m.bottom)return hide();
    const dock=document.getElementById('pkBottom'),gap=10;
    const docked=getComputedStyle(dock).display==='grid';
    const side=!docked&&m.left>=300;
    const ceiling=docked?dock.getBoundingClientRect().top:m.top;
    panel.style.width=Math.min(356,(side?m.left:innerWidth)-gap*2)+'px';
    panel.style.maxHeight=((side?innerHeight:ceiling)-gap*2)+'px';
    const {width,height}=panel.getBoundingClientRect();
    const left=side?m.left-width-gap:(innerWidth-width)/2;
    let top=ceiling-height-gap;
    if(side){
      const bottom=innerHeight-height-gap;
      top=Math.max(gap,Math.min((b.top+b.bottom-height)/2,bottom));
      for(const card of document.querySelectorAll('#pkEnemySprites .duelCard')){
        const r=card.getBoundingClientRect();
        if(r.right>left&&r.bottom+gap<=bottom)top=Math.max(top,r.bottom+gap);
      }
    }
    panel.style.left=Math.round(left)+'px';
    panel.style.top=Math.round(top)+'px';
  }
  function hide(){
    clearTimeout(hold);
    anchor?.removeAttribute('aria-describedby');
    anchor=null;panel.hidden=true;
  }
  function show(button){
    if(anchor===button)return position();
    hide();
    if(!button._preview||!menu.contains(button))return;
    anchor=button;
    button._preview();
    button.setAttribute('aria-describedby',panel.id);
    panel.hidden=false;panel.scrollTop=0;
    position();
  }
  function bind(button,it,B,u){
    if(!it.hint&&!it.action)return;
    const preview=it.action?RPGCombat.previewAction(B,u,it.action):null;
    button._preview=()=>render(it,preview);
    const touch=button.querySelector('.pkTouchHint');
    if(touch&&preview){
      const first=preview.rows[0];
      const summary=first?values(first)[0]?.[0]:preview.facts[0]?.join(' ');
      if(summary)touch.textContent=preview.rows.length>1?'Giữ để xem từng mục tiêu':summary;
    }
    button.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&anchor===button)hide();});
    button.addEventListener('blur',()=>{if(anchor===button&&!held)hide();});
    // A short tap still casts immediately. A hold only inspects the command.
    button.addEventListener('pointerdown',e=>{
      if(e.pointerType!=='touch')return;
      hold=setTimeout(()=>{held=button;show(button);},350);
    });
    button.addEventListener('contextmenu',e=>e.preventDefault());
    button.addEventListener('click',e=>{
      if(held===button&&e.detail){e.preventDefault();e.stopImmediatePropagation();return;}
      hide();
    },true);
  }
  document.addEventListener('pointerdown',e=>{
    if(panel.contains(e.target))return;
    held=null;
    if(anchor!==e.target.closest('.pkBtn'))hide();
  },true);
  for(const event of ['pointerup','pointercancel'])document.addEventListener(event,()=>clearTimeout(hold),true);
  menu.addEventListener('scroll',position);
  window.addEventListener('resize',position);
  window.addEventListener('blur',hide);
  window.BattlePreview={bind,show,hide};
})();
