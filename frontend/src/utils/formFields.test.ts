import { describe, it, expect } from 'vitest'
import type { FormConfig } from '@/types'
import { formShowsFields } from './formFields'

const shows = (form: Partial<FormConfig>, ...keys: string[]) =>
  formShowsFields({ entity: 'task', ...form } as FormConfig, new Set(keys))

describe('formShowsFields', () => {
  it('needs every key', () => {
    const form = { fields: [{ property: 'note' }], relations: [{ relation: 'owner' }] }
    expect(shows(form)).toBe(true)
    expect(shows(form, 'note', 'relation:owner')).toBe(true)
    expect(shows(form, 'note', 'salary')).toBe(false)
    expect(shows(form, 'owner')).toBe(false)
  })

  it('reads the steps of a wizard', () => {
    const steps = [
      { title: 'One', fields: [{ property: 'note' }] },
      { title: 'Two', relations: [{ relation: 'owner' }] },
      { title: 'Maybe', visible_when: 'x', fields: [{ property: 'salary' }] },
    ]
    expect(shows({ steps }, 'note', 'relation:owner')).toBe(true)
    expect(shows({ steps }, 'salary')).toBe(false)
  })

  it.each<[string, Partial<FormConfig>, string]>([
    ['hidden', { fields: [{ property: 'note', hidden: true }] }, 'note'],
    ['conditional', { fields: [{ property: 'note', visible_when: 'x' }] }, 'note'],
    ['incoming', { relations: [{ relation: 'owner', direction: 'incoming' }] }, 'relation:owner'],
  ])('does not count a field that is %s', (_name, form, key) => {
    expect(shows(form, key)).toBe(false)
  })
})
