import { breathAt, fa } from './content.js'
import { setRing } from './sun.js'
import { play } from './sound.js'
import { trees } from './art.js'

const find = selector => document.querySelector(selector)
const { breakInfo: { startedAt, endsAt, idea, strict } } = await window.dami.state()
const number = find('.number')
const title = find('.idea')
let inhaling = null
let isDone = false

title.textContent = idea.text
find('#close').classList.toggle('hidden', strict)
find('#close').onclick = () => window.dami.act('close')
find('.halo').classList.toggle('hidden', idea.id !== 'breathe')

function breathe (passed) {
  const { inhale, length, count } = breathAt(passed)
  number.textContent = fa(count)
  if (inhale === inhaling) return
  inhaling = inhale
  title.textContent = inhale ? 'نفس بگیر' : 'آرام رها کن'
  for (const [selector, size] of [['.disc', inhale ? 1.12 : 0.86], ['.halo', inhale ? 1.5 : 0.86]]) {
    find(selector).style.transition = `transform ${length}ms ease-in-out`
    find(selector).style.transform = `scale(${size})`
  }
}

function render () {
  if (isDone) return
  const passed = Math.min(Date.now() - startedAt, endsAt - startedAt)
  setRing(document, passed / (endsAt - startedAt))
  if (idea.id === 'breathe') breathe(passed)
  else number.textContent = fa(Math.ceil((endsAt - startedAt - passed) / 1000))
}

window.dami.on('finished', ({ kind, sound }) => {
  isDone = true
  setRing(document, 1)
  number.className = 'planted grow'
  number.innerHTML = trees[kind]
  title.textContent = 'کاشته شد'
  find('#close').classList.add('hidden')
  find('.circle').classList.replace('pop', 'leaving')
  play(sound)
})

render()
setInterval(render, 100)
