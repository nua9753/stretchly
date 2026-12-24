import { icons, landscape } from './art.js'
import { showStatus } from './sun.js'

const find = selector => document.querySelector(selector)
const labels = { paused: ['استراحت‌ها', 'متوقف'], waiting: ['استراحت', 'منتظر است'], away: ['وقتی برگردی', 'از نو'] }

find('.backdrop').innerHTML = landscape
document.querySelectorAll('[data-icon]').forEach(icon => { icon.innerHTML = icons[icon.dataset.icon] })
document.querySelectorAll('[data-act]').forEach(button => { button.onclick = () => window.dami.act(button.dataset.act) })

function render (status) {
  const kind = status.kind === 'long' ? 'بلند' : 'کوتاه'
  const [label, value] = labels[status.mode] ?? [status.mode === 'break' ? 'الان، استراحت' : 'تا استراحت', kind]
  find('#label').textContent = label
  find('#kind').textContent = value
  find('[data-act="pause"] span').textContent = status.mode === 'paused' ? 'ادامه‌ی استراحت‌ها' : 'توقف برای یک ساعت'
  showStatus(status)
}

window.dami.on('status', render)
render((await window.dami.state()).status)
