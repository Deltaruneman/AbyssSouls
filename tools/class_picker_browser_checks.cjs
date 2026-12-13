const assert=require('node:assert/strict');
module.exports=async function({evaluate,waitFor,screenshot,send,sleep,key,finishDialogue}){
 const state=()=>evaluate("document.querySelector('#classPicker').dataset.state");
 const waitState=async s=>{await waitFor("document.querySelector('#classPicker').dataset.state==="+JSON.stringify(s));if(s==='detail')await waitFor("!document.querySelector('#classPicker').getAnimations({subtree:true}).some(a=>a.playState==='running')");};
 async function click(selector,touch=false){
  const point=await evaluate("(()=>{const e=document.querySelector("+JSON.stringify(selector)+");const r=e.getBoundingClientRect();for(const fx of [.5,.25,.75,.1,.9])for(const fy of [.5,.25,.75,.1,.9]){const x=r.left+r.width*fx,y=r.top+r.height*fy;if(e.contains(document.elementFromPoint(x,y)))return {x,y};}throw Error('Covered '+e.id);})()");
  if(touch){await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...point,id:1}]});await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  else{await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});}
 }
 async function layout(){
  assert(await evaluate("document.documentElement.scrollWidth<=innerWidth"),'Page overflow');
  assert(await evaluate("(()=>{const p=document.querySelector('#classPicker'),r=p.getBoundingClientRect();return r.top>=0&&r.left>=0&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1;})()"),'Picker outside viewport');
  if(await state()==='detail')assert(await evaluate("(()=>{const b=document.querySelector('#classConfirmBtn'),r=b.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));})()"),'Confirmation is covered');
 }
 await screenshot('class-deck-desktop');
 const ids=await evaluate('RPG.CLASS_IDS');
 for(const id of ids){
  await click('.classCard[data-class="'+id+'"]');await waitState('detail');
  assert.equal(await evaluate("document.querySelector('#classDetailName').textContent"),await evaluate("RPG.CLASSES["+JSON.stringify(id)+"].name"));
  const stats=await evaluate("Array.from(document.querySelectorAll('#classStats dd')).map(el=>Number(el.textContent))");
  assert.deepEqual(stats,await evaluate("Object.values(RPG.CLASSES["+JSON.stringify(id)+"].base)"));
  assert(await evaluate("document.querySelectorAll('#classSkills li').length===5&&!!document.querySelector('#classWeak').textContent&&S===null"),'Missing details or campaign started early');
  await layout();if(id==='summoner')await screenshot('class-detail-desktop');
  await click('#classDeclineBtn');await waitState('deck');
 }
 await click('#classRandomBtn');await waitState('shuffling');
 const first=await evaluate("Array.from(document.querySelectorAll('.classCard')).map(c=>({x:c.getBoundingClientRect().x,y:c.getBoundingClientRect().y}))");
 await sleep(600);
 const second=await evaluate("Array.from(document.querySelectorAll('.classCard')).map(c=>({x:c.getBoundingClientRect().x,y:c.getBoundingClientRect().y}))");
 assert(first.some((p,i)=>Math.hypot(p.x-second[i].x,p.y-second[i].y)>25),'Cards did not orbit');
 await screenshot('class-random-orbit');
 assert(await evaluate("document.querySelector('#classConfirmBtn').disabled&&S===null"));
 await waitState('detail');await screenshot('class-random-result');
 assert(await evaluate("S===null"),'Random auto-started campaign');
 await key('Escape');await waitState('deck');
 // Cancel the animation and verify its completion cannot reopen a stale preview.
 await click('#classRandomBtn');await waitState('shuffling');await key('Escape');await waitState('deck');await sleep(2400);assert.equal(await state(),'deck');
 // Touch layouts and scrolling retain reachable confirmation at short heights.
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
 for(const [name,width,height]of [['portrait',390,844],['landscape',844,390],['small-phone',320,568]]){
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});await sleep(150);
  await screenshot('class-deck-'+name);
  await click('.classCard[data-class="mage"]',true);await waitState('detail');await layout();
  await evaluate("document.querySelector('.classInfoScroll').scrollTop=10000");
  await screenshot('class-detail-'+name);
  assert(await evaluate("document.querySelector('.classInfoScroll').scrollTop>0"),'Class skills cannot scroll');
  await click('#classDeclineBtn',true);await waitState('deck');
 }
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await click('#classRandomBtn',true);await waitState('detail');
 assert(await evaluate("!document.querySelector('#classPicker').getAnimations({subtree:true}).some(a=>a.playState==='running')"),'Reduced motion still animates cards');
 await click('#classDeclineBtn',true);await waitState('deck');
 await send('Emulation.setEmulatedMedia',{features:[]});
 await click('#classBackBtn',true);
 await waitFor("!!document.querySelector('#playerNameInput')&&!document.querySelector('#mgModal').classList.contains('hidden')");
 assert.equal(await evaluate("document.querySelector('#playerNameInput').value"),'Người Lữ Hành');
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await send('Emulation.setTouchEmulationEnabled',{enabled:false});
 await key('Enter');await waitState('deck');
 await key('ArrowRight');await key('Enter');await waitState('detail');await key('Tab');
 assert.equal(await evaluate('document.activeElement.id'),'classConfirmBtn');
 await key('Enter');await waitFor("!document.querySelector('#vnOverlay').classList.contains('hidden')");
 await finishDialogue();await waitFor('TiuGame.canExplore()');
 assert.equal(await evaluate('RPG.player().classId'),'assassin');
 assert.equal(await evaluate('RPG.player().name'),'Người Lữ Hành');
 console.log('PASS: five class previews, real stats/affinities, orbital random/reveal, cancel, reduced motion, touch layouts, retained name and explicit keyboard confirmation.');
};
