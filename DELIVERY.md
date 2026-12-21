# DELIVERY.md · 阶段 12 本地交付清单

> 对应《设计全过程归档》阶段 6 选定的三组交付物，并按阶段 12 决策补充打包验收材料。
> 生成时间：2026-12-04 ｜ 工程根目录：`lol-cd-tracker/`

---

## 零、一句话结论

**源码、浏览器可运行版、说明 / 速查卡 / 架构图 / 验收清单 / 迁移包全部齐备；exe 未产出。** 本机缺 Rust 工具链与 MSVC 链接器，按阶段 12「直接尝试完整构建」的决策实跑后如实记录失败，构建步骤见 `BUILD.md`。阶段 13 已补 CI 云构建路径（`RELEASE.md`），本机零安装即可在云端产出 exe；B 组验收页升级为带 SOP 与实测记录；两份在线归档副本已同步一致。

---

## 一、第一组：可运行程序 + 源码

| 交付物 | 文件 | 状态 |
| --- | --- | --- |
| 主程序源码（前端） | `dist/index.html` `dist/style.css` `dist/data.js` `dist/app.js` | 齐全，`file://` 双击可运行 |
| 主程序源码（原生侧） | `src-tauri/src/main.rs` `src-tauri/src/hotkey.rs` | 齐全，Win32 `RegisterHotKey`，零全局钩子 |
| 工程配置 | `package.json` `package-lock.json` `src-tauri/Cargo.toml` `src-tauri/build.rs` `src-tauri/tauri.conf.json` | 齐全 |
| 构建期数据 | `scripts/fetch-dd.mjs` `dist/dd-data.js` `dist/dd-data.json` | 齐全，Data Dragon 16.23.1，173 英雄 / 32 召唤师技能 |
| 图标 | `src-tauri/icons/icon.ico` `icon.png` | 齐全 |
| CI 构建配置 | `.github/workflows/build.yml` `.gitignore` `RELEASE.md` | 齐全（阶段 13），push 即出免安装 exe |
| 单文件回归基线 | `hud-preview.html` | 齐全，自包含、无需服务器 |
| **免安装 exe** | `src-tauri/target/release/lol-cd-tracker.exe` | **未产出**（见 `BUILD.md`） |

可直接运行的替代：`dist/index.html` 或 `hud-preview.html` 双击即在浏览器运行，覆盖 M2 / M4 / M5 全部前端逻辑；原生热键、鼠标穿透、多显示器 DPI 与 exe 打包必须在 Windows 实机验证。

---

## 二、第二组：键位速查卡 + 使用说明

| 交付物 | 文件 | 说明 |
| --- | --- | --- |
| 键位速查卡 | `quickref.html` | A4 纵向打印友好，含默认热键表、一局怎么用、四态怎么看、必须知道的前提、合规红线；点「打印 / 存为 PDF」即可出纸质版 |
| 使用说明 | `README.md` | 11 节：目录结构、前后端协议、存储与运行通道、数据层、窗口与视觉、特殊机制、健壮性与配置、构建、回归验证、计算口径、后续阶段 |

---

## 三、第三组：可视化架构图

| 交付物 | 文件 | 说明 |
| --- | --- | --- |
| 架构图 | `architecture.html` | 六层架构（Input / Data / Engine / View / Config / Storage）、隔离边界与合规红线、数据优先级链、关键机制、里程碑状态、阶段决策摘要与时间线 |

---

## 四、附加交付物（阶段 12 补充）

