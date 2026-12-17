import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import DashboardPanel from './DashboardPanel.vue'
import { useFlyout } from '@/composables/useFlyout'

vi.mock('@/composables/usePiles', () => ({
  usePiles: () => ({
    available: { value: true },
    writable: { value: true },
    piles: { value: [{ id: 'one', name: 'Research', count: 2 }] },
  }),
}))
vi.mock('@/views/DashboardView.vue', () => ({ default: { template: '<div />' } }))

describe('DashboardPanel', () => {
  it('switches from a task detail to personal piles and offers creation', async () => {
    const panel = mount(DashboardPanel, {
      props: { name: 'mine', title: 'Mine' },
      global: { stubs: { PilePanel: true, NewPileDialog: true, RlButton: false } },
    })
    useFlyout().openEntity({ id: 'A', type: 'task', properties: {} })
    await panel.findAll('.panel-tabs button')[1].trigger('click')
    expect(useFlyout().entity.value).toBeNull()
    await panel.get('.pile-row').trigger('click')
    expect(panel.get('pile-panel-stub').attributes('pileid')).toBe('one')
    await panel.get('.personal-lists button').trigger('click')
    expect(panel.find('new-pile-dialog-stub').exists()).toBe(true)
    panel.unmount()
  })
})
