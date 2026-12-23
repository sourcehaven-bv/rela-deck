import { describe, expect, it } from 'vitest'
import { applyFontScale } from './fontScale'

describe('fontScale', () => {
  it.each([
    ['a{font-size:14px}', 'a{font-size:calc(14px * var(--rela-font-scale, 1))}'],
    ['a{font-size:0.75rem}', 'a{font-size:calc(0.75rem * var(--rela-font-scale, 1))}'],
    [
      ':root{--rl-font-size-md:14px}',
      ':root{--rl-font-size-md:calc(14px * var(--rela-font-scale, 1))}',
    ],
    [':root{--font-size-sm:12px}', ':root{--font-size-sm:calc(12px * var(--rela-font-scale, 1))}'],
  ])('scales %s', (css, want) => expect(applyFontScale(css)).toBe(want))

  it.each([
    'a{font-size:0.9em}',
    'a{font-size:var(--font-size-sm)}',
    'a{font-size:var(--font-size-sm, 0.875em)}',
    'a{font-size:inherit}',
    'a{width:14px}',
  ])('leaves %s', (css) => expect(applyFontScale(css)).toBe(css))
})
