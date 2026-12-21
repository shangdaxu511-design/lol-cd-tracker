# 阶段 7 ~ 13 实施进展（离线快照）

> 本文件是《设计全过程归档》第七章的离线副本，采用英文文件名以便跨平台解压不乱码。
> 在线正本：`https://www.workbuddy.cn/space/d/mfvEwKkjAhZYgWbCJ2060O`

---

归档在阶段 6 冻结后，按要求「依旧以阶段的形式进行，每个阶段都要向我提问」继续推进。阶段 7 ~ 12 每阶段均先分析、再提 4 个关键决策问题，依据回答落地并验证后进入下一阶段。合规红线全程不变：不读取游戏文件、不注入进程、不读内存与网络包、不模拟输入。

## 各阶段决策与落地

| 阶段 | 主题 | 四项决策 | 落地要点 |
| --- | --- | --- | --- |
| 7 | 工程基线 | 标准 Tauri 骨架 / 双通道自适应 / appDataDir JSON / 可构建源码 + 浏览器回归版 | `dist/` 四文件 + `src-tauri/`；统一 `CD.command(payload)`；顶栏显示运行通道 |
| 8 | 数据层 M2 | 构建期预置 / 全量 170+ 英雄 / 保持归档口径 / 仅手动检查更新 | `fetch-dd.mjs` 挂 `beforeBuildCommand`；Data Dragon 16.23.1、173 英雄 / 32 召唤师技能；运行期零联网 |
| 9 | 窗口与视觉 M3 | 三态机 / 低频复位 + DPI / 形状 + 配色 / 常用简称表 | overlay / interactive / floating；2 秒 `SetWindowPos` 零钩子；四态形状冗余编码；150 个简称 |
| 10 | 特殊机制 M4 | 内置充能表 / 急速纯用户设置 / 严格 schema / exportFile 双通道 | 充能预设、字段白名单校验、`fs.writeTextFile` + Blob 回退、换技能保留计时 |
| 11 | 健壮性与配置 M5 | 分级持久化日志 / Rust 回传失败列表 / 统一 report / 独立 profile.json | info-warn-error 200 条环形缓冲、热键冲突标红、顶栏「已降级」、配置快照 |
| 12 | 打包验收与交付 | 直接尝试完整构建 / 可勾选 HTML 清单 / 严格按归档三组 / 回写归档 + 本地清单 | 三个 HTML 交付页、DELIVERY.md、BUILD.md、迁移包 zip、归档第七章回写 |
| 13 | 交付后闭环 | CI 云构建出 exe / 仅免安装 exe / 升级 B 组 SOP / 同步两份归档 | `.github/workflows/build.yml` + `RELEASE.md`、`--bundles none`、acceptance.html B 组 SOP 与实测记录、两份在线归档同步 |

## 实现状态

原归档第四章中 M2 待做、M3 / M5 部分完成、M4 待做，现均已在源码层落地。M0 设计冻结、M1 可运行版本保持不变。唯一未闭环的是 M5 的「正式打包与完整手动验收」；阶段 13 已把打包路径改成 CI 云构建（配置就绪，待触发），并把 B 组 4 项做成可照做、可记录的 SOP。

## 构建结果（如实记录）

按阶段 12 决策直接执行完整构建：

- `npm install` 成功（3 个包）；
- `npm run build` → `tauri build` 在 `failed to get cargo metadata: program not found` 处退出，退出码 1；
- `src-tauri/target/**/*.exe` 产出数为 **0**。

实测环境：Node 22.23.4 / npm 10.9.9 满足，WebView2 Runtime 已装；缺 Rust 工具链（cargo / rustc）与 VS Build Tools（MSVC linker），属硬性阻断而非代码错误。完整日志见 `build-attempt.log`，恢复步骤见 `BUILD.md`。

**结论：本次交付为完整可构建源码 + 浏览器回归版 + 全部说明 / 速查卡 / 架构图 / 验收清单 / 迁移包，但未产出 exe。** 装齐 Rust 1.77+ 与 VS Build Tools 后执行 `npm install && npm run build` 即可生成 `src-tauri/target/release/lol-cd-tracker.exe`。阶段 13 另给出 CI 云构建路径（见 `RELEASE.md`），无需本机装工具链；CI 配置已就绪，首次构建需推到 GitHub 触发。

## 验证状态

