import assert from 'node:assert/strict'
import test from 'node:test'

import { LEGACY_MARK, MARK, MARK_V1, MARK_V2, MARK_V3, MARK_V4, MARK_V5, MARK_V6, MARK_V7, MARK_V8, MARK_V9, MESSAGES, buildPatch, status, trimRegionMarkers, validatePatched } from '../lib/patch.js'
import { shellFixture, unknownFixture } from './fixture.mjs'

test('stock fixture is recognised as clean', () => {
  assert.equal(status(shellFixture()), 'clean')
})

test('buildPatch inserts both entries, keeps the byte length, and validates', () => {
  const source = shellFixture()
  const built = buildPatch(source)
  assert.equal(built.changed, true)
  assert.equal(Buffer.byteLength(built.text, 'utf8'), Buffer.byteLength(source, 'utf8'))
  assert.equal(status(built.text), 'patched')
  assert.equal(validatePatched(built.text), true)
  assert.equal(built.text.split(MARK).length - 1, 1)
  assert.match(built.text, /label: currentDesktopLocale\(\)\.messages\.restartApplication/)
  assert.match(built.text, /messages\.restartApplication \+ " " \+ messages\.aboutProduct/)
  assert.match(built.text, /restart: \(\) => \{ void restartApplication\("normal"\); \}/)
  assert.match(built.text, /restartAdmin: \(\) => \{ void restartApplication\("admin"\); \}/)
  // Menu order: restart -> restart (administrator) -> quit.
  const menu = built.text.slice(built.text.indexOf('...hideCommands'))
  const normal = menu.indexOf('restartApplication("normal")')
  const admin = menu.indexOf('restartApplication("admin")')
  assert.ok(normal !== -1 && normal < admin, 'normal restart must precede the administrator one')
  assert.ok(admin < menu.indexOf('role: "quit"'), 'both restart entries must precede Quit')
  // Tray: four labels with a separator between the two restart entries.
  const tray = built.text.slice(built.text.indexOf('tray.setContextMenu'))
  assert.match(tray, /this\.options\.restart\(\)/)
  assert.match(tray, /this\.options\.restartAdmin\(\)/)
  assert.ok(tray.indexOf('this.options.restart()') < tray.indexOf('this.options.restartAdmin()'))
  assert.equal(tray.split('{ type: "separator" }').length - 1, 3)
  // Localised administrator suffix: loaded from the plugin-written messages file.
  assert.match(built.text, /const adminSuffix = \(id\)/)
  assert.match(built.text, /EXTRA\.suffix/)
  assert.match(built.text, /messages\.json/)
  assert.equal(MESSAGES.suffix.zh, '（管理员）')
  assert.equal(MESSAGES.suffix.en, ' (administrator)')
  assert.equal(MESSAGES.uac.zh.startsWith('UAC'), true)
  // UAC-off explanation and the sidebar badge hook.
  assert.match(built.text, /EXTRA\.uac \?\? \{\}/)
  assert.match(built.text, /UAC is off; enable UAC and retry\./)
  // Badge: 13px italic, still the inherited shell font, no baseline nudge,
  // re-mounted through a sidebar observer instead of a 1 s poll.
  assert.match(built.text, /\[data-dsh-ad\]\{font-size:13px;font-style:italic/)
  assert.doesNotMatch(built.text, /top:\s*2px/, 'the badge keeps the brand row\'s natural centring')
  assert.doesNotMatch(built.text, /font-family/, 'the badge must inherit the shell font')
  assert.match(built.text, /new MutationObserver\(a\)/)
  assert.match(built.text, /s\.title="DeepSeek Harness is running as administrator"/)
  assert.doesNotMatch(built.text, /setInterval\(a,1e3\)/, 'the 1 s polling loop is gone')
  assert.match(built.text, /did-finish-load/)
  // Standard-user restart: a one-shot scheduled task runs an inline PowerShell
  // with the interactive token. The helper starts the app through explorer.exe:
  // the app attaches to its parent's console for its log output, so a
  // helper-created app would keep that console window alive and closing it
  // would kill the app. The older wscript + VBS helper baked the install path
  // into a file, which broke on machines whose install folder is not named
  // after the exe.
  assert.match(built.text, /\(mode === "admin" \? "Start-Process " : "explorer\.exe "\)/)
  assert.match(built.text, /RegisterTaskDefinition/)
  assert.match(built.text, /Principal\.LogonType=3/)
  assert.match(built.text, /WindowsPowerShell/)
  assert.match(built.text, /dsh-restart-asar-relaunch/)
  assert.doesNotMatch(built.text, /wscript/i)
  assert.doesNotMatch(built.text, /relaunch-normal\.vbs/)
  // Both directions relaunch the process that is actually running, never a path
  // derived from the install folder name.
  assert.match(built.text, /const exe = process\.execPath;/)
  assert.match(built.text, /const name = psLiteral\(basename\(exe\)\.replace\(\/\\\.exe\$\/iu, ""\)\);/)
  assert.match(built.text, /"explorer\.exe "\) \+ psLiteral\(exe\)/)
  // Administrator restart: one inline elevated PowerShell, no helper files.
  assert.match(built.text, /Start-Process -Verb RunAs/)
  assert.match(built.text, /-EncodedCommand/)
  assert.doesNotMatch(built.text, /relaunch-admin\./)
  // A refused task explains itself instead of relaunching elevated, so
  // "Restart" can never quietly keep the Admin badge.
  assert.match(built.text, /EXTRA\.fail/)
  assert.equal(MESSAGES.fail.zh.startsWith('无法以普通权限重启'), true)
})

