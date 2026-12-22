// TKT-1NC0F7: relation fields in a properties section of the entity page.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { PiniaColada } from '@pinia/colada'
import EntityDetail from './EntityDetail.vue'
import SectionEditForm from '@/components/forms/SectionEditForm.vue'
import { useSchemaStore } from '@/stores/schema'
import type { Entity } from '@/types'
import type { ViewResponse } from '@/api'

const fetchViewMock = vi.fn()
vi.mock('@/api', async (orig) => ({
  ...(await orig<typeof import('@/api')>()),
  fetchView: (...a: unknown[]) => fetchViewMock(...a),
  getCommands: async () => [],
}))
vi.mock('@/api/comments', async (orig) => ({
  ...(await orig<typeof import('@/api/comments')>()),
  listComments: async () => [],
}))
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useRoute: () => ({ query: {}, path: '/entity/task/T-1', name: 'entity' }),
  RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
}))

class FakeResizeObserver {
  observe() {}
  disconnect() {}
}

const target = { id: 'P-1', title: 'Anna' }

function view(render: 'input' | 'display'): ViewResponse {
  return {
    entry: {
      id: 'T-1',
      type: 'task',
      _title: 'A task',
      properties: {},
      _actions: { update: true },
    } as unknown as Entity,
    sections: [
      {
        heading: 'People',
        sectionId: 'people',
        display: 'properties',
        isEmpty: false,
        isGrouped: false,
        hasContent: false,
        fields: [
          { relation: 'owns', direction: 'incoming', label: 'Owner', targets: [target], render },
          { relation: 'asks', label: 'Asks', targets: [target], render },
        ],
      },
    ],
  } as unknown as ViewResponse
}

describe('EntityDetail relation fields', () => {
  let pinia: ReturnType<typeof createPinia>

  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
    pinia = createPinia()
    setActivePinia(pinia)
    const schema = useSchemaStore()
    schema.entityTypes.set('task', { label: 'Task', commentable: true, properties: {} } as never)
    schema.entityTypes.set('person', { label: 'Person', properties: {} } as never)
    const inverse = { id: 'has_owner', label: 'Owner' }
    schema.relationTypes.set('owns', { from: ['person'], to: ['task'], inverse } as never)
    schema.relationTypes.set('asks', { from: ['task'], to: ['person'] } as never)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  async function mountDetail(render: 'input' | 'display') {
    fetchViewMock.mockReset().mockResolvedValue(view(render))
    const w = mount(EntityDetail, {
      props: { entityType: 'task', entityId: 'T-1' },
      attachTo: document.body,
      global: {
        plugins: [pinia, PiniaColada],
        stubs: { 'router-link': { props: ['to'], template: '<a :href="to"><slot /></a>' } },
      },
    })
    await flushPromises()
    return w
  }

  it.each([
    ['relation:owns:incoming', false],
    ['relation:asks', true],
  ])('links the read-only %s to its target; comment button: %s', async (key, comment) => {
    const w = await mountDetail('display')
    const row = w.get(`#people [data-property="${key}"]`)
    expect(row.get('a').attributes('href')).toBe('/entity/person/P-1')
    expect(row.find('.comment-indicator').exists()).toBe(comment)
    w.unmount()
  })

  it.each([
    ['cardinality_exceeded', 2],
    ['validation_failed', 1],
  ])('after a 422 %s the view is read %i time(s)', async (code, reads) => {
    const w = await mountDetail('input')
    w.getComponent(SectionEditForm).props('onError')('no', { status: 422, code })
    await flushPromises()
    expect(fetchViewMock).toHaveBeenCalledTimes(reads)
    w.unmount()
  })
})