| 文件 | 大小 | 说明 |
| --- | --- | --- |
| `acceptance.html` | — | 13 项手动验收清单，可勾选、进度存 `localStorage`、支持打印 / 存 PDF。A 组本机 8 项；**B 组 5 项各含操作步骤 / 预期结果 / 实测记录框**（阶段 13 升级，阶段 17 追加 1 项实机检查） |
| `RELEASE.md` | — | 阶段 13 发行说明：三步用 CI 拿到 exe、工作流解读、失败排查 |
| `.github/workflows/build.yml` | — | GitHub Actions 云构建，`--bundles none` 只出免安装 exe |
| `BUILD.md` | 4.0 KB | 构建实测结论、环境矩阵、真实日志、恢复步骤、未构建期间的可运行替代 |
| `PROGRESS.md` | — | 归档第七章的离线快照，英文名避免跨平台解压乱码 |
| `build-attempt.log` | 529 B | 本次完整构建的原始日志留档 |
| `DELIVERY.md` | — | 本文件，本地交付清单 |
| `LOL-CD-Tracker-迁移包.zip` | — | 一键迁移压缩包，内部文件名全 ASCII |

---

## 五、完整文件清单（迁移包内容）

```
LOL-CD-Tracker/
├─ README.md                          使用说明
├─ RELEASE.md                         CI 发行说明（阶段 13）
├─ .github/workflows/build.yml        CI 云构建
├─ .gitignore                         push 时排除 node_modules / target / zip
├─ DELIVERY.md                       本地交付清单
├─ BUILD.md                4.0 KB    构建说明
├─ PROGRESS.md                       阶段 7~12 离线进展快照
├─ package.json              338 B
├─ package-lock.json        6.9 KB
├─ build-attempt.log         529 B    构建实证日志
├─ hud-preview.html        51.3 KB   单文件回归基线
├─ quickref.html            7.5 KB   键位速查卡（A4）
├─ architecture.html       13.7 KB   可视化架构图
├─ acceptance.html          8.3 KB   13 项验收清单
├─ open-download.ps1                 定位最新构建并打开产物下载直链（阶段 18）
├─ dist/
│  ├─ index.html           12.8 KB
│  ├─ style.css            10.1 KB
│  ├─ data.js               9.3 KB
│  ├─ app.js               37.8 KB
│  ├─ dd-data.js           26.8 KB   window.DD_PRESET
│  └─ dd-data.json         72.8 KB   可读快照
├─ scripts/
│  └─ fetch-dd.mjs          8.3 KB   构建期数据拉取
└─ src-tauri/
   ├─ Cargo.toml             813 B
   ├─ build.rs                39 B
   ├─ tauri.conf.json       1.2 KB
   ├─ src/main.rs           4.5 KB
   ├─ src/hotkey.rs         4.3 KB
   └─ icons/icon.ico, icon.png
```

打包时排除了 `node_modules/`（执行 `npm install` 即可重建）与构建临时文件。

---

## 六、阶段 7 ~ 12 决策与落地速览

| 阶段 | 主题 | 四项决策 | 结果 |
| --- | --- | --- | --- |
| 7 | 工程基线 | 标准 Tauri 骨架 / 双通道自适应 / appDataDir JSON / 可构建源码 + 回归版 | 完成 |
| 8 | 数据层 M2 | 构建期预置 / 全量 170+ 英雄 / 保持归档口径 / 仅手动检查更新 | 完成，173 / 32 |
| 9 | 窗口与视觉 M3 | 三态机 / 低频复位 + DPI / 形状 + 配色 / 常用简称表 | 完成 |
| 10 | 特殊机制 M4 | 内置充能表 / 急速纯用户设置 / 严格 schema / exportFile 双通道 | 完成 |
| 11 | 健壮性与配置 M5 | 分级持久化日志 / Rust 回传失败列表 / 统一 report / 独立 profile.json | 完成 |
| 12 | 打包验收与交付 | 直接尝试完整构建 / 可勾选 HTML 清单 / 严格按归档三组 / 回写归档 + 本地清单 | 完成（exe 除外） |
| 13 | 交付后闭环 | CI 云构建出 exe / 仅免安装 exe / 升级 B 组 SOP / 同步两份归档 | 完成（CI 配置就绪，exe 待触发构建） |

原归档第四章的 M2 待做、M3 / M5 部分完成、M4 待做，现均已在源码层落地；M0 / M1 保持不变。

---

## 七、验证状态

