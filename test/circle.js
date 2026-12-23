import 'chai/register-should'
import { breathAt, circleBounds, plainText, popupBounds } from '../app/utils/circle'
import { formatClock, pickExercises } from '../app/utils/exercises'

describe('circle', () => {
  const workArea = { x: 100, y: 30, width: 1000, height: 700 }

  it('stays inside the work area in every corner', () => {
    circleBounds(workArea, 'top-left', 200).should.include({ x: 116, y: 46 })
    circleBounds(workArea, 'top-right', 200).should.include({ x: 884, y: 46 })
    circleBounds(workArea, 'bottom-left', 200).should.include({ x: 116, y: 514 })
    circleBounds(workArea, 'bottom-right', 200).should.include({ x: 884, y: 514 })
  })

  it('opens the tray window next to the icon without leaving the screen', () => {
    const size = { width: 340, height: 500 }
    popupBounds(workArea, { x: 1080, y: 740, width: 16, height: 16 }, size).should.include({ x: 752, y: 222 })
    popupBounds(workArea, { x: 500, y: 0, width: 20, height: 20 }, size).should.include({ x: 340, y: 38 })
  })

  it('breathes in for 4 seconds and out for 6', () => {
    breathAt(0).should.include({ phase: 'inhale', count: 4 })
    breathAt(3999).should.include({ phase: 'inhale', count: 1 })
    breathAt(4000).should.include({ phase: 'exhale', count: 6 })
    breathAt(10000).should.include({ phase: 'inhale', count: 4 })
  })

  it('shows custom HTML ideas as text', () => {
    plainText('Look <b>far</b> <img src="a.png"> away').should.equal('Look far away')
    plainText().should.equal('')
  })
})

describe('exercises', () => {
  it('starts with water when it is enabled', () => {
    pickExercises(0, true).should.deep.equal(['water', 'shoulder', 'neck', 'chest'])
    pickExercises(0, false).should.not.include('water')
  })

  it('does not repeat the previous long break', () => {
    const next = pickExercises(1, false)
    pickExercises(0, false).forEach(name => next.should.not.include(name))
  })

  it('formats the clock in the chosen language', () => {
    formatClock(251000, 'en').should.equal('4:11')
    formatClock(65000, 'fa').should.equal('۱:۰۵')
  })
})
