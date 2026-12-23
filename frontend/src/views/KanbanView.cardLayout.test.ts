import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { PiniaColada } from '@pinia/colada'
import RlAvatar from 'rela-components/components/data/RlAvatar.vue'
import KanbanView from './KanbanView.vue'
import { useSchemaStore } from '@/stores/schema'
import { i18n } from '@/i18n'
import { _setEntityPluralForTest } from '@/api/entities'
import type { Entity } from '@/types'

// The card layout of `ui.deck.boards.<id>.card_footer` (TKT-M4K8QD).

const listAllEntitiesMock = vi.fn()
vi.mock('@/api', async (orig) => ({
  ...(await orig<typeof import('@/api')>()),
  listAllEntities: (...args: unknown[]) => listAllEntitiesMock(...args),
}))

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ query: {}, path: '/kanban/board' }),
}))

vi.mock('@/composables/useBackTarget', () => ({ useBackTarget: () => null }))

const FIELDS = [
  { property: 'labels', label: 'Labels' },
  { property: 'priority', show_label: false },
  { relation: 'in-project', direction: 'outgoing', label: 'Project' },
  { relation: 'assigned', direction: 'incoming', show_label: false },
  { property: 'due', show_label: false },
  {
    relation: 'subtask',
    direction: 'outgoing',
    display: 'count',
    label: 'subtasks',
    show_label: false,
  },
  { comments: true, show_label: false },
]
const FOOTER = ['assigned', 'comments', 'subtask', 'due']

const project = (id: string, properties = {}): Entity => ({
  id,
  type: 'project',
  _title: `Project ${id}`,
  properties,
})
const PERSON: Entity = {
  id: 'P-1',
  type: 'person',
  _title: 'Ada Lovelace',
  properties: { photo: 'attachments/P-1/photo/ab12/ada 1.png', website: 'https://x.example/a.png' },
}
const TASK: Entity = {
  id: 'T-1',
  type: 'task',
  properties: {
    title: 'Call back',
    status: 'todo',
    labels: ['design', 'code'],
    priority: 'high',
    due: `${new Date().getFullYear()}-08-06`,
  },
  relations: {
    'in-project': ['PR-1'],
    assigned_inverse: ['P-1'],
    subtask: ['T-2', 'T-3', 'T-4', 'T-5', 'T-6'],
  },
  _comment_count: 2,
}