**本机已验证（A 组 8 项）**：JS / MJS 语法检查、JSON 配置解析、`fetch-dd.mjs` 实跑、Edge 无头浏览器打开 `dist/index.html`（5 行 30 槽位、四态配色、充能分层、时钟推进、分级日志、profile 控件、简称显示）、截图无错位无报错、数据源状态显示正确、运行期零联网。

**需 Windows 实机（B 组 4 项）**：全局 `Alt+` 热键在无边框游戏窗口之上生效、鼠标穿透与三态机、多显示器 DPI 缩放定位、exe 免安装启动与管理员权限下的 UIPI 行为。

> 交付后修复（2026-12-04 18:30）：浏览器回退通道的热键映射缺陷已修正，`dist/app.js` 与迁移包均已更新，详见 README 第九章。已打开的页面请刷新后再试 `Alt+1~5`。

---

## 八、归档回写

已把阶段 7 ~ 12 的实施记录作为**第七章**追加到在线正本《设计全过程归档》（20 个内容块，直接编辑、即时生效）：

`https://www.workbuddy.cn/space/d/mfvEwKkjAhZYgWbCJ2060O`

章节内容：各阶段决策与落地、实现状态更新、构建结果如实记录、验证结果与后续待办、副本说明。**阶段 13 已把第七章与阶段 13 记录同步到英文名副本 `DESIGN-PROCESS`（`https://www.workbuddy.cn/space/d/aGzrscbTdDbbenDCgzWTTY`），两份在线文档恢复逐字一致**，不再有「哪份是最新」的歧义；迁移包内的 `PROGRESS.md` 是同一进展的离线副本。

---

## 九、快速开始

1. 解压 `LOL-CD-Tracker-迁移包.zip`；
2. **只想先看效果**：双击 `dist/index.html`（或 `hud-preview.html`），浏览器里用 `Alt+数字` 选目标、`Alt+Q/W/E/R/D/F` 标记冷却；
3. **要出 exe（推荐零安装）**：按 `RELEASE.md` 把工程推到 GitHub，CI 自动产出 `lol-cd-tracker.exe` 供下载；或按 `BUILD.md` 装 Rust 1.77+ 与 VS Build Tools 后本地 `npm install && npm run build`；
4. **对局实测**：LoL 设为无边框窗口，按 `quickref.html` 操作，用 `acceptance.html` 逐项勾选验收。

---

## 十、合规红线与已知限制

不读取游戏文件、不注入进程、不读内存 / 网络包、不模拟输入；所有技能使用由玩家手动按键录入，工具等价于「外部秒表 + 电子纸笔」。

技能急速与等级均为估算，插件无法得知对方真实数值；若 LoL 以管理员运行，插件同样需管理员启动，否则 UIPI 会让热键失效。

## 十一、阶段 15 · 退出通道（交付后修复）

原生窗口无边框、跳过任务栏、鼠标穿透，且初版**没有退出动作**，用户实机发现「只能打开、关不掉」。已补 `Alt+X` 退出：`data.js` 加 `exit:'X'`、`app.js` 加 `Bridge.exit()` / `CD.command` 的 `exit` 分支（不受模态框屏蔽）、`main.rs` 加 `exit_app` 命令（`std::process::exit(0)`）、`quickref.html` 补说明，并新增 **`关闭插件.bat`** 作为旧版 exe / 热键失效时的强制关闭兜底。Edge CDP 真实按键验证通过；Rust 侧由 CI 编译验证。

**已下载的旧 exe 不含该热键**，用它时请双击 `关闭插件.bat` 关闭；重新推送后 CI 会产出带 `Alt+X` 的新版 exe。


## 十二、阶段 16 · 极简单英雄模式

默认视图改为**只记 1 个敌方英雄、1 行 6 格、360 × 96 的紧凑条**，热键由 20 个精简为 **8 个**：`Alt+Q/W/E/R/D/F` 标记、`Alt+Z` 撤销、`Alt+X` 退出。原调试台保留为可切回的「完整 5 人版」（按钮：选英雄弹窗里的「切回完整 5 人版」/ 顶栏「切回极简模式」），底层 5 槽结构与旧存档不失效。

