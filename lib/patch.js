/**
 * DeepSeek Harness desktop shell patch (pure text functions).
 *
 * The Windows caption menu ("应用") and the system tray are built in the
 * Electron main process (`resources/app.asar` -> `/lib/main.js`). DSH plugins
 * run in the Host child process and Cordis exposes no Electron/tray service, so
 * the only way to extend those menus is a small patch to the shell file.
 *
 * This module turns the stock `main.js` text into the patched text without
 * executing anything. The result is byte-length preserving: the caller pads
 * with spaces, so every other file offset inside the asar stays valid.
 *
 * The patch adds two entries ("Restart" and "Restart (administrator)") to the
 * caption menu and to the tray, a restart that can cross the elevation
 * boundary in either direction, the UAC-disabled explanation, and the
 * sidebar "Admin" badge shown while the app runs elevated.
 *
 * @module dsh-restart-asar/lib/patch
 */

/** Marker written into the patched file, used for idempotency and status. */
export const MARK = '// dsh-restart-asar: shell patch rev10 (managed by the dsh-restart-asar plugin)'

/** Marker written by 0.3.7 dev builds (rev9), still recognised as an upgradeable patch. */
export const MARK_V9 = '// dsh-restart-asar: shell patch rev9 (managed by the dsh-restart-asar plugin)'

/** Marker written by 0.3.6 (rev8), still recognised as an upgradeable patch. */
export const MARK_V8 = '// dsh-restart-asar: shell patch rev8 (managed by the dsh-restart-asar plugin)'

/** Marker written by 0.3.5 (rev7), still recognised as an upgradeable patch. */
export const MARK_V7 = '// dsh-restart-asar: shell patch rev7 (managed by the dsh-restart-asar plugin)'

/** Marker written by 0.3.4 (rev6), still recognised as an upgradeable patch. */
export const MARK_V6 = '// dsh-restart-asar: shell patch rev6 (managed by the dsh-restart-asar plugin)'

/** Marker written by 0.3.3 (rev5), still recognised as an upgradeable patch. */
export const MARK_V5 = '// dsh-restart-asar: shell patch rev5 (managed by the dsh-restart-asar plugin)'

/** Marker written by 0.3.2 (rev4), still recognised as an upgradeable patch. */
export const MARK_V4 = '// dsh-restart-asar: shell patch rev4 (managed by the dsh-restart-asar plugin)'

/** Marker written by 0.3.1 (rev3), still recognised as an upgradeable patch. */
export const MARK_V3 = '// dsh-restart-asar: shell patch rev3 (managed by the dsh-restart-asar plugin)'

/** Marker written by 0.3.0 (rev2), still recognised as an upgradeable patch. */
export const MARK_V2 = '// dsh-restart-asar: shell patch rev2 (managed by the dsh-restart-asar plugin)'

/** Marker written by 0.2.x, still recognised (as an upgradeable patch). */
export const MARK_V1 = '// dsh-restart-asar: shell patch (managed by the dsh-restart-asar plugin)'

/** Marker written by 0.1.x, while the plugin was still called `dsh-restart`. */
export const LEGACY_MARK = '// dsh-restart: shell patch (managed by the dsh-restart plugin)'

/** Tail of `applicationItems()`: the separator, the macOS-only hide rows, then Quit. */
const MENU_OLD = '\t\t...hideCommands,\n\t\t{\n\t\t\trole: "quit",'

/** Restart, Restart (administrator), then Quit. */
const MENU_NEW =
  '\t\t...hideCommands,\n' +
  '\t\t{ label: currentDesktopLocale().messages.restartApplication, click: () => { void restartApplication("normal"); } },\n' +
  '\t\t{ label: currentDesktopLocale().messages.restartApplication + adminSuffix(currentDesktopLocale().id), click: () => { void restartApplication("admin"); } },\n' +
  '\t\t{\n' +
  '\t\t\trole: "quit",'

/** `main()` builds `applicationItems` after `quitting` / `backend` are initialized. */
const ITEMS_ANCHOR = '\tconst applicationItems = () => ['

/** The tray is constructed right after its icon path is resolved. */
const TRAY_CTOR_OLD =
  '\ttray = new DesktopTray({\n\t\t\ticonPath: trayIconPath,'

