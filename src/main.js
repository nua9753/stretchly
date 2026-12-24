import { app, BrowserWindow, ipcMain, Menu, nativeImage, Notification, powerMonitor, screen, shell, Tray } from 'electron'
import { appendFileSync, mkdirSync, statSync, unlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Engine } from './engine.js'
import { centered, cornerBounds, popupBounds } from './placement.js'
import { cleanSettings, isValid, readJson, writeJson } from './store.js'
import { closeStretchly, findStretchly, whatIsBusy } from './system.js'
import { pickExercises, pickIdea } from '../ui/content.js'
import { plantTree, weekKey } from '../ui/garden.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const popupSize = { width: 340, height: 500 }
const goodbyeTime = 1900

let engine, settings, weeks, history, tray, home, popup
let breakWindows = []
let breakInfo = null
let popupHiddenAt = 0
let stretchly = []
let isQuitting = false

const file = name => join(app.getPath('userData'), name)

function log (message) {
  try {
    mkdirSync(dirname(file('dami.log')), { recursive: true })
    if ((statSync(file('dami.log'), { throwIfNoEntry: false })?.size ?? 0) > 500000) unlinkSync(file('dami.log'))
    appendFileSync(file('dami.log'), `${new Date().toISOString()} ${message}\n`)
  } catch {}
}

function send (window, name, data) {
  if (window && !window.isDestroyed()) window.webContents.send(name, data)
}

function createWindow (page, options) {
  const window = new BrowserWindow({
    show: false,
    autoHideMenuBar: true,
    title: 'دمی',
    icon: join(root, 'build/icon.png'),
    ...options,
    webPreferences: { preload: join(root, 'src/preload.cjs'), backgroundThrottling: false }
  })
  window.removeMenu()
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', event => event.preventDefault())
  window.loadFile(join(root, `ui/${page}.html`), options.query ? { query: options.query } : {})
  return window
}

function showHome (section) {
  if (home) {
    if (section) send(home, 'section', section)
    if (home.isMinimized()) home.restore()
    home.show()
    home.focus()
    return
  }
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  home = createWindow('home', {
    width: Math.min(1000, workArea.width),
    height: Math.min(740, workArea.height),
    minWidth: Math.min(820, workArea.width),
    minHeight: Math.min(560, workArea.height),
    backgroundColor: '#FFFFFF',
    query: { section: section ?? 'home' }
  })
  home.once('ready-to-show', () => home.show())
  home.on('closed', () => { home = null })
  checkStretchly()
}

function togglePopup () {
  // A click on the icon first takes focus from the open popup and hides it.
  if (Date.now() - popupHiddenAt < 300) return
  if (popup) {
    showPopup()
    return
  }
  popup = createWindow('popup', {
    ...popupSize, frame: false, resizable: false, skipTaskbar: true, alwaysOnTop: true, backgroundColor: '#FFFFFF'
  })
  popup.once('ready-to-show', showPopup)
  popup.on('blur', hidePopup)
  popup.on('closed', () => { popup = null })
}

function showPopup () {
  const icon = tray.getBounds()
  popup.setBounds(popupBounds(screen.getDisplayMatching(icon).workArea, icon, popupSize))
  send(popup, 'status', engine.status)
  popup.show()
  popup.focus()
}

function hidePopup () {
  if (!popup?.isVisible()) return
  popupHiddenAt = Date.now()
  popup.hide()
}

function openBreak ({ kind, startedAt, endsAt }) {
  closeBreak()
  hidePopup()
  const isLong = kind === 'long'
  const round = history[kind]++
  writeJson(file('history.json'), history)
  breakInfo = {
    kind,
    startedAt,
    endsAt,
    strict: isLong ? settings.strictLong : settings.strictMini,
    idea: isLong ? null : pickIdea(round, settings),
    steps: isLong ? pickExercises(round, settings.water) : null
  }
  log(`${kind} break started`)
  const active = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  if (isLong) {
    const others = settings.allScreens ? screen.getAllDisplays().filter(({ id }) => id !== active.id) : []
    for (const display of others) openLong(display, true)
    openLong(active, false)
  } else {
    openCircle(active)
  }
}

