// The entity type's `notice:` shows below the form title, on create and edit.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { useSchemaStore, useEntitiesStore } from '@/stores'
import DynamicForm from './DynamicForm.vue'
import type { Entity } from '@/types'

const mockRoute = vi.hoisted(() => ({
  query: {} as Record<string, string>,
  params: {},
  path: '/form/ticket-form',
}))
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useRoute: () => mockRoute,
  onBeforeRouteLeave: vi.fn(),
  onBeforeRouteUpdate: vi.fn(),
  RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
}))
vi.mock('@/api', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@/api')
  return { ...actual, getTemplates: vi.fn().mockResolvedValue([]) }
})

const FORM = {
  id: 'ticket-form',
  entity: 'ticket',
  steps: [{ fields: [{ property: 'title', label: 'Title' }] }],
}

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
})

async function mountForm(notice: string | undefined, entityId?: string): Promise<VueWrapper> {
  const schema = useSchemaStore()
  schema.forms.set(FORM.id, FORM as never)
  schema.entityTypes.set('ticket', {
    label: 'Ticket',
    id_type: 'short',
    properties: { title: { type: 'string' } },
    ...(notice === undefined ? {} : { notice }),
  } as never)
  schema.loaded = true
  const entity: Entity = {
    id: 'TKT-001',
    type: 'ticket',
    properties: { title: 'x' },
    _actions: { update: true },
    _fields: {},
    _redacted: [],
  }
  vi.spyOn(useEntitiesStore(), 'fetchEntity').mockResolvedValue(entity)
  const wrapper = mount(DynamicForm, {
    props: { formId: FORM.id, ...(entityId ? { entityId } : {}) },
    global: {
      stubs: {
        RouterLink: true,
        MarkdownEditor: true,
        RelationPicker: true,
        RelationCards: true,
        AutoSaveIndicator: true,
        SidePanel: true,
      },
    },
  })
  mounted.push(wrapper)
  await flushPromises()
  return wrapper
}

describe('DynamicForm type notice', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
    mockRoute.query = {}
  })

  it.each([
    ['create', undefined],
    ['edit', 'TKT-001'],
  ])('shows the notice below the title on %s', async (_, entityId) => {
    const w = await mountForm('Tickets are public.', entityId)
    const notice = w.get('[data-testid="type-notice"]')
    expect(notice.text()).toBe('Tickets are public.')
    const html = w.html()
    expect(html.indexOf('<h1')).toBeLessThan(html.indexOf('data-testid="type-notice"'))
  })

  it('renders nothing without a notice', async () => {
    const w = await mountForm(undefined, 'TKT-001')
    expect(w.find('[data-testid="type-notice"]').exists()).toBe(false)
  })

  it('shows HTML in the notice as text', async () => {
    const w = await mountForm('<em>x</em>')
    const notice = w.get('[data-testid="type-notice"]')
    expect(notice.text()).toBe('<em>x</em>')
    expect(notice.find('em').exists()).toBe(false)
  })
})
