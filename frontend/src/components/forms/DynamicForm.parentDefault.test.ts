// The `ui.deck.forms` settings of a create form: a relation default read from
// the parent, and the two controls a form can hide. The relation field is the
// real one, because the default is a contract between it and the form.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { useSchemaStore, useEntitiesStore } from '@/stores'
import DynamicForm from './DynamicForm.vue'
import { createRelation, getEntityRelations, getTemplates } from '@/api'
import { ApiError } from '@/api/errors'
import type { Entity, RelationEntry } from '@/types'

const routeQuery: { value: Record<string, string> } = { value: {} }
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useRoute: () => ({ query: routeQuery.value, params: {}, path: '/form/project-form' }),
  onBeforeRouteLeave: vi.fn(),
  onBeforeRouteUpdate: vi.fn(),
}))

vi.mock('@/api', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@/api')
  return {
    ...actual,
    getTemplates: vi.fn(),
    getEntityRelations: vi.fn(),
    dryRunCreateEntity: vi.fn().mockImplementation(async (_t: string, body: unknown) => ({
      properties: {
        title: '',
        ...((body as { properties?: Record<string, unknown> })?.properties ?? {}),
      },
      _fields: {},
      _relations: {},
      warnings: [],
    })),
    createRelation: vi.fn().mockResolvedValue(undefined),
  }
})

const FORM_ID = 'project-form'
const FORM = {
  id: FORM_ID,
  entity: 'project',
  fields: [{ property: 'title', label: 'Title' }],
  relations: [{ relation: 'manages', direction: 'incoming' }],
}
const person = (id: string): Entity =>
  ({ id, type: 'person', _title: `Person ${id}`, properties: {} }) as Entity
const owner = (id: string): RelationEntry => ({ id, type: 'person', direction: 'incoming' })
const LINK = { relation: 'part_of', peer: 'INIT-1', linkAs: 'from' as const }

type FormHandle = { isDirty: () => boolean }

const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  routeQuery.value = {}
  vi.mocked(getTemplates).mockResolvedValue([])
  vi.mocked(getEntityRelations).mockResolvedValue([owner('P-1')])
  const schema = useSchemaStore()
  schema.forms.set(FORM_ID, FORM as never)
  const type = (name: string, prefix: string) =>
    schema.entityTypes.set(name, {
      name,
      label: name,
      id_prefix: prefix,
      properties: { title: { type: 'string' } },
    } as never)
  type('project', 'PROJ')
  type('initiative', 'INIT')
  type('person', 'P')
  const relation = (name: string, from: string, to: string, extra = {}) =>
    schema.relationTypes.set(name, {
      label: name,
      from: [from],
      to: [to],
      inverse: { id: `${name}_inverse` },
      ...extra,
    } as never)
  relation('part_of', 'project', 'initiative')
  relation('owns', 'person', 'initiative')
  relation('manages', 'person', 'project', { max_incoming: 1 })
  schema.deck = { forms: { [FORM_ID]: { relation_from_parent: { manages: 'owns' } } } }
  schema.loaded = true
})

async function mountForm(props: Record<string, unknown> = {}) {
  const entities = useEntitiesStore()
  vi.spyOn(entities, 'fetchAllList').mockResolvedValue({
    data: [person('P-1'), person('P-2')],
    meta: { has_more: false },
  } as never)
  const create = vi
    .spyOn(entities, 'create')
    .mockResolvedValue({ id: 'PROJ-9', type: 'project', properties: {}, warnings: [] } as Entity)
  const wrapper = mount(DynamicForm, {
    props: { formId: FORM_ID, embedded: true, embeddedLink: LINK, ...props },
    global: { stubs: { RouterLink: true, MarkdownEditor: true, HelpModal: true } },
  })
  mounted.push(wrapper)
  await flushPromises()
  return { wrapper, create }
}

const chips = (w: VueWrapper) => w.findAll('.selected-entity .entity-label').map((c) => c.text())

async function submittedManagers(wrapper: VueWrapper, create: ReturnType<typeof vi.spyOn>) {
  await wrapper.find('form').trigger('submit')
  await flushPromises()
  const body = create.mock.calls.at(-1)?.[1] as { relations?: Record<string, unknown> }
  return JSON.stringify(body.relations?.manages_inverse ?? null)
}

async function pick(wrapper: VueWrapper, title: string) {
  await wrapper.find('.search-wrapper input').trigger('focus')
  const option = wrapper.findAll('.dropdown-item').find((o) => o.text().includes(title))
  await option!.trigger('click')
}

