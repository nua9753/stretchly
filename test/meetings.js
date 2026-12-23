import { vi } from 'vitest'
import 'chai/register-should'
import defaultSettings from '../app/utils/defaultSettings'
import MeetingManager, { isDeviceInUseWindows, isMicrophoneInUseLinux } from '../app/utils/meetingManager'
import BreaksPlanner from '../app/breaksPlanner'

vi.mock('electron', () => ({ powerMonitor: { getSystemIdleTime: () => 0 } }))

const createSettings = (changes = {}) => {
  const store = { ...defaultSettings, naturalBreaks: false, monitorDnd: false, ...changes }
  return { get: key => store[key] }
}

const registry = (start, stop) => [
  '',
  'HKEY_CURRENT_USER\\...\\microphone\\NonPackaged',
  '    Value    REG_SZ    Allow',
  '',
  'HKEY_CURRENT_USER\\...\\microphone\\NonPackaged\\C:#app.exe',
  `    LastUsedTimeStart    REG_QWORD    ${start}`,
  `    LastUsedTimeStop    REG_QWORD    ${stop}`
].join('\r\n')

describe('meeting detection', () => {
  it('reads the Windows consent store', () => {
    isDeviceInUseWindows(registry('0x1dc0a', '0x0')).should.equal(true)
    isDeviceInUseWindows(registry('0x1dc0a', '0x1dc0b')).should.equal(false)
    isDeviceInUseWindows(registry('0x0', '0x0')).should.equal(false)
    isDeviceInUseWindows('').should.equal(false)
  })

  it('reads PulseAudio source outputs', () => {
    isMicrophoneInUseLinux('Source Output #12\n\tCorked: no\n\tapplication.name = "Firefox"').should.equal(true)
    isMicrophoneInUseLinux('Source Output #12\n\tCorked: yes\n\tapplication.name = "Firefox"').should.equal(false)
    isMicrophoneInUseLinux('Source Output #3\n\tCorked: no\n\tmedia.name = "Peak detect"').should.equal(false)
    isMicrophoneInUseLinux('').should.equal(false)
  })

  it('ends a meeting only after two clear checks', async () => {
    const answers = [true, false, true, false, false]
    const manager = new MeetingManager(createSettings({ monitorMeetings: false }), async () => answers.shift())
    const events = []
    manager.on('meetingStarted', () => events.push('started'))
    manager.on('meetingFinished', () => events.push('finished'))
    for (let i = 0; i < 4; i++) await manager.check()
    events.should.deep.equal(['started'])
    await manager.check()
    events.should.deep.equal(['started', 'finished'])
  })

  it('treats a failing check as no meeting', async () => {
    const manager = new MeetingManager(createSettings({ monitorMeetings: false }), async () => { throw new Error('no pactl') })
    await manager.check()
    manager.isInMeeting.should.equal(false)
  })
})

describe('breaks during meetings', () => {
  let planner
  let started

  const setMeeting = (inMeeting) => {
    planner.meetingManager.isInMeeting = inMeeting
    planner.meetingManager.emit(inMeeting ? 'meetingStarted' : 'meetingFinished')
  }

  beforeEach(() => {
    vi.useFakeTimers()
    planner = new BreaksPlanner(createSettings({
      monitorMeetings: false, miniBreakNotification: false, longBreakNotification: false
    }))
    started = []
    planner.on('startMiniBreak', () => started.push('mini'))
    planner.on('startLongBreak', () => started.push('long'))
    planner.nextBreak()
  })

  afterEach(() => {
    planner.clear()
    vi.useRealTimers()
  })

  it('shows an overdue break shortly after the meeting', () => {
    setMeeting(true)
    vi.advanceTimersByTime(3600000)
    started.should.deep.equal([])
    planner.isHeldForMeeting.should.equal(true)
    setMeeting(false)
    vi.advanceTimersByTime(3000)
    started.should.deep.equal(['mini'])
  })

  it('keeps the original time when the meeting was short', () => {
    vi.advanceTimersByTime(60000)
    setMeeting(true)
    vi.advanceTimersByTime(60000)
    setMeeting(false)
    vi.advanceTimersByTime(479000)
    started.should.deep.equal([])
    vi.advanceTimersByTime(1000)
    started.should.deep.equal(['mini'])
  })

  it('holds a break planned while the meeting is running', () => {
    setMeeting(true)
    planner.nextBreak()
    planner.isHeldForMeeting.should.equal(true)
    vi.advanceTimersByTime(3600000)
    started.should.deep.equal([])
  })

  it('holds the long break as a long break', () => {
    planner.nextBreak()
    planner.nextBreak()
    setMeeting(true)
    vi.advanceTimersByTime(3600000)
    setMeeting(false)
    vi.advanceTimersByTime(3000)
    started.should.deep.equal(['long'])
  })

  it('stays paused when the user paused during the meeting', () => {
    setMeeting(true)
    planner.pause(1)
    setMeeting(false)
    vi.advanceTimersByTime(3600000)
    started.should.deep.equal([])
  })
})
