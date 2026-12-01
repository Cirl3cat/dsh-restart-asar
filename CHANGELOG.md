# Changelog

All notable changes to this project are documented here.

## 0.3.7 — 2026-12-01

### 中文

#### 修复

- **降权重启后会留下一个关不掉的 PowerShell 窗口。** 0.3.6 的计划任务助手用 `Start-Process` 直接启动 app，app 会附着到助手的控制台：助手退出后窗口仍被顶住，关掉它 DSH 跟着退出。现在普通权限方向改由 `explorer.exe` 启动 app（父进程没有控制台），助手退出后窗口立刻关闭；提权方向不变。
- **重命名过 exe 时重启会静默失败。** 等待循环原先用 `basename(exe, ".exe")` 取进程名：`.EXE` / `.Exe` 不会被去掉（Node 的扩展名匹配大小写敏感），名字里的单引号也没转义，结果循环立即退出、新实例被单实例锁挡掉，表现为「重启后应用没起来」。现在进程名先忽略大小写去掉 `.exe`，再用 `psLiteral` 转义后传给 `Get-Process -Name`。
- 壳补丁标记升到 `rev10`；`rev1`–`rev9` 的壳会在下次启动时从保存的原版升级。

#### 变更

- `restore` 接受 `rev1`–`rev10`。

### English

#### Fixed

- **A PowerShell window stayed open after a de-elevating restart.** The 0.3.6 scheduled task started the app directly, so the app attached to the helper's console: the window outlived the helper and closing it killed DSH. The standard-user direction now starts the app through `explorer.exe` (no console in the parent chain), so the window closes as soon as the helper exits. The administrator direction is unchanged.
- **A renamed executable made the restart fail silently.** The wait loop derived the process name with `basename(exe, ".exe")`, which keeps an uppercase `.EXE` / `.Exe` (Node matches the extension case-sensitively) and did not escape a quote in the name, so the loop exited at once, the new instance lost the single-instance race and the app stayed closed. The name now strips `.exe` case-insensitively and is escaped with `psLiteral` before `Get-Process -Name`.
- The shell patch marker moves to `rev10`; a `rev1`–`rev9` shell is upgraded from its saved original on the next start.

#### Changed

- `restore` accepts `rev1`–`rev10`.

## 0.3.6 — 2026-11-30

### 中文

#### 修复

- **换台机器降权就报错：`Windows Script Host … 行 8 … 80070002`。** 0.3.5 的降权助手 `relaunch-normal.vbs` 在 apply 时把可执行文件路径固化成「安装目录名 + `.exe`」（`lib/patcher.mjs` 的 `appExecutable()`），只要安装文件夹与 exe 不同名（自定义目录、便携解压、改过名），第 8 行的 `shell.Run` 就报「系统找不到指定的文件」；而这时应用已经退出，只剩一个错误框。现在不再生成任何 VBS：计划任务的动作直接是 `powershell.exe -NoProfile -WindowStyle Hidden -EncodedCommand <内联脚本>`，脚本在**按下按钮的那一刻**用 `process.execPath` 取真实 exe，与安装路径完全无关。
- 0.3.5 留在状态目录里的 `relaunch-normal.vbs` 会在下次 apply 时自动删除。

#### 变更

- 降权与升权现在共用同一段内联 PowerShell 等待逻辑（等旧进程退出 → `Start-Process`），不再依赖 Windows Script Host。降权时任务宿主的控制台窗口会闪一下（UAC 同意后升权本来就会闪，这次是降权也多了这一下）。
- 重启失败提示不再提「助手缺失」，只说明计划任务被拒绝；8 种语言同步更新。
- 壳补丁标记升到 `rev8`；`rev1`–`rev7` 的壳会在下次启动时从保存的原版升级。
- `restore` 接受 `rev1`–`rev8`。

### English

#### Fixed

