// A `fields:` grant that leaves out `_content` keeps the body read-only. The
// edit form then shows the body as rendered markdown and mounts no editor,
// so no toolbar, picker or task checkbox can change it.

import { describe, it, expect, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { useSchemaStore, useEntitiesStore } from '@/stores'
import FormView from '@/views/FormView.vue'
import type { Entity, FieldAffordance } from '@/types'

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useRoute: () => ({ query: {}, params: {}, path: '/form/doc-form' }),
  onBeforeRouteLeave: vi.fn(),
  onBeforeRouteUpdate: vi.fn(),
}))

vi.mock('@/api', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@/api')
  return { ...actual, getTemplates: vi.fn().mockResolvedValue([]) }
})

const ENTITY_TYPE = {
  name: 'document',
  label: 'Document',
  id_type: 'short',
  properties: { title: { type: 'string' } },
}

const FORM = { id: 'doc-form', entity: 'document', fields: [{ property: 'title' }] }

const mounted: VueWrapper[] = []

afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
})

async function mountEdit(fields: Record<string, FieldAffordance>) {
  const schema = useSchemaStore()
  schema.forms.set('doc-form', FORM as never)
  schema.entityTypes.set('document', ENTITY_TYPE as never)
  schema.loaded = true

  const row: Entity = {
    id: 'DOC-1',
    type: 'document',
    properties: { title: 'Policy' },
    content: 'Adopted **text**',
    _actions: { update: true },
    _fields: fields,
    _redacted: [],
  }
  vi.spyOn(useEntitiesStore(), 'fetchEntity').mockResolvedValue(row)

  const wrapper = mount(FormView, {
    props: { id: 'doc-form', entityId: 'DOC-1' },
    global: {
      stubs: {
        RouterLink: true,
        MarkdownEditor: true,
        RelationPicker: true,
        RelationCards: true,
        AutoSaveIndicator: true,
        SidePanel: true,
        HelpModal: true,
      },
    },
  })
  mounted.push(wrapper)
  await flushPromises()
  return wrapper
}

describe('DynamicForm body under a fields: grant', () => {
  it('renders the body without an editor when _content is not writable', async () => {
    const w = await mountEdit({ _content: { writable: false } })
    const body = w.find('[data-testid="content-readonly"]')
    expect(body.exists()).toBe(true)
    expect(body.html()).toContain('<strong>text</strong>')
    expect(w.findComponent({ name: 'MarkdownEditor' }).exists()).toBe(false)
  })

  it('mounts the editor when the body is writable', async () => {
    const w = await mountEdit({})
    expect(w.find('[data-testid="content-readonly"]').exists()).toBe(false)
    expect(w.findComponent({ name: 'MarkdownEditor' }).exists()).toBe(true)
  })
})
