import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { searchEntities } from '@/api'
import { runAction } from '@/api/actions'
import { useEntitiesStore } from '@/stores/entities'
import { useNavigationStore } from '@/stores/navigation'
import { useSchemaStore } from '@/stores/schema'
import { useUIStore } from '@/stores/ui'
import { SEARCH_DEBOUNCE_MS } from '@/utils/searchTiming'
import CommandPaletteModal from './CommandPaletteModal.vue'

vi.mock('@/api', async () => ({
  ...(await vi.importActual<typeof import('@/api')>('@/api')),
  searchEntities: vi.fn(),
}))
vi.mock('@/api/assign', () => ({ getAssign: vi.fn(async () => ({})) }))
vi.mock('@/api/actions', () => ({ runAction: vi.fn(async () => ({})) }))
const confirm = vi.hoisted(() => vi.fn(async () => true))
vi.mock('@/composables/useConfirm', () => ({ useConfirm: () => ({ confirm }) }))
vi.mock('@/components/forms/InlineCreateFormModal.vue', () => ({
  __esModule: true,
  default: {
    name: 'InlineCreateFormModal',
    props: ['show', 'formId', 'entityType', 'world', 'prefill'],
    emits: ['close', 'created'],
    template: '<div class="form-modal" />',
  },
}))

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/:rest(.*)*', component: { template: '<div/>' } }],
})
const push = vi.spyOn(router, 'push')

let wrapper: VueWrapper
let create: ReturnType<typeof vi.fn>

