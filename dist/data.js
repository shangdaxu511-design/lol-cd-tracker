/* =========================================================
   data.js — 数据层 / 配置
   内置精简 CD 表、召唤师技能、充能配置、默认键位、里程碑，
   以及全部与状态相关的数据查询与 CD 计算函数。
   本文件不持有状态：app.js 启动时调用 CD.bind(state) 注入。
   ========================================================= */
'use strict';

window.CD = (function () {
  let S = null;                       // 运行时由 app.js 注入
  function bind(state) { S = state; }
  function need() { if (!S) throw new Error('CD 数据层尚未绑定状态'); return S; }

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function fmt(s) {
    const m = Math.floor(s / 60), x = Math.floor(s % 60);
    return String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0');
  }
  function R(base, step, n) {
    const out = [];
    for (let i = 0; i < (n || 5); i++) out.push(+(base - step * i).toFixed(1));
    return out;
  }

  /* ---------- 内置精简表演示数据（离线兜底，正式数值以 Data Dragon 为准） ---------- */
  const BUILTIN_CHAMPS = {
    Ahri:      {name:'阿狸',   Q:R(11,.5), W:R(9,.5),  E:R(12,.5), R:R(130,20,3)},
    Yasuo:     {name:'亚索',   Q:R(4,.15),W:R(26,1),  E:R(5,.25),R:R(80,15,3)},
    Zed:       {name:'劫',     Q:R(6,.25),W:R(20,1),  E:R(5,.25),R:R(120,20,3)},
    LeeSin:    {name:'李青',   Q:R(10,.5),W:R(14,.5), E:R(10,.5),R:R(110,20,3)},
    Jinx:      {name:'金克丝', Q:R(9,.3), W:R(10,.5), E:R(24,1), R:R(90,15,3)},
    Thresh:    {name:'锤石',   Q:R(20,1), W:R(22,1),  E:R(9,.5), R:R(120,20,3)},
    Lux:       {name:'拉克丝', Q:R(11,.5),W:R(11,.5), E:R(10,.5),R:R(80,10,3)},
    Ashe:      {name:'艾希',   Q:R(7,.3), W:R(18,1),  E:R(30,2), R:R(100,15,3)},
    Graves:    {name:'格雷福斯',Q:R(11,.5),W:R(22,1), E:R(16,.5),R:R(100,15,3)},
    Leona:     {name:'蕾欧娜', Q:R(6,.25),W:R(14,.5), E:R(10,.5),R:R(90,15,3)},
    Morgana:   {name:'莫甘娜', Q:R(10,.5),W:R(12,.5), E:R(18,1), R:R(110,15,3)},
    Lulu:      {name:'璐璐',   Q:R(7,.25),W:R(16,.5), E:R(10,.5),R:R(110,15,3)},
    Kaisa:     {name:'卡莎',   Q:R(9,.4), W:R(12,.5), E:R(16,.5),R:R(110,15,3)},
    Ezreal:    {name:'伊泽瑞尔',Q:R(5,.2),W:R(12,.5), E:R(19,.75),R:R(120,15,3)},
    Darius:    {name:'德莱厄斯',Q:R(9,.5),W:R(7,.25),E:R(24,1), R:R(120,20,3)},
    Garen:     {name:'盖伦',   Q:R(8,.3), W:R(24,1),  E:R(9,.3), R:R(120,20,3)},
    Malphite:  {name:'墨菲特', Q:R(8,.3), W:R(12,.5), E:R(7,.25),R:R(130,20,3)},
    Orianna:   {name:'奥莉安娜',Q:R(6,.25),W:R(9,.4), E:R(9,.4), R:R(110,15,3)},
    Syndra:    {name:'辛德拉', Q:R(4,.15),W:R(12,.5), E:R(15,.5),R:R(120,20,3)},
    Katarina:  {name:'卡特琳娜',Q:R(11,.5),W:R(15,.5),E:R(14,.5),R:R(90,15,3)},
    Fizz:      {name:'菲兹',   Q:R(8,.3), W:R(10,.4), E:R(16,.5),R:R(100,15,3)},
    Annie:     {name:'安妮',   Q:R(8,.3), W:R(8,.3),  E:R(14,.5),R:R(120,20,3)},
    Viego:     {name:'佛耶戈', Q:R(5,.2), W:R(12,.5), E:R(20,1), R:R(120,20,3)},
    Yone:      {name:'永恩',   Q:R(4,.15),W:R(16,.5), E:R(16,.5),R:R(120,20,3)},
    Nautilus:  {name:'诺提勒斯',Q:R(18,.75),W:R(12,.5),E:R(9,.4),R:R(120,20,3)},
    Janna:     {name:'迦娜',   Q:R(12,.5),W:R(8,.3), E:R(16,.5),R:R(120,20,3)},
    Vayne:     {name:'薇恩',   Q:R(4,.15),W:R(6,.25),E:R(20,1), R:R(100,15,3)},
    Irelia:    {name:'艾瑞莉娅',Q:R(11,.5),W:R(20,1), E:R(16,.5),R:R(125,20,3)},
    Aatrox:    {name:'亚托克斯',Q:R(13,.5),W:R(20,1), E:R(9,.4), R:R(120,20,3)}
  };
  const BUILTIN_SUMS = {
    Flash:   {name:'闪现', cd:300}, Ignite:{name:'点燃',cd:180}, Teleport:{name:'传送',cd:360},
    Smite:   {name:'惩戒', cd:90},  Exhaust:{name:'虚弱',cd:180}, Barrier:{name:'屏障',cd:180},
    Cleanse: {name:'净化', cd:210}, Ghost:{name:'疾跑',cd:210}, Heal:{name:'治疗',cd:240},
    Mark:    {name:'标记', cd:80}
  };
  /* 演示用充能技能（M4 充能分层计时） */
  const BUILTIN_CHARGES = { 'Smite':2, 'Ahri:R':2 };

  /* ---------- 键位与里程碑配置 ---------- */
  const DEFAULT_KEYS = {
    t1:'1',t2:'2',t3:'3',t4:'4',t5:'5',
    mQ:'Q',mW:'W',mE:'E',mR:'R',mD:'D',mF:'F',
    undo:'Z',minus:'-',plus:'=',ready:'0',reset:'F12',config:'P',swap:'S',hide:'\\',exit:'X'
  };
  const KEY_LABELS = {
    t1:'选目标 1',t2:'选目标 2',t3:'选目标 3',t4:'选目标 4',t5:'选目标 5',
    mQ:'标记 Q',mW:'标记 W',mE:'标记 E',mR:'标记 R',mD:'标记 D',mF:'标记 F',
    undo:'撤销',minus:'−5 秒',plus:'+5 秒',ready:'手动置就绪',reset:'一键清空',
    config:'阵容配置',swap:'局内换技能',hide:'隐藏 HUD',exit:'退出程序'
  };
  const KEYS_ALL = ['Q','W','E','R','D','F'];
  const MS = [
    ['M0','六阶段设计规格冻结','done'],
    ['M1','Tauri 骨架 + RegisterHotKey + 30 计时器 + HUD 四态 + 容错','done'],
    ['M2','Data Dragon 拉取/缓存/兜底 · 按等级估算 CD · 三档急速换算','new'],
    ['M3','窗口穿透/置顶复位 · 色盲友好 · 提示音 · 缩放与多显示器 DPI','part'],
    ['M4','充能分层 · 召唤师独立急速 · 局内换技能 · 社区包/自定义 JSON','new'],
    ['M5','热键冲突检测与改键 · 手动检查更新 · 打包与测试清单','new']
  ];

  /* ---------- 数据源三层优先级 ---------- */
  function tables() {
    const s = need();
    const champs = {};
    for (const k in BUILTIN_CHAMPS) champs[k] = BUILTIN_CHAMPS[k];
    // 阶段 8：构建期预置的全量中文数据（运行期零联网）
    if (s.ddPreset && s.ddPreset.champions) Object.assign(champs, s.ddPreset.champions);
    if (s.dd && s.dd.champions) Object.assign(champs, s.dd.champions);
    if (s.custom && s.custom.champions) Object.assign(champs, s.custom.champions);
    const sums = {};
    for (const k in BUILTIN_SUMS) sums[k] = BUILTIN_SUMS[k];
    if (s.ddPreset && s.ddPreset.summoners) Object.assign(sums, s.ddPreset.summoners);
    if (s.dd && s.dd.summoners) Object.assign(sums, s.dd.summoners);
    if (s.custom && s.custom.summoners) Object.assign(sums, s.custom.summoners);
    return {champs, sums};
  }
  function champTable() { return tables().champs; }
  function sumTable()   { return tables().sums; }
  function getChamp(id) { return champTable()[id] || null; }
  function getSum(id)   { return sumTable()[id] || null; }
  function champOptions() {
    const t = champTable();
    return Object.keys(t).sort((a,b)=>(t[a].name||a).localeCompare(t[b].name||b,'zh'));
  }
  function sumOptions() {
    const t = sumTable();
    return Object.keys(t).sort((a,b)=>(t[a].name||a).localeCompare(t[b].name||b,'zh'));
  }
  function sourceLabel() {
    const s = need();
    const base = s.ddPreset ? 'DDragon ' + (s.ddPreset.ver || '') + '（构建期预置）'
               : s.dd ? 'DDragon ' + (s.dd.ver || '') + '（本地缓存）'
               : '内置演示表（离线兜底）';
    if (s.custom && (s.custom.champions || s.custom.summoners)) return '自定义覆盖 + ' + base;
    return base;
  }

  /* ---------- 等级 / 档位 / CD 计算 ---------- */
  function levelFromTime(sec) { return clamp(Math.floor(sec / 60 * 0.8) + 1, 1, 18); }
  function rankFor(key) {
    const s = need();
    if (!s.autoLevel) return key === 'R' ? clamp(s.manualRank, 1, 3) : s.manualRank;
    const lvl = levelFromTime((Date.now() - s.startAt) / 1000);
    if (key === 'R') return lvl >= 16 ? 3 : (lvl >= 11 ? 2 : 1);
    return clamp(Math.ceil(lvl / 3.6), 1, 5);
  }
  function baseCD(slot, key) {
    if (key === 'D' || key === 'F') {
      const sp = getSum(slot[key.toLowerCase()]);
      return sp ? sp.cd : 300;
    }
    const c = getChamp(slot.champ);
    if (!c) return 12;
    const arr = c[key] || [10];
    return arr[clamp(rankFor(key) - 1, 0, arr.length - 1)];
  }
  function effectiveCD(slot, key) {
    const s = need();
    const ov = s.overrides[slot.champ + ':' + key];
    let base = (ov !== undefined && ov !== null && ov !== '') ? Number(ov) : baseCD(slot, key);
    if (!isFinite(base) || base <= 0) base = baseCD(slot, key);
    const haste = (key === 'D' || key === 'F') ? s.hasteSum : s.hasteChamp;
    return Math.max(0.5, +(base / (1 + haste / 100)).toFixed(2));
  }
  function chargeMax(slot, key) {
    const s = need();
    const ck = slot.champ + ':' + key;
    const sk = (key === 'D' || key === 'F') ? slot[key.toLowerCase()] : null;
    const fromBuiltin = sk && BUILTIN_CHARGES[sk] ? BUILTIN_CHARGES[sk] : (BUILTIN_CHARGES[ck] || 0);
    const custom = (s.custom && s.custom.charges) ? (s.custom.charges[ck] || s.custom.charges[sk] || 0) : 0;
    /* 阶段 8 预置的数据契约：dd-data.json 里的 charges 映射，阶段 10 只需填值 */
    const preset = (s.ddPreset && s.ddPreset.charges) ? (s.ddPreset.charges[ck] || s.ddPreset.charges[sk] || 0) : 0;
    return Math.max(1, custom || preset || fromBuiltin || s.chargeDefault);
  }

  const api = {
    bind, clamp, fmt, R,
    BUILTIN_CHAMPS, BUILTIN_SUMS, BUILTIN_CHARGES,
    DEFAULT_KEYS, KEY_LABELS, KEYS_ALL, MS,
    tables, champTable, sumTable, getChamp, getSum, champOptions, sumOptions, sourceLabel,
    levelFromTime, rankFor, baseCD, effectiveCD, chargeMax
  };
  /* 挂到全局，保持 app.js 原有的无前缀调用形式 */
  Object.assign(window, api);
  return api;
})();
