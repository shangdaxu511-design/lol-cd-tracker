# 新手推送指南：把工程传到 GitHub

> 好消息：电脑上需要敲的命令，我已经全部帮你做完了。这个工程现在是一个「本地仓库」，代码已经打包好、随时可以上传。
>
> 你只需要做 **3 件事**，全部是在网页上点鼠标 + 复制粘贴，不需要懂任何命令。
> 电脑里需要的工具脚本会自己找到，**你不用额外安装任何软件**。

---

## 开始前

如果你还没有 GitHub 账号：打开 <https://github.com>，点 **Sign up** 免费注册一个，记下你的**用户名**（后面要用）。

---

## 第 1 步：在 GitHub 上建一个空仓库

「仓库」可以理解成网上的一个文件夹，用来存这个工程。

1. 登录 GitHub，点页面右上角的 **「+」** → **New repository**。
2. **Repository name** 填：`lol-cd-tracker`
3. 下面选 **Private**（只有你能看）或 **Public**（公开）都可以。
4. ⚠️ **最关键的一点**：往下看「Initialize this repository with」那一块，
   **「Add a README file」「Add .gitignore」「Choose a license」三个都不要勾**，
   保持全部空着。
5. 拉到最底下，点绿色的 **Create repository** 按钮。

> 为什么不能勾？因为我要传的是已经准备好的完整工程，如果 GitHub 先往里放了一个文件，两边就会「撞车」导致上传失败。空仓库最省事。

---

## 第 2 步：复制仓库网址

建好后会跳到一个页面，中间有一块灰底文字，标题类似
**「…or push an existing repository from the command line」**。

里面有一串这样的网址：

```
https://github.com/你的用户名/lol-cd-tracker.git
```

**只要这一串网址**，把它复制下来（用鼠标选中，Ctrl+C）。

---

## 第 3 步：做一把「临时钥匙」

GitHub 出于安全，**不允许用你登录时的密码来传代码**，要专门生成一串字符当密码用。这串字符叫 token（令牌），只显示一次。

1. 点右上角**头像** → **Settings**
2. 左边菜单**拉到最底下** → **Developer settings**
3. 左边 → **Personal access tokens** → **Tokens (classic)**
4. 点 **Generate new token** → 再点 **Generate new token (classic)**
5. 填三个地方：
   - **Note**：随便写，比如 `lol-cd`
   - **Expiration**（有效期）：选 `90 days`
   - **Select scopes**：**把 `repo` 这一项勾上**（勾它下面会自动全选，不用管）
6. 拉到最底下，点绿色 **Generate token**
7. 页面上出现一串 **`ghp_` 开头**的长字符 → **马上复制并粘贴到记事本里存好**。
   ⚠️ 这个页面一关，以后就再也看不到这串字符了。

---

## 第 4 步：双击推送

1. 打开工程文件夹，找到 **`一键推送.bat`**，**双击**它。
   （开头显示一行 `Git: C:\...\git.exe` 是正常的，意思是脚本已经找到需要的工具）
2. **网址我已经帮你填好了**，窗口会显示 `Already configured: https://github.com/...`，
   这时**直接按一下回车**就行；想换成别的仓库，再粘贴新网址。
   （窗口里右键即可粘贴，或者用 Ctrl+V。只有把迁移包解压到**另一台电脑**时，这一步才需要粘贴网址）
3. 接着程序开始连接 GitHub，会出现下面两种情况的**其中一种**：
   - **弹出一个登录窗口**：用户名填你的 GitHub 用户名，密码粘贴第 3 步的 `ghp_` 那串；
   - **在黑色窗口里直接问**：`Username for 'https://github.com':` 填用户名，
     `Password for ...:` 粘贴 `ghp_` 那串。

   ⚠️ 粘贴密码时**屏幕上不会显示任何字符**，这是正常的防偷看设计，直接按回车就行。
   ⚠️ 这里要填的是 `ghp_` 那串令牌，**不是**你登录 GitHub 的密码。
4. 看到绿色的 `[OK] Push succeeded!` 就大功告成，窗口可以按任意键关掉。

> 推送过程中 Git 可能打印几行**红色的进度文字**，那是它在报告进度，不是出错。
> 只要最后出现绿色的 `[OK] Push succeeded!` 就是成功，中间的红字不用管。

---

## 第 5 步：等 exe 自己做好

上传完成后，GitHub 那边的机器会自动帮你编译 Windows 程序，你什么都不用装。

1. 回到 GitHub 仓库页面，点上面的 **Actions** 标签
2. 会看到一条叫 **Build Windows EXE** 的任务在转圈 → 等它变绿，首次约 **8~15 分钟**
3. 回到工程文件夹，**双击 `打开下载页.bat`**。它会自动找到「最新一次」构建，用你自己的浏览器直接打开 **`lol-cd-tracker-exe`** 的下载链接（不用再翻页找 Artifacts）
4. 下载到的是一个 zip，解压出来就是单个 **`lol-cd-tracker.exe`**，双击即可用

> ⚠️ 下载这一步**必须先在浏览器里登录 GitHub**。没登录时点产物会被 GitHub 拒绝（匿名访问返回 401 / 404），看起来就像「点不动 / 下载不了」。用平时那个浏览器登录 <https://github.com> 后再双击一次 `打开下载页.bat` 即可。WorkBuddy 里的预览面板没有登录状态，**不能**用来下载。

> 如果 Actions 里空空的没有任务：去 Actions 页点左边 **Build Windows EXE** → 右边 **Run workflow** 手动启动一次即可。

---

## 出问题了怎么办

| 看到的现象 | 原因与处理 |
| --- | --- |
| 红色字里有 `rejected` / `fetch first` | 第 1 步不小心勾了 README。把仓库删掉，重新建一个**全空**的仓库，再做一遍 |
| 红色字里有 `No such remote: 'origin'` | 旧版脚本的一个小毛病，**已经修好**。重新双击 `一键推送.bat` 一次即可 |
| 提示用户名或密码不对 | 密码要贴 `ghp_` 令牌，不是登录密码；重新双击 `一键推送.bat` 再试一次 |
| 提示网址不像 GitHub 地址 | 只复制 `https://github.com/...` 这一串，别把整行命令一起复制进来（不过整行粘进去脚本也能认出来） |
| 提示 `Git was not found` | 说明这台电脑没装 Git。去 <https://git-scm.com/download/win> 下载安装，一路点下一步用默认选项，装完重新双击脚本 |
| 令牌弄丢了 | 回到第 3 步重新生成一把新的，旧的不管它 |
| Actions 任务变红失败 | 把页面上的红色报错文字发给我，我来看 |
| 点 `lol-cd-tracker-exe` 没反应 / 显示 404 | 浏览器没登录 GitHub。先登录 <https://github.com>，再双击 `打开下载页.bat`；不要用 WorkBuddy 预览面板下载 |
| 下载的还是旧 exe、没有新改动 | 说明代码没推上去，云端没有新构建。双击 `一键推送.bat`，看到 `[OK] Push succeeded!` 后等构建变绿再下载 |

---

## 两个小提醒

- **提交署名**：本地提交我先用了一个临时名字（`LOL CD Tracker`），这完全不影响上传和编译。想把署名换成你自己的名字和邮箱，告诉我一声，一条命令就能改。
- **哪些文件不会上传**：`node_modules/`、`LOL-CD-Tracker-迁移包.zip`、`build-attempt.log` 被有意排除（体积大或属于本地产物），CI 会自动重新准备，不影响构建。