- **The de-elevating restart failed on other machines: `Windows Script Host … line 8 … 80070002`.** The 0.3.5 helper `relaunch-normal.vbs` baked the executable path at apply time as `<install folder name>.exe` (`appExecutable()` in `lib/patcher.mjs`), so any install whose folder is not named after the exe (custom folder, portable unzip, rename) made `shell.Run` on line 8 fail with file-not-found after the app had already quit, leaving only the error box. No VBS is generated any more: the scheduled task action is `powershell.exe -NoProfile -WindowStyle Hidden -EncodedCommand <inline script>`, and the script resolves the real executable from `process.execPath` when the button is pressed — independent of the install path.
- The `relaunch-normal.vbs` left in the state directory by 0.3.5 is removed on the next apply.

#### Changed

- The de-elevating and elevating restarts now share one inline PowerShell wait-and-start script (wait for the old process, then `Start-Process`) and no longer depend on Windows Script Host. The task's console window flashes once on the de-elevating restart.
- The restart failure notice no longer mentions a missing helper, only a refused scheduled task; all eight languages were updated.
- The shell patch marker moves to `rev8`; a `rev1`–`rev7` shell is upgraded from its saved original on the next start.
- `restore` accepts `rev1`–`rev8`.

## 0.3.5 — 2026-11-30

> 归档版本：VBS 降权的最后一版，未保留正式 Release（tag：`archive/0.3.5`）；可用版本见 0.3.6，缘由见 [版本历史](docs/version-history.md)。

### 中文

#### 修复

- **0.3.4 装上后其实从未加载。** `package.json` 被提交成带 UTF-8 BOM 的文件，而插件管理器用严格 JSON 解析它（`Unexpected token '﻿'`），整个 bundle 一直处于未激活状态：壳里的补丁还在，菜单照常显示，但重启助手从没被刷新或写入。「重启」因此回落到提升权限的 `app.relaunch()`——这就是"普通权限重启后 `Admin` 徽章还在"，以及随后「重启（管理员）」不弹 UAC 的原因。BOM 已去掉，`npm test` 现在会在任何随包 JSON 带上 BOM 时失败。
- **普通权限重启真的能降权了。** 从提升的进程把 `relaunch-normal.vbs` 交给 `explorer.exe` 代开，在 Windows 11 上实测**完全不执行**：应用退出了，助手却没跑。现在改为通过 Task Scheduler COM API 注册一次性计划任务（交互式令牌、最低权限），运行后再删除；任务宿主以未提权的令牌运行等待中的助手。
- 助手缺失或计划任务被拒绝时，会弹出本地化说明并保持当前进程，而不是按当前（管理员）令牌重新启动。

#### 变更

- 管理员重启不再提升 `wscript.exe` 去跑 `relaunch-admin.vbs` 标记和 `relaunch-admin.ps1` 回退。改为提升一个隐藏的 PowerShell，其内联 `-EncodedCommand` 等旧进程退出后再启动新进程：没有助手文件、没有标记、没有 1.5 秒竞态。
- 壳补丁标记升到 `rev7`；`rev6`（及更早）的壳会在下次启动时从保存的原版升级。
- 重启助手不再自删：插件每次启动重写它，`clean` 负责删除。0.3.4 及更早留下的 `relaunch-admin.vbs` / `relaunch-admin.ps1` / `relaunch-admin.started` 会在下次 apply 时清掉。
- `restore` 现在接受本插件写过的所有补丁版本（`rev1`–`rev7`），不再只认 `rev1`、`rev2` 和当前版本。

### English

#### Fixed

- **0.3.4 never loaded.** `package.json` was committed with a UTF-8 BOM, and the plugin manager parses it with strict JSON (`Unexpected token '﻿'`), so the whole bundle stayed inactive: the patched shell still showed the menus, but no helper was ever refreshed or written. "Restart" then fell back to an elevated relaunch, which is why the `Admin` badge stayed after a "standard user" restart and why a following administrator restart needed no UAC prompt. The BOM is gone, and `npm test` now fails if a shipped JSON file grows one.
- **The standard-user restart really de-elevates.** Handing `relaunch-normal.vbs` to `explorer.exe` from an elevated process silently does nothing (measured on Windows 11): the app quit and the helper never ran. The restart now registers a one-shot Task Scheduler entry through the Task Scheduler COM API (interactive token, lowest privileges), runs it, and deletes the entry; the task host starts the waiting helper with the unelevated token.
- A restart whose helper is missing or whose scheduled task is refused shows a localized explanation and keeps the current process, instead of relaunching with the current (elevated) token.

