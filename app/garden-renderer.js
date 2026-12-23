import HtmlTranslate from './utils/htmlTranslate.js'
import { trees as treeImages } from './utils/illustrations.js'
import { hills, hillTop, treeSpot } from './utils/garden.js'
import './platform.js'

const colors = ['#A9BEDB', '#7F9CC6', '#3C5A8C']

function hillPath (hill) {
  const points = Array.from({ length: 41 }, (_, index) =>
    `${index * 24} ${(hillTop(hill, index / 40) * 600).toFixed(1)}`)
  return `<path d="M0 600L${points.join('L')}L960 600Z" fill="${colors[hill]}"></path>`
}

window.onload = async () => {
  const locale = await window.settings.get('language')
  const container = document.querySelector('#trees')

  new HtmlTranslate(document).translate()

  document.querySelector('#hills').innerHTML =
    '<path d="M0 300Q240 250 480 290T960 270V600H0Z" fill="#FBE3D8"></path>' +
    '<circle cx="180" cy="190" r="62" fill="#F27F5B"></circle>' +
    hills.map((_, hill) => hillPath(hill)).join('')
  document.querySelectorAll('[data-tree]').forEach(element => {
    element.innerHTML = treeImages[element.dataset.tree]
  })

  const render = async (planted, isUpdate) => {
    const added = planted.slice(isUpdate ? container.children.length : 0)
    if (!isUpdate) container.replaceChildren()
    added.forEach((type) => {
      const { x, y, scale } = treeSpot(container.children.length)
      const place = document.createElement('div')
      const tree = document.createElement('div')
      place.className = `tree ${type}`
      place.style.left = `${x * 100}%`
      place.style.top = `${y * 100}%`
      place.style.zIndex = Math.round(y * 1000)
      place.style.transform = `translate(-50%, -100%) scale(${scale})`
      place.style.transformOrigin = '50% 100%'
      if (isUpdate) tree.className = 'grow'
      tree.style.height = '100%'
      tree.innerHTML = treeImages[type]
      place.append(tree)
      container.append(place)
    })
    document.querySelector('#count').textContent = await window.i18next.t(
      planted.length === 0 ? 'garden.empty' : 'garden.count',
      { trees: planted.length.toLocaleString(locale) })
  }

  await render(await window.garden.current(), false)
  window.garden.onUpdate(planted => render(planted, planted.length > container.children.length))
}
