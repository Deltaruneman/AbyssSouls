const assert=require('node:assert/strict'),{test}=require('node:test');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../src/script.js'),'utf8');

test('touch and keyboard movement share collision checks and normalize diagonal speed',()=>{
  const TD={x:0,y:0,keys:{},touch:{x:1,y:1}},ctx={TD,S:{stamina:100},TD_SPEED:4.4,TD_SPRINT_MULT:1.65,TD_STAMINA_PER_TILE:.6,tdCollides:()=>false,Math};
  vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('function tdUpdate('),source.indexOf('function tdInteract()')),ctx);
  ctx.tdUpdate({},1);assert(Math.abs(Math.hypot(TD.x,TD.y)-4.4)<1e-9);
  TD.x=TD.y=0;TD.touch={x:.5,y:0};ctx.tdUpdate({},1);assert.equal(TD.x,2.2);
  TD.x=TD.y=0;TD.touch={x:1,y:0};TD.keys.d=true;ctx.tdUpdate({},1);assert.equal(TD.x,4.4,'Mixed inputs must not double speed');
  ctx.tdCollides=()=>true;ctx.tdUpdate({},1);assert.equal(TD.x,4.4,'Touch bypassed a wall');
  TD.touch={x:0,y:0};TD.keys={w:true};ctx.tdCollides=()=>false;ctx.tdUpdate({},1);assert.equal(TD.y,-4.4,'Keyboard movement changed');
});

function fixture(){
  const nodes=new Map(),windowEvents={},documentEvents={};let state={active:true,canMove:true,interaction:'NPC'},lastMove=[0,0];
  function element(id=''){
    const classes=new Set(),events={},attrs=new Map(),captures=new Set();
    return {id,style:{},events,textContent:'',classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c),toggle(c,on){if(on)classes.add(c);else classes.delete(c);}},
      addEventListener:(name,fn)=>events[name]=fn,setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k),
      setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id),
      getBoundingClientRect:()=>({left:0,top:0,width:116,height:116}),appendChild(){},prepend(){},querySelectorAll:()=>[]};
  }
  for(const id of ['mobileControls','mobileStick','mobileStickKnob','mobileInteract','mobileInteractHint','mobileSprint','mobileZoomBtn','mobilePanelButtons','mapToggleBtn','miniMapWrap','logToggleBtn','logPane'])nodes.set(id,element(id));
  const game={touchSprint:on=>state={...state,sprint:!!on},toggleRoomZoom:()=>{state={...state,zoom:state.zoom>1?1:1.6};},touchMove:(x,y)=>lastMove=[x,y],touchState:()=>state,canExplore:()=>state.active};
  const root={TiuGame:game,matchMedia:()=>({matches:true,addEventListener(){}}),addEventListener:(name,fn)=>windowEvents[name]=fn};
  const doc={hidden:false,body:element(),getElementById:id=>nodes.get(id),createElement:()=>element(),addEventListener:(name,fn)=>documentEvents[name]=fn};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/mobile_controls.js'),'utf8'),{window:root,document:doc,Math});
  const stick=nodes.get('mobileStick'),dispatch=(name,id=1,x=110,y=58)=>stick.events[name]({pointerId:id,button:0,clientX:x,clientY:y,preventDefault(){}});
  return {root,doc,nodes,game,dispatch,windowEvents,documentEvents,get move(){return lastMove;},setState:s=>state={...state,...s}};
}

test('joystick stops on release/cancel/lost capture, ignores a second finger, and applies a dead zone',()=>{
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    const h=fixture();h.dispatch('pointerdown',1,58,58);assert.deepEqual(h.move,[0,0]);
    h.dispatch('pointermove');assert(h.move[0]>.9);
    h.dispatch('pointerdown',2,0,58);assert(h.move[0]>.9,'Second finger replaced the active stick');
    h.dispatch(event);assert.deepEqual(h.move,[0,0]);assert(!h.nodes.get('mobileStick').classList.contains('held'));
  }
});

test('joystick releases on menus, blur, resize and leaving the app; blocked states cannot move',()=>{
  for(const event of ['blur','resize','pagehide']){
    const h=fixture();h.dispatch('pointerdown');h.windowEvents[event]();assert.deepEqual(h.move,[0,0]);
  }
  const h=fixture();h.dispatch('pointerdown');h.doc.hidden=true;h.documentEvents.visibilitychange();assert.deepEqual(h.move,[0,0]);
  h.dispatch('pointerdown');h.setState({active:false,canMove:false});h.root.MobileControls.sync();
  assert.deepEqual(h.move,[0,0]);assert(h.nodes.get('mobileControls').classList.contains('hidden'));
  h.dispatch('pointerdown');assert.deepEqual(h.move,[0,0]);
});

test('run and zoom feedback updates immediately without waiting for a UI frame',()=>{
 const h=fixture(),run=h.nodes.get('mobileSprint'),zoom=h.nodes.get('mobileZoomBtn');
 run.onclick();assert.equal(run.getAttribute('aria-pressed'),'true');
 h.dispatch('pointerdown');h.dispatch('pointercancel');
 assert.equal(run.getAttribute('aria-pressed'),'false');assert.equal(run.textContent,'Chạy');
 zoom.onclick();assert.equal(zoom.getAttribute('aria-pressed'),'true');assert.equal(zoom.textContent,'Toàn phòng');
 zoom.onclick();assert.equal(zoom.getAttribute('aria-pressed'),'false');
});