const TRAY_CTOR_NEW =
  '\ttray = new DesktopTray({\n' +
  '\t\t\ticonPath: trayIconPath,\n' +
  '\t\t\trestart: () => { void restartApplication("normal"); },\n' +
  '\t\t\trestartAdmin: () => { void restartApplication("admin"); },'

/** Matches the whole stock `tray.setContextMenu(Menu.buildFromTemplate([...]));`. */
const TRAY_MENU_RE =
  /tray\.setContextMenu\(Menu\.buildFromTemplate\(\[[\s\S]{0,1500}?\]\)\);/

/** Open / separator / Restart / separator / Restart (administrator) / separator / Quit. */
const TRAY_MENU_NEW =
  'tray.setContextMenu(Menu.buildFromTemplate([\n' +
  '\t\t\t{ label: messages.openApplication, click: () => { this.options.open(); } },\n' +
  '\t\t\t{ type: "separator" },\n' +
  '\t\t\t{ label: messages.restartApplication + " " + messages.aboutProduct, click: () => { this.options.restart(); } },\n' +
  '\t\t\t{ type: "separator" },\n' +
  '\t\t\t{ label: messages.restartApplication + " " + messages.aboutProduct + adminSuffix(this.options.locale().id), click: () => { this.options.restartAdmin(); } },\n' +
  '\t\t\t{ type: "separator" },\n' +
  '\t\t\t{ label: messages.quitApplication, click: () => { this.options.quit(); } }\n' +
  '\t\t]));'

/** A module-scope helper is required because the tray class lives outside `main()`. */
const SUFFIX_ANCHOR = 'var DesktopTray = class {'

/**
 * Strings the shell's own dictionaries do not contain, keyed exactly like the
 * shell's locale ids (`zh-CN`, `ja`, `en`, …). The patcher writes them next to
 * the saved originals so the patch text stays inside the asar byte budget.
 */
export const MESSAGES = {
  suffix: {
    zh: '（管理员）',
    ja: '（管理者）',
    en: ' (administrator)',
    es: ' (administrador)',
    fr: ' (administrateur)',
    de: ' (Administrator)',
    ru: ' (администратор)',
    pt: ' (administrador)',
  },
  uac: {
    en: 'UAC is off, so DeepSeek Harness cannot restart as a standard user. Enable UAC and retry.',
    zh: 'UAC 已关闭，无法以普通权限重启。请开启 UAC 后重试。',
    ja: 'UAC が無効なため標準ユーザーで再起動できません。UAC を有効にして再試行してください。',
    es: 'UAC está desactivado: no se puede reiniciar como usuario estándar. Actívalo y reinténtalo.',
    fr: 'UAC est désactivé : impossible de redémarrer en utilisateur standard. Activez UAC et réessayez.',
    de: 'UAC ist deaktiviert: Neustart als Standardbenutzer nicht möglich. Aktivieren Sie UAC und versuchen Sie es erneut.',
    ru: 'UAC отключён: перезапуск от имени обычного пользователя невозможен. Включите UAC и повторите попытку.',
    pt: 'UAC desativado: não é possível reiniciar como usuário padrão. Ative o UAC e tente novamente.',
  },
  fail: {
    en: 'Cannot restart as a standard user: the scheduled task was refused. Quit DeepSeek Harness completely, reopen it, and try again.',
    zh: '无法以普通权限重启：计划任务被拒绝。请完全退出 DeepSeek Harness 后重新打开，再试一次。',
    ja: '標準ユーザーとして再起動できません。タスク スケジューラに拒否されました。DeepSeek Harness を完全に終了して開き直し、もう一度お試しください。',
    es: 'No se puede reiniciar como usuario estándar: se rechazó la tarea programada. Cierra DeepSeek Harness por completo, vuelve a abrirlo y reinténtalo.',
    fr: 'Impossible de redémarrer en utilisateur standard : la tâche planifiée a été refusée. Quittez complètement DeepSeek Harness, rouvrez-le et réessayez.',
    de: 'Neustart als Standardbenutzer nicht möglich: Die geplante Aufgabe wurde abgelehnt. Beenden Sie DeepSeek Harness vollständig, öffnen Sie es erneut und versuchen Sie es noch einmal.',
    ru: 'Не удаётся перезапустить от имени обычного пользователя: задание в планировщике отклонено. Полностью закройте DeepSeek Harness, откройте снова и повторите попытку.',
    pt: 'Não é possível reiniciar como usuário padrão: a tarefa agendada foi recusada. Feche o DeepSeek Harness por completo, abra novamente e tente de novo.',
  },
}