async function open(mode: 'normal' | 'create' = 'normal') {
  wrapper = mount(CommandPaletteModal, {
    props: { open: true, mode, onClose: () => wrapper.setProps({ open: false }) },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
}

const input = () => document.querySelector<HTMLInputElement>('.cmdk-input')!
const labels = () =>
  Array.from(document.querySelectorAll('.cmdk-option')).map((o) =>
    o.querySelector('.cmdk-title')?.textContent?.trim()
  )
const active = () => document.querySelector('.cmdk-option-active .cmdk-title')?.textContent?.trim()

async function type(value: string) {
  input().value = value
  input().dispatchEvent(new Event('input'))
  await flushPromises()
  vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
  await flushPromises()
}

async function press(key: string, init: KeyboardEventInit = {}) {
  input().dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  )
  await flushPromises()
}

const isOpen = () => document.querySelector('.cmdk-overlay') !== null
const formModal = () => wrapper.findComponent({ name: 'InlineCreateFormModal' })

describe('CommandPaletteModal, capture and commands', () => {
  beforeEach(async () => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.useFakeTimers()
    vi.mocked(searchEntities).mockResolvedValue({
      data: [{ id: 'T-7', type: 'task', _title: 'Task seven', properties: {} }],
      meta: {},
    } as never)
    const schema = useSchemaStore()
    for (const type of ['task', 'idea']) {
      schema.entityTypes.set(type, {
        name: type,
        label: type === 'task' ? 'Task' : 'Idea',
        primary: 'title',
        properties: { title: { type: 'string' } },
      } as never)
      schema.forms.set(`${type}_f`, { id: `${type}_f`, entity: type, fields: [] } as never)
    }
    schema.quickEntry = {
      form: 'task_f',
      targets: [
        { prefix: 'task', form: 'task_f' },
        { prefix: 'idea', form: 'idea_f' },
      ],
    }
    schema.setInlineCreate({ task: 'x', idea: 'y' })
    schema.lists.set('tasks', { entity: 'task', toolbar_actions: ['tidy'] } as never)
    schema.actions.set('tidy', { label: 'Tidy tasks', script: 'x', confirm: 'Sure?' } as never)
    useNavigationStore().set([{ items: [{ label: 'All tasks', href: '/list/tasks' }] }])
    const entities = useEntitiesStore()
    vi.spyOn(entities, 'fetchList').mockResolvedValue({
      data: [],
      meta: {},
      _actions: { 'action:tidy': true },
    } as never)
    create = vi
      .spyOn(entities, 'create')
      .mockResolvedValue({ id: 'T-1', type: 'task', _title: 'Call', properties: {} }) as never
  })
  afterEach(() => {
    wrapper.unmount()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('keeps Tab between the input and Retry when the rights did not load', async () => {
    useSchemaStore().setInlineCreate({})
    useNavigationStore().loaded = false
    useNavigationStore().fail()
    await open('create')
    // Vue skips an event as old as the listener itself, and the clock is faked.
    vi.advanceTimersByTime(1)
    const retry = document.querySelector<HTMLButtonElement>('.cmdk-error button')!
    const tab = (el: HTMLElement) => {
      const e = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
      el.dispatchEvent(e)
      expect(e.defaultPrevented).toBe(true)
    }
    tab(input())
    expect(document.activeElement).toBe(retry)
    tab(retry)
    expect(document.activeElement).toBe(input())
    retry.focus()
    useNavigationStore().set([])
    await flushPromises()
    expect(document.activeElement).toBe(input())
  })

  it('groups the matches under accessible names', async () => {
    await open()
    await type('task')
    const groups = Array.from(document.querySelectorAll('[role="listbox"] > [role="group"]'))
    expect(groups.map((g) => g.getAttribute('aria-label'))).toEqual([
      'New',
      'Lists',
      'Actions',
      'Items',
    ])
    expect(labels()).toEqual(['New Task', 'All tasks', 'Tidy tasks', 'Task seven'])
  })

  it('moves through every group with the arrow keys and opens with Enter', async () => {
    await open()
    await type('task')
    await press('ArrowDown')
    expect(active()).toBe('All tasks')
    expect(input().getAttribute('aria-activedescendant')).toBe('cmdk-command-list-/list/tasks')
    await press('Enter')
    expect(push).toHaveBeenCalledWith('/list/tasks')
    expect(isOpen()).toBe(false)
  })

  it('keeps the highlighted command when search results arrive', async () => {
    await open()
    input().value = 'task'
    input().dispatchEvent(new Event('input'))
    await flushPromises()
    await press('ArrowDown')
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
    await flushPromises()
    expect(labels()).toContain('Task seven')
    expect(active()).toBe('All tasks')
  })

  it('leaves a modified click on a link to the browser', async () => {
    await open()
    await type('all')
    const link = document.querySelector<HTMLAnchorElement>('a.cmdk-option-link')!
    expect(link.getAttribute('href')).toBe('/list/tasks')
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true }))
    expect(push).not.toHaveBeenCalled()
    expect(isOpen()).toBe(true)
  })

  it.each([
    [true, 1],
    [false, 0],
  ])('runs an action only after its confirm (%s)', async (answer, runs) => {
    confirm.mockResolvedValueOnce(answer)
    await open()
    await type('tidy')
    await press('Enter')
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ message: 'Sure?' }))
    expect(runAction).toHaveBeenCalledTimes(runs)
  })

  it('creates from a prefix, without a search', async () => {
    const toast = vi.spyOn(useUIStore(), 'showToast')
    await open()
    await type('idea: <b>x</b>')
    expect(searchEntities).not.toHaveBeenCalled()
    expect(labels()).toEqual(['Create Idea: <b>x</b>'])
    expect(document.querySelector('.cmdk-option b')).toBeNull()
    await press('Enter')
    expect(create).toHaveBeenCalledWith('idea', { properties: { title: '<b>x</b>' } })
    expect(toast.mock.calls[0]).toMatchObject([
      'success',
      'Created Call.',
      undefined,
      { label: 'Open' },
    ])
    expect(isOpen()).toBe(false)
  })

  it('searches for a prefix no target has', async () => {
    await open()
    await type('bug: x')
    expect(searchEntities).toHaveBeenCalledWith('bug: x', expect.anything())
  })

  it('creates once for repeated Enter keys', async () => {
    let finish!: (e: unknown) => void
    create.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    await open()
    await type('task: x')
    await press('Enter')
    await press('Enter')
    await press('Enter', { shiftKey: true })
    expect(input().readOnly).toBe(true)
    finish({ id: 'T-1', type: 'task', properties: {} })
    await flushPromises()
    expect(create).toHaveBeenCalledTimes(1)
    expect(formModal().exists()).toBe(false)
  })

  it.each([
    ['a held key', { repeat: true }],
    ['an input-method composition', { isComposing: true }],
  ])('ignores Enter from %s', async (_name, init) => {
    await open()
    await type('task: x')
    await press('Enter', init)
    expect(create).not.toHaveBeenCalled()
  })

  it('opens the filled form with Shift+Enter', async () => {
    await open()
    await type('task: Call')
    await press('Enter', { shiftKey: true })
    await vi.dynamicImportSettled()
    expect(create).not.toHaveBeenCalled()
    expect(isOpen()).toBe(false)
    expect(formModal().props()).toMatchObject({
      formId: 'task_f',
      entityType: 'task',
      prefill: { properties: { title: 'Call' } },
    })
    formModal().vm.$emit('created', { id: 'T-2', type: 'task', properties: {} })
    await flushPromises()
    expect(formModal().exists()).toBe(false)
  })

  it('opens the form with the text when a create is refused after the palette closed', async () => {
    let refuse!: (e: Error) => void
    create.mockReturnValue(new Promise((_, reject) => (refuse = reject)))
    await open()
    await type('task: Call')
    await press('Enter')
    await press('Escape')
    expect(isOpen()).toBe(false)
    refuse(new Error('nope'))
    await flushPromises()
    await vi.dynamicImportSettled()
    expect(formModal().props('prefill').properties).toEqual({ title: 'Call' })
  })

  it('keeps a palette opened anew when an earlier create finishes', async () => {
    let finish!: (e: unknown) => void
    create.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    await open()
    await type('task: x')
    await press('Enter')
    await press('Escape')
    await wrapper.setProps({ open: true })
    finish({ id: 'T-1', type: 'task', properties: {} })
    await flushPromises()
    expect(isOpen()).toBe(true)
  })

  describe('create mode', () => {
    it('sends text without a prefix to the first target', async () => {
      await open('create')
      await type('Call')
      expect(searchEntities).not.toHaveBeenCalled()
      expect(labels()).toEqual(['Create Task: Call', 'Create Idea: Call'])
      await press('Enter')
      expect(create).toHaveBeenCalledWith('task', { properties: { title: 'Call' } })
    })

    it('keeps the target chosen with the arrow keys while typing', async () => {
      await open('create')
      await press('ArrowDown')
      await type('Call')
      await press('Enter')
      expect(create).toHaveBeenCalledWith('idea', { properties: { title: 'Call' } })
    })

    it('says so when there is nothing this person may create', async () => {
      useSchemaStore().setInlineCreate({})
      await open('create')
      expect(document.querySelector('.cmdk-hint')?.textContent).toBe(
        'You cannot create items here.'
      )
      await press('Enter')
      expect(create).not.toHaveBeenCalled()
    })

    it('becomes a search with the same text in normal mode', async () => {
      await open('create')
      await type('Call')
      await wrapper.setProps({ mode: 'normal' })
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
      await flushPromises()
      expect(input().value).toBe('Call')
      expect(searchEntities).toHaveBeenCalledWith('Call', expect.anything())
    })
  })
})
