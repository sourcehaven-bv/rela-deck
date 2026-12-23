import { afterEach, describe, expect, it } from 'vitest'
import { ApiError } from '@/api/errors'
import { resetLanguageState } from '@/i18n/locale'
import type { FormFieldOrRelation, RelationType } from '@/types'
import { formErrorMessage, relationLabel } from './formErrorMessage'

const SERVER_TEXT = 'relation "owns" allows at most 1 edge(s)'

function full(detail: string) {
  const type = 'https://rela.dev/errors/cardinality_exceeded'
  const problem = { type, title: SERVER_TEXT, detail, status: 422 }
  return new ApiError(SERVER_TEXT, { kind: 'http', status: 422, problem, original: null })
}

describe('relationLabel', () => {
  const inverse = { id: 'has_owner', label: 'Owned by' }
  const types = new Map<string, RelationType>([
    ['owns', { label: 'Owns', from: [], to: [], inverse }],
  ])
  const fields = [
    { relation: 'owns', label: 'Tasks' },
    { relation: 'owns', direction: 'incoming', label: 'Assignee' },
  ] as FormFieldOrRelation[]

  it.each([
    ['owns', fields, 'Tasks'],
    ['has_owner', fields, 'Assignee'],
    ['owns', [], 'Owns'],
    ['has_owner', [], 'Owned by'],
    ['other', fields, undefined],
  ])('%s with fields %j is %s', (key, given, want) => {
    expect(relationLabel(key, given, types)).toBe(want)
  })
})

describe('formErrorMessage', () => {
  afterEach(() => resetLanguageState())
  const labelOf = (key: string) => ({ owns: 'Owner', 'a/b': 'Slash' })[key]

  it.each([
    ['/relations/owns', 'Owner'],
    ['/relations/owns/data', 'Owner'],
    ['/relations/a~1b', 'Slash'],
  ])('names the relation at %s', (pointer, label) => {
    expect(formErrorMessage(full(pointer), 'fallback', labelOf)).toMatch(
      new RegExp(`^${label}: the maximum`)
    )
  })

  it.each(['/relations/unknown', 'no pointer'])('keeps the server text for %s', (detail) => {
    resetLanguageState({ user: 'nl' })
    expect(formErrorMessage(full(detail), 'fallback', labelOf)).toBe(SERVER_TEXT)
  })

  it('leaves other errors to getErrorMessage', () => {
    expect(formErrorMessage(null, 'fallback', labelOf)).toBe('fallback')
  })
})
