const assert=require('node:assert/strict');
module.exports=async function({evaluate,key,waitFor,screenshot,send,sleep}){
 const choose=async name=>{
  const selected=await evaluate(`(()=>{const b=[...document.querySelectorAll('#pkMenu button')].find(b=>b.querySelector('.pkBtnLbl')?.textContent===${JSON.stringify(name)});if(!b||b.disabled)return false;b.click();return true})()`);
  assert(selected,'Unavailable '+name);
 };
 const next=async round=>waitFor(`testBattle.round===${round}&&document.querySelector('#pkMenu').dataset.mode==='main'`,18000);
 await choose('ULTIMATE');
 await waitFor(`document.querySelector('#pkMenu').dataset.mode==='pact'`);
 await screenshot('pact-choose');
 await key('Escape');
 await choose('CHIẾN ĐẤU');await choose('Hiệu Triệu Quân Đoàn');
 await next(2);
 assert(await evaluate(`document.querySelectorAll('.player .pkSeals .lit').length===2 && !!document.querySelector('.pkPactLink') && !!document.querySelector('.summon[data-kind="sword"]')`));
 await choose('PHÒNG THỦ');await next(3);
 await choose('CHIẾN ĐẤU');await screenshot('pact-skills');
 await choose('Hợp Thể Ma Kiếm Sĩ');await next(4);
 await waitFor(`document.querySelector('.summon .pkPactInfo')?.textContent.includes('2 lượt')`);
 await screenshot('pact-fused');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await sleep(250);await screenshot('pact-mobile');
 assert(await evaluate(`(()=>{const img=document.querySelector('.summon .pkImg'),r=img.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.summon')!=null&&r.bottom<document.querySelector('#pkTextBox').getBoundingClientRect().top})()`),'Summon not visible on phone');
 await choose('ULTIMATE');await key('q','KeyQ');await next(5);
 await waitFor(`document.querySelector('.summon img')?.src.endsWith('/void-swordsman.png')`);
 assert(await evaluate(`document.querySelectorAll('.summon').length===1 && !!document.querySelector('.summon .pkRageRow:not(.hidden)')`));
 await screenshot('pact-void');
 console.log('PASS: empty pact choice, seals, fusion, Ultimate and mobile Void portrait');
};