**本机已验证**：全部 JS / MJS 语法检查、JSON 配置解析、`fetch-dd.mjs` 实跑（173 / 32）、Edge 无头浏览器打开 `dist/index.html`（5 行 30 槽位、四态配色、充能分层、时钟推进、分级日志、profile 控件、简称显示）、截图复核无错位无报错。

**需 Windows 实机验证**（`acceptance.html` B 组 4 项）：全局 `Alt+` 热键在无边框游戏窗口之上生效、鼠标穿透与三态机、多显示器 DPI 缩放定位、exe 免安装启动与管理员权限下的 UIPI 行为。

> 交付后修复：浏览器回退通道把键位表 key（`t1~t5` / `mQ~mF`）误当命令 action，导致切换目标与标记技能热键静默失效。已改为 `commandFor()` 统一映射、`e.key` 与 `e.code` 双候选匹配，并在浏览器通道加点击行切换目标兜底；Edge CDP 真实按键复现通过。`dist/app.js` 与迁移包已更新，原生通道与单文件回归版不受影响。

## 已知限制

技能急速与等级均为估算，插件无法得知对方真实数值；LoL 需设为无边框窗口；若游戏以管理员运行，插件同样需管理员启动。

## 归档副本说明

阶段 13 已把第七章与阶段 13 记录同步到英文名副本 `DESIGN-PROCESS`（`https://www.workbuddy.cn/space/d/aGzrscbTdDbbenDCgzWTTY`），两份在线文档恢复逐字一致，不再存在「哪份是最新」的歧义；此前「副本保持冻结」的表述以本次同步为准。本文件仍是迁移包内的离线进展快照。

## 阶段 15 · 退出通道闭环

exe 由 CI 产出并下载后，用户实机发现原生窗口「只能打开、没有关闭按钮」。根因：`decorations:false` + `skipTaskbar:true` + 鼠标穿透的组合下，`DEFAULT_KEYS` / `CD.command` 完全没有退出动作（此前只在浏览器回归，关标签页即可，未暴露）。已补 `Alt+X`：前端 `Bridge.exit()` → Rust `exit_app`（`std::process::exit(0)`）、`CD.command` 新增不受 `modalOpen` 屏蔽的 `exit` 分支、`quickref.html` 补说明，并新增 `关闭插件.bat`（taskkill 兜底）。Edge CDP 真实按键验证：`exit` 键位与映射正确、`Alt+2` 回归正常、`Alt+X` 生效、模态框打开时仍可退出。Rust 侧本机无 cargo，编译由 CI 验证。

**旧 exe 不含此热键**，用 `关闭插件.bat` 关闭；重新推送一次即可触发 CI 产出带 `Alt+X` 的新版。


## 阶段 16 · 极简单英雄模式

用户实机反馈「窗口太大、快捷键太多，实战无法及时使用」。四项决策（默认极简可切回 / 8 键方案不碰鼠标侧键 / 单行紧凑条 / 局前点一次选英雄）已全部落地：`DEFAULT_KEYS` 20 → 8，`tauri.conf.json` 窗口 460 × 430 → 360 × 96，`renderRows()` 在 solo 模式只渲染 `slots[0]`，新增 `cleanHotkeys()` 保证旧存档不复活被删键，新增 `set_window_size` Rust 命令支持弹窗临时放大，新增 `#soloHead` / `#mSolo` 与 `body.mode-solo` 样式，完整调试台保留为可切回视图。

`quickref.html`、`acceptance.html`、README / DELIVERY / PROGRESS 已同步；两份在线归档追加阶段 16 记录。Edge CDP 真实按键验证：`rows=1/cells=6`、8 键、`Alt+Q → 7s`、`Alt+Z → 就绪`、`Alt+2` 失效、`Alt+X` 可退出、双向模式切换 `rows=5/1`。Rust 侧由 CI 编译验证。

**用户侧剩余动作**：重新推送一次 → CI 重构建 → 重新下载 exe → 用 `acceptance.html` 完成 B 组 4 项实机验收。阶段化推进到此收尾，不再新开阶段。

## 阶段 17 · 「按 Q / R 没变化」定位与修复

用户实机反馈后按约定先诊断、再提 4 问；答案：按住 Alt 组合、顶栏绿色「正常」、英雄为默认阿狸、选择「改键急救 + 同时改代码」。由「绿色正常」排除热键被占用，Edge CDP 真按键证明 `Alt+Q` / `Alt+R` 均写入计时器 → 根因收敛为**显示反馈**：阿狸 Q 恒 7s、R 是 2 层充能（按一下仍「就绪」），只有 W/E/D/F 秒数各异，故 Q / R 看着像没反应。

