import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useCollapseTarget } from './useCollapseTarget'
import { useSchemaStore } from '@/stores/schema'

const route = reactive({
  path: '/entity/task/T-1',
  fullPath: '',
  query: {} as Record<string, string>,
})
const page = { template: '<div />' }
const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/list/:id', name: 'list', component: page },
    { path: '/p/:page/:tab?', name: 'page', component: page },
    { path: '/dashboard', name: 'dashboard', component: page },
    { path: '/form/:id/:entityId', name: 'form-edit', component: page },
    { path: '/entity/:type/:id', name: 'entity', component: page },
  ],
})
vi.mock('vue-router', async (orig) => ({
  ...(await orig<typeof import('vue-router')>()),
  useRoute: () => route,
  useRouter: () => router,
}))

function target(opts: { back?: string; query?: Record<string, string>; id?: string }) {
  window.history.replaceState({ back: opts.back ?? null }, '')
  route.query = opts.query ?? {}
  return useCollapseTarget(
    () => 'task',
    () => opts.id ?? 'T-1'
  ).value
}

describe('useCollapseTarget', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useSchemaStore().lists.set('tasks', { entity: 'task' } as never)
  })
  afterEach(() => window.history.replaceState(null, ''))

  it('reopens the previous list with its filters and the entity in the panel', () => {
    expect(target({ back: '/list/mine?q=a&selected=T-9', query: { from: 'mine' } })).toEqual({
      path: '/list/mine',
      query: { q: 'a', selected: 'T-1' },
    })
  })

  it('selects the bare id of a face', () => {
    expect(target({ back: '/p/work/open', id: 'T-1@draft' })).toEqual({
      path: '/p/work/open',
      query: { selected: 'T-1' },
    })
  })

  it('goes to return_to unchanged, whatever the previous page', () => {
    expect(target({ back: '/list/mine', query: { return_to: '/document/report/R-1' } })).toBe(
      '/document/report/R-1'
    )
  })

  it('uses the list the link names after a step to the next entity', () => {
    const query = { from: 'tasks', scope: 'x', sort: '-due' }
    expect(target({ back: '/entity/task/T-0?from=tasks', query })).toEqual({
      path: '/list/tasks',
      query: { sort: '-due', selected: 'T-1' },
    })
  })

  it('returns to a search and to a page tab', () => {
    expect(target({ query: { from: 'search', q: 'abc' } })).toEqual({
      path: '/search',
      query: { q: 'abc', selected: 'T-1' },
    })
    expect(target({ query: { from: 'tasks', from_page: 'work/open' } })).toEqual({
      path: '/p/work/open',
      query: { selected: 'T-1' },
    })
  })

  it('goes back to a page without a side panel', () => {
    expect(target({ back: '/dashboard' })).toBe('/dashboard')
    expect(target({ back: '/entity/project/P-1' })).toBe('/entity/project/P-1')
  })

  it.each([undefined, '/form/edit_task/T-1', '/entity/task/T-1?x=1'])(
    'falls back to the list of the type (previous: %s)',
    (back) => {
      expect(target({ back })).toEqual({ path: '/list/tasks', query: { selected: 'T-1' } })
    }
  )

  it('is null when there is nowhere to go', () => {
    useSchemaStore().lists.clear()
    expect(target({ query: { from: 'pile' } })).toBeNull()
  })
})
