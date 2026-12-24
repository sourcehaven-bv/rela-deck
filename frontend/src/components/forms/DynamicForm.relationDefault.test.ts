// The relation defaults of a create form (TKT-912LF9): the server resolves
// them, and everything else that sets the relation wins.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { getTemplates } from '@/api'
import { getAssign } from '@/api/assign'
import { useEntitiesStore, useSchemaStore, useUIStore } from '@/stores'
import DynamicForm from './DynamicForm.vue'

const { query } = vi.hoisted(() => ({ query: { value: {} as Record<string, string> } }))
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useRoute: () => ({ query: query.value, params: {}, path: '/form/ticket-form' }),
  onBeforeRouteLeave: vi.fn(),
  onBeforeRouteUpdate: vi.fn(),
}))
vi.mock('@/api/assign', () => ({ getAssign: vi.fn() }))
vi.mock('@/api', async () => ({
  ...(await vi.importActual<Record<string, unknown>>('@/api')),
  getTemplates: vi.fn(),
  getEntity: vi.fn(async () => ({ id: 'T-1', type: 'ticket', properties: {} })),
  dryRunCreateEntity: vi.fn(async () => ({
    properties: {},
    _fields: {},
    _relations: {},
    warnings: [],
  })),
}))

const wrappers: VueWrapper[] = []
afterEach(() => wrappers.splice(0).forEach((w) => w.unmount()))

async function mountForm(options: {
  hasDefault?: boolean
  widget?: string
  prefill?: {
    properties: Record<string, unknown>
    relations: Record<string, { id: string; type: string }[]>
    typed?: string[]
  }
}) {
  const schema = useSchemaStore()
  schema.forms.set('ticket-form', {
    id: 'ticket-form',
    entity: 'ticket',
    fields: [{ property: 'title' }],
    relations: [
      {
        relation: 'owner',
        direction: 'outgoing',
        widget: options.widget ?? 'select',
        default: 'RAW',
        has_default: options.hasDefault ?? true,
      },
    ],
  } as never)
  schema.entityTypes.set('ticket', {
    name: 'ticket',
    label: 'Ticket',
    id_type: 'short',
    properties: { title: { type: 'string' } },
  } as never)
  schema.relationTypes.set('owner', { label: 'owner', to: ['person'], max_outgoing: 1 } as never)
  schema.loaded = true
  const create = vi
    .spyOn(useEntitiesStore(), 'create')
    .mockResolvedValue({ id: 'T-9', type: 'ticket', properties: {}, warnings: [] })
  const w = mount(DynamicForm, {
    props: { formId: 'ticket-form', embedded: !!options.prefill, embeddedPrefill: options.prefill },
    global: {
      stubs: {
        RouterLink: true,
        MarkdownEditor: true,
        RelationPicker: true,
        RelationCards: true,
        AutoSaveIndicator: true,
        HelpModal: true,
      },
    },
  })
  wrappers.push(w)
  await flushPromises()
  const owner = async () => {
    await w.find('form').trigger('submit')
    await flushPromises()
    return (create.mock.calls[0][1] as { relations?: Record<string, unknown> }).relations?.owner
  }
  return { w, owner }
}

const template = { name: '', properties: {}, content: '', relations: [] as unknown[] }

describe('DynamicForm, relation defaults', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    query.value = {}
    vi.mocked(getTemplates).mockResolvedValue([])
    vi.mocked(getAssign).mockResolvedValue({
      entity_type: 'ticket',
      relations: { owner: { data: [{ id: 'P-1', type: 'person' }] } },
    })
  })

  it.each(['select', 'cards'])('sends the default the server resolved (%s)', async (widget) => {
    const { w, owner } = await mountForm({ widget })
    expect(getAssign).toHaveBeenCalledWith({ form: 'ticket-form' })
    expect((w.vm as unknown as { isDirty: () => boolean }).isDirty()).toBe(false)
    expect(await owner()).toEqual({ add: [{ id: 'P-1', type: 'person' }] })
  })

  it('asks nothing without has_default, and does not use a raw default', async () => {
    const { owner } = await mountForm({ hasDefault: false })
    expect(getAssign).not.toHaveBeenCalled()
    expect(await owner()).toBeUndefined()
  })

  it('shows no form before the defaults are known', async () => {
    let answer!: (v: never) => void
    vi.mocked(getAssign).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { w } = await mountForm({})
    expect(w.find('form').exists()).toBe(false)
    answer({ entity_type: 'ticket' } as never)
    await flushPromises()
    expect(w.find('form').exists()).toBe(true)
  })

  it('opens without defaults when the request fails', async () => {
    vi.mocked(getAssign).mockRejectedValue(new Error('boom'))
    const warn = vi.spyOn(useUIStore(), 'warning')
    const { owner } = await mountForm({})
    expect(warn).toHaveBeenCalled()
    expect(await owner()).toBeUndefined()
  })

  it('gives way to a template', async () => {
    vi.mocked(getTemplates).mockResolvedValue([
      { ...template, relations: [{ relation: 'owner', target: 'P-2' }] },
    ] as never)
    const { w } = await mountForm({})
    const vm = w.vm as unknown as { _originalData: () => string }
    expect(JSON.parse(vm._originalData()).relations.owner).toEqual(['P-2'])
  })

  it('gives way to a prefill of the host', async () => {
    const { owner } = await mountForm({
      prefill: { properties: {}, relations: { owner: [{ id: 'P-3', type: 'person' }] } },
    })
    expect(await owner()).toEqual({ add: [{ id: 'P-3', type: 'person' }] })
  })

  it.each([
    [['title'], true],
    [undefined, false],
  ])('counts typed text in a prefill as unsaved (typed: %s)', async (typed, dirty) => {
    const { w } = await mountForm({
      prefill: { properties: { title: 'Call' }, relations: {}, typed },
    })
    expect((w.vm as unknown as { isDirty: () => boolean }).isDirty()).toBe(dirty)
  })

  it('counts typed text as unsaved while the defaults still load', async () => {
    vi.mocked(getAssign).mockReturnValue(new Promise(() => {}))
    const { w } = await mountForm({
      prefill: { properties: { title: 'Call' }, relations: {}, typed: ['title'] },
    })
    expect(w.find('form').exists()).toBe(false)
    expect((w.vm as unknown as { isDirty: () => boolean }).isDirty()).toBe(true)
  })

  it('gives way to a link in the URL', async () => {
    query.value = { 'rel.owner': 'P-4' }
    const { w } = await mountForm({})
    const vm = w.vm as unknown as { _originalData: () => string }
    expect(JSON.parse(vm._originalData()).relations?.owner ?? ['P-4']).toEqual(['P-4'])
  })

  it('comes back after another template is chosen', async () => {
    vi.mocked(getTemplates).mockResolvedValue([
      { ...template, relations: [{ relation: 'owner', target: 'P-2' }] },
      { ...template, name: 'other' },
    ] as never)
    const { w, owner } = await mountForm({})
    await w.find('.template-selector select').setValue('other')
    await flushPromises()
    expect(await owner()).toEqual({ add: [{ id: 'P-1', type: 'person' }] })
  })
})
