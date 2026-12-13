const assert=require('node:assert/strict');
module.exports=async function({evaluate,key,waitFor,screenshot,send,sleep}){
  const original=await evaluate('RPG.serialize()');
  await evaluate(`(()=>{const p=RPG.player();p.hp=p.maxHp-30;p.items={bimbim:2,antidote:1};p.pieces=['manaTransfer'];p.laPeace=1;p.components.pin=2;})()`);
  await key('b','KeyB');await waitFor(`!!document.querySelector('.bagLayout')`);
  await waitFor(`Array.from(document.querySelectorAll('.bagItemIcon img')).every(i=>i.complete&&i.naturalWidth===16&&i.naturalHeight===16&&i.parentElement.classList.contains('asset-ready'))`);
  assert(await evaluate(`document.querySelectorAll('.bagItemIcon img').length===2`),'Consumables do not use pixel assets');
  assert(await evaluate(`document.querySelector('#vnSkipBtn').textContent.trim()==='TUA'`),'Dialogue skip label');
  assert(await evaluate(`document.querySelectorAll('.bagSection').length>=4 && document.querySelector('.bagPeace').textContent.includes('Mana Transfer')`));
  for(const [name,width,height] of [['desktop',1440,900],['portrait',390,844],['small',320,568],['landscape',844,390],['short',1366,640]]){
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000});await sleep(100);
    assert(await evaluate(`(()=>{const box=document.querySelector('#mgBox'),body=document.querySelector('#mgBody'),footer=document.querySelector('#mgFooter'),r=box.getBoundingClientRect(),f=footer.getBoundingClientRect(),b=footer.querySelector('button'),br=b.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1&&r.left>=0&&r.right<=innerWidth+1&&body.scrollWidth<=body.clientWidth+1&&f.bottom<=innerHeight&&b.contains(document.elementFromPoint(br.left+br.width/2,br.top+br.height/2));})()`),'Bag clips content or footer at '+name);
    await screenshot('menu-bag-'+name);
  }
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  const hp=await evaluate('RPG.player().hp');
  await evaluate(`document.querySelector('[data-use="bimbim"]').click()`);await waitFor('TiuGame.canExplore()');
  assert(await evaluate(`RPG.player().items.bimbim===1 && RPG.player().hp>${hp}`),'Bag use did not heal/consume one item');
  await evaluate(`RPG.player().items=Object.fromEntries(Object.keys(RPG.ITEMS).map(k=>[k,3]))`);
  await key('b','KeyB');await waitFor(`!!document.querySelector('.bagLayout')`);await screenshot('menu-bag-full');
  assert(await evaluate(`document.querySelector('#mgBody').scrollHeight>document.querySelector('#mgBody').clientHeight`),'Large inventory should scroll');
  await key('Escape');await evaluate('RPG.player().items={}');await key('b','KeyB');
  assert(await evaluate(`!!document.querySelector('.bagEmpty') && !document.querySelector('[data-use]')`),'Empty bag has stale actions');
  await screenshot('menu-bag-empty');await key('Escape');
  await evaluate(`RPG.load(${JSON.stringify(original)})`);
  await key('b','KeyB');await key('Escape');await waitFor('TiuGame.canExplore()');
  console.log('PASS: bag sections, use/quantity/HP, full and empty inventory, five viewport sizes, scrolling and reachable footer, concise dialogue skip.');
};