describe('DynamicForm relation default from the parent', () => {
  it('reads the default from a parent the host links after the save', async () => {
    const { wrapper } = await mountForm({
      embeddedLink: undefined,
      embeddedParent: { type: 'initiative', id: 'INIT-1' },
    })
    expect(getEntityRelations).toHaveBeenCalledWith('initiative', 'INIT-1', 'owns', 'incoming')
    expect(chips(wrapper)).toEqual(['Person P-1 (P-1)'])
  })

  it('preselects the owner of the parent and saves it with the form', async () => {
    const { wrapper, create } = await mountForm()

    expect(getEntityRelations).toHaveBeenCalledWith('initiative', 'INIT-1', 'owns', 'incoming')
    expect(chips(wrapper).join()).toContain('P-1')
    expect((wrapper.vm as unknown as FormHandle).isDirty()).toBe(false)
    expect(await submittedManagers(wrapper, create)).toContain('"P-1"')
  })

  it('reads the parent of a form page from the link parameters', async () => {
    routeQuery.value = { link_relation: 'part_of', link_peer: 'INIT-1', link_as: 'from' }
    const { wrapper } = await mountForm({ embedded: false, embeddedLink: undefined })
    expect(chips(wrapper).join()).toContain('P-1')
  })

  it.each(['..', '.', '', '../../_admin', 'INIT-1/../x', 'INIT-1\\x', 'INIT-1?x=1', 'INIT-1#x'])(
    'opens without a link when the page address names the peer %j',
    async (peer) => {
      routeQuery.value = { link_relation: 'part_of', link_peer: peer, link_as: 'from' }
      const { wrapper, create } = await mountForm({ embedded: false, embeddedLink: undefined })
      expect(getEntityRelations).not.toHaveBeenCalled()
      expect(chips(wrapper)).toEqual([])

      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(create).toHaveBeenCalled()
      expect(createRelation).not.toHaveBeenCalled()
    }
  )

  it('takes the type of a parent without an id prefix from the link relation', async () => {
    await mountForm({ embeddedLink: { ...LINK, peer: 'plain' } })
    expect(getEntityRelations).toHaveBeenCalledWith('initiative', 'plain', 'owns', 'incoming')
  })

  it('writes nothing after the user removes the default', async () => {
    const { wrapper, create } = await mountForm()
    await wrapper.find('.remove-btn').trigger('click')
    await flushPromises()

    expect(chips(wrapper)).toEqual([])
    expect((wrapper.vm as unknown as FormHandle).isDirty()).toBe(true)
    expect(await submittedManagers(wrapper, create)).not.toContain('P-1')
  })

  it('keeps a choice the user made before a slow answer', async () => {
    let answer: (entries: RelationEntry[]) => void = () => {}
    vi.mocked(getEntityRelations).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { wrapper, create } = await mountForm()
    await pick(wrapper, 'P-2')
    answer([owner('P-1')])
    await flushPromises()

    expect(chips(wrapper)).toHaveLength(1)
    const sent = await submittedManagers(wrapper, create)
    expect(sent).toContain('"P-2"')
    expect(sent).not.toContain('"P-1"')
  })

  it('stays empty when the user emptied the field before a slow answer', async () => {
    let answer: (entries: RelationEntry[]) => void = () => {}
    vi.mocked(getEntityRelations).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { wrapper } = await mountForm()
    await pick(wrapper, 'P-2')
    await wrapper.find('.remove-btn').trigger('click')
    answer([owner('P-1')])
    await flushPromises()
    expect(chips(wrapper)).toEqual([])
  })

  it('fills the untouched field when a slow answer arrives', async () => {
    let answer: (entries: RelationEntry[]) => void = () => {}
    vi.mocked(getEntityRelations).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { wrapper } = await mountForm()
    expect(chips(wrapper)).toEqual([])
    answer([owner('P-1')])
    await flushPromises()
    expect(chips(wrapper)).toHaveLength(1)
  })

  it.each([
    [
      'refused',
      () =>
        Promise.reject(new ApiError('no', { kind: 'http', status: 403, original: null } as never)),
    ],
    [
      'missing',
      () =>
        Promise.reject(new ApiError('no', { kind: 'http', status: 404, original: null } as never)),
    ],
    ['without an owner', () => Promise.resolve([])],
    ['owned by a person the field does not offer', () => Promise.resolve([owner('P-77')])],
    ['with more owners than the field takes', () => Promise.resolve([owner('P-1'), owner('P-2')])],
  ])('leaves the field empty for a parent that is %s', async (_name, read) => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getEntityRelations).mockImplementation(read as never)
    const { wrapper } = await mountForm()

    expect(chips(wrapper)).toEqual([])
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(logged).not.toHaveBeenCalled()
  })

  it('reads nothing without a parent, or from one the relation cannot point to', async () => {
    const { wrapper } = await mountForm({ embeddedLink: undefined })
    expect(chips(wrapper)).toEqual([])
    await mountForm({ embeddedLink: { relation: 'part_of', peer: 'P-1', linkAs: 'from' } })
    expect(getEntityRelations).not.toHaveBeenCalled()
  })

  it('leaves a relation the create already links alone', async () => {
    const { wrapper } = await mountForm({
      embeddedLink: { relation: 'manages', peer: 'INIT-1', linkAs: 'to' },
    })
    expect(chips(wrapper)).toEqual([])
  })

  it('leaves a relation another prefill set alone', async () => {
    routeQuery.value = {
      link_relation: 'part_of',
      link_peer: 'INIT-1',
      link_as: 'from',
      'rel.manages_inverse': 'P-2',
    }
    const { wrapper } = await mountForm({ embedded: false, embeddedLink: undefined })
    expect(chips(wrapper)).toEqual([])
  })

  it('applies again to the next record of "Create & add another"', async () => {
    const { wrapper } = await mountForm({ embeddedAddAnother: true })
    await wrapper.find('.remove-btn').trigger('click')
    const again = wrapper.findAll('button').find((b) => b.text().includes('Create & add another'))
    await again!.trigger('click')
    await flushPromises()
    expect(chips(wrapper)).toHaveLength(1)
  })

  it('does not return after the user removed it and moved between steps', async () => {
    useSchemaStore().forms.set(FORM_ID, {
      id: FORM_ID,
      entity: 'project',
      steps: [
        { title: 'One', relations: FORM.relations },
        { title: 'Two', fields: FORM.fields },
      ],
    } as never)
    const { wrapper } = await mountForm()
    await wrapper.find('.remove-btn').trigger('click')
    const steps = () => wrapper.findAll('.wizard-step-pill')
    await steps()[1].trigger('click')
    await flushPromises()
    await steps()[0].trigger('click')
    await flushPromises()
    expect(wrapper.find('.relation-picker').exists()).toBe(true)
    expect(chips(wrapper)).toEqual([])
  })
})

