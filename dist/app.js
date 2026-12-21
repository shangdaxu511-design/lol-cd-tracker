/* =========================================================
   app.js — 应用逻辑
   状态 / 双运行通道 / 计时引擎 / 渲染 / 命令分发 / UI 绑定
   与 data.js 配合：CD.bind(state) 注入数据层状态。
   ========================================================= */
'use strict';

/* ---------- 运行通道检测（阶段 7：双通道自适应） ---------- */
const Tauri = (function () {
  const t = window.__TAURI__ || null;
  return {
    present: !!t,
    fs:     t && t.fs     ? t.fs     : null,
    event:  t && t.event  ? t.event  : null,
    invoke: t && t.invoke ? t.invoke : null
  };
})();

const Bridge = {
  isNative() { return Tauri.present; },

  /* 持久化到 appDataDir/lol-cd/*.json（原生通道），浏览器通道只写 localStorage */
  async persist(k, v) {
    if (!Tauri.present || !Tauri.fs) return;
    try {
      const fs = Tauri.fs, dir = fs.BaseDirectory.AppData;
      await fs.createDir('lol-cd', {dir: dir, recursive: true});
      await fs.writeTextFile('lol-cd/' + k + '.json', JSON.stringify(v), {dir: dir});
    } catch (e) { /* 写失败不阻断使用，localStorage 已保底 */ }
  },
  async remove(k) {
    if (!Tauri.present || !Tauri.fs) return;
    try { await Tauri.fs.removeFile('lol-cd/' + k + '.json', {dir: Tauri.fs.BaseDirectory.AppData}); }
    catch (e) {}
  },
  async hydrate() {
    if (!Tauri.present || !Tauri.fs) return false;
    const keys = ['slots','overrides','hotkeys','custom','dd','scale','floatPos','seeded','mode'];
    let changed = false;
    for (const k of keys) {
      try {
        const txt = await Tauri.fs.readTextFile('lol-cd/' + k + '.json', {dir: Tauri.fs.BaseDirectory.AppData});
        localStorage.setItem('lolcd.' + k, JSON.stringify(JSON.parse(txt)));
        changed = true;
      } catch (e) { /* 文件不存在则沿用内置/本地缓存 */ }
    }
    return changed;
  },

  /* 热键事件：原生通道订阅 Rust emit 的 cd-command；浏览器通道回退 DOM keydown */
  onCommand(cb) {
    if (Tauri.present && Tauri.event) {
      Tauri.event.listen('cd-command', e => cb(e.payload));
      return;
    }
    document.addEventListener('keydown', e => {
      if (!e.altKey) return;
      const tag = (e.target.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const hk = state.hotkeys;
      /* e.key 与 e.code 双候选匹配：避开键盘布局 / 输入法 / 小键盘差异 */
      const candidates = keyCandidates(e);
      const action = Object.keys(hk).find(a => candidates.indexOf(String(hk[a]).toUpperCase()) >= 0);
      if (!action) return;
      e.preventDefault();
      cb(commandFor(action));
    });
  },
  async registerHotkeys(keys) {
    if (Tauri.present && Tauri.invoke) {
      try {
        const failed = await Tauri.invoke('register_hotkeys', {keys: keys});
        if (failed && failed.length) {
          state.hotkeyFailed = failed;                 /* 阶段 19：顶栏与键位页立即可见 */
          Bridge.report('hotkey', '以下热键被系统/游戏占用，请到「键位」改键：' +
            failed.map(k => (window.KEY_LABELS && KEY_LABELS[k]) || k).join('、') +
            '（按 Alt+X 退出重开后，点极简条上的「键位」即可改）');
          return failed;
        }
        Bridge.clearHotkey();                        /* 阶段 19：改键成功后复位「已降级」 */
      } catch (e) { Bridge.report('hotkey', '热键注册调用失败'); }
    }
    return [];
  },
  /* 阶段 19：热键恢复正常后清掉降级态。此前 report() 把 degraded 置 true 后永不复位，
     导致用户即使改键成功，顶栏也一直显示红色「已降级」。 */
  clearHotkey() {
    state.hotkeyFailed = [];
    if (!state.hotkeyWarn) return;
    state.hotkeyWarn = false;
    state.degraded = false;
    const el = $('#health'); if (el) { el.textContent = '正常'; el.style.color = 'var(--ready)'; }
    const st = $('#stHealth'); if (st) st.className = 'stat';
    log('热键注册恢复正常', null, 'info');
    if (typeof renderSoloHead === 'function') renderSoloHead();
  },
  /* 阶段 11：统一异常上报 + 顶栏告警（不弹窗、不打断对局） */
  report(kind, msg) {
    state.degraded = true;
    if (kind === 'hotkey') state.hotkeyWarn = true;   /* 阶段 19：供 clearHotkey 判断可否复位 */
    const el = $('#health');
    if (el) { el.textContent = '已降级'; el.style.color = 'var(--danger)'; }
    const st = $('#stHealth'); if (st) st.className = 'stat warn';
    log('[' + kind + '] ' + msg, null, 'error');
    if (typeof renderSoloHead === 'function') renderSoloHead();
  },
  /* 阶段 15：退出程序。原生窗口无边框 / 跳过任务栏 / 鼠标穿透，
     既没有 × 也没有任务栏图标，必须由 Alt+X 显式退出。
     浏览器预览版没有可退出的进程，只给提示。 */
  async exit() {
    if (Tauri.present && Tauri.invoke) {
      try { await Tauri.invoke('exit_app'); return; } catch (e) {}
    }
    log('浏览器预览版请直接关闭标签页；原生版用 Alt+X 退出', null, 'info');
  },
  async setClickThrough(on) {
    if (Tauri.present && Tauri.invoke) {
      try { await Tauri.invoke('set_click_through', {on: on}); } catch (e) {}
    }
  },
  /* 阶段 9：三态机命令 */
  async setWindowMode(mode) {
    if (Tauri.present && Tauri.invoke) {
      try { await Tauri.invoke('set_window_mode', {mode: mode}); } catch (e) {}
    }
  },
  async placeWindow(x, y) {
    if (Tauri.present && Tauri.invoke) {
      try { await Tauri.invoke('place_window', {x: x, y: y}); } catch (e) {}
    }
  },
  /* 阶段 16：极简条与设置弹窗之间临时切换窗口尺寸（浏览器通道无窗口，静默忽略） */
  async setWindowSize(w, h) {
    if (Tauri.present && Tauri.invoke) {
      try { await Tauri.invoke('set_window_size', {w: w, h: h}); } catch (e) {}
    }
  },
  /* 阶段 10：导出双通道。原生写 appDataDir，浏览器回退 Blob 下载。 */
  async exportFile(name, text) {
    if (Tauri.present && Tauri.fs) {
      try {
        const fs = Tauri.fs, dir = fs.BaseDirectory.AppData;
        await fs.createDir('lol-cd', {dir: dir, recursive: true});
        await fs.writeTextFile('lol-cd/' + name, text, {dir: dir});
        log('已导出到 appDataDir/lol-cd/' + name, 'hl');
        return;
      } catch (e) { /* 回退浏览器下载 */ }
    }
    const blob = new Blob([text], {type:'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    log('已导出 ' + name + '（浏览器下载）');
  }
};

/* ---------- 存储：localStorage 即时缓存 + appDataDir 持久权威源 ---------- */
const LS = {
  get(k, d) {
    try { const v = localStorage.getItem('lolcd.' + k); return v === null ? d : JSON.parse(v); }
    catch (e) { return d; }
  },
  set(k, v) {
    try { localStorage.setItem('lolcd.' + k, JSON.stringify(v)); } catch (e) {}
    Bridge.persist(k, v);
  },
  del(k) {
    try { localStorage.removeItem('lolcd.' + k); } catch (e) {}
    Bridge.remove(k);
  }
};

const $  = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const CD = window.CD;

/* ---------- 状态 ---------- */
function freshSlot(champ, d, f) { return {champ: champ || '', d: d || 'Flash', f: f || 'Ignite', timers: {}}; }
const DEMO_SLOTS = [
  freshSlot('Ahri','Flash','Ignite'), freshSlot('Yasuo','Flash','Teleport'),
  freshSlot('LeeSin','Smite','Flash'), freshSlot('Jinx','Flash','Heal'),
  freshSlot('Thresh','Ignite','Flash')
];

/* 阶段 16：只保留 DEFAULT_KEYS 中仍存在的动作，避免旧版 20 键存档把已删除的键重新注册
   阶段 19：额外检测「值撞车」——两个动作被改成同一个字母时，RegisterHotKey 会静默覆盖，
   表现为「标记 Q 没反应」「标记 Q 和撤销冲突」。此处把冲突动作自动回退到默认键或备用字母，
   并把修复记录挂到 window.__hotkeyRepairs，启动后由 installHotkeys 写进操作日志。 */
function cleanHotkeys(saved) {
  const out = {}, used = {}, repairs = [];
  const POOL = 'ASDFGHJKLCTYUIOPBNM123456789';
  Object.keys(DEFAULT_KEYS).forEach(k => {
    let v = saved && saved[k] ? String(saved[k]).trim().toUpperCase() : DEFAULT_KEYS[k];
    if (!v) v = DEFAULT_KEYS[k];
    if (used[v]) {
      let pick = used[DEFAULT_KEYS[k]] ? '' : DEFAULT_KEYS[k];
      if (!pick) { for (const c of POOL) { if (!used[c]) { pick = c; break; } } }
      repairs.push((window.KEY_LABELS && KEY_LABELS[k]) || k);
      if (pick) v = pick;
    }
    used[v] = 1;
    out[k] = v;
  });
  window.__hotkeyRepairs = repairs;
  return out;
}
const state = {
  mode: LS.get('mode', 'solo'),      /* solo 极简单英雄 / full 完整 5 人版 */
  inGame: false,                    /* 局前配置保存后进入对局穿透态 */
  slots: LS.get('slots', null) || JSON.parse(JSON.stringify(DEMO_SLOTS)),
  target: 0,
  undo: [],
  last: null,
  startAt: Date.now(),
  running: true,
  autoLevel: true,
  manualRank: 1,
  hasteChamp: 0,
  hasteSum: 0,
  sound: true,
  chargeDefault: 1,
  overrides: LS.get('overrides', {}),
  hotkeys: cleanHotkeys(LS.get('hotkeys', {})),
  custom: LS.get('custom', null),
  dd: LS.get('dd', null),
  ddPreset: window.DD_PRESET || null,   /* 阶段 8：构建期预置的全量中文数据 */
  hidden: false,
  modalOpen: false,
  floatMode: false,
  floatPos: LS.get('floatPos', {x:40,y:120}),
  scale: LS.get('scale', 100),
  justUntil: {},
  prevRemaining: {},
  flashUntil: {},                /* 阶段 17：每次标记给格子一次可见的「按键已生效」反馈 */
  logEntries: LS.get('log', []),
  degraded: false,
  hotkeyWarn: false,               /* 阶段 19：标记降级是否由热键引起，便于成功后复位 */
  hotkeyFailed: []
};
CD.bind(state);   /* 数据层与状态绑定 */

/* ---------- 命令分发（前后端统一协议） ----------
   Rust 侧 emit("cd-command", payload) 与浏览器热键都走这里。
   payload: {action, index?, key?}
   action: target | mark | undo | minus | plus | ready | reset | config | swap | hide | exit
------------------------------------------------ */
CD.command = function (p) {
  if (!p || !p.action) return;
  /* exit 始终可用：无边框窗口没有关闭按钮，即使配置弹窗打开也必须能退出 */
  if (state.modalOpen && p.action !== 'exit') return;   /* 阶段 9：模态框打开时屏蔽其余全局热键，避免穿透到输入框 */
  switch (p.action) {
    case 'target':
      state.target = clamp(p.index, 0, 4);
      renderRows(); log('切换目标 → ' + (state.target + 1) + ' 号', 'hl'); break;
    case 'mark':   mark(state.target, p.key); break;
    case 'undo':   undo(); break;
    case 'minus':  adjust(-5); break;
    case 'plus':   adjust(5); break;
    case 'ready':  forceReady(); break;
    case 'reset':  resetAll(); break;
    case 'config': buildSetup(); openModal('#mSetup'); break;
    case 'swap':   buildSwap();  openModal('#mSwap');  break;
    case 'hide':
      state.hidden = !state.hidden;
      $('#hud').style.visibility = state.hidden ? 'hidden' : 'visible';
      log(state.hidden ? '隐藏 HUD' : '显示 HUD'); break;
    case 'exit':   Bridge.exit(); break;
  }
};

/* ---------- 计时核心 ---------- */
function remaining(t, now) {
  if (!t) return 0;
  if (t.kind === 'charge') {
    while (t.queue.length && t.queue[0] <= now) { t.queue.shift(); t.available = Math.min(t.max, t.available + 1); }
    if (t.available > 0) return 0;
    return t.queue.length ? Math.max(0, (t.queue[0] - now) / 1000) : 0;
  }
  return Math.max(0, (t.readyAt - now) / 1000);
}
function snapshot() { return JSON.parse(JSON.stringify(state.slots)); }
function pushUndo() { state.undo.push(snapshot()); if (state.undo.length > 40) state.undo.shift(); }
function undo() {
  if (!state.undo.length) { log('无撤销记录'); return; }
  state.slots = state.undo.pop(); log('撤销上一次标记', 'hl'); renderRows();
}
function adjust(delta) {
  if (!state.last) { log('请先标记一个技能'); return; }
  const si = state.last.si, key = state.last.key, t = state.slots[si].timers[key];
  if (!t) { log('该槽位无计时'); return; }
  pushUndo();
  if (t.kind === 'charge') t.queue = t.queue.map(x => Math.max(Date.now(), x + delta * 1000));
  else t.readyAt = Math.max(Date.now(), t.readyAt + delta * 1000);
  log((delta > 0 ? '+' : '') + delta + 's → 目标' + (si + 1) + ' ' + key, 'hl');
}
function forceReady() {
  if (!state.last) { log('请先标记一个技能'); return; }
  const si = state.last.si, key = state.last.key;
  pushUndo(); state.slots[si].timers[key] = null;
  state.justUntil[si + ':' + key] = Date.now() + 3000;
  log('手动置就绪 → 目标' + (si + 1) + ' ' + key, 'hl');
}
function resetAll() {
  pushUndo(); state.slots.forEach(s => { s.timers = {}; });
  state.last = null; log('一键清空全部计时器', 'hl');
}
function mark(si, key) {
  const s = state.slots[si];
  if (!s.champ) { log('目标 ' + (si + 1) + ' 未配置英雄'); return; }
  const cd = effectiveCD(s, key), now = Date.now(), max = chargeMax(s, key);
  /* 阶段 17：官方 CD 为 0 的技能（如艾希 Q）只会得到 0.5s 兜底，看起来像「没反应」。
     这里写明原因并照常给出按键反馈，避免用户以为热键坏了。 */
  if (!isFinite(cd) || cd < 1) {
    log('目标' + (si + 1) + ' ' + key + ' 的官方 CD 为 0，仅按 0.5s 兜底计时；可在完整版「单技能覆盖」填真实秒数', null, 'warn');
  }
  state.flashUntil[si + ':' + key] = now + 420;
  pushUndo();
  if (max > 1) {
    let t = s.timers[key];
    if (!t || t.kind !== 'charge') t = {kind:'charge',max:max,available:max,queue:[],recharge:cd,total:cd};
    t.max = max; t.recharge = cd; t.total = cd;
    if (t.available <= 0) { log('目标' + (si + 1) + ' ' + key + ' 充能耗尽，未记录'); state.undo.pop(); return; }
    t.available--; t.queue.push(now + cd * 1000); t.queue.sort((a,b) => a - b);
    s.timers[key] = t;
    log('标记 目标' + (si + 1) + ' ' + key + ' → ' + cd.toFixed(1) + 's（充能 ' + t.available + '/' + max + '）');
  } else {
    s.timers[key] = {kind:'single', readyAt:now + cd * 1000, total:cd};
    log('标记 目标' + (si + 1) + ' ' + key + ' → ' + cd.toFixed(1) + 's');
  }
  state.last = {si: si, key: key};
  renderRows();
}

/* ---------- 渲染 ---------- */
function renderRows() {
  const body = $('#hudBody'); body.innerHTML = '';
  const tbl = champTable(), st = sumTable();
  const rows = state.mode === 'solo' ? [state.slots[0]] : state.slots;
  rows.forEach((s, si) => {
    const row = document.createElement('div');
    row.className = 'row' + (si === state.target ? ' target' : ''); row.dataset.si = si;
    /* 浏览器回退通道没有原生鼠标穿透，点击行即可切换目标；原生 overlay 态点击到不了，互不干扰 */
    if (!Bridge.isNative()) {
      row.style.cursor = 'pointer';
      row.title = '点击切换目标（浏览器回退通道）';
      row.addEventListener('click', () => {
        if (state.modalOpen) return;
        CD.command({action: 'target', index: si});
      });
    }
    const cname = s.champ ? (tbl[s.champ] ? (tbl[s.champ].short || tbl[s.champ].name) : s.champ) : '未配置';
    const badge = document.createElement('div'); badge.className = 'champ';
    badge.innerHTML = '<span class="badge">' + (si + 1) + '</span><span class="cname" title="' + cname + '">' + cname + '</span>';
    row.appendChild(badge);
    const grid = document.createElement('div'); grid.className = 'skills';
    KEYS_ALL.forEach(key => {
      const sk = document.createElement('div'); sk.className = 'sk'; sk.dataset.key = key;
      let sub = '';
      if (key === 'D' || key === 'F') { const o = st[s[key.toLowerCase()]]; sub = o ? o.name.slice(0, 2) : ''; }
      sk.innerHTML = '<span class="k">' + key + (sub ? '<br><span style="font-size:8px;opacity:.65">' + sub + '</span>' : '') + '</span>' +
                     '<span class="v">就绪</span><span class="chg"></span><i class="bar"></i>';
      grid.appendChild(sk);
    });
    row.appendChild(grid); body.appendChild(row);
  });
  updateHUD(Date.now(), true);
}
function updateHUD(now) {
  state.slots.forEach((s, si) => {
    const row = $('#hudBody .row[data-si="' + si + '"]'); if (!row) return;
    KEYS_ALL.forEach(key => {
      const el = row.querySelector('.sk[data-key="' + key + '"]'); if (!el) return;
      const t = s.timers[key];
      const rem = remaining(t, now);
      const total = t ? t.total : 0;
      let barRem = rem;                     /* 阶段 17：充能技能用「下一层恢复进度」画进度条 */
      const prev = state.prevRemaining[si + ':' + key];
      let cls = 'ready', val = '就绪', chg = '';
      if (rem > 5) { cls = 'cooling'; val = Math.ceil(rem) + 's'; }
      else if (rem > 0) { cls = 'soon'; val = rem.toFixed(1) + 's'; }
      else {
        cls = 'ready'; val = '就绪';
        if (prev > 0 && (state.justUntil[si + ':' + key] || 0) > now) cls = 'just';
        if (prev > 0 && !(state.justUntil[si + ':' + key] > now)) {
          state.justUntil[si + ':' + key] = now + 3000; cls = 'just';
          if (state.sound) beep();
        }
      }
      if (t && t.kind === 'charge') {
        chg = t.available + '/' + t.max;
        if (t.queue && t.queue.length) barRem = Math.max(0, (t.queue[0] - now) / 1000);
        /* 阶段 17：还有可用层数时主数字直接显示「剩余层/总层」。
           此前 remaining() 对 available>0 返回 0，主数字恒为「就绪」，
           在 360×96 紧凑条里只有极小的 1/2 变化，用户以为按键无效。 */
        if (t.available > 0) { cls = 'ready'; val = t.available + '/' + t.max; chg = '层'; }
      }
      if (!s.champ) cls += ' empty';
      /* 阶段 17：每次标记闪一下，即使秒数没变（如阿狸 Q 恒 7s）也能确认按键生效 */
      if ((state.flashUntil[si + ':' + key] || 0) > now) cls += ' flash';
      el.className = 'sk ' + cls;
      el.dataset.state = cls.split(' ')[0];   /* 阶段 9：形状冗余编码的状态钩子 */
      el.querySelector('.v').textContent = val;
      el.querySelector('.chg').textContent = chg;
      el.querySelector('.bar').style.width = total > 0 ? (clamp(barRem / total, 0, 1) * 100) + '%' : '0%';
      state.prevRemaining[si + ':' + key] = rem;
    });
  });
  $('#clock').textContent = fmt((now - state.startAt) / 1000);
  const lvl = levelFromTime((now - state.startAt) / 1000);
  $('#lvl').textContent = state.autoLevel ? lvl : (state.manualRank + ' 档');
  $('#tgt').textContent = (state.target + 1) + ' 号';
  $('#srcName').textContent = sourceLabel();
  $('#stSource').className = 'stat' + ((state.ddPreset || state.dd) ? ' ok' : ' warn');
  if ($('#chan')) $('#chan').textContent = Bridge.isNative() ? 'Tauri 原生' : '浏览器回退';
}
let audioCtx = null;
function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = 'sine'; o.frequency.value = 880;
    g.gain.setValueAtTime(.001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(.12, audioCtx.currentTime + .01);
    g.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime + .18);
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + .2);
  } catch (e) {}
}
/* 阶段 11：三级日志 + 环形缓冲 200 条持久化（脱敏：只记动作与槽位，不记阵容详情） */
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function renderLog() {
  $('#log').innerHTML = state.logEntries.slice(0, 60).map(e => {
    const color = e.level === 'error' ? 'var(--danger)'
                : e.level === 'warn' ? 'var(--soon)'
                : (e.hl ? 'var(--accent2)' : 'var(--dim)');
    return '<div><span style="opacity:.5">' + esc(e.t) + '</span> <span style="color:' + color + '">[' +
           esc(e.level) + '] ' + esc(e.msg) + '</span></div>';
  }).join('');
}
function log(msg, cls, level) {
  const t = new Date().toLocaleTimeString('zh-CN', {hour12: false});
  const lv = level || 'info';
  state.logEntries.unshift({t: t, level: lv, msg: msg, hl: cls === 'hl'});
  if (state.logEntries.length > 200) state.logEntries.length = 200;
  LS.set('log', state.logEntries);
  renderLog();
}
function renderMS() {
  $('#msList').innerHTML = MS.map(m => '<div class="ms"><span class="id">' + m[0] + '</span>' +
    '<span class="txt">' + m[1] + '</span><span class="st ' + m[2] + '">' +
    ({done:'已完成',part:'部分完成',new:'本次新增',todo:'待做'}[m[2]]) + '</span></div>').join('');
}

