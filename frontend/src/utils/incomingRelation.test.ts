import { describe, it, expect } from 'vitest'
import { incomingOffer } from './incomingRelation'

describe('incomingOffer', () => {
  it.each([
    // creatable, removable, max, count, offered
    [true, true, 1, 0, 'add'],
    [true, true, 1, 1, 'replace remove'],
    [true, false, 1, 0, 'add'],
    [true, false, 1, 1, ''],
    [false, true, 1, 0, ''],
    [false, true, 1, 1, 'remove'],
    [false, false, 1, 0, ''],
    [false, false, 1, 1, ''],
    [true, true, undefined, 3, 'add remove'],
    [true, false, undefined, 3, 'add'],
    [false, true, undefined, 3, 'remove'],
    [true, true, 2, 1, 'add remove'],
    [true, true, 2, 2, 'remove'],
  ])(
    'creatable %s, removable %s, max %s with %s shown: "%s"',
    (creatable, removable, max, count, want) => {
      const offer = incomingOffer({ creatable, removable }, max, count)
      const got = (['add', 'replace', 'remove'] as const).filter((k) => offer[k]).join(' ')
      expect(got).toBe(want)
    }
  )
})
