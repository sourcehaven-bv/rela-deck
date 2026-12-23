import { describe, it, expect, beforeEach } from 'vitest'
import { nextTick, ref, shallowRef } from 'vue'
import type { ViewSection } from '@/api/views'
import type { Entity } from '@/types'
import { workspaceReadOnly } from '@/api/workspaceReadOnly'
import { useEmptyFieldHiding } from './useEmptyFieldHiding'
import { reloadShowEmptyFields } from './useShowEmptyFields'

function section(hide = true): ViewSection {
  return {
    heading: 'Details',
    sectionId: 'details',
    display: 'properties',
    isEmpty: false,
    isGrouped: false,
    hasContent: false,
    hide: hide ? ['empty_fields'] : undefined,
    fields: [
      { property: 'title', label: 'Title' },
      { property: 'note', label: 'Note' },
    ],
  }
}

function entity(id: string, properties: Record<string, unknown>): Entity {
  return { id, type: 'task', properties } as Entity
}

function setup(sec: ViewSection, initial: Entity) {
  const entry = ref<Entity | null>(initial)
  const sections = shallowRef<ViewSection[]>([sec])
  const commented = ref<string[]>([])
  const toggleOffered = ref(true)
  const hiding = useEmptyFieldHiding({
    sections: () => sections.value,
    entry: () => entry.value,
    servedRef: () => (entry.value ? `${entry.value.type}/${entry.value.id}` : null),
    hasComments: (property) => commented.value.includes(property),
    comments: () => commented.value,
    getPropertyDef: () => undefined,
    getInverseName: (relation) => (relation === 'owns' ? 'has_owner' : undefined),
    toggleOffered: () => toggleOffered.value,
  })
  return { toggleOffered, entry, sections, commented, ...hiding }
}

describe('useEmptyFieldHiding', () => {
  beforeEach(() => {
    localStorage.clear()
    reloadShowEmptyFields()
    workspaceReadOnly.value = false
  })

  it('hides empty fields only on a section that asks for it', () => {
    const on = section()
    const off = section(false)
    const { hiddenKeys, visibleFields, sections } = setup(on, entity('T-1', { title: 'A' }))
    sections.value = [on, off]
    expect([...hiddenKeys(on)]).toEqual(['note'])
    expect(visibleFields(on)?.map((f) => f.property)).toEqual(['title'])
    expect(hiddenKeys(off).size).toBe(0)
  })

  it('shows everything while the toggle is on, and hides again when off', () => {
    const sec = section()
    const { hiddenKeys, emptyKeys, setShowEmptyFields } = setup(sec, entity('T-1', { title: 'A' }))
    setShowEmptyFields(true)
    expect(hiddenKeys(sec).size).toBe(0)
    expect([...emptyKeys(sec)]).toEqual(['note'])
    setShowEmptyFields(false)
    expect([...hiddenKeys(sec)]).toEqual(['note'])
  })

  it('keeps a field cleared on this entity, and forgets it on the next one', async () => {
    const sec = section()
    const { entry, hiddenKeys } = setup(sec, entity('T-1', { title: 'A', note: 'n' }))
    expect(hiddenKeys(sec).size).toBe(0)

    entry.value = entity('T-1', { title: 'A', note: '' })
    await nextTick()
    expect(hiddenKeys(sec).size).toBe(0)

    entry.value = entity('T-2', { title: 'B' })
    await nextTick()
    expect([...hiddenKeys(sec)]).toEqual(['note'])
  })

  it('does not keep a field the toggle revealed', async () => {
    const sec = section()
    const { hiddenKeys, setShowEmptyFields, entry } = setup(sec, entity('T-1', { title: 'A' }))
    setShowEmptyFields(true)
    entry.value = entity('T-1', { title: 'A' })
    await nextTick()
    setShowEmptyFields(false)
    expect([...hiddenKeys(sec)]).toEqual(['note'])
  })

  it('shows a hidden field once it gets a value', async () => {
    const sec = section()
    const { entry, hiddenKeys } = setup(sec, entity('T-1', { title: 'A' }))
    entry.value = entity('T-1', { title: 'A', note: 'set elsewhere' })
    await nextTick()
    expect(hiddenKeys(sec).size).toBe(0)
  })

  it('keeps a field the user edited, before its save lands', () => {
    const sec = section()
    const { hiddenKeys, keep, setShowEmptyFields } = setup(sec, entity('T-1', { title: 'A' }))
    setShowEmptyFields(true)
    keep('note')
    setShowEmptyFields(false)
    expect(hiddenKeys(sec).size).toBe(0)
  })

  it('keeps a field whose last comment is deleted', async () => {
    const sec = section()
    const { commented, hiddenKeys } = setup(sec, entity('T-1', { title: 'A' }))
    commented.value = ['note']
    await nextTick()
    expect(hiddenKeys(sec).size).toBe(0)
    commented.value = []
    await nextTick()
    expect(hiddenKeys(sec).size).toBe(0)
  })

  it('reports a section whose every field is hidden, counting a repeated field once', () => {
    const sec = section()
    sec.fields = [
      { property: 'note', label: 'Note' },
      { property: 'note', label: 'Note again' },
    ]
    const { allEmpty, emptyKeys } = setup(sec, entity('T-1', {}))
    expect(allEmpty(sec)).toBe(true)
    expect(emptyKeys(sec).size).toBe(1)
  })

  it.each([
    ['owns', false, true],
    ['no_inverse', false, false],
    ['owns', true, false],
  ])('incoming %s, workspace read-only %s: stays %s', (relation, readOnly, stays) => {
    workspaceReadOnly.value = readOnly
    const sec = section()
    sec.fields = [
      { relation, label: 'Owner', direction: 'incoming', render: 'input', creatable: true },
    ]
    const { allEmpty, emptyKeys, visibleFields } = setup(sec, entity('T-1', {}))
    expect(visibleFields(sec)).toHaveLength(stays ? 1 : 0)
    expect(emptyKeys(sec).size).toBe(stays ? 0 : 1)
    expect(allEmpty(sec)).toBe(!stays)
  })

  it('hides a fillable empty field once the right to fill it goes', async () => {
    const sec = section()
    const owner = {
      relation: 'owns',
      label: 'Owner',
      direction: 'incoming',
      render: 'input',
    } as const
    sec.fields = [{ ...owner, creatable: true }]
    const { sections, visibleFields } = setup(sec, entity('T-1', {}))
    expect(visibleFields(sec)).toHaveLength(1)
    const reloaded = { ...sec, fields: [{ ...owner, creatable: false }] }
    sections.value = [reloaded]
    await nextTick()
    expect(visibleFields(reloaded)).toEqual([])
  })

  it('keeps a relation field whose last target is removed', async () => {
    const sec = section()
    const owner = {
      relation: 'owns',
      label: 'Owner',
      direction: 'incoming',
      render: 'input',
    } as const
    sec.fields = [{ ...owner, removable: true, targets: [{ id: 'P-1', title: 'Anna' }] }]
    const { sections, visibleFields } = setup(sec, entity('T-1', {}))
    const reloaded = { ...sec, fields: [{ ...owner, targets: [] }] }
    sections.value = [reloaded]
    await nextTick()
    expect(visibleFields(reloaded)).toHaveLength(1)
  })

  it('keeps empty fields hidden where the toggle is not offered', () => {
    const sec = section()
    const { hiddenKeys, setShowEmptyFields, toggleOffered } = setup(
      sec,
      entity('T-1', { title: 'A' })
    )
    setShowEmptyFields(true)
    toggleOffered.value = false
    expect([...hiddenKeys(sec)]).toEqual(['note'])
  })
})
