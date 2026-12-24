import { clock } from './content.js'

const ringLength = 452.4

export function setRing (element, passed) {
  element.querySelector('.disc-ring').style.strokeDashoffset = ringLength * Math.min(1, Math.max(0, passed))
}

export function showStatus ({ mode, left, total }) {
  const isCounting = mode === 'work' || mode === 'break'
  document.querySelector('.clock').textContent = isCounting ? clock(left) : { paused: 'Ⅱ', waiting: '…', away: '…' }[mode]
  setRing(document.querySelector('.sun'), isCounting ? 1 - left / total : 0)
  document.querySelectorAll('[data-act="mini"], [data-act="long"], [data-act="reset"]').forEach(button => {
    button.disabled = mode === 'break'
  })
}
