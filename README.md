# LOL CD Tracker · 工程版（阶段 7 ~ 13 交付）

依据《设计全过程归档》按阶段继续推进。**阶段 7 ~ 13 已全部执行完毕**：源码、浏览器可运行版、三组交付物、验收清单与迁移包齐备；**本机未产出 exe**（缺 Rust 工具链，实测结论见 `BUILD.md`）。阶段 13 新增 CI 云构建路径（免本机装工具链即可出 exe）、B 组实机验收 SOP，并把两份在线归档副本恢复一致。两份归档均已回写第七章，完整交付索引见 `DELIVERY.md`。

| 阶段 | 决策 | 落地 |
| --- | --- | --- |
| 7 | 重建标准 Tauri 骨架 | `dist/` 四文件 + `src-tauri/` 完整工程，原型逻辑按职责拆分 |
| 7 | 双通道自适应 | 原生 `event.listen` / 浏览器 DOM 热键，顶栏显示当前通道 |
| 7 | appDataDir JSON 落盘 | `localStorage` 即时缓存 + `$APPDATA/lol-cd/*.json` 权威源 |
| 7 | 可构建源码 + 浏览器回归版 | 交完整源码与可直接双击运行的页面，**未在本机产出 exe** |
| 8 | 构建期预置数据 | `scripts/fetch-dd.mjs` 挂在 `beforeBuildCommand`，运行期零联网 |
| 8 | 全量 170+ 英雄 | 已生成 `dist/dd-data.js`：Data Dragon 16.23.1，173 英雄 / 32 召唤师技能 |
| 8 | 保持归档精度口径 | 对局时间估算等级 + 三档急速 + 召唤师独立档 + 单技能覆盖，不新增录入项 |
| 8 | 仅手动检查更新 | 只比对 `versions.json` 版本号并提示，不改动本地数据 |
| 9 | 三态机自动切换 | `set_window_mode` + 模态框自动切可交互并屏蔽热键，关闭回穿透 |
| 9 | 低频复位 + DPI 自适应 | 每 2 秒 `SetWindowPos(HWND_TOPMOST)`（零钩子），`GetDpiForWindow` 换算坐标 |
| 9 | 形状 + 配色一起改 | 四态加 ✓ / 虚线 / ! / 实线编码，配色改蓝-黄-橙-绿 |
| 9 | 常用英雄简称表 | 脚本生成 `short` 字段，覆盖 150 个英雄，HUD 优先显示简称 |
| 10 | 内置常用充能表 | `charges` 预置惩戒 / 提莫 R / 大头 Q / 阿狸 R，`chargeMax()` 已读取 |
| 10 | 急速纯用户设置 | `hasteSum` 控件为唯一实际来源，数据里的 `haste` 仅作预留默认值 |
| 10 | 严格 schema 校验 | 字段白名单 + 数值范围，非法项整份拒绝；合法项同名覆盖 |
| 10 | exportFile 双通道 | 原生 `fs.writeTextFile` 写 appDataDir，浏览器回退 Blob；换技能加保留计时选项 |
| 11 | 分级持久化日志 | info / warn / error 三级、环形缓冲 200 条写 appDataDir、脱敏、可导出 |
| 11 | Rust 回传注册失败列表 | `register_hotkeys` 返回 `Vec<String>`，前端标红冲突键位 |
| 11 | 统一 report + 顶栏告警 | 数据损坏 / 存储失败 / 热键失败统一上报，不弹窗打断对局 |
| 11 | 独立 profile.json | 键位 / 急速 / 缩放 / 位置 / 阵容单独一份，支持导出导入与恢复默认 |
| 12 | 直接尝试完整构建 | 实跑 `npm install` 成功、`tauri build` 因缺 cargo 失败（exit 1，exe 数 0），日志 `build-attempt.log` |
| 12 | 可勾选 HTML 验收清单 | `acceptance.html`：A 组本机 8 项 / B 组实机 4 项，进度存 `localStorage` |
| 12 | 严格按归档三组交付 | `quickref.html` + 本 README、`architecture.html`、源码与浏览器回归版 |
| 12 | 回写归档 + 本地清单 | 在线正本追加第七章（20 块），本地 `DELIVERY.md` / `PROGRESS.md` / 迁移包 zip |
| 13 | CI 云构建出 exe | `.github/workflows/build.yml` + `RELEASE.md`，Windows runner 自带工具链，push 即出免安装 exe |
| 13 | 仅出免安装 exe | 实测 `tauri-cli 1.6.3` 无 `--no-bundle`，改用 `--bundles none` 跳过 WiX/NSIS，只传 `*.exe` artifact |
| 13 | 升级实机验收清单 | `acceptance.html` B 组 4 项各补操作步骤 / 预期结果 / 实测记录框，记录持久化且可打印 |
| 13 | 同步两份归档副本 | 第七章与阶段 13 记录同步至 `DESIGN-PROCESS`，两份恢复逐字一致 |

> 合规红线不变：不读取游戏文件、不注入进程、不读内存 / 网络包、不模拟输入。所有技能使用由玩家手动按键录入，工具等价于「纸笔 + 秒表」。LoL 需设为**无边框窗口**才能叠加 HUD。

---

## 一、目录结构

```
lol-cd-tracker/
├─ README.md  DELIVERY.md  BUILD.md  RELEASE.md  PROGRESS.md  package.json
├─ .github/workflows/build.yml   CI 云构建（阶段 13）
├─ .gitignore                  push 到 GitHub 时排除 node_modules / target / zip
├─ quickref.html             A4 打印友好键位速查卡 + 使用说明
├─ architecture.html         可视化架构图
├─ acceptance.html           13 项手动验收清单（可勾选；B 组含 SOP 与实测记录框）
├─ hud-preview.html          自包含浏览器预览版（回归基线）
├─ scripts/
│  └─ fetch-dd.mjs           构建期数据拉取（Node 18+ 原生 fetch，零第三方依赖）
├─ dist/
│  ├─ index.html  style.css
│  ├─ dd-data.js              window.DD_PRESET，构建期生成的全量数据（阶段 8）
│  ├─ dd-data.json            同一份数据的可读快照，供检查 / 导入
│  ├─ data.js                 内置表 + 配置 + 数据层查询与 CD 计算
│  └─ app.js                  状态 / 双通道 / 存储 / 引擎 / 渲染 / 命令分发 / UI
└─ src-tauri/
   ├─ Cargo.toml  build.rs  tauri.conf.json
   ├─ src/main.rs  src/hotkey.rs  icons/icon.ico, icon.png
```

