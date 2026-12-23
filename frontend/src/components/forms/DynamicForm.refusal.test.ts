// A validation refusal of a create is an answer, not a fault (BUG-UZGMHIK).
//
// The form shows the server's 422 at its fields and in a toast. It used to
// log the refusal with console.error as well, so an expected answer read as
// an application error in the console.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { useSchemaStore, useEntitiesStore, useUIStore } from '@/stores'
import { api } from '@/api/client'
import { _setEntityPluralForTest } from '@/api/entities'
import { ApiError } from '@/api/errors'
import { resetLanguageState } from '@/i18n/locale'
import type { Entity } from '@/types'
import DynamicForm from './DynamicForm.vue'

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: vi.fn(),
    back: vi.fn(),
    replace: vi.fn(),
    options: { history: { state: {} } },
  }),
  useRoute: () => ({ query: {}, params: {}, path: '/form/task-form' }),
  onBeforeRouteLeave: vi.fn(),
  onBeforeRouteUpdate: vi.fn(),
}))

vi.mock('@/api', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@/api')
  return { ...actual, getTemplates: vi.fn().mockResolvedValue([]) }
})

const realAdapter = api.getAxios().defaults.adapter

/** Answers the dry-run, and the create with `status` and a problem body. */
function serve(status: number, fieldErrors = true, problem?: object): AxiosAdapter {
  return (config: InternalAxiosRequestConfig) => {
    const body = JSON.parse((config.data as string) || '{}') as { properties?: object }
    if (config.method === 'post' && !(config.url ?? '').includes('dry_run')) {
      const data = problem
        ? problem
        : status === 422
          ? {
              type: 'https://rela.dev/errors/validation',
              title: 'Validation failed',
              status,
              errors: fieldErrors ? [{ field: 'title', message: 'Title is too short' }] : [],
            }
          : { title: 'Internal error', status }
      const response = { data, status, statusText: '', headers: {}, config }
      return Promise.reject(new AxiosError('refused', 'ERR_BAD_REQUEST', config, null, response))
    }
    const properties = { title: '', ...body.properties }
    const data = { properties, _fields: {}, _relations: {}, warnings: [] }
    return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config })
  }
}

const FORM = { id: 'task-form', entity: 'task', fields: [{ property: 'title' }] }

const mounted: VueWrapper[] = []

afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  api.getAxios().defaults.adapter = realAdapter
  vi.restoreAllMocks()
})

async function submitWith(status: number, fieldErrors = true, problem?: object) {
  api.getAxios().defaults.adapter = serve(status, fieldErrors, problem)
  const schema = useSchemaStore()
  schema.forms.set(FORM.id, FORM as never)
  schema.entityTypes.set('task', {
    name: 'task',
    label: 'Task',
    id_type: 'short',
    properties: { title: { type: 'string' } },
  } as never)
  schema.loaded = true
  useEntitiesStore()
  const wrapper = mount(DynamicForm, {
    props: { formId: FORM.id },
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
  mounted.push(wrapper)
  await flushPromises()
  await wrapper.find('#field-title').setValue('x')
  await wrapper.find('form').trigger('submit')
  await flushPromises()
  return wrapper
}

describe('DynamicForm refused create', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    _setEntityPluralForTest('task', 'tasks')
  })

  it('shows a 422 at its field and logs nothing', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const toast = vi.spyOn(useUIStore(), 'error')
    const wrapper = await submitWith(422)
    expect(wrapper.text()).toContain('Title is too short')
    expect(toast).toHaveBeenCalled()
    expect(logged).not.toHaveBeenCalled()
  })

  it('logs nothing for a 422 without field errors', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const toast = vi.spyOn(useUIStore(), 'error')
    await submitWith(422, false)
    expect(toast).toHaveBeenCalled()
    expect(logged).not.toHaveBeenCalled()
  })

  it('still logs an unexpected failure', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    await submitWith(500)
    expect(logged).toHaveBeenCalled()
  })
})

describe('DynamicForm refused for a full relation', () => {
  const FULL = {
    type: 'https://rela.dev/errors/cardinality_exceeded',
    title: 'relation "owns" allows at most 1 edge(s) per entity (max_incoming)',
    detail: '/relations/has_owner',
    status: 422,
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    _setEntityPluralForTest('task', 'tasks')
    useSchemaStore().relationTypes.set('owns', {
      label: 'Owns',
      from: ['person'],
      to: ['task'],
      inverse: { id: 'has_owner', label: 'Owner' },
    })
  })
  afterEach(() => resetLanguageState())

  it('names the relation when a create is refused', async () => {
    const toast = vi.spyOn(useUIStore(), 'error')
    await submitWith(422, false, FULL)
    expect(toast).toHaveBeenCalledExactlyOnceWith(
      'Owner: the maximum number of links has been reached. Someone else may have changed this in the meantime.'
    )
  })

  it('names the relation when a save of an edit is refused', async () => {
    resetLanguageState({ user: 'nl' })
    const schema = useSchemaStore()
    schema.forms.set(FORM.id, FORM as never)
    schema.entityTypes.set('task', {
      label: 'Task',
      properties: { title: { type: 'string' } },
    } as never)
    schema.loaded = true
    const entity = {
      id: 'T-1',
      type: 'task',
      properties: { title: 'A' },
      _actions: { update: true },
    }
    vi.spyOn(useEntitiesStore(), 'fetchEntity').mockResolvedValue(entity as unknown as Entity)
    vi.spyOn(useEntitiesStore(), 'update').mockRejectedValue(
      new ApiError(FULL.title, { kind: 'http', status: 422, problem: FULL, original: null })
    )
    const toast = vi.spyOn(useUIStore(), 'error')
    const stubs = {
      RouterLink: true,
      MarkdownEditor: true,
      AutoSaveIndicator: true,
      HelpModal: true,
    }
    const wrapper = mount(DynamicForm, {
      props: { formId: FORM.id, entityId: 'T-1' },
      global: { stubs },
    })
    mounted.push(wrapper)
    await flushPromises()
    vi.useFakeTimers()
    await wrapper.find('#field-title').setValue('B')
    await vi.advanceTimersByTimeAsync(2000)
    vi.useRealTimers()
    await flushPromises()
    expect(toast).toHaveBeenCalledExactlyOnceWith(
      'Owner: het maximale aantal koppelingen is bereikt. Misschien heeft iemand anders dit intussen gewijzigd.'
    )
  })
})
