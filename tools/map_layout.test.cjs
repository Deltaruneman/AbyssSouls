const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c={window:{}};vm.createContext(c);vm.runInContext(fs.readFileSync(require.resolve('../src/map.js'),'utf8'),c);
const maps=c.window.TD_MAPS,pos=c.window.TD_CAMPUS_POS,source=fs.readFileSync(require.resolve('../src/script.js'),'utf8');
const rooms=vm.runInNewContext(source.slice(source.indexOf('const ROOM_DEF ='),source.indexOf('const ROOM_KEYS'))+';ROOM_DEF');
const Actors=require('../src/world_actors.js'),engine=Actors.create({maps,rooms});
const free=(m,x,y)=>[0,2,4,9,10].includes(m.tiles[y]?.[x]);
const side=(m,e)=>e.x===0?'west':e.x===m.tiles[0].length-1?'east':e.y===0?'north':e.y===m.tiles.length-1?'south':null;
test('campus coordinates rotate the previous schematic clockwise with labels kept upright',()=>{
 const old={CANTEEN:[24,10],D:[70,10],FIELD:[90,32],B:[36,32],C:[68,47],A:[36,66],E:[68,78],LIB:[12,60],PARK:[12,88]};
 for(const [id,[x,y]]of Object.entries(old)){assert.equal(pos[id][0],100-y);assert.equal(pos[id][1],x);assert.equal(rooms[id].x,pos[id][0]);assert.equal(rooms[id].y,pos[id][1]);}
});
test('every portal matches the schematic direction, has a reciprocal gate and is reachable from spawn',()=>{
 const opposite={north:'south',south:'north',east:'west',west:'east'};
 for(const [id,r]of Object.entries(rooms)){
  const m=maps[id];assert.deepEqual(Array.from(m.exits,e=>e.to).sort(),Array.from(r.connects).sort());
  const spawn=m.tiles.flatMap((row,y)=>row.flatMap((v,x)=>v===9?[{x:x+.5,y:y+.5}]:[]))[0];
  assert(spawn,'Missing spawn '+id);
  let gateCount=0;m.tiles.forEach(row=>row.forEach(v=>{if(v===10)gateCount++;}));assert.equal(gateCount,m.exits.length);
  for(const e of m.exits){
   assert.equal(m.tiles[e.y][e.x],10);assert(Number.isInteger(e.x)&&Number.isInteger(e.y));
   const dx=pos[e.to][0]-pos[id][0],dy=pos[e.to][1]-pos[id][1],expected=Math.abs(dx)>Math.abs(dy)?(dx>0?'east':'west'):(dy>0?'south':'north');
   assert.equal(side(m,e),expected,id+' -> '+e.to);
   const back=maps[e.to].exits.find(back=>back.to===id);assert(back);assert.equal(side(maps[e.to],back),opposite[expected]);
   assert(engine.path(id,spawn,{x:e.x+.5,y:e.y+.5}),'Blocked portal '+id+' -> '+e.to);
   assert([[1,0],[-1,0],[0,1],[0,-1]].some(([x,y])=>free(m,e.x+x,e.y+y)&&m.tiles[e.y+y][e.x+x]!==10),'No approach '+id);
  }
 }
});
test('study desks and chairs form matching upright pairs and auditorium seats use one model',()=>{
 for(const y of [4,7])for(const [from,to]of [[3,7],[11,15]])for(let x=from;x<=to;x++){
  assert.equal(maps.D.tiles[y][x],8);assert.equal(maps.D.tiles[y+1][x],8);
  for(const row of [y,y+1]){
   const z=maps.D.decor.find(z=>x>=z.x&&x<z.x+z.w&&row>=z.y&&row<z.y+z.h);
   assert(z.sprites.every(n=>(row===y?[12,13]:[14,15]).includes(n)));assert.equal(z.facing,row===y?'south':'north');
   if(row!==y){assert.equal(z.atlas,'SCHOOL');assert.equal(z.sourceFacing,'north');}
  }
 }
 assert.equal(maps.A.decor.length,1);assert.deepEqual(Array.from(maps.A.decor[0].sprites),[0]);assert.equal(maps.A.decor[0].atlas,'SEATING');assert.equal(maps.A.decor[0].facing,'north');assert.equal(maps.A.decor[0].sourceFacing,'north');
});
test('both elevators occupy solid footprints at the lower center with an open front aisle',()=>{
 const m=maps.E,f=m.fixtures;assert.equal(f.length,2);
 assert.equal(f[0].x+f[1].x+f[1].w,m.tiles[0].length);
 for(const lift of f){assert(lift.y>=m.tiles.length-3);for(let y=lift.y;y<lift.y+lift.h;y++)for(let x=lift.x;x<lift.x+lift.w;x++)assert.equal(m.tiles[y][x],8);for(let x=lift.x;x<lift.x+lift.w;x++)assert(free(m,x,lift.y-1));}
 for(let y=1;y<=2;y++)for(let x=15;x<=17;x++)assert.equal(m.tiles[y][x],0);
});
test('saved player positions inside new furniture or retired gates recover to a walkable spawn',()=>{
 const ctx={window:{RoomTiles:{preload(){}}},S:{},TD:{},getRoomNPCs:()=>[],ROOM_DEF:rooms,TD_RADIUS:.3,Math};
 for(const m of Object.values(maps)){m.rows=m.tiles.length;m.cols=m.tiles[0].length;}
 ctx.tdMap=room=>{const m=maps[room];return m;};
 vm.createContext(ctx);
 for(const [begin,end]of [['function tdIndex(','function tdTile('],['function tdTile(','/* Nếu map thiếu'],['function tdSolidAt(','function tdHash('],['function tdEnterRoom(','function tdSync(']])vm.runInContext(source.slice(source.indexOf(begin),source.indexOf(end)),ctx);
 for(const [room,x,y]of [['E',9.5,9.5],['D',4.5,5.5],['PARK',5.5,11.5]]){
  ctx.tdIndex(maps[room]);Object.assign(ctx.S,{tdRoom:room,tdX:x,tdY:y});
  ctx.tdEnterRoom(room,null,true);assert(!ctx.tdCollides(maps[room],ctx.TD.x,ctx.TD.y));assert(Math.hypot(ctx.TD.x-x,ctx.TD.y-y)>.5);
 }
});

