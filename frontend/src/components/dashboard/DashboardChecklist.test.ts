import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useToasts } from 'rela-components/components/feedback/useToasts'
import { api } from '@/api/client'
import { _setEntityPluralForTest } from '@/api/entities'
import { ApiError } from '@/api/errors'
import { useSchemaStore } from '@/stores/schema'
import { formatDate } from '@/utils/format'
import type { Entity } from '@/types'
import DashboardChecklist from './DashboardChecklist.vue'

vi.mock('@/api/client', () => ({ api: { get: vi.fn(), patch: vi.fn() } }))
const get = vi.mocked(api.get)
const patch = vi.mocked(api.patch)

enableAutoUnmount(afterEach)

function task(id: string, over: Partial<Entity> = {}): Entity {
  return {
    id,
    type: 'task',
    _title: `Task ${id}`,
    properties: { title: `Task ${id}`, status: 'doing', due: '2026-12-01' },
    _self: `/api/v1/tasks/${id}`,
    _actions: { update: true, delete: true },
    _versions: { properties: { status: `v1-${id}` } },
    ...over,
  }
}

const page = (data: Entity[]) => ({
  data,
  meta: { total: data.length, page: 1, per_page: 100, has_more: false },
})

/** The list answers `data`; a read of one row answers it from `single`. */
function listed(...data: Entity[]) {
  get.mockImplementation(async (path: string) => {
    if (path === '/tasks') return page(data)
    const one = single.get(path.replace('/tasks/', ''))
    if (one instanceof Error) throw one
    return one ?? {}
  })
}
const single = new Map<string, Entity | Error>()

const refused = () =>
  new ApiError('Changed by someone else', { kind: 'http', status: 412, original: null })

const reads = (path: string) => get.mock.calls.filter(([p]) => p === path)

/** Answers a PATCH with the entity it leaves behind. */
function saves(entity: Entity, version: string) {
  patch.mockImplementationOnce(async (_path, body) => ({
    ...entity,
    properties: { ...entity.properties, ...(body as Entity).properties },
    _versions: { properties: { status: version } },
  }))
}

async function render(rows: Entity[], world?: string) {
  const wrapper = mount(DashboardChecklist, {
    attachTo: document.body,
    props: {
      config: { list: 'mine', property: 'status', done: 'done', date: 'due' },
      card: {
        title: 'Mine',
        list: 'mine',
        display: 'table',
        index: 0,
        sort: [{ property: 'due', direction: 'asc' }],
      },
      rows,
      world,
      labelledBy: 'heading',
    },
    global: { stubs: { 'router-link': { props: ['to'], template: '<a :href="to"><slot/></a>' } } },
  })
  await flushPromises()
  const boxes = () => wrapper.findAll<HTMLInputElement>('input[type="checkbox"]')
  return {
    wrapper,
    boxes,
    state: () => boxes().map((b) => [b.element.checked, b.element.disabled]),
  }
}

const toasts = () => useToasts().toasts.value