#### Changed

- The administrator restart no longer raises `wscript.exe` with a `relaunch-admin.vbs` marker and a `relaunch-admin.ps1` fallback. It elevates one hidden PowerShell whose inline `-EncodedCommand` waits for the old process and starts the new one: no helper file, no marker, no 1.5 s race.
- The shell patch marker moves to `rev7`; a `rev6` (or older) shell is upgraded from its saved original on the next start.
- The relaunch helper no longer deletes itself: the plugin rewrites it at every start and `clean` removes it. Leftover `relaunch-admin.vbs` / `relaunch-admin.ps1` / `relaunch-admin.started` files from 0.3.4 and earlier are removed on the next apply.
- `restore` accepts every patch revision this plugin wrote (`rev1`–`rev7`), not just `rev1`, `rev2` and the current one.

## 0.3.4 — 2026-11-30

> 内部开发快照，未作为正式版本发布（tag：`snapshot/0.3.4`）；缘由见 [版本历史](docs/version-history.md)。

### Changed

- The `Admin` badge re-mounts through a `MutationObserver` on the sidebar instead of a 1 s polling loop, and shows a `DeepSeek Harness is running as administrator` tooltip on hover.
- The shell patch marker moves to `rev6`; a `rev5` (or any older) shell is upgraded from its saved original on the next start.
- A denied archive write (`EACCES`/`EPERM`, e.g. a `Program Files` install started without elevation) is reported with an actionable hint instead of the raw error.

### Added

- `node lib/patcher.mjs clean` removes the helpers and the run cache the plugin wrote into the state directory; `--backups` also deletes the saved originals.
- A tag-triggered workflow publishes the GitHub release from the matching `CHANGELOG.md` section.

### Docs

- The README claimed the patch marker was `rev2` and listed only one legacy status; it now lists every value `status` / `apply` / `restore` / `clean` can return, and documents `clean` plus the `Program Files` permission case.

## 0.3.3 — 2026-11-30

> 内部开发快照，未作为正式版本发布（tag：`snapshot/0.3.3`）；缘由见 [版本历史](docs/version-history.md)。

### Changed

- The `Admin` badge keeps the brand row's natural placement again: the fixed baseline offset from 0.3.2 is gone, while the 13px italic styling stays.

## 0.3.2 — 2026-11-30

> 内部开发快照，未打 tag、未发布；缘由见 [版本历史](docs/version-history.md)。

### Changed

- The `Admin` badge is **13px italic** now, and its baseline sits on the wordmark's: the sidebar row centres the label instead of baseline-aligning it, which left the label about 2 px high. It still inherits the shell font, so the look follows the app's own typography.

### Fixed

- A 0.3.1 shell patch (`rev3`) is upgraded from its saved original on the next start instead of being reported as an unsupported shell layout.

## 0.3.1 — 2026-11-30

> 内部开发快照，未作为正式版本发布（tag：`snapshot/0.3.1`）；缘由见 [版本历史](docs/version-history.md)。

### Changed

- **Administrator restart** now raises an elevated `wscript.exe` running a VBS helper (GUI subsystem) instead of an elevated PowerShell, so no console window flashes while the old process quits.
- The helper reports that it really started through a `relaunch-admin.started` marker; if `wscript.exe` is missing or the marker does not appear within 1.5 s (Windows Script Host disabled or blocked), the restart falls back to the PowerShell helper automatically. A cancelled UAC prompt still aborts without a second prompt.
- The `Admin` badge is now **12px** (was 14px); everything else about it is unchanged.

### Fixed

- The transient PowerShell console window during an administrator restart (`-WindowStyle Hidden` is applied only after the console exists).

## 0.3.0 — 2026-11-30

### Added

