import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getMe } from '@/api'
import { getAssign } from '@/api/assign'
import { workspaceReadOnly } from '@/api/workspaceReadOnly'
import { useEntitiesStore } from '@/stores/entities'
import { useSchemaStore } from '@/stores/schema'
import { useUIStore } from '@/stores/ui'
import type { Entity } from '@/types'
import { useQuickCapture, type QuickCapture } from './useQuickCapture'

vi.mock('@/api/assign', () => ({ getAssign: vi.fn() }))
vi.mock('@/api', async () => ({
  ...(await vi.importActual<typeof import('@/api')>('@/api')),
  getMe: vi.fn(),
}))

const onCreated = vi.fn()
const onForm = vi.fn()
let create: ReturnType<typeof vi.fn>
const CREATED = { id: 'T-1', type: 'task', properties: {} } as Entity

function seed(form: Record<string, unknown> = {}, type: Record<string, unknown> = {}) {
  const schema = useSchemaStore()
  schema.entityTypes.set('task', {
    name: 'task',
    label: 'Task',
    primary: 'title',
    properties: { title: { type: 'string', required: true }, status: { type: 'string' } },
    ...type,
  } as never)
  schema.forms.set('quick_task', {
    id: 'quick_task',
    entity: 'task',
    title: 'Task',
    fields: [{ property: 'title' }],
    ...form,
  } as never)
  schema.forms.set('quick_idea', { id: 'quick_idea', entity: 'idea', fields: [] } as never)
  schema.quickEntry = {
    form: 'quick_task',
    list: 'inbox',
    targets: [
      { prefix: 'task', form: 'quick_task', list: 'inbox' },
      { prefix: 'idea', form: 'quick_idea' },
    ],
  }
  schema.setInlineCreate({ task: 'task_form' })
}

async function setup(path = '/'): Promise<QuickCapture> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { template: '<div/>' } }],
  })
  await router.push(path)
  let api!: QuickCapture
  mount(
    defineComponent({
      setup() {
        api = useQuickCapture({ onCreated, onForm })
        return () => null
      },
    }),
    { global: { plugins: [router] } }
  )
  return api
}

function answers(list: unknown, form: unknown = {}) {
  vi.mocked(getAssign).mockImplementation(async (src) => {
    const answer = 'form' in src ? form : list
    if (answer instanceof Error) throw answer
    return answer as never
  })
}