局前点「选英雄」→ 1 个英雄 + D/F + 急速 → 保存即进入对局穿透态；下一局 `Alt+X` 退出重开再选一次。窗口尺寸的临时放大由新增 Rust 命令 `set_window_size` 承担（无新依赖、无钩子）。Edge CDP 真实按键验证全通过，Rust 侧由 CI 编译验证。

**已下载的旧 exe 不含本次改动**，需重新推送一次触发 CI 重构建并重新下载；`hud-preview.html` 保留为完整版回归基线，不作为极简版使用。

## 十三、阶段 17 · 「按 Q / R 没变化」修复

用户实机反馈「按 Q 和 R 没有变化，其他正常」。定位为**显示反馈问题**而非热键失效：顶栏绿色「正常」说明 8 键均注册成功；默认英雄阿狸的 Q 官方 CD 恒为 7 秒（重复按数字不变）、R 是 2 层充能（按一下仍显示「就绪」），在 360 × 96 紧凑条里只有极小的 `1/2` 变化，看着像没反应。

已修：`dist/app.js` 给每次标记加 420ms 的 `.flash` 闪烁反馈、充能技能主数字改显 `1/2`、官方 CD 为 0 的技能写 warn 日志并提示手动覆盖、热键只在 hydrate 后注册一次（消除双线程竞态）、注册失败写回 `state.hotkeyFailed` 让「键位」页标红；`dist/style.css` 加 `markflash` 动画；`quickref.html` 新增第六节排查指南。Edge CDP 真实按键 **13 项全 PASS**，4 个 JS/MJS 语法通过，Rust 未改动。

**零下载急救**：`Alt+X` 退出重开 → 点「键位」把「标记 Q / 标记 R」换成别的字母 → 保存即生效；或切回完整 5 人版看「操作日志」是否出现「标记 目标1 Q → 7.0s」来判别热键是否到达。**但要拿到带闪烁反馈的新版，仍需重新推送一次触发 CI 重构建并重新下载 exe。**

---

## 阶段 19 · 存档键位冲突与热键降级态（2026-12-21）

用户报「Alt+Q 没变化、标记 Q 与撤销冲突、Alt+R 显示 66s」。阿狸 R 数据为 `[140,120,100]` + 2 层充能（新版应显示 `1/2`），66s 并非其形态，故所报现象多半来自未运行的旧 exe；排查中另发现 4 处真实缺陷并修复：`cleanHotkeys()` 增加**值撞车检测**并自动把冲突动作改到未占用字母、启动时写「存档键位冲突已自动修复」日志、注册失败即写 `state.hotkeyFailed` 并新增 `clearHotkey()` 修掉**改键成功后顶栏永远红色「已降级」**、`renderSoloHead()` 显示 `已降级(2)` 且悬停列出被占用动作名。`quickref.html` 第六节扩为 4 条。Edge CDP **18 项全 PASS**，未改 Rust。**本次修复尚未进入任何已下载的 exe**，需再推送一次触发 CI 重构建。

---

## 阶段 21 · 演示数据污染与干净开局（2026-12-21）

用户实机报「R 不按显示 1/2 可用、按了显示 66s 倒计时」。CDP 全流程复现坐实 **66s 不是真实 CD**：阶段 7 的 `seedDemo()` 会给默认英雄阿狸预置 Q=18s / R=95s 假计时器并写进存档，极简化后唯一目标正是阿狸，95s 递减成 66s，撤销又能让它复活，与 2 层充能的 `1/2` 交替出现。修复（仅 `dist/app.js`，未改 Rust）：移除自动注入，新增 `cleanSoloStart()` —— 极简模式每次启动清空 `slots[0].timers` / 撤销栈 / `state.last`，`LS.set('slots')` 双写持久化并写「新一局已清空上局残留计时器」日志，hydrate 恢复后再次调用；完整版保留「载入演示阵容」按钮。Edge CDP **16 项全 PASS**（全新存档 + 模拟旧 exe 脏存档）。`quickref.html` 第六节扩为 5 条并给出零下载自救（切回完整 5 人版 → 一键清空 → 切回极简）。**本次修复尚未进入任何已下载的 exe**。

