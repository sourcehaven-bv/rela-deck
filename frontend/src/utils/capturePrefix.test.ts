import { describe, expect, it } from 'vitest'
import { parseCapture } from './capturePrefix'

const PREFIXES = ['task', 'Idea', 'follow-up']

describe('parseCapture', () => {
  it.each([
    ['task: Call the bank', { prefix: 'task', text: 'Call the bank' }],
    ['  TASK :Call', { prefix: 'task', text: 'Call' }],
    ['idea: x', { prefix: 'Idea', text: 'x' }],
    ['follow-up: a: b', { prefix: 'follow-up', text: 'a: b' }],
    ['task:', { prefix: 'task', text: '' }],
    ['task: <img src=x onerror=1>', { prefix: 'task', text: '<img src=x onerror=1>' }],
  ])('%s is a capture', (input, want) => {
    expect(parseCapture(input, PREFIXES)).toEqual(want)
  })

  it.each(['', 'task', 'http://example.com', 'tasks: x', 'my task: x', ': x', '__proto__: x'])(
    '%s is a search',
    (input) => {
      expect(parseCapture(input, PREFIXES)).toBeUndefined()
    }
  )

  it('matches nothing without prefixes', () => {
    expect(parseCapture('task: x', [])).toBeUndefined()
  })
})