describe('DynamicForm controls a form can hide', () => {
  const TEMPLATES = [
    { name: '', properties: { title: 'From template' }, content: 'body', relations: [] },
    { name: 'other', properties: {}, content: 'other', relations: [] },
  ]
  const addAnother = (w: VueWrapper) =>
    w.findAll('button').some((b) => b.text().includes('Create & add another'))

  it('hides "Create & add another" on a page and in a dialog', async () => {
    useSchemaStore().deck = { forms: { [FORM_ID]: { add_another: false } } }
    const page = await mountForm({ embedded: false, embeddedLink: undefined })
    const dialog = await mountForm({ embeddedAddAnother: true })
    expect(addAnother(page.wrapper)).toBe(false)
    expect(addAnother(dialog.wrapper)).toBe(false)
    expect(page.wrapper.find('button[type="submit"]').exists()).toBe(true)
  })

  it('keeps it when the setting is absent', async () => {
    useSchemaStore().deck = { forms: { [FORM_ID]: { template_label: 'Kind' } } }
    const { wrapper } = await mountForm({ embeddedAddAnother: true })
    expect(addAnother(wrapper)).toBe(true)
  })

  it('hides the template choice but still applies the default template', async () => {
    vi.mocked(getTemplates).mockResolvedValue(TEMPLATES as never)
    useSchemaStore().deck = { forms: { [FORM_ID]: { template_select: false } } }
    const { wrapper, create } = await mountForm()

    expect(wrapper.find('.template-selector').exists()).toBe(false)
    const controls = wrapper.findAll('input, select, textarea, button')
    expect(controls[0].attributes('id')).toBe('field-title')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(create.mock.calls[0][1]).toMatchObject({
      content: 'body',
      properties: { title: 'From template' },
    })
  })
})

describe('DynamicForm button order', () => {
  const labels = (w: VueWrapper) =>
    w.findAll('.form-actions button').map((b) => b.text().replace(/\s*(Saving…|Esc|⌘).*$/, ''))

  it('starts with the confirming button in a dialog', async () => {
    const { wrapper } = await mountForm({ embeddedAddAnother: true })
    expect(labels(wrapper)).toEqual(['Create', 'Create & add another', 'Cancel'])
  })

  it('keeps Cancel first on a page', async () => {
    const { wrapper } = await mountForm({ embedded: false, embeddedLink: undefined })
    expect(labels(wrapper)).toEqual(['Cancel', 'Create', 'Create & add another'])
  })

  it('puts the next step first in a dialog with steps', async () => {
    useSchemaStore().forms.set(FORM_ID, {
      id: FORM_ID,
      entity: 'project',
      steps: [
        { title: 'One', fields: FORM.fields },
        { title: 'Two', relations: FORM.relations },
      ],
    } as never)
    const { wrapper } = await mountForm()
    expect(labels(wrapper)[0]).toMatch(/^Next step/)
    expect(labels(wrapper).pop()).toBe('Cancel')
  })
})
