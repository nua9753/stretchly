const inhaleLength = 4000
const exhaleLength = 6000
const margin = 16

function breathAt (passed) {
  const position = passed % (inhaleLength + exhaleLength)
  const inhale = position < inhaleLength
  const length = inhale ? inhaleLength : exhaleLength
  const left = inhale ? inhaleLength - position : inhaleLength + exhaleLength - position
  return { phase: inhale ? 'inhale' : 'exhale', count: Math.ceil(left / 1000), length }
}

function circleBounds (workArea, position, size) {
  const [vertical, horizontal] = position.split('-')
  return {
    x: horizontal === 'right' ? workArea.x + workArea.width - size - margin : workArea.x + margin,
    y: vertical === 'top' ? workArea.y + margin : workArea.y + workArea.height - size - margin,
    width: size,
    height: size
  }
}

function popupBounds (workArea, icon, { width, height }) {
  const clamp = (value, start, length, size) => Math.round(Math.max(start, Math.min(value, start + length - size)))
  const isAbove = icon.y > workArea.y + workArea.height / 2
  return {
    x: clamp(icon.x + icon.width / 2 - width / 2, workArea.x + 8, workArea.width - 16, width),
    y: clamp(isAbove ? icon.y - height - 8 : icon.y + icon.height + 8, workArea.y + 8, workArea.height - 16, height),
    width,
    height
  }
}

function plainText (html = '') {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

export { breathAt, circleBounds, plainText, popupBounds }