test('patching twice is a no-op', () => {
  const once = buildPatch(shellFixture())
  const twice = buildPatch(once.text)
  assert.equal(twice.changed, false)
  assert.equal(twice.text, once.text)
})

test('an older patch is reported as upgradeable instead of patched', () => {
  const patched = buildPatch(shellFixture()).text
  const rev9 = patched.replace(MARK, MARK_V9)
  assert.equal(status(rev9), 'patched-v9')
  const rev8 = patched.replace(MARK, MARK_V8)
  assert.equal(status(rev8), 'patched-v8')
  const rev7 = patched.replace(MARK, MARK_V7)
  assert.equal(status(rev7), 'patched-v7')
  const rev6 = patched.replace(MARK, MARK_V6)
  assert.equal(status(rev6), 'patched-v6')
  const rev5 = patched.replace(MARK, MARK_V5)
  assert.equal(status(rev5), 'patched-v5')
  const rev4 = patched.replace(MARK, MARK_V4)
  assert.equal(status(rev4), 'patched-v4')
  const rev3 = patched.replace(MARK, MARK_V3)
  assert.equal(status(rev3), 'patched-v3')
  const rev2 = patched.replace(MARK, MARK_V2)
  assert.equal(status(rev2), 'patched-v2')
  const rev1 = patched.replace(MARK, MARK_V1)
  assert.equal(status(rev1), 'patched-v1')
  const legacy = patched.replace(MARK, LEGACY_MARK)
  assert.equal(status(legacy), 'patched-v1')
  assert.throws(() => buildPatch(rev9), /restore it first/u)
  assert.throws(() => buildPatch(rev8), /restore it first/u)
  assert.throws(() => buildPatch(rev7), /restore it first/u)
  assert.throws(() => buildPatch(rev6), /restore it first/u)
  assert.throws(() => buildPatch(rev5), /restore it first/u)
  assert.throws(() => buildPatch(rev4), /restore it first/u)
  assert.throws(() => buildPatch(rev3), /restore it first/u)
  assert.throws(() => buildPatch(rev2), /restore it first/u)
  assert.throws(() => buildPatch(rev1), /restore it first/u)
})

test('unknown shell layouts are refused without producing text', () => {
  const source = unknownFixture()
  assert.equal(status(source), 'unsupported')
  assert.throws(() => buildPatch(source), /layout is not the expected desktop shell/u)
})

test('region markers are dropped only as needed', () => {
  const text = '//#region a\nx\n//#endregion\n//#region b\ny\n//#endregion\n'
  const trimmed = trimRegionMarkers(text, 10)
  assert.equal(trimmed.freed >= 10, true)
  assert.equal(trimmed.text.includes('//#region a'), false)
  assert.equal(trimmed.text.includes('//#region b'), true)
  assert.equal(trimmed.text.includes('x'), true)
})

test('generated code stays syntactically valid JS', async () => {
  const { writeFileSync, rmSync } = await import('node:fs')
  const { execFileSync } = await import('node:child_process')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { text } = buildPatch(shellFixture())
  const file = join(tmpdir(), `dsh-restart-fixture-${String(process.pid)}.mjs`)
  writeFileSync(file, text)
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'ignore' })
  } finally {
    rmSync(file, { force: true })
  }
})