/* ---------- 弹窗 ---------- */
function openModal(id) {
  $('#mask').classList.remove('hide'); $$('.modal').forEach(m => m.classList.add('hide')); $(id).classList.remove('hide');
  state.modalOpen = true; Bridge.setWindowMode('interactive');   /* 阶段 9 三态机 */
  if (state.mode === 'solo') Bridge.setWindowSize(360, 320);      /* 阶段 16：弹窗需要临时高度 */
}
function closeModal() {
  $('#mask').classList.add('hide'); $$('.modal').forEach(m => m.classList.add('hide'));
  state.modalOpen = false;
  Bridge.setWindowMode(state.mode === 'solo' ? (state.inGame ? 'overlay' : 'interactive') : 'interactive');
  if (state.mode === 'solo') Bridge.setWindowSize(360, 96);
}
$('#mask').addEventListener('click', e => { if (e.target.id === 'mask' || e.target.hasAttribute('data-close')) closeModal(); });
$$('[data-close]').forEach(b => b.addEventListener('click', closeModal));

/* ---------- 阶段 16：极简模式（单英雄 / 8 键 / 单行紧凑条） ---------- */
function renderSoloHead() {
  const s = state.slots[0], tbl = champTable();
  const name = s && s.champ ? (tbl[s.champ] ? (tbl[s.champ].short || tbl[s.champ].name) : s.champ) : '未配置';
  if ($('#soloName')) $('#soloName').textContent = name;
  const dot = $('#soloDot'), hs = $('#soloHealth'), bad = state.hotkeyFailed || [];
  if (dot) dot.style.background = state.degraded ? 'var(--danger)' : 'var(--ready)';
  if (hs) {
    const names = bad.map(k => (typeof KEY_LABELS !== 'undefined' && KEY_LABELS[k]) || k).join('、');
    hs.textContent = state.degraded ? (bad.length ? '已降级(' + bad.length + ')' : '已降级') : '正常';
    hs.style.color = state.degraded ? 'var(--danger)' : 'var(--ready)';
    hs.title = bad.length ? '被占用的动作：' + names + '｜按 Alt+X 退出重开后点「键位」改键' : '';
  }
}
function applyMode() {
  const solo = state.mode === 'solo';
  document.body.classList.toggle('mode-solo', solo);
  document.body.classList.toggle('in-game', solo && state.inGame);
  Bridge.setWindowSize(solo ? 360 : 460, solo ? 96 : 430);
  Bridge.setWindowMode(solo ? (state.inGame ? 'overlay' : 'interactive') : 'interactive');
  renderRows(); applyScale(); renderSoloHead();
}
function setMode(m) {
  state.mode = m; state.inGame = false;
  LS.set('mode', m); Bridge.persist('mode', m);
  applyMode();
}
function buildSoloSetup() {
  const champs = champOptions(), sums = sumOptions(), s = state.slots[0];
  const opt = (list, cur, tbl) => list.map(v => {
    const n = tbl && tbl[v] && tbl[v].name ? tbl[v].name + ' · ' : '';
    return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + n + v + '</option>';
  }).join('');
  $('#soloChamp').innerHTML = opt(champs, s.champ, champTable());
  $('#soloD').innerHTML = opt(sums, s.d, sumTable());
  $('#soloF').innerHTML = opt(sums, s.f, sumTable());
  $('#soloHaste').value = String(state.hasteChamp);
}
$('#btnPick').onclick = () => { buildSoloSetup(); openModal('#mSolo'); };
$('#btnSoloKeys').onclick = () => { buildKeys(); openModal('#mKeys'); };
$('#btnSoloSave').onclick = () => {
  const s = state.slots[0];
  s.champ = $('#soloChamp').value; s.d = $('#soloD').value; s.f = $('#soloF').value;
  state.hasteChamp = Number($('#soloHaste').value);
  LS.set('slots', state.slots); LS.set('hasteChamp', state.hasteChamp);
  state.inGame = true;
  closeModal(); applyMode();
  log('局前配置完成 → ' + s.champ + '，已进入对局穿透态', 'hl');
};
$('#btnToFull').onclick = () => { closeModal(); setMode('full'); log('已切回完整 5 人版（调试台）', 'hl'); };
$('#btnToSolo').onclick = () => { setMode('solo'); log('已切回极简单英雄模式', 'hl'); };

