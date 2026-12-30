import { describe, expect, it } from 'vitest'
import { applicableValue, mandatory, matches, missing, shown, withDefaults } from './fieldRules'

describe('release forms', () => {
  it('only infers unanswered switches from existing rows or links', () => {
    const rules = { enabled: { default_from: 'links' }, details: { default_from: 'rows' } }
    const form = { rows: [{}] }
    const links = { links: ['A'] }
    expect(withDefaults(rules, form, links)).toEqual({ ...form, enabled: true, details: true })
    expect(withDefaults(rules, { enabled: false }, links)).toEqual({ enabled: false })
    expect(form).toEqual({ rows: [{}] })
  })
  it('matches exact selections and their parent switch together', () => {
    const rule = {
      visible_when: 'form.reported == true',
      selected: { property: 'methods', value: 'Other' },
    }
    expect(shown(rule, { methods: ['Other'] })).toBe(false)
    expect(shown(rule, { reported: true, methods: ['Other method'] })).toBe(false)
    expect(shown(rule, { reported: true, methods: ['Other'] })).toBe(true)
    expect(matches('entity.methods >= 2', { methods: ['A', 'B'] })).toBe(true)
  })
  it('accepts zero and false, and skips hidden required values', () => {
    const rule = { visible_when: 'form.enabled == true', required_when: 'true' }
    expect(mandatory(rule, {})).toBe(false)
    expect(missing(rule, {}, null)).toBe(false)
    for (const v of [false, 0]) expect(missing(rule, { enabled: true }, v)).toBe(false)
    for (const v of [null, undefined, '  ', []])
      expect(missing(rule, { enabled: true }, v)).toBe(true)
  })
  it('checks individual rows and excludes stale values from review while retaining them in the draft', () => {
    const rule = {
      cells: { advice: { visible_when: "form.risk == 'High'", required_when: 'true' } },
    }
    const rows = [
      { risk: 'Low', advice: 'old' },
      { risk: 'High', advice: '' },
    ]
    expect(missing(rule, {}, rows)).toBe(true)
    rows[1].advice = 'review'
    expect(missing(rule, {}, rows)).toBe(false)
    expect(applicableValue(rule, { rows }, 'rows')).toEqual([{ risk: 'Low' }, rows[1]])
    expect(rows[0].advice).toBe('old')
  })
})
