import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const flag = value => ({ value, valid: input => typeof input === 'boolean' })
const range = (value, min, max) => ({ value, valid: input => Number.isInteger(input) && input >= min && input <= max })
const choice = (value, ...options) => ({ value, valid: input => options.includes(input) })

const rules = {
  miniEvery: range(10, 1, 120),
  miniLength: range(20, 5, 300),
  longAfter: range(2, 1, 10),
  longLength: range(5, 1, 60),
  corner: choice('bottom-left', 'top-left', 'top-right', 'bottom-left', 'bottom-right'),
  breathing: flag(true),
  water: flag(true),
  careTips: flag(true),
  meetings: flag(true),
  fullscreenApps: flag(true),
  idle: flag(true),
  longFull: flag(true),
  allScreens: flag(true),
  warnLong: flag(true),
  strictMini: flag(false),
  strictLong: flag(false),
  sound: choice('bell', 'bell', 'drops', 'soft', 'none'),
  openAtLogin: flag(false)
}

export const isValid = (key, value) => Object.hasOwn(rules, key) && rules[key].valid(value)

export function cleanSettings (saved = {}) {
  return Object.fromEntries(Object.entries(rules).map(([key, rule]) =>
    [key, isValid(key, saved?.[key]) ? saved[key] : rule.value]))
}

export function readJson (path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return {}
  }
}

// Written to the side first, so a crash cannot leave half a file.
export function writeJson (path, data) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(`${path}.new`, JSON.stringify(data, null, 2))
  renameSync(`${path}.new`, path)
}