/* 阵容配置 */
function buildSetup() {
  const champs = champOptions(), sums = sumOptions();
  const box = $('#setupRows'); box.innerHTML = '';
  state.slots.forEach((s, i) => {
    const row = document.createElement('div'); row.className = 'setup-row';
    const opt = (list, cur, tbl) => list.map(v => {
      const n = tbl && tbl[v] && tbl[v].name ? tbl[v].name + ' · ' : '';
      return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + n + v + '</option>';
    }).join('');
    row.innerHTML = '<span class="no">' + (i + 1) + '</span>' +
      '<select data-i="' + i + '" data-f="champ">' + opt(champs, s.champ, champTable()) + '</select>' +
      '<select data-i="' + i + '" data-f="d">' + opt(sums, s.d, sumTable()) + '</select>' +
      '<select data-i="' + i + '" data-f="f">' + opt(sums, s.f, sumTable()) + '</select>';
    box.appendChild(row);
  });
  $('#ovSlot').innerHTML = state.slots.map((s, i) => '<option value="' + i + '">目标 ' + (i + 1) + ' · ' + (s.champ || '未配置') + '</option>').join('');
}
$('#btnSetup').onclick = () => { buildSetup(); openModal('#mSetup'); };
$('#btnDemo').onclick = () => { state.slots = JSON.parse(JSON.stringify(DEMO_SLOTS)); buildSetup(); log('载入演示阵容'); };
$('#btnSaveSetup').onclick = () => {
  $$('#setupRows select').forEach(sel => { state.slots[+sel.dataset.i][sel.dataset.f] = sel.value; });
  LS.set('slots', state.slots); log('阵容已保存'); renderRows(); closeModal();
};
$('#ovSet').onclick = () => {
  const si = +$('#ovSlot').value, key = $('#ovKey').value, v = $('#ovVal').value.trim();
  const k = state.slots[si].champ + ':' + key;
  if (v === '') { delete state.overrides[k]; log('清除覆盖 目标' + (si + 1) + ' ' + key); }
  else { state.overrides[k] = Number(v); log('覆盖 目标' + (si + 1) + ' ' + key + ' → ' + v + 's'); }
  LS.set('overrides', state.overrides); $('#ovVal').value = '';
};