`dist/` 用普通 `<script>` 顺序加载（非 ES module），所以 `file://` 直接双击 `dist/index.html` 也能跑，不需要起本地服务器。

---

## 二、前后端协议（阶段 7）

「按键 → 动作」抽象成统一命令接口，两条通道都调用 `CD.command(payload)`。

- Rust 侧 `app.emit_all("cd-command", payload)`；原生通道 `event.listen("cd-command", ...)`。
- payload：`action` = `target` / `mark` / `undo` / `minus` / `plus` / `ready` / `reset` / `config` / `swap` / `hide`；`target` 附 `index`（0~4），`mark` 附 `key`（Q/W/E/R/D/F）。
- 两个 Tauri 命令：`register_hotkeys(keys)`（Win32 `RegisterHotKey`，只注册 `Alt+` 组合、**不装全局钩子**，改键后重新注册）、`set_click_through(on)`（`WS_EX_TRANSPARENT | WS_EX_LAYERED` + 置顶复位）。
- 浏览器回退通道把 `Alt+` 的 `keydown` 解析成同样格式的 payload。

---

## 三、存储与运行通道（阶段 7）

- **原生**：`localStorage` 即时读写 + 异步写 `appDataDir/lol-cd/<key>.json`；启动 `hydrate()` 读回覆盖状态并重新注册热键。fs scope 限定 `$APPDATA/lol-cd/*`。
- **浏览器**：只走 `localStorage`，原生调用自动降级为空操作。
- 顶栏「运行通道」实时显示 `Tauri 原生` / `浏览器回退`。

---

## 四、数据层（阶段 8 / M2）

**数据来源**：构建期脚本 `npm run fetch-dd` → 挂在 `tauri.conf.json` 的 `beforeBuildCommand`，读 Riot 官方公开静态 CDN 的 `zh_CN` 数据，生成两份产物。运行期不发起任何游戏或网络请求；「手动检查更新」只比对 `versions.json` 版本号并提示差异，不自动改数据。

```bash
npm run fetch-dd      # 单独重跑；也可由 npm run build 自动触发
```

**数据契约**（`dist/dd-data.json`）：

```json
{
  "ver": "16.23.1",
  "generatedAt": "2026-12-04T...",
  "locale": "zh_CN",
  "source": "Riot Data Dragon (public static CDN)",
  "champions": { "Ahri": { "name": "九尾妖狐", "Q": [7,7,7,7,7], "W": [], "E": [], "R": [140,120,100], "charges": {} } },
  "summoners": { "Flash": { "name": "闪现", "cd": 300, "charges": 1, "haste": 0 } },
  "charges": {},
  "meta": { "championCount": 173, "summonerCount": 32 }
}
```

- `Q/W/E/R` 为按技能等级的 CD 数组（R 通常 3 档）；`charges` / `haste` 是**给阶段 10 预留的字段**，`chargeMax()` 已会读取预置的 `charges` 映射，阶段 10 只需填值。
- Data Dragon 的召唤师技能 key 形如 `SummonerFlash`，脚本已归一化为 `Flash`，与内置表及阵容配置里 D/F 槽保存的值对齐，避免下拉框重复项。
- **优先级**：内置精简表演示表 < 构建期预置 `DD_PRESET` < appDataDir 运行缓存 < 自定义 JSON 覆盖 < 单技能手动覆盖。
- **失败降级**：拉取失败时保留已有快照；若无快照则写 `window.DD_PRESET = null` 空占位，前端回退内置表，**不阻断构建**。
- 实测产物仅约 24 KB（只抽取 `cooldown` 与名称，不含完整英雄 JSON），对包体几乎无影响。

**已验证的数值差异**：官方 16.23.1 中阿狸 Q 为 `[7,7,7,7,7]`、R 为 `[140,120,100]`，与内置演示表（`[11,10.5,10,9.5,9]` / `[130,110,90]`）不同——印证内置表只是演示兜底，正式数值以 Data Dragon 为准。

**遗留到阶段 9 的界面问题**：官方中文名是「九尾妖狐」「疾风剑豪」「魂锁典狱长」等全称，比内置简称长，挤占 HUD 名字列；显示名策略在阶段 9 决策。

---

## 五、窗口与视觉（阶段 9 / M3）

**三态机**（Rust `set_window_mode(mode)` + 前端 `Bridge.setWindowMode`）：

| 状态 | 触发 | 鼠标穿透 | 热键 |
| --- | --- | --- | --- |
| `overlay` | 启动 / 关闭模态框 / 退出浮层 | 开 | 生效 |
| `interactive` | 打开任意模态框（配置 / 换技能 / 键位 / 数据 / 帮助） | 关 | **屏蔽** |
| `floating` | 「浮层模式」按钮 | 关 | 生效 |

模态框打开时 `CD.command` 直接返回，避免原生 `cd-command` 穿透到输入框。

**置顶复位与 DPI**：Rust 侧每 2 秒 `SetWindowPos(HWND_TOPMOST, SWP_NOMOVE|SWP_NOSIZE|SWP_NOACTIVATE)`，`AtomicBool` 防重复启动，**不安装任何系统钩子**（延续归档阶段 4 避开钩子的取向）。`place_window(x, y)` 用 `GetDpiForWindow` 按 `dpi/96` 把逻辑坐标换算成物理坐标，前端拖拽时同步调用；位置仍存 appDataDir。

**色盲友好冗余编码**：四态不依赖颜色也能区分——

