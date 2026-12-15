# 版本历史与发布状态

本项目通过 GitHub（`github:Cirl3cat/dsh-restart-asar`）分发，不通过 npm。0.3.1–0.3.5 是 VBS 降权实现期间的内部开发快照，**没有正式 Release**；2026-12-01 起这些版本的 tag 改放在 `snapshot/` 与 `archive/` 命名空间下。

| 版本 | 状态 | 引用 | 说明 |
| --- | --- | --- | --- |
| 0.1.0 | 正式 | `v0.1.0` | 首个版本：菜单/托盘重启 + 等长 asar 补丁 |
| 0.1.1 | 正式 | `v0.1.1` | 回滚备份按 SHA-256 保存、测试隔离 |
| 0.2.0 | 正式 | `v0.2.0` | 改名 `dsh-restart-asar`；写锁、fsync、摘要校验 |
| 0.3.0 | 正式（里程碑） | `v0.3.0` | 首次引入双权限重启与 Admin 徽章；普通权限重启在 Win11 实测无效 |
| 0.3.1 | 内部快照 | `snapshot/0.3.1` | 升权改为 `wscript` + VBS |
| 0.3.2 | 内部快照（未打 tag） | — | 徽章 13px 斜体 + 基线偏移；0.3.3 已 revert |
| 0.3.3 | 内部快照 | `snapshot/0.3.3` | 徽章回到品牌行的自然基线 |
| 0.3.4 | 内部快照 | `snapshot/0.3.4` | MutationObserver + `clean`；BOM 导致插件从未加载 |
| 0.3.5 | 归档 | `archive/0.3.5` | 最后一版 VBS 降权；安装目录名与 exe 不同名时报 80070002 |
| 0.3.6 | 正式 | `v0.3.6` | 内联 PowerShell 降权，删除 VBS |
| 0.3.7 | 正式（当前推荐） | `v0.3.7` | 降权方向经 `explorer.exe` 启动，消除残留 PowerShell 窗口；进程名安全推导，修复重命名 exe 后重启静默失败（rev10） |

正式版本的约定：CHANGELOG 有独立段落 + annotated `vX.Y.Z` tag + 中英双文的 GitHub Release。快照与归档版本只保留 tag，不建 Release。

## 为什么 0.3.1–0.3.5 不算正式发布

- 0.3.1–0.3.3 是「升权方式 / 徽章样式」的快速迭代；0.3.4 因 `package.json` 带 UTF-8 BOM 实际从未加载；0.3.5 的降权助手在安装目录名与 exe 不同名时报 `80070002`。
- 这些版本从未被推荐给用户，Release 也没有任何资产（本项目的 Release 只有说明正文）。
- 2026-12-01 整理：删除对应 Release，把 tag 改名为 `snapshot/0.3.1`、`snapshot/0.3.3`、`snapshot/0.3.4`，以及 `archive/0.3.5`。

## 归档的 Release 正文

> 以下为删除前的 GitHub Release 正文原文，保留供查阅。

### 0.3.1（原文）

##### Changed

- **Administrator restart** now raises an elevated `wscript.exe` running a VBS helper (GUI subsystem) instead of an elevated PowerShell, so no console window flashes while the old process quits.
- The helper reports that it really started through a `relaunch-admin.started` marker; if `wscript.exe` is missing or the marker does not appear within 1.5 s (Windows Script Host disabled or blocked), the restart falls back to the PowerShell helper automatically. A cancelled UAC prompt still aborts without a second prompt.
- The `Admin` badge is now **12px** (was 14px); everything else about it is unchanged.

##### Fixed

- The transient PowerShell console window during an administrator restart (`-WindowStyle Hidden` is applied only after the console exists).

### 0.3.3（原文，中文）

#### Admin 徽章
- **13px 斜体**，继续继承 shell 默认字体（不额外指定 font-family）
- 不做基线偏移，跟随 logo 行的自然居中

#### 补丁（shell patch rev5）
- 旧补丁（rev4 / rev3 / rev2 / 0.2.x）在下次启动时自动从保存的原版升级，不需要重装桌面端
- 等长改写、asar 完整性摘要同步、写前备份与回读校验保持不变

#### 文档
- README 开头内嵌重截的 5 张截图：应用菜单、托盘菜单、重启确认、Admin 徽章、UAC 关闭提示

---

