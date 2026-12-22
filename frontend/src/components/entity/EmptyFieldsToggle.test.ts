import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { i18n } from '@/i18n'
import EmptyFieldsToggle from './EmptyFieldsToggle.vue'

function render(props: { count: number; showing: boolean; allEmpty: boolean; offered?: boolean }) {
  return mount(EmptyFieldsToggle, {
    props: { offered: true, ...props },
    global: { plugins: [i18n] },
  })
}

describe('EmptyFieldsToggle', () => {
  it('renders nothing without empty fields', () => {
    expect(render({ count: 0, showing: false, allEmpty: false }).html()).toBe('<!--v-if-->')
  })

  it('offers to show the hidden fields and emits the new state', async () => {
    const w = render({ count: 3, showing: false, allEmpty: false })
    const button = w.get('[data-testid="empty-fields-toggle"]')
    expect(button.text()).toBe('Show 3 empty fields')
    await button.trigger('click')
    expect(w.emitted('toggle')).toEqual([[true]])
  })

  it('offers to hide them again', async () => {
    const w = render({ count: 1, showing: true, allEmpty: true })
    expect(w.get('button').text()).toBe('Hide empty fields')
    expect(w.find('.empty-fields-none').exists()).toBe(false)
    await w.get('button').trigger('click')
    expect(w.emitted('toggle')).toEqual([[false]])
  })

  it('says there are no values when every field is hidden', () => {
    const w = render({ count: 2, showing: false, allEmpty: true })
    expect(w.get('.empty-fields-none').text()).toBe('No values')
  })

  it('has no button where it is not offered', () => {
    expect(render({ count: 2, showing: true, allEmpty: false, offered: false }).html()).toBe(
      '<!--v-if-->'
    )
    const w = render({ count: 2, showing: true, allEmpty: true, offered: false })
    expect(w.find('button').exists()).toBe(false)
    expect(w.get('.empty-fields-none').text()).toBe('No values')
  })
})