| 状态 | 颜色 | 形状 |
| --- | --- | --- |
| 就绪 | 绿 | `✓` 角标 |
| 冷却中 | 蓝 | 虚线边框 + 进度条 + `·` |
| ≤5s 即将就绪 | 黄 | 脉冲 + `!` |
| 刚就绪 | 橙 | 2px 实线发光边框 + `✓` + 脉冲 + 提示音 |

配色由「橙红 / 绿」改为「蓝 / 黄 / 橙 / 绿」，避开红绿色盲最难区分的组合；`el.dataset.state` 驱动 CSS `::after` 符号。

**显示名**：`scripts/fetch-dd.mjs` 内置 150 个常用英雄的社区通行简称（生成 `short` 字段），HUD 优先显示 `short`，未收录的回退官方全称并交由 CSS 截断。数据仍以官方 ID 为键，简称只影响显示。

---

## 六、特殊机制（阶段 10 / M4）

M4 的四项前端逻辑在原型阶段已实现，本阶段把它们接到真实数据并补齐原生通道。

**内置常用充能表**：`fetch-dd.mjs` 生成 `charges`（`Smite: 2`、`Teemo:R: 3`、`Heimerdinger:Q: 3`、`Ahri:R: 2`）。`chargeMax()` 优先级为 自定义覆盖 > 构建期预置 > 内置 `BUILTIN_CHARGES` > 默认 1 层。Data Dragon 技能 JSON 没有可靠的充能层数信息，这份表人工维护，版本变动可用自定义 JSON 覆盖。

**召唤师技能急速**：保持 `hasteSum` 档位控件（0 / 15 / 30 / 自定义）为唯一实际来源；数据里的 `haste` 恒为 0，仅作预留默认值，不引入符文 / 装备预设。

**严格 schema 校验**：白名单字段 `champions` / `summoners` / `charges` / `overrides` / `schemaVersion`；CD 与覆盖值 0~600、充能层数 1~10 整数、CD 数组 1~6 项非负数字、`haste` 0~150。任一非法项**整份拒绝**并列出前 3 条原因；合法项同名覆盖，优先级最高。导出数据带 `schemaVersion: 1`。

**exportFile 双通道**：原生走 `fs.writeTextFile` 写 `appDataDir/lol-cd/lol-cd-data.json`（在 fs scope 内），浏览器回退 Blob 下载；导入两通道都用 `FileReader`。

**局内换技能**：新增「保留该槽位当前计时」选项（默认清空），替换写入撤销栈，可用 `Alt+Z` 回退。

---

## 七、健壮性与配置（阶段 11 / M5）

**三级日志**：`log(msg, cls, level)` 分 `info / warn / error`；环形缓冲 200 条持久化到 `appDataDir/lol-cd/log.json`（复用 LS 双写），界面显示最近 60 条；脱敏只记动作与槽位，不记阵容详情；「导出日志」得到 `lol-cd-log.json`。

**热键真检测**：`register_hotkeys` 现在返回 `Vec<String>` 失败动作——Rust 线程内 `RegisterHotKey` 返回 0 即视为被系统 / 游戏占用，通过 mpsc 回传给同步命令；前端把失败动作标红在键位表并提示改键，同时 `Bridge.report()` 写 error 日志。

**统一告警**：`Bridge.report(kind, msg)` 把顶栏「状态」置为「已降级」并标红，写 error 日志，不弹窗、不打断对局。构建期数据文件缺失时回退内置精简表并上报。

**独立 profile.json**：与 `lol-cd-data.json`（数据表）分离，只含键位 / 急速档 / 缩放 / 位置 / 阵容等用户设置，支持导出、文件导入（字段白名单校验）、恢复默认；日志与数据表不受影响。

---

## 八、构建与阶段 12 实测结果

按阶段 12 决策**直接执行了完整构建**，结论如实记录：

```bash
cd lol-cd-tracker
npm install --no-audit --no-fund     # INSTALL_EXIT=0（added 3 packages）
npm run build                        # BUILD_EXIT=1
```

`tauri build` 在收集 cargo 元数据阶段失败：

```
Error failed to get cargo metadata: program not found
```

`src-tauri/target/**/*.exe` 产出数为 **0**，且 `beforeBuildCommand` 未执行到。实测环境：Node 22.23.4 / npm 10.9.9 满足、WebView2 Runtime 已装；**缺 Rust（cargo / rustc）与 VS Build Tools（MSVC linker）**，属硬性阻断而非代码错误。完整日志见 `build-attempt.log`，逐项恢复步骤见 `BUILD.md`。

补完构建只需：装 Rust ≥1.77 + VS Build Tools（勾选「使用 C++ 的桌面开发」），然后重跑上面两条命令，产物为 `src-tauri/target/release/lol-cd-tracker.exe`（免安装）。若 LoL 以管理员运行，插件同样需管理员启动，否则 UIPI 会导致热键失效。

**未构建期间的可运行替代**：双击 `dist/index.html` 或 `hud-preview.html` 即可在浏览器使用；但全局热键、鼠标穿透、多显示器 DPI 与 exe 打包这 4 项必须在 `acceptance.html` 的 B 组实机验收中完成。

---

## 九、回归验证（已在本机执行）