test('all four night sheets use the expected format and furniture references valid cutouts',()=>{
 const {areas}=require('../assets/tiles/uit/manifest.json');
 const runtime={window:{}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../assets/tiles/uit/manifest.js'),'utf8'),runtime);
 for(const id of ['SCHOOL','CAMPUS','MATERIALS','FITTINGS']){
  const a=areas[id],png=fs.readFileSync(require.resolve('../assets/tiles/uit/'+a.file));
  assert.deepEqual(JSON.parse(JSON.stringify(runtime.window.UIT_TILE_ATLASES.areas[id])),a);
  assert.equal(png[25],id==='MATERIALS'?2:6);
  assert.equal(png.readUInt32BE(16),a.width);assert.equal(png.readUInt32BE(20),a.height);
  assert.equal(a.sprites.length,16);
  for(const [i,r] of a.sprites.entries()){
   const col=i%4,row=Math.floor(i/4);
   assert(r.w>0&&r.h>0);
   assert(r.x>=Math.round(col*a.width/4)&&r.x+r.w<=Math.round((col+1)*a.width/4));
   assert(r.y>=Math.round(row*a.height/4)&&r.y+r.h<=Math.round((row+1)*a.height/4));
  }
 }
 for(const [id,m] of Object.entries(maps))for(const z of m.decor){
  const expected=id==='A'?['SEATING']:id==='C'?['C']:['SCHOOL','CAMPUS','FITTINGS'];
  assert(expected.includes(z.atlas));
  assert(z.sprites.length&&z.sprites.every(i=>areas[z.atlas].sprites[i]));
 }
});

test('north-facing chair atlas has genuine alpha and two separate valid crop bounds',()=>{
 const manifest=JSON.parse(fs.readFileSync(require.resolve('../assets/tiles/uit/manifest.json'),'utf8')),a=manifest.areas.SEATING;
 const png=fs.readFileSync(require.resolve('../assets/tiles/uit/'+a.file));assert.equal(png[24],8);assert.equal(png[25],6);
 assert.equal(png.readUInt32BE(16),a.width);assert.equal(png.readUInt32BE(20),a.height);assert.equal(a.columns,2);assert.equal(a.rows,1);assert.equal(a.sprites.length,2);
 a.sprites.forEach((r,i)=>{assert(r.x>=i*a.width/2&&r.x+r.w<=(i+1)*a.width/2);assert(r.y>=0&&r.y+r.h<=a.height);assert(r.w>0&&r.h>0);});
});