落地：`app.js` 加 `state.flashUntil` + `.flash` 420ms 闪烁、充能主数字显示 `1/2`、零 CD 技能写 warn、热键只在 hydrate 后注册一次、失败列表写回 `state.hotkeyFailed`；`style.css` 加 `markflash`；`quickref.html` 加第六节排查指南（含零下载改键法与「切回完整版看日志」判别法）。Edge CDP **13 项全 PASS**，4 个 JS/MJS 语法通过，Rust 未改。

**用户侧剩余动作**：重新推送一次 → CI 重构建 → 重新下载 exe；在此之前可用零下载改键法先恢复 Q / R 的可感知反馈。阶段化推进继续，停在阶段 17 第 3 步提问。

## 阶段 18 · 「下载不了 lol-cd-tracker-exe」定位（2026-12-21）

三类原因已用公开 API 实测钉死：① **远程 `main` 仍停在 `dece078`**（本地已到 `cc6878f`），阶段 15/16/17 的代码从未推送，云端 `actions/runs` 总数只有 1（12-04 那次，commit `dece078`），因此**根本不存在含新改动的新 exe**；② 旧 `打开下载页.bat` 把 run id `47336837917` **写死**，即使推送成功产出新 run 也会把用户带回第一次构建页；③ GitHub 强制要求登录才能下载 Actions artifact——匿名请求 `archive_download_url` 返回 **401 Unauthorized**，网页直链 `/suites/.../artifacts/...` 返回 404 且下发 `logged_in=no` cookie，故预览面板 / 未登录浏览器必然「点不动」。旧 artifact 本身未过期（1,596,430 字节，2027-03-04 到期），仓库为 public、workflow 为 active，均非故障点。

落地修复：新增 `open-download.ps1`（匿名只读查询最新 run + artifact 状态，成功且有未过期产物时打开**直链**触发下载，失败/运行中/过期则打开状态页并给出中文可读的下一步提示），`打开下载页.bat` 改为调用该脚本，不再写死编号；`PUSH-GUIDE.md` 第 5 步改用新助手、补登录警告与两条排查条目。本机 `--check` 验证：`#1 / success / dece078`、`lol-cd-tracker-exe / 1,596,430 bytes / expired=False`、直链正确。**未改 Rust、未改 dist**，不影响 CI 编译。

**用户侧剩余动作**：双击 `一键推送.bat`（需 `ghp_` 令牌）→ 等构建变绿 → 在已登录 GitHub 的浏览器里双击 `打开下载页.bat`。（10:07 已完成：远程 `5ce70d1`、构建 `#2` 成功、artifact 1,607,364 字节、用户已解压。）

## 阶段 19 · 存档键位冲突与热键降级态修复（2026-12-21）

用户报「按 Alt+Q 没变化、显示标记 Q 和撤销的热键冲突、Alt+R 显示 66s 倒计时」，选择「结果不对，先继续修」。数据核对：阿狸 R 为 `[140,120,100]` + 2 层充能，新版应显示 `1/2`，66s 与该形态不符，故现象多半来自尚未运行的旧 exe；但排查发现 4 处真实缺陷并修复。

落地（仅 `dist/app.js` + `quickref.html`，未改 Rust）：① `cleanHotkeys()` 增加**值撞车检测**，冲突动作回退默认键或备用字母池，修复记录挂 `window.__hotkeyRepairs`；② `installHotkeys()` 启动时写「存档键位冲突已自动修复」日志并刷新顶栏；③ `Bridge.registerHotkeys` 失败即写 `state.hotkeyFailed`、告警追加自救步骤，新增 `clearHotkey()` / `state.hotkeyWarn` 修掉**改键成功后顶栏永远红色「已降级」**；④ `renderSoloHead()` 显示 `已降级(2)` 且 `title` 列出被占用动作名。速查卡第六节扩为 4 条。

**验证**：Edge CDP 真实按键 **18 项全 PASS**（脏存档 `{mQ:'Z',undo:'Z',t1:'1'…}` → 8 键互不重复、撤销自动改 `A`、修复日志；模拟占用 → `已降级(2)` + `title` 含「标记 Q、撤销」→ `clearHotkey()` 恢复「正常」；恢复默认键位后 `Alt+Q → 7s` + flash + 日志、`Alt+R → 1/2`、模式互切 5/1 行），4 个 JS/MJS 语法通过。

**用户侧剩余动作**：本次修复尚未进入已下载的 exe，需再推送一次触发 CI 重构建；同时先确认运行的是刚解压的新 exe（旧 exe 的 R 不会显示 `1/2`）。

