import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { PiniaColada } from '@pinia/colada'
import EntityDetail from './EntityDetail.vue'
import EntityActionsMenu from './EntityActionsMenu.vue'
import type { EntityAction } from './entityActions'
import { useSchemaStore } from '@/stores/schema'
import { useUIStore } from '@/stores/ui'
import { workspaceReadOnly } from '@/api/workspaceReadOnly'
import type { ViewResponse } from '@/api'
import type { ParentLineConfig } from '@/types/deck'

// `ui.deck.entity_pages.<type>.parent_line`: the parent above the title, and
// unlinking it from the menu.

const push = vi.fn()
const fetchViewMock = vi.fn()
const deleteRelationMock = vi.fn()
vi.mock('@/api', async (orig) => ({
  ...(await orig<typeof import('@/api')>()),
  fetchView: (...a: unknown[]) => fetchViewMock(...a),
  deleteRelation: (...a: unknown[]) => deleteRelationMock(...a),
  getCommands: async () => [],
}))
type ConfirmOpts = { message: string; onConfirm: () => Promise<void> }
const confirmMock = vi.fn<(opts: ConfirmOpts) => Promise<boolean>>()
vi.mock('@/composables/useConfirm', async (orig) => ({
  ...(await orig<typeof import('@/composables/useConfirm')>()),
  useConfirm: () => ({ confirm: (opts: ConfirmOpts) => confirmMock(opts) }),
}))
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push,
    replace: vi.fn(),
    resolve: (to: string) => ({ href: to, path: to, query: {}, fullPath: to }),
  }),
  useRoute: () => ({
    query: { from: 'topics' },
    path: '/entity/topic/T-1',
    fullPath: '/entity/topic/T-1?from=topics',
    name: 'entity',
  }),
  RouterLink: { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' },
}))
vi.mock('@/composables', async (orig) => ({
  ...(await orig<typeof import('@/composables')>()),
  useScopeNavigation: () => ({
    scopeNav: { value: { prev: { id: 'T-0' }, next: { id: 'T-2' }, current: 1, total: 3 } },
    loadScopeNav: vi.fn(),
    scopeTarget: (d: string) => `/entity/topic/${d}`,
    navigateScope: (d: string) => push(d),
  }),
}))

const PARENTS = [{ id: 'P-1', type: 'topic', title: 'Boven', hasContent: false }]

function view(
  parents = PARENTS,
  rights: { removable?: boolean } = { removable: true }
): ViewResponse {
  return {
    entry: {
      id: 'T-1',
      type: 'topic',
      _title: 'Een topic',
      properties: { code: 'A' },
      _actions: { update: true },
    },
    sections: [
      {
        sectionId: 'fields',
        source: 'entry',
        display: 'properties',
        hide: ['empty_fields'],
        fields: [
          { property: 'code', label: 'Code' },
          {
            relation: 'has',
            direction: 'incoming',
            label: 'Ouder',
            targets: parents.map(({ id, title }) => ({ id, title })),
            ...rights,
          },
        ],
      },
      {
        sectionId: 'up',
        source: 'parent',
        display: 'cards',
        heading: 'Deel van',
        entities: parents,
        isEmpty: parents.length === 0,
      },
      {
        sectionId: 'other',
        source: 'x',
        display: 'list',
        heading: 'Andere',
        entities: [],
        isEmpty: true,
      },
    ],
  } as unknown as ViewResponse
}

enableAutoUnmount(afterEach)

