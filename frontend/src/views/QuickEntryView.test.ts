import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import { i18n } from '@/i18n'
import { getSidebar } from '@/api'
import { getAssign } from '@/api/assign'
import { useEntitiesStore } from '@/stores/entities'
import { useNavigationStore } from '@/stores/navigation'
import { useSchemaStore } from '@/stores/schema'
import { useUIStore } from '@/stores/ui'
import QuickEntryView from './QuickEntryView.vue'

vi.mock('@/api', async () => ({
  ...(await vi.importActual<typeof import('@/api')>('@/api')),
  getSidebar: vi.fn(),
}))
vi.mock('@/api/assign', () => ({ getAssign: vi.fn() }))

const { FormStub } = vi.hoisted(() => ({
  FormStub: {
    name: 'DynamicForm',
    props: ['formId', 'embedded', 'embeddedPrefill', 'embeddedWorld'],
    emits: ['inline-created', 'inline-cancelled'],
    template: '<div class="form-stub"><input class="form-field" /></div>',
  },
}))
vi.mock('@/components/forms/DynamicForm.vue', () => ({ default: FormStub }))

let create: ReturnType<typeof vi.fn>

async function mountAt(path: string) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const schema = useSchemaStore()
  schema.entityTypes.set('task', {
    name: 'task',
    label: 'Task',
    primary: 'title',
    properties: { title: { type: 'string' } },
  } as never)
  schema.forms.set('task-form', { id: 'task-form', entity: 'task', fields: [] } as never)
  schema.quickEntry = { form: 'task-form', list: 'inbox' }
  if (!path.includes('popup')) {
    schema.setInlineCreate({ task: 'x' })
    useNavigationStore().set([])
  }
  create = vi
    .spyOn(useEntitiesStore(), 'create')
    .mockResolvedValue({ id: 'T-1', type: 'task', properties: {} }) as never
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div/>' } },
      { path: '/quick', name: 'quick', component: QuickEntryView },
    ],
  })
  await router.push(path)
  const w = mount(QuickEntryView, {
    global: { plugins: [router, i18n, pinia] },
    attachTo: document.body,
  })
  await flushPromises()
  const input = () => w.find<HTMLInputElement>('.cmdk-input')
  const enter = async (text: string, shiftKey = false) => {
    await input().setValue(text)
    await input().trigger('keydown', { key: 'Enter', shiftKey })
    await flushPromises()
  }
  const form = () => w.findComponent({ name: 'DynamicForm' })
  return { w, input, enter, form, router }
}

function desktop() {
  const close = vi.fn()
  ;(window as unknown as { wails: unknown }).wails = { Window: { Close: close } }
  return close
}

describe('QuickEntryView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    document.body.innerHTML = ''
    delete (window as unknown as { wails?: unknown }).wails
    vi.mocked(getAssign).mockResolvedValue({
      entity_type: 'task',
      properties: { status: 'inbox' },
      relations: { in: { data: [{ id: 'P-1', type: 'project' }] } },
    })
    vi.mocked(getSidebar).mockResolvedValue({
      navigation: [],
      inline_create: { task: 'x' },
    } as never)
  })

  it('creates with the list defaults, shows a toast and is ready for the next', async () => {
    const { enter, input } = await mountAt('/quick')
    const toast = vi.spyOn(useUIStore(), 'showToast')
    await enter('Call')
    expect(create).toHaveBeenCalledWith('task', {
      properties: { status: 'inbox', title: 'Call' },
      relations: { in: { data: [{ id: 'P-1', type: 'project' }] } },
    })
    expect(toast).toHaveBeenCalled()
    expect(input().element.value).toBe('')
    expect(document.activeElement).toBe(input().element)
  })

  it('shows the full form with the text on Shift+Enter', async () => {
    const { enter, form, w } = await mountAt('/quick')
    await enter('Call', true)
    expect(create).not.toHaveBeenCalled()
    expect(form().props('embeddedPrefill')).toEqual({
      properties: { status: 'inbox', title: 'Call' },
      relations: { in: [{ id: 'P-1', type: 'project' }] },
    })
    expect(document.activeElement).toBe(w.find('.form-field').element)
  })

  it('returns to the input after the form saved', async () => {
    const { enter, form, input } = await mountAt('/quick')
    await enter('Call', true)
    form().vm.$emit('inline-created', { id: 'T-1', type: 'task', properties: {} })
    await flushPromises()
    expect(form().exists()).toBe(false)
    expect(input().element.value).toBe('')
  })

  it('starts with the form for ?new=', async () => {
    const { form } = await mountAt('/quick?new=task-form')
    expect(form().props('formId')).toBe('task-form')
  })

  it.each(['nope', '__proto__'])('ignores ?new=%s', async (key) => {
    const { form, input } = await mountAt(`/quick?new=${key}`)
    expect(form().exists()).toBe(false)
    expect(input().exists()).toBe(true)
  })

  it('warns when the list defaults fail to load and creates nothing', async () => {
    vi.mocked(getAssign).mockRejectedValue(new Error('boom'))
    const { enter, form } = await mountAt('/quick')
    const spy = vi.spyOn(useUIStore(), 'warning')
    await enter('Call')
    expect(spy).toHaveBeenCalled()
    expect(create).not.toHaveBeenCalled()
    expect(form().props('embeddedPrefill').properties).toEqual({ title: 'Call' })
  })

  it('Escape goes back', async () => {
    const { input, router } = await mountAt('/quick')
    window.history.replaceState({}, '')
    await input().trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('says so when quick entry is not configured', async () => {
    const { w } = await mountAt('/quick')
    useSchemaStore().quickEntry = undefined
    await flushPromises()
    expect(w.text()).toContain('Quick entry is not configured.')
  })

  describe('in the desktop popup', () => {
    it('reads what this person may create and closes on save', async () => {
      const close = desktop()
      const { enter } = await mountAt('/quick?popup=1')
      expect(getSidebar).toHaveBeenCalled()
      await enter('Call')
      expect(create).toHaveBeenCalled()
      expect(close).toHaveBeenCalledTimes(1)
    })

    it('closes after the full form saved', async () => {
      const close = desktop()
      const { enter, form } = await mountAt('/quick?popup=1')
      await enter('Call', true)
      expect(close).not.toHaveBeenCalled()
      form().vm.$emit('inline-created', { id: 'T-1', type: 'task', properties: {} })
      expect(close).toHaveBeenCalledTimes(1)
    })

    it('stays open with the text when the create is refused', async () => {
      const close = desktop()
      const { enter, form } = await mountAt('/quick?popup=1')
      create.mockRejectedValue(new Error('nope'))
      await enter('Call')
      expect(close).not.toHaveBeenCalled()
      expect(form().props('embeddedPrefill').properties.title).toBe('Call')
    })

    it('Escape closes it, but not while a save runs', async () => {
      const close = desktop()
      const { enter, input } = await mountAt('/quick?popup=1')
      create.mockReturnValue(new Promise(() => {}))
      await enter('Call')
      await input().trigger('keydown', { key: 'Escape' })
      expect(close).not.toHaveBeenCalled()
      const second = await mountAt('/quick?popup=1')
      await second.input().trigger('keydown', { key: 'Escape' })
      expect(close).toHaveBeenCalledTimes(1)
    })

    it('offers nothing when the sidebar cannot be read', async () => {
      vi.mocked(getSidebar).mockRejectedValue(new Error('boom'))
      const { w } = await mountAt('/quick?popup=1')
      expect(w.text()).toContain('You cannot create items here.')
    })
  })
})
