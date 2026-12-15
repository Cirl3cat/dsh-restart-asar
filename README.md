# dsh-restart-asar

[![ci](https://github.com/Cirl3cat/dsh-restart-asar/actions/workflows/ci.yml/badge.svg)](https://github.com/Cirl3cat/dsh-restart-asar/actions/workflows/ci.yml)
![platform](https://img.shields.io/badge/platform-Windows-0078d4)
![dsh](https://img.shields.io/badge/DSH-%E2%89%A50.2.2--rc.5-4e6ef2)
![license](https://img.shields.io/badge/license-MIT-green)

## 截图

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/app-menu.png" width="380" alt="应用菜单"><br><sub>应用菜单 — 重启 / 重启（管理员）/ 退出</sub></td>
    <td align="center"><img src="docs/screenshots/tray-menu.png" width="380" alt="托盘菜单"><br><sub>托盘菜单 — 打开 / 重启 / 重启（管理员）/ 退出</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/restart-confirm.png" width="380" alt="重启确认"><br><sub>重启确认 — 沿用 shell 自己的退出确认</sub></td>
    <td align="center"><img src="docs/screenshots/admin-badge.png" width="380" alt="Admin 徽章"><br><sub>Admin 徽章 — 13px 斜体，继承 shell 字体</sub></td>
  </tr>
  <tr>
    <td align="center" colspan="2"><img src="docs/screenshots/uac-notice.png" width="380" alt="UAC 关闭时的提示"><br><sub>UAC 关闭时点「重启」— 说明无法以标准用户启动，不重启、也不再弹 UAC</sub></td>
  </tr>
</table>

给 **DeepSeek Harness 桌面端** 增加两个可跨权限重启的入口，并在管理员模式下显示一枚 `Admin` 徽章：

* **重启（普通权限）**：`重启`。无论当前以什么权限运行，新进程都以标准用户（Medium）启动。
* **重启（管理员）**：`重启（管理员）`。无论当前以什么权限运行，新进程都以管理员（High）启动；非管理员时需要 UAC 同意。
* **Admin 徽章**：应用以管理员运行时，侧栏 logo 右侧出现小字 `Admin`；普通权限下不显示。
* 两者都等价于**完全退出后冷启动**：先走官方退出流程（Host 正常关闭、托盘图标正常移除），再由独立的启动器拉起新进程，不是热重载。
* 菜单文案跟随应用语言；`（管理员）` 后缀在 8 种内置语言里本地化。

```
应用
├─ 关于 DeepSeek Harness
├─ ─────────────
├─ 检查更新…
├─ 管理 dsh 命令…
├─ ─────────────
├─ 开发者工具        Ctrl+Shift+I
├─ ─────────────
├─ 重启              ← 强制普通权限
├─ 重启（管理员）     ← 强制管理员权限
└─ 退出
```

```
托盘的 DeepSeek Harness 菜单
├─ 打开 DeepSeek Harness
├─ ─────────────
├─ 重启 DeepSeek Harness
├─ ─────────────
├─ 重启 DeepSeek Harness（管理员）
├─ ─────────────
└─ 退出 DeepSeek Harness
```

## 权限语义

| 当前运行权限 | 点「重启」 | 点「重启（管理员）」 |
|---|---|---|
| 管理员（High） | 计划任务代启 → 普通权限 | 直接冷启动，保持管理员 |
| 普通用户（Medium） | 直接冷启动，保持普通 | 弹 UAC → 同意后管理员；拒绝则不动 |
| 管理员 + 已关闭 UAC | 弹窗说明无法降权，不重启 | 保持管理员重启 |
| 有两个以上 DSH 实例 | 不支持（单实例锁决定） | 同左 |

说明：

* **降权没有系统 API**：提升后的进程无法把自己的子进程降回 Medium；「把脚本交给 `explorer.exe` 代开」这条常见技巧在**提权态**下实测根本不执行（0.3.5 试过，既不降权也不报错）。0.3.7 仍用**一次性计划任务**：主进程通过 Task Scheduler COM 注册一个「交互式令牌 + 最低权限」的任务，动作是 `powershell.exe -NoProfile -WindowStyle Hidden -EncodedCommand <内联脚本>`，`Run` 之后立刻删除任务；任务以当前用户的普通令牌运行，内联脚本等旧进程退出后**通过 `explorer.exe` 启动 DSH**。不能在任务里直接 `Start-Process`：DSH 会附着到助手的控制台，助手退出后窗口被顶住，关掉它 DSH 一起退出（0.3.6 的问题）。**不落盘任何助手文件、不依赖 Windows Script Host**；代价是降权时任务宿主的控制台窗口仍可能闪一下（0.3.5 及更早用 `wscript.exe` 跑 VBS，完全不闪）。
* **升权**走 `Start-Process -Verb RunAs`（UAC 无法绕过），被提升的是一个隐藏的 PowerShell（`-EncodedCommand` 内联脚本，不落盘），它等旧进程退出后再启动 DSH。UAC 被拒绝时不会重启。
* 两个启动器都必须等旧进程退出，因为桌面端持有单实例锁：旧进程还在时新进程只会聚焦旧窗口然后自己退出。两个方向都在**按下按钮时**用 `process.execPath` 取真实可执行文件，所以装在自定义目录、或安装文件夹没按 exe 命名也能正常重启。
* 关闭 UAC 时，管理员账户下所有进程都是 High，**不存在** Medium 令牌，所以「重启」只能提示而无法降权。提示框使用与 DSH 相同风格的原生对话框，文案按应用语言本地化。
* 计划任务被组策略拒绝时，「重启」会弹窗说明并**保持当前进程**，不会按当前权限悄悄重启（0.3.4 及更早版本会这样，表现就是重启后 `Admin` 徽章还在）。

## Admin 徽章

应用以管理员运行时：

* 位置：侧栏 `deepseek HARNESS` wordmark 右侧（跟随 logo 行的流式布局，拖动左栏宽度时正常）。
* 样式：**13px 斜体**、继承主题字体、`--dsw-alias-label-secondary` 次要文字色 —— 深色、浅色和各种皮肤下都由主题 token 决定。
* 折叠成 56px 竖栏时随 wordmark 一起隐藏；点击徽章不会触发 logo 的「新会话」快捷方式。
* 悬停会显示 `DeepSeek Harness is running as administrator` 提示（徽章在 shell 的 `aria-hidden` 品牌块里，屏幕阅读器读不到，这是给鼠标用户看的）。
* 非管理员运行时不显示，也不做任何注入。

实现方式：主进程在窗口 `did-finish-load` 后检查自身是否提权，是则 `insertCSS` + `executeJavaScript` 把徽章节点插进 logo 行；侧栏重渲染（折叠/展开、语言切换）由挂在侧栏上的 `MutationObserver` 触发重挂载，另有 5 秒兜底检查处理整个侧栏被替换的情况。该注入只对 Windows 桌面端生效，浏览器里的 `dsh web` 没有进程提权概念。

## 截图说明

开头那五张截图取自受支持的 Windows 桌面端（中文界面、150% 缩放）：应用菜单与托盘菜单由 Electron 渲染，重启确认框和 UAC 提示是系统原生对话框，`Admin` 徽章是注入到侧栏 logo 行的 DOM 节点。

## 为什么需要改 `app.asar`

DSH 插件运行在 Host 子进程（Cordis），而「应用」菜单、系统托盘、窗口注入都属于 **Electron 主进程**；官方没有暴露菜单 / 托盘 / Electron 的扩展点。所以本插件在 Host 启动后，对桌面端 `resources/app.asar` 里的 `/lib/main.js` 打一个**最小、等长、可回滚**的补丁：

1. `applicationItems()` 里，在 `...hideCommands` 之后、`role: "quit"` 之前插入「重启」和「重启（管理员）」两项；
2. `DesktopTray` 的托盘模板里，按「打开 / 重启 / 重启（管理员） / 退出」重排，条目之间保留官方分隔线；
3. `new DesktopTray({...})` 多传 `restart` / `restartAdmin` 两个回调；
4. 在 `main()` 里注入权限判断、跨权限重启、UAC 关闭提示，以及 `Admin` 徽章注入；
5. 在模块作用域注入一个 `adminSuffix()`，从 `messages.json` 读取各语言的「管理员」后缀。

补丁的几个硬约束：

* **等长改写**：`main.js` 的字节数完全不变（多出来的字节从 `//#region` / `//#endregion` 纯注释行里删掉，尾部空格补齐），asar 目录里其它文件的 `offset` 全部保持有效；
* **同步完整性摘要**：同时刷新 asar 目录里 `lib/main.js` 的 SHA-256（等长 hex），即使某个构建打开了 `EnableEmbeddedAsarIntegrityValidation` 也不会失配；`status` 会回报 `integrity: ok|mismatch|missing`；
* **写前备份 + 语法预检**：先把原始 `main.js` 存到 `~/.dsh/dsh-restart-asar/backups/<sha256>.js`（按原文件摘要一个文件，多份原版互不覆盖，只保留最近 5 份；旧版单文件 `main.original.js` 仍会读取），生成的新内容先跑一次 `node --check`，再写盘；
* **串行写入**：apply/restore 先取 `~/.dsh/dsh-restart-asar/patcher.lock`（带 PID，10 分钟无人认领即接管），写完 `fsync` 并回读校验摘要——两个 DSH 实例同时启动也不会交错写坏同一个 asar；
* **幂等 + 失败即放弃**：已经是补丁状态只做只读检查；结构对不上（换了 DSH 版本或已被别的壳补丁改过）就一个字节都不写，只记日志。

> 0.1.x 写入的标记是 `dsh-restart: shell patch`，0.2.x 是 `dsh-restart-asar: shell patch`，两者都会被识别为「旧补丁」并可 `restore`；`rev1`–`rev9` 的补丁都会在下次启动时从它保存的原版自动升级到当前标记 `rev10`（原版丢失时才需要重装桌面端）。

## 安装

桌面端 profile 由 Electron 独占管理，`dsh plugin --profile desktop ...` 会被拒绝，请用插件管理器：

1. 设置 → 插件 → 添加插件，输入 `github:Cirl3cat/dsh-restart-asar`（或把仓库 clone 下来，用「从本地目录安装」指向含 `package.json` 的那一层）；
2. **完全退出并重新打开** DeepSeek Harness。第一次启动会打补丁，第二次启动菜单才会出现（主进程代码只在启动时读取）。

```bash
git clone https://github.com/Cirl3cat/dsh-restart-asar.git
```

> 补丁在 Host 启动后约 2 秒执行；本次启动看到的仍是旧菜单，下一次启动生效。
>
> 插件页里输入裸名 `dsh-restart` 装到的是别人的同名包（npm 上被 `anweat` 占用），不是本项目。

## 如何知道有新版本

本插件通过 GitHub（clone / `github:` 源）分发，插件管理器不会提示更新。升级时：

```bash
git pull        # 或在插件页重新安装
```

然后完全退出并重开 DSH。想知道自己装的是哪一版，看 `package.json` 的 `version`，或对比 [Releases](https://github.com/Cirl3cat/dsh-restart-asar/releases) 页的最新 tag。

## 版本历史

正式版本与内部开发快照的划分、以及 0.3.1–0.3.5 的归档说明见 [docs/version-history.md](docs/version-history.md)。0.3.1–0.3.5 只保留 `snapshot/` 或 `archive/` tag，不再挂 GitHub Release。

## 桌面端升级之后

升级会把 `resources/app.asar` 整个换掉，补丁随之消失。插件**每次启动都会检查**：发现 `main.js` 是干净的官方结构就自动重打一次，所以升级后同样是「第一次启动重打、第二次启动显示菜单」；如果新版本结构变了，插件跳过并写日志，不会把客户端改坏。

## 手动命令

不需要装插件也能用，任何 Node.js ≥ 20：

```bash
node lib/patcher.mjs status                              # 只读检查
node lib/patcher.mjs apply --dry-run                     # 只验证能否安全打补丁
node lib/patcher.mjs apply                               # 需要时打补丁（幂等、会写本地化文案）
node lib/patcher.mjs restore                             # 写回安装前的原始 main.js
node lib/patcher.mjs restore --original <原始 main.js>   # 用指定的原版文件还原
node lib/patcher.mjs clean                               # 删掉插件写的文案与缓存（保留原版备份）
node lib/patcher.mjs clean --backups                     # 连保存的原版一起删（之后 restore 不再可用）
```

加 `--json` 输出机器可读结果，加 `--asar <path>` 指定别的 `app.asar`。`status` 里的 `restorable` 表示「已保存的原版与当前壳的字节数对得上」，为 `false` 时 `restore` 会拒绝写入并说明原因。

各命令可能返回的 `status`：

| status | 命令 | 含义 |
|---|---|---|
| `patched` | status / apply | 当前壳带的就是本版本补丁 |
| `patched-v1` … `patched-v9` | status | 旧版本补丁（0.2.x / 0.3.0 / 0.3.1 / 0.3.2 / 0.3.3 / 0.3.4 / 0.3.5 / 0.3.6 / 0.3.7 开发版），下次启动自动升级 |
| `clean` | status / restore | 官方原版结构，没有补丁 |
| `already` | apply | 已经是最新补丁，什么都没写 |
| `dry-run` | apply `--dry-run` | 结构可以打补丁，但没有写盘 |
| `restored` | restore | 已写回保存的原版 |
| `cleaned` | clean | 已删除插件写的文案与缓存（`removed` 列出删了哪些） |
| `missing` | status / apply / restore | 找不到 `app.asar`（不是打包的 Windows 桌面端） |
| `unsupported` | 全部 | 壳结构对不上（换了 DSH 版本或别的补丁），一个字节都不会写 |
| `write-failed` | apply / restore | 写盘失败；`EACCES`/`EPERM` 会提示用管理员身份启动一次 |
| `verify-failed` | apply / restore | 写完回读校验失败，已回滚 |
| `locked` | apply / restore | 另一个进程正持有 `patcher.lock` |
| `original-missing` / `size-mismatch` / `no-backup` | restore | 没有可用的原版，见「卸载」 |


默认路径按以下顺序解析：`--asar` → `DSH_DESKTOP_APP_ASAR` → `DSH_NODE_EXECUTABLE` 同级的 `resources/app.asar` → 本进程可执行文件同级的 `resources/app.asar` → `%LOCALAPPDATA%\Programs\DeepSeek Harness\resources\app.asar` → `%ProgramFiles%\DeepSeek Harness\resources\app.asar`。

每次运行的状态在 `~/.dsh/dsh-restart-asar/status.json`，日志在 `~/.dsh/dsh-restart-asar/dsh-restart-asar.log`，备份与锁在 `~/.dsh/dsh-restart-asar/backups/` 和 `patcher.lock`。同一个目录还有：

| 文件 | 用途 |
|---|---|
| `messages.json` | 补丁用到的 8 语言文案（「管理员」后缀、UAC 关闭与重启失败的提示）；缺失时回落为英文 |

0.3.5 及更早版本还在同一目录写过 `relaunch-normal.vbs`（降权的 VBS 助手），0.3.4 及更早还写过 `relaunch-admin.vbs`、`relaunch-admin.ps1` 和 `relaunch-admin.started` 标记；`apply` 与 `clean` 会顺手删掉这些遗留文件。

状态目录可用 `DSH_RESTART_ASAR_HOME` 覆盖（旧的 `DSH_RESTART_HOME` 仍兼容）。补丁里的文案路径按运行用户的 `%USERPROFILE%\.dsh\dsh-restart-asar` 读取，覆盖后只是本地化文案回落为英文，菜单、徽章与跨权限重启都不受影响。

## 卸载

```bash
node lib/patcher.mjs restore      # 先还原托盘与菜单
node lib/patcher.mjs clean        # 再删插件写的文案、缓存与日志
```

然后在插件管理器里移除本插件，最后退出并重开 DSH。`clean` 默认保留保存的原版（之后想 `restore` 还用得上）；确定不再需要时用 `clean --backups` 连同 `backups/` 一起删除。

若 `restore` 报 `no-backup`（没有与当前壳字节数匹配的原版）或 `size-mismatch`（桌面端已经升级过），重新安装官方桌面端即可；插件下次启动会重新保存一份原版。也可以先用 `restore --original <备份的 main.js>` 指定一份原版文件。

## 安全边界与限制

* 只支持**打包的官方 Windows 桌面端**；`dsh web`、headless、开发模式没有系统托盘，插件会安全跳过。`Admin` 徽章也只在桌面端生效。
* 只改写 `/lib/main.js` 中已知的几处结构；任何结构变化都会让补丁**失败而不是写坏文件**。
* 不改注册表、不加启动项、不联网。
* 需要重启一次才能看到新菜单与徽章（主进程代码只在启动时读取）。
* **UAC 必须保持开启**才能把管理员重启成普通用户；关闭 UAC 时「重启」只提示。企业策略禁用 `runas` 动词时「重启（管理员）」无法提权。
* 降权依赖 Windows 任务计划程序（Task Scheduler）可用；被组策略禁用时「重启」会弹窗说明，不会按当前管理员权限硬重启。
* 降权与升权都不再使用 Windows Script Host；降权时任务宿主的控制台窗口会闪一下，属于预期。
* 桌面端装在 `Program Files` 这类受保护目录、而 DSH 以普通权限运行时，写 `app.asar` 会被拒绝（`write-failed`）；用管理员身份启动一次 DSH 让插件完成打补丁即可。
* 与其它直接改 `app.asar` 的工具可能冲突；`status` 显示 `unsupported` 时不要强行写入。

## 兼容性

| 项目 | 要求 |
|---|---|
| DSH | `>=0.2.2-rc.5`（在 0.2.2-rc.5 上验证） |
| 平台 | 打包的 Windows 桌面端（Electron）；`dsh web` / headless 不受支持 |
| Node（CLI/测试用） | ≥ 20 |

补丁的硬门槛是**壳的 `lib/main.js` 结构**（锚点 + `restartApplication` 等词典键），不是版本号。DSH 升级后如果结构变了，patcher 返回 `unsupported` 并跳过写入——菜单不会出现，但客户端不会被改坏；此时更新 `lib/patch.js` 里的锚点即可。

## 开发

```bash
npm test                         # 纯文本补丁 + 合成 asar 的 apply/restore/升级/clean（测试自带隔离的状态目录）
node --check index.js lib/patch.js lib/asar.js lib/patcher.mjs
node lib/patcher.mjs status --json
```

`lib/patch.js` 是纯文本函数（无 IO），`lib/asar.js` 只做等长读写与摘要刷新，`lib/patcher.mjs` 是 CLI，`index.js` 是 Cordis 插件入口。

**分支与发布**：`main` 受保护（ruleset `protect-main`），只能通过短命分支 + PR 合入（只允许 squash），`test (20)` / `test (22)` / `test (24)` 全绿才能合并；不要直接 push。发布时先把 CHANGELOG 随 PR 合入 `main`，再在 `main` 上打 `v*` tag 并推送：`.github/workflows/release.yml` 会自动从 `CHANGELOG.md` 取同名段落创建 GitHub Release。`v*` tag 也受保护（ruleset `protect-release-tags`），不能移动或删除；内部快照与归档用 `snapshot/*`、`archive/*` tag，不会触发 Release。手工补发旧版本或重写 notes 时才用 `gh release create`。

Release 正文**中英双文**（同一段里先中文、后 `### English`），发布说明以 `CHANGELOG.md` 该版本段为唯一来源。注意编码：工作流跑在 ubuntu 上直接读 UTF-8，本地补发时也必须用 UTF-8 写 notes 文件（Node `writeFileSync` 或 `.NET UTF8Encoding($false)`），**不要**用 PowerShell 5.1 的 `Out-File` / `Set-Content` 默认编码——那会把中文变成乱码（0.3.0 的 release 就这么坏过）。

```bash
git tag v0.3.7 && git push origin v0.3.7
```

## English

`dsh-restart-asar` adds two restart entries to the DeepSeek Harness **desktop** app on Windows:

* **Restart** (`重启`) always cold-starts the app as a **standard user**. If the current process is elevated, the shell registers a one-shot Task Scheduler entry whose action is a hidden `powershell.exe` with an inline `-EncodedCommand` script (no helper file, no Windows Script Host): the task runs with the interactive (unelevated) token, waits for the old process to exit, then starts the app through `explorer.exe`. The app must not be started directly from the helper: it attaches to the helper's console, so that window would outlive the helper and closing it would kill the app (the 0.3.6 bug). Handing a script to Explorer from an **elevated** process does not work — it silently opens nothing — which is why the scheduled task exists. If UAC is disabled, Windows cannot de-elevate and the action explains that instead of restarting.
* **Restart as administrator** (`重启（管理员）`) always cold-starts the app **elevated**, asking for UAC consent when the current process is not elevated.
* While the app runs elevated, a small `Admin` label appears right of the sidebar wordmark (13px italic, theme secondary colour, hidden in the collapsed rail).

A real cold restart: the shell's own quit path (Host shutdown, tray disposal) followed by a fresh process, with a short-lived hidden PowerShell waiting for the single-instance lock to clear. Both directions resolve the executable from `process.execPath` at click time, so custom install folders work. The patch is byte-length preserving (region-comment slack, trailing spaces, refreshed SHA-256 in the asar directory) and re-applied on every Host start, so desktop updates self-heal after one extra launch. `node lib/patcher.mjs restore` writes the saved original back.

## License

MIT
