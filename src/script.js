(function(){
"use strict";
const $ = id => document.getElementById(id);

/* ============== CONFIG ============== */
const ROOM_DEF = {
  A:      {name:"TÒA A", sub:"Hội trường", x:34, y:36, connects:["LIB","E","B"], event:"stage"},
  B:      {name:"TÒA B", sub:"Khu học tập", x:68, y:36, connects:["A","C","E","CANTEEN","PARK"], event:"floors"},
  C:      {name:"TÒA C", sub:"Khu học tập nhưng high tech", x:53, y:68, connects:["B","D","E","CANTEEN","FIELD"], event:"wire"},
  D:      {name:"TÒA D", sub:"", x:90, y:70, connects:["C","FIELD"], event:"quiz"},
  E:      {name:"TÒA E", sub:"Khu học tập nhưng 2 thang máy", x:22, y:68, connects:["A","B","C","FIELD"], event:"wibu"},
  LIB:    {name:"THƯ VIỆN", sub:"Kho sách", x:40, y:12, connects:["A","PARK"], event:"books"},
  CANTEEN:{name:"CĂN TIN", sub:"Khu an toàn", x:90, y:24, connects:["B","C"], safe:true},
  PARK:   {name:"CHỖ GỬI XE", sub:"", x:12, y:12, connects:["LIB","B"], event:"bikes", noEvent:true},
  FIELD:  {name:"SÂN BÓNG", sub:"Sân thể thao ngoài trời", x:68, y:90, connects:["D","E","C"], event:"ball", noEvent:true}
};
const ROOM_KEYS = Object.keys(ROOM_DEF);

const ROOM_IMAGES = {
  A:"assets/images/ToaA.png", 
  B:"assets/images/ToaB.png", 
  C:"assets/images/ToaC.png", 
  D:"assets/images/ToaD.png", 
  E:"assets/images/ToaE.png", 
  LIB:"assets/images/lib.png", 
  CANTEEN:"assets/images/ct.png",
  PARK:"assets/images/park.png", 
  FIELD:"assets/images/field.png"
};

const ROOM_FALLBACK_GRADIENT = {
  A:"linear-gradient(135deg,#241a12,#12100e)",
  B:"linear-gradient(135deg,#141c22,#0e1214)",
  C:"linear-gradient(135deg,#122024,#0e1214)",
  D:"linear-gradient(135deg,#241214,#120e0f)",
  E:"linear-gradient(135deg,#1c1424,#100e14)",
  LIB:"linear-gradient(135deg,#1e1a12,#100f0c)",
  CANTEEN:"linear-gradient(135deg,#0f2418,#0c1712)",
  PARK:"linear-gradient(135deg,#1a1c14,#100f0c)",
  FIELD:"linear-gradient(135deg,#0e2018,#0c1410)"
};

/* Ảnh đại diện cho giao diện và trận đấu. Bản đồ dùng TD_SPRITES riêng. */
const NPC_META = {
  TheEscapedOne: { avatarBg:'#29153f', avatarText:'✦', icon:'assets/images/icons/TheEscapedOne.png' },
  WIBU:  { avatarBg:'#5a3a8a', avatarText:'', icon:'assets/images/icons/wibu.png' },
  LINH:  { avatarBg:'#2a5a3a', avatarText:'', icon:'assets/images/icons/changlinh.png' },
  TRONG: { avatarBg:'#7a1a1a', avatarText:'', icon:'assets/images/icons/trong.png' },
  TOBY:  { avatarBg:'#2a4a7a', avatarText:'', icon:'assets/images/icons/toby.png' }
};
/* Cache ảnh cho canvas bản đồ: trả về Image đã tải xong, hoặc null nếu chưa có / lỗi */
const ICON_CACHE = {};
function iconImg(src){
  if(!src) return null;
  let e = ICON_CACHE[src];
  if(!e){
    e = ICON_CACHE[src] = { img:new Image(), ok:false };
    e.img.onload = ()=>{ e.ok = true;window.dispatchEvent(new Event("room-visual-ready")); };
    e.img.onerror = ()=>{ e.ok = false; };
    e.img.src = src;
  }
  return (e.ok && e.img.naturalWidth) ? e.img : null;
}
Object.keys(NPC_META).forEach(k=>iconImg(NPC_META[k].icon));   // tải trước
['fog','friend',...Object.keys(RPG.MOB_KINDS)].forEach(id=>iconImg(QuestAssets.image(id)));
Object.keys(RPG.COMPONENTS).forEach(id=>iconImg(GameAssets.path('component',id)));
/* Chèn ảnh icon đè lên glyph; thiếu file thì ảnh tự gỡ, glyph vẫn hiện */
function iconTag(meta, cls){
  return meta && meta.icon ? '<img class="'+(cls||'npcImg')+'" src="'+meta.icon+'" alt="" draggable="false" onerror="this.remove()">' : '';
}
function gameIcon(kind,id,fallback,size){
  return window.GameAssets ? window.GameAssets.html(kind,id,fallback,size) : fallback;
}

let _storedVol = 80;
try{
  const _v = localStorage.getItem('uit_master_volume');
  if(_v!==null){ const n = parseInt(_v,10); if(!isNaN(n)) _storedVol = Math.max(0,Math.min(100,n)); }
}catch(e){}
const SETTINGS = { masterVolume:_storedVol, shake:true, flash:true, storyPace:true, instantText:false, battleAuto:false, tacticalAuto:false, battleFast:false };
try{
  const prefs = JSON.parse(localStorage.getItem('tiu_preferences') || '{}');
  ['shake','flash','storyPace','instantText','battleAuto','tacticalAuto','battleFast'].forEach(k=>{ if(typeof prefs[k]==='boolean') SETTINGS[k]=prefs[k]; });
}catch(e){}
function savePreferences(){ try{localStorage.setItem('tiu_preferences',JSON.stringify(SETTINGS));}catch(e){} }
function reducedMotion(){ return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
function shakeFxAllowed(){ return SETTINGS.shake && !reducedMotion(); }
if(window.CombatAudio) window.CombatAudio.init(()=>window.UIT_SOUND_MUTED ? 0 : SETTINGS.masterVolume/100);
const TIU_IMAGE = "assets/images/TIU.png";
const TIU_WISPS = 'assets/vfx/tiu-wisps.png';
iconImg(TIU_WISPS);
const TD_SPRITES = {
  PLAYER:'assets/images/topdown/player.png',
  WIBU:'assets/images/topdown/wibu.png',
  LINH:'assets/images/topdown/changlinh.png',
  TRONG:'assets/images/topdown/trong.png',
  TOBY:'assets/images/topdown/toby.png',
  TheEscapedOne:'assets/images/topdown/TheEscapedOne.png'
};
Object.values(TD_SPRITES).forEach(iconImg);
function playTiuAttack(gain){
  const audio=$('jumpscareSfxAudio');
  audio.pause();
  audio.currentTime=0;
  audio.volume=window.UIT_SOUND_MUTED?0:SETTINGS.masterVolume/100*gain;
  if(audio.volume)audio.play().catch(()=>{});
}

/* ---- Nhạc nền theo khu vực và tình huống chiến đấu. ----
   Thiếu file thì gameplay vẫn chạy bình thường, chỉ không có nhạc. */

const BATTLE_OST_GAIN = 0.6;                                  // nhỏ hơn SFX để không át tiếng hiệu ứng
let OST = { audio:null, src:null, fadeAudio:null, fadeTimer:null, syncTimer:null };
function ostVolume(){
  return (window.UIT_SOUND_MUTED ? 0 : 1) * ((SETTINGS.masterVolume!=null ? SETTINGS.masterVolume : 100) / 100) * BATTLE_OST_GAIN;
}
const TITLE_OST = "assets/sfx/OST/The U I T.mp3";
const FIRST_NIGHT_OST = "assets/sfx/OST/It`s my DRL.mp3";
const BOSS_OST = "assets/sfx/OST/Unfriendly Buster.m4a";
const FINAL_BOSS_OST = "assets/sfx/OST/Last Dance.m4a";
let ostUnlockBound = false;
function startOst(src){
  stopBattleOst(false);
  if(!src) return;
  try{
    const a = new Audio(src);
    a.loop = true;
    a.volume = Math.max(0, Math.min(1, ostVolume()));
    a.addEventListener('error', ()=>{});                       // thiếu file -> im lặng, không báo lỗi
    const p = a.play(); if(p && p.catch) p.catch(()=>{});
    if(!ostUnlockBound){
      const resume=()=>{ if(OST.audio && OST.audio.paused && !window.UIT_SOUND_MUTED) OST.audio.play().catch(()=>{}); };
      document.addEventListener('pointerdown',resume,true);
      document.addEventListener('keydown',resume,true);
      ostUnlockBound=true;
    }
    OST.audio = a; OST.src = src;
    // đồng bộ âm lượng/tắt tiếng theo thời gian thực (thanh Âm lượng tổng, nút 🔊)
    OST.syncTimer = setInterval(()=>{ if(OST.audio && !OST.fadeTimer) OST.audio.volume = Math.max(0, Math.min(1, ostVolume())); }, 250);
  }catch(e){}
}
function stopBattleOst(fade){
  clearInterval(OST.syncTimer); OST.syncTimer = null;
  clearInterval(OST.fadeTimer); OST.fadeTimer = null;
  if(OST.fadeAudio){ try{ OST.fadeAudio.pause(); }catch(e){} OST.fadeAudio = null; }
  const a = OST.audio; OST.audio = null; OST.src = null;
  if(!a) return;
  if(!fade){ try{ a.pause(); }catch(e){} return; }
  OST.fadeAudio = a;
  OST.fadeTimer = setInterval(()=>{
    const v = a.volume - 0.08;
    if(v <= 0.01){ try{ a.pause(); }catch(e){} clearInterval(OST.fadeTimer); OST.fadeTimer = null; OST.fadeAudio = null; }
    else a.volume = v;
  }, 60);
}

function battleOstFor(opts, foe){
  if(opts.final) return FINAL_BOSS_OST;
  if(opts.tiu || opts.mob || opts.escapedOne) return BOSS_OST;
  if(S && S.chapter===1 && S.night===1) return FIRST_NIGHT_OST;
  return null;
}
/* ---- Ca thường từ 00:00 đến 07:30. Chỉ đổi tốc độ đồng hồ khi khám phá. ---- */
const GAME_MINUTES_TOTAL = 7.5*60;
/* ---- Biến cố mỗi đêm ---- */
const NIGHT_MODS = {
  blackout:  { icon:'🔦', name:'Mất điện',        desc:'Cả khuôn viên chìm trong bóng tối: The TIU tuần tra nhanh hơn 30%.' },
  midterm:   { icon:'📚', name:'Đêm thi giữa kỳ', desc:'Sự cố xảy ra thường xuyên hơn 25%, nhưng giải xong thưởng ĐRL x1.5.' },
  fog:       { icon:'🌫️', name:'Sương mù dày',    desc:'Không thấy được vị trí The TIU lần cuối. Hãy tự dò đường.' },
  bloodmoon: { icon:'🌕', name:'Trăng máu',       desc:'Đổi phòng tốn 12 thể lực. Có thêm điểm nhặt đồ và một thử thách mini-boss.' }
};
function pickNightMod(chapter, night, ng){
  if(chapter===2 && night===2) return null;            // trận cuối: không biến cố
  if(!ng && chapter===1 && night===1) return null;     // đêm đầu: không biến cố (làm quen)
  return pick(Object.keys(NIGHT_MODS));
}
function curNg(){ const p = RPG.getState() && RPG.player(); return (p && p.ngPlus) || 0; }
function moveCost(){ return S?.mod==='bloodmoon'?RPG.CFG.STAMINA_BLOODMOON_COST:RPG.CFG.STAMINA_MOVE_COST; }
function tiuMoveRoll(night){
  const r = TIU_MOVE_EVERY[night] || TIU_MOVE_EVERY[1], k = (S && S.mod==='blackout') ? 0.7 : 1;
  return rand(Math.round(r[0]*k), Math.round(r[1]*k));
}
function eventRoll(night){
  const r = EVENT_EVERY[night] || EVENT_EVERY[1], k = (S && S.mod==='midterm') ? 0.75 : 1;
  return rand(Math.round(r[0]*k), Math.round(r[1]*k));
}
function realMsPerGameMin(){
  return SETTINGS.storyPace ? 1000 : 1000 / 1.5;
}
const BASE_MOVE_COST_MIN = 10; // mỗi lượt đi giữa 2 tòa liền kề mất 10 phút game

/* ---- Căn tin: khu an toàn (The TIU không vào) và chỉ mở theo khung giờ ---- */
const CANTEEN_WINDOWS = [[60,120],[240,300]]; // 01:00-02:00 & 04:00-05:00
function isCanteenOpen(gmin){
  const t = ((S && S.nightStartClockMin) || 0) + gmin;
  return CANTEEN_WINDOWS.some(([a,b])=>t>=a && t<b);
}
function isRoomSafe(k, gameMinutes = S ? S.gameMinutes : 0){
  if(!ROOM_DEF[k].safe) return false;
  return isCanteenOpen(gameMinutes);
}

/* ---- Tiến trình: Chapter 1 = 3 đêm loại trừ; Chapter 2 = 2 đêm (chuẩn bị + trận cuối) ---- */
const NIGHT_NAMES = {
  1: [null, 'ĐÊM 1', 'ĐÊM 2', 'ĐÊM 3'],
  2: [null, 'ĐÊM 1 — CHUẨN BỊ', 'ĐÊM 2 — ĐẠI CHIẾN']
};
function nightName(ch, n){ return (NIGHT_NAMES[ch] || NIGHT_NAMES[1])[n] || ('ĐÊM '+n); }
const TIU_MOVE_EVERY = { 1:[34,48], 2:[20,32], 3:[14,24] };
const EVENT_EVERY = { 1:[70,90], 2:[42,68], 3:[30,52] };   // sự cố do The TIU gây ra (chỉ Chapter 1)
const TIU_CHASE_CHANCE = 0.35;  // xác suất mỗi bước TIU tiến thẳng về phía người chơi
const NPC_MOVE_EVERY = [45,75]; // các NPC đi lang thang theo chu kỳ này (phút game)
const NPC_MOVE_CHANCE = 0.6;
const EVENT_REWARD_BASE = 4;    // giải sự cố thành công: +(4 + 2 x số đêm) ĐRL (6 / 8 / 10)
const EVENT_REWARD_PER_NIGHT = 2;
// Giữ độ khó thao tác QTE đồng đều giữa các lớp; sự khác biệt lớp nằm ở bộ kỹ năng.
const QTE_COUNT = { fighter:3, assassin:3, mage:3, healer:3, summoner:3 };

const SAVE_KEY = 'uit_savegame_v2';
const CHECKPOINT_KEY = 'uit_checkpoint_v2';
function saveStorage(){ return localStorage; }
let campaignStore;
try{ campaignStore = TiuSaveStore.create(localStorage); campaignStore.migrate(sessionStorage); }
catch(e){ campaignStore = TiuSaveStore.create({getItem(){return null;},setItem(){throw new Error('storage unavailable');},removeItem(){throw new Error('storage unavailable');}}); }

function rand(a,b){return a+Math.random()*(b-a);}
function pick(arr){return arr[Math.floor(Math.random()*arr.length)];}
function clamp(v,lo,hi){ return Math.min(hi, Math.max(lo, v)); }

/* Chỗ Gửi Xe & Sân Bóng có tỉ lệ xuất hiện La Peace cao hơn: mỗi phòng trong danh sách
   này được nhân trọng số LA_PEACE_HOTSPOT_WEIGHT lần so với các phòng thường khác. */
function shuffle(arr){
  for(let i=arr.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [arr[i],arr[j]]=[arr[j],arr[i]];
  }
  return arr;
}

function pickDistinctRooms(pool, n){
  const arr = shuffle(pool.slice());
  return arr.slice(0, Math.min(n, arr.length));
}

/* ============== STATE ============== */
let S = null;
let BATTLE = null;   // trận đấu đang diễn ra (xem phần BATTLE UI)

/* Mảnh La Peace trên bản đồ có dạng 'lapeace:<loại>' (loại chỉ lộ ra khi nhặt). 'lapeace' trần = save cũ. */
function isPieceScav(type){ return typeof type==='string' && (type==='lapeace' || type.indexOf('lapeace:')===0); }
function pieceNamesHtml(f){
  const ps = (f.pieces||[]).map(t=>RPG.LAPEACE_PIECES[t]).filter(Boolean);
  return ps.length ? ' · <b style="color:var(--amber);">'+ps.map(p=>p.icon+' '+p.name).join(', ')+'</b>' : '';
}
function scavengeName(type){
  if(isPieceScav(type)) return RPG.RELICS.lapeace.name;
  if(RPG.RELICS[type]) return RPG.RELICS[type].name;
  if(RPG.COMPONENTS[type]) return RPG.COMPONENTS[type].name;
  if(RPG.ITEMS[type]) return RPG.ITEMS[type].name;
  return type;
}

function freshState(night, chapter, opts){
  opts = opts || {};
  chapter = chapter || 1;
  const startRoom = chapter===1 && night===1 && !curNg() && !RPG.player().curfew ? 'A' : pick(ROOM_KEYS);
  const nonSafe = ROOM_KEYS.filter(r=>!ROOM_DEF[r].safe);
  const monsterRoom = pick(nonSafe.filter(r=>r!==startRoom));
  // Thu gom tài nguyên: Chapter 2 đêm 1 ("chuẩn bị đại chiến") rải nhiều hơn
  const ng = curNg();
  const mod = pickNightMod(chapter, night, ng);
  const scavN = (chapter===2 ? 8 : 6) + (mod==='bloodmoon' ? 2 : 0);
  const scavengeRooms = pickDistinctRooms(nonSafe, Math.min(scavN, nonSafe.length));
  const scavenge = {};
  const compIds = Object.keys(RPG.COMPONENTS);
  const lootIds = ['bimbim','water','antidote'];
  scavengeRooms.forEach(r=>{ scavenge[r] = Math.random()<0.25 ? pick(lootIds) : pick(compIds); });
  // La Peace: mỗi đêm Chapter 1 có 1 Mảnh (mỗi LOẠI mang 1 sức mạnh riêng) nằm trong một điểm thu gom, chọn ngẫu nhiên
  // trong các loại chưa ai nắm giữ. Chapter 2 đêm chuẩn bị rải tối đa 2 mảnh còn thiếu. Trận cuối không rải.
  // Nếu đến 03:00 người chơi vẫn chưa nhặt thì 1 đối thủ ngẫu nhiên nhận mảnh (xem dealUnclaimedPieces).
  if(RPG.getState() && !(chapter===2 && night===2)){
    const free = shuffle(RPG.unownedPieces());
    const nPieces = Math.min(chapter===1 ? 1 : 2, free.length);
    shuffle(Object.keys(scavenge)).slice(0, nPieces).forEach((r,i)=>{ scavenge[r] = 'lapeace:'+free[i]; });
  }
  const npcRoom = {};
  RPG.NPC_ROSTER.forEach(n=>{ npcRoom[n.id] = n.homeRoom; });
  // Optional challenges remain available for Linh's quest.
  const guardians = {};
  const gCount = (chapter===1 ? (night===1?1:2) : (night===1?2:0)) + (mod==='bloodmoon'?1:0);
  const gKinds = shuffle(Object.keys(RPG.MOB_KINDS));
  shuffle(nonSafe.filter(r=>r!==startRoom)).slice(0, gCount).forEach((r,i)=>{ guardians[r] = { kind:gKinds[i % gKinds.length], defeated:false }; });
  const tiuVariant = chapter===1 ? Math.min(night-1, 2) : 3;
  return {
    mod, guardians, tiuVariant, prevRoom:null, ng,
    chapter, night, standalone:false, introPending:true,
    firstSight:chapter===1&&night===1&&!ng?'armed':'done',
    gameMinutes:0, nightStartClockMin:0, nightTotalMin:chapter===1 && RPG.player().curfew ? 360 : GAME_MINUTES_TOTAL,
    running:true, paused:false, lastTick:performance.now(),
    playerRoom:startRoom,
    tiuOn: chapter===1 || (ng>0 && chapter===2 && night===1),
    monsterRoom, lastSeenRoom:null, lastSeenAt:0, invulnUntil:0,
    nextMonsterMoveAt: (function(){ const r = TIU_MOVE_EVERY[night] || TIU_MOVE_EVERY[1], k = mod==='blackout' ? 0.7 : 1; return rand(Math.round(r[0]*k), Math.round(r[1]*k)); })(),
    nextNpcMoveAt: rand(...NPC_MOVE_EVERY),
    activeEvents:{}, nextEventAt: (function(){ const r = EVENT_EVERY[night] || EVENT_EVERY[1], k = mod==='midterm' ? 0.75 : 1; return rand(Math.round(r[0]*k), Math.round(r[1]*k)); })(),
    scavenge, npcRoom,
    lapeaceDealt:false,
    talked:{}, duelDone:{}, scouted:{}, traps:{}, npcDebuff:{},
    stamina:RPG.CFG.STAMINA_MAX, ambushArmed:true, exhaustPending:false, drlSpent:0, partyRef:null,
    log:[], tdSeed:null, tdRoom:null, tdX:null, tdY:null, final:false
  };
}

/* ============== LƯU / TẢI ============== */
function serializeSave(){
  if(!S) return null;
  return { v:2, savedAt:Date.now(), state:S, rpg:RPG.serialize(), story:STORY };
}
function canSaveCampaign(){
  return !!(S && S.running && !isBattleActive() && !BATTLE?.opts.protectFriend && !VN_ACTIVE && !TRAVEL.busy && !S.final && !S.escapedRooftop &&
    ($('mgModal').classList.contains('hidden') || ($('mgModal').dataset.kb==='1' && !$('mgModal').dataset.minigame)) &&
    $('jumpscareOverlay').classList.contains('hidden'));
}
function persistSave(){
  if(!canSaveCampaign()) return false;
  return campaignStore.write(serializeSave());
}
function saveCheckpoint(){
  const data = serializeSave(); if(data) campaignStore.write(data,CHECKPOINT_KEY);
}
let _autoSaveTimer = null;
function scheduleAutoSave(){
  if(_autoSaveTimer) clearTimeout(_autoSaveTimer);
  _autoSaveTimer = setTimeout(persistSave, 800);
}
function readSlot(key){ return campaignStore.read(key); }
function readSaveGame(){ return readSlot(SAVE_KEY); }
function hasSaveGame(){ return !!readSaveGame(); }
function deleteSaveGame(){ clearTimeout(_autoSaveTimer); return campaignStore.clear(); }
function restoreFrom(data){
  clearTimeout(_autoSaveTimer);
  stopBattleOst(false);
  if(!TiuSaveStore.valid(data)) return false;
  S = JSON.parse(JSON.stringify(data.state));
  if(typeof S.stamina!=='number') S.stamina = RPG.CFG.STAMINA_MAX;
  if(S.ambushArmed==null) S.ambushArmed = true;
  if(S.exhaustPending==null) S.exhaustPending = false;
  if(S.mod===undefined) S.mod = null;
  if(!S.guardians) S.guardians = {};
  if(S.tiuVariant==null) S.tiuVariant = 0;
  if(S.ng==null) S.ng = 0;
  if(S.drlSpent==null) S.drlSpent = 0;
  if(S.partyRef===undefined) S.partyRef = null;
  // Retire the scripted Toby invitation in existing saves too.
  if(S.opening){
    S.nextEventAt=S.gameMinutes+rand(...(EVENT_EVERY[S.night]||EVENT_EVERY[1]));
  }
  delete S.opening;
  for(const [room,event] of Object.entries(S.activeEvents)){
    if(!event.opening)continue;
    delete S.activeEvents[room];
    for(const [id,task] of Object.entries(S.npcWorld?.tasks||{})){
      if(task.kind==='incident'&&task.room===room)delete S.npcWorld.tasks[id];
    }
  }
  S.escapedRooftop = false; // các cảnh sân thượng luôn khôi phục từ mốc an toàn ở tòa E
  RPG.load(data.rpg);
  // Old saves pre-filled step zero on trust alone. Keep reported steps and the live Iggy encounter.
  const me=RPG.player();
  for(const [id,quest] of Object.entries(me.quests||{})){
    if(quest.step===0&&!quest.accepted&&!me.bonds?.[id]&&!(id==='TOBY'&&S.friendHunter))delete me.quests[id];
  }
  STORY = Object.assign({ flags:{}, stage:{}, history:[] }, JSON.parse(JSON.stringify(data.story || {})));
  if(!Array.isArray(STORY.history)) STORY.history = [];
  // Only update references to the dog. The player may also be named Friend.
  for(const line of STORY.history){
    if(line.speaker==='CHÓ CỦA TOBY')line.speaker='IGGY';
    if(line.speaker==='Chú chó đi lạc'||line.speaker?.toUpperCase()==='TOBY'){
      line.text=line.text.replace("tên nó là 'Friend'","tên nó là 'Iggy'").replace(/^Friend!/,'Iggy!').replace('Gâu! Friend ','Gâu! Iggy ');
    }
  }
  for(const entry of S.log||[]){
    if(entry.msg.startsWith('🐾 '))entry.msg=entry.msg.replace('Gâu! Friend ','Gâu! Iggy ');
  }
  // Restore the actual player position before the first clock/vision tick.
  tdSync();
  Journey.report();
  S.lastTick = performance.now();
  S.paused = false;
  S.running = true;
  BATTLE = null;
  buildMap();
  hideAllOverlays();
  $('pauseMenu').classList.add('hidden');
  $('battleOverlay').classList.add('hidden');
  $('mgModal').classList.add('hidden');
  refreshAll();
  refreshBagBadge();
  addLog('📂 Đã tải lại tiến trình đã lưu.', '');
  resumeNightScene();
  return true;
}
function loadGame(){
  const data = readSaveGame();
  return data ? restoreFrom(data) : false;
}
function loadCheckpoint(){
  const data = readSlot(CHECKPOINT_KEY);
  return data ? restoreFrom(data) : false;
}

/* ============== VISUAL NOVEL (kiểu Genshin: thoại ở giữa, lựa chọn dạng bong bóng bên phải) ============== */
let VN_ACTIVE = null;
/* Cờ cốt truyện + tiến độ nói chuyện — sống xuyên suốt các đêm, được lưu cùng file save */
let STORY = { flags:{}, stage:{}, history:[] };
function resetStory(){ STORY = { flags:{}, stage:{}, history:[] }; }
function rememberStory(speaker,text){
  if(!text) return;
  STORY.history = STORY.history || [];
  STORY.history.push({speaker:speaker||'Dẫn truyện',text,chapter:S.chapter,night:S.night});
  if(STORY.history.length>120) STORY.history.shift();
}
function isChoiceLine(l){ return !!(l && l.choices && l.choices.length); }

/* Điều kiện cờ: 'k' | 'k=v' | '!k' | mảng (phải thoả tất cả) */
function storyCond(expr){
  if(!expr) return true;
  return [].concat(expr).every(e=>{
    let neg = false;
    if(e[0]==='!'){ neg = true; e = e.slice(1); }
    const parts = e.split('='), k = parts[0], v = parts[1];
    const cur = STORY.flags[k];
    const ok = (v===undefined) ? !!cur : String(cur)===v;
    return neg ? !ok : ok;
  });
}
function lineVisible(l){ return storyCond(l.when) && !(l.unless && storyCond(l.unless)); }

/* Hiệu ứng của dòng thoại / lựa chọn: cờ + Tin tưởng */
function applyFx(fx, ctx){
  if(!fx) return;
  if(fx.flag) [].concat(fx.flag).forEach(k=>{ STORY.flags[k] = true; });
  if(fx.set) Object.assign(STORY.flags, fx.set);
  if(fx.trust&&!ctx?.partyChat){
    const id = fx.npc || (ctx && ctx.npcId);
    const f = id && RPG.get(id);
    if(f && typeof f.trust==='number'){
      const delta = RPG.dialogueTrust(f, fx, STORY.stage[id] || 0);
      if(delta) addLog('💬 '+f.name+(delta>0?' tin tưởng vì bạn đã lắng nghe':' mất lòng tin ở bạn')+' (Tin tưởng '+f.trust+'/'+RPG.CFG.TRUST_MAX+').', delta>0?'good':'');
    }
  }
}

function playVN(lines, onDone, ctx){
  if(!lines || !lines.length){ if(onDone) onDone(); return; }
  S.paused = true;
  const overlay = document.getElementById('vnOverlay');
  const box = document.getElementById('vnBox');
  const spkEl = document.getElementById('vnSpeaker');
  const txtEl = document.getElementById('vnText');
  const nextBtn = document.getElementById('vnNextBtn');
  const hintEl = document.getElementById('vnHint');
  const choicesEl = document.getElementById('vnChoices');
  const portraitEl = document.getElementById('vnPortrait');
  /* Reset portrait mỗi đoạn thoại mới */
  portraitEl.classList.add('hidden'); portraitEl.classList.remove('dim');
  portraitEl.dataset.want = ''; portraitEl.dataset.base = ''; portraitEl.removeAttribute('src');
  portraitEl.onload = ()=>portraitEl.classList.remove('hidden');
  portraitEl.onerror = ()=>{
    const base = portraitEl.dataset.base;
    if(base && portraitEl.getAttribute('src') !== base) portraitEl.src = base;   // thiếu ảnh biểu cảm → về ảnh gốc
    /* thiếu cả ảnh gốc → giữ ẩn, hội thoại vẫn chạy bình thường */
  };
  overlay.classList.remove('hidden');
  const queue = lines.slice();
  let i = -1, finished = false, typing = false, typingTimer = null, fullText = '', curChoices = [];

  function clearChoices(){ choicesEl.innerHTML = ''; choicesEl.classList.add('hidden'); curChoices = []; }
  function stopTyping(){ if(typingTimer){ clearInterval(typingTimer); typingTimer = null; } typing = false; }
  function isLastVisible(){
    for(let k=i+1; k<queue.length; k++) if(lineVisible(queue[k])) return false;
    return true;
  }
  function pick(choice){
    if(finished) return;
    clearChoices();
    rememberStory(RPG.player().name, '→ '+choice.label);
    applyFx(choice.fx, ctx);
    if(choice.insert && choice.insert.length) queue.splice(i+1, 0, ...choice.insert);
    if(choice.onChoose) choice.onChoose(); // hook cho lựa chọn tác động cơ chế game
    advance();
  }
  function renderChoices(l){
    clearChoices();
    curChoices = l.choices.filter(c=>storyCond(c.when));
    curChoices.forEach((c, idx)=>{
      const b = document.createElement('button');
      b.className = 'vnChoice';
      b.style.animationDelay = (idx*70)+'ms';
      b.innerHTML = '<span class="vnChoiceIcon">💬</span><span class="vnChoiceLabel"></span><span class="vnChoiceKey">'+(idx+1)+'</span>';
      b.querySelector('.vnChoiceLabel').textContent = c.label;
      b.onclick = (e)=>{ e.stopPropagation(); pick(c); };
      choicesEl.appendChild(b);
    });
    choicesEl.classList.remove('hidden');
  }
  /* Hiện đủ chữ; nếu là dòng lựa chọn thì hiện bong bóng, ngược lại hiện nút Tiếp tục */
  function reveal(){
    stopTyping();
    const l = queue[i];
    txtEl.textContent = fullText;
    if(isChoiceLine(l)){
      nextBtn.classList.add('hidden');
      hintEl.textContent = 'Chọn câu trả lời: ↑↓ + Enter, hoặc bấm 1–'+Math.min(4, l.choices.length);
      renderChoices(l);
    } else {
      nextBtn.classList.remove('hidden');
      nextBtn.textContent = isLastVisible() ? 'ĐÓNG ▶' : 'TIẾP TỤC ▶';
      hintEl.textContent = 'Enter / Space / J: tiếp tục · Ctrl: tua';
    }
  }
  /* Phần đã gõ hiện bình thường, phần còn lại vẫn giữ chỗ nhưng ẩn → chữ chạy từ trái sang phải */
  function setTyped(n){
    txtEl.textContent = '';
    txtEl.appendChild(document.createTextNode(fullText.slice(0, n)));
    const ghost = document.createElement('span');
    ghost.className = 'vnGhost';
    ghost.textContent = fullText.slice(n);
    txtEl.appendChild(ghost);
  }
  /* Portrait: tra theo tên người nói (DLG.PORTRAITS). Dòng có mood:'sad' thử img/portraits/XXX_sad.png trước.
     Người nói không có portrait (người chơi, loa trường, dẫn truyện) → portrait đang hiện bị làm mờ. */
  function setPortrait(l){
    const player = RPG.getState && RPG.getState() ? RPG.player() : null;
    const base = player && l.spk === player.name ? 'assets/images/icons/player.png' : (l.spk && DLG.PORTRAITS && DLG.PORTRAITS[l.spk.toUpperCase()]);
    if(base){
      const want = l.mood ? base.replace(/\.png$/i, '_'+l.mood+'.png') : base;
      if(portraitEl.dataset.want !== want){
        portraitEl.dataset.want = want; portraitEl.dataset.base = base;
        portraitEl.classList.remove('vnPortraitIn'); void portraitEl.offsetWidth; portraitEl.classList.add('vnPortraitIn');
        portraitEl.src = want;
      }
      portraitEl.classList.remove('dim');
    } else {
      portraitEl.classList.add('dim');
    }
  }
  function showLine(){
    const l = queue[i];
    applyFx(l.fx, ctx);
    setPortrait(l);
    spkEl.textContent = l.spk || '';
    spkEl.style.visibility = l.spk ? 'visible' : 'hidden';
    txtEl.classList.toggle('vnNarration', !l.spk);
    fullText = l.text || '';
    rememberStory(l.spk,fullText);
    clearChoices();
    nextBtn.classList.add('hidden');
    stopTyping();
    if(!fullText || SETTINGS.instantText){ reveal(); return; }
    let n = 0;
    typing = true;
    setTyped(0);
    typingTimer = setInterval(()=>{
      n += 2;
      if(n >= fullText.length) reveal();
      else setTyped(n);
    }, 22);
  }
  function advance(){
    stopTyping();
    i++;
    while(i < queue.length && !lineVisible(queue[i])) i++;
    if(i >= queue.length){
      finished = true;
      if(VN_ACTIVE === ctl) VN_ACTIVE = null; // gỡ TRƯỚC onDone để onDone có thể mở đoạn thoại mới
      overlay.classList.add('hidden');
      portraitEl.classList.add('hidden'); portraitEl.dataset.want = '';
      clearChoices();
      nextBtn.onclick = null;
      box.onclick = null;
      S.paused = false;
      S.lastTick = performance.now();
      if(onDone) onDone();
      scheduleAutoSave();
      return;
    }
    showLine();
  }
  nextBtn.onclick = (e)=>{ e.stopPropagation(); if(!finished && !typing) advance(); };
  box.onclick = ()=>{
    if(finished) return;
    if(typing){ reveal(); return; }
    if(!isChoiceLine(queue[i])) advance();
  };
  const ctl = {
    /* Phím J: hiện đủ chữ nếu đang gõ, hoặc sang câu kế. Không làm gì ở dòng chờ chọn nhánh. */
    next(){
      if(finished) return false;
      if(typing){ reveal(); return true; }
      if(isChoiceLine(queue[i])) return false;
      advance();
      return true;
    },
    /* Phím Ctrl: tua qua phần còn lại, dừng tại dòng có lựa chọn để người chơi tự quyết định. */
    skip(){
      if(finished) return false;
      while(!finished){
        if(isChoiceLine(queue[i])){ if(typing) reveal(); return true; }
        advance();
      }
      return true;
    },
    /* Phím 1–4: chọn đáp án thứ n (n bắt đầu từ 0) */
    choose(n){
      if(finished || typing || !isChoiceLine(queue[i]) || !curChoices[n]) return false;
      pick(curChoices[n]);
      return true;
    }
  };
  VN_ACTIVE = ctl;
  advance();
}

/* ---- Nội dung hội thoại (VN_INTRO, VN_OUTRO, NPC_DIALOGUES, TRONG_DIALOGUE)
   đã được chuyển sang file dialogue.js — nạp trước script.js trong index.html. ---- */

/* Thay token: {P}/{Bạn} = tên người chơi · {TIU} = "THE TIU" · {ALLY}/{FOE}... lấy từ ctx.vars. Áp dụng cả cho lựa chọn. */
function fmtLines(lines, vars){
  const me = (typeof RPG!=='undefined' && RPG.getState && RPG.getState()) ? RPG.player().name : 'Bạn';
  const sub = (str)=> (str==null ? str : String(str))
    .replace(/\{P\}|\{Bạn\}/g, me)
    .replace(/\{TIU\}/g, 'THE TIU')
    .replace(/\{(\w+)\}/g, (m,k)=> (vars && vars[k]!=null) ? vars[k] : m);
  return (lines||[]).map(l=>{
    const out = Object.assign({}, l, { spk: sub(l.spk||''), text: sub(l.text||'') });
    if(l.choices) out.choices = l.choices.map(c=>Object.assign({}, c, {
      label: sub(c.label||''),
      insert: fmtLines(c.insert||[], vars)
    }));
    return out;
  });
}
/* ctx = { npcId, vars } — npcId dùng cho fx.trust; vars dùng cho {ALLY}, {FOE} */
function playDLG(lines, onDone, ctx){ playVN(fmtLines(lines, ctx && ctx.vars), onDone, ctx); }

/* ============== LOG ============== */
function addLog(msg, cls){
  S.log.unshift({msg, cls, t: formatClock(S.gameMinutes)});
  if(S.log.length>60) S.log.pop();
  renderLog();
  if(window.ExplorationUI) window.ExplorationUI.notify(msg,cls);
}
function renderLog(){
  const el = document.getElementById('logPane');
  const mobileClose=el.querySelector('.mobilePanelClose');
  el.innerHTML = '<div class="logHead">NHẬT KÝ CA TRỰC</div>';
  if(mobileClose)el.prepend(mobileClose);
  S.log.forEach(l=>{const row=document.createElement('div');row.className='entry '+(['good','warn','bad'].includes(l.cls)?l.cls:'');row.textContent='['+l.t+'] '+l.msg;el.appendChild(row);});
}

/* ============== CLOCK ============== */
function formatClock(gmin){
  const startOffset = (S && S.nightStartClockMin) || 0; // 0 (Chapter 1) hoặc 21:00=1260 (Chapter 2)
  let total = gmin + startOffset;
  let h = Math.floor(total/60);
  let m = Math.floor(total%60);
  h = h%24;
  return String(h).padStart(2,'0')+":"+String(m).padStart(2,'0');
}

function eventLabel(ev){
  return {stage:'Kiểm tra sân khấu', floors:'Bật/tắt các tầng', wire:'Nối dây điện', quiz:'Trả lời câu hỏi', wibu:'Bắt Wibu Việt Nhật', books:'Sắp xếp lại sách', bikes:'Dắt xe về đúng hàng', ball:'Tìm quả bóng lạc'}[ev]||ev;
}
/* ============== MODAL DÙNG CHUNG (tái dùng #mgModal) ============== */
/* ============== ĐIỀU KHIỂN BÀN PHÍM CHO MENU ==============
   ↑↓←→ / W A S D: chọn · Enter / Space / J / E: xác nhận · 1-9: chọn nhanh · Esc / Backspace / X: quay lại (hoặc "Rời đi") · F: tăng tốc hội thoại chiến đấu */
var KB = { cur:null };
function kbScope(){
  if(isVNOpen() || isPauseMenuOpen()) return null;
  if(isBattleActive()){
    if(!$('mgModal').classList.contains('hidden') || !$('dodgeOverlay').classList.contains('hidden')) return null;
    if(BATTLE.say) return 'say';
    if($('pkMenu').querySelector('button')) return 'menu';
    return null;
  }
  const mg = $('mgModal');
  if(!mg.classList.contains('hidden') && mg.dataset.kb==='1' && kbButtons('modal').length) return 'modal';
  return null;
}
function kbButtons(scope){
  if(scope==='modal') return Array.from($('mgBody').querySelectorAll('button')).concat(Array.from($('mgFooter').querySelectorAll('button')));
  return Array.from($('pkMenu').querySelectorAll('button'));
}
function kbSelect(btn, how){          // how: 'init' | 'key' | 'mouse'
  const prev = KB.cur;
  if(prev && prev !== btn){ prev.classList.remove('kb'); if(prev._leaveHover) prev._leaveHover(); else if(prev.onmouseleave) prev.onmouseleave(); }
  KB.cur = btn || null;
  if(!btn) return;
  btn.classList.add('kb');
  if(btn._enterHover) btn._enterHover();
  if(how==='key'){ btn.focus({preventScroll:true}); btn.scrollIntoView({ block:'nearest' }); if(btn.onmouseenter) btn.onmouseenter(); }
  else if(how==='init' && btn.dataset.hover && btn.onmouseenter) btn.onmouseenter();
  if(how!=='init'&&btn.closest('#pkMenu'))BattlePreview.show(btn);
}
function kbReset(scope){
  KB.cur = null;
  const list = kbButtons(scope || (isBattleActive() ? 'menu' : 'modal'));
  list.forEach(b=>b.classList.remove('kb'));
  const first = list.find(b=>!b.disabled && (b.closest('#mgBody') || b.dataset.default==='1')) || list.find(b=>!b.disabled);
  if(first) kbSelect(first, 'init');
}
document.addEventListener('keydown', (e)=>{
  if(e.target && e.target.id==='playerNameInput' && !e.isComposing && !e.repeat){
    if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();$('mgFooter').querySelector('[data-action="confirm"]').click();return;}
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();$('mgFooter').querySelector('[data-back]').click();return;}
  }
  if(isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
  const scope = kbScope();
  if(!scope) return;
  const k = (e.key || '').toLowerCase();
  const eat = ()=>{ e.preventDefault(); e.stopImmediatePropagation(); if(document.activeElement && document.activeElement.blur) document.activeElement.blur(); };
  const confirmKey = (k==='enter' || k===' ' || k==='j' || k==='e');

  if(scope==='say'){
    if(confirmKey){ eat(); if(!e.repeat) $('pkTextBox').click(); }
    else if(k==='f'){ eat(); if(!e.repeat) $('pkFast').click(); }
    return;
  }
  const list = kbButtons(scope);
  const enabled = list.filter(b=>!b.disabled);
  if(!enabled.length) return;
  const move = (d)=>{
    let i = enabled.indexOf(KB.cur);
    i = i < 0 ? 0 : (i + d + enabled.length) % enabled.length;
    kbSelect(enabled[i], 'key');
  };
  if(scope==='menu' && ['arrowup','w','arrowdown','s'].includes(k) &&
     getComputedStyle($('pkMenu')).display==='grid' && list.length>2){
    eat();
    const dir=k==='arrowup'||k==='w'?-1:1;
    const index=Math.max(0,list.indexOf(KB.cur)),rows=Math.ceil(list.length/2);
    for(let step=1;step<=rows;step++){
      const row=(Math.floor(index/2)+step*dir+rows)%rows;
      const col=index%2;
      const next=[list[row*2+col],list[row*2+1-col]].find(b=>b&&!b.disabled);
      if(next){kbSelect(next,'key');break;}
    }
  }
  else if(scope==='modal'&&KB.cur?.classList.contains('stageCell')&&['arrowup','w','arrowdown','s'].includes(k)){
    eat();
    const cells=Array.from(KB.cur.parentElement.children);
    const delta=k==='arrowup'||k==='w'?-5:5;
    kbSelect(cells[(cells.indexOf(KB.cur)+delta+cells.length)%cells.length],'key');
  }
  else if(k==='arrowdown' || k==='s' || k==='arrowright' || k==='d'){ eat(); move(1); }
  else if(k==='arrowup' || k==='w' || k==='arrowleft' || k==='a'){ eat(); move(-1); }
  else if(confirmKey){ eat(); if(!e.repeat){ const b = enabled.includes(KB.cur) ? KB.cur : enabled[0]; b.click(); } }
  else if(k>='1' && k<='9'){
    eat();
    const b = list[parseInt(k,10)-1];
    if(b && !b.disabled && !e.repeat) b.click();
  }
  else if(k==='escape' || k==='backspace' || k==='x'){
    const back = scope==='modal' ? list.find(b=>b.dataset.back==='1') : list.find(b=>b.classList.contains('fgoBack'));
    if(back && !back.disabled){ eat(); if(!e.repeat) back.click(); }
  }
  else if(k==='f' && scope==='menu'){ eat(); if(!e.repeat) $('pkFast').click(); }
}, true);

document.addEventListener('focusin',e=>{
  const scope=kbScope();
  if(scope && scope!=='say' && kbButtons(scope).includes(e.target)) kbSelect(e.target,'focus');
});
function isModalBack(button){
  return !!button.back || /^(Đóng|Quay lại|Rời|Ở lại|Hủy|Huỷ|Lùi lại|Tiếp tục ca|Để sau|Nhường|Từ chối|Không chọn)(?:\s|$)/i.test(button.label.replace(/^[^\p{L}]+/u,''));
}
function showModal(title, html, buttons){
  persistSave();
  const modal = $('mgModal');
  TD.keys = {};
  modal.dataset.kb = '';
  modal.dataset.minigame = '';
  delete modal.dataset.menu;
  KB.cur = null;
  modal.classList.remove('hidden');
  $('mgTitle').textContent = title;
  $('mgTimer').textContent = '';
  $('mgBody').innerHTML = html;
  const footer = $('mgFooter');
  footer.innerHTML = '';
  const actions = buttons || [];
  const defaultAction = actions.find(b=>!b.disabled);
  const declines = actions.filter(b=>b.decline || isModalBack(b));
  const accepts = actions.filter(b=>!declines.includes(b));
  const ordered = declines.length ? declines.concat(accepts.filter(b=>!b.primary),accepts.filter(b=>b.primary)) : actions;
  footer.classList.toggle('decision-pair',declines.length===1 && accepts.length===1);
  ordered.forEach(b=>{
    const el = document.createElement('button');
    el.className = 'btn' + (b.primary?' primary':'') + (b.danger?' danger':'');
    el.textContent = b.label;
    if(b.disabled) el.disabled = true;
    if(b===defaultAction) el.dataset.default='1';
    if(isModalBack(b)) el.dataset.back='1';
    if(declines.includes(b)) el.dataset.action='decline';
    else if(accepts.length===1) el.dataset.action='confirm';
    el.onclick = b.onClick || (()=>closeModal());
    footer.appendChild(el);
  });
  if(S && S.running && !isBattleActive()) S.paused = true;
  // Mọi modal đều chọn được bằng bàn phím (↑↓←→/WASD · Enter/Space/J/E · 1-9 · Esc)
  modal.dataset.kb = '1';
  kbButtons('modal').forEach(b=>b.addEventListener('mouseenter', ()=>kbSelect(b,'mouse')));
  kbReset('modal');
}
function closeModal(keepPaused){
  $('mgModal').classList.add('hidden');
  $('mgModal').dataset.kb = '';
  delete $('mgModal').dataset.menu;
  KB.cur = null;
  if(S && !keepPaused && !isBattleActive() && !VN_ACTIVE){
    S.paused = false;
    S.lastTick = performance.now();
  }
}
function isBattleActive(){ return !!(BATTLE && !BATTLE.closed); }

/* ============== MAP RENDER ============== */
const MINI_MAP_POS=window.TD_CAMPUS_POS;
const MINI_MAP_NAMES={A:'A',B:'B',C:'C',D:'D',E:'E',LIB:'TV',CANTEEN:'CT',PARK:'XE',FIELD:'SB'};
function buildMapInto(wrapId, prefix){
  const wrap = document.getElementById(wrapId);
  if(!wrap) return;
  wrap.innerHTML = '';
  // Both views use the same upright labels and rotated campus coordinates.
  wrap.classList.add('schematic');
  const position=k=>({x:MINI_MAP_POS[k][0],y:MINI_MAP_POS[k][1]});
  // Đường nối: vẽ bằng SVG theo toạ độ %, không phụ thuộc kích thước thực của khung
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS,'svg');
  svg.setAttribute('class','map-edges');
  svg.setAttribute('viewBox','0 0 100 100');
  svg.setAttribute('preserveAspectRatio','none');
  const drawn = new Set();
  ROOM_KEYS.forEach(k=>{
    ROOM_DEF[k].connects.forEach(c=>{
      const key = [k,c].sort().join('-');
      if(drawn.has(key)) return;
      drawn.add(key);
      const a = position(k), b = position(c);
      const line = document.createElementNS(NS,'line');
      line.setAttribute('x1',a.x); line.setAttribute('y1',a.y);
      line.setAttribute('x2',b.x); line.setAttribute('y2',b.y);
      line.setAttribute('class','edge-line');
      line.dataset.from=k;line.dataset.to=c;
      svg.appendChild(line);
    });
  });
  wrap.appendChild(svg);
  ROOM_KEYS.forEach(k=>{
    const def = ROOM_DEF[k];
    const node = document.createElement('div');
    node.className='room-node'+(def.safe?' savezone':'');
    node.id=prefix+'-node-'+k;
    const pos=position(k);
    node.style.left = pos.x+'%';
    node.style.top = pos.y+'%';
    node.innerHTML = `<div class="room-box">${prefix==='mini'?MINI_MAP_NAMES[k]:def.name}</div>`;
    node.title=def.name;node.dataset.room=k;
    node.setAttribute('role','button');node.setAttribute('aria-label',def.name);
    node.addEventListener('click', ()=>onRoomClick(k));
    node.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)onRoomClick(k);}});
    wrap.appendChild(node);
  });
}
function buildMap(){
  buildMapInto('mapSvgWrap','modal');
  buildMapInto('miniMapSvgWrap','mini');
}

function refreshMapInto(prefix,route){
  const wrap=$(prefix==='mini'?'miniMapSvgWrap':'mapSvgWrap');
  wrap.querySelectorAll('.edge-line').forEach(line=>{
    line.classList.toggle('guide-edge',FieldGuide.onRoute(route,line.dataset.from,line.dataset.to));
  });
  const npcRooms = {};
  RPG.NPC_ROSTER.forEach(n=>{
    const f = RPG.get(n.id);
    if(f && f.alive && !f.inParty && S.scouted[n.id]) npcRooms[S.npcRoom[n.id]] = true;
  });
  ROOM_KEYS.forEach(k=>{
    const node = document.getElementById(prefix+'-node-'+k);
    if(!node) return;
    node.classList.remove('current-marker','reachable','tiu-alert');
    node.classList.toggle('guide-next',k===route[1]);
    node.classList.toggle('guide-end',route.length>1&&k===route.at(-1));
    const ambush=S.tiuHunt?.ambush,warning=ambush&&ambush.expires>S.gameMinutes&&ambush.room===k;
    node.classList.toggle('ambush-warning',!!warning);
    node.title=ROOM_DEF[k].name+(warning?' · Nghe tiếng cào cửa, có nguy cơ mai phục':'');
    node.classList.toggle('savezone', isRoomSafe(k));
    const badge = node.querySelector('.event-badge');
    if(badge) badge.remove();
    if(k===S.playerRoom) node.classList.add('current-marker');
    else if(ROOM_DEF[S.playerRoom].connects.includes(k)) node.classList.add('reachable');
    node.tabIndex=node.classList.contains('reachable')?0:-1;
    node.setAttribute('aria-disabled',String(!node.classList.contains('reachable')));
    if(S.activeEvents[k]){
      const b = document.createElement('div');
      b.className = 'event-badge';
      b.textContent = '!';
      node.appendChild(b);
    } else if(npcRooms[k]){
      const b = document.createElement('div');
      b.className = 'event-badge';
      b.textContent = '👤';
      node.appendChild(b);
    }
  });
}
let lastMapKey='',lastMapMini=null,lastMapModal=null;
let fieldGoal=null,incidentGoal=null;
function refreshMap(){
  const route=fieldGoal?.state===S&&fieldGoal.route[0]===S.playerRoom?fieldGoal.route:[];
  const key=JSON.stringify([route,S.playerRoom,!!S.escapedRooftop,isRoomSafe('CANTEEN'),
    S.tiuHunt?.ambush&&S.tiuHunt.ambush.expires>S.gameMinutes?[S.tiuHunt.ambush.room,S.gameMinutes>=S.tiuHunt.ambush.readyAt]:null,
    Object.keys(S.activeEvents).sort(),RPG.NPC_ROSTER.map(n=>{const f=RPG.get(n.id);return [n.id,f?.alive,f?.inParty,!!S.scouted[n.id],S.npcRoom[n.id]];})]);
  const mini=$('mini-node-A'),modal=$('modal-node-A');
  if(key===lastMapKey&&mini===lastMapMini&&modal===lastMapModal)return;
  lastMapKey=key;lastMapMini=mini;lastMapModal=modal;
  RENDER_METRICS.mapPaints++;
  refreshMapInto('modal',route);
  refreshMapInto('mini',route);
  const location=$('miniMapLocation');
  if(location) location.textContent='Bạn ở '+(S.escapedRooftop?'sân thượng E':ROOM_DEF[S.playerRoom].name);
  document.querySelectorAll('#miniMapSvgWrap .edge-line').forEach(line=>line.classList.toggle('near-edge',line.dataset.from===S.playerRoom||line.dataset.to===S.playerRoom));
}


/* ============== HUD ============== */
function tiuTraceText(){
  if(S?.tiuOn&&S.tiuChase?.active){
    const focus=S.tiuHunt?.focus;
    if(focus?.left<2.9&&S.monsterRoom===S.playerRoom)return 'Tiếp tục nấp · '+Math.ceil(focus.left)+' giây';
    return 'Cắt đuôi: thêm '+Math.max(0,window.TiuHunt.escapeRooms(S)-S.tiuChase.rooms)+' lần đổi phòng';
  }
  if(S.tiuRespawnAt!=null)return S.tiuRespawnAt>=S.nightTotalMin?'Đã tan biến đến hết đêm':
    'Hồi sinh sau '+Math.max(0,Math.ceil(S.tiuRespawnAt-S.gameMinutes))+' phút';
  if(!S.tiuOn)return 'Chưa tuần tra';
  if(S.mod==='fog')return 'Vị trí bị che bởi sương mù';
  const hunt=S.tiuHunt;
  if(hunt?.focus?.kind==='search'&&hunt.focus.room===S.playerRoom&&S.monsterRoom===S.playerRoom)return 'Đang lục tìm · Hãy nấp sau vật cản';
  if(hunt?.ambush&&hunt.ambush.expires>S.gameMinutes){
    const left=Math.ceil(hunt.ambush.readyAt-S.gameMinutes);
    return 'Mai phục ở '+ROOM_DEF[hunt.ambush.room].name+' · '+(left>0?left+' phút chuẩn bị':hunt.ambush.inPosition?'Đã chặn cửa':'Đang đến');
  }
  if(hunt?.heard&&hunt.heard.expires>S.gameMinutes)return 'Đang điều tra tiếng động tại '+ROOM_DEF[hunt.heard.room].name;
  if(!S.lastSeenRoom)return 'Chưa có dấu vết';
  const age=Number.isFinite(S.lastSeenAt)?Math.max(0,Math.floor(S.gameMinutes-S.lastSeenAt)):null;
  return ROOM_DEF[S.lastSeenRoom].name+' · '+(age===null?'thời điểm chưa rõ':age===0?'vừa thấy':age+' phút trước');
}
let lastHudKey='';
function refreshHud(){
  const meNow=S&&RPG.player();
  const key=S?JSON.stringify([S.running,S.chapter,S.night,S.mod,S.ng,formatClock(S.gameMinutes),
    meNow.classId,meNow.drl,meNow.level,meNow.exp,meNow.hp,meNow.maxHp,Math.floor((S.stamina||0)*10),
    moveCost(),tiuTraceText(),!!S.tiuChase?.active,SETTINGS.shake]):'';
  if(key===lastHudKey)return;
  lastHudKey=key;RENDER_METRICS.hudPaints++;
  ['blackout','midterm','fog','bloodmoon'].forEach(m=>document.body.classList.toggle('mod-'+m, !!S && S.mod===m && S.running));
  if(!S) return;
  const me = RPG.player();
  $('clockVal').textContent = formatClock(S.gameMinutes);
  $('nightBadge').textContent = (S.chapter===2 ? 'CH.2 · ' : 'CH.1 · ') + nightName(S.chapter, S.night) + (S.mod ? ' · '+NIGHT_MODS[S.mod].icon+' '+NIGHT_MODS[S.mod].name : '') + (S.ng ? ' · NG+'+S.ng : '');
  $('nightBadge').title=$('nightBadge').textContent;

  // Khối "HP" cũ -> ĐRL của người chơi
  const hpWrap = $('hpWrap');
  let score=hpWrap.querySelector(".hud-value");
  if(!score){score=document.createElement("span");score.className="hud-value";hpWrap.replaceChildren(score);}
  if(score.textContent!==String(me.drl))score.textContent=String(me.drl);
  const hpLabel = hpWrap.parentElement && hpWrap.parentElement.querySelector('.hud-label');
  if(hpLabel) hpLabel.textContent = 'ĐRL';

  // Thanh "Mức độ hoạt động" cũ -> EXP / Level
  const need = RPG.CFG.EXP_TABLE[Math.min(RPG.CFG.MAX_LEVEL, me.level+1)];
  const base = RPG.CFG.EXP_TABLE[me.level];
  const pct = me.level>=RPG.CFG.MAX_LEVEL ? 100 : Math.round((me.exp-base)/(need-base)*100);
  $('meterLabel').textContent = me.level>=RPG.CFG.MAX_LEVEL
    ? `${RPG.CLASSES[me.classId].name.toUpperCase()} · Lv ${me.level} (TỐI ĐA)`
    : `${RPG.CLASSES[me.classId].name.toUpperCase()} · Lv ${me.level} · EXP ${me.exp}/${need}`;
  $('meterFill').style.width = pct+'%';

  // Khối "THỂ LỰC" cũ -> thanh HP của người chơi (HP được giữ lại giữa các trận)
  const st = $('staminaOuter');
  if(st){
    st.style.display = '';
    const lab = st.querySelector('.hud-label');
    const fill = $('staminaFill');
    HealthBars.update(fill, me.hp, me.maxHp, { label:lab, format:(hp,max)=>'HP '+hp+'/'+max, shakeTarget:st, shake:SETTINGS.shake });
    const critical=me.hp>0&&me.hp/me.maxHp<=.25;
    st.classList.toggle('hp-critical',critical);
    $('exploreHealthAlert').classList.toggle('hidden',!critical);
  }

  const en = $('energyOuter');
  if(en){
    const mx = RPG.CFG.STAMINA_MAX;
    const cur = Math.max(0, Math.min(mx, Math.floor((S.stamina||0)*10)/10));
    const lab = en.querySelector('.hud-label');
    if(lab) lab.textContent = 'THỂ LỰC '+cur+'/'+mx;
    const ef = $('energyFill');
    ef.style.width = (cur/mx*100)+'%';
    ef.classList.toggle('low', cur>0 && cur<=moveCost());
    ef.classList.toggle('empty', cur<=0);
    en.classList.toggle('energy-warning',cur<=moveCost());
  }

  const tiuEl = $('tiuLastSeen');
  const tiuLabelEl = $('tiuLastSeenLabel');
  if(tiuLabelEl) tiuLabelEl.textContent = S.tiuRespawnAt!=null?'THE TIU ĐÃ TAN BIẾN':S.tiuChase?.active?'THE TIU ĐANG ĐUỔI':'DẤU VẾT THE TIU';
  tiuEl.textContent=tiuTraceText();tiuEl.title=tiuEl.textContent;
  tiuEl.style.color=S.tiuChase?.active?'#ffa69a':'var(--text-dim)';
}

/* ============== ACTION PANE ============== */
let actionPaneDirty = true;
let lastNpcSig = '';
let lastExhausted = false;
let lastSafeRoom = null;
function markActionDirty(){ actionPaneDirty = true; scheduleAutoSave(); refreshBagBadge(); }

function roomDescText(def){
  if(S.escapedRooftop) return 'Gió đêm trên sân thượng tòa E. Một sinh viên bí ẩn đứng chờ bên lan can.';
  let desc = def.sub || '';
  if(def.safe && !isRoomSafe(S.playerRoom)){
    desc += (desc?' — ':'') + 'Căn tin chỉ mở cửa lúc 01:00-02:00 và 04:00-05:00.';
  }
  if(S.scavenge[S.playerRoom]){
    desc += (desc?' — ':'') + '🔧 Có vật gì đó nằm trong góc phòng...';
  }
  const npcs = getRoomNPCs(S.playerRoom);
  if(npcs.length) desc += (desc?' — ':'') + '👤 ' + npcs.map(n=>n.name).join(', ') + ' đang ở đây.';
  return desc;
}
function updateRoomDescOnly(){
  if(!S) return;
  const el = $('roomDesc');
  if(el) el.textContent = roomDescText(ROOM_DEF[S.playerRoom]);
}

function refreshActionPane(){
  if(!S) return;
  const def = ROOM_DEF[S.playerRoom];
  const safeNow = isRoomSafe(S.playerRoom);
  $('roomTitle').textContent = S.escapedRooftop ? 'SÂN THƯỢNG TÒA E' : def.name;
  let safeTag = '';
  if(def.safe) safeTag = safeNow ? '✓ KHU AN TOÀN — ĐANG MỞ CỬA' : '✕ HẾT GIỜ AN TOÀN — QUẦY VẪN MỞ';
  $('roomSafeTag').textContent = safeTag;
  $('roomSafeTag').style.color = safeNow ? 'var(--scan)' : 'var(--blood-bright)';

  const banner = $('roomBanner');
  banner.classList.toggle('safebanner', safeNow);
  const td = tdActive();
  banner.classList.toggle('td-on', td);
  const imgUrl = ROOM_IMAGES[S.playerRoom];
  banner.style.backgroundImage = td ? 'none' : (imgUrl ? `url('${imgUrl}')` : ROOM_FALLBACK_GRADIENT[S.playerRoom]);
  const resolveBtn = $('resolveBtn');
  const curEvent = S.activeEvents[S.playerRoom];
  resolveBtn.classList.toggle('show', !!curEvent && !td);
  if(curEvent){
    resolveBtn.textContent = '⚠ XỬ LÝ: '+eventLabel(def.event);
    resolveBtn.onclick = ()=>startMinigame(S.playerRoom);
  }

  const npcs = getRoomNPCs(S.playerRoom);
  const npcSprite = $('npcSprite');
  npcSprite.classList.toggle('hidden', !npcs.length || td);
  if(npcs.length){
    const m = npcs[0];
    const av = $('npcAvatar');
    av.style.background = m.avatarBg;
    av.innerHTML = '<span class="avGlyph">' + m.avatarText + '</span>' + iconTag(m, 'npcImg');
    $('npcName').textContent = m.name;
  }

  $('roomDesc').textContent = roomDescText(def);
  refreshNightBrief();

  const btnWrap = $('actionButtons');
  btnWrap.innerHTML = '';
  function makeGroup(title){
    const g = document.createElement('div'); g.className = 'actionGroup';
    const h = document.createElement('div'); h.className = 'actionGroupTitle'; h.textContent = title; g.appendChild(h);
    const row = document.createElement('div'); row.className = 'actionGroupRow'; g.appendChild(row);
    return {g, row};
  }
  function addBtn(group, label, cls, fn, disabled){
    const b = document.createElement('button');
    b.className = 'btn' + (cls ? ' '+cls : ''); b.textContent = label; b.onclick = fn;
    if(disabled) b.disabled = true;
    group.row.appendChild(b);
  }

  if(S.escapedRooftop) return;
  const moveGroup = makeGroup('DI CHUYỂN');
  const exhausted = isExhausted();
  def.connects.forEach(c=> addBtn(moveGroup, (exhausted?'😮‍💨 ':'➜ ')+ROOM_DEF[c].name, exhausted?'danger':'', ()=>movePlayer(c)));
  if(exhausted){
    const note = document.createElement('div');
    note.style.cssText = 'font-size:11px;color:var(--blood-bright);margin-top:4px;';
    note.textContent = 'Thể lực thấp — đi tiếp sẽ bị đánh lén (50% HP, skill hồi chiêu). Chờ hồi sức hoặc vào Căn tin.';
    moveGroup.g.appendChild(note);
  }
  btnWrap.appendChild(moveGroup.g);

  const itemGroup = makeGroup('VẬT PHẨM');
  if(def.safe && !td){
    addBtn(itemGroup, 'Mở quầy Căn tin', 'primary', openShop);
    addBtn(itemGroup, '🛠 Bàn chế tạo', '', openCraftBench);
  }
  if(S.scavenge[S.playerRoom] && !td){
    addBtn(itemGroup, '🔧 Nhặt '+scavengeName(S.scavenge[S.playerRoom]), 'peace', pickupScavenge);
  }
  if(itemGroup.row.children.length) btnWrap.appendChild(itemGroup.g);

  if(npcs.length && !td){
    const g = makeGroup('TƯƠNG TÁC');
    npcs.forEach(m=> addBtn(g, '💬 Gặp '+m.name, 'npc', ()=>openNPCMenu(m)));
    btnWrap.appendChild(g.g);
  }

  const me = RPG.player();
  const comp = Object.keys(RPG.COMPONENTS).map(k=>RPG.COMPONENTS[k].name+' '+(me.components[k]||0)).join(' / ');
  const party = RPG.partyAllies().map(f=>f.name).join(', ') || '—';
  $('invRow').innerHTML = `<div class="itemChip">Class: <b>${gameIcon('class',me.classId,RPG.CLASSES[me.classId].icon)} ${RPG.CLASSES[me.classId].name} Lv${me.level}</b></div>
    <div class="itemChip">Đội hình: <b>${party}</b></div>
    <div class="itemChip">Linh kiện: <b>${comp}</b></div>
    <div class="itemChip">💠 La Peace: <b>${me.laPeace||0}/${RPG.CFG.LAPEACE_NEEDED}</b>${pieceNamesHtml(me)}</div>
    <div class="itemChip">Còn sống: <b>${RPG.aliveFighters().length}/5</b></div>`;
  refreshHiddenStats();
}

function standingText(me){
  const s = RPG.standing(me);
  if(s.total===s.tied && s.total>2)return 'Cả '+s.total+' đang hòa · '+me.drl+' ĐRL';
  const gap=me.drl-Math.min(...RPG.aliveFighters().filter(f=>!f.isPlayer).map(f=>f.drl));
  const status=s.atRisk?' · Nguy cơ bị loại'+(gap<0?' · Kém '+(-gap)+' ĐRL':s.tied>1?' · Bốc thăm':' · Kém EXP')
    :gap>0?' · Hơn cuối bảng '+gap+' ĐRL':' · Hơn EXP';
  return (s.tied>1?'Đồng hạng ':'Hạng ')+s.rank+'/'+s.total+(s.total>2?status:'');
}

function nextTask(me){
  if(S.escapedRooftop)return {text:'Gặp sinh viên bí ẩn'};
  if(S.chapter===2&&S.night!==1)return {text:'Thắng trận cuối để tốt nghiệp'};
  const closest=rooms=>rooms.sort((a,b)=>roomDistance(S.playerRoom,a)-roomDistance(S.playerRoom,b))[0];
  const tasks=RPG.NPC_ROSTER.map(n=>RPG.get(n.id)).filter(f=>f.alive&&!me.bonds?.[f.id])
    .map(f=>({f,step:QUESTS[f.id]?.steps[me.quests?.[f.id]?.step]})).filter(t=>t.step);
  const jobs=tasks.map(({f,step})=>{
    const done=questStepDone(step);
    const remote=done&&canReportRemotely(f);
    let room=done?(remote?S.playerRoom:S.npcRoom[f.id]):step.room;
    let kind=done?(remote?null:'npc'):step.type==='findFriend'?'friend':null;
    if(!done&&step.type==='mob'){
      room=closest(Object.keys(S.guardians).filter(r=>!S.guardians[r].defeated));
      kind='guardian';
    }
    if(!done&&(step.type==='item'||step.type==='comp')){
      room=closest(Object.keys(S.scavenge).filter(r=>{
        const id=S.scavenge[r];
        return step.need[id]>(step.type==='item'?RPG.countItem(me,id):me.components[id]||0);
      }));
      kind='pickup';
      if(!room&&step.type==='item'){room='CANTEEN';kind='shop';}
    }
    const distance=room?roomDistance(S.playerRoom,room):Infinity;
    const text=done?(remote?'Báo cáo qua Nhật ký':'Gặp '+f.name+' · '+(ROOM_DEF[room]?.name||'Báo cáo')):
      questProgressText(step);
    return {text,room,kind:room?kind:null,questId:f.id,distance};
  }).sort((a,b)=>a.distance-b.distance);
  if(jobs[0]?.room)return jobs[0];
  if(S.chapter===2)return {text:'Sẵn sàng? Chọn Kết thúc chuẩn bị'};
  const request=Journey.request();
  if(request)return {text:'Tin nhắn từ '+request.name+' · Xem Nhiệm vụ'};
  if(me.level>=3&&!me.training)return {text:'Nhiệm vụ · Luyện kỹ năng'};
  return jobs[0]||{text:'Sống sót đến '+formatClock(S.nightTotalMin)};
}

function nearestIncident(){
  const next=Object.entries(S.activeEvents||{}).map(([room,event])=>({
    room,distance:roomDistance(S.playerRoom,room),left:Math.max(0,Math.ceil(event.deadline-S.gameMinutes))
  })).sort((a,b)=>a.distance-b.distance||a.left-b.left)[0];
  if(!next)return null;
  // A student can finish repairs before the incident itself expires.
  const event=S.activeEvents[next.room];
  for(const f of NPC_WORLD.contenders(S,next.room)){
    if(NPC_WORLD.fightFor(S,f.id))continue;
    const left=Math.max(0,Math.ceil(NPC_WORLD.repairMinutes(event)-S.npcWorld.tasks[f.id].progress));
    if(left<next.left){next.left=left;next.worker=f.id;}
  }
  return next;
}

function refreshPinnedTasks(){
  const p=RPG.player(),body=$('pinnedTaskBody');
  const actions=Journey.actions(false);
  const jobs=RPG.NPC_ROSTER.map(n=>RPG.get(n.id)).filter(f=>f.alive&&!p.bonds?.[f.id]).map(f=>{
    const quest=QUESTS[f.id],step=quest?.steps[p.quests?.[f.id]?.step];
    if(!step)return '';
    const done=questStepDone(step);
    if(done&&canReportRemotely(f))actions.push({label:'Báo cáo · '+f.name,onClick:()=>openQuestModal(RPG.get(f.id))});
    const progress=!done?questProgressText(step):canReportRemotely(f)?'Đã hoàn thành bước này':'Gặp tại '+(ROOM_DEF[S.npcRoom[f.id]]?.name||'khuôn viên')+' để báo cáo';
    const clue=done?'':step.hint||'';
    return '<li><b>'+escapeTutorialHtml(f.name)+'</b> · '+escapeTutorialHtml(quest.title)+'<br>'+escapeTutorialHtml(clue+progress)+'</li>';
  }).join('');
  const team=RPG.NPC_ROSTER.flatMap(n=>{
    const mate=NPC_WORLD.partner(S,n.id);
    return mate&&n.id<mate.id?[n.name+' + '+mate.name]:[];
  }).join(' · ');
  const bosses=Object.keys(S.guardians||{}).filter(room=>!S.guardians[room].defeated);
  const destinations=bosses.map(r=>ROOM_DEF[r].name).join(', ');
  const objective=S.chapter===2?'Trang bị '+Object.values(p.equip||{}).filter(Boolean).length+'/3':standingText(p);
  const notes=[objective,'La Peace '+(p.pieces||[]).length+'/3'];
  if(S.mod)notes.push(NIGHT_MODS[S.mod].name);
  const html='<strong>Nhiệm vụ · '+formatClock(S.nightTotalMin)+'</strong><p>'+escapeTutorialHtml(notes.join(' · '))+'</p>'+
    '<ul>'+jobs+'</ul>'+(destinations?'<p>Thử thách · '+escapeTutorialHtml(destinations)+'</p>':'')+
    (team?'<p>Nhóm NPC · '+escapeTutorialHtml(team)+'</p>':'');
  if(body.innerHTML!==html)body.innerHTML=html;
  if(bosses.includes(S.playerRoom))actions.push({label:'Tìm màn sương',onClick:()=>showModal('MÀN SƯƠNG','<p>Đến gần cổng sương trong khu vực này và nhấn E để xem thử thách.</p>',[{label:'Đóng',onClick:()=>closeModal()}])});
  const key=actions.map(a=>a.label).join('|'),host=$('pinnedTaskActions');
  if(host.dataset.key!==key){
    host.dataset.key=key;host.replaceChildren();
    actions.forEach(a=>{const b=document.createElement('button');b.className='taskAction';b.textContent=a.label;b.onclick=()=>{if(window.TiuGame.canExplore())a.onClick();};host.append(b);});
  }
  $('prepareEarlyBtn').classList.toggle('hidden',!(S.chapter===2&&S.night===1&&S.running));
}
function refreshIncidentStatus(){
  const next=S.escapedRooftop||S.final?null:nearestIncident();
  const status=$('incidentStatus');
  status.classList.toggle('hidden',!next);
  if(!next){
    incidentGoal=null;
    return;
  }
  const route=bfsPath(S.playerRoom,next.room,false);
  incidentGoal=route?{state:S,room:next.room,kind:'event',route}:null;
  const name=ROOM_DEF[next.room].name;
  const time=(next.worker?'≈ ':'')+next.left+' phút';
  if($('incidentLocation').textContent!==name)$('incidentLocation').textContent=name;
  if($('incidentTime').textContent!==time)$('incidentTime').textContent=time;
  status.title='Sự cố gần nhất · '+name+' · Còn '+time;
  status.classList.toggle('urgent',next.left<=10);
}
function refreshNightBrief(){
  const el=$('nightBrief');if(!el||!S)return;
  const me=RPG.player();
  refreshPinnedTasks();
  refreshIncidentStatus();
  const ambush=S.tiuHunt?.ambush&&S.tiuHunt.ambush.expires>S.gameMinutes?S.tiuHunt.ambush:null;
  let goal=ambush?{text:'Tránh lối có mai phục'}:nextTask(me);
  const ready=!ambush&&!S.escapedRooftop&&RPG.NPC_ROSTER.map(n=>RPG.get(n.id)).find(f=>{
    if(!f?.alive||me.bonds?.[f.id]||(!canReportRemotely(f)&&S.npcRoom[f.id]!==S.playerRoom))return false;
    const step=QUESTS[f.id]?.steps[me.quests?.[f.id]?.step];
    return step&&questStepDone(step);
  });
  if(ready)goal=canReportRemotely(ready)?{text:'Báo cáo cho '+ready.name+' · Nhiệm vụ'}:
    {text:'Gặp '+ready.name+' để báo cáo',kind:'npc',questId:ready.id,room:S.playerRoom};
  if(S.friendHunter)goal={text:'Bảo vệ Iggy · Đánh bại Lao công bóng đêm',room:'FIELD',kind:'friendBoss',questId:'TOBY'};
  const route=FieldGuide.questRoute(S,me,goal,bfsPath);
  fieldGoal=route.length?{...goal,route,state:S}:null;
  refreshMap();
  el.classList.toggle('quest-ready',!!ready&&!S.friendHunter&&!S.tiuChase?.active);
  const key=document.body.classList.contains('touch-ui')?'Chạm Tương tác':'Nhấn E';
  const hint=route[1]?'Qua cửa '+ROOM_DEF[route[1]].name+' · '+(route.length-1)+' chặng':
    route.length&&goal.kind?key+' khi đến gần':standingText(me);
  const detail=ambush?'Cảnh giác tại '+ROOM_DEF[ambush.room].name+' · Q xem cách thoát':
    route.length&&goal.kind?hint+' · '+standingText(me):hint;
  const rank=RPG.standing(me);
  el.classList.toggle('urgent',S.chapter===1&&rank.atRisk&&rank.tied<rank.total);
  const html='<div class="briefCopy"><strong>'+escapeTutorialHtml(goal.text)+'</strong><span>'+escapeTutorialHtml(detail)+'</span></div><button type="button" title="Nhật ký [Q]" aria-label="Mở nhật ký">Q</button>';
  if(el.innerHTML!==html)el.innerHTML=html;
}
function nightBriefDetails(){
  if(!S) return '';
  const me = RPG.player();
  const alive = RPG.aliveFighters();
  const unclaimed = Object.values(S.scavenge||{}).filter(isPieceScav).length;
  let goal, detail;
  if(S.chapter===1){
    goal = 'Sống sót đến hết đêm';
    detail = `Chốt sổ lúc ${formatClock(S.nightTotalMin)} · Thứ hạng ĐRL: <b>${standingText(me)}</b> · ${me.drl} ĐRL · ${me.exp} EXP<br>ĐRL bằng nhau xét EXP; bằng cả hai sẽ bốc thăm trong nhóm cuối.`;
  } else if(S.night===1){
    goal = 'Chuẩn bị cho trận quyết định';
    const foe = alive.find(f=>!f.isPlayer);
    detail = `${me.hp}/${me.maxHp} HP · ${Object.values(me.items||{}).reduce((a,b)=>a+b,0)} vật phẩm`+(foe?` · đối thủ cuối: ${foe.name} (Lv${foe.level})`:'' );
  } else {
    goal = 'Thắng trận cuối để tốt nghiệp loại Giỏi';
    detail = `${me.hp}/${me.maxHp} HP · ${me.drl} ĐRL`;
  }
  const secretTip = escapedJourneyText(me);
  const nextEvent = nearestIncident();
  const eventTip = nextEvent ? `Sự cố gần nhất: <b>${ROOM_DEF[nextEvent.room].name}</b> · ${nextEvent.worker?'dự kiến sửa xong sau':'còn'} ${nextEvent.left} phút · cách ${nextEvent.distance} chặng` : '';
  const peaceTip = (S.chapter===1 && unclaimed>0) ? `La Peace chưa nhặt: <b>${unclaimed}</b> · mảnh trên bản đồ chuyển cho đối thủ lúc 03:00` : '';
  const tiuTip = 'Dấu vết The TIU: '+tiuTraceText();
  const modTip = S.mod ? `${NIGHT_MODS[S.mod].icon} <b>${NIGHT_MODS[S.mod].name}</b> — ${NIGHT_MODS[S.mod].desc}` : '';
  const gRooms = Object.keys(S.guardians||{}).filter(r=>!S.guardians[r].defeated);
  const guardTip = gRooms.length ? `Mini-boss canh giữ: ${gRooms.map(r=>'<b>'+ROOM_DEF[r].name+'</b> ('+RPG.MOB_KINDS[S.guardians[r].kind].name+')').join(', ')}` : '';
  return `<section class="journalNight"><h3>Mục tiêu · ${goal}</h3><div>${detail}</div>${eventTip?`<div>⚠ ${eventTip}</div>`:''}${peaceTip?`<div>💠 ${peaceTip}</div>`:''}${modTip?`<div>${modTip}</div>`:''}${guardTip?`<div>⚔ ${guardTip}</div>`:''}<div>${tiuTip}</div>${S.chapter===1?'<div class="huntGuide">'+window.TiuHunt.description(S)+'</div>':''}${secretTip?`<div class="darkDetermination">✦ ${secretTip}</div>`:''}</section>`;
}

/* ---- Chỉ số ẩn (nút ⋮): Tin tưởng + thông tin đã dò được của NPC ---- */
function refreshHiddenStats(){
  const pop = $('hiddenStatsPopover');
  if(!pop || !S) return;
  const rows = RPG.NPC_ROSTER.map(n=>{
    const f = RPG.get(n.id);
    if(!f) return '';
    if(!f.alive) return `<div class="itemChip" style="opacity:.5;text-decoration:line-through;">${f.name}: ĐÃ BỊ LOẠI</div>`;
    const known = f.trust>=1 || S.scouted[n.id];
    const info = known ? ` · ${RPG.CLASSES[f.classId].name} Lv${f.level}` : '';
    const where = S.scouted[n.id] ? ` · 📍${ROOM_DEF[S.npcRoom[n.id]].name}` : '';
    return `<div class="itemChip">${f.name}${f.inParty?' (đồng đội)':''}: Tin tưởng <b>${f.trust}/${RPG.CFG.TRUST_MAX}</b>${info}${where}</div>`;
  }).join('');
  const relicRows = RPG.LAPEACE_ORDER.map(t=>{
    const p = RPG.LAPEACE_PIECES[t], o = RPG.pieceOwner(t);
    const who = o ? (o.isPlayer ? '<b style="color:var(--amber);">Bạn</b>' : o.name) : '—';
    return `<div class="itemChip">${p.icon} ${p.name}: ${who}</div>`;
  }).join('');
  pop.innerHTML = `<div class="hiddenStatsTitle">NPC</div>${rows}<div class="hiddenStatsTitle" style="margin-top:6px;">LA PEACE</div>${relicRows}`;
}

/* ============== THU GOM / CHẾ TẠO ============== */
function pickupScavenge(){
  if(!S || !S.scavenge[S.playerRoom]) return;
  const type = S.scavenge[S.playerRoom];
  const me = RPG.player();
  delete S.scavenge[S.playerRoom];
  if(isPieceScav(type)){
    const r = RPG.addLaPeace(me, type.slice(8) || null);
    const p = r.type ? RPG.LAPEACE_PIECES[r.type] : null;
    addLog('💠 Bạn nhặt được Mảnh La Peace'+(p?' — '+p.name:'')+' ('+r.count+'/'+RPG.CFG.LAPEACE_NEEDED+')!', 'good');
    markActionDirty(); refreshAll();
    if(r.unlocked && r.type) showPieceUnlock(r.type);
    return;
  }
  if(RPG.COMPONENTS[type]) RPG.addComponent(me, type, 1);
  else RPG.addItem(me, type, 1);
  addLog('🔧 Bạn nhặt được '+scavengeName(type)+' tại '+ROOM_DEF[S.playerRoom].name+'.', '');
  markActionDirty();
  refreshAll();
}
function showPieceUnlock(type){
  const p = RPG.LAPEACE_PIECES[type];
  if(!p) return;
  const extra = type==='spellBreaker'
    ? 'Chỉ parry được Ultimate, đòn thường và skill thì không. Parry đủ tốt sẽ phá giải hoàn toàn đòn đó (kể cả hiệu ứng đi kèm).'
    : type==='manaTransfer' ? 'Thanh Nộ không còn về 0 sau Ultimate mà được hồi lại '+Math.round(RPG.CFG.MANA_TRANSFER_PCT*100)+'%.'
    : 'Hiệu lực 1 lần mỗi trận đấu. Hồi sinh xong bạn được xóa mọi hiệu ứng xấu.';
  showModal(p.icon+' '+p.name.toUpperCase()+' — SỨC MẠNH MỚI', `<p style="font-size:14px;">Mảnh La Peace trao cho bạn <b>${p.name}</b>!</p>
    <p style="font-size:13px;">${p.desc}</p><p style="font-size:12px;color:var(--text-dim);">${extra}<br>Đối thủ nào đang giữ một mảnh khác, bạn có thể đánh bại để cướp mảnh đó.</p>`,
    [{label:'Tuyệt vời!', primary:true, onClick:()=>closeModal()}]);
}

/* 03:00: Mảnh La Peace nào vẫn nằm trên bản đồ (người chơi chưa nhặt) sẽ rơi vào tay 1 đối thủ ngẫu nhiên.
   Đánh bại kẻ đó để cướp lại (RPG.resolveDuel tự chuyển mảnh khi thắng). */
function dealUnclaimedPieces(){
  S.lapeaceDealt = true;
  Object.keys(S.scavenge).forEach(room=>{
    const v = S.scavenge[room];
    if(!isPieceScav(v)) return;
    delete S.scavenge[room];
    const type = v.slice(8) || RPG.unownedPieces()[0];
    const p = RPG.LAPEACE_PIECES[type];
    if(!p) return;
    const f = RPG.giveToRandomOpponent(type);
    if(f) addLog('💠 03:00 — Mảnh La Peace ('+p.name+') chưa ai nhặt đã rơi vào tay '+f.name+'! Đánh bại '+f.name+' để cướp lấy.', 'warn');
  });
  markActionDirty();
}

function openCraftBench(){
  const me = RPG.player();
  function render(){
    const compLine = bagComponentsHtml(me);
    const rows = Object.keys(RPG.RECIPES).map(id=>{
      const it = RPG.ITEMS[id], r = RPG.RECIPES[id];
      const need = Object.keys(r).map(c=>RPG.COMPONENTS[c].name+' x'+r[c]).join(', ');
      return `<div class="shopItem"><span>${gameIcon('item',id,it.icon)} ${it.name} <span style="font-size:11px;color:var(--text-dim);">(cần ${need})</span><br><span style="font-size:11px;color:var(--text-dim);">${it.desc}</span></span><button class="btn primary" data-craft="${id}" ${RPG.canCraft(me,id)?'':'disabled'}>${RPG.canCraft(me,id)?'Chế tạo':'Thiếu'}</button></div>`;
    }).join('');
    const eqRows = Object.keys(RPG.EQUIPMENT).filter(id=>RPG.EQUIPMENT[id].recipe).map(id=>{
      const e = RPG.EQUIPMENT[id], need = Object.keys(e.recipe).map(k=>RPG.COMPONENTS[k].name+' x'+e.recipe[k]).join(', ');
      const bn = [e.bonus.atk?'+'+e.bonus.atk+' ATK':'', e.bonus.def?'+'+e.bonus.def+' DEF':'', e.bonus.hp?'+'+e.bonus.hp+' HP':'', e.bonus.spd?'+'+e.bonus.spd+' SPD':'', e.bonus.crit?'+'+Math.round(e.bonus.crit*100)+'% chí mạng':'', e.bonus.sp?'+'+e.bonus.sp+' TL/lượt':''].filter(Boolean).join(', ');
      const worn = me.equip && me.equip[e.slot]===id, can = RPG.canCraftEquip(me,id);
      return `<div class="shopItem ${worn?'menuSelected':''}"><span>${e.icon} ${e.name} <span style="font-size:11px;color:var(--text-dim);">[${RPG.EQUIP_SLOTS[e.slot].name}]</span><br><span style="font-size:11px;color:var(--text-dim);">${bn} · cần ${need}</span></span>${worn?'<span style="color:var(--amber);">✓ Đang mang</span>':`<button class="btn primary" data-craftequip="${id}" ${can?'':'disabled'}>${can?'Chế tạo & mang':'Thiếu'}</button>`}</div>`;
    }).join('');
    showModal('🛠 BÀN CHẾ TẠO', `<section class="menuResources"><h2>Linh kiện hiện có</h2>${compLine}</section>${rows}<div class="menuSectionTitle">🧰 TRANG BỊ (tự mang vào ô, thay món cũ)</div>${eqRows}`, [{label:'Đóng', onClick:()=>closeModal()}]);
    document.querySelectorAll('#mgBody [data-craftequip]').forEach(b=>{
      b.onclick = ()=>{
        const id = b.getAttribute('data-craftequip');
        if(RPG.craftEquip(me, id)){ addLog('🧰 Bạn chế tạo và mang: '+RPG.EQUIPMENT[id].name+'.', 'good'); markActionDirty(); refreshAll(); render(); }
      };
    });
    document.querySelectorAll('#mgBody [data-craft]').forEach(b=>{
      b.onclick = ()=>{
        const id = b.getAttribute('data-craft');
        if(RPG.craft(me, id)){
          addLog('Bạn đã chế tạo: '+RPG.ITEMS[id].name+'.', '');
          markActionDirty(); refreshAll(); render();
        }
      };
    });
  }
  render();
}

/* ============== NGHỈ NGƠI Ở CĂN TIN: tốn 1 giờ, hồi HP ============== */
function restAtCanteen(){
  if(!S || !S.running || !isRoomSafe(S.playerRoom)) return;   // chỉ nghỉ ngơi được lúc Căn tin còn là khu an toàn
  const me = RPG.player();
  const healed = RPG.healPct(me, RPG.CFG.REST_HEAL_PCT);
  RPG.partyAllies().forEach(a=>RPG.healPct(a, RPG.CFG.REST_HEAL_PCT));
  closeModal(true);
  S.paused = false; S.lastTick = performance.now();
  const stBefore = S.stamina||0;
  S.stamina = Math.min(RPG.CFG.STAMINA_MAX, stBefore + RPG.CFG.STAMINA_REST_GAIN);
  addLog('😴 Bạn nghỉ ngơi ở Căn tin, hồi '+healed+' HP và '+Math.round(S.stamina-stBefore)+' thể lực.', 'good');
  spendTime(60, 'Nghỉ ngơi 1 giờ');
  if(S.running) refreshAll();
}

/* ============== SHOP (Căn tin) ============== */
const SHOP_ITEMS = ['bimbim','water','antidote'];
function openShop(){
  const me = RPG.player();
  const SPECIAL_ITEMS = Object.keys(RPG.ITEMS).filter(id=>RPG.ITEMS[id].special);
  function render(){
    const rows = SHOP_ITEMS.map(id=>{
      const it = RPG.ITEMS[id];
      return `<div class="shopItem"><span>${gameIcon('item',id,it.icon)} ${it.name} — ${it.price} ĐRL · ${me.drl>it.price?"Còn "+(me.drl-it.price)+" ĐRL":"Không đủ điểm"}<br><span style="font-size:11px;color:var(--text-dim);">${it.desc} (đang có ${RPG.countItem(me,id)})</span></span><button class="btn primary" data-buy="${id}" ${me.drl>it.price?'':'disabled'}>Mua</button></div>`;
    }).join('');
    // Vật phẩm đặc biệt: CHỈ hiện khi người chơi từng có ĐRL vấy bẩn (đã hạ The TIU)
    let special = '';
    if(me.taintedEver){
      special = `<p style="font-size:12px;color:#b46cff;margin-top:12px;">🖤 ĐRL VẤY BẨN: <b>${me.taintedDrl||0}</b> — chỉ đổi được vật phẩm đặc biệt dưới đây.</p>` + SPECIAL_ITEMS.map(id=>{
        const it = RPG.ITEMS[id];
        return `<div class="shopItem"><span>${gameIcon('item',id,it.icon)} ${it.name} — ${it.taintedPrice} 🖤<br><span style="font-size:11px;color:var(--text-dim);">${it.desc} (đang có ${RPG.countItem(me,id)})</span></span><button class="btn primary" data-buytaint="${id}" ${(me.taintedDrl||0)>=it.taintedPrice?'':'disabled'}>Đổi</button></div>`;
      }).join('');
    }
    const safeNow = isRoomSafe(S.playerRoom);
    const restOff = !safeNow || (me.hp>=me.maxHp && (S.stamina||0)>=RPG.CFG.STAMINA_MAX-0.5);
    showModal('QUẦY CĂN TIN', `<p style="font-size:12px;color:var(--text-dim);">Quầy mở cả đêm. ĐRL hiện có: <b>${me.drl}</b> — mua đồ sẽ <b>tiêu ĐRL</b> của bạn (luôn giữ lại ít nhất 1). Thắng trận và giải sự cố để kiếm thêm.</p>${rows}${special}
      <div class="shopItem"><span>😴 Nghỉ ngơi 1 giờ<br><span style="font-size:11px;color:var(--text-dim);">Hồi ${Math.round(RPG.CFG.REST_HEAL_PCT*100)}% HP (cả đồng đội) và ${RPG.CFG.STAMINA_REST_GAIN} thể lực, tốn 60 phút game.${safeNow?'':' <b style="color:var(--blood-bright);">Chỉ nghỉ được trong giờ an toàn.</b>'} HP: ${me.hp}/${me.maxHp} · Thể lực: ${Math.round(S.stamina||0)}/${RPG.CFG.STAMINA_MAX}</span></span><button class="btn" id="restBtn" ${restOff?'disabled':''}>Nghỉ</button></div>`, [{label:'Đóng', onClick:()=>closeModal()}]);
    const rb = $('restBtn'); if(rb) rb.onclick = restAtCanteen;
    document.querySelectorAll('#mgBody [data-buy]').forEach(b=>{
      b.onclick = ()=>{
        const id = b.getAttribute('data-buy'), it = RPG.ITEMS[id];
        if(me.drl <= it.price) return;
        me.drl -= it.price;
        S.drlSpent = (S.drlSpent||0) + it.price;   // chi tiêu không bị tính là "mất điểm" khi đồng đội xét ĐRL
        RPG.addItem(me, id, 1);
        addLog('Bạn mua '+it.name+' tại Căn tin (−'+it.price+' ĐRL).', '');
        markActionDirty(); refreshAll(); render();
      };
    });
    document.querySelectorAll('#mgBody [data-buytaint]').forEach(b=>{
      b.onclick = ()=>{
        const id = b.getAttribute('data-buytaint'), it = RPG.ITEMS[id];
        if((me.taintedDrl||0) < it.taintedPrice) return;
        me.taintedDrl -= it.taintedPrice;
        RPG.addItem(me, id, 1);
        addLog('🖤 Bạn đổi '+it.name+' bằng '+it.taintedPrice+' ĐRL vấy bẩn.', '');
        markActionDirty(); refreshAll(); render();
      };
    });
  }
  render();
}

/* ============== TÚI ĐỒ ============== */
function bagTotalCount(){
  const me = RPG.player();
  return Object.keys(me.items).reduce((a,k)=>a+me.items[k],0);
}
function refreshBagBadge(){
  const el = $('bagCountBadge');
  if(el && S) el.textContent = bagTotalCount();
}
/* ============== NHIỆM VỤ RIÊNG CỦA ĐỒNG ĐỘI ==============
   Mỗi NPC có 1 chuỗi nhiệm vụ. Hoàn thành: quà, và thành "Gắn bó"
   (không phản bội ở Chapter 2, không bỏ đội vì thiếu ĐRL, mở kết thúc tốt). */
const QUEST_TRUST = 1;
const QUESTS = {
  WIBU:  { title:'Chiếc máy chơi game hỏng', gift:{ items:{ bimbim:2 } }, steps:[
            { type:'comp',  need:{ wire:2, tape:1 }, text:'Mang cho Wibu 2 Dây điện + 1 Băng keo để sửa máy chơi game của cậu ta.' },
            { type:'tiu',   need:1,                  text:'Hạ The TIU ít nhất 1 lần để chứng minh bạn không phải kẻ yếu.' } ] },
  LINH:  { title:'Lời thề Quỷ Vương', gift:{ items:{ antidote:1, water:1 } }, steps:[
            { type:'drl',   need:35,                 text:'Có ít nhất 35 ĐRL — Quỷ Vương chỉ theo kẻ mạnh.' },
            { type:'mob',   need:2,                  text:'Hạ gục 2 mini-boss canh phòng.' } ] },
  TRONG: { title:'Phong thái chuẩn mực', gift:{ items:{ water:2 } }, steps:[
            { type:'item',  need:{ water:1, bimbim:1 }, text:'Mang cho Trọng 1 Nước + 1 Bim bim cho bữa tối "đúng chuẩn".' },
            { type:'drl',   need:55,                 text:'Có ít nhất 55 ĐRL.' } ] },
  TOBY:  { title:'Chú chó đi lạc', gift:{ items:{ bimbim:1, water:1 } }, steps:[
            { type:'findFriend', room:'FIELD', text:'Toby lạc mất Iggy. Có tiếng chó sủa trên sân bóng.' },
            { type:'protectFriend', room:'FIELD', text:'Lao công bóng đêm đang đuổi theo bạn. Hạ nó để bảo vệ Iggy!' } ] }
};
function questStepDone(step){
  const me = RPG.player();
  switch(step.type){
    case 'comp': return Object.keys(step.need).every(k=>(me.components[k]||0) >= step.need[k]);
    case 'item': return Object.keys(step.need).every(k=>RPG.countItem(me,k) >= step.need[k]);
    case 'drl':  return me.drl >= step.need;
    case 'tiu':  return (me.tiuKills||0) >= step.need;
    case 'mob':  return (me.mobKills||0) >= step.need;
  }
  return false;
}
function questProgressText(step){
  const me = RPG.player();
  switch(step.type){
    case 'comp': return Object.keys(step.need).map(k=>RPG.COMPONENTS[k].name+' '+Math.min(me.components[k]||0, step.need[k])+'/'+step.need[k]).join(', ');
    case 'item': return Object.keys(step.need).map(k=>RPG.ITEMS[k].name+' '+Math.min(RPG.countItem(me,k), step.need[k])+'/'+step.need[k]).join(', ');
    case 'drl':  return 'ĐRL '+Math.min(me.drl, step.need)+'/'+step.need;
    case 'tiu':  return 'Đã hạ TIU '+Math.min(me.tiuKills||0, step.need)+'/'+step.need;
    case 'mob':  return 'Mini-boss đã hạ '+Math.min(me.mobKills||0, step.need)+'/'+step.need;
    case 'findFriend':return 'Đến gần Iggy ở Sân bóng';
    case 'protectFriend':return 'Bảo vệ Iggy · Hạ Lao công bóng đêm trên sân';
  }
  return '';
}
function syncPersonalQuests(){
  const me=RPG.player();
  if(!me)return;
  for(const {id} of RPG.NPC_ROSTER){
    const f=RPG.get(id),q=QUESTS[id];
    if(f&&q&&me.bonds?.[id]&&me.quests?.[id]?.step>=q.steps.length&&!f.trustRewards?.personalQuest){
      rewardQuestTrust(f,true);
    }
  }
  // Unfinished parking-lot saves and new nights start at Iggy, never at a generic kill count.
  const search=me.quests?.TOBY, hunter=S.friendHunter;
  if(!friendQuestActive() || hunter?.room!=='FIELD' ||
      !Number.isFinite(hunter.x) || !Number.isFinite(hunter.y) ||
      tdSolidAt(tdMap('FIELD'),Math.floor(hunter.x),Math.floor(hunter.y))){
    delete S.friendHunter;
  }
  if(search&&!me.bonds?.TOBY){
    search.accepted=true;
    search.step=S.friendHunter?1:0;
  }
}
function rewardQuestTrust(f,restored=false){
  const gained=RPG.grantTrust(f,'personalQuest');
  const progress=f.trust+'/'+RPG.CFG.TRUST_MAX;
  addLog((restored?'📜 Bù thưởng nhiệm vụ · ':'🤝 Thưởng nhiệm vụ · ')+f.name+
    (gained?' +'+gained+' Tin tưởng ('+progress+').':' · Tin tưởng đã tối đa ('+progress+').'),'good');
  scheduleAutoSave();
}
function friendQuestActive(){
  const me=RPG.player();
  return S.playerRoom==='FIELD' && !S.final && me.quests?.TOBY && !me.bonds?.TOBY && RPG.get('TOBY')?.alive;
}
function completePersonalQuest(f){
  const me=RPG.player(),q=QUESTS[f.id];
  me.bonds??={};
  if(me.bonds[f.id])return;
  me.quests[f.id].step=q.steps.length;
  me.bonds[f.id]=true;
  rewardQuestTrust(f);
  Journey.unlock('bond');
  for(const [id,count] of Object.entries(q.gift.items))RPG.addItem(me,id,count);
  addLog('🤝 Hoàn thành "'+q.title+'"! '+f.name+' đã Gắn bó với bạn.', 'good');
}
function canReportRemotely(f){
  return f.inParty;
}
function acceptPersonalQuest(f){
  const me=RPG.player(),q=QUESTS[f.id];
  if(!me.quests?.[f.id]&&!me.bonds?.[f.id]){
    if(!q||!f.alive||!(f.trust>=QUEST_TRUST))return;
    me.quests??={};
    me.quests[f.id]={step:0,accepted:true};
    addLog('📜 Đã nhận nhiệm vụ · '+f.name+' — '+q.title+'.','good');
    refreshNightBrief();
    TD.drawDirty=true;
  }
  openQuestModal(f);
}
function openQuestModal(f){
  const q = QUESTS[f.id], me = RPG.player();
  if(!q){ addLog(f.name+' chưa có nhiệm vụ nào cho bạn.', ''); return; }
  me.quests = me.quests || {}; me.bonds = me.bonds || {};
  const st = me.quests[f.id];
  if(me.bonds[f.id]){
    showModal('📜 '+q.title, `<p style="font-size:13px;">🤝 <b>${f.name}</b> đã Gắn bó với bạn. Nhiệm vụ đã hoàn thành. Tin tưởng ${f.trust}/${RPG.CFG.TRUST_MAX}.</p>`, [{label:'Đóng', onClick:()=>closeModal()}]);
    return;
  }
  if(!st){
    addLog('Cần '+QUEST_TRUST+' điểm Tin tưởng để mở nhiệm vụ của '+f.name+'.','warn');
    return;
  }
  const index=st.step,step = q.steps[index], done = questStepDone(step);
  if(f.id==='TOBY'){
    showModal('🐾 '+q.title,'<img class="questFriend" src="'+QuestAssets.image('friend')+'" alt="Chó Iggy"><p>'+step.text+'</p><p>'+questProgressText(step)+'. Toby sẽ tự tìm đến khi Iggy an toàn.</p>',[{label:'Đóng',onClick:()=>closeModal()}]);
    return;
  }
  showModal('📜 '+q.title+' ('+(st.step+1)+'/'+q.steps.length+')', `<p style="font-size:13px;">${step.text}</p><p>Hoàn thành toàn bộ nhiệm vụ nhận +1 Tin tưởng (tối đa ${RPG.CFG.TRUST_MAX}) và Gắn bó.</p><p style="font-size:12px;color:${done?'var(--amber)':'var(--text-dim)'};">${questProgressText(step)}${done?' ✓':''}</p>`,
    [{ label: done ? '✔ Báo cáo / nộp' : 'Chưa hoàn thành', primary:true, disabled:!done, onClick:()=>{
        if(me.bonds[f.id]||st.step!==index||!questStepDone(step))return;
        if(step.type==='comp') Object.keys(step.need).forEach(k=>{ me.components[k] -= step.need[k]; });
        if(step.type==='item') Object.keys(step.need).forEach(k=>RPG.removeItem(me, k, step.need[k]));
        st.step++;
        if(st.step >= q.steps.length){
          completePersonalQuest(f);
          closeModal(true);
          const thanks='Cảm ơn cậu, '+me.name+'. Tôi sẽ nhớ chuyện này. Dù ở Chapter nào, tôi cũng không quên.';
          playDLG([{spk:f.name,text:thanks}], ()=>{ markActionDirty(); refreshAll(); });
        } else { addLog('📜 Hoàn thành bước '+st.step+' của "'+q.title+'".', 'good'); markActionDirty(); refreshAll(); openQuestModal(f); }
      } },
     { label:'Đóng', onClick:()=>closeModal() }]);
}
function openQuestLog(){
  const me = RPG.player(); me.quests = me.quests || {}; me.bonds = me.bonds || {};
  const rows = RPG.NPC_ROSTER.map(n=>{
    const f = RPG.get(n.id), q = QUESTS[n.id];
    if(!f || !q || (!me.quests[n.id]&&!me.bonds[n.id])) return '';
    if(!f.alive) return `<div class="shopItem" style="opacity:.5;"><span>${f.name}: đã bị loại</span></div>`;
    if(me.bonds[n.id]) return `<div class="shopItem menuSelected"><span>🤝 <b>${f.name}</b> — ${q.title}<br><span style="font-size:11px;color:var(--text-dim);">Hoàn thành · Gắn bó</span></span></div>`;
    const st = me.quests[n.id];
    const step = q.steps[st.step];
    return `<div class="shopItem"><span>📜 <b>${f.name}</b> — ${q.title} (${st.step+1}/${q.steps.length})<br><span style="font-size:11px;color:var(--text-dim);">${step.text}<br>${questProgressText(step)}</span></span></div>`;
  }).join('');
  const history=(STORY.history||[]).slice().reverse().map(l=>'<article class="journalLine"><small>CHƯƠNG '+l.chapter+' · ĐÊM '+l.night+' · '+escapeTutorialHtml(l.speaker)+'</small><p>'+escapeTutorialHtml(l.text)+'</p></article>').join('');
  const training=me.training==='focus'?'Tập trung · +12 Nộ mỗi kỹ năng':me.training==='flow'?'Điều hòa · Hoàn 8 TL mỗi kỹ năng':me.level>=3?'Chọn Luyện kỹ năng ở dưới để nâng cấp.':'Đạt cấp 3 để chọn hướng luyện kỹ năng.';
  const overview=nightBriefDetails()+'<div class="caseRecord">'+training+(me.curfew?' · Giới nghiêm':'')+'</div><div class="journalOverview"><span class="storyEyebrow">CHƯƠNG '+S.chapter+' · '+nightName(S.chapter,S.night)+'</span><h3>'+(S.chapter===1?'Sống sót. Tìm đồng minh. Tìm sự thật.':'Quyết định cách đối đầu với The TIU.')+'</h3><p>Nói chuyện với những người còn ở lại, hoàn thành nhiệm vụ riêng và khám phá La Peace. Các mối quan hệ và lựa chọn của bạn sẽ mở những hướng kết thúc khác nhau.</p></div>';
  const contacts=RPG.aliveFighters().filter(f=>!f.isPlayer&&me.quests[f.id]&&!me.bonds[f.id]&&canReportRemotely(f));
  const personal=rows?'<h3>Nhiệm vụ riêng</h3><p>Chọn tên bên dưới để báo cáo từ xa hoặc gặp người giao nhiệm vụ.</p>'+rows:'';
  showModal('📖 NHẬT KÝ HÀNH TRÌNH', overview+personal+npcActivityHtml()+'<h3>Lời thoại đã nghe</h3>'+(history||'<p>Chưa ghi nhận lời thoại.</p>'), [
    {label:'Đóng',onClick:()=>closeModal()},
    ...Journey.actions(),
    ...contacts.map(f=>({label:f.name,onClick:()=>openQuestModal(f)}))
  ]);
}

function isBagOpen(){ return $('mgModal') && !$('mgModal').classList.contains('hidden') && $('mgTitle').textContent.indexOf('TÚI ĐỒ')>=0; }
function closeBagModal(){ closeModal(); }

/* Dùng ngoài trận */
const BAG_MAP_USE = {
  camera: ()=>{
    RPG.NPC_ROSTER.forEach(n=>{ S.scouted[n.id] = true; });
    addLog('📷 Máy quay soi dò được vị trí, Class và Lv của mọi đối thủ còn sống.', '');
    return true;
  },
  trap: ()=>{
    S.traps[S.playerRoom] = true;
    addLog('🪤 Bạn đặt Bẫy gài tại '+ROOM_DEF[S.playerRoom].name+'.', '');
    return true;
  },
  bimbim: ()=>{
    const me = RPG.player();
    if(me.hp>=me.maxHp){ addLog('HP đã đầy, chưa cần ăn Bim Bim.', ''); return false; }
    const h = RPG.healPct(me, RPG.ITEMS.bimbim.effects[0].pct);
    addLog('🍟 Bạn ăn Bim Bim, hồi '+h+' HP.', 'good');
    return true;
  },
  tainted_bimbim: ()=>{
    const me = RPG.player();
    if(me.hp>=me.maxHp){ addLog('HP đã đầy.', ''); return false; }
    const h = RPG.healPct(me, RPG.ITEMS.tainted_bimbim.effects[0].pct);
    addLog('🖤 Bạn ăn Bim Bim Nhiễm Bẩn, hồi '+h+' HP.', 'good');
    return true;
  },
  antidote: ()=>{ addLog('Không có hiệu ứng xấu nào để giải ngoài trận.', ''); return false; }
};
function escapedJourneyText(me){
  if(!me.darkDetermination || (S.chapter===1 && S.night<2)) return '';
  if(S.escapedRooftop) return 'Sân thượng tòa E · đối mặt với ý chí của người đã trốn thoát.';
  if(me.escapedOutcome==='won') return 'The Escaped One: đã chiến thắng · nhận Will of the Escaped One.';
  if(me.escapedOutcome==='lost') return 'The Escaped One đã thở dài và biến mất. Cuộc gặp đã kết thúc.';
  if(RPG.canMeetEscapedOne(me)) return 'Dark Core đang gọi bạn tới tòa E — sân thượng có người chờ.';
  return 'Dark Determination: +25% sát thương đòn đánh, kỹ năng và triệu hồi. Hạ The TIU để tìm Dark Core.';
}
function escapedBagHtml(me){
  const core=me.items.dark_core>0 ? '<p>🖤 <b>Dark Core</b> ×1 — '+RPG.RELICS.dark_core.desc+'</p>' : '';
  const buff=me.darkDetermination ? '<p class="darkDetermination">✦ <b>Dark Determination</b> · +25% sát thương đòn đánh, kỹ năng và triệu hồi; tồn tại suốt hành trình.</p>' : '';
  const will=me.escapedWillOwned || me.escapedOutcome==='won' ? '<p>✦ <b>Will of the Escaped One</b> · Vũ khí · +24 ATK, +8 SPD, +10% chí mạng.</p><button class="btn primary" id="equipEscapedWill">'+(me.equip && me.equip.weapon==='escaped_will'?'Đang trang bị':'Trang bị Will of the Escaped One')+'</button>' : '';
  return core+buff+will;
}
function bagComponentsHtml(me){
  return '<div class="bagResources">'+Object.keys(RPG.COMPONENTS).map(k=>{
    const c = RPG.COMPONENTS[k], qty = me.components[k]||0;
    return `<div class="bagResource ${qty?'':'is-empty'}">${gameIcon('component',k,c.icon)}<span>${c.name}</span><b>${qty}</b></div>`;
  }).join('')+'</div>';
}
function openBagModal(){
  const me = RPG.player();
  const ids = Object.keys(me.items).filter(k=>me.items[k]>0 && RPG.ITEMS[k]);
  const rows = ids.length ? ids.map(id=>{
    const it = RPG.ITEMS[id];
    const mapUse = it.usable.indexOf('map')>=0 && BAG_MAP_USE[id] && id!=='antidote';
    const fullHp = (id==='bimbim' || id==='tainted_bimbim') && me.hp>=me.maxHp;
    return `<article class="bagItem"><div class="bagItemIcon" aria-hidden="true">${gameIcon('item',id,it.icon)}</div><div class="bagItemInfo"><div class="bagItemHeading"><h3>${it.name}</h3><b class="bagQuantity">×${me.items[id]}</b></div><p>${it.desc}</p><span class="bagUseHint">${mapUse?'Dùng khi khám phá':'Dùng trong combat'}</span></div>${mapUse?`<button class="btn primary" data-use="${id}" ${fullHp?'disabled':''}>${fullHp?'HP đầy':'Dùng'}</button>`:''}</article>`;
  }).join('') : '<div class="bagEmpty"><span aria-hidden="true">🎒</span><p>Túi đồ trống</p><small>Khám phá các phòng hoặc ghé Căn tin để tìm vật phẩm.</small></div>';
  const gear = Object.keys(RPG.EQUIP_SLOTS).map(sl=>{
    const slot = RPG.EQUIP_SLOTS[sl], eq = me.equip && RPG.EQUIPMENT[me.equip[sl]];
    return `<div class="bagGear ${eq?'':'is-empty'}"><span class="bagGearIcon" aria-hidden="true">${eq?eq.icon:slot.icon}</span><div><small>${slot.name}</small><b>${eq?eq.name:'Chưa trang bị'}</b></div></div>`;
  }).join('');
  const pieces = (me.pieces||[]).map(k=>RPG.LAPEACE_PIECES[k]).filter(Boolean);
  const secrets = escapedBagHtml(me);
  showModal('🎒 TÚI ĐỒ', `<div class="bagSummary"><span>Hành trang của bạn</span><span>HP <b>${me.hp} / ${me.maxHp}</b></span>${me.taintedEver?'<span>🖤 ĐRL vấy bẩn <b>'+(me.taintedDrl||0)+'</b></span>':''}</div>
    <div class="bagLayout"><section class="bagSection bagConsumables"><h2>Vật phẩm <span>${ids.length} loại</span></h2><div class="bagItems">${rows}</div></section>
    <aside class="bagSidebar"><section class="bagSection"><h2>Linh kiện <span>Chế tạo</span></h2>${bagComponentsHtml(me)}</section><section class="bagSection"><h2>Trang bị <span>Đang mang</span></h2><div class="bagGearList">${gear}</div></section></aside>
    <section class="bagSection bagPeace"><h2>💠 Mảnh La Peace <span>${me.laPeace||0} / ${RPG.CFG.LAPEACE_NEEDED}</span></h2>${pieces.length?pieces.map(p=>`<div class="bagPiece"><b>${p.icon} ${p.name}</b><p>${p.desc}</p></div>`).join(''):'<p class="bagMuted">Chưa sở hữu mảnh nào. Khám phá khuôn viên để tìm sức mạnh La Peace.</p>'}</section>
    ${secrets?'<section class="bagSection bagSecrets"><h2>Di vật & sức mạnh</h2>'+secrets+'</section>':''}</div>`, [{label:'Đóng', onClick:()=>closeModal()}]);
  const equipWill = $('equipEscapedWill');
  if(equipWill){
    equipWill.disabled = !!(me.equip && me.equip.weapon==='escaped_will');
    equipWill.onclick = ()=>{ if(RPG.equipEscapedWill(me)){ markActionDirty(); refreshAll(); openBagModal(); } };
  }
  document.querySelectorAll('#mgBody [data-use]').forEach(b=>{
    b.onclick = ()=>{
      const id = b.getAttribute('data-use');
      if(BAG_MAP_USE[id]()) RPG.removeItem(me, id, 1);
      markActionDirty(); refreshAll(); closeModal();
    };
  });
}

/* ============== MOVEMENT ============== */
function onRoomClick(k){
  if(!S || k===S.playerRoom) return;
  if(!ROOM_DEF[S.playerRoom].connects.includes(k)) return;
  if(isMapOpen()) closeMapModal();
  if(window.TiuGame.canExplore()) movePlayer(k);
}
/* Điểm vào duy nhất để đổi phòng: hiện màn hình loading rồi mới thực sự chuyển (xem LOADING KHI ĐỔI PHÒNG) */
/* Thể lực không đủ cho 1 lần đổi khu vực. KHÔNG còn chặn đi — nhưng đi lúc này sẽ bị đánh lén khi tới nơi. */
function isExhausted(){ return !!(S && !S.final && (S.stamina||0) < moveCost()); }
function movePlayer(dest, confirmed){
  if(!S || !S.running || S.paused) return false;
  if(TRAVEL.busy || !ROOM_DEF[dest] || !ROOM_DEF[S.playerRoom].connects.includes(dest)) return false;
  if(S.tiuChase?.active){
    const door=tdMap(S.playerRoom)?.exits.find(e=>e.to===dest);
    if(!door||Math.hypot(TD.x-door.x-.5,TD.y-door.y-.5)>TD_REACH){
      window.ExplorationUI?.notify('Đang bị đuổi! Hãy đến gần cửa dẫn tới '+ROOM_DEF[dest].name+'.','warn');
      return false;
    }
  }
  if(isExhausted() && !confirmed && !isRoomSafe(dest, S.gameMinutes + BASE_MOVE_COST_MIN)){
    const pct = Math.round(RPG.CFG.EXHAUST_HP_PCT*100);
    showModal('⚠ THỂ LỰC KHÔNG ĐỦ', `<p style="font-size:13px;">Thể lực còn <b>${Math.round(S.stamina||0)}</b>/${RPG.CFG.STAMINA_MAX} (cần ${moveCost()} để sang <b>${ROOM_DEF[dest].name}</b>).</p>
      <p style="font-size:12px;color:var(--blood-bright);">Nếu cố đi, bạn có thể bị <b>đánh lén</b> khi tới nơi: vào trận chỉ còn tối đa <b>${pct}% HP</b> và <b>toàn bộ skill đang hồi chiêu</b>.</p>
      <p style="font-size:11px;color:var(--text-dim);">Căn tin chỉ an toàn lúc 01:00–02:00 và 04:00–05:00. Chuyến đi mất 10 phút; cần đến nơi trong giờ an toàn, hoặc đứng nghỉ cho hồi thể lực.</p>`,
      [{ label:'Vẫn đi (chấp nhận rủi ro)', danger:true, onClick:()=>{ closeModal(); movePlayer(dest, true); } },
       { label:'Ở lại', primary:true, onClick:()=>closeModal() }]);
    return true;
  }
  startTravel(dest);
  return true;
}
function movePlayerNow(dest){
  if(!S.running || S.paused) return false;
  const from = S.playerRoom;
  const tiredMove = !S.final && (S.stamina||0) < moveCost();   // đi khi không đủ thể lực
  if(!S.final) S.stamina = Math.max(0, (S.stamina||0) - moveCost());
  S.gameMinutes += BASE_MOVE_COST_MIN;
  S.playerRoom = dest;
  window.TiuHunt.enter(S,from,dest,ROOM_DEF,{safe:isRoomSafe,log:addLog});
  const backtracking=S.tiuChase?.active&&S.tiuChase.rooms>0&&dest===S.prevRoom;
  if(WORLD_ACTORS.playerMoved(S,from,dest))addLog('The TIU đã mất dấu sau '+window.TiuHunt.escapeRooms(S)+' lần đổi phòng.', 'good');
  else if(backtracking)addLog('Hãy chọn lối khác. Quay lại ngay không giúp cắt đuôi.','warn');
  tdEnterRoom(dest, from);
  addLog('Bạn di chuyển đến '+ROOM_DEF[dest].name+'.', '');
  markActionDirty();
  advanceWorld(BASE_MOVE_COST_MIN, {isMove:true});
  if(S.running) checkEncounter();
  S.prevRoom = from;

  if(tiredMove && S.running) S.exhaustPending = true;   // sẽ bị đánh lén khi tới nơi (checkExhaustion xử lý)
  refreshAll();
  return true;
}

/* ============== ĐỒNG ĐỘI XÉT ĐRL ==============
   Mỗi PARTY_CHECK_MIN phút game, người chơi phải kiếm thêm >= PARTY_MIN_GAIN ĐRL (tiền tiêu ở căn tin không bị tính là mất).
   Không đạt -> 1 đồng đội nói lời từ biệt rồi rời đội; PARTY_LEAVE_AMBUSH (25%) quay lại đánh lén. */
function checkPartyLoyalty(){
  if(!S || S.final || !S.running) return;
  const allies = RPG.partyAllies();
  if(!allies.length){ S.partyRef = null; return; }
  if(S.partyLeavePending) return;
  const me = RPG.player(), total = me.drl + (S.drlSpent||0);
  if(!S.partyRef){ S.partyRef = { t:S.gameMinutes, total:total, warned:false }; return; }
  const el = S.gameMinutes - S.partyRef.t, gained = total - S.partyRef.total;
  if(el >= RPG.CFG.PARTY_CHECK_MIN){
    S.partyRef = { t:S.gameMinutes, total:total, warned:false };
    if(gained >= RPG.CFG.PARTY_MIN_GAIN){ addLog('🤝 Đồng đội hài lòng vì bạn vẫn kiếm được ĐRL (+'+gained+').', 'good'); return; }
    const leavers = allies.filter(a=>!(me.bonds && me.bonds[a.id]));
    if(!leavers.length){ addLog('🤝 Đồng đội Gắn bó vẫn ở lại bên bạn dù bạn kiếm ít điểm.', 'good'); return; }
    S.partyLeavePending = pick(leavers).id;
  } else if(!S.partyRef.warned && el >= RPG.CFG.PARTY_CHECK_MIN*0.6 && gained < RPG.CFG.PARTY_MIN_GAIN){
    S.partyRef.warned = true;
    addLog('💬 '+pick(allies).name+' liếc bảng điểm của bạn, có vẻ sốt ruột. Cần kiếm thêm ít nhất '+(RPG.CFG.PARTY_MIN_GAIN-gained)+' ĐRL nữa!', 'warn');
  }
}
function processPartyLeave(){
  if(!S || !S.running || S.paused || S.final || !S.partyLeavePending) return;
  if(TRAVEL.busy || isBlockingOverlayOpen()) return;
  const f = RPG.get(S.partyLeavePending);
  S.partyLeavePending = null;
  if(!f || !f.alive || !f.inParty) return;
  RPG.dismiss(f);
  S.partyRef = null;
  addLog('🚪 '+f.name+' rời đội vì bạn không kiếm thêm được ĐRL.', 'danger');
  const betray = Math.random() < RPG.CFG.PARTY_LEAVE_AMBUSH;
  playDLG((DLG.PARTY_LEAVE && DLG.PARTY_LEAVE[f.id]) || [{spk:'', text:f.name+' lặng lẽ rời khỏi đội.'}], ()=>{
    markActionDirty();
    if(betray){
      ambushBy(f,{betrayal:true});
    } else refreshAll();
  }, { npcId:f.id, vars:{ ALLY:f.name } });
}

/* ============== THẾ GIỚI: THỜI GIAN, NPC, THE TIU ============== */
function advanceWorld(minutesPassed){
  const awakeMinutes=S.tiuRespawnAt==null?minutesPassed:Math.max(0,S.gameMinutes-S.tiuRespawnAt);
  if(window.TiuHunt.respawn(S,ROOM_DEF,isRoomSafe)){
    S.nextMonsterMoveAt=tiuMoveRoll(S.night);
    ensureWorldActors();
    addLog('The TIU đã hồi sinh và bắt đầu tuần tra.','tiu');
    markActionDirty();scheduleAutoSave();
  }
  window.TiuHunt.advance(S,isRoomSafe);
  checkPartyLoyalty();
  // Hồi dần HP ngoài trận (mọi người còn sống)
  RPG.aliveFighters().forEach(f=>{if(!NPC_WORLD.fightFor(S,f.id))RPG.regen(f, f.maxHp * RPG.CFG.REGEN_PER_HOUR * minutesPassed / 60);});
  NPC_WORLD.advance(S,minutesPassed,{log:addLog,dirty:scheduleAutoSave,approach:id=>ambushBy(RPG.get(id),{opportunist:true})});
  if(!S.final){
    S.stamina = Math.min(RPG.CFG.STAMINA_MAX, (S.stamina||0) + RPG.CFG.STAMINA_REGEN_PER_MIN * minutesPassed);
  }
  if(S.tiuOn||S.tiuRespawnAt!=null)expireEvents();
  if(S.tiuOn){
    S.nextEventAt -= awakeMinutes;
    if(S.nextEventAt<=0){
      spawnEvent();
      S.nextEventAt = eventRoll(S.night);
      markActionDirty();
    }
    S.nextMonsterMoveAt -= awakeMinutes;
    let guard = 0;
    while(S.nextMonsterMoveAt<=0 && guard<6){
      moveMonster();
      S.nextMonsterMoveAt += tiuMoveRoll(S.night);
      guard++;
    }
  }
  S.nextNpcMoveAt -= minutesPassed;
  if(S.nextNpcMoveAt<=0){
    moveNPCs();
    S.nextNpcMoveAt = rand(...NPC_MOVE_EVERY);
  }
  if(!S.lapeaceDealt && !S.final){
    const start = S.nightStartClockMin || 0;
    const deadline = (((RPG.CFG.LAPEACE_DEADLINE_MIN - start) % 1440) + 1440) % 1440;   // phút game tính từ đầu đêm tới 03:00
    if(S.gameMinutes >= deadline) dealUnclaimedPieces();
  }
  if(S.gameMinutes >= S.nightTotalMin) endNight();
}

function wanderingNPCs(){
  return RPG.NPC_ROSTER.map(n=>RPG.get(n.id)).filter(f=>f && f.alive && !f.inParty);
}
function moveNPCs(){
  ensureWorldActors();
  wanderingNPCs().forEach(f=>{
    if(S.worldActors[f.id]?.panicking||NPC_WORLD.fightFor(S,f.id)||NPC_WORLD.goal(S,f.id))return;
    if(Math.random() > NPC_MOVE_CHANCE) return;
    const from = S.npcRoom[f.id];
    const to = pick(ROOM_DEF[from].connects);
    WORLD_ACTORS.plan(S,f.id,to);
  });
}
function actorEnteredRoom(id,from,to){
  if(id==='TIU'){
    if(S.playerRoom===to)addLog('The TIU vừa bước vào phòng. Tìm chỗ nấp!','tiu');
    else if(S.playerRoom===from)addLog('The TIU vừa rời phòng.','tiu');
  }else{
    const f=RPG.get(id);if(!f)return;
    if(S.traps[to]){                       // Bẫy chỉ kích hoạt khi NPC thật sự đi qua cửa.
      delete S.traps[to];
      S.npcDebuff[id] = { hpPct:RPG.ITEMS.trap.effects[0].hpPct, skipFirst:true };
      addLog('🪤 '+f.name+' dính Bẫy gài của bạn tại '+ROOM_DEF[to].name+'!', 'warn');
    }
    if(to===S.playerRoom) addLog('👤 '+f.name+' bước vào '+ROOM_DEF[to].name+'.', '');
    else if(from===S.playerRoom) addLog('👤 '+f.name+' rời khỏi '+ROOM_DEF[from].name+'.', '');
  }
  markActionDirty();
}

/* ---- The TIU (chỉ Chapter 1): tuần tra, bắt gặp -> trừ ĐRL ---- */
function bfsPath(start, goal, avoidSafe){
  if(start===goal) return [start];
  const visited = new Set([start]);
  const queue = [[start]];
  while(queue.length){
    const path = queue.shift();
    const node = path[path.length-1];
    for(const nb of ROOM_DEF[node].connects){
      if(visited.has(nb)) continue;
      if(avoidSafe && isRoomSafe(nb) && nb!==goal) continue;
      visited.add(nb);
      const newPath = path.concat([nb]);
      if(nb===goal) return newPath;
      queue.push(newPath);
    }
  }
  return null;
}

/* Khoảng cách ngắn nhất (số cạnh trên sơ đồ) giữa 2 phòng bất kỳ, không né khu an toàn
   — dùng để đo The TIU đang cách người chơi bao xa cho hiệu ứng nhạc cảnh báo. */
function roomDistance(a,b){
  if(a===b) return 0;
  const visited = new Set([a]);
  let frontier = [a], dist = 0;
  while(frontier.length){
    dist++;
    const next = [];
    for(const node of frontier){
      for(const nb of ROOM_DEF[node].connects){
        if(nb===b) return dist;
        if(visited.has(nb)) continue;
        visited.add(nb);
        next.push(nb);
      }
    }
    frontier = next;
  }
  return Infinity;
}

function moveMonster(){
  ensureWorldActors();
  const from = S.monsterRoom;
  if(S.tiuChase?.active||S.worldActors.TIU?.prey||S.tiuHunt?.focus?.kind==='search') return;
  const pending=S.worldActors.TIU?.to;
  if(pending){
    if(from===S.playerRoom)return;
    S.worldActors.TIU.to=null;
    WORLD_ACTORS.patrol(S,pending,{player:{room:S.playerRoom,x:TD.x,y:TD.y},ids:wanderingNPCs().map(f=>f.id),safe:isRoomSafe,onRoomChange:actorEnteredRoom});
    return;
  }
  let opts = ROOM_DEF[from].connects.filter(r=>!isRoomSafe(r));
  if(opts.length===0) opts = ROOM_DEF[from].connects.slice();
  let next;
  if(S.tiuLureRoom===from)delete S.tiuLureRoom;
  const huntTarget=S.tiuLureRoom||window.TiuHunt.target(S,ROOM_DEF,{safe:isRoomSafe,log:addLog});
  if(huntTarget===from)return;
  if(huntTarget || (window.TiuHunt.mode(S)===1&&!isRoomSafe(S.playerRoom)&&Math.random() < TIU_CHASE_CHANCE)){
    const path = bfsPath(from, huntTarget || S.playerRoom, true);
    next = (path && path.length>1) ? path[1] : pick(opts);
  } else next = pick(opts);
  WORLD_ACTORS.patrol(S,next,{player:{room:S.playerRoom,x:TD.x,y:TD.y},ids:wanderingNPCs().map(f=>f.id),safe:isRoomSafe,onRoomChange:actorEnteredRoom});
}
function firstSight(){
  const toby=RPG.get('TOBY');
  const here=toby?.alive&&(toby.inParty||S.npcRoom.TOBY===S.playerRoom);
  TD.touch={x:0,y:0};TD.keys={};TD.touchSprint=false;TD.drawDirty=true;
  S.firstSight='warning';
  refreshNightBrief();
  const call=here?'Toby hét lên. “Nó thấy mày rồi! Chạy mau, đừng quay lại!”':'Loa trường rè lên. “Chạy đi. Đừng quay đầu lại.”';
  showModal('THE TIU ĐÃ NHÌN THẤY BẠN',
    '<section class="firstSight"><div class="sightArt"><span>'+ROOM_DEF[S.playerRoom].name+'  /  '+formatClock(S.gameMinutes)+'</span></div>'+
    '<p>Đèn vụt tắt. Tiếng bước chân dừng ngay sau lưng bạn.</p><strong>'+call+'</strong>'+
    '<p><small>Bạn có 2,5 giây chạy trước.</small></p></section>',
    [{label:'CHẠY NGAY',primary:true,onClick:()=>{
      S.firstSight='running';
      S.tiuChase.headStart=2.5;
      closeModal();refreshNightBrief();persistSave();
    }}]);
  window.CombatAudio?.play({type:'footsteps'});
}
function finishFirstSight(caught){
  S.firstSight='done';
  delete S.tiuChase.headStart;
  if(caught){
    S.tiuChase.active=false;
    window.TiuHunt.lost(S);
    S.invulnUntil=S.gameMinutes+15;
    const hunter=S.worldActors.TIU;
    const exit=ROOM_DEF[S.playerRoom].connects.find(r=>!isRoomSafe(r));
    if(exit&&hunter)WORLD_ACTORS.plan(S,'TIU',exit);
    showModal('ĐÈN BẬT SÁNG', '<p>Tiếng chuông vang lên. The TIU khựng lại, vừa đủ để bạn thoát thân.</p>'+
      '<p>Lần này bạn không mất HP hay ĐRL. Hãy rời phòng ngay. Lần sau nếu bị bắt, bạn sẽ phải chiến đấu.</p>',
      [{label:'Tiếp tục',primary:true,onClick:()=>closeModal()}]);
  }else{
    window.ExplorationUI?.notify('Đã cắt đuôi The TIU.','good');
  }
  refreshNightBrief();
  scheduleAutoSave();
}
function checkEncounter(){
  if(S.paused || S.escapedRooftop || (S.playerRoom==='E' && RPG.canMeetEscapedOne(RPG.player()))) return;
  if(!S.tiuOn || S.gameMinutes < S.invulnUntil) return;
  if(isRoomSafe(S.playerRoom)) return;
  const player={room:S.playerRoom,x:TD.x,y:TD.y};
  const seen=WORLD_ACTORS.detect(S,player,isRoomSafe,wanderingNPCs().map(f=>f.id));
  if(seen&&S.chapter===1&&S.night===1&&!S.ng&&(S.firstSight==='armed'||S.firstSight==='warning')){
    if(tdCanControl())firstSight();
    return;
  }
  if(TD.room===S.playerRoom&&WORLD_ACTORS.touching(S,player,isRoomSafe)){
    if(S.firstSight==='running')finishFirstSight(true);
    else caughtByTIU();
  }
}
let captureTimer=null;
function clearTiuCapture(){
  if(captureTimer===null)return;
  clearTimeout(captureTimer);
  captureTimer=null;
  $('jumpscareOverlay').className='hidden';
  $('jumpscareSfxAudio').pause();
}
function caughtByTIU(){
  if(captureTimer!==null)return;
  const state=S,overlay=$('jumpscareOverlay'),monster=$('jsMonster'),quiet=reducedMotion();
  S.paused=true;
  TD.keys={};TD.touch={x:0,y:0};TD.touchSprint=false;
  if(S.tiuChase)S.tiuChase.active=false;
  window.TiuHunt.lost(S);
  S.invulnUntil=S.gameMinutes+rand(15,20);
  refreshHud();
  addLog('The TIU đã đuổi kịp bạn tại '+ROOM_DEF[S.playerRoom].name+'!', 'danger');
  if(!monster.naturalWidth)monster.src=TIU_IMAGE;
  overlay.classList.toggle('lunge',!quiet);
  overlay.classList.toggle('impact',shakeFxAllowed());
  overlay.classList.toggle('pulse',SETTINGS.flash&&!quiet);
  overlay.classList.remove('hidden');
  overlay.focus({preventScroll:true});
  // The choice must appear even when CSS animation or audio is unavailable.
  captureTimer=setTimeout(()=>{
    clearTiuCapture();
    if(S===state&&S.running)showTiuChoice();
  },quiet?450:900);
  playTiuAttack(.65);
}
function previewBattlePoints(points){
  return RPG.partyAllies().length?Math.ceil(points/2):points;
}
function showTiuChoice(){
  showModal('THE TIU ĐÃ ĐUỔI KỊP BẠN', '<p>Không còn đường chạy. Bạn phải đối mặt với The TIU.</p><p>Thua: −'+RPG.CFG.TIU_PENALTY+' ĐRL · Thắng: +'+previewBattlePoints(RPG.CFG.TIU_TAINTED_WIN)+' ĐRL vấy bẩn.</p>',[
    {label:'Đối đầu',primary:true,onClick:()=>{closeModal(true);startTiuBattle();}},
    {label:'Bỏ cuộc · Bad Ending',decline:true,danger:true,onClick:()=>{closeModal(true);giveUpToTiu();}}
  ]);
}

/* ---- ĐI KHI THIẾU THỂ LỰC: tới nơi -> thoại -> 1 người còn sống (không cùng đội) đánh lén: vào trận 50% HP, mọi skill đang hồi chiêu.
        Khu an toàn (Căn tin đang mở) hoặc không còn ai để đánh lén thì thoát. ---- */
function offerGuardian(room){
  if(!window.TiuGame.canExplore()||room!==S.playerRoom||!S.guardians?.[room]||S.guardians[room].defeated)return;
  const kind=S.guardians[room].kind,name=RPG.MOB_KINDS[kind].name;
  showModal('BÊN KIA MÀN SƯƠNG','<div class="guardianPreview"><img src="'+QuestAssets.image('fog')+'" alt="Cổng sương"><img src="'+QuestAssets.image(kind)+'" alt="'+name+'"></div><p>'+name+' · Một mini-boss · '+RPG.CFG.BATTLE_MOB_MINUTES+' phút</p><p>Thắng nhận linh kiện, EXP và ĐRL. Thua mất tối đa 3 ĐRL và bị đẩy lui.</p>',[
    {label:'Bỏ qua',onClick:()=>closeModal()},
    {label:'Bước vào màn sương',danger:true,onClick:()=>{closeModal(true);startGuardianBattle(room);}}
  ]);
}
function retreatFromRoom(){
  if(S.prevRoom && S.prevRoom !== S.playerRoom){ S.playerRoom = S.prevRoom; addLog('Bạn lùi lại '+ROOM_DEF[S.playerRoom].name+'.', ''); }
  markActionDirty(); refreshAll();
}
function startGuardianBattle(room,protectFriend=false){
  const kind=protectFriend?'janitor':S.guardians[room].kind, me = RPG.player();
  const level=Math.min(RPG.CFG.MAX_LEVEL,me.level+(S.night>1?1:0));
  const group = RPG.makeMobGroup(kind,level);
  addLog(RPG.MOB_KINDS[kind].name+' Lv'+level+'.','warn');
  if(S.ng){ group.forEach(f=>{ const o=f.statsOverride; o.hp=Math.round(o.hp*(1+0.25*S.ng)); o.atk=Math.round(o.atk*(1+0.25*S.ng)); f.hp=f.maxHp=o.hp; }); }
  S.paused = true;
  startBattle({ enemyIds:group.map(f=>f.id), enemyFighters:group, final:false, mob:true, protectFriend, guardianRoom:protectFriend?null:room });
}

// Enter from the direction of a real gate, leaving enough space for a visible approach.
function fieldEntrant(m){
  const routes=m.exits.map(e=>WORLD_ACTORS.path('FIELD',TD,e)).filter(Boolean);
  const route=routes.sort((a,b)=>b.length-a.length)[0]||[];
  const start=route[Math.min(6,route.length-2)]||route[0]||{x:TD.x,y:TD.y};
  return {room:'FIELD',...start,faceX:0,faceY:1,to:null,idle:3};
}
function meetFriend(m){
  if(!friendQuestActive()||S.friendHunter||!tdCanControl())return;
  S.friendHunter=fieldEntrant(m);
  RPG.player().quests.TOBY.step=1;
  const message='Iggy nép sau lưng bạn. Lao công bóng đêm đang đuổi tới!';
  addLog(message,'warn');
  rememberStory('Chú chó đi lạc',message);
  window.ExplorationUI?.notify(message,'warn');
  TD.drawDirty=true;
  refreshAll();
  persistSave();
}
function defendFriend(){
  if(S.friendHunter&&friendQuestActive()&&tdCanControl())startGuardianBattle('FIELD',true);
}
function updateFriendChase(m,dt){
  if(!friendQuestActive())return;
  const boss=S.friendHunter;
  if(!boss){
    const [x,y]=QuestAssets.spot(m,5);
    if(Math.hypot(TD.x-x-.5,TD.y-y-.5)<=1.2)meetFriend(m);
    return;
  }
  WORLD_ACTORS.move(boss,TD,dt*3.5);
  if(Math.hypot(boss.x-TD.x,boss.y-TD.y)<=.85)defendFriend();
}
function callToby(){
  const fight=NPC_WORLD.fightFor(S,'TOBY');
  if(fight)NPC_WORLD.interrupt(S,fight.id,addLog,'Toby bỏ dở trận đấu khi nghe tiếng Iggy sủa.');
  NPC_WORLD.release(S,['TOBY']);
  if(S.npcApproach?.id==='TOBY')delete S.npcApproach;
  S.npcRoom.TOBY='FIELD';
  NPC_WORLD.ensure(S).cooldowns.TOBY=S.gameMinutes+RPG.CFG.BATTLE_MOB_MINUTES+30;
}
function tobyRescue(bt){
  const toby=RPG.get('TOBY');
  if(!RPGCombat.rescueFriend(bt.B,toby))return false;
  callToby();
  const oldMate=RPG.partyAllies().find(f=>f!==toby);
  if(oldMate){
    RPG.dismiss(oldMate);
    addLog(oldMate.name+' giúp bạn đánh hết trận này. Toby sẽ đi cùng bạn sau trận.','good');
  }
  toby.inParty=true;
  S.partyRef=null;
  S.partyLeavePending=null;
  WORLD_ACTORS.follow(S,'TOBY',{room:'FIELD',x:TD.x,y:TD.y});
  snapDisp();renderBattle();
  const card=bt.sprites[bt.B.units.find(u=>u.f===toby).uid];
  card.scrollIntoView({block:'nearest',inline:'nearest'});
  const line='Đứng dậy nào! Mình lo bên này. Cùng đưa Iggy ra khỏi đây!';
  rememberStory(toby.name,line);
  addLog('Toby cứu bạn và gia nhập đội. Cả hai hồi lên ít nhất 50% HP.','good');
  pkSay('Toby: “'+line+'”',battleNextRound);
  return true;
}
function reuniteFriend(proceed){
  const toby=RPG.get('TOBY');
  callToby();
  if(!toby.inParty)S.worldActors.TOBY=fieldEntrant(tdMap('FIELD'));
  BATTLE.arrival={elapsed:0,proceed};
  TD.drawDirty=true;
}
function updateTobyArrival(dt){
  const arrival=BATTLE.arrival,a=S.worldActors.TOBY;
  arrival.elapsed+=dt;
  TD.drawDirty=true;
  if(Math.hypot(a.x-TD.x,a.y-TD.y)>1.25 && arrival.elapsed<2 && !reducedMotion()){
    a.moving=WORLD_ACTORS.move(a,TD,dt*5.5);
    return;
  }
  WORLD_ACTORS.follow(S,'TOBY',{room:'FIELD',x:TD.x,y:TD.y});
  delete BATTLE.arrival;
  const toby=RPG.get('TOBY');
  completePersonalQuest(toby);
  refreshHud();
  refreshNightBrief();
  playDLG([
    {spk:'IGGY',text:'Gâu! Gâu!'},
    {spk:'TOBY',text:'Iggy! Cuối cùng cũng tìm được mày rồi!'},
    {spk:'TOBY',text:'Cảm ơn cậu đã bảo vệ Iggy, '+RPG.player().name+'. Mình cứ sợ sẽ chẳng bao giờ tìm thấy nó nữa.'}
  ],arrival.proceed,{npcId:toby.id});
}
function checkExhaustion(){
  if(!S || !S.running || S.paused || S.final) return;
  if(!S.exhaustPending) return;
  if(TRAVEL.busy || isBlockingOverlayOpen()) return;   // đợi hết loading/jumpscare/hội thoại khác
  S.exhaustPending = false;
  const safe = isRoomSafe(S.playerRoom);
  const pool = safe ? [] : RPG.aliveFighters().filter(f=>!f.isPlayer && !f.inParty && !NPC_WORLD.fightFor(S,f.id)&&!NPC_WORLD.avoidsAmbush(f));
  const foe = pool.length ? pick(pool) : null;
  if(!foe){
    addLog('😮‍💨 Bạn đi khi đã kiệt sức, may mà không ai rình quanh đây.', 'warn');
    return;
  }
  addLog('😵 Bạn đi khi thiếu thể lực và bị lộ vị trí!', 'warn');
  const thought = pick(DLG.EXHAUSTED || [[{spk:'', text:'Bạn kiệt sức, không đi nổi nữa.'}]]);
  playDLG(thought, ()=> ambushBy(foe, { exhausted:true }), { vars:{ FOE: foe.name } });
}
function ambushBy(f, extra){
  extra = extra || {};
  ensureWorldActors();
  S.npcApproach={id:f.id,exhausted:!!extra.exhausted,betrayal:!!extra.betrayal,opportunist:!!extra.opportunist};
  S.paused=false;S.lastTick=performance.now();
  addLog('👣 '+f.name+' đang lần theo bạn...', 'warn');
  markActionDirty();
}
function checkNPCApproach(){
  const pending=S.npcApproach;if(!pending)return;
  const f=RPG.get(pending.id),a=S.worldActors?.[pending.id];
  if(!f||!f.alive||f.inParty){delete S.npcApproach;return;}
  if((pending.opportunist&&RPG.player().hp>RPG.player().maxHp*.65)||((pending.opportunist||pending.exhausted)&&NPC_WORLD.avoidsAmbush(f))){
    delete S.npcApproach;addLog(f.name+' bỏ ý định đánh lén khi thấy bạn đã hồi phục hoặc đủ tin cậy.','good');markActionDirty();return;
  }
  if(NPC_WORLD.fightFor(S,f.id))return;
  if(!a||a.room!==S.playerRoom||Math.hypot(a.x-TD.x,a.y-TD.y)>1.1)return;
  delete S.npcApproach;
  const extra={exhausted:pending.exhausted};
  addLog('🪤 '+f.name+(extra.exhausted ? ' đánh lén bạn khi bạn đang kiệt sức!' : ' bất ngờ đánh lén bạn!'), 'danger');
  const lines = (pending.betrayal && DLG.PARTY_LEAVE_AMBUSH?.[f.id]) || (DLG.AMBUSH && DLG.AMBUSH[f.id]) || DLG.CHALLENGE[f.id];
  playDLG(lines, ()=>startBattle(Object.assign({ enemyIds:[f.id], final:false, ambush:true }, extra)), { npcId:f.id, vars:{ FOE:f.name } });
}

/* ---- SỰ CỐ do The TIU gây ra: giải minigame kịp giờ để kiếm ĐRL ---- */
function lureTIUNear(room){
  if(!S.tiuOn)return;
  ensureWorldActors();
  if(S.monsterRoom===room){delete S.tiuLureRoom;return;}
  S.tiuLureRoom=room;
  const next=WORLD_ACTORS.roomStep(S.monsterRoom,room,isRoomSafe);
  if(next){
    if(S.monsterRoom===S.playerRoom)WORLD_ACTORS.plan(S,'TIU',next);
    S.nextMonsterMoveAt=Math.min(S.nextMonsterMoveAt,tiuMoveRoll(S.night));
  }
  addLog('The TIU bị thu hút bởi sự hỗn loạn và đang chạy về phía '+ROOM_DEF[room].name+'!','tiu');
}
function spawnEvent(){
  // Sự cố luôn phát sinh ngay tại phòng The TIU đang đứng (hoặc phòng liền kề). PARK/FIELD (noEvent) không có sự cố.
  let room = (!ROOM_DEF[S.monsterRoom].safe && !ROOM_DEF[S.monsterRoom].noEvent && !S.activeEvents[S.monsterRoom]) ? S.monsterRoom : null;
  if(!room){
    const near = ROOM_DEF[S.monsterRoom].connects.filter(k=>!ROOM_DEF[k].safe && !ROOM_DEF[k].noEvent && !S.activeEvents[k]);
    room = near.length ? pick(near) : null;
  }
  if(!room) return;
  const firstNight = S.chapter===1 && S.night===1;
  S.activeEvents[room] = {deadline: S.gameMinutes + rand(firstNight ? 90 : 70, firstNight ? 120 : 110), start: S.gameMinutes};
  addLog('⚠ The TIU gây ra sự cố tại '+ROOM_DEF[room].name+': '+eventLabel(ROOM_DEF[room].event)+'!','warn');
}
function expireEvents(){
  for(const room in S.activeEvents){
    const ev = S.activeEvents[room];
    if(S.gameMinutes >= ev.deadline){
      delete S.activeEvents[room];
      addLog('Sự cố tại '+ROOM_DEF[room].name+' đã bị bỏ lỡ!','warn');
      if(Math.random()<0.5) lureTIUNear(room);
      markActionDirty();
    }
  }
  // Sự cố dây chuyền: để quá nửa thời hạn có thể lan sang phòng liền kề
  for(const room in S.activeEvents){
    const ev = S.activeEvents[room];
    if(ev.chainChecked) continue;
    const total = ev.deadline - ev.start, elapsed = S.gameMinutes - ev.start;
    if(!(S.chapter===1 && S.night===1) && total>0 && elapsed/total >= 0.5){
      ev.chainChecked = true;
      if(Math.random() < 0.45){
        const cand = ROOM_DEF[room].connects.filter(r=>!ROOM_DEF[r].safe && !ROOM_DEF[r].noEvent && !S.activeEvents[r]);
        if(cand.length){
          const spread = pick(cand);
          S.activeEvents[spread] = {deadline: S.gameMinutes + rand(45,70), start: S.gameMinutes, chainedFrom: room};
          addLog('🔥 Sự cố dây chuyền! '+ROOM_DEF[room].name+' quá tải và lan sự cố sang '+ROOM_DEF[spread].name+'!', 'danger');
          markActionDirty();
        }
      }
    }
  }
}

/* ============== NPC: GẶP GỠ & TƯƠNG TÁC ============== */
function getRoomNPCs(room){
  if(!S || !S.running) return [];
  if(S.escapedRooftop && room==='E') return [Object.assign({id:'TheEscapedOne',key:'TheEscapedOne',name:'SINH VIÊN BÍ ẨN'},NPC_META.TheEscapedOne)];
  return RPG.NPC_ROSTER.map(n=>RPG.get(n.id)).filter(f=>f?.alive&&(f.inParty?S.playerRoom:S.npcRoom[f.id])===room).map(f=>
    Object.assign({ key:f.id, id:f.id, name:f.name.toUpperCase(), inParty:f.inParty }, NPC_META[f.id]));
}

function openNPCMenu(meta){
  const activeFight=NPC_WORLD.fightFor(S,meta.id);if(activeFight){openNpcBattle(activeFight.id);return;}
  const f = RPG.get(meta.id), me = RPG.player();
  const esc = escapeTutorialHtml;
  const known = f.inParty || f.trust>=1 || S.scouted[f.id];
  const trust = Math.max(0,Math.min(RPG.CFG.TRUST_MAX,Math.floor(f.trust||0)));
  const hpPercent = Math.max(0,Math.min(100,f.maxHp>0?f.hp/f.maxHp*100:0));
  const personality = NPC_WORLD.personality(f.id);
  const working = !f.inParty && NPC_WORLD.contenders(S,S.playerRoom).some(n=>n.id===f.id);
  const info = known
    ? gameIcon('class',f.classId,RPG.CLASSES[f.classId].icon)+'<span>'+esc(RPG.CLASSES[f.classId].name)+' <b>Lv'+f.level+'</b></span>'
    : '<span class="npcUnknownMark" aria-hidden="true">?</span><span>Chưa rõ Class &amp; cấp độ<small>Nói chuyện hoặc dùng Máy quay soi để tìm hiểu.</small></span>';
  const heldHtml = (f.pieces||[]).length
    ? '<div class="npcHeld"><span class="npcSectionLabel">MẢNH LA PEACE</span><p>'+f.pieces.map(k=>esc(RPG.LAPEACE_PIECES[k].name)).join(' · ')+'</p>'+(f.inParty?'':'<small>Đánh bại để đoạt mảnh.</small>')+'</div>' : '';
  const body = '<section class="npcProfile" aria-label="Hồ sơ nhân vật">'+
    '<div class="npcIdentity"><div class="npcPortrait" aria-hidden="true"><span>'+esc(f.name.slice(0,1))+'</span>'+iconTag(NPC_META[f.id],'npcPortraitImage')+'</div>'+
    '<div><span class="npcSectionLabel">'+(f.inParty?'ĐỒNG ĐỘI':'NGƯỜI SỐNG SÓT')+'</span><h2>'+esc(f.name)+'</h2><p class="npcTitle">'+esc(f.title)+'</p></div></div>'+
    '<div class="npcClassInfo'+(known?'':' is-unknown')+'">'+info+'</div>'+
    '<div class="npcVitals"><div class="npcHealth"><div><span>Sinh lực</span><b>'+f.hp+' <span>/ '+f.maxHp+'</span></b></div><div class="npcHealthTrack" role="meter" aria-label="Sinh lực" aria-valuemin="0" aria-valuemax="'+f.maxHp+'" aria-valuenow="'+Math.max(0,Math.min(f.maxHp,f.hp))+'"><span class="'+(hpPercent<=25?'is-low':'')+'" style="width:'+hpPercent+'%"></span></div></div>'+
    '<div class="npcTrust"><div><span>Tin tưởng</span><b>'+trust+' <span>/ '+RPG.CFG.TRUST_MAX+'</span></b></div><div class="npcTrustMarks" aria-hidden="true">'+Array.from({length:RPG.CFG.TRUST_MAX},(_,i)=>'<span class="'+(i<trust?'is-filled':'')+'">◆</span>').join('')+'</div></div></div>'+
    '<dl class="npcStats"><div><dt>ĐRL</dt><dd>'+f.drl+'</dd></div><div><dt>EXP</dt><dd>'+f.exp+'</dd></div><div><dt>Thắng / Thua</dt><dd>'+(f.npcStats?.wins||0)+' <span>/ '+(f.npcStats?.losses||0)+'</span></dd></div><div><dt>Sự cố đã xử lý</dt><dd>'+(f.npcStats?.events||0)+'</dd></div></dl>'+
    '<div class="npcPersonality"><span class="npcSectionLabel">TÍNH CÁCH · '+esc(personality.name)+'</span><p>'+esc(personality.text)+'</p></div>'+
    '<div class="npcMemory"><span class="npcSectionLabel">KÝ ỨC VỀ BẠN</span><p>'+esc(NPC_WORLD.memoryText(f))+'</p></div>'+heldHtml+'</section>';
  const rc = RPG.canRecruit(f);
  const paths = {
    talk:'<path d="M4 4h16v12H9l-5 4V4Z"/><path d="M8 8h8M8 12h5"/>',
    duel:'<path d="m4 3 8 8m8-8-8 8M3 3l1 5 4-4-5-1Zm18 0-1 5-4-4 5-1ZM5 15l4 4m6-4 4 4M3 21l7-7m11 7-7-7"/>',
    betray:'<path d="M12 21 4 13C-2 6 7 1 12 7c5-6 14-1 8 6l-8 8ZM12 7l-2 5 4 1-2 8"/>',
    recruit:'<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3m4-12v8m-4-4h8"/>',
    quest:'<path d="M6 3h12v18H6zM9 7h6M9 11h6M9 15h3"/>',
    incident:'<path d="m14 4 6 6M4 20l8-8m-2-7a6 6 0 0 0 8 8l4-4-5 1-3-3 1-5-5 3Z"/>'
  };
  const actions = [
    {id:'talk',label:'Nói chuyện',sub:S.talked[f.id]?(f.inParty?'Trò chuyện thêm · giữ nguyên Tin tưởng':'Hôm nay đã trò chuyện'):'Tìm hiểu đối phương · tăng Tin tưởng',primary:true,disabled:!f.inParty&&!!S.talked[f.id],onClick:()=>npcTalk(f)},
    ...(!f.inParty?[
    {id:'duel',label:working?'Đánh lén':'Khiêu chiến',sub:working?'Giảm 25% HP địch · suy yếu 2 lượt':S.duelDone[f.id]?'Hôm nay đã khiêu chiến':'Thắng trận sẽ giảm 1 Tin tưởng',danger:true,disabled:!working&&!!S.duelDone[f.id],onClick:()=>working?npcSneakAttack([f.id],S.playerRoom):npcChallenge(f)},
    {id:'recruit',label:'Mời vào đội',sub:rc.ok?'Đi cùng bạn · chia đôi ĐRL và EXP khi thắng':rc.reason==='trust'?'Cần Tin tưởng '+RPG.CFG.RECRUIT_TRUST+' / '+RPG.CFG.TRUST_MAX:'Đội hình đã đầy',disabled:!rc.ok,onClick:()=>npcRecruit(f)}
    ]:[]),
    {id:'quest',label:'Nhiệm vụ riêng',sub:me.bonds?.[f.id]?'Đã Gắn bó':me.quests?.[f.id]?QUESTS[f.id].title:trust>=QUEST_TRUST?'Nhận nhiệm vụ':'Cần '+QUEST_TRUST+' điểm Tin tưởng',disabled:trust<QUEST_TRUST&&!me.quests?.[f.id]&&!me.bonds?.[f.id],onClick:()=>acceptPersonalQuest(f)},
    ...(f.inParty?[{id:'betray',label:'Phản bội',sub:'Đánh lén · mất 50% HP hiện tại',danger:true,onClick:()=>betrayAlly(f)}]:[]),
    ...(working?[{id:'incident',label:'Tranh chấp sự cố',sub:'Tham gia xử lý sự cố tại đây',onClick:()=>startMinigame(S.playerRoom)}]:[])
  ];
  showModal('GẶP GỠ · '+ROOM_DEF[S.playerRoom].name,body,actions.concat({label:'Rời đi',back:true,onClick:()=>closeModal()}));
  const modal=$('mgModal'),footer=$('mgFooter');
  modal.dataset.menu='npc';
  const buttons=Array.from(footer.querySelectorAll('button'));
  const list=document.createElement('div');
  list.className='npcActionList';
  actions.forEach((action,i)=>{
    const button=buttons.find(b=>b.textContent===action.label);
    button.classList.add('npcAction');
    button.dataset.npcAction=action.id;
    button.innerHTML='<span class="npcActionIcon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">'+paths[action.id]+'</svg></span><span class="npcActionText"><strong>'+esc(action.label)+'</strong><small>'+esc(action.sub)+'</small></span><kbd aria-hidden="true">'+(i+1)+'</kbd>';
    list.appendChild(button);
  });
  const back=buttons.find(b=>b.dataset.back==='1');
  back.classList.add('npcLeave');
  back.innerHTML='<span>Rời đi</span><kbd aria-hidden="true">Esc</kbd>';
  footer.innerHTML='<div class="npcActionHeading"><span class="npcSectionLabel">CHỌN TƯƠNG TÁC</span><span>'+(working?'Đang xử lý sự cố':'')+'</span></div>';
  if(working){
    const warning=document.createElement('p');
    warning.className='npcIncidentNote';
    warning.textContent='Đối phương đang mất cảnh giác. Đánh lén làm giảm 25% HP hiện tại và 25% Công/Thủ trong 2 lượt đầu.';
    footer.appendChild(warning);
  }
  footer.appendChild(list);
  const hint=document.createElement('p');
  hint.className='npcKeyHint';
  hint.innerHTML='<span><kbd>↑</kbd><kbd>↓</kbd> Chọn</span><span><kbd>Enter</kbd> Xác nhận</span><span><kbd>1–'+actions.length+'</kbd> Chọn nhanh</span>';
  footer.appendChild(hint);
  footer.appendChild(back);
  kbReset('modal');
}
/* Chọn cảnh nói chuyện: 4 cảnh chính theo thứ tự cốt truyện, sau đó xoay vòng TALK_REPEAT */
function pickTalkLines(f){
  const st = STORY.stage[f.id] || 0;
  STORY.stage[f.id] = st + 1;
  const main = DLG.TALK[f.id];
  if(st < main.length) return main[st];
  const rep = (DLG.TALK_REPEAT || {})[f.id];
  if(rep && rep.length) return rep[(st - main.length) % rep.length];
  return main[main.length-1];
}
function npcTalk(f){
  closeModal(true);
  if(f.inParty&&S.talked[f.id]){
    const chats=DLG.TALK_REPEAT[f.id];
    const index=f.partyChatIndex||0;
    f.partyChatIndex=(index+1)%chats.length;
    playDLG(chats[index],()=>refreshAll(),{npcId:f.id,partyChat:true});
    return;
  }
  const trust = RPG.talk(f);
  S.talked[f.id] = true;
  Journey.unlock(f.id);
  const lines = pickTalkLines(f).slice();
  const note=STORY.flags['receipt_'+f.id];
  if(note && !STORY.flags['recalled_'+f.id]){
    lines.unshift({spk:f.name,text:note==='returned'?'Tờ phiếu hôm trước giúp mình trụ lại. Cảm ơn cậu.':'Mình vẫn nhớ tờ phiếu cậu nhận thay mình đấy.'});
    STORY.flags['recalled_'+f.id]=true;
  }
  addLog('💬 Bạn nói chuyện với '+f.name+' (Tin tưởng '+trust+'/'+RPG.CFG.TRUST_MAX+').', '');
  playDLG(lines, ()=>{ markActionDirty(); refreshAll(); }, { npcId:f.id });
}
function npcRecruit(f){
  closeModal(true);
  const r = RPG.recruit(f);
  if(r.ok){
    NPC_WORLD.release(S,[f.id]);
    if(S.npcApproach?.id===f.id)delete S.npcApproach;
    WORLD_ACTORS.follow(S,f.id,{room:S.playerRoom,x:TD.x,y:TD.y});
    S.partyRef = { t:S.gameMinutes, total:RPG.player().drl + (S.drlSpent||0), warned:false };
    addLog('🤝 '+f.name+' đi cùng bạn. Thắng trận chia đôi ĐRL và EXP. Nhấn E hoặc chạm Tương tác để trò chuyện.', 'good');
    playDLG(DLG.RECRUIT[f.id], ()=>{ markActionDirty(); refreshAll(); }, { npcId:f.id });
  } else {
    playDLG(DLG.RECRUIT_REFUSE[f.id], ()=>refreshAll(), { npcId:f.id });
  }
}
function betrayAlly(f){
  if(!f.alive||!f.inParty||isBattleActive())return;
  const name=escapeTutorialHtml(f.name);
  showModal('PHẢN BỘI ĐỒNG MINH', '<p>Bạn có muốn đánh lén <b>'+name+'</b>?</p>'+
    '<p>'+name+' sẽ rời đội và bắt đầu trận đấu với một nửa HP hiện tại.</p>'+
    '<div class="caseRecord">HP '+f.hp+' → '+RPGCombat.betrayalHP(f.hp)+' · '+RPG.CFG.BATTLE_AMBUSH_MINUTES+' phút</div>',[
    {label:'Hủy',back:true,onClick:()=>openNPCMenu(f)},
    {label:'Phản bội',danger:true,onClick:()=>{
      if(!f.inParty||!f.alive||VN_ACTIVE||isBattleActive())return;
      closeModal(true);
      playDLG(DLG.BETRAY_ALLY[f.id],()=>startBattle({enemyIds:[f.id],betrayAlly:true}),{npcId:f.id});
    }}
  ]);
}
function npcChallenge(f){
  if(f.inParty||S.duelDone[f.id])return;
  closeModal(true);
  const win=previewBattlePoints(RPG.duelPoints(f).gain),loss=RPG.duelPoints(RPG.player()).lost;
  const tips={fighter:'Đừng đánh thường khi đối thủ dùng Phản đòn.',mage:'Màn chắn giảm 30% sát thương trực tiếp ở lượt đầu. Để dành đòn mạnh.',healer:'Đề phòng Độc cộng dồn. Mang Thuốc giải hoặc dùng Phòng thủ nếu là Đấu Sĩ.',assassin:'Đối thủ nhanh và dồn sát thương. Canh Phòng thủ khi thấy Ultimate.',summoner:'Hạ thực thể để xóa Ấn Khế Ước. Dùng đòn diện rộng để vượt khiêu khích của Hộ Vệ.'};
  const advice=f.trust>=1||S.scouted[f.id]?RPG.CLASSES[f.classId].name+' · '+tips[f.classId]:'Chưa rõ Class. Hãy trò chuyện để tăng Tin tưởng hoặc dùng Máy quay soi.';
  showModal('XÁC NHẬN KHIÊU CHIẾN', '<p>'+escapeTutorialHtml(f.name)+' · Lv'+f.level+' · '+f.drl+' ĐRL</p><div class="caseRecord">Thắng +'+win+' ĐRL · Thua −'+loss+' ĐRL · '+RPG.CFG.BATTLE_MINUTES+' phút</div><p>'+advice+'</p><p>Thắng giảm 1 Tin tưởng. HP được giữ lại, tuần tra và hạn sự cố vẫn tiến lên.</p>', [
    {label:'Bắt đầu trận đấu', primary:true, onClick:()=>{
      closeModal(true);
      playDLG(DLG.CHALLENGE[f.id], ()=>startBattle({ enemyIds:[f.id], final:false,challenge:true }), { npcId:f.id });
    }},
    {label:'Để sau', onClick:()=>closeModal()}
  ]);
}
function npcSneakAttack(ids,room){
  const workers=NPC_WORLD.contenders(S,room).map(f=>f.id);
  const targets=ids.filter(id=>workers.includes(id));
  if(!targets.length)return;
  closeModal(true);
  startBattle({enemyIds:targets,playerSneak:true,incidentRoom:room});
}

function openNpcBattle(id){
  const fight=NPC_WORLD.ensure(S).battles.find(b=>b.id===id);if(!fight)return;
  const rows=fight.ids.map(key=>{const f=RPG.get(key),u=fight.snapshot.units.find(u=>u.fighterId===key);return '<div class="npcFightCard">'+iconTag(NPC_META[key])+'<div><b>'+f.name+'</b><p>Lv'+f.level+' · HP '+u.hp+'/'+u.maxHp+' · '+f.drl+' ĐRL</p><p>Nộ '+u.rage+' · TL '+u.sp+'</p></div></div>';}).join('');
  const last=fight.snapshot.log.slice(-3).map(e=>'<p>'+escapeTutorialHtml(e.msg)+'</p>').join('');
  showModal('⚔ HAI NPC ĐANG GIAO CHIẾN', '<div class="npcFightPair">'+rows+'</div><p>Lượt '+fight.snapshot.round+' · '+(fight.reason==='incident'?'Đang tranh quyền xử lý sự cố.':'Đang đối đầu giành ĐRL.')+'</p><p>Úp sọt sẽ khiến cả hai quay sang đánh bạn. HP, Nộ, thể lực chiến đấu, hồi chiêu và triệu hồi hiện tại của họ được giữ nguyên.</p><div class="npcFightLog">'+last+'</div>',[
    {label:'Úp sọt cả hai',danger:true,onClick:()=>{
      const interrupted=NPC_WORLD.interrupt(S,id,addLog);if(!interrupted)return;
      closeModal(true);startBattle({enemyIds:interrupted.ids,gank:true,enemySnapshot:interrupted.snapshot,incidentRoom:interrupted.reason==='incident'?interrupted.room:null});
    }},
    {label:'Rời đi',primary:true,onClick:()=>closeModal()}
  ]);
}
function npcActivityHtml(){
  const w=NPC_WORLD.ensure(S);
  return '<section class="npcActivity"><h3>Hoạt động NPC · dữ liệu đã lưu</h3>'+RPG.NPC_ROSTER.map(n=>{
    const f=RPG.get(n.id),fight=NPC_WORLD.fightFor(S,n.id),task=w.tasks[n.id];
    const action=!f.alive?'Đã bị loại':f.inParty?'Đồng đội':fight?'⚔ Đang giao chiến':NPC_WORLD.describeTask(S,f.id);
    return '<div class="npcActivityRow"><b>'+f.name+'</b><span>Lv'+f.level+' · EXP '+f.exp+' · HP '+f.hp+'/'+f.maxHp+' · '+f.drl+' ĐRL</span><small>'+NPC_WORLD.personality(f.id).name+' · '+action+' · '+(f.npcStats?.wins||0)+' thắng / '+(f.npcStats?.losses||0)+' thua · '+(f.npcStats?.events||0)+' sự cố</small></div>';
  }).join('')+'</section>';
}
let incidentConsent=null;
function openIncidentContest(room,contenders){
  const ids=contenders.map(f=>f.id),names=contenders.map(f=>f.name).join(' và ');
  const reward=Math.round((4+S.night*2)*(S.mod==='midterm'?1.5:1));
  const share=Math.ceil(reward/(ids.length+1));
  showModal('🔧 TRANH CHẤP SỰ CỐ','<p>'+escapeTutorialHtml(names)+' đang sửa. “Cùng làm nhé? Chúng ta chia điểm.”</p><div class="caseRecord">Sửa chung thành công · Bạn +'+share+' ĐRL trong tổng '+reward+' ĐRL</div><p>Đánh lén làm đối thủ mất 25% HP hiện tại và giảm 25% Công/Thủ trong hai lượt. Trận tốn '+RPG.CFG.BATTLE_AMBUSH_MINUTES+' phút. Bạn vẫn phải sửa kịp hạn và họ sẽ nhớ việc này.</p>',[
    {label:'Cùng sửa · chia thưởng',primary:true,onClick:()=>{closeModal(true);incidentConsent={room,shared:ids};startMinigame(room);}},
    {label:'Đánh lén giành quyền',danger:true,onClick:()=>npcSneakAttack(ids,room)},
    {label:'Nhường cho NPC',onClick:()=>closeModal()}
  ]);
}


/* ============== TICK LOOP (thời gian thực) ============== */
const RENDER_METRICS={frames:0,hudPaints:0,mapPaints:0,uiPasses:0,canvasPaints:0,resizes:0};
let rafId = null;
let lastActionRebuild = 0;
function tick(now){
  if(S && S.running && !S.paused && !document.hidden && !TRAVEL.busy){
    const dtReal = Math.min(1000, now - S.lastTick);
    S.lastTick = now;
    const dGameMin = dtReal / realMsPerGameMin();
    if(dGameMin>0){
      S.gameMinutes += dGameMin;
      advanceWorld(dGameMin);
      if(S && S.running){
        processEscapedEncounter();
        checkEncounter();
        checkExhaustion();
        processPartyLeave();
        if(now-(tick.lastUi||0)>=100){
          refreshHud();refreshMap();tick.lastUi=now;
        }
        const safeNow=isRoomSafe(S.playerRoom);
        if(safeNow!==lastSafeRoom){lastSafeRoom=safeNow;actionPaneDirty=true;}
        const exNow = isExhausted();
        if(exNow !== lastExhausted){ lastExhausted = exNow; actionPaneDirty = true; }
        const sig = getRoomNPCs(S.playerRoom).map(n=>n.id).join(',');
        if(sig !== lastNpcSig){ lastNpcSig = sig; actionPaneDirty = true; }
        if(actionPaneDirty){
          refreshActionPane();
          actionPaneDirty = false;
          lastActionRebuild = now;
        } else if(now - lastActionRebuild > 1000){
          updateRoomDescOnly();
          refreshNightBrief();
          lastActionRebuild = now;
        }
      }
    }
  } else if(S){
    S.lastTick = now;
  }
  tdLoop(now);
  rafId = requestAnimationFrame(tick);
}

/* ---- BAD ENDING: bỏ cuộc khi bị The TIU bắt ---- */
function recordBadEnding(key){
  try{
    const storage = saveStorage();
    const got = JSON.parse(storage.getItem('tiu_bad_endings')||'[]');
    if(got.indexOf(key)<0){ got.push(key); storage.setItem('tiu_bad_endings', JSON.stringify(got)); }
    return got.length;
  }catch(e){ return 1; }
}
function giveUpToTiu(){
  const me = RPG.player(), allies = RPG.partyAllies();
  const T = t=>({spk:'THE TIU', text:t}), N = t=>({spk:'', text:t});
  const lines = [
    N('Bạn buông vũ khí. The TIU không tấn công — nó chỉ đứng đó, rồi nhẹ nhàng đặt bàn tay lạnh lên trán bạn.'),
    T('Bỏ cuộc cũng là một lựa chọn. Tôi tôn trọng điều đó.'),
    {spk:me.name, text:'Mình mệt rồi... Mình không muốn đấu nữa.'},
    T('Ý chí mà bạn vừa buông xuống, tôi sẽ giữ lại. Nó không biến mất — nó sẽ trở thành một phần của tôi.')
  ];
  if(allies.length) lines.push({spk:allies[0].name, text:'Này! Đứng dậy đi! ...'}, N('Giọng '+allies[0].name+' chìm dần trong sương, như thể giữa hai người có một tấm kính dày.'));
  lines.push(
    N('Những kỹ năng nhạt dần. Nộ, Thể lực, từng thứ một rời khỏi cơ thể bạn như hơi thở cuối cùng của một giấc mơ.'),
    N('Khi mở mắt, bạn đứng ngoài cổng UIT, tay trống rỗng, và không còn nhớ vì sao mình ở đây.')
  );
  playDLG(lines, ()=>{
    const n = recordBadEnding('giveup');
    const go = $('gameOverScreen');
    go.classList.add('end-giveup');
    showGameOver('BAD ENDING — Ý CHÍ BỊ BUÔNG', 'Bạn đã bỏ cuộc trước The TIU và ý chí của bạn trở thành một phần của nó. ['+n+' bad ending đã mở] Bạn có thể thử lại đêm này từ đầu đêm, hoặc về menu.', 'THỬ LẠI ĐÊM NÀY');
  }, {});
}

/* Sân thượng là cảnh riêng của tòa E, không thêm vào đường tuần tra / sự cố. */
function processEscapedEncounter(){
  if(!S || !S.running || S.paused || S.final || S.introPending || S.playerRoom!=='E' || S.escapedRooftop) return;
  if(TRAVEL.busy || isBlockingOverlayOpen() || !RPG.canMeetEscapedOne(RPG.player())) return;
  persistSave();
  S.escapedRooftop = true;
  S.paused = true;
  S.exhaustPending = false;
  tdEnterRoom('E'); refreshAll();
  addLog('🖤 Dark Core dịch chuyển bạn lên sân thượng tòa E.', 'warn');
  playDLG(DLG.ESCAPED_INTRO, ()=>{
    const boss = RPG.makeEscapedOne(RPG.player().level, S.ng);
    startBattle({ enemyIds:[boss.id], enemyFighters:[boss], allyFighters:[], escapedOne:true, final:false });
  });
}

/* The TIU không còn trừ ĐRL thuần: nó là đối thủ thật, mang mọi skill của mọi class */
function startTiuBattle(){
  const tiu = RPG.roamingTiu(S,RPG.player().level);
  S.paused = true;
  startBattle({ enemyIds:['TIU'], enemyFighters:[tiu], final:false, tiu:true });
}

/* ============== BATTLE UI — thẻ nhân vật, lệnh và Auto (dùng RPGCombat) ==============
   Hai phe đối đầu chéo; thẻ giữ chỉ số, hệ và ý định. Menu hỗ trợ chuột, phím và cảm ứng.
   Auto gửi lệnh qua cùng submit/commit, không dùng vật phẩm/hội thoại; Ultimate dùng mức bỏ QTE.
   Trận thường tốn 40 phút, mini-boss 55 phút, The TIU 60 phút; HP được giữ lại sau trận. */
const STATUS_ICON = { burn:'🔥', poison:'☠️', freeze:'❄️', paralyze:'⚡', stun:'💫', stealth:'👁️', immune:'🛡️', reflect:'🔁', bastion:'◈',protected:'⛨' };
const STATUS_NAME = { burn:'Thiêu đốt', poison:'Trúng độc', freeze:'Đóng băng', paralyze:'Tê liệt', stun:'Choáng', stealth:'Ẩn thân', immune:'Miễn nhiễm', reflect:'Phản đòn',bastion:'Thiết Bích',protected:'Giáp Hư Không' };
const STAT_NAME = { atk:'Công', def:'Thủ', spd:'Tốc độ', hp:'HP', sp:'Thể lực', rage:'Nộ' };
const SUMMON_GLYPH = { sword:'🗡️', guard:'🛡️', swordsman:'⚔️' };
const TARGET_LABEL = { self:'Bản thân', single:'1 mục tiêu', aoe:'Toàn bộ địch', summon:'Triệu hồi', none:'' };

function unitLook(u){
  if(!u.isSummon && u.f && u.f.mob) return { glyph:u.f.minion?(u.f.mobIcon||'👤'):'', bg:'#241a33', meta:{ icon:u.f.minion?'':QuestAssets.image(u.f.mobKind) } };
  if(!u.isSummon && u.f && u.f.tiu) return { glyph:'', bg:'#302043', meta:{ icon:TIU_IMAGE } };
  if(u.isSummon){
    const id=(u.owner?.voidActive?'void-':'')+u.kind;
    return { glyph:SUMMON_GLYPH[u.kind] || '✦', bg:'#4a3a8a', meta:{icon:GameAssets.path('summon',id)} };
  }
  if(u.f.isPlayer) return { glyph:'', bg:'#2a5a8a', meta:{icon:'assets/images/icons/player.png'} };
  const m = NPC_META[u.f.id];
  return { glyph: m ? m.avatarText : RPG.CLASSES[u.f.classId].icon, bg: m ? m.avatarBg : '#555', meta: m };
}

/* ---- Cấp độ giữ nguyên theo EXP đã kiếm; AI thông minh dần theo đêm. ---- */
/* ---- AI thông minh dần theo đêm (0..5) ---- */
function aiLevelNow(){
  const base = S.chapter===1 ? S.night-1 : 2 + S.night;
  return Math.min(5, base + (S.ng||0) + (RPG.player().curfew?1:0));
}
function startBattle(opts){
  if(opts.ambush&&opts.enemyIds?.length===1){
    const mate=NPC_WORLD.backup(S,opts.enemyIds[0]);
    if(mate){
      opts.enemyIds.push(mate.id);addLog(mate.name+' hợp sức cùng '+RPG.get(opts.enemyIds[0]).name+'!','warn');
    }
  }
  persistSave();
  const me = RPG.player();
  // The pre-battle save keeps the original party if the fight is interrupted.
  if(opts.betrayAlly){
    const former=RPG.get(opts.enemyIds[0]);
    RPG.dismiss(former);
    if(S.partyLeavePending===former.id)S.partyLeavePending=null;
    if(!RPG.partyAllies().length)S.partyRef=null;
    addLog('Bạn phản bội '+former.name+'. '+former.name+' đã rời đội.','danger');
  }
  // Trận thường gọn hơn để dành thời gian cho khám phá; trận nhóm và The TIU
  // vẫn có trọng lượng lớn hơn. Trận cuối không tính thời gian đêm.
  opts.battleMinutes = opts.final ? 0 : ((opts.tiu || opts.escapedOne) ? RPG.CFG.BATTLE_TIU_MINUTES : (opts.mob ? RPG.CFG.BATTLE_MOB_MINUTES : ((opts.ambush || opts.exhausted || opts.playerSneak || opts.betrayAlly) ? RPG.CFG.BATTLE_AMBUSH_MINUTES : RPG.CFG.BATTLE_MINUTES)));
  const allies = [me].concat(opts.allyFighters || (opts.final ? [] : RPG.partyAllies()));
  const enemies = opts.enemyFighters || opts.enemyIds.map(id=>RPG.get(id));
  const aiL = aiLevelNow();
  enemies.forEach(f=>{   // NPC giữ cấp và EXP thực tế; không thay cấp theo người chơi hoặc theo đêm.
    if(f.tiu || f.mob || f.ghost || f.escapedOne) return;
    if(opts.playerSneak||opts.gank||opts.betrayAlly)NPC_WORLD.remember(f.id,'attacked');
    else if(opts.challenge)NPC_WORLD.remember(f.id,'challenged');
    NPC_WORLD.release(S,[f.id]);
    NPC_WORLD.ensure(S).cooldowns[f.id]=S.gameMinutes+opts.battleMinutes+30;
  });
  const knownEl = {};
  enemies.forEach(f=>{ if((f.trust||0)>=1 || (S.knownElements && S.knownElements[f.id])) knownEl[f.id] = true; });   // đã quen / đã khám phá từ trận trước
  const B = RPGCombat.create({ allies, enemies, dodge:!!(opts.final || opts.escapedOne), controlAllies:false, known:knownEl, aiLevel:opts.escapedOne ? 4 : aiL, chapter:S.chapter, night:S.night, final:!!opts.final, escapedOne:!!opts.escapedOne,challenge:!!opts.challenge,playerSneak:!!opts.playerSneak,betrayAlly:!!opts.betrayAlly,protectFriend:!!opts.protectFriend });
  if(opts.enemySnapshot)RPGCombat.carryEnemies(B,opts.enemySnapshot);
  // Bẫy gài đã trúng: -HP và mất lượt đầu
  enemies.forEach(f=>{
    const d = S.npcDebuff && S.npcDebuff[f.id];
    if(!d||opts.betrayAlly) return;
    const u = B.units.find(x=>x.f===f);
    u.hp = Math.max(1, u.hp - Math.round(u.maxHp*d.hpPct));
    if(d.skipFirst) u.st.stun = { turns:1, fresh:false };
    delete S.npcDebuff[f.id];
  });
  if(opts.exhausted){   // bị đánh lén khi kiệt sức: tối đa 50% HP, mọi skill đang hồi chiêu (không bị choáng thêm)
    const pu = B.units.find(x=>x.f===me);
    if(pu){
      pu.hp = Math.max(1, Math.min(pu.hp, Math.round(pu.maxHp*RPG.CFG.EXHAUST_HP_PCT)));
      RPG.getSkills(me).forEach(sk=>{ pu.cds[sk.id] = (sk.cd||2) + 1; });
    }
  } else if(opts.ambush){   // bị úp sọt: mất lượt đầu
    const pu = B.units.find(x=>x.f===me);
    if(pu) pu.st.stun = { turns:1, fresh:false };
  }
  if(BATTLE) clearTimeout(BATTLE.autoTimer);
  if(window.BattleFX) window.BattleFX.clear();
  BATTLE = { B, opts, gen:null, pending:[], closed:false, disp:{}, sprites:{}, boxes:{}, fast:SETTINGS.battleFast, auto:SETTINGS.battleAuto, autoTimer:null, say:null, sayTimer:null };
  B.units.forEach(u=>{ BATTLE.disp[u.uid] = u.hp; });
  S.paused = true;
  $('mgModal').classList.add('hidden');
  $('battleOverlay').classList.remove('hidden');
  preloadBattleVfx();
  $('pkEnemySprites').innerHTML = ''; $('pkAllySprites').innerHTML = '';
  $('pkField').querySelectorAll('.pkVfx').forEach(node=>node.remove());
  $('pkMenu').innerHTML = ''; $('pkText').textContent = '';
  syncBattleFast();
  syncBattleAuto();
  $('battleTurnNum').textContent='1';
  $('pkBattleDrl').textContent=me.drl;
  $('pkBattleNo').textContent = opts.final ? 'TRẬN CUỐI' : opts.battleMinutes+' phút';
  $('pkLocation').textContent=opts.escapedOne?'Sân thượng':ROOM_DEF[S.playerRoom]?.name||'';
  const _pcs = (me.pieces||[]).map(k=>RPG.LAPEACE_PIECES[k]).filter(Boolean);
  $('pkSB').textContent = '✦ '+_pcs.map(p=>p.name.toUpperCase()).join(' · ');
  $('pkSB').classList.toggle('hidden', !_pcs.length);
  $('pkField').classList.toggle('escapedArena', !!opts.escapedOne);
  const img = opts.escapedOne ? null : ROOM_IMAGES[S.playerRoom];
  $('battleBg').style.backgroundImage = img ? `url('${img}')` : '';
  renderBattle();
  const foe = enemies[0];
  startOst(battleOstFor(opts, foe));
  let openLine;
  if(opts.escapedOne) openLine = '✦ THE ESCAPED ONE — cuộc đấu giữa hai ý chí trên sân thượng tòa E. Không có đồng đội can thiệp.';
  else if(opts.final) openLine = '★ TRẬN QUYẾT ĐỊNH! '+foe.name+' chặn đường bạn!';
  else if(opts.protectFriend) openLine = 'Iggy sủa vang. Bạn chắn trước nó khi '+foe.name+' lao tới!';
  else if(opts.mob) openLine = '⚔ '+foe.name+' xông vào!';
  else if(opts.tiu) openLine = '◎ THE TIU hiện hình — hiện thân của mọi người từng tham gia giải đấu này! Nó mang đủ skill của cả 5 class.';
  else if(opts.betrayAlly) openLine = 'Bạn đánh lén '+foe.name+'! Đồng minh cũ còn '+B.units.find(u=>u.f===foe).hp+' HP.';
  else if(opts.playerSneak) openLine = '🗡 Bạn đánh lén '+foe.name+' khi đang xử lý sự cố! Địch mất 25% HP hiện tại và giảm 25% Công/Thủ trong 2 lượt đầu.';
  else if(opts.exhausted) openLine = '🪤 '+foe.name+' đánh lén! Bạn kiệt sức: chỉ còn '+Math.round(RPG.CFG.EXHAUST_HP_PCT*100)+'% HP và mọi skill đang hồi chiêu!';
  else if(opts.ambush) openLine = '🪤 '+foe.name+' úp sọt bạn! Bạn bị choáng và mất lượt đầu!';
  else openLine = foe.name+' muốn đấu với bạn!';
  if(opts.ambush&&enemies.length>1)openLine=enemies[1].name+' đến tiếp viện! '+openLine;
  pkSay(openLine, battleNextRound);
}

/* ---- Hộp thoại gõ chữ dần. Bấm vào hộp để gõ nhanh / sang câu tiếp ---- */
function pkSay(text, done){
  const el = $('pkText'), bt = BATTLE;
  if(!bt) return;
  clearTimeout(bt.sayTimer);
  pkActive(null);
  KB.cur = null;
  $('pkMenu').dataset.mode = 'say';
  BattlePreview.hide();
  $('pkMenu').innerHTML = '';
  el.textContent = '';
  const cur = { text, done, typing:true };
  bt.say = cur;
  let i = 0;
  const advance = ()=>{
    if(bt.say !== cur) return;
    bt.say = null; clearTimeout(bt.sayTimer);
    $('pkArrow').classList.remove('on');
    if(cur.done) cur.done();
  };
  const finishTyping = ()=>{
    cur.typing = false;
    el.textContent = text;
    $('pkArrow').classList.add('on');
    clearTimeout(bt.sayTimer);
    bt.sayTimer = setTimeout(advance, bt.fast ? 90 : 650);
  };
  cur.advance = advance; cur.finishTyping = finishTyping;
  const typeNext = ()=>{
    if(bt.closed || bt.say !== cur) return;
    i++;
    el.textContent = text.slice(0, i);
    if(i < text.length) bt.sayTimer = setTimeout(typeNext, bt.fast ? 2 : 15);
    else finishTyping();
  };
  typeNext();
}
function pkPrompt(text,touchText){            // dòng nhắc (không gõ chữ, không tự chuyển)
  if(BATTLE){ clearTimeout(BATTLE.sayTimer); BATTLE.say = null; }
  $('pkArrow').classList.remove('on');
  $('pkText').textContent = touchText&&document.body.classList.contains('touch-ui')?touchText:text;
}
$('pkTextBox').onclick = ()=>{
  const s = BATTLE && BATTLE.say;
  if(!s) return;
  if(s.typing){ s.finishTyping(); }
  else { s.advance(); }
};
function syncBattleFast(){
  const on = !!(BATTLE && !BATTLE.closed && BATTLE.fast);
  $('pkFast').classList.toggle('on', on);
  $('pkFast').setAttribute('aria-pressed',String(on));
}
$('pkFast').onclick = ()=>{
  if(!BATTLE || BATTLE.closed) return;
  BATTLE.fast = !BATTLE.fast;
  SETTINGS.battleFast = BATTLE.fast;
  savePreferences();
  syncBattleFast();
  const s = BATTLE.say;
  if(s && s.typing) s.finishTyping();
};

function syncBattleAuto(){
  const on=!!(BATTLE && !BATTLE.closed && BATTLE.auto);
  $('pkAuto').setAttribute('aria-pressed',String(on));
  $('pkAuto').classList.toggle('on',on);
  $('pkAutoLabel').textContent=on?'AUTO: BẬT':'AUTO: TẮT';
  $('battleOverlay').classList.toggle('auto-on',on);
}
function queueBattleAuto(){
  const bt=BATTLE;
  if(!bt||bt.closed||!bt.auto||bt.B.over)return;
  clearTimeout(bt.autoTimer);
  if(bt.say||!bt.pending.length||!$('dodgeOverlay').classList.contains('hidden'))return;
  const uid=bt.pending[0];
  bt.autoTimer=setTimeout(()=>{
    bt.autoTimer=null;
    if(BATTLE!==bt||bt.closed||!bt.auto||bt.B.over||bt.say||bt.pending[0]!==uid||document.hidden)return;
    const u=RPGCombat.unit(bt.B,uid);
    if(!u||u.action)return;
    const choose=SETTINGS.tacticalAuto?window.BattleAuto.tactical:window.BattleAuto.choose;
    const action=choose(bt.B,u,RPG,RPGCombat);
    if(action)commit(uid,action);
  },650);
}
function setBattleAuto(on){
  const bt=BATTLE;if(!bt||bt.closed)return;
  clearTimeout(bt.autoTimer);bt.autoTimer=null;bt.auto=!!on;
  SETTINGS.battleAuto=bt.auto;savePreferences();syncBattleAuto();
  if(!bt.auto)return;
  if(typeof QTE!=='undefined'&&QTE&&!QTE.done&&QTE.autoResolve){QTE.autoResolve();return;}
  if(bt.say)return;
  if(bt.pending.length){showBattleMenu(bt.pending[0]);}
}
$('pkAuto').onclick=()=>setBattleAuto(!(BATTLE&&BATTLE.auto));
document.addEventListener('keydown',e=>{
  if(e.key.toLowerCase()!=='r'||e.ctrlKey||e.metaKey||e.altKey||e.repeat||isTypingTarget(e.target)||!isBattleActive())return;
  e.preventDefault();e.stopImmediatePropagation();$('pkAuto').click();
},true);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&BATTLE&&BATTLE.auto)queueBattleAuto();});

/* ---- Sân đấu: sprite + hộp thông tin HP ---- */
function ensureUnitView(u){
  const bt = BATTLE;
  const current=bt.sprites[u.uid];
  const awakened=u.isSummon&&u.owner?.voidActive;
  const form=awakened?'void':'base';
  if(current&&(!u.isSummon||current.dataset.form===form&&current.dataset.kind===u.kind))return;
  const enemy = u.side==='E';
  const look = unitLook(u);
  const label=(enemy?'Địch: ':u.f&&u.f.isPlayer?'Bạn: ':'Đồng đội: ')+u.name;
  if(current){
    // Void upgrades keep the same uid, card, HP animation and targeting handlers.
    current.dataset.form=form;
    current.dataset.kind=u.kind;
    current.setAttribute('aria-label',label);
    current.querySelector('.pkName').textContent=u.name;
    const art=current.querySelector('.dcArt');
    art.querySelector('.pkImg')?.remove();
    art.insertAdjacentHTML('beforeend',iconTag(look.meta,'pkImg'));
    current.querySelector('.pkRageRow').classList.toggle('hidden',!u.hasRage);
    bt.disp[u.uid]=u.hp;
    return;
  }
  const cdef = u.isSummon ? null : RPG.CLASSES[u.f.classId];
  const card = document.createElement('div');
  card.className = 'duelCard '+(enemy?'enemy':'ally')+(u.isSummon?' summon':'')+(!u.isSummon&&u.f.isPlayer?' player':'')+(!u.isSummon&&u.f.tiu?' tiu':'')+' enter';
  card.style.setProperty('--c', look.bg);
  if(u.isSummon){
    card.dataset.form=form;card.dataset.kind=u.kind;
    bt.disp[u.uid]=u.hp;
  }
  card.setAttribute('aria-label',label);
  card.innerHTML = `<div class="dcArt">
      <svg class="dcSeal" aria-hidden="true" viewBox="0 0 200 200"><use href="#pkSeal"/></svg>
      ${look.glyph?'<span class="glyph">'+look.glyph+'</span>':''}${iconTag(look.meta, 'pkImg')}
    </div>
    <button type="button" class="pkSt" aria-label="Xem trạng thái"></button><span class="pkThreat"></span>
    <div class="dcInfo">
    <div class="dcName"><span class="pkName">${escapeTutorialHtml(u.name)}</span><span class="dcSide">${enemy?'ĐỊCH':u.isSummon?'TRIỆU HỒI':u.f.isPlayer?'BẠN':'ĐỒNG ĐỘI'}</span></div>
    <div class="dcText"><span class="dcClass">${cdef ? ((!u.f.tiu&&!u.f.escapedOne?gameIcon('class',u.f.classId,cdef.icon):'')+cdef.name) : 'Triệu hồi'}</span><span class="pkLv"></span></div>
    <div class="dcBars">
      <div class="pkHpRow"><span class="pkHpLbl">HP</span><div class="pkTrack"><div class="pkHpFill"></div></div><span class="pkNum"></span></div>
      <div class="pkRageRow${u.isSummon&&!u.hasRage?' hidden':''}"><span class="pkMini">NỘ</span><div class="pkTrack thin"><div class="pkRageFill"></div></div><span class="pkPct">0%</span></div>
      ${u.f?.classId==='summoner'?'<div class="pkSeals"><span>ẤN</span><i></i><i></i><i></i><b></b></div>':''}
      ${u.pact?'<div class="pkPactInfo"></div>':''}
      ${(u.isSummon || (u.f && u.f.tiu)) ? '' : '<div class="pkRageRow"><span class="pkMini">TL</span><div class="pkTrack thin"><div class="pkSpFill"></div></div><span class="pkSpNum"></span></div>'}
    </div>
    ${enemy&&!u.isSummon?'<div class="dcAffinity"></div>':''}
    </div>`;
  (enemy ? $('pkEnemySprites') : $('pkAllySprites')).appendChild(card);
  bt.sprites[u.uid] = card; bt.boxes[u.uid] = card;
  setTimeout(()=>card.classList.remove('enter'), 450);
}
function pkActive(uid){
  if(!BATTLE) return;
  Object.keys(BATTLE.sprites).forEach(k=>BATTLE.sprites[k].classList.toggle('active', k===String(uid)));
  if(uid){
    const u=RPGCombat.unit(BATTLE.B,uid),portrait=$('pkCommander');
    portrait.querySelector('img').src=unitLook(u).meta?.icon||'assets/images/icons/player.png';
    portrait.querySelector('strong').textContent=u.name;
  }
}
function updateUnitView(u){
  const bt = BATTLE, box = bt.boxes[u.uid], spr = bt.sprites[u.uid];
  if(!box) return;
  const hp = u.isSummon&&!u.alive?0:Math.max(0, bt.disp[u.uid] != null ? bt.disp[u.uid] : u.hp);
  const seals=box.querySelector('.pkSeals');
  if(seals){
    const count=u.seals||0;
    seals.querySelectorAll('i').forEach((gem,i)=>gem.classList.toggle('lit',i<count));
    seals.querySelector('b').textContent=count+'/3';
    seals.title='Ấn Khế Ước · +'+count*10+'% sát thương triệu hồi';
  }
  if(u.pact){
    const info=box.querySelector('.pkPactInfo');
    info.textContent=u.fusionTurns?(u.origin==='guard'?'Thủ':'Công')+' · '+u.fusionTurns+' lượt':
      u.hasRage?'Hợp thể vĩnh viễn':u.kind==='guard'?'Phản '+(u.owner.voidActive?40:25)+'%':u.owner.voidActive?'Song kích':'Truy sát';
  }
  const fill = box.querySelector('.pkHpFill');
  HealthBars.update(fill, hp, u.maxHp, { label:box.querySelector('.pkNum'),
    name:'HP '+u.name, shakeTarget:box.querySelector('.pkHpRow'), shake:SETTINGS.shake });
  const lv = box.querySelector('.pkLv');
  if(lv) lv.textContent = u.isSummon ? '' : 'Lv'+u.f.level;
  const rf = box.querySelector('.pkRageFill');
  if(rf) rf.style.width = Math.round(u.rage/RPG.CFG.RAGE_MAX*100)+'%';
  const sf = box.querySelector('.pkSpFill');
  if(sf) sf.style.width = Math.round(u.sp/RPG.CFG.SP_MAX*100)+'%';
  const sn = box.querySelector('.pkSpNum');
  if(sn) sn.textContent = Math.round(u.sp);
  const rp = box.querySelector('.pkPct');
  if(rp) rp.textContent = Math.round(u.rage/RPG.CFG.RAGE_MAX*100)+'%';
  if(u.side==='A') spr.classList.toggle('npReady', u.alive && u.rage>=RPG.CFG.RAGE_MAX);
  const statusParts = Object.keys(u.st).filter(k=>u.st[k]).map(k=>{
    const state = u.st[k], turns = state && Number.isFinite(state.turns) ? state.turns : null;
    const stacks = k==='poison' && state && state.stacks ? `, ${state.stacks} tầng` : '';
    return `${STATUS_NAME[k]||k}${stacks}${turns!=null?`, còn ${turns} lượt`:''}`;
  });
  if(!u.isSummon && u.f.darkDetermination) statusParts.push('Dark Determination: +25% sát thương đòn đánh, kỹ năng và triệu hồi (suốt hành trình)');
  if(u.spirit) statusParts.push('Tinh linh đang hoạt động');
  if(u.taunt) statusParts.push('Đang khiêu khích');
  if(u.barrier)statusParts.push('Khiên còn '+u.barrier+' HP');
  const marked=bt.B.units.some(x=>x.alive&&x.mark===u.uid);
  if(marked)statusParts.push('Mục tiêu Khế Ước');
  (u.mods||[]).forEach(mod=>{
    const sign = mod.amount>0?'+':'';
    statusParts.push(`${STAT_NAME[mod.stat]||mod.stat||'Chỉ số'} ${sign}${mod.amount}${mod.turns!=null?`, còn ${mod.turns} lượt`:''}`);
  });
  const statusText=Object.keys(u.st).filter(k=>u.st[k]).map(k=>{
    const state=u.st[k];
    return (STATUS_ICON[k]||'•')+(state&&Number.isFinite(state.turns)?state.turns:'')+(k==='poison'&&state&&state.stacks?'×'+state.stacks:'');
  }).concat(!u.isSummon && u.f.darkDetermination?['🖤']:[],u.spirit?['🌪️']:[],u.taunt?['🎯']:[],(u.mods||[]).length?['✦'+Math.max(...u.mods.map(mod=>Number(mod.turns)||0))]:[]).join(' · ');
  const statusButton=box.querySelector('.pkSt');
  statusButton.textContent=[u.barrier?'◇ '+u.barrier:'',marked?'◎':'',statusText].filter(Boolean).join(' · ');
  statusButton.title=statusParts.length?statusParts.join(' · '):'Không có trạng thái';
  statusButton.setAttribute('aria-label',statusButton.title);
  statusButton.onclick=(e)=>{e.stopPropagation();if(BATTLE&&!BATTLE.say)$('pkText').textContent=statusButton.title;};
  statusButton.onkeydown=(e)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();statusButton.click();}};
  const threat=box.querySelector('.pkThreat');
  const ultReady=u.side==='E'&&u.alive&&!u.isSummon&&u.rage>=RPG.CFG.RAGE_MAX;
  spr.classList.toggle('threat-ready',ultReady);
  threat.textContent=ultReady?'ULT SẴN SÀNG':'';
  threat.title=ultReady?'Địch đã tích đủ Nộ để dùng Ultimate. Hãy cân nhắc Phòng thủ.':'';
  const gone = !u.alive;
  if(u.isSummon && gone && hp<=0){
    if(u.pact)window.BattleFX?.pactBurst(u.uid,'break');
    spr.classList.add('faint');
    setTimeout(()=>{ spr.remove(); box.remove(); }, 500);
    delete bt.sprites[u.uid]; delete bt.boxes[u.uid];
    return;
  }
  spr.classList.toggle('faint', gone && hp<=0);
  box.classList.toggle('dead', gone && hp<=0);
  const affinity=box.querySelector('.dcAffinity');
  if(affinity){
    affinity.textContent=bt.B.known[u.f.id]?elAffinityText(u).replace(u.name+': ',''):'Hệ chưa rõ · dùng Máy quay soi';
    affinity.title=elAffinityText(u);affinity.hidden=!u.alive;
  }
}
function renderBattle(){
  const bt = BATTLE;
  if(!bt) return;
  bt.B.units.forEach(u=>{ if(u.alive || !u.isSummon) ensureUnitView(u); });
  bt.B.units.forEach(u=>updateUnitView(u));
  window.BattleFX?.syncPacts(bt.B.units);
  $('pkEnemyLeft').textContent = bt.B.units.filter(u=>u.side==='E' && u.alive).length;
}
function snapDisp(){ BATTLE.B.units.forEach(u=>{ BATTLE.disp[u.uid] = u.hp; }); }
function sprFx(uid, cls, ms){
  const s = BATTLE && BATTLE.sprites[uid];
  if(!s) return;
  s._fxTimers=s._fxTimers||{};clearTimeout(s._fxTimers[cls]);
  s.classList.remove(cls); void s.offsetWidth; s.classList.add(cls);
  s._fxTimers[cls]=setTimeout(()=>{ s.classList.remove(cls);delete s._fxTimers[cls]; }, ms || 520);
}
function pkPop(uid, text, cls){
  const s = BATTLE && BATTLE.sprites[uid], f = $('pkField');
  if(!s || !f) return;
  const r = (s.querySelector('.dcArt')||s).getBoundingClientRect(), fr = f.getBoundingClientRect();
  const existing=Array.from(f.querySelectorAll('.pkPop')).filter(n=>n.dataset.unit===uid);
  if(existing.length>=3)existing[0].remove();
  const lane=existing.length%3,dx=lane===1?18:lane===2?-18:0;
  const el = document.createElement('div');
  el.className = 'pkPop '+(cls||'');
  el.dataset.unit=uid;
  el.textContent = text;
  el.style.left = (r.left - fr.left + r.width/2+dx)+'px';
  el.style.top = (r.top - fr.top + r.height*.35-lane*12)+'px';
  f.appendChild(el);
  setTimeout(()=>el.remove(), 1000);
}
const BATTLE_VFX_ROOT='assets/vfx/Cooked_FX_FREE_Flat_Night/Cooked_FX_FREE/Flat_Night/PNG_1x/';
const BATTLE_VFX={
  'combat/hit_side':{frames:12,fps:24},'combat/crit':{frames:12,fps:24},'combat/slash':{frames:12,fps:24},
  'combat/slash_x':{frames:18,fps:24},'combat/explosion_side':{frames:18,fps:24},'combat/ground_slam_side':{frames:18,fps:24},
  'magic/fire_hit_side':{frames:12,fps:24},'magic/ice_hit_side':{frames:18,fps:24},'magic/lightning_side':{frames:18,fps:24},
  'magic/magic_burst':{frames:12,fps:24},'magic/heal_side':{frames:18,fps:24},'magic/shield':{frames:18,fps:24},
  'magic/lightning_top':{frames:18,fps:24},'nature/portal':{frames:18,fps:24},'nature/leaves_side':{frames:18,fps:24},
  'magic/fireball':{frames:12,fps:24},
  'nature/fire_side':{frames:12,fps:24},
  'status/buff':{frames:18,fps:24},'status/debuff':{frames:18,fps:24},'status/poison':{frames:18,fps:24},
  'status/stun':{frames:18,fps:24},'status/burn':{frames:12,fps:24}
};
let BATTLE_VFX_PRELOADED=false;
function preloadBattleVfx(){
  if(BATTLE_VFX_PRELOADED) return;
  BATTLE_VFX_PRELOADED=true;
  if(window.BattleFX){
    window.BattleFX.init({root:BATTLE_VFX_ROOT,catalog:BATTLE_VFX,getBattle:()=>BATTLE,getField:()=>$('pkField'),reducedMotion,flash:()=>SETTINGS.flash&&!reducedMotion()});
    window.BattleFX.preload();return;
  }
  Object.keys(BATTLE_VFX).forEach(key=>{const image=new Image();image.src=BATTLE_VFX_ROOT+key+'.png';});
}
function playBattleVfx(uid,key,opts){
  if(window.BattleFX)return window.BattleFX.play(uid,key,opts);
  const meta=BATTLE_VFX[key], field=$('pkField'), card=BATTLE&&BATTLE.sprites[uid];
  if(!meta||!field||!card||reducedMotion()) return;
  const active=field.querySelectorAll('.pkVfx');
  if(active.length>=8) active[0].remove();
  const cardRect=card.getBoundingClientRect(),fieldRect=field.getBoundingClientRect();
  const size=(opts&&opts.size)||Math.max(92,Math.min(220,Math.round(cardRect.width*((opts&&opts.scale)||1.6))));
  const node=document.createElement('div');
  node.className='pkVfx';node.setAttribute('aria-hidden','true');
  node.style.left=(cardRect.left-fieldRect.left+cardRect.width/2-size/2)+'px';
  node.style.top=(cardRect.top-fieldRect.top+cardRect.height*.43-size/2)+'px';
  node.style.width=size+'px';node.style.height=size+'px';
  node.style.backgroundImage=`url("${BATTLE_VFX_ROOT}${key}.png")`;
  node.style.backgroundSize=`${meta.frames*100}% 100%`;
  if(opts&&opts.flip) node.style.transform='scaleX(-1)';
  field.appendChild(node);
  const loops=(opts&&opts.loops)||1,start=performance.now(),duration=loops*meta.frames/meta.fps*1000;
  const draw=(now)=>{
    if(!node.isConnected) return;
    const elapsed=now-start;
    const frame=Math.min(meta.frames-1,Math.floor(elapsed*meta.fps/1000)%meta.frames);
    node.style.backgroundPosition=`${frame/(meta.frames-1)*100}% 0`;
    if(elapsed>=duration){node.remove();return;}
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}
function applyEventFx(ev,done){
  const bt = BATTLE, D = bt.disp;
  if(ev.type!=='damage'&&window.CombatAudio) window.CombatAudio.play(ev);
  if(ev.type==='attack' || ev.type==='cast'){
    const u = RPGCombat.unit(bt.B, ev.src);
    if(window.BattleFX&&u){
      // The TIU advances its Ultimate rotation before the cast reaches the renderer.
      const def=ev.skill&&(ev.ultimate?Object.values(RPG.CLASSES).find(c=>c.ultimate.id===ev.skill)?.ultimate:RPG.getSkills(u.f).find(s=>s.id===ev.skill));
      const targets=ev.dst?[ev.dst]:def&&(def.target==='self'||def.target==='summon')?[u.uid]:u.action&&u.action.target?[u.action.target]:RPGCombat.legalTargets(bt.B,u,false).map(t=>t.uid);
      window.BattleFX.cast(ev,{name:ev.skillName||def?.name||'',style:u.action&&u.action.style,targets});
      if(!ev.failed&&u.f?.classId==='summoner'){
        const pet=bt.B.units.find(s=>s.alive&&s.owner===u);
        if(ev.skill==='legion')window.BattleFX.pactBurst(ev.src,'legion',pet?.kind||'sword',u.voidActive);
        if(ev.skill==='fusion')window.BattleFX.pactBurst(pet?.uid,'fusion','swordsman',u.voidActive);
        if(ev.skill==='voidSummon')window.BattleFX.pactBurst(ev.src,'veil',ev.form,true);
      }
      if(ev.skill==='voidSummon'&&!ev.failed){
        for(const s of bt.B.units)if(s.alive&&s.isSummon&&s.owner===u)window.BattleFX.classFx(s.uid,ev.skill);
      }
    }
    if(u&&ev.type==='attack'&&shakeFxAllowed()) sprFx(ev.src, u.side==='A' ? 'lungeA' : 'lungeE', 300);
    if(ev.type==='cast'&&!window.BattleFX){
      const shieldSkills=['guard','counter','bulwark'];
      playBattleVfx(ev.src,shieldSkills.includes(ev.skill)?'magic/shield':'magic/magic_burst',{scale:ev.ultimate?2.2:1.65});
    }
  } else if(ev.type==='damage'){
    const impactNow=()=>{
    if(BATTLE!==bt||bt.closed)return;
    if(window.CombatAudio)window.CombatAudio.play(ev);
    if(D[ev.dst] != null) D[ev.dst] = Math.max(0, D[ev.dst] - ev.amount);
    if(shakeFxAllowed()) sprFx(ev.dst, 'hit', ev.critical?360:240);
    const impact=ev.dot?(ev.element==='fire'?'status/burn':ev.element==='poison'?'status/poison':'combat/hit_side'):
      ev.element==='slash'?(ev.ultimate?'combat/slash_x':'combat/slash'):
      ({fire:'magic/fire_hit_side',ice:'magic/ice_hit_side',thunder:'magic/lightning_side',poison:'status/poison',void:'combat/explosion_side'}[ev.element]||'combat/hit_side');
    const from=ev.src&&bt.sprites[ev.src],to=bt.sprites[ev.dst];
    const flipSlash=ev.element==='slash'&&from&&to&&from.getBoundingClientRect().left>to.getBoundingClientRect().left;
    if(!window.BattleFX?.impact(ev,!!flipSlash))playBattleVfx(ev.dst,impact,{scale:ev.ultimate?2:1.6,loops:ev.element==='poison'?2:1,flip:!!flipSlash});
    if(ev.critical) playBattleVfx(ev.dst,'combat/crit',{scale:1.8});
    const popClass=ev.critical?'critical':ev.weak?'weak':ev.resisted?'resist':'';
    pkPop(ev.dst,Math.round(ev.amount).toLocaleString('en-US')+(ev.critical?' ✦':ev.weak?' 💥':''),popClass);
    renderBattle();if(done)done();
    };
    if(window.BattleFX&&window.BattleFX.travel(ev,impactNow))return;
    impactNow();return;
  } else if(ev.type==='heal'){
    const u = RPGCombat.unit(bt.B, ev.dst);
    if(u && D[ev.dst] != null) D[ev.dst] = Math.min(u.maxHp, D[ev.dst] + ev.amount);
    sprFx(ev.dst, 'healfx', 600);
    if(!window.BattleFX?.classFx(ev.dst,ev.skill)){
      playBattleVfx(ev.dst,'magic/heal_side',{scale:1.85});
      if(window.BattleFX)window.BattleFX.accent(ev.dst,'heal','#91e2bf',{life:650});
    }
    pkPop(ev.dst, '+'+ev.amount, 'heal');
  } else if(ev.type==='death'){
    D[ev.dst] = 0;
    if(!RPGCombat.unit(bt.B,ev.dst)?.pact)playBattleVfx(ev.dst,'combat/explosion_side',{scale:1.6});
  } else if(ev.type==='barrier'){
    const caster=RPGCombat.unit(bt.B,ev.src);
    for(const t of bt.B.units)if(t.alive&&t.side===caster.side)playBattleVfx(t.uid,'magic/shield',{scale:1.25});
  } else if(ev.type==='revive'){
    D[ev.dst] = ev.amount;
    sprFx(ev.dst, 'healfx', 900);
    playBattleVfx(ev.dst,'magic/heal_side',{scale:2.1});
  } else if(ev.type==='status'){
    const statusFx={burn:'status/burn',poison:'status/poison',freeze:'magic/ice_hit_side',paralyze:'status/stun',stun:'status/stun',immune:'magic/shield',reflect:'magic/shield',stealth:'status/buff'}[ev.status];
    if(statusFx&&!window.BattleFX?.classFx(ev.dst,ev.skill)) playBattleVfx(ev.dst,statusFx,{scale:1.45,loops:2});
  } else if(ev.type==='buff' || ev.type==='debuff'){
    playBattleVfx(ev.dst,ev.type==='buff'?'status/buff':'status/debuff',{scale:1.45,loops:2});
  } else if(ev.type==='defend' || ev.type==='parry'){
    const target=ev.dst||ev.src;
    playBattleVfx(target,'magic/shield',{scale:1.8});
    if(window.BattleFX)window.BattleFX.accent(target,'shield',ev.type==='parry'?'#f6dc9b':'#9ecbf1',{life:ev.type==='parry'?650:450});
  } else if(ev.type==='cleanse'){
    playBattleVfx(ev.dst,'magic/heal_side',{scale:1.6});
  } else if(ev.type==='summon'){
    renderBattle();
    const target=bt.sprites[ev.uid]?ev.uid:ev.src;
    playBattleVfx(target,'nature/portal',{scale:1.5});
    if(window.BattleFX)window.BattleFX.accent(target,'charge','#b299f4',{life:750});
  }
  renderBattle();
  if(done)done();
}

/* ---- Menu phía dưới (2 cột) ---- */
function battleCommandIcon(it,mode){
  if(it.cls==='pkSurrender')return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0"/></svg>';
  if(it.itemId)return gameIcon('item',it.itemId,RPG.ITEMS[it.itemId]?.icon||'');
  const cls=it.cls||'';
  const kind=/fgoBack/.test(cls)?'back':/fgoNP/.test(cls)?'ultimate':/fgoTalk/.test(cls)||mode==='dialogue'?'talk':/fgoAtk/.test(cls)?'attack':mode==='bag'||it.label==='TÚI ĐỒ'?'bag':it.label==='PHÒNG THỦ'?'defend':mode==='target'?'target':mode==='fight'&&it.label!=='Tấn công'?'skill':'attack';
  const paths={attack:'<path d="m5 19 14-14M13 5h6v6M5 14l5 5M4 20l3-3"/>',bag:'<path d="M8 7V5a4 4 0 0 1 8 0v2M5 7h14l1 14H4L5 7Z"/><path d="M8 12h8v5H8z"/>',defend:'<path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3Z"/><path d="m8 12 3 3 5-6"/>',ultimate:'<path d="m12 2 2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7L12 2Z"/>',talk:'<path d="M4 4h16v12H9l-5 4V4Z"/><path d="M8 8h8M8 12h5"/>',back:'<path d="m10 5-7 7 7 7M3 12h18"/>',skill:'<path d="m13 2-8 12h7l-1 8 8-12h-7l1-8Z"/>',target:'<circle cx="12" cy="12" r="7"/><path d="M12 1v6M12 17v6M1 12h6M17 12h6"/>'};
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[kind]+'</svg>';
}
function pkMenuSet(mode, items){
  const m = $('pkMenu');
  BattlePreview.hide();
  if(BATTLE) clearTargeted();
  $('pkAuto').disabled=mode==='surrender';
  m.innerHTML = '';
  m.dataset.mode = mode;
  const titles={main:'Lệnh chiến đấu',fight:'Đòn đánh & kỹ năng',bag:'Túi đồ',target:'Mục tiêu',dialogue:'Hội thoại'};
  if(titles[mode]){
    const heading=document.createElement('div');
    heading.className='pkMenuHeading';
    heading.textContent=titles[mode];
    const location=document.createElement('span');
    location.textContent=$('pkLocation').textContent;
    heading.appendChild(location);
    m.appendChild(heading);
  }
  const nCmd = items.filter(x=>/fgoCmd/.test(x.cls||'')).length;
  items.forEach((it,i)=>{
    const b = document.createElement('button');
    b.className = 'pkBtn'+(it.cls?' '+it.cls:'');
    if(it.id)b.id=it.id;
    if(i<9)b.setAttribute('aria-keyshortcuts',String(i+1));
    b.style.setProperty('--i', i); b.style.setProperty('--n', nCmd);
    b.innerHTML = `<span class="pkBtnIco">${battleCommandIcon(it,mode)}</span><span class="pkBtnContent"><span class="pkBtnLbl">${it.label}</span>${it.hint?`<span class="pkTouchHint">${it.hint}</span>`:''}</span>`+(it.sub ? `<span class="pkBtnSub">${it.sub}</span>` : '');
    if(mode==='main'&&i<9){
      const key=document.createElement('kbd');key.textContent=i+1;key.setAttribute('aria-hidden','true');b.prepend(key);
    }
    if(it.disabled) b.disabled = true;
    b.onclick = ()=>{if(BATTLE&&BATTLE.auto)setBattleAuto(false);if(it.onClick)it.onClick();};
    BattlePreview.bind(b,it,BATTLE.B,RPGCombat.unit(BATTLE.B,BATTLE.pending[0]));
    if(it.hoverUid){
      b._enterHover=()=>{ const s=BATTLE&&BATTLE.sprites[it.hoverUid]; if(s) s.classList.add('targeted'); };
      b._leaveHover=()=>{ const s=BATTLE&&BATTLE.sprites[it.hoverUid]; if(s) s.classList.remove('targeted'); };
      b.addEventListener('mouseenter',b._enterHover);
      b.addEventListener('mouseleave',b._leaveHover);
    }
    if(it.hoverUid) b.dataset.hover = '1';
    b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')kbSelect(b,'mouse');});
    m.appendChild(b);
  });
  kbReset('menu');
  m.scrollTop=0;
  if(BATTLE&&BATTLE.auto)queueBattleAuto();
}
function clearTargeted(){
  Object.keys(BATTLE.sprites).forEach(k=>{
    const s = BATTLE.sprites[k];
    s.classList.remove('targeted','pickable');
    s.onclick = s.onmouseenter = s.onmouseleave = null;
  });
}

function battleNextRound(){
  const B = BATTLE.B;
  if(B.over){ battleFinish(); return; }
  const info = RPGCombat.beginRound(B);
  $('battleTurnNum').textContent = B.round;
  BATTLE.pending = info.pending.slice();
  snapDisp(); renderBattle();
  battlePromptNext();
}
function battleDialogue(uid){
  const bt = BATTLE;
  if(!bt || bt.closed) return;
  uid = uid || bt.pending[0];
  const scene = RPGCombat.dialogue(bt.B);
  if(!scene){ showBattleMenu(uid); return; }
  pkActive(null);
  pkPrompt(scene.name+' — “'+scene.text+'”');
  pkMenuSet('dialogue', scene.choices.map(c=>({
    label:c.label, sub:c.desc, hint:c.desc,
    onClick:()=>{
      if(BATTLE !== bt || bt.closed) return;
      const result = RPGCombat.chooseDialogue(bt.B, scene.uid, c.id);
      if(!result.ok) return;
      renderBattle();
      showBattleMenu(uid);
    }
  })).concat([{ label:'◀ Quay lại', cls:'fgoBack', hint:'Chưa chọn lời đáp. Bạn có thể nói chuyện ở lượt sau.', onClick:()=>showBattleMenu(uid) }]));
}
function battlePromptNext(){
  if(!BATTLE.pending.length){ battleResolve(); return; }
  showBattleMenu(BATTLE.pending[0]);
}

/* ---- Hệ thuộc tính ---- */
function elAffinityText(x){
  const B = BATTLE.B, a = RPG.affinityOf(x.f);
  if(!B.known[x.f.id]) return x.name+': hệ ❓ (đánh thử hoặc dùng Máy ảnh để lộ)';
  return x.name+': yếu '+RPG.elementLabel(a.weak)+(a.resist ? ' · kháng '+RPG.elementLabel(a.resist) : '');
}
function elMatchTag(t, el){   // gắn nhãn khi chọn mục tiêu: hệ đòn đánh có trúng yếu điểm / bị kháng không
  if(!el || !t.f || t.isSummon || !BATTLE.B.known[t.f.id]) return '';
  const a = RPG.affinityOf(t.f);
  return a.weak===el ? ' · 💥 YẾU' : (a.resist===el ? ' · 🛡 KHÁNG' : '');
}
function showBattleMenu(uid){
  const B = BATTLE.B, u = RPGCombat.unit(B, uid), op = RPGCombat.options(B, u);
  const ult = op.ultimate;
  const scene = u === B.playerUnit ? RPGCombat.dialogue(B) : null;
  const loss=RPGCombat.surrenderLoss(B);
  const threat=B.units.some(e=>e.side==='E'&&e.alive&&!e.isSummon&&e.rage>=RPG.CFG.RAGE_MAX);
  pkPrompt(threat?'Địch đã đầy Nộ. Phòng thủ giảm 70% sát thương Ultimate.':
    u.name+' · Chọn hành động cho lượt '+B.round+'.');
  pkActive(uid);
  pkMenuSet('main', [
    { label:'CHIẾN ĐẤU', cls:'fgoAtk', sub:'Đòn đánh · Kỹ năng', hint:'Tấn công thường hoặc dùng kỹ năng.', onClick:()=>showFightMenu(uid) },
    { label:'TÚI ĐỒ', cls:'fgoSmall', icon:'🎒', sub:op.items.length?op.items.length+' loại':'Túi trống', hint:'Dùng vật phẩm trong túi. Auto không tự sử dụng vật phẩm.', disabled:!op.items.length, onClick:()=>showBagMenu(uid) },
    { label:'PHÒNG THỦ', cls:'fgoSmall', action:{type:'defend'}, sub:'+'+RPG.CFG.SP_ON_DEFEND+' TL', hint:(B.distinct&&u.f.classId==='fighter'?'Gỡ 1 tầng Độc để nhận +9 Công trong 2 lượt. ':u.f.classId==='summoner'?'Thực thể nhận ít hơn 20% sát thương. ':'')+'Giảm 50% sát thương, nhận 10 Nộ khi bị đánh. Đỡ Ultimate giảm 70% sát thương, nhận 25 Nộ.', onClick:()=>commit(uid,{type:'defend'}) },
    { label:'ULTIMATE', cls:'ult fgoNP', icon:'✦', sub:!ult.unlocked?'Chưa mở khóa':ult.ready?'Sẵn sàng':ult.rage+'/'+ult.rageMax+' Nộ', hint:ult.desc+(ult.el?' (Hệ '+RPG.elementLabel(ult.el)+')':'')+(!ult.ready?' · '+(!ult.unlocked?'Chưa mở khóa.':'Cần thêm '+(ult.rageMax-ult.rage)+' Nộ.'):''), disabled:!ult.ready,
      action:{type:'ultimate'},previewName:ult.name,onClick:()=>castWithQte(uid,'ultimate',ult) },
    { label:'NÓI CHUYỆN', cls:'fgoTalk', icon:'💬', sub:scene ? 'Có hội thoại' : 'Chưa có',
      hint:scene ? 'Nói chuyện với '+scene.name+'. Tùy chọn, không tốn lượt. Cam kết có thể tăng Tin tưởng khi giữ lời và thắng trận.' : 'Hội thoại mở từ lượt 2 hoặc khi đối thủ còn tối đa 50% HP. Mỗi đối thủ một lần, tối đa hai đối thủ mỗi trận.',
      disabled:!scene, onClick:()=>battleDialogue(uid) },
    { id:'pkSurrender', label:'ĐẦU HÀNG', cls:'pkSurrender', sub:'−'+loss+' ĐRL',
      hint:'Kết thúc trận với kết quả thua. Bạn có thể xem mức phạt rồi quay lại.', onClick:()=>confirmSurrender(uid) }
  ]);
}
function confirmSurrender(uid){
  const bt=BATTLE, {B,opts}=bt, points=B.playerUnit.f.drl, loss=RPGCombat.surrenderLoss(B);
  const consequence=opts.final?'Bạn sẽ thua chung cuộc.':opts.escapedOne?'Bạn sẽ mất cơ hội nhận vũ khí.':
    opts.tiu?'The TIU sẽ tan biến trong 2 giờ.':'Trận đấu sẽ tính là thua.';
  pkPrompt(consequence);
  pkMenuSet('surrender',[
    { label:'TIẾP TỤC ĐẤU', cls:'fgoBack', onClick:()=>showBattleMenu(uid) },
    { id:'pkConfirmSurrender', label:'XÁC NHẬN ĐẦU HÀNG', cls:'pkSurrender', sub:'−'+loss+' ĐRL', onClick:()=>{
      if(bt!==BATTLE||bt.closed||bt.pending[0]!==uid||$('pkMenu').dataset.mode!=='surrender')return;
      if(RPGCombat.surrender(B))battleFinish();
    }}
  ]);
  const info=document.createElement('div');
  info.className='pkLossPreview';
  info.setAttribute('role','alert');
  info.innerHTML='<strong>Nhận thua?</strong><span>ĐRL <b>'+points+' → '+(points-loss)+'</b></span>'+
    (opts.final?'':'<span>Thời gian <b>+'+opts.battleMinutes+' phút</b></span>');
  $('pkMenu').prepend(info);
}
function showFightMenu(uid){
  const B = BATTLE.B, u = RPGCombat.unit(B, uid), op = RPGCombat.options(B, u);
  pkPrompt('Chọn đòn đánh.','Giữ để xem chi tiết · Chạm để ra đòn.');
  const items = [{ label:'Tấn công', cls:'fgoCmd buster', icon:'⚔️', sub:(op.basicEl?RPG.ELEMENTS[op.basicEl].icon+' ':'')+'Thường · +'+RPG.CFG.RAGE_ON_ATTACK+' Nộ', hint:'Đòn đánh thường lên 1 mục tiêu'+(op.basicEl?' (Hệ '+RPG.elementLabel(op.basicEl)+')':'')+'.',
                   action:{type:'attack'},onClick:()=>pickTarget(u,'single',t=>commit(uid,{type:'attack',target:t}),()=>showFightMenu(uid), op.basicEl,{type:'attack'}) }];
  RPGCombat.attackChoices(B,u).forEach(a=>items.push({
    label:a.name, cls:'fgoCmd quick', icon:'⚔️', sub:a.cost+' TL', hint:a.desc, disabled:!a.ready,
    action:{type:'attack',style:a.id},onClick:()=>pickTarget(u,'single',t=>commit(uid,{type:'attack',style:a.id,target:t}),()=>showFightMenu(uid),op.basicEl,{type:'attack',style:a.id})
  }));
  if(B.distinct){
    const state = u.f.classId==='mage' ? ' · Ấn '+(u.runes||0)+'/3' :
      u.f.classId==='assassin' ? ' · Liên đòn '+(u.chain||0)+'/3' :
      u.f.classId==='fighter' && u.guardReady ? ' · Đòn sau thủ +35%' : '';
    items[0].sub += state;
  }
  if(u.f.classId==='summoner')items[0].hint+=' Đánh dấu mục tiêu và tích 1 Ấn khi trúng.';
  op.skills.forEach((s,k)=>{
    items.push({ label:s.name, cls:'fgoCmd '+(k%2 ? 'quick' : 'arts'), icon:(k%2 ? '💨' : '✨'),
      sub: s.unlocked ? (u.cds[s.id]>0?'Hồi '+u.cds[s.id]+' lượt':s.blocked|| (s.cost>u.sp?'Thiếu '+Math.ceil(s.cost-u.sp)+' TL':(TARGET_LABEL[s.target]||'')+(s.cost?' · '+s.cost+' TL':''))) : 'Mở ở Lv'+s.lvl,
      hint:s.desc+(s.el?' (Hệ '+RPG.elementLabel(s.el)+')':'')+(s.cost?' · Tốn '+s.cost+' Thể Lực (đang có '+Math.round(u.sp)+')':''), disabled:!s.ready,
      action:{type:'skill',id:s.id},onClick:()=>castWithQte(uid,'skill',s) });
  });
  items.push({ label:'◀ Quay lại', cls:'fgoBack', onClick:()=>showBattleMenu(uid) });
  pkMenuSet('fight', items);
}
function showBagMenu(uid){
  const B = BATTLE.B, u = RPGCombat.unit(B, uid), op = RPGCombat.options(B, u);
  pkPrompt('Dùng vật phẩm nào?');
  const items = op.items.map(it=>({ label:it.name, itemId:it.id, sub:'x'+it.count, hint:it.desc,action:{type:'item',id:it.id},
    onClick:()=>pickTarget(u, it.target==='enemy'?'single':'none', t=>commit(uid,{type:'item',id:it.id,target:t}), ()=>showBagMenu(uid)) }));
  items.push({ label:'◀ Quay lại', cls:'fgoBack', onClick:()=>showBattleMenu(uid) });
  pkMenuSet('bag', items);
}
function pickTarget(u, kind, cb, back, el, action){
  if(kind!=='single'){ cb(null); return; }
  const legal = RPGCombat.legalTargets(BATTLE.B, u, false);
  if(legal.length<=1){ cb(legal[0] ? legal[0].uid : null); return; }
  pkPrompt('Chọn mục tiêu.');
  const items = legal.map(t=>({ label:t.name, sub:'HP '+t.hp+'/'+t.maxHp+elMatchTag(t, el), hoverUid:t.uid,action:action&&{...action,target:t.uid},
    onClick:()=>{ clearTargeted(); cb(t.uid); } }));
  items.push({ label:'◀ Quay lại', cls:'fgoBack', onClick:()=>{ clearTargeted(); back ? back() : showBattleMenu(u.uid); } });
  pkMenuSet('target', items);
  legal.forEach(t=>{
    const sp = BATTLE.sprites[t.uid];
    if(!sp) return;
    sp.classList.add('pickable');
    sp.onclick = ()=>{ clearTargeted(); cb(t.uid); };
    sp.onmouseenter = ()=>sp.classList.add('targeted');
    sp.onmouseleave = ()=>sp.classList.remove('targeted');
  });
}

/* Skill thường: chọn mục tiêu rồi tung chiêu NGAY (không QTE, hiệu lực 100%) — chọn hoàn toàn bằng bàn phím được.
   Ultimate: vẫn chạy QTE mũi tên (quality = độ chính xác 0..1) như một màn "nhấn nhá" của chiêu cuối. */
function castWithQte(uid, type, def){
  const u = RPGCombat.unit(BATTLE.B, uid);
  if(def.choices){
    pkPrompt('Chọn thực thể Hư Không · xuất hiện với 70% HP.');
    pkMenuSet('pact',def.choices.map(choice=>({
      label:choice.name,sub:choice.form==='sword'?'7 kiếm · Xuyên Thủ':'Khiên toàn đội',
      hint:choice.desc,action:{type,form:choice.form},
      onClick:()=>castWithQte(uid,type,{...choice,choices:null,el:'void'})
    })).concat([{label:'◀ Quay lại',cls:'fgoBack',onClick:()=>showBattleMenu(uid)}]));
    return;
  }
  const back = ()=> (type==='ultimate' ? showBattleMenu(uid) : showFightMenu(uid));
  pickTarget(u, def.target==='single' ? 'single' : 'none', tgt=>{
    if(type !== 'ultimate'){ commit(uid, {type, id:def.id, target:tgt, quality:1}); return; }
    $('pkMenu').innerHTML = '';
    pkPrompt(u.name+' tập trung niệm chiêu cuối...');
    const distinct = BATTLE.B.distinct;
    const profiles = {
      fighter:{count:3, windowMs:1700, parryWidth:0.25},
      assassin:{count:6, windowMs:1050, parryWidth:0.4},
      mage:{count:4, windowMs:1450, parryWidth:0.4, sequence:['ArrowUp','ArrowRight','ArrowDown','ArrowLeft']},
      healer:{count:4, windowMs:1500, parryWidth:0.6},
      summoner:{count:5, windowMs:1300, parryWidth:0.45, sequence:['ArrowLeft','ArrowLeft','ArrowRight','ArrowRight','ArrowUp']}
    };
    const profile = distinct ? profiles[u.f.classId] : null;
    const count = profile ? profile.count : (QTE_COUNT[u.f.classId] || 3) + 2;
    runArrowQte({
      mode:'attack',
      title:'✧ '+def.name.toUpperCase()+' — '+count+' MŨI TÊN',
      subtitle:u.name+' — '+(distinct?'Đúng hướng ngoài vùng sáng chỉ tính nửa điểm. ':'')+'Dưới 40% chính xác: thất bại. Q: bỏ QTE, chắc chắn 70% hiệu lực.'+(profile?.sequence?' Chuỗi: '+profile.sequence.map(k=>ARROW_GLYPHS[k]).join(' '):''),
      count, windowMs:profile ? profile.windowMs : 1500-(count-3)*60, feintChance:0,
      parryWidth:profile ? profile.parryWidth : 0.5, sequence:profile?.sequence,
      weightedTiming:distinct, fixedZone:distinct, shake:0, drift:0, allowSkip:true,
      onDone:(r)=>commit(uid, {type, id:def.id, form:def.form, target:tgt, quality:r.accuracy, skipped:!!r.skipped})
    });
  }, back, def.el,{type,id:def.id,form:def.form});
}
function commit(uid, action){
  if(!BATTLE||BATTLE.closed||BATTLE.B.over||BATTLE.pending[0]!==uid)return;
  BattlePreview.hide();
  const r = RPGCombat.submit(BATTLE.B, uid, action);
  if(!r.ok){
    pkSay('Không thể thực hiện ('+r.reason+').', ()=>showBattleMenu(uid));
    return;
  }
  BATTLE.pending.shift();
  battlePromptNext();
}

/* Phòng thủ bằng QTE: trận cuối (mọi đòn) hoặc SPELL BREAKER (chỉ Ultimate của địch) */
function runDefendQte(req, cb){
  if(BATTLE.auto){
    const bt=BATTLE;pkPrompt('AUTO · Bỏ QTE phòng thủ.');
    setTimeout(()=>{if(BATTLE===bt&&!bt.closed)cb(1);},250);
    return;
  }
  const B = BATTLE.B, src = RPGCombat.unit(B, req.src);
  $('pkMenu').innerHTML = '';
  if(req.ult){
    pkPrompt('⚠ '+src.name+' tung ULTIMATE "'+req.skill+'"!');
    runArrowQte({
      mode:'defend',
      title:'✦ SPELL BREAKER — '+src.name+' tung "'+req.skill+'"!',
      subtitle:'Bấm đúng hướng trong VÙNG SÁNG để PARRY hoàn toàn Ultimate!',
      count:3, windowMs:1250, feintChance:0.1, fairFeint:B.distinct, parryWidth:0.3, shake:0, drift:0,
      onDone:(r)=>{
        const mult = clamp(1 - (r.perfect + 0.5*r.blocked)/r.total, 0, 1);
        if(mult===0) cb(0);   // engine tự báo "SPELL BREAKER!" khi phá giải hoàn toàn
        else pkSay('Parry chưa trọn vẹn: '+r.perfect+' parry, '+r.blocked+' đỡ, '+r.hits+' trúng → nhận '+Math.round(mult*100)+'% sát thương.', ()=>cb(mult));
      }
    });
    return;
  }
  const complexity = clamp(1 + Math.floor(Math.random()*3) + Math.floor(B.round/4), 1, 5);
  const difficulty = clamp((B.round-1)*0.04 + (complexity-1)*0.08, 0, 1);
  runArrowQte({
    mode:'defend',
    title:'⚠ '+src.name+' RA ĐÒN — '+complexity+' MŨI TÊN',
    subtitle:'Bấm đúng hướng để ĐỠ 50%; bấm trong vùng sáng để PARRY (đỡ 100%)!',
    count:complexity, windowMs:clamp(1500-Math.round(difficulty*420),700,1700), feintChance:0.1,
    parryWidth:0.34-difficulty*0.2, shake:Math.round(difficulty*8),
    drift: difficulty>0.35 ? (difficulty-0.35)*0.5 : 0,
    onDone:(r)=>{
      const mult = clamp(1 - (r.perfect + 0.5*r.blocked)/r.total, 0, 1);
      pkSay('Phòng thủ: '+r.perfect+' parry, '+r.blocked+' đỡ, '+r.hits+' trúng → nhận '+Math.round(mult*100)+'% sát thương.', ()=>cb(mult));
    }
  });
}

function battleResolve(){
  $('pkMenu').innerHTML = '';
  BATTLE.gen = RPGCombat.roundGen(BATTLE.B);
  battleStep();
}
function battleStep(val){
  if(!BATTLE||BATTLE.closed||!BATTLE.gen)return;
  const r = BATTLE.gen.next(val);
  if(r.done){
    snapDisp(); renderBattle();
    const bt=BATTLE;
    setTimeout(()=>{if(BATTLE===bt&&!bt.closed)battleNextRound();},bt.fast ? 60 : 250);
    return;
  }
  const ev = r.value;
  if(ev.type==='over'&&ev.winner==='E'&&BATTLE.opts.protectFriend&&!BATTLE.B.rescued){
    pkSay('Iggy sủa dồn dập. Có tiếng người chạy tới từ phía cổng sân…',()=>battleStep());
    return;
  }
  if(ev.type==='dodgeRequest'){ runDefendQte(ev, mult=>battleStep(mult)); return; }
  if(ev.type==='round'){ $('battleTurnNum').textContent = ev.round; battleStep(); return; }
  const bt=BATTLE;
  applyEventFx(ev,()=>{if(BATTLE===bt&&!bt.closed)pkSay(ev.msg,()=>battleStep());});
}

/* ---- Hết trận: tổng kết, HP được lưu, tốn 1 giờ đồng hồ game ---- */
function spendTime(minutes, label){
  const from = S.gameMinutes;
  S.gameMinutes += minutes;
  addLog('⏳ '+label+' ('+formatClock(from)+' → '+formatClock(S.gameMinutes)+').', '');
  advanceWorld(minutes);
  if(S.running) S.invulnUntil = Math.max(S.invulnUntil, S.gameMinutes + 10); // không bị TIU bắt ngay sau khi xong
  markActionDirty();
}

function battleFinish(){
  const B = BATTLE.B, opts = BATTLE.opts;
  if(opts.protectFriend&&tobyRescue(BATTLE))return;
  const sum = RPGCombat.settle(B);
  syncPersonalQuests();
  if(!sum) return;
  B.units.filter(u=>!u.isSummon&&!u.f.isPlayer&&!u.f.tiu&&!u.f.mob&&!u.f.escapedOne).forEach(u=>{
    const f=u.f;f.npcStats=f.npcStats||{wins:0,losses:0,events:0};
    f.npcStats[u.side===sum.winner?'wins':'losses']++;
    f.combatMemory={sp:u.sp,rage:u.rage,cds:JSON.parse(JSON.stringify(u.cds)),statuses:JSON.parse(JSON.stringify(u.st))};
  });
  if(opts.challenge)opts.enemyIds.forEach(id=>{ S.duelDone[id] = true; });
  S.knownElements = S.knownElements || {};
  Object.keys((BATTLE && BATTLE.B && BATTLE.B.known) || {}).forEach(id=>{ S.knownElements[id] = true; });
  if(opts.tiu)window.TiuHunt.vanish(S,opts.battleMinutes);
  const won = sum.winner==='A';
  if(won)Journey.report().wins++;
  if(won && opts.tiu)Journey.unlock('hunter');
  if(opts.escapedOne)Journey.unlock('secret');
  { const mp = RPG.player();
    if(won && opts.tiu){
      mp.tiuKills = (mp.tiuKills||0) + 1;
      const plan=B.units.find(u=>u.f?.tiu)?.openingPlan;
      if(plan)window.TiuHunt.ensure(S).failedPlan=plan;
    }
    if(opts.protectFriend){
      delete S.friendHunter;
      if(!won)mp.quests.TOBY.step=0;
      TD.drawDirty=true;
    }
    if(won && opts.mob){ mp.mobKills = (mp.mobKills||0) + 1; if(opts.guardianRoom && S.guardians[opts.guardianRoom]) S.guardians[opts.guardianRoom].defeated = true; }
    if(!won && opts.mob){
      retreatFromRoom();
      if(opts.protectFriend && S.playerRoom==='FIELD')tdEnterRoom('FIELD');
    }
    if(opts.cleanup) opts.cleanup(); }
  BATTLE.closed = true;
  $('pkAuto').disabled=false;
  if(window.BattleFX)window.BattleFX.clear();
  clearTimeout(BATTLE.autoTimer);BATTLE.auto=false;syncBattleAuto();
  stopBattleOst(true);
  clearTimeout(BATTLE.sayTimer);
  $('battleOverlay').classList.add('hidden');

  const me = RPG.player();
  let html = (sum.relationships || []).map(msg=>'<p>'+msg+'</p>').join('');
  if(opts.protectFriend){
    html+='<p>'+(won?'Iggy đã an toàn!':'Iggy trốn vào bụi cỏ. Trở lại sân bóng để bảo vệ nó.')+'</p>';
    if(B.rescued)html+='<p>Toby đã trở thành đồng đội của bạn.</p>';
  }
  if(opts.tiu)html+='<p>The TIU đã tan biến. '+(S.tiuRespawnAt>=S.nightTotalMin?'Bạn an toàn trước nó đến hết đêm.':'Hồi sinh lúc <b>'+formatClock(S.tiuRespawnAt)+'</b> · 2 giờ sau trận đấu.')+'</p>';
  if(sum.darkDetermination){
    html += '<p class="darkDetermination"><b>✦ DARK DETERMINATION</b><br>Bạn đã thắng cả 4 NPC trong đêm đầu. +25% sát thương đòn đánh, kỹ năng và triệu hồi trong suốt hành trình!</p>';
    addLog('✦ Nhận Dark Determination: +25% sát thương đòn đánh, kỹ năng và triệu hồi.', 'good');
  }
  if(sum.darkCore){
    html += '<p><b>🖤 Nhận Dark Core!</b><br>Một giọng nói thoát khỏi The TIU: “Tới sân thượng tòa E. Tôi sẽ chờ.”</p>';
    addLog('🖤 Nhận Dark Core từ The TIU. Hãy tới tòa E.', 'good');
  }
  sum.duels.forEach(d=>{
    if(d.escapedOne){
      if(B.surrendered)html+='<p><b>−'+d.lost+' ĐRL</b> do đầu hàng.</p>';
      html += d.reward ? '<p><b>✦ Nhận Will of the Escaped One!</b><br>Đã trang bị vào ô vũ khí: +24 ATK, +8 SPD, +10% chí mạng.</p>' : '<p>The Escaped One thở dài thất vọng và biến mất. Bạn không nhận được vũ khí.</p>';
      addLog(d.reward ? '✦ Nhận và trang bị Will of the Escaped One.' : 'The Escaped One thở dài thất vọng rồi biến mất.', d.reward ? 'good' : 'warn');
      return;
    }
    if(d.mob){
      if(won){
        const dl = Object.keys(d.drops||{}).map(k=>RPG.COMPONENTS[k].icon+' '+RPG.COMPONENTS[k].name+' x'+d.drops[k]).join(', ');
        html += `<p><b>Hạ gục ${d.mobName}!</b> +${d.drl} ĐRL · +${d.exp.gained} EXP${dl?'<br>Rơi ra: '+dl:''}</p>`;
        d.exp.unlocked.forEach(u=>{ html += `<p style="color:var(--amber);">✦ LÊN CẤP Lv${u.lvl}: mở ${u.isUltimate?'ULTIMATE':'kỹ năng'} "${u.name}"!</p>`; });
      } else html += `<p><b>−${d.lost} ĐRL</b> — bạn bị ${d.mobName} đẩy lui.</p>`;
      return;
    }
    if(d.tiu){
      if(won){
        html += `<p><b style="color:#b46cff;">+${d.tainted} ĐRL VẤY BẨN</b> 🖤 — bạn đã hạ The TIU!<br><span style="font-size:11px;color:var(--text-dim);">Đổi lấy vật phẩm đặc biệt ở quầy Căn tin (tổng: ${me.taintedDrl||0}).</span></p>`;
        html += `<p>+${d.exp.gained} EXP</p>`;
        d.exp.unlocked.forEach(u=>{ html += `<p style="color:var(--amber);">✦ LÊN CẤP Lv${u.lvl}: mở ${u.isUltimate?'ULTIMATE':'kỹ năng'} "${u.name}"!</p>`; });
      } else {
        html += `<p><b>−${d.lost} ĐRL</b> bị The TIU lấy đi.</p>`;
      }
      return;
    }
    const foe = RPG.get(won ? d.loserId : d.winnerId);
    html += `<p><b>${won ? '+'+d.drl : '−'+d.lost} ĐRL</b> ${won ? 'cướp từ' : 'bị trừ bởi'} ${foe.name}.</p>`;
    if(won){
      html += `<p>+${d.exp.gained} EXP`+(d.loot?` · cướp được ${RPG.ITEMS[d.loot].icon} ${RPG.ITEMS[d.loot].name}`:'')+`</p>`;
      if(d.pieces && d.pieces.length) html += `<p style="color:var(--amber);">💠 Cướp được Mảnh La Peace: <b>${d.pieces.map(k=>RPG.LAPEACE_PIECES[k].icon+' '+RPG.LAPEACE_PIECES[k].name).join(', ')}</b>!<br><span style="font-size:11px;">${d.pieces.map(k=>RPG.LAPEACE_PIECES[k].desc).join('<br>')}</span></p>`;
      d.exp.unlocked.forEach(u=>{ html += `<p style="color:var(--amber);">✦ LÊN CẤP Lv${u.lvl}: mở ${u.isUltimate?'ULTIMATE':'kỹ năng'} "${u.name}"!</p>`; });
      if(d.exp.levelsGained.length && !d.exp.unlocked.length) html += `<p style="color:var(--amber);">✦ LÊN CẤP Lv${me.level}: chỉ số tăng 10%!</p>`;
    }
  });
  sum.allyExp.forEach(a=>{
    const points=a.tainted?'+'+a.tainted+' ĐRL vấy bẩn':'+'+a.drl+' ĐRL';
    html += `<p class="caseRecord">Phần của ${escapeTutorialHtml(RPG.get(a.id).name)} · ${points} · +${a.exp.gained} EXP</p>`;
  });
  html += `<p style="color:var(--text-dim);font-size:12px;">ĐRL: <b>${me.drl}</b> · HP còn lại: <b>${me.hp}/${me.maxHp}</b> (được giữ cho trận sau)</p>`;
  if(!opts.final) html += `<p style="color:var(--text-dim);font-size:12px;">⏳ Trận đấu kéo dài ${opts.battleMinutes} phút (${formatClock(S.gameMinutes)} → ${formatClock(S.gameMinutes+opts.battleMinutes)}).</p>`;

  const afterLines = opts.escapedOne ? (won ? DLG.ESCAPED_WIN : DLG.ESCAPED_LOSE) : opts.final ? null : (won ? DLG.AFTER_WIN : DLG.AFTER_LOSE)[opts.enemyIds[0]];
  showModal(won ? '★ CHIẾN THẮNG!' : B.surrendered?'ĐÃ ĐẦU HÀNG':'✖ THẤT BẠI', html, [{ label:'Tiếp tục', primary:true, onClick:()=>{
    closeModal(true);
    const proceed = ()=>{
      if(opts.final){ endFinal(won, opts.path); return; }
      BATTLE = null;
      if(opts.escapedOne){
        S.escapedRooftop = false;
        tdEnterRoom('E');
        addLog('Thang máy đưa bạn trở lại tòa E.', '');
      }
      S.paused = false; S.lastTick = performance.now();
      if(opts.tiu)addLog('The TIU tan biến. Nó cần 2 giờ để hồi sinh.','tiu');
      spendTime(opts.battleMinutes, 'Trận đấu kéo dài '+opts.battleMinutes+' phút');
      if(S.running&&!opts.escapedOne&&!opts.tiu)window.TiuHunt.noise(S,S.playerRoom,'battle',ROOM_DEF,{safe:isRoomSafe,log:addLog});
      if(S.running){ refreshAll(); persistSave(); }
      if(won&&opts.incidentRoom&&S.running&&S.activeEvents[opts.incidentRoom]&&S.playerRoom===opts.incidentRoom){incidentConsent={room:opts.incidentRoom,shared:[]};startMinigame(opts.incidentRoom);}
    };
    if(opts.protectFriend&&won){
      reuniteFriend(proceed);
    }else if(opts.tiu && !STORY.flags.origin){
      STORY.flags.origin=true; Journey.unlock('origin');
      playDLG(DLG.LORE_ORIGIN,proceed);
    }else if(afterLines) playDLG(afterLines, proceed, { npcId:opts.enemyIds[0] }); else proceed();
  }}]);
}


/* ============== KẾT THÚC ĐÊM / CHƯƠNG / GAME ============== */
function showGameOver(title, sub, retryLabel){
  $('goRecap').replaceChildren();
  S.running = false;
  if(title.indexOf('BAD ENDING')<0) $('gameOverScreen').classList.remove('end-giveup');
  document.querySelector('#gameOverScreen h1').textContent = title;
  $('goSub').textContent = sub;
  $('retryBtn').textContent = retryLabel || 'THỬ LẠI ĐÊM NÀY';
  $('gameOverScreen').classList.remove('hidden');
}
function showWinScreen(title, sub, btnLabel, onBtn){
  $('winRecap').replaceChildren();
  S.running = false;
  $('winTitle').textContent = title;
  $('winSub').textContent = sub;
  const b = $('nextNightBtn');
  b.textContent = btnLabel;
  b.classList.toggle('hidden', !onBtn);
  b.onclick = ()=>{ $('winScreen').classList.add('hidden'); onBtn && onBtn(); };
  $('winScreen').classList.remove('hidden');
}

function endNight(){
  if(!S.running) return;
  S.running = false;
  NPC_WORLD.finishAll(S,addLog);
  if(S.chapter===1){
    const standing=RPG.standing(RPG.player());
    const out = RPG.eliminateLowest();
    const recap=Journey.recap(out,standing);
    let sub = 'Kết thúc '+nightName(1,S.night)+'. ';
    if(out){
      sub += Journey.elimination(out);
      if(out.droppedPieces && out.droppedPieces.length) sub += 'Mảnh La Peace của họ ('+out.droppedPieces.map(k=>RPG.LAPEACE_PIECES[k].name).join(', ')+') thất lạc, có thể xuất hiện lại. ';
      if(out.playerEliminated){
        showGameOver('BẠN ĐÃ BỊ LOẠI', sub, 'THỬ LẠI ĐÊM NÀY');
        $('goRecap').innerHTML=recap;
        return;
      }
    }
    sub += 'Còn lại '+RPG.aliveFighters().length+' người.';
    if(S.night<3){
      showWinScreen('QUA ĐÊM '+S.night, sub, 'ĐÊM TIẾP THEO', ()=>beginNight(1, S.night+1, {}));
    } else {
      showWinScreen('HẾT CHAPTER 1', sub, 'SANG CHAPTER 2', ()=>beginChapter2());
    }
    $('winRecap').innerHTML=recap;
  } else {
    showWinScreen('QUA ĐÊM CHUẨN BỊ', 'Đội hình sẽ hồi đầy HP trước trận.', 'VÀO TRẬN CUỐI', ()=>beginNight(2, 2, {}));
    $('winRecap').innerHTML=Journey.recap();
  }
}

function beginChapter2(){
  // Đồng đội còn sống phản bội: chỉ còn 1 suất tốt nghiệp. Mỗi đồng đội có một cảnh riêng (DLG.BETRAY_BY).
  const meB = RPG.player();
  const allies = RPG.partyAllies().map(a=>({ id:a.id, name:a.name, bond:!!(meB.bonds && meB.bonds[a.id]) }));
  RPG.partyAllies().forEach(a=>RPG.dismiss(a));
  const finish = ()=>beginNight(2, 1, {});
  const chain = allies.slice().reverse().reduce(
    (next, a)=> ()=> a.bond
      ? playDLG([{spk:a.name, text:'Chỉ có một suất tốt nghiệp... nhưng tôi không thể quay lưng với cậu. Tôi rút lui. Hãy thắng thay cả phần của tôi.'}], ()=>{ RPG.addItem(meB,'bimbim',2); addLog('🤝 '+a.name+' rút lui và để lại 2 Bim bim cho bạn.', 'good'); next(); }, { npcId:a.id })
      : playDLG((DLG.BETRAY_BY && DLG.BETRAY_BY[a.id]) || DLG.BETRAY, next, { npcId:a.id, vars:{ ALLY:a.name } }),
    ()=> playDLG(DLG.INTRO_CH2, finish, {})
  );
  chain();
}

function bondedFighters(){
  const me = RPG.player();
  return RPG.NPC_ROSTER.map(n=>RPG.get(n.id)).filter(f=>f && me.bonds && me.bonds[f.id]);
}
function finalTiu(mult){
  const me = RPG.player(), tiu = RPG.makeTiu(me.level, 3), o = tiu.statsOverride;
  tiu.finalForm = true;
  const k = mult * (1 + 0.3*(S.ng||0));
  o.hp = Math.round(o.hp*k); o.atk = Math.round(o.atk*k); o.def = Math.round(o.def*(1+(k-1)*0.5));
  tiu.hp = tiu.maxHp = o.hp; tiu.name = 'The TIU · Hiện thân cuối cùng';
  return tiu;
}
/* Nhánh HÒA BÌNH: dùng La Peace — đồng đội Gắn bó chiến đấu cùng bạn chống lại The TIU thật sự */
function startPeaceFinal(){
  const me = RPG.player(), allies = bondedFighters().slice(0,2);
  allies.forEach(f=>{ f.hp = f.maxHp; });
  playDLG(DLG.LORE_PEACE_FINAL, ()=>startBattle({ enemyIds:['TIU'], enemyFighters:[finalTiu(1.15)], allyFighters:allies, final:true, path:'peace' }), {});
}
/* Nhánh SA ĐỌA: hấp thụ ĐRL vấy bẩn — mạnh lên rõ rệt nhưng một mình đối đầu The TIU thật sự */
function startDarkFinal(){
  const me = RPG.player(), base = RPG.getStats(me), stash = me.statsOverride;
  const t = (me.taintedDrl||0) + (me.tiuKills||0);
  const up = Math.min(0.9, 0.35 + 0.05*t);
  me.statsOverride = { hp:Math.round(base.hp*(1+up)), atk:Math.round(base.atk*(1+up)), def:Math.round(base.def*(1+up*0.5)), spd:base.spd+8 };
  me.maxHp = me.statsOverride.hp; me.hp = me.maxHp; me.taintedDrl = 0;
  addLog('🖤 Bạn hấp thụ toàn bộ ĐRL vấy bẩn: sức mạnh tăng '+Math.round(up*100)+'% nhưng thứ gì đó bên trong đang thay đổi.', 'danger');
  const cleanup = ()=>{ if(stash) me.statsOverride = stash; else delete me.statsOverride; const st = RPG.getStats(me); me.maxHp = st.hp; me.hp = Math.min(me.hp, st.hp); };
  playDLG(DLG.LORE_DARK_FINAL, ()=>startBattle({ enemyIds:['TIU'], enemyFighters:[finalTiu(1.1)], final:true, path:'dark', cleanup }), {});
}
function startFinalBattle(){
  const me = RPG.player(), foe = RPG.aliveFighters().find(f=>!f.isPlayer);
  const canPeace = bondedFighters().length>=2 && (me.pieces||[]).length>=RPG.CFG.LAPEACE_NEEDED;
  const canDark  = (me.tiuKills||0)>=2 && !!me.taintedEver;
  const fightPath = ()=>{
    if(!foe){ endFinal(true,'fight'); return; }
    const lines = (DLG.FINAL_BY && DLG.FINAL_BY[foe.id]) || DLG.INTRO_CH2_FINAL;
    playDLG(lines, ()=>startBattle({ enemyIds:[foe.id], final:true, path:'fight' }), { npcId:foe.id, vars:{ FOE:foe.name } });
  };
  if(!canPeace && !canDark){ fightPath(); return; }
  // Có nhánh đặc biệt: người chơi chọn con đường dẫn tới kết thúc khác nhau
  const btns = [];
  if(canPeace) btns.push({ label:'💠 Dùng La Peace — từ chối luật mô phỏng', primary:true, onClick:()=>{ closeModal(true); startPeaceFinal(); } });
  if(canDark)  btns.push({ label:'🖤 Hấp thụ ĐRL vấy bẩn — chấp nhận bị bóp méo', danger:true, onClick:()=>{ closeModal(true); startDarkFinal(); } });
  btns.push({ label:'⚔ Chiến đấu theo luật giải đấu', onClick:()=>{ closeModal(true); fightPath(); } });
  showModal('★ NGÃ BA CUỐI CÙNG', `<p style="font-size:14px;">Bảng ĐRL chỉ còn lại bạn và ${foe?foe.name:'The TIU'}. Nhưng những gì bạn mang theo mở ra những con đường khác:</p>
    ${canPeace?`<p style="font-size:13px;">💠 <b>La Peace</b> — các đồng đội Gắn bó (${bondedFighters().map(f=>f.name).join(', ')}) sẽ chiến đấu <b>bên cạnh</b> bạn chống lại The TIU thật sự. Dẫn tới kết thúc <b>hòa bình</b>.</p>`:''}
    ${canDark?`<p style="font-size:13px;">🖤 <b>ĐRL vấy bẩn</b> — bạn mạnh lên rất nhiều, nhưng một mình đối đầu The TIU thật sự. Dẫn tới kết thúc <b>sa đọa</b>.</p>`:''}
    <p style="font-size:13px;">⚔ <b>Luật giải đấu</b> — đấu với ${foe?foe.name:'người cuối cùng'} như thường lệ.</p>`, btns);
}
/* ============== NHIỀU KẾT THÚC + NEW GAME+ ============== */
const ENDINGS = {
  normal:   { title:'TỐT NGHIỆP LOẠI GIỎI', tag:'Kết thúc thường', cls:'end-normal' },
  alone:    { title:'NGƯỜI CUỐI CÙNG CÒN ĐỨNG', tag:'Kết thúc cô độc', cls:'end-alone' },
  together: { title:'CÙNG TỐT NGHIỆP', tag:'Kết thúc hòa bình', cls:'end-together' },
  tiu:      { title:'THE TIU KẾ NHIỆM', tag:'Kết thúc sa đọa', cls:'end-tiu' },
  all:      { title:'Ý CHÍ THỰC SỰ', tag:'Kết thúc hoàn hảo', cls:'end-all' }
};
/* Mỗi kết thúc là một chuỗi cảnh riêng, có nhân vật và sự thật riêng về The TIU */
function endingScenes(key, me){
  const B = bondedFighters().map(f=>f.name), n1 = B[0] || 'Một người bạn', n2 = B[1] || 'Một người bạn khác';
  const T = (t)=>({spk:'THE TIU', text:t}), N = (t)=>({spk:'', text:t}), M = (t)=>({spk:me.name, text:t}), A = (nm,t)=>({spk:nm, text:t});
  switch(key){
    case 'normal': return [
      N('Bạn bước ra khỏi khuôn viên. Mỗi bước đi, cảm giác ấy nhạt dần: Nộ, Thể lực, những kỹ năng từng cuộn trong người.'),
      T('Mô phỏng kết thúc. Ý chí của bạn được trả về — trừ phần tôi giữ lại.'),
      M('Phần nào?'),
      T('Phần đã dám thắng người khác để sống sót. Tôi lưu nó lại, cho đợt sinh viên sau.'),
      N('Tấm bằng Giỏi nằm trong tay bạn. Nó có thật. Nhưng bạn không còn chắc người nhận nó có còn hoàn toàn là mình.')
    ];
    case 'alone': return [
      N('Không ai chờ bên ngoài cổng. Không ai nhớ tên bạn, và bạn cũng không nhớ nổi tên của ai.'),
      T('Tôi đã mô phỏng ý chí của năm người. Chỉ còn một bản sao chạy tới đích.'),
      M('...'),
      T('Ý chí không hướng về ai sẽ chỉ còn là con số. Tôi tiếc, bởi bạn là bản mô phỏng mạnh nhất tôi từng dựng.'),
      N('Bạn nắm tấm bằng Giỏi. Nó lạnh. Cả khuôn viên UIT im lặng như thể chưa từng có ai ở đó.')
    ];
    case 'together': return [
      N('Ba mảnh La Peace chạm vào nhau. Ánh sáng tràn qua khuôn viên và xóa những luật mà The TIU đã dựng.'),
      T('Ý chí thật... không thể bị lượng hóa. Tôi đã mô phỏng sai ngay từ đầu.'),
      A(n1,'Tôi nhớ rồi. Tôi nhớ mình thật sự là ai, không phải con số trên bảng điểm.'),
      A(n2,'Cảm ơn cậu. Cậu đã không bỏ ai lại phía sau.'),
      N('Không còn suất duy nhất nào nữa. Tất cả cùng bước qua cổng, cùng nhận tấm bằng, cùng quên đi ĐRL.'),
      T('Mô phỏng chấm dứt. Hãy sống bằng chính sức mạnh của mình.')
    ];
    case 'tiu': return [
      N('ĐRL vấy bẩn tan vào người bạn, và bóng tối thì thầm bằng chính giọng của bạn.'),
      T('Tôi đã tìm người thay mình từ rất lâu. Ý chí dám bị bóp méo để thắng... chính là thứ tôi cần.'),
      M('Mình... không muốn.'),
      T('Không ai muốn. Nhưng tôi cũng đã từng là một sinh viên như bạn.'),
      N('Khuôn viên UIT sáng đèn. Một khóa sinh viên mới bước vào, thiếu Điểm Rèn Luyện — và bạn, giờ là The TIU, bắt đầu mô phỏng ý chí của họ.')
    ];
    case 'all': return [
      N('La Peace hội tụ. ĐRL vấy bẩn tan ra thành những đốm sáng, và The TIU gục xuống lần cuối — rồi mỉm cười.'),
      T('Ra là vậy. Tôi chưa bao giờ là kẻ tạo ra sức mạnh. Tôi chỉ là nơi ý chí của những người bị loại không có chỗ để đi.'),
      A(n1,'Cậu... đã đánh thức tất cả bọn mình.'),
      A(n2,'Những người đã bị loại. Họ đang ở đây. Họ vẫn đứng ở đây.'),
      N('Những bóng người trong The TIU lần lượt bước ra, từng người một, nhận lại hình hài của chính mình.'),
      T('Mô phỏng khép lại. Tôi không còn là chương trình — tôi là lời cảm ơn gửi đến bạn.'),
      N('Giải đấu chấm dứt. Không ai bị loại, không ai bị lãng quên. Bạn không còn là kẻ sống sót — bạn là người đã cứu tất cả.')
    ];
  }
  return [];
}
function computeEnding(path){
  const me = RPG.player();
  const bonds = Object.keys(me.bonds||{}).filter(k=>me.bonds[k]).length;
  const tiuCond = (me.tiuKills||0) >= 2 && !!me.taintedEver;
  if(path==='peace') return tiuCond ? 'all' : 'together';
  if(path==='dark') return 'tiu';
  return bonds===0 ? 'alone' : 'normal';
}
function recordEnding(key){
  try{
    const storage = saveStorage();
    const got = JSON.parse(storage.getItem('tiu_endings')||'[]');
    if(got.indexOf(key)<0){ got.push(key); storage.setItem('tiu_endings', JSON.stringify(got)); }
    return got.length;
  }catch(e){ return 1; }
}
function startNewGamePlus(endKey){
  const old = RPG.player(), ng = (old.ngPlus||0) + 1;
  const keep = { name:old.name, classId:old.classId, equip:old.equip||{},
                 escapedWillOwned:!!old.escapedWillOwned || old.escapedOutcome==='won',
                 taintedDrl:old.taintedDrl||0, taintedEver:!!old.taintedEver,
                 items:Object.assign({}, old.items), components:Object.assign({}, old.components),
                 bondsKeep:Object.assign({}, old.bonds||{}) };
  delete keep.items.dark_core; // lõi nhiệm vụ phải được kiếm lại trong hành trình mới
  // Phần thưởng NG+ riêng cho từng kết thúc
  let perkText = '';
  if(endKey==='normal'){ perkText = 'Giữ trang bị, di vật và các đồng đội Gắn bó.'; }
  else if(endKey==='alone'){ keep.bondsKeep = {}; }
  else if(endKey==='together'){ perkText = 'Giữ các đồng đội Gắn bó.'; }
  else if(endKey==='tiu'){ keep.taintedDrl += 10; keep.taintedEver = true; keep.items.tainted_bimbim = (keep.items.tainted_bimbim||0) + 2; perkText = '+10 ĐRL vấy bẩn và 2 Bim Bim Nhiễm Bẩn, nhưng không giữ Gắn bó.'; keep.bondsKeep = {}; }
  else if(endKey==='all'){ keep.taintedDrl += 10; keep.taintedEver = true; perkText = '+10 ĐRL vấy bẩn và giữ các đồng đội Gắn bó.'; }
  else { keep.bondsKeep = {}; }
  RPG.init({ playerName:keep.name, playerClass:keep.classId });
  const me = RPG.player();
  Object.assign(me, { level:1, exp:0, equip:keep.equip, escapedWillOwned:keep.escapedWillOwned,
                      taintedDrl:keep.taintedDrl, taintedEver:keep.taintedEver, items:keep.items, components:keep.components, ngPlus:ng, bonds:keep.bondsKeep });
  const st = RPG.getStats(me); me.maxHp = st.hp; me.hp = st.hp;
  resetStory();
  beginNight(1, 1, {});
  addLog('♻ NEW GAME+ '+ng+': bắt đầu Lv1, giữ trang bị và di vật. NPC phát triển bằng EXP thực tế; đêm nào cũng có biến cố.', 'warn');
  if(perkText) addLog('🎁 Phần thưởng kết thúc "'+(ENDINGS[endKey]?ENDINGS[endKey].tag:'')+'": '+perkText, 'good');
}
function endFinal(won, path){
  BATTLE = null;
  if(won){
    const me = RPG.player();
    const key = computeEnding(path), e = ENDINGS[key];
    const winLines = (path==='peace' || path==='dark') ? [] : DLG.WIN_FINAL;
    const showEnd = ()=>{
      playDLG(endingScenes(key, me), ()=>{
        if(me.curfew)Journey.unlock('hard');
        const n = recordEnding(key), total = Object.keys(ENDINGS).length;
        const hint = n<total ? ' Còn '+(total-n)+' kết thúc chưa mở — thử Gắn bó với đồng đội, gom đủ La Peace, hoặc hạ The TIU nhiều lần.' : ' Bạn đã mở tất cả kết thúc!';
        const ws = $('winScreen');
        Object.keys(ENDINGS).forEach(k=>ws.classList.remove(ENDINGS[k].cls));
        ws.classList.add(e.cls);
        showWinScreen(e.title, '['+e.tag+' · '+n+'/'+total+'] '+me.name+' kết thúc với '+me.drl+' ĐRL (Lv'+me.level+').'+hint, 'NEW GAME+ (giữ nhân vật)', ()=>startNewGamePlus(key));
      }, {});
    };
    if(winLines.length) playDLG(winLines, showEnd); else showEnd();
  } else {
    showGameOver('BẠN ĐÃ THUA CHUNG CUỘC', path==='peace' ? 'Ý chí chung chưa đủ mạnh để phá vỡ mô phỏng.' : (path==='dark' ? 'Bóng tối nuốt chửng bạn trước khi bạn kịp mạnh lên.' : 'Suất tốt nghiệp loại Giỏi thuộc về người khác.'), 'THỬ LẠI TRẬN CUỐI');
  }
}

/* ============== FLOW ============== */
function refreshAll(){
  if(!S) return;
  syncPersonalQuests();
  refreshHud(); refreshMap(); refreshActionPane();
}
function beginNight(chapter, night, opts){
  opts = opts || {};
  stopBattleOst(false);
  const previousHunt=S?.tiuHunt;
  S = freshState(night, chapter, {});
  window.TiuHunt.inherit(S,previousHunt);
  Journey.init();
  if(RPG.getState()) RPG.healAll();   // nghỉ ngơi qua ngày: HP hồi đầy khi bắt đầu đêm mới
  addLog('Ca đêm '+nightName(chapter,night)+' bắt đầu lúc '+formatClock(0)+'. Bạn xuất phát tại '+ROOM_DEF[S.playerRoom].name+'.', '');
  if(chapter===1)addLog('👁 '+window.TiuHunt.description(S),'warn');
  buildMap();
  refreshAll();
  hideAllOverlays();
  $('pauseMenu').classList.add('hidden');
  $('battleOverlay').classList.add('hidden');
  $('mgModal').classList.add('hidden');
  BATTLE = null;
  refreshBagBadge();
  saveCheckpoint();
  persistSave();
  resumeNightScene();
}
function resumeNightScene(){
  const chapter=S.chapter,night=S.night;
  if(chapter===2 && night===2){S.introPending=false;S.tiuOn=false;S.final=true;startFinalBattle();return;}
  if(!S.introPending)return;
  const done=()=>{S.introPending=false;S.lastTick=performance.now();scheduleAutoSave();};
  if(chapter===1){
    const lines=night===1?DLG.INTRO_CH1:DLG.INTRO_CH1_NIGHT[night];
    const tip=pick(DLG.LORE_TIPS||['']);if(tip)addLog(tip,'');
    if(lines){
      const vars={START:RPG.CFG.START_DRL,GAIN:RPG.CFG.DRL_STEAL_PCT*100,LOSS:RPG.CFG.DRL_PLAYER_LOSS_PCT*100,END:formatClock(S.nightTotalMin)};
      if(night===1 && !S.ng){
        playDLG(lines,()=>{
          STORY.flags.origin=true;
          Journey.unlock('origin');
          playDLG(DLG.LORE_ORIGIN,done);
        },{vars});
      }else playDLG(lines,done,{vars});
    }else done();
  }else done();
}

function hideAllOverlays(){
  clearTiuCapture();
  window.ClassPicker?.close();
  ['titleScreen','settingsScreen','gameOverScreen','winScreen'].forEach(id=>{
    const el = $(id); if(el) el.classList.add('hidden');
  });
}
function showTitle(){
  stopBattleOst(false);
  hideAllOverlays();
  $('mgModal').classList.add('hidden');
  $('titleScreen').classList.remove('hidden');
  startOst(TITLE_OST);
  refreshContinueBtn();
}
function refreshContinueBtn(){
  const btn = $('continueBtn');
  const data=readSaveGame();
  if(btn) btn.classList.toggle('hidden', !data);
  $('continueSummary').textContent = data ? 'Hành trình đang dở · Chương '+data.state.chapter+' · '+nightName(data.state.chapter,data.state.night)+' · '+new Date(data.savedAt).toLocaleString('vi-VN') : 'Hành trình của bạn bắt đầu tại đây.';
}

/* ============== GAME MỚI: TÊN + THẺ CHỌN CLASS ============== */
function startNewGame(curfew=false){
  stopBattleOst(false);
  hideAllOverlays();
  S = null;
  showModal('NHẬP TÊN', `<p style="font-size:12px;color:var(--text-dim);">Để trống sẽ dùng tên mặc định.</p>
    <input id="playerNameInput" type="text" maxlength="24" placeholder="${RPG.DEFAULT_PLAYER_NAME}" style="width:100%;padding:8px;font-size:15px;background:#111;color:#eee;border:1px solid #555;border-radius:4px;">`,
    [{ label:'Tiếp tục', primary:true, onClick:()=>{
        const name = ($('playerNameInput').value||'').trim();
        openClassSelection(name,curfew);
      }},
     { label:'Quay lại', onClick:()=>{ closeModal(); showTitle(); } }]);
  setTimeout(()=>{ const i = $('playerNameInput'); if(i) i.focus(); }, 50);
}
function openClassSelection(name,curfew){
  closeModal(true);
  window.ClassPicker.open({
    onBack:()=>{startNewGame(curfew);$('playerNameInput').value=name;},
    onSelect:classId=>{
      RPG.init({playerName:name,playerClass:classId});
      if(curfew===true) RPG.player().curfew=true;
      resetStory();
      beginNight(1,1,{});
    }
  });
}

/* ============== CÀI ĐẶT ============== */
function buildSettings(){
  const wrap = $('settingsWrap');
  wrap.innerHTML = '';
  const volRow = document.createElement('div');
  volRow.className = 'settingRow';
  volRow.innerHTML = `<div><div class="slabel">Âm lượng tổng</div><div class="sdesc">Chỉnh âm lượng chung của trò chơi.</div></div>
    <div class="volRow">
      <input type="range" class="volSlider" id="masterVolumeSlider" min="0" max="100" value="${SETTINGS.masterVolume}">
      <span class="volVal" id="masterVolumeVal">${SETTINGS.masterVolume}%</span>
    </div>`;
  wrap.appendChild(volRow);
  const volSlider = volRow.querySelector('#masterVolumeSlider');
  const volVal = volRow.querySelector('#masterVolumeVal');
  volSlider.oninput = ()=>{
    const v = parseInt(volSlider.value,10);
    SETTINGS.masterVolume = v;
    if(window.CombatAudio) window.CombatAudio.sync();
    volVal.textContent = v+'%';
    try{ localStorage.setItem('uit_master_volume', String(v)); }catch(e){}
  };
  [
    {key:'shake', label:'Rung màn hình', desc:'Rung khi bị bắt, nhận sát thương, làm QTE và giải đố.'},
    {key:'flash', label:'Hiệu ứng chớp đỏ', desc:'Chớp đỏ khi bị bắt và nhiễu sáng khi giải đố.'},
    {key:'storyPace', label:'Nhịp khám phá chậm', desc:'Đồng hồ đêm thường chạy hết trong 7 phút 30 giây khi bật, 5 phút khi tắt. Di chuyển và chiến đấu vẫn tốn thời gian trong game.'},
    {key:'instantText', label:'Hiện lời thoại ngay', desc:'Hiện đầy đủ chữ, không chờ hiệu ứng đánh máy.'},
    {key:'battleAuto', label:'Auto chiến đấu', desc:'Ưu tiên Ultimate, kỹ năng cấp cao đến cấp thấp rồi đánh thường.'},
    {key:'tacticalAuto',label:'AUTO chiến thuật',desc:'Bật để AUTO linh hoạt phòng thủ, phản công và chọn đòn theo đối thủ thay cho thứ tự mặc định.'},
    {key:'battleFast', label:'Combat nhanh', desc:'Tăng tốc lời thoại và hoạt ảnh trong trận. Ghi nhớ cả khi đổi bằng nút Nhanh.'}
  ].forEach(r=>{
    const row = document.createElement('div');
    row.className = 'settingRow';
    row.innerHTML = `<div><div class="slabel">${r.label}</div><div class="sdesc">${r.desc}</div></div>
      <button type="button" role="switch" aria-label="${r.label}" aria-checked="${SETTINGS[r.key]}" class="toggle ${SETTINGS[r.key]?'on':''}"><span class="knob"></span></button>`;
    wrap.appendChild(row);
    row.querySelector('.toggle').onclick = ()=>{
      SETTINGS[r.key] = !SETTINGS[r.key];
      row.querySelector('.toggle').classList.toggle('on', SETTINGS[r.key]);
      row.querySelector('.toggle').setAttribute('aria-checked',String(SETTINGS[r.key]));
      savePreferences();
    };
  });
  buildSaveGameSection(wrap);
}

function buildSaveGameSection(wrap){
  const block = document.createElement('div');
  block.className = 'settingRow';
  block.style.flexDirection = 'column';
  block.style.alignItems = 'flex-start';
  block.style.gap = '10px';
  block.innerHTML = `
    <div><div class="slabel">💾 Lưu / Tải game</div>
      <div class="sdesc" id="saveStatusText">—</div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button class="btn primary" id="saveGameBtn">Lưu game hiện tại</button>
      <button class="btn" id="loadGameBtn">Tải game đã lưu</button>
      <button class="btn danger" id="deleteSaveBtn">Xóa dữ liệu đã lưu</button>
    </div>`;
  wrap.appendChild(block);
  const statusEl = block.querySelector('#saveStatusText');
  const saveBtn = block.querySelector('#saveGameBtn');
  const loadBtn = block.querySelector('#loadGameBtn');
  const delBtn = block.querySelector('#deleteSaveBtn');
  function refresh(){
    saveBtn.disabled = !canSaveCampaign();
    const data = readSaveGame();
    if(data){
      const d = new Date(data.savedAt);
      statusEl.textContent = 'Đã lưu lúc '+d.toLocaleString('vi-VN')+' — Chapter '+data.state.chapter+', '+nightName(data.state.chapter,data.state.night)+'.';
      loadBtn.disabled = false; delBtn.disabled = false;
    } else {
      statusEl.textContent = 'Chưa có dữ liệu đã lưu.';
      loadBtn.disabled = true; delBtn.disabled = true;
    }
  }
  refresh();
  saveBtn.onclick = ()=>{
    if(!S || !S.running) return;
    const saved=persistSave();
    refresh();
    if(saved) addLog('💾 Đã lưu tiến trình game.', '');
    else statusEl.textContent='Không lưu được trên thiết bị. Hãy xuất bản lưu để giữ hành trình.';
  };
  loadBtn.onclick = ()=>{ if(loadGame()) return; refresh(); };
  delBtn.onclick = ()=>{
    showModal('XÓA BẢN LƯU?', '<p>Xóa hành trình, bản dự phòng và checkpoint trên thiết bị này. Các kết thúc đã khám phá vẫn được giữ.</p>',[
      {label:'Quay lại',primary:true,onClick:()=>closeModal(settingsOrigin==='pause')},
      {label:'Xóa bản lưu',danger:true,onClick:()=>{ const ok=deleteSaveGame(); closeModal(true); if(ok){if(S)S.running=false;settingsOrigin='title';} refresh(); refreshContinueBtn(); if(!ok)statusEl.textContent='Không xóa được dữ liệu.'; }}
    ]);
  };
  buildSaveTransfer(block,refresh);
}

function buildSaveTransfer(block,refresh){
  const row=document.createElement('div'); row.className='saveTransfer';
  row.innerHTML='<button class="btn" id="exportSaveBtn">Xuất bản lưu (.json)</button><button class="btn" id="importSaveBtn">Nhập bản lưu</button><input id="importSaveFile" type="file" accept=".json,application/json" hidden><p>Bản lưu thuộc trình duyệt và thiết bị này. Xuất ra tệp để sao lưu hoặc chuyển máy.</p>';
  block.appendChild(row);
  const status=block.querySelector('#saveStatusText');
  row.querySelector('#exportSaveBtn').onclick=()=>{
    const data=canSaveCampaign()?serializeSave():readSaveGame();
    if(!data){status.textContent='Chưa có hành trình để xuất.';return;}
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a'); a.href=url; a.download='the-tiu-hanh-trinh.json'; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    status.textContent='Đã tạo tệp bản lưu. Kiểm tra thư mục tải xuống của trình duyệt.';
  };
  const input=row.querySelector('input');
  row.querySelector('#importSaveBtn').onclick=()=>input.click();
  input.onchange=async()=>{
    const file=input.files[0]; input.value=''; if(!file)return;
    if(file.size>2*1024*1024){status.textContent='Tệp quá lớn (tối đa 2 MB).';return;}
    let data;
    try{data=TiuSaveStore.parse(await file.text());}catch(e){}
    if(!data){status.textContent='Bản lưu không hợp lệ hoặc không tương thích. Hành trình hiện tại được giữ nguyên.';return;}
    showModal('KHÔI PHỤC HÀNH TRÌNH?', '<p>Tệp này ở chương '+data.state.chapter+', đêm '+data.state.night+'. Nhập sẽ thay thế hành trình và checkpoint hiện tại.</p>',[
      {label:'Quay lại',primary:true,onClick:()=>closeModal(settingsOrigin==='pause')},
      {label:'Khôi phục',onClick:()=>{
        if(!campaignStore.write(data)){closeModal(settingsOrigin==='pause');status.textContent='Không ghi được bản lưu. Hãy kiểm tra dung lượng trình duyệt.';return;}
        campaignStore.write(data,CHECKPOINT_KEY);
        closeModal(true); restoreFrom(data);
      }}
    ]);
  };
}
let settingsOrigin = 'title';
$('startBtn').onclick = ()=>{
  if(!hasSaveGame()){ startNewGame(); return; }
  showModal('BẮT ĐẦU HÀNH TRÌNH MỚI?', '<p>Hành trình hiện tại sẽ được thay thế khi bạn bắt đầu đêm đầu tiên. Bạn có thể xuất bản lưu trong Cài đặt trước khi bắt đầu.</p>',[
    {label:'Quay lại',primary:true,onClick:()=>closeModal()},
    {label:'Bắt đầu mới',danger:true,onClick:()=>startNewGame()}
  ]);
};
$('journalBtn').onclick=()=>{if(window.TiuGame.canExplore()) openQuestLog();};
$('tasksToggleBtn').onclick=()=>{
  const panel=$('pinnedTasks'),closed=panel.classList.toggle('hidden');
  $('tasksToggleBtn').setAttribute('aria-expanded',String(!closed));
};
$('prepareEarlyBtn').onclick=()=>{if(window.TiuGame.canExplore())Journey.ready();};
$('nightBrief').onclick=e=>{if(e.target.closest('button')&&window.TiuGame.canExplore())openQuestLog();};
$('chaseStatus').onclick=()=>{if(window.TiuGame.canExplore())openQuestLog();};
$('profileBtn').onclick=()=>{
  if(!window.TiuGame.canExplore())return;
  const me=RPG.player(),st=RPG.getStats(me),need=RPG.CFG.EXP_TABLE[Math.min(RPG.CFG.MAX_LEVEL,me.level+1)];
  const equipment=Object.keys(RPG.EQUIP_SLOTS).map(slot=>'<p>'+RPG.EQUIP_SLOTS[slot].name+': '+escapeTutorialHtml((me.equip&&RPG.EQUIPMENT[me.equip[slot]])?.name||'Chưa trang bị')+'</p>').join('');
  const party='<p>Đồng đội: '+(RPG.partyAllies().map(f=>escapeTutorialHtml(f.name)+' (Lv '+f.level+' · HP '+f.hp+'/'+f.maxHp+')').join(', ')||'Chưa có')+'</p>';
  showModal('NHÂN VẬT', '<div class="profileIdentity">'+gameIcon('class',me.classId,RPG.CLASSES[me.classId].icon,'hero')+'<div><h3>'+escapeTutorialHtml(me.name)+'</h3><p>'+RPG.CLASSES[me.classId].name+' · Lv '+me.level+' · '+(me.level>=RPG.CFG.MAX_LEVEL?'Cấp tối đa':'EXP '+me.exp+'/'+need)+'</p></div></div><dl class="profileStats">'+[['HP',me.hp+'/'+me.maxHp],['ĐRL',me.drl],['Tấn công',st.atk],['Phòng thủ',st.def],['Tốc độ',st.spd],['Thể lực',Math.round(S.stamina||0)+'/'+RPG.CFG.STAMINA_MAX]].map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>'+equipment+party,[{label:'Đóng',onClick:()=>closeModal()}]);
};
$('pauseSaveBtn').onclick=()=>{ $('pauseSaveStatus').textContent=persistSave()?'Đã lưu hành trình trên thiết bị.':'Không lưu được. Kiểm tra dung lượng hoặc quyền lưu của trình duyệt.'; };

$('settingsBtn').onclick = ()=>{
  settingsOrigin = 'title';
  hideAllOverlays(); buildSettings();
  $('settingsScreen').classList.remove('hidden');
};
$('backFromSettings').onclick = ()=>{
  $('settingsScreen').classList.add('hidden');
  if(settingsOrigin==='pause') $('pauseMenu').classList.remove('hidden');
  else showTitle();
};
$('retryBtn').onclick = ()=>{
  $('gameOverScreen').classList.add('hidden');
  if(!loadCheckpoint()) showTitle();
};
$('menuFromGameOver').onclick = showTitle;
$('menuFromWin').onclick = showTitle;

/* ============== PAUSE MENU (ESC) ============== */
function isBlockingOverlayOpen(){
  if(BATTLE?.arrival)return true;
  if(window.ClassPicker?.isActive())return true;
  if(window.TiuTutorial && window.TiuTutorial.isActive()) return true;
  return ['mgModal','mapModal','vnOverlay','jumpscareOverlay','gameOverScreen','winScreen','settingsScreen','battleOverlay','titleScreen']
    .some(id=>{ const el=$(id); return el && !el.classList.contains('hidden'); });
}
let tutorialScriptLoading = false;
function tutorialModuleUrl(){
  const scripts = Array.prototype.slice.call(document.getElementsByTagName('script'));
  const mainScript = scripts.find(s=>/(^|\/)script\.js(?:[?#]|$)/i.test(s.getAttribute('src')||''));
  return new URL('tutorial.js', mainScript && mainScript.src ? mainScript.src : new URL('src/script.js', document.baseURI)).href;
}
function escapeTutorialHtml(value){ return String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function showTutorialFallback(reason){
  showModal('❓ HƯỚNG DẪN', '<p>Đi lại: <b>WASD</b> hoặc phím mũi tên. Tương tác: <b>E</b>. Bản đồ: <b>M</b>. Túi đồ: <b>B</b>. Nhật ký nhiệm vụ: <b>Q</b>. Tạm dừng: <b>Esc</b>.</p><p>'+(reason||'File tutorial.js chưa tải hoặc chưa khởi tạo được.')+'</p>', [
    {label:'Thử tải lại',primary:true,onClick:()=>{ closeModal(true); openTutorialMenuSafe(true); }},
    {label:'Đóng',onClick:()=>closeModal()}
  ]);
}
function openTutorialMenuSafe(retry){
  if(isBattleActive() || VN_ACTIVE || TRAVEL.busy) return;
  const tut = window.TiuTutorial;
  if(tut && typeof tut.openMenu==='function'){
    try{
      tut.openMenu();
      const modal = $('mgModal');
      if(modal && !modal.classList.contains('hidden') && $('mgTitle').textContent==='❓ HƯỚNG DẪN' && $('mgBody').querySelector('[data-tut]')) return;
    }catch(e){ /* dùng hướng dẫn dự phòng bên dưới */ }
  }
  // Nếu module có mặt nhưng danh sách bài không mở được, thử chạy thẳng bài nhập môn.
  if(tut && typeof tut.start==='function'){
    try{ if(tut.start('basic',true)) return; }catch(e){ /* hiển thị bảng dự phòng */ }
  }
  if(tutorialScriptLoading){
    showModal('ĐANG TẢI HƯỚNG DẪN', '<p>Đang tải lại phần hướng dẫn. Vui lòng chờ một chút.</p>', [{label:'Đóng',primary:true,onClick:()=>closeModal()}]);
    return;
  }
  if(!window.TiuTutorial){
    tutorialScriptLoading = true;
    showModal('ĐANG TẢI HƯỚNG DẪN', '<p>Phần hướng dẫn chưa được nạp. Đang thử tải lại từ thư mục game…</p>', [{label:'Đóng',primary:true,onClick:()=>closeModal()}]);
    const tag = document.createElement('script');
    const moduleUrl = tutorialModuleUrl();
    tag.src = moduleUrl + (moduleUrl.indexOf('?')>=0 ? '&' : '?') + 'retry=' + Date.now();
    tag.onload = ()=>{
      tutorialScriptLoading = false;
      const loaded = window.TiuTutorial;
      if(loaded && typeof loaded.openMenu==='function'){
        try{
          loaded.openMenu();
          if($('mgTitle').textContent!=='❓ HƯỚNG DẪN' || !$('mgBody').querySelector('[data-tut]')) showTutorialFallback('File đã tải nhưng menu hướng dẫn không khởi tạo được.');
        }catch(e){ showTutorialFallback('File đã tải nhưng menu hướng dẫn không khởi tạo được.'); }
      } else showTutorialFallback('Không tìm thấy module hướng dẫn sau khi tải lại. Hãy kiểm tra src/tutorial.js.');
    };
    tag.onerror = ()=>{
      tutorialScriptLoading = false;
      showTutorialFallback('Không tải được tutorial.js từ <code>'+escapeTutorialHtml(moduleUrl)+'</code>. Hãy kiểm tra game đang mở đúng thư mục và file src/tutorial.js tồn tại.');
    };
    document.head.appendChild(tag);
    return;
  }
  showTutorialFallback(retry ? 'Vẫn chưa nạp được tutorial.js. Hãy kiểm tra file src/tutorial.js.' : 'Menu hướng dẫn chưa mở được.');
}
// Gắn đường mở độc lập để menu vẫn phản hồi nếu module tutorial chưa kịp mount.
document.addEventListener('click',e=>{
  const help=e.target && e.target.closest ? e.target.closest('#helpBtn') : null;
  if(!help) return;
  e.preventDefault(); e.stopPropagation(); openTutorialMenuSafe();
},true);
window.addEventListener('keydown',e=>{
  if(e.repeat || (window.TiuTutorial && window.TiuTutorial.isActive()) || (e.key||'').toLowerCase()!=='h' || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;
  if(!window.TiuGame.canExplore() && !( !$('mgModal').classList.contains('hidden') && $('mgTitle').textContent==='❓ HƯỚNG DẪN')) return;
  e.preventDefault(); e.stopImmediatePropagation(); openTutorialMenuSafe();
},true);
function openPauseMenu(){
  if(!S || !S.running) return;
  if(isBlockingOverlayOpen() || TRAVEL.busy) return;
  TD.keys = {};
  $('pauseSaveStatus').textContent='';
  S.paused = true;
  $('pauseMenu').classList.remove('hidden');
}
function closePauseMenu(){
  $('pauseMenu').classList.add('hidden');
  if(!S) return;
  S.paused = false;
  S.lastTick = performance.now();
}
$('pauseResumeBtn').onclick = closePauseMenu;
$('pauseBtn').onclick = ()=>{ if(window.TiuGame.canExplore()) openPauseMenu(); };
$('vnSkipBtn').onclick = e=>{ e.stopPropagation(); if(VN_ACTIVE && isVNOpen()) VN_ACTIVE.skip(); };
$('pauseSettingsBtn').onclick = ()=>{
  $('pauseMenu').classList.add('hidden');
  settingsOrigin = 'pause';
  buildSettings();
  $('settingsScreen').classList.remove('hidden');
};
$('pauseMainMenuBtn').onclick = ()=>{
  $('pauseMenu').classList.add('hidden');
  persistSave();
  if(S) S.running = false;
  showTitle();
};
document.addEventListener('keydown', (e)=>{
  if(e.key !== 'Escape' || e.repeat || isTypingTarget(e.target)) return;
  if(!S || !S.running) return;
  if(!$('pauseMenu').classList.contains('hidden')){
    e.preventDefault(); closePauseMenu();
  } else if(!isBlockingOverlayOpen()){
    e.preventDefault(); openPauseMenu();
  }
});

/* ============== PHÍM TẮT ==============
   J: tiếp tục hội thoại · Ctrl: bỏ qua hội thoại · B: túi đồ · M: bản đồ · E: tương tác */
function isVNOpen(){ return !document.getElementById('vnOverlay').classList.contains('hidden'); }
function isPauseMenuOpen(){ return !document.getElementById('pauseMenu').classList.contains('hidden'); }
function isTypingTarget(t){
  return !!t && (t.tagName==='INPUT' || t.tagName==='TEXTAREA' || t.tagName==='SELECT' || t.isContentEditable);
}
function hudButtonUsable(id){
  const btn = document.getElementById(id);
  return !!btn && !btn.disabled && (['bagBtn','miniMapExpand'].includes(id)||btn.getClientRects().length>0);
}
document.addEventListener('keydown', (e)=>{
  if(isTypingTarget(e.target)) return;

  // Ctrl bấm riêng (không phải một phần của tổ hợp phím) -> skip hội thoại
  if(e.key === 'Control'){
    if(e.repeat) return;
    if(VN_ACTIVE && isVNOpen()) VN_ACTIVE.skip();
    return;
  }

  if(e.ctrlKey || e.metaKey || e.altKey) return;
  if(e.repeat) return;
  const k = (e.key || '').toLowerCase();

  if(k >= '1' && k <= '4'){
    if(VN_ACTIVE && isVNOpen()){ e.preventDefault(); VN_ACTIVE.choose(parseInt(k,10)-1); }
    return;
  }

  if(k === 'j'){
    if(VN_ACTIVE && isVNOpen()){ e.preventDefault(); VN_ACTIVE.next(); }
    return;
  }

  if(k === 'q'){
    if(!$('mgModal').classList.contains('hidden') && $('mgTitle').textContent==='📖 NHẬT KÝ HÀNH TRÌNH'){e.preventDefault();closeModal();return;}
    if(!S || !S.running || isPauseMenuOpen() || isBlockingOverlayOpen() || isBattleActive()) return;
    e.preventDefault(); openQuestLog(); return;
  }
  if(k === 'b'){
    if(!S || !S.running || isPauseMenuOpen()) return;
    if(isBagOpen()){ e.preventDefault(); closeBagModal(); return; } // bấm B lần nữa để đóng
    if(isBlockingOverlayOpen() || !hudButtonUsable('bagBtn')) return;
    e.preventDefault();
    openBagModal();
    return;
  }

  if(k === 'm'){
    if(!S || !S.running || isPauseMenuOpen()) return;
    if(isMapOpen()){ e.preventDefault(); closeMapModal(); return; } // bấm M lần nữa để đóng
    if(isBlockingOverlayOpen() || !hudButtonUsable('miniMapExpand')) return;
    e.preventDefault();
    openMapModal();
    return;
  }
});

function isMapOpen(){
  return !document.getElementById('mapModal').classList.contains('hidden');
}
let mapWasPaused=false;
function openMapModal(){
  if(!window.TiuGame.canExplore()) return;
  mapWasPaused=S.paused; S.paused=true; TD.keys={};
  $('mapTravelHint').textContent=S.tiuChase?.active
    ? 'Đang bị đuổi · Chỉ có thể đi qua cửa ở gần bạn. Quay lại ngay không giúp cắt đuôi.'
    : 'Bấm vào một khu vực liền kề (viền xanh) để di chuyển đến đó.';
  document.getElementById('mapModal').classList.remove('hidden');
  buildMap();
  refreshMap();
}
function closeMapModal(){
  if(!isMapOpen()) return;
  document.getElementById('mapModal').classList.add('hidden');
  if(S){S.paused=mapWasPaused;S.lastTick=performance.now();}
}
document.getElementById('miniMapExpand').onclick = openMapModal;
document.getElementById('closeMapBtn').onclick = closeMapModal;

/* Short Kenney CC0 UI sounds for mouse and keyboard activated controls. */
(function initUiSounds(){
  const click = new Audio('assets/sfx/ui/click_001.ogg');
  const confirm = new Audio('assets/sfx/ui/confirmation_001.ogg');
  const back = new Audio('assets/sfx/ui/back_001.ogg');
  [click,confirm,back].forEach(a=>{a.preload='auto';a.volume=.35;});
  let lastAt=0;
  document.addEventListener('click', e=>{
    const target=e.target && e.target.closest && e.target.closest('button, [role="button"], .room-node, .bookTile, .stageCell, .mapPin');
    if(!target || target.disabled || window.UIT_SOUND_MUTED) return;
    const now=performance.now(); if(now-lastAt<45) return; lastAt=now;
    const sound=(target.matches('#vnNextBtn, #pauseResumeBtn, #pauseSaveBtn') || target.classList.contains('vnChoice')) ? confirm : (target.classList.contains('secondary') ? back : click);
    sound.volume=.35*((typeof SETTINGS!=='undefined' && SETTINGS.masterVolume!=null ? SETTINGS.masterVolume : 100)/100);
    sound.currentTime=0; sound.play().catch(()=>{});
  }, true);
})();
/* ============== sound toggle (HUD) ============== */
(function initSoundToggle(){
  const btn = document.getElementById('soundToggleBtn');
  const icon = document.getElementById('soundIcon');
  if(!btn || !icon) return;
  let muted = false;
  try{ muted = localStorage.getItem('uit_sound_muted') === '1'; }catch(e){}
  function apply(){
    btn.classList.toggle('muted', muted);
    btn.setAttribute('aria-pressed', String(muted));
    icon.textContent = muted ? '🔇' : '🔊';
    window.UIT_SOUND_MUTED = muted; // hook point for future SFX/music
    if(window.CombatAudio) window.CombatAudio.sync();
  }
  apply();
  btn.onclick = ()=>{
    muted = !muted;
    try{ localStorage.setItem('uit_sound_muted', muted ? '1' : '0'); }catch(e){}
    apply();
  };
})();

/* Đã bỏ tính năng Rón Rén: xóa nút cũ (nếu HTML còn) để không còn nút vô dụng. */
(function removeSneakToggle(){
  const btn = document.getElementById('sneakToggleBtn');
  if(btn) btn.remove();
})();

/* ============== title screen rotating building carousel ============== */
(function initTitleCarousel(){
  const track = document.getElementById('carouselTrack');
  const label = document.getElementById('carouselLabel');
  if(!track || !label) return;
  const keys = Object.keys(ROOM_DEF);
  const slides = keys.map(k=>{
    const div = document.createElement('div');
    div.className = 'carouselSlide';
    const img = ROOM_IMAGES[k];
    div.style.backgroundImage = img ? `url('${img}')` : (ROOM_FALLBACK_GRADIENT[k] || '');
    track.appendChild(div);
    return {key:k, el:div};
  });
  if(!slides.length) return;
  let idx = 0;
  function show(i){
    slides.forEach((s,n)=>s.el.classList.toggle('active', n===i));
    label.textContent = ROOM_DEF[slides[i].key].name;
  }
  show(0);
  setInterval(()=>{ idx = (idx+1) % slides.length; show(idx); }, 3600);
})();

/* ============== NÚT TIẾP TỤC (title screen) ============== */
(function initContinueBtn(){
  const btn = $('continueBtn');
  if(!btn) return;
  btn.onclick = ()=>{ loadGame(); };
  refreshContinueBtn();
})();
/* ============== TÚI ĐỒ ============== */
(function initBagBtn(){
  const btn = document.getElementById('bagBtn');
  if(!btn) return;
  btn.onclick = openBagModal;
})();

/* ============== GỢI Ý PHÍM TẮT (tooltip) — không ghi đè title đã có sẵn trong HTML ============== */
(function initShortcutHints(){
  const hints = {
    bagBtn: 'Túi đồ [B]',
    miniMapExpand: 'Phóng to bản đồ [M]',
    closeMapBtn: 'Đóng bản đồ [M]',
    vnNextBtn: 'Tiếp tục [J] · Chọn đáp án [1–4] · Bỏ qua hội thoại [Ctrl]'
  };
  Object.keys(hints).forEach(id=>{
    const el = document.getElementById(id);
    if(el && !el.title) el.title = hints[id];
  });
})();

(function initHiddenStatsBtn(){
  const btn = document.getElementById('hiddenStatsBtn');
  const pop = document.getElementById('hiddenStatsPopover');
  if(!btn || !pop) return;
  btn.onclick = (e)=>{
    e.stopPropagation();
    if(pop.classList.contains('hidden')){
      refreshHiddenStats();
      pop.classList.remove('hidden');
    } else {
      pop.classList.add('hidden');
    }
  };
  document.addEventListener('click', (e)=>{
    if(!pop.classList.contains('hidden') && !pop.contains(e.target) && e.target!==btn){
      pop.classList.add('hidden');
    }
  });
})();

/* ============== MINIGAME SỰ CỐ ============== */
/* ============== MINIGAMES ============== */

/* ---- Áp lực thời gian thực trong lúc giải đố: hiệu ứng nhiễu sóng (glitch) hình ảnh +
   SFX dọa nạt xuất hiện bất chợt và ngẫu nhiên trong khi bộ đếm giờ đang chạy, dồn dập
   hơn ở các đêm sau. Chỉ là hiệu ứng — không trực tiếp trừ điểm/thời gian — nhưng khiến
   người chơi giật mình và dễ bấm nhầm hơn dưới áp lực. ---- */
let mgPressureHandle = null;
function startMinigamePressureFx(box){
  stopMinigamePressureFx();
  const nightFactor = Math.max(0, (S ? S.night-1 : 0)); // 0,1,2
  const minGap = Math.max(2000, 5200 - nightFactor*900);
  const maxGap = Math.max(minGap+700, 8000 - nightFactor*1100);
  const fire = ()=>{
    if(!document.hidden && box.closest('#mgModal') && !document.getElementById('mgModal').classList.contains('hidden')){
      box.classList.remove('pressureGlitch');
      if(shakeFxAllowed()){
        void box.offsetWidth; box.classList.add('pressureGlitch');
      }
      if(SETTINGS.flash && !reducedMotion()){
        let staticEl = document.getElementById('mgStaticOverlay');
        if(!staticEl){
          staticEl = document.createElement('div');
          staticEl.id = 'mgStaticOverlay';
          box.appendChild(staticEl);
        }
        staticEl.classList.remove('show'); void staticEl.offsetWidth; staticEl.classList.add('show');
      }
      playTiuAttack(.32);
    }
    mgPressureHandle = setTimeout(fire, rand(minGap, maxGap));
  };
  mgPressureHandle = setTimeout(fire, rand(minGap, maxGap));
}
function stopMinigamePressureFx(){
  if(mgPressureHandle){ clearTimeout(mgPressureHandle); mgPressureHandle=null; }
  const box = document.getElementById('mgBox');
  if(box) box.classList.remove('pressureGlitch');
  const staticEl = document.getElementById('mgStaticOverlay');
  if(staticEl) staticEl.classList.remove('show');
}

function startMinigame(room){
  if(!S || !S.running || !S.activeEvents[room] || isBattleActive()) return;
  const eventFight=NPC_WORLD.ensure(S).battles.find(b=>b.room===room&&b.reason==='incident');
  if(eventFight){openNpcBattle(eventFight.id);return;}
  if(incidentConsent?.room!==room){
    const contenders=NPC_WORLD.contenders(S,room);
    if(contenders.length){openIncidentContest(room,contenders);return;}
  }
  const shared=incidentConsent?.room===room?incidentConsent.shared:[];incidentConsent=null;
  persistSave();
  S.paused=true; TD.keys={};
  const gameState=S; let finished=false;
  const cleanups=[];
  const ev = ROOM_DEF[room].event;
  const modal = document.getElementById('mgModal');
  delete modal.dataset.menu;
  modal.dataset.minigame='1';
  modal.dataset.kb = ROOM_DEF[room].event==='wibu' ? 'sequence' : '1';
  KB.cur=null;
  modal.classList.remove('hidden');
  document.getElementById('mgTitle').textContent = eventLabel(ev)+' — '+ROOM_DEF[room].name;
  const body = document.getElementById('mgBody');
  const footer = document.getElementById('mgFooter');
  body.innerHTML=''; footer.innerHTML='';footer.classList.remove('decision-pair');
  const timerEl = $('mgTimer');
  timerEl.innerHTML='<div class="incidentMeter"><strong id="incidentProgress"></strong><span id="incidentClock"></span></div><div class="incidentTrack"><div></div></div><div id="incidentFeedback" role="status"></div>';
  const clock=$('incidentClock'),bar=timerEl.querySelector('.incidentTrack div'),feedback=$('incidentFeedback');
  let timeLeft, timerHandle, budget, lastTick, feedbackTimer;
  function progress(label,count,total){
    $('incidentProgress').textContent=label+' · '+count+'/'+total;
  }
  function hint(text,warning=false){
    feedback.textContent=text;
    feedback.classList.toggle('warning',warning);
  }
  function paintClock(){
    clock.textContent=Math.ceil(timeLeft/1000)+' giây';
    bar.style.transform='scaleX('+Math.max(0,timeLeft/budget)+')';
    timerEl.classList.toggle('urgent',timeLeft<=5000);
  }
  function mistake(message){
    if(finished)return;
    timeLeft-=3000;
    if(timeLeft<=0){finish(false,'Không còn thời gian sau lỗi cuối.');return;}
    hint('−3 giây · '+message,true);
    paintClock();
  }
  startMinigamePressureFx(document.getElementById('mgBox'));

  function finish(success,reason='Bạn đã bỏ cuộc.'){
    if(finished)return; finished=true;
    cleanups.forEach(fn=>fn());
    clearInterval(timerHandle);clearTimeout(feedbackTimer);
    timerEl.replaceChildren();timerEl.classList.remove('urgent');
    stopMinigamePressureFx();
    modal.classList.add('hidden'); modal.dataset.kb=''; modal.dataset.minigame=''; KB.cur=null;
    if(S!==gameState)return;
    S.paused=false;S.lastTick=performance.now();
    if(success){
      const before=RPG.player().drl;
      if(NPC_WORLD.rewardEvent(S,room,['PLAYER'].concat(shared),addLog)){
        const r=Journey.report();r.events++;
        if(shared.length){
          r.shared++;Journey.unlock('team');
          const names=shared.map(id=>RPG.get(id).name).join(', ');
          addLog(names+' nhớ lần cùng sửa · Bạn '+before+' → '+RPG.player().drl+' ĐRL.','good');
        }
        scheduleAutoSave();
      }
    } else {
      delete S.activeEvents[room];
      addLog('Sự cố tại '+ROOM_DEF[room].name+' thất bại. '+reason,'warn');
      if(S.tiuOn && Math.random()<0.6) lureTIUNear(room);
    }
    markActionDirty();
    refreshAll();
  }

  function startTimer(seconds){
    budget=timeLeft=Math.round(seconds*1000);
    lastTick=performance.now();
    function tick(){
      if(document.hidden||finished||modal.dataset.kb==='feedback')return;
      const now=performance.now();
      timeLeft-=now-lastTick;lastTick=now;
      if(timeLeft<=0)finish(false,'Đã hết giờ.');
      else paintClock();
    }
    const resume=()=>{lastTick=performance.now();};
    document.addEventListener('visibilitychange',resume);
    cleanups.push(()=>document.removeEventListener('visibilitychange',resume));
    paintClock();
    timerHandle=setInterval(tick,100);
  }

  if(ev==='stage'){
    // spot the odd cell among grid within time
    const pairs=shuffle([['●','◉'],['▲','▼'],['◆','◇'],['■','▣'],['✚','✖']]);
    let round=0, totalRounds=3;
    function newRound(){
      progress('Sân khấu',round+1,totalRounds);
      hint('Chọn ký hiệu duy nhất khác các ô còn lại.');
      body.innerHTML='<div class="stageGrid"></div>';
      const grid = body.querySelector('.stageGrid');
      const oddIdx = Math.floor(Math.random()*20);
      for(let i=0;i<20;i++){
        const c=document.createElement('button');
        c.type='button';
        c.className='stageCell'+(i===oddIdx?' odd':'');
        c.textContent = pairs[round][i===oddIdx?1:0];
        c.onclick=()=>{
          if(i===oddIdx){ round++; if(round<totalRounds) newRound(); else finish(true); }
          else { c.classList.add('miss');mistake('Ô này giống các ô khác. Thử lại.'); }
        };
        grid.appendChild(c);
      }
      kbReset('modal');
    }
    newRound();
    startTimer(18);
  }

  else if(ev==='floors'){
    const target = Array.from({length:7},()=>Math.random()<0.5);
    const faults=shuffle(target.map((_,i)=>i)).slice(0,Math.min(6,2+S.night));
    const current=target.map((v,i)=>faults.includes(i)?!v:v);
    hint('Đảo đèn để khớp yêu cầu, rồi xác nhận.');
    const listWrap=document.createElement('div');
    for(let i=0;i<7;i++){
      const row=document.createElement('div'); row.className='floorRow';
      row.innerHTML = `<b>Tầng ${i+1}</b><span class="floorLamp ${target[i]?'on':''}">${target[i]?'Bật':'Tắt'}</span>
        <span class="floorLamp fl-${i}"></span><button class="btn fbtn" data-i="${i}" aria-label="Đảo đèn tầng ${i+1}">Đảo</button>`;
      listWrap.appendChild(row);
    }
    listWrap.className='floorPanel';
    listWrap.insertAdjacentHTML('afterbegin','<div class="floorHead"><span></span><span>Yêu cầu</span><span>Hiện tại</span></div>');
    body.appendChild(listWrap);
    function updateFloors(){
      listWrap.querySelectorAll('.floorRow').forEach((row,i)=>{
        const lamp=row.querySelector('.fl-'+i);
        lamp.textContent=current[i]?'Bật':'Tắt';
        lamp.classList.toggle('on',current[i]);
        row.classList.toggle('matched',target[i]===current[i]);
      });
      const matches=target.filter((v,i)=>v===current[i]).length;
      progress('Tầng khớp',matches,7);
      hint(matches===7?'Đã khớp tất cả. Bấm Xác nhận.':'Đảo đèn để khớp yêu cầu, rồi xác nhận.');
    }
    updateFloors();
    listWrap.querySelectorAll('.fbtn').forEach(btn=>{
      btn.onclick=()=>{
        const i=+btn.dataset.i; current[i]=!current[i];
        updateFloors();
      };
    });
    const confirmBtn=document.createElement('button');
    confirmBtn.className='btn primary'; confirmBtn.textContent='Xác nhận';
    confirmBtn.onclick=()=>{
      const ok = target.every((v,i)=>v===current[i]);
      if(ok)finish(true);else mistake('Vẫn còn tầng chưa khớp.');
    };
    footer.appendChild(confirmBtn);
    startTimer(28);
  }

  else if(ev==='wire'){
    // Tủ điện bị đấu lộn dây: nối đúng cặp dây cùng màu giữa cột trái và cột phải
    // trước khi hết giờ. Bấm 1 đầu dây bên trái rồi bấm đầu dây cùng màu bên phải.
    const ALL_COLORS = [
      {id:'red',    hex:'#e6293f', name:'ĐỎ'},
      {id:'green',  hex:'#3ddc84', name:'XANH LÁ'},
      {id:'amber',  hex:'#c9962f', name:'VÀNG'},
      {id:'blue',   hex:'#3aa0c9', name:'XANH DƯƠNG'},
      {id:'purple', hex:'#a662d9', name:'TÍM'},
      {id:'white',  hex:'#e8e2d4', name:'TRẮNG'}
    ];
    const wireCount = Math.min(ALL_COLORS.length, 4 + (S.night-1));
    const colors = shuffle(ALL_COLORS.slice()).slice(0, wireCount);
    const leftOrder = shuffle(colors.slice());
    const rightOrder=shuffle(colors.slice());
    if(rightOrder.every((c,i)=>c.id===leftOrder[i].id))rightOrder.push(rightOrder.shift());

    const rowH = 44, rowGap = 12, boardH = wireCount*(rowH+rowGap)-rowGap;
    progress('Dây đã nối',0,wireCount);
    hint('Kéo thả giữa hai đầu cùng ký hiệu · Bắt đầu từ bên nào cũng được.');
    body.innerHTML = `
      <div id="wireBoardWrap" style="position:relative;height:${boardH}px;margin:6px auto 4px;max-width:340px;">
        <svg id="wireSvg" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible;"></svg>
        <div id="wireLeftCol" style="position:absolute;left:0;top:0;display:flex;flex-direction:column;gap:${rowGap}px;"></div>
        <div id="wireRightCol" style="position:absolute;right:0;top:0;display:flex;flex-direction:column;gap:${rowGap}px;"></div>
      </div>`;
    const wrapEl = body.querySelector('#wireBoardWrap');
    const leftCol = body.querySelector('#wireLeftCol');
    const rightCol = body.querySelector('#wireRightCol');
    const svg = body.querySelector('#wireSvg');

    let selected=null,drag=null,connected=0,suppressClickUntil=0;
    const leftEls={},rightEls={};
    const preview=document.createElementNS('http://www.w3.org/2000/svg','line');
    preview.setAttribute('stroke','#fff0bd');preview.setAttribute('stroke-width','3');
    preview.setAttribute('stroke-dasharray','6 4');preview.style.display='none';
    svg.appendChild(preview);

    function select(endpoint){
      if(selected)selected.el.style.outlineColor='transparent';
      selected=endpoint;
      if(selected){
        selected.el.style.outlineColor='#fff';
        hint('Đã chọn '+selected.el.textContent+' · Nối sang cột đối diện.');
      }
    }
    function connect(endpoint){
      if(finished||endpoint.el.disabled)return;
      if(!selected||selected.side===endpoint.side){select(endpoint);return;}
      if(selected.id!==endpoint.id){
        mistake('Sai cặp. Nối hai đầu cùng ký hiệu.');
        return;
      }
      const first=selected,second=endpoint;
      drawWireLine(leftEls[first.id],rightEls[first.id]);
      for(const item of [first,second]){
        item.el.classList.add('done');item.el.disabled=true;
        item.el.style.outlineColor='transparent';
      }
      select(null);connected++;
      progress('Dây đã nối',connected,wireCount);
      hint('Đã nối đúng. Kéo dây tiếp theo từ một trong hai phía.');
      if(connected===wireCount)finish(true);
    }
    function drawPreview(x,y){
      const rect=wrapEl.getBoundingClientRect(),r=drag.endpoint.el.getBoundingClientRect();
      preview.setAttribute('x1',r.left+r.width/2-rect.left);
      preview.setAttribute('y1',r.top+r.height/2-rect.top);
      preview.setAttribute('x2',x-rect.left);
      preview.setAttribute('y2',y-rect.top);
      preview.style.display='';
    }
    const endpoints=new Map();
    function mkEndpoint(c,side){
      const el=document.createElement('button');
      el.type='button';el.className='wireEndpoint';el.title=c.name;
      el.setAttribute('aria-label',(side==='left'?'Trái':'Phải')+' · '+c.name);
      el.textContent=['◆','▲','●','■','✚','★'][ALL_COLORS.indexOf(c)];
      el.style.cssText='width:'+rowH+'px;height:'+rowH+'px;border-radius:50%;background:'+c.hex+';border:3px solid #12100e;outline:3px solid transparent';
      const endpoint={id:c.id,side,el};endpoints.set(el,endpoint);
      el.onclick=e=>{if(e.detail===0||performance.now()>=suppressClickUntil)connect(endpoint);};
      el.onpointerdown=e=>{
        if(finished||el.disabled||drag||!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0))return;
        const previous=selected;
        select(endpoint);
        drag={endpoint,previous,pointer:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
        el.setPointerCapture(e.pointerId);
      };
      el.onpointermove=e=>{
        if(!drag||drag.pointer!==e.pointerId)return;
        if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)drag.moved=true;
        if(drag.moved){e.preventDefault();drawPreview(e.clientX,e.clientY);}
      };
      function cancel(e){
        if(!drag||drag.pointer!==e.pointerId)return;
        preview.style.display='none';drag=null;suppressClickUntil=performance.now()+400;
        select(null);
      }
      el.onpointerup=e=>{
        if(!drag||drag.pointer!==e.pointerId)return;
        const {moved,previous}=drag;
        drag=null;preview.style.display='none';
        suppressClickUntil=performance.now()+400;
        if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);
        if(!moved){select(previous);connect(endpoint);return;}
        const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('.wireEndpoint');
        const target=endpoints.get(hit);
        if(target&&!target.el.disabled&&target.side!==side)connect(target);
        else {select(null);hint('Thả lên đầu dây ở cột đối diện.');}
      };
      el.onpointercancel=cancel;el.onlostpointercapture=cancel;
      return el;
    }
    for(const c of leftOrder){const el=mkEndpoint(c,'left');leftCol.appendChild(el);leftEls[c.id]=el;}
    for(const c of rightOrder){const el=mkEndpoint(c,'right');rightCol.appendChild(el);rightEls[c.id]=el;}
    cleanups.push(()=>{
      if(drag&&drag.endpoint.el.hasPointerCapture(drag.pointer))drag.endpoint.el.releasePointerCapture(drag.pointer);
      drag=null;preview.remove();
    });


    function drawWireLine(elA, elB){
      const line = document.createElementNS('http://www.w3.org/2000/svg','line');
      line.setAttribute('x1',rowH/2); line.setAttribute('y1',elA.offsetTop+rowH/2);
      line.setAttribute('x2',wrapEl.clientWidth-rowH/2); line.setAttribute('y2',elB.offsetTop+rowH/2);
      line.setAttribute('stroke',elA.style.backgroundColor);
      line.setAttribute('stroke-width','3');
      svg.appendChild(line);
    }

    const resize=new ResizeObserver(()=>{
      for(const line of svg.children)if(line!==preview)line.setAttribute('x2',wrapEl.clientWidth-rowH/2);
    });
    resize.observe(wrapEl);cleanups.push(()=>resize.disconnect());
    startTimer(14 + wireCount*3);
  }

  else if(ev==='quiz'){
    const QUESTIONS = [
      {q:'UIT là tên viết tắt của trường đại học nào?', opts:['Trường Đại học Công nghệ Thông tin','Trường Đại học Bách Khoa','Trường Đại học Khoa học Tự nhiên'], a:0},
      {q:'UIT là thành viên của hệ thống đại học nào?', opts:['Đại học Quốc gia Hà Nội','Đại học Quốc gia TP.HCM','Đại học Quốc gia Đà Nẵng'], a:1},
      {q:'UIT được thành lập vào năm nào?', opts:['2001','2010','2006'], a:2},
      {q:'UIT tọa lạc chủ yếu ở khu vực nào của TP.HCM?', opts:['Thủ Đức','Quận 1','Bình Thạnh'], a:0},
      {q:'Ca trực bắt đầu lúc mấy giờ?', opts:['22:00','00:00','01:00'], a:1},
      {q:'Khu vực an toàn để mua vật phẩm là?', opts:['Nhà E','Căn tin','Nhà C'], a:1},
      {q:'Vật phẩm nào giúp hồi HP?', opts:['Nước tăng lực','Bim Bim','Thẻ ra vào'], a:1},
      {q:'Biến cố nào khiến The TIU tuần tra nhanh hơn?', opts:['Mất điện','Sương mù','Bạn đứng yên'], a:0},
      {q:'Nhà nào có tủ điện cần nối lại dây?', opts:['Nhà B','Nhà C','Nhà D'], a:1},
    ];
    const questions=shuffle(QUESTIONS).slice(0,3);
    let answered=0,score=0;
    function ask(){
      const q=questions[answered];
      progress('Câu hỏi',answered+1,3);
      body.innerHTML='<p class="incidentQuestion">'+q.q+'</p>';
      shuffle(q.opts.map((text,i)=>({text,correct:i===q.a}))).forEach((opt,i)=>{
        const b=document.createElement('button');
        b.className='btn qOpt';b.textContent=opt.text;b.dataset.number=i+1;
        b.onclick=()=>{
          if(finished||body.querySelector('.answered'))return;
          modal.dataset.kb='feedback';
          answered++;if(opt.correct)score++;
          body.querySelectorAll('.qOpt').forEach(button=>{
            button.disabled=true;
            button.classList.add('answered');
            button.classList.toggle('correct',button.textContent===q.opts[q.a]);
          });
          if(!opt.correct)b.classList.add('miss');
          hint((opt.correct?'Chính xác':'Chưa đúng')+' · Đã đúng '+score+'/2 câu cần thiết',!opt.correct);
          feedbackTimer=setTimeout(()=>{
            if(finished)return;
            if(score===2||answered-score===2){finish(score===2,'Đáp án đúng là '+q.opts[q.a]+'.');return;}
            hint('Cần đúng thêm '+(2-score)+' câu để qua.');
            lastTick=performance.now();modal.dataset.kb='1';ask();
          },850);
        };
        body.appendChild(b);
      });
      kbReset('modal');
    }
    hint('Trả lời đúng 2 trong 3 câu.');ask();startTimer(30);
  }

  else if(ev==='wibu'){
    // Đuổi theo Wibu Việt Nhật qua các tầng: gõ đúng chuỗi phím mũi tên trước khi hết giờ.
    const ARROWS = [
      {key:'ArrowUp', sym:'↑'}, {key:'ArrowDown', sym:'↓'},
      {key:'ArrowLeft', sym:'←'}, {key:'ArrowRight', sym:'→'}
    ];
    const patternLen = 5 + S.night; // dài hơn ở các đêm sau
    const pattern = Array.from({length:patternLen}, ()=>pick(ARROWS));
    let idx = 0;

    hint('Theo chuỗi từ trái sang phải để bắt kịp Wibu.');
    body.innerHTML = `
      <div id="arrowSeq" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:18px 0;"></div>
      <div class="puzzleDirectionPad" role="group" aria-label="Hướng đuổi Wibu">${ARROWS.map(a=>`<button type="button" data-direction="${a.key}" aria-label="${{ArrowUp:'Lên',ArrowDown:'Xuống',ArrowLeft:'Trái',ArrowRight:'Phải'}[a.key]}">${a.sym}</button>`).join('')}</div>
      <div class="chaseHelp">Chạm phím hướng hoặc dùng ↑ ↓ ← → / WASD</div>`;
    const seqEl = body.querySelector('#arrowSeq');
    const boxes = pattern.map(a=>{
      const d=document.createElement('div');
      d.style.cssText='width:46px;height:46px;display:flex;align-items:center;justify-content:center;font-size:22px;border:2px solid var(--line);border-radius:4px;background:#1a1d23;color:var(--text-dim);transition:all .15s;';
      d.textContent=a.sym;
      seqEl.appendChild(d);
      return d;
    });
    function markCurrent(){
      progress('Bước đuổi',idx,patternLen);
      boxes.forEach((b,i)=>{
        b.style.borderColor = i===idx? 'var(--amber)' : (i<idx? 'var(--scan)' : 'var(--line)');
        b.style.color = i===idx? 'var(--amber)' : (i<idx? 'var(--scan)' : 'var(--text-dim)');
        b.style.boxShadow = i===idx? '0 0 14px rgba(226,162,59,0.6)' : 'none';
        b.style.background = i<idx? '#132018' : '#1a1d23';
      });
    }
    markCurrent();
    function inputDirection(direction){
      if(finished || idx>=pattern.length) return;
      if(direction === pattern[idx].key){
        hint('Đúng hướng. Tiếp tục theo ô sáng.');
        idx++;
        if(idx>=pattern.length){
          document.removeEventListener('keydown', onKey);
          markCurrent();
          finish(true);
        } else {
          markCurrent();
        }
      } else {
        mistake('Sai hướng. Tiếp tục từ ô sáng.');
      }
    }
    function onKey(e){
      if(e.repeat || e.ctrlKey || e.metaKey || e.altKey)return;
      const direction=QTE_KEYMAP[e.key]||e.key;
      if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(direction)) return;
      e.preventDefault(); e.stopImmediatePropagation(); inputDirection(direction);
    }
    body.querySelectorAll('[data-direction]').forEach(button=>{button.onclick=()=>inputDirection(button.dataset.direction);});
    document.addEventListener('keydown', onKey);
    cleanups.push(()=>document.removeEventListener('keydown',onKey));
    startTimer(patternLen*2.6);
  }

  else if(ev==='books'){
    const nums=Array.from({length:Math.min(9,5+S.night)},(_,i)=>i+1);
    const shuffled=shuffle(nums.slice());
    if(shuffled.every((n,i)=>n===i+1))shuffled.reverse();
    let expected = 1;
    progress('Sách đã xếp',0,nums.length);
    hint('Xếp từ nhỏ đến lớn. Bắt đầu với quyển 1.');
    body.innerHTML = '<div class="bookRow"></div>';
    const row = body.querySelector('.bookRow');
    shuffled.forEach(n=>{
      const t=document.createElement('button'); t.type='button'; t.className='bookTile'; t.textContent=n;
      t.onclick=()=>{
        if(t.classList.contains('picked')) return;
        if(n===expected){
          t.classList.add('picked'); t.disabled=true; expected++;
          progress('Sách đã xếp',expected-1,nums.length);
          if(expected>nums.length)finish(true);
          else hint('Tiếp theo · Quyển '+expected);
        } else {
          mistake('Hãy chọn quyển '+expected+' trước.');
        }
      };
      row.appendChild(t);
    });
    startTimer(20);
  }

  else if(ev==='bikes'){
    // Chỗ gửi xe bị đảo lộn: dắt xe về đúng số thứ tự từ nhỏ đến lớn trước khi hết giờ.
    const nums = [1,2,3,4,5,6];
    const shuffled = [...nums].sort(()=>Math.random()-0.5);
    let expected = 1;
    body.innerHTML = '<p style="font-size:12px;color:var(--text-dim);">Xe bị dựng lộn xộn! Bấm vào từng xe theo đúng thứ tự số từ nhỏ đến lớn để dắt về hàng.</p><div class="bookRow"></div>';
    const row = body.querySelector('.bookRow');
    shuffled.forEach(n=>{
      const t=document.createElement('button'); t.type='button'; t.className='bookTile'; t.textContent='🏍'+n;
      t.onclick=()=>{
        if(t.classList.contains('picked')) return;
        if(n===expected){
          t.classList.add('picked'); t.disabled=true; expected++;
          if(expected>6) finish(true);
        } else {
          finish(false);
        }
      };
      row.appendChild(t);
    });
    startTimer(20);
  }

  else if(ev==='ball'){
    // Sân bóng tối om: tìm đúng quả bóng lạc giữa một rừng bóng giả trước khi hết giờ.
    let round=0, totalRounds=3;
    function newRound(){
      body.innerHTML='<p style="font-size:12px;color:var(--text-dim);">Một quả bóng thật lẫn trong đám bóng giả — tìm và bấm vào nó trước khi hết giờ!</p><div class="stageGrid"></div>';
      const grid = body.querySelector('.stageGrid');
      const oddIdx = Math.floor(Math.random()*20);
      for(let i=0;i<20;i++){
        const c=document.createElement('button');
        c.type='button';
        c.className='stageCell'+(i===oddIdx?' odd':'');
        c.textContent = i===oddIdx?'⚽':'●';
        c.onclick=()=>{
          if(i===oddIdx){ round++; if(round<totalRounds) newRound(); else finish(true); }
          else { finish(false); }
        };
        grid.appendChild(c);
      }
      kbReset('modal');
    }
    newRound();
    startTimer(18);
  }
  const quit=document.createElement('button'); quit.className='btn'; quit.dataset.back='1';quit.textContent='Bỏ cuộc · Esc';quit.onclick=()=>finish(false);footer.appendChild(quit);
  if(ev!=='quiz'){
    const cost=document.createElement('span');
    cost.className='incidentCost';cost.textContent='Sai −3 giây';
    footer.insertBefore(cost,footer.firstChild);
  }
  if(modal.dataset.kb==='1')kbReset('modal');
  const exitKey=e=>{if(e.key==='Escape'&&!e.repeat){e.preventDefault();e.stopImmediatePropagation();finish(false);}};
  document.addEventListener('keydown',exitKey,true);cleanups.push(()=>document.removeEventListener('keydown',exitKey,true));

}

/* ============== QTE MŨI TÊN (dùng cho kỹ năng & phòng thủ) ============== */
const ARROW_KEYS = ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
const ARROW_GLYPHS = { ArrowUp:'↑', ArrowDown:'↓', ArrowLeft:'←', ArrowRight:'→' };

const QTE_KEYMAP = {
  ArrowUp:'ArrowUp', ArrowDown:'ArrowDown', ArrowLeft:'ArrowLeft', ArrowRight:'ArrowRight',
  w:'ArrowUp', s:'ArrowDown', a:'ArrowLeft', d:'ArrowRight',
  W:'ArrowUp', S:'ArrowDown', A:'ArrowLeft', D:'ArrowRight'
};
// Số mũi tên QTE của kỹ năng theo độ phức tạp từng nhân vật
let QTE = null;
function qteEnsureHost(){
  const overlay = document.getElementById('dodgeOverlay');
  const box = document.getElementById('dodgeBox');
  const soul = document.getElementById('soulCircle');
  if(soul) soul.style.display = 'none';
  box.querySelectorAll('.dbullet').forEach(b=>b.remove());
  if(getComputedStyle(box).position === 'static') box.style.position = 'relative';
  let host = document.getElementById('qteHost');
  if(!host){
    host = document.createElement('div');
    host.id = 'qteHost';
    host.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;font-family:inherit;color:#fff;user-select:none;';
    box.appendChild(host);
  }
  overlay.classList.remove('hidden');
  return host;
}
function qteReleaseHost(){
  const overlay = document.getElementById('dodgeOverlay');
  const host = document.getElementById('qteHost');
  if(host) host.remove();
  const soul = document.getElementById('soulCircle');
  if(soul) soul.style.display = '';
  overlay.classList.add('hidden');
}

/* opts: { title, subtitle, count, windowMs, feintChance, mode:'attack'|'defend',
           parryWidth (0-1, mặc định .5), shake (px, 0 = không rung), drift (0-1, độ trôi cửa sổ parry),
           onStrike(res) optional, onDone({hits, perfect, blocked, total, accuracy, bestStreak}) } */
function runArrowQte(opts){
  const host = qteEnsureHost();
  const total = Math.max(1, opts.count|0);
  const parryWidth = clamp(opts.parryWidth!=null ? opts.parryWidth : 0.5, 0.08, 0.9);
  const shake = opts.shake||0, drift = opts.drift||0;
  const q = QTE = {
    idx:0, total, windowMs: opts.windowMs, feintChance: opts.feintChance||0,
    hits:0, perfect:0, blocked:0, streak:0, bestStreak:0,
    target:null, shownAt:0, feinted:false, locked:false, timer:null, raf:null, done:false, opts,
    zoneStart:0, zoneDrift:0
  };

  host.innerHTML = `
    <div class="qteTitle" style="font-size:13px;letter-spacing:2px;color:#ffd27a;font-weight:700;">${opts.title||''}</div>
    <div class="qteSubtitle" style="font-size:12px;color:#c9c9d6;max-width:86%;">${opts.subtitle||''}</div>
    <div id="qteProgress" style="display:flex;gap:6px;"></div>
    <div id="qteArrow" style="font-size:84px;line-height:1;font-weight:800;min-height:96px;transition:transform .08s;">·</div>
    <div id="qteTrack" style="position:relative;width:min(70%,360px);height:14px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.35);border-radius:7px;overflow:hidden;">
      <div id="qteZone" style="position:absolute;top:0;bottom:0;background:rgba(125,255,154,.55);border-left:2px solid #7dff9a;border-right:2px solid #7dff9a;"></div>
      <div id="qteCursor" style="position:absolute;top:0;bottom:0;width:4px;background:#fff;box-shadow:0 0 6px #fff;left:0;"></div>
    </div>
    <div id="qteFeedback" style="font-size:18px;font-weight:800;min-height:24px;letter-spacing:2px;"></div>
    <div class="qteInstructions" style="font-size:11px;color:#aaa;">Chạm nút hướng hoặc dùng mũi tên / WASD khi con trỏ nằm trong vùng sáng để ${opts.mode==='attack'?'tăng hiệu quả':'PARRY (đỡ 100%) — ngoài vùng sáng chỉ đỡ 50%'}</div>
    <div id="qtePad" role="group" aria-label="Nút điều khiển hướng QTE">
      <button type="button" class="qteArrowBtn up" data-dir="ArrowUp" aria-label="Lên">↑</button>
      <button type="button" class="qteArrowBtn left" data-dir="ArrowLeft" aria-label="Trái">←</button>
      <button type="button" class="qteArrowBtn down" data-dir="ArrowDown" aria-label="Xuống">↓</button>
      <button type="button" class="qteArrowBtn right" data-dir="ArrowRight" aria-label="Phải">→</button>
    </div>
    ${opts.allowSkip ? '<button type="button" id="qteSkipBtn" class="btn" style="margin-top:8px;">BỎ QTE · THI TRIỂN Ở 70%</button>' : ''}`;

  const elProg = host.querySelector('#qteProgress');
  const elArrow = host.querySelector('#qteArrow');
  const elZone = host.querySelector('#qteZone');
  const elCursor = host.querySelector('#qteCursor');
  const elFb = host.querySelector('#qteFeedback');
  const dodgeHitNum = document.getElementById('dodgeHitNum');
  if(dodgeHitNum) dodgeHitNum.textContent = '0';

  const results = [];
  function drawProgress(){
    elProg.innerHTML = '';
    for(let i=0;i<total;i++){
      const dot = document.createElement('span');
      const r = results[i];
      const col = r==='perfect' ? '#7dff9a' : r==='block' ? '#8ecbff' : r==='hit' ? '#ff5a5a' : (i===q.idx ? '#ffd27a' : 'rgba(255,255,255,.25)');
      dot.style.cssText = 'width:14px;height:14px;border-radius:50%;background:'+col+';border:1px solid rgba(255,255,255,.5);';
      elProg.appendChild(dot);
    }
  }
  drawProgress();

  // Vị trí cửa sổ parry tại thời điểm t (0-1): xuất phát ngẫu nhiên, trôi dọc thanh nếu drift>0
  function zoneAt(t){
    const start = clamp(q.zoneStart + q.zoneDrift*t, 0.05, 1-parryWidth-0.02);
    return [start, start+parryWidth];
  }
  function feedback(text, color){ elFb.textContent = text; elFb.style.color = color; }
  function cleanup(){
    q.done = true;
    document.removeEventListener('keydown', onKey, true);
    clearTimeout(q.timer);
    cancelAnimationFrame(q.raf);
  }
  function endAll(accuracyOverride){
    if(q.done) return;
    cleanup();
    const out = {hits:q.hits, perfect:q.perfect, blocked:q.blocked, total,
      accuracy:accuracyOverride==null?(q.perfect+(opts.weightedTiming?0.5:1)*q.blocked)/total:accuracyOverride,
      skipped:accuracyOverride!=null, bestStreak:q.bestStreak};
    setTimeout(()=>{ qteReleaseHost(); QTE = null; opts.onDone(out); }, 420);
  }
  q.autoResolve=()=>{
    if(q.done)return;
    if(opts.mode==='attack')endAll(.4);
    else{q.hits+=total-q.idx;endAll(0);}
  };
  function nextStrike(){
    if(q.idx >= total){ endAll(); return; }
    q.locked = false; q.feinted = false;
    q.target = opts.sequence ? opts.sequence[q.idx % opts.sequence.length] : pick(ARROW_KEYS);
    // cửa sổ parry DỊCH CHUYỂN: vị trí xuất phát ngẫu nhiên mỗi cú; ở độ khó cao còn trôi trái/phải
    q.zoneStart = opts.fixedZone ? (1-parryWidth)/2 : 0.08 + Math.random()*(0.9 - parryWidth - 0.08);
    q.zoneDrift = drift ? (Math.random()<0.5?-1:1) * drift * (0.4+Math.random()*0.6) : 0;
    elArrow.textContent = ARROW_GLYPHS[q.target];
    elArrow.style.color = opts.mode==='attack' ? '#ffd27a' : '#ff8f8f';
    elArrow.style.transform = reducedMotion() ? 'none' : 'scale(1.15)';
    setTimeout(()=>{ if(!q.done) elArrow.style.transform = 'scale(1)'; }, 90);
    feedback('', '#fff');
    drawProgress();
    { const [iz0,iz1] = zoneAt(0); elZone.style.left=(iz0*100)+'%'; elZone.style.width=((iz1-iz0)*100)+'%'; elCursor.style.left='0%'; }
    q.shownAt = performance.now();
    const feintAt = (Math.random() < q.feintChance) ? q.shownAt + q.windowMs*(0.38 + Math.random()*0.12) : null;
    function frame(now){
      if(q.done || q.locked) return;
      const t = (now - q.shownAt) / q.windowMs;
      const [z0,z1] = zoneAt(clamp(t,0,1));
      elZone.style.left = (z0*100)+'%'; elZone.style.width = ((z1-z0)*100)+'%';
      elCursor.style.left = (clamp(t,0,1)*98)+'%';
      // RUNG LẮC mũi tên (chỉ khi shake>0)
      if(shake>0 && shakeFxAllowed()){
        const dx=(Math.random()-0.5)*2*shake, dy=(Math.random()-0.5)*2*shake, rot=(Math.random()-0.5)*shake*1.2;
        elArrow.style.transform = 'translate('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px) rotate('+rot.toFixed(1)+'deg)';
      } else if(shake>0 || reducedMotion()){
        elArrow.style.transform = 'none';
      }
      if(opts.fairFeint && feintAt && !q.feinted && now >= feintAt-250 && now < feintAt){
        feedback('CHÚ Ý — SẮP ĐỔI HƯỚNG!', '#ff4fd8');
      }
      if(feintAt && !q.feinted && now >= feintAt){
        q.feinted = true;
        let nt; do{ nt = pick(ARROW_KEYS); }while(nt===q.target);
        q.target = nt;
        elArrow.textContent = ARROW_GLYPHS[nt];
        elArrow.style.color = '#ff4fd8';
        feedback('ĐỔI HƯỚNG!', '#ff4fd8');
        // Trận thường: cấp lại trọn cửa sổ phản ứng sau đòn giả.
        if(opts.fairFeint){
          q.shownAt = now;
          q.raf = requestAnimationFrame(frame);
          return; // Không dùng t cũ để kết thúc cú vừa đổi hướng.
        }
      }
      if(t >= 1){ resolveStrike('timeout'); return; }
      q.raf = requestAnimationFrame(frame);
    }
    q.raf = requestAnimationFrame(frame);
  }
  function resolveStrike(kind){
    if(q.locked || q.done) return;
    q.locked = true;
    cancelAnimationFrame(q.raf);
    elArrow.style.transform = 'scale(1)';
    let res;
    if(kind==='ok'){
      const t = (performance.now() - q.shownAt) / q.windowMs;
      const [z0,z1] = zoneAt(clamp(t,0,1));
      res = (t>=z0 && t<=z1) ? 'perfect' : 'block';
    } else res = 'hit';
    results[q.idx] = res;
    if(res==='perfect'){ q.perfect++; q.streak++; }
    else if(res==='block'){ q.blocked++; q.streak++; }
    else { q.hits++; q.streak = 0; }
    q.bestStreak = Math.max(q.bestStreak, q.streak);
    if(dodgeHitNum) dodgeHitNum.textContent = q.hits;
    if(opts.mode==='attack'){
      if(res==='perfect') feedback('CHÍNH XÁC!', '#7dff9a');
      else if(res==='block') feedback('ỔN', '#8ecbff');
      else feedback(kind==='timeout' ? 'TRỄ!' : 'TRẬT!', '#ff5a5a');
    } else {
      if(res==='perfect') {
        feedback('PARRY! (ĐỠ 100%)', '#7dff9a');
        if(window.CombatAudio) window.CombatAudio.play({type:'parry'});
      }
      else if(res==='block') feedback('ĐỠ 50%', '#8ecbff');
      else feedback(kind==='timeout' ? 'KHÔNG KỊP — TRÚNG ĐÒN!' : 'SAI HƯỚNG — TRÚNG ĐÒN!', '#ff5a5a');
      if(res==='hit'){
        const box = document.getElementById('dodgeBox');
        if(box.animate && shakeFxAllowed()) box.animate([{transform:'translateX(-6px)'},{transform:'translateX(6px)'},{transform:'translateX(0)'}], {duration:160});
      }
    }
    if(opts.onStrike) opts.onStrike(res);
    drawProgress();
    q.idx++;
    q.timer = setTimeout(nextStrike, 380);
  }
  function handleDirection(key){
    const direction=QTE_KEYMAP[key]||key;
    if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(direction)) return;
    if(q.done||q.locked||!q.target) return;
    resolveStrike(direction===q.target?'ok':'wrong');
  }
  function onKey(e){
    if((e.key==='q' || e.key==='Q') && opts.allowSkip && !q.done){ e.preventDefault(); e.stopPropagation(); endAll(0.4); return; }
    if(!QTE_KEYMAP[e.key]) return;
    e.preventDefault(); e.stopPropagation();
    handleDirection(e.key);
  }
  host.querySelectorAll('.qteArrowBtn').forEach(btn=>{
    btn.onclick=(e)=>{e.preventDefault();e.stopPropagation();handleDirection(btn.dataset.dir);};
  });
  const skipBtn = host.querySelector('#qteSkipBtn');
  if(skipBtn) skipBtn.onclick = ()=>endAll(0.4); // ngưỡng an toàn tương ứng 70% hiệu lực kỹ năng
  document.addEventListener('keydown', onKey, true);
  q.timer = setTimeout(nextStrike, 650); // nhịp chuẩn bị ngắn trước cú đầu tiên
}

/* ---- PHÒNG THỦ: độ phức tạp chiêu của boss NGẪU NHIÊN 1-7 mũi tên. Giữ hợp đồng cb(hits). ---- */
/* ============== TOP-DOWN: MỖI TÒA LÀ MỘT KHU VỰC ĐI LẠI ĐƯỢC ==============
   Dữ liệu map nằm ở maps.js (window.TD_MAPS, mảng 2 chiều + bảng mã ô TD_TILE).
   Engine này chỉ ĐỌC trạng thái game hiện có (S.activeEvents, S.scavenge, S.loreClues, S.laPeaceRoom,
   getRoomNPCMeta, canDepositLaPeace...) và gắn mọi tương tác vào phím E — không tự giữ trạng thái riêng
   ngoài vị trí người chơi (S.tdX/tdY/tdRoom) và hạt giống chia điểm giấu đồ (S.tdSeed), cả hai đều được lưu theo save game.
   NPC và The TIU có tọa độ liên tục; chỉ tiếp xúc với The TIU mới mở chạm trán.
   Thiếu maps.js hoặc thiếu map của một phòng -> phòng đó tự dùng lại giao diện nút bấm cũ. */
const TD_SPEED = 4.4;   // ô / giây
const TD_SPRINT_MULT = 1.65;
const TD_STAMINA_PER_TILE = 0.225;
const TD_RADIUS = 0.3;  // bán kính va chạm của người chơi (đơn vị ô)
const TD_BG_ALPHA = 0.38; // độ rõ của ảnh nền dưới lưới tile (0 = ẩn, 1 = rõ hết)
const TD_REACH = 1.7;   // khoảng cách tối đa (đơn vị ô) để bấm E tương tác
const TD = { S:null, room:null, x:1.5, y:1.5, face:{x:0,y:1}, moving:false, keys:{}, lastTs:0,
             canvas:null, ctx:null, W:0, H:0, dpr:1, imgs:{}, debug:false, npcMeta:null, npcMetas:[], near:null };
const WORLD_ACTORS = window.WorldActors.create({maps:window.TD_MAPS,rooms:ROOM_DEF});
const NPC_WORLD = window.NPCWorld.create({RPG,Combat:RPGCombat,maps:window.TD_MAPS,rooms:ROOM_DEF,safe:isRoomSafe,
  lootSpot:(state,room)=>{const m=tdMap(room),p=tdItemSpots(m,room)[0];return {x:p[0]+.5,y:p[1]+.5};}});
function ensureWorldActors(){
  return WORLD_ACTORS.ensure(S,wanderingNPCs().map(f=>f.id));
}

function tdMap(room){
  const m = window.TD_MAPS && window.TD_MAPS[S && S.escapedRooftop && room==='E' ? 'E_ROOFTOP' : room];
  if(!m || !m.tiles || !m.tiles.length) return null;
  if(!m._ix) tdIndex(m);
  return m;
}
function tdIndex(m){
  m.rows = m.tiles.length;
  m.cols = Math.max.apply(null, m.tiles.map(r=>r.length));
  const ix = { npc:null, event:null, shop:null, bench:null, amp:null, spawn:null, items:[], free:[], exitList:[] };
  const exitTo = {};
  (m.exits||[]).forEach(e=>{ exitTo[e.x+','+e.y] = e.to; });
  for(let y=0;y<m.rows;y++){
    for(let x=0;x<m.cols;x++){
      const c = m.tiles[y][x];
      if(c===2 && !ix.npc) ix.npc=[x,y];
      else if(c===3 && !ix.event) ix.event=[x,y];
      else if(c===5 && !ix.shop) ix.shop=[x,y];
      else if(c===6 && !ix.bench) ix.bench=[x,y];
      else if(c===7 && !ix.amp) ix.amp=[x,y];
      else if(c===9 && !ix.spawn) ix.spawn=[x,y];
      else if(c===4) ix.items.push([x,y]);
      else if(c===10 && exitTo[x+','+y]) ix.exitList.push({pos:[x,y], to:exitTo[x+','+y]});
      if(c===0) ix.free.push([x,y]);
    }
  }
  const cx=m.cols/2, cy=m.rows/2;
  ix.free.sort((a,b)=>Math.hypot(a[0]-cx,a[1]-cy)-Math.hypot(b[0]-cx,b[1]-cy));
  if(!ix.spawn) ix.spawn = ix.free[0] || [1,1];
  m._ix = ix;
}
function tdTile(m,x,y){
  if(y<0 || x<0 || y>=m.rows) return 1;
  const v = m.tiles[y][x];
  return v===undefined ? 1 : v;
}
/* Nếu map thiếu ô đặc biệt cần thiết thì dùng 1 ô sàn trống làm chỗ thay thế để game không bị kẹt. */
function tdSpot(m, kind, fi){
  const ix = m._ix;
  return ix[kind] || ix.free[(fi*5+2) % Math.max(1, ix.free.length)] || [1,1];
}
const TD_ENABLED = true; /* Đi lại bằng WASD; chạm cửa (ô 10) + E để sang phòng khác; sơ đồ vẫn dùng được */
function tdActive(){
  if(!TD_ENABLED) return false;
  return !!(S && S.running && tdMap(S.playerRoom));
}
function tdSolidAt(m,x,y){
  const c = tdTile(m,x,y);
  if(c===0 || c===2 || c===4 || c===9) return false;
  return true;
}
function tdCollides(m,px,py){
  const r = TD_RADIUS;
  return tdSolidAt(m,Math.floor(px-r),Math.floor(py-r)) || tdSolidAt(m,Math.floor(px+r),Math.floor(py-r))
      || tdSolidAt(m,Math.floor(px-r),Math.floor(py+r)) || tdSolidAt(m,Math.floor(px+r),Math.floor(py+r));
}
function tdHash(str){ let h=2166136261; for(let i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function tdRng(seed){
  let a = seed>>>0;
  return ()=>{ a=(a+0x6D2B79F5)|0; let t=Math.imul(a^(a>>>15),1|a); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; };
}
/* Chia 3 "ô giấu đồ" ổn định cho từng phòng (linh kiện / manh mối / La Peace). Thứ tự cố định nên khi nhặt
   xong 1 món, các món còn lại KHÔNG bị nhảy sang chỗ khác. */
function tdItemSpots(m, room){
  if(S.tdSeed==null) S.tdSeed = Math.floor(Math.random()*1e9);
  let pool = m._ix.items.slice();
  for(let i=0; pool.length<3 && i<m._ix.free.length; i++) pool.push(m._ix.free[(i*7+3) % m._ix.free.length]);
  const rnd = tdRng(S.tdSeed ^ tdHash(room));
  for(let i=pool.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); const t=pool[i]; pool[i]=pool[j]; pool[j]=t; }
  return pool;
}
/* Danh sách mọi thứ có thể tương tác ở phòng hiện tại, dựng lại từ trạng thái game mỗi lần gọi. */
function tdNpcSpot(m,i){
  if(i===0) return tdSpot(m,'npc',0);
  const f = m._ix.free;
  return f[(i*7+11) % Math.max(1,f.length)] || [1,1];
}
/* Danh sách mọi thứ có thể tương tác ở phòng hiện tại, dựng lại từ trạng thái game mỗi lần gọi. */
function tdInteractables(m){
  if(S.escapedRooftop) return [{kind:'npc', pos:tdNpcSpot(m,0), meta:getRoomNPCs('E')[0], label:'Sinh viên bí ẩn'}];
  const room = S.playerRoom, def = ROOM_DEF[room], ix = m._ix, list = [];
  NPC_WORLD.ensure(S).battles.filter(b=>b.room===room).forEach(fight=>{
    const actors=fight.ids.map(id=>S.worldActors?.[id]).filter(Boolean);if(actors.length!==2)return;
    const pos=[(actors[0].x+actors[1].x)/2-.5,(actors[0].y+actors[1].y)/2-.5];
    list.push({kind:'npcBattle',pos,fight,label:'⚔ Hai NPC đang giao chiến · Úp sọt cả hai',act:()=>openNpcBattle(fight.id)});
  });
  (TD.npcMetas||[]).forEach(meta=>{
    const a=S.worldActors && S.worldActors[meta.id];
    // A room transition can invalidate the UI snapshot during this frame.
    if(!a || a.room!==room || S.npcRoom[meta.id]!==room)return;
    const pos=[a.x-.5,a.y-.5];
    if(meta.inParty){
      list.push({kind:'npc',pos,meta,label:'💬 Đồng đội · '+meta.name,act:()=>openNPCMenu(meta)});
      return;
    }
    const fight=NPC_WORLD.fightFor(S,meta.id),task=NPC_WORLD.ensure(S).tasks[meta.id];
    list.push({kind:'npc', pos, meta, task, fight, label:fight?'⚔ '+meta.name+' đang giao chiến':task?NPC_WORLD.describeTask(S,meta.id):'💬 Gặp '+meta.name, act:()=>openNPCMenu(meta)});
  });
  const guardian=S.guardians?.[room];
  if(guardian&&!guardian.defeated){
    list.push({kind:'guardian',pos:QuestAssets.spot(m),label:'Màn sương · '+RPG.MOB_KINDS[guardian.kind].name,act:()=>offerGuardian(room)});
  }
  if(room==='FIELD'&&friendQuestActive()){
    const boss=S.friendHunter;
    list.push({kind:'friend',pos:QuestAssets.spot(m,5),label:'Gặp Iggy · Chó của Toby',act:boss?null:()=>meetFriend(m)});
    if(boss)list.push({kind:'friendBoss',pos:[boss.x-.5,boss.y-.5],label:'Bảo vệ Iggy · Đánh Lao công bóng đêm',act:defendFriend});
  }
  const ev = S.activeEvents[room];
  if(ev){
    list.push({kind:'event', pos:tdSpot(m,'event',1),
      label:'⚠ Xử lý sự cố: '+eventLabel(def.event), act:()=>startMinigame(room)});
  }
  if(def.safe){
    list.push({kind:'shop', pos:tdSpot(m,'shop',2), icon:'🛒', label:'🛒 Mở quầy Căn tin', act: openShop});
    list.push({kind:'bench', pos:tdSpot(m,'bench',3), icon:'🛠', label:'🛠 Bàn chế tạo', act:openCraftBench});
  }
  if(S.scavenge[room]){
    const sp = tdItemSpots(m, room);
    list.push({kind:'pickup', pos:sp[0], item:S.scavenge[room], label:'🔧 Nhặt '+scavengeName(S.scavenge[room]), act:pickupScavenge});
  }
  /* Cửa ra (ô 10): đứng gần bấm E để sang phòng kế bên (có màn hình loading). */
  ix.exitList.forEach(ex=>{
    if(!def.connects.includes(ex.to)) return;
    list.push({kind:'exit', pos:ex.pos, locked:false, to:ex.to,
      label:'➜ Đi tới ' + ROOM_DEF[ex.to].name,
      act: ()=> movePlayer(ex.to)});
  });
  return list;
}
function tdNearest(m,list=tdInteractables(m)){
  // Don't open a conversation by accident when someone runs across the escape door.
  if(S.tiuChase?.active){
    const door=list.find(it=>it.kind==='exit'&&it.act&&Math.hypot(TD.x-it.pos[0]-.5,TD.y-it.pos[1]-.5)<=TD_REACH);
    if(door)return door;
  }
  let best=null, ally=null, bd=1e9;
  list.forEach(it=>{
    if(!it.act) return;
    const d = Math.hypot(TD.x-(it.pos[0]+0.5), TD.y-(it.pos[1]+0.5));
    if(d>TD_REACH)return;
    if(it.meta?.inParty){ally=it;return;}
    if(d<bd){ bd=d; best=it; }
  });
  return best||ally;
}
function tdEnterRoom(room, from, restore){
  TD.S = S; TD.room = room;TD.skin=S.escapedRooftop&&room==='E'?'E_ROOFTOP':room;
  if(window.RoomTiles) window.RoomTiles.preload([S.escapedRooftop && room==='E' ? 'E_ROOFTOP' : room].concat(ROOM_DEF[room].connects));
  const m = tdMap(room);
  if(!m) return;
  TD.npcMetas = getRoomNPCs(room); TD.npcMeta = TD.npcMetas[0] || null;
  let sp = null;
  if(restore && S.tdRoom===room && typeof S.tdX==='number' && !tdCollides(m,S.tdX,S.tdY)) sp = [S.tdX, S.tdY];
  if(!sp && from){
    const e = m._ix.exitList.find(x=>x.to===from);
    if(e){
      const around = [[0,1],[0,-1],[1,0],[-1,0]];
      for(const d of around){
        const nx=e.pos[0]+d[0], ny=e.pos[1]+d[1];
        if(!tdSolidAt(m,nx,ny)){ sp=[nx+0.5, ny+0.5]; break; }
      }
    }
  }
  if(!sp) sp = [m._ix.spawn[0]+0.5, m._ix.spawn[1]+0.5];
  TD.x = sp[0]; TD.y = sp[1]; TD.keys = {}; TD.touch = {x:0,y:0}; TD.near = null;
  for(const meta of TD.npcMetas)if(meta.inParty)WORLD_ACTORS.follow(S,meta.id,{room,x:TD.x,y:TD.y});
  S.tdRoom = room; S.tdX = TD.x; S.tdY = TD.y;
}
function tdSync(){
  const skin=S.escapedRooftop&&S.playerRoom==='E'?'E_ROOFTOP':S.playerRoom;
  const restored=S.tdRoom===S.playerRoom && Number.isFinite(S.tdX) && Number.isFinite(S.tdY) && Math.hypot(S.tdX-TD.x,S.tdY-TD.y)>.025;
  if(TD.S!==S || TD.room!==S.playerRoom || TD.skin!==skin || restored) tdEnterRoom(S.playerRoom, null, true);
}
function tdCanControl(){
  return !!(S && S.running && !S.paused && tdActive()
    && !isBlockingOverlayOpen() && !isBattleActive() && isPauseMenuClosed() && !TRAVEL.busy
    && $('hudToolsMenu').classList.contains('hidden'));
}
function isPauseMenuClosed(){ return document.getElementById('pauseMenu').classList.contains('hidden'); }
function tdUpdate(m, dt){
  const k = TD.keys;
  let dx = 0, dy = 0;
  if(k.a || k.arrowleft)  dx -= 1;
  if(k.d || k.arrowright) dx += 1;
  if(k.w || k.arrowup)    dy -= 1;
  if(k.s || k.arrowdown)  dy += 1;
  dx += TD.touch ? TD.touch.x : 0; dy += TD.touch ? TD.touch.y : 0;
  TD.moving = !!(dx || dy);TD.sprinting=false;
  if(!TD.moving) return;
  const len = Math.hypot(dx,dy); TD.face = {x:dx/len, y:dy/len};
  dx/=Math.max(1,len); dy/=Math.max(1,len);
  const sprintCost=TD_SPEED*dt*TD_SPRINT_MULT*TD_STAMINA_PER_TILE*2;
  const sprint=!!(k.shift || TD.touchSprint) && S.stamina>=sprintCost;
  const step = TD_SPEED*dt*(sprint?TD_SPRINT_MULT:1);
  const oldX=TD.x,oldY=TD.y;
  const nx = TD.x + dx*step; if(!tdCollides(m,nx,TD.y)) TD.x = nx;
  const ny = TD.y + dy*step; if(!tdCollides(m,TD.x,ny)) TD.y = ny;
  const distance=Math.hypot(TD.x-oldX,TD.y-oldY);
  TD.moving=distance>0;TD.sprinting=sprint&&TD.moving;
  if(TD.moving)TD.face={x:(TD.x-oldX)/distance,y:(TD.y-oldY)/distance};
  S.stamina=Math.max(0,(S.stamina||0)-distance*TD_STAMINA_PER_TILE*(sprint?2:1));
  if(S.stamina<=0)TD.touchSprint=false;
  if(TD.sprinting&&typeof window!=='undefined'&&window.TiuHunt?.sprint(S,distance,ROOM_DEF,{safe:isRoomSafe,log:addLog,point:TD}))scheduleAutoSave();
}
function tdInteract(){
  if(!tdCanControl()) return;
  const m = tdMap(S.playerRoom); if(!m) return;
  const it = tdNearest(m);
  if(it && it.act){ TD.keys = {}; it.act(); }
}
function tdImage(m, room){
  if(!m.image) return null;
  let im = TD.imgs[room];
  if(!im){ im = new Image(); im.onload=()=>{TD.drawDirty=true;};im.src = m.image; TD.imgs[room] = im; return null; }
  return (im.complete && im.naturalWidth>0) ? im : null;
}
function tdResize(){
  const ratio=Math.min(2,window.devicePixelRatio||1);
  if(!TD.needsResize&&TD.dpr===ratio)return;
  TD.needsResize=false;TD.drawDirty=true;RENDER_METRICS.resizes++;
  const b = document.getElementById('roomBanner'), c = TD.canvas;
  if(!b || !c) return;
  const dpr = ratio, w = b.clientWidth, h = b.clientHeight;
  if(c.width!==Math.round(w*dpr) || c.height!==Math.round(h*dpr)){ c.width=Math.round(w*dpr); c.height=Math.round(h*dpr); }
  TD.W = w; TD.H = h; TD.dpr = dpr;
}
const TD_COLORS = { 1:['#2d2720','#4a3f33'], 8:['#2a2420','#3d332a'], 3:['#14201f','#2a4a48'], 5:['#5a4313','#8a6a22'],
                    6:['#3a2f1a','#6a5530'], 7:['#1a2a3a','#2f5a7a'], 10:['#2d2720','#4a3f33'], 2:['#17140f','#17140f'] };
/* ===== CHẾ ĐỘ MÀU TEST (bấm F4 để bật/tắt) — mỗi mã ô một màu riêng để kiểm tra cơ chế ===== */
const TD_TEST_COLORS = {
  0:['#7a7a80','#6a6a70','' ], 1:['#0b0b0d','#222226',''],  2:['#a050c8','#d08cf0','NPC'], 3:['#dc3232','#ff8080','!'],
  4:['#f0d23c','#fff0a0','?'], 5:['#f08c28','#ffc080','$'], 6:['#8c5f37','#c89a6a','CT'], 7:['#3cc8dc','#a0f0ff','AMP'],
  8:['#463228','#6a4e3c',''],  9:['#3cc85a','#a0f0b0','S'], 10:['#326ef0','#90b4ff','E']
};
const TD_TEST_NAMES = {0:'0 sàn',1:'1 tường',2:'2 NPC',3:'3 sự cố',4:'4 vật phẩm',5:'5 căn tin',6:'6 bàn chế',7:'7 AMP',8:'8 vật cản',9:'9 spawn',10:'10 cửa'};
TD.testColors = false; // mặc định TẮT: vào game thấy giao diện thường, bấm F4 mới hiện màu kiểm tra cho dev
function tdDrawTestTiles(ctx,m,tp,ox,oy,overImage){
  const exitTo = {};
  ((m._ix && m._ix.exitList) || []).forEach(e=>{ exitTo[e.pos[0]+','+e.pos[1]] = e.to; });
  ctx.save();
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.font = 'bold '+Math.max(9,Math.round(tp*0.32))+'px monospace';
  for(let y=0;y<m.rows;y++){
    for(let x=0;x<m.cols;x++){
      const c = tdTile(m,x,y), px = ox+x*tp, py = oy+y*tp, col = TD_TEST_COLORS[c] || TD_TEST_COLORS[0];
      ctx.globalAlpha = overImage ? 0.55 : 1;
      ctx.fillStyle = col[0]; ctx.fillRect(px,py,tp,tp);
      ctx.strokeStyle = col[1]; ctx.globalAlpha = 0.35; ctx.lineWidth = 1; ctx.strokeRect(px+0.5,py+0.5,tp-1,tp-1); ctx.globalAlpha = 1;
      let t = col[2];
      if(c===10) t = exitTo[x+','+y] || 'E?';
      if(t){ ctx.fillStyle = (c===4||c===7||c===9) ? '#000' : '#fff'; ctx.fillText(t, px+tp/2, py+tp/2); }
    }
  }
  // chú thích
  const keys = Object.keys(TD_TEST_NAMES), lh = 16, bw = 108, bh = keys.length*lh+22, bx = TD.W-bw-8, by = 8;
  ctx.fillStyle = 'rgba(0,0,0,0.78)'; ctx.fillRect(bx,by,bw,bh);
  ctx.font = '11px monospace'; ctx.textAlign='left';
  keys.forEach((k,i)=>{
    const yy = by+8+i*lh;
    ctx.fillStyle = TD_TEST_COLORS[k][0]; ctx.fillRect(bx+6,yy,12,12);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.strokeRect(bx+6.5,yy+0.5,11,11);
    ctx.fillStyle = '#fff'; ctx.textBaseline='top'; ctx.fillText(TD_TEST_NAMES[k], bx+24, yy);
  });
  ctx.fillStyle = '#f2e2a0'; ctx.textBaseline='top'; ctx.fillText('[F4] màu test', bx+6, by+bh-14);
  ctx.restore();
}
function tdDrawTiles(ctx,m,tp,ox,oy,overImage){
  if(TD.testColors){ tdDrawTestTiles(ctx,m,tp,ox,oy,overImage); return; }
  ctx.save();
  for(let y=0;y<m.rows;y++){
    for(let x=0;x<m.cols;x++){
      const c = tdTile(m,x,y), px = ox+x*tp, py = oy+y*tp;
      const col = TD_COLORS[c];
      if(overImage){
        /* Có ảnh nền: sàn để trống cho ảnh lộ ra, chỉ phủ mờ tường / vật cản / cửa để người chơi nhìn thấy ranh giới. */
        if(col && c!==2){
          ctx.globalAlpha = 0.42; ctx.fillStyle = col[0]; ctx.fillRect(px,py,tp,tp);
          ctx.globalAlpha = 0.7;  ctx.strokeStyle = col[1]; ctx.lineWidth = 1.5; ctx.strokeRect(px+1.5,py+1.5,tp-3,tp-3);
        }
      } else if(col){
        ctx.fillStyle = col[0]; ctx.fillRect(px,py,tp,tp);
        if(c!==2){ ctx.strokeStyle = col[1]; ctx.lineWidth = 2; ctx.strokeRect(px+2,py+2,tp-4,tp-4); }
      } else {
        ctx.fillStyle = ((x+y)&1) ? '#1b1812' : '#17140f'; ctx.fillRect(px,py,tp,tp);
      }
      if(TD.debug){
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '10px monospace'; ctx.textAlign='left'; ctx.textBaseline='top';
        ctx.fillText(String(c), px+3, py+2);
      }
    }
  }
  ctx.restore();
}
function tdIcon(ctx,ch,cx,cy,size){
  ctx.font = Math.round(size)+'px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(ch,cx,cy);
}
function tdDrawActor(ctx,id,cx,cy,tp,motion){
  const img=iconImg(TD_SPRITES[id]), {time,moving,sprinting,facing,phase}=motion;
  const pose=window.RoomAtmosphere?.pose(time,!!moving,!!sprinting,reducedMotion(),phase,facing)
    || {step:0,bob:0,leanX:0,leanY:0};
  ctx.save();
  ctx.fillStyle='rgba(0,0,0,.46)';
  ctx.beginPath();ctx.ellipse(cx,cy+tp*.4,tp*(moving ? .31 : .26),tp*.095,0,0,Math.PI*2);ctx.fill();
  if(img){
    // Hàng xuống, phải, lên. Lật riêng hình khi đi trái, giữ bóng ở dưới chân.
    const side=Math.abs(facing.x)>0&&Math.abs(facing.x)>=Math.abs(facing.y);
    const row=side ? 1 : facing.y<0 ? 2 : 0;
    const col=pose.step<-.08 ? 0 : pose.step>.08 ? 2 : 1;
    const frame=img.naturalWidth/3, size=Math.round(tp*(id==='PLAYER' ? 1.14 : 1.08));
    // Đế giày nằm ở dòng 92 trong mỗi ô cao 96 px.
    const feet=cy+tp*(.42+pose.leanY-pose.bob);
    ctx.translate(Math.round(cx+pose.leanX*tp),Math.round(feet-size*92/96));
    if(side&&facing.x<0)ctx.scale(-1,1);
    ctx.imageSmoothingEnabled=true;
    ctx.drawImage(img,col*frame,row*frame,frame,frame,-size/2,0,size,size);
  }else{
    ctx.fillStyle='#fff';tdIcon(ctx,id==='PLAYER'?'👤':id[0],cx,cy,tp*.5);
  }
  ctx.restore();
}
function tdDrawTiuSight(ctx,a,tp,ox,oy){
  if(!S.tiuOn||S.escapedRooftop||a?.room!==S.playerRoom||isRoomSafe(a.room)||TD.testColors)return;
  const radius=WORLD_ACTORS.sightRadius(S,a),extent=radius+1;
  const key=[a.room,a.x,a.y,a.faceX,a.faceY,radius,!!(S.tiuChase?.active||a.prey)].join('|');
  // Blur a small light texture in room coordinates, independent of zoom and DPR.
  const light=TD.sightLight||(TD.sightLight=document.createElement('canvas'));
  if(TD.sightKey!==key){
    const scale=8,size=2*extent*scale;
    if(light.width!==size)light.width=light.height=size;
    const g=light.getContext('2d');
    g.clearRect(0,0,size,size);
    g.save();
    g.setTransform(scale,0,0,scale,(extent-a.x)*scale,(extent-a.y)*scale);
    const path=new Path2D();
    for(const p of WORLD_ACTORS.sightOutline(S,a))path.lineTo(p.x,p.y);
    path.closePath();
    const glow=g.createRadialGradient(a.x,a.y,0,a.x,a.y,radius);
    glow.addColorStop(0,'rgba(231,177,255,.56)');
    glow.addColorStop(.22,'rgba(186,104,255,.39)');
    glow.addColorStop(.65,'rgba(153,71,255,.26)');
    glow.addColorStop(1,'rgba(131,61,255,.12)');
    g.filter='blur(1.8px)';
    g.fillStyle=glow;
    g.fill(path);
    g.restore();
    TD.sightKey=key;
  }
  ctx.save();
  ctx.imageSmoothingEnabled=true;
  ctx.globalCompositeOperation='screen';
  // Keep a faint preview during the arrival grace period.
  if(S.gameMinutes<S.invulnUntil||!window.TiuHunt.canDetect(S))ctx.globalAlpha=.45;
  ctx.drawImage(light,ox+(a.x-extent)*tp,oy+(a.y-extent)*tp,2*extent*tp,2*extent*tp);
  ctx.restore();
}
function tdDrawTiu(ctx,tp,ox,oy,t){
  const a=S.worldActors?.TIU;
  if(!S.tiuOn || S.escapedRooftop || !a || a.room!==S.playerRoom)return;
  const cx=ox+a.x*tp,cy=oy+a.y*tp,img=iconImg(TIU_IMAGE);
  const chasing=!!(S.tiuChase?.active||a.prey);
  const bob=reducedMotion()?0:Math.sin(t*(a.moving?7:4))*tp*.06;
  ctx.save();
  ctx.fillStyle='#160d2470';ctx.beginPath();ctx.ellipse(cx,cy+tp*.25,tp*1.05,tp*.32,0,0,Math.PI*2);ctx.fill();
  if(img){
    // The whole creature stays outside a portrait mask, with its natural aspect ratio.
    const h=tp*4.3,w=h*img.naturalWidth/img.naturalHeight;
    ctx.drawImage(img,cx-w/2,cy-h*.55+bob,w,h);
    // Align the inner light with the eye on the original, untrimmed portrait.
    const eyeX=cx+w*.033,eyeY=cy-h*.14+bob;
    const glow=ctx.createRadialGradient(eyeX,eyeY,0,eyeX,eyeY,tp*.38);
    glow.addColorStop(0,chasing?'#ff4388':'#ed86ff');
    glow.addColorStop(1,'#b200db00');
    ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=chasing ? .9 : .5;
    ctx.fillStyle=glow;ctx.fillRect(eyeX-tp*.4,eyeY-tp*.4,tp*.8,tp*.8);
    ctx.fillStyle='#ffe0ff';ctx.beginPath();ctx.ellipse(eyeX,eyeY,tp*.024,tp*.09,.13,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  ctx.fillStyle='#d9b7ed';ctx.font='bold 11px Roboto, sans-serif';ctx.textAlign='center';ctx.textBaseline='bottom';
  const searching=S.tiuHunt?.focus?.kind==='search';
  ctx.fillText(chasing?'THE TIU · TRUY ĐUỔI':searching?'THE TIU · ĐANG TÌM':'THE TIU',cx,cy-tp*1.7+bob);
  if(!chasing&&(a.faceX||a.faceY)){
    ctx.translate(cx,cy);ctx.rotate(Math.atan2(a.faceY,a.faceX));
    ctx.fillStyle=searching?'#ffcb73':'#ebc6ff';
    ctx.beginPath();ctx.moveTo(tp*1.35,0);ctx.lineTo(tp,-tp*.19);ctx.lineTo(tp,tp*.19);ctx.fill();
  }
  ctx.restore();
}
function tdViewport(m,W,H,x,y,zoom=1){
  const tp=Math.max(8,Math.floor(Math.min(W/m.cols,H/m.rows))*zoom);
  const width=tp*m.cols,height=tp*m.rows;
  return {tp,ox:Math.floor(width>W?Math.max(W-width,Math.min(0,W/2-x*tp)):(W-width)/2),
    oy:Math.floor(height>H?Math.max(H-height,Math.min(0,H*.44-y*tp)):(H-height)/2)};
}
function tdDraw(m, ts){
  const ctx = TD.ctx, W = TD.W, H = TD.H, t = ts/1000;
  ctx.setTransform(TD.dpr,0,0,TD.dpr,0,0);
  ctx.fillStyle = '#070707'; ctx.fillRect(0,0,W,H);
  const zoom=document.body.classList.contains('touch-ui')?(TD.viewZoom||1):1;
  const {tp,ox,oy}=tdViewport(m,W,H,TD.x,TD.y,zoom);
  const skin = S.escapedRooftop && S.playerRoom==='E' ? 'E_ROOFTOP' : S.playerRoom;
  const skinned = !TD.testColors && window.RoomTiles && window.RoomTiles.draw(ctx,m,skin,tp,ox,oy);
  if(!skinned){
    const img = tdImage(m, S.playerRoom);
    if(img){ ctx.save(); ctx.globalAlpha = TD_BG_ALPHA; ctx.drawImage(img, ox, oy, tp*m.cols, tp*m.rows); ctx.restore(); }
    tdDrawTiles(ctx,m,tp,ox,oy,!!img);
  }else if(TD.debug){ tdDrawTestTiles(ctx,m,tp,ox,oy,true); }
  const atmosphere=window.RoomAtmosphere,ambience={x:TD.x,y:TD.y,time:t,reduced:reducedMotion(),flash:SETTINGS.flash,blackout:S.mod==='blackout',danger:TD.danger};
  if(!TD.testColors&&atmosphere){
    atmosphere.floor(ctx,m,skin,tp,ox,oy);
    atmosphere.lighting(ctx,m,skin,tp,ox,oy,ambience);
  }
  // Draw beneath interactables, so wisps can't cover a doorway or item label.
  const hunter=S.worldActors?.TIU;
  tdDrawTiuSight(ctx,hunter,tp,ox,oy);
  const trail=S.tiuOn&&!S.escapedRooftop&&hunter?.room===S.playerRoom&&!ambience.reduced&&!TD.testColors;
  atmosphere?.tiuWake(ctx,trail?hunter:null,trail?iconImg(TIU_WISPS):null,tp,ox,oy,t,!!(S.tiuChase?.active||hunter?.prey));
  const C = (p)=>[ox+(p[0]+0.5)*tp, oy+(p[1]+0.5)*tp];
  const list = tdInteractables(m);
  const guide=FieldGuide.target(fieldGoal?.state===S?fieldGoal:null,list);
  const incident=incidentGoal?.state===S&&incidentGoal.route[0]===S.playerRoom&&S.activeEvents[incidentGoal.room]
    ?FieldGuide.target(incidentGoal,list):null;
  const guideColor='#ffda6c';
  const near = tdNearest(m,list); TD.near = near;

  const drawLayer={exit:0,event:1,shop:1,bench:1,amp:1,pickup:2,guardian:2,friend:2,npcBattle:3,npc:4,friendBoss:5};
  const ordered=list.slice().sort((a,b)=>(drawLayer[a.kind]||0)-(drawLayer[b.kind]||0)||a.pos[1]-b.pos[1]);
  ordered.forEach(it=>{
    const [cx,cy] = C(it.pos);
    const selected=near&&near.kind===it.kind&&near.pos[0]===it.pos[0]&&near.pos[1]===it.pos[1];
    if(it.kind==='friendBoss'){
      const sprite=iconImg(QuestAssets.image('janitor')),size=Math.round(tp*1.65);
      ctx.save();ctx.imageSmoothingEnabled=false;
      ctx.fillStyle='#e7413966';ctx.strokeStyle='#ff7358';ctx.lineWidth=2;
      ctx.beginPath();ctx.ellipse(cx,cy+tp*.3,tp*.58,tp*.22,0,0,Math.PI*2);ctx.fill();ctx.stroke();
      if(sprite)ctx.drawImage(sprite,Math.round(cx-size/3),Math.round(cy+tp*.34-size),Math.round(size*2/3),size);
      else tdIcon(ctx,'!',cx,cy,tp);
      ctx.textAlign='center';ctx.font='bold 12px Roboto,sans-serif';ctx.fillStyle='#ffad86';
      ctx.shadowColor='#000';ctx.shadowBlur=4;
      ctx.fillText('! LAO CÔNG BÓNG ĐÊM',clamp(cx,72,W-72),Math.max(15,cy-tp*1.42));
      ctx.restore();
    }else if(it.kind==='guardian'||it.kind==='friend'){
      const gate=it.kind==='guardian',sprite=iconImg(QuestAssets.image(gate?'fog':'friend'));
      const h=Math.round(tp*(gate?1.85:1.0)),w=Math.round(h*(gate?2/3:1));
      ctx.save();ctx.imageSmoothingEnabled=false;
      if(sprite)ctx.drawImage(sprite,Math.round(cx-w/2),Math.round(cy+tp*.35-h),w,h);
      else{ctx.fillStyle='#c5c8d9';tdIcon(ctx,gate?'◈':'🐾',cx,cy,tp*.65);}
      ctx.fillStyle=selected?'#f2ddb2':'#c5c8d9';ctx.font='bold 11px Roboto,sans-serif';ctx.textAlign='center';
      ctx.fillText(gate?'MÀN SƯƠNG':'IGGY',cx,cy+tp*.65);
      if(selected){ctx.strokeStyle='#dcc68e';ctx.lineWidth=1;ctx.strokeRect(Math.round(cx-w/2-3),Math.round(cy+tp*.35-h-3),w+6,h+6);}
      ctx.restore();
    }else if(it.kind==='npcBattle'){
      ctx.fillStyle='#e6b76c';tdIcon(ctx,'⚔',cx,cy,tp*.55);
      ctx.strokeStyle='#dc946b';ctx.lineWidth=2;ctx.beginPath();ctx.arc(cx,cy,tp*.55,0,Math.PI*2);ctx.stroke();
      ctx.font='bold 11px Roboto,sans-serif';ctx.textAlign='center';ctx.fillText('ĐANG GIAO CHIẾN',cx,cy-tp*.95);
      ctx.fillStyle='#d8cbb9';ctx.font='10px Roboto,sans-serif';ctx.fillText(it.fight.ids.map(id=>RPG.get(id).name).join(' ↔ '),cx,cy-tp*.65);
    }else if(it.kind==='exit'){
      ctx.strokeStyle = it.locked ? '#e6293f' : it===guide?guideColor:'#3ddc84'; ctx.lineWidth = 2;
      ctx.globalAlpha = it===guide?1:0.55+0.35*Math.sin(t*3);
      ctx.strokeRect(cx-tp/2+2, cy-tp/2+2, tp-4, tp-4);
      ctx.globalAlpha = 1;
      ctx.fillStyle = it.locked ? '#e6293f' : it===guide?guideColor:'#3ddc84';
      if(it.locked)tdIcon(ctx,'🔒',cx,cy,tp*.45);
      else{
        const facing=window.RoomTiles?.doorFacing(m,it.pos[0],it.pos[1])||'south';
        const angle={south:-Math.PI/2,north:Math.PI/2,east:Math.PI,west:0}[facing];
        ctx.save();ctx.translate(cx,cy);ctx.rotate(angle);tdIcon(ctx,'➜',0,0,tp*.45);ctx.restore();
        // Place the destination inside the room, leaving the arrow unobstructed.
        if(tp>=28 || selected){
          ctx.save();
          const label=ROOM_DEF[it.to].name,size=Math.min(14,Math.max(10,Math.round(tp*.22)));
          ctx.font='700 '+size+'px Roboto, sans-serif';
          const width=Math.ceil(ctx.measureText(label).width)+12,height=size+8;
          const dx=it.pos[0]===0?1:it.pos[0]===m.cols-1?-1:0;
          const dy=dx?0:it.pos[1]===0?1:-1;
          const x=Math.max(2,Math.min(W-width-2,cx-width/2+dx*(tp*.55+width/2)));
          const y=Math.max(2,Math.min(H-height-2,cy-height/2+dy*(tp*.55+height/2)));
          if(cx>=0&&cx<W&&cy>=0&&cy<H){
            ctx.fillStyle=it===guide?guideColor:selected?'#b8ffda':'#071610d9';ctx.fillRect(x,y,width,height);
            ctx.fillStyle=selected||it===guide?'#0b221c':'#a8f2cc';ctx.textAlign='center';ctx.textBaseline='middle';
            ctx.fillText(label,x+width/2,y+height/2);
          }
          ctx.restore();
        }
      }
    } else if(it.kind==='event'){
      const pulse = 0.5+0.5*Math.sin(t*5);
      const g = ctx.createRadialGradient(cx,cy,2,cx,cy,tp*(1.1+0.4*pulse));
      g.addColorStop(0,'rgba(230,41,63,0.85)'); g.addColorStop(1,'rgba(230,41,63,0)');
      ctx.fillStyle = g; ctx.fillRect(cx-tp*2,cy-tp*2,tp*4,tp*4);
      ctx.fillStyle = '#fff'; tdIcon(ctx, it.mandatory?'⚡':'⚠', cx, cy, tp*0.55);
    } else if(it.kind==='pickup'){
      const name=scavengeName(it.item),src=RPG.COMPONENTS[it.item]?GameAssets.path('component',it.item):GameAssets.path('item',it.item),sprite=iconImg(src);
      ctx.save();ctx.imageSmoothingEnabled=false;
      ctx.fillStyle='#171920c9';ctx.beginPath();ctx.ellipse(cx,cy+tp*.27,tp*.38,tp*.12,0,0,Math.PI*2);ctx.fill();
      const size=Math.max(24,Math.round(tp*.85));
      if(sprite)ctx.drawImage(sprite,Math.round(cx-size/2),Math.round(cy-size/2),size,size);
      else{ctx.fillStyle='#e8d39d';tdIcon(ctx,isPieceScav(it.item)?'💠':'✦',cx,cy,tp*.5);}
      ctx.font=(selected?'bold ':'')+'11px Roboto,sans-serif';ctx.textAlign='center';ctx.textBaseline='top';
      const width=ctx.measureText(name).width+10;
      ctx.fillStyle='#10151fdf';ctx.fillRect(cx-width/2,cy+tp*.43,width,16);
      ctx.fillStyle=selected?'#ffe4a4':'#e5dfce';ctx.fillText(name,cx,cy+tp*.43+2);
      ctx.restore();
    } else if(it.kind==='shop' || it.kind==='bench' || it.kind==='amp'){
      if(!skinned){ ctx.fillStyle = '#fff'; tdIcon(ctx,it.icon,cx,cy-tp*0.05,tp*0.55); }
    } else if(it.kind==='npc'){
      const mt = it.meta;
      const actor=S.worldActors?.[mt.id];
      tdDrawActor(ctx,mt.id,cx,cy,tp,{time:t,moving:actor?.moving,sprinting:!!(actor?.moving&&actor?.panicking),facing:{x:actor?.faceX||0,y:actor?.faceY??1},phase:tdHash(mt.id||'npc')%6});
      if(mt.inParty){
        ctx.save();ctx.fillStyle='#8af1d1';ctx.font='bold 12px Roboto, sans-serif';ctx.textAlign='center';
        ctx.fillText('◆ '+mt.name,cx,Math.max(15,cy-tp*.76));ctx.restore();
      }else if(S.worldActors?.[mt.id]?.panicking){
        ctx.save();ctx.fillStyle='#ffbd85';ctx.font='bold 12px Roboto, sans-serif';ctx.textAlign='center';ctx.textBaseline='bottom';
        const text='! '+mt.name+' · Chạy mau!',half=ctx.measureText(text).width/2;
        ctx.fillText(text,Math.max(half+4,Math.min(W-half-4,cx)),Math.max(17,cy-tp*.68));ctx.restore();
      }else if(!selected&&!it.fight){
        ctx.save();ctx.fillStyle = '#c1cad4'; ctx.font = '11px Roboto, sans-serif'; ctx.textAlign='center'; ctx.textBaseline='bottom';
        const text=mt.name+(it.task?({loot:' ◇',aid:' ♥',duel:' ⚔',retreat:' ↗'}[it.task.kind]||' 🔧'):''),half=ctx.measureText(text).width/2;
        ctx.fillText(text,Math.max(half+4,Math.min(W-half-4,cx)),Math.max(16,cy-tp*.68));ctx.restore();
      }
    }
  });

  tdDrawTiu(ctx,tp,ox,oy,t);
  const px = ox+TD.x*tp, py = oy+TD.y*tp;
  tdDrawActor(ctx,'PLAYER',px,py,tp,{time:t,moving:TD.moving,sprinting:TD.sprinting,facing:TD.face});
  // Small facing marker separates the player from nearby NPCs.
  ctx.save();ctx.strokeStyle='#e7cf91';ctx.lineWidth=Math.max(1,tp*.045);
  const fx=px+TD.face.x*tp*.75,fy=py+TD.face.y*tp*.75;
  ctx.beginPath();ctx.moveTo(fx-TD.face.y*tp*.08,fy+TD.face.x*tp*.08);
  ctx.lineTo(fx+TD.face.x*tp*.09,fy+TD.face.y*tp*.09);
  ctx.lineTo(fx+TD.face.y*tp*.08,fy-TD.face.x*tp*.08);ctx.stroke();ctx.restore();
  if(!TD.testColors&&atmosphere)atmosphere.foreground(ctx,m,skin,tp,ox,oy,ambience);

  if(guide&&!TD.testColors)FieldGuide.draw(ctx,guide,{room:S.playerRoom,x:TD.x,y:TD.y,tp,ox,oy,W,H,t,reach:TD_REACH},WORLD_ACTORS.path);
  if(incident&&!TD.testColors)FieldGuide.drawIncident(ctx,incident,{x:TD.x,y:TD.y,tp,ox,oy,W,H,t});
  // Highlight the target; its action label is shown in the fixed interaction dock.
  if(near){
    const [cx,cy] = C(near.pos);
    ctx.strokeStyle = '#c9b17aaa'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx,cy,tp*0.49,0,Math.PI*2); ctx.stroke();
  }
}
function syncTiuChaseFx(){
  const remaining=S?.tiuChase?.active?Math.max(0,window.TiuHunt.escapeRooms(S)-S.tiuChase.rooms):0;
  const ahead=Math.ceil((S?.tiuChase?.headStart||0)*2)/2;
  const key=JSON.stringify([!!S?.running,!!S?.tiuOn,!!S?.tiuChase?.active,remaining,ahead,!!S?.escapedRooftop,!!S?.paused,isBattleActive(),shakeFxAllowed(),SETTINGS.flash,reducedMotion()]);
  if(syncTiuChaseFx.key===key)return;syncTiuChaseFx.key=key;
  const active=!!(S&&S.running&&S.tiuOn&&S.tiuChase?.active&&!S.escapedRooftop&&!isBattleActive());
  document.body.classList.toggle('tiu-chase-active',active);
  $('chaseStatus').textContent=active?(ahead?'Chạy trước '+String(ahead).replace('.',',')+'s · ':'')+'Nấp hoặc qua cửa '+remaining+' lần nữa':'';
  document.body.classList.toggle('tiu-chase-shake',active&&!S.paused&&shakeFxAllowed());
  document.body.classList.toggle('tiu-chase-glitch',active&&!S.paused&&SETTINGS.flash&&!reducedMotion());
}
function tdLoop(ts){
  const dt = Math.min(0.05, Math.max(0, (ts-(TD.lastTs||ts))/1000)); TD.lastTs = ts;
  if(!TD.ctx){
    TD.canvas = document.getElementById('tdCanvas');
    TD.ctx = TD.canvas && TD.canvas.getContext && TD.canvas.getContext('2d');
    if(!TD.ctx) return;
    TD.needsResize=true;TD.drawDirty=true;
    new ResizeObserver(()=>{TD.needsResize=true;TD.drawDirty=true;}).observe(document.getElementById('roomBanner'));
  }
  if(document.hidden)return;
  RENDER_METRICS.frames++;
  const active = tdActive(),uiKey=String(window.TiuGame.canExplore())+':'+String(active)+':'+String(S?.paused);
  if(TD.uiKey!==uiKey||TD.uiState!==S||ts-(TD.lastUi||0)>=100){
    document.getElementById('roomBanner').classList.toggle('td-on', active);
    document.body.classList.toggle('td-mode', active);
    window.MobileControls?.sync();window.ExplorationUI?.sync();
    TD.uiKey=uiKey;TD.uiState=S;TD.lastUi=ts;RENDER_METRICS.uiPasses++;
  }
  if(!active)return;
  tdSync();
  const m = tdMap(S.playerRoom);
  ensureWorldActors();
  if(BATTLE?.arrival)updateTobyArrival(dt);
  if(tdCanControl()){
    tdUpdate(m,dt);
    if(!S.escapedRooftop){
      const player={room:S.playerRoom,x:TD.x,y:TD.y,moving:TD.moving};
      for(const f of RPG.partyAllies())WORLD_ACTORS.follow(S,f.id,player,dt);
      WORLD_ACTORS.update(S,dt,{
        ids:wanderingNPCs().map(f=>f.id),player,
        safe:isRoomSafe,onRoomChange:actorEnteredRoom,npcGoal:id=>NPC_WORLD.goal(S,id),
        onLost:()=>{addLog('The TIU đã mất dấu. Nó vẫn đang lục tìm quanh đây.','warn');scheduleAutoSave();},
        onNpcCaught:id=>{NPC_WORLD.caught(S,id,addLog);markActionDirty();scheduleAutoSave();},
        onPanic:id=>{NPC_WORLD.panic(S,id,addLog);markActionDirty();}
      });
      checkEncounter();
      if(!S.paused&&S.playerRoom==='FIELD')updateFriendChase(m,dt);
      if(!S.paused)checkNPCApproach();
    }
  }else{ TD.keys = {}; TD.touch = {x:0,y:0}; TD.touchSprint=false; TD.moving = false; TD.sprinting=false; }
  // Refresh after actor updates, including arrivals, departures and captures.
  TD.npcMetas = getRoomNPCs(S.playerRoom); TD.npcMeta = TD.npcMetas[0] || null;
  if(S.firstSight==='running'&&!S.tiuChase?.active)finishFirstSight(false);
  const chasing=!!S.tiuChase?.active;
  if(TD.chasing!==chasing){
    TD.chasing=chasing;
    refreshNightBrief();
  }
  syncTiuChaseFx();
  S.tdX = Math.round(TD.x*100)/100; S.tdY = Math.round(TD.y*100)/100; S.tdRoom = S.playerRoom;
  tdResize();
  TD.danger=window.RoomAtmosphere?.danger(S,TD.x,TD.y)||0;
  if(tdCanControl()){
    TD.sceneTime=(TD.sceneTime||0)+dt;
    if(TD.danger>0&&!document.hidden){
      TD.beatPhase=(TD.beatPhase||0)+dt*(.92+TD.danger*1.28+(S.tiuChase?.active ? .18:0));
      if(TD.beatPhase>=1){
        TD.beatPhase-=1;
        window.CombatAudio?.play({type:'heartbeat',danger:TD.danger,chase:!!S.tiuChase?.active});
      }
    }else TD.beatPhase=0;
  }
  const drawKey=JSON.stringify([TD.room,TD.skin,TD.x,TD.y,TD.W,TD.H,TD.dpr,TD.testColors,TD.debug,TD.viewZoom,reducedMotion(),SETTINGS.flash,S.mod]);
  const changed=TD.drawDirty||TD.drawKey!==drawKey||TD.drawState!==S;
  const still=!tdCanControl();
  const interval=document.body.classList.contains('touch-ui')?1000/30:1000/60;
  const urgent=TD.drawDirty||TD.drawState!==S||TD.drawRoom!==TD.room,elapsed=ts-(TD.lastDraw||0);
  if((!still||changed)&&(urgent||elapsed>=interval-.5)){
    tdDraw(m,reducedMotion()?0:(TD.sceneTime||0)*1000);
    TD.lastDraw=urgent?ts:(TD.lastDraw||ts)+interval*Math.max(1,Math.floor((elapsed+.5)/interval));
    TD.drawDirty=false;TD.drawKey=drawKey;TD.drawState=S;TD.drawRoom=TD.room;RENDER_METRICS.canvasPaints++;
  }
}
document.addEventListener('keydown', (e)=>{
  if(isTypingTarget(e.target)) return;
  if(e.key==='F3'){ e.preventDefault(); TD.debug = !TD.debug; return; }
  if(e.key==='F4'){ e.preventDefault(); TD.testColors = !TD.testColors; return; }
  if(e.ctrlKey || e.metaKey || e.altKey) return;
  const k = /^Key[WASDE]$/.test(e.code||'') ? e.code.slice(3).toLowerCase() : (e.key||'').toLowerCase();
  if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(k)){
    if(tdCanControl()){ e.preventDefault(); if(k!=='shift')TD.keys.shift=e.shiftKey; TD.keys[k] = true; }
  } else if(k==='e' && !e.repeat){
    if(tdCanControl()){ e.preventDefault(); tdInteract(); }
  }
});
document.addEventListener('keyup', (e)=>{ delete TD.keys[(e.key||'').toLowerCase()]; const code=e.code||''; if(/^Key[WASD]$/.test(code)) delete TD.keys[code.slice(3).toLowerCase()]; });
window.addEventListener('blur', ()=>{ TD.keys = {}; });
window.addEventListener("resize",()=>{TD.needsResize=true;TD.drawDirty=true;});
window.addEventListener("room-visual-ready",()=>{TD.drawDirty=true;});

/* ============== LOADING KHI ĐỔI PHÒNG ==============
   Phủ ảnh của phòng SẮP ĐẾN lên toàn màn hình, tới lúc đã kín mới chuyển phòng, rồi mờ dần.
   SFX tiếng bước chân: điền đường dẫn vào TD_TRAVEL_SFX (vd 'assets/audio/footsteps.mp3'), để '' = chưa có. */
const TD_TRAVEL_SFX = '';
const TD_TRAVEL_SWAP_MS = 650;  // thời điểm thực sự đổi phòng (màn đã kín)
const TD_TRAVEL_TOTAL_MS = 1350; // tổng thời gian loading
const TRAVEL = { busy:false, el:null, sfx:null };

function ensureTravelDom(){
  if(TRAVEL.el) return TRAVEL.el;
  const st = document.createElement('style');
  st.textContent = `
  #travelLoading{position:fixed;inset:0;z-index:70;background:#030304;opacity:0;pointer-events:none;transition:opacity .28s ease;display:flex;align-items:center;justify-content:center;overflow:hidden}
  #travelLoading.on{opacity:1;pointer-events:auto}
  #travelLoading .tlBg{position:absolute;inset:0;background-size:cover;background-position:center;filter:brightness(1.14) saturate(.92)}
  #travelLoading.on .tlBg{animation:tlDrift ${TD_TRAVEL_TOTAL_MS}ms linear forwards}
  #travelLoading::after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse,transparent 52%,#04061259)}
  #travelLoading .tlBox{position:relative;z-index:1;text-align:center;font-family:var(--font-disp,'Roboto Condensed',sans-serif);width:100%;padding:56px 12px;background:radial-gradient(ellipse closest-side,#05070bed,transparent);text-shadow:0 2px 6px #000}
  #travelLoading .tlSmall{font-size:12px;font-weight:700;letter-spacing:5px;color:#f3eee5;margin-bottom:6px}
  #travelLoading .tlName{font-size:clamp(24px,7vw,42px);font-weight:700;letter-spacing:4px;color:#ffcf7e}
  #travelLoading .tlBar{width:220px;height:3px;margin:16px auto 0;background:#ffffff47;overflow:hidden}
  #travelLoading .tlBar i{display:block;height:100%;width:0;background:#ffcf7e}
  #travelLoading.on .tlBar i{animation:tlFill ${TD_TRAVEL_TOTAL_MS}ms linear forwards}
  @keyframes tlFill{to{width:100%}}
  @keyframes tlDrift{from{transform:scale(1)}to{transform:scale(1.045) translateX(-1%)}}`;
  document.head.appendChild(st);
  const el = document.createElement('div');
  el.id = 'travelLoading';
  el.innerHTML = '<div class="tlBg"></div><div class="tlBox"><div class="tlSmall">ĐANG ĐI TỚI</div><div class="tlName"></div><div class="tlBar"><i></i></div></div>';
  document.body.appendChild(el);
  TRAVEL.el = el;
  return el;
}
function travelImageFor(dest){
  const m = window.TD_MAPS && window.TD_MAPS[dest];
  return (m && m.image) || ROOM_IMAGES[dest] || '';
}
function playTravelSfx(){
  if(!TD_TRAVEL_SFX) return;
  try{
    const a = new Audio(TD_TRAVEL_SFX);
    a.loop = true;
    a.volume = (window.UIT_SOUND_MUTED ? 0 : 1) * ((typeof SETTINGS!=='undefined' && SETTINGS.masterVolume!=null ? SETTINGS.masterVolume : 100) / 100);
    a.play().catch(()=>{});
    TRAVEL.sfx = a;
  }catch(e){}
}
function stopTravelSfx(){
  if(TRAVEL.sfx){ try{ TRAVEL.sfx.pause(); }catch(e){} TRAVEL.sfx = null; }
}
function endTravel(){
  TRAVEL.busy = false;
  stopTravelSfx();
  if(TRAVEL.el) TRAVEL.el.classList.remove('on');
}
function startTravel(dest){
  const el = ensureTravelDom();
  const s0 = S;
  TRAVEL.busy = true;
  if(TD && TD.keys) TD.keys = {};
  const img = travelImageFor(dest);
  const bg = el.querySelector('.tlBg');
  bg.style.backgroundImage = img ? `url('${img}')` : (ROOM_FALLBACK_GRADIENT[dest] || 'none');
  el.querySelector('.tlName').textContent = ROOM_DEF[dest].name;
  // khởi động lại animation thanh tiến trình mỗi lần
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  playTravelSfx();

  const doSwap = ()=>{
    if(S!==s0 || !S.running){ endTravel(); return; }
    if(S.paused){ setTimeout(doSwap, 200); return; }      
    if(isBlockingOverlayOpen()){ endTravel(); return; }   
    movePlayerNow(dest);
    const rest = Math.max(0, TD_TRAVEL_TOTAL_MS - TD_TRAVEL_SWAP_MS);
    const t0 = performance.now();
    (function wait(){
      if(S!==s0 || !S.running || isBlockingOverlayOpen()){ endTravel(); return; } 
      if(performance.now()-t0 >= rest) endTravel(); else setTimeout(wait, 80);
    })();
  };
  setTimeout(doSwap, TD_TRAVEL_SWAP_MS);
}

/* ============== LƯU GAME KHI RỜI TRANG ============== */
window.addEventListener('beforeunload', ()=>{ persistSave(); });

/* API dùng chung cho các module UI được nạp sau script.js (tutorial.js, kbnav.js).
   Game chạy trong IIFE nên các hàm này không tự trở thành window.*. */
window.showModal = showModal;
window.closeModal = closeModal;
window.isBattleActive = isBattleActive;
Object.defineProperty(window, 'S', { configurable: true, get: ()=>S });
const Journey = createJourney({$,saveStorage,escapeTutorialHtml,ENDINGS,NPC_WORLD,showModal,closeModal,startNewGame,
  wanderingNPCs,pick,rand,openQuestLog,clamp,story:()=>STORY,rememberStory,refreshAll,addLog,persistSave,
  isPieceScav,dealUnclaimedPieces,endNight});
$('archiveBtn').onclick = Journey.archive;
window.TiuGame = {
  renderStats:()=>({...RENDER_METRICS}),
  toggleRoomZoom:()=>{TD.viewZoom=(TD.viewZoom||1)===1?1.6:1;TD.drawDirty=true;return TD.viewZoom;},
  nextDialogue:()=>VN_ACTIVE && VN_ACTIVE.next(),
  touchState:()=>({active:window.TiuGame.canExplore(),canMove:tdCanControl(),sprint:!!TD.touchSprint,zoom:TD.viewZoom||1,stamina:S?.stamina||0,interaction:TD.near&&TD.near.act?TD.near.label:''}),
  touchSprint:on=>{TD.touchSprint=tdCanControl()&&!!on;},
  touchMove:(x,y)=>{TD.touch=tdCanControl()?{x:clamp(Number(x)||0,-1,1),y:clamp(Number(y)||0,-1,1)}:{x:0,y:0};},
  interact:tdInteract,
  openMap:openMapModal,
  pause:openPauseMenu,
  canExplore:()=>!!(S && S.running && !S.paused && !isBlockingOverlayOpen() && !isPauseMenuOpen() && !TRAVEL.busy),
  roomNPCs:()=>S ? getRoomNPCs(S.playerRoom) : []
};
function suspendExploration(){
  TD.keys = {};
  if(S) S.lastTick = performance.now();
  persistSave();
  if(window.TiuGame.canExplore()) openPauseMenu();
}
window.addEventListener('blur',suspendExploration);
document.addEventListener('visibilitychange',()=>{ if(document.hidden) suspendExploration(); });
window.addEventListener('pagehide',()=>{persistSave();});
setInterval(()=>{ if(canSaveCampaign() && !S.paused) persistSave(); },15000);

buildMap();
rafId = requestAnimationFrame(tick);
showTitle();
})();