describe('DashboardChecklist', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    get.mockReset()
    single.clear()
    patch.mockReset()
    for (const t of [...toasts()]) useToasts().dismiss(t.id)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    _setEntityPluralForTest('task', 'tasks')
    const store = useSchemaStore()
    store.lists.set('mine', {
      entity: 'task',
      title: 'Mine',
      columns: [],
      query_scope: 'open',
    } as never)
    store.entityTypes.set('task', {
      label: 'Task',
      properties: {
        title: { type: 'string' },
        due: { type: 'date' },
        status: { type: 'state', values: ['todo', 'doing', 'done'], labels: { done: 'Done' } },
      },
    } as never)
  })
  afterEach(() => vi.restoreAllMocks())

  it('shows a named box, a title link and the date', async () => {
    listed(task('T-1'))
    const { wrapper, state } = await render([task('T-1')])
    expect(wrapper.get('label').text()).toBe('Done: Task T-1')
    expect(wrapper.get('a').attributes('href')).toBe('/entity/task/T-1')
    expect(wrapper.get('.checklist-date').text()).toBe(formatDate('2026-12-01'))
    expect(wrapper.get('ul').attributes('aria-labelledby')).toBe('heading')
    expect(state()).toEqual([[false, false]])
  })

  it('reads the permissions once, as the card reads its rows', async () => {
    listed(task('T-1'), task('T-2'))
    await render([task('T-1'), task('T-2')], 'live')
    expect(reads('/tasks')).toHaveLength(1)
    expect(reads('/tasks')[0][1]).toMatchObject({
      field_verdicts: 'status',
      list_id: 'mine',
      query_scope: 'open',
      sort: 'due',
      world: 'live',
      per_page: 100,
    })
  })

  it.each<[string, Partial<Entity>]>([
    ['the row may not be updated', { _actions: { update: false, delete: false } }],
    ['the property is read-only', { _fields: { status: { writable: false } } }],
    ['the value is refused', { _fields: { status: { writable: true, options: { done: false } } } }],
    ['the property is hidden', { _redacted: ['status'], properties: {} }],
    ['the row has no version of the value', { _versions: { properties: { title: 'v1' } } }],
    ['the row has no versions', { _versions: undefined }],
    ['the row was done from the start', { properties: { status: 'done' } }],
  ])('locks the box when %s', async (_name, over) => {
    listed(task('T-1', over))
    const { boxes } = await render([task('T-1')])
    expect(boxes()[0].element.disabled).toBe(true)
    boxes()[0].element.click()
    await flushPromises()
    expect(patch).not.toHaveBeenCalled()
  })

  it('locks a row the list does not return, and says so when the read fails', async () => {
    listed(task('T-1'))
    const partial = await render([task('T-1'), task('T-2')])
    expect(partial.state()).toEqual([
      [false, false],
      [false, true],
    ])
    get.mockRejectedValue(new Error('down'))
    const failed = await render([task('T-1')])
    expect(failed.state()).toEqual([[false, true]])
    expect(failed.wrapper.get('[role="status"]').text()).toContain('cannot tick')
  })

  it('ticks with a guarded PATCH and undoes it against the new version', async () => {
    listed(task('T-1'))
    const { boxes, state } = await render([task('T-1')])
    saves(task('T-1'), 'v2')
    await boxes()[0].setValue(true)
    expect(state()).toEqual([[true, false]])
    await flushPromises()
    expect(patch.mock.calls[0].slice(0, 2)).toEqual([
      '/tasks/T-1',
      { properties: { status: 'done' }, preconditions: { properties: { status: 'v1-T-1' } } },
    ])
    expect(state()).toEqual([[true, false]])
    expect(toasts()).toHaveLength(1)
    expect(toasts()[0].title).toBe('"Task T-1" is done.')

    saves(task('T-1'), 'v3')
    toasts()[0].action?.onAction()
    await flushPromises()
    expect(patch.mock.calls[1][1]).toEqual({
      properties: { status: 'doing' },
      preconditions: { properties: { status: 'v2' } },
    })
    expect(state()).toEqual([[false, false]])
  })

  it('writes to the face on screen', async () => {
    const draft = task('T-1', { _self: '/api/v1/tasks/T-1@draft' })
    listed(draft)
    const { boxes } = await render([task('T-1')])
    saves(draft, 'v2')
    await boxes()[0].setValue(true)
    await flushPromises()
    expect(patch.mock.calls[0][0]).toBe('/tasks/T-1@draft')
  })

  it('reverts a refused tick, shows the error and reads the row again', async () => {
    listed(task('T-1'))
    const { boxes, state } = await render([task('T-1')])
    patch.mockRejectedValueOnce(refused())
    single.set('T-1', task('T-1', { _versions: { properties: { status: 'v9' } } }))
    await boxes()[0].setValue(true)
    await flushPromises()
    expect(reads('/tasks')).toHaveLength(1)
    expect(reads('/tasks/T-1')).toHaveLength(1)
    expect(state()).toEqual([[false, false]])
    expect(toasts().map((t) => t.tone)).toEqual(['danger'])

    saves(task('T-1'), 'v10')
    await boxes()[0].setValue(true)
    await flushPromises()
    expect(patch.mock.calls[1][1]).toMatchObject({
      preconditions: { properties: { status: 'v9' } },
    })
  })

  describe('with a list that leaves done rows out', () => {
    const rows = [task('T-1'), task('T-2')]

    async function tickFirst(world?: string) {
      listed(...rows)
      const view = await render(rows, world)
      saves(task('T-1'), 'v2')
      await view.boxes()[0].setValue(true)
      await flushPromises()
      listed(task('T-2'))
      return view
    }

    async function undoFirst() {
      const toast = toasts().find((t) => t.action)
      toast?.action?.onAction()
      await flushPromises()
    }

    it.each<[string, Entity | Error]>([
      ['is reread', task('T-2', { _versions: { properties: { status: 'v9' } } })],
      ['cannot be reread', new Error('down')],
    ])('keeps an earlier tick and its Undo when another row is refused and %s', async (_n, row) => {
      const { boxes, state } = await tickFirst('live')
      single.set('T-2', row)
      patch.mockRejectedValueOnce(refused())
      await boxes()[1].setValue(true)
      await flushPromises()
      expect(reads('/tasks/T-2')[0][1]).toEqual({ world: 'live' })
      expect(state()).toEqual([
        [true, false],
        [false, false],
      ])

      saves(task('T-1'), 'v3')
      await undoFirst()
      expect(patch).toHaveBeenLastCalledWith(
        '/tasks/T-1',
        { properties: { status: 'doing' }, preconditions: { properties: { status: 'v2' } } },
        ...patch.mock.calls[2].slice(2)
      )
      expect(state()[0]).toEqual([false, false])
    })

    it('keeps the row ticked after a failed Undo, which can be repeated', async () => {
      const { boxes, state } = await tickFirst()
      const done = { status: 'done' }
      single.set(
        'T-1',
        task('T-1', { properties: done, _versions: { properties: { status: 'v5' } } })
      )
      patch.mockRejectedValueOnce(refused())
      await undoFirst()
      expect(state()[0]).toEqual([true, false])

      saves(task('T-1'), 'v6')
      await boxes()[0].setValue(false)
      await flushPromises()
      expect(patch.mock.calls[2][1]).toEqual({
        properties: { status: 'doing' },
        preconditions: { properties: { status: 'v5' } },
      })
      expect(state()[0]).toEqual([false, false])
    })

    it.each<[string, () => void]>([
      ['no longer returns it', () => listed(task('T-2'), task('T-3'))],
      ['fails', () => get.mockRejectedValue(new Error('down'))],
    ])('keeps the row ticked when a later list read %s', async (_name, next) => {
      const { wrapper, state } = await tickFirst()
      next()
      await wrapper.setProps({ rows: [...rows, task('T-3')] })
      await flushPromises()
      expect(reads('/tasks')).toHaveLength(2)
      expect(state()[0]).toEqual([true, false])
      expect(state()[1]).toEqual([false, false])
    })

    it('keeps showing a row that somebody else finished, locked', async () => {
      const { wrapper, boxes, state } = await tickFirst()
      single.set('T-2', task('T-2', { properties: { status: 'done' } }))
      patch.mockRejectedValueOnce(refused())
      await boxes()[1].setValue(true)
      await flushPromises()
      expect(state()[1]).toEqual([true, true])
      listed(task('T-3'))
      await wrapper.setProps({ rows: [...rows, task('T-3')] })
      await flushPromises()
      expect(state()).toEqual([
        [true, false],
        [true, true],
        [false, false],
      ])
    })

    it('keeps a tick saved while an older list read is under way', async () => {
      listed(...rows)
      const { wrapper, boxes, state } = await render(rows)
      let answer: (v: unknown) => void = () => {}
      get.mockImplementation(() => new Promise((resolve) => (answer = resolve)) as never)
      await wrapper.setProps({ rows: [...rows, task('T-3')] })
      saves(task('T-1'), 'v2')
      await boxes()[0].setValue(true)
      await flushPromises()
      answer(page([...rows, task('T-3')]))
      await flushPromises()
      expect(state()).toEqual([
        [true, false],
        [false, false],
        [false, false],
      ])
      saves(task('T-1'), 'v3')
      await undoFirst()
      expect(patch.mock.calls[1][1]).toMatchObject({
        preconditions: { properties: { status: 'v2' } },
      })
    })

    it('keeps a tick that is still saving when the list read ends', async () => {
      listed(...rows)
      const { wrapper, boxes, state } = await render(rows)
      let finish: (e: Entity) => void = () => {}
      patch.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve as never)))
      await boxes()[0].setValue(true)
      listed(task('T-2'), task('T-3'))
      await wrapper.setProps({ rows: [...rows, task('T-3')] })
      await flushPromises()
      expect(state()[0]).toEqual([true, false])
      const done = { status: 'done' }
      finish(task('T-1', { properties: done, _versions: { properties: { status: 'v2' } } }))
      await flushPromises()
      expect(state()[0]).toEqual([true, false])
    })
  })

  it('ignores a second click while the first is saving', async () => {
    listed(task('T-1'))
    const { boxes, state } = await render([task('T-1')])
    let finish: (e: Entity) => void = () => {}
    patch.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve as never)))
    boxes()[0].element.click()
    await flushPromises()
    expect(state()).toEqual([[true, false]])
    boxes()[0].element.click()
    await flushPromises()
    expect(state()).toEqual([[true, false]])
    expect(patch).toHaveBeenCalledTimes(1)
    finish(task('T-1', { properties: { status: 'done' } }))
    await flushPromises()
    expect(state()).toEqual([[true, false]])
  })

  it('offers no undo where the state machine has no way back', async () => {
    const store = useSchemaStore()
    vi.spyOn(store, 'movesForProperty').mockReturnValue({ doing: ['done'], done: [] })
    listed(task('T-1'))
    const { boxes, state } = await render([task('T-1')])
    saves(task('T-1'), 'v2')
    await boxes()[0].setValue(true)
    await flushPromises()
    expect(state()).toEqual([[true, true]])
    expect(toasts()[0].action).toBeUndefined()
  })
})
