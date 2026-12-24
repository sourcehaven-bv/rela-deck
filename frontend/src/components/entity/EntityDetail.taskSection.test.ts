// A table section named by `ui.deck.entity_pages.<type>.task_sections` shows
// its rows as tasks: status icon, title, short date and person.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { PiniaColada } from '@pinia/colada'
import EntityDetail from './EntityDetail.vue'
import EntityActionsMenu from './EntityActionsMenu.vue'
import { useSchemaStore, useUIStore } from '@/stores'
import { i18n } from '@/i18n'
import type { ViewResponse, ViewRow, ViewSection } from '@/api'
import type { TaskSectionConfig } from '@/types/deck'
import { _setEntityPluralForTest } from '@/api/entities'

const { fetchViewMock, moveRelationMock, push } = vi.hoisted(() => ({
  fetchViewMock: vi.fn(),
  moveRelationMock: vi.fn(),
  push: vi.fn(),
}))

vi.mock('@/api', async (orig) => ({
  ...(await orig<typeof import('@/api')>()),
  fetchView: (...a: unknown[]) => fetchViewMock(...a),
  getCommands: () => Promise.resolve([]),
}))
vi.mock('@/api/entities', async (orig) => ({
  ...(await orig<typeof import('@/api/entities')>()),
  moveRelation: (...a: unknown[]) => moveRelationMock(...a),
}))
vi.mock('vue-router', async (orig) => ({
  ...(await orig<typeof import('vue-router')>()),
  useRoute: () => ({ query: {}, params: {}, path: '/entity/job/J-1', fullPath: '/entity/job/J-1' }),
  useRouter: () => ({
    push,
    replace: vi.fn(),
    back: vi.fn(),
    resolve: (to: string) => ({ href: to }),
  }),
}))

const config: TaskSectionConfig = {
  status: 'state',
  done: ['done', 'dropped'],
  date: 'due',
  person: 'assigned',
}

function row(id: string, state: string[], due: string[], person: string[] = ['Ann']): ViewRow {
  return {
    entityId: id,
    entityType: 'job',
    cells: [
      { values: [`Title ${id}`], propType: 'string', link: `/entity/job/${id}` },
      { values: state, propType: 'jobstate' },
      { values: due, propType: 'date' },
      { values: person },
    ],
  }
}

function section(over: Partial<ViewSection> = {}): ViewSection {
  return {
    heading: 'Subtasks',
    sectionId: 'subtasks',
    source: 'subs',
    display: 'table',
    isEmpty: false,
    isGrouped: false,
    hasContent: false,
    columns: [
      { property: 'title', label: 'Title', link: 'detail' },
      { property: 'state', label: 'State' },
      { property: 'due', label: 'Due' },
      { relation: 'assigned', label: 'Person' },
    ],
    rows: [row('J-2', ['done'], ['2026-08-23']), row('J-3', ['open'], ['2026-12-27'])],
    ...over,
  }
}

const create = {
  relation: 'part',
  linkAs: 'to' as const,
  peerId: 'J-1',
  flow: 'page' as const,
  targets: [{ entityType: 'job', formId: 'create_job', label: 'Job' }],
}