/* 局内换技能（M4） */
function buildSwap() {
  $('#swSlot').innerHTML = state.slots.map((s, i) => '<option value="' + i + '">目标 ' + (i + 1) + ' · ' + (s.champ || '未配置') + '</option>').join('');
  $('#swSpell').innerHTML = sumOptions().map(v => '<option value="' + v + '">' + (getSum(v).name || v) + '</option>').join('');
}
$('#btnSwap').onclick = () => { buildSwap(); openModal('#mSwap'); };
$('#btnDoSwap').onclick = () => {
  const si = +$('#swSlot').value, key = $('#swKey').value, sp = $('#swSpell').value;
  const keep = $('#swKeep') && $('#swKeep').checked;
  pushUndo(); state.slots[si][key.toLowerCase()] = sp;
  if (!keep) state.slots[si].timers[key] = null;
  LS.set('slots', state.slots); renderRows();
  log('局内换技能 → 目标' + (si + 1) + ' ' + key + ' = ' + (getSum(sp).name || sp) + (keep ? '（保留计时）' : '（清空计时）'), 'hl');
  closeModal();
};

/* 键位（M5）：保存后重新注册原生热键 */
function buildKeys() {
  const bad = state.hotkeyFailed || [];
  $('#keysGrid').innerHTML = Object.keys(DEFAULT_KEYS).map(k =>
    '<div class="field"><label>' + KEY_LABELS[k] + '</label><input data-k="' + k + '" value="' +
    String(state.hotkeys[k]).replace(/"/g, '&quot;') + '" maxlength="4"' +
    (bad.includes(k) ? ' style="border-color:var(--danger);color:var(--danger)"' : '') + '></div>').join('');
  $('#keysErr').textContent = bad.length ? '以下热键被系统占用，请改键：' + bad.map(k => KEY_LABELS[k] || k).join('、') : '';
}
$('#btnKeys').onclick = () => { buildKeys(); openModal('#mKeys'); };
$('#btnResetKeys').onclick = () => { state.hotkeys = cleanHotkeys({}); LS.set('hotkeys', state.hotkeys); Bridge.registerHotkeys(state.hotkeys); buildKeys(); log('键位恢复默认'); };
$('#btnSaveKeys').onclick = () => {
  const next = {}, seen = {}, dup = [];
  $$('#keysGrid input').forEach(inp => {
    const k = inp.dataset.k, v = inp.value.trim().toUpperCase();
    next[k] = v; if (v) { if (seen[v]) dup.push(v); seen[v] = 1; }
  });
  if (dup.length) { $('#keysErr').textContent = '冲突：Alt+' + [...new Set(dup)].join('、Alt+') + ' 被多个动作占用，请修改后再保存。'; return; }
  const empty = Object.keys(next).filter(k => !next[k]);
  if (empty.length) { $('#keysErr').textContent = '有 ' + empty.length + ' 个键位为空，请填写。'; return; }
  state.hotkeys = next; LS.set('hotkeys', next);
  Bridge.registerHotkeys(next).then(failed => {
    state.hotkeyFailed = failed || [];
    if (failed.length) { buildKeys(); openModal('#mKeys'); log('部分热键注册失败，已在键位表标红', null, 'warn'); }
    else log('键位已保存（已重新注册原生热键）');
  });
  closeModal();
};

/* ---------- 数据 / Data Dragon（M2 / M4 / M5） ---------- */
function ddInfo() {
  const p = state.ddPreset;
  const c = state.custom ? Object.keys(state.custom.champions || {}).length : 0;
  $('#ddInfo').innerHTML = p
    ? '当前使用<b>构建期预置 Data Dragon ' + (p.ver || '?') + '</b>（' + (p.locale || 'zh_CN') + '，' +
      (p.meta ? p.meta.championCount : Object.keys(p.champions || {}).length) + ' 英雄 / ' +
      (p.meta ? p.meta.summonerCount : Object.keys(p.summoners || {}).length) + ' 召唤师技能）· 生成于 ' +
      (p.generatedAt ? new Date(p.generatedAt).toLocaleString('zh-CN') : '未知') +
      '。自定义覆盖 ' + c + ' 条。运行期不联网，对局中零请求。'
    : '未检测到构建期数据，当前使用<b>内置精简表演示表</b>（' + Object.keys(BUILTIN_CHAMPS).length +
      ' 个英雄）。请在项目根执行 <code>pnpm fetch-dd</code> 生成 dist/dd-data.js。';
  $('#ddErr').textContent = ''; $('#ddBar').style.width = '0';
}
$('#btnData').onclick = () => { ddInfo(); openModal('#mData'); };
function ddFetch(url) { return fetch(url, {cache:'no-store'}).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
function ddVersion() { return ddFetch('https://ddragon.leagueoflegends.com/api/versions.json').then(v => v[0]); }
/* 阶段 8：运行期不做数据同步，只保留「手动检查更新」——
   比对官方最新版本号并提示，不改动任何本地数据、不在对局中联网。 */
async function checkDDVersion() {
  try {
    $('#ddErr').textContent = '正在比对版本号…'; $('#ddBar').style.width = '45%';
    const ver = await ddVersion();
    const cur = state.ddPreset && state.ddPreset.ver;
    $('#ddBar').style.width = '100%';
    $('#ddErr').textContent = cur
      ? (ver === cur
          ? '已是最新版本 ' + ver + '，无需更新。'
          : '发现新版本 ' + ver + '（当前预置 ' + cur + '）。请在电脑端执行 pnpm fetch-dd 并重新打包。')
      : '官方最新版本 ' + ver + '。当前未预置数据，请执行 pnpm fetch-dd 生成。';
    log('手动检查更新 → 官方 ' + ver + ' / 当前 ' + (cur || '未预置'), 'hl');
  } catch (e) {
    $('#ddBar').style.width = '0';
    $('#ddErr').textContent = '检查失败：网络不可达。本地预置数据不受影响，对局中仍零联网。';
  }
}
$('#btnDdCheck').onclick = () => checkDDVersion();
$('#btnExport').onclick = () => {
  const data = {
    schemaVersion: 1,
    champions: champTable(), summoners: sumTable(),
    charges: (state.custom && state.custom.charges) || (state.ddPreset && state.ddPreset.charges) || BUILTIN_CHARGES,
    overrides: state.overrides
  };
  Bridge.exportFile('lol-cd-data.json', JSON.stringify(data, null, 2));
};
/* 阶段 10：严格 schema 校验 + 同名覆盖。
   白名单：champions / summoners / charges / overrides / schemaVersion。
   范围：CD 与覆盖值 0~600、充能层数 1~10、CD 数组 1~6 项非负数字。 */
const SCHEMA_VERSION = 1;
function normalizeCustom(obj) {
  const c = {schemaVersion: obj.schemaVersion || SCHEMA_VERSION};
  if (obj.champions) c.champions = obj.champions;
  else if (obj.Q || obj.W || obj.E || obj.R) c.champions = {CUSTOM: obj};
  else {
    for (const k in obj) {
      const v = obj[k];
      if (v && typeof v === 'object' && (v.Q || v.W || v.E || v.R)) (c.champions = c.champions || {})[k] = v;
    }
  }
  if (obj.summoners) c.summoners = obj.summoners;
  if (obj.charges) c.charges = obj.charges;
  if (obj.overrides) c.overrides = obj.overrides;
  return c;
}
function validateCustom(c) {
  const errs = [];
  const okNum = v => typeof v === 'number' && isFinite(v) && v > 0 && v <= 600;
  const okArr = a => Array.isArray(a) && a.length >= 1 && a.length <= 6 && a.every(x => typeof x === 'number' && isFinite(x) && x >= 0);
  const allowed = ['champions','summoners','charges','overrides','schemaVersion'];
  for (const k in c) if (!allowed.includes(k)) errs.push('未知字段 ' + k);
  for (const id in (c.champions || {})) {
    const ch = c.champions[id];
    if (!ch || typeof ch !== 'object') { errs.push('英雄 ' + id + ' 不是对象'); continue; }
    ['Q','W','E','R'].forEach(k => { if (ch[k] !== undefined && !okArr(ch[k])) errs.push(id + '.' + k + ' 必须是 1~6 项的非负数字数组'); });
    if (ch.charges !== undefined && typeof ch.charges !== 'object') errs.push(id + '.charges 必须是对象');
  }
  for (const id in (c.summoners || {})) {
    const sp = c.summoners[id];
    if (!sp || typeof sp !== 'object') { errs.push('召唤师技能 ' + id + ' 不是对象'); continue; }
    if (sp.cd !== undefined && !okNum(sp.cd)) errs.push(id + '.cd 必须是 0~600 的正数');
    if (sp.haste !== undefined && !(typeof sp.haste === 'number' && sp.haste >= 0 && sp.haste <= 150)) errs.push(id + '.haste 必须是 0~150');
  }
  for (const k in (c.charges || {})) {
    const v = c.charges[k];
    if (!(Number.isInteger(v) && v >= 1 && v <= 10)) errs.push('charges.' + k + ' 必须是 1~10 的整数');
  }
  for (const k in (c.overrides || {})) {
    if (!okNum(c.overrides[k])) errs.push('overrides.' + k + ' 必须是 0~600 的正数');
  }
  if (!c.champions && !c.summoners && !c.charges && !c.overrides) errs.push('未识别到任何有效数据字段');
  return errs;
}
function applyCustom(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('不是合法的 JSON 对象');
  const c = normalizeCustom(obj);
  const errs = validateCustom(c);
  if (errs.length) throw new Error('校验未通过：' + errs.slice(0, 3).join('；') + (errs.length > 3 ? '（共 ' + errs.length + ' 项）' : ''));
  state.custom = c; LS.set('custom', c);
  if (c.overrides) { Object.assign(state.overrides, c.overrides); LS.set('overrides', state.overrides); }
  renderRows(); ddInfo();
  log('导入自定义 JSON（schema v' + (c.schemaVersion || 1) + '）· ' +
      Object.keys(c.champions || {}).length + ' 英雄 / ' + Object.keys(c.summoners || {}).length + ' 召唤师技能', 'hl');
}
$('#btnImport').onclick = () => {
  try { applyCustom(JSON.parse($('#jsonBox').value)); $('#jsonErr').textContent = '导入成功。'; }
  catch (e) { $('#jsonErr').textContent = '导入失败：' + e.message; }
};
$('#fileImport').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => { try { applyCustom(JSON.parse(r.result)); $('#jsonErr').textContent = '文件导入成功：' + f.name; }
                     catch (err) { $('#jsonErr').textContent = '文件导入失败：' + err.message; } };
  r.readAsText(f); e.target.value = '';
};
$('#btnClearCustom').onclick = () => {
  LS.del('custom'); state.custom = null; renderRows(); ddInfo();
  $('#jsonErr').textContent = '已清除自定义覆盖。'; log('清除自定义覆盖');
};

/* 阶段 11：独立 profile.json —— 用户设置与数据表分离 */
function profileData() {
  return {
    schemaVersion: 1,
    mode: state.mode, hotkeys: state.hotkeys, overrides: state.overrides, scale: state.scale,
    floatPos: state.floatPos, slots: state.slots,
    hasteChamp: state.hasteChamp, hasteSum: state.hasteSum,
    autoLevel: state.autoLevel, manualRank: state.manualRank,
    sound: state.sound, chargeDefault: state.chargeDefault
  };
}
$('#btnProfileExport').onclick = () => Bridge.exportFile('lol-cd-profile.json', JSON.stringify(profileData(), null, 2));
$('#btnLogExport').onclick = () => Bridge.exportFile('lol-cd-log.json', JSON.stringify(state.logEntries, null, 2));
$('#fileProfile').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const p = JSON.parse(r.result);
      if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('不是合法 JSON 对象');
      const allowed = ['schemaVersion','mode','hotkeys','overrides','scale','floatPos','slots','hasteChamp','hasteSum','autoLevel','manualRank','sound','chargeDefault'];
      const bad = Object.keys(p).filter(k => !allowed.includes(k));
      if (bad.length) throw new Error('未知字段：' + bad.join('、'));
      Object.assign(state, {
        mode: p.mode === 'full' ? 'full' : 'solo',
        hotkeys: cleanHotkeys(p.hotkeys || {}),
        overrides: p.overrides || {}, scale: Number(p.scale) || 100,
        floatPos: p.floatPos || {x:40,y:120}, slots: p.slots || state.slots,
        hasteChamp: Number(p.hasteChamp) || 0, hasteSum: Number(p.hasteSum) || 0,
        autoLevel: p.autoLevel !== false, manualRank: Number(p.manualRank) || 1,
        sound: p.sound !== false, chargeDefault: Number(p.chargeDefault) || 1
      });
      ['mode','hotkeys','overrides','scale','floatPos','slots'].forEach(k => LS.set(k, state[k]));
      renderRows(); applyMode(); Bridge.registerHotkeys(state.hotkeys);
      $('#profileErr').textContent = '配置已导入：' + f.name;
      log('导入配置快照 ' + f.name, 'hl');
    } catch (err) {
      $('#profileErr').textContent = '导入失败：' + err.message;
      Bridge.report('profile', '配置快照导入失败：' + err.message);
    }
  };
  r.readAsText(f); e.target.value = '';
};
$('#btnProfileReset').onclick = () => {
  ['hotkeys','overrides','scale','floatPos','slots','log'].forEach(k => LS.del(k));
  state.hotkeys = cleanHotkeys({});
  state.overrides = {}; state.scale = 100; state.floatPos = {x:40,y:120};
  state.slots = JSON.parse(JSON.stringify(DEMO_SLOTS));
  state.hasteChamp = 0; state.hasteSum = 0; state.autoLevel = true;
  state.manualRank = 1; state.sound = true; state.chargeDefault = 1;
  state.hotkeyFailed = []; state.logEntries = [];
  renderRows(); applyScale(); Bridge.registerHotkeys(state.hotkeys);
  $('#profileErr').textContent = '已恢复默认配置（数据表与构建期预置数据不受影响）。';
  log('恢复默认配置', 'hl');
};

