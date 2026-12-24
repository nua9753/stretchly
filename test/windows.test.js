import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { copyFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { closeStretchly, findStretchly, whatIsBusy } from '../src/system.js'

// Changes the registry, so it only runs on a throwaway build machine.
const options = { skip: process.platform !== 'win32' || !process.env.CI }
const reg = (...args) => execFileSync('reg', args, { stdio: 'pipe' }).toString()
const run = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'

test('sees a running microphone and nothing else', options, async () => {
  const problems = []
  const key = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\microphone\\NonPackaged\\dami-test'
  const ask = () => whatIsBusy({ meetings: true, fullscreenApps: true }, message => problems.push(message))
  assert.equal(await ask(), null)
  reg('add', key, '/v', 'LastUsedTimeStart', '/t', 'REG_QWORD', '/d', '100', '/f')
  reg('add', key, '/v', 'LastUsedTimeStop', '/t', 'REG_QWORD', '/d', '0', '/f')
  assert.equal(await ask(), 'meeting')
  reg('delete', key, '/f')
  assert.equal(await ask(), null)
  assert.deepEqual(problems, [])
})

test('closes Stretchly and removes it from startup', options, async () => {
  const path = join(mkdtempSync(join(tmpdir(), 'old-')), 'Stretchly.exe')
  copyFileSync('C:\\Windows\\System32\\PING.EXE', path)
  spawn(path, ['-t', '127.0.0.1'], { stdio: 'ignore' }).unref()
  reg('add', run, '/v', 'electron.app.Stretchly', '/d', path, '/f')
  await new Promise(resolve => setTimeout(resolve, 1500))
  assert.deepEqual(await findStretchly(), ['Stretchly.exe'])
  assert.equal(await closeStretchly(), true)
  assert.throws(() => reg('query', run, '/v', 'electron.app.Stretchly'))
})
