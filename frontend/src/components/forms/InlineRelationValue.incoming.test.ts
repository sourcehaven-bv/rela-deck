// TKT-1NC0F7: a relation field whose edges end at the entity.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import InlineRelationValue from './InlineRelationValue.vue'
import { ApiError } from '@/api/errors'
import { workspaceReadOnly } from '@/api/workspaceReadOnly'
import { useSchemaStore } from '@/stores/schema'
import { useEntitiesStore } from '@/stores'
import type { Entity } from '@/types'

vi.mock('@/api', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@/api')
  return { ...actual, listAllEntities: vi.fn() }
})

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: {}, path: '/', name: 'entity' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

import { listAllEntities } from '@/api'

const people: Record<string, Entity[]> = {
  person: [
    { id: 'P-1', type: 'person', _title: 'Anna', properties: {} },
    { id: 'P-2', type: 'person', _title: 'Bram', properties: {} },
  ] as unknown as Entity[],
  team: [{ id: 'T-1', type: 'team', _title: 'Crew', properties: {} }] as unknown as Entity[],
}
const anna = { id: 'P-1', title: 'Anna' }
const bram = { id: 'P-2', title: 'Bram' }

let wrapper: VueWrapper | undefined

function seed(over: Record<string, unknown> = {}) {
  const schema = useSchemaStore()
  for (const [name, prefix] of [
    ['person', 'P-'],
    ['team', 'T-'],
  ]) {
    schema.entityTypes.set(name, { label: name, id_prefix: prefix, properties: {} } as never)
  }
  schema.relationTypes.set('assigned', {
    name: 'assigned',
    from: ['person'],
    to: ['task'],
    max_incoming: 1,
    inverse: { id: 'has_owner', label: 'Owner' },
    ...over,
  } as never)
  vi.mocked(listAllEntities).mockImplementation(
    (type: string) => Promise.resolve({ data: people[type] }) as never
  )
  return vi.spyOn(useEntitiesStore(), 'update').mockResolvedValue({} as Entity)
}

function mountField(
  targets: { id: string; title: string }[],
  rights: { creatable: boolean; removable: boolean },
  over: Record<string, unknown> = {}
) {
  wrapper = mount(InlineRelationValue, {
    props: {
      entityType: 'task',
      entityId: 'TASK-1',
      relation: 'assigned',
      label: 'Owner',
      targets,
      writable: rights.creatable || rights.removable,
      incoming: rights,
      ...over,
    },
    global: { stubs: { 'router-link': { props: ['to'], template: '<a :href="to"><slot /></a>' } } },
    attachTo: document.body,
  })
  return wrapper
}

const both = { creatable: true, removable: true }
const trigger = (w: VueWrapper) => w.find('button')
const rows = () => [...document.querySelectorAll<HTMLButtonElement>('[role=menuitem]')]
const rowTexts = () => rows().map((el) => el.textContent?.trim())

async function open(w: VueWrapper) {
  await trigger(w).trigger('click')
  await flushPromises()
}

async function pick(w: VueWrapper, title: string) {
  await open(w)
  const row = rows().find((el) => el.textContent?.trim() === title)
  expect(row, title).toBeTruthy()
  row!.click()
  await flushPromises()
}