describe('EntityDetail parent line', () => {
  let pinia: ReturnType<typeof createPinia>

  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    )
    pinia = createPinia()
    setActivePinia(pinia)
    useSchemaStore().entityTypes.set('topic', {
      name: 'topic',
      label: 'Topic',
      properties: { code: { type: 'string', values: null } },
    } as never)
    fetchViewMock.mockReset().mockResolvedValue(view())
    deleteRelationMock.mockReset().mockResolvedValue(undefined)
    confirmMock.mockReset().mockImplementation(async (opts) => {
      await opts.onConfirm().catch(() => {})
      return true
    })
  })

  afterEach(() => {
    workspaceReadOnly.value = false
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  async function mountDetail(parent_line?: ParentLineConfig) {
    useSchemaStore().deck = { entity_pages: { topic: { icon_bar: true, parent_line } } }
    const w = mount(EntityDetail, {
      props: { entityType: 'topic', entityId: 'T-1', namesTab: true },
      attachTo: document.body,
      global: { plugins: [pinia, PiniaColada] },
    })
    await flushPromises()
    return w
  }
  const unlinks = (w: Awaited<ReturnType<typeof mountDetail>>) =>
    (w.getComponent(EntityActionsMenu).props('actions') as EntityAction[]).filter((a) =>
      a.id.startsWith('unlink:')
    )
  const LINE = { source: 'parent', relation: 'has' }

  it('leaves the section and the field in place without the setting', async () => {
    const w = await mountDetail()
    expect(w.find('.parent-line').exists()).toBe(false)
    expect(w.find('#up').exists()).toBe(true)
    expect(w.find('#fields').text()).toContain('Ouder')
  })

  it('shows the parent above the title, and neither its section nor the field', async () => {
    const w = await mountDetail(LINE)
    const line = w.get('.parent-line')
    expect(line.text()).toBe('Deel van Boven')
    expect(line.get('a').attributes('data-to')).toContain('P-1')
    expect(w.find('#up').exists()).toBe(false)
    expect(w.find('#fields').text()).not.toContain('Ouder')
    expect(w.find('#other').exists()).toBe(true)
  })

  it('shows nothing without a parent, and does not count the field as empty', async () => {
    fetchViewMock.mockResolvedValue(view([]))
    const w = await mountDetail(LINE)
    expect(w.find('.parent-line').exists()).toBe(false)
    expect(w.find('#up').exists()).toBe(false)
    expect(w.text()).not.toContain('Show empty fields')
    expect(unlinks(w)).toEqual([])
  })

  it('links every parent and offers to unlink each', async () => {
    const two = [...PARENTS, { id: 'P-2', type: 'topic', title: 'Ook', hasContent: false }]
    fetchViewMock.mockResolvedValue(view(two))
    const w = await mountDetail(LINE)
    expect(w.get('.parent-line').text()).toBe('Deel van Boven, Ook')
    expect(unlinks(w).map((a) => a.id)).toEqual(['unlink:P-1', 'unlink:P-2'])
  })

  it.each([
    ['the server refuses the right', { removable: false }, LINE],
    ['the right is unknown', {}, LINE],
    ['the setting has no relation', { removable: true }, { source: 'parent' }],
  ])('offers no unlink when %s', async (_, rights, line) => {
    fetchViewMock.mockResolvedValue(view(PARENTS, rights))
    const w = await mountDetail(line)
    expect(w.find('.parent-line').exists()).toBe(true)
    expect(unlinks(w)).toEqual([])
  })

  it('takes the cards section only, when another one has the same source', async () => {
    const v = view()
    v.sections.unshift({
      sectionId: 'rows',
      source: 'parent',
      display: 'table',
      heading: 'Tabel',
      rows: [],
      isEmpty: true,
    } as unknown as ViewResponse['sections'][number])
    fetchViewMock.mockResolvedValue(v)
    const w = await mountDetail(LINE)
    expect(w.find('#rows').exists()).toBe(true)
    expect(w.find('#up').exists()).toBe(false)
    expect(w.find('.parent-line').exists()).toBe(true)
  })

  it('offers to unlink only a parent that the line shows', async () => {
    const v = view()
    v.sections[0].fields![1].targets!.push({ id: 'P-9', title: 'Elders' })
    fetchViewMock.mockResolvedValue(v)
    expect(unlinks(await mountDetail(LINE)).map((a) => a.id)).toEqual(['unlink:P-1'])
  })

  it('offers no unlink in a read-only workspace', async () => {
    workspaceReadOnly.value = true
    expect(unlinks(await mountDetail(LINE))).toEqual([])
  })

  it('unlinks after the confirmation and reloads', async () => {
    const w = await mountDetail(LINE)
    fetchViewMock.mockResolvedValue(view([]))
    unlinks(w)[0].run!()
    await flushPromises()
    expect(confirmMock.mock.calls[0][0].message).toContain('Boven')
    expect(deleteRelationMock).toHaveBeenCalledWith('topic', 'T-1', 'has', 'P-1', 'incoming')
    expect(w.find('.parent-line').exists()).toBe(false)
  })

  it('keeps the link when the user cancels', async () => {
    confirmMock.mockResolvedValue(false)
    const w = await mountDetail(LINE)
    unlinks(w)[0].run!()
    await flushPromises()
    expect(deleteRelationMock).not.toHaveBeenCalled()
  })

  it('shows an error when the server refuses', async () => {
    deleteRelationMock.mockRejectedValue(new Error('403'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const error = vi.spyOn(useUIStore(), 'error')
    const w = await mountDetail(LINE)
    unlinks(w)[0].run!()
    await flushPromises()
    expect(error).toHaveBeenCalledWith('Failed to unlink')
  })
})
