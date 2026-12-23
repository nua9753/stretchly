import HtmlTranslate from './utils/htmlTranslate.js'
import { desk, figures, icons } from './utils/illustrations.js'
import { exercises } from './utils/exercises.js'
import './platform.js'

const all = (selector) => document.querySelectorAll(selector)
const text = (key, options) => window.i18next.t(`settingsWindow.${key}`, options)

window.onload = async () => {
  let settings = await window.settings.currentSettings()
  const locale = settings.language
  const number = (value) => value.toLocaleString(locale)

  new HtmlTranslate(document).translate()
  all('[data-icon]').forEach(element => { element.innerHTML = icons[element.dataset.icon] })
  document.querySelector('#desk').innerHTML = desk
  document.querySelector('#version').textContent = await window.stretchly.getVersion()

  const showSection = (name) => {
    all('main > section').forEach(section => section.classList.toggle('hidden', section.id !== name))
    all('nav [data-section]').forEach(button => {
      if (button.dataset.section === name) button.setAttribute('aria-current', 'page')
      else button.removeAttribute('aria-current')
    })
    document.querySelector('main').scrollTop = 0
  }

  all('nav [data-section]').forEach(button => {
    button.onclick = () => {
      if (button.dataset.section === 'garden') {
        window.stretchly.openWindow('garden')
      } else {
        showSection(button.dataset.section)
      }
    }
  })

  const cards = await Promise.all(['water', ...exercises].map(async (name) => {
    const { title, amount } = await window.i18next.t(`exercises.${name}`, { returnObjects: true })
    const card = document.createElement('article')
    const picture = document.createElement('div')
    const heading = document.createElement('h2')
    const detail = document.createElement('span')
    picture.innerHTML = figures[name]
    heading.textContent = title
    detail.textContent = amount
    card.append(picture, heading, detail)
    return card
  }))
  document.querySelector('#cards').replaceChildren(...cards)
  document.querySelector('.posture ol').replaceChildren(
    ...(await text('sitTips', { returnObjects: true })).map(tip => {
      const item = document.createElement('li')
      const label = document.createElement('strong')
      const [name, ...advice] = tip.split(':')
      label.textContent = `${name}:`
      item.append(label, advice.join(':'))
      return item
    }))

  const save = (key, value) => {
    settings = { ...settings, [key]: value }
    window.settings.saveSetting(key, value)
  }

  const showTimeline = async () => {
    const value = (key) => Number(document.querySelector(`[data-setting="${key}"]`).value)
    const interval = value('miniBreakInterval')
    const longEvery = value('longBreakInterval') + 1
    const dots = Array.from({ length: Math.floor(60 / interval) }, (_, index) => {
      const dot = document.createElement('i')
      dot.classList.toggle('long', (index + 1) % longEvery === 0)
      dot.style.insetInlineStart = `${(index + 1) * interval / 60 * 93}%`
      return dot
    })
    document.querySelector('#timeline').replaceChildren(...dots)
    document.querySelector('#long-every').textContent = await text('long', { minutes: number(interval * longEvery) })
  }

  const showCorner = () => all('[data-corner]').forEach(button =>
    button.setAttribute('aria-pressed', button.dataset.corner === settings.miniBreakCirclePosition))

  const render = () => {
    all('input[type="checkbox"]').forEach(input => {
      const { setting, on, off } = input.dataset
      input.checked = on ? settings[setting] === on : settings[setting]
      input.onchange = () => save(setting, on ? (input.checked ? on : off) : input.checked)
    })
    all('input[type="range"]').forEach(input => {
      const { setting, divisor, unit } = input.dataset
      const showValue = async () => {
        input.parentElement.querySelector('output').textContent = await text(unit, { value: number(Number(input.value)) })
      }
      input.value = settings[setting] / divisor
      input.oninput = () => {
        showValue()
        showTimeline()
      }
      input.onchange = () => save(setting, input.value * divisor)
      showValue()
    })
    all('select').forEach(select => {
      const { setting } = select.dataset
      select.value = settings[setting]
      select.onchange = () => {
        save(setting, select.value)
        if (setting === 'longBreakEndSound' && select.value !== 'silence') window.stretchly.playSound(select.value)
      }
    })
    showTimeline()
    showCorner()
  }

  all('[data-corner]').forEach(button => {
    button.onclick = () => {
      save('miniBreakCirclePosition', button.dataset.corner)
      showCorner()
    }
  })
  all('[data-window]').forEach(button => {
    button.onclick = () => window.stretchly.openWindow(button.dataset.window)
  })
  document.querySelector('#restore').onclick = () => window.stretchly.restoreDefaults()

  window.settings.onRenderSettings(updated => {
    settings = updated
    render()
  })
  window.stretchly.onTranslate(() => window.location.reload())
  window.sections.onShow(showSection)
  render()
  showSection(window.location.hash.slice(1) || 'schedule')
}
