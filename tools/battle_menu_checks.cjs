const assert=require('node:assert/strict');
module.exports=async function({evaluate,key,waitFor,screenshot,send,sleep}){
 const main=`document.querySelector('#pkMenu').dataset.mode==='main' && !!document.querySelector('#pkMenu button')`;
 await waitFor(main);
 await evaluate(`RPGCombat.setRng(()=>.99)`); // Keep the assassin's random execute out of the long-lived UI fixture.
 await require('./battle_fx_browser_checks.cjs')({evaluate,waitFor,screenshot,send,sleep});
 assert(await evaluate(`document.querySelector('.duelCard.player .dcSide').textContent==='BẠN' && !!document.querySelector('.duelCard.enemy .dcAffinity').textContent && !document.querySelector('.dcIntent,.intentMove,.intentPrefix') && !document.querySelector('#pkEnemyInfo,#pkAllyInfo,#playerBattlePoster,.pkExpFill')`));
 assert(await evaluate(`!document.querySelector('#pkMenu .pkDetail') && !!document.querySelector('#pkMenu svg')`));
 const start=await evaluate('testBattle.round');
 await evaluate(`document.querySelector('#pkAuto').click();document.querySelector('#pkAuto').click()`);await sleep(800);
 assert.equal(await evaluate('testBattle.round'),start,'Cancelled Auto submitted a command');
 await evaluate(`document.querySelector('#pkAuto').click();document.querySelector('#pkMenu .fgoAtk').click()`);await sleep(800);
 assert(await evaluate(`document.querySelector('#pkAuto').getAttribute('aria-pressed')==='false' && document.querySelector('#pkMenu').dataset.mode==='fight' && !testBattle.playerUnit.action`),'Manual command failed to reclaim control');
 const hover=async selector=>{
  const pos=await evaluate(`(()=>{const b=document.querySelector('${selector}');b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();return {x:r.left+25,y:r.top+r.height/2};})()`);
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...pos});
  await waitFor(`document.querySelector('${selector}').getAttribute('aria-describedby')==='pkPreview'&&!document.getElementById('pkPreview').hidden`);
 };
 const height=await evaluate("document.querySelector('#pkMenu').offsetHeight");
 await hover('#pkMenu .buster');
 assert(await evaluate(`!!document.querySelector('#pkPreview .damage')&&document.querySelector('#pkPreview').getBoundingClientRect().bottom<document.querySelector('#pkBottom').getBoundingClientRect().top`));
 await key('ArrowDown');
 assert(await evaluate("document.querySelector('#pkMenu .kb').getAttribute('aria-describedby')==='pkPreview'"));
 await screenshot('skill-preview');
 await hover('#pkMenu .fgoCmd:disabled');
 assert.equal(await evaluate("document.querySelector('#pkMenu').offsetHeight"),height);
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:5,y:5});
 await waitFor("document.getElementById('pkPreview').hidden");
 await key('Escape');await waitFor(main);
 await hover('#pkMenu .fgoNP');
 await screenshot('ultimate-preview');
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:5,y:5});
 for(const [name,width,height]of [['desktop',1440,900],['laptop',1366,640],['large',2560,1440],['portrait',390,844],['small',320,568],['compact',568,320],['landscape',844,390],['tablet',1024,768]]){
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1100});await sleep(100);
  // Exercise wide HP values even when this run did not roll a summoner.
  assert(await evaluate(`(()=>{
    const enemy=document.querySelector('.duelCard.enemy'),probe=enemy.cloneNode(true);
    probe.classList.add('summon');
    probe.querySelector('.pkNum').textContent='6000/6000';
    enemy.parentElement.append(probe);
    try {
      const row=probe.querySelector('.pkHpRow');
      return row.scrollWidth<=row.clientWidth+1 && row.querySelector('.pkTrack').offsetWidth>0;
    } finally {probe.remove();}
  })()`),name+' summon HP overflow');
  const layout=await evaluate(`(()=>{const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:r.width,h:r.height};};return {menu:rect(document.querySelector('#pkMenu')),auto:rect(document.querySelector('#pkAuto')),player:rect(document.querySelector('.duelCard.player')),enemy:rect(document.querySelector('.duelCard.enemy'))};})()`);
  for(const [part,r]of Object.entries(layout)){assert(r.x>=-1&&r.y>=-1&&r.right<=width+1&&r.bottom<=height+1,name+' clips '+part+': '+JSON.stringify(r));}
  if(width>760 && height>=360){
    assert(layout.player.right<layout.enemy.x,name+' teams should face each other');
    assert(await evaluate(`(()=>{
      const portrait=document.querySelector('#pkCommander img'),[attack,bag,guard,ult]=[...document.querySelectorAll('#pkMenu button')].map(b=>b.getBoundingClientRect());
      const p=portrait.getBoundingClientRect();
      return portrait.naturalWidth>0 && p.width>0 && p.right<attack.left && attack.top===bag.top &&
        attack.bottom<guard.top && guard.top===ult.top && guard.left===attack.left && ult.left===bag.left;
    })()`),name+' portrait and four primary actions');
  }
  assert(layout.player.right<=layout.menu.x+1||layout.player.bottom<=layout.menu.y+1,name+' menu covers player');
  assert(layout.enemy.right<=layout.menu.x+1||layout.enemy.bottom<=layout.menu.y+1,name+' menu covers enemy');
  assert(await evaluate(`(()=>{
    const prompt=document.querySelector('#pkTextBox').getBoundingClientRect();
    if(prompt.height<1 || prompt.bottom>innerHeight+1 || prompt.left<0 || prompt.right>innerWidth+1)return false;
    return [...document.querySelectorAll('.duelCard:not(.summon)')].every(card=>{
      const bounds=card.getBoundingClientRect(),seal=card.querySelector('.dcSeal').getBoundingClientRect();
      const status=card.querySelector('.pkSt').getBoundingClientRect();
      return seal.width>0 && Math.abs(seal.width-seal.height)<1 && bounds.bottom<=prompt.top+1 &&
        (!status.height || status.top>=card.parentNode.getBoundingClientRect().top-1);
    });
  })()`),name+' clipped status, portrait or prompt');
  assert(await evaluate(`[...document.querySelectorAll('.duelCard:not(.summon)')].every(card=>{
    const art=card.querySelector('.dcArt').getBoundingClientRect(),bars=card.querySelector('.dcBars').getBoundingClientRect();
    return innerWidth>760&&innerHeight>=360 ? (card.classList.contains('enemy')?art.right<=bars.left+1:bars.right<=art.left+1) : art.bottom<=bars.top+1;
  })`),name+' portrait overlaps stats');
  await screenshot('battle-menu-'+name);
 }
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await evaluate(`testBattle.playerUnit.hp=testBattle.playerUnit.maxHp;testBattle.playerUnit.st={};window.autoItems=JSON.stringify(testBattle.playerUnit.f.items);window.autoRound=testBattle.round;document.querySelector('#pkAuto').click()`);
 await waitFor(`testBattle.round>=autoRound+2`,25000);
 await evaluate(`document.querySelector('#pkAuto').click()`);await waitFor(main,15000);
 const stopped=await evaluate('testBattle.round');await sleep(900);
 assert.equal(await evaluate('testBattle.round'),stopped,'Auto continued after being stopped');
 assert(await evaluate(`JSON.stringify(testBattle.playerUnit.f.items)===autoItems && document.querySelector('#pkAuto').getAttribute('aria-pressed')==='false'`));
 await key('r','KeyR');await key('r','KeyR');await sleep(800);assert.equal(await evaluate('testBattle.round'),stopped,'R toggle leaked a timer');
 await evaluate(`testBattle.playerUnit.f.level=8;testBattle.playerUnit.rage=100;window.originalAutoSubmit=RPGCombat.submit;RPGCombat.submit=function(B,uid,a){if(B===testBattle&&uid===B.playerUnit.uid)window.autoSubmitted={...a};return originalAutoSubmit(B,uid,a);};document.querySelector('#pkMenu .fgoAtk').click()`);
 await key('Escape');await evaluate(`document.querySelector('#pkMenu .fgoNP').click()`);
 await waitFor(`!document.querySelector('#dodgeOverlay').classList.contains('hidden')`);
 await evaluate(`document.querySelector('#pkAuto').click()`);
 await waitFor(`window.autoSubmitted && autoSubmitted.type==='ultimate'`);
 assert(await evaluate('autoSubmitted.skipped && autoSubmitted.quality===.4'),'Auto QTE granted a free perfect');
 await evaluate(`document.querySelector('#pkAuto').click()`);await waitFor(main,15000);
 await evaluate(`testBattle.dodge=true;window.autoRound=testBattle.round;document.querySelector('#pkAuto').click()`);
 await waitFor(`testBattle.round>=autoRound+1 && ${main}`,25000);
 await evaluate(`document.querySelector('#pkAuto').click()`);
 assert(await evaluate(`document.querySelector('#dodgeOverlay').classList.contains('hidden')`),'Auto stalled at a defensive QTE');
 // End via a real submitted command, checking cleanup and settlement exactly once.
 await evaluate(`testBattle.dodge=false;testBattle.playerUnit.base.atk=100000;testBattle.playerUnit.rage=0;testBattle.playerUnit.sp=100;RPG.getSkills(testBattle.playerUnit.f).forEach(s=>testBattle.playerUnit.cds[s.id]=99);testBattle.units.filter(u=>u.side==='E').forEach(u=>{u.hp=1;u.rage=0;u.action={type:'defend'};});window.autoSettles=0;window.autoSettle=RPGCombat.settle;RPGCombat.settle=function(B){if(B===testBattle)autoSettles++;return autoSettle(B);};document.querySelector('#pkAuto').click()`);
 await waitFor(`document.querySelector('#battleOverlay').classList.contains('hidden')`,20000);
 assert(await evaluate(`autoSettles===1 && document.querySelector('#pkAuto').getAttribute('aria-pressed')==='false' && !document.querySelector('#battleOverlay').classList.contains('auto-on')`),'Auto did not clean up after battle');
 console.log('PASS: battle layout at eight viewport sizes, native icons/hints, Auto toggle/cancel/manual override, multiple rounds, inventory preservation, Ultimate/defensive QTE, end-of-battle cleanup.');
};