---

## 阶段 22 · 极简条自由拖动（2026-12-21）

用户确认顶栏绿色「正常」、Q/R 正常后要求窗口可自由拖动。定位：Rust `place_window(x,y)`（含 DPI 换算）与前端 `floatPos` 持久化、阶段 9 浮层拖拽能力均已存在，但阶段 16 极简化时把 `#hudHead` 把手与 `#btnFloat` 按钮随 `#topbar` 隐藏，导致极简条无拖动入口。用户决策：局前随时拖 / 局内固定、单独小抓手、位置记住、只改前端并一次推送拿全套。

落地（仅 `dist/app.js`、`dist/index.html`、`dist/style.css`，**未改 Rust**）：`#soloHead` 最左加 `⠿` 抓手，in-game 态变灰且 `pointer-events:none`；`restoreWindowPos()` 从 `floatPos` 恢复记忆位置（没拖过则保持 `tauri.conf.json` 初始位置），启动与 hydrate 后各调用一次；`soloDrag()` 以 `movementX/Y`（screen 差按 `devicePixelRatio` 兜底）累加逻辑坐标，`LS.set('floatPos')` 持久化并 `Bridge.placeWindow()`，事件挂 `window` 不用指针捕获，避免部分宿主吞事件。合规红线不变（无钩子、无注入，仅复用已有窗口定位命令）。Edge CDP 真实鼠标拖动 **16 项全 PASS**：拖到 `(120,165)`、位置持久化、局内锁定、完整版隐藏抓手、reload 恢复、Q/R 回归；`RESULT ALL_OK`。`quickref.html` 副标题与第二节补拖动说明。

**用户侧**：`dist/` 构建时嵌入 exe，需再推送一次触发 CI 重构建并下载；本次推送可把阶段 19（冲突自动修复 / 顶栏自动变绿）、阶段 21（干净开局）、阶段 22（拖动）一次带全。

---

## 阶段 23 · 拖动改为系统级（2026-12-21）

用户实机报「拖不动」。云端核对：远程 `main` 已到 `8af2ef1`、构建 `#3` 成功、产物 1,609,145 字节 → 确为含阶段 22 的新 exe，是实现缺陷而非版本问题。

根因：阶段 22 的 `soloDrag()` 用「前端 `pointermove` 累加 → 每次异步 `invoke place_window`」移动窗口，IPC 滞后使窗口跟不上鼠标，且无指针捕获，鼠标很快跑出 360×96 小窗口令 `pointermove` 事件流中断；浏览器回退通道是模拟移动，阶段 22 的 CDP 回归从未覆盖原生链路，故未暴露。

落地（仅 `dist/app.js`、`dist/style.css`，**未改 Rust**）：`pointerdown` 优先取 `window.__TAURI__.window.appWindow` 调内置 `startDragging()`，由 Windows 接管整段拖动（Tauri 1.6 `window-all` + allowlist `window.all=true` 已开）；松手后 `outerPosition()` 读物理坐标、按 `scaleFactor()` 换算逻辑坐标，`LS.set` + `Bridge.persist` 双写 `floatPos`，与 `place_window` 的 DPI 换算对称；`__TAURI__.window` 不可用时保留 `pointermove` 回退，失败写 warn 日志；抓手由 14×20/13px 放大为 18×22/15px 并加淡色底框与 hover 高亮；启动写「拖动通道」诊断日志。合规红线不变（无钩子、无注入，仅 Tauri 内置窗口 API）。Edge CDP 真实鼠标 **20 项全 PASS**（回退通道、mock 原生分支换算 `(240,330)/2 → (120,165)`、局内锁定、`Alt+Q → 7s` / `Alt+R → 1/2`），`RESULT ALL_OK`。`quickref.html` 第二节补系统级拖动与「拖不动」判别。

**用户侧**：`dist/` 构建时嵌入 exe，需再推送一次触发 CI 重构建并下载；本次推送可把阶段 19 / 21 / 22 / 23 一次带全。
