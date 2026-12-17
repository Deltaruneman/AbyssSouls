const assert=require('node:assert/strict');
module.exports=async function({evaluate,waitFor,screenshot,send,sleep}){
 await waitFor(`window.BattleFX && Object.values(BattleFX.stats().assets).length>=18 && Object.values(BattleFX.stats().assets).every(a=>a.ready&&!a.error)`);
 const state=await evaluate(`JSON.stringify(testBattle.units.map(u=>[u.uid,u.hp,u.sp,u.rage,u.f&&u.f.items]))`);
 // Render the production portrait factory in an isolated host without starting or altering a battle.
 await evaluate(`(async()=>{
  const source=await(await fetch('src/script.js')).text();
  const lookStart=source.indexOf('const SUMMON_GLYPH'),look=source.slice(lookStart,source.indexOf('/* ---- Cấp độ',lookStart));
  const iconStart=source.indexOf('function iconTag('),icon=source.slice(iconStart,source.indexOf('\\n}',iconStart)+2);
  const start=source.indexOf('function ensureUnitView('),view=source.slice(start,source.indexOf('\\nfunction pkActive(',start));
  window.tiuPortraitHost=document.createElement('div');tiuPortraitHost.style.cssText='position:absolute;z-index:4;top:120px;right:400px';document.querySelector('#pkField').appendChild(tiuPortraitHost);
  document.querySelector('#pkEnemyZone').style.visibility='hidden';
  const u={uid:'tiu-probe',name:'THE TIU',side:'E',isSummon:false,f:{tiu:true,classId:'assassin',isPlayer:false}};
  const bt={B:{units:[u]},sprites:{},boxes:{},disp:{}};
  const unitLook=new Function('TIU_IMAGE',look+';return unitLook;')('assets/images/TIU.png');
  const iconTag=new Function(icon+';return iconTag;')();
  const ensure=new Function('BATTLE','RPG','$','unitLook','escapeTutorialHtml','iconTag',view+';return ensureUnitView;')(bt,RPG,()=>tiuPortraitHost,unitLook,String,iconTag);
  ensure(u);
  const owner={voidActive:false};
  window.renderSummons=upgraded=>{
   owner.voidActive=upgraded;
   const names=upgraded?['Hỗn Mang Kiếm','Giáp Hư Không','Hỗn Mang Kiếm Sĩ']:['Ma Kiếm','Hộ Vệ','Ma Kiếm Sĩ'];
   ['sword','guard','swordsman'].forEach((kind,i)=>ensure({uid:kind,side:'E',isSummon:true,owner,kind,name:names[i],hp:100,hasRage:upgraded&&i===2}));
  };
 })()`);
 await waitFor(`document.querySelector('#pkField .tiu img')?.complete && document.querySelector('#pkField .tiu img').naturalWidth>0`);
 await waitFor(`!tiuPortraitHost.querySelector('.duelCard').classList.contains('enter')`);
 assert(await evaluate(`!tiuPortraitHost.querySelector('.glyph') && getComputedStyle(tiuPortraitHost.querySelector('.pkImg')).objectFit==='cover'`),'TIU retained an inner glyph or incorrect portrait framing');
 await screenshot('fx-tiu-portrait');
 await evaluate(`tiuPortraitHost.replaceChildren();tiuPortraitHost.className='pkSprites';tiuPortraitHost.style.cssText='position:absolute;z-index:4;top:108px;right:100px;width:410px;gap:14px'`);
 for(const upgraded of [false,true]){
  await evaluate(`renderSummons(${upgraded})`);
  await waitFor(`tiuPortraitHost.querySelectorAll('.summon img').length===3 && [...tiuPortraitHost.querySelectorAll('.pkImg')].every(img=>img.complete&&img.naturalWidth===64&&img.src.includes('/summons/')) && !tiuPortraitHost.querySelector('.enter')`);
  assert(await evaluate(`[...tiuPortraitHost.querySelectorAll('.glyph')].every(el=>getComputedStyle(el).display==='none')`));
  assert(await evaluate(`[...tiuPortraitHost.querySelectorAll('.pkImg')].every(img=>img.width>=60&&img.height>=60&&getComputedStyle(img).imageRendering==='pixelated')`),'Summon portraits are too small or missing');
  assert.equal(await evaluate(`tiuPortraitHost.querySelectorAll('img[src*="/void-"]').length`),upgraded?3:0);
  assert.equal(await evaluate(`tiuPortraitHost.querySelectorAll('.pkRageRow:not(.hidden)').length`),upgraded?1:0);
  assert.equal(await evaluate(`tiuPortraitHost.lastElementChild.querySelector('.pkName').textContent`),upgraded?'Hỗn Mang Kiếm Sĩ':'Ma Kiếm Sĩ');
  await screenshot(upgraded?'summons-void':'summons-base');
 }
 await evaluate(`delete window.renderSummons;tiuPortraitHost.remove();document.querySelector('#pkEnemyZone').style.visibility=''`);
 await evaluate(`BattleFX.clear();window.fxHits=0;window.fxFrom=testBattle.playerUnit.uid;window.fxTo=testBattle.units.find(u=>u.side==='E').uid;
  BattleFX.cast({type:'cast',src:fxFrom,skill:'fireball',element:'fire'},{name:'Hỏa cầu thuật',targets:[fxTo]});
  BattleFX.travel({src:fxFrom,dst:fxTo,element:'fire',skill:'fireball'},()=>{fxHits++;BattleFX.impact({src:fxFrom,dst:fxTo,element:'fire',skill:'fireball'});});`);
 await sleep(55);
 assert(await evaluate(`!!document.querySelector('[data-fx="projectile-fire"].fx-sheet')`),'Fireball did not use the animated sprite sheet');
 await screenshot('fx-fire-travel');await waitFor('fxHits===1');await sleep(85);
 assert(await evaluate(`getComputedStyle(document.querySelector('[data-fx="skill-fireball"]')).imageRendering==='pixelated'`));
 await screenshot('fx-fire-impact');
 await sleep(350);assert.equal(await evaluate('fxHits'),1,'Projectile hit more than once');
 await evaluate(`BattleFX.clear();BattleFX.cast({type:'cast',src:fxFrom,skill:'thunder',element:'thunder',ultimate:true},{name:'Lôi thần giáng thế',targets:[fxTo]});BattleFX.impact({src:fxFrom,dst:fxTo,element:'thunder',skill:'thunder',ultimate:true,critical:true});`);
 await sleep(255);assert(await evaluate(`!!document.querySelector('[data-fx="ultimate-title"]') && !!document.querySelector('[data-fx="magic/lightning_top"]') && document.querySelectorAll('[data-fx="skill-thunder"]').length===2`));
 await screenshot('fx-thunder-ultimate');
 for(const id of ['fighter','assassin','healer','summoner']){
  if(id==='healer')await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await evaluate(`(()=>{BattleFX.clear();const ult=RPG.CLASSES['${id}'].ultimate;
   const ev={type:'cast',src:fxFrom,skill:ult.id,ultimate:true};
   BattleFX.cast(ev,{name:ult.name,targets:[fxTo]});
   if(ult.target!=='summon')BattleFX.impact({...ev,dst:fxTo});
  })()`);
  await sleep(260);
  assert(await evaluate(`!!document.querySelector('[data-fx="seal-${id}"]') && !!document.querySelector('.pkClassFx')`));
  await screenshot('fx-'+id+'-ultimate');
  if(id==='healer')await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 }
 await evaluate(`BattleFX.clear();BattleFX.play(fxFrom,'magic/heal_side');BattleFX.accent(fxFrom,'heal','#91e2bf');BattleFX.play(fxTo,'magic/shield');BattleFX.accent(fxTo,'shield','#9ecbf1')`);
 await sleep(90);await screenshot('fx-heal-shield');
 await evaluate(`BattleFX.clear();for(let i=0;i<50;i++)BattleFX.accent(fxTo,'impact','#ff9957')`);
 assert(await evaluate('BattleFX.stats().active<=24'));await sleep(1200);
 assert(await evaluate('BattleFX.stats().active===0 && !BattleFX.stats().clock'),'FX nodes or animation clock leaked');
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 assert(await evaluate(`!BattleFX.travel({src:fxFrom,dst:fxTo,element:'ice'},()=>fxHits++)`));
 await evaluate(`BattleFX.play(fxTo,'status/burn')`);await sleep(35);
 const frame=await evaluate(`document.querySelector('[data-fx="status/burn"]').style.backgroundPosition`);
 await sleep(65);assert.equal(await evaluate(`document.querySelector('[data-fx="status/burn"]').style.backgroundPosition`),frame);
 await screenshot('fx-reduced-motion');await sleep(300);
 await send('Emulation.setEmulatedMedia',{features:[]});
 assert.equal(await evaluate(`JSON.stringify(testBattle.units.map(u=>[u.uid,u.hp,u.sp,u.rage,u.f&&u.f.items]))`),state,'FX preview changed combat state');
 await evaluate('BattleFX.clear()');
 console.log('PASS: real sprite loading, directional fireball/impact, layered Ultimate, heal/shield, bounded FX cleanup and static reduced-motion playback.');
};
