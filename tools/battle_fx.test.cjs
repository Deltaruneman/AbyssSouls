const assert=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(require.resolve('../src/script.js'),'utf8');
const metadata=require('../assets/vfx/Cooked_FX_FREE_Flat_Night/Cooked_FX_FREE/Flat_Night/anims.json');
function harness(missing){
 let now=0,next=0,reduced=false,flash=true,bt;
 const frames=new Map(),nodes=[];
 function element(){
  const props={},classes=new Set();
  const n={style:{setProperty:(k,v)=>props[k]=v},props,dataset:{},children:[],isConnected:true,className:'',classList:{add:c=>classes.add(c),toggle(c,v){if(v)classes.add(c);else classes.delete(c);}},
   setAttribute(){},appendChild(c){this.children.push(c);c.isConnected=true;},remove(){this.isConnected=false;},getBoundingClientRect:()=>({left:0,top:0,width:900,height:600}),querySelector:()=>null};
  nodes.push(n);return n;
 }
 const field=element();
 function card(left,top){const n=element(),art=element();art.getBoundingClientRect=()=>({left,top,width:160,height:110});n.querySelector=()=>art;return n;}
 bt={closed:false,fast:false,sprites:{a:card(40,300),e:card(520,90)}};
 class Image{set src(v){this._src=v;if(v===missing)this.onerror();else this.onload();}get src(){return this._src;}}
 const root={requestAnimationFrame:fn=>{frames.set(++next,fn);return next;},cancelAnimationFrame:id=>frames.delete(id)};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/battle_fx.js'),'utf8'),{window:root,document:{createElement:element},Image,performance:{now:()=>now},Math,Map,Set});
 const fx=root.BattleFX;
 fx.init({root:'assets/',catalog:metadata,getBattle:()=>bt,getField:()=>field,reducedMotion:()=>reduced,flash:()=>flash});fx.preload();
 return {fx,bt,nodes,frames,setReduced:v=>reduced=v,setFlash:v=>flash=v,advance(ms){now+=ms;const pending=Array.from(frames);frames.clear();pending.forEach(([,fn])=>fn(now));}};
}
test('FX metadata matches the real frame count and PNG dimensions of every used animation',()=>{
 const start=source.indexOf('const BATTLE_VFX={'),end=source.indexOf('let BATTLE_VFX_PRELOADED',start),ctx={};
 vm.runInNewContext(source.slice(start,end)+'this.catalog=BATTLE_VFX;',ctx);
 for(const [key,value]of Object.entries(ctx.catalog)){
  assert.equal(value.frames,metadata[key].frames,key);assert.equal(value.fps,metadata[key].fps,key);
  const b=fs.readFileSync(path.join(__dirname,'../assets/vfx/Cooked_FX_FREE_Flat_Night/Cooked_FX_FREE/Flat_Night/PNG_1x',key+'.png'));
  assert.equal(b.readUInt32BE(16),metadata[key].cell*value.frames,key+' sheet width');assert.equal(b.readUInt32BE(20),metadata[key].cell,key+' sheet height');
 }
});
test('each class sheet covers the four skills, Ultimate and seal in the correct order',()=>{
 const h=harness(),RPG=require('../src/rpg_core.js');
 for(const cls of Object.values(RPG.CLASSES)){
  const file='assets/vfx/classes/'+cls.id+'.png';
  const b=fs.readFileSync(path.join(__dirname,'..',file));
  assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20),b[25]],[192,128,6],file+' must be a 3x2 RGBA sheet');
  for(const [index,def] of [...cls.skills,cls.ultimate].entries()){
   h.fx.clear();
   h.fx.cast({type:'cast',src:'a',skill:def.id,ultimate:def===cls.ultimate});
   h.advance(180);
   const active=h.nodes.filter(n=>n.isConnected);
   const seal=active.find(n=>n.dataset.fx==='seal-'+cls.id);
   const effect=active.find(n=>n.dataset.fx==='skill-'+def.id);
   assert.equal(seal.style.backgroundPosition,'100% 100%');
   assert.equal(effect.style.backgroundImage,'url("'+file+'")');
   assert.equal(effect.style.backgroundPosition,(index%3*50)+'% '+(index>=3?100:0)+'%',def.id);
   assert.equal(h.frames.size,1);
  }
 }
 h.advance(1100);assert.equal(h.fx.stats().active,0);
});
test('missing sheets fall back, failed casts and periodic damage never replay a finisher',()=>{
 const h=harness('assets/vfx/classes/mage.png');
 h.fx.cast({type:'cast',src:'a',skill:'fireball'});
 assert(h.nodes.some(n=>n.dataset.fx==='nature/fire_side'));
 assert(!h.fx.impact({src:'a',dst:'e',skill:'fireball',element:'fire'}));
 h.fx.cast({type:'cast',src:'a',skill:'perfectKill',ultimate:true,failed:true});
 assert(!h.nodes.some(n=>n.dataset.fx==='skill-perfectKill'));
 assert(!h.fx.impact({src:'a',dst:'e',skill:'bitterMedicine',dot:true,element:'poison'}));
});
test('reduced motion displays a complete ice wall without a moving mask',()=>{
 const h=harness();
 h.setReduced(true);
 assert(h.fx.impact({src:'a',dst:'e',skill:'iceWall',element:'ice'}));
 h.advance(50);
 const ice=h.nodes.find(n=>n.dataset.fx==='skill-iceWall');
 assert.equal(ice.style.transform,'none');assert.equal(ice.style.clipPath,'none');
 h.advance(200);assert(!ice.isConnected);
});
test('The TIU uses its portrait without a glyph showing through transparent pixels',()=>{
 const start=source.indexOf('function unitLook('),end=source.indexOf('/* ---- Cấp độ',start),ctx={TIU_IMAGE:'assets/images/TIU.png'};
 vm.createContext(ctx);vm.runInContext(source.slice(start,end),ctx);
 const look=ctx.unitLook({isSummon:false,f:{tiu:true}});assert.equal(look.glyph,'');assert.equal(look.meta.icon,'assets/images/TIU.png');
});
test('FX share one clock, bound the number of nodes and protect impact callbacks from particle eviction',()=>{
 const h=harness();let impacts=0;
 h.fx.cast({type:'cast',src:'a',skill:'fireball',element:'fire'},{targets:['e']});
 assert(h.fx.travel({src:'a',dst:'e',element:'fire'},()=>{impacts++;h.fx.play('e','magic/fire_hit_side');}));
 for(let i=0;i<50;i++)h.fx.accent('e','impact','#ff9957');
 assert.equal(h.fx.stats().active,24);assert.equal(h.frames.size,1);
 h.advance(300);assert.equal(impacts,1);assert.equal(h.frames.size,1,'A callback spawned a second animation clock');
 h.advance(1500);assert.equal(impacts,1);assert.equal(h.fx.stats().active,0);assert.equal(h.frames.size,0);
});
test('clearing FX cancels stale callbacks and reduced motion skips travel without losing an in-flight impact',()=>{
 const h=harness();let impacts=0;
 h.fx.travel({src:'a',dst:'e',element:'ice'},()=>impacts++);h.fx.clear();h.advance(1000);
 assert.equal(impacts,0);assert.equal(h.frames.size,0);
 h.setReduced(true);assert.equal(h.fx.travel({src:'a',dst:'e',element:'fire'},()=>impacts++),false);
 h.fx.play('e','status/burn');h.advance(70);const n=h.nodes.find(n=>n.dataset.fx==='status/burn');const frame=n.style.backgroundPosition;
 h.advance(70);assert.equal(n.style.backgroundPosition,frame,'Reduced motion advanced sprite frames');
 h.advance(200);assert.equal(h.fx.stats().active,0);
 h.setReduced(false);h.fx.travel({src:'a',dst:'e',element:'thunder'},()=>impacts++);h.setReduced(true);h.advance(16);
 assert.equal(impacts,1);assert.equal(h.fx.stats().active,0);
});
test('casts use distinct element palettes and flash-disabled accents use quiet static outlines',()=>{
 const h=harness(),colors=[];h.setFlash(false);
 for(const skill of ['fireball','iceWall','thunder','poison','summonSword','blessing','guard']){
  h.fx.cast({type:'cast',src:'a',skill},{targets:['e']});
  colors.push(h.nodes.filter(n=>n.className.startsWith('pkFxAccent')).at(-1).props['--fx-color']);
 }
 assert.equal(new Set(colors).size,7);h.advance(50);
 assert(h.nodes.filter(n=>n.className.startsWith('pkFxAccent')).every(n=>n.style.transform==='none'));
 h.fx.clear();assert.equal(h.frames.size,0);
});