/**
 * Load `messages.json` once; fall back to English text when the plugin has not
 * written it (a manual patch that never ran `apply`).
 */
const SUFFIX_BLOCK =
  'const EXTRA = (() => { try { return JSON.parse(readFileSync(join(process.env.USERPROFILE ?? "", ".dsh", "dsh-restart-asar", "messages.json"), "utf8")); } catch { return {}; } })();\n' +
  'const adminSuffix = (id) => (EXTRA.suffix ?? {})[String(id).split("-")[0]] ?? " (administrator)";\n'

/** Hook the badge into the window that hosts the Web UI. */
const HOOK_OLD =
  '\t\tconst window = createWindow(appPreload, false, true);\n\t\tmainWindow = window;'

const HOOK_NEW =
  HOOK_OLD +
  '\n\t\tif (process.platform === "win32") window.webContents.on("did-finish-load", () => { void installAdminBadge(window); });'

/**
 * The restart machinery, injected into `main()`.
 *
 * Confirmation mirrors the official Quit flow. `restartApplication("normal")`
 * always ends in a standard-user process: when this process is elevated it
 * registers a one-shot Task Scheduler entry and runs it, so the hidden
 * PowerShell that waits for this process to exit and starts the app again
 * inherits the interactive (unelevated) token; with UAC off no standard-user
 * token exists, so it explains instead of restarting. The helper starts the app
 * through `explorer.exe`, never directly: the app attaches to its parent's
 * console for its log output, so a helper-created app would keep the helper's
 * console window alive for the whole run and closing that window would kill the
 * app. Nothing is written to
 * disk for either direction: both use an inline `-EncodedCommand` script and
 * the app's own `process.execPath`, so custom install folders keep working.
 * `restartApplication("admin")` always ends in an elevated process:
 * `Start-Process -Verb RunAs` shows the UAC consent dialog, and the elevated
 * PowerShell it opens waits for this process to exit before starting the app.
 *
 * The Admin badge is a 13px italic label appended to the sidebar brand row and
 * keeps inheriting the shell font; it also keeps the row's natural centring
 * (no baseline offset). Re-mounts after collapse/expand or a language switch are
 * caught by a MutationObserver on the sidebar, with a 5 s re-attach check as the
 * fallback when the whole sidebar is replaced.
 */
