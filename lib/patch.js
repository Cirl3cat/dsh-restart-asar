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
export const MARK = '// dsh-restart-asar: shell patch rev6 (managed by the dsh-restart-asar plugin)'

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
 * the relaunch helpers so the patch text stays inside the asar byte budget.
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
 * always ends in a standard-user process (de-elevating through Explorer when
 * the current process is elevated, and explaining instead of restarting when
 * UAC is off); `restartApplication("admin")` always ends in an elevated one
 * (UAC consent is required when the current process is not elevated). Both
 * spawn a small helper that waits for this process to exit, because the shell
 * holds a single-instance lock.
 *
 * The Admin badge is a 13px italic label appended to the sidebar brand row and
 * keeps inheriting the shell font; it also keeps the row's natural centring
 * (no baseline offset). Re-mounts after collapse/expand or a language switch are
 * caught by a MutationObserver on the sidebar, with a 5 s re-attach check as the
 * fallback when the whole sidebar is replaced.
 */
const RESTART_BLOCK =
  '\t' +
  MARK +
  '\n' +
  '\tconst runTool = (file, args) => new Promise((resolve) => execFile(file, args, { windowsHide: true }, (error, stdout) => resolve(error ? "" : String(stdout))));\n' +
  '\tconst isAdmin = async () => /S-1-16-(12288|16384)/u.test(await runTool("whoami.exe", ["/groups"]));\n' +
  '\tconst uacOff = async () => (await runTool("reg.exe", ["query", "HKLM\\\\SOFTWARE\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Policies\\\\System", "/v", "EnableLUA"])).includes("0x0");\n' +
  '\tconst UAC_TEXT = EXTRA.uac ?? {};\n' +
  '\tconst showUacNotice = () => {\n' +
  '\t\tconst l = currentDesktopLocale();\n' +
  '\t\tconst g = l.id.split("-")[0];\n' +
  '\t\tdialog.showMessageBox({ ...process.platform === "win32" ? { icon: nativeImage.createFromPath(applicationIconPath) } : {}, title: l.messages.aboutProduct, message: UAC_TEXT[g] ?? "UAC is off; enable UAC and retry.", buttons: [g === "zh" ? "确定" : "OK"], noLink: true });\n' +
  '\t};\n' +
  '\tconst relaunchAs = async (mode) => {\n' +
  '\t\tconst dir = join(process.env.USERPROFILE ?? "", ".dsh", "dsh-restart-asar");\n' +
  '\t\tconst runOuter = (script) => new Promise((resolve) => {\n' +
  '\t\t\tconst child = spawn("powershell.exe", ["-NoProfile", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")], { windowsHide: true, stdio: "ignore" });\n' +
  '\t\t\tchild.once("error", () => resolve(false));\n' +
  '\t\t\tchild.once("close", (code) => resolve(code === 0));\n' +
  '\t\t});\n' +
  '\t\tif (mode !== "admin") {\n' +
  '\t\t\tconst script = join(dir, "relaunch-normal.vbs");\n' +
  '\t\t\tif (!existsSync(script)) return false;\n' +
  '\t\t\tspawn("explorer.exe", [script], { stdio: "ignore" }).unref();\n' +
  '\t\t\treturn true;\n' +
  '\t\t}\n' +
  '\t\tconst vbs = join(dir, "relaunch-admin.vbs");\n' +
  '\t\tconst ps1 = join(dir, "relaunch-admin.ps1");\n' +
  '\t\tconst marker = join(dir, "relaunch-admin.started");\n' +
  '\t\tconst wscript = (process.env.SystemRoot ?? "C:\\\\Windows") + "\\\\System32\\\\wscript.exe";\n' +
  '\t\tif (existsSync(vbs) && existsSync(wscript)) {\n' +
  '\t\t\ttry { rmSync(marker, { force: true }); } catch {}\n' +
  '\t\t\tif (await runOuter(`Start-Process -Verb RunAs -FilePath wscript.exe -ArgumentList \'"${vbs}"\'`)) {\n' +
  '\t\t\t\tfor (let i = 0; i < 15 && !existsSync(marker); i += 1) await new Promise((resolve) => setTimeout(resolve, 100));\n' +
  '\t\t\t\tif (existsSync(marker)) return true;\n' +
  '\t\t\t} else {\n' +
  '\t\t\t\treturn false;\n' +
  '\t\t\t}\n' +
  '\t\t}\n' +
  '\t\tif (!existsSync(ps1)) return false;\n' +
  '\t\treturn await runOuter(`Start-Process -Verb RunAs -FilePath powershell.exe -ArgumentList \'-NoProfile\',\'-WindowStyle\',\'Hidden\',\'-ExecutionPolicy\',\'Bypass\',\'-File\',\'${ps1}\'`);\n' +
  '\t};\n' +
  '\tconst installAdminBadge = async (window) => {\n' +
  '\t\ttry {\n' +
  '\t\t\tif (!await isAdmin()) return;\n' +
  '\t\t\tawait window.webContents.insertCSS("[data-dsh-ad]{font-size:13px;font-style:italic;line-height:20px;color:var(--dsw-alias-label-secondary);white-space:nowrap;user-select:none}");\n' +
  '\t\t\tawait window.webContents.executeJavaScript(\'(()=>{const q="[data-sidebar-toggle]",a=()=>{const n=document.querySelector(q)?.parentElement?.firstElementChild;if(!n||n.hasAttribute("data-sidebar-toggle"))return;const b=n.firstElementChild;if(!b||b.querySelector("[data-dsh-ad]"))return;const s=document.createElement("span");s.dataset.dshAd="";s.textContent="Admin";s.title="DeepSeek Harness is running as administrator";s.onclick=(e)=>e.stopPropagation();b.append(s)},root=()=>document.querySelector(q)?.parentElement?.parentElement??null;let cur=null,mo=null;const w=()=>{const t=root();if(!t||t===cur)return;mo?.disconnect();cur=t;mo=new MutationObserver(a);mo.observe(t,{childList:!0,subtree:!0})};a();w();setInterval(()=>{a();w()},5e3)})()\');\n' +
  '\t\t} catch {}\n' +
  '\t};\n' +
  '\tconst confirmRestart = async () => {\n' +
  '\t\tif (quitting) return false;\n' +
  '\t\tlet prompt;\n' +
  '\t\ttry {\n' +
  '\t\t\tconst inspection = backend.host?.inspectQuit();\n' +
  '\t\t\tprompt = inspection === void 0 ? void 0 : resolveDesktopQuitPrompt(await inspection);\n' +
  '\t\t} catch {\n' +
  '\t\t\tprompt = "quitActiveTasks";\n' +
  '\t\t}\n' +
  '\t\tif (prompt === void 0) return true;\n' +
  '\t\tconst { messages } = currentDesktopLocale();\n' +
  '\t\tconst result = await dialog.showMessageBox({ type: "none", ...process.platform === "win32" ? { icon: nativeImage.createFromPath(applicationIconPath) } : {}, title: messages.aboutProduct, message: messages.restartApplication + " " + messages.aboutProduct + (messages.restartApplication.includes("重") ? "？" : "?"), detail: messages[prompt], buttons: [messages.restartApplication, messages.cancel], cancelId: 1, noLink: true });\n' +
  '\t\treturn result.response === 0;\n' +
  '\t};\n' +
  '\tconst restartApplication = async (mode) => {\n' +
  '\t\tif (!await confirmRestart()) return;\n' +
  '\t\tconst elevated = await isAdmin();\n' +
  '\t\tif (mode === "admin") {\n' +
  '\t\t\tif (elevated) { app.relaunch(); quitWithoutConfirmation(); return; }\n' +
  '\t\t\tif (await relaunchAs("admin")) quitWithoutConfirmation();\n' +
  '\t\t\treturn;\n' +
  '\t\t}\n' +
  '\t\tif (!elevated) { app.relaunch(); quitWithoutConfirmation(); return; }\n' +
  '\t\tif (await uacOff()) { showUacNotice(); return; }\n' +
  '\t\tif (await relaunchAs("normal")) quitWithoutConfirmation();\n' +
  '\t\telse { app.relaunch(); quitWithoutConfirmation(); }\n' +
  '\t};\n'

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
 * @returns `'patched'`, `'patched-v5'`, `'patched-v4'`, `'patched-v3'`, `'patched-v2'`, `'patched-v1'`, `'clean'`, or `'unsupported'`.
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
  if (state === 'patched-v1' || state === 'patched-v2' || state === 'patched-v3' || state === 'patched-v4' || state === 'patched-v5') {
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
    text.includes('[data-dsh-ad]') &&
    text.includes('inspectQuit()')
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
