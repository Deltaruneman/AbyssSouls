/* Campaign features share the existing modal, controls and v2 save lifecycle. */
'use strict';
function createJourney({$,saveStorage,escapeTutorialHtml,ENDINGS,NPC_WORLD,showModal,closeModal,startNewGame,
  wanderingNPCs,pick,rand,openQuestLog,clamp,story,rememberStory,refreshAll,addLog,persistSave,
  isPieceScav,dealUnclaimedPieces,endNight}){
  const recordsKey='tiu_records_v1';
  const records=()=>{
    try {
      const r=JSON.parse(saveStorage().getItem(recordsKey));
      if(r && typeof r==='object' && !Array.isArray(r)) return r;
    }catch{}
    return {};
  };
  function unlock(key,value=1){
    const r=records();
    if(r[key]>=value)return;
    r[key]=value;
    try{saveStorage().setItem(recordsKey,JSON.stringify(r));}catch{}
  }
  function endings(key){
    try{const r=JSON.parse(saveStorage().getItem(key));return Array.isArray(r)?r:[];}catch{return [];}
  }
  function archive(){
    const r=records(),got=endings('tiu_endings'),bad=endings('tiu_bad_endings');
    const wins=Object.keys(ENDINGS).filter(k=>got.includes(k));
    const entries=[
      ['team','Chung tay','Cùng sinh viên khác sửa xong một sự cố.'],
      ['bond','Bạn đồng hành','Hoàn thành nhiệm vụ riêng của một người bạn.'],
      ['hunter','Đảo chiều','Thắng The TIU khi nó đang tuần tra.'],
      ['secret','Trên sân thượng','Gặp lại một ý chí từng thoát khỏi UIT.'],
      ['hard','Qua giờ giới nghiêm','Tốt nghiệp ở chế độ Giới nghiêm.']
    ];
    const row=(name,desc,done)=>'<div class="caseRow'+(done?' found':'')+'"><b>'+(done?'✓ ':'◇ ')+escapeTutorialHtml(name)+'</b><span>'+escapeTutorialHtml(desc)+'</span></div>';
    const profiles=RPG.NPC_ROSTER.map(n=>row(n.name,r[n.id]?n.title+' · '+NPC_WORLD.personality(n.id).text:'Trò chuyện để mở hồ sơ.',r[n.id])).join('');
    const hints={alone:'Tự lực đến phút cuối.',normal:'Giữ một tình bạn đến cuối hành trình.',together:'Tìm đủ mảnh và vun đắp hai tình bạn.',tiu:'Đối diện kẻ tuần tra nhiều lần.',all:'Dung hòa hai con đường đối lập.'};
    const shelf=Object.entries(ENDINGS).map(([k,e])=>row(wins.includes(k)?e.title:'Kết thúc chưa mở',wins.includes(k)?e.tag:hints[k],wins.includes(k))).join('');
    const content='<section class="caseFile"><div class="caseRecord">Kỷ lục cuối đêm · '+(Number.isFinite(r.points)?r.points:'—')+' ĐRL · '+(Number.isFinite(r.wins)?r.wins:'—')+' trận thắng</div>'+
      '<h3>Kết thúc · '+wins.length+'/5</h3>'+shelf+row('Ngoại truyện',bad.includes('giveup')?'Buông xuôi':'Một lựa chọn khi bị bắt.',bad.includes('giveup'))+
      '<h3>Thành tựu</h3>'+entries.map(([k,n,d])=>row(n,d,r[k])).join('')+
      '<h3>Hồ sơ sinh viên</h3>'+profiles+'<h3>Ký ức</h3>'+
      (r.origin?DLG.LORE_ORIGIN.map(l=>'<p>'+escapeTutorialHtml(l.text.replaceAll('{P}','sinh viên'))+'</p>').join(''):'<p>Nghe lời thú nhận của The TIU ở cuối phần mở đầu.</p>')+
      '<p>Hồ sơ được lưu riêng trên trình duyệt này.</p></section>';
    const buttons=[{label:'Đóng',onClick:()=>closeModal()}];
    if(wins.length)buttons.push({label:'Thử thách · Giới nghiêm',onClick:()=>{
      showModal('GIỚI NGHIÊM','<p>Bắt đầu lại từ cấp 1. Ba đêm loại trừ chỉ kéo dài tới 06:00. Đối thủ chiến đấu ở mức AI cao hơn một bậc.</p><p>Chọn Class sẽ thay thế hành trình đang lưu. Hồ sơ và các kết thúc đã mở được giữ lại.</p>',[
        {label:'Quay lại',onClick:archive},{label:'Chọn nhân vật',danger:true,onClick:()=>startNewGame(true)}
      ]);
    }});
    showModal('HỒ SƠ CA ĐÊM',content,buttons);
    $('mgBody').scrollTop=0;
  }
  function report(){
    return S.report ||= {start:RPG.player().drl,wins:0,events:0,shared:0,partial:true};
  }
  function init(){
    S.report={start:RPG.player().drl,wins:0,events:0,shared:0};
    if(S.chapter===1 && S.night>1){
      const ids=wanderingNPCs().map(f=>f.id);
      const fresh=ids.filter(id=>!story().flags['receipt_'+id]);
      if(ids.length) S.request={id:pick(fresh.length?fresh:ids),at:Math.floor(rand(35,85))};
    }
  }
  function recap(out,standing){
    const r=report(),p=RPG.player();
    unlock('points',p.drl);unlock('wins',r.wins);
    const headline=standing?(standing.tied>1?'Đồng hạng ':'Hạng ')+standing.rank+'/'+standing.total+' trước khi loại':'Chuẩn bị hoàn tất';
    const next=S.chapter===2?'Đại chiến bắt đầu.':[
      '', 'Đêm tới, The TIU nghe thấy tiếng chạy và giao tranh.',
      'Đêm tới, The TIU sẽ đoán lối ra của bạn. Hãy để ý cảnh báo mai phục.',
      'Chỉ còn hai người. Hãy chuẩn bị cho trận cuối.'
    ][S.night];
    const lost=out?.playerEliminated;
    const metric=(label,value)=>'<div><small>'+label+'</small><b>'+value+'</b></div>';
    const note=lost?'Thử lại từ đầu đêm. Sửa sự cố để lấy ĐRL mà không phải đấu tay đôi.':next;
    return '<div class="recapTitle">'+headline+(r.partial?' · Từ lúc cập nhật':'')+'</div><div class="recapGrid">'+
      metric('ĐRL',r.start+' → '+p.drl)+metric('Thắng trận',r.wins)+metric('Sự cố',r.events)+metric('Cùng sửa',r.shared)+'</div><p>'+note+'</p>';
  }
  function elimination(out){
    const a=out.eliminated,b=out.runnerUp;
    if(out.reason==='draw')return a.name+' bị loại sau khi bốc thăm vì nhóm cuối cùng có '+a.drl+' ĐRL và '+a.exp+' EXP. ';
    if(out.reason==='experience')return a.name+' bị loại khi hòa '+a.drl+' ĐRL với '+b.name+' nhưng ít EXP hơn ('+a.exp+' so với '+b.exp+'). ';
    return a.name+' bị loại với '+a.drl+' ĐRL, kém '+b.name+' '+(b.drl-a.drl)+' điểm. ';
  }
  function request(){
    const q=S.request;
    if(S.chapter!==1 || !q || S.gameMinutes<q.at || q.answer)return null;
    const f=RPG.get(q.id);
    return f?.alive && !f.inParty ? f : null;
  }
  function decide(){
    const f=request();if(!f)return openQuestLog();
    const p=RPG.player();
    function choose(give){
      if(request()!==f)return;
      S.request.answer=give?'returned':'kept';
      const recipient=give?f:p;
      recipient.drl+=3;
      f.trust=clamp(f.trust+(give?1:-1),0,RPG.CFG.TRUST_MAX);
      const text=give?'Cậu trả phiếu dù biết mình có thể vượt cậu. Mình sẽ nhớ.':'Trên phiếu có tên mình mà. Mình đã tin cậu.';
      story().flags['receipt_'+f.id]=S.request.answer;
      delete story().flags['recalled_'+f.id];
      rememberStory(f.name,text);
      closeModal();refreshAll();
      addLog(recipient.name+' +3 ĐRL · Tin tưởng của '+f.name+' còn '+f.trust+'/'+RPG.CFG.TRUST_MAX+'.',give?'good':'warn');
      persistSave();
    }
    showModal('PHIẾU ĐIỂM BỊ ĐÁNH RƠI','<p><b>'+escapeTutorialHtml(f.name)+'</b> nhắn bạn qua bộ đàm. “Mình đánh rơi phiếu trực. Nếu nhặt được, cậu mang nộp giúp mình nhé?”</p><p>Phiếu vẫn ở trong tay bạn. Máy quét chấp nhận cả hai thẻ sinh viên.</p><p>Trả lại · '+escapeTutorialHtml(f.name)+' +3 ĐRL, Tin tưởng +1.<br>Nhận về mình · Bạn +3 ĐRL, Tin tưởng −1.</p>',[
      {label:'Để sau',onClick:openQuestLog},{label:'Nhận về mình',danger:true,onClick:()=>choose(false)},{label:'Trả lại',primary:true,onClick:()=>choose(true)}
    ]);
  }
  function training(){
    const p=RPG.player();
    if(p.level<3||p.training)return openQuestLog();
    function select(key){
      if(p.training)return;
      p.training=key;
      persistSave();openQuestLog();
    }
    showModal('LUYỆN KỸ NĂNG','<p>Chọn một hướng cho phần còn lại của hành trình. Hiệu ứng áp dụng mỗi lần dùng kỹ năng thường, không áp dụng cho Ultimate.</p><p><b>Tập trung</b> · Tích thêm 12 Nộ để dùng Ultimate sớm hơn.</p><p><b>Điều hòa</b> · Hoàn 8 thể lực chiến đấu để duy trì chuỗi kỹ năng.</p>',[
      {label:'Để sau',onClick:openQuestLog},{label:'Tập trung',onClick:()=>select('focus')},{label:'Điều hòa',onClick:()=>select('flow')}
    ]);
  }
  function ready(){
    if(S.chapter!==2||S.night!==1||!S.running)return;
    const p=RPG.player(),pieces=S.lapeaceDealt?0:Object.values(S.scavenge).filter(isPieceScav).length;
    const pending=RPG.NPC_ROSTER.filter(n=>RPG.get(n.id).alive && p.quests?.[n.id]&&!p.bonds?.[n.id]).length;
    showModal('VÀO CHUNG KẾT SỚM?', '<p>Trang bị '+Object.values(p.equip||{}).filter(Boolean).length+'/3 · La Peace '+(p.pieces||[]).length+'/3 · '+pending+' nhiệm vụ dở dang.</p><p>'+(pieces?'Đối thủ sẽ nhận '+pieces+' mảnh chưa nhặt. ':'')+'Khi xác nhận, bạn kết thúc đêm chuẩn bị và không thể quay lại thu thập thêm.</p>',[
      {label:'Ở lại',onClick:openQuestLog},
      {label:'Kết thúc chuẩn bị',primary:true,onClick:()=>{
        closeModal(true);
        if(!S.lapeaceDealt)dealUnclaimedPieces();
        endNight();
      }}
    ]);
  }
  function actions(includeFinal=true){
    const buttons=[],p=RPG.player();
    if(includeFinal&&S.chapter===2&&S.night===1)buttons.push({label:'Sẵn sàng vào chung kết',primary:true,onClick:ready});
    if(request())buttons.push({label:'Tin nhắn · '+request().name,onClick:decide});
    if(p.level>=3&&!p.training)buttons.push({label:'Luyện kỹ năng',onClick:training});
    return buttons;
  }
  return {ready,archive,init,report,unlock,recap,elimination,request,actions};
}