/* 帮助 */
$('#btnHelp').onclick = () => openModal('#mHelp');

/* ---------- 参数控件 ---------- */
$('#hasteChamp').onchange = e => {
  const v = e.target.value;
  if (v === 'custom') {
    const n = prompt('输入英雄技能急速数值（0–150）：', String(state.hasteChamp));
    if (n !== null) state.hasteChamp = clamp(Number(n) || 0, 0, 150);
    const sel = $('#hasteChamp'), opt = [...sel.options].find(o => o.value == String(state.hasteChamp));
    if (opt) sel.value = opt.value;
    else { const o = document.createElement('option'); o.value = String(state.hasteChamp); o.textContent = '自定义（' + state.hasteChamp + '）'; sel.appendChild(o); sel.value = o.value; }
  } else state.hasteChamp = Number(v);
  log('英雄技能急速 → ' + state.hasteChamp);
};
$('#hasteSum').onchange = e => {
  const v = e.target.value;
  if (v === 'custom') {
    const n = prompt('输入召唤师技能急速数值（0–150）：', String(state.hasteSum));
    if (n !== null) state.hasteSum = clamp(Number(n) || 0, 0, 150);
    const sel = $('#hasteSum'), o = document.createElement('option');
    o.value = String(state.hasteSum); o.textContent = '自定义（' + state.hasteSum + '）'; sel.appendChild(o); sel.value = o.value;
  } else state.hasteSum = Number(v);
  log('召唤师技能急速 → ' + state.hasteSum);
};
$('#rankMode').onchange = e => {
  state.autoLevel = e.target.value === 'auto';
  $('#rankManual').classList.toggle('hide', state.autoLevel);
  log('等级模式 → ' + (state.autoLevel ? '按对局时间估算' : '手动锁定'));
};
$('#rankManual').onchange = e => { state.manualRank = Number(e.target.value); log('手动技能档位 → ' + state.manualRank); };
$('#sound').onchange = e => { state.sound = e.target.value === '1'; log('提示音 → ' + (state.sound ? '开' : '关')); };
$('#chargeDefault').onchange = e => { state.chargeDefault = Number(e.target.value); log('默认充能层 → ' + state.chargeDefault); };