- **Restart as administrator**: a second entry in both the caption menu (`重启（管理员）`) and the system tray (`重启 DeepSeek Harness（管理员）`). It always cold-starts the app elevated; a standard-user process gets the usual UAC prompt, an already elevated one restarts silently.
- **Admin badge**: while the app runs elevated, the sidebar shows a small `Admin` label immediately right of the `deepseek HARNESS` wordmark (14px, theme secondary text colour, inherits the shell font, disappears with the collapsed rail, and does not trigger the brand's New Session shortcut).
- The administrator label is localised for every shipped shell locale (`en`, `zh-CN`, `ja`, `es`, `fr`, `de`, `ru`, `pt`); full-width brackets without a space for Chinese and Japanese, half-width brackets with a space for the rest.
- `messages.json` and two relaunch helpers (`relaunch-normal.vbs`, `relaunch-admin.ps1`) are written next to the saved original; the helpers wait for the single-instance lock to clear before starting the new process.

### Changed

- **`重启` / `重启 DeepSeek Harness` now always restart as a standard user.** When the current process is elevated and UAC is enabled, the restart is handed to Explorer's standard-integrity token; when UAC is disabled the action explains that Windows cannot de-elevate and does not restart.
- The shell patch marker moved to `rev2`; a 0.2.x patch is upgraded automatically from its saved original on the next start (no reinstall needed unless that original is gone).

### Fixed

- The restart confirmation keeps the shell's own inspect-quit flow; nothing is written to the archive when the generated patch cannot fit.

## 0.2.0 — 2026-11-25

### Changed

- **Renamed to `dsh-restart-asar`** (package, Cordis row id, state directory, logs, docs). The rename avoids the npm name already taken by another restart plugin.
- State moved from `~/.dsh/dsh-restart/` to `~/.dsh/dsh-restart-asar/`; the old directory is moved once, and the old `DSH_RESTART_HOME` variable is still honoured.
- A shell patched by 0.1.x (marker `dsh-restart: shell patch`) still reports `patched` and can be restored.
- `engines.dsh` is now `>=0.2.2-rc.5`: the version bound no longer blocks a newer DSH before the structural check has a say.

### Added

- Cross-process lock (`patcher.lock`, PID + timestamp, 10-minute takeover) around `apply`/`restore`; two DSH instances can no longer interleave writes into the same asar.
- `fsync` after writing `lib/main.js` and the refreshed directory digest.
- `status` reports `integrity: ok|mismatch|missing` by comparing the asar directory digest with the packed `lib/main.js`; `apply` refuses to report success on a mismatch.
- The saved originals are pruned to the newest five (`backups/` no longer grows with every desktop update).

## 0.1.1 — 2026-11-25

### Fixed

- Saved originals are now keyed by their own SHA-256 under `~/.dsh/dsh-restart/backups/`, so patching a second archive (a test fixture, another install, a copy) can no longer overwrite the installed app's original. The old single file was replaced by whatever archive was patched last, which made `restore` refuse with `size-mismatch` until the app was reinstalled.
- The test suite runs against an isolated `DSH_RESTART_HOME`; running `node --test` from a clone no longer writes fixture bytes into the user's real state directory. v0.1.0 shipped this defect on GitHub.
- `restore` now reports `no-backup` with the saved sizes and the recovery options instead of a generic message.

### Added

- `restore --original <path>` installs an explicit stock `lib/main.js` (recovered file, reinstall, another machine).
- `status` reports `restorable`, `backupSize` and `backupAsar`.

## 0.1.0 — 2026-11-25

### Added

- Application menu: **重启** directly above **退出**, below the same separator group as `检查更新…` / `管理 dsh 命令…`.
- System tray: **重启 DeepSeek Harness** between **打开 DeepSeek Harness** and **退出 DeepSeek Harness**, separated with the shell's own separators.
- Restart semantics: `app.relaunch()` plus the shell's own quit path, so the Host shuts down and the new process cold-starts.
- The official quit inspection (`inspectQuit()` + `resolveDesktopQuitPrompt()`) decides whether a native confirmation is needed; its title and buttons say **重启**.
- Labels use the shell's own locale dictionaries, so they follow the application language setting.
- Byte-length-preserving `app.asar` patch with refreshed SHA-256, original-file backup, `node --check` preflight, and `restore`.
- Automatic re-apply after every desktop update.
