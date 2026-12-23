import EventEmitter from 'events'
import log from 'electron-log/main.js'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)
const consentStore = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore'

// Windows records when each app started and stopped using a device; a zero stop time means it is still in use.
function isDeviceInUseWindows (registryOutput) {
  return registryOutput.split(/\r?\n(?=HKEY_)/).some(entry => {
    const start = entry.match(/LastUsedTimeStart\s+REG_QWORD\s+0x([0-9a-f]+)/i)
    const stop = entry.match(/LastUsedTimeStop\s+REG_QWORD\s+0x([0-9a-f]+)/i)
    return Boolean(start && stop) && parseInt(start[1], 16) !== 0 && parseInt(stop[1], 16) === 0
  })
}

// Volume meters also open the microphone, so they are not counted as a meeting.
function isMicrophoneInUseLinux (sourceOutputs) {
  return sourceOutputs.split(/(?=Source Output #)/)
    .filter(entry => entry.startsWith('Source Output #'))
    .some(entry => !/Corked:\s*yes/i.test(entry) && !/peak detect|pavucontrol/i.test(entry))
}

// reg exits with 1 when the key does not exist, so no app has used the device yet.
async function readConsentStore (device) {
  try {
    const { stdout } = await run('reg', ['query', `${consentStore}\\${device}`, '/s'], { windowsHide: true })
    return stdout
  } catch (error) {
    if (error.code === 1) return ''
    throw error
  }
}

async function detectMeeting (platform = process.platform) {
  if (platform === 'win32') {
    const outputs = await Promise.all(['microphone', 'webcam'].map(readConsentStore))
    return outputs.some(isDeviceInUseWindows)
  }
  if (platform === 'linux') {
    const { stdout } = await run('pactl', ['list', 'source-outputs'], { env: { ...process.env, LC_ALL: 'C' } })
    return isMicrophoneInUseLinux(stdout)
  }
  return false
}

class MeetingManager extends EventEmitter {
  constructor (settings, detect = detectMeeting) {
    super()
    this.settings = settings
    this.detect = detect
    this.timer = null
    this.isInMeeting = false
    this.clearChecks = 0
    this.errorLogged = false
    if (settings.get('monitorMeetings')) {
      this.start()
    }
  }

  start () {
    if (this.timer) return
    this.timer = setInterval(() => this.check(), this.settings.get('monitorMeetingsCheckInterval'))
    log.info('Stretchly: starting meeting monitoring')
    if (process.platform === 'darwin') {
      log.info('Stretchly: meeting detection is not supported on macOS, yet')
    }
  }

  stop () {
    if (!this.timer) return
    clearInterval(this.timer)
    this.timer = null
    this.isInMeeting = false
    this.clearChecks = 0
    log.info('Stretchly: stopping meeting monitoring')
  }

  async check () {
    const timer = this.timer
    let inMeeting = false
    try {
      inMeeting = await this.detect()
    } catch (error) {
      if (!this.errorLogged) {
        log.error('Stretchly: meeting detection error:', error)
        this.errorLogged = true
      }
    }
    if (timer !== this.timer) return

    if (inMeeting) {
      this.clearChecks = 0
      if (!this.isInMeeting) {
        this.isInMeeting = true
        this.emit('meetingStarted')
      }
    } else if (this.isInMeeting) {
      // Two clear checks in a row, so switching microphones does not end the meeting.
      this.clearChecks += 1
      if (this.clearChecks >= 2) {
        this.clearChecks = 0
        this.isInMeeting = false
        this.emit('meetingFinished')
      }
    }
  }
}

export { isDeviceInUseWindows, isMicrophoneInUseLinux, detectMeeting }
export default MeetingManager
