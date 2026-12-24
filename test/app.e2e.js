// Opens the real app and uses it like a person would.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron as electron } from 'playwright-core'

const shots = 'test-shots'
const data = mkdtempSync(join(tmpdir(), 'dami-'))
const read = name => JSON.parse(readFileSync(join(data, name), 'utf8'))
const wait = time => new Promise(resolve => setTimeout(resolve, time))
let app, home

const find = async (name) => {
  for (let i = 0; i < 80; i++) {
    const page = app.windows().find(window => window.url().includes(`/${name}.html`))
    if (page) return page
    await wait(100)
  }
  throw new Error(`${name} did not open`)
}
const gone = async (name) => {
  for (let i = 0; i < 80; i++) {
    if (!app.windows().some(window => window.url().includes(`/${name}.html`))) return
    await wait(100)
  }
  throw new Error(`${name} did not close`)
}
const count = name => app.windows().filter(window => window.url().includes(`/${name}.html`)).length
const act = name => app.evaluate((_, name) => { globalThis.dami.act(name) }, name)
const mode = () => app.evaluate(() => globalThis.dami.engine.status.mode)

before(async () => {
  mkdirSync(shots, { recursive: true })
  writeFileSync(join(data, 'settings.json'), JSON.stringify({ miniLength: 5, longLength: 1, idle: false, sound: 'none', meetings: false, fullscreenApps: false }))
  app = await electron.launch({
    executablePath: process.env.DAMI_EXE,
    args: [...(process.env.DAMI_EXE ? [] : ['.']), `--user-data-dir=${data}`, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])],
    env: { ...process.env, DAMI_TEST: '1' }
  })
  home = await find('home')
  await home.waitForSelector('body[data-ready]')
})
after(() => app?.close())

test('home shows the countdown', async () => {
  assert.match(await home.textContent('#next'), /تا استراحت کوتاه/)
  await wait(1500)
  assert.match(await home.textContent('.clock'), /[۰-۹]+:[۰-۹]{2}/)
  await home.screenshot({ path: `${shots}/home.png` })
})

test('a mini break opens once, closes with X and plants nothing', async () => {
  await home.click('[data-act="mini"]')
  const circle = await find('circle')
  await wait(700)
  await act('mini'); await act('long')
  await wait(500)
  assert.equal(count('circle'), 1)
  assert.equal(count('long'), 0)
  await circle.screenshot({ path: `${shots}/circle.png`, omitBackground: true })
  await circle.click('#close').catch(() => {})
  await gone('circle')
  assert.equal(await mode(), 'work')
  assert.equal(await home.locator('.tree').count(), 0)
})

test('a completed mini break plants a tree', async () => {
  await act('mini')
  const circle = await find('circle')
  await circle.waitForSelector('.planted', { timeout: 9000 })
  await circle.screenshot({ path: `${shots}/circle-done.png`, omitBackground: true }).catch(() => {})
  await gone('circle')
  await home.waitForSelector('.tree')
  assert.deepEqual(Object.values(read('garden.json')), [['mini']])
})

test('a long break walks through exercises and can be postponed', async () => {
  await home.click('[data-act="long"]')
  const long = await find('long')
  await long.waitForSelector('ol li')
  await wait(500)
  const first = await long.textContent('h1')
  await long.screenshot({ path: `${shots}/long.png` })
  await long.click('#next')
  assert.notEqual(await long.textContent('h1'), first)
  await long.screenshot({ path: `${shots}/long-next.png` })
  await long.click('#postpone').catch(() => {})
  await gone('long')
  const { kind, left } = await app.evaluate(() => globalThis.dami.engine.status)
  assert.equal(kind, 'long')
  assert.ok(left > 290000 && left <= 300000)
})

test('settings are saved and applied at once', async () => {
  await home.click('[data-section="schedule"]')
  await home.click('[data-corner="top-right"]')
  await home.click('[data-key="water"]')
  await home.focus('[data-key="miniEvery"]')
  await home.keyboard.press('ArrowLeft')
  await wait(500)
  await home.screenshot({ path: `${shots}/schedule.png` })
  const saved = read('settings.json')
  assert.equal(saved.corner, 'top-right')
  assert.equal(saved.water, false)
  assert.equal(saved.miniEvery, 11)
  await act('mini')
  const circle = await find('circle')
  await wait(500)
  const x = await circle.evaluate(() => window.screenX)
  assert.ok(x > 300)
  await circle.click('#close').catch(() => {})
  await gone('circle')
  for (const name of ['exercises', 'general']) {
    await home.click(`[data-section="${name}"]`)
    await home.screenshot({ path: `${shots}/${name}.png` })
  }
})

test('a strict break has no way out', async () => {
  await home.click('[data-key="strictMini"]')
  await wait(300)
  await act('mini')
  const circle = await find('circle')
  await wait(500)
  assert.equal(await circle.isVisible('#close'), false)
  await act('close'); await act('quit')
  await wait(300)
  assert.equal(await mode(), 'break')
  await gone('circle')
  await home.click('[data-key="strictMini"]')
})

test('the tray window shows the time and pauses', async () => {
  await app.evaluate(() => { globalThis.dami.togglePopup() })
  const popup = await find('popup')
  await wait(1500)
  await popup.screenshot({ path: `${shots}/popup.png` })
  assert.match(await popup.textContent('.clock'), /[۰-۹]/)
  await popup.evaluate(() => document.querySelector('[data-act="pause"]').click())
  await wait(300)
  assert.equal(await mode(), 'paused')
  await act('pause')
  assert.equal(await mode(), 'work')
})

test('nothing was logged as an error', () => {
  const log = readFileSync(join(data, 'dami.log'), 'utf8')
  assert.doesNotMatch(log, /error|failed/)
})
