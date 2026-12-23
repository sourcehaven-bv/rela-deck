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
import type { DeckSettings } from '@/types/deck'

// The page layout of `ui.deck.entity_pages.<type>`: the icon bar, the single
// column and the subtle body heading, and that another type keeps its page.

const push = vi.fn()
const fetchViewMock = vi.fn()
vi.mock('@/api', async (orig) => ({
  ...(await orig<typeof import('@/api')>()),
  fetchView: (...a: unknown[]) => fetchViewMock(...a),
  getCommands: async () => [{ id: 'adopt', label: 'Adopt' }],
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

function view(attachments?: Record<string, unknown>): ViewResponse {
  const entry = {
    id: 'T-1',
    type: 'topic',
    _title: 'Een topic',
    content: 'Tekst',
    properties: { titel: 'Een topic', code: 'A' },
    _attachments: attachments,
    _actions: { update: true, delete: true },
  }
  return {
    entry,
    create: [
      {
        relation: 'has',
        linkAs: 'to',
        peerId: 'T-1',
        flow: 'page',
        heading: 'Subtaken',
        targets: [
          { entityType: 'task', formId: 'new_task', label: 'Taak' },
          { entityType: 'bug', formId: 'new_bug', label: 'Bug' },
        ],
      },
    ],
    sections: [
      {
        sectionId: 'fields',
        display: 'properties',
        fields: [
          { property: 'code', label: 'Code' },
          { property: 'scan', label: 'Scan' },
        ],
      },
      {
        sectionId: 'body',
        display: 'content',
        heading: 'Beschrijving',
        content: 'Tekst',
        hasContent: true,
      },
      { sectionId: 'other', display: 'list', heading: 'Andere', entities: [], isEmpty: true },
    ],
  } as unknown as ViewResponse
}

enableAutoUnmount(afterEach)

describe('EntityDetail page layout', () => {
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
    const store = useSchemaStore()
    store.entityTypes.set('topic', {
      name: 'topic',
      label: 'Topic',
      properties: {
        titel: { type: 'string', values: null },
        code: { type: 'string', values: null },
        scan: { type: 'file', values: null },
      },
    } as never)
    store.forms.set('edit_topic', { entity: 'topic' } as never)
    store.lists.set('topics', { entity: 'topic' } as never)
    push.mockReset()
    fetchViewMock.mockReset().mockResolvedValue(view())
  })

  afterEach(() => {
    workspaceReadOnly.value = false
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  async function mountDetail(
    page?: NonNullable<DeckSettings['entity_pages']>[string],
    props: Record<string, unknown> = {}
  ) {
    useSchemaStore().deck = page ? { entity_pages: { topic: page } } : {}
    const w = mount(EntityDetail, {
      props: { entityType: 'topic', entityId: 'T-1', namesTab: true, ...props },
      attachTo: document.body,
      global: { plugins: [pinia, PiniaColada] },
    })
    await flushPromises()
    return w
  }

  it('leaves the page of another type as it was', async () => {
    const w = await mountDetail()
    expect(w.find('[data-testid="entity-top-bar"]').exists()).toBe(false)
    expect(w.find('.scope-nav').exists()).toBe(true)
    expect(w.find('.desktop-actions').exists()).toBe(true)
    expect(w.find('.sections--single-column').exists()).toBe(false)
    expect(w.find('.section-heading--subtle').exists()).toBe(false)
  })

  it('shows named icons without text instead of the navigation bar and buttons', async () => {
    const w = await mountDetail({ icon_bar: true })
    expect(w.find('.scope-nav').exists()).toBe(false)
    expect(w.find('.header-actions').exists()).toBe(false)
    const bar = w.get('[data-testid="entity-top-bar"]')
    const buttons = bar.findAll('button, a')
    expect(buttons.map((b) => b.attributes('aria-label'))).toEqual([
      'Copy link',
      'Go to attachments',
      'Edit',
      'More actions',
      'Collapse',
    ])
    expect(bar.text()).toBe('')
    expect(bar.get('[data-testid="edit-icon"]').attributes('aria-keyshortcuts')).toBe('e')
    expect(JSON.parse(bar.get('[data-testid="bar-collapse"]').attributes('data-to')!)).toEqual({
      path: '/list/topics',
      query: { selected: 'T-1' },
    })
  })

  it('keeps every other action in the menu, without visible keys', async () => {
    const w = await mountDetail({ icon_bar: true })
    const menu = w.getComponent(EntityActionsMenu)
    const actions = menu.props('actions') as EntityAction[]
    const labels = actions.map((a) => a.label)
    expect(labels).toEqual(
      expect.arrayContaining([
        'Adopt',
        'Delete',
        'Subtaken: Taak',
        'Subtaken: Bug',
        'Previous item',
        'Next item',
      ])
    )
    expect(labels).not.toContain('Edit')

    actions.find((a) => a.label === 'Subtaken: Bug')!.run!()
    expect(push).toHaveBeenCalledWith(expect.objectContaining({ path: '/form/new_bug' }))

    await menu.get('[data-testid="entity-actions-menu"]').trigger('click')
    await flushPromises()
    const del = document.querySelector('[data-action="delete"]')!
    expect(del.getAttribute('aria-keyshortcuts')).toBe('Delete')
    expect(document.querySelector('.rl-menu-item__shortcut')).toBeNull()
  })

  it('still steps with p and n', async () => {
    await mountDetail({ icon_bar: true })
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true }))
    expect(push.mock.calls.map((c) => c[0])).toEqual(['next', 'prev'])
  })

  it('offers no create in a read-only workspace', async () => {
    workspaceReadOnly.value = true
    const w = await mountDetail({ icon_bar: true })
    const actions = w.getComponent(EntityActionsMenu).props('actions') as EntityAction[]
    expect(actions.filter((a) => a.id.startsWith('create:'))).toEqual([])
    expect(w.find('[data-testid="edit-icon"]').exists()).toBe(false)
  })

  it('copies the address of the entity and confirms, or says that it failed', async () => {
    const writeText = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('no'))
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    const ui = useUIStore()
    const success = vi.spyOn(ui, 'success')
    const error = vi.spyOn(ui, 'error')
    const w = await mountDetail({ icon_bar: true })
    await w.get('[data-testid="bar-copy-link"]').trigger('click')
    await flushPromises()
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/entity/topic/T-1`)
    expect(success).toHaveBeenCalledWith('Link copied')
    await w.get('[data-testid="bar-copy-link"]').trigger('click')
    await flushPromises()
    expect(error).toHaveBeenCalledWith('Could not copy the link')
  })

  it('moves the focus to the file field', async () => {
    HTMLElement.prototype.scrollIntoView = vi.fn()
    const w = await mountDetail({ icon_bar: true })
    await w.get('[data-testid="bar-attachments"]').trigger('click')
    await flushPromises()
    expect((document.activeElement as HTMLElement).dataset.property).toBe('scan')
  })

  it('has no attachments icon without a file field', async () => {
    const v = view()
    v.sections[0].fields = [{ property: 'code', label: 'Code' }] as never
    fetchViewMock.mockResolvedValue(v)
    const w = await mountDetail({ icon_bar: true })
    expect(w.find('[data-testid="bar-attachments"]').exists()).toBe(false)
  })

  it('has no bar where the host draws the actions, and no collapse inside a page', async () => {
    const panel = await mountDetail({ icon_bar: true }, { hideActions: true, namesTab: false })
    expect(panel.find('[data-testid="entity-top-bar"]').exists()).toBe(false)
    panel.unmount()
    const embedded = await mountDetail({ icon_bar: true }, { namesTab: false })
    expect(embedded.find('[data-testid="entity-top-bar"]').exists()).toBe(true)
    expect(embedded.find('[data-testid="bar-collapse"]').exists()).toBe(false)
  })

  it('marks the single column and the body heading only', async () => {
    const w = await mountDetail({ single_column: true, subtle_body_heading: true })
    expect(w.find('.sections--single-column').exists()).toBe(true)
    expect(w.findAll('h2.section-heading--subtle').map((h) => h.text())).toEqual(['Beschrijving'])
    expect(w.findAll('h2').map((h) => h.text())).toContain('Andere')
  })

  it.each([
    ['## Beschrijving\n\nTekst', true],
    ['## Iets anders\n\nTekst', false],
    ['Beschrijving\n\nTekst', false],
    ['\n\n# Beschrijving\nTekst', true],
    ['#Beschrijving\nTekst', false],
    ['#Beschrijving', false],
    ['  ## Beschrijving ##\n\nTekst', true],
    ['    ## Beschrijving\n\nTekst', false],
  ])('hides a first heading of the body that repeats its own: %j', async (content, hidden) => {
    const v = view()
    const body = v.sections.find((s) => s.heading === 'Beschrijving') as { content?: string }
    body.content = content
    fetchViewMock.mockResolvedValue(v)
    const w = await mountDetail({ subtle_body_heading: true })
    expect(w.find('.content-body--repeats-heading').exists()).toBe(hidden)
  })
})