| 检查 | 结果 |
| --- | --- |
| `node --check` 全部 JS / MJS（`data.js` `app.js` `dd-data.js` `fetch-dd.mjs`） | 通过 |
| `package.json` / `tauri.conf.json` JSON 解析、`beforeBuildCommand` 挂载 | 通过 |
| 所有本地资源引用存在 | `style.css` / `dd-data.js` / `data.js` / `app.js` 齐全 |
| `fetch-dd.mjs` 实跑 | Data Dragon 16.23.1，173 英雄 / 32 召唤师技能，key 归一化正确 |
| Edge 无头浏览器打开 `dist/index.html` | 5 行 / 30 槽位 / 四态配色 / 充能 `1/2` / 时钟推进 / 日志正常 |
| 数据源状态 | 顶栏显示 `DDragon 16.23.1（构建期预置）`，弹窗显示 173 英雄 / 32 召唤师技能 |
| 运行期联网 | 旧的「同步当前阵容 / 同步全量英雄」按钮已移除，仅保留手动版本比对 |
| 截图复核 | 布局无错位、无空白、无 JS 报错 |
| 阶段 9 界面 | 30 个 `data-state`、简称显示、四态形状编码、蓝/黄/橙/绿配色、截图无错位 |
| 阶段 10 数据层 | Node vm 验证充能 2/3/3/2/1、官方阿狸 Q=7、简称；DOM 得 30 个 `data-state`、`swKeep`、schema 说明 |
| 阶段 11 健壮性 | DOM 得「状态 正常」、`[Info]` 分级日志、4 个 profile 控件；截图顶栏无溢出、主 HUD 无错位 |
| 阶段 12 交付页 | `quickref.html` / `architecture.html` / `acceptance.html` 均可独立打开；A4 打印样式与勾选状态持久化生效 |
| 阶段 12 构建实证 | `npm install` 成功、`npm run build` 因缺 cargo 失败（exit 1，exe 数 0），日志留档 |
| 阶段 12 归档回写 | 在线正本追加第七章共 20 个块，读回命中标题与 7.3 节 |
| 阶段 12 后续修复 | Edge CDP 真实按键得 `Alt+2→2 号`、`Alt+3→3 号`、`Alt+Q` 标记出 10s 倒计时；点击行切换目标生效 |

> **阶段 12 后续修复（浏览器通道热键）**：交付后实测发现浏览器回退通道把键位表的 key（`t1~t5` / `mQ~mF`）直接当作 `CD.command` 的 action，而命令分发只认 `target` / `mark` / `undo` 等协议动作名，导致「切换目标」与「标记技能」两类核心热键静默失效（其余同名动作键正常）。此前各阶段的回归验证只覆盖渲染、数据与计时，未触发热键，故未暴露。现已新增 `commandFor()` 做统一映射、`keyCandidates()` 用 `e.key` 与 `e.code` 双候选匹配（避开键盘布局 / 输入法 / 小键盘差异），并在浏览器通道加「点击行切换目标」兜底。原生通道与 `hud-preview.html` 不受影响。

---

## 十、计算口径（沿用，不变）

- **实际 CD** = 基础 CD ÷ (1 + 技能急速 / 100)；英雄技能与 D / F 使用各自独立的急速档。
- **基础 CD 按等级取档**：Q/W/E 五档、R 三档；自动模式按对局时间估算等级，也可手动锁定档位。
- **充能分层**：消耗一层并把 `now + recharge` 入队，可用层数为 0 时拒绝标记，队首到期逐层恢复。
- **计时语义**：`readyAt = Date.now() + CD × 1000`，显示 `max(0, readyAt − now)`，每 100ms 刷新，切屏 / 休眠 / 掉帧不累积误差。
- **四态视觉**：就绪 / 冷却中 / ≤5s 即将就绪 / 刚就绪（脉冲 + 可选提示音）。

---

## 十一、交付与后续

| 阶段 | 主题 | 里程碑 |
| --- | --- | --- |
| 9 | 窗口与视觉 | ✅ 已落地（三态机 / 置顶复位 / DPI / 冗余编码 / 简称表） |
| 10 | 特殊机制 | ✅ 已落地（充能预设 / 急速 / 严格校验 / 双通道导出 / 换技能选项） |
| 11 | 健壮性与配置 | ✅ 已落地（分级日志 / 失败回传 / 统一告警 / profile 快照） |
| 12 | 打包验收与交付 | ✅ 交付物齐备；⛔ exe 未产出（工具链缺失，见 `BUILD.md`） |

**三组交付物**（严格按归档）：① 可运行程序 + 源码（源码与浏览器回归版齐备，exe 待实机构建）；② `quickref.html` + 本 README；③ `architecture.html`。另有 `acceptance.html`、`BUILD.md`、`PROGRESS.md`、`DELIVERY.md`、`LOL-CD-Tracker-迁移包.zip`。归档正本《设计全过程归档》已回写第七章。

**已知限制**：技能急速与等级均为估算，插件无法得知对方真实数值；浏览器原型无法验证全局热键、鼠标穿透、多显示器 DPI 与 exe 打包。

---

## 十二、阶段 13 · CI 云构建与交付后闭环

阶段 12 的阻碍是「本机」缺 Rust / MSVC，不是代码问题。阶段 13 换路径绕开：把编译搬到 GitHub Actions 的 `windows-latest` runner（预装 Rust、VS Build Tools、Node、WebView2 Runtime），本机零安装即可拿到 exe。

| 决策 | 落地 |
| --- | --- |
| CI 云构建出 exe | `.github/workflows/build.yml` + `RELEASE.md`；`workflow_dispatch` 或 push 到 main 触发，上传 `lol-cd-tracker-exe` artifact（保留 90 天） |
| 仅出免安装 exe | 实测 `tauri-cli 1.6.3` **无** `--no-bundle`，其帮助写明 `If 'none' is specified, the bundler will be skipped`；故用 `npx tauri build --bundles none` 跳过 WiX/NSIS，避开 `bundle.targets: "all"` 的失败点 |
| 升级 B 组实机验收 | `acceptance.html` 4 项各补 4~5 条操作步骤 + 预期结果 + `contenteditable` 实测记录框；记录存 `lolcd.acceptance.notes`，打印 / 存 PDF 一并输出 |
| 同步两份归档副本 | 第七章 + 阶段 13 记录同步到 `DESIGN-PROCESS`，在线两份恢复逐字一致 |

**验证**（真实 Edge / CDP）：验收页 12 项、4 个 SOP、4 个记录框、首项 5 条步骤；勾选写入 `lolcd.acceptance`、记录写入 `lolcd.acceptance.notes`、重渲染后记录不丢、`clearAll()` 复位；A 组保持 `label` 整行可点、B 组改 `div` 避免与输入框冲突。workflow 无 tab、缩进全偶数、关键字段齐全；4 个 JS/MJS 与 2 个 JSON 语法全通过。

