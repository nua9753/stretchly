const exercises = ['shoulder', 'neck', 'chest', 'arm', 'stand', 'eye', 'breath']

// The start moves with the day's breaks, so one long break does not repeat the previous one.
function pickExercises (offset, includeWater, count = 3) {
  const picked = Array.from({ length: count }, (_, index) => exercises[(offset * count + index) % exercises.length])
  return includeWater ? ['water', ...picked] : picked
}

function formatClock (milliseconds, locale) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  const format = (value, digits) => value.toLocaleString(locale, { minimumIntegerDigits: digits, useGrouping: false })
  return `${format(Math.floor(seconds / 60), 1)}:${format(seconds % 60, 2)}`
}

export { exercises, pickExercises, formatClock }
