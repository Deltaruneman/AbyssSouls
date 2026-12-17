const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Assets=require('../src/game_assets.js'),RPG=require('../src/rpg_core.js');
const manifest=require('../assets/images/pixel/manifest.json');
test('all classes and consumables resolve to real native 16x16 RGBA assets',()=>{
  const keys=[...RPG.CLASS_IDS.map(id=>['class',id]),...Object.keys(RPG.ITEMS).map(id=>['item',id])];
  assert.equal(keys.length,16);assert.equal(manifest.assets.length,16);
  for(const [kind,id]of keys){
    const file=Assets.path(kind,id),entry=manifest.assets.find(a=>a.kind===kind&&a.id===id);
    assert.equal(entry.path,file);assert(entry.prompt);assert(entry.palette.length<=6);
    const data=fs.readFileSync(path.join(__dirname,'..',file));
    assert.equal(data.readUInt32BE(16),16,id);assert.equal(data.readUInt32BE(20),16,id);assert.equal(data[25],6,id+' must have alpha');
  }
  const atlas=fs.readFileSync(path.join(__dirname,'../assets/images/pixel/atlas.png'));
  assert.equal(atlas.readUInt32BE(16),64);assert.equal(atlas.readUInt32BE(20),64);
});
test('each Summoner unit has a separate transparent 64px base and Void portrait',()=>{
  const summons=require('../assets/images/pixel/summons/manifest.json');
  assert.deepEqual(summons.sprites,Assets.ids.summon);
  for(const kind of ['sword','guard','swordsman']){
    const [base,upgraded]=[kind,'void-'+kind].map(id=>{
      const file=Assets.path('summon',id);
      const data=fs.readFileSync(path.join(__dirname,'..',file));
      assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20),data[25]],[64,64,6],id);
      return data;
    });
    assert(!base.equals(upgraded),kind);
  }
  assert.equal(Assets.path('summon','../missing'),null);
});
test('asset renderer rejects unknown paths and keeps escaped fallback and empty alt text',()=>{
  assert.equal(Assets.path('__proto__','fighter'),null);assert.equal(Assets.path('item','../missing'),null);
  assert.equal(Assets.html('item','missing','<label>'),'&lt;label&gt;');
  const html=Assets.html('class','mage','<fallback>','hero');
  assert(html.includes('alt=""'));assert(html.includes('width="16" height="16"'));assert(html.includes('&lt;fallback&gt;'));
  assert(html.includes("classList.remove('asset-ready')"));assert(html.includes('hero'));
});