**剩余动作在你侧**：按 `RELEASE.md` 把工程推到 GitHub 触发构建并下载 exe；随后用 `acceptance.html` B 组完成 Windows 实机 4 项验收。本机 `BUILD.md` 第四节的工具链路径依然有效，两条路产出同一个二进制。

---

## 十三、阶段 15 · 退出通道闭环（2026-12-04）

用户实机反馈：原生 exe 启动后**没有关闭按钮**。排查确认 `tauri.conf.json` 的窗口是 `decorations:false` + `skipTaskbar:true` + `WS_EX_TRANSPARENT` 鼠标穿透，而 `DEFAULT_KEYS` 与 `CD.command` **完全没有 exit 动作**——属设计漏项；此前只在浏览器里回归（直接关标签页即可），未暴露。

修复：

| 文件 | 改动 |
| --- | --- |
| `dist/data.js` | 新增 `exit:'X'` 与 `KEY_LABELS.exit='退出程序'`；旧存档经 `Object.assign({}, DEFAULT_KEYS, ...)` 自动补齐 |
| `dist/app.js` | `Bridge.exit()` → 原生 `invoke('exit_app')`、浏览器回退给提示；`CD.command` 新增 `case 'exit'`，且 `exit` **不受 `modalOpen` 屏蔽** |
| `src-tauri/src/main.rs` | 新增 `#[tauri::command] fn exit_app()`，用 `std::process::exit(0)` 终止进程并注册进 `generate_handler!`，不依赖额外 allowlist |
| `quickref.html` | 键位表加 <kbd>Alt+X</kbd>，补「原生窗口没有关闭按钮」说明 |
| `关闭插件.bat` | 新增兜底：`taskkill /f /im lol-cd-tracker.exe`，供热键失效或旧版 exe 使用 |

**验证**：Edge CDP 派发真实按键 —— `state.hotkeys.exit='X'`、`commandFor('exit')={"action":"exit"}`、`Alt+2 → 2 号` 回归正常、`Alt+X` 触发退出命令、模态框打开时 exit 仍可执行；`node --check` 通过。Rust 侧本机无 cargo，仅做静态检查（大括号平衡 / command 注册），**编译验证由 CI 完成**。

**注意**：已下载的旧 exe 不含此修复，可一直用 `关闭插件.bat` 关闭；要拿到带 <kbd>Alt+X</kbd> 的版本，需重新推送一次，push 会自动触发 CI 重构建（本次改动含 `dist/app.js` 与 `src-tauri/src/main.rs`，不在 `paths-ignore` 内）。


---

## 十四、阶段 16 · 极简单英雄模式（2026-12-04）

用户实机反馈：窗口太大、热键太多，实战来不及按。按阶段化方式先分析并提问，四项决策锁定为 **默认极简可切回 / 8 键方案 / 单行紧凑条 / 局前点一次选英雄**；其中「把 Alt 换成鼠标侧键」经技术澄清后由用户改选「原 8 键方案不碰鼠标」。

| 落点 | 改动 |
| --- | --- |
| `dist/data.js` | `DEFAULT_KEYS` 由 20 个精简为 **8 个**（`mQ~mF` / `undo` / `exit`），`KEY_LABELS` 同步，新增 M6 里程碑 |
| `dist/app.js` | 新增 `cleanHotkeys()`（旧版 20 键存档不会把已删的键注册回来）、`applyMode()` / `setMode()` / `renderSoloHead()` / `buildSoloSetup()` / `Bridge.setWindowSize()`；`renderRows()` 在 solo 模式只渲染 `state.slots[0]`；profile 快照新增 `mode` 字段；`applyScale()` 在 solo 模式禁用整体缩放 |
| `dist/index.html` | 新增 `#soloHead`（状态点 + 英雄名 + 选英雄 / 键位按钮）与 `#mSolo` 极简配置弹窗；原有调试台保留为「可切回的完整版」 |
| `dist/style.css` | 新增 `body.mode-solo` 规则：隐藏顶栏 / 右侧三卡 / 图例 / 键位脚注，HUD 压成 1 行 6 格、格子 36px |
| `src-tauri/tauri.conf.json` | 窗口 **460 × 430 → 360 × 96**（min 320 × 84） |
| `src-tauri/src/main.rs` | 新增 `set_window_size` 命令（`SetWindowPos` + DPI 换算），供弹窗临时放大 / 收回；不新增依赖、不装钩子 |
| `quickref.html` / `acceptance.html` | 速查卡改为 8 键与极简流程；验收清单 A 组按 1 行 6 格改写（仍 12 项） |

**模式与交互**：启动默认 `solo` 且窗口为 `interactive`（局前可点）→ 点「选英雄」→ 弹窗临时放大到 360 × 320 → 保存后 `inGame=true`，窗口收回 360 × 96 并切回 `overlay` 鼠标穿透态、按钮隐藏；下一局按 `Alt+X` 退出重开即回到可点的局前态。`#btnToFull` / `#btnToSolo` 双向切换，底层 `state.slots` 始终 5 槽，旧存档与 `profile.json` 不失效。

**键位决策留痕**：`RegisterHotKey` 不接受鼠标修饰键；`Alt+Q` 整个组合会被系统吞掉、不会让游戏收到裸 `Q`。若换成「侧键 + 裸 Q」，玩家在记录对方技能的同时会真的放出 Q，且需全局低级鼠标钩子越过归档阶段 4 的合规红线。故保留 Alt。

**验证**（Edge CDP 真实按键）：默认 `rows=1 / cells=6`、`state.hotkeys` 8 键、`cleanHotkeys` 正确过滤旧存档、`Alt+Q → 7s`、`Alt+Z → 就绪`、`Alt+2` 不再切目标、`Alt+X` 在模态框打开时仍可退出、选英雄弹窗可开、保存后 `in-game` 且按钮隐藏、`btnToFull → rows=5`、`btnToSolo → rows=1`、`soloName=阿狸`；4 个 JS/MJS 语法通过。Rust 侧本机无 cargo，由 CI 编译验证。