Windows 桌面端专用；需要 DSH 0.2.2-rc.5 及以上。安装与限制见 [README](https://github.com/Cirl3cat/dsh-restart-asar#readme)。

### 0.3.4（原文）

#### v0.3.4


##### Changed

- The `Admin` badge re-mounts through a `MutationObserver` on the sidebar instead of a 1 s polling loop, and shows a `DeepSeek Harness is running as administrator` tooltip on hover.
- The shell patch marker moves to `rev6`; a `rev5` (or any older) shell is upgraded from its saved original on the next start.
- A denied archive write (`EACCES`/`EPERM`, e.g. a `Program Files` install started without elevation) is reported with an actionable hint instead of the raw error.

##### Added

- `node lib/patcher.mjs clean` removes the helpers and the run cache the plugin wrote into the state directory; `--backups` also deletes the saved originals.
- A tag-triggered workflow publishes the GitHub release from the matching `CHANGELOG.md` section.

##### Docs

- The README claimed the patch marker was `rev2` and listed only one legacy status; it now lists every value `status` / `apply` / `restore` / `clean` can return, and documents `clean` plus the `Program Files` permission case.

### 0.3.5（原文）

#### v0.3.5


##### 中文

###### 修复

- **0.3.4 装上后其实从未加载。** `package.json` 被提交成带 UTF-8 BOM 的文件，而插件管理器用严格 JSON 解析它（`Unexpected token '﻿'`），整个 bundle 一直处于未激活状态：壳里的补丁还在，菜单照常显示，但重启助手从没被刷新或写入。「重启」因此回落到提升权限的 `app.relaunch()`——这就是"普通权限重启后 `Admin` 徽章还在"，以及随后「重启（管理员）」不弹 UAC 的原因。BOM 已去掉，`npm test` 现在会在任何随包 JSON 带上 BOM 时失败。
- **普通权限重启真的能降权了。** 从提升的进程把 `relaunch-normal.vbs` 交给 `explorer.exe` 代开，在 Windows 11 上实测**完全不执行**：应用退出了，助手却没跑。现在改为通过 Task Scheduler COM API 注册一次性计划任务（交互式令牌、最低权限），运行后再删除；任务宿主以未提权的令牌运行等待中的助手。
- 助手缺失或计划任务被拒绝时，会弹出本地化说明并保持当前进程，而不是按当前（管理员）令牌重新启动。

###### 变更

- 管理员重启不再提升 `wscript.exe` 去跑 `relaunch-admin.vbs` 标记和 `relaunch-admin.ps1` 回退。改为提升一个隐藏的 PowerShell，其内联 `-EncodedCommand` 等旧进程退出后再启动新进程：没有助手文件、没有标记、没有 1.5 秒竞态。
- 壳补丁标记升到 `rev7`；`rev6`（及更早）的壳会在下次启动时从保存的原版升级。
- 重启助手不再自删：插件每次启动重写它，`clean` 负责删除。0.3.4 及更早留下的 `relaunch-admin.vbs` / `relaunch-admin.ps1` / `relaunch-admin.started` 会在下次 apply 时清掉。
- `restore` 现在接受本插件写过的所有补丁版本（`rev1`–`rev7`），不再只认 `rev1`、`rev2` 和当前版本。

##### English

###### Fixed

- **0.3.4 never loaded.** `package.json` was committed with a UTF-8 BOM, and the plugin manager parses it with strict JSON (`Unexpected token '﻿'`), so the whole bundle stayed inactive: the patched shell still showed the menus, but no helper was ever refreshed or written. "Restart" then fell back to an elevated relaunch, which is why the `Admin` badge stayed after a "standard user" restart and why a following administrator restart needed no UAC prompt. The BOM is gone, and `npm test` now fails if a shipped JSON file grows one.
- **The standard-user restart really de-elevates.** Handing `relaunch-normal.vbs` to `explorer.exe` from an elevated process silently does nothing (measured on Windows 11): the app quit and the helper never ran. The restart now registers a one-shot Task Scheduler entry through the Task Scheduler COM API (interactive token, lowest privileges), runs it, and deletes the entry; the task host starts the waiting helper with the unelevated token.
- A restart whose helper is missing or whose scheduled task is refused shows a localized explanation and keeps the current process, instead of relaunching with the current (elevated) token.

###### Changed

- The administrator restart no longer raises `wscript.exe` with a `relaunch-admin.vbs` marker and a `relaunch-admin.ps1` fallback. It elevates one hidden PowerShell whose inline `-EncodedCommand` waits for the old process and starts the new one: no helper file, no marker, no 1.5 s race.
- The shell patch marker moves to `rev7`; a `rev6` (or older) shell is upgraded from its saved original on the next start.
- The relaunch helper no longer deletes itself: the plugin rewrites it at every start and `clean` removes it. Leftover `relaunch-admin.vbs` / `relaunch-admin.ps1` / `relaunch-admin.started` files from 0.3.4 and earlier are removed on the next apply.
- `restore` accepts every patch revision this plugin wrote (`rev1`–`rev7`), not just `rev1`, `rev2` and the current one.
