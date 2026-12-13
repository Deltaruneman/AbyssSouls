const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../src/script.js'),'utf8');
test('map painting skips identical state and refreshes event, scouting, safety and rebuilt nodes',()=>{
 let safe=false;const nodes={'mini-node-A':{},'modal-node-A':{},miniMapLocation:{}},fighters={A:{alive:true,inParty:false}},calls=[];
 const ctx={S:{playerRoom:'A',activeEvents:{},scouted:{},npcRoom:{A:'B'}},
  RPG:{NPC_ROSTER:[{id:'A'}],get:id=>fighters[id]},isRoomSafe:()=>safe,RENDER_METRICS:{mapPaints:0},
  $:id=>nodes[id],document:{querySelectorAll:()=>[]},ROOM_DEF:{A:{name:'A'}},refreshMapInto:prefix=>calls.push(prefix)};
 vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf("let lastMapKey="),source.indexOf('/* ============== HUD')),ctx);
 ctx.refreshMap();ctx.refreshMap();assert.equal(calls.length,2);
 ctx.S.activeEvents.B={deadline:20};ctx.refreshMap();assert.equal(calls.length,4);
 ctx.S.activeEvents.B.deadline=19;ctx.refreshMap();assert.equal(calls.length,4,'Changing a timer rebuilt unchanged badges');
 ctx.S.scouted.A=true;ctx.refreshMap();assert.equal(calls.length,6);
 safe=true;ctx.refreshMap();assert.equal(calls.length,8);
 nodes['mini-node-A']={};ctx.refreshMap();assert.equal(calls.length,10);
 delete ctx.S.activeEvents.B;ctx.refreshMap();assert.equal(calls.length,12);
});
test('camera zoom keeps the player in view and clamps at room edges',()=>{
 const ctx={Math};vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('function tdViewport('),source.indexOf('function tdDraw(m,')),ctx);
 const m={cols:20,rows:12},fit=ctx.tdViewport(m,390,700,10,6),zoom=ctx.tdViewport(m,390,700,10,6,1.6);
 assert(zoom.tp>fit.tp);assert(zoom.ox<=0);assert(zoom.ox+20*zoom.tp>=390);
 assert.equal(ctx.tdViewport(m,390,700,1,6,1.6).ox,0);
 const right=ctx.tdViewport(m,390,700,19,6,1.6);
 assert(Math.abs(right.ox+20*right.tp-390)<1);
 for(const [x,y]of [[1,1],[19,11],[10,6]]){
  const p=ctx.tdViewport(m,844,291,x,y,1.6);
  assert(x*p.tp+p.ox>=0&&x*p.tp+p.ox<=844);
  assert(y*p.tp+p.oy>=0&&y*p.tp+p.oy<=291);
 }
});
test('hidden pages skip room work and the room renderer does not schedule another frame',()=>{
 const ctx={TD:{ctx:{},lastTs:0},document:{hidden:true}};
 vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('function tdLoop(ts)'),source.indexOf("document.addEventListener('keydown', (e)=>{",source.indexOf('function tdLoop(ts)'))),ctx);
 assert.doesNotThrow(()=>ctx.tdLoop(1000));assert.equal(ctx.TD.lastTs,1000);
});
