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

function plainText (html = '') {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

export { breathAt, circleBounds, plainText }
