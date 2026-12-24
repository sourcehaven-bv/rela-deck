import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import { useEntitiesStore } from '@/stores/entities'
import { useNavigationStore } from '@/stores/navigation'
import { useSchemaStore } from '@/stores/schema'
import { useSpaceStore } from '@/stores/space'
import { MAX_PER_GROUP, matchesWords, usePaletteEntries } from './usePaletteEntries'
import type { CaptureTarget } from './useQuickCapture'

const TARGET: CaptureTarget = {
  key: 'todo',
  prefix: 'todo',
  label: 'Task',
  form: 'f',
  entityType: 'task',
  textProperty: 'title',
}

let fetchList: ReturnType<typeof vi.fn>

function setup(query = '', enabled = true) {
  const q = ref(query)
  const on = ref(enabled)
  const world = ref<string>()
  const groups = effectScope().run(() =>
    usePaletteEntries({ query: q, targets: [TARGET], enabled: on, world })
  )!
  const shown = () => groups.value.map((g) => [g.key, g.entries.map((e) => e.label)])
  return { q, on, world, groups, shown }
}

describe('matchesWords', () => {
  it.each([
    ['All open tasks', 'open ta', true],
    ['All open tasks', 'pen', false],
    ['Café-bar', 'bar', true],
    ['Tasks', '', true],
  ])('%s / %s', (text, query, want) => {
    expect(matchesWords(text, query)).toBe(want)
  })
})

describe('usePaletteEntries', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const schema = useSchemaStore()
    schema.lists.set('tasks', {
      entity: 'task',
      toolbar_actions: ['tidy', 'purge', 'gone'],
    } as never)
    schema.lists.set('hidden', { entity: 'secret', toolbar_actions: ['tidy'] } as never)
    schema.actions.set('tidy', { label: 'Tidy tasks', script: 'x' } as never)
    schema.actions.set('purge', { label: 'Purge tasks', script: 'x' } as never)
    useNavigationStore().set([
      {
        group: 'Work',
        items: [
          { label: 'All tasks', href: '/list/tasks' },
          { label: 'Task board', href: '/kanban/tasks' },
          { label: 'Task twice', href: '/list/tasks' },
          { label: 'Task action', href: '/x', action: 'tidy' },
          { label: 'Task outside', href: 'https://example.com/' },
          { label: 'Task pile', pile: 'mine' },
        ],
      },
    ] as never)
    fetchList = vi
      .spyOn(useEntitiesStore(), 'fetchList')
      .mockResolvedValue({
        data: [],
        meta: {},
        _actions: { 'action:tidy': true },
      } as never) as never
  })

  it('offers only New without a query', () => {
    expect(setup().shown()).toEqual([['new', ['New Task']]])
  })

  it('offers the sidebar entries and the offered actions that match', async () => {
    const { shown } = setup('task')
    await flushPromises()
    expect(shown()).toEqual([
      ['new', ['New Task']],
      ['lists', ['All tasks']],
      ['pages', ['Task board']],
      ['actions', ['Tidy tasks']],
    ])
    expect(fetchList.mock.calls.map((c) => c.slice(0, 2))).toEqual([['task', { per_page: 1 }]])
  })

  it('matches New on the prefix and links it without the text', () => {
    const { groups } = setup('tod')
    expect(groups.value[0].entries[0]).toMatchObject({ detail: 'todo:', href: '/quick?new=todo' })
  })

  it('links New in the world the page shows', () => {
    const { groups, world } = setup()
    world.value = 'draft'
    expect(groups.value[0].entries[0].href).toBe('/quick?new=todo&world=draft')
  })

  it('keeps links in the current space', () => {
    useSpaceStore().set({ spaces: [{ id: 'crm', label: 'CRM' }] as never, space: 'crm' })
    const { groups } = setup('all')
    expect(groups.value[0].entries[0].href).toBe('/s/crm/list/tasks')
  })

  it('offers no action when the read fails', async () => {
    fetchList.mockRejectedValue(new Error('boom'))
    const { shown } = setup('tidy')
    await flushPromises()
    expect(shown()).toEqual([])
  })

  it('reads and offers nothing while disabled', async () => {
    const { shown, on } = setup('task', false)
    await flushPromises()
    expect(shown()).toEqual([])
    expect(fetchList).not.toHaveBeenCalled()
    on.value = true
    await flushPromises()
    expect(fetchList).toHaveBeenCalledTimes(1)
  })

  it('reads the actions of the world the page shows', async () => {
    const { world } = setup('task')
    world.value = 'draft'
    await flushPromises()
    expect(fetchList.mock.lastCall?.[1]).toEqual({ per_page: 1, world: 'draft' })
  })

  it('caps a group', () => {
    const items = Array.from({ length: 20 }, (_, i) => ({ label: `Page ${i}`, href: `/p/${i}` }))
    useNavigationStore().set([{ items }] as never)
    expect(setup('page').groups.value[0].entries).toHaveLength(MAX_PER_GROUP)
  })
})