---

## 阶段 21 · 演示数据污染与干净开局（2026-12-21）

用户实机报「R 不按显示 1/2、按了显示 66s 倒计时」。CDP 全流程复现定位：阶段 7 遗留的 `seedDemo()` 给默认英雄阿狸预置 `Q=18s` / `R=95s` 假计时器并写入存档，缩成极简后「不按也有倒计时」，95s 递减即成 66s，撤销还会让假数据复活，与阿狸 R 的 2 层充能 `1/2` 交替出现。**66 不属于任何真实 CD**（阿狸 R 为 140/120/100 + 2 层）。落地（仅 `dist/app.js`，未改 Rust）：移除自动注入，新增 `cleanSoloStart()` 让极简模式每次启动干净开局并双写持久化、写清理日志，hydrate 恢复后再次调用；完整 5 人版保留「载入演示阵容」按钮。Edge CDP **16 项全 PASS**（全新存档 + 模拟脏存档两种场景），`quickref.html` 第六节扩为 5 条。

**用户侧剩余动作**：修复尚未进入已下载的 exe；零下载自救为切回完整 5 人版点「一键清空」再切回极简，要拿到干净开局版需再推送一次触发 CI 重构建。

---

## 阶段 22 · 极简条自由拖动（2026-12-21）

用户确认顶栏绿色「正常」、Q/R 均正常，提出「窗口能被自由拖动」。定位：Rust 侧 `place_window(x,y)`、前端 `floatPos` 持久化与阶段 9 浮层拖拽能力都在，但阶段 16 把 `#hudHead` 把手与 `#btnFloat` 按钮随 `#topbar` 一起隐藏，极简条没有可拖区域。用户决策：**局前随时拖 / 局内固定**、**单独小抓手**、**位置记住**、**只改前端 + 一次推送拿全套**。

落地（仅 `dist/` 三文件，**未改 Rust**）：`#soloHead` 加 `#dragHandle`（⠿），in-game 态 `pointer-events:none` 变灰；`restoreWindowPos()` 从 `floatPos` 恢复位置（没拖过则保持初始 `(24,180)`），启动与 hydrate 后各调一次；`soloDrag()` 用 `movementX/Y` 增量（screen 坐标差按 `devicePixelRatio` 兜底）累加逻辑坐标，`LS.set` 持久化 + `Bridge.placeWindow()`，事件挂 `window` 不用 `setPointerCapture`。合规红线不变。Edge CDP 真实鼠标拖动 **16 项全 PASS**（含局内锁定、完整版隐藏、reload 恢复、Q/R 回归），`RESULT ALL_OK`。

**用户侧剩余动作**：`dist/` 嵌入 exe，需再推送一次触发 CI 重构建并下载；这次可把阶段 19 / 21 / 22 一次带全。

---

## 阶段 23 · 拖动改为系统级（2026-12-21）

用户实机报「拖不动」。云端核对：远程 `main` 已到 `8af2ef1`、构建 `#3` 成功、产物 1,609,145 字节 → 手上确为含阶段 22 的新 exe，是实现缺陷。

根因：阶段 22 靠「前端 `pointermove` 累加 + 每次异步 `invoke place_window`」移动窗口，IPC 滞后使窗口跟不上鼠标，且无指针捕获，鼠标很快跑出 360×96 小窗口导致事件流中断；浏览器回退通道是模拟移动，故阶段 22 的 CDP 回归从未覆盖原生链路。修复（仅 `dist/app.js` / `dist/style.css`，未改 Rust）：`pointerdown` 优先调用 Tauri 内置 `appWindow.startDragging()` 由 Windows 接管整段拖动（`window-all` + allowlist `window.all=true` 已开），松手后 `outerPosition()` 读物理坐标、按 `scaleFactor()` 换算逻辑坐标，双写 localStorage 与 appDataDir 的 `floatPos`；`__TAURI__.window` 不可用时保留 `pointermove` 回退，失败写 warn 日志；抓手放大并加淡色底框/hover 高亮；启动写「拖动通道」诊断日志。Edge CDP 真实鼠标 **20 项全 PASS**（回退通道、mock 原生分支换算、局内锁定、Q/R 回归），`RESULT ALL_OK`。

**用户侧剩余动作**：`dist/` 嵌入 exe，需再推送一次触发 CI 重构建并下载，这次把阶段 19 / 21 / 22 / 23 一次带全。