**注意**：`hud-preview.html` 保留为阶段 7 的单文件完整版回归基线（仍 20 键 / 5 行），不作为极简版使用；`architecture.html` 六层架构未变，仍为阶段 13 版。已下载的旧 exe 不含本次改动，需重新推送触发 CI 重构建。

---

## 十五、阶段 17 · 按键反馈与热键注册健壮性（2026-12-04）

用户实机反馈「按 Q 和 R 没有变化，其他正常」。按阶段化约定先诊断、再提 4 问，答案锁定为：按住 Alt 组合、顶栏绿色「正常」、英雄为默认阿狸、选择「改键急救 + 同时改代码」。**绿色「正常」说明 8 个热键均注册成功**，Edge CDP 真按键也证明 `Alt+Q` / `Alt+R` 确实写入了计时器，故问题在**显示反馈**：阿狸 Q 官方 CD 五个等级恒为 7 秒（重复按数字不变），阿狸 R 是 2 层充能，`remaining()` 在还有可用层数时返回 0，主数字仍显示「就绪」，只有右上角极小的 `1/2` 变化，在 360 × 96 紧凑条里几乎不可见；而 W/E/D/F 秒数各异，因此只有 Q / R 看着像没反应。

| 落点 | 改动 |
| --- | --- |
| `dist/app.js` | ① `state.flashUntil` + `updateHUD()` 给每次标记的格子加 `.flash`（420ms），即使秒数不变也能确认按键生效；② 充能技能 `available > 0` 时主数字直接显示 `剩余层/总层`（按一下 `2/2 → 1/2`），进度条改用「下一层恢复进度」；③ 官方 CD 为 0 的技能（如艾希 Q）写 warn 日志，说明 0.5s 兜底与手动覆盖入口；④ 热键**只在 hydrate 之后注册一次**，消除「启动注册 + 恢复存档再注册」导致 Rust 侧两个热键线程互相踢掉的竞态；⑤ 注册失败列表写回 `state.hotkeyFailed`，「键位」页可标红提示，告警文案改用中文动作名 |
| `dist/style.css` | 新增 `.sk.flash` / `@keyframes markflash`（白蓝描边 + 轻微放大） |
| `quickref.html` | 新增第六节「按 Q / R 好像没变化？先看这 3 条」：闪一下反馈、官方 CD 为 0 的英雄清单、切回完整版看操作日志判别热键是否到达、被占用时改键（**不用重新下载 exe**） |
| `acceptance.html` | 追加第 13 项（B 组「阶段 17 · 按 Q / R 有可见反馈，日志可判别热键」），含 5 步操作与预期结果；新项放在 `ITEMS` 末尾以保留原 12 项索引 |

**零下载急救**：`Alt+X` 退出并重开（`inGame` 不持久化，「键位」按钮恢复可见）→ 点「键位」把「标记 Q / 标记 R」改成未被占用的字母 → 保存即重新注册生效。判别热键是否到达：切回完整 5 人版，按一次 `Alt+Q` 后「操作日志」应出现「标记 目标1 Q → 7.0s」。

**验证**（Edge CDP 真实按键，13 项全 PASS）：默认 1 行 6 格 / 8 键、`Alt+Q → 7s` 且出现 `flash`、420ms 后自动消失、再按一次数字仍 7s 但重新闪、`Alt+R → 1/2` 且有 flash 与充能日志、`Alt+Z` / `Alt+X` 回归正常、艾希 Q 写 warn 日志、完整版 ↔ 极简版 `5 行 / 1 行`；4 个 JS/MJS `node --check` 通过。本次**未改 Rust**（降低 CI 编译风险），原生侧行为不变。

**注意**：已下载的旧 exe 不含本次改动；需重新推送一次触发 CI 重构建并重新下载。

**验收清单**：`acceptance.html` 由 12 项扩为 13 项（B 组 4 → 5 项），进度计数与记录框计数同步改为 13 / 5。为**不破坏用户已保存的勾选与实测记录索引**，新项严格追加在 `ITEMS` 数组末尾，原 12 项编号不变。Edge `--dump-dom` 验证：13 个条目、5 个 SOP、计数 `0 / 13` 与 `实机记录 0 / 5` 均正确，内联脚本 `node --check` 通过。

---

## 十六、阶段 18 · 下载助手与产物定位（2026-12-21）

用户反馈「下载不了 `lol-cd-tracker-exe`」。实测结论：远程 `main` 仍是 `dece078`（本地 `cc6878f`），云端仅有 1 次构建，故**没有含阶段 15/16/17 改动的新 exe**；旧 `打开下载页.bat` 写死 run `47336837917`，会把人带回首次构建页；且 GitHub 要求登录才能下载 artifact（匿名 API **401**、网页直链 404 且 `logged_in=no`）。旧产物未过期（1.52 MB，2027-03-04 到期），仓库 public、workflow active，均正常。

新增 `open-download.ps1`：匿名查询最新 run 与 artifact，成功时打开直链直接下载，运行中 / 失败 / 无产物 / 已过期时打开状态页并提示下一步；`打开下载页.bat` 改为调用它，`PUSH-GUIDE.md` 同步。不改变 `dist/` 与 Rust，CI 行为不变。**取新 exe 的顺序**：双击 `一键推送.bat` → 等构建变绿 → 在已登录 GitHub 的浏览器里双击 `打开下载页.bat`。

**后续实况**（10:07）：远程 `main` = `5ce70d1`，云端第 2 次构建 `#2 / 50710824600` 成功，artifact `lol-cd-tracker-exe` **1,607,364 字节**（旧版 1,596,430），用户已下载解压。

---

## 十七、阶段 19 · 存档键位冲突与热键降级态修复（2026-12-21）

用户报告「按 Alt+Q 没变化、显示标记 Q 和撤销的热键冲突、Alt+R 显示 66s 倒计时」，选择「结果不对，先继续修」。数据核对：阿狸 R 官方 CD 为 `[140,120,100]` 且 2 层充能，新版本按一下应显示 `1/2`，**66s 与该形态对不上**，故所报现象更可能来自尚未运行的旧 exe；但排查中发现 4 处真实前端缺陷，已一并修复。

