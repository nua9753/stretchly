const margin = 16

export function cornerBounds (area, corner, size) {
  const [vertical, horizontal] = corner.split('-')
  return {
    x: horizontal === 'right' ? area.x + area.width - size - margin : area.x + margin,
    y: vertical === 'top' ? area.y + margin : area.y + area.height - size - margin,
    width: size,
    height: size
  }
}

export function popupBounds (area, icon, { width, height }) {
  const clamp = (value, start, length, size) => Math.round(Math.max(start, Math.min(value, start + length - size)))
  const isAbove = icon.y > area.y + area.height / 2
  return {
    x: clamp(icon.x + icon.width / 2 - width / 2, area.x + 8, area.width - 16, width),
    y: clamp(isAbove ? icon.y - height - 8 : icon.y + icon.height + 8, area.y + 8, area.height - 16, height),
    width,
    height
  }
}

export function centered (area, share) {
  const width = Math.round(area.width * share)
  const height = Math.round(area.height * share)
  return {
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + (area.height - height) / 2),
    width,
    height
  }
}