describe('InlineRelationValue, incoming', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(listAllEntities).mockReset()
  })
  afterEach(() => {
    wrapper?.unmount()
    workspaceReadOnly.value = false
  })

  it.each([
    ['both', both, ['Bram', 'Remove Anna']],
    ['only removable', { creatable: false, removable: true }, ['Remove Anna']],
  ])('offers on a full field with %s', async (_name, rights, want) => {
    seed()
    const w = mountField([anna], rights)
    await open(w)
    expect(rowTexts()).toEqual(want)
  })

  it.each([
    ['no right', { creatable: false, removable: false }, {}, {}],
    ['only creatable on a full field', { creatable: true, removable: false }, {}, {}],
    ['a relation without inverse', both, { inverse: undefined }, {}],
    ['a display field', both, {}, { writable: false }],
  ])('is read-only with %s', (_name, rights, relation, props) => {
    seed(relation)
    const w = mountField([anna], rights, props)
    expect(trigger(w).exists()).toBe(false)
    expect(w.find('a').attributes('href')).toBe('/entity/person/P-1')
    expect(w.find('a').text()).toBe('Anna')
  })

  it('is read-only in a read-only workspace', () => {
    seed()
    workspaceReadOnly.value = true
    expect(trigger(mountField([anna], both)).exists()).toBe(false)
  })

  it('adds to an empty field under the inverse name', async () => {
    const update = seed()
    const w = mountField([], { creatable: true, removable: false })
    expect(w.text()).toContain('—')
    await pick(w, 'Anna')
    expect(update).toHaveBeenCalledExactlyOnceWith('task', 'TASK-1', {
      relations: { has_owner: { add: [{ type: 'person', id: 'P-1' }] } },
    })
    expect(w.find('a').text()).toBe('Anna')
    expect(w.emitted('changed')).toHaveLength(1)
  })

  it('replaces the source of a full field in one write', async () => {
    const update = seed()
    const w = mountField([anna], both)
    await pick(w, 'Bram')
    expect(update).toHaveBeenCalledExactlyOnceWith('task', 'TASK-1', {
      relations: { has_owner: { remove: [{ id: 'P-1' }], add: [{ type: 'person', id: 'P-2' }] } },
    })
    expect(w.findAll('a').map((a) => a.text())).toEqual(['Bram'])
  })

  it('removes one source and keeps the others', async () => {
    const update = seed({ max_incoming: undefined })
    const w = mountField([anna, bram], both)
    await pick(w, 'Remove Anna')
    expect(update).toHaveBeenCalledExactlyOnceWith('task', 'TASK-1', {
      relations: { has_owner: { remove: [{ id: 'P-1' }] } },
    })
    expect(w.findAll('a').map((a) => a.text())).toEqual(['Bram'])
  })

  it('restores the source and reports the status when the server refuses', async () => {
    const refused = new ApiError('no', { kind: 'http', status: 403, original: null })
    seed().mockRejectedValue(refused)
    const w = mountField([anna], both)
    await pick(w, 'Bram')
    expect(w.findAll('a').map((a) => a.text())).toEqual(['Anna'])
    expect(w.emitted('error')).toHaveLength(1)
    expect(w.emitted('error')![0][1]).toBe(403)
    expect(w.emitted('changed')).toBeUndefined()
  })

  it('sends nothing more while a save is on its way', async () => {
    const update = seed()
    let finish = () => {}
    update.mockReturnValue(new Promise((resolve) => (finish = () => resolve({} as Entity))))
    const w = mountField([anna], both)
    await open(w)
    const [first, second] = rows()
    first.click()
    second.click()
    await flushPromises()
    await open(w)
    expect(rows()).toEqual([])
    expect(update).toHaveBeenCalledTimes(1)
    finish()
    await flushPromises()
    await open(w)
    expect(rows()).not.toEqual([])
  })

  it('runs the save through the host', async () => {
    seed()
    const runWrite = vi.fn((send: () => Promise<unknown>) => send())
    await pick(mountField([anna], both, { runWrite }), 'Bram')
    expect(runWrite).toHaveBeenCalledTimes(1)
  })

  it('opens with the arrow key, focuses the first choice and returns focus', async () => {
    seed()
    const w = mountField([anna], both)
    const button = trigger(w).element as HTMLButtonElement
    expect(button.getAttribute('aria-label')).toBe('Change Owner: Anna')
    expect(button.getAttribute('aria-haspopup')).toBe('menu')
    button.focus()
    await trigger(w).trigger('keydown', { key: 'ArrowDown' })
    await flushPromises()
    expect(document.activeElement?.textContent?.trim()).toBe('Bram')
    ;(document.activeElement as HTMLElement).click()
    await flushPromises()
    expect(document.activeElement).toBe(button)
  })

  it('reports a failed candidate load and stays closed without a source to remove', async () => {
    seed()
    vi.mocked(listAllEntities).mockRejectedValue(new Error('offline'))
    const w = mountField([], both)
    await open(w)
    expect(w.emitted('error')![0][0]).toBe('offline')
    expect(rows()).toEqual([])
  })

  it('offers and links the sources of every type', async () => {
    seed({ from: ['person', 'team'], max_incoming: undefined })
    const w = mountField([anna, { id: 'T-1', title: 'Crew' }, { id: 'x', title: 'Other' }], both)
    expect(w.findAll('a').map((a) => a.attributes('href'))).toEqual([
      '/entity/person/P-1',
      '/entity/team/T-1',
    ])
    expect(w.text()).toContain('Other')
    await open(w)
    expect(rowTexts()).toEqual(['Bram', 'Remove Anna', 'Remove Crew', 'Remove Other'])
  })
})