| 落点 | 改动 |
| --- | --- |
| `dist/app.js` · `cleanHotkeys()` | 增加**值撞车检测**：两个动作改用同一字母时（`RegisterHotKey` 会静默覆盖），把后出现的动作回退到默认键或备用字母池，修复记录挂 `window.__hotkeyRepairs` |
| `dist/app.js` · `installHotkeys()` | 启动时把「存档键位冲突已自动修复：…」写进操作日志，并同步刷新极简顶栏 |
| `dist/app.js` · `Bridge` | 注册失败时立刻写 `state.hotkeyFailed` 且在告警里追加「Alt+X 退出重开后点键位改键」；新增 `clearHotkey()` 与 `state.hotkeyWarn`，修掉**改键成功后顶栏永远红色「已降级」**的 bug；`report()` 记录降级来源 |
| `dist/app.js` · `renderSoloHead()` | 降级时显示 `已降级(2)`，鼠标悬停 `title` 列出被占用的动作名与自救步骤 |
| `quickref.html` | 第六节由 3 条扩为 4 条，补充冲突自动修复与顶栏悬停说明 |

**验证**（Edge CDP 真实按键，18 项全 PASS）：默认 8 键互不重复 / 1 行 6 格；脏存档 `{mQ:'Z', undo:'Z', t1:'1'…}` 被裁成 8 键且 8 个值互不重复、撤销自动改 `A`、修复日志正确；模拟占用后顶栏 `已降级(2)` 且 `title` 含「标记 Q、撤销」；`clearHotkey()` 后恢复「正常」；恢复默认键位后 `Alt+Q → 7s` + 闪一下 + 420ms 消失 + 日志「标记 目标1 Q → 7.0s」、`Alt+R → 1/2`、`Alt+Z`、完整版 ↔ 极简版 `5 行 / 1 行`。4 个 JS/MJS 语法通过。**未改 Rust**，CI 编译风险不变。

**注意**：本次修复尚未进入任何已下载的 exe，需再推送一次触发 CI 重构建。

### 阶段 20 · 实机热键占用定位（进行中）

用户运行新 exe 后顶栏显示**红色「已降级」**，键位页红框为「标记 Q」+「撤销」。本机进程排查发现 `NVIDIA Overlay`（NVIDIA App）在运行；其 `NVIDIA Overlay/ShareSettings.json` 实锤 `OpenIGO: [18,90]`（Alt+Z）、`PMOCOverlay: [18,82]`（Alt+R）、`ChatUIToggle: [18,71]`（Alt+G）等组合，说明**游戏内覆盖层抢走了撤销与标记 R 附近的全局热键**。用户选择先关掉占用程序、暂不推送阶段 19。处理顺序：关掉 NVIDIA App「游戏内覆盖」（或结束 NVIDIA Overlay 进程）→ `Alt+X` 退出插件并重新双击 exe（热键只在启动时注册一次）→ 顶栏应恢复绿色「正常」→ 按 `Alt+Q` 看 7s + 闪一下、`Alt+R` 看 `1/2`。若「标记 Q」仍红，再逐个排查其他常驻覆盖层（Snipaste / Steam / Lenovo 工具等）或改用改键法。此结论已补入 `quickref.html` 第六节。

### 阶段 21 · 演示数据污染与干净开局（2026-12-21）

用户实机报「R 显示框不按显示 1/2 可用、按了显示 66s 倒计时」。Edge CDP 全流程复现坐实：**66s 不是任何真实 CD**。根因是阶段 7 遗留的 `seedDemo()` —— 首次启动会给默认英雄阿狸预置 `Q=18s`、`R=95s` 的假 `single` 计时器并写入持久化存档，阶段 16 缩成极简单英雄后唯一目标正好是阿狸，于是「不按也有倒计时」；95s 随时间递减即成 66s（约 29 秒）；按 `Alt+R` 把 `single` 换成 2 层 `charge` 显示 `1/2`（正确行为），按 `Alt+Z` 撤销又回到启动快照让假倒计时复活，两套状态交替出现被误判为热键/计时故障。阿狸 R 真实 CD 为 `[140,120,100]` + 2 层充能。此前阶段 17/19 回归里「未标记前 Q 格显示 17s」也是同一源头。

**修复**（仅 `dist/app.js`，未改 Rust）：移除 `seedDemo()` 自动注入，新增 `cleanSoloStart()` —— 极简模式每次启动清空 `slots[0].timers`、撤销栈与 `state.last`，`LS.set('slots')` 双写持久化，并写「新一局已清空上局残留计时器」日志；`Bridge.hydrate()` 恢复 appDataDir 存档后再次调用，防止原生通道把旧假数据覆盖回来；保留 `seeded` 兼容标记，完整 5 人版仍可用「载入演示阵容」按钮手动查看演示数据。

**验证**：Edge CDP 真实按键 **16 项全 PASS**，覆盖全新存档与「模拟旧 exe 脏存档」两种场景：开局 6 格全「就绪」、脏存档写清理日志、`Alt+R → 1/2`（含日志）、`Alt+Z` 不再复活 9xs 演示倒计时、`Alt+Q → 7s` + 闪一下、连按两次 `Alt+R → 140s / 0/2`。4 个 JS/MJS 语法通过。`quickref.html` 第六节扩为 5 条。**本次修复尚未进入任何已下载的 exe**，需再推送一次触发 CI 重构建；零下载自救：切回完整 5 人版点「一键清空」再切回极简。

### 阶段 22 · 极简条自由拖动（2026-12-21）