describe('KanbanView card layout', () => {
  let pinia: ReturnType<typeof createPinia>
  beforeEach(() => {
    pinia = createPinia()
    setActivePinia(pinia)
    _setEntityPluralForTest('task', 'tasks')
    _setEntityPluralForTest('person', 'persons')
    listAllEntitiesMock.mockReset()
  })
  afterEach(() => {
    document.body.innerHTML = ''
    i18n.global.locale.value = 'en'
  })

  async function mountBoard(
    opts: {
      task?: Partial<Entity>
      included?: Entity[]
      board?: Record<string, unknown>
      types?: Record<string, { marker: string }>
      kanban?: Record<string, unknown>
    } = {}
  ) {
    const store = useSchemaStore()
    store.deck = {
      boards: { board: opts.board ?? { card_footer: FOOTER, card_avatar: 'photo' } },
      types: opts.types ?? { project: { marker: 'mark' } },
    }
    store.styles = { mark: { mark_1: 'badge-teal' } }
    store.kanbans.set('board', {
      entity: 'task',
      column_property: 'status',
      columns: [{ value: 'todo', label: 'Todo' }],
      card: { title: 'title', fields: FIELDS },
      ...opts.kanban,
    } as never)
    store.entityTypes.set('task', {
      name: 'task',
      label: 'Task',
      properties: {
        title: { type: 'string' },
        status: { type: 'enum', values: ['todo'] },
        labels: { type: 'enum', values: ['design', 'code'], list: true },
        priority: { type: 'enum', values: ['high'] },
        due: { type: 'date' },
      },
    } as never)
    store.entityTypes.set('project', {
      name: 'project',
      label: 'Project',
      properties: { mark: { type: 'enum', values: ['mark_1'] }, note: { type: 'string' } },
    } as never)
    store.entityTypes.set('person', {
      name: 'person',
      label: 'Person',
      properties: { photo: { type: 'file' }, website: { type: 'string' } },
    } as never)
    const included = opts.included ?? [project('PR-1', { mark: 'mark_1' }), PERSON]
    listAllEntitiesMock.mockResolvedValue({
      data: [{ ...TASK, ...opts.task }],
      meta: { total: 1, page: 1, per_page: 25, has_more: false },
      included: Object.fromEntries(included.map((e) => [e.id, e])),
    })
    const wrapper = mount(KanbanView, {
      props: { id: 'board' },
      attachTo: document.body,
      global: { plugins: [pinia, PiniaColada] },
    })
    await flushPromises()
    return wrapper
  }

  it('shows the footer fields in the footer and every other field as a row', async () => {
    const wrapper = await mountBoard()
    const rows = wrapper.findAll('.card-row')
    expect(rows.map((r) => r.text())).toEqual(['Labelsdesign code', 'high', 'ProjectProject PR-1'])
    expect(wrapper.find('.card-person').text()).toBe('Ada Lovelace')
    expect(
      wrapper.findAll('.card-details [aria-hidden="true"]:not(svg)').map((e) => e.text())
    ).toEqual(['2', '5', 'Aug 6'])
  })

  it('keeps a count that is not in the footer as a row', async () => {
    const wrapper = await mountBoard({ board: { card_footer: ['due'] } })
    expect(wrapper.find('.card-layout').text()).toContain('5 subtasks')
    expect(wrapper.findAll('.card-row')).toHaveLength(6)
  })

  it('names the counts and the date for a screen reader, in both languages', async () => {
    const names = (w: Awaited<ReturnType<typeof mountBoard>>) =>
      w.findAll('.card-details .rl-visually-hidden').map((e) => e.text())
    const wrapper = await mountBoard()
    const year = new Date().getFullYear()
    expect(names(wrapper)).toEqual(['2 comments', '5 subtasks', `due: Aug 6, ${year}`])
    const link = wrapper.find('.kanban-card')
    expect(link.attributes('aria-describedby')).toBe(wrapper.find('.card-layout').attributes('id'))

    i18n.global.locale.value = 'nl'
    await flushPromises()
    expect(names(wrapper)[0]).toBe('2 reacties')
  })

  it('leaves out counts of zero, empty rows and an empty footer', async () => {
    const wrapper = await mountBoard({
      task: { properties: { title: 'Bare', status: 'todo' }, relations: {}, _comment_count: 0 },
    })
    expect(wrapper.find('.card-row').exists()).toBe(false)
    expect(wrapper.find('.card-footer').exists()).toBe(false)
  })

  it('leaves the board without the setting as it was', async () => {
    const wrapper = await mountBoard({ board: { hide_card_ids: true } })
    expect(wrapper.find('.card-layout').exists()).toBe(false)
    expect(wrapper.find('.card-fields').text()).toContain('Project PR-1')
    expect(wrapper.find('.kanban-card').attributes('aria-describedby')).toBeUndefined()
  })

  it('lays out the cards of a swimlane board too', async () => {
    const wrapper = await mountBoard({ kanban: { swimlane_property: 'priority' } })
    expect(wrapper.find('.card-layout .card-person').text()).toBe('Ada Lovelace')
  })

  describe('avatar', () => {
    const src = (w: Awaited<ReturnType<typeof mountBoard>>) =>
      w.findComponent(RlAvatar).props('src')

    it('shows the photo from the served property', async () => {
      const wrapper = await mountBoard()
      expect(src(wrapper)).toBe('/api/v1/persons/P-1/_attachments/photo/ada%201.png')
    })

    it('falls back to initials when the photo does not load', async () => {
      const wrapper = await mountBoard()
      await wrapper.find('.card-person img').trigger('error')
      expect(wrapper.find('.card-person img').exists()).toBe(false)
      expect(wrapper.find('.rl-avatar').text()).toBe('AL')
    })

    it.each([
      ['a photo the reader may not see', { ...PERSON, properties: {} }, 'photo'],
      ['a text property with a URL', PERSON, 'website'],
      ['no setting', PERSON, undefined],
    ])('shows initials for %s', async (_name, person, card_avatar) => {
      const wrapper = await mountBoard({
        included: [person],
        board: { card_footer: FOOTER, card_avatar },
      })
      expect(src(wrapper)).toBeUndefined()
      expect(wrapper.find('.rl-avatar').text()).toBe('AL')
    })
  })

  describe('marker', () => {
    const tag = (w: Awaited<ReturnType<typeof mountBoard>>) => w.find('.marker-tag')

    it('gives a relation tag the style of the marker value', async () => {
      const wrapper = await mountBoard()
      expect(tag(wrapper).classes()).toContain('badge--teal')
      expect(tag(wrapper).text()).toBe('Project PR-1')
    })

    it.each([
      ['no value', [project('PR-1')], undefined],
      ['a value without a style', [project('PR-1', { mark: 'mark_9' })], undefined],
      ['a type without the setting', [project('PR-1', { mark: 'mark_1' })], {}],
      [
        'a property that is not an enum',
        [project('PR-1', { note: 'mark_1' })],
        { project: { marker: 'note' } },
      ],
    ])('is neutral for %s', async (_name, included, types) => {
      const wrapper = await mountBoard({ included, types })
      expect(tag(wrapper).classes()).toContain('badge--gray')
      expect(tag(wrapper).text()).toBe('Project PR-1')
    })
  })
})