/* ---------- 缩放 / 浮层（原生窗口的定位由 Rust 侧承担，此处为浏览器预览模拟） ---------- */
function applyScale() {
  $('#hud').style.transform = state.mode === 'solo' ? 'none' : 'scale(' + (state.scale / 100) + ')';
  if ($('#hudScale')) $('#hudScale').textContent = '缩放 ' + state.scale + '%';
}
$('#scale').oninput = e => { state.scale = Number(e.target.value); LS.set('scale', state.scale); applyScale(); };
$('#scale').value = state.scale; applyScale();
$('#btnFloat').onclick = () => {
  const h = $('#hud'), on = !h.classList.contains('float');
  h.classList.toggle('float', on);
  if (on) { h.style.left = state.floatPos.x + 'px'; h.style.top = state.floatPos.y + 'px'; h.style.width = '430px'; }
  else { h.style.left = ''; h.style.top = ''; h.style.width = ''; }
  $('#btnFloat').textContent = on ? '退出浮层' : '浮层模式';
  state.floatMode = on;
  Bridge.setWindowMode(on ? 'floating' : 'overlay');
  if (on) Bridge.placeWindow(state.floatPos.x, state.floatPos.y);
  log(on ? '切换为可拖拽浮层窗口（可交互态）' : '回到对局穿透态');
};
(function drag() {
  const head = $('#hudHead'), h = $('#hud');
  let sx = 0, sy = 0, ox = 0, oy = 0, on = false;
  head.addEventListener('pointerdown', e => {
    if (!h.classList.contains('float')) return;
    on = true; sx = e.clientX; sy = e.clientY;
    ox = parseFloat(h.style.left) || 0; oy = parseFloat(h.style.top) || 0;
    head.setPointerCapture(e.pointerId);
  });
  head.addEventListener('pointermove', e => {
    if (!on) return;
    const x = clamp(ox + e.clientX - sx, 0, window.innerWidth - 120),
          y = clamp(oy + e.clientY - sy, 0, window.innerHeight - 60);
    h.style.left = x + 'px'; h.style.top = y + 'px';
    state.floatPos = {x: x, y: y}; LS.set('floatPos', state.floatPos); Bridge.placeWindow(x, y);
  });
  head.addEventListener('pointerup', () => { on = false; });
})();

