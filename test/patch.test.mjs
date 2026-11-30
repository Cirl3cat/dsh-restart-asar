import assert from 'node:assert/strict'
import test from 'node:test'

import { LEGACY_MARK, MARK, MARK_V1, MESSAGES, buildPatch, status, trimRegionMarkers, validatePatched } from '../lib/patch.js'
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
  assert.match(built.text, /UAC_TEXT = EXTRA\.uac/)
  assert.match(built.text, /UAC is off; enable UAC and retry\./)
  assert.match(built.text, /data-dsh-ad/)
  assert.match(built.text, /did-finish-load/)
  assert.match(built.text, /Start-Process -Verb RunAs/)
})

test('patching twice is a no-op', () => {
  const once = buildPatch(shellFixture())
  const twice = buildPatch(once.text)
  assert.equal(twice.changed, false)
  assert.equal(twice.text, once.text)
})

test('an older patch is reported as upgradeable instead of patched', () => {
  const patched = buildPatch(shellFixture()).text
  const oldMarker = patched.replace(MARK, MARK_V1)
  assert.equal(status(oldMarker), 'patched-v1')
  assert.throws(() => buildPatch(oldMarker), /restore it first/u)
  const legacy = patched.replace(MARK, LEGACY_MARK)
  assert.equal(status(legacy), 'patched-v1')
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