const RESTART_BLOCK = [
  '\t' + MARK,
  '\tconst runTool = (file, args) => new Promise((resolve) => execFile(file, args, { windowsHide: true }, (error, stdout) => resolve(error ? "" : String(stdout))));',
  '\tconst isAdmin = async () => /S-1-16-(12288|16384)/u.test(await runTool("whoami.exe", ["/groups"]));',
  '\tconst uacOff = async () => (await runTool("reg.exe", ["query", "HKLM\\\\SOFTWARE\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Policies\\\\System", "/v", "EnableLUA"])).includes("0x0");',
  '\tconst showNotice = (table, fallback) => { const l = currentDesktopLocale(); const g = l.id.split("-")[0]; dialog.showMessageBox({ ...process.platform === "win32" ? { icon: nativeImage.createFromPath(applicationIconPath) } : {}, title: l.messages.aboutProduct, message: table[g] ?? table.en ?? fallback, buttons: [g === "zh" ? "确定" : "OK"], noLink: true }); };',
  '\tconst runOuter = (script) => new Promise((resolve) => {',
  '\t\tconst child = spawn("powershell.exe", ["-NoProfile", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")], { windowsHide: true, stdio: "ignore" });',
  '\t\tchild.once("error", () => resolve(false));',
  '\t\tchild.once("close", (code) => resolve(code === 0));',
  '\t});',
  '\tconst psLiteral = (value) => "\'" + String(value).replace(/\'/gu, "\'\'") + "\'";',
  '\tconst relaunchAs = async (mode) => {',
  '\t\tconst exe = process.execPath;',
  '\t\tconst name = psLiteral(basename(exe).replace(/\\.exe$/iu, ""));',
  '\t\tconst inner = "while (Get-Process -Name " + name + " -ErrorAction SilentlyContinue) { Start-Sleep -Milliseconds 300 }; Start-Sleep -Milliseconds 500; " + (mode === "admin" ? "Start-Process " : "explorer.exe ") + psLiteral(exe);',
  '\t\tconst encoded = Buffer.from(inner, "utf16le").toString("base64");',
  '\t\tif (mode === "admin") {',
  '\t\t\treturn await runOuter("Start-Process -Verb RunAs -FilePath powershell.exe -ArgumentList \'-NoProfile\',\'-WindowStyle\',\'Hidden\',\'-EncodedCommand\'," + psLiteral(encoded));',
  '\t\t}',
  '\t\tconst powershell = (process.env.SystemRoot ?? "C:\\\\Windows") + "\\\\System32\\\\WindowsPowerShell\\\\v1.0\\\\powershell.exe";',
  '\t\tconst script = "$s=New-Object -ComObject Schedule.Service;$s.Connect();$r=$s.GetFolder([string][char]92);$n=\'dsh-restart-asar-relaunch\';$t=$s.NewTask(0);$t.Principal.LogonType=3;$a=$t.Actions.Create(0);$a.Path=" + psLiteral(powershell) + ";$a.Arguments=\'-NoProfile -WindowStyle Hidden -EncodedCommand " + encoded + "\';$null=$r.RegisterTaskDefinition($n,$t,6,$null,$null,3);$null=$r.GetTask($n).Run($null);try{$r.DeleteTask($n,0)}catch{}";',
  '\t\treturn await runOuter(script);',
  '\t};',
  '\tconst installAdminBadge = async (window) => {',
  '\t\ttry {',
  '\t\t\tif (!await isAdmin()) return;',
  '\t\t\tawait window.webContents.insertCSS("[data-dsh-ad]{font-size:13px;font-style:italic;line-height:20px;color:var(--dsw-alias-label-secondary);white-space:nowrap;user-select:none}");',
  '\t\t\tawait window.webContents.executeJavaScript(\'(()=>{const q="[data-sidebar-toggle]",a=()=>{const n=document.querySelector(q)?.parentElement?.firstElementChild;if(!n||n.hasAttribute("data-sidebar-toggle"))return;const b=n.firstElementChild;if(!b||b.querySelector("[data-dsh-ad]"))return;const s=document.createElement("span");s.dataset.dshAd="";s.textContent="Admin";s.title="DeepSeek Harness is running as administrator";s.onclick=(e)=>e.stopPropagation();b.append(s)},root=()=>document.querySelector(q)?.parentElement?.parentElement??null;let cur=null,mo=null;const w=()=>{const t=root();if(!t||t===cur)return;mo?.disconnect();cur=t;mo=new MutationObserver(a);mo.observe(t,{childList:!0,subtree:!0})};a();w();setInterval(()=>{a();w()},5e3)})()\');',
  '\t\t} catch {}',
  '\t};',
  '\tconst confirmRestart = async () => {',
  '\t\tif (quitting) return false;',
  '\t\tlet prompt;',
  '\t\ttry {',
  '\t\t\tconst inspection = backend.host?.inspectQuit();',
  '\t\t\tprompt = inspection === void 0 ? void 0 : resolveDesktopQuitPrompt(await inspection);',
  '\t\t} catch {',
  '\t\t\tprompt = "quitActiveTasks";',
  '\t\t}',
  '\t\tif (prompt === void 0) return true;',
  '\t\tconst { messages } = currentDesktopLocale();',
  '\t\tconst result = await dialog.showMessageBox({ type: "none", ...process.platform === "win32" ? { icon: nativeImage.createFromPath(applicationIconPath) } : {}, title: messages.aboutProduct, message: messages.restartApplication + " " + messages.aboutProduct + (messages.restartApplication.includes("重") ? "？" : "?"), detail: messages[prompt], buttons: [messages.restartApplication, messages.cancel], cancelId: 1, noLink: true });',
  '\t\treturn result.response === 0;',
  '\t};',
  '\tconst restartApplication = async (mode) => {',
  '\t\tif (!await confirmRestart()) return;',
  '\t\tconst elevated = await isAdmin();',
  '\t\tif (mode === "admin") {',
  '\t\t\tif (elevated) { app.relaunch(); quitWithoutConfirmation(); return; }',
  '\t\t\tif (await relaunchAs("admin")) quitWithoutConfirmation();',
  '\t\t\treturn;',
  '\t\t}',
  '\t\tif (!elevated) { app.relaunch(); quitWithoutConfirmation(); return; }',
  '\t\tif (await uacOff()) { showNotice(EXTRA.uac ?? {}, "UAC is off; enable UAC and retry."); return; }',
  '\t\tif (await relaunchAs("normal")) quitWithoutConfirmation();',
  '\t\telse showNotice(EXTRA.fail ?? {}, "Cannot restart as a standard user: the scheduled task was refused. Quit DeepSeek Harness completely, reopen it, and try again.");',
  '\t};',
].join('\n') + '\n'

