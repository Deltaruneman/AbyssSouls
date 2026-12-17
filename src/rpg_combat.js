/* =========================================================================
   rpg_combat.js — MODULE 2: COMBAT ENGINE (turn-based, không phụ thuộc DOM)
   Nạp SAU rpg_core.js, TRƯỚC script.js.  Xuất ra window.RPGCombat.

   LUỒNG MỘT TRẬN (UI chỉ cần gọi theo thứ tự này):
     const B = RPGCombat.create({ allies:[playerFighter, ...partyAllies], enemies:[npcFighter] });
     while(!B.over){
       const info = RPGCombat.beginRound(B);            // {round, pending:[uid...]}
       for(const uid of info.pending){
         const u = RPGCombat.unit(B, uid);
         const menu = RPGCombat.options(B, u);           // dựng menu Tấn công/Phòng thủ/Skill/Ult/Item
         // ... người chơi chọn; nếu là skill/ult thì chạy QTE lấy quality 0..1
         RPGCombat.submit(B, uid, {type:'skill', id:'guard', target:enemyUid, quality:0.9});
       }
       const gen = RPGCombat.roundGen(B);                // generator: mỗi lần .next() ra 1 sự kiện để UI diễn hoạt
       // sự kiện {type:'dodgeRequest'} chỉ xuất hiện khi create({dodge:true}) -> UI chạy né đạn rồi gen.next(heSo 0..1)
     }
     const summary = RPGCombat.settle(B);                // cướp ĐRL, EXP, loot, ghi vào RPG state

   Muốn chạy nhanh không hoạt ảnh:  RPGCombat.runRound(B)  /  RPGCombat.autoBattle(B)

   QUY ƯỚC QUAN TRỌNG
   - HP vào trận = HP hiện tại của nhân vật (được giữ lại sau mỗi trận, tối thiểu 1); Nộ luôn bắt đầu từ 0.
     Sau trận settle() ghi HP về nhân vật (người thua còn 1 HP). Hồi máu ngoài trận: RPG.regen/healPct/healAll.
   - "N turn" của buff/debuff/status = tồn tại qua N lượt hành động CỦA CHỦ THỂ sau lượt áp dụng.
   - Hồi chiêu N = phải chờ N lượt của chính mình rồi mới dùng lại.
   - quality (QTE) < 0.4: skill thất bại (mất lượt, vẫn tính hồi chiêu). Ngược lại hiệu lực 70%–100%.
   ========================================================================= */
