import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import DateWidget from './DateWidget.vue'

function mountEdit(modelValue = '2026-11-24') {
  return mount(DateWidget, {
    props: { mode: 'edit', modelValue, label: 'Due', propertyName: 'due' },
  })
}

describe('DateWidget', () => {
  it('has one input, the native date input', () => {
    const inputs = mountEdit().findAll('input')
    expect(inputs.map((i) => i.attributes('type'))).toEqual(['date'])
  })

  it('emits the picked date', async () => {
    const w = mountEdit()
    await w.find('input').setValue('2026-12-01')
    expect(w.emitted('update:modelValue')).toEqual([['2026-12-01']])
  })

  it('shows the date part of a stored timestamp', () => {
    const input = mountEdit('2026-09-15T00:00:00Z').find('input').element as HTMLInputElement
    expect(input.value).toBe('2026-09-15')
  })
})