describe('useQuickCapture', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    workspaceReadOnly.value = false
    vi.mocked(getMe).mockResolvedValue({ user: 'P-9' } as never)
    answers({})
    create = vi.spyOn(useEntitiesStore(), 'create').mockResolvedValue(CREATED) as never
  })

  describe('targets', () => {
    it('offers only the types this person may create', async () => {
      seed()
      const api = await setup()
      expect(api.targets.value.map((x) => x.key)).toEqual(['task'])
    })

    it('offers nothing in a read-only workspace or without quick entry', async () => {
      seed()
      const api = await setup()
      workspaceReadOnly.value = true
      expect(api.targets.value).toEqual([])
      workspaceReadOnly.value = false
      useSchemaStore().quickEntry = undefined
      expect(api.targets.value).toEqual([])
    })

    it('reads the single form as one target without a prefix', async () => {
      seed()
      useSchemaStore().quickEntry = { form: 'quick_task', list: 'inbox' }
      const api = await setup()
      expect(api.targets.value).toMatchObject([
        { key: 'quick_task', prefix: '', list: 'inbox', textProperty: 'title' },
      ])
    })
  })

  describe('create', () => {
    it('sends form defaults, relation defaults, list defaults and the text, in that order', async () => {
      seed({
        fields: [
          { property: 'title', default: 'Untitled' },
          { property: 'status', default: 'open' },
          { property: 'kind', default: 'a', visible_when: "form.status == 'x'" },
          { property: 'reporter', default: '$user' },
        ],
        relations: [
          { relation: 'owner', has_default: true },
          { relation: 'part_of', has_default: true },
          { relation: 'late', has_default: true, visible_when: "form.status == 'x'" },
        ],
      })
      answers(
        {
          properties: { status: 'inbox' },
          relations: { part_of: { data: [{ id: 'PR-2', type: 'project' }] }, owner: { data: [] } },
        },
        {
          relations: {
            owner: { data: [{ id: 'P-9', type: 'person' }] },
            part_of: { data: [{ id: 'PR-1', type: 'project' }] },
            late: { data: [{ id: 'X', type: 'x' }] },
          },
        }
      )
      const api = await setup()
      await api.create(api.targets.value[0], '<b>Call</b>')
      expect(create).toHaveBeenCalledWith('task', {
        properties: { title: '<b>Call</b>', status: 'inbox', reporter: 'P-9' },
        relations: {
          owner: { data: [{ id: 'P-9', type: 'person' }] },
          part_of: { data: [{ id: 'PR-2', type: 'project' }] },
        },
      })
      expect(onCreated).toHaveBeenCalledWith(CREATED)
      expect(onForm).not.toHaveBeenCalled()
    })

    it('drops a form default that the list clears', async () => {
      seed({ fields: [{ property: 'status', default: 'open' }] })
      answers({ properties: { status: null } })
      const api = await setup()
      await api.create(api.targets.value[0], 'x')
      expect(create).toHaveBeenCalledWith('task', { properties: { title: 'x' } })
    })

    it('asks for no form defaults when no relation has one', async () => {
      seed()
      const api = await setup()
      await api.create(api.targets.value[0], 'x')
      expect(vi.mocked(getAssign).mock.calls).toEqual([[{ list: 'inbox' }]])
      expect(getMe).not.toHaveBeenCalled()
    })

    it('creates in the world the page shows', async () => {
      seed()
      const api = await setup('/?world=draft')
      await api.create(api.targets.value[0], 'x')
      expect(create).toHaveBeenCalledWith('task', { properties: { title: 'x' }, world: 'draft' })
    })

    it('ignores a second create while the first runs', async () => {
      seed()
      const api = await setup()
      const [target] = api.targets.value
      await Promise.all([api.create(target, 'x'), api.create(target, 'x'), api.openForm(target)])
      expect(create).toHaveBeenCalledTimes(1)
      expect(onForm).not.toHaveBeenCalled()
      expect(api.busy.value).toBe(false)
    })

    it('shows the warnings of the server', async () => {
      seed()
      const warn = vi.spyOn(useUIStore(), 'warning')
      create.mockResolvedValue({ ...CREATED, warnings: [{ code: 'c', detail: 'Too short' }] })
      const api = await setup()
      await api.create(api.targets.value[0], 'x')
      expect(warn).toHaveBeenCalledWith('Item created with warnings: Too short')
    })
  })

  describe('opens the form with the text', () => {
    const refused = new Error('nope')
    it.each([
      ['the server refuses', {}, {}, () => create.mockRejectedValue(refused)],
      ['the list defaults fail', {}, {}, () => answers(refused)],
      [
        'the form defaults fail',
        { relations: [{ relation: 'owner', has_default: true }] },
        {},
        () => answers({}, refused),
      ],
      [
        'the signed-in user is unknown',
        { fields: [{ property: 'status', default: '$user' }] },
        {},
        () => vi.mocked(getMe).mockResolvedValue({} as never),
      ],
      ['a required field stays empty', { fields: [{ property: 'status', required: true }] }, {}, () => {}],
      ['the id is chosen by hand', {}, { id_type: 'manual' }, () => {}],
      ['the face is not known', {}, { faces: { draft: {} } }, () => {}],
    ])('when %s', async (name, form, type, arrange) => {
      seed(form, type)
      arrange()
      const api = await setup()
      const [target] = api.targets.value
      await api.create(target, 'Call')
      expect(onCreated).not.toHaveBeenCalled()
      expect(onForm).toHaveBeenCalledTimes(1)
      expect(onForm.mock.calls[0][0]).toMatchObject({
        target: { form: 'quick_task' },
        prefill: { properties: { title: 'Call' } },
      })
      expect(create).toHaveBeenCalledTimes(name === 'the server refuses' ? 1 : 0)
      expect(api.busy.value).toBe(false)
    })

    it('when there is no text to save', async () => {
      seed()
      const api = await setup()
      await api.create(api.targets.value[0], '')
      expect(create).not.toHaveBeenCalled()
      expect(onForm.mock.calls[0][0].prefill.properties).toEqual({})
    })
  })

  describe('openForm', () => {
    it('fills in the list defaults and the text', async () => {
      seed()
      answers({
        properties: { status: 'inbox' },
        relations: { in: { add: [{ id: 'L', type: 'list' }] } },
      })
      const api = await setup()
      await api.openForm(api.targets.value[0], 'Call')
      expect(onForm.mock.calls[0][0].prefill).toEqual({
        properties: { status: 'inbox', title: 'Call' },
        relations: { in: [{ id: 'L', type: 'list' }] },
      })
    })

    it('opens nothing after it is cancelled', async () => {
      seed()
      const api = await setup()
      const done = api.openForm(api.targets.value[0])
      api.cancelOpening()
      await done
      await flushPromises()
      expect(onForm).not.toHaveBeenCalled()
      expect(api.busy.value).toBe(false)
    })

    it('warns when the list defaults do not load', async () => {
      seed()
      answers(new Error('boom'))
      const warn = vi.spyOn(useUIStore(), 'warning')
      const api = await setup()
      await api.openForm(api.targets.value[0], 'Call')
      expect(warn).toHaveBeenCalled()
      expect(onForm).toHaveBeenCalled()
    })
  })
})
