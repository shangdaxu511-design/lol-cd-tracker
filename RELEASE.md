# 发行说明 · 用 CI 拿到免安装 exe

> 阶段 13 交付。目标：**不用在本机装 Rust / VS Build Tools**，也能产出 `lol-cd-tracker.exe`。

---

## 一、为什么需要它

阶段 12 在本机直接实跑完整构建，`npm install` 成功，但 `tauri build` 在 `failed to get cargo metadata: program not found` 处退出，exe 产出数为 0（详见 `BUILD.md`）。原因是本机缺 cargo / rustc 与 MSVC linker，属工具链硬阻断，不是代码错误。

GitHub Actions 的 `windows-latest` runner 预装 Rust、Visual Studio Build Tools、Node 与 WebView2 Runtime。**把构建搬到云端即可绕过本机门槛**，你本机什么都不用装。

工程侧前置条件已核对齐备：`src-tauri/icons/icon.ico` / `icon.png`、`tauri.conf.json` 的 `beforeBuildCommand`、`package-lock.json`、`dist/dd-data.js` 预置数据均已就位。

---

## 二、三步拿到 exe

### 1. 新建仓库并推送

在 GitHub 建一个空仓库（建议名 `lol-cd-tracker`），**不要**勾选初始化 README。然后：

```bash
cd lol-cd-tracker
git init
git add .
git commit -m "initial: LOL CD Tracker"
git branch -M main
git remote add origin https://github.com/<你的用户名>/lol-cd-tracker.git
git push -u origin main
```

> 必须包含隐藏目录 `.github/workflows/build.yml`（`git add .` 会带上）。`.gitignore` 已排除 `node_modules/`、`src-tauri/target/`、`*.zip` 与本机构建日志，仓库体积很小。

### 2. 等构建完成

push 到 `main` / `master` 会自动触发；也可到仓库 **Actions → Build Windows EXE → Run workflow** 手动触发（仅改文档时用它，因为工作流对 `.md` 设了 `paths-ignore`）。

首次编译约 **8~15 分钟**（Tauri 全量依赖），之后 `Swatinem/rust-cache` 会显著加速。

### 3. 下载产物

构建成功后，在该次 run 页面底部下载 artifact **`lol-cd-tracker-exe`**（zip），解压即得到单个 `lol-cd-tracker.exe`。artifact 默认保留 **90 天**。

---

## 三、工作流做了什么

| 步骤 | 作用 |
| --- | --- |
| `actions/checkout@v4` | 取源码（含 `dist/` 与 `.github/`） |
| `actions/setup-node@v4` + `cache: npm` | Node 20，依赖已有 `package-lock.json` 做缓存 |
| `dtolnay/rust-toolchain@stable` | 显式装稳定版 Rust（runner 自带 rustup，显式声明更稳） |
| `Swatinem/rust-cache@v2` | 缓存 `src-tauri` 编译产物 |
| `npm install` | 装 `@tauri-apps/cli` |
| **`npx tauri build --bundles none`** | 关键点，见下 |
| `actions/upload-artifact@v4` | 上传 `src-tauri/target/release/*.exe` |

**为什么是 `--bundles none` 而不是 `--no-bundle`**：本机 `npx tauri --version` 为 `tauri-cli 1.6.3`，实测其 `build --help` **没有** `--no-bundle`，只有 `-b, --bundles [<BUNDLES>...]`，并明确写着 `If 'none' is specified, the bundler will be skipped`。而 `tauri.conf.json` 当前是 `bundle.targets: "all"`，直接构建会连带尝试 WiX / NSIS 安装包，是 CI 上最常见的无谓失败点。`--bundles none` 跳过整个 bundler，**只产出免安装 exe**。

`beforeBuildCommand`（`node scripts/fetch-dd.mjs`）仍会自动执行，CI 有外网可正常拉取 Data Dragon；即便拉取失败，脚本也会保留仓库内已有的 `dist/dd-data.js` 快照，不阻断构建。

---

## 四、产物与运行前提

- 单个 `lol-cd-tracker.exe`，**免安装**、无需 .NET；目标机器需 WebView2 Runtime（Win10/11 一般自带，否则装 Evergreen Runtime）。
- 放到任意目录双击即可；首次启动会在 `%APPDATA%/lol-cd/` 写配置、数据表与日志。
- 游戏必须设为**无边框窗口**才能叠加 HUD；若 LoL 以管理员权限运行，插件也要管理员启动，否则 UIPI 会让全局热键失效。
- 拿到 exe 后请按 `quickref.html` 操作，并在 `acceptance.html` 完成 B 组 4 项实机验收（每项已附操作步骤、预期结果与实测记录框）。

---

## 五、失败排查

| 现象 | 处理 |
| --- | --- |
| `fetch-dd` 拉不到 Data Dragon | 脚本保留仓库内 `dist/dd-data.js` 快照，不阻断构建；可事后手动 `npm run fetch-dd` 更新 |
| `--bundles none` 被 CLI 拒绝（版本差异） | 改用纯 Cargo 路径：`cargo build --release --manifest-path src-tauri/Cargo.toml`，产物同为 `src-tauri/target/release/lol-cd-tracker.exe`（`dist/` 资源由 `tauri-build` 在 `build.rs` 中嵌入） |
| cargo 报 MSVC / linker 缺失 | 确认 `runs-on: windows-latest`，该镜像自带 VS Build Tools |
| 想要安装包 | 把 `--bundles none` 改成 `--bundles msi`（或调整 `bundle.targets` 后打 `nsis`），需相应打包工具链 |
| Artifact 里没有 exe | 检查 `Show artifact info` 步骤日志；`Upload exe` 设了 `if-no-files-found: error`，会直接报错而非静默通过 |

---

## 六、与本地构建的关系

`BUILD.md` 第四节的**本机路径依然有效**——装 Rust ≥1.77 + VS Build Tools 后 `npm install && npm run build` 同样能出 exe。CI 只是给「不想装工具链」的场景多一条路，两条路产出的是同一个二进制。
