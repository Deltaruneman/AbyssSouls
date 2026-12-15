const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const RPG=require('../src/rpg_core.js'),Assets=require('../src/quest_assets.js');
test('each optional encounter has one mini-boss with its existing reward and no minions',()=>{
  for(const kind of Object.keys(RPG.MOB_KINDS))for(const level of [1,5,10]){
    const group=RPG.makeMobGroup(kind,level);
    assert.equal(group.length,1);assert.equal(group[0].minion,false);
    assert.equal(group[0].mobKind,kind);assert(group[0].rewardDrl>0);
    assert.deepEqual(group[0].drops,RPG.MOB_KINDS[kind].drops);
  }
});
test('fog and dog occupy separate accessible floor tiles in every area',()=>{
  const ctx={window:{}};vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(require.resolve('../src/map.js'),'utf8'),ctx);
  const source=fs.readFileSync(require.resolve('../src/script.js'),'utf8');
  const index=vm.runInNewContext(source.slice(source.indexOf('function tdIndex('),source.indexOf('function tdTile('))+';tdIndex');
  for(const [id,m]of Object.entries(ctx.window.TD_MAPS)){
    index(m);
    const start=m._ix.spawn,queue=[start],seen=new Set([start.join(',')]);
    for(let i=0;i<queue.length;i++)for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){
      const [x,y]=queue[i],p=[x+dx,y+dy];
      if(!seen.has(p.join(','))&&[0,2,4,9].includes(m.tiles[p[1]]?.[p[0]])){seen.add(p.join(','));queue.push(p);}
    }
    const gate=Assets.spot(m),friend=Assets.spot(m,5);
    for(const p of [gate,friend]){assert.equal(m.tiles[p[1]][p[0]],0,id);assert(seen.has(p.join(',')),id);}
    assert(Math.hypot(gate[0]-friend[0],gate[1]-friend[1])>=3,id);
    assert.strictEqual(Assets.spot(m),gate);
  }
});
test('seven production pixel sprites have native dimensions and RGBA transparency',()=>{
  const manifest=require('../assets/images/quests/manifest.json');
  assert.equal(manifest.assets.length,7);assert.equal(manifest.palette.length,32);
  for(const asset of manifest.assets){
    const b=fs.readFileSync(require('node:path').join(__dirname,'..',asset.path));
    assert.equal(b.readUInt32BE(16),asset.width);assert.equal(b.readUInt32BE(20),asset.height);
    assert.equal(b[25],6);assert(asset.prompt&&asset.generationFile);
    assert.equal(Assets.image(asset.id),asset.path);
  }
});
