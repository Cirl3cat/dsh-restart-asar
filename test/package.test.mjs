/**
 * Packaging guards: a byte order mark in `package.json` makes the strict JSON
 * parser the DSH plugin manager uses throw, and the whole bundle then silently
 * fails to load — the shell keeps its old patch while no helper is refreshed.
 * That is exactly how 0.3.4 broke, so the shipped JSON files are checked here.
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const BOM = Buffer.from([0xef, 0xbb, 0xbf])

test('shipped JSON files carry no byte order mark', () => {
  for (const name of ['package.json', 'locale/en.json', 'locale/zh.json']) {
    const bytes = readFileSync(join(ROOT, name))
    assert.equal(
      bytes.subarray(0, 3).equals(BOM),
      false,
      `${name} starts with a BOM; JSON.parse rejects it and the plugin never loads`,
    )
  }
})

test('package.json parses as UTF-8 JSON and keeps the bundle entry points', () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
  assert.equal(manifest.name, 'dsh-restart-asar')
  assert.equal(manifest.type, 'module')
  assert.equal(manifest.main, 'index.js')
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/u)
})