(function (global) {
  "use strict";
  const RPG = (typeof require !== "undefined" && !global.RPG) ? require("./rpg_core.js") : global.RPG;

  const CC = {
    DMG_SCALE: 0.9,        // nhân sát thương toàn cục (chỉnh để trận dài/ngắn hơn)
    DEF_FACTOR: 0.8,       // sát thương = ATK*power - DEF*0.8
    MIN_DMG_PCT: 0.2,      // sàn: ít nhất 20% (ATK*power)
    VARIANCE: [0.9, 1.1],
    DEFEND_MULT: 0.5,
    DEFEND_ULT_MULT: 0.3,      // Phòng thủ ĐÚNG LÚC (địch tung Ultimate): chỉ nhận 30% sát thương
    DEFEND_RAGE: 10,           // Phòng thủ bị đánh: +10 Nộ (1 lần / lượt) — "gồng" tích Nộ
    DEFEND_ULT_RAGE: 25,       // đỡ đúng Ultimate: +25 Nộ thay vì +10
    FREEZE_MULT: 1.5,
    QTE_FAIL_BELOW: 0.4,
    SUMMON_HP: { sword: 0.6, guard: 0.85 },
    SWORD_ATK_PCT: 0.7, SWORDSMAN_ATK_PCT: 1.2,   // sức đánh của Ma Kiếm / Ma Kiếm Sĩ (theo ATK chủ)
    SUMMON_DEF_PCT: 0.5,
    POISON_TURNS: 3, POISON_MAX_ULT: 6,
    SWORDSMAN_RAGE_ATTACK: 15, SWORDSMAN_ULT_POWER: 2.0,
    MAX_ROUNDS: 40,
  };

  let rng = Math.random;
  const rand = (a, b) => a + rng() * (b - a);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /* ----------------------------- TẠO TRẬN ----------------------------- */
  /* opts: allies[], enemies[] (RPG fighters; allies[0] là người chơi),
           controlAllies (đồng đội do người chơi điều khiển, mặc định false = AI),
           autoPlayer (người chơi cũng do AI — dùng cho mô phỏng/test),
           dodge (QTE phòng thủ mọi đòn địch ra lên người chơi — dành cho boss cuối),
           [Mảnh La Peace — sức mạnh đặc biệt cho BẤT KỲ nhân vật nào giữ mảnh (f.pieces):
              spellBreaker : người chơi có QTE parry CHỈ cho Ultimate của địch
              manaTransfer : sau khi tung Ultimate được hồi lại 50% Nộ
              dieTwice     : hồi sinh 50% HP sau khi chết lần đầu trong trận],
           loseOnPlayerDeath (mặc định true), maxRounds, rng */
  function create(opts) {
    rng = opts.rng || Math.random;
    const B = {
      opts: Object.assign({ controlAllies: false, autoPlayer: false, dodge: false,
                            loseOnPlayerDeath: true, maxRounds: CC.MAX_ROUNDS }, opts),
      units: [], round: 0, log: [], buf: [], over: false, winner: null,
      nextUid: 1, settled: false, playerUnit: null
    };
    B.dodge = !!B.opts.dodge;
    B.known = Object.assign({}, B.opts.known || {});   // id địch mà người chơi đã biết hệ (thuộc tính)
    opts.allies.forEach(function (f, i) {
      const u = makeUnit(B, f, "A");
      u.controller = B.opts.autoPlayer ? "ai" : (f.isPlayer || B.opts.controlAllies) ? "player" : "ai";
      if (f.isPlayer && !B.playerUnit) B.playerUnit = u;
    });
    if (!B.playerUnit) B.playerUnit = B.units.find(function (u) { return u.side === "A"; });
    // SPELL BREAKER: người chơi đang giữ Mảnh La Peace loại Spell Breaker -> được QTE parry Ultimate của kẻ địch
    B.spellBreaker = !!(B.playerUnit && B.playerUnit.f && RPG.hasPiece(B.playerUnit.f, "spellBreaker"));
    opts.enemies.forEach(function (f) { makeUnit(B, f, "E").controller = "ai"; });
    // Một cổng duy nhất cho mọi thay đổi: boss bí mật và toàn bộ đêm cuối giữ luật cũ.
    B.distinct = opts.distinctCombat !== false && !opts.final && !opts.escapedOne &&
      !(opts.chapter === 2 && opts.night === 2) && !opts.enemies.some(f => f.escapedOne);
    B.dialogues = {}; B.promises = [];
    if(opts.betrayAlly){
      const target=B.units.find(u=>u.side==='E'&&!u.isSummon);
      if(target)target.hp=betrayalHP(target.hp);
    }else if(opts.playerSneak)applyPlayerSneak(B);
    return B;
  }
  function betrayalHP(hp){return Math.max(1,Math.floor(hp/2));}
  function applyPlayerSneak(B){
    for(const u of B.units.filter(u=>u.side==='E'&&!u.isSummon)){
      u.hp=Math.max(1,u.hp-Math.ceil(u.hp*.25));
      for(const stat of ['atk','def'])u.mods.push({stat,amount:-Math.round(u.base[stat]*.25),turns:2,fresh:false});
    }
  }

  function makeUnit(B, f, side) {
    const st = RPG.getStats(f);
    const u = {
      uid: "u" + (B.nextUid++), f: f, id: f.id, name: f.name, side: side, controller: "ai",
      isSummon: false, hp: clamp(f.hp > 0 ? f.hp : st.hp, 1, st.hp), maxHp: st.hp, rage: 0, sp: RPG.CFG.SP_START,   // HP được giữ lại từ trận trước
      base: { atk: st.atk, def: st.def, spd: st.spd },
      mods: [], st: {}, cds: {}, alive: true, spirit: null, defending: false, action: null,
      taunt: false, voidActive: false, revived: false   // revived: đã dùng Die Twice trong trận này
    };
    B.units.push(u);
    return u;
  }
  const unit = (B, uid) => B.units.find(function (u) { return u.uid === uid; });
  const binder = u => u?.f?.classId==='summoner' && !u.f.tiu;
  const familiar = (B,u) => B.units.find(s=>s.alive && s.isSummon && s.owner===u);
  const gainSeal = (u,n=1) => { u.seals=Math.min(3,(u.seals||0)+n); };

  /* ----------------------------- CHỈ SỐ ----------------------------- */
  function eff(u, stat) {
    if (u.isSummon && stat === "spd") return eff(u.owner, "spd");
    let v = u.base[stat];
    u.mods.forEach(function (m) { if (m.stat === stat) v += m.amount; });
    if (stat === "spd" && u.spirit) v *= 1.5;               // Tinh linh gió: +50% SPD
    return Math.max(0, Math.round(v));
  }
  function effAtk(u, basic) {
    if (u.isSummon) return Math.round(effAtk(u.owner) * u.atkPct * (u.dmgMult || 1));
    let a = eff(u, "atk");
    if (basic && u.spirit) a *= 1.25;                        // Tinh linh gió: +25% sức mạnh đánh thường
    return a;
  }

  /* ----------------------------- LOG / SỰ KIỆN ----------------------------- */
  function emit(B, msg, cls, extra) {
    const ev = Object.assign({ type: "log", msg: msg, cls: cls || "", round: B.round }, extra || {});
    B.log.push(ev); B.buf.push(ev);
    return ev;
  }
  function* flush(B) { while (B.buf.length) yield B.buf.shift(); }

  /* ----------------------------- SÁT THƯƠNG ----------------------------- */
  function calcDamage(src, dst, power, o) {
    o = o || {};
    const atk = o.bash ? effAtk(src.owner) : effAtk(src, o.basic);
    const raw = atk * power;
    const def = o.ignoreDef ? 0 : eff(dst, "def") * (o.voidPierce ? .7 : o.pierce ? .85 : 1);
    let d;
    d = Math.max(raw * CC.MIN_DMG_PCT, raw - def * CC.DEF_FACTOR);
    d *= (o.variance ?? rand(CC.VARIANCE[0], CC.VARIANCE[1])) * CC.DMG_SCALE;
    const owner = src.isSummon ? src.owner : src;
    if (owner.f && owner.f.darkDetermination) d *= RPG.CFG.DARK_DETERMINATION_MULT;
    return d;
  }

  function beforeShield(dst, amount, o) {
    if (amount <= 0) return 0;
    if (dst.st.freeze) amount *= CC.FREEZE_MULT;
    if (dst.defending && !o.dot) amount *= o.ult ? CC.DEFEND_ULT_MULT : CC.DEFEND_MULT;
    if (dst.st.protected && (o.basic||o.single) && !o.dot) return 0;
    if (dst.st.bastion) amount *= .5;
    if (dst.pact && dst.taunt) amount *= .8;
    if (dst.pact && dst.owner.defending) amount *= .8;
    return Math.max(1, Math.round(amount));
  }
  function hitAmount(dst, amount, o) {
    return Math.max(0,beforeShield(dst,amount,o)-(dst.barrier||0));
  }
  /* amount: sát thương đã tính; áp Đóng băng/Phòng thủ/Miễn nhiễm/Phản đòn; trả về sát thương thực nhận */
  function hit(B, src, dst, amount, o) {
    o = o || {};
    if (!dst.alive) return 0;
    if (amount <= 0) { emit(B, dst.name + " né được hoàn toàn đòn đánh!", "good"); return 0; }
    const incoming = beforeShield(dst,amount,o);
    if (dst.defending && !o.dot) {
      if (o.ult) o.tag = ((o.tag ? o.tag + " · " : "") + "🛡 ĐỠ ĐÚNG LÚC");
      if (!dst.braced && dst.f && !dst.isSummon) {
        dst.braced = true;
        dst.rage = clamp(dst.rage + (o.ult ? CC.DEFEND_ULT_RAGE : CC.DEFEND_RAGE), 0, RPG.CFG.RAGE_MAX);
      }
    }
    if (dst.st.immune) {
      emit(B, dst.name + " miễn nhiễm sát thương!", "good", { dst: dst.uid });
      if (dst.st.reflect && src && src.alive && !o.dot && !o.reflected) {
        if (o.basic) {   // Phản đòn chỉ phản được ĐÒN THƯỜNG
          const r = Math.max(1, Math.round(incoming * dst.st.reflect.pct));
          emit(B, "↩ PHẢN ĐÒN! " + dst.name + " phản lại " + r + " sát thương!", "atk", { src: dst.uid, dst: src.uid, amount: r });
          hit(B, dst, src, r, { reflected: true, trueDmg: true });
        } else emit(B, "Phản đòn vô hiệu trước skill/Ultimate — " + dst.name + " chỉ miễn nhiễm được đòn này.", "warn");
      }
      return 0;
    }
    const absorbed=Math.min(dst.barrier||0,incoming);
    if(absorbed)dst.barrier-=absorbed;
    const d=incoming-absorbed;
    const block=dst.pact && dst.kind==='guard' && src && !o.dot && !o.reflected;
    if(block)gainSeal(dst.owner);
    if(!d){
      emit(B,dst.name+(absorbed?' dùng khiên hấp thụ '+absorbed+' sát thương.':' được Giáp Hư Không bảo vệ.'),'def',{type:'parry',dst:dst.uid});
      return 0;
    }
    dst.hp = Math.max(0, dst.hp - d);
    if (!o.dot && dst.f) {                                   // nội tại Class (Đấu Sĩ: Ý chí thép)
      const ps = RPG.CLASSES[dst.f.classId].passive;
      if (ps && ps.rageOnHit) dst.rage = clamp(dst.rage + ps.rageOnHit, 0, RPG.CFG.RAGE_MAX);
    }
    emit(B, (src && !o.dot ? src.name + " gây " : dst.name + " nhận ") + d + " sát thương" +
            (o.dot ? " (" + (o.label || "hiệu ứng") + ")" : " lên " + dst.name) +
            (dst.st.freeze ? " (Đóng băng +50%)" : "") + (absorbed?' · Khiên −'+absorbed:'') + (o.tag ? " " + o.tag : "") + ".",
         "atk", { type: "damage", src: src && src.uid, dst: dst.uid, amount: d,
           skill: o.skill, element: o.element || null, dot: !!o.dot, ultimate: !!o.ult, critical: !!o.critical, weak: !!o.weak, resisted: !!o.resisted });
    const reflect=block && dst.owner.voidActive ? .4 : .25;
    if (dst.hp <= 0) kill(B, dst);
    if (!dst.alive && src?.pact && src.kind==='sword' && src.owner.alive) gainSeal(src.owner);
    if (block && src.alive) hit(B,dst,src,Math.round(d*reflect),{reflected:true,tag:'Phản sát thương',element:'void'});
    return d;
  }
  function kill(B, u) {
    if (!u.alive) return;
    // DIE TWICE: chết lần đầu trong trận -> hồi sinh với 50% HP, xóa hiệu ứng xấu (1 lần / trận)
    if (!u.isSummon && u.f && !u.revived && RPG.hasPiece(u.f, "dieTwice")) {
      u.revived = true;
      u.hp = Math.max(1, Math.round(u.maxHp * RPG.CFG.DIE_TWICE_HP_PCT));
      cleanse(u);
      emit(B, "♻ DIE TWICE! " + u.name + " hồi sinh với " + u.hp + " HP!", "good", { type: "revive", dst: u.uid, amount: u.hp });
      return;
    }
    u.alive = false; u.hp = 0;
    if(u.pact && u.owner.alive){
      const owner=u.owner;
      owner.seals=0;owner.voidActive=false;owner.mark=null;
      owner.rage=clamp(owner.rage+15,0,RPG.CFG.RAGE_MAX);
      emit(B,owner.name+' mất liên kết, xóa Ấn và nhận 15 Nộ.','warn');
    }
    emit(B, u.name + " gục ngã!", "danger", { type: "death", dst: u.uid });
    B.units.forEach(function (s) { if (s.isSummon && s.owner === u && s.alive) { s.alive = false; s.hp = 0; } });
  }
  const healAmount = (u, amount) => Math.max(0, Math.min(u.maxHp - u.hp, Math.round(amount)));
  function heal(B, u, amount, skill) {
    const h = healAmount(u, amount);
    u.hp += h;
    emit(B, u.name + " hồi " + h + " HP.", "good", { type: "heal", dst: u.uid, amount: h, skill });
    return h;
  }

  /* ----------------------------- BUFF / TRẠNG THÁI ----------------------------- */
  function addMod(u, stat, amount, turns) { u.mods.push({ stat: stat, amount: amount, turns: turns, fresh: true }); }
  function setSt(u, key, data) { u.st[key] = Object.assign({ fresh: true }, data); }
  const NEG = ["burn", "poison", "freeze", "paralyze", "stun"];
  function cleanse(u, only) {
    (only || NEG).forEach(function (k) { delete u.st[k]; });
    if (!only) u.mods = u.mods.filter(function (m) { return m.amount >= 0; });
  }
  function tickTimed(o) { if (o.fresh) { o.fresh = false; return false; } o.turns--; return o.turns <= 0; }

  /* ----------------------------- MỤC TIÊU ----------------------------- */
  const enemiesOf = (B, u) => B.units.filter(function (x) { return x.alive && x.side !== u.side; });
  const alliesOf  = (B, u) => B.units.filter(function (x) { return x.alive && x.side === u.side; });
  /* Đơn mục tiêu: bỏ Tàng hình; nếu có Taunt thì chỉ được chọn Taunt. AoE: đánh tất cả (kể cả Tàng hình). */
  function legalTargets(B, u, aoe) {
    const en = enemiesOf(B, u);
    if (aoe) return en;
    let pool = en.filter(function (x) { return !x.st.stealth; });
    const t = pool.filter(function (x) { return x.taunt; });
    if (t.length) pool = t;
    return pool.length ? pool : en;
  }
  function pickTargets(B, u, kind, targetUid) {
    if (kind === "self" || kind === "summon" || kind === "none") return [u];
    if (kind === "aoe" || kind === "allEnemies") return enemiesOf(B, u);
    const legal = legalTargets(B, u, false);
    const chosen = legal.find(function (x) { return x.uid === targetUid; });
    if (chosen) return [chosen];
    legal.sort(function (a, b) { return a.hp - b.hp; });
    return legal.length ? [legal[0]] : [];
  }

  /* ----------------------------- TRIỆU HỒI ----------------------------- */
  function findSummon(B, owner, kind) {
    return B.units.find(function (s) { return s.isSummon && s.alive && s.owner === owner && s.kind === kind; });
  }
  function spawnSummon(B, owner, kind, spec) {
    const s = {
      uid: "u" + (B.nextUid++), f: null, id: kind, name: spec.name, side: owner.side, controller: "ai",
      isSummon: true, owner: owner, kind: kind, hp: spec.hp, maxHp: spec.hp, rage: 0, sp: 0,
      base: { atk: 0, def: Math.round(owner.base.def * CC.SUMMON_DEF_PCT), spd: 0 },
      mods: [], st: {}, cds: {}, alive: true, spirit: null, defending: false, action: null,
      taunt: !!spec.taunt, atkPct: spec.atkPct, dmgMult: 1, hasRage: false
    };
    B.units.push(s);
    return s;
  }
  function applyVoid(B, s) {
    if (s.kind === "sword")    { s.dmgMult = 1.75; s.name = "Hỗn Mang Kiếm"; }
    if (s.kind === "guard")    { const mh = Math.round(s.maxHp * 1.5); s.hp += mh - s.maxHp; s.maxHp = mh; s.name = "Giáp Hư Không"; }
    if (s.kind === "swordsman"){ s.hasRage = true; s.name = "Hỗn Mang Kiếm Sĩ"; }
  }
  function doSummon(B, u, kind) {
    const mh = u.maxHp;
    if (kind === "windSpirit") {
      if (u.spirit) { return "explode"; }
      u.spirit = { age: 0 };
      emit(B, u.name + " triệu hồi Tinh linh gió! (+25% sức mạnh đánh thường, +50% SPD)", "skill", { type: "summon", src: u.uid });
      return "ok";
    }
    if (kind === "sword") {
      const old = findSummon(B, u, "sword");
      if (old) { old.hp = old.maxHp; emit(B, "Ma Kiếm được làm mới sức mạnh.", "skill"); return; }
      if (findSummon(B, u, "swordsman")) { emit(B, "Ma Kiếm Sĩ đã ở trên sân — không cần thêm Ma Kiếm.", ""); return; }
      const s = spawnSummon(B, u, "sword", { name: "Ma Kiếm", hp: Math.round(mh * CC.SUMMON_HP.sword), atkPct: CC.SWORD_ATK_PCT });
      if (u.voidActive) applyVoid(B, s);
      emit(B, u.name + " triệu hồi " + s.name + "!", "skill", { type: "summon", src: u.uid, uid: s.uid });
    } else if (kind === "guard") {
      if (findSummon(B, u, "swordsman")) { emit(B, "Ma Kiếm Sĩ đã ở trên sân.", ""); return; }
      const og = findSummon(B, u, "guard");
      if (og) { og.hp = og.maxHp; emit(B, "Hộ Vệ được làm mới sức mạnh.", "skill"); return; }
      const sw = findSummon(B, u, "sword");
      const ghp = Math.round(mh * CC.SUMMON_HP.guard);
      if (sw) {                                           // HỢP THỂ
        const hp = sw.hp + ghp;
        sw.alive = false; sw.hp = 0;
        const s = spawnSummon(B, u, "swordsman", { name: "Ma Kiếm Sĩ", hp: hp, atkPct: CC.SWORDSMAN_ATK_PCT, taunt: true });
        if (u.voidActive) applyVoid(B, s);
        emit(B, "Ma Kiếm và Hộ Vệ hợp thể thành " + s.name + "!", "skill", { type: "summon", src: u.uid, uid: s.uid });
      } else {
        const s = spawnSummon(B, u, "guard", { name: "Hộ Vệ", hp: ghp, atkPct: 0, taunt: true });
        if (u.voidActive) applyVoid(B, s);
        emit(B, u.name + " triệu hồi " + s.name + " (Taunt)!", "skill", { type: "summon", src: u.uid, uid: s.uid });
      }
    }
  }

  // A pact keeps its uid, HP ratio and statuses across transformations.
  const forms={
    sword:{name:'Ma Kiếm',voidName:'Hỗn Mang Kiếm',hp:.55,atk:.75},
    guard:{name:'Hộ Vệ',voidName:'Giáp Hư Không',hp:.9,atk:0},
    swordsman:{name:'Ma Kiếm Sĩ',voidName:'Hỗn Mang Kiếm Sĩ',hp:1,atk:1.2}
  };
  function formStats(u,kind,origin,awakened,ratio){
    const f=forms[kind],maxHp=Math.round(u.maxHp*f.hp);
    return {id:kind,kind,pact:true,name:awakened?f.voidName:f.name,
      maxHp,hp:clamp(Math.round(maxHp*ratio),1,maxHp),atkPct:f.atk,dmgMult:1,
      taunt:kind==='guard'||origin==='guard',origin,hasRage:kind==='swordsman'&&awakened};
  }
  function changeForm(B,u,kind,origin=null,ratio,permanent=false){
    let s=familiar(B,u);
    const spec=formStats(u,kind,origin,u.voidActive,ratio??(s?s.hp/s.maxHp:1));
    if(!s)s=spawnSummon(B,u,kind,spec);
    Object.assign(s,spec,{fusionTurns:kind==='swordsman'&&!permanent?3:0});
    emit(B,u.name+' gọi '+s.name+'!','skill',{type:'summon',src:u.uid,uid:s.uid,kind,origin});
    return s;
  }
  // Menu, AI, preview and resolution all derive the same effect from the live form.
  function pactPlan(B,u,def,choice){
    const s=familiar(B,u),kind=s?.kind,requested=def.effects[0].kind;
    const plan={...def};
    if(def.id==='voidSummon'){
      const form=kind||(choice==='swordsman'?'sword':choice);
      plan.form=form;
      if(!form)return {...plan,choose:true};
      if(form==='sword')return {...plan,name:'Hỗn Mang Kiếm',target:'single',power:3,voidPierce:true,
        desc:'7 kiếm cùng đánh một mục tiêu, tổng 300% Công chủ, xuyên 30% Thủ. Kiếm đánh thường 2 nhát, mỗi nhát 65% Công kiếm.'};
      if(form==='guard')return {...plan,name:'Giáp Hư Không',shield:.3,
        desc:'Hồi 50% HP tối đa cho Hộ Vệ, tạo khiên 30% HP tối đa cho mỗi đồng minh. Chủ miễn sát thương đơn 2 lượt, Giáp phản 40%.'};
      return {...plan,name:'Hỗn Mang Kiếm Sĩ',target:'aoe',power:2.5,
        desc:'Chém toàn bộ địch với 250% Công chủ. Duy trì hợp thể đến khi bị hạ. Đủ 100 Nộ tự động chém toàn địch với 150% Công Kiếm Sĩ.'};
    }
    if(def.id==='legion'){
      if(!s)return {...plan,form:'sword',desc:'Gọi Ma Kiếm đầy máu và nhận 2 Ấn Khế Ước.'};
      if(kind==='sword')return {...plan,randomHits:5,power:.45,desc:'5 kiếm chọn ngẫu nhiên mục tiêu hợp lệ, mỗi nhát gây 45% Công chủ.'};
      if(kind==='guard')return {...plan,shield:.35,desc:'Mỗi đồng minh nhận khiên bằng 35% HP tối đa của họ. Khiên mới không cộng dồn.'};
      return {...plan,target:'aoe',power:1.5,desc:'Chém toàn địch với 150% Công chủ. Hợp thể có thời hạn được thêm 1 lượt.'};
    }
    if(kind==='swordsman')return {...plan,blocked:'Đang hợp thể'};
    if(requested==='swordsman'){
      return {...plan,form:requested,blocked:!s?'Cần thực thể':(u.seals||0)<2?'Cần 2 Ấn':''};
    }
    if(kind!==requested)return {...plan,form:requested};
    if(kind==='sword')return {...plan,name:'Truy Sát',target:'single',power:1.3,fromSword:true,desc:'Ma Kiếm lập tức đánh một mục tiêu với 130% Công của kiếm.'};
    return {...plan,name:'Thiết Bích',bastion:true,desc:'Chủ nhân và Hộ Vệ giảm 50% sát thương trong 1 lượt.'};
  }
  function liveSkill(B,u,def,choice){
    return def?.effects?.[0]?.type==='pact'?pactPlan(B,u,def,choice):def;
  }
  function* executePact(B,u,plan,a,ctx,scale){
    let s=familiar(B,u);
    const fresh=!s;
    if(ctx.ult)u.voidActive=true;
    if(plan.form){
      const origin=plan.form==='swordsman'?(s.origin||s.kind):null;
      if(plan.id==='fusion')u.seals-=2;
      if(plan.id==='legion')gainSeal(u,2);
      s=changeForm(B,u,plan.form,origin,ctx.ult&&fresh ? .7 : undefined,ctx.ult);
      yield* flush(B);
    }
    if(plan.bastion)for(const ally of [u,s])setSt(ally,'bastion',{turns:1});
    if(plan.shield){
      if(ctx.ult){
        if(!fresh)heal(B,s,s.maxHp*.5*scale);
        setSt(u,'protected',{turns:2});
      }
      for(const ally of alliesOf(B,u)){
        ally.barrier=Math.max(ally.barrier||0,Math.round(ally.maxHp*plan.shield*scale));
      }
      emit(B,'Toàn đội nhận khiên Hư Không.','def',{type:'barrier',src:u.uid});
    }
    if(plan.id==='legion'&&s.fusionTurns)s.fusionTurns++;
    yield* flush(B);
    if(!plan.power)return;
    ctx.element='void';
    if(plan.randomHits){
      ctx.single=true;
      for(let i=0;i<plan.randomHits&&u.alive;i++){
        const pool=legalTargets(B,u,false);
        if(!pool.length)break;
        const t=pool[Math.floor(rng()*pool.length)];
        yield* dmgGen(B,u,t,plan.power*scale,{},ctx);
      }
      return;
    }
    // The seven blades resolve as one strike so armor and the defense QTE apply once.
    const src=plan.fromSword?s:u;
    for(const t of pickTargets(B,u,plan.target,a.target)){
      if(!src.alive)break;
      yield* dmgGen(B,src,t,plan.power*scale*ultAmp(u,ctx),{voidPierce:plan.voidPierce},ctx);
    }
  }

  /* ----------------------------- HIỆU ỨNG (generator) ----------------------------- */
  function* dmgGen(B, src, dst, power, o, ctx) {
    let mult = 1;
    // QTE phòng thủ: trận cuối (mọi đòn) hoặc có Spell Breaker (CHỈ Ultimate của địch)
    const needQte = (B.dodge || (B.spellBreaker && ctx.ult)) && src.side === "E" && dst.f && dst.f.isPlayer;
    if (needQte) {
      if (ctx.dodge == null) {
        const r = yield { type: "dodgeRequest", src: src.uid, dst: dst.uid, power: power, ult: !!ctx.ult, skill: ctx.skillName || "" };
        ctx.dodge = (typeof r === "number") ? clamp(r, 0, 1) : 1;
      }
      mult = ctx.dodge;
      if (mult === 0 && ctx.ult) {
        emit(B, "✦ SPELL BREAKER! " + dst.name + " phá giải hoàn toàn Ultimate \"" + ctx.skillName + "\" của " + src.name + "!", "good", { type: "parry", dst: dst.uid });
        yield* flush(B);
        return;
      }
    }
    const el = ctx.element || null;
    const adjusted = modifyDamage(B, src, dst, calcDamage(src, dst, power, o) * mult, el);
    const { tags, isWeak, resisted, critChance } = adjusted;
    let dmg = adjusted.dmg;
    if ((isWeak || resisted) && dst.f && src.side === "A") B.known[dst.f.id] = true;
    const critical = mult > 0 && rng() < critChance;
    if (critical) { dmg *= RPG.CFG.CRIT_MULT; tags.push("✨ CHÍ MẠNG"); }
    if (isWeak && src.f && !src.isSummon) src.rage = clamp(src.rage + RPG.CFG.WEAK_RAGE, 0, RPG.CFG.RAGE_MAX);
    const dealt=hit(B, src, dst, dmg, Object.assign({}, o, {
      single: o.basic || ctx.single,
      tag: tags.join(" · "), skill: ctx.skill, ult: !!ctx.ult, element: el, critical, weak: isWeak, resisted
    }));
    yield* flush(B);
    return dealt;
  }

  function modifyDamage(B, src, dst, dmg, el) {
    const tags = [];
    if (B.distinct && B.round === 1 && dst.f?.classId === 'mage' && !dst.f.mob) {
      dmg *= .7;
      tags.push('Màn chắn −30%');
    }
    if(src.pact){
      dmg*=1+.1*(src.owner.seals||0);
      if(src.kind==='sword' && dst.hp<dst.maxHp*.35)dmg*=1.3;
    } else if (B.distinct && src.kind === 'sword' && B.round <= 3) {
      dmg *= .65;
      tags.push('Ma Kiếm đang thức tỉnh');
    }
    // ----- Hệ thuộc tính (yếu điểm / kháng) & chí mạng theo SPD -----
    const aff = RPG.affinityOf(dst.f && !dst.isSummon ? dst.f : null);
    let isWeak = false;
    if (el && aff.weak === el)        { isWeak = true; dmg *= RPG.CFG.WEAK_MULT; tags.push("💥 YẾU ĐIỂM " + RPG.ELEMENTS[el].icon); }
    else if (el && aff.resist === el) { dmg *= RPG.CFG.RESIST_MULT; tags.push("🛡 KHÁNG " + RPG.ELEMENTS[el].icon); }
    const bonusCrit = src.isSummon ? (src.origin==='sword' ? .25 : 0) : RPG.equipBonus(src.f, "crit");
    const critChance = Math.min(RPG.CFG.CRIT_CAP, RPG.CFG.CRIT_BASE + eff(src, "spd") * RPG.CFG.CRIT_PER_SPD + (isWeak ? RPG.CFG.CRIT_WEAK_BONUS : 0) + bonusCrit);
    return { dmg, tags, critChance, isWeak, resisted: !!(el && !isWeak && aff.resist === el) };
  }

  const parried = (ctx, t) => ctx.dodge === 0 && t.f && t.f.isPlayer;
  const dotAmount = (u,e,scale=1) => Math.max(1, Math.round(effAtk(u)*e.dotPower*scale*CC.DMG_SCALE));
  const poisonPower = (t,e) => e.powerPerStack * (t.st.poison ? t.st.poison.stacks : e.baseStacks || 0);
  function hpCost(B,u,e){
    const surrounded = B.distinct && enemiesOf(B,u).some(t=>t.isSummon);
    return Math.max(0, Math.min(u.hp-1, Math.round(u.hp*(surrounded ? .1 : e.pct))));
  }

  function* applyEffects(B, u, effects, targets, scale, ctx, defn) {
    for (const e of effects) {
      switch (e.type) {
        case "damage":
          for (const t of targets) if (t.alive) yield* dmgGen(B, u, t, e.power * scale * ultAmp(u, ctx), {}, ctx);
          break;
        case "trueDamage":
          for (const t of targets) if (t.alive) hit(B, u, t, e.amount, { trueDmg: true, single:ctx.single });
          break;
        case "buff":
          addMod(u, e.stat, e.amount, e.turns);
          emit(B, u.name + " +" + e.amount + " " + e.stat.toUpperCase() + " trong " + e.turns + " turn.", "skill", { type: "buff", dst: u.uid, stat: e.stat });
          break;
        case "debuff":
          for (const t of targets) if (t.alive && !parried(ctx, t)) { addMod(t, e.stat, -e.amount, e.turns); emit(B, t.name + " bị giảm " + e.amount + " " + e.stat.toUpperCase() + "!", "skill", { type: "debuff", dst: t.uid, stat: e.stat }); }
          break;
        case "immune": setSt(u, "immune", { turns: e.turns }); emit(B, u.name + " miễn nhiễm sát thương!", "skill", { type: "status", dst: u.uid, status: "immune" }); break;
        case "reflect": setSt(u, "reflect", { turns: e.turns, pct: e.pct }); emit(B, u.name + " sẵn sàng phản đòn!", "skill", { type: "status", dst: u.uid, status: "reflect" }); break;
        case "stealth": setSt(u, "stealth", { turns: e.turns }); emit(B, u.name + " tàng hình!", "skill", { type: "status", dst: u.uid, status: "stealth" }); break;
        case "cleanse": cleanse(u, e.only); emit(B, u.name + " được thanh tẩy hiệu ứng xấu.", "good", { type: "cleanse", dst: u.uid }); break;
        case "healPct": heal(B, u, u.maxHp * e.pct * scale); break;
        case "sp": gainSp(u, e.amount); emit(B, u.name + " +" + e.amount + " Thể Lực.", "skill"); break;
        case "rage": u.rage = clamp(u.rage + e.amount, 0, RPG.CFG.RAGE_MAX); emit(B, u.name + " +" + e.amount + " Nộ.", "skill"); break;
        case "selfCostCurHpPct": {
          const c = hpCost(B,u,e);
          u.hp -= c;
          emit(B, u.name + " hy sinh " + c + " HP để bộc phát!", "warn");
          break;
        }
        case "status":
          for (const t of targets) {
            if (!t.alive || parried(ctx, t) || rng() >= (e.chance == null ? 1 : e.chance)) continue;
            if (e.status === "burn") setSt(t, "burn", { turns: e.turns, dmg: dotAmount(u,e,scale) });
            else if (e.status === "freeze") setSt(t, "freeze", { turns: e.turns });
            else setSt(t, e.status, { turns: e.turns });           // paralyze / stun: tiêu hao khi bị bỏ lượt
            emit(B, t.name + " dính hiệu ứng " + ({ burn: "Cháy", freeze: "Đóng băng", paralyze: "Tê liệt", stun: "Choáng" }[e.status] || e.status) + "!", "skill", { type: "status", dst: t.uid, status: e.status });
          }
          break;
        case "poisonStack":
          for (const t of targets) if (t.alive) {
            const p = t.st.poison || { stacks: 0 };
            setSt(t, "poison", { stacks: Math.min(e.max, p.stacks + e.amount), turns: CC.POISON_TURNS,
                                  dmg: dotAmount(u,e) });
            emit(B, t.name + " nhiễm độc (" + t.st.poison.stacks + " stack)!", "skill", { type: "status", dst: t.uid, status: "poison", skill: ctx.skill });
          }
          break;
        case "poisonDamage":
          for (const t of targets) if (t.alive) {
            const power = poisonPower(t,e);
            if (power > 0) yield* dmgGen(B, u, t, power * scale, { ignoreDef: true }, ctx);
            else emit(B, t.name + " không có độc để kích nổ.", "");
          }
          break;
        case "doublePoisonStacks":
          for (const t of targets) if (t.alive && t.st.poison && !parried(ctx, t)) {
            t.st.poison.stacks = Math.min(CC.POISON_MAX_ULT, t.st.poison.stacks * 2);
            t.st.poison.turns = Math.max(t.st.poison.turns, CC.POISON_TURNS);
            emit(B, "Độc trên " + t.name + " nhân đôi → " + t.st.poison.stacks + " stack!", "skill");
          }
          break;
        case "execute":
          for (const t of targets) if (t.alive && !parried(ctx, t) && rng() < e.chance) { emit(B, u.name + " KẾT LIỄU " + t.name + " ngay lập tức!", "danger"); kill(B, t); }
          break;
        case "summon":
          if (e.summon === "windSpirit") {
            if (doSummon(B, u, "windSpirit") === "explode") {
              const age = Math.max(1, u.spirit.age);
              const rec = RPG.CLASSES.mage.skills.find(function (s) { return s.id === "windSpirit"; }).effects.find(function (x) { return x.type === "recastExplode"; });
              emit(B, "Tinh linh gió phát nổ sau " + age + " turn!", "skill");
              u.spirit = null;
              for (const t of enemiesOf(B, u)) yield* dmgGen(B, u, t, rec.powerPerTurn * age * scale, {}, ctx);
            }
          } else if (e.summon === "sword" || e.summon === "guard") doSummon(B, u, e.summon);
          break;
        case "healSummons":
          B.units.filter(function (s) { return s.isSummon && s.alive && s.owner === u; }).forEach(function (s) { heal(B, s, s.maxHp * e.pct * scale, ctx.skill); });
          break;
        case "upgradeSummon":
          u.voidActive = true;
          B.units.filter(function (s) { return s.isSummon && s.alive && s.owner === u; }).forEach(function (s) { applyVoid(B, s); });
          emit(B, "Sức mạnh Hư Không tràn vào các vật triệu hồi!", "skill");
          break;
        case "scout": {
          const t = targets[0];
          if (t && t.f) B.known[t.f.id] = true;   // máy ảnh: lộ hệ thuộc tính của địch
          if (t) emit(B, "📷 " + t.name + " — " + RPG.CLASSES[t.f.classId].name + " Lv" + t.f.level + ", HP " + t.hp + "/" + t.maxHp + ", Nộ " + t.rage + ", ĐRL " + t.f.drl +
            ((t.f.pieces && t.f.pieces.length) ? ", 💠 " + t.f.pieces.map(function (p) { return RPG.LAPEACE_PIECES[p].name; }).join("/") : "") + ".", "skill", { type: "scout", dst: t.uid });
          break;
        }
        case "recastExplode": case "fuse": case "placeTrap": break;     // đã xử lý ở nơi khác / chỉ dùng ngoài map
      }
      yield* flush(B);
    }
  }

  const ATTACK_STYLES = {
    fighter: { id:'heavy', name:'Trọng kích', cost:20, desc:'1,65 lần sức đánh, xuyên 15% Thủ của vật triệu hồi; ra đòn chậm hơn 20 tốc độ. Đánh thường sau Phòng thủ mạnh thêm 35%.' },
    assassin: { id:'flurry', name:'Liên kích', cost:20, desc:'Hai nhát, mỗi nhát 70% sức đánh. Đánh thường liên tiếp cùng mục tiêu tăng 12% mỗi lần, tối đa 36%.' },
    mage: { id:'detonate', name:'Kích nổ ấn', cost:15, desc:'Đánh thường đặt tối đa 3 ấn trên một mục tiêu. Kích nổ: 80% + 50% sức đánh mỗi ấn, rồi tiêu hết ấn.' },
    healer: { id:'siphon', name:'Hấp thu sinh lực', cost:15, desc:'85% sức đánh; hồi gấp đôi sát thương gây ra, tối đa 8% HP. Đánh thường để dành thể lực cho hồi phục.' },
    summoner: { id:'command', name:'Hiệp Kích', cost:15, desc:'Chủ đánh 75% Công, thực thể đánh thêm một nhát 50% Công của nó lên cùng mục tiêu.' }
  };
  function attackChoices(B, u) {
    if (!u || u.isSummon || (!B.distinct&&!binder(u))) return [];
    const def = ATTACK_STYLES[u.f.classId];
    if(!def)return [];
    const s=binder(u)&&familiar(B,u);
    if(s?.kind==='guard')return [{...def,name:'Phản Kích',desc:'Hộ Vệ đập khiên với 150% Công của chủ.',ready:u.sp>=def.cost}];
    return [{...def,ready:u.sp>=def.cost&&(!binder(u)||!!s)}];
  }
  function dialogue(B) {
    if (!B.distinct || B.over || Object.keys(B.dialogues).length >= 2) return null;
    const foe = B.units.find(u => u.side === 'E' && u.alive && !u.isSummon &&
      !B.dialogues[u.uid] && (B.round >= 2 || u.hp <= u.maxHp * 0.5));
    if (!foe) return null;
    const social = RPG.NPC_ROSTER.some(n => n.id === foe.id);
    const lines = {
      WIBU:'Đừng tưởng cậu đã hiểu mình chỉ sau vài câu nói.',
      LINH:'Cậu định dùng mọi thứ trong túi để thắng à?',
      TRONG:'Mình sẽ không chấp nhận một chiến thắng dễ dãi.',
      TOBY:'Cậu có thể chậm lại một chút không? Mình vẫn muốn đấu công bằng.'
    };
    const vows = {
      WIBU:'Thắng và Phòng thủ ít nhất 2 lần sau lời hứa; không dùng vật phẩm.',
      LINH:'Thắng sau ít nhất 2 lượt nữa; không dùng vật phẩm.',
      TRONG:'Thắng sau ít nhất 2 lượt nữa; không dùng Ultimate hoặc vật phẩm.',
      TOBY:'Thắng và Phòng thủ ít nhất 1 lần sau lời hứa; không dùng vật phẩm.'
    };
    const choices = [
      {id:'provoke', label:'Khiêu khích', desc:'Địch +20% Công, −15% Thủ trong 2 lượt hành động.'},
      {id:'read', label:'Chỉ ra sơ hở', desc:B.known[foe.id] ? 'Đã hiểu hệ đối thủ: giảm 15% Công trong 2 lượt.' : 'Chưa hiểu hệ đối thủ: đối thủ cảnh giác, +15% Công trong 2 lượt.'}
    ];
    if (social&&!B.opts.playerSneak&&!B.opts.betrayAlly) choices.push({id:'promise', label:'Cam kết đấu công bằng', desc:vows[foe.id] +
      (B.opts.challenge?' Địch +10% Công trong 3 lượt. Khiêu chiến không thưởng Tin tưởng; thắng trận: −1 Tin tưởng.':
      ' Địch +10% Công trong 3 lượt. Giữ lời: +1 Tin tưởng một lần; phá lời: −1. Thắng còn ≤35% HP, không bỏ QTE: thêm +1 một lần.')});
    choices.push({id:'silent', label:'Giữ im lặng', desc:'Giữ nguyên trạng thái, không đổi Tin tưởng.'});
    return {uid:foe.uid, name:foe.name, text:lines[foe.id] || 'Đối thủ khựng lại, chờ phản ứng của bạn.', choices};
  }
  function chooseDialogue(B, uid, choice) {
    const current = dialogue(B);
    if (!current || current.uid !== uid || !current.choices.some(c => c.id === choice)) return {ok:false};
    const foe = unit(B, uid); B.dialogues[uid] = choice;
    if (choice === 'provoke') {
      addMod(foe, 'atk', Math.max(1, Math.round(foe.base.atk * 0.2)), 2);
      addMod(foe, 'def', -Math.max(1, Math.round(foe.base.def * 0.15)), 2);
    } else if (choice === 'read') {
      addMod(foe, 'atk', Math.max(1, Math.round(foe.base.atk * 0.15)) * (B.known[foe.id] ? -1 : 1), 2);
    } else if (choice === 'promise') {
      addMod(foe, 'atk', Math.max(1, Math.round(foe.base.atk * 0.1)), 3);
      B.promises.push({foe:foe.f, round:B.round, defends:0, broken:false, skipped:false});
    }
    // Đối thoại xảy ra trước hành động: tính lượt hiện tại là lượt hiệu lực đầu tiên.
    foe.mods.forEach(m => { if (m.fresh) m.fresh = false; });
    emit(B, '💬 ' + foe.name + ': ' + current.choices.find(c => c.id === choice).label + '.', 'skill');
    return {ok:true};
  }
  function recordPromiseAction(B, u, a) {
    if (!B.distinct || u !== B.playerUnit) return;
    B.promises.forEach(p => {
      if (a.type === 'defend') p.defends++;
      if (a.skipped) p.skipped = true;
      if (a.type === 'item' || (p.foe.id === 'TRONG' && a.type === 'ultimate')) {
        if (!p.broken) emit(B, '💔 Bạn đã phá lời hứa với ' + p.foe.name + '.', 'warn');
        p.broken = true;
      }
    });
  }
  function settlePromises(B) {
    const start = B.log.length;
    B.promises.forEach(p => {
      const defended = p.foe.id === 'WIBU' ? p.defends >= 2 : p.foe.id === 'TOBY' ? p.defends >= 1 : B.round - p.round >= 2;
      if(B.opts.challenge){
        emit(B,'💬 '+p.foe.name+(p.broken?': cam kết đấu công bằng đã bị phá.':': trận khiêu chiến không thưởng Tin tưởng.'),'warn');
      }else if (p.broken) {
        p.foe.trust = Math.max(0, (p.foe.trust || 0) - 1);
        emit(B, '💔 ' + p.foe.name + ' mất 1 Tin tưởng vì lời hứa bị phá.', 'warn');
      } else if (B.winner === 'A' && defended) {
        const earned = RPG.grantTrust(p.foe, 'battlePromise');
        const mastery = !p.skipped && B.playerUnit.hp <= B.playerUnit.maxHp * 0.35 ? RPG.grantTrust(p.foe, 'battleMastery') : 0;
        emit(B, '🤝 Giữ lời với ' + p.foe.name + ': +' + (earned + mastery) + ' Tin tưởng (mỗi thử thách chỉ thưởng một lần).', 'good');
      } else emit(B, '💬 Chưa hoàn thành cam kết với ' + p.foe.name + '; không nhận Tin tưởng.', 'warn');
    });
    return B.log.slice(start).map(ev => ev.msg);
  }

  /* ----------------------------- HÀNH ĐỘNG ----------------------------- */
  const qScale = q => { q = (q == null ? 1 : q); return q < CC.QTE_FAIL_BELOW ? 0 : 0.7 + 0.3 * clamp((q - CC.QTE_FAIL_BELOW) / (1 - CC.QTE_FAIL_BELOW), 0, 1); };
  const hasSummon = (B, u) => B.units.some(function (s) { return s.isSummon && s.alive && s.owner === u; });

  /* Thể Lực: skill thường tốn TL. Summon và The TIU không bị giới hạn. */
  function ultAmp(u, ctx) {   // Ultimate thức tỉnh Lv8 (+25%)
    if (!ctx || !ctx.ult || u.isSummon || !u.f) return 1;
    return RPG.ultAwakened(u.f) ? RPG.CFG.ULT_AWAKEN_MULT : 1;
  }
  function skillCost(u, s) {
    if (u.isSummon || (u.f && u.f.tiu)) return 0;
    return s.cost ?? RPG.CFG.SP_COST[s.lvl] ?? 0;
  }
  function canPay(u, s) { return u.sp >= skillCost(u, s); }
  function gainSp(u, n) { if (!u.isSummon && !(u.f && u.f.tiu)) u.sp = clamp(u.sp + n, 0, RPG.CFG.SP_MAX); }
  function skillReady(u, s) { return !s.blocked && !(u.cds[s.id] > 0) && canPay(u, s); }

  function attackPower(u,t,cls,style,wasGuarding){
    if (cls === 'fighter') return style ? 1.65 : wasGuarding ? 1.35 : 1;
    if (cls === 'assassin') return style ? 0.7 : 1 + 0.12 * (u.chainTarget === t.uid ? Math.min(3, u.chain || 0) : 0);
    if (style && cls === 'mage') return 0.8 + 0.5 * (u.runeTarget === t.uid ? u.runes || 0 : 0);
    if (style && cls === 'healer') return 0.85;
    if (style && cls === 'summoner') return 0.75;
    return 1;
  }
  const siphonHeal = (u,damage) => Math.min(2*damage,u.maxHp*.08);
  const attackingSummons = (B,u) => B.units.filter(x=>x.alive && x.isSummon && x.owner===u && x.atkPct>0);
  function* execAction(B, u, a) {
    const ctx = { dodge: null, ult: false, skillName: "" };
    recordPromiseAction(B, u, a);
    if (B.distinct && !u.isSummon && a.type !== 'attack') { u.chain = 0; u.chainTarget = null; }
    const wasGuarding = u.guardReady;
    if ((B.distinct || binder(u)) && !u.isSummon) u.guardReady = a.type === 'defend';
    if (B.distinct && a.type === 'defend' && u.f?.classId === 'fighter' && u.st.poison) {
      if (--u.st.poison.stacks <= 0) delete u.st.poison;
      if (!u.mods.some(m=>m.detox)) u.mods.push({stat:'atk',amount:9,turns:2,fresh:true,detox:true});
      emit(B, u.name + " gỡ một tầng Độc khi thủ thế, +9 Công trong 2 lượt (không cộng dồn).", "good");
    }
    if (a.type === "defend") { gainSp(u, RPG.CFG.SP_ON_DEFEND); emit(B, u.name + " thủ thế, chuẩn bị chịu đòn" + (u.isSummon ? "" : " (+" + RPG.CFG.SP_ON_DEFEND + " Thể Lực)") + ".", "def", { type: "defend", src: u.uid }); yield* flush(B); return; }

    if (a.type === "attack") {
      if(u.pact&&u.kind==='guard')return;
      const ts = pickTargets(B, u, "single", u.pact?u.owner.mark:a.target);
      if (!ts.length) return;
      ctx.element = u.isSummon ? "void" : RPG.basicElement(u.f);
      emit(B, u.name + " tấn công " + ts[0].name + "!", "atk", { type: "attack", src: u.uid, dst: ts[0].uid, element: ctx.element });
      const t = ts[0], active = (B.distinct||binder(u)) && !u.isSummon;
      const style = active && attackChoices(B, u).find(s => s.id === a.style && s.ready);
      if (style) u.sp -= style.cost;
      const cls = active ? u.f.classId : null;
      const double=u.pact&&u.kind==='sword'&&u.owner.voidActive;
      const bash=style&&binder(u)&&familiar(B,u)?.kind==='guard';
      const power = bash ? 1.5 : double ? .65 : attackPower(u,t,cls,style,wasGuarding);
      if (style) emit(B, u.name + ' — ' + style.name + '!', 'skill');
      const before = t.hp;
      const dealt=yield* dmgGen(B, bash?familiar(B,u):u, t, power, { basic: true, bash, pierce: style && cls==='fighter' && t.isSummon }, ctx);
      if(double&&u.alive&&t.alive)yield* dmgGen(B,u,t,power,{basic:true},ctx);
      if(binder(u)&&!style&&dealt>0&&u.alive){
        gainSeal(u);u.mark=t.uid;
      }
      if (active) {
        if (cls === 'assassin') {
          if (style && t.alive) yield* dmgGen(B, u, t, 0.7, {basic:true}, ctx);
          u.chain = style ? 0 : u.chainTarget === t.uid ? Math.min(3, (u.chain || 0) + 1) : 1;
          u.chainTarget = t.uid;
        }
        if (cls === 'mage') {
          u.runes = style ? 0 : u.runeTarget === t.uid ? Math.min(3, (u.runes || 0) + 1) : 1;
          u.runeTarget = t.uid;
          emit(B, 'Ấn trên ' + t.name + ': ' + u.runes + '/3.', 'skill');
        }
        if (style && cls === 'healer' && t.hp < before) heal(B, u, siphonHeal(u,before-t.hp));
        if (style && cls === 'summoner' && !bash) {
          for (const summon of attackingSummons(B,u)) {
            if (!t.alive || !summon.alive) break;
            yield* dmgGen(B, summon, t, 0.5, {basic:true}, {dodge:null, ult:false, element:'void'});
          }
        }
      }
      if (!u.isSummon) { u.rage = clamp(u.rage + RPG.CFG.RAGE_ON_ATTACK, 0, RPG.CFG.RAGE_MAX); gainSp(u, RPG.CFG.SP_ON_ATTACK); }
      else if (u.hasRage && u.alive) {
        u.rage += CC.SWORDSMAN_RAGE_ATTACK;
        if (u.rage >= RPG.CFG.RAGE_MAX) {
          u.rage = 0;
          emit(B, u.name + " dùng Hư Không Trảm!", "skill");
          for (const t of enemiesOf(B, u)) if(u.alive)yield* dmgGen(B, u, t, u.pact?1.5:CC.SWORDSMAN_ULT_POWER, {}, {...ctx,skill:'voidSlash'});
        }
      }
      return;
    }

    if (a.type === "item") {
      const it = RPG.ITEMS[a.id];
      if (!it || it.usable.indexOf("combat") < 0 || !u.f || RPG.countItem(u.f, a.id) < 1) {
        emit(B, u.name + " lục túi nhưng không có " + (it ? it.name : "vật phẩm") + "!", ""); yield* flush(B); return;
      }
      RPG.removeItem(u.f, a.id, 1);
      emit(B, u.name + " dùng " + it.icon + " " + it.name + ".", "good");
      const kind = it.target === "enemy" ? "single" : it.target;
      ctx.single=kind==='single';
      yield* applyEffects(B, u, it.effects, pickTargets(B, u, kind, a.target), 1, ctx, it);
      return;
    }

    // skill / ultimate
    const isUlt = a.type === "ultimate";
    const base = isUlt ? RPG.getUltimate(u.f) : RPG.getSkills(u.f).find(s=>s.id===a.id);
    const def = liveSkill(B,u,base,a.form||'sword');
    if (!def || !def.unlocked || (!isUlt && !skillReady(u, def)) || (isUlt && !(u.rage >= RPG.CFG.RAGE_MAX))) {
      emit(B, u.name + " không thể dùng kỹ năng này — đành tấn công thường.", "");
      yield* execAction(B, u, { type: "attack", target: a.target }); return;
    }
    ctx.ult = isUlt; ctx.skill = def.id; ctx.skillName = def.name; ctx.element = RPG.SKILL_ELEMENT[def.id] || null;
    ctx.single=def.target==='single';
    if (u.f.tiu && B.distinct && !isUlt && tiuLimited.has(def.id)) {
      (u.spentSkills ||= []).push(def.id);
    }
    if (isUlt && u.f && u.f.tiu) u.f.ultIdx = (u.f.ultIdx || 0) + 1;   // lần sau TIU tung Ultimate của class kế tiếp
    // MANA TRANSFER: sau khi tung Ultimate được hồi lại một phần Nộ thay vì về 0
    const manaRefund = isUlt && !u.isSummon && u.f && RPG.hasPiece(u.f, "manaTransfer");
    if (isUlt) u.rage = manaRefund ? Math.round(RPG.CFG.RAGE_MAX * RPG.CFG.MANA_TRANSFER_PCT) : 0;
    else { u.cds[def.id] = Math.max(1, def.cd + 1); u.rage = clamp(u.rage + RPG.CFG.RAGE_ON_SKILL, 0, RPG.CFG.RAGE_MAX); u.sp -= skillCost(u, def); }
    if (!isUlt && u.f.isPlayer && u.f.level >= 3) {
      if (u.f.training === 'focus') u.rage = Math.min(RPG.CFG.RAGE_MAX, u.rage + 12);
      if (u.f.training === 'flow') gainSp(u, 8);
    }
    const scale = (B.distinct||binder(u)) && a.skipped ? 0.7 : qScale(a.quality);
    emit(B, (isUlt ? "✧ " : "✦ ") + u.name + " dùng \"" + def.name + "\"" + (scale === 0 ? " — THẤT BẠI!" : "") + (isUlt ? " ✧" : ""), "skill", { type: "cast", src: u.uid, skill: def.id, skillName:def.name, form:def.form, element: ctx.element, ultimate: isUlt, failed: scale === 0 });
    if (manaRefund) emit(B, "🔷 MANA TRANSFER! " + u.name + " hồi lại " + u.rage + " Nộ.", "good");
    if (scale === 0) { yield* flush(B); return; }
    if(def.effects[0].type==='pact'){
      yield* flush(B);
      yield* executePact(B,u,def,a,ctx,scale);
      return;
    }
    const targets = pickTargets(B, u, def.target, a.target);
    if (def.target !== "self" && def.target !== "summon" && !targets.length) { yield* flush(B); return; }
    yield* applyEffects(B, u, def.effects, targets, scale, ctx, def);
  }

  // Read the current board only. No random rolls, discovery or future AI actions.
  function damageRange(B,src,t,power,el,opts={}){
    const normal=[],critical=[];
    for(const variance of CC.VARIANCE){
      const raw=calcDamage(src,t,power,{...opts,variance});
      const {dmg}=modifyDamage(B,src,t,raw,el);
      normal.push(t.st.immune?0:hitAmount(t,dmg,opts));
      critical.push(t.st.immune?0:hitAmount(t,dmg*RPG.CFG.CRIT_MULT,opts));
    }
    return {normal,critical};
  }
  function previewAction(B,u,action){
    const {type,id,style}=action,ult=type==='ultimate',basic=type==='attack';
    const def=liveSkill(B,u,ult?RPG.getUltimate(u.f):type==='item'?RPG.ITEMS[id]:
      basic?null:RPG.getSkills(u.f).find(s=>s.id===id),action.form);
    const el=basic?RPG.basicElement(u.f):RPG.SKILL_ELEMENT[def?.id];
    const rows=[],facts=[];
    const targets=legalTargets(B,u,['aoe','allEnemies'].includes(def?.target))
      .filter(t=>!action.target||action.target===t.uid);
    function row(t){
      let r=rows.find(x=>x.uid===t.uid);
      if(!r){r={uid:t.uid,name:t.name};rows.push(r);}
      return r;
    }
    function healing(t,pct){
      const amount=Math.round(t.maxHp*pct);
      row(t).heal={amount,actual:healAmount(t,amount)};
    }
    const pet=binder(u)&&familiar(B,u);
    if(def?.effects?.[0]?.type==='pact'){
      if(def.blocked)return {rows,facts:[['Điều kiện',def.blocked]]};
      if(def.choose)return {rows,facts:[['Chọn thực thể','Kiếm hoặc Giáp · 70% HP']]};
      if(def.form){
        const f=formStats(u,def.form,pet?.kind,ult||u.voidActive,pet ? pet.hp/pet.maxHp : ult ? .7 : 1);
        facts.push([f.name,f.hp+'/'+f.maxHp+' HP']);
        if(id==='fusion')facts.push(['Thừa hưởng',pet.kind==='sword'?'+25% chí mạng':'Khiêu khích · giảm 20%']);
      }
      if(def.bastion)facts.push(['Chủ và Hộ Vệ','−50% sát thương']);
      if(def.shield){
        if(ult&&pet)healing(pet,.5);
        for(const ally of alliesOf(B,u))facts.push([ally.name,'Khiên '+Math.max(ally.barrier||0,Math.round(ally.maxHp*def.shield))+' HP']);
      }
      if(def.randomHits)facts.push(['5 nhát ngẫu nhiên','Dự báo mỗi nhát']);
      if(def.power)for(const t of targets){
        const range=scale=>damageRange(B,def.fromSword?pet:u,t,def.power*scale*ultAmp(u,{ult}),'void',{ult,voidPierce:def.voidPierce,single:def.target==='single'||!!def.randomHits});
        const r=Object.assign(row(t),range(1));
        if(ult)r.skipped=range(.7).normal;
      }
      return {rows,facts};
    }
    const reflection=def?.effects?.find(e=>e.type==='reflect');
    if(type==='defend'||reflection){
      const defender={...u,defending:type==='defend',barrier:reflection?0:u.barrier};
      for(const enemy of enemiesOf(B,u)){
        if(enemy.isSummon&&!enemy.atkPct)continue;
        const cls=B.distinct&&!enemy.isSummon?enemy.f.classId:null;
        const double=enemy.pact&&enemy.kind==='sword'&&enemy.owner.voidActive;
        const power=double ? .65 : attackPower(enemy,u,cls,false,enemy.guardReady);
        const hit=damageRange(B,enemy,double?{...defender,barrier:0}:defender,power,enemy.isSummon?'void':RPG.basicElement(enemy.f),{basic:true});
        for(const key of ['normal','critical']){
          const repeats=double?2:1;
          if(double)row(enemy).hits=2;
          row(enemy)[key]=hit[key].map(d=>{
            if(reflection){
              const reflected=beforeShield(enemy,Math.max(1,Math.round(d*reflection.pct)),{});
              return enemy.st.immune?0:Math.max(0,reflected*repeats-(enemy.barrier||0));
            }
            return double?Math.max(0,2*d-(u.barrier||0)):d;
          });
        }
      }
      return {rows,facts};
    }
    if(basic){
      const cls=B.distinct||binder(u)?u.f.classId:null;
      for(const t of targets){
        const bash=style==='command'&&pet?.kind==='guard';
        const r=row(t),power=bash?1.5:attackPower(u,t,cls,style,u.guardReady);
        // The same barrier absorbs the whole sequence, not its full value per hit.
        const exposed=t.barrier?{...t,barrier:0}:t;
        const hit=damageRange(B,bash?pet:u,exposed,power,el,{basic:true,bash,pierce:style==='heavy'&&t.isSummon});
        const hits=[hit];
        if(style==='flurry')hits.push(hit);
        if(style==='command')for(const s of attackingSummons(B,u))hits.push(damageRange(B,s,exposed,.5,'void',{basic:true}));
        r.hits=hits.length;
        for(const key of ['normal','critical'])r[key]=[0,1].map(i=>Math.max(0,hits.reduce((sum,h)=>sum+h[key][i],0)-(t.barrier||0)));
        if(style==='siphon')r.siphon=r.normal.map(d=>healAmount(u,siphonHeal(u,Math.min(t.hp,d))));
      }
      return {rows,facts};
    }
    const summons=B.units.filter(s=>s.alive&&s.isSummon&&s.owner===u);
    for(const e of def?.effects||[]){
      switch(e.type){
        case 'damage': case 'poisonDamage': case 'recastExplode':
          if(e.type==='recastExplode'&&!u.spirit)break;
          for(const t of targets){
            const poison=e.type==='poisonDamage';
            const power=poison?poisonPower(t,e):e.type==='recastExplode'?e.powerPerTurn*Math.max(1,u.spirit.age):e.power;
            const range=scale=>damageRange(B,u,t,power*scale*(poison?1:ultAmp(u,{ult})),el,{ult,ignoreDef:poison,single:def.target==='single'});
            const r=row(t);
            Object.assign(r,range(1));
            if(ult)r.skipped=range(qScale(CC.QTE_FAIL_BELOW)).normal;
          }
          break;
        case 'trueDamage':
          for(const t of targets){
            const d=t.st.immune?0:hitAmount(t,e.amount,{single:def.target==='single'||def.target==='enemy'});
            row(t).normal=[d,d];
          }
          break;
        case 'status':
          if(e.status==='burn')facts.push(['Cháy nếu trúng',dotAmount(u,e)+' HP/lượt × '+e.turns]);
          break;
        case 'poisonStack': case 'doublePoisonStacks':
          for(const t of targets){
            const current=t.st.poison?.stacks||0,add=e.type==='poisonStack';
            const stacks=add?Math.min(e.max,current+e.amount):Math.min(CC.POISON_MAX_ULT,current*2);
            row(t).poison={stacks,damage:stacks*(add?dotAmount(u,e):t.st.poison?.dmg||0),turns:CC.POISON_TURNS};
          }
          break;
        case 'selfCostCurHpPct': {
          const cost=hpCost(B,u,e);
          facts.push(['Hy sinh',(cost?'−':'')+cost+' HP']);
          break;
        }
        case 'healPct': healing(u,e.pct);break;
        case 'healSummons':
          for(const s of summons)healing(s,e.pct);
          if(!summons.length)facts.push(['Hồi máu','Chưa có vật triệu hồi']);
          break;
        case 'buff': {
          const stat={atk:'Công',def:'Thủ',spd:'Tốc độ'}[e.stat];
          const mods=def.effects.some(x=>x.type==='cleanse')?u.mods.filter(m=>m.amount>=0):u.mods;
          facts.push([stat+' · '+e.turns+' lượt',eff(u,e.stat)+' → '+eff({...u,mods:[...mods,e]},e.stat)]);
          break;
        }
        case 'summon': case 'upgradeSummon': {
          if(e.summon==='windSpirit'){
            if(!u.spirit){
              const boosted={...u,spirit:{age:0}};
              facts.push(['Công đánh thường',effAtk(u,true)+' → '+effAtk(boosted,true)],['Tốc độ',eff(u,'spd')+' → '+eff(boosted,'spd')]);
            }
            break;
          }
          // Reuse fusion, refresh and void upgrades on copies of the summons.
          const temp={units:summons.map(s=>({...s})),nextUid:B.nextUid,buf:[],log:[]};
          if(e.type==='summon')doSummon(temp,u,e.summon);
          else for(const s of temp.units)applyVoid(temp,s);
          for(const s of temp.units.filter(s=>s.alive)){
            facts.push([s.name,s.hp+'/'+s.maxHp+' HP'+(s.atkPct?' · '+effAtk(s,true)+' Công':'')]);
          }
          if(!temp.units.length)facts.push(['Hư Không','Áp dụng khi triệu hồi']);
          break;
        }
      }
    }
    return {rows,facts};
  }

  /* ----------------------------- AI ----------------------------- */
  // Avoid chaining full defensive cycles with a boss-sized HP pool.
  const tiuLimited = new Set(["legion", "bulwark", "blessing", "summonGuard", "manaTransfer"]);
  function skillUseful(B, u, s) {
    const en = enemiesOf(B, u);
    if (u.f.tiu && B.distinct && u.spentSkills?.includes(s.id)) return false;
    switch (s.id) {
      case "legion": return !u.f.tiu || !B.distinct || u.hp <= u.maxHp * .66;
      case "guard": return !u.mods.some(function (m) { return m.stat === "def" && m.amount > 0; });
      case "counter": return u.hp < u.maxHp * 0.6 || rng() < 0.3;
      case "lastStand": return Object.keys(u.st).some(function (k) { return NEG.indexOf(k) >= 0; }) || u.hp < u.maxHp * 0.5;
      case "nimble": return !u.mods.some(function (m) { return m.stat === "atk" && m.amount > 0; });
      case "instinct": return !u.st.stealth;
      case "windSpirit": return !u.spirit || u.spirit.age >= 2;
      case "poison": return en.some(function (t) { return !t.st.poison || t.st.poison.stacks < 3; });
      case "blessing": return u.hp < u.maxHp * 0.6;
      case "toxicBlast": return en.some(function (t) { return t.st.poison; });
      case "summonSword": return !findSummon(B, u, "sword") && !findSummon(B, u, "swordsman");
      case "summonGuard": return !findSummon(B, u, "guard") && !findSummon(B, u, "swordsman");
      case "manaTransfer": return B.units.some(function (x) { return x.isSummon && x.alive && x.owner === u && x.hp < x.maxHp * 0.7; });
      default: return true;
    }
  }
  /* ---- AI thông minh dần theo đêm: B.opts.aiLevel 0..5 (đêm càng muộn / New Game+ càng cao). Đồng đội tối đa cấp 2. ----
       L1: chọn mục tiêu & skill theo hệ yếu/kháng · L2: biết PHÒNG THỦ khi địch sắp tung Ultimate / để hồi Thể Lực
       L3: dè sẻn Ultimate cho thời điểm hiệu quả, dùng đồ hồi máu sớm hơn · L4+: ưu tiên kết liễu, chọn skill theo sát thương kỳ vọng */
  function aiLvl(B, u) { const L = B.opts.aiLevel || 0; return u.side === "E" ? L : (B.opts.allyAiLevel != null ? B.opts.allyAiLevel : Math.min(2, L)); }
  function foeMult(el, t) {
    if (!el || !t.f || t.isSummon) return 1;
    const a = RPG.affinityOf(t.f);
    return a.weak === el ? RPG.CFG.WEAK_MULT : (a.resist === el ? RPG.CFG.RESIST_MULT : 1);
  }
  function skillPower(s) {
    let p = 1; (s.effects || []).forEach(function (e) { if (e.type === "damage" && e.power > p) p = e.power; });
    return p;
  }
  function aiTarget(B, u, legal, el, L) {
    if (!legal.length || L < 1) return undefined;
    let best = null, bestScore = -1e9;
    legal.forEach(function (t) {
      let sc = (1 - t.hp / t.maxHp) * 1.0 + (foeMult(el, t) - 1) * 2.0 + (t.isSummon ? -0.35 : 0.1);
      if (L >= 4 && t.hp <= u.maxHp * 0.25) sc += 1.0;   // kết liễu
      if (sc > bestScore) { bestScore = sc; best = t; }
    });
    return best ? best.uid : undefined;
  }
  function aiChooseLegacy(B, u) {
    const L = aiLvl(B, u);
    const q = Math.min(1, 0.75 + rng() * 0.25 + 0.04 * L);
    if (u.isSummon) return { type: "attack" };
    const f = u.f, en = enemiesOf(B, u);
    if (!en.length) return { type: "defend" };
    const legal = legalTargets(B, u, false);
    const ult = RPG.getUltimate(f);
    const classOk = f.tiu || ((f.classId !== "fighter" || u.hp > u.maxHp * 0.4) &&
      (f.classId !== "summoner" || hasSummon(B, u)) &&
      (f.classId !== "healer" || en.some(function (t) { return t.st.poison; })));
    let ultOk = ult.unlocked && u.rage >= RPG.CFG.RAGE_MAX && classOk;
    if (ultOk && L >= 3 && B.round < 3 && u.hp > u.maxHp * 0.6 && !legal.some(function (t) { return t.hp < t.maxHp * 0.6; })) ultOk = rng() < 0.35;   // chưa đáng tung
    if (ultOk) return { type: "ultimate", quality: q, target: aiTarget(B, u, legal, RPG.SKILL_ELEMENT[ult.id], L) };
    const healAt = L >= 3 ? 0.5 : 0.35;
    if (u.hp < u.maxHp * healAt && RPG.countItem(f, "bimbim") > 0) return { type: "item", id: "bimbim" };
    if (Object.keys(u.st).some(function (k) { return ["burn", "poison", "freeze"].indexOf(k) >= 0; }) && RPG.countItem(f, "antidote") > 0) return { type: "item", id: "antidote" };
    // L2+: biết thủ thế trước Ultimate của đối phương, hoặc để hồi Thể Lực khi cạn
    if (L >= 2) {
      const threat = en.some(function (t) { return !t.isSummon && t.rage >= RPG.CFG.RAGE_MAX; });
      if (threat && u.hp < u.maxHp * 0.85 && rng() < 0.55) return { type: "defend" };
      const starved = RPG.getSkills(f).some(function (s) { return s.unlocked && !(u.cds[s.id] > 0) && !canPay(u, s); });
      if (starved && u.sp < 20 && u.hp > u.maxHp * 0.4 && rng() < 0.5) return { type: "defend" };
    }
    const ready = RPG.getSkills(f).filter(function (s) { return s.unlocked && skillReady(u, s) && skillUseful(B, u, s); });
    const offense = ready.filter(function (s) { return s.target === "single" || s.target === "aoe"; });
    const support = ready.filter(function (s) { return s.target === "summon" || s.id === "blessing"; });
    const selfBuff = ready.filter(function (s) { return offense.indexOf(s) < 0 && support.indexOf(s) < 0; });
    const pickOf = function (arr) { return arr[Math.floor(rng() * arr.length)]; };
    const offP = Math.min(0.95, 0.75 + 0.05 * L);
    if (support.length && rng() < 0.8) return { type: "skill", id: pickOf(support).id, quality: q };
    if (offense.length && rng() < offP) {
      let s = pickOf(offense);
      if (L >= 1 && legal.length) {   // chọn skill có sát thương kỳ vọng cao nhất (theo hệ yếu/kháng)
        let bestV = -1;
        offense.forEach(function (o) {
          const el = RPG.SKILL_ELEMENT[o.id], tgt = aiTarget(B, u, legal, el, L), tt = legal.find(function (x) { return x.uid === tgt; }) || legal[0];
          const v = skillPower(o) * foeMult(el, tt) * (o.target === "aoe" ? Math.max(1, en.length * 0.8) : 1) * (0.9 + rng() * 0.2);
          if (v > bestV) { bestV = v; s = o; }
        });
      }
      return { type: "skill", id: s.id, quality: q, target: aiTarget(B, u, legal, RPG.SKILL_ELEMENT[s.id], L) };
    }
    if (selfBuff.length && rng() < (L >= 2 ? 0.2 : 0.3)) return { type: "skill", id: pickOf(selfBuff).id, quality: q };
    if (u.hp < u.maxHp * 0.3 && rng() < 0.25) return { type: "defend" };
    return { type: "attack", target: aiTarget(B, u, legal, RPG.basicElement(f), L) };
  }

  /* ----------------------------- MENU CHO UI ----------------------------- */
  function options(B, u) {
    const skills = RPG.getSkills(u.f).map(function (base) {
      const s=liveSkill(B,u,base);
      return { id: s.id, name: s.name, lvl: s.lvl, target: s.target, desc: s.desc, unlocked: s.unlocked, el: RPG.SKILL_ELEMENT[s.id] || null,
               blocked:s.blocked,cd: u.cds[s.id] || 0, cost: skillCost(u, s), ready: s.unlocked && skillReady(u, s) };
    });
    const ult = liveSkill(B,u,RPG.getUltimate(u.f));
    const items = Object.keys(u.f.items).filter(function (k) {
      return RPG.ITEMS[k] && RPG.ITEMS[k].usable.indexOf("combat") >= 0 && u.f.items[k] > 0;
    }).map(function (k) { return { id: k, name: RPG.ITEMS[k].name, icon: RPG.ITEMS[k].icon, count: u.f.items[k], target: RPG.ITEMS[k].target, desc: RPG.ITEMS[k].desc }; });
    return {
      attack: true, defend: true, skills: skills, items: items, sp: u.sp, spMax: RPG.CFG.SP_MAX,
      basicEl: u.isSummon ? "void" : RPG.basicElement(u.f),
      ultimate: { id: ult.id, name: ult.name, target: ult.target, desc: ult.desc, unlocked: ult.unlocked, el: RPG.SKILL_ELEMENT[ult.id] || null,
                  form:ult.form,choices:ult.choose?['sword','guard'].map(form=>pactPlan(B,u,ult,form)):null,
                  rage: u.rage, rageMax: RPG.CFG.RAGE_MAX, ready: ult.unlocked && u.rage >= RPG.CFG.RAGE_MAX },
      targets: legalTargets(B, u, false).map(function (t) { return { uid: t.uid, name: t.name, hp: t.hp, maxHp: t.maxHp }; })
    };
  }

  /* ----------------------------- VÒNG ĐẤU ----------------------------- */
  // Pure estimates: choosing an intent never rolls damage or changes combat state.
  function aiDamage(u,t,power,el,basic=false,ultimate=false,pierce=false){
    if(t.st.immune||t.st.protected&&basic)return 0;
    const raw=effAtk(u,basic)*power;
    let damage=Math.max(raw*CC.MIN_DMG_PCT,raw-eff(t,'def')*CC.DEF_FACTOR*(pierce ? .85 : 1))*CC.DMG_SCALE*foeMult(el,t);
    const owner=u.isSummon?u.owner:u;
    if(owner.f?.darkDetermination)damage*=RPG.CFG.DARK_DETERMINATION_MULT;
    if(u.pact)damage*=(1+.1*(u.owner.seals||0))*(u.kind==='sword'&&t.hp<t.maxHp*.35?1.3:1);
    if(t.pact||t.barrier||t.st.bastion)return hitAmount(t,damage,{ult:ultimate,single:basic});
    if(t.st.freeze)damage*=CC.FREEZE_MULT;
    if(t.defending)damage*=ultimate?CC.DEFEND_ULT_MULT:CC.DEFEND_MULT;
    return damage;
  }
  function aiChooseTactical(B,u){
    const legal=legalTargets(B,u,false),en=enemiesOf(B,u),L=aiLvl(B,u);
    if(!en.length)return {type:'defend'};
    const atk=Math.max(10,effAtk(u)),hp=u.hp/u.maxHp;
    const candidates=[];
    const add=(action,score)=>candidates.push({action,score});
    const threat=en.filter(t=>!t.st.stun&&!t.st.paralyze).reduce((n,t)=>{
      if(!legalTargets(B,t,false).includes(u))return n;
      return n+aiDamage(t,u,t.rage>=RPG.CFG.RAGE_MAX?2:1,t.isSummon?'void':RPG.basicElement(t.f),true);
    },0);
    // Later opponents focus exposed students ahead of expendable summons.
    const finish=(t,damage)=>{
      const knockout=damage>=t.hp&&damage>0;
      const priority=L>=2&&!t.isSummon;
      const pressure=binder(t)&&familiar(B,t)&&RPG.basicElement(u.f)==='poison'&&damage>0?atk*.18:
        priority&&t.hp<t.maxHp*.35?Math.min(damage,t.hp)*.25:0;
      return Math.min(t.hp,damage)+pressure+(knockout?atk*(t.isSummon ? .5:priority?1.7:1.1):0);
    };
    for(const t of legal){
      const cls=u.f?.classId,el=u.isSummon?'void':RPG.basicElement(u.f);
      let power=cls==='fighter'&&u.guardReady?1.35:cls==='assassin'?1+.12*(u.chainTarget===t.uid?Math.min(3,u.chain||0):0):1;
      const damage=aiDamage(u,t,power,el,true);
      const reflected=t.st.reflect&&t.st.immune?atk:0;
      add({type:'attack',target:t.uid},finish(t,damage)+Math.min(5,RPG.CFG.SP_MAX-u.sp)*.2-reflected);
      if(u.isSummon)continue;
      const style=attackChoices(B,u).find(s=>s.ready);
      if(!style)continue;
      let amount=0,bonus=0;
      if(cls==='fighter'){
        amount=aiDamage(u,t,1.65,el,true,false,t.isSummon);
        if(eff(u,'spd')-20<eff(t,'spd')&&eff(u,'spd')>=eff(t,'spd'))bonus-=threat*.2;
      }
      if(cls==='assassin')amount=2*aiDamage(u,t,.7,el,true);
      if(cls==='mage'){
        const runes=u.runeTarget===t.uid?u.runes||0:0;
        if(runes<2)continue;
        amount=aiDamage(u,t,.8+.5*runes,el,true);
      }
      if(cls==='healer'){
        amount=aiDamage(u,t,.85,el,true);
        if(amount>0)bonus+=Math.min(2*amount,u.maxHp-u.hp,u.maxHp*.08)*(hp<.4?2:1);
      }
      add({type:'attack',style:style.id,target:t.uid},finish(t,amount)+bonus-style.cost*.2-reflected);
    }
    if(u.isSummon)return candidates.sort((a,b)=>b.score-a.score)[0]?.action||{type:'defend'};
    const quality=Math.min(1,.85+.025*L+rng()*.1),scale=qScale(quality);
    function evaluateSkill(s,ultimate=false){
      if(!skillUseful(B,u,s))return;
      if(ultimate&&s.effects.some(e=>e.type==='upgradeSummon')&&(!hasSummon(B,u)||u.voidActive))return;
      const groups=s.target==='single'?legal.map(t=>[t]):[s.target==='aoe'?en:[u]];
      for(const targets of groups){
        let score=0;
        for(const e of s.effects||[]){
          if(e.type==='damage'||e.type==='poisonDamage')for(const t of targets){
            const power=e.type==='damage'?e.power:e.powerPerStack*(t.st.poison?.stacks||e.baseStacks||0);
            score+=finish(t,aiDamage(u,t,power*scale*ultAmp(u,{ult:ultimate}),RPG.SKILL_ELEMENT[s.id],false,ultimate));
          }
          if(e.type==='buff'&&!u.mods.some(m=>m.stat===e.stat&&m.amount>=e.amount)){
            if(e.stat==='atk')score+=e.amount*Math.min(e.turns,2)*.85;
            if(e.stat==='def')score+=Math.min(threat,e.amount*CC.DEF_FACTOR)*Math.min(e.turns,2)*.7;
            if(e.stat==='spd')score+=e.amount*.25;
          }
          if(e.type==='healPct')score+=Math.min(u.maxHp-u.hp,u.maxHp*e.pct*scale)*(hp<.4?2:1.1)+(hp<.35&&threat>=u.hp?atk*2:0);
          if(e.type==='cleanse')score+=Object.keys(u.st).filter(k=>(e.only||NEG).includes(k)).length*atk*.6+(e.only?0:u.mods.filter(m=>m.amount<0).length*atk*.3);
          if(e.type==='immune'&&!u.st.immune)score+=threat*(hp<.5?1.1:.75);
          if(e.type==='stealth'&&!u.st.stealth)score+=threat*(hp<.5?1:.65);
          if(e.type==='status')score+=targets.filter(t=>!t.st[e.status]&&!t.st.immune).length*atk*e.chance*.5;
          if(e.type==='debuff')score+=targets.filter(t=>!t.mods.some(m=>m.stat===e.stat&&m.amount<0)).length*e.amount*.25;
          if(e.type==='poisonStack')for(const t of targets){
            const stacks=t.st.poison?.stacks||0,added=Math.min(e.amount,Math.max(0,e.max-stacks));
            score+=added*atk*e.dotPower*1.5;
            if(!added&&t.st.poison?.turns<=1)score+=stacks*atk*e.dotPower*.6;
          }
          if(e.type==='doublePoisonStacks')score+=targets.reduce((n,t)=>n+(t.st.poison?.stacks||0)*atk*.35,0);
          if(e.type==='summon'){
            if(e.summon==='windSpirit'){
              if(!u.spirit)score+=atk*.9;
              else{
                const rec=s.effects.find(e=>e.type==='recastExplode');
                score+=en.reduce((n,t)=>n+finish(t,aiDamage(u,t,rec.powerPerTurn*Math.max(1,u.spirit.age)*scale,RPG.SKILL_ELEMENT[s.id])),0);
              }
            }
            if(e.summon==='sword')score+=atk*1.1+u.maxHp*.06;
            if(e.summon==='guard')score+=findSummon(B,u,'sword')?atk*1.8+u.maxHp*.1:u.maxHp*.18;
          }
          if(e.type==='healSummons')score+=B.units.filter(t=>t.alive&&t.isSummon&&t.owner===u).reduce((n,t)=>n+Math.min(t.maxHp-t.hp,t.maxHp*e.pct*scale)*.8,0);
          if(e.type==='upgradeSummon')score+=atk*2;
          if(e.type==='rage')score+=Math.min(RPG.CFG.RAGE_MAX-u.rage,e.amount)*.15;
          if(e.type==='sp')score+=Math.min(RPG.CFG.SP_MAX-u.sp,e.amount)*.2;
          if(e.type==='selfCostCurHpPct')score-=u.hp*e.pct*.5;
        }
        score-=ultimate?atk*.08:skillCost(u,s)*.18;
        if(u.f.tiu && s.id==='legion' && hp>.33 && u.rage<RPG.CFG.RAGE_MAX)score+=atk;
        const action={type:ultimate?'ultimate':'skill',quality};
        if(!ultimate)action.id=s.id;
        if(s.target==='single')action.target=targets[0].uid;
        add(action,score);
      }
    }
    for(const s of RPG.getSkills(u.f))if(s.unlocked&&skillReady(u,s))evaluateSkill(s);
    const ult=RPG.getUltimate(u.f);
    if(ult.unlocked&&u.rage>=RPG.CFG.RAGE_MAX)evaluateSkill(ult,true);
    if(hp<.6&&RPG.countItem(u.f,'bimbim')>0)add({type:'item',id:'bimbim'},Math.min(u.maxHp-u.hp,u.maxHp*.3)*(hp<.4?2:1.1)+(hp<.35&&threat>=u.hp?atk*2:0));
    if(RPG.countItem(u.f,'antidote')>0){
      const bad=['burn','poison','freeze','paralyze'].filter(k=>u.st[k]);
      if(bad.length)add({type:'item',id:'antidote'},bad.length*atk*.6+(u.st.poison?.stacks||0)*atk*.2);
    }
    const ultimateThreat=en.some(t=>{
      if(t.isSummon||t.rage<RPG.CFG.RAGE_MAX)return false;
      if(binder(t)){
        const ult=liveSkill(B,t,RPG.getUltimate(t.f),t.action?.form||'sword');
        return ult.unlocked&&!!ult.power&&legalTargets(B,t,ult.target==='aoe').includes(u);
      }
      if(!legalTargets(B,t,false).includes(u))return false;
      if(L<2)return true;
      const ult=RPG.getUltimate(t.f);
      return ult.unlocked&&ult.target!=='summon'&&(ult.id!=='bitterMedicine'||u.st.poison);
    });
    const exhausted=u.sp<20&&RPG.getSkills(u.f).some(s=>s.unlocked&&!(u.cds[s.id]>0)&&!canPay(u,s));
    const recovery=exhausted?Math.min(RPG.CFG.SP_ON_DEFEND,RPG.CFG.SP_MAX-u.sp)*.8+atk*.8:0;
    const detox = u.f.classId==='fighter' && u.st.poison ? u.st.poison.dmg * Math.min(3,u.st.poison.turns) : 0;
    add({type:'defend'},recovery+detox+(ultimateThreat&&!u.guardReady&&L>=1?threat*.85:exhausted?threat*.25:0));
    if(L>=3&&u.hp<u.maxHp*.45&&threat>=u.hp){
      for(const c of candidates){
        if(c.action.id==='blessing'||c.action.id==='bimbim'||c.action.id==='counter')c.score+=threat*.5;
      }
    }
    // Later nights reduce variation; all candidates obey the same resource rules.
    for(const c of candidates)c.score*=1+(rng()-.5)*Math.max(.03,.16-L*.02);
    candidates.sort((a,b)=>b.score-a.score);
    // Open with the best move in one of three viable plans. Later turns
    // and immediate knockouts still use the normal tactical ranking.
    if(u.f.tiu && B.round===1 && !legal.some(t=>t.hp<t.maxHp*.35)){
      const plans=new Map();
      const skills=RPG.getSkills(u.f);
      for(const {action,score} of candidates){
        if(action.type!=='skill'||score<=0)continue;
        const target=skills.find(s=>s.id===action.id).target;
        const plan=target==='self'?'guard':target==='summon'?'summon':'strike';
        if(plan!==u.f.failedPlan&&!plans.has(plan))plans.set(plan,{...action,plan});
      }
      const choices=[...plans.values()];
      if(choices.length)return choices[Math.floor(rng()*choices.length)];
    }
    return candidates[0].action;
  }
  function pactChoice(B,u,priority=false){
    const op=options(B,u),s=familiar(B,u),pool=legalTargets(B,u,false);
    const foe=pool.sort((a,b)=>Number(!!a.st.immune)-Number(!!b.st.immune)||a.hp-b.hp)[0];
    const target=foe?.uid,attack={type:'attack',target},defend={type:'defend'};
    const ready=id=>op.skills.some(x=>x.id===id&&x.ready);
    const cast=id=>({type:'skill',id,target,quality:1});
    const risk=u.hp<=u.maxHp*.4;
    const danger=enemiesOf(B,u).some(e=>e.rage>=RPG.CFG.RAGE_MAX);
    if(!priority&&foe&&aiDamage(u,foe,1,'void',true)>=foe.hp)return attack;
    if(s?.kind==='sword'&&!u.guardReady&&foe?.f?.classId==='assassin'&&u.f.level<3&&foe.sp>=20&&
       aiDamage(foe,s,.7,'slash',true)*2>=s.hp)return defend;
    const fasterThreat=enemiesOf(B,u).some(e=>e.rage>=RPG.CFG.RAGE_MAX&&eff(e,'spd')>eff(u,'spd'));
    if(danger&&!u.guardReady&&s?.kind!=='guard'&&(!op.ultimate.ready||!priority&&fasterThreat))return defend;
    if(op.ultimate.ready){
      const form=s?.kind||(risk||!foe?'guard':'sword');
      return {type:'ultimate',form,target,quality:1};
    }
    if(!s){
      const rival=foe?.f?.classId;
      if(ready('summonGuard')&&(risk||rival==='assassin'))return cast('summonGuard');
      // NPCs vary between rushing fusion and conserving stamina against casters.
      if((rival==='mage'||rival==='healer')&&(u.controller==='player'||B.round>1||rng()<.5)){
        if(rival==='mage'&&foe.f.level>=5&&ready('summonGuard'))return cast('summonGuard');
        if(rival==='healer'&&ready('summonSword'))return cast('summonSword');
      }
      if(ready('legion'))return cast('legion');
      if(ready('summonSword'))return cast('summonSword');
      if(ready('summonGuard'))return cast('summonGuard');
    }
    if(priority&&ready('legion')&&s?.kind!=='guard')return cast('legion');
    if(ready('fusion'))return cast('fusion');
    if(ready('legion')&&s?.kind!=='guard')return cast('legion');
    if(s?.kind==='guard'){
      if(danger&&ready('summonGuard'))return cast('summonGuard');
      if(ready('legion')&&!u.barrier)return cast('legion');
      if(foe&&u.sp>=15)return {...attack,style:'command'};
    }
    if(s?.kind==='sword'){
      if(risk&&ready('summonGuard')&&s.hp>s.maxHp*.4)return cast('summonGuard');
      if(foe&&ready('summonSword')&&(priority||!readyForFusion(u)||foe.hp<foe.maxHp*.35))return cast('summonSword');
    }
    if(!foe||!s&&u.sp<20||s&&s.kind!=='swordsman'&&readyForFusion(u)&&u.seals>=2&&u.sp<35)return defend;
    return attack;
  }
  function readyForFusion(u){return u.f.level>=5&&!u.cds.fusion;}

  function aiChoose(B,u){
    if(binder(u))return pactChoice(B,u);
    return B.distinct?aiChooseTactical(B,u):aiChooseLegacy(B,u);
  }
  function beginRound(B) {
    B.round++;
    B.units.forEach(function (u) { u.action = null; });
    // Plan both sides from the same start-of-round state, then commit together.
    // Enemy intent stays visible while the player chooses a command.
    const plans = B.units.filter(u => u.alive && u.controller === "ai" &&
      !u.isSummon && !u.st.paralyze && !u.st.stun).map(u => [u, aiChoose(B, u)]);
    plans.forEach(([u, action]) => {
      u.action = action;
      if(u.f.tiu && action.plan)u.openingPlan=action.plan;
    });
    const pending = B.units.filter(function (u) {
      return u.alive && !u.isSummon && u.controller === "player" && !u.st.paralyze && !u.st.stun;
    }).map(function (u) { return u.uid; });
    return { round: B.round, pending: pending };
  }
  /* Trả về {ok, reason} — kiểm tra hợp lệ trước khi nhận lệnh */
  function submit(B, uid, a) {
    const u = unit(B, uid);
    if (!u || !u.alive) return { ok: false, reason: "dead" };
    if (a.type === 'attack' && a.style && !attackChoices(B, u).some(s => s.id === a.style && s.ready)) return {ok:false, reason:'style'};
    if (a.type === "skill") {
      const s = RPG.getSkills(u.f).find(function (x) { return x.id === a.id; });
      if (!s || !s.unlocked) return { ok: false, reason: "locked" };
      if (liveSkill(B,u,s).blocked) return {ok:false,reason:'pact'};
      if (u.cds[s.id] > 0) return { ok: false, reason: "cooldown" };
      if (!canPay(u, s)) return { ok: false, reason: "sp" };
    } else if (a.type === "ultimate") {
      const ult = RPG.getUltimate(u.f);
      if (!ult.unlocked) return { ok: false, reason: "locked" };
      if(binder(u)&&a.form!=null&&!['sword','guard'].includes(a.form)&&a.form!==familiar(B,u)?.kind)return {ok:false,reason:'form'};
      if (u.rage < RPG.CFG.RAGE_MAX) return { ok: false, reason: "rage" };
    } else if (a.type === "item") {
      if (RPG.countItem(u.f, a.id) < 1) return { ok: false, reason: "noitem" };
    } else if (a.type !== "attack" && a.type !== "defend") return { ok: false, reason: "invalid" };
    u.action = a;
    return { ok: true };
  }

  function checkOver(B) {
    if (B.over) return;
    const alive = side => B.units.some(function (x) { return x.alive && x.side === side && !x.isSummon; });
    if (B.opts.loseOnPlayerDeath && B.playerUnit && !B.playerUnit.alive) { B.over = true; B.winner = "E"; }
    else if (!alive("E")) { B.over = true; B.winner = "A"; }
    else if (!alive("A")) { B.over = true; B.winner = "E"; }
    if (B.over) emit(B, B.winner === "A" ? "★ CHIẾN THẮNG!" : "✖ THẤT BẠI...", B.winner === "A" ? "good" : "danger", { type: "over", winner: B.winner });
  }

  function* endTurn(B, u) {
    if (!u.alive) return;
    if (u.st.burn) hit(B, null, u, u.st.burn.dmg, { dot: true, trueDmg: true, element: 'fire', label: "Cháy" });
    if (u.alive && u.st.poison) hit(B, null, u, u.st.poison.dmg * u.st.poison.stacks, { dot: true, trueDmg: true, element: 'poison', label: "Độc x" + u.st.poison.stacks });
    if (u.alive) {
      ["burn", "poison", "freeze", "stealth", "immune", "reflect"].forEach(function (k) {
        if (u.st[k] && tickTimed(u.st[k])) delete u.st[k];
      });
      u.mods = u.mods.filter(function (m) { return !tickTimed(m); });
      Object.keys(u.cds).forEach(function (k) { if (u.cds[k] > 0) u.cds[k]--; });
      gainSp(u, RPG.CFG.SP_REGEN + (u.isSummon ? 0 : RPG.equipBonus(u.f, "sp")));
      if (u.spirit) u.spirit.age++;
    }
    yield* flush(B);
  }

  /* Generator: mỗi .next() trả về 1 sự kiện {type, msg, cls, ...}. Kết thúc khi hết vòng. */
  function* roundGen(B) {
    if (B.over) return;
    emit(B, "— LƯỢT " + B.round + " —", "turn", { type: "round", round: B.round });
    yield* flush(B);
    // ---- The TIU đổi giai đoạn theo %HP: <=66% (Giai đoạn 2), <=33% (Giai đoạn 3: cuồng nộ) ----
    for (const t of B.units) {
      if (!t.alive || !t.f || !t.f.tiu) continue;
      const ratio = t.hp / t.maxHp, ph = ratio <= 0.33 ? 3 : (ratio <= 0.66 ? 2 : 1);
      if (ph > (t.phase || 1)) {
        t.phase = ph;
        const baseAtk = RPG.getStats(t.f).atk;
        if (ph === 2) {
          emit(B, "◎ THE TIU — GIAI ĐOẠN 2! Nó gào lên, các linh hồn bên trong trỗi dậy!", "danger");
          addMod(t, "atk", Math.round(baseAtk * 0.2), 99); t.rage = clamp(t.rage + 40, 0, RPG.CFG.RAGE_MAX);
        } else {
          emit(B, "◎ THE TIU — GIAI ĐOẠN 3: CUỒNG NỘ! Nó xé toạc mọi hiệu ứng xấu và dồn hết sức tàn!", "danger");
          cleanse(t); addMod(t, "atk", Math.round(baseAtk * 0.25), 99); addMod(t, "spd", 15, 99); t.rage = RPG.CFG.RAGE_MAX;
        }
        yield* flush(B);
      } else if ((t.phase || 1) >= 3 && t.rage < RPG.CFG.RAGE_MAX) {
        t.rage = clamp(t.rage + 15, 0, RPG.CFG.RAGE_MAX);   // cuồng nộ: tích Nộ nhanh -> Ultimate dồn dập
      }
    }
    const order = B.units.filter(function (u) { return u.alive; })
      .map(function (u) { return { u: u, k: eff(u, "spd") - (B.distinct && u.action && u.action.style === "heavy" ? 20 : 0) + rng() * 0.01 }; })
      .sort(function (a, b) { return b.k - a.k; }).map(function (x) { return x.u; });
    // Resolve a contract immediately after its owner, including changes of stance.
    for(const s of order.filter(s=>s.pact)){
      order.splice(order.indexOf(s),1);
      order.splice(order.indexOf(s.owner)+1,0,s);
    }
    order.forEach(function (u) { if (u.action && u.action.type === "defend") u.defending = true; });

    for (const u of order) {
      if (B.over) break;
      if (!u.alive) continue;
      // A slow guardian still protects against faster attackers next round.
      if(binder(u)){
        delete u.st.bastion;
        const s=familiar(B,u);
        if(s)delete s.st.bastion;
        if(u.st.protected&&--u.st.protected.turns<=0)delete u.st.protected;
      }
      if (u.st.paralyze || u.st.stun) {
        const k = u.st.paralyze ? "paralyze" : "stun";
        emit(B, u.name + (k === "paralyze" ? " bị Tê liệt" : " bị Choáng") + " — mất lượt!", "warn");
        if (--u.st[k].turns <= 0) delete u.st[k];
        yield* flush(B);
      } else {
        const a = u.action || aiChoose(B, u);
        yield* execAction(B, u, a);
        yield* flush(B);
      }
      checkOver(B); yield* flush(B);
      if (B.over) break;
      yield* endTurn(B, u);
      checkOver(B); yield* flush(B);
    }
    for(const u of B.units){
      u.defending=false;u.braced=false;u.action=null;
      if(!u.alive)continue;
      if(!B.over&&u.fusionTurns&&--u.fusionTurns===0)changeForm(B,u.owner,u.origin);
    }
    yield* flush(B);
    if (!B.over && B.round >= B.opts.maxRounds) {
      const pct = s => B.units.filter(function (x) { return x.side === s && !x.isSummon; }).reduce(function (a, x) { return a + x.hp / x.maxHp; }, 0);
      B.over = true; B.winner = pct("A") > pct("E") ? "A" : "E";
      emit(B, "Hết giờ — bên còn nhiều máu hơn chiến thắng.", "warn", { type: "over", winner: B.winner });
      yield* flush(B);
    }
  }

  /* Chạy trọn 1 vòng, không hoạt ảnh. dodgeFn(request) -> 0..1 (mặc định 1 = không né) */
  function runRound(B, dodgeFn) {
    const gen = roundGen(B), events = [];
    let r = gen.next();
    while (!r.done) {
      if (r.value.type === "dodgeRequest") r = gen.next(dodgeFn ? dodgeFn(r.value) : 1);
      else { events.push(r.value); r = gen.next(); }
    }
    return { events: events, over: B.over, winner: B.winner };
  }
  function autoBattle(B) {
    while (!B.over) {
      const info = beginRound(B);
      info.pending.forEach(function (uid) { submit(B, uid, aiChoose(B, unit(B, uid))); });
      runRound(B);
    }
    return B.winner;
  }

  /* Save between rounds. Fighter and summon-owner references are restored by ID. */
  function snapshot(B){
    const opts=Object.assign({},B.opts);delete opts.allies;delete opts.enemies;delete opts.rng;
    const units=B.units.map(u=>{
      const data=Object.assign({},u,{fighterId:u.f?u.f.id:null,ownerUid:u.owner?u.owner.uid:null});
      delete data.f;delete data.owner;return data;
    });
    return JSON.parse(JSON.stringify({v:1,opts,units,playerUid:B.playerUnit.uid,round:B.round,nextUid:B.nextUid,
      over:B.over,winner:B.winner,settled:B.settled,dodge:B.dodge,known:B.known,spellBreaker:B.spellBreaker,
      distinct:B.distinct,dialogues:B.dialogues,promises:B.promises,log:B.log.slice(-60)}));
  }
  function restore(data){
    const B=JSON.parse(JSON.stringify(data));delete B.v;
    B.units.forEach(u=>{
      u.f=u.fighterId?RPG.get(u.fighterId):null;delete u.fighterId;
      if(u.f){
        const stats=RPG.getStats(u.f),maxHp=stats.hp;
        u.base={atk:stats.atk,def:stats.def,spd:stats.spd};
        if(u.maxHp!==maxHp){u.hp=clamp(Math.round(u.hp/u.maxHp*maxHp),u.alive?1:0,maxHp);u.maxHp=maxHp;}
      }
    });
    B.units.forEach(u=>{if(u.ownerUid)u.owner=B.units.find(o=>o.uid===u.ownerUid);delete u.ownerUid;});
    // Old NPC battles could contain both a guard and a sword. Keep one contract.
    for(const u of B.units.filter(binder)){
      if(u.cds.manaTransfer!=null){u.cds.fusion=u.cds.manaTransfer;delete u.cds.manaTransfer;}
      const old=B.units.filter(s=>s.alive&&s.owner===u&&!s.pact);
      const first=old[0];
      if(!first)continue;
      const fused=old.length>1||first.kind==='swordsman';
      const ratio=old.reduce((n,s)=>n+s.hp,0)/old.reduce((n,s)=>n+s.maxHp,0);
      Object.assign(first,formStats(u,fused?'swordsman':first.kind,fused?'guard':null,u.voidActive,ratio));
      first.fusionTurns=fused&&!first.hasRage?3:0;
      first.base.def=Math.round(u.base.def*CC.SUMMON_DEF_PCT);
      for(const extra of old.slice(1)){extra.alive=false;extra.hp=0;}
    }
    B.playerUnit=B.units.find(u=>u.uid===B.playerUid);delete B.playerUid;
    B.opts.allies=B.units.filter(u=>!u.isSummon&&u.side==='A').map(u=>u.f);
    B.opts.enemies=B.units.filter(u=>!u.isSummon&&u.side==='E').map(u=>u.f);
    B.buf=[];return B;
  }
  function carryEnemies(B,data){
    const old=restore(data),mapping=new Map();
    old.units.filter(u=>!u.isSummon).forEach(u=>{
      const target=B.units.find(t=>t.side==='E'&&t.f.id===u.f.id);if(!target)return;
      const uid=target.uid;mapping.set(u.uid,target);
      Object.assign(target,u,{uid,side:'E',controller:'ai',action:null});
    });
    for(const target of mapping.values())for(const key of ['chainTarget','runeTarget','mark']){
      if(target[key])target[key]=mapping.get(target[key])?.uid||null;
    }
    old.units.filter(u=>u.isSummon&&u.alive).forEach(u=>{
      const owner=mapping.get(u.owner.uid);if(!owner)return;
      B.units.push(Object.assign({},u,{uid:'u'+B.nextUid++,owner,side:'E',action:null}));
    });
  }

  /* ----------------------------- QUYẾT TOÁN ----------------------------- */
  const mobLoss=drl=>Math.min(Math.max(0,drl-1),3);
  function surrenderLoss(B){
    const player=B.playerUnit.f;
    const foes=B.units.filter(u=>u.side==='E'&&!u.isSummon);
    let left=player.drl;
    if(foes.every(u=>u.f.mob))left-=mobLoss(left);
    else for(const {f} of foes){
      if(f.escapedOne)continue;
      left-=f.tiu?Math.min(left,RPG.CFG.TIU_PENALTY):RPG.duelPoints({isPlayer:true,drl:left}).lost;
    }
    // Đầu hàng luôn mất ít nhất 1 điểm nếu còn ĐRL, kể cả khi làm tròn về 0.
    return Math.min(player.drl,Math.max(1,player.drl-left));
  }
  function surrender(B){
    const u=B.playerUnit;
    if(B.over||B.settled||!B.round||!u?.f.isPlayer||u.controller!=='player'||!u.alive||u.action||u.st.stun||u.st.paralyze)return false;
    B.surrendered=true;
    B.over=true;
    B.winner='E';
    return true;
  }
  // Resume the same encounter before settlement. Enemy HP, cooldowns and summons stay intact.
  function rescueFriend(B,toby) {
    if(!B.opts.protectFriend || !B.over || B.winner!=='E' || B.surrendered || B.settled ||
       B.rescued || !toby?.alive || toby.id!=='TOBY' || !B.units.some(u=>u.side==='E' && u.f?.mob && u.alive))return false;
    let mate=B.units.find(u=>u.side==='A' && u.f===toby);
    if(!mate){
      mate=makeUnit(B,toby,'A');
      B.opts.allies=[...B.opts.allies,toby];
    }
    for(const u of [B.playerUnit,mate]){
      u.alive=true;
      u.hp=Math.max(u.hp,Math.ceil(u.maxHp/2));
      cleanse(u);
    }
    B.rescued=true;
    B.over=false;
    B.winner=null;
    B.opts.maxRounds=Math.max(B.opts.maxRounds,B.round+10);
    return true;
  }
  // Điểm mỗi đối thủ được tính bằng RPG.resolveDuel.
  function settle(B) {
    if (!B.over || B.settled) return null;
    B.settled = true;
    const relationships = B.distinct ? settlePromises(B) : [];
    // Ghi lại HP sau trận (người thua kiệt sức còn 1 HP). Làm TRƯỚC khi cộng EXP để bonus lên cấp được tính.
    B.units.forEach(function (u) { if (!u.isSummon && u.f) u.f.hp = Math.max(1, Math.min(u.f.maxHp, u.hp)); });
    const pf = B.playerUnit.f;
    const foes = B.units.filter(function (u) { return u.side === "E" && !u.isSummon; }).map(function (u) { return u.f; });
    const mates = B.units.filter(function (u) { return u.side === "A" && !u.isSummon && u.f !== pf; }).map(function (u) { return u.f; });
    const out = { winner: B.winner, duels: [], allyExp: [], relationships: relationships };
    // Carry odd points across opponents so rounding happens once per battle.
    const total = { drl: 0, tainted: 0, exp: 0 };
    function playerShare(key, amount) {
      if (!mates.length) return amount;
      const before = Math.ceil(total[key] / 2);
      total[key] += amount;
      return Math.ceil(total[key] / 2) - before;
    }
    function payAllies() {
      // The peace ending can bring two allies. They share the NPC half.
      mates.forEach((m, i) => {
        const part = key => Math.floor((Math.floor(total[key] / 2) + i) / mates.length);
        const drl = part('drl'), tainted = part('tainted');
        m.drl += drl;
        if (tainted) RPG.addTainted(m, tainted);
        out.allyExp.push({ id: m.id, drl, tainted, exp: RPG.addExp(m, part('exp')) });
      });
    }
    if(B.opts.challenge&&B.winner==='A'&&pf.isPlayer){
      for(const f of foes.filter(f=>RPG.NPC_ROSTER.some(n=>n.id===f.id))){
        const before=f.trust||0;f.trust=Math.max(0,before-1);
        out.relationships.push('💔 Thắng khiêu chiến '+f.name+': −'+(before-f.trust)+' Tin tưởng (còn '+f.trust+'/'+RPG.CFG.TRUST_MAX+').');
      }
    }
    if (foes.length === 1 && foes[0].escapedOne) {
      const won = B.winner === "A";
      const resolved = RPG.resolveEscapedOne(pf, won);
      const lost=B.surrendered?surrenderLoss(B):0;
      pf.drl-=lost;
      out.duels.push({ escapedOne: true, won: won, lost, reward: resolved && won ? "escaped_will" : null });
      return out;
    }
    if (B.winner === "A") out.darkDetermination = RPG.recordFirstNightWins(pf, foes.map(function (f) { return f.id; }), B.opts.chapter, B.opts.night);
    if (foes.length && foes.every(function (e) { return e.mob; })) {   // trận với quái / mini-boss
      if (B.winner === "A") {
        let expSum = 0, drl = 0; const drops = {};
        foes.forEach(function (e) {
          expSum += e.minion ? 6 : 30 + 8 * pf.level;
          if (!e.minion) { drl += e.rewardDrl || 0; Object.keys(e.drops || {}).forEach(function (k) { drops[k] = (drops[k] || 0) + e.drops[k]; }); }
        });
        const exp = RPG.addExp(pf, playerShare('exp', expSum));
        drl = playerShare('drl', drl);
        pf.drl += drl; Object.keys(drops).forEach(function (k) { RPG.addComponent(pf, k, drops[k]); });
        out.duels.push({ mob: true, winnerId: pf.id, loserId: foes[0].id, mobName: foes[0].name, drl: drl, lost: 0, exp: exp, drops: drops, pieces: [] });
        payAllies();
      } else {
        const lost = B.surrendered?surrenderLoss(B):mobLoss(pf.drl); pf.drl -= lost;
        out.duels.push({ mob: true, winnerId: foes[0].id, loserId: pf.id, mobName: foes[0].name, drl: 0, lost: lost, exp: { gained: 0, unlocked: [], levelsGained: [] }, drops: {}, pieces: [] });
      }
      return out;
    }
    if (B.winner === "A") {
      foes.forEach(function (e) {
        if (e.tiu) {   // thắng The TIU: không cướp ĐRL, nhận ĐRL VẤY BẨN + EXP
          const exp = RPG.addExp(pf, playerShare('exp', 40 + 15 * pf.level));
          const tainted = playerShare('tainted', RPG.CFG.TIU_TAINTED_WIN);
          RPG.addTainted(pf, tainted);
          if (!B.opts.final) out.darkCore = RPG.awardDarkCore(pf);
          out.duels.push({ tiu: true, winnerId: pf.id, loserId: "TIU", drl: 0, lost: 0, tainted, exp: exp, pieces: [], loot: null });
          return;
        }
        const r = RPG.resolveDuel(pf, e, playerShare); r.loot = RPG.lootRandomItem(e, pf); out.duels.push(r);
      });
      payAllies();
    } else {
      const before=pf.drl;
      foes.forEach(function (e) {
        if (e.tiu) {   // thua The TIU: mất ĐRL như cũ (TIU_PENALTY)
          out.duels.push({ tiu: true, winnerId: "TIU", loserId: pf.id, drl: 0, lost: RPG.tiuPenalty(pf), tainted: 0, exp: { gained: 0, unlocked: [], levelsGained: [] }, pieces: [] });
          return;
        }
        out.duels.push(RPG.resolveDuel(e, pf));
      });
      if(B.surrendered&&before>0&&pf.drl===before){
        pf.drl--;
        out.duels[0].lost++;
      }
    }
    return out;
  }

  const api = {
    attackChoices: attackChoices, previewAction, pactChoice, dialogue: dialogue, chooseDialogue: chooseDialogue,
    CC: CC, create: create, betrayalHP: betrayalHP, unit: unit, options: options, beginRound: beginRound, submit: submit,
    roundGen: roundGen, runRound: runRound, autoBattle: autoBattle, settle: settle, surrender, surrenderLoss, rescueFriend,
    aiChoose: aiChoose, legalTargets: legalTargets, calcDamage: calcDamage, eff: eff, snapshot, restore, carryEnemies,
    setRng: function (fn) { rng = fn || Math.random; }
  };
  global.RPGCombat = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
