'use strict';
/* ============================================================
   中途岛 1942 — 战役模拟核心
   比例：1 单位 = 100 米；时间单位 = 游戏分钟；开局 6 月 4 日 04:30
   ============================================================ */
const KN = 0.3087, NMI = 18.52, D2R = Math.PI / 180, T0 = 270, END_T = 1200;
var S = null;
var FX = { boom() {}, splash() {}, flak() {}, down() {}, muzzle() {} };
var UI = { msg() {} };

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function dist(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
function brg(a, b) { return Math.atan2(b.x - a.x, -(b.z - a.z)); }
function brgDeg(a, b) { return ((brg(a, b) / D2R) + 360) % 360; }
function polar(o, deg, d) { const r = deg * D2R; return { x: o.x + Math.sin(r) * d, z: o.z - Math.cos(r) * d }; }
function angDiff(a, b) { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; }
function rnd(a, b) { return a + (b - a) * Math.random(); }
function rollN(e) { const f = Math.floor(e); return f + (Math.random() < e - f ? 1 : 0); }
function isNight(t) { const m = t % 1440; return m < 255 || m > 1185; }
function fmtT(t) { const d = (S && S.scn === 'pursuit') ? (S.day0 + Math.floor(t / 1440)) + '日 ' : ''; t = t % 1440; const h = Math.floor(t / 60), m = Math.floor(t % 60); return d + (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
}
function fmtT_old(t) { const h = Math.floor(t / 60), m = Math.floor(t % 60); return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; }
function foeOf(side) { return side === 'US' ? 'JP' : 'US'; }

/* ---------- 机型 ---------- */
const PT = {
  A6M: { n: '零战', full: '零式舰上战斗机二一型', role: 'F', spd: 180, air: 1.3, end: 400 },
  D3A: { n: '九九舰爆', full: '九九式舰上爆击机', role: 'DB', spd: 150, hit: .26, dmg: 17, end: 300, def: .012 },
  B5N: { n: '九七舰攻', full: '九七式舰上攻击机', role: 'TB', spd: 140, hit: .2, dmg: 40, end: 300, def: .008 },
  E13: { n: '水侦', full: '零式水上侦察机', role: 'S', spd: 120, end: 600, def: .005 },
  F4F: { n: 'F4F野猫', full: 'F4F-4 野猫式战斗机', role: 'F', spd: 165, air: 1.0, end: 150 },
  SBD: { n: 'SBD无畏', full: 'SBD-3 无畏式俯冲轰炸机', role: 'DB', spd: 140, hit: .2, dmg: 27, end: 300, def: .016 },
  TBD: { n: 'TBD蹂躏者', full: 'TBD-1 蹂躏者式鱼雷机', role: 'TB', spd: 105, hit: .045, dmg: 34, end: 200, def: .008 },
  F2A: { n: 'F2A水牛', full: 'F2A-3 水牛 / F4F-3（陆战队）', role: 'F', spd: 150, air: .65, end: 160 },
  SB2U: { n: '陆战队俯轰', full: 'SBD-2 / SB2U-3（陆战队 VMSB-241）', role: 'DB', spd: 130, hit: .006, dmg: 16, end: 300, def: .01 },
  TBF: { n: 'TBF/B-26', full: 'TBF-1 复仇者 / B-26 掠夺者（挂鱼雷）', role: 'TB', spd: 170, hit: .02, dmg: 34, end: 300, def: .014 },
  B17: { n: 'B-17', full: 'B-17E 飞行堡垒（高空水平轰炸）', role: 'LB', spd: 160, hit: .004, dmg: 15, end: 600, def: .03, high: true },
  PBY: { n: 'PBY', full: 'PBY-5 卡塔琳娜水上巡逻机', role: 'S', spd: 105, end: 900, def: .006 }
};
const ROLE_N = { F: '战斗机', DB: '俯冲轰炸机', TB: '鱼雷机', LB: '水平轰炸机', S: '侦察机' };
const CLS = {
  CV: { n: '航空母舰', aa: { US: .5, JP: .25 }, gun: .4, rng: 110, size: 1, w: 100, pts: 100 },
  BB: { n: '战列舰', aa: { US: .4, JP: .3 }, gun: 8, rng: 300, size: .9, w: 30, pts: 40 },
  CA: { n: '重巡洋舰', aa: { US: .35, JP: .2 }, gun: 5, rng: 250, size: .7, w: 20, pts: 25 },
  CL: { n: '轻巡洋舰', aa: { US: .8, JP: .12 }, gun: 2.5, rng: 180, size: .55, w: 10, pts: 15 },
  DD: { n: '驱逐舰', aa: { US: .15, JP: .06 }, gun: 1.5, rng: 140, size: .4, w: 5, pts: 8 },
  SS: { n: '潜艇', aa: { US: 0, JP: 0 }, gun: 0, rng: 0, size: .3, w: 3, pts: 8 },
  AB: { n: '航空基地', size: 1.5, w: 0, pts: 60 }
};
const MID = { x: 0, z: 0 };

function msg(side, text, ref, lvl) {
  const m = { t: S.T, text, x: ref ? ref.x : null, z: ref ? ref.z : null, lvl: lvl || 0, side };
  S.msgs.push(m);
  if (side == null || side === S.player) UI.msg(m);
}
function seenNow(u, side) { const k = u.seen[side]; return !!k && S.T - k.t < 1.2; }
function canLand(h) { return !h.dead && (h.isBase ? h.hp > 25 : !h.deckOut); }
function canOp(h) { return !h.dead && (h.isBase ? h.hp > 35 : !h.deckOut); }

/* ---------- 开局：历史编制 ---------- */
function ring(n, r, i, off) { const a = (off || 0) + i * 2 * Math.PI / n; return { r: Math.sin(a) * r, f: Math.cos(a) * r }; }
function mkGroup(id, name, side, pos, hdgDeg, spd, solo) {
  const g = { id, name, side, x: pos.x, z: pos.z, hdg: hdgDeg * D2R, spd, spdEff: spd, cur: spd, dest: null, ships: [], solo: !!solo };
  S.groups[id] = g; return g;
}
function mkShip(g, name, cls, len, spd, hp, slot, ex) {
  ex = ex || {};
  const C = CLS[cls], side = g.side, c = Math.cos(g.hdg), sn = Math.sin(g.hdg);
  const s = {
    id: 's' + S.ships.length, name, side, cls, grp: g.id, len, slot,
    x: g.x + slot.r * c + slot.f * sn, z: g.z + slot.r * sn - slot.f * c, hdg: g.hdg, spd: g.spd, maxSpd: spd, cap: spd,
    hp, maxHp: hp, fire: 0, flood: 0, dead: false, isCV: cls === 'CV', aa: ex.aa || C.aa[side], gun: C.gun, rng: C.rng,
    gunAt: T0 + rnd(0, 1), torpN: (cls === 'DD' || (side === 'JP' && (cls === 'CL' || cls === 'CA'))) ? 2 : 0, torpAt: 0,
    detached: false, autoDet: false, dest: null, hunt: null, seen: {}, ever: {}, note: ex.note || '', variant: ex.variant || ''
  };
  if (cls === 'CV') {
    s.air = {}; for (const k in ex.air) s.air[k] = { ready: ex.air[k], svc: [] };
    s.fType = side === 'US' ? 'F4F' : 'A6M'; s.capTarget = 6; s.capAt = 0; s.deckFreeAt = 0; s.pending = [];
    s.deckOut = false; s.deckRepairAt = 0; s.ord = 'torp'; s.ordNext = null; s.ordUntil = 0; s.isl = ex.isl || 1;
  }
  if (cls === 'SS') s.sub = { sm: true, tgt: null, reloadAt: 0, torps: ex.torps || 16, revealUntil: 0 };
  g.ships.push(s); S.ships.push(s); return s;
}

function newGame(player, scn) {
  if (scn === 'pursuit') return newPursuit(player);
  S = {
    T: T0, player, ships: [], flights: [], torps: [], groups: {}, msgs: [], sched: [],
    score: { US: { lostAC: 0 }, JP: { lostAC: 0 } }, fid: 0, sid: 0, over: false, result: null,
    ai: { US: { nextScout: T0 + 240 }, JP: { nextScout: T0 + 255, mid2: 0 } }, warned: {}, detAt: 0, aiAt: 0, endAt: 0, autoBoth: false, scn: 'midway', day0: 4, endT: END_T
  };
  /* 中途岛基地：VMF-221、VMSB-241、TBF 分遣队、B-26、B-17、PBY */
  const b = {
    id: 'MID', name: '中途岛', side: 'US', cls: 'AB', isBase: true, x: 0, z: 0, hdg: 0, spd: 0, hp: 100, maxHp: 100, fire: 0, dead: false, aa: 1.3,
    air: { F2A: { ready: 26, svc: [] }, SB2U: { ready: 27, svc: [] }, TBF: { ready: 10, svc: [] }, B17: { ready: 15, svc: [] }, PBY: { ready: 6, svc: [] } },
    fType: 'F2A', capTarget: 0, capAt: 0, deckFreeAt: 0, pending: [], seen: {}, ever: {}, note: '东岛机场 · 陆战队第 22 航空大队'
  };
  S.base = b; S.ships.push(b);

  /* ===== 日本：第一机动部队（南云忠一）===== */
  const kb = mkGroup('KB', '第一机动部队', 'JP', polar(MID, 320, 240 * NMI), 135, 24);
  kb.dest = polar(MID, 320, 110 * NMI);
  const akagi = mkShip(kb, '赤城', 'CV', 260, 31, 100, { r: 32, f: 32 }, { isl: -1, air: { A6M: 9, D3A: 0, B5N: 18 }, note: '旗舰 · 第一航空战队' });
  const kaga = mkShip(kb, '加贺', 'CV', 248, 28, 110, { r: 32, f: -34 }, { isl: 1, air: { A6M: 9, D3A: 0, B5N: 27 }, note: '第一航空战队' });
  const hiryu = mkShip(kb, '飞龙', 'CV', 227, 34, 80, { r: -32, f: 32 }, { isl: -1, air: { A6M: 9, D3A: 18, B5N: 0 }, note: '第二航空战队旗舰（山口多闻）' });
  const soryu = mkShip(kb, '苍龙', 'CV', 227, 34, 75, { r: -32, f: -34 }, { isl: 1, air: { A6M: 9, D3A: 18, B5N: 0 }, note: '第二航空战队' });
  const haruna = mkShip(kb, '榛名', 'BB', 222, 30, 160, { r: -85, f: -50 }, { note: '第三战队' });
  mkShip(kb, '雾岛', 'BB', 222, 30, 160, { r: 85, f: -50 }, { note: '第三战队' });
  const tone = mkShip(kb, '利根', 'CA', 201, 35, 85, { r: -85, f: 60 }, { variant: 'tone', note: '第八战队 · 水侦母舰' });
  const chikuma = mkShip(kb, '筑摩', 'CA', 201, 35, 85, { r: 85, f: 60 }, { variant: 'tone', note: '第八战队' });
  mkShip(kb, '长良', 'CL', 163, 36, 50, { r: 0, f: 115 }, { note: '第十战队旗舰' });
  ['野分', '岚', '萩风', '舞风', '风云', '夕云', '卷云', '浦风', '矶风', '谷风', '滨风'].forEach((n, i) =>
    mkShip(kb, n, 'DD', 118, 35, 28, ring(11, 150, i, .28)));
  const i168 = mkGroup('I168', '伊-168', 'JP', polar(MID, 200, 14 * NMI), 20, 6, true);
  mkShip(i168, '伊-168', 'SS', 105, 20, 24, { r: 0, f: 0 }, { torps: 16, note: '海大六型 · 田边弥八少佐' });

  /* ===== 美国：第 16 / 17 特混舰队 ===== */
  const p16 = polar(MID, 15, 278 * NMI);
  const tf16 = mkGroup('TF16', '第16特混舰队', 'US', p16, 225, 15);
  mkShip(tf16, '企业', 'CV', 247, 32, 120, { r: -34, f: 0 }, { air: { F4F: 27, SBD: 37, TBD: 14 }, note: 'CV-6 · 旗舰（斯普鲁恩斯）' });
  mkShip(tf16, '大黄蜂', 'CV', 247, 32, 120, { r: 34, f: 0 }, { air: { F4F: 27, SBD: 37, TBD: 15 }, note: 'CV-8' });
  ['新奥尔良', '明尼阿波利斯', '文森斯', '北安普敦', '彭萨科拉'].forEach((n, i) => mkShip(tf16, n, 'CA', 179, 32, 85, ring(6, 85, i, .5)));
  mkShip(tf16, '亚特兰大', 'CL', 165, 32, 50, ring(6, 85, 5, .5), { note: 'CL-51 防空巡洋舰' });
  ['菲尔普斯', '沃登', '莫纳汉', '艾尔文', '鲍尔奇', '康宁汉', '贝纳姆', '艾利特', '莫里'].forEach((n, i) =>
    mkShip(tf16, n, 'DD', 104, 36, 26, ring(9, 140, i, .2)));
  const tf17 = mkGroup('TF17', '第17特混舰队', 'US', polar(p16, 40, 12 * NMI), 225, 15);
  mkShip(tf17, '约克城', 'CV', 247, 32, 120, { r: 0, f: 0 }, { air: { F4F: 25, SBD: 37, TBD: 13 }, note: 'CV-5 · 旗舰（弗莱彻）' });
  mkShip(tf17, '阿斯托利亚', 'CA', 179, 32, 85, { r: -60, f: 10 });
  mkShip(tf17, '波特兰', 'CA', 186, 32, 85, { r: 60, f: 10 });
  ['哈曼', '休斯', '莫里斯', '安德森', '拉塞尔'].forEach((n, i) => mkShip(tf17, n, 'DD', 106, 36, 26, ring(5, 110, i, .3)));
  const naut = mkGroup('NAUT', '鹦鹉螺', 'US', polar(MID, 320, 150 * NMI), 320, 6, true);
  mkShip(naut, '鹦鹉螺', 'SS', 113, 17, 26, { r: 0, f: 0 }, { torps: 24, note: 'SS-168 · 布罗克曼少校' });

  /* ----- 04:30 第一次攻击队（友永丈市）已起飞：零战36 · 九九舰爆36 · 九七舰攻36（陆用炸弹） ----- */
  const sid = ++S.sid;
  [[akagi, 'D3A'], [kaga, 'D3A'], [hiryu, 'B5N'], [soryu, 'B5N']].forEach(([c, k]) => {
    const bf = spawnFlight(c, k, 9, 'strike', { target: b, sid, spd: 140, alt: 30, ord: k === 'B5N' ? 'land' : null });
    spawnFlight(c, k, 9, 'strike', { target: b, sid, spd: 140, alt: 30, ord: k === 'B5N' ? 'land' : null });
    spawnFlight(c, 'A6M', 9, 'escort', { leader: bf, sid, spd: 140, alt: 38 });
  });
  /* ----- 日方索敌线：赤城/加贺舰攻各 1、利根/筑摩水侦各 2、榛名水侦 1；利根 4 号机晚 30 分钟 ----- */
  const sc = (home, type, deg, o) => { const p1 = polar(home, deg, 300 * NMI), p2 = polar(p1, deg - 90, 60 * NMI); spawnFlight(home, type, 1, 'scout', Object.assign({ wp: [p1, p2], alt: 20 }, o || {})); };
  sc(akagi, 'B5N', 181); sc(kaga, 'B5N', 158); sc(tone, 'E13', 123); sc(chikuma, 'E13', 77, { cloud: true }); sc(chikuma, 'E13', 54); sc(haruna, 'E13', 31);
  S.sched.push({ t: T0 + 30, fn: () => { if (!tone.dead) { const q1 = polar(tone, 96, 215 * NMI); spawnFlight(tone, 'E13', 1, 'scout', { wp: [q1, polar(q1, 5, 130 * NMI)], alt: 20 }); msg('JP', '利根 4 号水侦因弹射器故障延迟 30 分钟，现已起飞（索敌线 100°）', tone); } } });
  /* ----- 美方：中途岛 PBY 扇形搜索 ----- */
  for (let d = 250; d <= 380; d += 13) {
    const st = polar(MID, d % 360, 40 * NMI), p1 = polar(MID, d % 360, 420 * NMI), p2 = polar(p1, d + 90, 40 * NMI);
    spawnFlight(b, 'PBY', 1, 'scout', { x: st.x, z: st.z, alt: 20, wp: [p1, p2], hdg: (d % 360) * D2R });
  }
  msg('JP', '6月4日 04:30 —— 第一次攻击队 108 机已起飞，目标中途岛。第二波在机库以对舰兵装待命。', kb);
  msg('US', '6月4日 04:30 —— PBY 已从中途岛起飞搜索西北方向。情报判断敌航母将自西北接近。', MID);
  return S;
}

/* ---------- 飞行队 ---------- */
function spawnFlight(c, type, n, mission, o) {
  const pt = PT[type];
  const f = {
    id: ++S.fid, isFlight: true, side: c.side, type, n, n0: n, x: c.x + rnd(-5, 5), z: c.z + rnd(-5, 5), alt: 3, hdg: c.hdg || 0, spd: pt.spd,
    home: c, mission, state: 'out', target: null, nav: null, sid: 0, leader: null, ord: null,
    fuel: mission === 'cap' ? Math.min(pt.end, 150) : pt.end, ammo: pt.role === 'F' ? (type === 'A6M' ? 5 : 4.5) : 0, lowUntil: 0,
    intercept: null, engT: -99, atk: null, searchT: 0, seen: {}, orb: rnd(0, 6.28), wp: null, shadow: null, shadowT: 0,
    scanAt: 0, pitch: 0, dead: false, cloud: false, astray: null
  };
  Object.assign(f, o || {});
  S.flights.push(f); return f;
}
function loseP(f, k) {
  k = Math.min(k, f.n); if (k <= 0) return;
  f.n -= k; S.score[f.side].lostAC += k;
  for (let i = 0; i < k; i++) FX.down(f);
  if (f.n <= 0) f.dead = true;
}
function fly(f, x, z, sp, dt) {
  const dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, -dz);
  if (d < 30) f.hdg = want; else f.hdg += clamp(angDiff(f.hdg, want), -3.5 * dt, 3.5 * dt);
  const st = Math.min(sp * KN * dt, d); f.x += Math.sin(f.hdg) * st; f.z -= Math.cos(f.hdg) * st; return d - st;
}
function bingo(f) { const h = f.home; if (!h || h.dead) return f.fuel < 40; return f.fuel < dist(f, h) / (f.spd * KN) + 12; }
function altHome(f) {
  const land = ['B17', 'PBY', 'F2A', 'SB2U', 'TBF'].includes(f.type); let best = null, bd = 1e9;
  for (const s of S.ships) {
    if (s.side !== f.side || !s.air || !canLand(s)) continue;
    if (land && !s.isBase) continue; if (f.type === 'E13') continue;
    const d = dist(f, s); if (d < bd) { bd = d; best = s; }
  }
  return best;
}
function landFlight(f, h) {
  const role = PT[f.type].role, a = h.air[f.type] || (h.air[f.type] = { ready: 0, svc: [] });
  a.svc.push({ n: f.n, t: S.T + (f.mission0 === 'cap' ? 18 : role === 'F' ? 25 : f.mission0 === 'scout' ? 30 : (h.side === 'US' ? 50 : 42)) });
  if (!h.isBase) h.deckFreeAt = Math.max(h.deckFreeAt, S.T) + .3 * f.n;
  f.dead = true; f.landed = true;
}
function goHome(f) { if (f.mission !== 'rtb') { f.mission0 = f.mission0 || f.mission; f.mission = 'rtb'; f.state = 'rtb'; f.intercept = null; f.atk = null; f.pitch = 0; } }

function updFlight(f, dt) {
  const pt = PT[f.type]; f.fuel -= dt;
  if (f.fuel <= 0) {
    S.score[f.side].lostAC += f.n; f.dead = true;
    msg(f.side, `${pt.n}×${f.n} 燃油耗尽，海上迫降`, f, 1); FX.splash(f.x, f.z, 1.5); return;
  }
  let tAlt = pt.high ? 60 : pt.role === 'F' ? 48 : pt.role === 'TB' ? 30 : pt.role === 'S' ? 22 : 42, manual = false;
  switch (f.mission) {
    case 'rtb': {
      let h = f.home;
      if (h && !h.dead && !h.air) { if (fly(f, h.x, h.z, f.spd, dt) < 14) { f.dead = true; f.landed = true; } tAlt = 12; break; }
      if (!h || !canLand(h)) { const a = altHome(f); if (a && a !== h) { f.home = h = a; } }
      if (!h || h.dead) { f.hdg += 1.2 * dt; break; }
      const d = fly(f, h.x, h.z, f.spd, dt);
      if (d < 220) tAlt = 12;
      if (d < 14) {
        if (canLand(h) && (h.isBase || f.mission0 === 'cap' || (S.T >= h.deckFreeAt && !h.pending.length))) landFlight(f, h);
        else { f.orb += 1.4 * dt; f.x = h.x + Math.sin(f.orb) * 12; f.z = h.z - Math.cos(f.orb) * 12; f.hdg = f.orb + Math.PI / 2; }
      }
      break;
    }
    case 'cap': {
      const h = f.home, leash = h.isBase ? 480 : (f.side === 'US' ? 450 : 260);
      const b = f.intercept;
      if (b && (b.dead || dist(b, h) > leash * 1.5)) f.intercept = null;
      if (f.ammo <= 0 || bingo(f)) { goHome(f); break; }
      if (!f.intercept && S.T >= f.scanAt) { f.scanAt = S.T + .4; f.intercept = pickBandit(f, h, leash); }
      if (f.intercept) { chase(f, f.intercept, dt); manual = true; }
      else { f.orb += .5 * dt; const px = h.x + Math.sin(f.orb) * 55, pz = h.z - Math.cos(f.orb) * 55; fly(f, px, pz, f.spd * .8, dt); }
      break;
    }
    case 'escort': {
      let L = f.leader;
      if (!L || L.dead || L.mission === 'rtb') {
        L = S.flights.find(o => o.sid === f.sid && o.side === f.side && !o.dead && o.mission === 'strike');
        if (!L) { goHome(f); break; } f.leader = L;
      }
      if (f.ammo <= 0 || bingo(f)) { goHome(f); break; }
      const b = f.intercept;
      if (b && (b.dead || dist(b, L) > 140)) f.intercept = null;
      if (!f.intercept && S.T >= f.scanAt) {
        f.scanAt = S.T + .4; let best = null, bs = -1e9;
        for (const e of S.flights) {
          if (e.side === f.side || e.dead || PT[e.type].role !== 'F') continue;
          const d = dist(e, L); if (d > 90) continue;
          const sc = -d + (e.intercept && e.intercept.sid === f.sid ? 80 : 0); if (sc > bs) { bs = sc; best = e; }
        }
        f.intercept = best;
      }
      if (f.intercept) { chase(f, f.intercept, dt); manual = true; }
      else { fly(f, L.x + Math.sin(L.hdg) * 6, L.z - Math.cos(L.hdg) * 6, Math.max(f.spd, L.spd * 1.15), dt); tAlt = L.alt + 7; }
      break;
    }
    case 'scout': {
      if (bingo(f)) { goHome(f); break; }
      if (f.shadow) {
        const c = f.shadow; f.shadowT += dt;
        if (c.dead || f.shadowT > 100) { f.shadow = null; goHome(f); break; }
        f.orb += .12 * dt; fly(f, c.x + Math.sin(f.orb) * 330, c.z - Math.cos(f.orb) * 330, f.spd, dt);
      } else {
        const w = f.wp && f.wp[0]; if (!w) { goHome(f); break; }
        if (fly(f, w.x, w.z, f.spd, dt) < 20) f.wp.shift();
      }
      break;
    }
    case 'strike': manual = updStrike(f, dt); break;
  }
  if (!manual && !f.dead) f.alt += clamp(tAlt - f.alt, -30 * dt, 30 * dt);
}
function pickBandit(f, h, leash) {
  let best = null, bs = -1e9;
  for (const e of S.flights) {
    if (e.side === f.side || e.dead || !seenNow(e, f.side)) continue;
    if (dist(e, h) > leash) continue;
    const r = PT[e.type].role; let sc = (r === 'F' ? 30 : e.mission === 'scout' ? 5 : 100) - dist(e, f) * .15;
    let asg = 0; for (const o of S.flights) if (o.intercept === e && o !== f) asg += o.n;
    sc -= asg / Math.max(1, e.n) * 60; if (e.mission === 'rtb' && r !== 'F') sc -= 50; if (f.lowUntil > S.T && e.alt > 25) sc -= 90;
    if (sc > bs) { bs = sc; best = e; }
  }
  return bs > -40 ? best : null;
}
function chase(f, b, dt) {
  const d = fly(f, b.x, b.z, f.spd * 1.25, dt);
  f.alt += clamp(b.alt + 2 - f.alt, -60 * dt, 60 * dt);
  if (d < 10) combat(f, b, dt);
}
function combat(A, B, dt) {
  const a = PT[A.type], b = PT[B.type]; let kA, kB;
  A.engT = B.engT = S.T; A.ammo -= dt;
  if (b.role === 'F') {
    kA = A.n * .05 * (a.air / b.air) * dt; kB = B.n * .05 * (b.air / a.air) * dt * .7; B.ammo -= dt * .7;
    if ((B.mission === 'cap' || B.mission === 'escort') && (!B.intercept || Math.random() < .6 * dt)) B.intercept = A;
  } else {
    const rate = b.high ? .012 : B.mission === 'scout' ? .03 : b.role === 'TB' ? .16 : .12; if (B.alt < 12) A.lowUntil = S.T + 7;
    kA = A.n * rate * a.air * dt; kB = B.n * (b.def || .01) * dt;
  }
  loseP(B, rollN(kA)); loseP(A, rollN(kB));
}

/* ---------- 攻击队 ---------- */
function updStrike(f, dt) {
  if (f.state === 'attack') { doAttack(f, dt); return true; }
  const tg = f.target;
  if (tg.isBase) { if (fly(f, tg.x, tg.z, f.spd, dt) < 200) { f.state = 'attack'; f.atk = { tgt: tg, ph: 0, t: 0 }; } return false; }
  if (S.T >= f.scanAt) {
    f.scanAt = S.T + .5; const c = pickShip(f);
    if (c) {
      if (!c.isCV && !f.lookT && f.target.isCV && !f.target.dead) { f.lookT = S.T + 9; f.astray = null; const h = Math.atan2(c.x - f.x, -(c.z - f.z)); f.pull = { x: c.x + Math.sin(h) * 170, z: c.z - Math.cos(h) * 170 }; f.state = 'out'; }
      if (c.isCV || !f.lookT || S.T >= f.lookT) { f.state = 'attack'; f.atk = { tgt: c, ph: 0, t: 0 }; return false; }
    }
  }
  if (f.state === 'out') {
    const k = tg.seen[f.side]; const p = (f.lookT && S.T < f.lookT && f.pull) || f.astray || k || f.nav || f.home; f.nav = { x: p.x, z: p.z };
    if (fly(f, p.x, p.z, f.spd, dt) < 40) { f.state = 'search'; f.searchT = 28; f.si = 0; f.sc = { x: p.x, z: p.z }; f.sa = (k && k.hdg != null) ? k.hdg : rnd(0, 6.28); }
  } else {
    f.searchT -= dt;
    if (f.searchT <= 0 || bingo(f)) { msg(f.side, `${PT[f.type].n}×${f.n} 在预定海域未发现敌舰，返航`, f, 1); goHome(f); return false; }
    const ang = f.sa + f.si * 2.1, R = 180 + f.si * 90;
    if (fly(f, f.sc.x + Math.sin(ang) * R, f.sc.z - Math.cos(ang) * R, f.spd, dt) < 25) f.si++;
  }
  if (bingo(f) && f.fuel < 60) goHome(f);
  return false;
}
function pickShip(f) {
  let best = null, bs = -1e9;
  for (const s of S.ships) {
    if (s.side === f.side || s.dead || s.isBase || (s.sub && s.sub.sm) || !seenNow(s, f.side)) continue;
    const d = dist(s, f); if (d > 340) continue;
    let asg = 0; for (const o of S.flights) if (o.atk && o.atk.tgt === s && o !== f && PT[o.type].role === PT[f.type].role) asg++;
    const sc = CLS[s.cls].w - asg * 7 - (s.isCV && s.fire > 8 ? 55 : 0) + (s === f.target ? 5 : 0) - d * .12;
    if (sc > bs) { bs = sc; best = s; }
  }
  return best;
}
function aaAt(f, tg) {
  let a = 0;
  if (tg.isBase) return dist(f, tg) < 110 ? tg.aa * (tg.hp / 100 * .6 + .4) : 0;
  for (const s of S.ships) { if (s.side === f.side || s.dead || s.isBase || s.sub) continue; const dx = s.x - f.x, dz = s.z - f.z; if (dx * dx + dz * dz < 2025) a += s.aa; }
  return a;
}
function doAttack(f, dt) {
  const a = f.atk, tg = a.tgt, pt = PT[f.type], role = pt.role;
  if (!tg.isBase && tg.dead && a.ph === 0) { f.state = 'search'; f.searchT = Math.max(f.searchT, 8); f.sc = { x: f.x, z: f.z }; f.si = 0; f.sa = f.hdg; f.atk = null; return; }
  const d = Math.hypot(tg.x - f.x, tg.z - f.z);
  if (d < 75) {
    const aa = aaAt(f, tg);
    if (aa > 0) {
      if (Math.random() < aa * dt * 5) FX.flak(f.x + rnd(-7, 7), f.alt + rnd(-3, 3), f.z + rnd(-7, 7));
      const k = rollN(aa * .42 * dt * (pt.high ? .15 : role === 'TB' ? 1.2 : 1)); if (k) { loseP(f, k); if (f.dead) return; }
      a.aa = Math.max(a.aa || 0, aa);
    }
  }
  if (role === 'DB') {
    if (a.ph === 0) { fly(f, tg.x, tg.z, f.spd, dt); f.alt += clamp(45 - f.alt, -30 * dt, 30 * dt); if (d < 16) { a.ph = 1; a.t = 0; a.a0 = f.alt; } }
    else {
      const rem = Math.max(dt, .8 - a.t); a.t += dt; const k = Math.min(1, a.t / .8), fr = Math.min(1, dt / rem);
      f.hdg = Math.atan2(tg.x - f.x, -(tg.z - f.z)); f.x += (tg.x - f.x) * fr * .9; f.z += (tg.z - f.z) * fr * .9;
      f.alt = a.a0 + (4 - a.a0) * k; f.pitch = -1.15;
      if (k >= 1) { resolveAttack(f, tg); f.pitch = 0; goHome(f); }
    }
  } else if (role === 'TB' && f.ord !== 'land') {
    fly(f, tg.x, tg.z, f.spd, dt); const ta = d < 230 ? 1.6 : 30; f.alt += clamp(ta - f.alt, -30 * dt, 30 * dt);
    if (d < 14) { resolveAttack(f, tg); goHome(f); }
  } else {
    fly(f, tg.x, tg.z, f.spd, dt); const ta = pt.high ? 60 : 36; f.alt += clamp(ta - f.alt, -30 * dt, 30 * dt);
    if (d < 8) { resolveAttack(f, tg); goHome(f); }
  }
}
function resolveAttack(f, tg) {
  const pt = PT[f.type], role = pt.role, land = role === 'TB' && f.ord === 'land';
  const mine = f.side === S.player, name = `${pt.n}×${f.n}`;
  f.attacked = true;
  if (tg.isBase) {
    const per = role === 'DB' ? .5 : land ? .7 : role === 'LB' ? .4 : .1;
    const dmg = f.n * per * rnd(.7, 1.1) * (S.T - f.engT < 2 ? .7 : 1);
    tg.hp = Math.max(0, tg.hp - dmg); tg.fire = Math.min(6, tg.fire + dmg * .15);
    for (const k in tg.air) { const a = tg.air[k], l = rollN(a.ready * dmg / 160); a.ready -= l; S.score.US.lostAC += l; }
    for (let i = 0; i < Math.min(f.n, 6); i++) FX.boom(tg.x + rnd(-14, 14), 1, tg.z + rnd(-12, 12), rnd(1.5, 3));
    msg(null, mine ? `${name} 轰炸中途岛机场，基地完好度 ${Math.round(tg.hp)}%` : `中途岛遭 ${name} 轰炸！基地完好度 ${Math.round(tg.hp)}%`, tg, mine ? 2 : 3);
    if (!S.ai.JP.mid2) { S.ai.JP.mid2 = S.T + 25; msg('JP', '友永大尉报告：“有必要进行第二次攻击。”', tg, 1); }
    return;
  }
  let p = land ? .03 : pt.hit, dmg = land ? 30 : pt.dmg; const kind = (role === 'TB' && !land) ? 'torp' : 'bomb';
  p *= CLS[tg.cls].size; if (tg.spd < 6) p *= 1.7; if ((tg.cls === 'DD' || tg.cls === 'CL') && tg.spd > 24) p *= .3;
  if (kind === 'bomb' && (tg.cls === 'CA' || tg.cls === 'BB')) dmg *= tg.cls === 'BB' ? .5 : .62; if (S.T - f.engT < 1.5) p *= .6;
  p *= 1 - Math.min(.35, (f.atk.aa || 0) * .12);
  let hits = 0;
  for (let i = 0; i < f.n; i++) {
    if (Math.random() < p) { hits++; FX.boom(tg.x + rnd(-2, 2), 2, tg.z + rnd(-5, 5), kind === 'torp' ? 4 : 3); }
    else FX.splash(tg.x + rnd(-9, 9), tg.z + rnd(-9, 9), 2);
  }
  const what = kind === 'torp' ? '雷击' : role === 'DB' ? '俯冲轰炸' : '水平轰炸', unit = kind === 'torp' ? '雷' : '弹';
  if (mine) msg(S.player, `${name} ${what}「${tg.name}」：${hits ? '命中 ' + hits + ' ' + unit + '！' : '未命中'}`, tg, hits ? 2 : 0);
  else if (tg.side === S.player) msg(S.player, `「${tg.name}」遭 ${name} ${what}${hits ? '，中 ' + hits + ' ' + unit + '！' : '，规避成功'}`, tg, hits ? 3 : 1);
  for (let i = 0; i < hits; i++) damage(tg, dmg * rnd(.85, 1.15), kind);
}

/* ---------- 损伤与损管 ---------- */
function armedAboard(c) {
  let n = c.ordNext ? 12 : 0;
  for (const k in c.air) { if (PT[k].role === 'F' || PT[k].role === 'S') continue; n += c.air[k].ready; for (const v of c.air[k].svc) if (v.t - S.T < 15) n += v.n; }
  for (const p of c.pending) for (const k in p.comp) if (PT[k].role !== 'F') n += p.comp[k];
  return n;
}
function damage(s, d, kind) {
  if (s.dead || s.isBase) return;
  s.hp -= d;
  if (kind === 'bomb') {
    s.fire += 1.5 + rnd(0, 1.4);
    if (s.isCV) {
      for (const p of s.pending) for (const k in p.comp) s.air[k].ready += p.comp[k];
      s.pending = [];
      const v = Math.min(1, armedAboard(s) / 24);
      s.fire += v * (s.side === 'JP' ? 11 : 3.5);
      if (v > .4 && s.side === 'JP' && !s.induced) { s.induced = true; msg(null, `「${s.name}」机库内加满油、挂好弹的飞机被引爆，大火失控！`, s, 3); }
      else if (!s.deckOut) msg(null, `「${s.name}」飞行甲板中弹，无法起降`, s, 3);
      s.deckOut = true; s.deckRepairAt = S.T + (s.side === 'US' ? rnd(50, 90) : rnd(200, 300));
      const lose = .1 + .25 * v;
      for (const k in s.air) { const a = s.air[k]; let l = rollN(a.ready * lose); a.ready -= l; for (const q of a.svc) { const m = rollN(q.n * lose); q.n -= m; l += m; } S.score[s.side].lostAC += l; }
    }
  } else if (kind === 'torp') {
    s.flood += d * .5;
    if (s.isCV && !s.deckOut && Math.random() < .6) { s.deckOut = true; s.deckRepairAt = S.T + rnd(90, 150); msg(null, `「${s.name}」中雷倾斜，暂时无法起降`, s, 3); }
  } else s.fire += .25;
  if (s.hp <= 0) sink(s);
}
function sink(s) {
  if (s.dead) return; s.dead = true; s.hp = 0; s.sinkT = S.T; s.spd = 0;
  if (s.air) { for (const k in s.air) { const a = s.air[k]; let l = a.ready; for (const q of a.svc) l += q.n; S.score[s.side].lostAC += l; a.ready = 0; a.svc = []; } s.pending = []; }
  FX.boom(s.x, 3, s.z, 6);
  msg(null, `${CLS[s.cls].n}「${s.name}」${s.fire > 8 ? '大火无法扑灭，沉没' : '沉没'}！`, s, 3);
}

/* ---------- 航母 / 基地航空作业 ---------- */
function carrierOps(c) {
  const T = S.T;
  for (const k in c.air) { const a = c.air[k]; for (let i = a.svc.length - 1; i >= 0; i--) if (a.svc[i].t <= T) { a.ready += a.svc[i].n; a.svc.splice(i, 1); } }
  if (c.isBase) { /* 基地自行抢修 */ }
  else {
    if (c.deckOut && T >= c.deckRepairAt && c.fire < 3 && c.hp > 0) { c.deckOut = false; msg(c.side, `「${c.name}」飞行甲板抢修完成，恢复起降`, c, 2); }
    if (c.ordNext && T >= c.ordUntil) { c.ord = c.ordNext; c.ordNext = null; msg(c.side, `「${c.name}」舰攻换装完成：${c.ord === 'torp' ? '航空鱼雷（对舰）' : '800kg 陆用炸弹（对地）'}`, c, 1); }
  }
  for (let i = c.pending.length - 1; i >= 0; i--) if (c.pending[i].at <= T) { const p = c.pending[i]; c.pending.splice(i, 1); launchPending(c, p); }
  autoCap(c);
}
function autoCap(c) {
  if (!canOp(c) || !c.fType) return; const a = c.air[c.fType]; if (!a) return;
  let up = 0; for (const f of S.flights) if (f.home === c && f.mission === 'cap') up += f.n;
  let threat = false; const R = c.isBase ? 1400 : (c.side === 'US' ? 900 : 260);
  for (const f of S.flights) if (f.side !== c.side && f.mission !== 'scout' && f.mission !== 'rtb' && seenNow(f, c.side) && dist(f, c) < R) { threat = true; break; }
  const want = threat ? 99 : isNight(S.T) ? 0 : c.capTarget;
  if (up < want && a.ready >= 1 && S.T >= c.capAt) {
    const n = Math.min(threat ? 6 : 3, a.ready, want - up); a.ready -= n; spawnFlight(c, c.fType, n, 'cap'); c.capAt = S.T + (threat ? 1 : 3);
  }
}
function orderStrike(c, comp, tg, opt) {
  if (isNight(S.T)) return '夜间无法组织攻击队起飞，等待天亮（04:15 以后）';
  if (!canOp(c)) return c.isBase ? '机场跑道无法使用' : '飞行甲板无法使用';
  if (c.pending.length) return '已有攻击队在甲板准备起飞';
  const kp = tg.isBase ? tg : tg.seen[c.side]; if (!kp) return '目标位置不明';
  const max = strikeRange(c); if (dist(c, kp) > max) return '超出攻击半径（' + Math.round(max / NMI) + ' 海里）';
  let N = 0; const cc = {};
  for (const k in comp) { const a = c.air[k]; let n = Math.min(comp[k] | 0, a ? a.ready : 0); if (PT[k].role === 'TB' && c.ordNext) n = 0; if (n > 0) { cc[k] = n; N += n; } }
  let bombers = 0; for (const k in cc) if (PT[k].role !== 'F') bombers += cc[k];
  if (bombers <= 0) return c.ordNext ? '舰攻正在换装，暂无可出击的攻击机' : '没有可出击的攻击机';
  for (const k in cc) c.air[k].ready -= cc[k];
  const at = Math.max(S.T, c.deckFreeAt) + (c.isBase ? 6 : c.side === 'US' ? 10 + .7 * N : 6 + .3 * N);
  c.pending.push({ at, comp: cc, tg, opt: opt || {} }); if (!c.isBase) c.deckFreeAt = at;
  return null;
}
function strikeRange(c) { return (c.isBase ? 290 : c.side === 'US' ? 210 : 260) * NMI; }
function launchPending(c, p) {
  if (!canOp(c)) { for (const k in p.comp) c.air[k].ready += p.comp[k]; return; }
  const sid = ++S.sid, bf = [], txt = []; let minSpd = 999;
  for (const k in p.comp) minSpd = Math.min(minSpd, PT[k].spd);
  for (const k in p.comp) {
    if (PT[k].role === 'F') continue; txt.push(PT[k].n + '×' + p.comp[k]);
    for (let n = p.comp[k]; n > 0; n -= 9) {
      const f = spawnFlight(c, k, Math.min(9, n), 'strike', { target: p.tg, sid, ord: PT[k].role === 'TB' && !c.isBase ? c.ord : null });
      if (c.side === 'JP') f.spd = minSpd; if (p.opt.astray && PT[k].role === 'DB') f.astray = p.opt.astray; bf.push(f);
    }
  }
  let i = 0;
  for (const k in p.comp) {
    if (PT[k].role !== 'F') continue; txt.unshift(PT[k].n + '×' + p.comp[k]);
    for (let n = p.comp[k]; n > 0; n -= 6) { const L = bf[i++ % bf.length]; spawnFlight(c, k, Math.min(6, n), 'escort', { leader: L, sid, spd: PT[k].spd }); }
  }
  msg(c.side, `「${c.name}」攻击队起飞：${txt.join(' · ')} → ${p.tg.isBase ? '中途岛' : '「' + p.tg.name + '」方向'}`, c, 2);
}
function cmdOrd(c) {
  if (c.ordNext) return '正在换装中';
  let n = c.air.B5N ? c.air.B5N.ready : 0; c.ordNext = c.ord === 'torp' ? 'land' : 'torp'; c.ordUntil = S.T + (n > 0 ? 50 : 5); return null;
}
function cmdScout(c, pos) {
  if (isNight(S.T)) return '夜间无法派出侦察机';
  const k = c.isBase ? 'PBY' : (c.side === 'US' ? 'SBD' : 'B5N'), a = c.air[k];
  if (!canOp(c)) return '无法起飞'; if (!a || a.ready < 1) return '没有可用的侦察机';
  a.ready--; const b = brgDeg(c, pos), r = clamp(dist(c, pos), 150 * NMI, 320 * NMI), p1 = polar(c, b, r), p2 = polar(p1, b - 90, 50 * NMI);
  spawnFlight(c, k, 1, 'scout', { wp: [p1, p2] }); return null;
}
function cmdMove(s, pos) {
  const g = S.groups[s.grp];
  if (g.solo || s.detached) { s.dest = { x: pos.x, z: pos.z }; if (s.sub) s.sub.tgt = null; }
  else g.dest = { x: pos.x, z: pos.z };
}

/* ---------- 舰艇 ---------- */
function updGroup(g, dt) {
  if (g.solo) return; let mc = 99, alive = false;
  for (const s of g.ships) if (!s.dead && !s.detached) { mc = Math.min(mc, s.cap); alive = true; }
  if (!alive) return;
  g.spdEff = Math.min(g.spd, mc);
  if (g.dest) { if (dist(g, g.dest) < 25) g.dest = null; else g.hdg += clamp(angDiff(g.hdg, brg(g, g.dest)), -.35 * dt, .35 * dt); }
  g.cur = g.dest ? g.spdEff : Math.min(g.spdEff, 14);
  const sp = g.cur * KN * dt; g.x += Math.sin(g.hdg) * sp; g.z -= Math.cos(g.hdg) * sp;
}
function updShip(s, dt) {
  const T = S.T;
  if (s.isBase) { s.hp = Math.min(100, s.hp + .03 * dt); s.fire = Math.max(0, s.fire - .05 * dt); carrierOps(s); return; }
  if (s.fire > 0 && !s.derelict) {
    s.hp -= s.fire * .11 * dt; const unc = s.fire > 8;
    if (s.side === 'US') s.fire = Math.max(0, s.fire - (unc ? .1 : .22) * dt); else if (!unc) s.fire = Math.max(0, s.fire - .07 * dt); else s.fire = Math.min(20, s.fire + .02 * dt);
    if (s.hp <= 0) { sink(s); return; }
  }
  const g = S.groups[s.grp];
  let cap = s.maxSpd * clamp(.3 + .7 * s.hp / s.maxHp, 0, 1) * (1 - Math.min(.6, s.flood / 70));
  if (s.isCV && s.fire > 8) cap = 0; if (s.spdLim) cap = Math.min(cap, s.spdLim); if (s.sub) cap = Math.min(cap, s.sub.sm ? 8 : 20);
  s.cap = cap;
  if (!g.solo) {
    if (!s.detached && cap < Math.min(12, g.spd - 4)) { s.detached = true; s.autoDet = true; s.dest = null; msg(s.side, `「${s.name}」航速下降，脱离编队`, s, 1); }
    else if (s.autoDet && cap >= 18) { s.detached = false; s.autoDet = false; }
  }
  let tx, tz, want = 0;
  if (s.sub) subLogic(s);
  if (s.hunt) {
    const h = s.hunt, k = h.sub.seen[s.side];
    if (h.sub.dead || T > h.until || !k || T - k.t > 9) s.hunt = null;
    else {
      tx = k.x; tz = k.z; want = cap;
      if (Math.hypot(tx - s.x, tz - s.z) < 9) { want = 6; if (T >= h.dcAt) { h.dcAt = T + 1; FX.splash(k.x + rnd(-3, 3), k.z + rnd(-3, 3), 2.5); if (Math.random() < (T - k.t < 2 ? .08 : .03)) { damage(h.sub, rnd(3, 6), 'dc'); if (!h.sub.dead && h.sub.side === S.player) msg(S.player, `「${h.sub.name}」遭深水炸弹攻击，受损`, h.sub, 3); } } }
    }
  }
  if (!s.hunt) {
    if (g.solo || s.detached) { if (s.dest) { tx = s.dest.x; tz = s.dest.z; want = cap; if (Math.hypot(tx - s.x, tz - s.z) < 8) { s.dest = null; want = 0; } } else { tx = s.x + Math.sin(s.hdg) * 50; tz = s.z - Math.cos(s.hdg) * 50; want = 0; } }
    else {
      const c = Math.cos(g.hdg), sn = Math.sin(g.hdg), sx = g.x + s.slot.r * c + s.slot.f * sn, sz = g.z + s.slot.r * sn - s.slot.f * c;
      const along = (sx - s.x) * sn - (sz - s.z) * c; tx = sx + sn * 45; tz = sz - c * 45; want = clamp(g.cur + along * .6, 0, cap);
    }
  }
  s.hdg += clamp(angDiff(s.hdg, Math.atan2(tx - s.x, -(tz - s.z))), -.8 * dt, .8 * dt);
  s.spd += clamp(want - s.spd, -8 * dt, 8 * dt);
  const st = s.spd * KN * dt; s.x += Math.sin(s.hdg) * st; s.z -= Math.cos(s.hdg) * st;
  if (s.isCV) carrierOps(s);
  if (T >= s.gunAt) { s.gunAt = T + 1; shipWeapons(s); }
}
function shipWeapons(s) {
  const T = S.T; let tg = null, bd = 1e9, subT = null;
  for (const e of S.ships) {
    if (e.side === s.side || e.dead || e.isBase || !seenNow(e, s.side)) continue;
    const d = dist(e, s);
    if (e.sub) { if (d < 260 && (!subT || d < dist(subT, s))) subT = e; if (e.sub.sm) continue; }
    if (d < bd) { bd = d; tg = e; }
  }
  if (s.cls === 'DD' && subT && !s.hunt && !s.detached) {
    let n = 0; for (const o of S.ships) if (o.hunt && o.hunt.sub === subT) n++;
    if (n < 1 && !(subT.huntedAt > T - 40)) { subT.huntedAt = T; s.hunt = { sub: subT, until: T + 20, dcAt: 0 }; if (n === 0) msg(s.side, `「${s.name}」脱离编队，前往制压敌潜艇`, s, 1); }
  }
  if (!tg || s.sub) return;
  if (s.gun > 0 && bd < s.rng) {
    FX.muzzle(s.x, 2, s.z);
    if (Math.random() < .5 * (1.15 - bd / s.rng)) { damage(tg, s.gun * rnd(.5, 1.5), 'shell'); FX.boom(tg.x + rnd(-2, 2), 1.5, tg.z + rnd(-3, 3), 1.2); }
    else FX.splash(tg.x + rnd(-8, 8), tg.z + rnd(-8, 8), 1.6);
    if (!s.gunMsg || T - s.gunMsg > 30) { s.gunMsg = T; msg(s.side, `「${s.name}」与敌「${tg.name}」展开炮战，距离 ${(bd / 10).toFixed(0)} 公里`, s, 2); }
  }
  if (s.torpN > 0 && T >= s.torpAt && bd < (s.side === 'JP' ? 150 : 70) && !tg.sub) {
    s.torpN--; s.torpAt = T + 20; const jp = s.side === 'JP';
    for (let i = 0; i < 3; i++) S.torps.push({ x: s.x, z: s.z, tg, spd: jp ? 48 : 40, p: jp ? .12 : .07, dmg: jp ? 60 : 36, dud: jp ? .03 : .2, side: s.side, t0: T, off: (i - 1) * 4 });
    msg(s.side, `「${s.name}」向「${tg.name}」发射鱼雷`, s, 1);
  }
}
function subLogic(s) {
  const sb = s.sub, T = S.T, ai = s.side !== S.player || S.autoBoth;
  if (ai) {
    let best = null, bs = -1e9;
    for (const e of S.ships) { if (e.side === s.side || e.dead || e.isBase || e.sub || !e.seen[s.side] || e.derelict || T - e.seen[s.side].t > (S.scn === 'pursuit' ? 3000 : 240)) continue; const sc = CLS[e.cls].w + (e.cap < 10 ? 80 : 0) - dist(s, e.seen[s.side]) * .05; if (sc > bs) { bs = sc; best = e; } }
    sb.tgt = (sb.evadeUntil > T || sb.holdUntil > T) ? null : best; if (sb.evadeUntil > T && !s.dest) s.dest = polar(s, rnd(0, 360), 150); let near = false;
    for (const e of S.ships) if (e.side !== s.side && !e.dead && !e.isBase && dist(e, s) < 320) { near = true; break; }
    if (!near) for (const f of S.flights) if (f.side !== s.side && dist(f, s) < 160) { near = true; break; }
    sb.sm = near;
  }
  if (sb.tgt) {
    const tg = sb.tgt; if (tg.dead) { sb.tgt = null; return; }
    const k = tg.seen[s.side]; if (k) s.dest = (tg.drift && !seenNow(tg, s.side)) ? polar(k, 90, (T - k.t) * 3 * KN) : { x: k.x, z: k.z };
    const d = dist(s, tg);
    if (d < 40 && seenNow(tg, s.side) && T >= sb.reloadAt && sb.torps >= 1) {
      const n = Math.min(4, sb.torps), jp = s.side === 'JP'; sb.torps -= n; sb.reloadAt = T + 14; sb.revealUntil = T + 7;
      let p = .3 * (tg.spd < 8 ? 1.7 : tg.spd > 22 ? .5 : 1) * (CLS[tg.cls].size * .5 + .5);
      for (let i = 0; i < n; i++) S.torps.push({ x: s.x, z: s.z, tg, spd: 45, p, dmg: jp ? 45 : 36, dud: jp ? .05 : .5, side: s.side, t0: T, off: (i - 1.5) * 3 });
      if (ai) { sb.evadeUntil = T + 45; sb.tgt = null; s.dest = polar(s, brgDeg(tg, s) + rnd(-40, 40), 160); }
      msg(s.side, `「${s.name}」向「${tg.name}」齐射 ${n} 枚鱼雷！`, s, 2);
    }
  }
}
function updTorp(t, dt) {
  const tg = t.tg, T = S.T;
  if (tg.dead || T - t.t0 > 14) { t.dead = true; return; }
  const dx = tg.x - t.x, dz = tg.z - t.z, d = Math.hypot(dx, dz), st = t.spd * KN * dt;
  t.hdg = Math.atan2(dx, -dz);
  if (d <= st + 3) {
    t.dead = true;
    if (Math.random() < t.p) {
      if (Math.random() < t.dud) { msg(null, `一枚鱼雷击中「${tg.name}」舰体但未爆炸`, tg, 1); FX.splash(tg.x, tg.z, 1.5); }
      else { FX.boom(tg.x, 1.5, tg.z, 4.5); msg(null, `「${tg.name}」被鱼雷命中！`, tg, 3); damage(tg, t.dmg * rnd(.85, 1.15), 'torp'); }
    }
    return;
  }
  t.x += dx / d * st; t.z += dz / d * st;
}

/* ---------- 侦察与战争迷雾 ---------- */
function detRange(d, u, was) {
  const dF = d.isFlight, uF = u.isFlight;
  if (u.sub) { if (u.sub.revealUntil > S.T) return 220; if (u.sub.sm) return (d.cls === 'DD' && Math.random() < (was ? .9 : .15)) ? 35 : 0; return 120; }
  if (d.sub) return uF ? 0 : (d.sub.sm ? 100 : 150);
  const night = isNight(S.T);
  if (!dF && !uF) return night ? 110 : d.isBase ? 250 : 280;
  if (!dF && uF) return d.isBase ? 1500 : (d.side === 'US' ? (d.cls === 'DD' ? 300 : 900) : 260);
  if (dF && !uF) { const sc = d.mission === 'scout'; if (night) return was ? 150 : 0; if (was) return sc ? 600 : 360; const pc = (d.cloud || (d.side === 'JP' && S.T < 432)) ? .0015 : .06; return d.luck < (sc ? pc : .25) ? (sc ? 650 : 320) : 0; }
  return 160;
}
function detect() {
  const T = S.T, all = [];
  for (const s of S.ships) if (!s.dead) all.push(s);
  for (const f of S.flights) if (!f.dead) { f.luck = Math.random(); all.push(f); }
  for (const side of ['US', 'JP']) {
    const det = all.filter(u => u.side === side);
    for (const u of all) {
      if (u.side === side) continue;
      if (u.isBase) { u.seen[side] = { x: u.x, z: u.z, t: T }; continue; }
      const was = seenNow(u, side); let by = null;
      for (const d of det) {
        if (d.isBase && !u.isFlight) continue;
        const r = detRange(d, u, was); if (r <= 0) continue;
        const dx = d.x - u.x, dz = d.z - u.z; if (dx * dx + dz * dz < r * r) { by = d; break; }
      }
      if (!by) continue;
      u.seen[side] = { x: u.x, z: u.z, t: T, hdg: u.hdg };
      if (u.isFlight) {
        if (u.mission === 'strike' && !by.isFlight && u.sid && !S.warned[side + u.sid]) {
          S.warned[side + u.sid] = 1; let n = 0; for (const o of S.flights) if (o.sid === u.sid && o.side === u.side) n += o.n;
          msg(side, `${side === 'US' ? '雷达' : '了望哨'}发现敌机群约 ${n} 架，距「${by.name}」${Math.round(dist(by, u) / NMI)} 海里`, u, 3);
        }
      } else if (!u.ever[side]) {
        u.ever[side] = 1; const src = by.isFlight ? PT[by.type].n + ' 报告' : '「' + by.name + '」报告';
        if (u.isCV) msg(side, `${src}：发现敌航空母舰！中途岛方位 ${Math.round(brgDeg(MID, u))}° 距离 ${Math.round(dist(MID, u) / NMI)} 海里`, u, 3);
        else if (u.sub) msg(side, `${src}：发现敌潜艇`, u, 2);
        else { const g = S.groups[u.grp]; if (!g.ever) g.ever = {}; if (!g.ever[side]) { g.ever[side] = 1; msg(side, `${src}：发现敌水面舰艇，中途岛方位 ${Math.round(brgDeg(MID, u))}° 距离 ${Math.round(dist(MID, u) / NMI)} 海里`, u, 2); } }
      }
      if (by.isFlight && by.mission === 'scout' && u.isCV && !by.shadow) by.shadow = u;
    }
  }
}

/* ---------- 电脑指挥官 ---------- */
function readyBombers(c) { let n = 0; for (const k in c.air) { const r = PT[k].role; if (r === 'F' || r === 'S') continue; if (r === 'TB' && c.ordNext) continue; n += c.air[k].ready; } return n; }
function fullComp(c, keepF, maxF) {
  const comp = {}; for (const k in c.air) { const r = PT[k].role; if (r === 'S') continue; if (r === 'F') comp[k] = clamp(c.air[k].ready - keepF, 0, maxF); else comp[k] = c.air[k].ready; } return comp;
}
function aiTick(side) {
  const A = S.ai[side], T = S.T, foe = foeOf(side);
  const cars = S.ships.filter(s => s.side === side && s.isCV && !s.dead), ops = cars.filter(canOp);
  const cvC = S.ships.filter(s => s.side === foe && s.isCV && !s.dead && s.seen[side] && T - s.seen[side].t < 120);
  const live = cvC.filter(s => s.fire <= 8), pool = live.length ? live : cvC;
  const near = c => { let b = null, bd = 1e9; for (const e of pool) { const d = dist(c, e.seen[side]); if (d < bd) { bd = d; b = e; } } return b ? { e: b, d: bd, p: b.seen[side] } : null; };
  for (const id in S.groups) {
    const g = S.groups[id]; if (g.side !== side || g.solo) continue;
    const gOps = g.ships.some(s => s.isCV && canOp(s)), anyCV = g.ships.some(s => s.isCV && !s.dead && !s.detached), t = near(g);
    if (side === 'JP') {
      if (!ops.length && (T > 600 || !cars.some(c => c.fire <= 8))) { g.dest = polar(g, 300, 2500); g.spd = 26; }
      else if (t) g.dest = t.d > 105 * NMI ? { x: t.p.x, z: t.p.z } : null;
      else g.dest = polar(MID, 320, 110 * NMI);
    } else {
      if (!gOps && !anyCV) { g.dest = polar(g, 80, 2500); g.spd = 25; }
      else if (t) { g.spd = 25; g.dest = t.d > 140 * NMI ? { x: t.p.x, z: t.p.z } : t.d < 110 * NMI ? polar(g, brgDeg(t.p, g), 600) : null; }
      else g.dest = polar(MID, 25, 190 * NMI);
    }
  }
  const united = side === 'JP' && cars.length === 4 && cars.every(c => !c.deckOut);
  const returning = c => S.flights.some(f => f.home === c && f.mission === 'rtb' && f.sid && dist(f, c) < 1200);
  const waitAll = united && cars.some(c => c.ordNext || returning(c));
  for (const c of ops) {
    if (c.pending.length) continue; const t = near(c), rb = readyBombers(c);
    if (side === 'JP') {
      if (t) {
        if (c.ord === 'land' && !c.ordNext) cmdOrd(c);
        if (c.ordNext || waitAll || returning(c)) continue;
        if (rb >= 6 && t.d <= 255 * NMI) orderStrike(c, fullComp(c, 3, 6), t.e);
      } else if (A.mid2 && T >= A.mid2 && S.base.hp > 35 && dist(c, MID) < 255 * NMI) {
        if (c.air.B5N.ready > 0 && c.ord === 'torp' && !c.ordNext) { cmdOrd(c); if (!A.said) { A.said = 1; msg('US', '（无线电侦听）敌机动部队似乎正在为第二次空袭中途岛换装炸弹', null, 1); } continue; }
        if (c.ordNext || returning(c)) continue;
        if (rb >= 12 && T > 600) orderStrike(c, fullComp(c, 6, 6), S.base);
      }
    } else if (t && t.d <= 175 * NMI && rb >= 6) {
      if (c.name === '约克城' && T < 515) continue;
      const comp = fullComp(c, 12, 10), opt = {};
      if (c.name === '约克城' && !c.first) comp.SBD = Math.min(comp.SBD, 17);
      if (c.name === '大黄蜂' && !c.first && Math.random() < .65) opt.astray = polar(t.p, 330, 75 * NMI);
      if (!orderStrike(c, comp, t.e, opt)) c.first = 1;
    }
  }
  if (side === 'US' && canOp(S.base) && !S.base.pending.length) {
    const t = near(S.base);
    if (t && t.d < 285 * NMI && readyBombers(S.base) >= 6) orderStrike(S.base, fullComp(S.base, 99, 0), t.e);
  }
  if (!cvC.length && T >= A.nextScout && ops.length) {
    A.nextScout = T + 120; const c = ops[0], base = side === 'JP' ? 60 : 265;
    cmdScout(c, polar(c, base + rnd(-15, 15), 280 * NMI)); cmdScout(c, polar(c, base + 40 + rnd(-10, 10), 280 * NMI));
  }
}

/* ---------- 主循环 ---------- */
function step(dt) {
  if (S.over) return;
  S.T += dt; const T = S.T;
  for (let i = S.sched.length - 1; i >= 0; i--) if (S.sched[i].t <= T) { const e = S.sched[i]; S.sched.splice(i, 1); e.fn(); }
  for (const id in S.groups) updGroup(S.groups[id], dt);
  for (const s of S.ships) if (!s.dead) updShip(s, dt);
  for (const f of S.flights) if (!f.dead) updFlight(f, dt);
  for (const t of S.torps) if (!t.dead) updTorp(t, dt);
  if (S.flights.some(f => f.dead)) S.flights = S.flights.filter(f => !f.dead);
  if (S.torps.some(t => t.dead)) S.torps = S.torps.filter(t => !t.dead);
  if (T >= S.detAt) { S.detAt = T + .5; detect(); }
  if (T >= S.aiAt) { S.aiAt = T + 2; for (const side of ['US', 'JP']) if (side !== S.player || S.autoBoth) (S.scn === 'pursuit' ? aiPursuit : aiTick)(side); checkEnd(); }
}
function doomed(s) { return s.dead || (s.isCV && s.fire > 8 && s.side === 'JP') || (s.isCV && s.hp < s.maxHp * .12); }
function tally(side) {
  const r = { ships: [], pts: 0, ac: S.score[side].lostAC };
  const pur = S.scn === 'pursuit';
  for (const s of S.ships) if (s.side === side && !s.isBase && !s.derelict && doomed(s)) { r.ships.push(s); r.pts += (pur && s.cls === 'CA') ? 50 : CLS[s.cls].pts; }
  r.pts += r.ac * .5; if (side === 'US' && S.base.hp < 35) { r.base = true; r.pts += 60; }
  return r;
}
function checkEnd() {
  const T = S.T; let end = T >= S.endT; const pur = S.scn === 'pursuit';
  if (pur) { const dead = n => { const x = S.ships.find(q => q.name === n); return !x || x.dead; }; if (dead('三隈') && dead('最上') && (dead('约克城') || dead('伊-168')) && !S.endAt) S.endAt = T + 30; }
  else for (const side of ['US', 'JP']) {
    const alive = S.ships.some(s => s.side === side && s.isCV && !doomed(s));
    if (!alive && !S.flights.some(f => f.mission === 'strike')) { if (!S.endAt) S.endAt = T + 20; }
  }
  if (S.endAt && T >= S.endAt) end = true;
  if (!end) return;
  S.over = true; const us = tally('US'), jp = tally('JP');
  const usCV = us.ships.filter(s => s.isCV).length, jpCV = jp.ships.filter(s => s.isCV).length;
  let diff = (S.player === 'US' ? jp.pts - us.pts : us.pts - jp.pts);
  if (pur) {
    diff += S.player === 'US' ? 58 : -58; /* 以史实结果（三隈沉没 / 约克城、哈曼沉没）为基准 */
    S.result = { us, jp, usCV, jpCV, diff, grade: diff > 70 ? '决定性胜利' : diff > 25 ? '胜利（优于史实）' : diff > -25 ? '与史实相当' : diff > -70 ? '逊于史实' : '惨败' }; return;
  }
  const grade = diff > 250 ? '决定性胜利' : diff > 100 ? '重大胜利' : diff > 25 ? '战术胜利' : diff > -25 ? '平局' : diff > -150 ? '战术失败' : '惨败';
  S.result = { us, jp, usCV, jpCV, diff, grade };
}

/* ============================================================
   剧本二：6 月 5–6 日 追击战
   ============================================================ */
function newPursuit(player) {
  S = {
    T: T0, player, ships: [], flights: [], torps: [], groups: {}, msgs: [], sched: [],
    score: { US: { lostAC: 0 }, JP: { lostAC: 0 } }, fid: 0, sid: 0, over: false, result: null,
    ai: { US: {}, JP: { mid2: 1 } }, warned: {}, detAt: 0, aiAt: 0, endAt: 0, autoBoth: false, scn: 'pursuit', day0: 5, endT: 1440 + 1200
  };
  const b = {
    id: 'MID', name: '中途岛', side: 'US', cls: 'AB', isBase: true, x: 0, z: 0, hdg: 0, spd: 0, hp: 78, maxHp: 100, fire: 0, dead: false, aa: 1.1,
    air: { F2A: { ready: 8, svc: [] }, SB2U: { ready: 12, svc: [] }, B17: { ready: 14, svc: [] }, PBY: { ready: 8, svc: [] } },
    fType: 'F2A', capTarget: 0, capAt: 0, deckFreeAt: 0, pending: [], seen: {}, ever: {}, note: 'VMSB-241 残存 12 机 · B-17 · PBY'
  };
  S.base = b; S.ships.push(b);
  /* ----- 日方 ----- */
  const c7 = mkGroup('C7', '第七战队（受损）', 'JP', polar(MID, 264, 95 * NMI), 262, 14); c7.dest = polar(MID, 262, 1200 * NMI);
  const mikuma = mkShip(c7, '三隈', 'CA', 201, 35, 85, { r: 0, f: 28 }, { variant: 'mogami', note: '凌晨规避潜艇时与最上相撞，油舱破损，拖着油迹' });
  const mogami = mkShip(c7, '最上', 'CA', 201, 35, 85, { r: 0, f: -28 }, { variant: 'mogami', note: '舰艏撞毁，最高航速约 14 节' });
  mogami.hp = 68; mogami.spdLim = 14;
  mkShip(c7, '朝潮', 'DD', 118, 35, 28, { r: -48, f: 0 }, { note: '第八驱逐队' }); mkShip(c7, '荒潮', 'DD', 118, 35, 28, { r: 48, f: 0 }, { note: '第八驱逐队' });
  const c7b = mkGroup('C7B', '第七战队（熊野·铃谷）', 'JP', polar(MID, 276, 175 * NMI), 288, 28); c7b.dest = polar(MID, 285, 1500 * NMI);
  const kumano = mkShip(c7b, '熊野', 'CA', 201, 35, 85, { r: 0, f: 25 }, { variant: 'mogami', note: '第七战队旗舰（栗田健男）' });
  const suzuya = mkShip(c7b, '铃谷', 'CA', 201, 35, 85, { r: 0, f: -25 }, { variant: 'mogami' });
  const hg = mkGroup('HIRYU', '飞龙与护卫', 'JP', polar(MID, 318, 235 * NMI), 300, 0);
  const hiryu = mkShip(hg, '飞龙', 'CV', 227, 34, 80, { r: 0, f: 0 }, { isl: -1, air: { A6M: 0, D3A: 0, B5N: 0 }, note: '昨日 17:03 中弹四枚，全舰大火，已下令弃舰' });
  hiryu.hp = 22; hiryu.fire = 12; hiryu.deckOut = true; hiryu.deckRepairAt = 1e9; hiryu.derelict = true; hiryu.spd = 0; hiryu.capTarget = 0;
  mkShip(hg, '风云', 'DD', 118, 35, 28, { r: -30, f: 10 }); mkShip(hg, '卷云', 'DD', 118, 35, 28, { r: 30, f: 10 });
  for (const s of hg.ships) s.spd = 0;
  const tg = mkGroup('TANI', '谷风', 'JP', polar(hiryu, 285, 70 * NMI), 105, 30, true);
  const tani = mkShip(tg, '谷风', 'DD', 118, 35, 28, { r: 0, f: 0 }, { note: '奉命返回确认飞龙是否沉没' }); tani.dest = polar(hiryu, 250, 6 * NMI); S.tani = tani;
  const ig = mkGroup('I168', '伊-168', 'JP', polar(MID, 205, 12 * NMI), 20, 6, true);
  const i168 = mkShip(ig, '伊-168', 'SS', 105, 20, 24, { r: 0, f: 0 }, { torps: 16, note: '海大六型 · 田边弥八少佐。凌晨刚炮击过中途岛' }); i168.sub.holdUntil = 1260;
  /* ----- 美方 ----- */
  const tf16 = mkGroup('TF16', '第16特混舰队', 'US', polar(MID, 45, 130 * NMI), 290, 25); tf16.dest = polar(MID, 300, 180 * NMI);
  const ent = mkShip(tf16, '企业', 'CV', 247, 32, 120, { r: -34, f: 0 }, { air: { F4F: 26, SBD: 36, TBD: 3 }, note: 'CV-6 · 已收容约克城的部分舰载机' });
  const hor = mkShip(tf16, '大黄蜂', 'CV', 247, 32, 120, { r: 34, f: 0 }, { air: { F4F: 20, SBD: 33, TBD: 0 }, note: 'CV-8' });
  ent.capTarget = hor.capTarget = 3;
  ['新奥尔良', '明尼阿波利斯', '文森斯', '北安普敦', '彭萨科拉'].forEach((n, i) => mkShip(tf16, n, 'CA', 179, 32, 85, ring(6, 85, i, .5)));
  mkShip(tf16, '亚特兰大', 'CL', 165, 32, 50, ring(6, 85, 5, .5), { note: 'CL-51 防空巡洋舰' });
  ['菲尔普斯', '沃登', '艾尔文', '康宁汉', '艾利特', '莫里'].forEach((n, i) => mkShip(tf16, n, 'DD', 104, 36, 26, ring(6, 140, i, .2)));
  const yg = mkGroup('YKT', '约克城救援队', 'US', polar(MID, 20, 150 * NMI), 90, 3); yg.dest = polar(yg, 90, 4000);
  const york = mkShip(yg, '约克城', 'CV', 247, 32, 120, { r: 0, f: 0 }, { air: { F4F: 0, SBD: 0, TBD: 0 }, note: 'CV-5 · 昨日中 3 弹 2 雷后弃舰，现由拖船拖带、抢修队登舰' });
  york.hp = 50; york.flood = 40; york.deckOut = true; york.deckRepairAt = 1e9; york.capTarget = 0; york.drift = true; york.spd = 3;
  mkShip(yg, '哈曼', 'DD', 106, 36, 26, { r: 7, f: 0 }, { note: 'DD-412 · 靠在约克城舷侧供电供水' });
  ['休斯', '鲍尔奇', '贝纳姆', '格温', '莫纳汉'].forEach((n, i) => mkShip(yg, n, 'DD', 106, 36, 26, ring(5, 55, i, .3)));
  const vireo = mkShip(yg, '绿鹃（拖船）', 'DD', 57, 14, 10, { r: 0, f: 16 }, { aa: .02, note: 'AT-144 扫雷舰改拖船' }); vireo.torpN = 0; vireo.gun = .2;
  for (const s of yg.ships) s.spd = 3;
  const tb = mkGroup('TAMBOR', '坦博尔', 'US', polar(mikuma, 80, 16 * NMI), 262, 6, true);
  mkShip(tb, '坦博尔', 'SS', 94, 20, 24, { r: 0, f: 0 }, { torps: 24, note: 'SS-198 · 凌晨就是她的出现导致日巡洋舰相撞' });
  /* ----- 双方已掌握的情报 ----- */
  hiryu.seen.US = { x: hiryu.x, z: hiryu.z, t: T0, hdg: 0 }; hiryu.ever.US = 1; S.hiryu = hiryu;
  S.key = { US: [ent, hor, york], JP: [mikuma, mogami, kumano, suzuya] }; S.flag = { US: ent, JP: mikuma };
  const pby = () => { for (let d = 225; d <= 345; d += 15) { const st = polar(MID, d, 20 * NMI), p1 = polar(MID, d, 480 * NMI), p2 = polar(p1, d + 90, 40 * NMI); spawnFlight(b, 'PBY', 1, 'scout', { x: st.x, z: st.z, alt: 20, wp: [p1, p2], hdg: d * D2R }); } };
  pby(); S.sched.push({ t: 1440 + 262, fn: pby });
  S.sched.push({ t: T0 + 40, fn: () => msg(null, '05:10 驱逐舰「卷云」向「飞龙」发射鱼雷进行雷击处分，但飞龙仍未沉没', hiryu, 1) });
  S.sched.push({ t: 550, fn: () => { if (!hiryu.dead) sink(hiryu); hg.spd = 30; hg.dest = polar(hg, 300, 4000); } });
  S.sched.push({ t: 412, fn: () => { york.seen.JP = { x: york.x, z: york.z, t: S.T, hdg: york.hdg }; york.ever.JP = 1; msg('JP', '筑摩 4 号水侦报告：发现一艘约克城级航母向右倾斜漂流，中途岛方位 ' + Math.round(brgDeg(MID, york)) + '° ' + Math.round(dist(MID, york) / NMI) + ' 海里，正被缓慢向东拖带', york, 3); } });
  S.sched.push({ t: 1260, fn: () => msg('JP', '联合舰队电令伊-168：“立即前往击沉漂流中的敌航母。”', i168, 2) });
  msg('JP', '6月5日 04:30 —— 作战已中止，全军西撤。三隈、最上相撞受损，只能以 14 节退却，天亮后必遭空袭。', c7);
  msg('US', '6月5日 04:30 —— 敌舰队正在西撤。PBY 已出动搜索；约克城仍浮在海上，救援队正设法把她拖回珍珠港。', MID);
  msg('US', '昨夜报告：西北方向仍有一艘燃烧中的敌航母（位置见海图）。', hiryu, 1);
  return S;
}
function aiPursuit(side) {
  const T = S.T, A = S.ai[side], night = isNight(T);
  if (side === 'JP') { const tk = S.tani; if (tk && !tk.dead && T >= 1020 && !A.tk) { A.tk = 1; tk.dest = polar(tk, 275, 5000); } return; }
  const g = S.groups.TF16, cars = g.ships.filter(s => s.isCV && canOp(s)), d5 = T < 1110, h = S.hiryu;
  const cont = S.ships.filter(s => s.side === 'JP' && !s.dead && !s.sub && !s.derelict && s.seen.US && T - s.seen.US.t < 1500);
  let chase = null;
  if (d5) chase = h.seen.US;
  else { let bs = -1e9; for (const e of cont) { const k = e.seen.US, est = polar(k, 265, (T - k.t) * Math.min(14, e.cap || 14) * KN), sc = CLS[e.cls].w * 3 + (e.spdLim ? 40 : 0) - dist(g, est) * .01; if (sc > bs) { bs = sc; chase = est; } } }
  g.spd = 25; g.dest = chase ? (dist(g, chase) > (d5 ? 165 : 120) * NMI ? { x: chase.x, z: chase.z } : null) : polar(MID, 270, 300 * NMI);
  if (!night) for (const c of cars) {
    if (c.pending.length || readyBombers(c) < 6) continue;
    if (d5) { if (T >= 900 && !c.d5 && dist(c, h.seen.US) <= 205 * NMI && !orderStrike(c, fullComp(c, 99, 0), h)) c.d5 = 1; continue; }
    let best = null, bs = -1e9; for (const e of cont) { const k = e.seen.US; if (T - k.t > 200) continue; const d = dist(c, k); if (d > 195 * NMI) continue; const sc = CLS[e.cls].w - d * .005; if (sc > bs) { bs = sc; best = e; } }
    if (best) orderStrike(c, fullComp(c, 12, 8), best);
  }
  if (!night && canOp(S.base) && !S.base.pending.length && readyBombers(S.base) >= 6) {
    let best = null, bd = 285 * NMI; for (const e of cont) { const k = e.seen.US; if (T - k.t > 200) continue; const d = dist(S.base, k); if (d < bd) { bd = d; best = e; } }
    if (best) orderStrike(S.base, fullComp(S.base, 99, 0), best);
  }
  if (T >= 1440 + 290 && !A.sc6 && cars.length) { A.sc6 = 1; cars.forEach((c, i) => { cmdScout(c, polar(c, 235 + i * 40, 250 * NMI)); cmdScout(c, polar(c, 255 + i * 40, 250 * NMI)); }); }
}
if (typeof module !== 'undefined') module.exports = { newGame, step, isNight, get S() { return S; }, PT, CLS, NMI, fmtT, tally, dist, MID };
