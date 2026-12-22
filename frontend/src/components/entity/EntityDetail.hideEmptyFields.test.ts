import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { PiniaColada } from '@pinia/colada'
import EntityDetail from './EntityDetail.vue'
import SectionEditForm from '@/components/forms/SectionEditForm.vue'
import { useSchemaStore } from '@/stores/schema'
import { reloadShowEmptyFields, SHOW_EMPTY_FIELDS_KEY } from '@/composables/useShowEmptyFields'
import type { Entity } from '@/types'
import type { ViewResponse, ViewSection } from '@/api'

// `hide_empty_fields` on the entity page (TKT-80JY31): the server marks the
// section, the page leaves out the empty fields and offers the toggle.

const fetchViewMock = vi.fn()
vi.mock('@/api', async (orig) => ({
  ...(await orig<typeof import('@/api')>()),
  fetchView: (...a: unknown[]) => fetchViewMock(...a),
  getCommands: async () => [],
}))
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useRoute: () => ({ query: {}, path: '/entity/task/T-1', name: 'entity' }),
  RouterLink: { props: ['to'], template: '<a><slot /></a>' },
}))

class FakeResizeObserver {
  observe() {}
  disconnect() {}
}

function section(render: 'input' | 'display'): ViewSection {
  return {
    heading: 'Details',
    sectionId: 'details',
    display: 'properties',
    isEmpty: false,
    isGrouped: false,
    hasContent: false,
    hide: ['empty_fields'],
    fields: [
      { property: 'status', label: 'Status', values: ['open'], render },
      { property: 'note', label: 'Note', values: [], render },
      { property: 'salary', label: 'Salary', values: [], render },
    ],
  }
}

function view(sec: ViewSection, properties: Record<string, unknown>): ViewResponse {
  const entry = {
    id: 'T-1',
    type: 'task',
    _title: 'A task',
    properties,
    _redacted: ['salary'],
    _actions: { update: true },
  } as unknown as Entity
  return { entry, sections: [sec] }
}

describe('EntityDetail hide_empty_fields', () => {
  let pinia: ReturnType<typeof createPinia>

  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
    localStorage.clear()
    reloadShowEmptyFields()
    pinia = createPinia()
    setActivePinia(pinia)
    useSchemaStore().entityTypes.set('task', {
      label: 'Task',
      properties: {
        status: { type: 'string' },
        note: { type: 'string' },
        salary: { type: 'string' },
      },
    } as never)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  async function mountDetail(resp: ViewResponse) {
    fetchViewMock.mockReset().mockResolvedValue(resp)
    const w = mount(EntityDetail, {
      props: { entityType: 'task', entityId: 'T-1' },
      attachTo: document.body,
      global: { plugins: [pinia, PiniaColada] },
    })
    await flushPromises()
    return w
  }

  const rows = (w: Awaited<ReturnType<typeof mountDetail>>) =>
    w.findAll('#details [data-property]').map((r) => r.attributes('data-property'))

  it('leaves out unset and redacted fields alike, and the toggle shows them', async () => {
    const w = await mountDetail(view(section('display'), { status: 'open' }))
    expect(rows(w)).toEqual(['status'])
    const toggle = w.get('[data-testid="empty-fields-toggle"]')
    expect(toggle.text()).toBe('Show 2 empty fields')

    await toggle.trigger('click')
    expect(rows(w)).toEqual(['status', 'note', 'salary'])
    w.unmount()
  })

  it('keeps inline edit when every writable field is empty, passing every field to the form', async () => {
    const sec = section('input')
    sec.fields = sec.fields?.map((f) => ({ ...f, values: [] }))
    const w = await mountDetail(view(sec, {}))
    const form = w.findComponent(SectionEditForm)
    expect(form.exists()).toBe(true)
    expect(form.props('fields').map((f: { property: string }) => f.property)).toEqual([
      'status',
      'note',
      'salary',
    ])
    expect([...(form.props('hiddenProperties') ?? [])]).toEqual(['status', 'note', 'salary'])
    expect(w.get('.empty-fields-none').text()).toBe('No values')
    w.unmount()
  })

  function editable(...fields: string[]) {
    const form = { entity: 'task', fields: fields.map((property) => ({ property })) }
    useSchemaStore().forms.set('edit_task', form as never)
    return view(section('display'), { status: 'open' })
  }

  it('offers no toggle when the edit form has every hidden field', async () => {
    const w = await mountDetail(editable('status', 'note', 'salary'))
    expect(rows(w)).toEqual(['status'])
    expect(w.find('[data-testid="empty-fields-toggle"]').exists()).toBe(false)
    w.unmount()
  })

  it('ignores a stored choice to show empty fields where it offers no toggle', async () => {
    localStorage.setItem(SHOW_EMPTY_FIELDS_KEY, 'true')
    reloadShowEmptyFields()
    const w = await mountDetail(editable('status', 'note', 'salary'))
    expect(rows(w)).toEqual(['status'])
    w.unmount()
  })

  it('keeps the toggle when the edit form lacks a hidden field', async () => {
    const w = await mountDetail(editable('status', 'note'))
    await w.get('[data-testid="empty-fields-toggle"]').trigger('click')
    expect(rows(w)).toEqual(['status', 'note', 'salary'])
    w.unmount()
  })
})