function openCircle (display) {
  const window = createWindow('circle', {
    ...cornerBounds(display.workArea, settings.corner, breakInfo.idea.id === 'breathe' ? 260 : 200),
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    focusable: false,
    skipTaskbar: true
  })
  window.setAlwaysOnTop(true, 'screen-saver')
  window.once('ready-to-show', () => window.showInactive())
  keepUntilFinished(window)
}

function openLong (display, isBlank) {
  const isFull = isBlank || settings.longFull
  const window = createWindow('long', {
    ...(isFull ? display.bounds : centered(display.workArea, 0.85)),
    frame: false,
    resizable: false,
    minimizable: false,
    skipTaskbar: true,
    focusable: !isBlank,
    backgroundColor: isBlank ? '#DCE6F2' : '#FFFFFF',
    query: { blank: isBlank ? '1' : '' }
  })
  window.setAlwaysOnTop(true, 'screen-saver')
  window.once('ready-to-show', () => isBlank ? window.showInactive() : window.show())
  keepUntilFinished(window)
}

function keepUntilFinished (window) {
  breakWindows.push(window)
  window.on('close', event => {
    if (isQuitting || !breakWindows.includes(window)) return
    event.preventDefault()
    if (!breakInfo?.strict) engine.finish(false)
  })
}

function closeBreak (delay = 0) {
  const closing = breakWindows
  breakWindows = []
  const close = () => closing.forEach(window => { if (!window.isDestroyed()) window.destroy() })
  if (delay) setTimeout(close, delay)
  else close()
}

function finishBreak ({ kind, completed }) {
  log(`${kind} break ${completed ? 'completed' : 'closed'}`)
  if (!completed) {
    closeBreak()
    return
  }
  weeks = plantTree(weeks, kind, weekKey())
  writeJson(file('garden.json'), weeks)
  breakWindows.forEach((window, index) => send(window, 'finished', { kind, sound: index === breakWindows.length - 1 ? settings.sound : 'none' }))
  send(home, 'trees', trees())
  closeBreak(goodbyeTime)
}

const trees = () => weeks[weekKey()] ?? []

function warnLong () {
  if (!settings.warnLong || !Notification.isSupported()) return
  new Notification({ title: 'دمی', body: 'نیم دقیقه‌ی دیگر وقت استراحت بلند است.', silent: true }).show()
}

function setSetting (key, value) {
  if (!isValid(key, value)) return settings
  const previous = { ...settings }
  settings[key] = value
  writeJson(file('settings.json'), settings)
  if (key === 'openAtLogin') setLogin(value)
  engine.settingsChanged(previous)
  send(home, 'settings', settings)
  return settings
}

function setLogin (openAtLogin) {
  if (!app.isPackaged) return
  app.setLoginItemSettings({
    openAtLogin,
    path: process.env.PORTABLE_EXECUTABLE_FILE ?? process.execPath,
    args: ['--hidden']
  })
}

async function checkStretchly () {
  try {
    stretchly = await findStretchly()
  } catch (error) {
    log(`Stretchly check failed: ${error.message}`)
  }
  send(home, 'stretchly', stretchly.length > 0 ? 'open' : null)
}

const actions = {
  mini: () => engine.start('mini'),
  long: () => engine.start('long'),
  close: () => { if (!breakInfo?.strict) engine.finish(false) },
  postpone: () => { if (!breakInfo?.strict) engine.postpone() },
  pause: () => engine.mode === 'paused' ? engine.resume() : engine.pause(3600000),
  reset: () => engine.rested(),
  home: () => showHome('home'),
  exercises: () => showHome('exercises'),
  settings: () => showHome('schedule'),
  closeStretchly: async () => {
    const isClosed = await closeStretchly()
    log(`closing Stretchly: ${isClosed}`)
    send(home, 'stretchly', isClosed ? 'closed' : 'failed')
  },
  apps: () => shell.openExternal('ms-settings:appsfeatures'),
  quit: () => app.quit()
}
const allowedInBreak = ['close', 'postpone', 'home', 'exercises', 'settings', 'closeStretchly', 'apps']

