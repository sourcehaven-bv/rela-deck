import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { PiniaColada } from '@pinia/colada'
import EntityDetail from './EntityDetail.vue'
import { useSchemaStore } from '@/stores/schema'
import type { Entity } from '@/types'
import type { ViewResponse } from '@/api'

// The entity type's `notice:` shows directly below the detail page's title.

const fetchViewMock = vi.fn()
vi.mock('@/api', async (orig) => ({
  ...(await orig<typeof import('@/api')>()),
  fetchView: (...a: unknown[]) => fetchViewMock(...a),
  getCommands: async () => [],
}))
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useRoute: () => ({ query: {}, path: '/entity/topic/TOPIC-1', name: 'entity' }),
  RouterLink: { props: ['to'], template: '<a><slot /></a>' },
}))

class FakeResizeObserver {
  observe() {}
  disconnect() {}
}

function view(): ViewResponse {
  const entry = {
    id: 'TOPIC-1',
    type: 'topic',
    _title: 'Een topic',
    properties: { titel: 'Een topic' },
    _actions: { update: true },
  } as unknown as Entity
  return { entry, sections: [] }
}

describe('EntityDetail type notice', () => {
  let pinia: ReturnType<typeof createPinia>

  function setType(notice?: string) {
    useSchemaStore().entityTypes.set('topic', {
      label: 'Topic',
      properties: { titel: { type: 'string' } },
      ...(notice === undefined ? {} : { notice }),
    } as never)
  }

  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
    pinia = createPinia()
    setActivePinia(pinia)
    fetchViewMock.mockReset().mockResolvedValue(view())
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  async function mountDetail(extra: Record<string, unknown> = {}) {
    const w = mount(EntityDetail, {
      props: { entityType: 'topic', entityId: 'TOPIC-1', ...extra },
      attachTo: document.body,
      global: { plugins: [pinia, PiniaColada] },
    })
    await flushPromises()
    return w
  }

  it('shows the notice directly below the title', async () => {
    setType('Topics are reviewed every quarter.')
    const w = await mountDetail()
    const notice = w.get('[data-testid="type-notice"]')
    expect(notice.text()).toBe('Topics are reviewed every quarter.')
    expect(notice.element.previousElementSibling?.classList.contains('detail-header')).toBe(true)
    w.unmount()
  })

  it.each([
    ['absent', undefined],
    ['empty', ''],
  ])('renders nothing when the notice is %s', async (_, notice) => {
    setType(notice)
    const w = await mountDetail()
    expect(w.find('[data-testid="type-notice"]').exists()).toBe(false)
    w.unmount()
  })

  it('shows HTML in the notice escaped', async () => {
    setType('<script>alert(1)</script><b>x</b>')
    const w = await mountDetail()
    const notice = w.get('[data-testid="type-notice"]')
    expect(notice.text()).toBe('<script>alert(1)</script><b>x</b>')
    expect(notice.find('script').exists()).toBe(false)
    expect(notice.find('b').exists()).toBe(false)
    w.unmount()
  })

  it('leaves the notice out when the host already shows it', async () => {
    setType('Topics are reviewed every quarter.')
    const w = await mountDetail({ hideTypeNotice: true })
    expect(w.find('[data-testid="type-notice"]').exists()).toBe(false)
    w.unmount()
  })
})