/** Count non-overlapping occurrences. */
function count(haystack, needle) {
  if (needle === '') return 0
  let total = 0
  let at = haystack.indexOf(needle)
  while (at !== -1) {
    total += 1
    at = haystack.indexOf(needle, at + needle.length)
  }
  return total
}

/**
 * Inspect a shell `main.js` text.
 * @param source - file contents.
 * @returns `'patched'`, `'patched-v9'`, `'patched-v8'`, `'patched-v7'`, `'patched-v6'`, `'patched-v5'`, `'patched-v4'`, `'patched-v3'`, `'patched-v2'`, `'patched-v1'`, `'clean'`, or `'unsupported'`.
 */
export function status(source) {
  if (typeof source !== 'string' || source === '') return 'unsupported'
  if (source.includes(MARK)) {
    return count(source, RESTART_BLOCK) === 1 &&
      count(source, MENU_NEW) === 1 &&
      count(source, SUFFIX_BLOCK) === 1 &&
      count(source, TRAY_CTOR_NEW) === 1 &&
      count(source, TRAY_MENU_NEW) === 1 &&
      count(source, HOOK_NEW) === 1
      ? 'patched'
      : 'unsupported'
  }
  if (source.includes(MARK_V9)) return 'patched-v9'
  if (source.includes(MARK_V8)) return 'patched-v8'
  if (source.includes(MARK_V7)) return 'patched-v7'
  if (source.includes(MARK_V6)) return 'patched-v6'
  if (source.includes(MARK_V5)) return 'patched-v5'
  if (source.includes(MARK_V4)) return 'patched-v4'
  if (source.includes(MARK_V3)) return 'patched-v3'
  if (source.includes(MARK_V2)) return 'patched-v2'
  if (source.includes(MARK_V1) || source.includes(LEGACY_MARK)) return 'patched-v1'
  const tray = source.match(TRAY_MENU_RE)
  const clean =
    count(source, MENU_OLD) === 1 &&
    count(source, ITEMS_ANCHOR) === 1 &&
    count(source, TRAY_CTOR_OLD) === 1 &&
    count(source, SUFFIX_ANCHOR) === 1 &&
    count(source, HOOK_OLD) === 1 &&
    tray !== null &&
    count(tray[0], 'label:') === 2 &&
    tray[0].includes('messages.openApplication') &&
    tray[0].includes('messages.quitApplication')
  return clean ? 'clean' : 'unsupported'
}

/** Documentation comments `//#region` / `//#endregion`; removing both is behaviour-free. */
const REGION_LINE_RE = /^\s*\/\/#(region|endregion)\b/

/**
 * Drop `//#region` + `//#endregion` marker pairs until `need` bytes are freed.
 * Markers are line comments between statements, so this changes no code.
 * @param text - patched text, still longer than the original.
 * @param need - bytes that must be freed.
 * @returns shortened text and the number of bytes freed.
 */
