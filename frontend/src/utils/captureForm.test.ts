import { describe, expect, it } from 'vitest'
import type { EntityType, FormConfig } from '@/types'
import {
  captureFields,
  captureTextProperty,
  hasRelationDefaults,
  missesRequiredField,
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

describe('missesRequiredField', () => {
  const title = { title: 'x' }
  it.each([
    ['no required field', { fields: [{ property: 'title' }] }, title, {}, false],
    ['an empty required property', { fields: [{ property: 'due' }] }, title, {}, true],
    ['a schema default counts', { fields: [{ property: 'size' }] }, title, {}, false],
    ['required by the form', { fields: [{ property: 'note', required: true }] }, title, {}, true],
    ['a hidden field', { fields: [{ property: 'due', hidden: true }] }, title, {}, false],
    [
      'a field its condition hides',
      { fields: [{ property: 'due', visible_when: "form.title == 'y'" }] },
      title,
      {},
      false,
    ],
    [
      'a field its condition shows',
      { fields: [{ property: 'due', visible_when: "form.title == 'x'" }] },
      title,
      {},
      true,
    ],
    [
      'required_when that holds',
      { fields: [{ property: 'note', required_when: "form.title == 'x'" }] },
      title,
      {},
      true,
    ],
    [
      'an empty required relation',
      { relations: [{ relation: 'owner', required: true }] },
      title,
      {},
      true,
    ],
    [
      'a filled required relation',
      { relations: [{ relation: 'owner', required: true }] },
      title,
      { owner: [{ id: 'P-1', type: 'person' }] },
      false,
    ],
  ])('%s', (_name, config, properties, relations, want) => {
    expect(missesRequiredField(form(config), type(), properties, relations)).toBe(want)
  })
})