/* ---------- 阶段 22：极简条自由拖动（局前可拖 / 局内固定 / 位置持久化） ----------
   复用阶段 9 已有的 place_window 命令（GetDpiForWindow 逻辑→物理换算），
   不新增 Rust 命令、不安装任何钩子、不改变三态机。用指针增量累加逻辑坐标：
   movementX/Y 优先（CSS 像素增量，与窗口移动无关，不会漂移），
   宿主不提供时用 screen 坐标差按 devicePixelRatio 回推兜底。 */
function restoreWindowPos() {
  const p = LS.get('floatPos', null);
  if (!p || !isFinite(p.x) || !isFinite(p.y)) return;   /* 从没拖过 → 保持 tauri.conf.json 的初始位置 */
  state.floatPos = {x: Number(p.x), y: Number(p.y)};
  Bridge.placeWindow(state.floatPos.x, state.floatPos.y);
}
/* 阶段 23：改用系统级拖动。阶段 22 用「前端 pointermove 累加 + 每次异步
   invoke place_window」，窗口移动滞后于鼠标，且无指针捕获，鼠标很快跑出
   360×96 的小窗口导致 pointermove 事件流中断 —— 原生 exe 里表现为「拖不动」。
   浏览器回退通道是模拟移动，所以阶段 22 的回归没能暴露这一点。
   Tauri 1.6 已启用 window-all 且 allowlist window.all=true，可直接调用内置的
   appWindow.startDragging()：一次调用由 Windows 接管整个拖动过程，松手后用
   outerPosition() 读回物理坐标、按 scaleFactor 换算为逻辑坐标写进存档。 */
(function soloDrag() {
  const handle = $('#dragHandle'), hud = $('#hud');
  if (!handle) return;
  let dragging = false, ox = 0, oy = 0, sx = 0, sy = 0;

  function savePos(x, y) {
    state.floatPos = {x: Math.round(x), y: Math.round(y)};
    LS.set('floatPos', state.floatPos);
    Bridge.persist('floatPos', state.floatPos);   /* 阶段 23：双写 appDataDir，重开可恢复 */
    log('窗口位置已保存 → ' + state.floatPos.x + ', ' + state.floatPos.y, null, 'info');
  }

  const onMove = e => {
    if (!dragging) return;
    let dx = e.movementX || 0, dy = e.movementY || 0;
    if (!dx && !dy) {
      const scale = window.devicePixelRatio || 1;
      dx = (e.screenX - sx) / scale; dy = (e.screenY - sy) / scale;
    }
    sx = e.screenX; sy = e.screenY;
    ox = clamp(ox + dx, -2000, 6000); oy = clamp(oy + dy, -2000, 4000);
    state.floatPos = {x: ox, y: oy};
    LS.set('floatPos', state.floatPos);
    Bridge.placeWindow(ox, oy);
    /* 浏览器回退通道没有原生窗口，模拟移动以便预览与回归验证 */
    if (!Bridge.isNative()) {
      hud.style.position = 'fixed'; hud.style.left = ox + 'px'; hud.style.top = oy + 'px';
    }
  };
  const end = () => {
    if (!dragging) return;
    dragging = false; document.body.classList.remove('dragging');
    savePos(state.floatPos.x, state.floatPos.y);
  };

  handle.addEventListener('pointerdown', e => {
    if (state.mode !== 'solo' || state.inGame) return;   /* 局内固定：穿透态不接受拖动 */
    e.preventDefault();
    /* 原生通道：系统级拖动，避开异步 invoke 堆积与鼠标移出小窗口后的事件丢失 */
    const aw = window.__TAURI__ && window.__TAURI__.window && window.__TAURI__.window.appWindow;
    if (aw && typeof aw.startDragging === 'function') {
      document.body.classList.add('dragging');
      Promise.resolve(aw.startDragging()).then(async () => {
        document.body.classList.remove('dragging');
        try {
          const p = await aw.outerPosition();
          const scale = (aw.scaleFactor ? await aw.scaleFactor() : (window.devicePixelRatio || 1)) || 1;
          savePos(p.x / scale, p.y / scale);       /* 物理像素 → 逻辑坐标，与 place_window 的换算对称 */
        } catch (err) {
          log('系统拖动完成，但位置读取失败：' + String(err), null, 'warn');
        }
      }).catch(err => {
        document.body.classList.remove('dragging');
        log('系统拖动未能启动：' + String(err), null, 'warn');
      });
      return;
    }
    /* 浏览器回退通道：指针增量累加 + 模拟移动（预览与回归用） */
    dragging = true;
    ox = state.floatPos.x; oy = state.floatPos.y;
    sx = e.screenX; sy = e.screenY;
    document.body.classList.add('dragging');
  });
  /* 挂在 window 上而非 setPointerCapture：某些 WebView2 宿主下 capture 会吞掉后续事件 */
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
})();

