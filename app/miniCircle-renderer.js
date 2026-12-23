import createRunOnce from './utils/runOnce.js'
import { breathAt, plainText } from './utils/circle.js'
import HtmlTranslate from './utils/htmlTranslate.js'
import './platform.js'

const ringLength = 452.4

window.onload = async () => {
  const [idea, started, duration, strictMode, postpone, postponePercent] = await window.breaks.getBreakData()
  const locale = await window.settings.get('language')
  const labels = {
    inhale: await window.i18next.t('circle.inhale'),
    exhale: await window.i18next.t('circle.exhale'),
    done: await window.i18next.t('circle.done'),
    close: await window.i18next.t('circle.close')
  }

  new HtmlTranslate(document).translate()

  const breathing = idea?.kind === 'breathe'
  const disc = document.querySelector('.disc')
  const halo = document.querySelector('.halo')
  const ring = document.querySelector('.disc-ring')
  const number = document.querySelector('.number')
  const title = document.querySelector('.idea')
  const close = document.querySelector('#close')
  let manualAwaiting = false
  let phase = null

  const runOnce = createRunOnce()
  const finish = runOnce((source) => window.breaks.finishBreak(manualAwaiting, source))
  const postponeFromCLI = runOnce(() => window.breaks.postponeBreak('cli'))
  const isRunning = () => !manualAwaiting && Date.now() - started < duration
  const passedPercent = () => (Date.now() - started) / duration * 100

  title.textContent = plainText(typeof idea === 'string' ? idea : idea?.text)
  close.setAttribute('aria-label', labels.close)
  close.classList.toggle('hidden', strictMode)
  close.onclick = () => finish()
  halo.classList.toggle('hidden', !breathing)

  const showBreath = (passed) => {
    const breath = breathAt(passed)
    number.textContent = breath.count.toLocaleString(locale)
    if (breath.phase === phase) return
    phase = breath.phase
    const inhale = phase === 'inhale'
    title.textContent = labels[phase]
    for (const [element, scale] of [[disc, inhale ? 1.12 : 0.86], [halo, inhale ? 1.5 : 0.86]]) {
      element.style.transition = `transform ${breath.length}ms ease-in-out`
      element.style.transform = `scale(${scale})`
    }
  }

  const render = () => {
    if (manualAwaiting) return
    const passed = Math.min(Date.now() - started, duration)
    ring.style.strokeDashoffset = ringLength * passed / duration
    if (breathing) {
      showBreath(passed)
    } else {
      number.textContent = Math.ceil((duration - passed) / 1000).toLocaleString(locale)
    }
  }

  render()
  setInterval(render, 100)

  window.breaks.onEnterManualAwait((which) => {
    if (which !== 'miniBreak') return
    manualAwaiting = true
    ring.style.strokeDashoffset = ringLength
    number.textContent = '✓'
    title.textContent = labels.done
    close.classList.remove('hidden')
  })

  window.breaks.onPostponeRequest(() => {
    if (isRunning() && window.utils.canPostpone(postpone, passedPercent(), postponePercent)) postponeFromCLI()
  })

  window.breaks.onSkipRequest(() => {
    if (isRunning() && !strictMode) finish('cli')
  })

  window.breaks.onFinishRequest(() => {
    if (manualAwaiting) finish('cli')
  })

  await window.breaks.signalLoaded()
}
