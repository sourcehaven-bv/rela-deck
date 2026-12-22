import { describe, it, expect } from 'vitest'
import type { ViewSectionField } from '@/api/views'
import type { PropertyDef } from '@/types'
import {
  emptyFieldKeys,
  filledFieldKeys,
  isEmptyFieldValue,
  isFieldEmpty,
  sectionHidesEmptyFields,
  type EmptyFieldContext,
} from './emptyFields'

function ctx(over: Partial<EmptyFieldContext> = {}): EmptyFieldContext {
  return {
    entityType: 'task',
    properties: {},
    hasComments: () => false,
    getPropertyDef: () => undefined,
    canWriteIncoming: () => true,
    ...over,
  }
}

const field = (property: string, over: Partial<ViewSectionField> = {}): ViewSectionField => ({
  property,
  label: property,
  ...over,
})

describe('isEmptyFieldValue', () => {
  it.each([[null], [undefined], [''], ['   '], [[]], [['', ' ']], [[null]]])(
    'treats %j as empty',
    (value) => {
      expect(isEmptyFieldValue(value)).toBe(true)
    }
  )

  it.each([[false], [0], ['x'], [['', 'a']], [{}]])('treats %j as a value', (value) => {
    expect(isEmptyFieldValue(value)).toBe(false)
  })
})

describe('isFieldEmpty', () => {
  it('reads the entry value before the display strings', () => {
    expect(isFieldEmpty(field('done', { values: [] }), ctx({ properties: { done: false } }))).toBe(
      false
    )
    expect(isFieldEmpty(field('note', { values: ['x'] }), ctx({ properties: { note: '' } }))).toBe(
      true
    )
    expect(isFieldEmpty(field('note', { values: ['x'] }), ctx({ properties: {} }))).toBe(false)
  })

  it('treats a redacted field like an unset one, whatever it holds', () => {
    const redacted = ctx({ redacted: ['salary'], properties: { salary: 'written in place' } })
    const unset = ctx({ properties: {} })
    expect(isFieldEmpty(field('salary'), redacted)).toBe(true)
    expect(isFieldEmpty(field('salary'), unset)).toBe(true)
  })

  it('keeps a field locked by git-crypt', () => {
    expect(isFieldEmpty(field('secret', { inaccessible: true }), ctx())).toBe(false)
  })

  it('keeps a field with comments, also when redacted', () => {
    const c = ctx({ hasComments: (p) => p === 'note', redacted: ['note'] })
    expect(isFieldEmpty(field('note'), c)).toBe(false)
  })

  it('keeps a required field the reader may edit in place', () => {
    const def: PropertyDef = { type: 'string', required: true }
    const c = ctx({ getPropertyDef: () => def })
    expect(isFieldEmpty(field('title', { render: 'input' }), c)).toBe(false)
    expect(isFieldEmpty(field('title', { render: 'display' }), c)).toBe(true)
    const readOnly = ctx({
      getPropertyDef: () => def,
      fieldVerdicts: { title: { writable: false } },
    })
    expect(isFieldEmpty(field('title', { render: 'input' }), readOnly)).toBe(true)
  })

  it('counts a file field empty only without a value and without attachments', () => {
    const attached = ctx({ attachments: { photo: [{ id: 'a' }] } })
    expect(isFieldEmpty(field('photo'), attached)).toBe(false)
    expect(isFieldEmpty(field('photo'), ctx({ attachments: {} }))).toBe(true)
    expect(isFieldEmpty(field('photo'), ctx({ properties: { photo: 'a.png' } }))).toBe(false)
  })

  it('counts a relation field empty when it shows no targets', () => {
    expect(isFieldEmpty({ relation: 'owner', label: 'Owner', targets: [] }, ctx())).toBe(true)
    expect(
      isFieldEmpty(
        { relation: 'owner', label: 'Owner', targets: [{ id: 'P-1', title: 'A' }] },
        ctx()
      )
    ).toBe(false)
  })
})

describe('isFieldEmpty, an incoming relation without targets', () => {
  const fillable: ViewSectionField = {
    relation: 'owner',
    label: 'Owner',
    direction: 'incoming',
    render: 'input',
    creatable: true,
    removable: false,
  }

  it('stays when the reader can fill it', () => {
    expect(isFieldEmpty(fillable, ctx())).toBe(false)
  })

  it.each<[string, Partial<ViewSectionField>, Partial<EmptyFieldContext>]>([
    ['only removable', { creatable: false, removable: true }, {}],
    ['without rights from an older server', { creatable: undefined, removable: undefined }, {}],
    ['a display field', { render: 'display' }, {}],
    ['outgoing', { direction: undefined }, {}],
    ['without an inverse', {}, { canWriteIncoming: () => false }],
  ])('counts as empty when it is %s', (_name, over, context) => {
    expect(isFieldEmpty({ ...fillable, ...over }, ctx(context))).toBe(true)
  })
})

describe('emptyFieldKeys and filledFieldKeys', () => {
  const owner: ViewSectionField = { relation: 'owner', label: 'Owner', targets: [] }
  const fields = [field('title'), field('note'), owner]
  const c = ctx({ properties: { title: 'T' } })

  it('lists the empty fields by key', () => {
    expect([...emptyFieldKeys(fields, c, new Set())]).toEqual(['note', 'relation:owner'])
    expect(filledFieldKeys(fields, c)).toEqual(['title'])
  })

  it('leaves out the kept fields', () => {
    expect([...emptyFieldKeys(fields, c, new Set(['note']))]).toEqual(['relation:owner'])
    const incoming: ViewSectionField = { ...owner, direction: 'incoming' }
    const filled: ViewSectionField = { ...owner, targets: [{ id: 'P-1', title: 'A' }] }
    expect([...emptyFieldKeys([filled, incoming], c, new Set())]).toEqual([
      'relation:owner:incoming',
    ])
  })
})

describe('sectionHidesEmptyFields', () => {
  it('reads the hide list', () => {
    expect(sectionHidesEmptyFields({ hide: ['empty_fields'] })).toBe(true)
    expect(sectionHidesEmptyFields({ hide: ['type'] })).toBe(false)
    expect(sectionHidesEmptyFields({})).toBe(false)
  })
})
