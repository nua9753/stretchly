const maxWeeks = 8

function weekKey (date = new Date(), firstDay = 6) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  start.setDate(start.getDate() - (start.getDay() - firstDay + 7) % 7)
  const pad = value => String(value).padStart(2, '0')
  return `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`
}

function plantTree (weeks, type, key) {
  const planted = { ...weeks, [key]: [...(weeks[key] || []), type] }
  return Object.fromEntries(Object.entries(planted).sort().slice(-maxWeeks))
}

const hills = [
  { base: 0.62, height: 0.043, wave: 6.4, shift: 0.6 },
  { base: 0.733, height: 0.04, wave: 5.65, shift: 2.4 },
  { base: 0.853, height: 0.033, wave: 5.05, shift: 4.4 }
]

function hillTop (hill, x) {
  const { base, height, wave, shift } = hills[hill]
  return base + height * Math.sin(x * wave + shift)
}

// Every tree keeps its place as more are planted; positions are 0-1 of the scene.
function treeSpot (index) {
  const hill = Math.floor(3 * ((0.7 + index * 0.5698402910) % 1))
  const x = 0.03 + 0.94 * ((0.37 + index * 0.6180339887) % 1)
  const depth = (index * 0.7548776662) % 1
  const room = hill === 2 ? 0.1 : 0.05
  return {
    x,
    y: hillTop(hill, x) + 0.008 + depth * room,
    scale: [0.55, 0.75, 1][hill] * (0.9 + depth * 0.25)
  }
}

export { weekKey, plantTree, hills, hillTop, treeSpot }
