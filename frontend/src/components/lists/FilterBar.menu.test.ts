import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import FilterBar from './FilterBar.vue'
import type { EntityType, ListConfig } from '@/types'

// The drop-down itself, with the library's real popover: closed by default,
// opened by the trigger, closed by Escape, and the trigger counts the active
// filters. The controls inside are covered by FilterBar.test.ts.

vi.mock('@/stores', async (orig) => ({
  ...(await orig<typeof import('@/stores')>()),
  useEntitiesStore: () => ({ fetchList: vi.fn().mockResolvedValue({ data: [], meta: {} }) }),
  useUIStore: () => ({ error: vi.fn() }),
}))

const CONFIG: ListConfig = {
  entity: 'taak',
  columns: [],
  filter_controls: [
    { property: 'status', label: 'Status' },
    { property: 'owner', label: 'Owner' },
  ],
}
const TYPE: EntityType = {
  label: 'Taak',
  properties: { status: { type: 'enum', values: ['todo', 'done'] }, owner: { type: 'string' } },
}

function mountBar(filters = {}) {
  return mount(FilterBar, {
    props: { config: CONFIG, entityType: TYPE, filters },
    attachTo: document.body,
  })
}

const panel = () => document.querySelector('[data-testid="filter-panel"]')

afterEach(() => {
  document.body.innerHTML = ''
})

describe('FilterBar drop-down', () => {
  beforeEach(() => {
    vi.useRealTimers()
  })

  it('is closed until the trigger is pressed', async () => {
    const wrapper = mountBar()
    await flushPromises()

    const trigger = wrapper.find('[data-testid="filter-menu-button"]')
    expect(trigger.attributes('aria-expanded')).toBe('false')
    expect(panel()).toBeNull()

    await trigger.trigger('click')
    await flushPromises()

    expect(trigger.attributes('aria-expanded')).toBe('true')
    expect(panel()).not.toBeNull()
    expect(panel()?.textContent).toContain('Owner')
    wrapper.unmount()
  })

  it('closes on Escape and gives the focus back to the trigger', async () => {
    const wrapper = mountBar()
    await flushPromises()
    await wrapper.find('[data-testid="filter-menu-button"]').trigger('click')
    await flushPromises()

    const dialog = document.querySelector('[role="dialog"]') as HTMLElement
    expect(dialog.getAttribute('aria-label')).toBe('Filters')
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()

    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(wrapper.find('[data-testid="filter-menu-button"]').element)
    wrapper.unmount()
  })

  it('counts the active filters on the trigger', async () => {
    const wrapper = mountBar({ status: { value: 'todo' }, owner: { value: 'Anna' } })
    await flushPromises()

    expect(wrapper.find('[data-testid="filter-menu-count"]').text()).toBe('2')
    wrapper.unmount()
  })

  it('reads Filter, without a border, caret or key hint', async () => {
    const wrapper = mountBar()
    await flushPromises()

    const trigger = wrapper.find('[data-testid="filter-menu-button"]')
    expect(trigger.text()).toBe('Filter')
    expect(trigger.classes()).toContain('rl-button--ghost')
    expect(trigger.classes()).not.toContain('toolbar-button--active')
    expect(trigger.findAll('svg')).toHaveLength(1)
    expect(trigger.attributes('aria-keyshortcuts')).toBe('F')
    wrapper.unmount()
  })

  it('stands out while a filter is active', async () => {
    const wrapper = mountBar({ status: { value: 'todo' } })
    await flushPromises()

    expect(wrapper.find('[data-testid="filter-menu-button"]').classes()).toContain(
      'toolbar-button--active'
    )
    wrapper.unmount()
  })

  it('shows no count when nothing is filtered', async () => {
    const wrapper = mountBar()
    await flushPromises()

    expect(wrapper.find('[data-testid="filter-menu-count"]').exists()).toBe(false)
    wrapper.unmount()
  })
})

describe('FilterBar with ad-hoc filters', () => {
  const TYPE_WITH_NOTE: EntityType = {
    ...TYPE,
    properties: { ...TYPE.properties, note: { type: 'string' } },
  }

  function mountCombined(filters = {}, extra = {}, locked = ['status', 'owner']) {
    return mount(FilterBar, {
      props: {
        config: CONFIG,
        entityType: TYPE_WITH_NOTE,
        filters: { ...filters, ...extra },
        adHoc: { locked: new Set(locked), filters: extra },
      },
      attachTo: document.body,
    })
  }

  async function openPanel(wrapper: ReturnType<typeof mountCombined>) {
    await flushPromises()
    await wrapper.find('[data-testid="filter-menu-button"]').trigger('click')
    await flushPromises()
  }

  const addOther = () => document.querySelector<HTMLElement>('[data-testid="filter-add-other"]')

  async function pressEnter() {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
    )
    await flushPromises()
  }

  it('adds a filter on a property without a control, by keyboard, and closes', async () => {
    const wrapper = mountCombined()
    await openPanel(wrapper)
    addOther()!.click()
    await flushPromises()

    const labels = Array.from(document.querySelectorAll('.option-label')).map((n) => n.textContent)
    expect(labels).toEqual(['note'])
    await pressEnter()
    expect(panel()).not.toBeNull()

    const input = document.activeElement as HTMLInputElement
    expect(input.placeholder).toBe('Enter value...')
    input.value = 'urgent'
    input.dispatchEvent(new Event('input'))
    await pressEnter()

    expect(wrapper.emitted('apply')).toEqual([['note', 'urgent']])
    expect(panel()).toBeNull()
    wrapper.unmount()
  })

  it('Escape in the value step goes back one step and keeps the panel open', async () => {
    const wrapper = mountCombined()
    await openPanel(wrapper)
    addOther()!.click()
    await flushPromises()
    await pressEnter()

    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    )
    await flushPromises()

    expect(panel()).not.toBeNull()
    expect(document.querySelector('.option-label')?.textContent).toBe('note')
    wrapper.unmount()
  })

  it('counts the ad-hoc filters too', async () => {
    const wrapper = mountCombined({ status: { value: 'todo' } }, { note: { value: 'x' } })
    await flushPromises()

    expect(wrapper.find('[data-testid="filter-menu-count"]').text()).toBe('2')
    wrapper.unmount()
  })

  it('keeps the ad-hoc filters when a control changes, and clears them all together', async () => {
    const wrapper = mountCombined({}, { note: { value: 'x' } })
    await openPanel(wrapper)

    const owner = document.querySelector<HTMLInputElement>('#filter-owner')!
    owner.value = 'Anna'
    owner.dispatchEvent(new Event('input'))
    await vi.waitFor(() =>
      expect(wrapper.emitted('filter')?.[0]).toEqual([
        { note: { value: 'x' }, owner: { value: 'Anna', op: '~' } },
      ])
    )

    const clear = Array.from(panel()!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Clear filters')
    )
    clear!.click()
    expect(wrapper.emitted('filter')?.[1]).toEqual([{}])
    wrapper.unmount()
  })

  it('offers no other property when every one is covered', async () => {
    const wrapper = mountCombined({}, {}, ['status', 'owner', 'note'])
    await openPanel(wrapper)

    expect(panel()).not.toBeNull()
    expect(addOther()).toBeNull()
    wrapper.unmount()
  })

  it('offers no other property to a view without ad-hoc filters', async () => {
    const wrapper = mountBar()
    await flushPromises()
    await wrapper.find('[data-testid="filter-menu-button"]').trigger('click')
    await flushPromises()

    expect(addOther()).toBeNull()
    wrapper.unmount()
  })
})
