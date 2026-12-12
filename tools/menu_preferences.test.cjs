const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../src/script.js'),'utf8');
function preferences(stored){
  const data=new Map(Object.entries(stored||{}));
  const context=vm.createContext({localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},window:{}});
  const start=source.indexOf('let _storedVol = 80;'),end=source.indexOf('function reducedMotion()');
  vm.runInContext(source.slice(start,end)+'\nthis.prefs=SETTINGS;this.save=savePreferences;',context);
  return {context,data};
}
test('old and malformed preferences retain safe combat defaults and existing settings',()=>{
  for(const stored of [undefined,'{bad',JSON.stringify({battleAuto:'true',battleFast:1})]){
    const {context}=preferences(stored?{tiu_preferences:stored}:{});
    assert.equal(context.prefs.battleAuto,false);assert.equal(context.prefs.battleFast,false);
  }
  const {context}=preferences({tiu_preferences:JSON.stringify({shake:false,instantText:true})});
  assert.equal(context.prefs.shake,false);assert.equal(context.prefs.instantText,true);
  assert.equal(context.prefs.battleAuto,false);assert.equal(context.prefs.battleFast,false);
});
test('combat preferences persist independently through a fresh settings load',()=>{
  const {context,data}=preferences();
  context.prefs.battleAuto=true;context.prefs.battleFast=false;context.prefs.flash=false;context.save();
  let reloaded=preferences(Object.fromEntries(data)).context;
  assert.equal(reloaded.prefs.battleAuto,true);assert.equal(reloaded.prefs.battleFast,false);assert.equal(reloaded.prefs.flash,false);
  reloaded.prefs.battleAuto=false;reloaded.prefs.battleFast=true;reloaded.save();
  // Saving an updated set must not depend on a campaign or combat being active.
  assert.equal(JSON.parse(vm.runInContext("localStorage.getItem('tiu_preferences')",reloaded)).battleFast,true);
});
test('blocked preference storage does not prevent gameplay',()=>{
  const context=vm.createContext({localStorage:{getItem(){throw Error('blocked');},setItem(){throw Error('quota');}},window:{}});
  const start=source.indexOf('let _storedVol = 80;'),end=source.indexOf('function reducedMotion()');
  assert.doesNotThrow(()=>vm.runInContext(source.slice(start,end)+'\nsavePreferences();',context));
});