function act (name) {
  if (!Object.hasOwn(actions, name)) return
  if (engine.mode === 'break' && !allowedInBreak.includes(name) && breakInfo?.strict) return
  if (engine.mode === 'break' && ['mini', 'long', 'reset'].includes(name)) return
  if (!['close', 'postpone'].includes(name)) hidePopup()
  return actions[name]()
}

function createTray () {
  tray = new Tray(nativeImage.createFromPath(join(root, 'build/tray.png')))
  const menu = Menu.buildFromTemplate([
    { label: 'باز کردن دمی', click: () => act('home') },
    { label: 'استراحت کوتاه', click: () => act('mini') },
    { label: 'استراحت بلند', click: () => act('long') },
    { type: 'separator' },
    { label: 'خروج', click: () => act('quit') }
  ])
  tray.on('click', togglePopup)
  if (process.platform === 'win32') tray.on('right-click', () => tray.popUpContextMenu(menu))
  else tray.setContextMenu(menu)
}

const tooltips = { paused: 'دمی: متوقف شده', waiting: 'دمی: استراحت منتظر است', away: 'دمی: خوش بگذرد', break: 'دمی: وقت استراحت' }

function updateTray () {
  const { mode, left, kind } = engine.status
  const minutes = Math.ceil(left / 60000).toLocaleString('fa-IR')
  tray.setToolTip(tooltips[mode] ?? `دمی: استراحت ${kind === 'long' ? 'بلند' : 'کوتاه'} تا ${minutes} دقیقه‌ی دیگر`)
}

function start () {
  settings = cleanSettings(readJson(file('settings.json')))
  weeks = readJson(file('garden.json'))
  history = { mini: 0, long: 0, ...readJson(file('history.json')) }
  engine = new Engine({
    settings,
    idle: () => powerMonitor.getSystemIdleTime(),
    probe: () => whatIsBusy(settings, log)
  })
  createTray()
  engine.on('start', openBreak)
  engine.on('finish', finishBreak)
  engine.on('soon', warnLong)
  engine.on('change', () => {
    updateTray()
    log(`mode ${engine.status.mode}${engine.status.reason ? ` (${engine.status.reason})` : ''}`)
  })
  engine.on('tick', () => {
    for (const window of [home, popup]) {
      if (window && !window.isDestroyed() && window.isVisible()) window.webContents.send('status', engine.status)
    }
  })
  setInterval(() => engine.tick(), 1000)
  setInterval(updateTray, 20000)
  updateTray()

  ipcMain.handle('state', () => ({
    settings, status: engine.status, trees: trees(), breakInfo, version: app.getVersion(), stretchly: stretchly.length > 0 ? 'open' : null
  }))
  ipcMain.handle('set', (_event, key, value) => setSetting(key, value))
  ipcMain.handle('act', (_event, name) => act(name))

  log(`Dami ${app.getVersion()} started`)
  if (process.env.DAMI_TEST) globalThis.dami = { act, engine, togglePopup, isBreakOpen: () => breakWindows.length }
  if (!process.argv.includes('--hidden')) showHome()
}

if (app.requestSingleInstanceLock()) {
  app.setAppUserModelId('ir.dami.app')
  app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
  app.on('second-instance', () => { if (engine) showHome() })
  app.on('window-all-closed', () => {})
  app.on('before-quit', () => { isQuitting = true })
  process.on('uncaughtException', error => log(`error ${error.stack}`))
  process.on('unhandledRejection', error => log(`error ${error?.stack ?? error}`))
  app.whenReady().then(start)
} else {
  app.quit()
}