/* ---------- 顶栏 ---------- */
$('#btnStart').onclick = () => { state.startAt = Date.now(); state.running = true; log('对局计时重置'); };
function normKey(e) {
  let k = e.key;
  if (k === ' ' || k === 'Spacebar') return 'SPACE';
  if (k.length === 1) return k.toUpperCase();
  return k.toUpperCase();
}
/* 浏览器回退通道：把按键事件归一化成键位表里存的形式。
   e.key 优先，e.code 兜底（Digit/Key/Numpad 不受布局、输入法、CapsLock 影响）。 */
function keyCandidates(e) {
  const out = [];
  const k = normKey(e);
  if (k) out.push(k);
  const code = e.code || '';
  let fromCode = '';
  if (/^Digit[0-9]$/.test(code)) fromCode = code.slice(5);
  else if (/^Numpad[0-9]$/.test(code)) fromCode = code.slice(6);
  else if (/^Key[A-Z]$/.test(code)) fromCode = code.slice(3);
  else if (code === 'Minus') fromCode = '-';
  else if (code === 'Equal') fromCode = '=';
  else if (code === 'Backslash') fromCode = '\\';
  else if (/^F([1-9]|1[0-2])$/.test(code)) fromCode = code;
  if (fromCode && out.indexOf(fromCode) < 0) out.push(fromCode);
  return out;
}
/* 键位表 key → 统一命令协议 action。
   修复：此前 t1~t5 / mQ~mF 被直接当作 action 传给 CD.command，
   而命令分发只认 target / mark / undo ... 导致浏览器通道全部热键静默失效。 */
function commandFor(a) {
  if (/^t[1-5]$/.test(a)) return {action: 'target', index: Number(a[1]) - 1};
  if (/^m[QWERDF]$/.test(a)) return {action: 'mark', key: a[1]};
  return {action: a};   /* undo / minus / plus / ready / reset / config / swap / hide / exit 与协议同名 */
}

/* ---------- 启动态：干净开局（阶段 21） ----------
   移除阶段 7 遗留的「演示态预置计时器」自动注入。此前 seedDemo() 会在首次启动时
   给阿狸预置 Q=18s / R=95s 的假倒计时并写进持久化存档；阶段 16 缩成极简单英雄后，
   唯一目标正好是阿狸，于是用户一开软件就看到「不按也有倒计时」，按 Alt+Z 撤销还会
   把 95s（随时间递减成 66s 等任意值）复活，与阿狸 R 的 2 层充能「1/2」交替出现，
   被误判为热键失效或计时故障。66 不属于任何真实 CD（阿狸 R 为 140/120/100）。
   极简模式是单局工具：每次启动都应是一张干净的表，不继承上局计时器。
   完整 5 人版仍可用「载入演示阵容」按钮手动查看演示数据。 */
function cleanSoloStart() {
  if (state.mode !== 'solo') return;
  const s = state.slots[0];
  if (!s || !s.timers || !Object.keys(s.timers).length) return;
  s.timers = {};
  state.undo = []; state.last = null;
  LS.set('slots', state.slots);
  log('新一局已清空上局残留计时器', 'hl');
}
cleanSoloStart();
if (!LS.get('seeded', false)) LS.set('seeded', true);   /* 兼容旧版 exe 的注入标记 */

/* ---------- 启动 ---------- */
renderMS(); renderRows(); ddInfo(); renderLog(); applyMode(); restoreWindowPos();
if (!state.ddPreset) Bridge.report('data', '未检测到构建期数据文件，已回退内置精简表演示表');
log('工程版已启动 · ' + (state.mode === 'solo' ? '极简单英雄模式' : '完整 5 人版') + ' · 通道 ' + (Bridge.isNative() ? 'Tauri 原生' : '浏览器回退'), 'hl');
log('拖动通道：' + ((window.__TAURI__ && window.__TAURI__.window && window.__TAURI__.window.appWindow && typeof window.__TAURI__.window.appWindow.startDragging === 'function') ? '系统级 startDragging（按住 ⠿ 拖）' : '浏览器回退 / 不可用'), null, 'info');
log('提示：Alt+Q/W/E/R/D/F 标记技能 · Alt+Z 撤销 · Alt+X 退出');
renderSoloHead();
Bridge.onCommand(CD.command);
setInterval(() => updateHUD(Date.now()), 100);

/* 阶段 17：热键只注册一次，且统一放在 hydrate 之后。
   此前「启动注册一次 + 恢复存档再注册一次」会让 Rust 侧两个热键线程互相踢掉，
   偶发出现个别组合收不到 WM_HOTKEY；同时把失败列表写回 state.hotkeyFailed，
   让「键位」页面能标红并提示被系统占用的动作。 */
function installHotkeys() {
  const repairs = window.__hotkeyRepairs || [];
  if (repairs.length) {
    log('存档键位冲突已自动修复：' + repairs.join('、') + ' 改用未占用的键（原来两个动作撞同一个字母）', null, 'warn');
  }
  Bridge.registerHotkeys(state.hotkeys).then(failed => {
    state.hotkeyFailed = failed || [];
    if (typeof renderSoloHead === 'function') renderSoloHead();
  });
}

/* 原生通道：启动后从 appDataDir 恢复权威数据，再注册唯一一次热键 */
Bridge.hydrate().then(changed => {
  if (changed) {
    state.slots       = LS.get('slots', state.slots);
    state.overrides   = LS.get('overrides', state.overrides);
    state.hotkeys     = cleanHotkeys(LS.get('hotkeys', {}));
    state.custom      = LS.get('custom', null);
    state.dd          = LS.get('dd', null);
    state.scale       = LS.get('scale', 100);
    state.floatPos    = LS.get('floatPos', {x:40,y:120});
    state.mode        = LS.get('mode', state.mode);
    log('已从 appDataDir 恢复持久化数据', 'hl');
  }
  /* 阶段 21：原生通道会用 appDataDir 的存档覆盖 state.slots，恢复后仍需干净开局 */
  cleanSoloStart();
  renderRows(); ddInfo(); applyMode();
  restoreWindowPos();   /* 阶段 22：原生通道恢复存档后按记忆的位置摆放窗口 */
  installHotkeys();
});
