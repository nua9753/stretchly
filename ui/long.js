import { figures, landscape, trees } from './art.js'
import { clock, exercises, fa } from './content.js'
import { setRing } from './sun.js'
import { play } from './sound.js'

const find = selector => document.querySelector(selector)
const { breakInfo: { startedAt, endsAt, strict, steps }, settings } = await window.dami.state()
const stepLength = (endsAt - startedAt) / steps.length
let current = -1
let stepStartedAt = startedAt
let isDone = false

find('.backdrop').innerHTML = landscape

function showStep (index) {
  current = index
  const { title, amount, steps: lines, care } = exercises[steps[index]]
  find('.amount').textContent = amount
  find('h1').textContent = title
  find('.care span').textContent = care
  find('.care').classList.toggle('hidden', !settings.careTips)
  find('.figure').innerHTML = figures[steps[index]]
  find('ol').replaceChildren(...lines.map((line, position) => {
    const item = document.createElement('li')
    const [number, text] = [document.createElement('span'), document.createElement('span')]
    number.textContent = fa(position + 1)
    text.textContent = line
    item.append(number, text)
    return item
  }))
  document.querySelectorAll('.steps span').forEach((dot, position) => dot.classList.toggle('active', position <= index))
  find('#next').classList.toggle('hidden', index === steps.length - 1)
}

function next () {
  if (current === steps.length - 1) return
  stepStartedAt = Date.now()
  showStep(current + 1)
}

function render () {
  if (isDone) return
  setRing(document, (Date.now() - startedAt) / (endsAt - startedAt))
  find('#clock').textContent = clock(endsAt - Date.now())
  if (Date.now() - stepStartedAt >= stepLength) next()
}

if (new URLSearchParams(window.location.search).get('blank')) {
  document.body.classList.add('blank')
} else {
  find('.steps').replaceChildren(...steps.map(() => document.createElement('span')))
  find('#next').onclick = next
  for (const name of ['postpone', 'close']) {
    find(`#${name}`).classList.toggle('hidden', strict)
    find(`#${name}`).onclick = () => window.dami.act(name)
  }
  window.dami.on('finished', ({ kind, sound }) => {
    isDone = true
    document.body.classList.add('finished')
    setRing(document, 1)
    find('#clock').textContent = '✓'
    find('.amount').textContent = 'تمام شد'
    find('h1').textContent = 'آفرین، یک درخت کاشتی'
    find('ol').replaceChildren()
    find('.care').classList.add('hidden')
    find('.figure').innerHTML = `<div class="grow">${trees[kind]}</div>`
    play(sound)
  })
  showStep(0)
  render()
  setInterval(render, 100)
}
