import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { cornerBounds, popupBounds } from '../src/placement.js'
import { cleanSettings, readJson, writeJson } from '../src/store.js'
import { isDeviceInUse, isRecording, stretchlyNames, stretchlyStartups } from '../src/system.js'
import { breathAt, clock, exercises, pickExercises, pickIdea } from '../ui/content.js'
import { plantTree, treeSpot, weekKey } from '../ui/garden.js'
import { figures } from '../ui/art.js'

test('broken settings fall back to safe values', () => {
  const settings = cleanSettings({ miniEvery: 0, corner: 'middle', water: 'no', longAfter: 3, other: 1 })
  assert.equal(settings.miniEvery, 10)
  assert.equal(settings.corner, 'bottom-left')
  assert.equal(settings.water, true)
  assert.equal(settings.longAfter, 3)
  assert.equal('other' in settings, false)
  assert.deepEqual(cleanSettings(null), cleanSettings())
})

test('files survive damage', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'dami-')), 'a/b.json')
  assert.deepEqual(readJson(path), {})
  writeJson(path, { x: 1 }); assert.deepEqual(readJson(path), { x: 1 })
  writeFileSync(path, '{"x":'); assert.deepEqual(readJson(path), {})
})

test('reads microphone use', () => {
  const entry = (start, stop) => `\r\nHKEY_CURRENT_USER\\a\r\n    LastUsedTimeStart    REG_QWORD    ${start}\r\n    LastUsedTimeStop    REG_QWORD    ${stop}\r\n`
  assert.equal(isDeviceInUse(entry('0x1d', '0x1e') + entry('0x1d', '0x0')), true)
  assert.equal(isDeviceInUse(entry('0x1d', '0x1e')), false)
  assert.equal(isDeviceInUse(entry('0x0', '0x0')), false)
  assert.equal(isDeviceInUse(''), false)
  assert.equal(isRecording('Source Output #1\n Corked: no'), true)
  assert.equal(isRecording(''), false)
})

test('finds every Stretchly', () => {
  assert.deepEqual(stretchlyNames('"System","4"\r\n"Stretchly.exe","10"\r\n"Stretchly.exe","11"\r\n"Stretchly Farsi.exe","12"'), ['Stretchly.exe', 'Stretchly Farsi.exe'])
  assert.deepEqual(stretchlyStartups('HKEY_CURRENT_USER\\Run\r\n    electron.app.Stretchly    REG_SZ    C:\\S\\Stretchly.exe\r\n    Dami    REG_SZ    C:\\Dami.exe'), ['electron.app.Stretchly'])
})

test('places windows on the screen', () => {
  const area = { x: 100, y: 0, width: 1000, height: 700 }
  assert.deepEqual(cornerBounds(area, 'bottom-right', 200), { x: 884, y: 484, width: 200, height: 200 })
  assert.deepEqual(popupBounds(area, { x: 1080, y: 710, width: 16, height: 16 }, { width: 340, height: 470 }), { x: 752, y: 222, width: 340, height: 470 })
})

test('every exercise has a drawing and full text', () => {
  for (const [name, { title, amount, steps, care }] of Object.entries(exercises)) {
    assert.ok(figures[name] && title && amount && care && steps.length === 3, name)
  }
  assert.deepEqual(pickExercises(0, true), ['water', 'shoulder', 'neck', 'chest'])
  assert.equal(pickExercises(1, false).some(name => pickExercises(0, false).includes(name)), false)
})

test('respects switched off ideas', () => {
  for (let round = 0; round < 20; round++) {
    assert.ok(!['water', 'breathe'].includes(pickIdea(round, { water: false, breathing: false }).id))
  }
})

test('breath and clock', () => {
  assert.deepEqual(breathAt(0), { inhale: true, length: 4000, count: 4 })
  assert.deepEqual(breathAt(4000), { inhale: false, length: 6000, count: 6 })
  assert.equal(clock(65000), '۱:۰۵')
})

test('the garden week starts on Saturday', () => {
  assert.equal(weekKey(new Date(2026, 11, 25)), '2026-12-19')
  assert.equal(weekKey(new Date(2026, 11, 26)), '2026-12-26')
  assert.deepEqual(plantTree({ a: ['mini'] }, 'long', 'a'), { a: ['mini', 'long'] })
  for (let i = 0; i < 400; i++) assert.ok(treeSpot(i).x > 0 && treeSpot(i).x < 1 && treeSpot(i).y < 1)
})
