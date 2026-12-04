# 构建说明 · 阶段 12

> 本文件是阶段 12「直接尝试完整构建」决策的如实结果记录。结论：**本机未产出 exe**。

---

## 一、结论

按阶段 12 的四项决策，未做「先探测再决定」，而是直接执行了完整构建。结果：

- `npm install` 成功；
- `npm run build`（`tauri build`）在收集 cargo 元数据阶段即失败退出，退出码 1；
- `src-tauri/target/**/*.exe` 数量为 **0**，无 `target/` 目录生成。

失败信息（原文）：

```
Error failed to get cargo metadata: program not found
```

这不是代码错误、也不是网络抖动，而是**本机缺少 Rust 工具链与 MSVC 链接器**造成的硬性阻断。前端与数据层全部就绪，装齐工具链后即可构建。**阶段 13 新增了免本机工具链的 CI 路径，见第七节。**

---

## 二、实测环境

| 依赖 | 实测 | 判定 |
| --- | --- | --- |
| Node.js | v22.23.4 | 满足（要求 18+） |
| npm | 10.9.9 | 满足 |
| pnpm | NOT FOUND | 改用 npm，脚本等价 |
| cargo | NOT FOUND | **Tauri 编译必需，硬阻断** |
| rustc | NOT FOUND | 同上 |
| VS Build Tools（MSVC linker） | 未安装 | Windows 链接阶段必需 |
| WebView2 Runtime | 已安装（x86 路径存在） | 运行期依赖满足 |
| node_modules | 本次 install 后生成（3 个包） | `@tauri-apps/cli` 已就位 |

`tauri.conf.json` 中 `beforeBuildCommand`（`node scripts/fetch-dd.mjs`）**没有执行到**——Tauri CLI 在 `cargo metadata` 阶段就退出了，因此本次构建连数据拉取都没触发。

---

## 三、实跑命令与日志

```bash
cd lol-cd-tracker
npm install --no-audit --no-fund     # INSTALL_EXIT=0
npm run build                        # BUILD_EXIT=1
```

完整输出留档于 `build-attempt.log`。关键片段：

```
=== 环境 ===
v22.23.4
10.9.9
pnpm: NOT_FOUND
cargo: NOT_FOUND
rustc: NOT_FOUND

=== npm install ===
added 3 packages in 9s
INSTALL_EXIT=0

=== npm run build ===
> lol-cd-tracker@0.1.0 build
> tauri build

       Error failed to get cargo metadata: program not found
BUILD_EXIT=1

=== 产物检查 ===
(exe count: 0)
```

**关于另一次后台构建的「exit code 0」通知**：阶段 12 早期曾启动一次后台完整构建，其命令用 `npm run build 2>&1 | tail -100` 收集输出，管道退出码取的是 `tail` 而非 `tauri build`，因此任务回报 `completed with exit code 0` 并不代表构建成功。已按文件系统复核：无 `src-tauri/target/` 目录、无任何 `.exe` / `.msi` 产物，与本节 `BUILD_EXIT=1` 一致，结论不变。

---

## 四、在 Windows 实机补完构建

1. 安装 Rust：访问 `https://rustup.rs`，装默认稳定版（需 ≥ 1.77）；装完重开终端确认 `cargo --version`。
2. 安装 Visual Studio Build Tools，勾选「使用 C++ 的桌面开发」（MSVC 编译器 + Windows SDK）。
3. WebView2 Runtime 本机已具备；若目标机器没有，装 Evergreen Runtime。
4. 运行前提不变：LoL 设为**无边框窗口**；若游戏以管理员权限运行，插件同样需管理员启动，否则 UIPI 会让热键失效。

```bash
cd lol-cd-tracker
npm install
npm run build        # 自动先跑 fetch-dd，再 tauri build
```

预期产物：

- `src-tauri/target/release/lol-cd-tracker.exe` —— 免安装主程序；
- `src-tauri/target/release/bundle/` —— 安装包（若启用 bundle）。

`scripts/fetch-dd.mjs` 若拉取失败会保留已有 `dist/dd-data.js` 快照并写出空占位，**不阻断构建**。

---

## 五、未构建期间的可运行替代

- `dist/index.html`：普通 `<script>` 顺序加载，可直接双击在浏览器运行（浏览器回退通道）；
- `hud-preview.html`：单文件自包含回归基线；
- `quickref.html` / `architecture.html` / `acceptance.html`：交付页面，均可直接双击打开。

上述页面覆盖 M2 / M4 / M5 的全部前端逻辑，但**无法验证**以下 4 项，必须在 Windows 实机完成（见 `acceptance.html` 的 B 组）：

1. 全局 `Alt+` 热键在游戏无边框窗口之上生效；
2. 鼠标穿透与三态机切换；
3. 多显示器 / 不同 DPI 缩放下的窗口定位；
4. exe 免安装启动与管理员权限下的 UIPI 行为。

---

## 六、合规红线（不变）

不读取游戏文件、不注入进程、不读内存 / 网络包、不模拟输入。所有技能使用均由玩家手动按键录入，工具等价于「外部秒表 + 电子纸笔」。

---

## 七、阶段 13 补记 · CI 云构建（免本地工具链）

上述第一 ~ 六节记录的是**本机**构建结论，仍然成立。阶段 13 另开一条路径：把编译搬到 GitHub Actions 的 `windows-latest` runner（预装 Rust、VS Build Tools、Node、WebView2 Runtime），**本机无需安装任何工具链**。

- 配置文件：`.github/workflows/build.yml`、`RELEASE.md`、`.gitignore`；
- 触发：`workflow_dispatch` 手动运行，或 push 到 `main` / `master`（对 `.md` 设 `paths-ignore`）；
- 构建命令：`npx tauri build --bundles none`。实测本机 `tauri-cli 1.6.3` 的 `build --help` **没有** `--no-bundle`，只有 `-b, --bundles`，且明确写着 `If 'none' is specified, the bundler will be skipped`；`none` 可跳过整个 bundler，避开 `bundle.targets: "all"` 带来的 WiX / NSIS 依赖，只产出 `src-tauri/target/release/lol-cd-tracker.exe`；
- 产物：`actions/upload-artifact@v4` 上传 `lol-cd-tracker-exe`（保留 90 天），`if-no-files-found: error` 保证无 exe 时不会静默通过；
- 兜底：若 CLI 版本差异导致 `--bundles none` 不被接受，可改 `cargo build --release --manifest-path src-tauri/Cargo.toml`，产物同名同目录。

完整操作步骤与失败排查见 `RELEASE.md`。CI 与本机两条路径产出的是同一个二进制，区别只在于工具链装在哪里。**截至阶段 13 收尾，exe 仍未实际产出**——CI 配置已就绪，但需你把工程推到 GitHub 触发首次构建。
