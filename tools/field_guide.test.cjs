const {test}=require('node:test');
const assert=require('node:assert/strict');
const Guide=require('../src/field_guide.js');

test('a remote quest highlights its next door on both map directions, then the right local object',()=>{
  const list=[{kind:'exit',to:'B'},{kind:'exit',to:'E'},{kind:'friend'},
    {kind:'npc',meta:{id:'LINH'}},{kind:'npc',meta:{id:'TOBY'}},{kind:'pickup'}];
  const route=['A','E','FIELD'],goal={questId:'TOBY',kind:'friend',route};
  assert.equal(Guide.target(goal,list),list[1]);
  assert(Guide.onRoute(route,'E','A'));
  assert(Guide.onRoute(route,'E','FIELD'));
  assert(!Guide.onRoute(route,'A','FIELD'));
  assert(!Guide.onRoute(route,'A','B'));
  assert.equal(Guide.target({...goal,route:['FIELD']},list),list[2]);
  assert.equal(Guide.target({kind:'npc',questId:'TOBY'},list),list[4]);
  assert.equal(Guide.target({kind:'pickup',questId:'WIBU'},list),list[5]);
  assert(!Guide.target(null,list));
});
test('only an active personal quest can supply a route, independently of the first encounter',()=>{
  const s={playerRoom:'A',firstSight:'armed'},me={quests:{TOBY:{step:0}}};
  const goal={questId:'TOBY',kind:'friend',room:'FIELD'};
  const route=(g=goal)=>Guide.questRoute(s,me,g,(from,to)=>[from,'E',to]);
  assert.deepEqual(route(),[]);
  me.quests.TOBY.accepted=true;
  for(const kind of ['event','pickup','npc'])assert.deepEqual(route({kind,room:'C'}),[]);
  assert.deepEqual(route(),['A','E','FIELD']);
  s.tiuChase={active:true};assert.deepEqual(route(),[]);
  s.firstSight='done';s.tiuChase.active=false;
  assert.deepEqual(route(),['A','E','FIELD']);
  me.bonds={TOBY:true};assert.deepEqual(route(),[]);
});
