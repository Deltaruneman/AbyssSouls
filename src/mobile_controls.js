/* Touch input calls the same gameplay actions as the keyboard. No synthetic keys. */
(function () {
  'use strict';
  const $=id=>document.getElementById(id), game=window.TiuGame;
  const controls=$('mobileControls'), stick=$('mobileStick'), knob=$('mobileStickKnob');
  const interact=$('mobileInteract'), hint=$('mobileInteractHint');
  const sprint=$('mobileSprint'),zoom=$('mobileZoomBtn');
  if(zoom)zoom.onclick=()=>{stop();game.toggleRoomZoom?.();sync();};
  const mobile=window.matchMedia('(any-pointer: coarse), (max-width: 900px)');
  let pointer=null, shown=false,lastTouch=null;
  function stop(){
    game.touchSprint?.(false);
    if(sprint){
      if(sprint.getAttribute('aria-pressed')!=='false')sprint.setAttribute('aria-pressed','false');
      if(sprint.textContent!=='Chạy')sprint.textContent='Chạy';
    }
    game.touchMove(0,0); knob.style.transform='translate(0px,0px)';
    stick.classList.remove('held');
    const id=pointer; pointer=null;
    if(id!==null && stick.hasPointerCapture(id)) stick.releasePointerCapture(id);
  }
  function move(event){
    if(pointer!==event.pointerId)return;
    if(!game.touchState().canMove){stop();return;}
    const r=stick.getBoundingClientRect(),radius=r.width*0.32;
    const dx=event.clientX-r.left-r.width/2,dy=event.clientY-r.top-r.height/2;
    const distance=Math.hypot(dx,dy),travel=Math.min(radius,distance);
    const x=distance?dx/distance:0,y=distance?dy/distance:0;
    knob.style.transform=`translate(${x*travel}px,${y*travel}px)`;
    const strength=distance<8?0:Math.min(1,(distance-8)/(radius-8));
    game.touchMove(x*strength,y*strength);
  }
  stick.addEventListener('pointerdown',event=>{
    if(event.button!==0 || pointer!==null || !game.touchState().canMove)return;
    event.preventDefault();pointer=event.pointerId;stick.setPointerCapture(pointer);
    stick.classList.add('held');move(event);
  });
  stick.addEventListener('pointermove',event=>{if(pointer===event.pointerId){event.preventDefault();move(event);}});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(name,event=>{if(pointer===event.pointerId)stop();});
  stick.addEventListener('contextmenu',event=>event.preventDefault());
  window.addEventListener('blur',stop);
  window.addEventListener('pagehide',stop);
  window.addEventListener('resize',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  interact.onclick=()=>{stop();game.interact();};
  if(sprint)sprint.onclick=()=>{if(game.touchState().canMove)game.touchSprint(!game.touchState().sprint);sync();};
  const actions={map:()=>game.openMap(),bag:()=>$('bagBtn').click(),journal:()=>$('journalBtn').click(),pause:()=>game.pause()};
  controls.querySelectorAll('[data-mobile-action]').forEach(button=>{
    button.onclick=()=>{if(!game.canExplore())return;stop();closePanels();actions[button.dataset.mobileAction]();};
  });
  const panels=[[$('mapToggleBtn'),$('miniMapWrap')],[$('logToggleBtn'),$('logPane')]];
  function closePanels(){panels.forEach(([button,panel])=>{panel.classList.remove('panel-open');button.classList.remove('active');button.setAttribute('aria-expanded','false');});}
  panels.forEach(([button,panel])=>{
    button.setAttribute('aria-controls',panel.id);button.setAttribute('aria-expanded','false');
    button.setAttribute('aria-label',button.id==='mapToggleBtn'?'Sơ đồ nhỏ':'Nhật ký ca trực');
    button.onclick=()=>{
      if(!game.canExplore())return;
      stop();const open=!panel.classList.contains('panel-open');closePanels();
      panel.classList.toggle('panel-open',open);button.classList.toggle('active',open);button.setAttribute('aria-expanded',String(open));
      if(open && panel.id==='logPane')panel.scrollTop=0;
    };
    const close=document.createElement('button');close.type='button';close.className='mobilePanelClose';close.textContent='Đóng';close.onclick=closePanels;
    panel.prepend(close);
  });
  let lastSyncKey='';
  function sync(){
    const touch=mobile.matches,state=game.touchState(),visible=touch&&state.active;
    if(pointer!==null&&!state.canMove)stop();
    const key=JSON.stringify([touch,visible,state.canMove,state.interaction,!!state.sprint,state.stamina>0,state.zoom]);
    if(key===lastSyncKey)return;lastSyncKey=key;
    if(zoom){zoom.textContent=state.zoom>1?'Toàn phòng':'Phóng gần';zoom.setAttribute('aria-pressed',String(state.zoom>1));}
    if(lastTouch!==touch){
      const target=$(touch?'mobilePanelButtons':'explorePanelButtons');
      if(target)panels.forEach(([button])=>target.appendChild(button));
      closePanels();
      if(lastTouch===null&&!touch){
        panels[0][1].classList.add('panel-open');panels[0][0].classList.add('active');panels[0][0].setAttribute('aria-expanded','true');
      }
      lastTouch=touch;
    }
    document.body.classList.toggle('touch-ui',touch);
    document.body.classList.toggle('mobile-exploring',visible);
    controls.classList.toggle('hidden',!visible);
    if(shown&&!visible){stop();closePanels();}
    if(pointer!==null&&!state.canMove)stop();
    shown=visible;
    stick.setAttribute('aria-disabled',String(!state.canMove));
    interact.disabled=!state.canMove||!state.interaction;
    if(sprint){
      sprint.disabled=!state.canMove||state.stamina<=0;
      sprint.setAttribute('aria-pressed',String(!!state.sprint));
      sprint.textContent=state.sprint?'Chạy ×2':'Chạy';
    }
    const label=state.interaction||'Đến gần vật thể để tương tác';
    if(hint.textContent!==label)hint.textContent=label;
    interact.setAttribute('aria-label',state.interaction||'Tương tác');
  }
  mobile.addEventListener('change',()=>{stop();sync();});
  window.MobileControls={sync};sync();
})();
