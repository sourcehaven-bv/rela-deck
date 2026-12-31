import { describe, it, expect } from 'vitest'
import type { Entity } from '@/types'
import type { PublicationRelation } from '@/types/deck'
import { asField, inspectLinks, projectLinks, resolveLinks } from './dependencies'

const rule: PublicationRelation = {
  relation: 'processor',
  target: 'org',
  face: 'public',
  world: 'work',
  label: 'Processors',
  fields: [
    { property: 'name', label: 'Name' },
    { property: 'town', label: 'Town', mode: 'snapshot' },
    { property: 'country', label: 'Country', requires_review: true },
    { property: 'email', label: 'Email', mode: 'live' },
  ],
}
const record: Entity = { type: 'record', id: 'A', properties: {}, relations: { processor: ['B'] } }
const org: Entity = {
  type: 'org',
  id: 'B',
  properties: {
    name: 'Acme',
    town: 'Paris',
    country: 'FR',
    email: 'a@example.org',
    internal: 'secret',
  },
}
const baseline = resolveLinks(rule, record, [org]).values.map(asField)
const next = {
  ...org,
  properties: { ...org.properties, name: 'Next', town: 'Lyon', email: 'b@example.org' },
}
const selected = new Set(baseline.map((f) => f.key))

describe('relation publication', () => {
  it('uses the configured fields and pins each one to a specific target', () => {
    expect(baseline.map((f) => f.key)).toEqual([
      'processor/B/name',
      'processor/B/town',
      'processor/B/country',
      'processor/B/email',
    ])
    expect(JSON.stringify(baseline)).not.toContain('secret')
  })
  it('keeps frozen values across tracked updates until explicitly refreshed', () => {
    const state = inspectLinks(rule, record, record, [next], baseline)
    expect(state.changed).toEqual([])
    expect(state.values.map((f) => f.mode)).toEqual(['tracked', 'snapshot', 'tracked', 'live'])
    expect(projectLinks(state.values, selected, baseline, false).map((f) => f.value)).toEqual([
      'Next',
      'Paris',
      'FR',
      'b@example.org',
    ])
    expect(projectLinks(state.values, selected, baseline, true)[1]?.value).toBe('Lyon')
    expect(projectLinks(state.values, new Set(), baseline, true)).toEqual([])
  })
  it('requires review for a changed country and any membership change', () => {
    const changed = inspectLinks(
      rule,
      record,
      record,
      [{ ...org, properties: { ...org.properties, country: 'BE' } }],
      baseline
    )
    expect(changed.changed.map((f) => f.key)).toEqual(['processor/B/country'])
    for (const peers of [[], ['B', 'C'], ['C']]) {
      const draft = { ...record, relations: { processor: peers } }
      expect(inspectLinks(rule, record, draft, [org], baseline).membership).toBe(true)
    }
  })
  it('detects an unreadable target and a missing approved edge', () => {
    expect(inspectLinks(rule, record, record, [], baseline).missing).toEqual(['B'])
    const removed = { ...record, relations: {} }
    expect(inspectLinks(rule, removed, removed, [], baseline).membership).toBe(true)
  })
})
