import { EventEmitter } from 'node:events'

const minute = 60000
export const awayLimit = 5 * minute
const busyRetry = 5000
const warnBefore = 30000

// The only clock of the app. It is always in exactly one mode:
// work -> (waiting) -> break -> work, or paused. So two breaks can never overlap.
export class Engine extends EventEmitter {
  constructor ({ settings, now = Date.now, idle = () => 0, probe = async () => null }) {
    super()
    Object.assign(this, { settings, now, idle, probe })
    this.minisDone = 0
    this.last = now()
    this.probing = false
    this.nextProbe = 0
    this.work()
  }

  get nextKind () {
    return this.minisDone >= this.settings.longAfter ? 'long' : 'mini'
  }

  get interval () {
    return this.settings.miniEvery * minute
  }

  work (remaining = this.interval) {
    this.mode = 'work'
    this.remaining = remaining
    this.total = remaining
    this.away = false
    this.awayChecked = false
    this.warned = false
    this.reason = null
    this.clearProbes = 0
    this.current = null
    this.emit('change')
  }

  async tick () {
    const now = this.now()
    const passed = Math.max(0, now - this.last)
    this.last = now

    if (this.mode === 'paused') {
      if (this.pausedUntil && now >= this.pausedUntil) this.resume()
    } else if (this.mode === 'break') {
      if (now >= this.current.endsAt) this.finish(true)
    } else if (passed >= awayLimit) {
      this.rested()
    } else {
      await this.tickWork(passed, now)
    }
    this.emit('tick')
  }

  async tickWork (passed, now) {
    const isIdle = this.settings.idle && this.idle() * 1000 >= awayLimit
    if (this.away) {
      if (!isIdle) this.rested()
      return
    }
    if (isIdle && !this.awayChecked) {
      this.awayChecked = true
      // Sitting still in a call or a film is not a rest.
      if (!await this.askBusy() && this.mode !== 'break' && this.mode !== 'paused') {
        this.away = true
        this.mode = 'work'
        this.emit('change')
        return
      }
    }
    if (!isIdle) this.awayChecked = false

    this.remaining = Math.max(0, this.remaining - passed)
    if (this.nextKind === 'long' && !this.warned && this.remaining <= warnBefore && this.remaining > 0) {
      this.warned = true
      this.emit('soon')
    }
    if (this.remaining === 0 && now >= this.nextProbe) await this.tryBreak(now)
  }

  async askBusy () {
    if (this.probing) return true
    this.probing = true
    try {
      return await this.probe()
    } catch {
      return null
    } finally {
      this.probing = false
    }
  }

  async tryBreak (now) {
    if (this.probing) return
    const reason = await this.askBusy()
    if (!['work', 'waiting'].includes(this.mode) || this.remaining > 0) return
    if (reason) {
      this.mode = 'waiting'
      this.reason = reason
      this.clearProbes = 0
      this.nextProbe = now + busyRetry
      this.emit('change')
      return
    }
    // Two clear answers in a row, so a short gap in a call does not count as its end.
    if (this.mode === 'waiting' && ++this.clearProbes < 2) {
      this.nextProbe = now + busyRetry
      return
    }
    this.start(this.nextKind)
  }

  start (kind) {
    if (this.mode === 'break') return
    const startedAt = this.now()
    const length = kind === 'long' ? this.settings.longLength * minute : this.settings.miniLength * 1000
    this.mode = 'break'
    this.away = false
    this.nextProbe = 0
    this.current = { kind, startedAt, endsAt: startedAt + length }
    this.emit('start', this.current)
    this.emit('change')
  }

  finish (completed) {
    if (this.mode !== 'break') return
    const { kind } = this.current
    this.minisDone = kind === 'long' ? 0 : this.minisDone + 1
    this.emit('finish', { kind, completed })
    this.work()
  }

  postpone () {
    if (this.mode !== 'break') return
    const { kind } = this.current
    this.emit('finish', { kind, completed: false })
    if (kind === 'long') this.minisDone = Math.max(this.minisDone, this.settings.longAfter)
    this.work(5 * minute)
  }

  rested () {
    this.minisDone = 0
    this.work()
  }

  pause (length = null) {
    if (this.mode === 'break') this.finish(false)
    this.mode = 'paused'
    this.pausedUntil = length ? this.now() + length : null
    this.emit('change')
  }

  resume () {
    if (this.mode === 'paused') this.work()
  }

  settingsChanged (previous) {
    if (this.mode === 'work' && previous.miniEvery !== this.settings.miniEvery) {
      const passed = Math.max(0, previous.miniEvery * minute - this.remaining)
      this.remaining = Math.max(1000, this.interval - passed)
      this.total = this.interval
    }
    this.emit('change')
  }

  get status () {
    return {
      mode: this.away ? 'away' : this.mode,
      reason: this.reason,
      kind: this.mode === 'break' ? this.current.kind : this.nextKind,
      left: this.mode === 'break' ? Math.max(0, this.current.endsAt - this.now()) : this.remaining,
      total: this.mode === 'break' ? this.current.endsAt - this.current.startedAt : this.total
    }
  }
}
