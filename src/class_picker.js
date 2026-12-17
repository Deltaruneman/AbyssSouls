/* Card-based class selection. Campaign creation happens only after confirmation. */
(function(root){
'use strict';
const traits={
 fighter:{tag:'ĐỨNG VỮNG · PHẢN CÔNG',text:'Chịu đòn để tích Nộ, phòng thủ đúng lúc rồi phản công.',style:'Sau Phòng thủ, đòn thường mạnh thêm 35%. Trọng kích tốn 20 TL, sức đánh 165%, chậm 20 tốc độ, xuyên 15% Thủ của vật triệu hồi.'},
 assassin:{tag:'TỐC ĐỘ · DỒN SÁT THƯƠNG',text:'Ra tay nhanh và tập trung hạ một mục tiêu. HP thấp nên cần chọn thời điểm.',style:'Đánh thường liên tiếp cùng mục tiêu tăng 12% mỗi lần, tối đa 36%. Liên kích tốn 20 TL cho hai nhát 70%.'},
 mage:{tag:'DIỆN RỘNG · TÍCH ẤN',text:'Đánh nhiều đối thủ, gây hiệu ứng và tích ấn để kích nổ.',style:'Đánh thường tích tối đa ba ấn trên một mục tiêu. Kích nổ tốn 15 TL, sức đánh 80% cộng 50% mỗi ấn và tiêu hết ấn.'},
 healer:{tag:'ĐỘC DƯỢC · HỒI PHỤC',text:'Bào mòn đối thủ bằng độc và hồi phục để kéo dài giao tranh.',style:'Hấp thu tốn 15 TL, sức đánh 85% và hồi gấp đôi sát thương gây ra, tối đa 8% HP.'},
 summoner:{tag:'KHẾ ƯỚC · BIẾN ĐỔI',text:'Chỉ huy một thực thể. Đổi giữa Ma Kiếm và Hộ Vệ, giữ tỷ lệ HP rồi chọn thời điểm hợp thể.',style:'Đánh thường đánh dấu mục tiêu. Tốn 15 TL để Hiệp Kích cùng kiếm hoặc Phản Kích bằng khiên. Phòng thủ giảm thêm 20% sát thương thực thể nhận.'}
};
let host,stage,panel,cards=[],callbacks=null,selected=null,pending=null,state='closed',session=0,animations=[];
const reduced=()=>!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function escape(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function text(id,value){host.querySelector('#'+id).textContent=value;}
function focus(el){el?.focus({preventScroll:true});}
function setState(next){
 state=next;host.dataset.state=next;
 const busy=['shuffling','revealing','returning'].includes(next);
 host.setAttribute('aria-busy',String(busy));
 cards.forEach(card=>{card.disabled=busy||next==='detail';card.tabIndex=next==='deck'?0:-1;});
 host.querySelector('#classRandomBtn').disabled=next!=='deck';
 host.querySelector('#classConfirmBtn').disabled=next!=='detail';
 host.querySelector('#classDeclineBtn').disabled=busy;
 panel.hidden=next!=='detail';
 host.querySelector('#classDeckFooter').hidden=next==='detail'||next==='revealing';
}
function stop(){
 session++;animations.forEach(a=>a.cancel());animations=[];
 cards.forEach(card=>{card.querySelector('.classCardFlip').style.transform='';});
}
function transform(x,y,angle=0,scale=1,flip=0){
 return 'translate(-50%,-50%) translate('+x+'px,'+y+'px) rotate('+angle+'deg) rotateY('+flip+'deg) scale('+scale+')';
}
function placement(index,detail=false){
 const w=stage.clientWidth,h=stage.clientHeight,cw=cards[0].offsetWidth;
 if(detail){
  if(root.innerWidth<=680)return transform(0,-h/2+86,0,.78);
  return transform(-w*.335,0,-3,Math.min(1.15,(h-32)/(cw*16/9)));
 }
 if(root.innerWidth<=680&&h>330){
  const top=index<3,slot=top?index-1:index-3.5,gap=top?Math.min(cw*1.14,(w-cw*1.3)/2):cw*1.3;
  return transform(slot*gap,top?-cw*.88:cw*.96,slot*4,1);
 }
 const slot=index-2,gap=Math.min(cw*1.16,(w-cw*1.55)/4);
 return transform(slot*gap,Math.abs(slot)*18-22,slot*6,1);
}
function layout(){
 if(!host||state==='closed')return;
 cards.forEach((card,i)=>{
  card.style.transform=placement(i,state==='detail'&&card.dataset.class===selected);
  card.style.opacity=state==='detail'&&card.dataset.class!==selected?'0':'1';
  card.style.visibility=state==='detail'&&card.dataset.class!==selected?'hidden':'visible';
  card.style.zIndex=card.dataset.class===selected?'10':String(5-Math.abs(i-2));
 });
}
async function play(card,frames,duration){
 if(reduced()||!card.animate)return;
 const a=card.animate(frames,{duration,easing:'cubic-bezier(.22,.7,.22,1)',fill:'none'});
 animations.push(a);
 try{await a.finished;}catch{}
 animations=animations.filter(item=>item!==a);
}
function renderDetails(id){
 const c=root.RPG.CLASSES[id],t=traits[id],aff=root.RPG.affinityOf({classId:id});
 text('classDetailName',c.name);text('classDetailTag',t.tag);text('classDescription',t.text);
 text('classAttackStyle',t.style);
 const passive=host.querySelector('#classPassive');passive.hidden=!c.passive;
 passive.textContent=c.passive?'Nội tại '+c.passive.name+' · '+c.passive.desc:'';
 host.querySelector('#classStats').innerHTML=Object.entries(c.base).map(([key,value])=>
  '<div><dt>'+key.toUpperCase()+'</dt><dd>'+value+'</dd><span class="classStatBar" aria-hidden="true"><i style="width:'+Math.min(100,value/(key==='hp'?140:80)*100)+'%"></i></span></div>').join('');
 const element=key=>root.RPG.ELEMENTS[key]?.name||'—';
 text('classBasicElement',element(aff.basic));text('classWeak',element(aff.weak));text('classResist',element(aff.resist));
 host.querySelector('#classSkills').innerHTML=c.skills.map(s=>'<li><span>LV '+s.lvl+'</span><div><strong>'+escape(s.name)+'</strong><p>'+escape(s.desc)+'</p></div></li>').join('')+
  '<li class="classUltimate"><span>ULT</span><div><strong>'+escape(c.ultimate.name)+'</strong><p>'+escape(c.ultimate.desc)+'</p><small>Dùng từ Lv1 khi đầy 100 Nộ.</small></div></li>';
 panel.style.setProperty('--class-accent',getComputedStyle(cards.find(card=>card.dataset.class===id)).getPropertyValue('--class-accent'));
 host.querySelector('.classInfoScroll').scrollTop=0;
 host.querySelector('#classConfirmBtn').setAttribute('aria-label','Chọn '+c.name+' và bắt đầu hành trình');
}
async function preview(id,fromRandom=false){
 if(!['deck','shuffling'].includes(state))return;
 selected=id;pending=id;const token=++session;
 renderDetails(id);setState('revealing');
 text('classStatus',fromRandom?'Lá bài được chọn là '+root.RPG.CLASSES[id].name+'.':'Đang mở lá bài '+root.RPG.CLASSES[id].name+'.');
 const work=cards.map((card,i)=>{
  const start=card.style.transform,target=placement(i,card.dataset.class===id);
  card.style.transform=target;card.style.opacity=card.dataset.class===id?'1':'0';
  card.style.zIndex=card.dataset.class===id?'10':'1';
  if(card.dataset.class===id){
   const flip=card.querySelector('.classCardFlip');flip.style.transform='';
   const turns=fromRandom?[{transform:'rotateY(180deg)'},{transform:'rotateY(360deg)'}]:
    [{transform:'rotateY(0deg)'},{transform:'rotateY(180deg)',offset:.45},{transform:'rotateY(360deg)'}];
   return Promise.all([play(card,[{transform:start,opacity:1},{transform:target,opacity:1}],640),play(flip,turns,640)]);
  }
  return play(card,[{transform:start,opacity:1},{transform:transform((i-2)*150,60,20*(i-2),.75),opacity:0}],340);
 });
 await Promise.all(work);
 if(token!==session||state==='closed')return;
 setState('detail');layout();
 text('classStatus','Xem đặc điểm của '+root.RPG.CLASSES[id].name+' rồi xác nhận lựa chọn.');
 focus(host.querySelector('#classDeclineBtn'));
}
async function randomPick(){
 if(state!=='deck')return;
 const ids=root.RPG.CLASS_IDS;pending=ids[Math.floor(Math.random()*ids.length)];
 setState('shuffling');text('classStatus','Các lá bài đang xoay. Đang chọn một Class ngẫu nhiên.');
 const token=++session,w=stage.clientWidth,h=stage.clientHeight;
 const rx=Math.min(w*.30,300),ry=Math.min(h*.22,100);
 await Promise.all(cards.map((card,i)=>{
  const frames=[{transform:card.style.transform,offset:0}];
  for(let n=0;n<=36;n++){
   const progress=n/36,angle=i/5*Math.PI*2+progress*Math.PI*4;
   frames.push({transform:transform(Math.cos(angle)*rx,Math.sin(angle)*ry,Math.sin(angle)*12,.82+Math.sin(angle)*.06),offset:.10+progress*.78});
  }
  frames.push({transform:placement(i),offset:1});
  const flip=card.querySelector('.classCardFlip');flip.style.transform='rotateY(180deg)';
  return Promise.all([
   play(card,frames,2200),
   play(flip,[{transform:'rotateY(0deg)',offset:0},{transform:'rotateY(180deg)',offset:.12},{transform:'rotateY(180deg)',offset:1}],2200)
  ]);
 }));
 if(token!==session||state!=='shuffling')return;
 layout();await preview(pending,true);
}
async function decline(){
 if(state!=='detail')return;
 const id=selected;stop();const token=session;
 setState('returning');text('classStatus','Chọn một lá bài khác hoặc thử Ngẫu nhiên.');
 await Promise.all(cards.map((card,i)=>{
  card.style.visibility='visible';
  const start=card.style.transform,target=placement(i),opacity=card.dataset.class===id?1:0;
  card.style.transform=target;card.style.opacity='1';
  return play(card,[{transform:start,opacity},{transform:target,opacity:1}],380);
 }));
 if(token!==session)return;
 selected=null;pending=null;setState('deck');layout();focus(cards.find(card=>card.dataset.class===id));
}
function close(){
 if(!host)return;
 stop();state='closed';host.dataset.state=state;host.classList.add('hidden');host.setAttribute('aria-hidden','true');
 callbacks=null;selected=null;pending=null;document.body.classList.remove('class-picker-open');
}
function create(){
 if(host)return;
 host=document.createElement('section');host.id='classPicker';host.className='classPicker hidden';host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');host.setAttribute('aria-labelledby','classPickerTitle');
 host.innerHTML='<header class="classPickerHeader"><button type="button" id="classBackBtn" class="classTextButton">← QUAY LẠI</button><div><p class="classEyebrow">THE TIU · KHỞI ĐẦU HÀNH TRÌNH</p><h1 id="classPickerTitle">CHỌN Ý CHÍ CỦA BẠN</h1><p id="classPickerSubtitle">Năm lá bài. Năm cách sống sót. Chạm một lá để khám phá.</p></div><span class="classEdition" aria-hidden="true">UIT<br>01 / 05</span></header>'+
 '<main id="classStage" class="classStage"><div class="classOrbit" aria-hidden="true"></div>'+
 root.RPG.CLASS_IDS.map((id,i)=>'<button type="button" class="classCard classCard--'+id+'" data-class="'+id+'" aria-label="Xem Class '+escape(root.RPG.CLASSES[id].name)+'"><span class="classCardFlip"><span class="classCardFront"><span class="classCardNumber"><span>0'+(i+1)+'</span><span>THE TIU</span></span><span class="classCardOrnament" aria-hidden="true">◈</span><span class="classCardArt">'+root.GameAssets.html('class',id,root.RPG.CLASSES[id].icon,'hero')+'</span><span class="classCardRule"></span><strong>'+escape(root.RPG.CLASSES[id].name)+'</strong><span class="classCardTag">'+traits[id].tag+'</span><span class="classCardStats"><span><small>HP</small><b>'+root.RPG.CLASSES[id].base.hp+'</b></span><span><small>ATK</small><b>'+root.RPG.CLASSES[id].base.atk+'</b></span></span><span class="classCardPrompt">KHÁM PHÁ Ý CHÍ <span aria-hidden="true">↗</span></span></span><span class="classCardBack" aria-hidden="true"><img class="classSleeveImage" src="assets/images/sleeve.png" alt="" width="1440" height="2560" draggable="false" decoding="async"></span></span></button>').join('')+
 '<article id="classDetails" class="classDetails" hidden aria-labelledby="classDetailName"><div class="classInfoScroll" tabindex="0" aria-label="Thông tin và kỹ năng Class"><p id="classDetailTag" class="classEyebrow"></p><h2 id="classDetailName"></h2><p id="classDescription"></p><p id="classPassive" hidden></p><h3>CHỈ SỐ KHỞI ĐẦU · LV1</h3><dl id="classStats" class="classStats"></dl><h3>TƯƠNG KHẮC</h3><div class="classAffinity"><span>Hệ đánh <b id="classBasicElement"></b></span><span>Yếu trước <b id="classWeak"></b></span><span>Kháng <b id="classResist"></b></span></div><h3>CÁCH CHIẾN ĐẤU</h3><p id="classAttackStyle"></p><h3>KỸ NĂNG & ULTIMATE</h3><ul id="classSkills" class="classSkills"></ul></div><footer class="classDetailFooter"><button type="button" id="classDeclineBtn">KHÔNG CHỌN</button><button type="button" id="classConfirmBtn">CHỌN CLASS NÀY <span aria-hidden="true">→</span></button></footer></article></main>'+
 '<footer id="classDeckFooter" class="classDeckFooter"><button type="button" id="classRandomBtn"><span aria-hidden="true">⟳</span> NGẪU NHIÊN</button><p>Chọn một lá để xem chỉ số, kỹ năng và tương khắc.<small>← → di chuyển · Enter mở thẻ · Esc quay lại</small></p></footer><p id="classStatus" class="classStatus" role="status" aria-live="polite"></p>';
 document.body.appendChild(host);stage=host.querySelector('#classStage');panel=host.querySelector('#classDetails');cards=Array.from(host.querySelectorAll('.classCard'));
 cards.forEach(card=>card.onclick=()=>{if(state==='deck')preview(card.dataset.class);});
 host.querySelector('#classRandomBtn').onclick=randomPick;
 host.querySelector('#classDeclineBtn').onclick=decline;
 host.querySelector('#classBackBtn').onclick=()=>{const fn=callbacks?.onBack;close();fn?.();};
 host.querySelector('#classConfirmBtn').onclick=()=>{
  if(state!=='detail'||!selected)return;
  const id=selected,fn=callbacks?.onSelect;close();fn?.(id);
 };
}
function open(options){
 create();stop();callbacks=options;selected=null;pending=null;
 host.classList.remove('hidden');host.setAttribute('aria-hidden','false');document.body.classList.add('class-picker-open');
 setState('deck');layout();text('classStatus','Chọn một trong năm lá bài hoặc bấm Ngẫu nhiên.');
 focus(cards[0]);
}
document.addEventListener('keydown',event=>{
 if(state==='closed')return;
 if(event.ctrlKey||event.metaKey||event.altKey)return;
 const k=event.key.toLowerCase(),busy=['shuffling','revealing','returning'].includes(state);
 if(k==='escape'){
  event.preventDefault();event.stopImmediatePropagation();
  if(state==='detail'){decline();return;}
  if(busy){stop();selected=null;pending=null;setState('deck');layout();text('classStatus','Đã dừng hiệu ứng. Chọn một lá bài để xem đặc điểm.');focus(cards[0]);return;}
  host.querySelector('#classBackBtn').click();return;
 }
 const buttons=Array.from(host.querySelectorAll('button,[tabindex="0"]')).filter(el=>!el.disabled&&!el.closest('[hidden]')&&el.getClientRects().length);
 if(k==='tab'){
  event.preventDefault();event.stopImmediatePropagation();
  const at=buttons.indexOf(document.activeElement);focus(buttons[(at+(event.shiftKey?-1:1)+buttons.length)%buttons.length]);return;
 }
 if(['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d'].includes(k)&&state==='deck'){
  event.preventDefault();event.stopImmediatePropagation();
  const at=cards.indexOf(document.activeElement),next=(Math.max(0,at)+(['arrowleft','arrowup','w','a'].includes(k)?-1:1)+5)%5;
  focus(cards[next]);return;
 }
 if(['enter',' '].includes(k)){
  event.preventDefault();event.stopImmediatePropagation();
  if(!event.repeat&&!busy&&document.activeElement?.tagName==='BUTTON'&&host.contains(document.activeElement))document.activeElement.click();
  return;
 }
 if(state==='deck'&&/^[1-5]$/.test(k)){event.preventDefault();event.stopImmediatePropagation();if(!event.repeat)cards[Number(k)-1].click();return;}
 // Keep gameplay/menu shortcuts from reaching hidden screens.
 if(k!=='tab')event.stopImmediatePropagation();
},true);
root.addEventListener('resize',()=>{
 if(state==='closed')return;
 if(['shuffling','revealing','returning'].includes(state)){stop();selected=null;pending=null;setState('deck');text('classStatus','Chọn lại một lá bài sau khi đổi kích thước màn hình.');focus(cards[0]);}
 layout();
});
root.ClassPicker={open,close,isActive:()=>state!=='closed'};
})(window);