describe('EntityDetail task section', () => {
  let pinia: ReturnType<typeof createPinia>
  let wrapper: VueWrapper | undefined

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T12:00:00Z') })
    pinia = createPinia()
    setActivePinia(pinia)
    fetchViewMock.mockReset()
    moveRelationMock.mockReset().mockResolvedValue(undefined)
    push.mockReset()
    const schema = useSchemaStore()
    schema.entityTypes.set('job', {
      name: 'job',
      label: 'Job',
      properties: {
        title: { type: 'string' },
        state: {
          type: 'enum',
          values: ['open', 'done', 'dropped'],
          labels: { open: 'Open', done: 'Finished' },
        },
        due: { type: 'date' },
      },
    } as never)
    schema.loaded = true
    _setEntityPluralForTest('job', 'jobs')
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    i18n.global.locale.value = 'en'
    vi.useRealTimers()
  })

  async function show(
    sec: ViewSection,
    setting: TaskSectionConfig | null = config,
    create?: ViewResponse['create'],
    page: object = {}
  ) {
    const schema = useSchemaStore()
    schema.deck = setting
      ? { entity_pages: { job: { ...page, task_sections: { subs: setting } } } }
      : {}
    const view: ViewResponse = {
      entry: { id: 'J-1', type: 'job', properties: { title: 'Parent' } },
      sections: [sec],
      create,
    }
    fetchViewMock.mockResolvedValue(view)
    wrapper = mount(EntityDetail, {
      props: { entityType: 'job', entityId: 'J-1' },
      global: {
        plugins: [pinia, PiniaColada],
        stubs: { DocumentsPanel: true, CommentsPanel: true },
      },
      attachTo: document.body,
    })
    await flushPromises()
    return wrapper
  }

  const taskRows = (w: VueWrapper) => w.findAll('.task-row')

  it('shows the count, the status, the title link, the date and the person', async () => {
    const w = await show(section())
    expect(w.find('.task-section h2').text()).toBe('Subtasks · 2')
    const name = w.find('.task-section').attributes('aria-labelledby')
    expect(w.find(`#${name}`).text()).toBe('Subtasks')
    const [done, open] = taskRows(w)
    expect(done.find('[role="img"]').attributes('aria-label')).toBe('Finished')
    expect(done.find('.lucide-check').exists()).toBe(true)
    expect(open.find('[role="img"]').attributes('aria-label')).toBe('Open')
    expect(open.find('.lucide-check').exists()).toBe(false)
    expect(done.find('a').attributes('href')).toBe('/entity/job/J-2')
    expect(done.find('.task-row__date').text()).toBe('Aug 23')
    expect(done.find('.task-row__person').text()).toBe('Ann')
  })

  it.each([
    ['done after the date', ['done'], '2026-08-23', 'done'],
    ['done with a second done value', ['dropped'], '2026-08-23', 'done'],
    ['done before the date', ['done'], '2027-01-05', 'done'],
    ['open with a passed date', ['open'], '2026-12-22', 'late'],
    ['open and due today', ['open'], '2026-12-23', ''],
    ['open and due later', ['open'], '2026-12-24', ''],
    ['without a readable status', [], '2026-12-01', ''],
    ['open with a date that is not one', ['open'], 'soon', ''],
  ])('marks a task %s', async (_name, state, due, want) => {
    const w = await show(section({ rows: [row('J-2', state, [due])] }))
    const [task] = taskRows(w)
    expect(task.classes().includes('task-row--done')).toBe(want === 'done')
    expect(task.classes().includes('task-row--late')).toBe(want === 'late')
    expect(task.find('.task-row__date').text().includes('Overdue:')).toBe(want === 'late')
  })

  it('takes today from the time zone of the user', async () => {
    vi.setSystemTime(new Date('2026-12-23T23:30:00Z'))
    useUIStore().datetimeTimezone = 'Europe/Amsterdam'
    const w = await show(section({ rows: [row('J-2', ['open'], ['2026-12-23'])] }))
    expect(taskRows(w)[0].classes()).toContain('task-row--late')
  })

  it('names the late state in Dutch', async () => {
    i18n.global.locale.value = 'nl'
    const w = await show(section({ rows: [row('J-2', ['open'], ['2026-08-23'])] }))
    expect(taskRows(w)[0].find('.task-row__date').text()).toContain('Te laat:')
  })

  it('leaves the date and the person empty when the server sends none', async () => {
    const bare = row('J-2', ['open'], [], [])
    bare.cells[2]!.values = null as never
    const w = await show(section({ rows: [bare] }))
    expect(taskRows(w)[0].find('.task-row__date').text()).toBe('')
    expect(taskRows(w)[0].find('.task-row__person').text()).toBe('')
  })

  it('opens the create flow with the configured text, under the list', async () => {
    const w = await show(section({ create }), { ...config, add_label: 'Add subtask' })
    const button = w.find('.task-section .section-create button')
    expect(button.text()).toBe('Add subtask')
    await button.trigger('click')
    expect(push).toHaveBeenCalledWith(expect.objectContaining({ path: '/form/create_job' }))
  })

  it('keeps the label of the server without a text, and no control without the right', async () => {
    let w = await show(section({ create }))
    expect(w.find('.task-section .section-create button').text()).toBe('Job')
    w.unmount()
    w = await show(section())
    expect(w.find('.task-section .section-create').exists()).toBe(false)
  })

  describe('with several types to create', () => {
    const several = {
      ...create,
      heading: 'Subtasks',
      targets: [{ entityType: 'chore', formId: 'create_chore', label: 'Chore' }, ...create.targets],
    }
    const own = { ...config, add_label: 'Add subtask', add_own_type: true }
    const header = (w: VueWrapper) =>
      w.findAll('.section-create').filter((el) => !el.element.closest('.task-section'))

    it('opens the form of the own type directly, from the section and the header', async () => {
      const w = await show(section({ create: several }), own, [several])
      const buttons = [w.find('.task-section .section-create button'), header(w)[0]!.find('button')]
      for (const button of buttons) {
        expect(button.text()).toBe('Add subtask')
        expect(button.attributes('aria-haspopup')).toBeUndefined()
        push.mockReset()
        await button.trigger('click')
        expect(push).toHaveBeenCalledWith(expect.objectContaining({ path: '/form/create_job' }))
      }
    })

    it('offers the own type in the menu of the icon bar', async () => {
      const w = await show(section({ create: several }), own, [several], { icon_bar: true })
      const actions = w.getComponent(EntityActionsMenu).props('actions') as { label: string }[]
      const labels = actions.map((a) => a.label)
      expect(labels).toContain('Add subtask')
      expect(labels.filter((l) => l.includes('Chore') || l.includes('Job'))).toEqual([])
    })

    it('offers nothing without the right to create the own type', async () => {
      const others = { ...several, targets: several.targets.slice(0, 1) }
      const w = await show(section({ create: others }), own, [others])
      expect(w.find('.section-create').exists()).toBe(false)
    })

    it('keeps the menu without the setting, and for another relation', async () => {
      let w = await show(section({ create: several }), config, [several])
      expect(w.find('.task-section [aria-haspopup="menu"]').exists()).toBe(true)
      w.unmount()
      w = await show(section({ create: several }), own, [{ ...several, relation: 'blocks' }])
      expect(header(w)[0]!.find('[aria-haspopup="menu"]').exists()).toBe(true)
    })
  })

  it('shows the empty message and still offers to create', async () => {
    const w = await show(section({ isEmpty: true, rows: [], emptyMessage: 'Nothing yet', create }))
    expect(w.find('.task-section h2').text()).toBe('Subtasks · 0')
    expect(w.find('.task-section__empty').text()).toBe('Nothing yet')
    expect(w.find('.task-section .section-create').exists()).toBe(true)
  })

  it('moves a row with the keyboard, only when the server allows it', async () => {
    const order = { relation: 'part', anchor: 'J-1', anchor_type: 'job', movable: true }
    let w = await show(section({ relationOrder: order }))
    await w.findAll('.ordered-row__handle')[1]!.trigger('keydown', { key: 'ArrowUp' })
    await flushPromises()
    expect(moveRelationMock).toHaveBeenCalledOnce()
    expect(w.find('.task-section [role="status"]').text()).toBe('Title J-3 moved up')
    w.unmount()
    w = await show(section({ relationOrder: { ...order, movable: false } }))
    expect(w.find('.ordered-row__handle').exists()).toBe(false)
  })

  it('offers the edit form of a row', async () => {
    const w = await show(
      section({ rows: [{ ...row('J-2', ['open'], []), editFormId: 'edit_job' }] })
    )
    await w.find('.task-row__edit').trigger('click')
    expect(push).toHaveBeenCalledOnce()
  })

  it.each<[string, Partial<ViewSection>, TaskSectionConfig | null]>([
    ['without the setting', {}, null],
    [
      'without the status column',
      { columns: [{ property: 'title' }, { property: 'due' }] },
      config,
    ],
    [
      'with an editable column',
      { columns: section().columns!.map((c) => ({ ...c, render: 'input' as const })) },
      config,
    ],
    ['for another source', { source: 'other' }, config],
  ])('stays a table %s', async (_name, over, setting) => {
    const w = await show(section(over), setting)
    expect(w.find('.task-section').exists()).toBe(false)
    expect(w.find('table.data-table').exists()).toBe(true)
  })
})
