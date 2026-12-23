import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, ref } from 'vue'
import RlModal from 'rela-components/components/overlay/RlModal.vue'
import RlMultiSelect from 'rela-components/components/form/RlMultiSelect.vue'
import MultiSelectWidget from './MultiSelectWidget.vue'
import { useSchemaStore } from '@/stores/schema'

const trigger = () => document.querySelector<HTMLElement>('.rl-multi__trigger')!
const panel = () => document.querySelector('.rl-panel--options')
const focused = () => document.activeElement?.closest('label')?.textContent?.trim()

async function press(key: string) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  document.activeElement!.dispatchEvent(event)
  await flushPromises()
}

/** Enter and Space on a button are a click, which the test DOM does not make itself. */
async function openByKeyboard() {
  trigger().focus()
  trigger().click()
  await flushPromises()
}

function mountHost(inDialog: boolean) {
  const value = ref<string[]>([])
  const dialogOpen = ref(true)
  const Host = defineComponent({
    components: { RlModal, MultiSelectWidget },
    setup: () => ({
      value,
      dialogOpen,
      inDialog,
      def: { type: 'enum', values: ['bug', 'web', 'api'] },
    }),
    template: `<component
      :is="inDialog ? 'RlModal' : 'div'" :open="dialogOpen" title="Edit" @close="dialogOpen = false"
    >
      <MultiSelectWidget v-model="value" mode="edit" property-name="tags" entity-type="ticket"
        :property-def="def" :option-verdicts="{ bug: false }" />
    </component>`,
  })
  return { wrapper: mount(Host, { attachTo: document.body }), value, dialogOpen }
}

describe('coloured multi-select by keyboard', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useSchemaStore().styles = { tags: { bug: 'badge-red' } }
  })
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it.each([
    ['standalone', false],
    ['inside a dialog', true],
  ])('chooses a value and returns focus on Escape: %s', async (_name, inDialog) => {
    const { wrapper, value, dialogOpen } = mountHost(inDialog)
    await flushPromises()
    await openByKeyboard()
    expect(trigger().getAttribute('aria-controls')).toBe(panel()!.id)
    expect(focused()).toBe('web')

    await press('ArrowDown')
    expect(focused()).toBe('api')
    await press('Enter')
    expect(value.value).toEqual(['api'])

    await press('Escape')
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(trigger())
    expect(dialogOpen.value).toBe(true)

    await openByKeyboard()
    expect(focused()).toBe('api')
    await press('Tab')
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(trigger())
    if (inDialog) {
      await press('Escape')
      expect(dialogOpen.value).toBe(false)
    }
    wrapper.unmount()
  })

  it('moves focus on when the focused option becomes disabled', async () => {
    const { wrapper, value } = mountHost(false)
    value.value = ['bug']
    await openByKeyboard()
    expect(focused()).toBe('bug')
    await press('Enter')
    expect(value.value).toEqual([])
    expect(focused()).toBe('web')
    wrapper.unmount()
  })

  it('takes focus and closes on Escape with nothing to choose', async () => {
    const wrapper = mount(RlMultiSelect, {
      attachTo: document.body,
      props: { label: 'Tags', options: [], variant: 'inline' },
    })
    await openByKeyboard()
    expect(document.activeElement).toBe(panel())
    await press('ArrowDown')
    await press('Escape')
    expect(document.activeElement).toBe(trigger())
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })
})
