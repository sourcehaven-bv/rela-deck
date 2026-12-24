import { describe, expect, it } from 'vitest'
import type { EntityType, FormConfig } from '@/types'
import {
  captureFields,
  captureTextProperty,
  hasRelationDefaults,
  planCapture,
  type CaptureSources,
} from './captureForm'

const type = (extra: Record<string, unknown> = {}) =>
  ({
    name: 'task',
    label: 'Task',
    primary: 'title',
    properties: {
      title: { type: 'string', required: true },
      note: { type: 'string' },
      kind: { type: 'string', values: ['a'] },
      size: { type: 'integer', required: true, default: 1 },
      due: { type: 'date', required: true },
    },
    ...extra,
  }) as unknown as EntityType

const form = (extra: Record<string, unknown>) =>
  ({ id: 'f', entity: 'task', title: 'F', ...extra }) as unknown as FormConfig

describe('captureFields', () => {
  it('reads the steps of a wizard with their conditions', () => {
    const fields = captureFields(
      form({
        steps: [
          { id: 'a', fields: [{ property: 'title' }] },
          {
            id: 'b',
            visible_when: "form.kind == 'a'",
            fields: [{ property: 'note', visible_when: "form.title == 'x'" }],
            relations: [{ relation: 'owner', has_default: true }],
          },
        ],
      })
    )
    expect(fields.map((f) => [f.field.property ?? f.field.relation, f.conditions.length])).toEqual([
      ['title', 0],
      ['note', 2],
      ['owner', 1],
    ])
  })
})

describe('hasRelationDefaults', () => {
  it.each([
    [undefined, false],
    [form({ relations: [{ relation: 'owner' }] }), false],
    [form({ relations: [{ relation: 'owner', has_default: true }] }), true],
    [form({ fields: [{ relation: 'owner', has_default: true }] }), true],
  ])('case %#', (config, want) => {
    expect(hasRelationDefaults(config)).toBe(want)
  })
})

describe('captureTextProperty', () => {
  it('prefers the title property of the type', () => {
    expect(captureTextProperty(type(), form({ fields: [{ property: 'note' }] }))).toBe('title')
  })

  it('falls back to the first plain text field the form always shows', () => {
    const fields = [
      { property: 'kind' },
      { property: 'title', visible_when: 'form.size == 1' },
      { property: 'note' },
    ]
    expect(captureTextProperty(type({ primary: undefined }), form({ fields }))).toBe('note')
  })

  it('is undefined when the form has no text field', () => {
    const fields = [{ property: 'due' }]
    expect(captureTextProperty(type({ primary: 'due' }), form({ fields }))).toBeUndefined()
  })
})

const template = (extra: Record<string, unknown>) =>
  ({ name: '', properties: {}, content: '', relations: [], ...extra }) as never

function plan(config: Record<string, unknown>, sources: Partial<CaptureSources> = {}) {
  return planCapture(
    {
      form: form(config),
      type: type(),
      templates: [],
      listRelations: [],
      defaults: {},
      ...sources,
    },
    'title',
    'x'
  )
}

describe('planCapture, required fields', () => {
  it.each([
    ['no required field', { fields: [{ property: 'title' }] }, {}, false],
    ['an empty required property', { fields: [{ property: 'due' }] }, {}, true],
    ['a schema default counts', { fields: [{ property: 'size' }] }, {}, false],
    ['required by the form', { fields: [{ property: 'note', required: true }] }, {}, true],
    ['a hidden field', { fields: [{ property: 'due', hidden: true }] }, {}, false],
    [
      'a field its condition hides',
      { fields: [{ property: 'due', visible_when: "form.title == 'y'" }] },
      {},
      false,
    ],
    [
      'a field its condition shows',
      { fields: [{ property: 'due', visible_when: "form.title == 'x'" }] },
      {},
      true,
    ],
    [
      'required_when that holds',
      { fields: [{ property: 'note', required_when: "form.title == 'x'" }] },
      {},
      true,
    ],
    [
      'an empty required relation',
      { relations: [{ relation: 'owner', required: true }] },
      {},
      true,
    ],
    [
      'a filled required relation',
      { relations: [{ relation: 'owner', required: true }] },
      { owner: [{ id: 'P-1', type: 'person' }] },
      false,
    ],
  ])('%s', (_name, config, defaults, opens) => {
    expect(plan(config, { defaults }) === undefined).toBe(opens)
  })
})

