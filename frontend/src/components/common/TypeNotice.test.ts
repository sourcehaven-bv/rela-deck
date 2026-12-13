import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import TypeNotice from './TypeNotice.vue'

describe('TypeNotice', () => {
  it.each([
    ['absent', undefined],
    ['empty', ''],
  ])('renders nothing when the notice is %s', (_, notice) => {
    const w = mount(TypeNotice, { props: { notice } })
    expect(w.find('[data-testid="type-notice"]').exists()).toBe(false)
  })

  it('renders the notice as text', () => {
    const w = mount(TypeNotice, { props: { notice: 'Contracts need legal review.' } })
    expect(w.get('[data-testid="type-notice"]').text()).toBe('Contracts need legal review.')
  })

  it('shows HTML in the notice escaped, never as markup', () => {
    const notice = '<b>bold</b><img src=x onerror="alert(1)">'
    const w = mount(TypeNotice, { props: { notice } })
    const el = w.get('[data-testid="type-notice"]')
    expect(el.text()).toBe(notice)
    expect(el.find('b').exists()).toBe(false)
    expect(el.find('img').exists()).toBe(false)
    expect(el.html()).toContain('&lt;b&gt;')
  })
})
