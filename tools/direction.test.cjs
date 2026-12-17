const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../src/script.js'),'utf8');
const sandbox={window:{dispatchEvent(){}},Event:class{},Image:class{
 constructor(){this.naturalWidth=1024;this.naturalHeight=1024;}
 set src(v){this.onload?.();}
}};
sandbox.window.UIT_TILE_ATLASES={areas:{A:{sprites:Array.from({length:16},()=>({x:0,y:0,w:200,h:80}))}}};
vm.createContext(sandbox);
for(const file of ['map','room_tiles','room_atmosphere'])vm.runInContext(fs.readFileSync(require.resolve('../src/'+file+'.js'),'utf8'),sandbox);
const {TD_MAPS:maps,RoomTiles:tiles,RoomAtmosphere:art}=sandbox.window;

test('all solid furniture outside the stage and elevators has an explicit valid map orientation',()=>{
 for(const [id,m]of Object.entries(maps))for(let y=0;y<m.tiles.length;y++)for(let x=0;x<m.tiles[y].length;x++){
  if(m.tiles[y][x]!==8||(id==='A'&&y<=3)||m.fixtures?.some(f=>x>=f.x&&x<f.x+f.w&&y>=f.y&&y<f.y+f.h))continue;
  assert(m.decor.some(z=>x>=z.x&&x<z.x+z.w&&y>=z.y&&y<z.y+z.h),'Missing layout '+id+' '+x+','+y);
  const spec=tiles.decorAt(m,id,x,y);assert(['north','east','south','west'].includes(spec.facing));
  assert(Number.isInteger(spec.sprite)&&spec.sprite>=0&&spec.sprite<16);
 }
});
test('auditorium seats use one upright model while workstations, partitions, shelves and parking rows face their aisles',()=>{
 assert.equal(tiles.decorAt(maps.A,'A',5,7).atlas,'SEATING');assert.equal(tiles.decorAt(maps.A,'A',5,7).sprite,0);assert.equal(tiles.decorAt(maps.A,'A',5,7).facing,'north');assert.equal(tiles.decorAt(maps.A,'A',5,7).turn,0);
 for(const [x,y,sprite] of [[6,2,0],[6,3,2],[12,2,2],[12,3,0],[2,4,3],[2,7,4]]){
  const d=tiles.decorAt(maps.C,'C',x,y);
  assert.equal(d.atlas,'C');assert.equal(d.sprite,sprite);
 }
 assert.equal(tiles.decorAt(maps.C,'C',2,7).turn,Math.PI);
 assert.equal(tiles.decorAt(maps.C,'C',6,3).facing,'west');
 assert.equal(tiles.decorAt(maps.C,'C',7,3).facing,'east');
 assert.equal(tiles.decorAt(maps.E,'E',12,8).facing,'east');
 assert.equal(tiles.decorAt(maps.E,'E',15,8).facing,'west');
 assert.equal(tiles.decorAt(maps.LIB,'LIB',3,7).facing,'north');
 assert.equal(tiles.decorAt(maps.PARK,'PARK',3,3).turn,Math.PI);
 assert.equal(tiles.decorAt(maps.PARK,'PARK',3,6).turn,0);
 for(const [x,y,want]of [[0,5,'east'],[19,6,'west'],[9,0,'south'],[7,11,'north']])assert.equal(tiles.doorFacing({cols:20,rows:12},x,y),want);
});
test('rotated rectangular sprites stay inside their original solid cell at every quarter turn',()=>{
 for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
  let drawn;
  const c={save(){},restore(){},translate(){},rotate(){},drawImage(...args){drawn=args;}};
  assert(tiles.sprite(c,'A',0,0,0,46,47,angle));
  const [w,h]=drawn.slice(-2),cos=Math.abs(Math.cos(angle)),sin=Math.abs(Math.sin(angle));
  assert(w*cos+h*sin<=46+1e-8);assert(w*sin+h*cos<=47+1e-8);
 }
});
test('gait headings and sideways body sway follow all eight directions without rotating idle artwork',()=>{
 for(const [x,y]of [[0,1],[1,0],[0,-1],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]){
  const p=art.pose(.1,true,false,false,0,{x,y}),len=Math.hypot(x,y);
  assert(Math.abs(-Math.sin(p.heading)-x/len)<1e-8);
  assert(Math.abs(Math.cos(p.heading)-y/len)<1e-8);
  assert(Math.abs(p.leanX*x+p.leanY*y)<1e-8);
  assert.deepEqual(art.pose(1,true,true,true,0,{x,y}),art.pose(99,true,true,true,0,{x,y}));
 }
 assert(Math.abs(art.pose(0,false,false,false,0,{x:0,y:0}).heading)<1e-8);
});
test('map actors use separate 3x3 sprite sheets with mirrored left, alternating steps and stable shadows',()=>{
 const sheets=vm.runInNewContext(source.slice(source.indexOf('const TD_SPRITES ='),source.indexOf('Object.values(TD_SPRITES)'))+';TD_SPRITES');
 const c={window:{RoomAtmosphere:art},TD_SPRITES:sheets,reducedMotion:()=>false,iconImg:src=>({src,naturalWidth:288})};
 vm.createContext(c);vm.runInContext(source.slice(source.indexOf('function tdDrawActor('),source.indexOf('function tdDrawTiu(')),c);
 for(const id of ['PLAYER','WIBU','LINH','TRONG','TOBY','TheEscapedOne']){
  assert.match(sheets[id],/^assets\/images\/topdown\//);
  const png=fs.readFileSync(require.resolve('../'+sheets[id]));
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20),png[25]],[288,288,6]);
  for(const [x,y,row] of [[0,1,0],[1,0,1],[0,-1,2],[-1,0,1],[-1,-1,1],[0,0,0]]){
   for(const [time,moving,reduced,col] of [[.1,true,false,2],[.4,true,false,0],[.1,false,false,1],[.1,true,true,1]]){
    let flip=1,draw,shadow;
    const ctx={save(){},restore(){},beginPath(){},fill(){},translate(){},scale(s){flip=s;},
     ellipse(cx,cy){shadow=[cx,cy,flip];},drawImage(img,sx,sy,w,h){draw=[img.src,sx,sy,w,h,flip];}};
    c.reducedMotion=()=>reduced;
    c.tdDrawActor(ctx,id,10,20,40,{time,moving,facing:{x,y}});
    assert.deepEqual(draw,[sheets[id],col*96,row*96,96,96,x<0?-1:1]);
    assert.deepEqual(shadow,[10,36,1]);
   }
  }
 }
});
test('player facing uses actual diagonal and wall-slide displacement and never animates against a blocked wall',()=>{
 const c={TD:{x:2,y:2,keys:{d:true,w:true}},S:{stamina:100},TD_SPEED:4.4,TD_SPRINT_MULT:1.65,TD_STAMINA_PER_TILE:.3,tdCollides:()=>false,Math};
 vm.createContext(c);vm.runInContext(source.slice(source.indexOf('function tdUpdate('),source.indexOf('function tdInteract()')),c);
 c.tdUpdate({},.05);assert(Math.abs(c.TD.face.x-Math.SQRT1_2)<1e-8);assert(Math.abs(c.TD.face.y+Math.SQRT1_2)<1e-8);
 c.tdCollides=(_m,x)=>x>c.TD.x;c.tdUpdate({},.05);assert.equal(c.TD.face.x,0);assert.equal(c.TD.face.y,-1);
 c.tdCollides=()=>true;c.tdUpdate({},.05);assert(!c.TD.moving);assert(!c.TD.sprinting);
});
test('NPC facing tracks actual path segments and survives stopping and serialization',()=>{
 const Actors=require('../src/world_actors.js'),RPG=require('../src/rpg_core.js'),Saves=require('../src/save_store.js');
 const roomSource=source.slice(source.indexOf('const ROOM_DEF ='),source.indexOf('const ROOM_KEYS'));
 const rooms=vm.runInNewContext(roomSource+';ROOM_DEF'),engine=Actors.create({maps,rooms,rng:()=>.5});
 RPG.init({playerClass:'fighter',rng:()=>.5});
 const s={chapter:1,night:1,gameMinutes:20,playerRoom:'A',monsterRoom:'E',tiuOn:false,invulnUntil:0,npcRoom:{WIBU:'A',LINH:'C',TRONG:'D',TOBY:'B'},
  activeEvents:{},scavenge:{},log:[],talked:{},duelDone:{},scouted:{},traps:{},npcDebuff:{}};
 engine.ensure(s,['WIBU']);const a=s.worldActors.WIBU;Object.assign(a,{x:8.5,y:4.5,idle:0});
 engine.update(s,.05,{ids:['WIBU'],player:{room:'A',x:18.5,y:4.5},npcGoal:()=>({room:'A',x:11.5,y:4.5})});
 assert(a.x>8.5);assert.equal(a.faceX,1);assert.equal(a.faceY,0);
 const facing=[a.faceX,a.faceY];engine.update(s,0,{ids:['WIBU'],player:{room:'A',x:18.5,y:4.5}});assert.deepEqual([a.faceX,a.faceY],facing);
 const data={v:2,savedAt:100,state:JSON.parse(JSON.stringify(s)),rpg:RPG.serialize()};assert(Saves.valid(data));
 const old=JSON.parse(JSON.stringify(data));for(const actor of Object.values(old.state.worldActors)){delete actor.faceX;delete actor.faceY;}assert(Saves.valid(old));
 data.state.worldActors.WIBU.faceX=2;assert(!Saves.valid(data));
});
