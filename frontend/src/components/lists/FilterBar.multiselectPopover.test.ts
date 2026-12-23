import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import FilterBar from './FilterBar.vue'
import type { EntityType, ListConfig } from '@/types'

// With the real popover: opening the list moves focus out of the Filter panel.
vi.mock('@/stores', async (orig) => ({
  ...(await orig<typeof import('@/stores')>()),
  useEntitiesStore: () => ({ fetchList: vi.fn().mockResolvedValue({ data: [], meta: {} }) }),
}))

const config: ListConfig = {
  entity: 'kader',
  columns: [],
  filter_controls: [{ property: 'gebieden', label: 'Gebieden' }],
}
const entityType: EntityType = {
  label: 'Kader',
  properties: { gebieden: { type: 'enum', list: true, values: ['Governance', 'Privacy'] } },
}
const filterPanel = () => document.querySelector('.rl-panel--popover')
const options = () => document.querySelector<HTMLElement>('.rl-panel--options')

beforeEach(() => setActivePinia(createPinia()))
afterEach(() => {
  document.body.innerHTML = ''
})

it('keeps the Filter panel open while a value is picked in a multi-select', async () => {
  const w = mount(FilterBar, {
    props: { config, entityType, filters: {} },
    attachTo: document.body,
  })
  await flushPromises()
  await w.get('[aria-haspopup="dialog"]').trigger('click')
  await flushPromises()
  const trigger = document.querySelector<HTMLElement>('.rl-multi__trigger')!
  trigger.focus()
  trigger.click()
  await flushPromises()
  expect(options()?.contains(document.activeElement)).toBe(true)
  expect(filterPanel()).not.toBeNull()

  options()!.querySelector('input')!.click()
  await flushPromises()
  expect(w.emitted('filter')).toEqual([[{ gebieden: { value: 'Governance' } }]])
  expect(filterPanel()).not.toBeNull()

  document.activeElement!.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  )
  await flushPromises()
  expect(options()).toBeNull()
  expect(filterPanel()?.contains(document.activeElement)).toBe(true)
  w.unmount()
})
