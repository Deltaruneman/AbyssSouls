const {test}=require('node:test');
const assert=require('node:assert/strict');
const Guide=require('../src/field_guide.js');

test('a remote quest highlights its next door on both map directions, then the right local object',()=>{
  const list=[{kind:'exit',to:'B'},{kind:'exit',to:'E'},{kind:'friend'},
    {kind:'npc',meta:{id:'LINH'}},{kind:'npc',meta:{id:'TOBY'}},{kind:'pickup'}];
  const route=['A','E','FIELD'],goal={npc:'TOBY',kind:'friend',route};
  assert.equal(Guide.target(goal,list),list[1]);
  assert(Guide.onRoute(route,'E','A'));
  assert(Guide.onRoute(route,'E','FIELD'));
  assert(!Guide.onRoute(route,'A','FIELD'));
  assert(!Guide.onRoute(route,'A','B'));
  assert.equal(Guide.target({...goal,route:['FIELD']},list),list[2]);
  assert.equal(Guide.target({kind:'npc',npc:'TOBY'},list),list[4]);
  assert.equal(Guide.target({kind:'pickup',npc:'WIBU'},list),list[5]);
  assert(!Guide.target(null,list));
});
test('escape routes avoid a hunter in the aisle, unreachable doors and immediate backtracking',()=>{
  const m={exits:[{x:0,y:1,to:'A'},{x:4,y:1,to:'B'},{x:2,y:0,to:'D'}]};
  const player={x:2.5,y:1.5};
  const s={playerRoom:'C',prevRoom:'B',tiuChase:{rooms:0},worldActors:{TIU:{room:'C',x:1.5,y:1.5}}};
  const path=(_,from,to)=>to.y<1?null:[{x:(to.x+from.x)/2,y:1.5},to];
  const choose=(safe=()=>false)=>Guide.escapeDoor(s,m,player,path,safe);
  assert.equal(choose(),'B');
  s.worldActors.TIU.room='E';
  assert.equal(choose(room=>room==='B'),'B');
  s.tiuChase.rooms=1;
  assert.equal(choose(),'A');
  assert.equal(Guide.escapeDoor(s,m,player,()=>null,()=>false),null);
});
