import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import EntityTypeSettings from '../EntityTypeSettings.vue'
import { useConfigDraftStore } from '@/configure/configDraft'
import { schemaFixture, snapshot, toTree } from '@/configure/__tests__/fixture'
import { getIn } from '@/configure/tree'

describe('EntityTypeSettings notice', () => {
  let wrapper: VueWrapper
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })
  afterEach(() => wrapper.unmount())

  function mountSettings(notice?: string) {
    const store = useConfigDraftStore()
    const ticket = { ...schemaFixture.entities.ticket, ...(notice ? { notice } : {}) }
    const entities = { ...schemaFixture.entities, ticket }
    store.load({ ...snapshot(), schema: toTree({ ...schemaFixture, entities }) })
    wrapper = mount(EntityTypeSettings, { props: { name: 'ticket' } })
    const field = wrapper.find('[data-testid="config-entity-notice"]')
    const stored = () => getIn(store.currentSchema, ['entities', 'ticket', 'notice'])
    return { field, input: field.find('input'), stored }
  }

  it('shows the notice and writes an edit to the draft', async () => {
    const { input, stored } = mountSettings('Old text')
    expect(input.element.value).toBe('Old text')
    await input.setValue('New text')
    expect(stored()).toBe('New text')
  })

  it('removes the key when the field is cleared', async () => {
    const { input, stored } = mountSettings('Old text')
    await input.setValue('')
    expect(stored()).toBeUndefined()
  })

  it('keeps a typed space and trims on leaving the field', async () => {
    const { input, stored } = mountSettings()
    await input.setValue(' Closed ')
    expect(input.element.value).toBe(' Closed ')
    await input.trigger('focusout')
    expect(stored()).toBe('Closed')
    expect(input.element.value).toBe('Closed')
  })

  it('drops the invisible selector of a picked emoji on leaving the field', async () => {
    const { input, stored } = mountSettings()
    await input.setValue('\u26A0\uFE0F Closed')
    await input.trigger('focusout')
    expect(stored()).toBe('\u26A0 Closed')
  })

  it.each([
    { name: 'at the limit', notice: '😀'.repeat(500), invalid: false },
    { name: 'over the limit', notice: 'a'.repeat(501), invalid: true },
  ])('marks the field invalid only over the limit: $name', ({ notice, invalid }) => {
    const { input } = mountSettings(notice)
    expect(input.attributes('aria-invalid') === 'true').toBe(invalid)
  })
})
