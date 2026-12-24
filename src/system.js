import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = async (file, args) => (await promisify(execFile)(file, args, { windowsHide: true, timeout: 10000 })).stdout
const isWindows = process.platform === 'win32'
const devices = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore'
const startup = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'

// reg exits with 1 when a key does not exist.
const readRegistry = async (...args) => {
  try {
    return await run('reg', ['query', ...args])
  } catch (error) {
    if (error.code === 1) return ''
    throw error
  }
}

// Windows writes a zero stop time while an app is still using the device.
export function isDeviceInUse (output) {
  return output.split(/\r?\n(?=HKEY_)/).some(entry => {
    const time = name => parseInt(entry.match(new RegExp(`${name}\\s+REG_QWORD\\s+0x([0-9a-f]+)`, 'i'))?.[1], 16)
    return time('LastUsedTimeStart') > 0 && time('LastUsedTimeStop') === 0
  })
}

export function isRecording (output) {
  return output.split(/(?=Source Output #)/).some(entry =>
    entry.startsWith('Source Output #') && !/Corked:\s*yes|peak detect|pavucontrol/i.test(entry))
}

async function isInMeeting () {
  if (isWindows) {
    const outputs = await Promise.all(['microphone', 'webcam'].map(name => readRegistry(`${devices}\\${name}`, '/s')))
    return outputs.some(isDeviceInUse)
  }
  return process.platform === 'linux' && isRecording(await run('pactl', ['list', 'source-outputs']))
}

const askShell = `$s = 0
Add-Type -Namespace Dami -Name Shell -MemberDefinition '[DllImport("shell32.dll")] public static extern int SHQueryUserNotificationState(out int state);'
[void][Dami.Shell]::SHQueryUserNotificationState([ref]$s)
$s`

// 2: a full screen app, 3: a full screen game, 4: presentation mode.
async function isFullscreen () {
  if (!isWindows) return false
  return ['2', '3', '4'].includes((await run('powershell', ['-NoProfile', '-NonInteractive', '-Command', askShell])).trim())
}

export async function whatIsBusy (settings, log = () => {}) {
  const check = async (enabled, test, reason) => {
    try {
      return enabled && await test() ? reason : null
    } catch (error) {
      log(`${reason} check failed: ${error.message}`)
      return null
    }
  }
  return await check(settings.meetings, isInMeeting, 'meeting') ||
    await check(settings.fullscreenApps, isFullscreen, 'fullscreen')
}

export const stretchlyNames = (tasks) =>
  [...new Set([...tasks.matchAll(/^"(Stretchly[^"]*\.exe)"/gim)].map(match => match[1]))]

export const stretchlyStartups = (output) =>
  output.split(/\r?\n/).filter(line => /stretchly/i.test(line)).map(line => line.trim().split(/\s{2,}REG_/)[0])

export async function findStretchly () {
  return isWindows ? stretchlyNames(await run('tasklist', ['/FO', 'CSV', '/NH'])) : []
}

export async function closeStretchly () {
  for (const name of await findStretchly()) await run('taskkill', ['/F', '/T', '/IM', name]).catch(() => {})
  for (const name of stretchlyStartups(await readRegistry(startup))) {
    await run('reg', ['delete', startup, '/v', name, '/f']).catch(() => {})
  }
  return (await findStretchly()).length === 0
}