export function trimRegionMarkers(text, need) {
  if (need <= 0) return { text, freed: 0 }
  const lines = text.split('\n')
  const markers = []
  for (let i = 0; i < lines.length; i += 1) {
    if (REGION_LINE_RE.test(lines[i])) markers.push(i)
  }
  const drop = new Set()
  let freed = 0
  for (let i = 0; i + 1 < markers.length && freed < need; i += 2) {
    const start = markers[i]
    const end = markers[i + 1]
    if (!/^\s*\/\/#region\b/.test(lines[start])) continue
    if (!/^\s*\/\/#endregion\b/.test(lines[end])) continue
    drop.add(start)
    drop.add(end)
    freed += Buffer.byteLength(lines[start], 'utf8') + 1
    freed += Buffer.byteLength(lines[end], 'utf8') + 1
  }
  const kept = lines.filter((_, index) => !drop.has(index))
  return { text: kept.join('\n'), freed }
}

/**
 * Build the patched shell text.
 *
 * The returned text is never longer than `source`: anything extra is removed
 * from `//#region` markers (or reported as an error), and the caller pads the
 * remainder with spaces. That keeps the asar entry size and every other offset
 * untouched.
 *
 * @param source - stock or already patched `main.js` text.
 * @returns `{ changed, text, note }`.
 * @throws when the file is not the known stock layout or cannot fit.
 */
export function buildPatch(source) {
  if (typeof source !== 'string' || source === '') {
    throw new Error('main.js is empty or not text')
  }
  const state = status(source)
  if (state === 'patched') return { changed: false, text: source, note: 'already patched' }
  if (
    state === 'patched-v1' ||
    state === 'patched-v2' ||
    state === 'patched-v3' ||
    state === 'patched-v4' ||
    state === 'patched-v5' ||
    state === 'patched-v6' ||
    state === 'patched-v7' ||
    state === 'patched-v8' ||
    state === 'patched-v9'
  ) {
    throw new Error('this shell carries an older shell patch; restore it first so the new patch can be built from the stock file')
  }
  if (state !== 'clean') {
    throw new Error(
      'main.js layout is not the expected desktop shell (another DSH version or another shell patch); nothing written',
    )
  }

  let next = source
  next = next.replace(MENU_OLD, MENU_NEW)
  next = next.replace(SUFFIX_ANCHOR, SUFFIX_BLOCK + SUFFIX_ANCHOR)
  next = next.replace(ITEMS_ANCHOR, RESTART_BLOCK + ITEMS_ANCHOR)
  next = next.replace(TRAY_CTOR_OLD, TRAY_CTOR_NEW)
  next = next.replace(HOOK_OLD, HOOK_NEW)

  const tray = next.match(TRAY_MENU_RE)
  if (tray === null) throw new Error('tray menu template disappeared during patching')
  next = next.replace(TRAY_MENU_RE, TRAY_MENU_NEW)

  const originalBytes = Buffer.byteLength(source, 'utf8')
  let over = Buffer.byteLength(next, 'utf8') - originalBytes
  if (over > 0) {
    const trimmed = trimRegionMarkers(next, over)
    next = trimmed.text
    over -= trimmed.freed
  }
  if (over > 0) throw new Error(`patch needs ${String(over)} more bytes than the shell file allows`)
  if (over < 0) next += ' '.repeat(-over)

  if (Buffer.byteLength(next, 'utf8') !== originalBytes) {
    throw new Error('length check failed after padding')
  }
  if (status(next) !== 'patched') throw new Error('patched text did not validate')
  return { changed: true, text: next, note: 'patch ready' }
}

/**
 * Whether the patched text still contains every anchor the restart action uses.
 * Used by the CLI after building, so a wrong insertion fails before writing.
 * @param text - patched `main.js`.
 */
export function validatePatched(text) {
  return (
    status(text) === 'patched' &&
    text.includes('app.relaunch();') &&
    text.includes('quitWithoutConfirmation();') &&
    text.includes('tray.setContextMenu(Menu.buildFromTemplate([') &&
    text.includes('messages.restartApplication + " " + messages.aboutProduct') &&
    text.includes('currentDesktopLocale().messages.restartApplication + adminSuffix(') &&
    text.includes('Start-Process -Verb RunAs') &&
    text.includes('explorer.exe ') &&
    text.includes('psLiteral(basename(exe)') &&
    text.includes('RegisterTaskDefinition') &&
    text.includes('-EncodedCommand') &&
    text.includes('WindowsPowerShell') &&
    text.includes('dsh-restart-asar-relaunch') &&
    text.includes('process.execPath') &&
    text.includes('[data-dsh-ad]') &&
    text.includes('inspectQuit()') &&
    !text.includes('wscript') &&
    !text.includes('relaunch-normal.vbs')
  )
}

export const anchors = {
  MENU_OLD,
  MENU_NEW,
  ITEMS_ANCHOR,
  TRAY_CTOR_OLD,
  TRAY_CTOR_NEW,
  TRAY_MENU_RE,
  TRAY_MENU_NEW,
  SUFFIX_ANCHOR,
  SUFFIX_BLOCK,
  HOOK_OLD,
  HOOK_NEW,
}
