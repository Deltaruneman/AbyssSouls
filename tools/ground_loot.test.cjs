const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const Assets=require('../src/game_assets.js'),RPG=require('../src/rpg_core.js');
test('every crafting material has a native 32x32 RGBA pixel sprite and inventory path',()=>{
  const manifest=require('../assets/images/components/manifest.json');
  assert.deepEqual(manifest.assets.map(a=>a.id).sort(),Object.keys(RPG.COMPONENTS).sort());
  for(const entry of manifest.assets){
    assert.equal(Assets.path('component',entry.id),entry.path);
    const bytes=fs.readFileSync(path.join(__dirname,'..',entry.path));
    assert.equal(bytes.readUInt32BE(16),32);assert.equal(bytes.readUInt32BE(20),32);assert.equal(bytes[25],6);
    assert(entry.prompt&&entry.generationFile);
  }
});
test('a stale room UI snapshot cannot render or interact with a departed NPC',()=>{
  const source=fs.readFileSync(require.resolve('../src/script.js'),'utf8');
  const context={S:{playerRoom:'A',npcRoom:{WIBU:'B'},worldActors:{WIBU:{room:'B',x:2.5,y:4.5}},activeEvents:{},guardians:{},scavenge:{}},
    ROOM_DEF:{A:{connects:[]}},TD:{npcMetas:[{id:'WIBU',name:'Wibu'}]},NPC_WORLD:{ensure:()=>({battles:[],tasks:{}})},RPG:{player:()=>({})}};
  vm.createContext(context);
  vm.runInContext(source.slice(source.indexOf('function tdInteractables('),source.indexOf('function tdNearest(')),context);
  assert.equal(context.tdInteractables({_ix:{exitList:[]}}).length,0);
});