用户实测顶栏已绿、Q/R 均正常后，提出「窗口能被自由拖动」。定位：拖动能力其实一直存在 —— Rust 侧 `place_window(x,y)`（`GetDpiForWindow` 逻辑→物理换算）与前端 `floatPos` 持久化、阶段 9 的「浮层模式」拖拽都在，但阶段 16 缩成极简条时 CSS 把拖拽把手 `#hudHead` 与「浮层模式」按钮 `#btnFloat` 连同 `#topbar` 一起隐藏，极简条上没有任何可按住的把手。用户 4 项决策：**局前随时拖 / 局内固定**、**单独加一个小抓手**、**拖完位置记住**、**只改前端 + 一次推送拿全套**。

**落地**（仅 `dist/app.js` / `dist/index.html` / `dist/style.css`，**未改 Rust**）：
- `#soloHead` 最左加 `<span id="dragHandle">⠿</span>`，CSS 在极简模式显示、`body.mode-solo.in-game` 下 `pointer-events:none` 且变灰；
- 新增 `restoreWindowPos()`：从 `LS.get('floatPos')` 读回记忆位置并 `Bridge.placeWindow()` 恢复；从没拖过时返回，保持 `tauri.conf.json` 的初始 `(24,180)`，无跳变；启动与 `Bridge.hydrate()` 恢复后各调用一次；
- 新增 `soloDrag()`：`pointerdown` 只在 `state.mode==='solo' && !state.inGame` 时启用（**局内固定**），`pointermove` 用 `movementX/Y`（CSS 像素增量，与窗口移动无关、不漂移），宿主不提供时用 `screenX/Y` 差按 `devicePixelRatio` 回推兜底；累加逻辑坐标后 `LS.set('floatPos')` 持久化 + `Bridge.placeWindow()`，浏览器回退通道额外模拟 `#hud` 位移；`pointerup/pointercancel` 结束并写「窗口位置已保存」日志；
- 事件挂在 `window` 而非 `setPointerCapture`：拖动时窗口跟随鼠标、相对位置基本不变，无需指针捕获，也避开部分 WebView2 宿主下 capture 吞掉后续事件的问题。合规红线不变（无钩子、无注入、只用已有窗口定位命令）。

**验证**：Edge CDP 真实鼠标拖动 **16 项全 PASS**：抓手可见 / 1 行 / 初次不写位置；拖到 `(120,165)` 后 `floatPos` 与 `localStorage` 同步、浏览器通道模拟位移、`dragging` 态清除、日志正确；局内态 `pointer-events:none` 且拖动不改变位置；完整 5 人版隐藏抓手且 5 行；reload 后位置从存档恢复、仍是干净开局、抓手可见；`Alt+Q → 7s`、`Alt+R → 1/2` 回归未破坏。4 个 JS/MJS 语法通过，`RESULT ALL_OK`。`quickref.html` 副标题与第二节补上拖动说明。

**用户侧**：`dist/` 构建时嵌入 exe，因此**必须再推送一次触发 CI 重构建并下载**；这次推送会把阶段 19（冲突自动修复 / 顶栏自动变绿）、阶段 21（干净开局）、阶段 22（拖动）一次性带全。

### 阶段 23 · 拖动改为系统级（2026-12-21）

用户实机反馈「拖不动」。核对云端：远程 `main` 已到 `8af2ef1`、第 3 次构建 `#3` 成功、产物 1,609,145 字节，确认运行的是含阶段 22 的新 exe，故是实现缺陷而非版本问题。

**根因**：阶段 22 的 `soloDrag()` 用「前端 `pointermove` 累加 → 每次异步 `invoke place_window`」移动窗口。`place_window` 是异步 IPC，窗口移动滞后于鼠标；且没有指针捕获，鼠标很快跑出 360×96 的小窗口，`pointermove` 事件流随即中断，表现为按住抓手拖一下就停住。阶段 22 的 Edge 回归走的是浏览器回退通道（`hud.style.left` 模拟移动），**从未覆盖原生 `place_window` 链路**，因此 16 项 PASS 没能暴露该问题。

**修复**（仅 `dist/app.js` + `dist/style.css`，**未改 Rust**）：
- `pointerdown` 时优先取 `window.__TAURI__.window.appWindow`（Tauri 1.6 已启用 `window-all`，allowlist `"window": {"all": true}` 覆盖 `startDragging`），调用内置 `appWindow.startDragging()`：**一次调用由 Windows 接管整段拖动**，避开异步 IPC 堆积与鼠标移出窗口后的事件丢失；
- 松手后 `await` 该 Promise 完成，用 `outerPosition()` 读回**物理像素**位置、按 `scaleFactor()` 换算为逻辑坐标，再写 `LS.set('floatPos')` + `Bridge.persist('floatPos')` 双写 appDataDir，并写「窗口位置已保存」日志；与 `place_window` 的 `x * dpi/96` 换算对称，重启恢复不会漂移；
- `__TAURI__.window` 不可用时保留原 `pointermove` 回退逻辑，浏览器预览与回归仍可用；`startDragging` 失败写 warn 日志，不静默；
- 抓手由 14×20 / 13px 放大为 18×22 / 15px，加淡色底框与 hover 高亮，避免「不知道按哪里」；
- 启动加一条「拖动通道：系统级 startDragging / 浏览器回退」日志，便于后续排障。

**验证**：Edge CDP 真实鼠标 **20 项全 PASS** —— 回退通道仍能拖到 `(120,165)` 并持久化；注入 mock `__TAURI__.window` 后验证原生分支只调一次 `startDragging`、`outerPosition(240,330) / scaleFactor(2)` 正确换算为 `(120,165)`、不触发模拟移动、写保存日志、清除 `dragging` 类、局内 `pointer-events:none` 且不再触发拖动；`Alt+Q → 7s`、`Alt+R → 1/2` 回归未破坏。4 个 JS/MJS 语法通过，`RESULT ALL_OK`。合规红线不变：无钩子、无注入、无全局热键变更，仅调用 Tauri 内置窗口 API。

**用户侧**：`dist/` 构建时嵌入 exe，需再推送一次触发 CI 重构建并下载；这次会把阶段 19/21/22/23 一次带全。若完全拖不动，先确认运行的是新 exe，再看是否已点「保存并进入对局」（局内按设计锁定）。
