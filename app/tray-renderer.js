import HtmlTranslate from './utils/htmlTranslate.js'
import { icons, landscape } from './utils/illustrations.js'
import { formatClock } from './utils/exercises.js'
import './platform.js'

const ringLength = 452.4

window.onload = async () => {
  const locale = await window.settings.get('language')
  const text = (key) => window.i18next.t(`trayWindow.${key}`)
  const labels = Object.fromEntries(await Promise.all(
    ['mini', 'long', 'paused', 'waiting', 'pause', 'resume'].map(async key => [key, await text(key)])))
  const clock = document.querySelector('#clock')
  const type = document.querySelector('#type')
  const ring = document.querySelector('.disc-ring')
  const pauseLabel = document.querySelector('[data-action="pause"] span')

  await new HtmlTranslate(document).translate()
  document.querySelector('.backdrop').innerHTML = landscape
  document.querySelectorAll('[data-icon]').forEach(element => { element.innerHTML = icons[element.dataset.icon] })
  document.querySelectorAll('[data-action]').forEach(button => {
    button.onclick = () => window.tray.run(button.dataset.action)
  })

  const render = async () => {
    if (document.hidden) return
    const { isPaused, isLong, timeLeft, progress, message } = await window.tray.status()
    const isWaiting = !timeLeft
    clock.textContent = isWaiting ? '–' : formatClock(timeLeft, locale)
    ring.style.strokeDashoffset = ringLength * (isWaiting ? 1 : progress / 100)
    type.textContent = isPaused ? labels.paused : isWaiting ? labels.waiting : isLong ? labels.long : labels.mini
    type.title = message
    pauseLabel.textContent = isPaused ? labels.resume : labels.pause
  }

  window.tray.onShow(render)
  window.stretchly.onTranslate(() => window.location.reload())
  setInterval(render, 500)
  setTimeout(render, 100)
}
