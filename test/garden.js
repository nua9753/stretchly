import 'chai/register-should'
import { plantTree, treeSpot, weekKey } from '../app/utils/garden'

describe('garden', () => {
  it('starts the week on Saturday by default', () => {
    weekKey(new Date(2026, 11, 25)).should.equal('2026-12-19')
    weekKey(new Date(2026, 11, 26)).should.equal('2026-12-26')
  })

  it('can start the week on Monday', () => {
    weekKey(new Date(2026, 11, 27), 1).should.equal('2026-12-21')
    weekKey(new Date(2026, 11, 28), 1).should.equal('2026-12-28')
  })

  it('adds a tree to its week without changing the original', () => {
    const weeks = { '2026-12-19': ['mini'] }
    plantTree(weeks, 'long', '2026-12-19').should.deep.equal({ '2026-12-19': ['mini', 'long'] })
    weeks['2026-12-19'].length.should.equal(1)
  })

  it('keeps only the latest eight weeks', () => {
    let weeks = {}
    for (let day = 10; day < 20; day++) weeks = plantTree(weeks, 'mini', `2026-01-${day}`)
    Object.keys(weeks).length.should.equal(8)
    Object.keys(weeks)[0].should.equal('2026-01-12')
  })

  it('keeps every tree inside the scene', () => {
    for (let index = 0; index < 400; index++) {
      const { x, y } = treeSpot(index)
      x.should.be.within(0, 1)
      y.should.be.within(0.5, 1)
    }
  })
})
