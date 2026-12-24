import { desk, figures, icons, trees as treeArt } from './art.js'
import { exercises, fa, sitTips } from './content.js'
import { hills, hillTop, treeSpot } from './garden.js'
import { showStatus } from './sun.js'
import { play } from './sound.js'

const find = selector => document.querySelector(selector)
const all = selector => document.querySelectorAll(selector)
const colors = ['#A9BEDB', '#7F9CC6', '#3C5A8C']
let { settings, status, trees, version, stretchly } = await window.dami.state()

const element = (tag, text = '') => Object.assign(document.createElement(tag), { textContent: text })

all('[data-icon]').forEach(icon => { icon.innerHTML = icons[icon.dataset.icon] })
all('[data-act]').forEach(button => { button.onclick = () => window.dami.act(button.dataset.act) })
find('#version').textContent = version
find('#desk').innerHTML = desk

function showSection (name) {
  if (!find(`main > #${name}`)) return
  all('main > section').forEach(section => section.classList.toggle('hidden', section.id !== name))
  all('[data-section]').forEach(button => {
    if (button.dataset.section === name) button.setAttribute('aria-current', 'page')
    else button.removeAttribute('aria-current')
  })
  find('main').scrollTop = 0
}
all('[data-section]').forEach(button => { button.onclick = () => showSection(button.dataset.section) })

const reasons = { meeting: 'در جلسه‌ای؛ استراحت بعد از آن', fullscreen: 'تمام‌صفحه‌ای؛ استراحت بعد از آن' }
function renderStatus (updated) {
  status = updated
  const kind = status.kind === 'long' ? 'بلند' : 'کوتاه'
  find('#next').textContent = {
    work: `تا استراحت ${kind}`,
    break: `الان استراحت ${kind}`,
    paused: 'استراحت‌ها متوقف‌اند',
    waiting: reasons[status.reason],
    away: 'از خودت استراحت گرفتی'
  }[status.mode]
  find('[data-act="pause"]').textContent = status.mode === 'paused' ? 'ادامه بده' : 'توقف یک ساعته'
  showStatus(status)
}

function renderTrees (updated) {
  const container = find('#trees')
  const isGrowing = updated.length > container.children.length && container.children.length > 0
  if (!isGrowing) container.replaceChildren()
  updated.slice(container.children.length).forEach(kind => {
    const { x, y, scale } = treeSpot(container.children.length)
    const place = element('div')
    const tree = element('div')
    place.className = `tree ${kind}`
    Object.assign(place.style, {
      left: `${x * 100}%`,
      top: `${y * 100}%`,
      zIndex: Math.round(y * 1000),
      transform: `translate(-50%, -100%) scale(${scale})`,
      transformOrigin: '50% 100%'
    })
    if (isGrowing) tree.className = 'grow'
    tree.innerHTML = treeArt[kind]
    place.append(tree)
    container.append(place)
  })
  find('#count').textContent = updated.length === 0
    ? 'اولین استراحتت، اولین درخت این تپه است.'
    : `این هفته ${fa(updated.length)} درخت کاشته‌ای.`
}

find('#hills').innerHTML = '<path d="M0 330Q240 280 480 320T960 300V600H0Z" fill="#FBE3D8"></path>' + hills.map((_, hill) => {
  const points = Array.from({ length: 41 }, (_, i) => `${i * 24} ${(hillTop(hill, i / 40) * 600).toFixed(1)}`)
  return `<path d="M0 600L${points.join('L')}L960 600Z" fill="${colors[hill]}"></path>`
}).join('')

find('#cards').replaceChildren(...Object.entries(exercises).map(([name, { title, amount }]) => {
  const card = element('article')
  const picture = element('div')
  picture.innerHTML = figures[name]
  card.append(picture, element('h2', title), element('span', amount))
  return card
}))
find('.posture ol').replaceChildren(...sitTips.map(([name, advice]) => {
  const item = element('li')
  item.append(element('strong', `${name}: `), advice)
  return item
}))

const rangeOf = key => Number(find(`[data-key="${key}"]`).value)
function renderTimeline () {
  const every = rangeOf('miniEvery')
  const cycle = rangeOf('longAfter') + 1
  find('#timeline').replaceChildren(...Array.from({ length: Math.floor(60 / every) }, (_, index) => {
    const dot = element('i')
    dot.classList.toggle('long', (index + 1) % cycle === 0)
    dot.style.insetInlineStart = `${(index + 1) * every / 60 * 93}%`
    return dot
  }))
  find('#long-every').textContent = `بلند، هر ${fa(every * cycle)} دقیقه`
}

function renderSettings () {
  all('input[type="checkbox"]').forEach(input => { input.checked = settings[input.dataset.key] })
  all('input[type="range"], select').forEach(input => { input.value = settings[input.dataset.key] })
  all('input[type="range"]').forEach(renderRange)
  all('[data-corner]').forEach(button => button.setAttribute('aria-pressed', button.dataset.corner === settings.corner))
  renderTimeline()
}
function renderRange (input) {
  input.parentElement.querySelector('output').textContent = `${fa(Number(input.value))} ${input.dataset.unit}`
}
const save = async (key, value) => {
  settings = await window.dami.set(key, value)
  renderSettings()
}
all('input[type="checkbox"]').forEach(input => { input.onchange = () => save(input.dataset.key, input.checked) })
all('input[type="range"]').forEach(input => {
  input.oninput = () => { renderRange(input); renderTimeline() }
  input.onchange = () => save(input.dataset.key, Number(input.value))
})
find('select').onchange = event => { save('sound', event.target.value); play(event.target.value) }
all('[data-corner]').forEach(button => { button.onclick = () => save('corner', button.dataset.corner) })

function renderStretchly (state) {
  const [message, label, action] = {
    open: ['Stretchly قدیمی هم باز است و استراحت‌های خودش را نشان می‌دهد.', 'آن را ببند', 'closeStretchly'],
    closed: ['Stretchly بسته شد. برای اینکه برنگردد، حذفش کن.', 'برنامه‌های ویندوز', 'apps'],
    failed: ['بستن Stretchly نشد. از فهرست برنامه‌های ویندوز حذفش کن.', 'برنامه‌های ویندوز', 'apps']
  }[state] ?? []
  find('#stretchly').classList.toggle('hidden', !message)
  if (!message) return
  find('#stretchly p').textContent = message
  find('#stretchly button').textContent = label
  find('#stretchly button').onclick = () => window.dami.act(action)
}

window.dami.on('status', renderStatus)
window.dami.on('trees', renderTrees)
window.dami.on('settings', updated => { settings = updated; renderSettings() })
window.dami.on('section', showSection)
window.dami.on('stretchly', renderStretchly)
renderStatus(status)
renderTrees(trees)
renderSettings()
renderStretchly(stretchly)
showSection(new URLSearchParams(window.location.search).get('section') || 'home')
document.body.dataset.ready = 'yes'