describe('planCapture, values', () => {
  const note = (extra: Record<string, unknown> = {}) => ({
    fields: [{ property: 'title' }, { property: 'note', default: 'form', ...extra }],
  })

  it.each([
    ['holds', "form.title == 'x'", { title: 'x', note: 'form' }],
    ['does not hold', "form.title == 'y'", { title: 'x' }],
    ['does not parse', 'form.title ==', { title: 'x' }],
  ])('keeps a conditional default only while its condition holds: %s', (_n, visible_when, want) => {
    expect(plan(note({ visible_when }))?.properties).toEqual(want)
  })

  it('judges a condition on the template and list values', () => {
    const config = note({ visible_when: "form.kind == 'a' and form.size == 3" })
    const sources = {
      templates: [template({ properties: { kind: 'a' } })],
      list: { entity_type: 'task', properties: { size: 3 } },
    }
    expect(plan(config, sources)?.properties).toEqual({ title: 'x', note: 'form', size: 3 })
  })

  it('lets the default template win over the form, and the server apply it', () => {
    const templates = [template({ properties: { note: 'template' }, content: 'Body' })]
    expect(plan(note(), { templates })).toMatchObject({
      properties: { title: 'x' },
      content: undefined,
    })
  })

  it('sends a named first template, which the server does not apply itself', () => {
    const templates = [template({ name: 'big', properties: { note: 'big' }, content: 'Body' })]
    expect(plan(note(), { templates })).toMatchObject({
      properties: { title: 'x', note: 'big' },
      content: 'Body',
    })
  })

  it('lets the list win over the template', () => {
    const sources = {
      templates: [template({ properties: { note: 'template' } })],
      list: { entity_type: 'task', properties: { note: 'list' } },
    }
    expect(plan(note(), sources)?.properties.note).toBe('list')
  })

  it.each([
    ['a schema default', { size: null }, {}],
    ['the template', { note: null }, { note: 'template' }],
  ])(
    'needs the form when the list clears what %s fills in again',
    (_n, properties, fromTemplate) => {
      const templates = [template({ properties: fromTemplate })]
      const list = { entity_type: 'task', properties }
      expect(plan(note(), { templates, list })).toBeUndefined()
    }
  )

  it('needs the form when a condition hides the text field', () => {
    expect(
      plan({ fields: [{ property: 'title', visible_when: "form.title == 'y'" }] })
    ).toBeUndefined()
  })
})

describe('planCapture, relations', () => {
  const owner = (extra: Record<string, unknown> = {}) => ({
    relations: [{ relation: 'owner', has_default: true, ...extra }],
  })
  const relations = [{ relation: 'owner', target: 'P-1' }]

  it('needs the form for a template relation the form saves', () => {
    expect(plan(owner(), { templates: [template({ relations })] })).toBeUndefined()
  })

  it('ignores a template relation the form does not save either', () => {
    expect(plan({}, { templates: [template({ relations })] })).toBeDefined()
    const incoming = owner({ direction: 'incoming', has_default: false })
    expect(plan(incoming, { templates: [template({ relations })] })).toBeDefined()
  })

  it('names the defaults that gave no entity, unless a condition hides them', () => {
    expect(plan(owner(), { listRelations: ['watcher', 'owner'] })?.unfilled).toEqual([
      'owner',
      'watcher',
    ])
    expect(plan(owner({ visible_when: "form.title == 'y'" }))?.unfilled).toEqual([])
  })
})
