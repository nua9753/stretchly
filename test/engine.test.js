import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { Engine } from '../src/engine.js'
import { cleanSettings } from '../src/store.js'

let now, idle, busy, engine, events, settings

beforeEach(() => {
  now = 1e12; idle = 0; busy = null; events = []
  settings = cleanSettings()
  engine = new Engine({ settings, now: () => now, idle: () => idle, probe: async () => busy })
  engine.on('start', ({ kind }) => events.push(`start ${kind}`))
  engine.on('finish', ({ kind, completed }) => events.push(`${completed ? 'done' : 'closed'} ${kind}`))
  engine.on('soon', () => events.push('soon'))
})

const pass = async (seconds) => {
  for (let i = 0; i < seconds; i++) { now += 1000; await engine.tick() }
}

test('runs two mini breaks and then a long one, again and again', async () => {
  await pass(3 * 600 + 40 + 300)
  assert.deepEqual(events, ['start mini', 'done mini', 'start mini', 'done mini', 'soon', 'start long', 'done long'])
  await pass(600)
  assert.equal(events.at(-1), 'start mini')
})

test('never opens a second break over the first', async () => {
  engine.start('mini'); engine.start('long')
  assert.deepEqual(events, ['start mini'])
})

test('a closed break is not completed and the next one is a full interval away', async () => {
  engine.start('mini'); engine.finish(false); engine.finish(false)
  assert.deepEqual(events, ['start mini', 'closed mini'])
  assert.equal(engine.status.left, 600000)
})

test('waits during a meeting and starts after two clear checks', async () => {
  busy = 'meeting'
  await pass(3000)
  assert.deepEqual(events, [])
  assert.equal(engine.status.mode, 'waiting')
  busy = null
  await pass(1)
  busy = null
  await pass(11)
  assert.deepEqual(events, ['start mini'])
})

test('a one-check gap does not end the meeting', async () => {
  const answers = ['meeting', null, 'meeting', null, 'meeting']
  engine.probe = async () => answers.shift() ?? 'meeting'
  await pass(700)
  assert.deepEqual(events, [])
})

test('a slow check cannot start two breaks', async () => {
  let release
  engine.probe = () => new Promise(resolve => { release = resolve })
  await pass(599)
  now += 1000; const first = engine.tick()
  now += 1000; const second = engine.tick()
  release(null)
  await Promise.all([first, second])
  assert.deepEqual(events, ['start mini'])
})

test('pausing while a check runs stays paused', async () => {
  let release
  engine.probe = () => new Promise(resolve => { release = resolve })
  await pass(599)
  now += 1000; const tick = engine.tick()
  engine.pause(); release(null); await tick
  assert.deepEqual(events, [])
  assert.equal(engine.status.mode, 'paused')
})

test('counts time away as a rest', async () => {
  await pass(500)
  idle = 300; await pass(1200)
  assert.equal(engine.status.mode, 'away')
  assert.deepEqual(events, [])
  idle = 0; await pass(1)
  assert.equal(engine.status.left, 600000)
})

test('sitting still in a meeting is not a rest', async () => {
  busy = 'meeting'; idle = 300
  await pass(700)
  assert.equal(engine.status.mode, 'waiting')
})

test('starts again after the computer slept', async () => {
  await pass(500)
  now += 3600000; await engine.tick()
  assert.deepEqual(events, [])
  assert.equal(engine.status.left, 600000)
})

test('postpones a long break by five minutes and keeps it long', async () => {
  engine.start('long'); engine.postpone()
  await pass(300)
  assert.deepEqual(events, ['start long', 'closed long', 'soon', 'start long'])
})

test('pauses for an hour and then goes on', async () => {
  engine.pause(3600000)
  await pass(3599)
  assert.equal(engine.status.mode, 'paused')
  await pass(1)
  assert.equal(engine.status.mode, 'work')
})

test('a new interval applies at once', async () => {
  await pass(300)
  const previous = { ...settings }
  settings.miniEvery = 6; engine.settingsChanged(previous)
  assert.equal(engine.status.left, 60000)
})
