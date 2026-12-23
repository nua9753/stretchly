import createRunOnce from './utils/runOnce.js'
import HtmlTranslate from './utils/htmlTranslate.js'
import { figures, landscape } from './utils/illustrations.js'
import { formatClock, pickExercises } from './utils/exercises.js'
import './platform.js'

const ringLength = 452.4

window.onload = async () => {
  const [, started, duration, strictMode, postpone, postponePercent, , , , , round] = await window.breaks.getBreakData()

  if (new URLSearchParams(window.location.search).get('blank') === '1') {
    document.querySelector('.scene').style.display = 'none'
    await window.breaks.signalLoaded()
    return
  }

  const locale = await window.settings.get('language')
  const names = pickExercises(round, await window.settings.get('waterReminder'))
  const careLabel = await window.i18next.t('exercises.care')
  const showCare = await window.settings.get('careTips')
  const steps = await Promise.all(names.map(async name => ({
    name,
    ...await window.i18next.t(`exercises.${name}`, { returnObjects: true })
  })))

  new HtmlTranslate(document).translate()

  const ring = document.querySelector('.disc-ring')
  const clock = document.querySelector('#clock')
  const next = document.querySelector('#next')
  const postponeElement = document.querySelector('#postpone')
  const closeElement = document.querySelector('#close')
  const finishElement = document.querySelector('#finish')
  const dots = document.querySelector('.steps')
  const stepLength = duration / steps.length
  let current = -1
  let stepStarted = started
  let manualAwaiting = false

  document.querySelector('.backdrop').innerHTML = landscape
  dots.replaceChildren(...steps.map(() => document.createElement('span')))

  const showStep = (index) => {
    current = index
    const { name, amount, title, steps: lines, care } = steps[index]
    document.querySelector('.amount').textContent = amount
    document.querySelector('h1').textContent = title
    document.querySelector('ol').replaceChildren(...lines.map((line, position) => {
      const item = document.createElement('li')
      const number = document.createElement('span')
      const text = document.createElement('span')
      number.textContent = (position + 1).toLocaleString(locale)
      text.textContent = line
      item.append(number, text)
      return item
    }))
    const label = document.createElement('strong')
    label.textContent = `${careLabel} `
    document.querySelector('.care').replaceChildren(label, care)
    document.querySelector('.care').classList.toggle('hidden', !showCare)
    document.querySelector('.figure').innerHTML = figures[name]
    Array.from(dots.children).forEach((dot, position) => dot.classList.toggle('active', position <= index))
    next.classList.toggle('hidden', manualAwaiting || index === steps.length - 1)
  }

  const goToNext = () => {
    if (current >= steps.length - 1) return
    stepStarted = Date.now()
    showStep(current + 1)
  }

  const runOnce = createRunOnce()
  const finish = runOnce((source) => window.breaks.finishBreak(manualAwaiting, source))
  const postponeBreak = runOnce((source) => window.breaks.postponeBreak(source))
  const isRunning = () => !manualAwaiting && Date.now() - started < duration
  const passedPercent = () => (Date.now() - started) / duration * 100
  const canPostpone = () => isRunning() && window.utils.canPostpone(postpone, passedPercent(), postponePercent)
  const canSkip = () => isRunning() && window.utils.canSkip(strictMode, postpone, passedPercent(), postponePercent)

  next.onclick = goToNext
  postponeElement.onclick = () => postponeBreak()
  closeElement.onclick = () => finish()
  finishElement.onclick = () => finish()

  const render = () => {
    if (manualAwaiting) return
    const passed = Math.min(Date.now() - started, duration)
    ring.style.strokeDashoffset = ringLength * passed / duration
    clock.textContent = formatClock(duration - passed, locale)
    postponeElement.classList.toggle('hidden', !canPostpone())
    closeElement.classList.toggle('hidden', !canSkip())
    if (Date.now() - stepStarted >= stepLength) goToNext()
  }

  showStep(0)
  render()
  setInterval(render, 100)

  window.breaks.onEnterManualAwait((which) => {
    if (which !== 'longBreak') return
    manualAwaiting = true
    ring.style.strokeDashoffset = ringLength
    clock.textContent = '✓'
    for (const element of [next, postponeElement, closeElement]) element.classList.add('hidden')
    finishElement.classList.remove('hidden')
  })

  window.breaks.onPostponeRequest(() => { if (canPostpone()) postponeBreak('cli') })
  window.breaks.onSkipRequest(() => { if (canSkip()) finish('cli') })
  window.breaks.onFinishRequest(() => { if (manualAwaiting) finish('cli') })

  await window.breaks.signalLoaded()
}
