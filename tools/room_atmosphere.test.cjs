const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx={window:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync(require.resolve('../src/room_atmosphere.js'),'utf8'),ctx);
const art=ctx.window.RoomAtmosphere;
test('personal light stops at furniture and walls while the map stays unchanged',()=>{
 const m={tiles:Array.from({length:12},()=>Array(20).fill(0))};m.tiles[6][7]=8;m.tiles[4][6]=1;
 const original=JSON.stringify(m),rays=art.visibility(m,6.5,6.5);
 assert(rays[0][0]<7.2,'Light passed through furniture');
 assert(rays[60][1]>4.7,'Light passed through a wall');
 assert(rays[40][0]<3,'Unobstructed light was clipped');
 assert.equal(JSON.stringify(m),original);
});
test('actor poses distinguish walking and sprinting and remain still with reduced motion',()=>{
 const walk=art.pose(.1,true,false,false),sprint=art.pose(.1,true,true,false);
 assert.notEqual(walk.step,sprint.step);assert(Math.abs(walk.step)<=.13);
 assert.deepEqual(art.pose(1,true,true,true,2),art.pose(50,true,true,true,2));
 assert.deepEqual(art.pose(1,false,false,true,2),art.pose(50,false,false,true,2));
 const idle=art.pose(.6,false,false,false);assert.equal(idle.step,0);assert(Math.abs(idle.bob)<=.012);
});
test('danger follows distance, persists across exits and clears after escape',()=>{
 const s={tiuOn:true,playerRoom:'A',worldActors:{TIU:{room:'A',x:3,y:2}}};
 assert.equal(art.danger(s,3,2),1);
 assert(art.danger(s,5,2)>art.danger(s,9,2));
 s.playerRoom='B';assert.equal(art.danger(s,3,2),0);
 s.tiuChase={active:true};assert(art.danger(s,3,2)>0);
 s.escapedRooftop=true;assert.equal(art.danger(s,3,2),0);
});
test('visibility remains finite at map edges and inside tight passages',()=>{
 const m={tiles:[[1,1,1],[1,0,1],[1,1,1]]};
 const rays=art.visibility(m,1.5,1.5);
 assert.equal(rays.length,80);
 for(const point of rays){assert(point.every(Number.isFinite));assert(Math.hypot(point[0]-1.5,point[1]-1.5)<.9);}
});
